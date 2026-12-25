import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from marathon_ml.config import ROOT, INITIAL, Config, catalog_dir
from marathon_ml.data import Catalog
from marathon_ml.evaluate import gallery, refresh_gallery, evaluation_index, GroupIndex
from marathon_ml.export import load, read
from marathon_ml.scheduler import Scheduler
from marathon_ml.store import Store
from marathon_ml.train import bootstrap, catalog_reason, refresh_catalog


class CatalogRefresh(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=ROOT)
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.catalog = self.root / "catalog"
        self.data = self.root / "runtime"
        icons = self.catalog / "icons"
        icons.mkdir(parents=True)
        source = catalog_dir()
        items = read(source, "app-data.json")["items"]
        self.items = []
        for name in ("Sonar Shot", "Lockout Muzzle Brake", "Ironhold Barrel"):
            item = next(i for i in items if i["en"].strip() == name)
            filename = Path(item["icon"]).name
            shutil.copyfile(source / "icons" / filename, icons / filename)
            self.items.append(item)
        self.write([dict(self.items[0], sub="special"), self.items[1]])

    def write(self, items):
        (self.catalog / "app-data.json").write_text(json.dumps({"items":items}), encoding="utf8")

    def start(self, mode="local"):
        app = Scheduler(Config(mode, "test", self.data, self.catalog, port=0))
        self.addCleanup(app.close)
        return app

    def check(self, app):
        rid = app.check()
        self.assertTrue(rid)
        app.worker.join(20)
        self.assertFalse(app.training)
        return app.store.runs(rid=rid)[0]

    def test_startup_refresh_and_idempotence(self):
        store = Store(self.data)
        bootstrap(store)
        old = store.current()
        app = self.start()
        latest = store.current()
        self.assertNotEqual(old, latest)
        self.assertEqual(read(store.models/latest, "manifest.json")["catalogHash"], app.cat.hash)
        self.assertEqual(store.runs()[0]["trigger"], "catalog")
        self.assertEqual(store.training_publications(), 1)
        self.start("cloud")
        self.assertEqual(len(store.versions()), 2)
        self.assertEqual(refresh_catalog(store, app.cat)["reason"], "catalog_unchanged")
        self.assertEqual(store.current(), latest)

    def test_classification_only_never_publishes(self):
        app = self.start()
        before, digest = app.store.current(), app.cat.hash
        net, refs, _ = load(app.store.models / before)
        vector = net.embed([app.cat.references[self.items[0]["id"]]])[0]
        index = GroupIndex(*refs)
        def names(scope):
            return set(index.scores(vector, evaluation_index(app.cat)[scope][1]))
        self.assertEqual(names("weapon_mod/special"), {"Sonar Shot"})
        self.write(self.items[:2])
        self.assertIsNone(app.check())
        self.assertEqual(app.cat.hash, digest)
        self.assertEqual(names("weapon_mod/muzzle"), {"Sonar Shot", "Lockout Muzzle Brake"})
        self.write([self.items[1], dict(self.items[0], cat="implant", sub="Leg", zh="new title")])
        self.assertIsNone(app.check())
        self.assertEqual(app.cat.hash, digest)
        self.assertEqual(names("implant/Leg"), {"Sonar Shot"})
        cloud = self.start("cloud")
        self.assertEqual(self.check(cloud)["status"], "skipped")
        self.assertEqual(app.store.current(), before)

    def test_appearance_hash_add_delete_icon_name_shape(self):
        app = self.start()
        def changed():
            base = app.store.current()
            old_hash = app.cat.hash
            entry = self.check(app)
            self.assertEqual(entry["status"], "published", entry)
            self.assertEqual(entry["trigger"], "catalog")
            self.assertNotEqual(app.cat.hash, old_hash)
            self.assertNotEqual(base, app.store.current())
        self.write(self.items)
        changed()
        self.write(self.items[:2])
        changed()
        target = app.cat.icons[self.items[0]["id"]]
        shutil.copyfile(self.catalog / "icons" / Path(self.items[2]["icon"]).name, target)
        changed()
        self.write([dict(self.items[0], en="Renamed"), self.items[1]])
        changed()
        self.write([dict(self.items[0], en="Renamed", shape="wide"), self.items[1]])
        changed()
        self.write([dict(self.items[0], en="Renamed", shape="wide", id="new-id"), self.items[1]])
        changed()

    def test_legacy_scope_ignored_then_migrated_once(self):
        app = self.start()
        store = app.store
        old = store.models / store.current()
        rows = read(old, "gallery.json")
        legacy = [dict(row, scope="wrong/stale") for row in rows]
        (old / "gallery.json").write_text(json.dumps(legacy), encoding="utf8")
        manifest = dict(read(old, "manifest.json"), catalogHash="sha256:"+"0"*64)
        (old / "manifest.json").write_text(json.dumps(manifest), encoding="utf8")
        self.assertEqual(load(old)[1][0], rows)
        count = len(store.versions())
        self.start("cloud")
        self.start()
        self.assertEqual(len(store.versions()), count+1)
        self.assertEqual(read(store.models/store.current(), "gallery.json"), rows)
        self.assertEqual(read(old, "gallery.json"), legacy)
        self.assertEqual(store.runs(1)[0]["trigger"], "catalog")

    def test_local_move_add_delete_and_logs(self):
        app = self.start()
        store = app.store
        old = store.current()
        before = store.models / old
        original = (before / "gallery.json").read_bytes()
        item = self.items[0]["id"]
        with store.db(True) as db:
            db.execute("""INSERT INTO samples(sid,item,gray,source,status)
                          VALUES('waiting',?,?,'auto','accepted')""",
                       (item, app.cat.references[item].tobytes()))
        self.write([self.items[0], self.items[2]])
        with patch("marathon_ml.train.fit", side_effect=AssertionError("unexpected training")):
            entry = self.check(app)
        self.assertEqual(entry["trigger"], "catalog")
        self.assertEqual(entry["status"], "published", entry)
        self.assertEqual(entry["reason"], "catalog_refresh")
        self.assertEqual(entry["baseVersion"], old)
        self.assertEqual(entry["candidateVersion"], store.current())
        self.assertEqual(entry["publishedVersion"], store.current())
        self.assertEqual(entry["data"], dict(accepted=1, new=1, quarantined=0, trainSamples=0, synthetic=0))
        self.assertEqual(store.pending(), 1)
        self.assertEqual(set(entry), set(read(ROOT.parent/"contracts/examples", "runs.response.json")["runs"][0]))
        self.assertIsNone(entry["error"])
        self.assertEqual(entry["metrics"]["current"]["evalSize"], entry["metrics"]["candidate"]["evalSize"])
        latest = (store.root/"logs/runs.jsonl").read_text(encoding="utf8").splitlines()[-1]
        self.assertEqual(json.loads(latest), entry)
        after = store.models / store.current()
        net, (rows, vectors), manifest = load(after)
        self.assertEqual(manifest["catalogHash"], Catalog(self.catalog).hash)
        self.assertEqual([r["en"] for r in rows], ["Sonar Shot", "Ironhold Barrel"])
        self.assertTrue(all("scope" not in row for row in rows))
        self.assertEqual((before / "gallery.json").read_bytes(), original)
        np.testing.assert_allclose(vectors, net.embed(list(app.cat.references.values())), atol=1e-6)
        for name in ("model.json", "weights.bin", "golden-io.json"):
            self.assertEqual((before/name).read_bytes(), (after/name).read_bytes())
        self.assertIsNone(app.check())

    def test_cloud_drop_is_published(self):
        app = self.start("cloud")
        self.write([dict(self.items[0], cat="implant", sub="Leg", en="Renamed")])
        old = dict(top1=.9, top3=.99, highPrecision=.99, evalSize=25)
        worse = dict(old, top1=.87)
        with patch("marathon_ml.train.evaluate", side_effect=[old, worse]) as evaluate, patch(
                "marathon_ml.train.publishable", side_effect=AssertionError("unexpected gate")):
            entry = self.check(app)
        self.assertIs(evaluate.call_args_list[0].args[2], evaluate.call_args_list[1].args[2])
        self.assertEqual(entry["status"], "published")
        self.assertEqual(entry["reason"], "catalog_refresh_drop_top1")
        self.assertEqual(catalog_reason(old, dict(old, top1=.89)), "catalog_refresh")
        row, = read(app.store.models / app.store.current(), "gallery.json")
        self.assertEqual(row, dict(key="Renamed", en="Renamed", shape="square", count=1))

    def test_rejected_training_refreshes_winner(self):
        app = self.start()
        before = app.store.current()
        self.write([self.items[0]])
        def change_again(*args, **kwargs):
            self.write([self.items[2]])
            return dict(trainSamples=1, synthetic=1)
        with patch("marathon_ml.train.fit", side_effect=change_again), patch(
                "marathon_ml.train.publishable", return_value=False):
            result = app.start(wait=True)
        self.assertEqual(result["status"], "rejected")
        after, training, prior = app.store.runs(3)
        self.assertEqual(prior["baseVersion"], before)
        self.assertEqual(prior["trigger"], "catalog")
        self.assertEqual(prior["publishedVersion"], training["baseVersion"])
        self.assertEqual(after["baseVersion"], training["baseVersion"])
        self.assertNotIn(training["candidateVersion"], app.store.versions())
        folder = app.store.models / app.store.current()
        self.assertEqual(read(folder, "gallery.json")[0]["en"], "Ironhold Barrel")
        self.assertEqual(read(folder, "manifest.json")["catalogHash"], Catalog(self.catalog).hash)

    def test_preserve_published_user_mean(self):
        cat = Catalog(self.catalog)
        net, _, _ = load(INITIAL)
        users = [(next(iter(cat.references.values())), "Lockout Muzzle Brake", 1.)]
        previous = gallery(net, cat, users)
        self.write(self.items)
        for groups in (None, ["Lockout Muzzle Brake"]):
            (rows, vectors), retained = refresh_gallery(net, Catalog(self.catalog), previous, groups)
            self.assertEqual(retained, {"Lockout Muzzle Brake"})
            self.assertEqual(len(rows), 4)
            np.testing.assert_array_equal(vectors[2], previous[1][2])

    def test_initial_refresh_does_not_use_runtime_samples(self):
        package = self.root / "initial"
        shutil.copytree(INITIAL, package)
        store = Store(self.data)
        bootstrap(store)
        version = store.current()
        with patch("marathon_ml.train.INITIAL", package), patch(
                "marathon_ml.train.snapshot", side_effect=AssertionError("package cannot use samples")):
            entry = refresh_catalog(store, Catalog(self.catalog), initial=True)
        self.assertEqual(entry["status"], "published")
        self.assertEqual(store.current(), version)
        self.assertEqual(read(package, "manifest.json")["version"], entry["publishedVersion"])
        self.assertNotEqual(entry["publishedVersion"], version)
        for name in ("weights.bin", "golden-io.json"):
            self.assertEqual((package/name).read_bytes(), (INITIAL/name).read_bytes())
