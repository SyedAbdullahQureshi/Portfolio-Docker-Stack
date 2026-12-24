#!/bin/bash
set -euo pipefail
: "${DATABASE_URL:?}" "${SESSION_SECRET:?}" "${CORS_ORIGINS:?}" "${PORT:?}"
export NODEJS_VERSION=24 NODE_ENV=production TRUST_SINGLE_PROXY=1 MAX_UPLOAD_MB=4
root="$HOME/portfolio"
child=
stop() {
    if [[ -n $child ]]; then
        kill -TERM "$child" 2>/dev/null || true
        wait "$child" || true
    fi
}
trap 'stop; exit 0' TERM INT
while true; do
    slot=$(readlink "$root/current")
    cd "$root/$slot/campus/backend"
    node --max-old-space-size=112 server.js &
    child=$!
    while [[ $(readlink "$root/current") == "$slot" ]]; do
        if ! kill -0 "$child" 2>/dev/null; then wait "$child"; exit 1; fi
        sleep 5
    done
    stop
done
