import argparse
import json

from .config import Config
from .data import Catalog
from .scheduler import Scheduler, Busy, acquire
from .service import Server
from .store import Store
from .train import pretrain, evaluate_current


def main():
    parser = argparse.ArgumentParser(prog="python -m marathon_ml")
    parser.add_argument("action", choices=["pretrain", "serve", "train", "eval"])
    action = parser.parse_args().action
    config = Config.env()
    if action == "serve":
        with Server(config) as server:
            try:
                print("ML listening on", server.server_address, flush=True)
                server.serve_forever()
            except KeyboardInterrupt:
                pass
        return
    if action == "pretrain":
        config.data.mkdir(parents=True, exist_ok=True)
        with acquire(config.data):
            result = pretrain(Catalog(config.catalog), Store(config.data))
    elif action == "eval":
        result = evaluate_current(Store(config.data), Catalog(config.catalog))
    else:
        scheduler = Scheduler(config)
        try:
            result = scheduler.start(wait=True)
        finally:
            scheduler.close()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if result.get("status") == "failed":
        raise SystemExit(1)


if __name__ == "__main__":
    try:
        main()
    except Busy:
        raise SystemExit("training in progress")
