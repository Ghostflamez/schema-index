import json
import tempfile
import unittest
from pathlib import Path

from marathon_ml.config import ROOT, catalog_dir
from marathon_ml.data import Catalog, encode, golden
from marathon_ml.export import now
from marathon_ml.filter import decide, distance, ingest, promote, validate
from marathon_ml.train import bootstrap
from marathon_ml.store import Store
import numpy as np


class Filter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cat = Catalog(catalog_dir())
        cls.sample = json.loads((ROOT.parent/"contracts/examples/samples.request.json").read_text())["samples"][0]

    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=ROOT)
        self.addCleanup(tmp.cleanup)
        self.store = Store(Path(tmp.name))

    def send(self, sid, owner="u", cloud=True, **kwargs):
        row = dict(self.sample, sampleId=sid, userHash=owner, **kwargs)
        return ingest(self.store, self.cat, [row], cloud)[0]

    def test_format(self):
        for field, value in (("ts", "bad"), ("source", "legacy"), ("free", 1), ("gray", ""),
                             ("userHash", []), ("label", {}), ("batchId", None)):
            self.assertEqual(validate(dict(self.sample, **{field: value}), self.cat)[1], "bad_format")
        for field in ("id", "en", "scope", "shape"):
            label = dict(self.sample["label"], **{field: "other"})
            expected = "unknown_id" if field == "id" else "label_mismatch"
            self.assertEqual(self.send(field, label=label)["reasons"], [expected])

    def test_quality(self):
        for i, (values, reason) in enumerate([([128], "blank_image"), ([0, 255], "bad_exposure"),
                                              ([230, 255], "bad_exposure"), ([0, 14], "bad_exposure")]):
            gray = encode(np.resize(np.array(values, "u1"), (64, 64)))
            self.assertEqual(self.send(str(i), gray=gray)["reasons"], [reason])

    def test_local_and_idempotent(self):
        first = self.send("a", cloud=False)
        self.assertEqual(first["status"], "accepted")
        self.assertEqual(first, self.send("a", cloud=False, gray="bad"))
        self.assertEqual(self.send("b", cloud=False)["reasons"], ["duplicate"])
        self.assertEqual(self.send("c", cloud=False, gray=encode(next(golden())[0]))["status"], "accepted")
        self.assertEqual(self.send("d", "second", cloud=False)["status"], "accepted")

    def test_exact_similarity_threshold(self):
        with self.store.db() as db:
            def decision(delta):
                return decide(db, "u", "key", 3, "day", True, lambda: {"x": 0., "y": delta}, "x")
            self.assertEqual(decision(.15), ("accepted", None))
            self.assertEqual(decision(.15001), ("quarantined", "label_doubt"))

    def test_quota_and_order(self):
        day = now()[:10]
        with self.store.db(True) as db:
            db.executemany("INSERT INTO samples(sid,owner,day,status) VALUES(?,'u',?,'accepted')",
                           [(str(i), day) for i in range(2999)])
            self.assertEqual(decide(db, "u", "key", 1, day, True, lambda: {}, "x")[0], "accepted")
            db.execute("INSERT INTO samples(owner,day,status,item,dh) VALUES('u',?,'accepted','key',0)", (day,))
            self.assertEqual(decide(db, "u", "key", 7, day, True, lambda: {}, "x")[1], "duplicate")
            self.assertEqual(decide(db, "u", "key", 15, day, True, lambda: {}, "x")[1], "rate_limited")
            self.assertEqual(decide(db, "u", "key", 15, day, False, lambda: {}, "x")[0], "accepted")
            self.assertEqual(distance(-1, 0), 64)

    def test_low_trust_window_and_threshold(self):
        with self.store.db(True) as db:
            db.executemany("INSERT INTO samples(owner,status) VALUES('u',?)",
                           [(s,) for s in ["rejected"]*200+["accepted"]*140+
                            ["quarantined"]*30+["rejected"]*30])
            def reason():
                return decide(db, "u", "x", 1, "day", True, lambda: {}, "x")[1]
            self.assertIsNone(reason())
            db.execute("INSERT INTO samples(owner,status) VALUES('u','rejected')")
            self.assertEqual(reason(), "low_trust")

    def test_doubt_and_promotion(self):
        bootstrap(self.store)
        gray = encode(next(golden())[0])  # Duck and Cover labeled as Overdrive.
        for owner in ["first", "second", "banned"]:
            self.assertEqual(self.send(owner, owner, gray=gray)["reasons"], ["label_doubt"])
        self.store.quarantine("banned")
        with self.store.db(True) as db:
            promote(db)
        self.assertEqual(self.store.stats()["accepted"], 2)
        self.assertEqual(self.store.stats()["quarantined"], 1)

    def test_consensus_boundary(self):
        with self.store.db(True) as db:
            db.executemany("""INSERT INTO samples(owner,item,dh,status,gray)
                              VALUES(?,?,?,'quarantined',x'01')""",
                           [("u","i",0), ("u","i",63), ("v","i",4095), ("v","j",0)])
            promote(db)
            self.assertEqual([s for s, in db.execute("SELECT status FROM samples ORDER BY seq")],
                             ["quarantined", "accepted", "accepted", "quarantined"])

    def test_fallback_and_local_bypass(self):
        gray = encode(next(golden())[0])
        self.assertEqual(self.send("a", gray=gray)["reasons"], ["label_doubt"])
        self.assertEqual(self.send("b", "other", False, gray=gray)["status"], "accepted")
