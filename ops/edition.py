"""One writer, atomic snapshots. No user data or server credentials in published files."""

import concurrent.futures as futures
import datetime as dt
import email.utils
import fcntl
import hashlib
import http.client
import json
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from itertools import zip_longest
from pathlib import Path

if __package__:
    from . import editor, evidence, guard
else:
    import editor
    import evidence
    import guard

from bs4 import BeautifulSoup

ROOT = Path(os.environ.get("SIGNAL_DIR", "/var/lib/focus"))
NOW = dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))
STAMP = NOW.isoformat(timespec="seconds")
SOURCES = {
    "CNBC Markets": "https://www.cnbc.com/id/10000664/device/rss/rss.html",
    "CNBC Tech": "https://www.cnbc.com/id/19854910/device/rss/rss.html",
    "CNBC Economy": "https://www.cnbc.com/id/20910258/device/rss/rss.html",
    "MarketWatch": "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    "NASA": "https://www.nasa.gov/feed/",
    "中国新闻网财经": "https://www.chinanews.com.cn/rss/finance.xml",
    "钛媒体": "https://www.tmtpost.com/rss",
    "IT之家": "https://www.ithome.com/rss/",
    "36氪": "https://www.36kr.com/feed",
    "TechCrunch": "https://techcrunch.com/feed/",
    "The Verge": "https://www.theverge.com/rss/index.xml",
    "OpenAI": "https://openai.com/news/rss.xml",
    "Apple": "https://www.apple.com/newsroom/rss-feed.rss",
}


def write(name, data):
    p = ROOT / name
    tmp = p.with_suffix(".part")
    tmp.write_text(json.dumps(data, ensure_ascii=False))
    tmp.chmod(0o600)
    tmp.replace(p)


def read(name, default):
    p = ROOT / name
    return json.loads(p.read_text()) if p.exists() else default


def fetch(url, payload=None):
    if payload:
        if url != "https://api.deepseek.com/chat/completions":
            raise ValueError("Invalid editor endpoint")
        conn = http.client.HTTPSConnection("api.deepseek.com", timeout=120)
        try:
            conn.request(
                "POST",
                "/chat/completions",
                json.dumps(payload, ensure_ascii=False).encode(),
                {
                    "Authorization": "Bearer " + guard.key(),
                    "Content-Type": "application/json",
                },
            )
            response = conn.getresponse()
            raw = response.read(1000001)
            if response.status != 200 or len(raw) > 1000000:
                raise ValueError("Editor unavailable")
            return raw
        finally:
            conn.close()
    if not guard.allowed(url):
        raise ValueError("Unknown source")
    result = subprocess.run(
        [
            "curl",
            "-q",
            "-sS",
            "--proto",
            "=https",
            "--max-filesize",
            "4000000",
            "--connect-timeout",
            "7",
            "--max-time",
            "18",
            "-A",
            "FocusWeekly/1.0",
            "-w",
            "%{http_code}",
            url,
        ],
        env={"PATH": "/usr/bin:/bin"},
        capture_output=True,
        check=True,
        timeout=21,
    ).stdout
    if result[-3:] in (b"403", b"429"):
        raise PermissionError("Provider refused request")
    if result[-3:] != b"200":
        raise ValueError("Unexpected feed status")
    return result[:-3]


def topic(s):
    for tag, pattern in [
        ("embodied-ai", "具身|embodied"),
        ("robotics", "机器人|robot|无人机"),
        ("semiconductors", "半导体|芯片|chip|gpu|nvidia|晶圆|英伟达"),
        ("materials", "电池|材料|battery|material"),
        ("ai", r"ai\b|agent|llm|模型|智能|gpt|claude|gemini|推理|深度学习|算力"),
        (
            "consumer-electronics",
            "苹果|手机|硬件|apple|phone|耳机|谷歌|小米|电脑|相机|三星|android|macbook|华为",
        ),
        ("data", "database|数据|postgres"),
    ]:
        if re.search(pattern, s, re.I):
            return tag
    return "developer-tools"


