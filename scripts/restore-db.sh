#!/usr/bin/env bash
# Restores an encrypted backup into an EMPTY database that has PostGIS available.
#   DATABASE_URL=<new empty database> BACKUP_PASSPHRASE=... scripts/restore-db.sh tutehop.dump.gpg
set -euo pipefail
in="${1:?Usage: restore-db.sh <backup file>}"
: "${DATABASE_URL:?Set DATABASE_URL}" "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
export DATABASE_URL="${DATABASE_URL/-pooler./.}"
pg=(sh -c)
[ "${PG_LOCAL:-0}" = 1 ] || pg=(docker run --rm -i --network host -e DATABASE_URL postgres:17 sh -c)
tables=$("${pg[@]}" "psql \"\$DATABASE_URL\" -Atc \"SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = 'users'\"" </dev/null)
[ "$tables" = 0 ] || { echo 'This database already has Tutehop tables. Restore into a new, empty database.' >&2; exit 1; }
gpg --batch --quiet --decrypt --pinentry-mode loopback --passphrase-file <(printf '%s' "$BACKUP_PASSPHRASE") "$in" \
  | "${pg[@]}" 'exec pg_restore --no-owner --no-privileges --exit-on-error --dbname "$DATABASE_URL"'
echo 'Restore finished.'
