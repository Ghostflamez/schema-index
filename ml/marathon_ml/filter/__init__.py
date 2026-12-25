import re
from datetime import datetime, timedelta
from collections import defaultdict

import numpy as np
from PIL import Image

from ..data import decode, encode, WEIGHTS
from ..evaluate import hand, descriptors, GroupIndex
from ..export import now, load


def dhash(gray):
    tiny = np.asarray(Image.fromarray(gray).resize((9, 8), Image.Resampling.LANCZOS))
    bits = np.packbits(tiny[:, 1:] > tiny[:, :-1])
    return int.from_bytes(bits.tobytes(), "big", signed=True)


def distance(a, b):
    return ((a ^ b) & ((1 << 64)-1)).bit_count()


def string(value, length=256):
    return isinstance(value, str) and 0 < len(value) <= length and value.isprintable()


def validate(s, cat):
    label = s.get("label")
    if not (all(string(s.get(k)) for k in ("sampleId", "userHash", "batchId", "source")) and
            isinstance(label, dict) and all(string(label.get(k)) for k in ("id", "en", "shape")) and
            s["source"] in WEIGHTS and isinstance(s.get("free"), bool) and
            string(s.get("rarity"), 32) and string(s.get("ts"), 40) and
            string(s.get("gray"), 5464) and len(s["gray"]) == 5464):
        return None, "bad_format"
    try:
        if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)", s["ts"]):
            return None, "bad_format"
        if datetime.fromisoformat(s["ts"]).utcoffset() != timedelta(0):
            return None, "bad_format"
        gray = decode(s["gray"])
        if encode(gray) != s["gray"]:
            return None, "bad_format"
    except ValueError:
        return None, "bad_format"
    expected = cat.labels.get(label["id"])
    if expected is None:
        return None, "unknown_id"
    if any(label[k] != v for k, v in expected.items()):
        return None, "label_mismatch"
    if gray.std() < 6:
        return None, "blank_image"
    if np.mean((gray == 0) | (gray == 255)) >= .95 or not 8 <= gray.mean() <= 240:
        return None, "bad_exposure"
    return gray, None


def similarity_gap(index, vector, en, *, learned):
    """Best competing group minus label score. Never mask by shape or scope."""
    if en not in index.indices or len(index.indices) < 2:
        return 0.
    values = index.maxima(vector)
    pos = index.indices[en]
    label = float(values[pos])
    values[pos] = -np.inf
    gap = float(values.max()) - label
    # Model cosine maps to [0,1]; hand descriptors are already nonnegative.
    return gap / 2 if learned else gap


def decide(db, owner, item, dh, day, cloud, gap):
    hashes = db.execute("""SELECT dh FROM samples WHERE owner=? AND item=?
                           AND status!='rejected' AND dh IS NOT NULL""", (owner, item))
    if any(distance(dh, prev) <= 3 for prev, in hashes):
        return "rejected", "duplicate"
    if cloud:
        n = db.execute("SELECT count(*) FROM samples WHERE owner=? AND day=?", (owner, day)).fetchone()[0]
        if n >= 3000:
            return "rejected", "rate_limited"
        if gap() > .15:
            return "quarantined", "label_doubt"
        history = db.execute("SELECT status FROM samples WHERE owner=? ORDER BY seq DESC LIMIT 200", (owner,))
        flags = [status != "accepted" for status, in history]
        if sum(flags) > .3*len(flags):
            return "quarantined", "low_trust"
    return "accepted", None


def ingest(store, cat, samples, cloud):
    results = []
    # Serialize decisions with the insert so concurrent retries cannot pass dedup.
    with store.db(True) as db:
        net = index = None
        for s in samples:
            sid = s["sampleId"]
            prev = db.execute("SELECT status,reason FROM samples WHERE sid=?", (sid,)).fetchone()
            if prev:
                status, reason = prev
            else:
                gray, reason = validate(s, cat)
                day = now()[:10]
                owner, batch, source = [s[k] if string(s.get(k)) else "" for k in ("userHash", "batchId", "source")]
                status, item, dh = "rejected", None, None
                if reason is None:
                    label = s["label"]
                    item, dh = label["id"], dhash(gray)

                    def gap():
                        nonlocal net, index
                        if index is None:
                            version = store.current()
                            if version:
                                net, refs, _ = load(store.models / version)
                            else:
                                refs = descriptors(cat)
                            index = GroupIndex(*refs)
                        vector = net.forward([gray])[0] if net else hand(gray, label["shape"] == "wide")
                        return similarity_gap(index, vector, label["en"], learned=net is not None)

                    status, reason = decide(db, owner, item, dh, day, cloud, gap)
                pixels = gray.tobytes() if status != "rejected" else None
                scope = s["label"].get("scope") if isinstance(s.get("label"), dict) else None
                note = scope if string(scope) else None
                db.execute("""INSERT INTO samples(sid,owner,batch,day,item,source,gray,dh,status,reason,scope)
                              VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                           (sid, owner, batch, day, item, source, pixels, dh, status, reason, note))
            results.append(dict(sampleId=sid, status=status, reasons=[reason] if reason else []))
    return results


def promote(db):
    peers = defaultdict(list)
    for item, seq, user, dh, status in db.execute("""
        SELECT item,seq,owner,dh,status FROM samples WHERE status!='rejected'
        AND gray IS NOT NULL AND coalesce(reason,'')!='banned'"""):
        peers[item].append((seq, user, dh, status))
    for group in peers.values():
        for seq, owner, dh, status in group:
            if status == "quarantined" and any(
                    other != owner and distance(dh, value) <= 6 for _, other, value, _ in group):
                db.execute("UPDATE samples SET status='accepted',reason=NULL,fresh=1 WHERE seq=?", (seq,))
