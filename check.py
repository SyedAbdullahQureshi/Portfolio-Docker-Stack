"""Run locally with Python 3.10+. --drill briefly stops this stack's Campus service."""
import argparse
from http.client import HTTPConnection
import json
from pathlib import Path
import subprocess
import time


def get(port, path, method="GET"):
    c = HTTPConnection("127.0.0.1", port, timeout=10)
    try:
        c.request(method, path)
        response = c.getresponse()
        return response.status, response.read(), response.getheader("Location")
    finally:
        c.close()


def check(port, path, expected=200, method="GET"):
    status, body, location = get(port, path, method)
    if status != expected:
        raise RuntimeError(f"{port}{path} expected {expected}, received {status}")
    print(method, port, path, status, flush=True)
    return body, location


def wait(ready, timeout=100):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            status, body, _ = get(18080, "/readyz")
            payload = json.loads(body)
            flags = {s["name"]: s["ready"] for s in payload["services"]}
            if (status == (200 if ready else 503) and flags == {
                "Campus Connect": ready, "Firewall Analyzer": True, "QueryGuard": True
            }):
                print("Monitor", status, flags, flush=True)
                return payload
        except OSError:
            pass
        time.sleep(2)
    raise TimeoutError("Service state did not converge")


def compose(action):
    subprocess.run(["docker", "compose", action, "campus"],
                   cwd=Path(__file__).resolve().parent, check=True, timeout=60)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--drill", action="store_true")
    args = parser.parse_args()
    wait(True)
    for port in (14000, 15000, 17860, 18080):
        check(port, "/")
    check(14000, "/api/auth/session", 401)
    check(14000, "/api/auth/login", 403, "POST")
    for path in ("/dashboard", "/export/csv", "/export/pdf"):
        if check(15000, path, 302)[1] != "/login":
            raise RuntimeError("Unexpected redirect")
    if args.drill:
        try:
            compose("stop")
            wait(False)
        finally:
            compose("start")
        result = wait(True)
        events = [e["status"] for e in result["events"] if e["name"] == "Campus Connect"]
        if events[:2] != ["UP", "DOWN"]:
            raise RuntimeError("Recovery transition missing")
        print("Recovery recorded", flush=True)
