"""Invoked manually over SSH. Never accept a secret in argv."""

import http.client
import json
import os
import re
import sys
import tempfile


def rotate():
    key = sys.stdin.readline(160).strip()
    if not re.fullmatch(r"sk-[\w-]{20,120}", key, re.ASCII):
        raise ValueError()
    conn = http.client.HTTPSConnection("api.deepseek.com", timeout=12)
    try:
        conn.request("GET", "/user/balance", headers={"Authorization": "Bearer " + key})
        res = conn.getresponse()
        if res.status != 200 or not json.loads(res.read(16384)).get("is_available"):
            raise ValueError()
    finally:
        conn.close()
    with tempfile.NamedTemporaryFile(dir="/etc", mode="w", delete=False) as f:
        try:
            f.write("DEEPSEEK_API_KEY=" + key + "\n")
            f.flush()
            os.fsync(f.fileno())
            os.replace(f.name, "/etc/focus.env")
        finally:
            if os.path.exists(f.name):
                os.unlink(f.name)


if __name__ == "__main__":
    try:
        rotate()
    except Exception:
        sys.exit("Key not installed")
    print(
        "New credential installed. Verify the next scheduled edition before revoking the old key."
    )
