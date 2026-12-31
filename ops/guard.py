"""Boundary between untrusted feeds, private state and the read-only site."""

import json
import os
import re
import shutil
from pathlib import Path
from urllib.parse import urlsplit

HOSTS = set(
    """www.cnbc.com feeds.content.dowjones.io www.marketwatch.com www.nasa.gov
science.nasa.gov assets.science.nasa.gov www.chinanews.com.cn www.tmtpost.com
www.ithome.com www.36kr.com 36kr.com techcrunch.com www.theverge.com openai.com
www.apple.com github.com api.github.com raw.githubusercontent.com images.unsplash.com""".split()
)
MEDIA = re.compile(
    r"(?:(?:photo-\d{1,3}|[a-f0-9]{24})\.webp|repo-[a-z0-9-]{1,80}\.(?:txt|webp))"
)
INSTRUCTION = re.compile(
    r"ignore (?:all |the )?(?:previous|prior)|system prompt|忽略.{0,8}指令|系统提示词|api[_ -]?key|sk-[\w-]{16,}|[\u202a-\u202e\u2066-\u2069]",
    re.I,
)


def allowed(url):
    try:
        u = urlsplit(url)
        return (
            len(url) <= 2048
            and not re.search(r"[\s\\\x00-\x1f]", url)
            and u.scheme == "https"
            and u.netloc in HOSTS
        )
    except ValueError:
        return False


def key():
    if path := os.getenv("CREDENTIALS_DIRECTORY"):
        for line in (Path(path) / "focus.env").read_text().splitlines():
            if line.startswith("DEEPSEEK_API_KEY="):
                return line.split("=", 1)[1].strip().strip("\"'")
        return ""
    return os.getenv("DEEPSEEK_API_KEY", "")


FIELDS = set(
    """id owner name description purpose history language domain totalStars weeklyStars
url topics week title originalTitle summary topic channel source sourceUrl publishedAt region
why effect watch audience example caution related conflict tasks trial usedReadme""".split()
)


def public_row(row):
    out = {k: v for k, v in row.items() if k in FIELDS}
    for field in ("url", "sourceUrl"):
        if field in out and not allowed(out[field]):
            out[field] = "about:blank"
    photo = row.get("photo", {})
    if allowed(photo.get("link", "")) and MEDIA.fullmatch(
        photo.get("key", "") + ".webp"
    ):
        out["photo"] = {k: photo[k] for k in ("link", "key", "label")}
    if "related" in out:
        out["related"] = [
            {"source": a["source"], "sourceUrl": a["sourceUrl"]}
            for a in out["related"]
            if allowed(a["sourceUrl"])
        ][:3]
    previous = row.get("previous")
    if previous and row.get("change") and allowed(previous.get("sourceUrl", "")):
        out["change"] = row["change"]
        out["previous"] = {
            k: previous[k] for k in ("source", "sourceUrl", "title", "publishedAt")
        }
    return out


def public_lens(src, dest, rows):
    lens = src.get("lens")
    if not lens:
        return
    ids = {
        x["id"]
        for x in rows
        if not x.get("conflict") and allowed(x.get("sourceUrl", ""))
    }
    links = [
        dict(id=r["id"], quote=r["quote"]) for r in lens["links"] if r["id"] in ids
    ]
    if len(links) == len(lens["links"]) and 2 <= len(links) <= 3:
        dest["lens"] = {k: lens[k] for k in ("question", "answer", "counter", "watch")}
        dest["lens"]["links"] = links


def publish(root):
    dest = root / "published"
    media = dest / "media"
    media.mkdir(mode=0o755, parents=True, exist_ok=True)
    dest.chmod(0o755)
    media.chmod(0o755)
    for p in (root / "media").glob("*"):
        if (
            p.is_symlink()
            or not p.is_file()
            or not MEDIA.fullmatch(p.name)
            or p.stat().st_size > 4000000
        ):
            continue
        target = media / p.name
        if target.exists() and target.stat().st_mtime_ns == p.stat().st_mtime_ns:
            continue
        tmp = target.with_suffix(".tmp")
        shutil.copy2(p, tmp)
        tmp.chmod(0o644)
        tmp.replace(target)
    for p in [*root.glob("????-??-??.json"), root / "live.json"]:
        if p.is_symlink() or not re.fullmatch(r"(live|\d{4}-\d\d-\d\d)\.json", p.name):
            continue
        data = json.loads(p.read_text())
        out = {
            k: data[k]
            for k in "week weeks method demo projectAt newsAt updatedAt risingAt editedAt issuedAt".split()
            if k in data
        }
        for k in ("projects", "rising", "briefings"):
            out[k] = list(map(public_row, data.get(k, [])))
        public_lens(data, out, out["briefings"])
        if daily := data.get("daily"):
            out["daily"] = dict(
                date=daily["date"], items=list(map(public_row, daily["items"]))
            )
            public_lens(daily, out["daily"], out["daily"]["items"])
        out["warnings"] = ["delayed"] if data.get("warnings") else []
        tmp = dest / (p.name + ".tmp")
        tmp.write_text(json.dumps(out, ensure_ascii=False))
        tmp.chmod(0o644)
        tmp.replace(dest / p.name)
