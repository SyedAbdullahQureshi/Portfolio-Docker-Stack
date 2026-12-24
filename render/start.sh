#!/bin/bash
set -euo pipefail
: "${DATABASE_URL:?}" "${RENDER_EXTERNAL_HOSTNAME:?}" "${SESSION_SECRET:?}" "${QUERYGUARD_SECRET_KEY:?}"
unset ACCESS_HASH_B64
(cd /campus/backend && exec runuser -u campus -- env -i PATH="$PATH" NODE_ENV=production TRUST_SINGLE_PROXY=1 MAX_UPLOAD_MB=4 CORS_ORIGINS="https://$RENDER_EXTERNAL_HOSTNAME" SESSION_SECRET="$SESSION_SECRET" DATABASE_URL="$DATABASE_URL" node server.js) &
(cd /query && exec runuser -u guard -- env -i PATH="$PATH" HOME=/home/guard OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 QUERYGUARD_ENV=production QUERYGUARD_HTTPS=1 DATABASE_URL="$DATABASE_URL" QUERYGUARD_SECRET_KEY="$QUERYGUARD_SECRET_KEY" gunicorn --bind 127.0.0.1:5000 --threads 2 --timeout 90 app:app) &
unset DATABASE_URL SESSION_SECRET QUERYGUARD_SECRET_KEY
(cd /firewall && exec runuser -u firewall -- python -c 'from firewall_rules.ui import launch_app; launch_app(server_name="127.0.0.1",server_port=7860,root_path="/firewall",show_error=False)') &
(cd /monitor && exec runuser -u nobody -- python -u watch.py) &
# Keep ingress closed until all applications have booted.
python - <<'CHECK'
import time
from urllib.request import urlopen
for _ in range(90):
    try:
        for port, path in [(4000, "/readyz"), (5000, "/readyz"), (7860, "/")]:
            with urlopen(f"http://127.0.0.1:{port}{path}", timeout=3) as response:
                if response.status != 200:
                    raise OSError("not ready")
        break
    except OSError:
        time.sleep(1)
else:
    raise SystemExit("Application readiness timeout")
CHECK
nginx -c /gateway/nginx.conf -g 'daemon off;' &
wait -n
exit 1
