'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-roles-'));
process.env.SEED_DEMO = '1';
process.env.AUTH_RATE_LIMIT = '200';
process.env.ADMIN_EMAIL = 'admin@eduantum.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';
const { server } = require('../server/index');
const { db } = require('../server/db');

server.listen(0, '127.0.0.1', async () => {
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
    const roles = ['parent', 'tutor', 'admin', 'staff', 'accounts'];
    for (const role of roles) {
      const root = '/' + role + '/';
      const html = await (await fetch(origin + root)).text();
      assert.ok(html.includes(root + 'manifest.webmanifest'));
      const manifest = await (await fetch(origin + root + 'manifest.webmanifest')).json();
      assert.deepEqual([manifest.id, manifest.scope, manifest.start_url], [root, root, root]);
      if (['parent', 'tutor'].includes(role)) {
        assert.ok(html.includes('/' + role + '-192.png'));
        assert.deepEqual(manifest.icons.map(icon => icon.src), [192,512].map(size => '/' + role + '-' + size + '.png'));
      }
      await request(role, '/auth/login', 200, role === 'admin'
        ? { login: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }
        : { login: role + '@demo.in', password: 'Demo@1234' });
    }
    for (const role of roles) assert.equal((await request(role, '/auth/me')).user.role, role);
    await request('parent', '/auth/login', 403, { login: 'tutor@demo.in', password: 'Demo@1234' });
    await request('accounts', '/auth/register', 400, { role: 'accounts' });
    await request('accounts', '/auth/otp/login', 400, { email: 'accounts@demo.in', code: '000000' });
    // Previously granted payments permission must not bypass the new role boundary.
    db.prepare("UPDATE users SET staff_permissions = ? WHERE role='staff'").run('["kyc","payments"]');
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
    const team = { role: 'accounts', name: 'Finance Test', email: 'finance@test.in', phone: '9876543219', password: 'Example123', permissions: ['kyc'] };
    const { id } = await request('admin', '/admin/staff', 200, team);
    await request('accounts', '/auth/login', 200, { login: team.email, password: team.password });
    await request('accounts', '/admin/kyc', 403);
    await request('admin', '/admin/users/' + id + '/status', 200, { status: 'suspended' });
    await request('accounts', '/admin/payments', 401);
    await request('staff', '/auth/logout', 200, {});
    assert.equal((await request('staff', '/auth/me')).user, null);
    assert.equal((await request('parent', '/auth/me')).user.role, 'parent');
    console.log('Five portal manifests, concurrent sessions, permissions and account lifecycle passed.');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    server.close();
    db.close();
    fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  }
});
