import re
import sys
from pathlib import Path
from fixtures import cells
from marathon_ml.config import ROOT, INITIAL, catalog_dir
from marathon_ml.data import Catalog
from marathon_ml.nn import Network
from marathon_ml.evaluate import GroupIndex, gallery, evaluate, exam, evaluation_index


def report(net, refs, manual):
    index = GroupIndex(*refs)
    report_path = next(p for p in (ROOT.parent / "tests/recognition-results.md",
                                   ROOT.parent / "web/test/recognition-results.md") if p.exists())
    baseline = [line.split("|")[5] for line in report_path.read_text(encoding="utf8").splitlines()
                if re.match(r"^\|\d+\|", line)]
    shots = list(cells())
    assert len(baseline) == len(shots) == 89
    vectors = net.embed([g for _, g, _ in shots])
    summary = {}
    for old, (row, _, _), vec in zip(baseline, shots, vectors):
        name = row["file"][-6:-4]
        model = index.scores(vec, manual[row["scope"]][1])
        new = max(model, key=model.get)
        summary.setdefault(name, []).append(new == old)
        if old != new:
            print(name, row["index"], old, "->", new)
    print({k: (sum(v), len(v)) for k, v in summary.items()})


if __name__ == "__main__":
    cat = Catalog(catalog_dir())
    if len(sys.argv) > 1:
        model = Network.load(Path(sys.argv[1]))
        refs = gallery(model, cat, [])
    else:
        from marathon_ml.export import load
        model, refs, manifest = load(INITIAL)
    print("parameters", sum(p.size for p in model.params()))
    test = exam(cat=cat)
    manual = evaluation_index(cat)
    for part in [test, test[:22], test[22:]]:
        print(evaluate(model, refs, part, manual))
    report(model, refs, manual)
