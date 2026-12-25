import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import patch

from marathon_ml.config import Config, ROOT, catalog_dir
from marathon_ml.evaluate import publishable
from marathon_ml.filter import ingest
from marathon_ml.scheduler import Scheduler, Busy, acquire
from marathon_ml.train import full_retrain, run, record


class Training(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory(dir=ROOT)
        cls.addClassCleanup(tmp.cleanup)
        cls.cfg = Config("local", "test", Path(tmp.name), catalog_dir(), threshold=1, port=0)
        cls.app = Scheduler(cls.cfg)
        cls.addClassCleanup(cls.app.close)
        cls.store = cls.app.store
        cls.rows = json.loads((ROOT.parent/"contracts/examples/samples.request.json").read_text())["samples"]

    def test_gates(self):
        current = dict(top1=.7, highPrecision=.99)
        self.assertTrue(publishable(current, None))
        self.assertTrue(publishable(dict(top1=.7, highPrecision=.988), current))
        self.assertFalse(publishable(dict(top1=.6999, highPrecision=1.), current))
        self.assertFalse(publishable(dict(top1=.75, highPrecision=.9879), current))
        self.assertEqual([i for i in range(25) if full_retrain(i)], [10, 20])

    def test_local_trigger_and_lock(self):
        with acquire(self.cfg.data):
            with self.assertRaises(Busy):
                self.app.start()
        with patch.object(self.app, "start") as start:
            self.app.check()
            start.assert_not_called()
            ingest(self.store, self.app.cat, self.rows, False)
            self.app.check()
            start.assert_called_once_with("local_threshold")
        self.store.remove(batch="b-0001")

    def test_schedule_skip_and_logs(self):
        app = Scheduler(replace(self.cfg, mode="cloud"))
        self.addCleanup(app.close)
        rid = app.check()
        app.worker.join()
        entry = self.store.runs(rid=rid)[0]
        self.assertEqual((entry["status"], entry["reason"]), ("skipped", "no_new_samples"))
        logs = (self.cfg.data/"logs/runs.jsonl").read_text(encoding="utf8").splitlines()
        self.assertEqual(json.loads(logs[-1]), entry)
        self.assertEqual(len(logs), len(self.store.runs()))

    def test_cloud_busy_check_is_recorded(self):
        app = Scheduler(replace(self.cfg, mode="cloud"))
        self.addCleanup(app.close)
        with acquire(self.cfg.data):
            rid = app.check()
            entry = self.store.runs(rid=rid)[0]
        self.assertEqual((entry["status"], entry["reason"]), ("skipped", "busy"))

    def test_catalog_change_and_failure(self):
        with patch.object(self.app.cat, "hash", "different"), patch(
                "marathon_ml.train.exam", side_effect=RuntimeError("unavailable")):
            result = run(self.cfg, self.store, record("schedule"), lambda: self.app.cat)
        self.assertEqual(result["status"], "failed")
        self.assertIn("unavailable", result["error"])
        self.assertEqual(self.store.current(), result["baseVersion"])

    def test_paired_evaluation_and_publication(self):
        # Keep optimizer real; return a tie to exercise the positive gate.
        previous = self.store.current()
        metric = dict(top1=.8, top3=.9, evalSize=1519, highPrecision=1., highCoverage=.3, byCategory={})
        ingest(self.store, self.app.cat, self.rows, False)
        with patch("marathon_ml.train.evaluate", return_value=metric) as evaluate:
            result = self.app.start(wait=True)
            self.assertEqual(result["status"], "published", result)
            self.assertIs(evaluate.call_args_list[0].args[2], evaluate.call_args_list[1].args[2])
        self.assertEqual(result["data"]["new"], 1)
        self.assertEqual(self.store.pending(), 0)
        self.assertNotEqual(self.store.current(), previous)
        self.assertTrue((self.store.models / previous / "weights.bin").is_file())
        self.assertTrue((self.store.models / self.store.current() / "weights.bin").is_file())
        self.store.remove(batch="b-0001")

    def test_reject_without_swapping(self):
        before = self.store.current()
        current = dict(top1=.9, highPrecision=1.)
        weaker = dict(top1=.89, highPrecision=1.)
        with patch("marathon_ml.train.evaluate", side_effect=[current, weaker]), patch(
                "marathon_ml.train.fit", return_value={}), patch("marathon_ml.train.gallery"):
            result = run(self.cfg, self.store, record("manual"), lambda: self.app.cat)
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(self.store.current(), before)
        self.assertNotIn(result["candidateVersion"], self.store.versions())
