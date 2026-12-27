'use strict';
// Integration test for the ACTUAL deployment contract of this repository:
//   - Render backend (server/) is API-only when public/ is absent (`GET /` JSON health)
//   - eduantum-web/ serves admin/staff/accounts (portal.html + vercel.json)
//   - flutter_app/ serves parent/tutor (main_parent.dart, main_tutor.dart)
// Does NOT modify or weaken test/portals.js (which tests the legacy public/ PWA layout).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createIsolatedSchema } = require('./pg-helper');

(async () => {
  // Static check: verify existing client directories cover the 5 roles as documented.
  const webRoot = path.join(__dirname, '..', 'eduantum-web');
  const vercel = JSON.parse(fs.readFileSync(path.join(webRoot, 'vercel.json'), 'utf8'));
  assert.ok(JSON.stringify(vercel).includes('admin|staff|accounts'), 'eduantum-web/vercel.json should route admin|staff|accounts');
  assert.ok(fs.existsSync(path.join(webRoot, 'portal.html')));
  assert.ok(fs.existsSync(path.join(webRoot, 'admin-workspace.js')));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'flutter_app', 'lib', 'main_parent.dart'), 'utf8').includes("AppConfig.portal = 'parent'"));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'flutter_app', 'lib', 'main_tutor.dart'), 'utf8').includes("AppConfig.portal = 'tutor'"));

  const iso = await createIsolatedSchema('t_contract_');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-contract-'));
  process.env.DATABASE_URL = iso.schemaUrl;
  process.env.DATA_DIR = dataDir;
  process.env.SEED_DEMO = '1';
  process.env.AUTH_RATE_LIMIT = '200';
  process.env.ADMIN_EMAIL = 'admin@eduantum.local';
  process.env.ADMIN_PASSWORD = 'Admin@12345';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
  process.env.DISABLE_JOBS = '1';
  process.env.DISABLE_SETTINGS_LISTEN = '1';

  const { server, ready } = require('../server/index');
  const db = require('../server/db');
  await ready;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const origin = 'http://127.0.0.1:' + server.address().port;
  const cookies = {};

  async function request(role, route, status = 200, body) {
    const headers = {
      'X-Tutehop-App': role,
      'X-Requested-With': 'tutehop',
      cookie: Object.values(cookies).join('; '),
      'Content-Type': 'application/json',
    };
    const response = await fetch(origin + '/api' + route, {
      headers,
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    assert.equal(response.status, status, `${role} ${route}: ${JSON.stringify(data.error)}`);
    if (response.headers.has('set-cookie')) cookies[role] = response.headers.get('set-cookie').split(';')[0];
    return data;
  }

  try {
    // 1. Health endpoint and role redirects.
    const healthRes = await fetch(origin + '/healthz');
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });
    const homeRes = await fetch(origin + '/');
    assert.equal(homeRes.status, 200);
    assert.match(await homeRes.text(), /Eduantum/i);
    for (const role of ['parent', 'tutor']) {
      const r = await fetch(origin + '/' + role + '/', { redirect: 'manual' });
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), '/tutehop/?portal=' + role);
    }
    for (const role of ['admin', 'staff', 'accounts']) {
      const r = await fetch(origin + '/' + role + '/', { redirect: 'manual' });
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), '/portal.html?product=tutehop&portal=' + role);
    }

    // 2. All 5 roles authenticate concurrently with isolated per-role cookies.
    const roles = ['parent', 'tutor', 'admin', 'staff', 'accounts'];
    for (const role of roles) {
      await request(role, '/auth/login', 200, role === 'admin'
        ? { login: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
        : { login: role + '@demo.in', password: 'Demo@1234' });
    }
    for (const role of roles) assert.equal((await request(role, '/auth/me')).user.role, role);

    // 3. Portal mismatch and privileged self-register / OTP login blocked.
    await request('parent', '/auth/login', 403, { login: 'tutor@demo.in', password: 'Demo@1234' });
    await request('accounts', '/auth/register', 400, { role: 'accounts' });
    await request('accounts', '/auth/otp/login', 400, { email: 'accounts@demo.in', code: '000000' });

    // 4. Role boundaries: staff with legacy payments perm still blocked from finance routes.
    await db.q.run("UPDATE users SET staff_permissions = ? WHERE role='staff'", '["kyc","payments"]');
    for (const route of ['/admin/payments', '/admin/invoices', '/admin/payouts']) {
      await request('accounts', route);
      await request('staff', route, 403);
    }
    for (const route of ['/admin/kyc', '/admin/users', '/admin/config', '/admin/sos', '/admin/bookings']) {
      await request('accounts', route, 403);
    }
    await request('staff', '/admin/kyc');
    assert.equal((await request('staff', '/admin/stats')).tickets_open, undefined);

    const csv = await fetch(origin + '/api/admin/payouts.csv?portal=accounts', {
      headers: { cookie: Object.values(cookies).join('; ') },
    });
    assert.equal(csv.status, 200);
    assert.match(await csv.text(), /Tutor ID/);

    await request('accounts', '/admin/payouts/settle', 403, {});
    assert.equal((await request('accounts', '/admin/stats')).parents, undefined);
    assert.equal((await request('staff', '/admin/stats')).gmv, undefined);

    // 5. Account lifecycle: suspension invalidates session; single-role logout preserves others.
    const team = { role: 'accounts', name: 'Finance Test', email: 'finance@test.in', phone: '9876543219', password: 'Example123', permissions: ['kyc'] };
    const { id } = await request('admin', '/admin/staff', 200, team);
    await request('accounts', '/auth/login', 200, { login: team.email, password: team.password });
    await request('accounts', '/admin/kyc', 403);
    await request('admin', '/admin/users/' + id + '/status', 200, { status: 'suspended' });
    await request('accounts', '/admin/payments', 401);
    await request('staff', '/auth/logout', 200, {});
    assert.equal((await request('staff', '/auth/me')).user, null);
    assert.equal((await request('parent', '/auth/me')).user.role, 'parent');

    console.log('API-only deployment contract checks passed (all 5 roles, boundaries, CSV, lifecycle, and client mappings).');
  } finally {
    server.close();
    await db.close();
    await iso.drop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
