'use strict';
// Secure file uploads: memory buffer -> magic-byte check -> random filename -> durable private storage.
// Supports:
//   - 'pg': PostgreSQL BYTEA table `file_blobs` (no-card durable option; uses existing DATABASE_URL)
//   - 's3': S3-compatible private bucket via @aws-sdk/client-s3 (recommended upgrade path)
//   - 'local': local filesystem under DATA_DIR (development & tests only; refused in production)
//
// Access control for ALL modes:
//   - private/* (KYC docs, payment proofs) served only via authenticated admin/accounts routes with no-store
//   - public/* (ad images, UPI QR) served via controlled GET /uploads/:name with strict validation
const multer = require('multer');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const { Readable } = require('node:stream');
const defaultDb = require('./db');
const { HttpError, bad } = require('./lib');

const PRIVATE_DIR = path.join(defaultDb.DATA_DIR, 'private');
const PUBLIC_DIR = path.join(defaultDb.DATA_DIR, 'public-uploads');
const SAFE_PRIVATE_NAME = /^[a-f0-9]{32}\.(jpg|png|pdf|webp)$/;
const SAFE_PUBLIC_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const MIME_BY_EXT = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf' };
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const DEFAULT_PG_MAX_TOTAL_BYTES = 200 * 1024 * 1024; // conservative cap inside a 512 MB free DB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 6, fields: 20 },
});

function sniff(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: '.png' };
  if (buf.subarray(0, 4).toString() === '%PDF') return { mime: 'application/pdf', ext: '.pdf' };
  if (buf.length >= 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  return null;
}

function sanitizePrefix(raw) {
  const cleaned = String(raw || 'tutehop').trim().replace(/^\/+|\/+$/g, '');
  if (!cleaned) return 'tutehop';
  if (!/^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,63}$/.test(cleaned) || cleaned.includes('..')) {
    throw new Error('Invalid S3_PREFIX configuration');
  }
  return cleaned;
}

function readPgQuota(env = process.env) {
  const raw = env.PG_UPLOAD_MAX_TOTAL_BYTES;
  if (raw === undefined || raw === '') return DEFAULT_PG_MAX_TOTAL_BYTES;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new Error('PG_UPLOAD_MAX_TOTAL_BYTES must be a positive integer');
  }
  return n;
}

