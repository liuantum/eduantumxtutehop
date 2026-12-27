'use strict';
// Verifies the ACTUAL API-only Render backend and deployed-client contract:
//   - Backend (`server/`): API and public website (`tutehop-web/`) with isolated per-role cookie sessions for all 5 roles
//   - Web console (`eduantum-web/`): admin, staff, accounts via _redirects + portal.html + safe Functions proxy
//   - Mobile apps (`flutter_app/`): parent, tutor via main_parent.dart / main_tutor.dart
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createIsolatedSchema } = require('./pg-helper');

(async () => {
  const iso = await createIsolatedSchema('t_portals_');
  process.env.DATABASE_URL = iso.schemaUrl;
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-roles-'));
  process.env.SEED_DEMO = '1';
  process.env.AUTH_RATE_LIMIT = '200';
  process.env.ADMIN_EMAIL = 'admin@eduantum.local';
  process.env.ADMIN_PASSWORD = 'Admin@12345';
  process.env.DISABLE_JOBS = '1';
  process.env.DISABLE_SETTINGS_LISTEN = '1';

  const { server, ready } = require('../server/index');
  const db = require('../server/db');
  await ready;

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const cookies = {};

  async function request(role, route, status = 200, body) {
    const headers = { 'X-Tutehop-App': role, 'X-Requested-With': 'tutehop', cookie: Object.values(cookies).join('; '), 'Content-Type': 'application/json' };
    const response = await fetch(origin + '/api' + route, { headers, method: body ? 'POST' : 'GET', body: JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, status, role + ' ' + route + ' ' + JSON.stringify(data.error));
    if (response.headers.has('set-cookie')) cookies[role] = response.headers.get('set-cookie').split(';')[0];
    return data;
  }

  try {
    // 1. Verify health endpoint, home page, and all five role redirects.
    const health = await fetch(origin + '/healthz');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
    const home = await fetch(origin + '/');
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.match(homeHtml, /<title>Tutehop: home and online tutors near you<\/title>/);
    // Every page, image, font and script the website links to must be served.
    for (const page of ['/', '/privacy', '/terms', '/refunds']) {
      const res = await fetch(origin + page);
      assert.equal(res.status, 200, page);
      const html = await res.text();
      for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#]*)/g)) {
        // Redirects count as served: the Flutter bundle behind /parent/ and /tutor/ is unpacked only by the Render build.
        const link = await fetch(origin + url, { redirect: 'manual' });
        assert.ok(link.status < 400, page + ' links to ' + url);
      }
    }
    const missing = await fetch(origin + '/no-such-page');
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /This page isn.t here/);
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

    // 2. Verify real deployed-client role mappings (Cloudflare Pages web console + Flutter mobile apps).
    const webDir = path.join(__dirname, '..', 'eduantum-web');
    const redirects = fs.readFileSync(path.join(webDir, '_redirects'), 'utf8');
    for (const role of ['admin', 'staff', 'accounts']) {
      assert.match(redirects, new RegExp(`^/${role}\\s+/portal\\.html\\?product=tutehop&portal=${role}\\s+200$`, 'm'));
    }
    assert.ok(fs.existsSync(path.join(webDir, 'portal.html')));
    assert.ok(fs.existsSync(path.join(webDir, 'functions', 'api', '[[path]].js')));
    assert.ok(fs.existsSync(path.join(webDir, 'functions', 'uploads', '[name].js')));
    assert.ok(fs.existsSync(path.join(webDir, 'functions', 'socket.io', '[[path]].js')));
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'flutter_app', 'lib', 'main_parent.dart'), 'utf8').includes("AppConfig.portal = 'parent'"));
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'flutter_app', 'lib', 'main_tutor.dart'), 'utf8').includes("AppConfig.portal = 'tutor'"));

    // 3. Concurrent sessions for all 5 roles with strict role isolation.
    const roles = ['parent', 'tutor', 'admin', 'staff', 'accounts'];
    for (const role of roles) {
      await request(role, '/auth/login', 200, role === 'admin'
        ? { login: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
        : { login: role + '@demo.in', password: 'Demo@1234' });
    }
    for (const role of roles) assert.equal((await request(role, '/auth/me')).user.role, role);

    // 4. Portal mismatch, privileged self-register, and OTP login blocked.
    await request('parent', '/auth/login', 403, { login: 'tutor@demo.in', password: 'Demo@1234' });
    await request('accounts', '/auth/register', 400, { role: 'accounts' });
    await request('accounts', '/auth/otp/login', 400, { email: 'accounts@demo.in', code: '000000' });

    // 5. Previously granted payments permission must not bypass the new role boundary.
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
    const csv = await fetch(origin + '/api/admin/payouts.csv?portal=accounts', { headers: { cookie: Object.values(cookies).join('; ') } });
    assert.equal(csv.status, 200);
    assert.match(await csv.text(), /Tutor ID/);
    await request('accounts', '/admin/payouts/settle', 403, {});
    assert.equal((await request('accounts', '/admin/stats')).parents, undefined);
    assert.equal((await request('staff', '/admin/stats')).gmv, undefined);

    // 6. Account lifecycle: suspension invalidates session; single-role logout preserves others.
    const team = { role: 'accounts', name: 'Finance Test', email: 'finance@test.in', phone: '9876543219', password: 'Example123', permissions: ['kyc'] };
    const { id } = await request('admin', '/admin/staff', 200, team);
    await request('accounts', '/auth/login', 200, { login: team.email, password: team.password });
    await request('accounts', '/admin/kyc', 403);
    await request('admin', '/admin/users/' + id + '/status', 200, { status: 'suspended' });
    await request('accounts', '/admin/payments', 401);
    await request('staff', '/auth/logout', 200, {});
    assert.equal((await request('staff', '/auth/me')).user, null);
    assert.equal((await request('parent', '/auth/me')).user.role, 'parent');

    console.log('API-only backend, deployed-client routing, concurrent sessions, permissions and account lifecycle passed.');
  } finally {
    server.close();
    await db.close();
    await iso.drop();
    fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
