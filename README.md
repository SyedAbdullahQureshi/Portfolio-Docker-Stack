# Portfolio Docker Stack

Run three web applications and a health dashboard on one machine. Stop Campus
Connect during a [recovery drill](verification.txt) and watch the dashboard report
the outage while QueryGuard and Firewall Analyzer continue serving requests.

## Quick start

Requires Docker Compose v2 with BuildKit, Python 3.10+, and network access for
the first image builds. Tested on Linux x86-64. Run from the repository root.

```sh
python3 init.py
docker compose up -d --build --wait --wait-timeout 240
python3 check.py
```

| Open on the Docker host | Service |
| --- | --- |
| http://127.0.0.1:18080/ | Live status, response times and the last 50 transitions |
| http://127.0.0.1:14000/ | Campus Connect with a private MySQL 8.4 service |
| http://127.0.0.1:15000/ | QueryGuard running under Gunicorn |
| http://127.0.0.1:17860/ | Firewall Analyzer with a bundled sample CSV |

Use a fictional student account. MySQL starts with the schema only. Create a student account on the registration page. QueryGuard
trains on synthetic inputs during the build. Only use sample data. The stack
uses local HTTP, has no external alert recipients and is unsuitable for public
exposure. Keep the ports on 127.0.0.1. The database has no published host port.

## Monitoring

Every five seconds the monitor checks the Campus users table through its
readiness endpoint, a SQLite read and model load in QueryGuard, and the
Firewall UI home page. The last check does not exercise every Gradio operation.
The monitor records state changes to stdout and keeps a short history in
memory. GET /status returns JSON. GET /readyz on port 18080 returns 200 for
all services ready and 503 if a service is unavailable or checks become stale.

```sh
docker compose ps
docker compose logs --tail 20 monitor
python3 check.py --drill
```

The drill stops Campus Connect, checks for a 503 and two healthy peers, then
starts Campus again and checks for recovery. Run it only when a brief outage
is acceptable. The monitor reports failures. Docker restarts exited containers
unless explicitly stopped. An unhealthy flag alone does not restart a process.

## Data and lifecycle

`init.py` generates four random local secrets in .env on the first run. Preserve
this file with the volumes, keep it private and avoid printing resolved Compose
configuration. Losing the original .env disconnects the existing MySQL volume.
The public key volume contains only MySQL's public authentication key.

```sh
docker compose stop
docker compose start
```

Named volumes retain MySQL, uploads and QueryGuard runtime databases. Startup
can take a minute. Monitoring history resets on monitor restart. Use
`docker compose down` to remove the service containers and retain volumes.
Do not use the volume removal flag if you need the data.

## Source

This local package uses Campus Connect acaa811, QueryGuard 2c2e2eb and
Firewall Rule Analysis System cb22226. It adds local readiness endpoints,
container recipes and monitoring. Existing demo databases, model binaries,
seeds, generated credentials and dependency directories are excluded.

## Render Free with Neon PostgreSQL

Build the repository root with `render/Dockerfile` on branch `deploy/render`.
Select one Free web service in Singapore, set PORT to 8080 and use
`/livez` for gateway liveness. Set DATABASE_URL to a dedicated Neon PostgreSQL
database with verified TLS (sslmode=verify-full). Set SESSION_SECRET and
QUERYGUARD_SECRET_KEY to independent random secrets of at least 32 bytes.
Keep these in the provider environment. Render supplies RENDER_EXTERNAL_HOSTNAME.

Startup creates missing tables and waits for all three applications.
Campus files (4 MB each), sessions, account records and QueryGuard reports
use PostgreSQL. This initializes an empty database and does not import
existing MySQL or SQLite records. Check /monitor for service status.
The first check after idle can take several seconds. Render may sleep after
15 minutes and both providers enforce free usage limits.

For automatic releases, connect the Blueprint on the `deploy/render` branch
and supply DATABASE_URL privately when prompted. The Blueprint generates the
two signing keys. Once provisioned, commits to this branch trigger a build.
Changes on main need to be merged into deploy/render first. The YAML file
alone does not activate hosting. Stop if the provider requests a card.
