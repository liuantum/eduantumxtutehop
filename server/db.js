'use strict';
// Asynchronous PostgreSQL + PostGIS database layer with AsyncLocalStorage transactions,
// after-commit side-effect queue, cached settings (with LISTEN/NOTIFY invalidation), and migrations.
const { Pool, types } = require('pg');
const { AsyncLocalStorage } = require('node:async_hooks');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

// Keep DATA_DIR for file uploads (KYC docs, payment proofs, ad images, QR codes).
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- Type parsers ----------
// int8 (OID 20): BIGSERIAL IDs, paise amounts, COUNT(*), SUM() -> JS number with overflow guard.
types.setTypeParser(20, (val) => {
  if (val === null) return null;
  const n = Number(val);
  if (!Number.isSafeInteger(n)) throw new Error(`int8 overflow: ${val}`);
  return n;
});
// numeric (OID 1700): ROUND(), SUM(bigint) -> JS number.
types.setTypeParser(1700, (val) => {
  if (val === null) return null;
  const n = Number(val);
  if (!Number.isFinite(n)) throw new Error(`numeric overflow: ${val}`);
  return n;
});
// jsonb (OID 3802) and json (OID 114): return raw string so existing JSON.parse call sites work unchanged.
types.setTypeParser(3802, (val) => val);
types.setTypeParser(114, (val) => val);

// ---------- Pool configuration ----------
function sslConfig() {
  const mode = (process.env.PGSSLMODE || '').toLowerCase();
  if (mode === 'disable') return false;
  if (process.env.DATABASE_SSL === '1' || ['require', 'verify-ca', 'verify-full', 'no-verify'].includes(mode)) {
    return { rejectUnauthorized: mode !== 'no-verify' && process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== '0' };
  }
  return undefined;
}

const poolConfig = {
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/tutehop',
  max: Number(process.env.PG_POOL_MAX || 20),
  statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 10000),
  idle_in_transaction_session_timeout: Number(process.env.PG_IDLE_TX_TIMEOUT_MS || 15000),
};
const ssl = sslConfig();
if (ssl !== undefined) poolConfig.ssl = ssl;

const pool = new Pool(poolConfig);

// ---------- Placeholder translation: ? -> $1, $2, ... (cached) ----------
const sqlCache = new Map();
function toPg(sql) {
  let out = sqlCache.get(sql);
  if (out !== undefined) return out;
  let idx = 0;
  let res = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    // Single-quoted string literal ('...''...')
    if (ch === "'") {
      res += ch;
      i++;
      while (i < sql.length) {
        res += sql[i];
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") { res += sql[++i]; }
          else break;
        }
        i++;
      }
      continue;
    }
    // Double-quoted identifier ("...""...")
    if (ch === '"') {
      res += ch;
      i++;
      while (i < sql.length) {
        res += sql[i];
        if (sql[i] === '"') {
          if (sql[i + 1] === '"') { res += sql[++i]; }
          else break;
        }
        i++;
      }
      continue;
    }
    // Line comment (-- ... \n)
    if (ch === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') res += sql[i++];
      if (i < sql.length) res += sql[i];
      continue;
    }
    // Block comment (/* ... */)
    if (ch === '/' && sql[i + 1] === '*') {
      res += '/*';
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) res += sql[i++];
      if (i < sql.length) { res += '*/'; i++; }
      continue;
    }
    // Dollar-quoted literal ($tag$...$tag$)
    if (ch === '$') {
      const m = sql.slice(i).match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/);
      if (m) {
        const tag = m[0];
        const end = sql.indexOf(tag, i + tag.length);
        if (end !== -1) {
          res += sql.slice(i, end + tag.length);
          i = end + tag.length - 1;
          continue;
        }
      }
    }
    if (ch === '?') {
      res += '$' + (++idx);
    } else {
      res += ch;
    }
  }
  sqlCache.set(sql, res);
  return res;
}

// ---------- AsyncLocalStorage transaction context ----------
const als = new AsyncLocalStorage();

function currentExecutor() {
  return als.getStore()?.client || pool;
}

function inTx() {
  return !!als.getStore();
}

function afterCommit(fn) {
  const store = als.getStore();
  if (store) {
    store.afterCommit.push(fn);
  } else {
    Promise.resolve().then(fn).catch((e) => console.error('[tutehop] after-commit task failed:', e.message));
  }
}

function assertNotInTx(label = 'external I/O') {
  if (inTx() && process.env.NODE_ENV !== 'production') {
    throw new Error(`Refusing to perform ${label} inside a database transaction`);
  }
}

const RETRYABLE_CODES = new Set(['40001', '40P01']);

async function tx(fn) {
  const existing = als.getStore();
  if (existing) {
    // Re-entrant: join the outer transaction.
    return fn();
  }
  let attempt = 0;
  const maxAttempts = 3;
  while (true) {
    attempt++;
    const client = await pool.connect();
    const store = { client, afterCommit: [] };
    let committed = false;
    try {
      await client.query('BEGIN');
      const result = await als.run(store, fn);
      await client.query('COMMIT');
      committed = true;
      client.release();
      for (const task of store.afterCommit) {
        try {
          const r = task();
          if (r && typeof r.catch === 'function') r.catch((e) => console.error('[tutehop] after-commit task failed:', e.message));
        } catch (e) {
          console.error('[tutehop] after-commit task failed:', e.message);
        }
      }
      return result;
    } catch (err) {
      if (!committed) {
        try { await client.query('ROLLBACK'); } catch { /* connection may already be broken */ }
        client.release();
      }
      if (RETRYABLE_CODES.has(err?.code) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 15 * attempt + Math.floor(Math.random() * 25)));
        continue;
      }
      throw err;
    }
  }
}

