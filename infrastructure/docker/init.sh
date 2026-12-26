#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres --set=app_password="$ACADEMY_PASSWORD" <<'SQL'
CREATE ROLE academy LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE nulvaryx OWNER academy;
SQL
