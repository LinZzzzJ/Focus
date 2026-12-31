"""Reviewed press images, project art and editorial stock. No arbitrary URL proxy."""
import hashlib
import os
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parent
PHOTOS = ["1518770660439-4636190af475","1517976487492-5750f3195933","1446776811953-b23d57bd21aa","1485827404703-89b55fcc595e","1558494949-ef010cbdcc31","1551288049-bebda4e38f71","1611974789855-9c2a0a7236a3","1518546305927-5a555bb7020d","1519669417670-68775a50919c","1535320903710-d993d3d77d29","1486406146926-c627a92ad1ab","1526304640581-d334cdbbf45e","1560518883-ce09059eeffa","1511818966892-d7d671e672a2","1486406146926-c627a92ad1ab","1529107386315-e1a2ed48a620","1511707171634-5f897ff02aa9","1516280440614-37939bbacd81","1510431269891-7e2ae3ea9e6b","1540575467063-178a50c2df87","1519389950473-47ba0277781c","1498050108023-c5249f4df085","1639322537228-f710d846310a","1531297484001-80022131f5a1","1511512578047-dfb367046420","1486312338219-ce68d2c6f44d","1550751827-4bd374c3f58b","1593508512255-86ab42a8e620","1535223289827-42f1e9919769","1494412519320-aa613dfb7738","1473341304170-971dccb5ac1e","1532601224476-15c79f2f7a51","1504711434969-e33886168f5c","1494412519320-aa613dfb7738","1511919884226-fd3cad34687c","1466611653911-95081537e5b7","1536599018102-9f803c140fc1","1508804185872-d7badad00f7d","1511818966892-d7d671e672a2","1446776653964-20c1d3a81b06"]
REPOS = {
    "nextlevelbuilder/ui-ux-pro-max-skill": "screenshots/website.png",
    "kalil0321/reverse-api-engineer": "assets/reverse-api-banner.png",
    "Thysrael/Horizon": "docs/assets/overview_en.png",
    "BitterSecurity/Decepticon": "assets/web-preview/01-workspace.png",
    "0x0funky/agent-sprite-forge": "src/banner.png",
    "google/GNM": "gnm/prediction/assets/teaser.png",
}
# Specific motifs precede broad subjects. A photo may only lead one story.
SCENES = {
    "算力": [4, 26, 0], "芯片": [0, 26], "机器人": [3], "穿戴": [27, 16],
    "编程": [21, 25, 23], "网络安全": [26, 22, 4], "航天": [1, 2, 39],
    "终端": [16, 23, 25], "能源": [30, 31, 35], "证券": [9, 6, 5],
    "信贷": [13, 10, 12], "数字货币": [7, 22], "贸易": [29], "语音": [17],
    "游戏": [24, 27], "发布会": [19, 17], "政策": [32, 10],
}
MOTIFS = [
    ("智能眼镜|智能穿戴|智能手表|wearable", [27, 16]),
    ("算力|机房|AI云|AI cloud|data cent(?:er|re)", [4, 26, 0]),
    ("火箭|发射|航天|rocket|artemis", [1, 2, 39]),
    ("卫星|太空|NASA|Earth|空间站", [2, 39, 1]),
    ("机器人|robot|物理 AI", [3, 0, 4]),
    ("麦克风|语音|音乐|audio|sound", [17, 19]),
    ("比特币|加密货币|bitcoin|crypto", [7, 22]),
    ("利率|美联储|美元|通胀|fed |inflation|rates?", [11, 13, 10]),
    ("银行|央行|bank|信贷|债券|逆回购", [13, 10, 11]),
    ("楼市|房价|housing|mortgage", [12, 10]),
    ("港股|恒指|恒生|香港", [36, 9, 5]),
    ("股|markets?|交易|stock|S&P|期货|指数|上市", [6, 9, 5, 36]),
    ("电力|输电|power grid", [30, 31]),
    ("能源|风电|光伏|energy", [35, 31, 30]),
    ("贸易|运输|关税|出口|trade|tariff", [29, 10]),
    ("半导体|芯片|晶圆|内存|chip|gpu|nvidia|英伟达", [0, 26, 4]),
    ("隐私|攻击|漏洞|安全|security|hack|privacy|cyber", [26, 4, 22]),
    ("手机|phone|android|苹果|移动|社交|meta|抖音", [16, 23, 25]),
    ("游戏|game|gaming", [24, 27]),
    ("代码|开源|桌面|软件|linux|浏览器|code|api|desktop|windows", [21, 23, 25]),
    ("会议|大会|峰会|发布会|summit", [19, 17]),
    ("大模型|AI|算力|agent|智能|cloud|gpt|claude|Gemini", [4, 22, 23, 21]),
]


