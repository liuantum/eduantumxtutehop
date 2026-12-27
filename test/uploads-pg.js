'use strict';
// Integration tests for PostgreSQL BYTEA upload backend (`UPLOAD_STORAGE=pg`).
// Exercises idempotent migration on both schema paths, MIME/size/visibility separation,
// unpredictable keys, traversal blocking, no-store/nosniff headers, restart durability,
// concurrent quota enforcement (HTTP 507 without deleting existing blobs), and legacy 404 handling.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { EventEmitter } = require('node:events');
const { Pool } = require('pg');
const { createIsolatedSchema } = require('./pg-helper');

const PNG_BYTES = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');
const SCHEMA_PG = fs.readFileSync(path.join(__dirname, '..', 'server', 'schema.pg.sql'), 'utf8');
const MIG_003 = fs.readFileSync(path.join(__dirname, '..', 'server', 'migrations', '003_file_blobs.sql'), 'utf8');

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

(async () => {
  let pass = 0;
  const ok = (name) => { pass++; console.log('  ✓', name); };

  // 2. Test idempotency of 003_file_blobs.sql on original schema.pg.sql.
  const isoOrig = await createIsolatedSchema('t_pgup_orig_');
  const origPool = new Pool({ connectionString: isoOrig.schemaUrl });
  try {
    await origPool.query(SCHEMA_PG);
    const mig002 = fs.readFileSync(path.join(__dirname, '..', 'server', 'migrations', '002_reconcile_schema.sql'), 'utf8');
    await origPool.query(mig002);
    await origPool.query(MIG_003);
    await origPool.query(MIG_003); // idempotent re-run
    const exists = await origPool.query("SELECT 1 FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'file_blobs'");
    assert.equal(exists.rows.length, 1);
  } finally {
    await origPool.end();
    await isoOrig.drop();
  }
  ok('003_file_blobs.sql applies idempotently on original schema.pg.sql');

  // 3. Full functional + restart + concurrency + quota tests using app db module on a fresh schema.
  const iso = await createIsolatedSchema('t_pgup_fresh_');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-pgup-'));
  process.env.DATABASE_URL = iso.schemaUrl;
  process.env.DATA_DIR = dataDir;
  process.env.UPLOAD_STORAGE = 'pg';
  process.env.PG_UPLOAD_MAX_TOTAL_BYTES = String(PDF_BYTES.length + PNG_BYTES.length + 10);
  process.env.DISABLE_SETTINGS_LISTEN = '1';
  process.env.DISABLE_JOBS = '1';
  const db = require('../server/db');
  const { createUploader, resolveMode, readPgQuota } = require('../server/uploads');

  // 1. Mode and quota validation (now safely after DATABASE_URL is pinned to the isolated schema).
  assert.equal(resolveMode({ NODE_ENV: 'production', UPLOAD_STORAGE: 'pg' }), 'pg');
  assert.throws(() => resolveMode({ NODE_ENV: 'production', UPLOAD_STORAGE: 'local' }), /disabled in production/);
  assert.throws(() => resolveMode({ NODE_ENV: 'production', UPLOAD_STORAGE: 'postgres' }), /Unsupported UPLOAD_STORAGE/);
  assert.throws(() => readPgQuota({ PG_UPLOAD_MAX_TOTAL_BYTES: '0' }), /positive integer/);
  assert.throws(() => readPgQuota({ PG_UPLOAD_MAX_TOTAL_BYTES: '-10' }), /positive integer/);
  assert.throws(() => readPgQuota({ PG_UPLOAD_MAX_TOTAL_BYTES: 'abc' }), /positive integer/);
  ok('Mode resolution and PG_UPLOAD_MAX_TOTAL_BYTES validation fail closed');

  try {
    await db.init({ seedDemo: false, listen: false });
    const migs = (await db.q.all('SELECT version FROM schema_migrations ORDER BY version')).map((r) => r.version);
    assert.deepEqual(migs, ['001_init.sql', '002_reconcile_schema.sql', '003_file_blobs.sql']);

    const up1 = createUploader({ env: { ...process.env, NODE_ENV: 'production', UPLOAD_STORAGE: 'pg' }, db });
    assert.equal(up1.assertReady(), 'pg');

    // Validation before DB insert.
    await assert.rejects(() => up1.saveFile({ buffer: Buffer.alloc(0), originalname: 'empty.png' }), /empty/i);
    await assert.rejects(() => up1.saveFile({ buffer: Buffer.from('<script>x</script>'), originalname: 'bad.png' }), /Only JPG, PNG, WEBP or PDF/);
    await assert.rejects(() => up1.saveFile({ buffer: PDF_BYTES, originalname: 'pub.pdf' }, { visibility: 'public' }), /Please upload an image/);
    await assert.rejects(() => up1.saveFile({ buffer: Buffer.concat([PNG_BYTES, Buffer.alloc(5 * 1024 * 1024 + 1)]) }), /too large/i);
    assert.equal((await db.q.get('SELECT COUNT(*) n FROM file_blobs')).n, 0);
    ok('Empty, spoofed MIME, public PDF, and >5 MB files rejected before DB write');

    // Save private PDF and public PNG.
    const priv = await up1.saveFile({ buffer: PDF_BYTES, originalname: '../../kyc.pdf' }, { visibility: 'private' });
    assert.match(priv.stored_name, /^[a-f0-9]{32}\.pdf$/);
    const privImg = await up1.saveFile({ buffer: PNG_BYTES, originalname: 'proof.png' }, { visibility: 'private', imagesOnly: true });
    assert.match(privImg.stored_name, /^[a-f0-9]{32}\.png$/);

    // Durable restart: brand new uploader instance reads blobs persisted in PG.
    const up2 = createUploader({ env: { ...process.env, NODE_ENV: 'production', UPLOAD_STORAGE: 'pg' }, db });
    const privRes = fakeRes();
    await up2.sendPrivate(privRes, priv.stored_name, priv.mime);
    assert.equal(privRes.statusCode, 200);
    assert.equal(privRes.headers['cache-control'], 'no-store');
    assert.equal(privRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(privRes.headers['content-type'], 'application/pdf');
    assert.equal(privRes.headers['content-disposition'], 'inline');
    assert.deepEqual(Buffer.concat(privRes.bodyChunks), PDF_BYTES);

    // Public/private separation: a private PNG must return 404 from sendPublic().
    const crossVis = fakeRes();
    await up2.sendPublic(crossVis, privImg.stored_name);
    assert.equal(crossVis.statusCode, 404);
    assert.deepEqual(crossVis.jsonBody, { error: 'File not found' });

    // Traversal and missing legacy refs.
    const trav = fakeRes();
    await up2.sendPrivate(trav, '../secret.png', 'image/png');
    assert.equal(trav.statusCode, 400);
    const miss = fakeRes();
    await up2.sendPrivate(miss, '0'.repeat(32) + '.png', 'image/png');
    assert.equal(miss.statusCode, 404);
    ok('Restart durability, headers, public/private isolation, traversal blocking, and legacy 404 verified');

    // Concurrent quota guard: set tight cap allowing ONLY ONE more PNG upload among 5 parallel callers.
    const usedNow = (await db.q.get('SELECT COALESCE(SUM(size_bytes),0) AS u FROM file_blobs')).u;
    const tightCap = usedNow + PNG_BYTES.length;
    const quotaUp = createUploader({
      env: { ...process.env, NODE_ENV: 'production', UPLOAD_STORAGE: 'pg', PG_UPLOAD_MAX_TOTAL_BYTES: String(tightCap) },
      db,
    });
    const race = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) => quotaUp.saveFile({ buffer: PNG_BYTES, originalname: `r${i}.png` }, { visibility: 'public', imagesOnly: true }))
    );
    const okCount = race.filter((r) => r.status === 'fulfilled').length;
    const fullCount = race.filter((r) => r.status === 'rejected' && r.reason?.status === 507).length;
    assert.equal(okCount, 1, 'Exactly one concurrent upload should fit under the quota');
    assert.equal(fullCount, 4, 'Other four concurrent uploads should fail with 507 Insufficient Storage');
    const usedAfter = (await db.q.get('SELECT COALESCE(SUM(size_bytes),0) AS u FROM file_blobs')).u;
    assert.equal(usedAfter, tightCap);

    // Existing private documents were NEVER auto-deleted.
    const checkPriv = await db.q.get('SELECT 1 FROM file_blobs WHERE name = ?', priv.stored_name);
    assert.ok(checkPriv);

    // Public image serves cleanly with public Cache-Control.
    const pubName = race.find((r) => r.status === 'fulfilled').value.stored_name;
    const pubRes = fakeRes();
    await up2.sendPublic(pubRes, pubName);
    assert.equal(pubRes.statusCode, 200);
    assert.match(pubRes.headers['cache-control'], /max-age=604800/);
    assert.equal(pubRes.headers['x-content-type-options'], 'nosniff');
    ok('Concurrent quota guard enforces PG_UPLOAD_MAX_TOTAL_BYTES (507) with zero auto-deletion');

    console.log(`\nAll ${pass} PostgreSQL BYTEA upload checks passed.`);
  } finally {
    await db.close();
    await iso.drop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error('\n✗ FAILED:', err);
  process.exit(1);
});
