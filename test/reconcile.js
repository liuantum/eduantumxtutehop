'use strict';
// Exercises BOTH schema paths against isolated schemas in the local PostgreSQL + PostGIS cluster:
//   Path A: original server/schema.pg.sql pre-applied -> db.init() (001_init + 002_reconcile_schema)
//   Path B: empty schema -> db.init() (001_init + 002_reconcile_schema)
// Verifies idempotency, preserved generated geography columns, wallet/holiday constraints,
// and that API outputs never leak generated `location` fields.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { Pool } = require('pg');
const { createIsolatedSchema } = require('./pg-helper');

const SCHEMA_PG = fs.readFileSync(path.join(__dirname, '..', 'server', 'schema.pg.sql'), 'utf8');
const RECONCILE_SQL = fs.readFileSync(path.join(__dirname, '..', 'server', 'migrations', '002_reconcile_schema.sql'), 'utf8');

function runPath(mode) {
  const childCode = `
    'use strict';
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const path = require('node:path');
    const os = require('node:os');
    const { Pool } = require('pg');
    const { createIsolatedSchema } = require('./test/pg-helper');
    const SCHEMA_PG = fs.readFileSync(path.join(process.cwd(), 'server', 'schema.pg.sql'), 'utf8');
    const RECONCILE_SQL = fs.readFileSync(path.join(process.cwd(), 'server', 'migrations', '002_reconcile_schema.sql'), 'utf8');

    (async () => {
      const mode = ${JSON.stringify(mode)};
      const iso = await createIsolatedSchema('t_rec_' + mode + '_');
      const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-rec-' + mode + '-'));
      process.env.DATABASE_URL = iso.schemaUrl;
      process.env.DATA_DIR = dataDir;
      process.env.SEED_DEMO = '1';
      process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
      process.env.ADMIN_PASSWORD = 'Admin@12345';
      process.env.DISABLE_JOBS = '1';
      process.env.DISABLE_SETTINGS_LISTEN = '1';

      const prePool = new Pool({ connectionString: iso.schemaUrl });
      if (mode === 'orig') {
        await prePool.query(SCHEMA_PG);
      }

      const { server, ready } = require('./server/index');
      const db = require('./server/db');
      const { q } = db;
      await ready;

      // Re-run 002_reconcile_schema.sql explicitly to prove idempotency.
      await prePool.query(RECONCILE_SQL);
      await prePool.query(RECONCILE_SQL);

      // Verify schema_migrations recorded both migrations.
      const migs = (await q.all('SELECT version FROM schema_migrations ORDER BY version')).map((r) => r.version);
      assert.deepEqual(migs, ['001_init.sql', '002_reconcile_schema.sql', '003_file_blobs.sql']);

      // Verify unixepoch() exists and returns a number.
      const ep = await q.get('SELECT unixepoch() AS ts');
      assert.equal(typeof ep.ts, 'number');
      assert.ok(ep.ts > 1700000000);

      // Verify lowercase expression indexes exist.
      const idxs = await q.all(
        "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname IN ('idx_users_referral_code_lower', 'idx_coupons_code_lower')"
      );
      assert.equal(idxs.length, 2);

      // Verify generated geography location columns are KEPT (not dropped).
      const locCols = (await q.all(
        "SELECT table_name FROM information_schema.columns WHERE table_schema = current_schema() AND column_name = 'location' AND is_generated = 'ALWAYS' ORDER BY table_name"
      )).map((r) => r.table_name);
      if (mode === 'orig') {
        assert.deepEqual(locCols, ['bookings', 'community_groups', 'tutor_locations', 'tutor_profiles', 'users']);
      } else {
        assert.deepEqual(locCols, ['tutor_locations', 'tutor_profiles']);
      }

      // Verify users.wallet_balance CHECK (>= 0) rejects negative balance directly in DB.
      const parent = await q.get("SELECT id FROM users WHERE email = 'parent@demo.in'");
      await assert.rejects(
        () => q.run('UPDATE users SET wallet_balance = -1 WHERE id = ?', parent.id),
        (err) => err.code === '23514'
      );

      // Verify holidays UNIQUE NULLS NOT DISTINCT rejects duplicate platform holidays (ref_id IS NULL).
      const adminUser = await q.get("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
      await q.run("INSERT INTO holidays(scope, ref_id, date, reason, created_by) VALUES ('platform', NULL, '2099-01-01', 'New Year', ?)", adminUser.id);
      await assert.rejects(
        () => q.run("INSERT INTO holidays(scope, ref_id, date, reason, created_by) VALUES ('platform', NULL, '2099-01-01', 'Dup', ?)", adminUser.id),
        (err) => err.code === '23505'
      );

      // Start HTTP server and verify NO API response leaks generated \`location\` fields.
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const base = 'http://127.0.0.1:' + server.address().port;

      function client() {
        let cookie = '';
        return async (method, url, body) => {
          const headers = { 'X-Requested-With': 'tutehop', cookie, 'Content-Type': 'application/json' };
          const r = await fetch(base + '/api' + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
          const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
          const j = await r.json().catch(() => ({}));
          return { status: r.status, ...j };
        };
      }

      try {
        const p = client();
        const t = client();
        const a = client();
        assert.equal((await p('POST', '/auth/login', { login: 'parent@demo.in', password: 'Demo@1234' })).status, 200);
        assert.equal((await t('POST', '/auth/login', { login: 'tutor@demo.in', password: 'Demo@1234' })).status, 200);
        assert.equal((await a('POST', '/auth/login', { login: 'admin@eduantum.local', password: 'Admin@12345' })).status, 200);

        const tutorRow = await q.get("SELECT id FROM users WHERE email = 'tutor@demo.in'");
        const childRow = await q.get('SELECT id FROM children WHERE parent_id = ? LIMIT 1', parent.id);
        const tomorrow = require('./server/schedule').addDays(require('./server/schedule').todayIST(), 1);
        const bk = await p('POST', '/bookings', {
          tutor_id: tutorRow.id, child_id: childRow.id, category: 'maths', mode: 'offline',
          schedule_type: 'once', start_date: tomorrow, time: '17:00', duration_min: 60,
          address: '12 Test Street, Koramangala', lat: 12.934, lng: 77.623,
        });
        assert.equal(bk.status, 200);

        const bkDetail = await p('GET', '/bookings/' + bk.id);
        assert.equal(bkDetail.status, 200);
        assert.equal('location' in bkDetail.booking, false, 'GET /bookings/:id leaked location');

        const bkList = await p('GET', '/bookings');
        assert.equal(bkList.status, 200);
        assert.ok(bkList.items.length >= 1);
        assert.ok(bkList.items.every((x) => !('location' in x)), 'GET /bookings leaked location');

        const adminGroups = await a('GET', '/admin/groups');
        assert.equal(adminGroups.status, 200);
        assert.ok(adminGroups.items.length >= 1);
        assert.ok(adminGroups.items.every((x) => !('location' in x)), 'GET /admin/groups leaked location');

        const groupDetail = await p('GET', '/groups/' + adminGroups.items[0].id);
        assert.equal(groupDetail.status, 200);
        assert.equal('location' in groupDetail.group, false, 'GET /groups/:id leaked location');

        const tutors = await p('GET', '/tutors?mode=offline&category=maths&lat=12.934&lng=77.623');
        assert.equal(tutors.status, 200);
        assert.ok(tutors.items.length >= 1);
        assert.ok(tutors.items.every((x) => !('location' in x)), 'GET /tutors leaked location');

        const profile = await t('GET', '/me/profile');
        assert.equal(profile.status, 200);
        assert.equal('location' in profile.profile, false, 'GET /me/profile leaked location');

        const kyc = await a('GET', '/admin/kyc/' + tutorRow.id);
        assert.equal(kyc.status, 200);
        assert.equal('location' in kyc.tutor, false, 'GET /admin/kyc/:id leaked location');

        console.log('  ✓ Path ' + mode + ': idempotent reconciliation, constraints, preserved geography columns, and zero location leakage verified');
      } finally {
        server.close();
        await db.close();
        await prePool.end();
        await iso.drop();
        fs.rmSync(dataDir, { recursive: true, force: true });
      }
    })().catch((e) => { console.error(e); process.exit(1); });
  `;
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', childCode], { stdio: 'inherit' });
}

void assert;
void SCHEMA_PG;
void RECONCILE_SQL;
void Pool;
void createIsolatedSchema;

console.log('=== Dual-path schema reconciliation test ===');
runPath('orig');
runPath('fresh');
console.log('Both schema paths passed.');