def project(name, language, description, total, stars):
    owner, repo = name.split("/")
    return dict(
        id=name,
        owner=owner,
        name=repo,
        language=language or "Other",
        description=description[:300],
        totalStars=total,
        weeklyStars=stars,
        url="https://github.com/" + name,
        domain=topic(repo + " " + description),
        topics=[],
    )


def trending(page):
    rows = []
    for row in BeautifulSoup(page, "html.parser").select("article.Box-row"):
        link = row.select_one("h2 a[href]")
        stars = row.select_one('a[href$="/stargazers"]')
        gain = re.search(r"([\d,]+) stars? this week", row.get_text(" ", strip=True))
        if not (link and stars and gain):
            continue
        lang = row.select_one("[itemprop=programmingLanguage]")
        rows.append(
            project(
                link["href"].strip("/"),
                lang.text.strip() if lang else "",
                row.p.get_text(strip=True) if row.p else "",
                int(stars.get_text(strip=True).replace(",", "")),
                int(gain[1].replace(",", "")),
            )
        )
    return sorted(rows, key=lambda x: -x["weeklyStars"])


def rising():
    for delay in (0, 3, 9):
        time.sleep(delay)
        try:
            items = recent_projects()
            if len(items) >= 5:
                return items
        except PermissionError:
            print("GitHub search unavailable; defer to timer", flush=True)
            return []
        except Exception as err:
            print(
                "GitHub API",
                type(err).__name__,
                getattr(err, "returncode", 0),
                flush=True,
            )
    return []


def recent_projects():
    start = (NOW.date() - dt.timedelta(days=6)).isoformat()
    url = (
        "https://api.github.com/search/repositories?q=created:%3E="
        + start
        + "&sort=stars&order=desc&per_page=30"
    )
    return [
        project(
            x["full_name"],
            x["language"],
            x["description"] or "",
            x["stargazers_count"],
            0,
        )
        for x in json.loads(fetch(url))["items"]
        if not x["fork"]
    ]


def clean(s):
    if "<" not in (s or ""):
        return " ".join((s or "").split())[:420]
    return " ".join(BeautifulSoup(s or "", "html.parser").stripped_strings).strip()[
        :420
    ]


def channel(source, title, summary):
    if source not in {"中国新闻网财经", "36氪", "IT之家", "钛媒体"}:
        return "global"
    domestic = re.search(
        r"中国|我国|国内|国产|人民币|中国人民银行|恒指|恒生|A股|港股|港交所|上交所|深交所|科创板|创业板|北交所|工信部|证监会|"
        r"上海|北京|深圳|杭州|广州|香港|华为|小米|阿里|美团|百度|腾讯|字节|比亚迪|小鹏|宁德时代|"
        r"中芯|澜起|京东方|长江存储|大疆|科大讯飞|千问|智谱|深度求索|宇树|DeepSeek|Qwen|鸿蒙",
        title + " " + summary[:110],
        re.I,
    )
    if title.startswith("央行") and source == "中国新闻网财经":
        domestic = True
    if not domestic:
        return "global"
    if re.search(
        r"恒指|恒生|收盘|休盘|证券交易|融资|投资|基金|IPO|上市|港交所|股市|股票|A股|港股|市场收盘|资本市场|证券|货币|债券|银行|财报|利润|净利|并购|利率|支付|金融|央行|汇率|增持|回购",
        title,
        re.I,
    ):
        return "finance"
    if re.search("订立.*合同|业绩公告|拟收购", title):
        return "finance"
    return (
        "china"
        if topic(title) != "developer-tools"
        or re.search(
            "航天|火箭|卫星|软件|操作系统|新能源|开源|科技|内存|量产|半导体", title
        )
        else "global"
    )


