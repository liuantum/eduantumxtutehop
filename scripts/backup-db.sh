#!/usr/bin/env bash
# Writes an encrypted copy of the whole database (accounts, bookings, money, uploaded documents).
#   DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/backup-db.sh tutehop.dump.gpg
# Set PG_LOCAL=1 to use the installed pg_dump instead of the PostgreSQL 17 Docker image.
set -euo pipefail
out="${1:?Usage: backup-db.sh <output file>}"
: "${DATABASE_URL:?Set DATABASE_URL}" "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
# Neon's pooled address can't be used for pg_dump; the direct one is the same without "-pooler".
export DATABASE_URL="${DATABASE_URL/-pooler./.}"
dump=(sh -c 'exec pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL"')
[ "${PG_LOCAL:-0}" = 1 ] || dump=(docker run --rm --network host -e DATABASE_URL postgres:17 "${dump[@]}")
trap 'rm -f "$out.part"' EXIT
"${dump[@]}" | gpg --batch --yes --symmetric --cipher-algo AES256 --pinentry-mode loopback \
  --passphrase-file <(printf '%s' "$BACKUP_PASSPHRASE") --output "$out.part"
mv "$out.part" "$out"
echo "Backup written: $out ($(du -h "$out" | cut -f1))"
