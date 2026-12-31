import datetime as dt
import tempfile
from pathlib import Path
from unittest import TestCase, mock
import os
from ops import edition as job


class Scheduler(TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.enterContext(mock.patch.object(job, "ROOT", Path(d.name)))
        self.enterContext(mock.patch.dict(os.environ, {}, clear=True))
        self.enterContext(mock.patch.object(job, "SOURCES", {"A": "a", "B": "b"}))
        self.enterContext(mock.patch.object(job, "fetch", return_value=b"<html></html>"))
        self.enterContext(
            mock.patch.object(
                job,
                "rss",
                side_effect=lambda name: [
                    dict(
                        id=name + str(i),
                        title=("ABCDEF" if name == "A" else "XYZHJK")[i] * 8,
                        publishedAt=job.STAMP,
                    )
                    for i in range(6)
                ],
            )
        )
        self.fallback = self.enterContext(
            mock.patch.object(
                job,
                "rising",
                return_value=[dict(id=str(i), description=str(i)) for i in range(8)],
            )
        )

    def run_at(self, hour, minute=0):
        instant = dt.datetime(
            2027, 1, 4, hour, minute, tzinfo=dt.timezone(dt.timedelta(hours=8))
        )
        with (
            mock.patch.object(job, "NOW", instant),
            mock.patch.object(job, "STAMP", instant.isoformat()),
        ):
            job.main()

    def test_release_and_immutable_archive(self):
        self.run_at(7, 59)
        self.assertFalse((job.ROOT / "morning.json").exists())
        self.run_at(8)
        self.assertEqual(len(job.read("morning.json", {})["items"]), 6)
        self.assertFalse(job.read("live.json", {})["weeks"])
        self.run_at(9)
        original = job.read("2027-01-04.json", {})
        self.assertEqual(original["method"], "new")
        self.run_at(9, 15)
        self.run_at(12)
        self.assertEqual(job.read("2027-01-04.json", {}), original)
        self.assertEqual(self.fallback.call_count, 3)
        self.assertEqual(job.rss.call_count, 4)

    def test_source_failure_preserves_rows_and_recovers(self):
        self.run_at(9)
        old = job.read("live.json", {})
        self.fallback.return_value = []
        with self.assertRaises(SystemExit):
            self.run_at(12)
        self.assertEqual(job.read("live.json", {})["projects"], old["projects"])
        self.assertTrue((job.ROOT / "alert.json").exists())
        self.fallback.return_value = old["projects"]
        self.run_at(12, 15)
        self.assertFalse((job.ROOT / "alert.json").exists())

    def test_api_budget(self):
        state = {"paid": job.NOW.strftime("%Y%m%d") + str(job.NOW.hour // 6)}
        with mock.patch.dict(os.environ, {"DEEPSEEK_API_KEY": "fixture"}):
            job.editorial({}, state)
        job.fetch.assert_not_called()


    def test_search_recovery_only_refreshes_rising(self):
        with mock.patch.object(job,"trending",return_value=[dict(id=str(k)) for k in range(8)]) as trend:
            fresh = self.fallback.return_value
            self.fallback.side_effect = [[],fresh]
            with self.assertRaises(SystemExit):
                self.run_at(10)
            self.assertTrue(job.read("schedule.json",{})["retryRising"])
            self.run_at(10,15)
            self.assertNotIn("retryRising",job.read("schedule.json",{}))
            self.assertEqual(self.fallback.call_count,2)
            self.assertEqual(job.rss.call_count,2)
            trend.assert_called_once()


class ChinaNews(TestCase):
    def test_subject_is_not_publisher_country(self):
        self.assertEqual(job.channel("36氪", "美国芯片厂公布财报", ""), "global")
        self.assertEqual(job.channel("36氪", "恒生科技指数午间休盘", "香港"), "finance")
        self.assertEqual(job.channel("中国新闻网财经", "央行开展逆回购", ""), "finance")
        self.assertEqual(job.channel("IT之家", "华为发布新一代芯片", ""), "china")

    def test_balanced_when_foreign_feeds_dominate(self):
        from collections import Counter
        rows = [{"region": region, "channel": channel}
                for region in ("world", "cn")
                for channel in ("tech", "finance")
                for _ in range(30 if region == "world" else 8)]
        picked = job.balance_news(rows)
        self.assertEqual(Counter((x["region"], x["channel"]) for x in picked),
                         {("cn","tech"):6, ("world","tech"):6, ("cn","finance"):4, ("world","finance"):4})
        self.assertEqual([x["region"] for x in picked[:6]].count("cn"),3)
        self.assertEqual(job.balance_news(rows[:20]),[])

    def test_foreign_outlet_covering_domestic_company(self):
        self.assertEqual(job.classify("TechCrunch", "XPeng bets on robots", ""), ("cn","tech"))
        self.assertEqual(job.classify("MarketWatch", "US stocks rise", ""), ("world","finance"))

    def test_untrusted_images_not_requested(self):
        from ops.pictures import press
        for url in ("https://example.com/wp-content/uploads/x.jpg", "https://www.nasa.gov@example.com/photo.jpg", "http://www.nasa.gov/wp-content/uploads/foo.jpg"):
            with mock.patch("ops.pictures.download") as fetch:
                self.assertIsNone(press(Path("/"),dict(credit="NASA",source="NASA",originalPhoto=url)))
                fetch.assert_not_called()

    def test_repeated_model_release_across_sources(self):
        def article(key, title):
            return {"id": key, "title": title, "publishedAt": job.STAMP}
        rows = job.unique([
            [article("1", "阿里发布语音模型 Qwen-Audio-4")],
            [article("2", "实测 Qwen-Audio-4，新一代音频能力")],
            [article("3", "Qwen-Audio-5 新版本")],
        ])
        self.assertEqual([x["id"] for x in rows], ["1","3"])