def classify(source, title, summary):
    legacy = channel(source, title, "")
    if re.search(
        "猎奇智能|原力灵机|山高新能源|芯天下|西藏|澜起|深交所|北交所|港交所|恒指|恒生|我国|中国|国内",
        title,
    ):
        legacy = channel(source, title + " 中国", summary)
        if legacy == "global":
            legacy = "china"
    if legacy == "global" and re.search(
        r"大疆|拓竹|长江存储|智元机器人|小鹏|比亚迪|宁德时代|宇树|华为|小米|阿里云|小红书|科创板|中芯国际|中国移动|工信部|证监会",
        title,
    ):
        legacy = "china"
    if source in ("36氪", "钛媒体", "IT之家", "中国新闻网财经") and legacy == "global":
        # A Chinese byline is not proof that an event took place in China or overseas.
        return "unknown", "tech"
    region = "cn" if legacy in ("china", "finance") else "world"
    if re.search(
        r"\b(china|chinese|shanghai|shenzhen|hong kong|beijing|huawei|alibaba|tencent|byd|xiaomi|xpeng|deepseek)\b",
        title,
        re.I,
    ):
        region = "cn"

    finance = (
        legacy == "finance"
        or re.search("合同|港交所|出口到", title)
        or source in ("CNBC Markets", "CNBC Economy")
        or re.search(
            r"\b(stock|stocks|dow|bonds?|shares?|finance|prices?|funding|markets?|fed|bank|banks|inflation|rates?|gdp|investors?|earnings|economy|capital|revenue|billion|profit|investment)\b|股价|融资|财报|央行|利率|美股|债券|投资|银行|市值|净利润",
            title,
            re.I,
        )
    )
    # Syndicated stories often land in a different feed from their subject.
    if re.search(
        r"\b(loans?|lenders?|PMI|credit|investing|gold prices?|crypto|tariffs?|tariff|factory activity|unemployment)\b|贷款|信贷|黄金价格|贵金属|制造业采购经理|监管.*交易",
        title,
        re.I,
    ):
        finance = True
    elif re.search(
        r"\b(air taxis|robotaxi|operating systems?|wearables|chips?|satellites?|launches|updates?)\b",
        title,
        re.I,
    ) and not re.search(
        r"\b(revenue|profit|funding|shares?|investors?|billion|earnings|stock|IPO)\b",
        title,
        re.I,
    ):
        finance = False
    return region, "finance" if finance else "tech"


def balance_news(rows, count=20):
    # Select matched pairs within each desk before interleaving desks.
    if not rows or not all("region" in x for x in rows):
        return rows[:count]
    desks = {}
    for desk, quota in (("tech", 6), ("finance", 4)):
        groups = [
            [x for x in rows if x["channel"] == desk and x["region"] == r]
            for r in ("cn", "world")
        ]
        desks[desk] = list(zip(*groups))[:quota]
    pairs = []
    for i in range(6):
        for desk in ("tech", "finance"):
            if i < len(desks[desk]):
                pair = desks[desk][i]
                pairs.append(pair if desk == "tech" else pair[::-1])
    return [x for pair in pairs for x in pair][:count]


