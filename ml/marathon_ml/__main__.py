import argparse
import json

from .config import Config
from .data import Catalog
from .scheduler import Scheduler, Busy, acquire
from .service import Server
from .store import Store
from .train import bootstrap, pretrain, evaluate_current, refresh_catalog


def main():
    parser = argparse.ArgumentParser(prog="python -m marathon_ml")
    parser.add_argument("action", choices=["pretrain", "serve", "train", "eval", "refresh-catalog"])
    parser.add_argument("--initial", action="store_true", help="refresh the packaged model only")
    args = parser.parse_args()
    action = args.action
    if args.initial and action != "refresh-catalog":
        parser.error("--initial requires refresh-catalog")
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
    elif action == "refresh-catalog":
        store = Store(config.data)
        with acquire(config.data):
            if not args.initial:
                bootstrap(store)
            result = refresh_catalog(store, Catalog(config.catalog), initial=args.initial)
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
