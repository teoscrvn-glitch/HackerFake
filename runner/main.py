import asyncio
import json
import os
import re
import shutil
import tempfile
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="TeoStudio OSINT Runner", version="0.1.0")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "*").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

class SearchRequest(BaseModel):
    username: str = Field(min_length=1, max_length=39, pattern=r"^[A-Za-z0-9_.-]+$")

def parse_found_line(line: str):
    match = re.search(r"\[\+\]\s+(.+?):\s+(https?://\S+)", line)
    if not match:
        return None
    return {"site": match.group(1).strip(), "url": match.group(2).rstrip(")")}

@app.get("/health")
async def health():
    return {"ok": True, "sherlock_available": shutil.which("sherlock") is not None}

@app.post("/api/search")
async def search(request: SearchRequest):
    with tempfile.TemporaryDirectory(prefix="teostudio-") as temp_dir:
        output_file = str(Path(temp_dir) / "results.json")
        try:
            process = await asyncio.create_subprocess_exec(
                "python", "-m", "sherlock_project", request.username,
                "--print-found", "--no-color", "--timeout", os.getenv("SITE_TIMEOUT", "15"),
                "--json", output_file,
                stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
            )
            try:
                stdout, _ = await asyncio.wait_for(process.communicate(), timeout=int(os.getenv("SEARCH_MAX_SECONDS", "900")))
            except asyncio.TimeoutError:
                process.kill()
                await process.communicate()
                raise HTTPException(status_code=504, detail="Sherlock đã vượt quá thời gian chờ.")

            found = [item for line in stdout.decode("utf-8", "replace").splitlines() if (item := parse_found_line(line))]
            json_path = Path(output_file)
            if json_path.exists():
                try:
                    data = json.loads(json_path.read_text(encoding="utf-8"))
                    if isinstance(data, dict):
                        for site, value in data.items():
                            if isinstance(value, dict) and value.get("url_user"):
                                status = str(value.get("status", "")).lower()
                                if status not in {"false", "not found", "error"}:
                                    found.append({"site": str(site), "url": str(value["url_user"])})
                except (json.JSONDecodeError, OSError):
                    pass
            unique = {item["url"]: item for item in found if item.get("url", "").startswith(("http://", "https://"))}
            return {"status": "completed" if process.returncode == 0 else "completed_with_warnings", "username": request.username, "results": list(unique.values()), "message": "Kết quả tự động; cần xác minh thủ công."}
        except FileNotFoundError:
            raise HTTPException(status_code=503, detail="Runner chưa cài sherlock-project.")
