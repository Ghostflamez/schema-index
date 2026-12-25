from collections import defaultdict
import numpy as np

from ..data import golden, synthetic
from ..nn import L2Normalize

FUSION = dict(weight=.5, high=.82, margin=.12)


def gallery(net, cat, users):
    keys = list(cat.references)
    vectors = net.embed(list(cat.references.values()))
    refs = dict(zip(keys, vectors))
    sums = defaultdict(lambda: np.zeros(64, "f"))
    counts = defaultdict(int)
    if users:
        for (_, en, weight), vec in zip(users, net.embed([u[0] for u in users])):
            sums[en] += vec * weight
            counts[en] += 1
    rows, matrix = [], []
    for en, group in cat.groups.items():
        def add(vec, count, label):
            rows.append(dict(key=en, en=en, shape=label["shape"], count=count))
            matrix.append(vec)

        for key in group[:3 if counts[en] else 4]:
            add(refs[key], 1, cat.labels[key])
        if counts[en]:
            add(L2Normalize().forward(sums[en]), counts[en], cat.labels[group[0]])
    return rows, np.stack(matrix)


def refresh_gallery(net, cat, previous, user_groups):
    """Re-embed icons with frozen weights, carrying forward only published centroids."""
    old = defaultdict(list)
    for row, vec in zip(*previous):
        old[row["en"]].append((row, vec))
    icons, vectors = gallery(net, cat, [])
    rows, matrix, retained = [], [], set()
    offset = 0
    for en, group in cat.groups.items():
        end = offset + min(4, len(group))
        prior = old.get(en)
        centroid = False
        if prior:
            last, vec = prior[-1]
            if user_groups is not None:
                centroid = en in user_groups
            else:
                # Legacy exports put the user mean last, after at most three icons.
                centroid = last["count"] > 1 or (
                    len(prior) == min(3, len(group)) + 1 and
                    not any(np.allclose(vec, v, atol=1e-6) for v in vectors[offset:end]))
        stop = min(end, offset+3) if centroid else end
        rows.extend(icons[offset:stop])
        matrix.extend(vectors[offset:stop])
        if centroid:
            rows.append(dict(icons[offset], count=last["count"]))
            matrix.append(vec)
            retained.add(en)
        offset = end
    return (rows, np.stack(matrix)), retained


def hand(gray, wide):
    # Only the 64x64 grayscale crop is available on the server. Recompute
    # foreground + gradient descriptors in this coordinate system.
    a = np.asarray(gray, "f")
    if wide:
        a = np.pad(np.maximum(a[25:39, 24:40]-95, 0), ((16, 16), (18, 18)))
    else:
        a = np.maximum(a[14:60, 6:58]-max(55, np.median(a[:, -3:])+20), 0)
    dy, dx = np.gradient(a)
    unit = L2Normalize()
    return unit.forward(np.concatenate([unit.forward(a.ravel()), unit.forward(np.hypot(dx, dy).ravel())]))


class GroupIndex:
    """Cosine maxima over all prototypes of each English name, in catalog order."""
    def __init__(self, rows, matrix):
        self.indices = {}
        self.groups = np.array([self.indices.setdefault(row["en"], len(self.indices))
                                for row in rows], dtype=np.intp)
        self.matrix = np.ascontiguousarray(matrix, dtype="f")

    def maxima(self, vector):
        out = np.full(len(self.indices), -np.inf, dtype="f")
        # Batched row dots keep the same rounding as the old per-icon dot
        # products, which matters on nearly identical core/key prototypes.
        dots = (self.matrix[:, None, :] @ vector).ravel()
        np.maximum.at(out, self.groups, dots)
        return out

    def scores(self, vector, candidates):
        values = self.maxima(vector)
        return {en: float(values[self.indices[en]]) for en in candidates if en in self.indices}


def descriptors(cat):
    return (list(cat.labels.values()), np.stack([hand(gray, cat.labels[k]["shape"] == "wide")
                                                for k, gray in cat.references.items()]))


def evaluation_index(cat):
    """Mirror the front-end item filter before joining model scores by en."""
    labels, vectors = descriptors(cat)
    blocks = defaultdict(list)
    for i, row in enumerate(labels):
        scope = cat.scopes[row["id"]]
        blocks[scope].append(i)
        if "/" in scope:
            blocks[scope.split("/")[0]].append(i)
    return {scope: (GroupIndex([labels[i] for i in ids], vectors[ids]),
                    {labels[i]["en"]: labels[i]["shape"] for i in ids})
            for scope, ids in blocks.items()}


def exam(extra=(), *, cat):
    # Golden screenshots carry the observed section title. For user and
    # synthetic cases, use the item's current catalog entry, not upload scope.
    cases = [*extra, *synthetic(cat, np.random.default_rng(1061), exam=True)]
    return [*golden(), *((gray, en, cat.scopes[key]) for gray, en, key in cases)]


def evaluate(net, refs, samples, manual, fusion=FUSION):
    index = GroupIndex(*refs)
    vectors = net.embed([row[0] for row in samples])
    categories = defaultdict(list)
    high = []
    top3 = top1 = 0
    for (gray, truth, scope), vector in zip(samples, vectors):
        block, candidates = manual.get(scope, (None, {}))
        model = index.scores(vector, candidates)
        ranked = sorted(model, key=model.get, reverse=True)
        hit = bool(ranked) and truth == ranked[0]
        categories[scope.split("/")[0]].append(hit)
        top1 += hit
        top3 += truth in ranked[:3]
        if not ranked or len(model) != len(candidates):
            continue
        base = block.scores(hand(gray, candidates.get(truth) == "wide"), candidates)
        if base and ranked[0] == max(base, key=base.get):
            weight = fusion["weight"]
            values = sorted((weight*v+(1-weight)*base.get(en, 0)
                             for en, v in model.items()), reverse=True)
            if values[0] >= fusion["high"] and values[0] - (values+[0])[1] >= fusion["margin"]:
                high.append(hit)
    size = len(samples)
    return dict(top1=top1/size, top3=top3/size, evalSize=size,
                byCategory={k: sum(v)/len(v) for k, v in categories.items()},
                highPrecision=sum(high)/max(1, len(high)), highCoverage=len(high)/size)


def publishable(candidate, current):
    return current is None or (candidate["top1"] >= current["top1"] and
                               candidate["highPrecision"] >= current["highPrecision"] - .002)