// ---------- Query helpers ----------
const q = {
  async get(sql, ...params) {
    const { rows } = await currentExecutor().query(toPg(sql), params);
    return rows[0];
  },
  async all(sql, ...params) {
    const { rows } = await currentExecutor().query(toPg(sql), params);
    return rows;
  },
  async run(sql, ...params) {
    const { rows, rowCount } = await currentExecutor().query(toPg(sql), params);
    return { lastInsertRowid: rows[0]?.id, changes: rowCount, rows };
  },
  async exec(sql) {
    return currentExecutor().query(sql);
  },
};

// ---------- Settings cache & secrets ----------
const settingsCache = new Map();
let localSecret = process.env.LOCAL_SECRET || '';
let listenerClient = null;
let initPromise = null;

function getLocalSecret() {
  if (!localSecret) throw new Error('Database not initialized (LOCAL_SECRET unavailable)');
  return localSecret;
}

function settingsKey() {
  return crypto.createHash('sha256').update(process.env.SETTINGS_KEY || getLocalSecret()).digest();
}

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', settingsKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return 'enc:' + Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}

function decrypt(val) {
  if (!val || !val.startsWith('enc:')) return val;
  try {
    const b = Buffer.from(val.slice(4), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', settingsKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch { return ''; }
}

function getSetting(key, def) {
  return settingsCache.has(key) ? settingsCache.get(key) : def;
}

async function reloadSettings(executor = pool) {
  const { rows } = await executor.query('SELECT key, value FROM settings');
  settingsCache.clear();
  for (const r of rows) settingsCache.set(r.key, r.value);
}

async function setSetting(key, value) {
  const str = String(value);
  await q.run(
    'INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    str
  );
  const apply = () => {
    settingsCache.set(key, str);
    pool.query("SELECT pg_notify('settings_changed', $1)", [key]).catch(() => {});
  };
  if (inTx()) afterCommit(apply);
  else apply();
}

const getSecret = (key) => decrypt(getSetting(key, '')) || '';
const setSecret = (key, value) => setSetting(key, value ? encrypt(value) : '');
const flag = (key, def = '0') => getSetting(key, def) === '1';

// ---------- Migrations & initialization ----------
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function runMigrations(client) {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM clock_timestamp())::BIGINT
  )`);
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const { rows } = await client.query('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.version));
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  }
}

async function ensureInstallSecret(client) {
  const legacyFile = path.join(DATA_DIR, '.secret');
  let seedSecret = '';
  if (fs.existsSync(legacyFile)) {
    try { seedSecret = fs.readFileSync(legacyFile, 'utf8').trim(); } catch { /* ignore */ }
  }
  if (!seedSecret) seedSecret = crypto.randomBytes(48).toString('hex');
  await client.query(
    `INSERT INTO settings(key, value) VALUES ('install_secret', $1) ON CONFLICT(key) DO NOTHING`,
    [seedSecret]
  );
  const { rows } = await client.query(`SELECT value FROM settings WHERE key = 'install_secret'`);
  localSecret = rows[0].value;
}

async function startSettingsListener() {
  if (listenerClient || process.env.DISABLE_SETTINGS_LISTEN === '1') return;
  try {
    const c = await pool.connect();
    listenerClient = c;
    c.on('notification', (msg) => {
      if (msg.channel === 'settings_changed') {
        reloadSettings().catch((e) => console.error('[tutehop] settings reload failed:', e.message));
      }
    });
    c.on('error', () => {
      if (listenerClient === c) listenerClient = null;
    });
    await c.query('LISTEN settings_changed');
  } catch (e) {
    if (listenerClient) {
      try { listenerClient.release(true); } catch { /* ignore */ }
      listenerClient = null;
    }
    console.error('[tutehop] settings LISTEN failed:', e.message);
  }
}

async function init({ seedDemo = process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO === '1', listen = true } = {}) {
  if (seedDemo && process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data in production');
  }
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const client = await pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock(hashtext('tutehop:init'))");
      await runMigrations(client);
      await ensureInstallSecret(client);
      await reloadSettings(client);
    } finally {
      try { await client.query("SELECT pg_advisory_unlock(hashtext('tutehop:init'))"); } catch { /* ignore */ }
      client.release();
    }
    const { seedBase, seedDemo: runSeedDemo } = require('./seed');
    await seedBase();
    if (seedDemo) await runSeedDemo();
    await reloadSettings();
    if (listen) await startSettingsListener();
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

async function close() {
  if (listenerClient) {
    const c = listenerClient;
    listenerClient = null;
    try { await c.query('UNLISTEN settings_changed'); } catch { /* ignore */ }
    try { c.release(); } catch { /* ignore */ }
  }
  await pool.end();
}

module.exports = {
  pool,
  q,
  tx,
  inTx,
  afterCommit,
  assertNotInTx,
  toPg,
  init,
  close,
  reloadSettings,
  getSetting,
  setSetting,
  getSecret,
  setSecret,
  flag,
  DATA_DIR,
  getLocalSecret,
  get LOCAL_SECRET() { return getLocalSecret(); },
};
