"""Non-blocking single writer for CLI and HTTP sharing a data directory."""
import os
import threading

from .data import Catalog
from .store import Store
from .train import bootstrap, catalog_changed, ensure_catalog, record, run


class Busy(Exception):
    pass


def acquire(root):
    handle = (root / "train.lock").open("a+b")
    try:
        handle.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as exc:
        handle.close()
        raise Busy from exc
    return handle


class Scheduler:
    def __init__(self, config):
        self.config = config
        self.store = Store(config.data)
        self.cat = Catalog(config.catalog)
        if not self.store.current() or catalog_changed(self.store, self.cat):
            with acquire(config.data):
                bootstrap(self.store)
                ensure_catalog(self.store, self.cat)
        self.stopped = threading.Event()
        self.wake = threading.Event()
        self.guard = threading.Lock()
        self.worker = self.timer = None

    @property
    def training(self):
        if self.worker and self.worker.is_alive():
            return True
        try:
            acquire(self.config.data).close()
            return False
        except Busy:
            return True

    def execute(self, handle, entry):
        with handle:
            return run(self.config, self.store, entry, refresh=self.refresh)

    def refresh(self):
        self.cat = Catalog(self.config.catalog)
        return self.cat

    def start(self, trigger="manual", wait=False):
        with self.guard:
            if self.stopped.is_set() or self.training:
                raise Busy
            handle = acquire(self.config.data)
            entry = record(trigger)
            if wait:
                return self.execute(handle, entry)
            self.worker = threading.Thread(target=self.execute, args=(handle, entry), name="ml-train")
            self.worker.start()
            return entry["runId"]

    def check(self):
        if self.config.mode == "cloud":
            trigger = "schedule"
        elif self.store.pending() >= self.config.threshold:
            trigger = "local_threshold"
        else:
            # No sample threshold applies to metadata-only updates.
            if self.training:
                return
            try:
                if not catalog_changed(self.store, self.refresh()):
                    return
            except (OSError, ValueError, KeyError):
                # Have the worker retry and log a failed check if still invalid.
                pass
            trigger = "catalog"
        try:
            return self.start(trigger)
        except Busy:
            if trigger == "schedule":
                entry = record(trigger, self.store.current())
                stats = self.store.stats()
                entry["data"].update(accepted=stats["accepted"], quarantined=stats["quarantined"],
                                     new=self.store.pending())
                entry.update(status="skipped", reason="busy", finishedAt=entry["startedAt"])
                self.store.log(entry)
                return entry["runId"]

    def loop(self):
        cloud = self.config.mode == "cloud"
        while not self.stopped.is_set():
            if cloud:
                if self.stopped.wait(self.config.interval*60):
                    break
            self.check()
            if not cloud:
                self.wake.wait(10)
                self.wake.clear()

    def launch(self):
        self.timer = threading.Thread(target=self.loop, name="ml-schedule")
        self.timer.start()

    def close(self):
        self.stopped.set()
        self.wake.set()
        if self.timer:
            self.timer.join()
        with self.guard:
            if self.worker:
                self.worker.join()
