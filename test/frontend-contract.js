'use strict';
// Integration test for the Vercel (eduantum-web) -> Render (server/) authentication and routing contract.
// Exercises BOTH supported modes without assuming any live URL:
//   1. Default same-origin proxy mode (no CORS headers, SameSite=Strict, CSRF enforced, Socket.IO same-origin only)
//   2. Opt-in explicit cross-origin mode (ALLOWED_ORIGINS + CROSS_SITE_COOKIES=1, strict preflight, SameSite=None; Secure, Socket.IO allowlist)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Static contract checks on eduantum-web/.
const productsJs = fs.readFileSync(path.join(__dirname, '..', 'eduantum-web', 'products.js'), 'utf8');
const workspaceJs = fs.readFileSync(path.join(__dirname, '..', 'eduantum-web', 'admin-workspace.js'), 'utf8');
assert.ok(/apiBase:\s*''/.test(productsJs), 'products.js should default to same-origin apiBase: \'\'');
assert.ok(!/tutehop-api\.onrender\.com/.test(productsJs), 'products.js should not hardcode a live Render URL');
assert.ok(workspaceJs.includes("credentials: 'include'"), 'admin-workspace.js must send credentials: include');
assert.ok(workspaceJs.includes("'X-Requested-With': 'tutehop'"), 'admin-workspace.js must send CSRF header');
assert.ok(workspaceJs.includes("'X-Tutehop-App': role"), 'admin-workspace.js must send X-Tutehop-App');
console.log('  ✓ eduantum-web client config uses same-origin /api default with CSRF and portal headers');

function runMode(name, extraEnv, bodyCode) {
  const code = `
    'use strict';
    const assert = require('node:assert/strict');
    const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
    const ioc = require('socket.io-client');
    const { createIsolatedSchema } = require('./test/pg-helper');
    (async () => {
      const iso = await createIsolatedSchema('t_fe_${name}_');
      const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-fe-${name}-'));
      process.env.DATABASE_URL = iso.schemaUrl;
      process.env.DATA_DIR = dataDir;
      process.env.SEED_DEMO = '1';
      process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
      process.env.ADMIN_PASSWORD = 'Admin@12345';
      process.env.DISABLE_JOBS = '1';
      process.env.DISABLE_SETTINGS_LISTEN = '1';
      Object.assign(process.env, ${JSON.stringify(extraEnv)});
      const { server, ready } = require('./server/index');
      const db = require('./server/db');
      await ready;
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const base = 'http://127.0.0.1:' + server.address().port;
      const socketConnect = (opts) => new Promise((resolve) => {
        const s = ioc(base, { transports: ['websocket'], reconnection: false, timeout: 3000, ...opts });
        s.on('connect', () => { s.close(); resolve(true); });
        s.on('connect_error', () => { s.close(); resolve(false); });
      });
      try {
        ${bodyCode}
      } finally {
        server.close();
        await db.close();
        await iso.drop();
        fs.rmSync(dataDir, { recursive: true, force: true });
      }
    })().catch((e) => { console.error(e); process.exit(1); });
  `;
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', code], { stdio: 'inherit' });
}

// Mode 1: Default same-origin proxy mode.
runMode('same', {}, `
  const pre = await fetch(base + '/api/auth/login', {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(pre.headers.get('access-control-allow-origin'), null);

  const noCsrf = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: 'admin@eduantum.local', password: 'Admin@12345' }),
  });
  assert.equal(noCsrf.status, 403);

  const loginRes = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'tutehop', 'X-Tutehop-App': 'admin' },
    body: JSON.stringify({ login: 'admin@eduantum.local', password: 'Admin@12345' }),
  });
  assert.equal(loginRes.status, 200);
  const sc = loginRes.headers.get('set-cookie') || '';
  assert.match(sc, /tutehop_session_admin=/);
  assert.match(sc, /SameSite=Strict/i);
  assert.match(sc, /HttpOnly/i);
  const cookie = sc.split(';')[0];

  const statsRes = await fetch(base + '/api/admin/stats', { headers: { cookie, 'X-Tutehop-App': 'admin' } });
  assert.equal(statsRes.status, 200);

  assert.equal(await socketConnect({ auth: { portal: 'admin' }, extraHeaders: { cookie, origin: base } }), true);
  assert.equal(await socketConnect({ auth: { portal: 'admin' }, extraHeaders: { cookie, origin: 'https://evil.example' } }), false);
  console.log('  ✓ Same-origin proxy mode: no CORS headers, SameSite=Strict cookie, CSRF enforced, Socket.IO same-origin only');
`);

// Mode 2: Explicit opt-in cross-origin mode.
runMode('cors', {
  ALLOWED_ORIGINS: 'https://admin.example.test,https://staff.example.test',
  CROSS_SITE_COOKIES: '1',
}, `
  const okPre = await fetch(base + '/api/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://admin.example.test',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type, X-Requested-With, X-Tutehop-App',
    },
  });
  assert.equal(okPre.status, 204);
  assert.equal(okPre.headers.get('access-control-allow-origin'), 'https://admin.example.test');
  assert.equal(okPre.headers.get('access-control-allow-credentials'), 'true');
  assert.match(okPre.headers.get('access-control-allow-headers') || '', /X-Tutehop-App/);
  assert.match(okPre.headers.get('vary') || '', /Origin/);

  const badPre = await fetch(base + '/api/auth/login', {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(badPre.status, 403);
  assert.equal(badPre.headers.get('access-control-allow-origin'), null);

  const loginRes = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: {
      Origin: 'https://admin.example.test',
      'Content-Type': 'application/json',
      'X-Requested-With': 'tutehop',
      'X-Tutehop-App': 'admin',
    },
    body: JSON.stringify({ login: 'admin@eduantum.local', password: 'Admin@12345' }),
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.headers.get('access-control-allow-origin'), 'https://admin.example.test');
  assert.equal(loginRes.headers.get('access-control-allow-credentials'), 'true');
  const sc = loginRes.headers.get('set-cookie') || '';
  assert.match(sc, /SameSite=None/i);
  assert.match(sc, /Secure/i);
  assert.match(sc, /HttpOnly/i);
  const cookie = sc.split(';')[0];

  assert.equal(await socketConnect({ auth: { portal: 'admin' }, extraHeaders: { cookie, origin: 'https://admin.example.test' } }), true);
  assert.equal(await socketConnect({ auth: { portal: 'admin' }, extraHeaders: { cookie, origin: 'https://evil.example' } }), false);
  console.log('  ✓ Cross-origin allowlist mode: strict preflight, SameSite=None; Secure cookie, Socket.IO allowlist enforced');
`);

console.log('Frontend-to-API contract tests passed.');
