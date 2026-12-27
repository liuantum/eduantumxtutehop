'use strict';
// Legacy SQLite opener with schema upgrade logic, used solely by the optional offline importer
// (scripts/sqlite-to-pg.js) and the importer test. Never imported by the running server.
const { DatabaseSync } = require('node:sqlite');

function addCol(db, table, col, def) {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
  if (!exists) return;
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}

function openLegacySqlite(sqlitePath) {
  const db = new DatabaseSync(sqlitePath);
  db.exec('PRAGMA foreign_keys = ON');

  // Upgrade older users tables to include the 'accounts' role.
  const usersRow = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (usersRow && !usersRow.sql.includes("'accounts'")) {
    const expanded = usersRow.sql.replace("'admin','staff')", "'admin','staff','accounts')");
    if (expanded === usersRow.sql) {
      db.close();
      throw new Error('Unrecognized legacy users schema');
    }
    db.exec('PRAGMA foreign_keys = OFF');
    try {
      db.exec('BEGIN IMMEDIATE');
      const objects = db.prepare("SELECT sql FROM sqlite_master WHERE tbl_name='users' AND type IN ('index','trigger') AND sql IS NOT NULL").all();
      db.exec(expanded.replace('CREATE TABLE users', 'CREATE TABLE users_next'));
      db.exec('INSERT INTO users_next SELECT * FROM users; DROP TABLE users; ALTER TABLE users_next RENAME TO users');
      for (const obj of objects) db.exec(obj.sql);
      if (db.prepare('PRAGMA foreign_key_check').get()) {
        throw new Error('Invalid references during legacy user migration');
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      db.close();
      throw e;
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
  }

  // Upgrade older otps tables to include the 'mfa' purpose.
  const otpRow = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='otps'").get();
  if (otpRow && !/'mfa'/.test(otpRow.sql)) {
    db.exec(`DROP TABLE otps; CREATE TABLE otps (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('login','verify','reset','mfa')), code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
      CREATE INDEX IF NOT EXISTS idx_otps_email ON otps(email, purpose);`);
  }

  // Add columns introduced in later SQLite versions if the table exists.
  addCol(db, 'tutor_profiles', 'demo_portrait', 'INTEGER');
  addCol(db, 'users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');
  addCol(db, 'users', 'lang', "TEXT NOT NULL DEFAULT 'en'");
  addCol(db, 'users', 'email_notifications', 'INTEGER NOT NULL DEFAULT 1');
  addCol(db, 'users', 'whatsapp_alerts', 'INTEGER NOT NULL DEFAULT 1');
  addCol(db, 'tutor_profiles', 'background_check', "TEXT NOT NULL DEFAULT 'not_started'");
  addCol(db, 'tutor_profiles', 'background_note', 'TEXT');
  addCol(db, 'tutor_profiles', 'background_checked_at', 'INTEGER');
  addCol(db, 'tutor_profiles', 'offers_trial', 'INTEGER NOT NULL DEFAULT 1');
  addCol(db, 'tutor_profiles', 'trial_fee', 'INTEGER NOT NULL DEFAULT 0');
  addCol(db, 'tutor_profiles', 'gstin', 'TEXT');
  addCol(db, 'tutor_profiles', 'pan_number', 'TEXT');
  addCol(db, 'tutor_profiles', 'payout_upi', 'TEXT');
  addCol(db, 'bookings', 'package_id', 'INTEGER');
  addCol(db, 'bookings', 'is_trial', 'INTEGER NOT NULL DEFAULT 0');
  addCol(db, 'sessions', 'commission', 'INTEGER');
  addCol(db, 'sessions', 'gst', 'INTEGER');
  addCol(db, 'sessions', 'gross', 'INTEGER');
  addCol(db, 'sessions', 'attendance', 'TEXT');
  addCol(db, 'sessions', 'attendance_note', 'TEXT');
  addCol(db, 'sessions', 'marked_by', 'INTEGER');
  addCol(db, 'sessions', 'marked_at', 'INTEGER');
  addCol(db, 'sessions', 'original_date', 'TEXT');
  addCol(db, 'sessions', 'makeup_for', 'INTEGER');

  return db;
}

module.exports = { openLegacySqlite };
