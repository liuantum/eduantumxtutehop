'use strict';
// Optional offline importer: copies a legacy SQLite database into a fresh, empty PostgreSQL database.
// Written for future authorized cutovers. Refuses to run without --confirm, and refuses a non-empty target.
//
// Usage:
//   node scripts/sqlite-to-pg.js --sqlite /path/to/tutehop.db --pg postgresql://... --confirm
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
const { openLegacySqlite } = require('./legacy-sqlite');

// Tables in strict foreign-key insertion order.
const TABLES = [
  'settings',
  'categories',
  'packages',
  'coupons',
  'users',
  'tutor_profiles',
  'kyc_documents',
  'children',
  'bookings',
  'sessions',
  'tutor_locations',
  'wallet_txns',
  'manual_payments',
  'withdrawals',
  'coupon_redemptions',
  'ads',
  'community_groups',
  'group_members',
  'tickets',
  'ticket_messages',
  'reviews',
  'session_reviews',
  'sos_alerts',
  'notifications',
  'audit_logs',
  'holidays',
  'whatsapp_log',
  'payout_batches',
  'job_runs',
  'otps',
  'messages',
  'call_logs',
  'progress_reports',
  'homework',
  'invoices',
  'payment_orders',
  'email_log',
];

const JSONB_COLS = new Set(['staff_permissions', 'categories', 'days', 'meta']);
const SERIAL_TABLES = [
  'users', 'kyc_documents', 'children', 'bookings', 'sessions', 'wallet_txns',
  'manual_payments', 'withdrawals', 'coupon_redemptions', 'ads', 'community_groups',
  'group_members', 'tickets', 'ticket_messages', 'sos_alerts', 'notifications',
  'audit_logs', 'holidays', 'whatsapp_log', 'payout_batches', 'otps', 'messages',
  'call_logs', 'progress_reports', 'homework', 'packages', 'invoices', 'payment_orders',
  'email_log',
];

function validateJsonValue(table, col, val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    JSON.parse(val); // throws on malformed JSON
    return val;
  }
  return JSON.stringify(val);
}

async function importSqliteToPg({ sqlitePath, pgUrl, confirm = false, schema = null }) {
  if (!confirm) throw new Error('Refusing to run without --confirm');
  if (!sqlitePath || !fs.existsSync(sqlitePath)) throw new Error(`SQLite file not found: ${sqlitePath}`);
  if (!pgUrl) throw new Error('PostgreSQL URL (--pg) is required');

  const sqlite = openLegacySqlite(sqlitePath);
  const pool = new Pool({ connectionString: pgUrl });
  const client = await pool.connect();

  try {
    if (schema) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) throw new Error('Invalid schema name');
      await client.query(`SET search_path TO "${schema}", public`);
    }

    // Apply migration schema if tables do not exist yet.
    const migrationSql = fs.readFileSync(path.join(__dirname, '..', 'server', 'migrations', '001_init.sql'), 'utf8');
    await client.query(migrationSql);

    // Refuse non-empty target.
    const { rows: userCountRows } = await client.query('SELECT COUNT(*)::int AS n FROM users');
    if (userCountRows[0].n > 0) {
      throw new Error('Target PostgreSQL database is not empty (users table has rows). Aborting.');
    }

    const sqliteTables = new Set(
      sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name)
    );

    const counts = {};
    await client.query('BEGIN');
    try {
      for (const table of TABLES) {
        if (!sqliteTables.has(table)) {
          counts[table] = { sqlite: 0, pg: 0 };
          continue;
        }
        const { rows: pgColsRows } = await client.query(
          `SELECT column_name FROM information_schema.columns
            WHERE table_schema = current_schema() AND table_name = $1 AND is_generated = 'NEVER'`,
          [table]
        );
        const pgColSet = new Set(pgColsRows.map((r) => r.column_name));
        const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
        counts[table] = { sqlite: rows.length, pg: 0 };
        if (!rows.length) continue;

        const cols = Object.keys(rows[0]).filter((c) => pgColSet.has(c));
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
        const sql = `INSERT INTO "${table}" (${colList}) VALUES (${placeholders})`;

        for (const row of rows) {
          const vals = cols.map((c) => {
            const v = row[c];
            if (JSONB_COLS.has(c)) return validateJsonValue(table, c, v);
            return v === undefined ? null : v;
          });
          await client.query(sql, vals);
        }
        const { rows: cnt } = await client.query(`SELECT COUNT(*)::int AS n FROM "${table}"`);
        counts[table].pg = cnt[0].n;
      }

      // Advance sequences past max imported IDs.
      for (const table of SERIAL_TABLES) {
        await client.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`,
          [table]
        );
      }

      // Post-import verification checks inside transaction before COMMIT.
      const { rows: badWallets } = await client.query(`
        SELECT u.id, u.wallet_balance, wt.balance_after
          FROM users u
          JOIN LATERAL (
            SELECT balance_after FROM wallet_txns WHERE user_id = u.id ORDER BY id DESC LIMIT 1
          ) wt ON TRUE
         WHERE u.wallet_balance <> wt.balance_after
      `);
      if (badWallets.length) {
        throw new Error(`Wallet ledger mismatch for users: ${badWallets.map((x) => x.id).join(', ')}`);
      }

      const { rows: negWallets } = await client.query('SELECT id FROM users WHERE wallet_balance < 0');
      if (negWallets.length) throw new Error(`Negative wallet balances found: ${negWallets.map((x) => x.id).join(', ')}`);

      const { rows: dupInvoices } = await client.query('SELECT number FROM invoices GROUP BY number HAVING COUNT(*) > 1');
      if (dupInvoices.length) throw new Error(`Duplicate invoice numbers found: ${dupInvoices.map((x) => x.number).join(', ')}`);

      for (const [table, c] of Object.entries(counts)) {
        if (c.sqlite !== c.pg) throw new Error(`Row count mismatch on ${table}: sqlite=${c.sqlite}, pg=${c.pg}`);
      }

      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }

    return { ok: true, counts };
  } finally {
    client.release();
    await pool.end();
    sqlite.close();
  }
}

function parseArgs(argv) {
  const out = { confirm: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--sqlite') out.sqlitePath = argv[++i];
    else if (argv[i] === '--pg') out.pgUrl = argv[++i];
    else if (argv[i] === '--schema') out.schema = argv[++i];
    else if (argv[i] === '--confirm') out.confirm = true;
  }
  return out;
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  importSqliteToPg(args)
    .then((res) => console.log('Import complete:', JSON.stringify(res.counts)))
    .catch((err) => { console.error('Import failed:', err.message); process.exit(1); });
}

module.exports = { importSqliteToPg };
