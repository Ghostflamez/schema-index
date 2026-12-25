import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INITIAL = ROOT / "models" / "initial"


def catalog_dir():
    if "CATALOG_DIR" in os.environ:
        return Path(os.environ["CATALOG_DIR"]).resolve()
    return next(p for p in (ROOT.parent / "web/data", ROOT.parent / "data")
                if (p / "app-data.json").is_file())


@dataclass(frozen=True)
class Config:
    mode: str
    key: str
    data: Path
    catalog: Path
    interval: float = 30
    threshold: int = 20
    host: str = "127.0.0.1"
    port: int = 8731

    @classmethod
    def env(cls):
        get = os.environ.get
        return cls(get("ML_MODE", get("MODE", "local")), get("ML_KEY", ""),
                   Path(get("ML_DATA_DIR", ROOT / "runtime")).resolve(), catalog_dir(),
                   float(get("TRAIN_INTERVAL_MIN", 30)), int(get("LOCAL_TRAIN_MIN_NEW", 20)),
                   get("HOST", "127.0.0.1"), int(get("PORT", 8731)))

    def __post_init__(self):
        if self.mode not in ("local", "cloud") or not (0 < self.interval < 1e6 and self.threshold > 0):
            raise ValueError("invalid training configuration")
