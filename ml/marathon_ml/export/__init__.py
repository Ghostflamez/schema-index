"""Keras functional graph using only built-in TF.js Layers classes."""
from datetime import datetime, timezone
import json
import shutil
import tempfile
from pathlib import Path

import numpy as np
from ..data import encode
from ..evaluate import FUSION
from ..nn import Network

FILES = dict(model="model.json", weights="weights.bin", gallery="gallery.bin", galleryIndex="gallery.json")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def graph(net):
    layers, specs = [], []

    def layer(kind, name, *inputs, **config):
        inbound = [[i, 0, 0, {}] for i in inputs]
        layers.append(dict(name=name, class_name=kind, config=dict(name=name, **config),
                           inbound_nodes=[inbound] if inbound else []))
        return name

    def weight(name, attr, shape):
        specs.append(dict(name=name+"/"+attr, shape=list(shape), dtype="float32"))

    last = layer("InputLayer", "gray", batch_input_shape=[None, 64, 64, 1], dtype="float32")
    for i, conv in enumerate(net.layers[:9:3]):
        last = layer("Conv2D", f"conv{i}", last, filters=len(conv.b), kernel_size=[3, 3],
                     strides=[conv.stride]*2, padding="same", data_format="channels_last",
                     activation="relu", use_bias=True)
        weight(last, "kernel", conv.w.shape)
        weight(last, "bias", conv.b.shape)
        last = layer("MaxPooling2D", f"pool{i}", last, pool_size=[2, 2], strides=[2, 2],
                     padding="valid", data_format="channels_last")
    flat = layer("Flatten", "spatial", last)
    avg = layer("GlobalAveragePooling2D", "gap", last, data_format="channels_last")
    join = layer("Concatenate", "features", flat, avg, axis=-1)
    dense = layer("Dense", "projection", join, units=64, activation="linear", use_bias=True)
    weight(dense, "kernel", net.layers[-3].w.shape)
    weight(dense, "bias", [64])
    # LayerNorm with gamma=1/sqrt(64), beta=0 gives L2(x - mean(x)).
    out = layer("LayerNormalization", "embedding", dense, axis=[-1], center=True,
                scale=True, epsilon=1e-12/64, trainable=False)
    weight(out, "gamma", [64])
    weight(out, "beta", [64])
    config = dict(name="schema_index", layers=layers, input_layers=[["gray", 0, 0]],
                  output_layers=[[out, 0, 0]])
    return dict(format="layers-model", generatedBy="marathon_ml", convertedBy=None,
                modelTopology=dict(class_name="Model", config=config, backend="tensorflow",
                                   keras_version="2.12.0"),
                weightsManifest=[dict(paths=["weights.bin"], weights=specs)])


def dump(folder, name, obj):
    (folder / name).write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False,
                                          separators=(",", ":")), encoding="utf8")


def export(folder, net, refs, cat, version, metrics, data, *, user_groups=()):
    folder.mkdir(parents=True, exist_ok=True)
    net.save(folder / "weights.bin")
    with (folder / "weights.bin").open("ab") as stream:
        stream.write(np.repeat(np.array([.125, 0], "<f4"), 64).tobytes())
    dump(folder, "model.json", graph(net))
    dump(folder, "gallery.json", refs[0])
    refs[1].astype("<f4").tofile(folder / "gallery.bin")
    icons = list(cat.references.values())
    inputs = [icons[i] for i in np.linspace(0, len(icons)-1, 5, dtype=int)]
    dump(folder, "golden-io.json", [dict(gray=encode(gray), embedding=vec.tolist())
                                    for gray, vec in zip(inputs, net.embed(inputs))])
    manifest = dict(version=version, createdAt=now(), format="tfjs-layers",
                    input=dict(width=64, height=64, channels=1, normalize="x/255"),
                    embeddingDim=64, files=FILES, fusion=FUSION,
                    metrics={k: metrics[k] for k in ("top1", "top3", "evalSize")},
                    catalogHash=cat.hash)
    # A one-sample centroid and an icon both have count=1 in the public index.
    dump(folder, "training.json", dict(metrics=metrics, data=data, userGroups=sorted(set(user_groups))))
    dump(folder, "manifest.json", manifest)
    return manifest


def export_refresh(source, dest, refs, cat, version, metrics, user_groups):
    """Keep the inference files byte-identical. Publish the manifest last."""
    manifest = read(source, "manifest.json")
    manifest.update(version=version, createdAt=now(), catalogHash=cat.hash,
                    metrics={k: metrics[k] for k in ("top1", "top3", "evalSize")})
    info = read(source, "training.json")
    info.update(metrics=metrics, userGroups=sorted(user_groups))
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        stage = Path(tmp)
        dump(stage, "gallery.json", refs[0])
        refs[1].astype("<f4").tofile(stage / "gallery.bin")
        dump(stage, "training.json", info)
        dump(stage, "manifest.json", manifest)
        if source == dest:
            for name in ("gallery.bin", "gallery.json", "training.json", "manifest.json"):
                if (stage / name).read_bytes() != (dest / name).read_bytes():
                    (stage / name).replace(dest / name)
        else:
            for name in ("weights.bin", "model.json", "golden-io.json"):
                shutil.copyfile(source / name, stage / name)
            stage.rename(dest)


def read(folder, name):
    return json.loads((folder / name).read_text(encoding="utf8"))


def load(folder):
    # Discard legacy v1 scope and any other non-appearance metadata at the boundary.
    rows = [{k: row[k] for k in ("key", "en", "shape", "count")}
            for row in read(folder, "gallery.json")]
    vectors = np.fromfile(folder / "gallery.bin", "<f4").reshape(len(rows), 64)
    return Network.load(folder / "weights.bin"), (rows, vectors), read(folder, "manifest.json")
