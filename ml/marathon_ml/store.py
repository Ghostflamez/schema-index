import json
import sqlite3
from contextlib import contextmanager


class Store:
    def __init__(self, root):
        self.root = root
        self.models = root / "models"
        self.models.mkdir(parents=True, exist_ok=True)
        (root / "logs").mkdir(exist_ok=True)
        with self.db() as db:
            db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS samples(
                seq INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT UNIQUE, owner TEXT,
                batch TEXT, day TEXT, item TEXT, source TEXT, gray BLOB, dh INTEGER,
                status TEXT, reason TEXT, fresh INTEGER DEFAULT 1, scope TEXT);
            CREATE INDEX IF NOT EXISTS recent ON samples(owner, seq);
            CREATE INDEX IF NOT EXISTS quota ON samples(owner, day);
            CREATE INDEX IF NOT EXISTS peers ON samples(item, owner);
            CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, entry TEXT);
            CREATE TABLE IF NOT EXISTS versions(version TEXT PRIMARY KEY);
            """)
            db.execute("BEGIN IMMEDIATE")
            if "scope" not in {row[1] for row in db.execute("PRAGMA table_info(samples)")}:
                db.execute("ALTER TABLE samples ADD COLUMN scope TEXT")

    @contextmanager
    def db(self, write=False):
        db = sqlite3.connect(self.root / "ml.db", timeout=30)
        try:
            with db:
                if write:
                    db.execute("BEGIN IMMEDIATE")
                yield db
        finally:
            db.close()

    def versions(self):
        with self.db() as db:
            return [v for v, in db.execute("SELECT version FROM versions ORDER BY rowid DESC")]

    def current(self):
        versions = self.versions()
        return versions[0] if versions else None

    def training_publications(self):
        with self.db() as db:
            # A packaged --initial refresh and its later bootstrap can log the
            # same version. Count it once when installed as the baseline.
            return db.execute("""SELECT count(*) FROM versions WHERE version IN (
                SELECT json_extract(entry,'$.publishedVersion') FROM runs
                WHERE json_extract(entry,'$.trigger')!='catalog'
                AND json_extract(entry,'$.publishedVersion') IS NOT NULL)""").fetchone()[0]

    def log(self, entry, through=0, *, install=True):
        raw = json.dumps(entry, allow_nan=False, separators=(",", ":"))
        with self.db(True) as db:
            db.execute("INSERT INTO runs VALUES(?,?)", (entry["runId"], raw))
            if install and entry["publishedVersion"]:
                db.execute("INSERT INTO versions VALUES(?)", (entry["publishedVersion"],))
            if through:
                db.execute("UPDATE samples SET fresh=0 WHERE seq<=? AND status='accepted'", (through,))
        with (self.root / "logs/runs.jsonl").open("a", encoding="utf8") as out:
            out.write(raw+"\n")

    def runs(self, limit=50, rid=None):
        with self.db() as db:
            rows = db.execute("SELECT entry FROM runs WHERE (? IS NULL OR id=?) ORDER BY rowid DESC LIMIT ?",
                              (rid, rid, limit))
            return [json.loads(raw) for raw, in rows]

    def stats(self):
        with self.db() as db:
            counts = dict(accepted=0, quarantined=0, rejected=0)
            counts.update(db.execute("SELECT status,count(*) FROM samples GROUP BY status"))
            top = db.execute("SELECT owner,count(*) n FROM samples GROUP BY owner ORDER BY n DESC LIMIT 10")
            return dict(**counts, byUser=dict(top=list(top)))

    def pending(self):
        with self.db() as db:
            return db.execute("SELECT count(*) FROM samples WHERE status='accepted' AND fresh=1").fetchone()[0]

    def remove(self, *, owner=None, batch=None, ids=None):
        with self.db(True) as db:
            if ids is not None:
                return db.executemany("DELETE FROM samples WHERE sid=?", [(s,) for s in ids]).rowcount
            if owner is not None:
                return db.execute("DELETE FROM samples WHERE owner=?", (owner,)).rowcount
            return db.execute("DELETE FROM samples WHERE batch=?", (batch,)).rowcount

    def quarantine(self, owner):
        with self.db(True) as db:
            return db.execute("""UPDATE samples SET status='quarantined',reason='banned'
                                 WHERE owner=?""", (owner,)).rowcount
