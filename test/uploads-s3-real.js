'use strict';
// Validates server/uploads.js with the REAL @aws-sdk/client-s3 SDK against an isolated
// loopback-only (127.0.0.1:0) in-memory S3-compatible HTTP mock. No external network or real credentials.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { EventEmitter } = require('node:events');
const { createUploader, readS3Config, resolveMode } = require('../server/uploads');

const PNG_BYTES = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');

function fakeRes() {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.headersSent = false;
  res.bodyChunks = [];
  res.jsonBody = undefined;
  res.set = (k, v) => { res.headers[k.toLowerCase()] = v; return res; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.headersSent = true; res.jsonBody = obj; res.emit('finish'); return res; };
  res.write = (chunk) => { res.headersSent = true; res.bodyChunks.push(Buffer.from(chunk)); return true; };
  res.end = (chunk) => { if (chunk) res.bodyChunks.push(Buffer.from(chunk)); res.headersSent = true; res.emit('finish'); };
  return res;
}

function startLoopbackS3Mock() {
  const store = new Map();
  const requests = [];
  let failPutStatus = 0;

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      requests.push({
        method: req.method,
        path: urlPath,
        auth: req.headers.authorization || '',
        contentType: req.headers['content-type'] || '',
        cacheControl: req.headers['cache-control'] || '',
        size: body.length,
      });

      if (req.method === 'PUT') {
        if (failPutStatus) {
          res.writeHead(failPutStatus, { 'Content-Type': 'application/xml' });
          res.end('<Error><Code>AccessDenied</Code><Message>Denied dummy-secret-leak</Message></Error>');
          return;
        }
        store.set(urlPath, { body, contentType: req.headers['content-type'] || 'application/octet-stream' });
        res.writeHead(200, { ETag: '"mock-etag"' });
        res.end();
        return;
      }

      if (req.method === 'GET') {
        const hit = store.get(urlPath);
        if (!hit) {
          res.writeHead(404, { 'Content-Type': 'application/xml' });
          res.end('<Error><Code>NoSuchKey</Code><Message>The specified key does not exist.</Message></Error>');
          return;
        }
        res.writeHead(200, {
          'Content-Type': hit.contentType,
          'Content-Length': String(hit.body.length),
          ETag: '"mock-etag"',
        });
        res.end(hit.body);
        return;
      }

      res.writeHead(405);
      res.end();
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        endpoint: `http://127.0.0.1:${port}`,
        store,
        requests,
        setFailPutStatus: (code) => { failPutStatus = code; },
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

(async () => {
  // Confirm the real SDK is installed and loadable.
  const sdk = require('@aws-sdk/client-s3');
  assert.equal(typeof sdk.S3Client, 'function');
  assert.equal(typeof sdk.PutObjectCommand, 'function');
  assert.equal(typeof sdk.GetObjectCommand, 'function');

  const mock = await startLoopbackS3Mock();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-s3-real-'));
  const privateDir = path.join(tmp, 'private');
  const publicDir = path.join(tmp, 'public');

  let pass = 0;
  const ok = (name) => { pass++; console.log('  ✓', name); };

  try {
    // 1. Production mode still rejects insecure http:// endpoint and local storage.
    assert.throws(() => resolveMode({ NODE_ENV: 'production', UPLOAD_STORAGE: 'local' }), /disabled in production/);
    assert.throws(() => readS3Config({
      NODE_ENV: 'production', S3_BUCKET: 'tutehop-test', S3_REGION: 'auto',
      S3_ENDPOINT: mock.endpoint, S3_ACCESS_KEY_ID: 'dummy-key', S3_SECRET_ACCESS_KEY: 'dummy-secret',
    }), /https:\/\//);
    ok('Production rejects local mode and non-HTTPS S3 endpoint even with SDK installed');

    // 2. Real SDK uploader (NODE_ENV=test allows loopback http:// endpoint, NO fake client/commands injected).
    const uploader = createUploader({
      env: {
        NODE_ENV: 'test',
        UPLOAD_STORAGE: 's3',
        S3_BUCKET: 'tutehop-private',
        S3_REGION: 'us-east-1',
        S3_ENDPOINT: mock.endpoint,
        S3_FORCE_PATH_STYLE: '1',
        S3_PREFIX: 'isolated',
        S3_ACCESS_KEY_ID: 'dummy-access-key',
        S3_SECRET_ACCESS_KEY: 'dummy-secret-key',
      },
      privateDir,
      publicDir,
    });
    assert.equal(uploader.assertReady(), 's3');

    // 3. MIME, PDF visibility, and size checks fail BEFORE hitting the loopback mock.
    await assert.rejects(() => uploader.saveFile({ buffer: Buffer.from('<script>x</script>'), originalname: 'a.png' }), /Only JPG, PNG, WEBP or PDF/);
    await assert.rejects(() => uploader.saveFile({ buffer: PDF_BYTES, originalname: 'a.pdf' }, { visibility: 'public' }), /Please upload an image/);
    await assert.rejects(() => uploader.saveFile({ buffer: PDF_BYTES, originalname: 'a.pdf' }, { visibility: 'private', imagesOnly: true }), /Please upload an image/);
    await assert.rejects(() => uploader.saveFile({ buffer: Buffer.concat([PNG_BYTES, Buffer.alloc(5 * 1024 * 1024 + 1)]) }), /too large/i);
    assert.equal(mock.requests.length, 0);
    ok('Size, magic-byte MIME, and visibility limits reject before reaching S3');

    // 4. Real SDK PUT (private PDF & public PNG) with SigV4 signing and zero local disk writes.
    const priv = await uploader.saveFile({ buffer: PDF_BYTES, originalname: '../../kyc.pdf' }, { visibility: 'private' });
    assert.match(priv.stored_name, /^[a-f0-9]{32}\.pdf$/);
    const putPriv = mock.requests[0];
    assert.equal(putPriv.method, 'PUT');
    assert.equal(putPriv.path, `/tutehop-private/isolated/private/${priv.stored_name}`);
    assert.match(putPriv.auth, /^AWS4-HMAC-SHA256 /);
    assert.equal(putPriv.contentType, 'application/pdf');
    assert.equal(putPriv.cacheControl, 'no-store');

    const pub = await uploader.saveFile({ buffer: PNG_BYTES, originalname: 'banner.png' }, { visibility: 'public', imagesOnly: true });
    assert.match(pub.stored_name, /^[a-f0-9]{32}\.png$/);
    const putPub = mock.requests[1];
    assert.equal(putPub.path, `/tutehop-private/isolated/public/${pub.stored_name}`);
    assert.match(putPub.cacheControl, /max-age=604800/);
    assert.equal(fs.existsSync(privateDir), false, 'Real S3 mode must not write to local disk');
    ok('Real @aws-sdk/client-s3 signs and PUTs private/public objects to loopback mock with zero local writes');

    // 5. Real SDK GET streaming with controlled headers.
    const privRes = fakeRes();
    await uploader.sendPrivate(privRes, priv.stored_name, priv.mime);
    assert.equal(privRes.statusCode, 200);
    assert.equal(privRes.headers['cache-control'], 'no-store');
    assert.equal(privRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(privRes.headers['content-type'], 'application/pdf');
    assert.deepEqual(Buffer.concat(privRes.bodyChunks), PDF_BYTES);

    const pubRes = fakeRes();
    await uploader.sendPublic(pubRes, pub.stored_name);
    assert.equal(pubRes.statusCode, 200);
    assert.equal(pubRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(pubRes.headers['content-type'], 'image/png');
    assert.deepEqual(Buffer.concat(pubRes.bodyChunks), PNG_BYTES);
    ok('Real SDK GET streams private and public objects with nosniff and Cache-Control');

    // 6. Access control & traversal rejected before calling S3.
    const beforeCount = mock.requests.length;
    const pubPdf = fakeRes();
    await uploader.sendPublic(pubPdf, priv.stored_name);
    assert.equal(pubPdf.statusCode, 400);
    for (const badName of ['../x.png', 'a/b.png', 'zz.png', 'a'.repeat(32) + '.exe']) {
      const r = fakeRes();
      await uploader.sendPrivate(r, badName, 'image/png');
      assert.equal(r.statusCode, 400);
    }
    assert.equal(mock.requests.length, beforeCount);
    ok('Public PDF access and path traversal rejected before hitting S3');

    // 7. Real SDK NoSuchKey XML -> HTTP 404.
    const missing = fakeRes();
    await uploader.sendPrivate(missing, '0'.repeat(32) + '.png', 'image/png');
    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.jsonBody, { error: 'File not found' });
    ok('Real SDK NoSuchKey XML response maps cleanly to HTTP 404');

    // 8. Real SDK 403 AccessDenied XML on PUT -> HTTP 502 with generic message (no secret leak).
    mock.setFailPutStatus(403);
    await assert.rejects(
      () => uploader.saveFile({ buffer: PNG_BYTES, originalname: 'fail.png' }, { visibility: 'private' }),
      (err) => err.status === 502 && !/dummy-secret|AccessDenied|tutehop-private/.test(err.message)
    );
    ok('Real SDK 403 PUT failure returns HTTP 502 without leaking secrets or provider details');

    console.log(`\nAll ${pass} real @aws-sdk/client-s3 loopback checks passed.`);
  } finally {
    await mock.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error('\n✗ FAILED:', err);
  process.exit(1);
});
