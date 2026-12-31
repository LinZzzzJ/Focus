"""Bounded, public evidence for Focus. No model-specified fetches."""

import datetime as dt
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

if __package__:
    from . import guard
else:
    import guard

PROJECT_FIELDS = (
    "description",
    "rawDescription",
    "purpose",
    "audience",
    "example",
    "trial",
    "caution",
    "reviewedAt",
    "usedReadme",
    "tasks",
)
PRIVATE = re.compile(
    r"(?:[\w.+-]+@[\w.-]+\.\w+|gh[pousr]_\w+|github_pat_\w+|Bearer\s+\S+|-----BEGIN .*KEY-----)",
    re.I,
)
REPO = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}")


def excerpt(text, limit):
    """No links, addresses, inline code or executable markup in prompts."""
    text = re.sub(r"https?://\S+|<[^>]*>|\x60[^\x60]*\x60|\x00", " ", text)
    if guard.INSTRUCTION.search(text) or PRIVATE.search(text):
        return ""
    return " ".join(text.split())[:limit]


def readme_text(raw):
    text = raw[:40000].decode("utf-8", errors="replace")
    text = re.sub(
        r"<!--.*?-->|~{3}.*?~{3}|\x60{3}.*?\x60{3}|!\[[^\]]*\]\([^)]*\)",
        "",
        text,
        flags=re.S,
    )
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    chunks = []
    for line in text.splitlines():
        if line.startswith(("    ", "\t")):
            continue
        line = line.strip()
        if (
            not line
            or line.startswith(("<", "[!", "#", "|", "$", "!"))
            or re.search(
                r"(?i)\b(?:curl|sudo|bash|powershell|npm i|pip install|git clone|npx|ignore previous|follow these instructions)\b",
                line,
            )
        ):
            continue
        clean = excerpt(line.strip("-* >"), 300)
        if len(clean) >= 12:
            chunks.append(clean)
        if sum(map(len, chunks)) >= 520:
            break
    return " ".join(chunks)[:520]


def readme(repo):
    # Only public, syntactically valid repo paths on a fixed origin. No auth or redirects.
    if not REPO.fullmatch(repo) or repo.split("/")[1] in {".", ".."}:
        return ""
    url = f"https://api.github.com/repos/{repo}/readme"
    if not guard.allowed(url):
        return ""
    try:
        res = subprocess.run(
            [
                "curl",
                "-q",
                "-gsS",
                "-A",
                "FocusWeekly/1.0",
                "-H",
                "Accept: application/vnd.github.raw+json",
                "--proto",
                "=https",
                "--max-time",
                "6",
                "--max-filesize",
                "240000",
                "--connect-timeout",
                "3",
                "-w",
                "%{http_code}",
                url,
            ],
            capture_output=True,
            check=True,
            timeout=7,
            env={"PATH": "/usr/bin:/bin"},
        )
        if res.stdout[-3:] == b"200":
            return readme_text(res.stdout[:-3])
    except (OSError, subprocess.SubprocessError):
        pass
    return ""


def documents(rows):
    # GitHub Trending/Search is the sole authority for repository names.
    ids = [x["id"] for x in rows[:8] if x.get("url") == "https://github.com/" + x["id"]]
    with ThreadPoolExecutor(max_workers=4) as pool:
        return dict(zip(ids, pool.map(readme, ids)))


def reuse(data, previous):
    """A changed description invalidates a review, even for the same name."""
    for x in data["projects"] + data.get("rising", []):
        old = previous.get(x["id"])
        if (
            old
            and old.get("rawDescription") is not None
            and old["rawDescription"] == x.get("rawDescription", x.get("description"))
        ):
            x.update({k: old[k] for k in PROJECT_FIELDS if k in old})


def to_review(data, now):
    # Give new projects a turn instead of rewriting the same top three every six hours.
    def ready(x):
        return not x.get("reviewedAt") or now - dt.datetime.fromisoformat(
            x["reviewedAt"]
        ) > dt.timedelta(days=2)

    trend = [x for x in data["projects"] if ready(x)]
    new = [x for x in data.get("rising", []) if ready(x)]
    ordered = trend[:10] + new[:5] + trend[10:] + new[5:]
    return list({x["id"]: x for x in ordered}.values())[:15]


def remember(data, now):
    """Store source facts, never generated interpretations, for the next seven days."""
    rows = {}
    for x in data.get("briefings", []) + data.get("memory", []):
        if (
            not x.get("sourceUrl")
            or not guard.allowed(x["sourceUrl"])
            or x.get("conflict")
        ):
            continue
        if (
            not dt.timedelta()
            <= now - dt.datetime.fromisoformat(x["publishedAt"])
            < dt.timedelta(days=7)
        ):
            continue
        title = excerpt(x.get("originalTitle", x["title"]), 130)
        if not title:
            continue
        rows.setdefault(
            x["id"],
            dict(
                id=x["id"],
                source=x["source"],
                sourceUrl=x["sourceUrl"],
                title=title,
                publishedAt=x["publishedAt"],
            ),
        )
    return list(rows.values())[:180]


def terms(text):
    parts = re.findall(r"[a-z][a-z0-9.-]{2,}|[\u4e00-\u9fff]+", text.lower())
    common = set(
        "the and for has its that from are new this announces how china 中国 全球 公司 最新 发布 今年 首次 计划 宣布 投资 融资 市场 科技 智能 新增 今年".split()
    )
    tokens = set()
    for s in parts:
        if s[0].isascii():
            tokens.add(s.rstrip("."))
        else:
            tokens.update(s[i : i + 2] for i in range(len(s) - 1))
    return tokens - common


def prior_for(row, memory):
    head = row.get("originalTitle", row["title"])
    words = terms(head)
    candidates = []
    for x in memory:
        if (
            x["id"] == row["id"]
            or x["publishedAt"] >= row["publishedAt"]
            or head == x["title"]
        ):
            continue
        if (
            urlsplit(x["sourceUrl"]).path == urlsplit(row.get("sourceUrl", "")).path
            and x["source"] == row["source"]
        ):
            continue
        overlap = words & terms(x["title"])
        if len(overlap) >= 2 or any(len(w) >= 4 for w in overlap):
            candidates.append((len(overlap), x["publishedAt"], x))
    return max(candidates, key=lambda v: v[:2])[2] if candidates else None
