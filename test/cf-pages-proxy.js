'use strict';
// Tests Cloudflare Pages `_redirects` and safe same-origin proxy (`functions/_proxy.js`)
// against a loopback-only HTTP upstream. No external network or real URLs.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const proxyUrl = pathToFileURL(path.join(__dirname, '..', 'eduantum-web', 'functions', '_proxy.js')).href;
  const { resolveApiOrigin, isSafeProxyPath, proxyToApi } = await import(proxyUrl);

  // 1. Check _redirects covers the real admin/staff/accounts routes.
  const redirects = fs.readFileSync(path.join(__dirname, '..', 'eduantum-web', '_redirects'), 'utf8');
  for (const role of ['admin', 'staff', 'accounts']) {
    assert.match(redirects, new RegExp(`^/${role}\\s+/portal\\.html\\?product=tutehop&portal=${role}\\s+200$`, 'm'));
    assert.match(redirects, new RegExp(`^/${role}/\\s+/portal\\.html\\?product=tutehop&portal=${role}\\s+200$`, 'm'));
  }
  console.log('  ✓ _redirects maps /admin, /staff, and /accounts to portal.html');

  // 2. Origin validation fails closed.
  assert.equal(resolveApiOrigin({}), null);
  assert.equal(resolveApiOrigin({ API_ORIGIN: 'not-a-url' }), null);
  assert.equal(resolveApiOrigin({ API_ORIGIN: 'http://evil.example' }), null);
  assert.equal(resolveApiOrigin({ API_ORIGIN: 'http://127.0.0.1:3000' }), null);
  assert.ok(resolveApiOrigin({ API_ORIGIN: 'https://api.example.test' }));
  assert.ok(resolveApiOrigin({ API_ORIGIN: 'http://127.0.0.1:3000', ALLOW_LOCAL_UPSTREAM: '1' }));
  console.log('  ✓ resolveApiOrigin fails closed on missing, invalid, or non-HTTPS origins');

  // 3. Path validation blocks traversal, encoded traversal, wrong prefixes, and public PDFs.
  assert.equal(isSafeProxyPath('/api/auth/login'), true);
  assert.equal(isSafeProxyPath('/socket.io/?EIO=4&transport=polling'), true);
  assert.equal(isSafeProxyPath('/uploads/' + 'a'.repeat(32) + '.png'), true);
  assert.equal(isSafeProxyPath('/uploads/' + 'a'.repeat(32) + '.pdf'), false);
  assert.equal(isSafeProxyPath('/uploads/../secret.png'), false);
  assert.equal(isSafeProxyPath('/api/%2e%2e/secret'), false);
  assert.equal(isSafeProxyPath('/api/foo\\bar'), false);
  assert.equal(isSafeProxyPath('/other/path'), false);
  console.log('  ✓ isSafeProxyPath blocks traversal, encoded traversal, backslashes, wrong prefixes, and public PDFs');

  // 4. Loopback upstream verification.
  let seen = null;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      seen = {
        method: req.method,
        url: req.url,
        host: req.headers.host,
        origin: req.headers.origin,
        cookie: req.headers.cookie,
        csrf: req.headers['x-requested-with'],
        portal: req.headers['x-tutehop-app'],
        forwardedHost: req.headers['x-forwarded-host'],
        proxyAuth: req.headers['proxy-authorization'],
        rzpSig: req.headers['x-razorpay-signature'],
        body: Buffer.concat(chunks).toString('utf8'),
      };
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Set-Cookie': 'tutehop_session_admin=tok; Path=/; HttpOnly; SameSite=Strict',
      });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const upstreamUrl = `http://127.0.0.1:${server.address().port}`;
  const env = { API_ORIGIN: upstreamUrl, ALLOW_LOCAL_UPSTREAM: '1' };

  try {
    // Missing API_ORIGIN fails closed with 503.
    const noEnv = await proxyToApi({
      env: {},
      request: new Request('https://pages.example.test/api/auth/me'),
    });
    assert.equal(noEnv.status, 503);

    // Traversal rejected with 400 before hitting upstream.
    const badPath = await proxyToApi({
      env,
      request: new Request('https://pages.example.test/api/%2e%2e/etc/passwd'),
    });
    assert.equal(badPath.status, 400);
    assert.equal(seen, null);

    // Valid POST forwards Cookie, CSRF, portal, signature, body, rewrites Host safely, strips spoofed headers.
    const req = new Request('https://pages.example.test/api/auth/login?foo=1', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': 'tutehop_session_admin=old',
        'X-Requested-With': 'tutehop',
        'X-Tutehop-App': 'admin',
        'X-Razorpay-Signature': 'sig123',
        'X-Forwarded-Host': 'evil.example',
        'Proxy-Authorization': 'Basic evil',
      },
      body: JSON.stringify({ login: 'admin@example.test' }),
    });
    const out = await proxyToApi({ env, request: req });
    assert.equal(out.status, 200);
    assert.equal(out.headers.get('x-content-type-options'), 'nosniff');
    assert.match(out.headers.get('set-cookie') || '', /SameSite=Strict/);
    assert.equal(seen.url, '/api/auth/login?foo=1');
    assert.equal(seen.host, `127.0.0.1:${server.address().port}`);
    assert.equal(seen.origin, 'https://pages.example.test');
    assert.equal(seen.cookie, 'tutehop_session_admin=old');
    assert.equal(seen.csrf, 'tutehop');
    assert.equal(seen.portal, 'admin');
    assert.equal(seen.rzpSig, 'sig123');
    assert.equal(seen.forwardedHost, undefined);
    assert.equal(seen.proxyAuth, undefined);
    console.log('  ✓ Proxy preserves cookies/CSRF/auth/signature, rewrites Host, and strips spoofed headers');
  } finally {
    await new Promise((r) => server.close(r));
  }

  console.log('\nAll Cloudflare Pages proxy & routing checks passed.');
})().catch((err) => {
  console.error('\n✗ FAILED:', err);
  process.exit(1);
});
