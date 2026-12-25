"""Paired ML_API v1/v1.1 trust-filter benchmark. Does not use live user data."""
from collections import Counter
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter
from unittest.mock import patch
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from marathon_ml.config import INITIAL, ROOT, catalog_dir
from marathon_ml.data import Catalog, encode, golden, synthetic
from marathon_ml.evaluate import GroupIndex
from marathon_ml.export import load, read
from marathon_ml.filter import ingest, similarity_gap, validate
from marathon_ml.store import Store
from marathon_ml.train import bootstrap
import numpy as np


def main():
    cat = Catalog(catalog_dir())
    net, (rows, matrix), manifest = load(INITIAL)
    index = GroupIndex(rows, matrix)
    scope = {en: cat.scopes[keys[0]] for en, keys in cat.groups.items()}
    assert all(scope[label["en"]] == cat.scopes[k] for k, label in cat.labels.items())
    old_rows = [dict(row, scope=scope[row["en"]]) for row in rows]

    def legacy(_, vector, en, *, learned):
        # Original per-prototype loop, restricted by the submitted label's section.
        group = scope[en]
        raw = {}
        for i, row in enumerate(old_rows):
            if row["scope"] == group:
                name = row["en"]
                raw[name] = max(raw.get(name, -1.), float(matrix[i] @ vector))
        values = {name: (1+v)/2 for name, v in raw.items()}
        return max(values.values()) - values[en]

    rng = np.random.default_rng(1061)
    cases = [(gray, en, cat.groups[en][0]) for gray, en, _ in golden()]
    n = len(cases)
    cases.extend(synthetic(cat, rng, exam=True))
    vectors = net.embed([gray for gray, _, _ in cases])
    names = [en for _, en, _ in cases]
    items = []
    for i, (gray, _, key) in enumerate(cases):
        label = dict(cat.labels[key], scope=cat.scopes[key])
        items.append(dict(sampleId=str(i), userHash=f"u{i}", batchId="bench", gray=encode(gray),
                          source="manual", free=False, rarity="Deluxe", label=label,
                          ts="2026-12-25T00:00:00Z"))
    eligible = np.array([validate(s, cat)[1] is None for s in items])

    def compare(method, targets):
        return np.array([method(index, v, en, learned=True) > .15 for v, en in zip(vectors, targets)])

    print("version", manifest["version"], "groups", len(index.indices), "prototypes", len(rows))
    old, new = compare(legacy, names), compare(similarity_gap, names)
    for label, mask in [("golden", np.arange(len(names)) < n),
                        ("synthetic", np.arange(len(names)) >= n), ("quality_pass", eligible)]:
        print(label, int(mask.sum()), "false_quarantine old/new", int(old[mask].sum()),
              int(new[mask].sum()), "added", int((~old & new & mask).sum()))
    print("additional by category", dict(Counter(scope[name].split("/")[0]
          for i, name in enumerate(names) if new[i] and not old[i])))
    # Inject one incorrect label per eligible example, keeping original shape.
    for same in (True, False):
        wrong, valid = [], []
        for i, (_, en, key) in enumerate(cases):
            candidates = [c for c in cat.names if c != en and (scope[c] == scope[en]) == same
                          and cat.labels[cat.groups[c][0]]["shape"] == cat.labels[key]["shape"]]
            valid.append(bool(candidates) and eligible[i])
            wrong.append(candidates[rng.integers(len(candidates))] if candidates else en)
        mask = np.array(valid)
        print("wrong_same_block" if same else "wrong_cross_block", int(mask.sum()),
              "detected old/new", *(int(compare(f, wrong)[mask].sum()) for f in (legacy, similarity_gap)))

    # Interleave paths to reduce drift. Measure the scorer separately from
    # real SQLite ingestion with network forward, dedup and trust history.
    batch = [items[i] for i in rng.choice(np.flatnonzero(eligible), size=500, replace=False)]
    methods = [legacy, similarity_gap]
    search, total = {f: [] for f in methods}, {f: [] for f in methods}
    for repeat in range(6):
        for method in methods[::(-1 if repeat % 2 else 1)]:
            start = perf_counter()
            compare(method, names)
            search[method].append((perf_counter()-start)*1e6/len(names))
            with TemporaryDirectory(dir=ROOT) as tmp:
                store = Store(Path(tmp))
                bootstrap(store)
                with patch("marathon_ml.filter.similarity_gap", method):
                    start = perf_counter()
                    result = ingest(store, cat, batch, True)
                    total[method].append((perf_counter()-start)*1000)
                    assert all(r["status"] in ("accepted", "quarantined") for r in result)
    for method in methods:
        print(method.__name__, "median search us/sample", round(median(search[method][1:]), 3),
              "median ingest ms/500", round(median(total[method][1:]), 3))
    sample = read(ROOT.parent/"contracts/examples", "samples.request.json")["samples"][0]
    gray, reason = validate(sample, cat)
    assert not reason
    v = net.forward([gray])[0]
    print("example 1 gap old/new", legacy(index, v, sample["label"]["en"], learned=True),
          similarity_gap(index, v, sample["label"]["en"], learned=True))


if __name__ == "__main__":
    main()
