'use strict';
// Focused production startup and seeding safety tests.
// Ensures no demo accounts, default admin password, demo payments, or demo data are enabled in production.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

function runCase(name, code) {
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', code], { stdio: 'inherit' });
  console.log('  ✓', name);
}

console.log('=== Production startup & seed safety tests ===');

// 1. db.init({ seedDemo: true }) refuses in production.
runCase('db.init refuses seedDemo=true in production', `
  'use strict';
  const assert = require('node:assert/strict');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  process.env.NODE_ENV = 'production';
  process.env.SEED_DEMO = '1';
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-prod-'));
  const db = require('./server/db');
  db.init({ seedDemo: true, listen: false })
    .then(() => { throw new Error('should have rejected'); })
    .catch((e) => {
      assert.match(e.message, /Refusing to seed demo data in production/);
      fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
    });
`);

// 2. seedDemo() called directly refuses in production.
runCase('seedDemo() refuses to run directly in production', `
  'use strict';
  const assert = require('node:assert/strict');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  process.env.NODE_ENV = 'production';
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-prod-'));
  const { seedDemo } = require('./server/seed');
  seedDemo()
    .then(() => { throw new Error('should have rejected'); })
    .catch((e) => {
      assert.match(e.message, /Refusing to seed demo data in production/);
      fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
    });
`);

// 3. getJwtSecret() throws in production when JWT_SECRET is unset.
runCase('getJwtSecret throws in production without JWT_SECRET', `
  'use strict';
  const assert = require('node:assert/strict');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  delete process.env.JWT_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-prod-'));
  const lib = require('./server/lib');
  assert.throws(() => lib.getJwtSecret(), /JWT_SECRET must be set in production/);
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
`);

// 4. seedBase() in production rejects known default ADMIN_PASSWORD='Admin@12345'.
runCase('seedBase rejects default Admin@12345 in production', `
  'use strict';
  const assert = require('node:assert/strict');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  const { createIsolatedSchema } = require('./test/pg-helper');
  (async () => {
    const iso = await createIsolatedSchema('t_prod_def_');
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-prod-'));
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = iso.schemaUrl;
    process.env.DATA_DIR = dataDir;
    process.env.ADMIN_PASSWORD = 'Admin@12345';
    process.env.JWT_SECRET = 'prod-test-secret-prod-test-secret-prod';
    process.env.DISABLE_SETTINGS_LISTEN = '1';
    const db = require('./server/db');
    try {
      await assert.rejects(() => db.init({ seedDemo: false, listen: false }), /default development password/);
    } finally {
      await db.close();
      await iso.drop();
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  })().catch((e) => { console.error(e); process.exit(1); });
`);

// 5. Clean production boot: no demo accounts, no default password, demo_payments_enabled='0', no demo data.
runCase('clean production init has no demo users, no default password, and no demo data', `
  'use strict';
  const assert = require('node:assert/strict');
  const bcrypt = require('bcryptjs');
  const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
  const { createIsolatedSchema } = require('./test/pg-helper');
  (async () => {
    const iso = await createIsolatedSchema('t_prod_ok_');
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-prod-'));
    delete process.env.ADMIN_PASSWORD;
    process.env.NODE_ENV = 'production';
    process.env.SEED_DEMO = '0';
    process.env.DATABASE_URL = iso.schemaUrl;
    process.env.DATA_DIR = dataDir;
    process.env.JWT_SECRET = 'prod-test-secret-prod-test-secret-prod';
    process.env.DISABLE_SETTINGS_LISTEN = '1';
    const db = require('./server/db');
    try {
      await db.init({ listen: false });
      const users = await db.q.all('SELECT role, email, password_hash FROM users');
      assert.equal(users.length, 1, 'Only the admin account should exist');
      assert.equal(users[0].role, 'admin');
      assert.equal(bcrypt.compareSync('Admin@12345', users[0].password_hash), false, 'Default password must never be used in production');
      assert.equal(await db.q.get("SELECT 1 FROM users WHERE email LIKE '%@demo.in'"), undefined);
      assert.equal(db.getSetting('demo_payments_enabled'), '0');
      assert.equal((await db.q.get('SELECT COUNT(*) n FROM coupons')).n, 0);
      assert.equal((await db.q.get('SELECT COUNT(*) n FROM ads')).n, 0);
      assert.equal((await db.q.get('SELECT COUNT(*) n FROM community_groups')).n, 0);
    } finally {
      await db.close();
      await iso.drop();
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  })().catch((e) => { console.error(e); process.exit(1); });
`);

void assert;
void fs;
void path;
void os;
console.log('All 5 production safety checks passed.');
