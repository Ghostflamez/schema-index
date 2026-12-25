"""Time the full paired-evaluation pipeline using a disposable 20k workload."""
from pathlib import Path
import sys
import tempfile
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from marathon_ml.config import ROOT, Config, catalog_dir
from marathon_ml.scheduler import Scheduler

with tempfile.TemporaryDirectory(dir=ROOT) as folder:
    app = Scheduler(Config("local", "benchmark", Path(folder), catalog_dir()))
    try:
        # Replicate already accepted rows to stress training without collecting user data.
        refs = list(app.cat.references.items())
        with app.store.db(True) as db:
            db.executemany("""INSERT INTO samples(sid,item,gray,source,status)
                              VALUES(?,?,?,'auto','accepted')""",
                           ((str(i), refs[i%len(refs)][0], refs[i%len(refs)][1].tobytes())
                            for i in range(20000-len(refs)-22)))
        run = app.start(wait=True)
        print(run)
        assert run["status"] in ("published", "rejected")
    finally:
        app.close()
