import json
import re
import traceback

from sherlock_project.sites import SitesInformation
from sherlock_project.sherlock import sherlock
from sherlock_project.notify import QueryNotify
from sherlock_project.result import QueryStatus


class AndroidNotify(QueryNotify):
    def __init__(self):
        super().__init__()
        self.found = []

    def update(self, result):
        self.result = result
        if result.status == QueryStatus.CLAIMED:
            self.found.append({
                "site": str(result.site_name),
                "url": str(result.site_url_user),
            })


def search(username):
    username = str(username or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,39}", username):
        return json.dumps({"ok": False, "error": "Username không hợp lệ."}, ensure_ascii=False)

    try:
        sites = SitesInformation(honor_exclusions=True)
        notify = AndroidNotify()
        sherlock(
            username,
            sites.sites,
            notify,
            dump_response=False,
            proxy=None,
            timeout=15,
        )
        return json.dumps({
            "ok": True,
            "username": username,
            "results": notify.found,
            "message": "Kết quả tự động; cần xác minh thủ công."
        }, ensure_ascii=False)
    except Exception as error:
        return json.dumps({
            "ok": False,
            "error": str(error) or traceback.format_exc(limit=2)
        }, ensure_ascii=False)
