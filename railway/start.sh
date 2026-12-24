#!/bin/bash
set -euo pipefail
: "${ACCESS_HASH_B64:?}" "${RAILWAY_PUBLIC_DOMAIN:?}"
test -d /state
umask 077
install -d -m 700 -o mysql /state/mysql /run/mysqld
install -d -m 700 -o campus /state/uploads
install -d -m 700 -o guard /state/query
for key in database session signing; do
  if [[ ! -s /state/$key ]]; then
    python -c 'import secrets; print(secrets.token_hex(32))' > "/state/$key"
  fi
done
printf 'portfolio:' >/run/access
echo "$ACCESS_HASH_B64" | base64 -d >>/run/access
chown www-data /run/access
unset ACCESS_HASH_B64
umask 022
if [[ ! -d /state/mysql/mysql ]]; then
  mariadb-install-db --no-defaults --user=mysql --datadir=/state/mysql --skip-test-db
fi
socket=/run/mysqld/mysqld.sock
mariadbd --no-defaults --user=mysql --datadir=/state/mysql --socket="$socket" --bind-address=127.0.0.1 --innodb-buffer-pool-size=32M --innodb-log-file-size=16M --key-buffer-size=4M --max-connections=24 --aria-pagecache-buffer-size=8M &
dbpid=$!
trap 'kill -TERM "$dbpid"; wait "$dbpid" || true; exit 0' TERM INT
sql=(mariadb --no-defaults --socket="$socket")
for i in {1..60}; do
  if "${sql[@]}" -e 'SELECT 1' 2>/dev/null; then break; fi
  sleep 1
done
"${sql[@]}" < /schema.sql
"${sql[@]}" <<SQL
CREATE USER IF NOT EXISTS 'campus'@'127.0.0.1' IDENTIFIED BY '$(cat /state/database)';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE ON campus_connect.* TO 'campus'@'127.0.0.1';
SQL
(cd /campus/backend && exec runuser -u campus -- env -i PATH="$PATH" NODE_ENV=production TRUST_SINGLE_PROXY=1 CORS_ORIGINS="https://$RAILWAY_PUBLIC_DOMAIN" SESSION_SECRET="$(cat /state/session)" DB_USER=campus DB_HOST=127.0.0.1 DB_PASSWORD="$(cat /state/database)" node server.js) &
(cd /query && exec runuser -u guard -- env -i PATH="$PATH" HOME=/home/guard OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 QUERYGUARD_ENV=production QUERYGUARD_HTTPS=1 QUERYGUARD_DATA_DIR=/state/query QUERYGUARD_SECRET_KEY="$(cat /state/signing)" gunicorn --bind 127.0.0.1:5000 --threads 2 --timeout 90 app:app) &
(cd /firewall && exec runuser -u firewall -- python -c 'from firewall_rules.ui import launch_app; launch_app(server_name="127.0.0.1",server_port=7860,root_path="/firewall",show_error=False)') &
(cd /monitor && exec runuser -u nobody -- python -u watch.py) &
nginx -c /gateway/nginx.conf -g 'daemon off;' &
wait -n || true
kill -TERM "$dbpid" || true
wait "$dbpid" || true
exit 1
