import os
import numpy as np
from ..data import WEIGHTS, golden, synthetic, held_out
from ..nn import Adam, ProxyLoss, L2Normalize


def split(cat, rows):
    train, test = [], []
    for sid, key, source, pixels in rows:
        if key not in cat.labels:
            continue
        label = cat.labels[key]
        gray = np.frombuffer(pixels, "u1").reshape(64, 64)
        if held_out(sid, source):
            test.append((gray, label["en"], key))
        else:
            train.append((gray, label["en"], WEIGHTS[source]))
    return train, test


def fit(net, cat, users, pretrain=False, seed=42, epochs=None):
    batch_size = int(os.getenv("TRAIN_BATCH_SIZE", "32"))
    if not 1 <= batch_size <= 32:
        raise ValueError("TRAIN_BATCH_SIZE must be between 1 and 32")
    rng = np.random.default_rng(seed)
    refs = cat.references
    keys = list(refs)
    if pretrain:
        proxies = rng.normal(0, .125, (len(cat.groups), 64)).astype("f")
    else:
        # A new catalog can add/remove classes. Start fine-tuning proxies
        # from the current network's icon centroids, keyed by English name.
        matrix = net.embed(list(refs.values()))
        groups = np.zeros((len(cat.groups), 64), "f")
        for key, vec in zip(refs, matrix):
            groups[cat.indices[cat.labels[key]["en"]]] += vec
        proxies = L2Normalize().forward(groups)
    loss = ProxyLoss(proxies)
    opt = Adam(.0006 if pretrain else .00003)
    epochs = epochs or (80 if pretrain else 1)
    gold = [(g, en, 1.) for g, en, _ in golden() if en in cat.groups]
    for epoch in range(epochs):
        if pretrain and epoch in (46, 68):
            opt.lr *= .35
        rows = [(gray, en, 1.) for gray, en, _ in synthetic(cat, rng)] + gold + users
        if pretrain:
            # Include clean gallery anchors as well as perturbed queries.
            for idx in rng.choice(len(refs), len(refs)//4, replace=False):
                key = keys[idx]
                rows.append((refs[key], cat.labels[key]["en"], 1.))
        order = rng.permutation(len(rows))
        total = 0.
        for start in range(0, len(rows), batch_size):
            batch = [rows[i] for i in order[start:start+batch_size]]
            grays, names, weights = zip(*batch)
            x = net.forward(grays)
            total += float(loss.forward(x, [cat.indices[n] for n in names],
                                        np.array(weights, "f"))) * len(x)
            net.backward(loss.backward())
            opt.step([*net.layers, loss])
        if pretrain:
            print(f"epoch {epoch+1} loss {total/len(rows):.4f}", flush=True)
    return dict(trainSamples=len(rows)*epochs, synthetic=(len(rows)-len(users)-len(gold))*epochs)
