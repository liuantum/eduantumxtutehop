'use strict';
// Focused tests for durable S3-compatible uploads (uses injected fake S3 client/commands; no network or AWS SDK needed).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { Readable } = require('node:stream');
const { EventEmitter } = require('node:events');
const { createUploader, resolveMode, readS3Config } = require('../server/uploads');

const PNG_BYTES = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');

function fakeRes() {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.headersSent = false;
  res.bodyChunks = [];
  res.jsonBody = undefined;
  res.sentFile = undefined;
  res.set = (k, v) => { res.headers[k.toLowerCase()] = v; return res; };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.headersSent = true; res.jsonBody = obj; res.emit('finish'); return res; };
  res.sendFile = (p) => { res.headersSent = true; res.sentFile = p; res.emit('finish'); return res; };
  res.write = (chunk) => { res.headersSent = true; res.bodyChunks.push(Buffer.from(chunk)); return true; };
  res.end = (chunk) => { if (chunk) res.bodyChunks.push(Buffer.from(chunk)); res.headersSent = true; res.emit('finish'); };
  return res;
}

function makeFakeS3({ failPut = false, failGetError = null } = {}) {
  const objects = new Map();
  class PutObjectCommand { constructor(input) { this.op = 'put'; this.input = input; } }
  class GetObjectCommand { constructor(input) { this.op = 'get'; this.input = input; } }
  class DeleteObjectCommand { constructor(input) { this.op = 'delete'; this.input = input; } }
  const commands = { PutObjectCommand, GetObjectCommand, DeleteObjectCommand };
  const calls = [];
  const client = {
    async send(cmd) {
      calls.push(cmd);
      if (cmd.op === 'put') {
        if (failPut) throw new Error('AccessDenied secret-value-should-never-leak');
        objects.set(`${cmd.input.Bucket}:${cmd.input.Key}`, {
          Body: cmd.input.Body,
          ContentType: cmd.input.ContentType,
          CacheControl: cmd.input.CacheControl,
        });
        return {};
      }
      if (cmd.op === 'get') {
        if (failGetError) throw failGetError;
        const hit = objects.get(`${cmd.input.Bucket}:${cmd.input.Key}`);
        if (!hit) {
          const e = new Error('The specified key does not exist.');
          e.name = 'NoSuchKey';
          e.$metadata = { httpStatusCode: 404 };
          throw e;
        }
        return { Body: Readable.from([hit.Body]), ContentType: hit.ContentType };
      }
      return {};
    },
  };
  return { client, commands, objects, calls };
}

