"""Encrypted local backups. Exercise a clean restore before rotation."""

import datetime as dt
import fcntl
import json
import subprocess
import tarfile
import tempfile
from pathlib import Path

root = Path("/var/lib/focus")
dest = Path("/var/backups/focus")
dest.mkdir(mode=0o700, exist_ok=True)
name = dt.datetime.now().strftime("focus-%Y%m%d-%H%M%S.tar.gz.gpg")
with tempfile.TemporaryDirectory(dir=dest) as temp:
    tmp = Path(temp)
    args = [
        "gpg",
        "--homedir",
        temp,
        "--batch",
        "--pinentry-mode",
        "loopback",
        "--passphrase-file",
        "/etc/focus-backup.key",
    ]
    with (root / "writer.lock").open("rb") as lock:
        fcntl.flock(lock, fcntl.LOCK_SH)
        with tarfile.open(tmp / "data.tar.gz", "w:gz") as tar:
            for p in root.iterdir():
                if p.is_file() and p.suffix == ".json" and not p.is_symlink():
                    tar.add(p, arcname=p.name, recursive=False)
            for p in (root / "media").iterdir():
                if p.is_file() and not p.is_symlink() and p.suffix in (".webp", ".txt"):
                    tar.add(p, arcname="media/" + p.name, recursive=False)
    subprocess.run(
        args
        + [
            "--cipher-algo",
            "AES256",
            "-o",
            str(tmp / name),
            "-c",
            str(tmp / "data.tar.gz"),
        ],
        check=True,
    )
    subprocess.run(
        args + ["-o", str(tmp / "check.tar.gz"), "-d", str(tmp / name)], check=True
    )
    with tarfile.open(tmp / "check.tar.gz") as tar:
        tar.extractall(tmp / "restore", filter="data")
    for file in ("live.json", "schedule.json", "stars.json"):
        if not json.loads((tmp / "restore" / file).read_bytes()):
            raise ValueError("Failed restore validation")
    (tmp / name).rename(dest / name)
for old in sorted(dest.glob("focus-????????-??????.tar.gz.gpg"))[:-7]:
    old.unlink()
print("Encrypted Focus backup restored and verified")
