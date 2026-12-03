import asyncio
import json
import os
import re
import shutil
import tempfile
import time
from collections import defaultdict, deque
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="TeoStudio OSINT Runner", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

RATE_LIMIT = int(os.getenv("RATE_LIMIT_REQUESTS", "4"))
RATE_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "900"))
SEARCH_TIMEOUT = int(os.getenv("SEARCH_MAX_SECONDS", "300"))
SITE_TIMEOUT = os.getenv("SITE_TIMEOUT", "10")
_search_slots = asyncio.Semaphore(1)
_request_times = defaultdict(deque)
_rate_lock = asyncio.Lock()


class SearchRequest(BaseModel):
    username: str = Field(min_length=1, max_length=39, pattern=r"^[A-Za-z0-9_.-]+$")


def client_key(request: Request) -> str:
    # The Runner must bind to 127.0.0.1 and be exposed only through Cloudflare Tunnel.
    return (
        request.headers.get("cf-connecting-ip")
        or (request.client.host if request.client else "unknown")
    )


async def enforce_rate_limit(key: str) -> None:
    now = time.monotonic()
    async with _rate_lock:
        history = _request_times[key]
        while history and now - history[0] > RATE_WINDOW:
            history.popleft()
        if len(history) >= RATE_LIMIT:
            retry_after = max(1, int(RATE_WINDOW - (now - history[0])))
            raise HTTPException(
                status_code=429,
                detail=f"Bạn đã đạt giới hạn {RATE_LIMIT} lượt trong 15 phút. Thử lại sau.",
                headers={"Retry-After": str(retry_after)},
            )
        history.append(now)


def parse_found_line(line: str):
    match = re.search(r"\[\+\]\s+(.+?):\s+(https?://\S+)", line)
    if not match:
        return None
    return {"site": match.group(1).strip(), "url": match.group(2).rstrip(")")}


@app.get("/health")
async def health():
    return {
        "ok": True,
        "sherlock_available": shutil.which("sherlock") is not None,
        "version": "0.2.0",
    }


@app.post("/api/search")
async def search(request: Request, payload: SearchRequest):
    await enforce_rate_limit(client_key(request))
    if _search_slots.locked():
        raise HTTPException(status_code=429, detail="Máy chủ đang xử lý lượt tìm kiếm khác. Vui lòng thử lại sau.")
    async with _search_slots:
        with tempfile.TemporaryDirectory(prefix="teostudio-") as temp_dir:
            output_file = str(Path(temp_dir) / "results.json")
            try:
                process = await asyncio.create_subprocess_exec(
                    "python", "-m", "sherlock_project", payload.username,
                    "--print-found", "--no-color", "--timeout", SITE_TIMEOUT,
                    "--json", output_file,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.STDOUT,
                )
                try:
                    stdout, _ = await asyncio.wait_for(
                        process.communicate(), timeout=SEARCH_TIMEOUT
                    )
                except asyncio.TimeoutError:
                    process.kill()
                    await process.communicate()
                    raise HTTPException(
                        status_code=504,
                        detail="Sherlock đã vượt quá thời gian chờ.",
                    )

                found = [
                    item
                    for line in stdout.decode("utf-8", "replace").splitlines()
                    if (item := parse_found_line(line))
                ]
                json_path = Path(output_file)
                if json_path.exists():
                    try:
                        data = json.loads(json_path.read_text(encoding="utf-8"))
                        if isinstance(data, dict):
                            for site, value in data.items():
                                if isinstance(value, dict) and value.get("url_user"):
                                    status = str(value.get("status", "")).lower()
                                    if status not in {"false", "not found", "error"}:
                                        found.append({
                                            "site": str(site),
                                            "url": str(value["url_user"]),
                                        })
                    except (json.JSONDecodeError, OSError):
                        pass

                unique = {
                    item["url"]: item
                    for item in found
                    if item.get("url", "").startswith(("http://", "https://"))
                }
                return {
                    "status": "completed" if process.returncode == 0 else "completed_with_warnings",
                    "username": payload.username,
                    "results": list(unique.values()),
                    "message": "Kết quả tự động; cần xác minh thủ công.",
                }
            except FileNotFoundError:
                raise HTTPException(
                    status_code=503,
                    detail="Runner chưa cài sherlock-project.",
                )
