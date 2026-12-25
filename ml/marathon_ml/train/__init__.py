"""Training, paired exam and publication. SQLite is the publication pointer."""
import shutil
import time
import uuid
from datetime import datetime, timezone

from ..config import INITIAL
from ..data import Catalog
from ..evaluate import descriptors, evaluate, exam, gallery, publishable
from ..export import export, load, read, now
from ..filter import promote
from ..nn import Network
from .fit import fit, split


def identifier():
    return datetime.now(timezone.utc).strftime("%Y.%m.%d-%H%M")


def record(trigger, base=None):
    return dict(runId="r-"+uuid.uuid4().hex, trigger=trigger, startedAt=now(),
                finishedAt=None, durationSec=0., status="failed", reason=None,
                data=dict(accepted=0, new=0, quarantined=0, trainSamples=0, synthetic=0),
                baseVersion=base, candidateVersion=None, metrics=None, publishedVersion=None, error=None)


def finish(store, entry, start, through=0):
    entry.update(durationSec=round(time.monotonic()-start, 3), finishedAt=now())
    store.log(entry, through)
    return entry


def pretrain(cat, store):
    entry = record("pretrain")
    start = time.monotonic()
    try:
        net = Network()
        data = fit(net, cat, [], pretrain=True)
        refs = gallery(net, cat, [])
        metrics = evaluate(net, refs, exam(cat=cat), descriptors(cat))
        version = identifier()
        export(INITIAL, net, refs, cat, version, metrics, data)
        entry["data"].update(data)
        entry.update(status="published", publishedVersion=version, candidateVersion=version,
                     metrics=dict(candidate=metrics, current=None))
        return metrics
    except Exception as exc:
        entry.update(error=f"{type(exc).__name__}: {exc}")
        raise
    finally:
        entry.update(finishedAt=now(), durationSec=round(time.monotonic()-start, 3))
        # Publishing a package artifact must not overwrite the running model.
        store.log(entry, install=False)


def bootstrap(store):
    if store.current() or not (INITIAL / "manifest.json").exists():
        return
    start = time.monotonic()
    entry = record("pretrain")
    version = read(INITIAL, "manifest.json")["version"]
    info = read(INITIAL, "training.json")
    dest = store.models / version
    shutil.copytree(INITIAL, dest, dirs_exist_ok=True)
    entry["data"].update(info["data"])
    entry.update(candidateVersion=version, publishedVersion=version, status="published",
                 metrics=dict(candidate=info["metrics"], current=None))
    finish(store, entry, start)


def snapshot(store, cloud, entry):
    with store.db(write=cloud) as db:
        if cloud:
            promote(db)
        else:
            db.execute("BEGIN")
        rows = db.execute("""SELECT sid,item,source,gray FROM samples
                             WHERE status='accepted' ORDER BY seq""").fetchall()
        fresh, through = db.execute("""SELECT coalesce(sum(fresh),0),coalesce(max(seq),0)
                                       FROM samples WHERE status='accepted'""").fetchone()
        q = db.execute("SELECT count(*) FROM samples WHERE status='quarantined'").fetchone()[0]
        entry["data"].update(accepted=len(rows), new=fresh, quarantined=q)
    return rows, through


def full_retrain(publications):
    return publications > 0 and publications % 10 == 0


def run(config, store, entry, refresh=None):
    start = time.monotonic()
    through = 0
    try:
        cat = refresh() if refresh else Catalog(config.catalog)
        versions = store.versions()
        base = entry["baseVersion"] = store.current()
        rows, watermark = snapshot(store, config.mode == "cloud", entry)
        folder = store.models / base if base else None
        changed = not base or read(folder, "manifest.json")["catalogHash"] != cat.hash
        if entry["trigger"] == "schedule" and not entry["data"]["new"] and not changed:
            entry.update(status="skipped", reason="no_new_samples")
        else:
            version = identifier()
            if (store.models / version).exists():
                version += "-" + uuid.uuid4().hex[:8]
            entry["candidateVersion"] = version
            users, holdout = split(cat, rows)
            test = exam(holdout, cat=cat)
            manual = descriptors(cat)
            current = None
            if base:
                net, refs, manifest = load(folder)
                current = evaluate(net, refs, test, manual, manifest["fusion"])
            reset = full_retrain(len(versions))
            if not base or reset:
                net = Network.load(INITIAL / "weights.bin") if INITIAL.exists() else Network()
            seed = int(entry["runId"][-8:], 16)
            data = fit(net, cat, users, seed=seed, epochs=3 if reset else 1)
            entry["data"].update(data)
            refs = gallery(net, cat, users)
            candidate = evaluate(net, refs, test, manual)
            entry["metrics"] = dict(candidate=candidate, current=current)
            if publishable(candidate, current):
                export(store.models / version, net, refs, cat, version, candidate, data)
                entry.update(status="published", publishedVersion=version)
            else:
                entry.update(status="rejected", reason="worse_than_current")
            through = watermark
    except Exception as exc:
        entry.update(status="failed", error=f"{type(exc).__name__}: {exc}", publishedVersion=None)
    return finish(store, entry, start, through)


def evaluate_current(store, cat):
    version = store.current()
    net, refs, manifest = load(store.models / version if version else INITIAL)
    with store.db() as db:
        rows = db.execute("SELECT sid,item,source,gray FROM samples WHERE status='accepted' ORDER BY seq")
        _, holdout = split(cat, rows)
    return evaluate(net, refs, exam(holdout, cat=cat), descriptors(cat), manifest["fusion"])