def rss(source):
    raw = fetch(SOURCES[source])
    if b"<!ENTITY" in raw or b"<!DOCTYPE" in raw:
        return []
    doc = ET.fromstring(raw)
    for e in doc.iter():
        e.tag = e.tag.split("}")[-1]
    output = []
    for e in (doc.findall(".//item") or doc.findall(".//entry"))[:40]:
        try:
            title = clean(e.findtext("title"))
            link = (e.findtext("link") or e.find("link").get("href", "")).strip()
            date = (
                e.findtext("pubDate")
                or e.findtext("published")
                or e.findtext("updated")
            )
            try:
                date = dt.datetime.fromisoformat(
                    re.sub(r" +([+-][0-9]{4})$", r"\1", date.replace("Z", "+00:00"))
                )
            except ValueError:
                date = email.utils.parsedate_to_datetime(date)
            summary = clean(e.findtext("description") or e.findtext("summary") or "")
            if not (
                title
                and guard.allowed(link)
                and not guard.INSTRUCTION.search(title + " " + summary)
                and dt.timedelta(0) <= NOW - date < dt.timedelta(days=8)
            ):
                continue
            region, section = classify(source, title, summary)
            if region == "unknown" and not re.search(
                "芯片|机器人|具身|算力|大模型|开源|半导体|人工智能|航天|AI|自动驾驶|GPU|智能硬件",
                title,
                re.I,
            ):
                continue
            kind = "finance" if section == "finance" else topic(title)
            if (
                source not in ("NASA", "CNBC Tech")
                and kind == "developer-tools"
                and not re.search(
                    "开源|编程|软件|航天|卫星|火箭|算力|大疆|拓竹|比亚迪|智能硬件|自动驾驶|工信部|电子信息|linux|开发|浏览器|github|developer|security|space",
                    title,
                    re.I,
                )
            ):
                continue
            if re.search(
                "红包|立减|到手价|求购|老股份额|限时|优惠券|特价|京东|低至|促销|deals|折扣",
                title,
                re.I,
            ):
                continue
            if source == "MarketWatch" and section != "finance":
                continue
            original = {}
            if source == "NASA":
                markup = BeautifulSoup(e.findtext("encoded") or "", "html.parser")
                credit = markup.select_one("[class*=credit]")
                image = markup.select_one("img[src]")
                if (
                    credit
                    and image
                    and re.fullmatch(
                        r"(?:Credit: )?NASA(?: Earth Observatory/[a-zA-Z .-]+| CSDA Program)?",
                        credit.get_text(strip=True),
                    )
                    and not re.search("meatball|logo", image["src"], re.I)
                ):
                    original = {
                        "originalPhoto": image["src"],
                        "credit": credit.get_text(strip=True),
                    }
                else:
                    continue
            output.append(
                dict(
                    **original,
                    id=hashlib.sha256(link.encode()).hexdigest()[:16],
                    title=title[:130],
                    source=source,
                    sourceUrl=link,
                    summary=summary[:360],
                    topic=kind,
                    channel=section,
                    region=region,
                    originalTitle=title[:130],
                    publishedAt=date.astimezone(NOW.tzinfo).isoformat(),
                )
            )
        except (ValueError, AttributeError, TypeError):
            continue
    ordered = sorted(output, key=lambda x: x["publishedAt"], reverse=True)
    return [x for x in ordered if x["region"] != "unknown"][:12] + [
        x for x in ordered if x["region"] == "unknown"
    ][:3]


def unique(batches, *, expand=False):
    result = []
    seen = set()
    models = {}
    for batch in zip_longest(*batches):
        for x in sorted(
            filter(None, batch), key=lambda a: a["publishedAt"], reverse=True
        ):
            title = re.sub(r"\W", "", x["title"].lower())
            model = re.search(
                r"(?:qwen|gpt|deepseek|gemini|claude)(?:[- ][a-z]+){0,3}[- ]?\d+(?:\.\d+)?",
                x["title"],
                re.I,
            )
            key = re.sub(r"[- ]", "", model[0].lower()) if model else None
            grams = {title[i : i + 3] for i in range(len(title) - 2)}
            # A release and a report about a different event involving that model
            # are not duplicates. Preserve alternatives for the editor.
            prior = models.get(key) if not expand else None
            prior = prior or next(
                (
                    a
                    for a, b in result
                    if len(grams & b) > (0.62 if expand else 0.45) * len(grams | b)
                ),
                None,
            )
            if prior:
                if x.get("source") and prior["source"] != x["source"]:
                    prior.setdefault("related", []).append(
                        dict(
                            source=x["source"],
                            sourceUrl=x["sourceUrl"],
                            title=x["title"],
                        )
                    )
                    a, b = editor.numbers(x["title"]), editor.numbers(prior["title"])
                    if a and b and a != b:
                        prior["conflict"] = True
                continue
            if x["id"] in seen:
                continue
            seen.add(x["id"])
            if key:
                models[key] = x
            result.append((x, grams))
    rows = [x for x, _ in result]
    if not expand or not all(x.get("region") for x in rows):
        return balance_news(rows)
    # A larger, desk-diverse pool enters the model before the final 1:1 cut.
    candidates = []
    for channel, limit in (("tech", 12), ("finance", 8)):
        for region in ("cn", "world"):
            queue = [
                x for x in rows if x["channel"] == channel and x["region"] == region
            ]
            candidates.extend(queue[:limit])
    # Uncertain stories can only fill unused places in the candidate pool.
    # They never pass the final pair filter without grounded attribution.
    candidates.extend(
        [x for x in rows if x["region"] == "unknown"][: min(6, 40 - len(candidates))]
    )
    return candidates


