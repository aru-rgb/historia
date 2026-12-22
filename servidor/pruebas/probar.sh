#!/usr/bin/env bash
# Crea un PostgreSQL de usar y tirar, aplica las migraciones y pasa las pruebas. Necesita PostgreSQL 15 o posterior; tarda unos segundos.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}; [ -n "$BIN" ] && PATH="$BIN:$PATH"
D=$(mktemp -d); COMO=(); if [ "$(id -u)" = 0 ]; then chown postgres "$D"; COMO=(runuser -u postgres --); fi      # PostgreSQL no arranca como root
trap '"${COMO[@]}" "$(command -v pg_ctl)" -D "$D/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
"${COMO[@]}" "$(command -v initdb)" -D "$D/d" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
"${COMO[@]}" "$(command -v pg_ctl)" -D "$D/d" -w -l "$D/log" -o "-k $D -c listen_addresses= -c fsync=off" start >/dev/null
q() { psql -h "$D" -U postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
q -f pruebas/entorno.sql; for m in migraciones/*.sql; do q -f "$m"; done
q -At -f pruebas/pruebas.sql 2>&1 | sed -E 's/^psql:[^ ]+ (NOTICE|ERROR): +//' | grep -v '^$'
echo "Todo bien"
