"""Compare JS crops and optionally rebuild PRD golden rows."""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from marathon_ml.config import ROOT
from marathon_ml.data import training_crop, decode, encode
from PIL import Image
import numpy as np

LABELS = (["Duck and Cover"]*2 + ["Overdrive"]*2 + ["The First Law"] +
          ["Parting Gift"]*3 + ["Explosive and Melee Resistance"]*2 +
          ["Second Wind"]*3 + ["Lucky Looter"] + ["Balancing Act"]*3 +
          ["Frenzy Matrix", "Divebomb"] + ["Evasive Maneuvers"]*3)


def cells():
    images = {}
    lines = subprocess.check_output(["node", "--no-warnings", ROOT / "tools/crops.mjs"], encoding="utf8")
    for line in lines.splitlines():
        row = json.loads(line)
        path = ROOT.parent / row["file"]
        if path not in images:
            with Image.open(path) as im:
                images[path] = im.convert("RGBA")
        r = row["rect"]
        x, y = r["x"], r["y"]
        crop = images[path].crop((x, y, x+r["width"], y+r["height"]))
        gray = training_crop(crop, row["free"])
        yield row, gray, np.abs(gray.astype(float)-decode(row["gray"])).mean()


if __name__ == "__main__":
    rows = list(cells())
    print("cells", len(rows), "max MAE", max(e for _, _, e in rows))
    if "--write" in sys.argv:
        golden = [json.dumps(dict(r, gray=encode(g), en=LABELS[r["index"]-1]))
                  for r, g, _ in rows if r["scope"] == "implant/Leg" and 1 <= r["index"] <= 22]
        assert len(golden) == 22
        (ROOT / "eval/golden.jsonl").write_text("\n".join(golden)+"\n", encoding="utf8")
