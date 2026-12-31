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


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch()
        for narrow in (False, True):
            check(chromium, int(sys.argv[1]) if len(sys.argv) > 1 else 3000, narrow)
        chromium.close()