def editorial(data, state, candidates=None):
    editor.run(
        data, state, NOW, write, fetch, balance_news, candidates, evidence.documents
    )


def morning(data, date):
    # Keep citations usable in the six-item morning edition without sacrificing pairs.
    rows = data["briefings"]
    lens = data.get("lens", {})
    ids = {a["id"] for a in lens.get("links", [])}
    pairs = [rows[i : i + 2] for i in range(0, len(rows), 2)]
    pairs.sort(key=lambda pair: not any(x["id"] in ids for x in pair))
    items = [x for pair in pairs[:3] for x in pair]
    result = {"date": date, "items": items}
    if ids and ids.issubset({x["id"] for x in items}):
        result["lens"] = lens
    return result


def due(now):
    day = now.date()
    monday = day - dt.timedelta(days=day.weekday())
    return {
        "projects": f"{day}-{now.hour // 3}",
        "news": f"{day}-{now.hour // 6}",
        "daily": str(day) if now.hour >= 8 else None,
        "issue": str(monday) if now.weekday() or now.hour >= 9 else None,
    }


def main():
    ROOT.mkdir(exist_ok=True, parents=True)
    with (ROOT / "writer.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if "--publish-only" not in sys.argv:
            update()
        else:
            guard.publish(ROOT)


def update():
    state = read("schedule.json", {})
    data = read("live.json", dict(projects=[], briefings=[], weeks=[]))
    slots = due(NOW)

    def need(k):
        return slots[k] and state.get(k) != slots[k]

    force = "--refresh" in sys.argv
    if (
        not force
        and not state.get("retryRising")
        and not state.get("aiFailure")
        and not any(need(k) for k in slots)
        and (ROOT / "live.json").exists()
    ):
        print("Current edition is up to date")
        return
    errors = []
    candidates = None
    previous = (
        {p["id"]: p for p in data.get("rising", []) + data["projects"]}
        if data.get("projects")
        else {}
    )
    with futures.ThreadPoolExecutor(8) as pool:
        feeds = (
            {s: pool.submit(rss, s) for s in SOURCES} if need("news") or force else {}
        )
        if state.get("retryRising") and not need("projects") and not force:
            additional = rising()
            if additional:
                data.update(rising=additional, risingAt=STAMP)
                state.pop("retryRising", None)
            else:
                errors.append("GitHub search")
        if need("projects") or force:
            state.pop("retryRising", None)
            fallback = pool.submit(rising)
            result = []
            try:
                result = trending(fetch("https://github.com/trending?since=weekly"))
            except Exception:
                pass
            if len(result) >= 5:
                data.update(projects=result, projectAt=STAMP, method="trend")
                additional = fallback.result()
                if additional:
                    data.update(rising=additional, risingAt=STAMP)
                else:
                    state["retryRising"] = True
                    errors.append("GitHub search")
            else:
                try:
                    fresh = fallback.result()
                    if len(fresh) < 5:
                        raise ValueError()
                    data.update(rising=fresh, risingAt=STAMP)
                    if (
                        not data["projects"]
                        or data.get("method") == "new"
                        or (NOW - dt.datetime.fromisoformat(data["projectAt"])).days
                        >= 1
                    ):
                        data.update(projects=fresh, projectAt=STAMP, method="new")
                except Exception:
                    errors.append("GitHub")
            if "GitHub" not in errors:
                state["projects"] = slots["projects"]
        if feeds:
            batches = []
            for name, f in feeds.items():
                try:
                    rows = f.result()
                    if rows:
                        batches.append(rows)
                except Exception:
                    pass
            candidates = unique(batches, expand=True)
            news = balance_news(candidates)
            if len(news) >= 5 and len(batches) >= 2:
                data["memory"] = evidence.remember(data, NOW)
                data.pop("lens", None)
                data.update(briefings=news, newsAt=STAMP)
                state["news"] = slots["news"]
                data.pop("editedAt", None)
            else:
                errors.append("RSS")
    if len(data["projects"]) < 5 or len(data["briefings"]) < 5:
        raise SystemExit("Insufficient sources. Retaining last snapshot.")
    evidence.reuse(data, previous)
    if "RSS" not in errors and (
        feeds or not data.get("editedAt") or state.get("aiFailure")
    ):
        try:
            before = state.get("paid")
            editorial(data, state, candidates)
            if state.get("paid") != before:
                state.pop("aiFailure", None)
        except Exception as exc:
            print("AI edition skipped:", type(exc).__name__, flush=True)
            state["aiFailure"] = STAMP
    if state.get("aiFailure"):
        errors.append("DeepSeek")
    # Only record observed totals. Repeated checks in a slot do not add samples.
    history = read("stars.json", {})
    keep = {}
    for group, updated in (("projects", "projectAt"), ("rising", "risingAt")):
        for p in data.get(group, []):
            if "totalStars" not in p:
                continue
            points = dict(history.get(p["id"], {}))
            points[data[updated][:10]] = p["totalStars"]
            points = dict(sorted(points.items())[-7:])
            keep[p["id"]] = points
            p["history"] = list(points.values())
    write("stars.json", keep)
    data["week"] = "live"
    data["updatedAt"] = max(data["newsAt"], data["projectAt"], data.get("risingAt", ""))
    data["demo"] = False
    if (feeds or need("projects") or force) and (ROOT / "media").exists():
        try:
            if __package__:
                from .pictures import assign
            else:
                from pictures import assign
            assign(data, ROOT)
        except Exception as exc:
            print("Image fallback:", type(exc).__name__)
    if need("daily") and "RSS" not in errors:
        data["daily"] = morning(data, slots["daily"])
        write("morning.json", data["daily"])
        state["daily"] = slots["daily"]
    if need("issue") and all(
        NOW - dt.datetime.fromisoformat(data[k]) < dt.timedelta(hours=24)
        for k in ("projectAt", "newsAt")
    ):
        issue = slots["issue"]
        if not (ROOT / (issue + ".json")).exists():
            archive = dict(data, week=issue, issuedAt=STAMP)
            archive.pop("memory", None)
            if (
                archive.get("risingAt", "") > archive["projectAt"]
                and (NOW - dt.datetime.fromisoformat(archive["projectAt"])).days >= 1
            ):
                archive.update(
                    projects=archive["rising"],
                    method="new",
                    projectAt=archive["risingAt"],
                )
            write(issue + ".json", archive)
        state["issue"] = issue
    if need("issue"):
        errors.append("Publication")
    data["weeks"] = sorted([p.stem for p in ROOT.glob("????-??-??.json")], reverse=True)
    data["warnings"] = errors
    if errors:
        write("alert.json", dict(at=STAMP, services=errors))
    else:
        (ROOT / "alert.json").unlink(missing_ok=True)
    write("live.json", data)
    guard.publish(ROOT)
    write("schedule.json", state)
    print(
        STAMP,
        len(data["projects"]),
        len(data["briefings"]),
        data["method"],
        errors,
        flush=True,
    )
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