def cache(root, key, source):
    from PIL import Image, ImageOps
    target = root / "media" / (key + ".webp")
    if target.exists():
        return
    with Image.open(source, formats=("JPEG", "PNG", "WEBP")) as im:
        w, h = im.size
        if w*h > 12500000 or w < 600 or h < 300 or not 0.8 <= w/h <= 3.2:
            raise ValueError("Unsuitable dimensions")
        im.thumbnail((1550, 1150))
        pic = ImageOps.exif_transpose(im).convert("RGBA")
        canvas = Image.new("RGB", pic.size, "#0a0b10")
        canvas.paste(pic, mask=pic.getchannel("A"))
        tmp = target.with_suffix(".part")
        canvas.save(tmp, "WEBP", quality=88, method=4)
        tmp.chmod(0o644)
        tmp.replace(target)


def download(url, output):
    subprocess.run(["curl", "-q", "--proto", "=https", "-fs", "--connect-timeout", "4",
                    "--max-time", "9", "--max-filesize", "8000000", "-o", str(output), url],
                   check=True, timeout=11, env={"PATH":"/usr/bin:/bin"})


def press(root, x):
    url = x.get("originalPhoto", "")
    if x.get("source") != "NASA" or not x.get("credit"):
        return None
    u = urlsplit(url)
    if u.scheme != "https" or u.netloc not in ("www.nasa.gov", "assets.science.nasa.gov"):
        return None
    if not u.path.startswith(("/wp-content/uploads/", "/dynamicimage/assets/")):
        return None
    key = hashlib.sha256(url.encode()).hexdigest()[:24]
    if not (root / "media" / (key + ".webp")).exists():
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "image"
            download(url, file)
            cache(root, key, file)
    return dict(key=key, label="报道原图 · " + x["credit"], link=x["sourceUrl"])


def assign(data, root):
    used = set()
    cover = (data.get("lens", {}).get("links") or [{}])[0].get("id")
    for x in sorted(data["briefings"], key=lambda row: row["id"] != cover):
        x.pop("photo", None)
        try:
            photo = press(root, x)
            if photo and photo["key"] not in used:
                x["photo"] = photo
                used.add(photo["key"])
                continue
        except Exception:
            pass
        text = x["title"] + " " + x.get("originalTitle", "")
        pool = SCENES.get(x.get("scene"), []) + [n for pattern, ids in MOTIFS if re.search(pattern, text, re.I) for n in ids]
        pool += ([10, 13, 5, 36, 9, 32, 29, 11, 6] if x["channel"] == "finance"
                 else [23, 4, 25, 21, 22, 0, 26, 19, 16, 32])
        for n in pool:
            key = "photo-" + str(n)
            if key not in used and (root / "media" / (key + ".webp")).is_file():
                x["photo"] = dict(key=key, label="主题配图 · Unsplash",
                                  link="https://images.unsplash.com/photo-" + PHOTOS[n])
                used.add(key)
                break
    for p in data["projects"] + data.get("rising", []):
        repo = p["id"]
        if repo in REPOS:
            key = "repo-" + repo.split("/")[1].lower()
            if (root / "media" / (key + ".webp")).is_file():
                p["photo"] = dict(key=key, label="项目原图 · " + repo,
                                  link="https://github.com/" + repo + "/blob/main/" + REPOS[repo])


def seed(root):
    """Preload the approved catalogue outside the deadline-sensitive feed job."""
    (root / "media").mkdir(exist_ok=True)
    for n in sorted({v for _, ids in MOTIFS for v in ids} | {32}):
        source = BASE / "shots" / (str(n) + ".jpg")
        try:
            if source.exists():
                cache(root, "photo-" + str(n), source)
            else:
                with tempfile.TemporaryDirectory() as tmp:
                    f = Path(tmp) / "image"
                    download("https://images.unsplash.com/photo-"+PHOTOS[n]+"?w=1280&fit=crop&h=800&q=82", f)
                    cache(root, "photo-" + str(n), f)
        except Exception:
            print("Unavailable photo", n)
    for repo, path in REPOS.items():
        name = repo.split("/")[1]
        key = "repo-" + name.lower()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                for suffix, rel in [(".txt", "LICENSE"), (".png", path)]:
                    f = BASE / "assets" / (name + suffix)
                    if not f.exists():
                        f = Path(tmp) / ("asset" + suffix)
                        download("https://raw.githubusercontent.com/"+repo+"/main/"+rel, f)
                    if suffix == ".txt":
                        license_text = f.read_text()
                        if not ("MIT License" in license_text or "Apache License" in license_text):
                            raise ValueError("Unreviewed license")
                        (root / "media" / (key + ".txt")).write_text(license_text)
                    else:
                        cache(root, key, f)
        except Exception:
            print("Unavailable project", name)


if __name__ == "__main__":
    seed(Path(os.environ.get("SIGNAL_DIR", "/var/lib/focus")))
