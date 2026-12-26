"""One daily snapshot per database, using SQLite's online backup API."""
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory


def snapshot(source, directory, day):
    directory.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=directory) as work:
        copy = Path(work) / "snapshot.db"
        with closing(sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)) as db, \
                closing(sqlite3.connect(copy)) as dest:
            db.backup(dest, pages=256)
            if dest.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                raise RuntimeError("Invalid snapshot of " + str(source))
        copy.replace(directory / f"{source.stem}-{day}.db")
    for old in sorted(directory.glob(source.stem + "-????-??-??.db"))[:-7]:
        old.unlink()


if __name__ == "__main__":
    os.umask(0o077)
    today = datetime.now(timezone.utc).date().isoformat()
    for name in ("server", "ml"):
        snapshot(Path(f"/{name}/{name}.db"), Path("/backups"), today)
        print(name, today, "OK")
