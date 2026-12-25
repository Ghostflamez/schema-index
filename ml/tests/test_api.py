from http.client import HTTPConnection
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

from marathon_ml.config import Config, ROOT, catalog_dir
from marathon_ml.service import Server


def example(name):
    return json.loads((ROOT.parent / "contracts/examples" / (name+".json")).read_text(encoding="utf8"))


class Contract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory(dir=ROOT)
        cls.addClassCleanup(temp.cleanup)
        config = Config("cloud", "test-key", Path(temp.name), catalog_dir(), port=0)
        cls.server = Server(config)
        cls.addClassCleanup(cls.server.server_close)
        thread = threading.Thread(target=cls.server.serve_forever, args=(.05,))
        thread.start()
        cls.addClassCleanup(thread.join)
        cls.addClassCleanup(cls.server.shutdown)

    def call(self, path, method="GET", obj=None, code=200, key="test-key"):
        client = HTTPConnection(*self.server.server_address, timeout=10)
        try:
            headers = {"Content-Type": "application/json"}
            if key is not None:
                headers["X-ML-Key"] = key
            client.request(method, "/v1/"+path, json.dumps(obj).encode() if obj is not None else None, headers)
            response = client.getresponse()
            body = response.read()
            self.assertEqual(response.status, code, body[:200])
            return json.loads(body) if response.headers["Content-Type"].startswith("application/json") else body
        finally:
            client.close()

    def structure(self, expected, actual):
        if isinstance(expected, dict):
            self.assertEqual(set(expected), set(actual))
            for name in expected:
                if name == "byCategory":
                    self.assertTrue(set(expected[name]) <= actual[name].keys())
                    self.assertTrue(all(type(v) is float and 0 <= v <= 1 for v in actual[name].values()))
                else:
                    self.structure(expected[name], actual[name])
        elif expected is not None:
            self.assertIs(type(actual), type(expected))

    def test_auth(self):
        self.assertEqual(self.call("health", key=None)["status"], "ok")
        for key in (None, "wrong"):
            for method, path in (("GET","stats"), ("POST","samples"), ("DELETE","users/u"),
                                 ("GET","models/current"), ("GET","runs")):
                self.assertEqual(self.call(path, method, key=key, code=401), example("error.unauthorized"))

    def test_local_sample_example(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
            with Server(Config("local", "test-key", Path(tmp), catalog_dir(), port=0)) as server:
                self.server = server
                thread = threading.Thread(target=server.serve_forever, args=(.05,))
                thread.start()
                try:
                    self.assertEqual(self.call("samples", "POST", example("samples.request")),
                                     example("samples.response"))
                finally:
                    server.shutdown()
                    thread.join()

    def test_samples(self):
        request = example("samples.request")
        expected = example("samples.response")
        # v1.1 global comparison flags the example's synthetic ramp in cloud mode.
        for _ in range(2):
            result = self.call("samples","POST",request)
            self.assertEqual(result["results"][0], dict(sampleId=request["samples"][0]["sampleId"],
                                                         status="quarantined", reasons=["label_doubt"]))
            self.assertEqual(result["results"][1], expected["results"][1])
        self.assertEqual(self.call("stats")["samples"]["rejected"], 1)
        self.assertEqual(self.call("samples","DELETE",{"sampleIds":["srv-0002"]}), {"deleted":1})
        self.assertEqual(self.call("users/u-3b7a1c/quarantine","POST",{}), {"quarantined":1})
        self.assertEqual(self.call("users/u-3b7a1c","DELETE"), {"deleted":1})
        self.call("samples","POST",request)
        self.assertEqual(self.call("samples","DELETE",{"batchId":"b-0001"}), {"deleted":2})

    def test_limits(self):
        sample = example("samples.request")["samples"][1]
        rows = [dict(sample, sampleId=f"limit-{i}", batchId="large-batch") for i in range(501)]
        self.call("samples", "POST", {"samples": rows}, code=400)
        results = self.call("samples", "POST", {"samples": rows[:500]})["results"]
        self.assertEqual(len(results), 500)
        self.assertEqual(self.call("samples","DELETE",{"batchId":"large-batch"}), {"deleted":500})
        for obj in ([], {}, {"samples":[]}, {"samples":[{}]}):
            self.call("samples","POST",obj,code=400)
        self.call("samples","DELETE",{},code=400)
        self.call("runs?limit=-1",code=400)

    def test_models(self):
        manifest = self.call("models/current")
        expected = example("model.manifest")
        self.structure(expected, manifest)
        for name in ("files", "input", "format", "embeddingDim"):
            self.assertEqual(manifest[name], expected[name])
        prefix = "models/"+manifest["version"]+"/"
        for name in manifest["files"].values():
            self.assertTrue(self.call(prefix+name))
        self.assertTrue(all(set(r) == {"key","en","shape","count"}
                            for r in self.call(prefix+"gallery.json")))
        for name in ("manifest.json", "golden-io.json", "..%2Fml.db", "train.lock"):
            self.call(prefix+name, code=404)
        self.call("models/unknown/weights.bin",code=404)

    def test_runs(self):
        entries = self.call("runs?limit=1")["runs"]
        self.assertEqual(len(entries), 1)
        entry = entries[0]
        self.assertEqual(self.call("runs/"+entry["runId"]), entry)
        self.call("runs/missing", code=404)
        self.assertEqual(entry["trigger"], "pretrain")
        expected = example("runs.response")["runs"][0]
        self.assertIsNone(entry["baseVersion"])
        self.assertIsNone(entry["metrics"]["current"])
        expected["baseVersion"] = expected["metrics"]["current"] = None
        self.structure(expected, entry)

    def test_busy(self):
        started, release = threading.Event(), threading.Event()

        def block(*args, **kwargs):
            started.set()
            release.wait(5)

        with patch("marathon_ml.scheduler.run", side_effect=block):
            try:
                obj = {"reason":"manual"}
                rid = self.call("train", "POST", obj)["runId"]
                self.assertTrue(rid.startswith("r-"))
                self.assertTrue(started.wait(2))
                self.assertTrue(self.call("health")["training"])
                self.assertEqual(self.call("train", "POST", obj, code=409)["error"]["code"], "busy")
            finally:
                release.set()
                self.server.app.worker.join()
        self.assertFalse(self.call("health")["training"])
