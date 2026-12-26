'use strict';
// Always isolate demo fixtures from hosted services.
for (const key of ['DATABASE_URL', 'REDIS_URL', 'RENDER']) delete process.env[key];
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'tutehop-upgrade-'));
process.env.DATA_DIR = directory;
try {
  const old = new DatabaseSync(path.join(directory, 'edvitta.db'));
  old.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK (role IN ('parent','tutor','admin','staff')),
      email TEXT NOT NULL UNIQUE,
      referred_by INTEGER REFERENCES users(id),
      wallet_balance INTEGER NOT NULL DEFAULT 0,
      staff_permissions TEXT
    );
    CREATE INDEX users_email ON users(email);
    INSERT INTO users(id,role,email,wallet_balance) VALUES(7,'parent','p@example.org',12000);
    INSERT INTO users(id,role,email,referred_by) VALUES(8,'tutor','t@example.org',7);
    CREATE TABLE example_records (owner INTEGER REFERENCES users(id));
    INSERT INTO example_records VALUES(8);
  `);
  old.close();
  const { db, q } = require('../server/db');
  assert.equal(q.get('SELECT wallet_balance FROM users WHERE id=7').wallet_balance, 12000);
  assert.equal(q.get('SELECT referred_by FROM users WHERE id=8').referred_by, 7);
  assert.equal(q.get('PRAGMA foreign_keys').foreign_keys, 1);
  assert.deepEqual(q.all('PRAGMA foreign_key_check'), []);
  assert.ok(q.get("SELECT name FROM sqlite_master WHERE name='users_email'"));
  q.run("INSERT INTO users(role,email) VALUES('accounts','a@example.org')");
  assert.throws(() => q.run("INSERT INTO users(role,email) VALUES('invalid','x@example.org')"));
  assert.throws(() => q.run('DELETE FROM users WHERE id=8'));
  db.close();
  console.log('Upgrade preserved existing users, balances, indexes and foreign keys.');
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
