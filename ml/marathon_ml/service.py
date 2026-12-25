"""Internal ML_API v1 HTTP transport."""
import hmac
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs, unquote

from .export import read
from .filter import ingest, string
from .scheduler import Busy, Scheduler


class BadRequest(Exception):
    pass


def check(condition):
    if not condition:
        raise BadRequest


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def reply(self, body, status=200, content_type="application/json; charset=utf-8"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def error(self, status, code, message):
        self.reply({"error": dict(code=code, message=message)}, status)

    def body(self, limit=1024**2):
        size = int(self.headers.get("Content-Length", 0))
        check(0 < size <= limit and not self.headers.get("Transfer-Encoding"))
        raw = self.rfile.read(size)
        check(len(raw) == size)
        obj = json.loads(raw.decode("utf8"))
        check(isinstance(obj, dict))
        return obj

    def route(self):
        app = self.server.app
        store = app.store
        url = urlsplit(self.path)
        path = unquote(url.path)
        method = self.command
        if method == "GET" and path == "/v1/health":
            stats = store.stats()
            return self.reply(dict(status="ok", mode=app.config.mode, modelVersion=store.current(),
                                   training=app.training, samples={k: stats[k] for k in ("accepted", "quarantined")}))
        keys = self.headers.get_all("X-ML-Key", [])
        if len(keys) != 1 or not hmac.compare_digest(keys[0].encode(), app.config.key.encode()):
            return self.error(401, "unauthorized", "invalid X-ML-Key")
        if path == "/v1/samples":
            if method == "POST":
                # 500 base64-encoded 4096-byte crops exceed the public API's 1 MiB.
                rows = self.body(4*1024**2).get("samples")
                check(isinstance(rows, list) and 1 <= len(rows) <= 500 and
                      all(isinstance(s, dict) and string(s.get("sampleId")) for s in rows))
                result = ingest(store, app.cat, rows, app.config.mode == "cloud")
                if app.config.mode == "local":
                    app.wake.set()
                return self.reply(dict(results=result))
            if method == "DELETE":
                obj = self.body()
                if set(obj) == {"sampleIds"}:
                    ids = obj["sampleIds"]
                    check(isinstance(ids, list) and ids and all(string(s) for s in ids))
                    return self.reply(dict(deleted=store.remove(ids=ids)))
                check(set(obj) == {"batchId"} and string(obj["batchId"]))
                return self.reply(dict(deleted=store.remove(batch=obj["batchId"])))
        user = re.fullmatch(r"/v1/users/([^/]+)(/quarantine)?", path)
        if user:
            owner, action = user.groups()
            check(string(owner))
            if method == "POST" and action:
                return self.reply(dict(quarantined=store.quarantine(owner)))
            if method == "DELETE" and not action:
                return self.reply(dict(deleted=store.remove(owner=owner)))
        if method == "POST" and path == "/v1/train":
            check(self.body() == {"reason": "manual"})
            return self.reply(dict(runId=app.start()))
        if method == "GET":
            if path == "/v1/stats":
                return self.reply(dict(samples=store.stats(), models=dict(current=store.current(),
                                                                         history=store.versions())))
            if path == "/v1/runs":
                limit = int(parse_qs(url.query).get("limit", ["50"])[0])
                check(0 < limit <= 10000)
                return self.reply(dict(runs=store.runs(limit)))
            if path.startswith("/v1/runs/"):
                entries = store.runs(1, path[len("/v1/runs/"):])
                if entries:
                    return self.reply(entries[0])
            if path == "/v1/models/current" and store.current():
                return self.reply(read(store.models / store.current(), "manifest.json"))
            model = re.fullmatch(r"/v1/models/([^/]+)/([^/]+)", path)
            if model and model[1] in store.versions():
                folder = store.models / model[1]
                if model[2] in read(folder, "manifest.json")["files"].values():
                    kind = "application/json" if model[2].endswith(".json") else "application/octet-stream"
                    return self.reply((folder / model[2]).read_bytes(), content_type=kind)
        self.error(404, "not_found", "not found")

    def dispatch(self):
        try:
            self.route()
        except (BadRequest, ValueError, RecursionError):
            self.error(400, "bad_request", "invalid request")
        except Busy:
            self.error(409, "busy", "training in progress")
        except (ConnectionError, TimeoutError):
            self.close_connection = True
        except Exception:
            self.error(500, "internal", "internal error")

    do_POST = do_GET = do_DELETE = dispatch

    def log_message(self, *args):
        # No user identifiers in access logs.
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = False

    def __init__(self, config):
        if not config.key or not config.key.isascii() or not config.key.isprintable():
            raise ValueError("set ML_KEY to a non-empty ASCII secret")
        if config.mode == "local" and config.host not in ("127.0.0.1", "localhost"):
            raise ValueError("local mode requires loopback")
        super().__init__((config.host, config.port), Handler)
        try:
            self.app = Scheduler(config)
            self.app.launch()
        except Exception:
            super().server_close()
            raise

    def server_close(self):
        super().server_close()
        if hasattr(self, "app"):
            self.app.close()
