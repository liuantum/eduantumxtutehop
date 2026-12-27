'use strict';
// Tests the optional offline SQLite-to-PostgreSQL importer against an isolated PG schema.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');
const { createIsolatedSchema } = require('./pg-helper');
const { importSqliteToPg } = require('../scripts/sqlite-to-pg');

(async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-upgrade-'));
  const sqlitePath = path.join(directory, 'edvitta.db');
  const iso = await createIsolatedSchema('t_mig_');
  const pool = new Pool({ connectionString: iso.schemaUrl });
  try {
    const old = new DatabaseSync(sqlitePath);
    old.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL CHECK (role IN ('parent','tutor','admin','staff')),
        name TEXT NOT NULL DEFAULT 'User',
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL DEFAULT 'hash',
        referred_by INTEGER REFERENCES users(id),
        wallet_balance INTEGER NOT NULL DEFAULT 0,
        staff_permissions TEXT
      );
      CREATE INDEX users_email ON users(email);
      INSERT INTO users(id,role,name,email,phone,wallet_balance) VALUES(7,'parent','Parent','p@example.org','9000000007',12000);
      INSERT INTO users(id,role,name,email,phone,referred_by) VALUES(8,'tutor','Tutor','t@example.org','9000000008',7);
      CREATE TABLE wallet_txns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id),
        type TEXT NOT NULL CHECK (type IN ('credit','debit')),
        amount INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        reason TEXT NOT NULL,
        ref TEXT
      );
      INSERT INTO wallet_txns(id,user_id,type,amount,balance_after,reason) VALUES(1,7,'credit',12000,12000,'Top-up');
      CREATE TABLE children (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        parent_id INTEGER NOT NULL REFERENCES users(id),
        name TEXT NOT NULL
      );
      INSERT INTO children(id,parent_id,name) VALUES(3,7,'Kid');
    `);
    old.close();

    // Refuse without --confirm.
    await assert.rejects(() => importSqliteToPg({ sqlitePath, pgUrl: iso.baseUrl, schema: iso.schema, confirm: false }), /--confirm/);

    const result = await importSqliteToPg({ sqlitePath, pgUrl: iso.baseUrl, schema: iso.schema, confirm: true });
    assert.equal(result.ok, true);
    assert.equal(result.counts.users.pg, 2);

    // Refuse non-empty target.
    await assert.rejects(() => importSqliteToPg({ sqlitePath, pgUrl: iso.baseUrl, schema: iso.schema, confirm: true }), /not empty/);

    const p = (await pool.query('SELECT wallet_balance::bigint AS wb FROM users WHERE id=7')).rows[0];
    assert.equal(Number(p.wb), 12000);
    const t = (await pool.query('SELECT referred_by FROM users WHERE id=8')).rows[0];
    assert.equal(Number(t.referred_by), 7);

    // PG catalog check for referral expression index and coupon expression index.
    const idx = await pool.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname IN ('idx_users_referral_code_lower', 'idx_coupons_code_lower')`
    );
    assert.equal(idx.rows.length, 2);

    // 'accounts' role is accepted; invalid role rejected; FK enforced.
    await pool.query("INSERT INTO users(role,name,email,phone,password_hash) VALUES('accounts','Acc','a@example.org','9000000009','hash')");
    await assert.rejects(() => pool.query("INSERT INTO users(role,name,email,phone,password_hash) VALUES('invalid','X','x@example.org','9000000010','hash')"));
    await assert.rejects(() => pool.query('DELETE FROM users WHERE id=7'));

    // Sequence advanced past imported max ID (8).
    const next = (await pool.query("SELECT id FROM users WHERE email='a@example.org'")).rows[0];
    assert.ok(Number(next.id) > 8);

    console.log('Importer test preserved existing users, balances, referred_by, CHECK constraints, indexes, sequences and FKs.');
  } finally {
    await pool.end();
    await iso.drop();
    fs.rmSync(directory, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
