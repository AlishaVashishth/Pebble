#!/bin/sh
# Runs once on first database init (fresh pgdata volume only).
# Creates the separate `pebble_test` database so the pytest suite can never
# touch real data. Idempotent by construction: init scripts only run on a
# fresh volume, and the CREATE DATABASE is guarded anyway.

set -e

echo "db-init: creating test database pebble_test (if missing)..."
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
SELECT 'CREATE DATABASE pebble_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'pebble_test')\gexec
EOSQL

echo "db-init: done."
