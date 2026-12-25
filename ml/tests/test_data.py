import json
import subprocess
import unittest
from collections import Counter

from marathon_ml.config import catalog_dir, INITIAL, ROOT
from marathon_ml.data import Catalog, decode, golden, synthetic, held_out
from marathon_ml.export import graph, read, load
from marathon_ml.train.fit import split
from marathon_ml.evaluate import evaluation_index, gallery
from tools.fixtures import cells, LABELS
import numpy as np


class Data(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cat = Catalog(catalog_dir())

    def test_js_and_golden(self):
        rows = list(cells())
        self.assertEqual([sum(r["file"].endswith(s+".png") for r, _, _ in rows)
                          for s in ("10", "40", "50")], [39, 25, 25])
        self.assertLessEqual(max(e for _, _, e in rows), 2)
        cases = list(golden())
        self.assertEqual([name for _, name, _ in cases], LABELS)
        for i, (gray, _, scope) in enumerate(cases):
            self.assertEqual(scope, "implant/Leg")
            np.testing.assert_array_equal(gray, rows[65+i][1])

    def test_current_candidates_match_frontend(self):
        match = next(p / "src/recognize/match.js" for p in (ROOT.parent / "web", ROOT.parent)
                     if (p / "src/recognize/match.js").is_file())
        script = """
            import {readFileSync} from 'node:fs';
            const {inScope,itemScope} = await import(process.argv[1]);
            const {items} = JSON.parse(readFileSync(process.argv[2], 'utf8'));
            const scopes = new Set(items.flatMap(i => [i.cat,itemScope(i)]));
            const entries = [...scopes].map(s => [s, [...new Set(
                items.filter(i => inScope(i,s)).map(i => i.en.trim()))]]);
            console.log(JSON.stringify(Object.fromEntries(entries)));
        """
        expected = json.loads(subprocess.check_output([
            "node", "--no-warnings", "--input-type=module", "-e", script,
            match.as_uri(), catalog_dir() / "app-data.json"]))
        actual = {scope: list(names) for scope, (_, names) in evaluation_index(self.cat).items()}
        self.assertEqual(actual, expected)

    def test_held_out(self):
        key = next(iter(self.cat.labels))
        gray = self.cat.references[key].tobytes()
        sid = next(str(i) for i in range(100) if held_out(str(i), "manual"))
        train, test = split(self.cat, [(sid, key, src, gray) for src in ("manual", "candidate", "auto")])
        self.assertEqual(len(test), 2)
        self.assertEqual([row[2] for row in train], [.3])
        sid = next(str(i) for i in range(100) if not held_out(str(i), "manual"))
        train, test = split(self.cat, [(sid, key, src, gray) for src in ("manual", "candidate", "auto")])
        self.assertEqual(test, [])
        self.assertEqual([row[2] for row in train], [1., .8, .3])

    def test_augmentation(self):
        def cases():
            return list(synthetic(self.cat, np.random.default_rng(1061), True))
        a, b = cases(), cases()
        self.assertEqual(Counter(e for _, e, _ in a), {en: 3 for en in self.cat.groups})
        np.testing.assert_array_equal(a[0][0], b[0][0])
        self.assertFalse(np.array_equal(a[0][0], a[1][0]))

    def test_tfjs_layout_and_roundtrip(self):
        model, (rows, vectors), manifest = load(INITIAL)
        self.assertEqual(manifest["catalogHash"], self.cat.hash)
        spec = read(INITIAL, "model.json")
        self.assertEqual(spec, graph(model))
        sizes = [np.prod(w["shape"]) for w in spec["weightsManifest"][0]["weights"]]
        self.assertLessEqual(sum(sizes), 300000)
        self.assertEqual((INITIAL/"weights.bin").stat().st_size, 4*sum(sizes))
        self.assertEqual(vectors.shape, (len(rows), 64))
        self.assertEqual(set(row["en"] for row in rows), set(self.cat.groups))
        self.assertTrue(all(set(r) == {"key", "en", "shape", "count"} for r in rows))
        self.assertEqual(read(INITIAL, "gallery.json"), rows)
        expected = [(en, self.cat.labels[key]["shape"])
                    for en, group in self.cat.groups.items() for key in group[:4]]
        self.assertCountEqual([(r["en"], r["shape"]) for r in rows], expected)
        self.assertLessEqual(max(Counter(r["en"] for r in rows).values()), 4)
        np.testing.assert_allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-6)
        fixtures = read(INITIAL, "golden-io.json")
        self.assertEqual(len(fixtures), 5)
        predicted = model.embed([decode(f["gray"]) for f in fixtures])
        np.testing.assert_allclose(predicted, [f["embedding"] for f in fixtures], atol=1e-6)
        dense = model.layers[-3]
        projection = dense.forward(dense.x)
        gamma, beta = np.fromfile(INITIAL/"weights.bin", "<f4")[-128:].reshape(2, 64)
        output = gamma*(projection-projection.mean(1, keepdims=True))/np.sqrt(
            projection.var(1, keepdims=True)+1e-12/64)+beta
        np.testing.assert_allclose(output, predicted, atol=1e-6)

    def test_user_gallery(self):
        net, _, _ = load(INITIAL)
        users = [(gray, en, 1.) for gray, en, _ in golden()]
        rows, vecs = gallery(net, self.cat, users)
        idx = [i for i, r in enumerate(rows) if r["en"] == "Parting Gift"]
        self.assertLessEqual(len(idx), 4)
        self.assertEqual(rows[idx[-1]]["count"], 3)
        self.assertAlmostEqual(float(np.linalg.norm(vecs[idx[-1]])), 1., places=6)
