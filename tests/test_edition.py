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
        self.assertEqual(len(job.read("morning.json", {})["items"]), 3)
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
