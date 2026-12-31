"""Exercise a local production build with synthetic weekly responses."""

import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ARCHIVE = "2026-12-21"


def check(browser, port, mobile):
    page = browser.new_page(
        viewport={"width": 390 if mobile else 1366, "height": 844},
        has_touch=mobile,
        is_mobile=mobile,
        reduced_motion="reduce",
    )
    requests = []

    def feed(route):
        week = parse_qs(urlsplit(route.request.url).query).get("week", ["live"])[0]
        requests.append(week)
        if week == ARCHIVE and requests.count(week) == 1:
            route.fulfill(status=503, json={})
            return
        projects = [
            {
                "id": f"demo/{week}-{i}",
                "name": f"{week}-{i}",
                "owner": "demo",
                "description": "合成项目",
                "audience": "开发者",
                "example": "整理新闻",
                "caution": "核实权限",
                "language": "Go" if i % 2 else "Python",
                "totalStars": i + 200,
                "weeklyStars": i,
                "domain": "other",
                "url": "https://example.org/",
            }
            for i in range(200)
        ]
        route.fulfill(
            json={
                "week": week,
                "weeks": [ARCHIVE],
                "updatedAt": "2026-12-28T00:00:00Z",
                "projects": projects,
                "demo": False,
                "briefings": [
                    {
                        "id": "news",
                        "title": "示例新闻",
                        "summary": "摘要",
                        "source": "示例",
                        "topic": "other",
                        "sourceUrl": "https://example.org/",
                    }
                ],
            }
        )

    page.route("**/api/weekly*", feed)
    page.goto(f"http://127.0.0.1:{port}/")
    rows = page.locator(".row")
    expect(rows).to_have_count(10)
    expect(page.locator(".channels button")).to_have_text(["全部", "科技", "金融"])
    expect(page.locator(".dispatch p")).to_have_count(0)
    expect(page.locator(".cards button")).to_have_count(5)
    expect(page.get_by_label("暂停轮播")).to_have_count(0)
    page.locator("#rank .more").click()
    expect(rows).to_have_count(200)
    page.get_by_label("下一条").click()
    expect(page.locator("h1")).to_have_text("示例新闻")
    expect(page.locator(".art")).to_have_css("animation-name", "none")
    page.locator("#search").fill("live-19")
    expect(rows).to_have_count(11)
    rows.first.click()
    expect(page.locator(".insight")).to_contain_text("核实权限")
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).to_have_count(0)
    picker = page.get_by_label("历史周刊")
    picker.select_option(ARCHIVE)
    expect(page.locator(".alert")).to_be_visible()
    expect(page.locator(".issue span")).to_have_text("往期周刊")
    expect(rows).to_have_count(11)
    page.locator(".alert").click()
    expect(rows.first.locator(".info p")).to_have_text(ARCHIVE + "-0")
    picker.select_option("live")
    expect(rows.first.locator(".info p")).to_have_text("live-0")
    picker.select_option(ARCHIVE)
    expect(rows.first.locator(".info p")).to_have_text(ARCHIVE + "-0")
    assert requests == ["live", ARCHIVE, ARCHIVE], requests
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()


def check_reader(browser, port, mobile):
    page = browser.new_page(
        viewport={"width": 375 if mobile else 1366, "height": 844},
        has_touch=mobile,
        is_mobile=mobile,
        color_scheme="dark" if mobile else "light",
        reduced_motion="reduce",
    )
    requests = []
    faults = []
    page.on("pageerror", lambda e: faults.append(str(e)))
    page.on("request", lambda r: requests.append(r.url))
    articles = [
        dict(
            id=str(i),
            title=title,
            summary="可核实摘要",
            channel=category,
            source="新闻源" + str(i),
            sourceUrl="https://example.org/entry",
            why="可查验的变化",
            effect="可能对读者有影响",
            watch="观察新进展",
        )
        for i, (title, category) in enumerate(
            [("芯片试制", "tech"), ("企业融资", "finance")]
        )
    ]
    articles[0].update(
        change="进入了试制流程",
        previous={
            "title": "前期计划",
            "sourceUrl": "https://example.org/past",
            "publishedAt": "2026-12-28T01:00:00Z",
        },
    )
    lens = dict(
        question="产能变化能改善交付吗？",
        answer="需要核对当前订单",
        counter="如果需求下滑，结论会改变",
        watch="比较交付周期",
        links=[dict(id=str(i), quote="来自报道的摘录") for i in range(2)],
    )
    edition = dict(
        week="live",
        weeks=[],
        updatedAt="2026-12-31T01:00:00Z",
        newsAt="2026-12-31T01:00:00Z",
        briefings=articles,
        lens=lens,
        daily=dict(date="2026-12-31", items=articles, lens=lens),
        projects=[
            dict(
                id="test/Parser",
                name="Parser",
                owner="test",
                description="解析表格",
                example="提取表头",
                tasks=["解析文档"],
                audience="用户",
                trial="验证表头",
                usedReadme=True,
                language="Go",
                totalStars=32,
                weeklyStars=8,
                domain="data",
                url="https://example.org/",
            )
        ],
    )
    page.route("**/api/weekly*", lambda r: r.fulfill(json=edition))
    page.goto(f"http://127.0.0.1:{port}/")
    expect(page.locator("h1")).to_have_text(lens["question"])
    panel = page.locator("#reader")
    page.get_by_text("看分析与依据").click()
    expect(panel).to_be_focused()
    panel.get_by_text("换个角度").click()
    expect(panel.locator(".angle p")).to_have_text(lens["counter"])
    panel.get_by_text("如何验证").click()
    expect(panel.locator(".angle p")).to_have_text(lens["watch"])
    panel.locator(".proof button").first.click()
    expect(page.locator("dialog .previous-story a")).to_have_attribute(
        "href", "https://example.org/past"
    )
    page.keyboard.press("Escape")
    panel.get_by_text("金融", exact=True).click()
    panel.get_by_text("影响谁", exact=True).click()
    expect(panel.locator(".angle p")).to_have_text(articles[1]["effect"])
    page.get_by_text("按任务选工具").click()
    search = page.get_by_label("按任务匹配项目")
    search.fill("local-only-fixture")
    expect(page.locator("#advisor p")).to_contain_text("暂无匹配")
    search.fill("我想解析文档")
    page.locator(".matches button").first.click()
    expect(page.locator(".insight")).to_contain_text("验证表头")
    expect(page.locator(".insight")).to_contain_text("README")
    page.keyboard.press("Escape")
    page.get_by_text("早报", exact=True).click()
    expect(page.locator("#morning-reader")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not faults, faults
    assert all(
        url.startswith(f"http://127.0.0.1:{port}/") and "local-only-fixture" not in url
        for url in requests
    )
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch()
        for narrow in (False, True):
            port = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
            check(chromium, port, narrow)
            check_reader(chromium, port, narrow)
        chromium.close()