function readS3Config(env = process.env) {
  const bucket = (env.S3_BUCKET || '').trim();
  const endpoint = (env.S3_ENDPOINT || '').trim() || undefined;
  const region = (env.S3_REGION || (endpoint ? 'auto' : '')).trim();
  const accessKeyId = (env.S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (env.S3_SECRET_ACCESS_KEY || '').trim();
  const forcePathStyle = env.S3_FORCE_PATH_STYLE === '1' || env.S3_FORCE_PATH_STYLE === 'true';
  const prefix = sanitizePrefix(env.S3_PREFIX);

  const missing = [];
  if (!bucket) missing.push('S3_BUCKET');
  if (!region) missing.push('S3_REGION');
  if (!accessKeyId) missing.push('S3_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push('S3_SECRET_ACCESS_KEY');
  if (missing.length) {
    throw new Error(`S3 upload storage is misconfigured (missing: ${missing.join(', ')})`);
  }
  if (endpoint) {
    let u;
    try { u = new URL(endpoint); } catch { throw new Error('Invalid S3_ENDPOINT URL'); }
    if (u.protocol !== 'https:' && env.NODE_ENV === 'production') {
      throw new Error('S3_ENDPOINT must use https:// in production');
    }
  }
  return { bucket, endpoint, region, accessKeyId, secretAccessKey, forcePathStyle, prefix };
}

function resolveMode(env = process.env) {
  const isProd = env.NODE_ENV === 'production';
  const requested = (env.UPLOAD_STORAGE || '').trim().toLowerCase();
  if (isProd) {
    if (requested === 'local') {
      throw new Error('Local upload storage is disabled in production; configure pg or s3 durable storage');
    }
    if (!requested || requested === 's3') return 's3';
    if (requested === 'pg') return 'pg';
    throw new Error(`Unsupported UPLOAD_STORAGE mode: ${requested}`);
  }
  if (requested === 's3') return 's3';
  if (requested === 'pg') return 'pg';
  if (!requested || requested === 'local') return 'local';
  throw new Error(`Unsupported UPLOAD_STORAGE mode: ${requested}`);
}

function loadAwsSdk() {
  try {
    return require('@aws-sdk/client-s3');
  } catch {
    throw new Error('S3 upload storage requires @aws-sdk/client-s3 to be installed');
  }
}

function isNotFoundError(err) {
  return err?.name === 'NoSuchKey' ||
    err?.name === 'NotFound' ||
    err?.Code === 'NoSuchKey' ||
    err?.$metadata?.httpStatusCode === 404;
}

function objectKey(prefix, visibility, storedName) {
  if (visibility !== 'private' && visibility !== 'public') throw bad('Invalid upload visibility');
  return `${prefix}/${visibility}/${storedName}`;
}

function assertSafeName(storedName, visibility) {
  if (typeof storedName !== 'string') return false;
  return visibility === 'public' ? SAFE_PUBLIC_NAME.test(storedName) : SAFE_PRIVATE_NAME.test(storedName);
}

function streamBodyToResponse(body, res) {
  return new Promise((resolve, reject) => {
    if (!body) return reject(new Error('Empty object body'));
    const stream = typeof body.pipe === 'function' ? body : Readable.fromWeb(body);
    stream.on('error', reject);
    res.on('finish', resolve);
    res.on('error', reject);
    stream.pipe(res);
  });
}

/**
 * Factory allowing tests to inject fake env, db, S3 client, commands, and directories.
 */
function createUploader({ env = process.env, db = defaultDb, privateDir = PRIVATE_DIR, publicDir = PUBLIC_DIR, s3Client = null, s3Commands = null } = {}) {
  let cachedClient = s3Client;
  let cachedCommands = s3Commands;
  let cachedCfg = null;

  function ensureLocalDirs() {
    fs.mkdirSync(privateDir, { recursive: true });
    fs.mkdirSync(publicDir, { recursive: true });
  }

  function getS3() {
    if (!cachedCfg) cachedCfg = readS3Config(env);
    if (!cachedCommands) {
      const sdk = loadAwsSdk();
      cachedCommands = {
        PutObjectCommand: sdk.PutObjectCommand,
        GetObjectCommand: sdk.GetObjectCommand,
        DeleteObjectCommand: sdk.DeleteObjectCommand,
      };
      if (!cachedClient) {
        cachedClient = new sdk.S3Client({
          region: cachedCfg.region,
          endpoint: cachedCfg.endpoint,
          forcePathStyle: cachedCfg.forcePathStyle,
          credentials: {
            accessKeyId: cachedCfg.accessKeyId,
            secretAccessKey: cachedCfg.secretAccessKey,
          },
        });
      }
    } else if (!cachedClient) {
      throw new Error('S3 client is not configured');
    }
    return { client: cachedClient, commands: cachedCommands, cfg: cachedCfg };
  }

  function assertReady() {
    const mode = resolveMode(env);
    if (mode === 's3') getS3();
    else if (mode === 'pg') readPgQuota(env);
    else ensureLocalDirs();
    return mode;
  }

  async function saveFile(file, { visibility = 'private', imagesOnly = false } = {}) {
    if (visibility !== 'private' && visibility !== 'public') throw bad('Invalid upload visibility');
    if (!file || !Buffer.isBuffer(file.buffer)) throw bad('File is required');
    if (file.buffer.length === 0) throw bad('File is empty');
    if (file.buffer.length > MAX_FILE_BYTES) throw bad('File is too large (max 5 MB)');
    const t = sniff(file.buffer);
    if (!t) throw bad('Only JPG, PNG, WEBP or PDF files are allowed');
    if ((imagesOnly || visibility === 'public') && t.mime === 'application/pdf') {
      throw bad('Please upload an image (JPG, PNG or WEBP)');
    }
    const stored_name = crypto.randomBytes(16).toString('hex') + t.ext;
    const mode = resolveMode(env);

    if (mode === 'pg') {
      const maxTotalBytes = readPgQuota(env);
      try {
        await db.tx(async () => {
          // Serialize quota checks across concurrent uploads so total stored bytes cannot overrun the cap.
          await db.q.run("SELECT pg_advisory_xact_lock(hashtext('tutehop:file_blobs:quota'))");
          const usage = await db.q.get('SELECT COALESCE(SUM(size_bytes), 0) AS used FROM file_blobs');
          if (usage.used + file.buffer.length > maxTotalBytes) {
            throw new HttpError(507, 'Upload storage is full. Please contact support.');
          }
          await db.q.run(
            'INSERT INTO file_blobs(name, visibility, mime, size_bytes, data) VALUES (?, ?, ?, ?, ?)',
            stored_name, visibility, t.mime, file.buffer.length, file.buffer
          );
        });
      } catch (err) {
        if (err instanceof HttpError) throw err;
        if (err?.code === '53100' || err?.code === '53400') {
          throw new HttpError(507, 'Upload storage is full. Please contact support.');
        }
        throw new HttpError(502, 'Could not store uploaded file. Please try again.');
      }
      return { stored_name, mime: t.mime, original_name: String(file.originalname || '').slice(0, 120) };
    }

    if (mode === 's3') {
      const { client, commands, cfg } = getS3();
      const key = objectKey(cfg.prefix, visibility, stored_name);
      try {
        await client.send(new commands.PutObjectCommand({
          Bucket: cfg.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: t.mime,
          ContentLength: file.buffer.length,
          CacheControl: visibility === 'public' ? 'public, max-age=604800, immutable' : 'no-store',
        }));
      } catch {
        // Never leak credentials, bucket names, or raw provider errors to clients or logs.
        throw new HttpError(502, 'Could not store uploaded file. Please try again.');
      }
      return { stored_name, mime: t.mime, original_name: String(file.originalname || '').slice(0, 120) };
    }

    ensureLocalDirs();
    const dir = visibility === 'public' ? publicDir : privateDir;
    const target = path.resolve(dir, stored_name);
    if (path.dirname(target) !== path.resolve(dir)) throw bad('Invalid file path');
    try {
      fs.writeFileSync(target, file.buffer, { mode: 0o600 });
    } catch {
      throw new HttpError(500, 'Could not save uploaded file. Please try again.');
    }
    return { stored_name, mime: t.mime, original_name: String(file.originalname || '').slice(0, 120) };
  }

  async function sendStored(res, storedName, mime, visibility) {
    if (!assertSafeName(storedName, visibility)) {
      return res.status(400).json({ error: 'Invalid file reference' });
    }
    const mode = resolveMode(env);
    const safeMime = mime || MIME_BY_EXT[path.extname(storedName)] || 'application/octet-stream';

    if (mode === 'pg') {
      let row;
      try {
        row = await db.q.get(
          'SELECT mime, size_bytes, data FROM file_blobs WHERE name = ? AND visibility = ?',
          storedName, visibility
        );
      } catch {
        return res.status(502).json({ error: 'Could not retrieve file. Please try again.' });
      }
      if (!row || !row.data) {
        return res.status(404).json({ error: 'File not found' });
      }
      res.set('Content-Type', row.mime || safeMime);
      res.set('Content-Length', String(row.size_bytes));
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Cache-Control', visibility === 'public' ? 'public, max-age=604800, immutable' : 'no-store');
      res.set('Content-Disposition', 'inline');
      res.end(row.data);
      return;
    }

    if (mode === 's3') {
      const { client, commands, cfg } = getS3();
      const key = objectKey(cfg.prefix, visibility, storedName);
      let out;
      try {
        out = await client.send(new commands.GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
      } catch (err) {
        if (isNotFoundError(err)) {
          return res.status(404).json({ error: 'File not found' });
        }
        return res.status(502).json({ error: 'Could not retrieve file. Please try again.' });
      }
      res.set('Content-Type', safeMime);
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Cache-Control', visibility === 'public' ? 'public, max-age=604800, immutable' : 'no-store');
      res.set('Content-Disposition', 'inline');
      try {
        await streamBodyToResponse(out.Body, res);
      } catch {
        if (!res.headersSent) res.status(502).json({ error: 'Could not stream file' });
        else res.end();
      }
      return;
    }

    ensureLocalDirs();
    const dir = visibility === 'public' ? publicDir : privateDir;
    const target = path.resolve(dir, storedName);
    if (path.dirname(target) !== path.resolve(dir)) {
      return res.status(400).json({ error: 'Invalid file reference' });
    }
    if (!fs.existsSync(target)) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.set('Content-Type', safeMime);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', visibility === 'public' ? 'public, max-age=604800, immutable' : 'no-store');
    res.set('Content-Disposition', 'inline');
    res.sendFile(target);
  }

  const sendPrivate = (res, storedName, mime) => sendStored(res, storedName, mime, 'private');
  const sendPublic = (res, storedName) => sendStored(res, storedName, MIME_BY_EXT[path.extname(storedName)], 'public');

  return { assertReady, saveFile, sendPrivate, sendPublic, resolveMode: () => resolveMode(env) };
}

const defaultUploader = createUploader();

module.exports = {
  upload,
  sniff,
  createUploader,
  readS3Config,
  readPgQuota,
  resolveMode,
  assertReady: defaultUploader.assertReady,
  saveFile: defaultUploader.saveFile,
  sendPrivate: defaultUploader.sendPrivate,
  sendPublic: defaultUploader.sendPublic,
  PUBLIC_DIR,
  PRIVATE_DIR,
  DEFAULT_PG_MAX_TOTAL_BYTES,
};
