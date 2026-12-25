import base64
import hashlib
import json
from collections import defaultdict
from functools import lru_cache, cached_property
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from ..config import ROOT

WEIGHTS = {"manual": 1., "candidate": .8, "auto": .3}


@lru_cache(maxsize=40)
def sampling(w, h, free):
    scale = max(w, h) / 64
    n = int(np.ceil(scale))
    t = (np.arange(64)[:, None] - 32 + (np.arange(n) + .5) / n) * scale
    x = np.floor(w / 2 + t).astype(int)[None, :, :, None]
    y = np.floor(h / 2 + t).astype(int)[:, None, None, :]
    banner = 1 if free and w <= 1.5*h else (.48 if w > 1.5*h else .72)
    mask = ((x < 0) | (x >= w) | (y < 0) | (y >= h) |
            ((x < w*.32) & (y > h*.7)) | ((x < w*banner) & (y < h*.31)))
    return np.where(mask, w*h, y*w+x).reshape(64, 64, n*n)


def training_crop(image, free=False):
    rgba = np.asarray(image.convert("RGBA"))
    w, h = image.size
    gray = rgba[:, :, :3].sum(axis=2) / 3 * rgba[:, :, 3] / 255
    edge = gray[int(np.ceil(h*.31)):, int(w*.94):].ravel()
    bg = np.floor(np.partition(edge, len(edge)//2)[len(edge)//2] + .5) if edge.size else 0
    samples = np.append(gray, bg)[sampling(w, h, free)]
    return np.floor(samples.mean(axis=2) + .5).astype("u1")


def decode(value):
    return np.frombuffer(base64.b64decode(value, validate=True), "u1").reshape(64, 64)


def encode(gray):
    return base64.b64encode(gray.tobytes()).decode("ascii")


def golden():
    with (ROOT / "eval/golden.jsonl").open(encoding="utf8") as stream:
        for line in stream:
            row = json.loads(line)
            yield decode(row["gray"]), row["en"], row["scope"]


def held_out(sid, source):
    return source != "auto" and int(hashlib.sha256(sid.encode()).hexdigest(), 16) % 10 == 0


class Catalog:
    def __init__(self, path):
        raw = (path / "app-data.json").read_bytes()
        appearance = []
        self.labels = {}
        self.scopes = {}  # Evaluation metadata only, never a model label.
        self.groups = defaultdict(list)
        self.icons = {}
        for item in json.loads(raw)["items"]:
            cat, sub = item["cat"], item.get("sub")
            if sub == "Shields":
                sub = "Shield"
            scope = cat + "/" + sub if cat in ("weapon_mod", "implant", "core") and sub else cat
            key, en = item["id"], item["en"].strip()
            icon = path / "icons" / Path(item["icon"]).name
            content = icon.read_bytes()
            with Image.open(BytesIO(content)) as image:
                shape = item.get("shape") or ("wide" if image.width > 1.5*image.height else "square")
            if shape not in ("square", "wide"):
                raise ValueError(f"Invalid shape for {key}")
            appearance.append((key, en, shape, hashlib.sha256(content).hexdigest()))
            self.labels[key] = dict(id=key, en=en, shape=shape)
            self.scopes[key] = scope
            self.groups[en].append(key)
            self.icons[key] = icon
        # Sorting makes reordering by category and JSON formatting immaterial.
        canonical = json.dumps(sorted(appearance), ensure_ascii=False, separators=(",", ":"))
        self.hash = "sha256:" + hashlib.sha256(canonical.encode("utf8")).hexdigest()
        self.names = list(self.groups)
        self.indices = {en: i for i, en in enumerate(self.names)}

    @cached_property
    def references(self):
        images = {}
        for key, path in self.icons.items():
            with Image.open(path) as im:
                images[key] = training_crop(im)
        return images


def augment(gray, wide, rng):
    # PNGs are rendered cells. Vary their background and overlay masks in crop space.
    bg = int(rng.integers(28, 39))
    arr = gray.astype("f")
    edge = np.median(arr[28:36, -4:])
    arr = (arr - edge) * rng.uniform(.83, 1.17) + bg
    im = Image.fromarray(arr.clip(0, 255).astype("u1"))
    scale = 1 / rng.uniform(.85, 1.15)
    dx, dy = rng.uniform(-1.5, 1.5, 2)
    im = im.transform((64, 64), Image.Transform.AFFINE,
                      (scale, 0, 32*(1-scale)+dx, 0, scale, 32*(1-scale)+dy),
                      resample=Image.Resampling.BILINEAR, fillcolor=bg)
    if rng.random() < .35:
        im = im.filter(ImageFilter.GaussianBlur(rng.uniform(.2, .85)))
    arr = np.array(im, dtype="f")
    if rng.random() < .5:
        arr[:27 if wide else 20, :31 if wide else 64] = bg
    if rng.random() < .5:
        arr[38 if wide else 44:, :22] = bg
    arr += rng.uniform(-5, 5) + rng.normal(0, rng.uniform(0, 4), arr.shape)
    return arr.clip(0, 255).astype("u1")


def synthetic(cat, rng, exam=False):
    for en, keys in cat.groups.items():
        for i in range(3 if exam else len(keys)):
            key = keys[i % len(keys)]
            label = cat.labels[key]
            yield augment(cat.references[key], label["shape"] == "wide", rng), en, key
