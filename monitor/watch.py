import json
import os
import time
import threading
import urllib.request
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

targets = {
    "Campus Connect": "http://campus:4000/readyz",
    "QueryGuard": "http://query:5000/readyz",
    "Firewall Analyzer": "http://firewall:7860/",
}
state = b'{"services":[],"events":[]}'
page = Path("index.html").read_bytes()


def check(item):
    name, url = item
    start = time.monotonic()
    try:
        with urllib.request.urlopen(url, timeout=4) as response:
            ready = response.status == 200 and (
                json.load(response).get("ready") is True if url.endswith("readyz")
                else b"html" in response.read(512).lower()
            )
    except Exception:
        ready = False
    return dict(name=name, ready=ready, ms=round(1000 * (time.monotonic() - start)))


# Probe external storage only while a visitor is viewing status.
on_demand = bool(os.environ.get("RENDER"))
last_request = 0.0


def watch():
    global state
    events = deque(maxlen=50)
    previous = {}
    with ThreadPoolExecutor(max_workers=3) as workers:
        while True:
            if on_demand and time.monotonic() - last_request > 15:
                time.sleep(1)
                continue
            rows = list(workers.map(check, targets.items()))
            now = datetime.now(timezone.utc).isoformat(timespec="seconds")
            for row in rows:
                name = row["name"]
                if previous.get(name) != row["ready"]:
                    event = dict(time=now, name=name, status="UP" if row["ready"] else "DOWN")
                    print(json.dumps(event))
                    events.appendleft(event)
                    previous[name] = row["ready"]
            state = json.dumps(dict(checked=now, services=rows, events=list(events))).encode()
            time.sleep(5)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path not in ("/", "/status", "/readyz"):
            return self.send_error(404)
        global last_request
        last_request = time.monotonic()
        snapshot = state
        body = page if self.path == "/" else snapshot
        data = json.loads(snapshot)
        ok = (len(data["services"]) == len(targets)
              and all(row["ready"] for row in data["services"])
              and time.time() - datetime.fromisoformat(data["checked"]).timestamp() < 20)
        self.send_response(503 if self.path == "/readyz" and not ok else 200)
        self.send_header("Content-Type", "text/html; charset=utf-8" if self.path == "/" else "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


threading.Thread(target=watch, daemon=True).start()
ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
