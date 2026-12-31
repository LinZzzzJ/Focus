"""Private journal alert. Runs after each update, including no-op checks."""

import datetime as dt
import json
import shutil
import sys
from pathlib import Path

root = Path("/var/lib/focus")
now = dt.datetime.now(dt.timezone.utc)
issues = []
for filename in ("live.json", "published/live.json"):
    data = json.loads((root / filename).read_bytes())
    for field, hours in (("newsAt", 8), ("projectAt", 26), ("editedAt", 13)):
        if not data.get(field) or now - dt.datetime.fromisoformat(
            data[field]
        ) > dt.timedelta(hours=hours):
            issues.append(field)
    if data.get("warnings"):
        issues.append("update")
    for channel in ("tech", "finance"):
        items = [a for a in data["briefings"] if a.get("channel") == channel]
        if not items or sum(a.get("region") == "cn" for a in items) * 2 != len(items):
            issues.append(channel)
if shutil.disk_usage(root).free < 2 * 1024**3:
    issues.append("storage")
if issues:
    sys.exit("Focus needs attention: " + ",".join(sorted(set(issues))))
print("Focus data healthy")
