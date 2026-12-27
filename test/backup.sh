#!/usr/bin/env bash
# Backs up a seeded database, restores it into a new one and checks that every table has the same rows.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${TEST_DATABASE_URL:?Set TEST_DATABASE_URL}"
base="${TEST_DATABASE_URL%/*}"; tag="bk_$$"; tmp=$(mktemp -d)
sql() { psql "$1" -v ON_ERROR_STOP=1 -qAtc "$2"; }
cleanup() { sql "$TEST_DATABASE_URL" "DROP DATABASE IF EXISTS ${tag}_a" || true; sql "$TEST_DATABASE_URL" "DROP DATABASE IF EXISTS ${tag}_b" || true; rm -rf "$tmp"; }
trap cleanup EXIT
sql "$TEST_DATABASE_URL" "CREATE DATABASE ${tag}_a"; sql "$TEST_DATABASE_URL" "CREATE DATABASE ${tag}_b"
DATABASE_URL="$base/${tag}_a" DATA_DIR="$tmp" DISABLE_SETTINGS_LISTEN=1 node -e "
  const db = require('./server/db');
  db.init({ seedDemo: true }).then(() => db.close()).catch((e) => { console.error(e); process.exit(1); });"
export BACKUP_PASSPHRASE='a test passphrase'
DATABASE_URL="$base/${tag}_a" scripts/backup-db.sh "$tmp/x.gpg"
if grep -aq 'parent@demo.in' "$tmp/x.gpg"; then echo 'The backup is not encrypted' >&2; exit 1; fi
DATABASE_URL="$base/${tag}_b" scripts/restore-db.sh "$tmp/x.gpg"
rows() {
  for t in $(sql "$1" "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'spatial_ref_sys' ORDER BY 1"); do
    echo "$t $(sql "$1" "SELECT count(*) || ' ' || coalesce(md5(string_agg(x::text, '|' ORDER BY x::text)), '') FROM public.\"$t\" x")"
  done
}
rows "$base/${tag}_a" >"$tmp/a"; rows "$base/${tag}_b" >"$tmp/b"
diff "$tmp/a" "$tmp/b"
grep -Eq '^users [1-9]' "$tmp/b"
if DATABASE_URL="$base/${tag}_b" scripts/restore-db.sh "$tmp/x.gpg" 2>/dev/null; then echo 'Restore must refuse a database that is in use' >&2; exit 1; fi
echo "  ✓ Encrypted backup restores with identical rows in $(wc -l <"$tmp/b") tables"