(async () => {
  let pass = 0;
  const ok = (name) => { pass++; console.log('  ✓', name); };

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-uploads-'));
  const privateDir = path.join(tmp, 'private');
  const publicDir = path.join(tmp, 'public');

  try {
    // 1. Production fail-closed guards.
    assert.throws(() => resolveMode({ NODE_ENV: 'production', UPLOAD_STORAGE: 'local' }), /disabled in production/);
    assert.equal(resolveMode({ NODE_ENV: 'production' }), 's3');
    assert.equal(resolveMode({ NODE_ENV: 'development' }), 'local');
    assert.throws(() => readS3Config({ NODE_ENV: 'production', S3_BUCKET: 'b' }), /missing: S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY/);
    assert.throws(() => readS3Config({
      NODE_ENV: 'production', S3_BUCKET: 'b', S3_REGION: 'auto',
      S3_ENDPOINT: 'http://insecure.example', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's',
    }), /https:\/\//);
    assert.throws(() => readS3Config({
      NODE_ENV: 'production', S3_BUCKET: 'b', S3_REGION: 'us-east-1',
      S3_PREFIX: '../escape', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's',
    }), /Invalid S3_PREFIX/);
    ok('Production fails closed on local mode, missing config, non-HTTPS endpoint, and bad prefix');

    const prodEnv = {
      NODE_ENV: 'production',
      UPLOAD_STORAGE: 's3',
      S3_BUCKET: 'tutehop-private',
      S3_REGION: 'auto',
      S3_ENDPOINT: 'https://r2.example.invalid',
      S3_PREFIX: 'prod-app',
      S3_ACCESS_KEY_ID: 'test-key-id',
      S3_SECRET_ACCESS_KEY: 'test-secret-key',
    };

    // 2. MIME, magic-byte, visibility, and size validation.
    const fake = makeFakeS3();
    const s3Up = createUploader({ env: prodEnv, privateDir, publicDir, s3Client: fake.client, s3Commands: fake.commands });
    await assert.rejects(() => s3Up.saveFile({ buffer: Buffer.from('<script>alert(1)</script>'), originalname: 'fake.png' }), /Only JPG, PNG, WEBP or PDF/);
    await assert.rejects(() => s3Up.saveFile({ buffer: PDF_BYTES, originalname: 'doc.pdf' }, { visibility: 'public' }), /Please upload an image/);
    await assert.rejects(() => s3Up.saveFile({ buffer: PDF_BYTES, originalname: 'doc.pdf' }, { visibility: 'private', imagesOnly: true }), /Please upload an image/);
    await assert.rejects(() => s3Up.saveFile({ buffer: Buffer.concat([PNG_BYTES, Buffer.alloc(5 * 1024 * 1024 + 1)]) }), /too large/i);
    assert.equal(fake.calls.length, 0);
    ok('MIME sniffing, PDF restrictions, and 5 MB limit enforced before any S3 call');

    // 3. Private & public writes store under isolated prefixes with random keys and right Cache-Control.
    const privFile = await s3Up.saveFile({ buffer: PDF_BYTES, originalname: '../../evil.pdf' }, { visibility: 'private' });
    assert.match(privFile.stored_name, /^[a-f0-9]{32}\.pdf$/);
    const putPriv = fake.calls[0].input;
    assert.equal(putPriv.Bucket, 'tutehop-private');
    assert.equal(putPriv.Key, `prod-app/private/${privFile.stored_name}`);
    assert.equal(putPriv.CacheControl, 'no-store');
    assert.equal(putPriv.ContentType, 'application/pdf');

    const pubFile = await s3Up.saveFile({ buffer: PNG_BYTES, originalname: 'ad.png' }, { visibility: 'public', imagesOnly: true });
    assert.match(pubFile.stored_name, /^[a-f0-9]{32}\.png$/);
    const putPub = fake.calls[1].input;
    assert.equal(putPub.Key, `prod-app/public/${pubFile.stored_name}`);
    assert.match(putPub.CacheControl, /max-age=604800/);
    assert.equal(fs.existsSync(privateDir), false, 'S3 mode must not write to local disk');
    ok('Private and public S3 writes use random keys, isolated prefixes, and zero local disk writes');

    // 4. Failed S3 write throws 502 without leaking provider error/secrets.
    const failFake = makeFakeS3({ failPut: true });
    const failUp = createUploader({ env: prodEnv, privateDir, publicDir, s3Client: failFake.client, s3Commands: failFake.commands });
    await assert.rejects(
      () => failUp.saveFile({ buffer: PNG_BYTES, originalname: 'x.png' }, { visibility: 'private' }),
      (err) => err.status === 502 && !/secret-value|AccessDenied/.test(err.message)
    );
    ok('Failed S3 write returns 502 with generic message (no secret leakage)');

    // 5. Controlled streaming for private and public reads with proper headers.
    const privRes = fakeRes();
    await s3Up.sendPrivate(privRes, privFile.stored_name, privFile.mime);
    assert.equal(privRes.statusCode, 200);
    assert.equal(privRes.headers['cache-control'], 'no-store');
    assert.equal(privRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(privRes.headers['content-type'], 'application/pdf');
    assert.deepEqual(Buffer.concat(privRes.bodyChunks), PDF_BYTES);

    const pubRes = fakeRes();
    await s3Up.sendPublic(pubRes, pubFile.stored_name);
    assert.equal(pubRes.statusCode, 200);
    assert.equal(pubRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(pubRes.headers['content-type'], 'image/png');
    assert.deepEqual(Buffer.concat(pubRes.bodyChunks), PNG_BYTES);
    ok('Private and public objects stream with nosniff and expected Cache-Control');

    // 6. Traversal attempts and public PDF requests are rejected before calling S3.
    const callsBefore = fake.calls.length;
    for (const badName of ['../secret.png', 'a/b.png', 'nothex.png', 'a'.repeat(32) + '.exe', 'foo\0.png']) {
      const r = fakeRes();
      await s3Up.sendPrivate(r, badName, 'image/png');
      assert.equal(r.statusCode, 400);
    }
    const pubPdfRes = fakeRes();
    await s3Up.sendPublic(pubPdfRes, privFile.stored_name);
    assert.equal(pubPdfRes.statusCode, 400);
    assert.equal(fake.calls.length, callsBefore);
    ok('Path traversal and public PDF access rejected before hitting S3');

    // 7. Missing / legacy S3 object returns explicit 404.
    const missingRes = fakeRes();
    await s3Up.sendPrivate(missingRes, '0'.repeat(32) + '.png', 'image/png');
    assert.equal(missingRes.statusCode, 404);
    assert.deepEqual(missingRes.jsonBody, { error: 'File not found' });
    ok('Missing or legacy S3 references return clean 404');

    // 8. Local dev mode saves, serves, and returns 404 for missing legacy files.
    const localUp = createUploader({ env: { NODE_ENV: 'development' }, privateDir, publicDir });
    const lf = await localUp.saveFile({ buffer: PNG_BYTES, originalname: 'local.png' }, { visibility: 'private' });
    const lr = fakeRes();
    await localUp.sendPrivate(lr, lf.stored_name, lf.mime);
    assert.equal(lr.statusCode, 200);
    assert.ok(lr.sentFile && lr.sentFile.endsWith(lf.stored_name));

    const lMissing = fakeRes();
    await localUp.sendPrivate(lMissing, '1'.repeat(32) + '.png', 'image/png');
    assert.equal(lMissing.statusCode, 404);
    ok('Local dev mode writes, serves, and handles missing legacy files cleanly');

    console.log(`\nAll ${pass} durable-upload checks passed.`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error('\n✗ FAILED:', err);
  process.exit(1);
});
