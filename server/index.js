'use strict';
const path = require('path');
const http = require('http');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const { Server } = require('socket.io');
const cookie = require('cookie');

const lib = require('./lib');
const db = require('./db');
const { q } = db;
const { sendPublic, assertReady: assertUploadsReady } = require('./uploads');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', 1);

// Flutter's CanvasKit renderer compiles local WebAssembly modules.
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", 'https://checkout.razorpay.com', (_req) => (_req.path.startsWith('/tutehop/') ? "'wasm-unsafe-eval'" : '')],
      'worker-src': ["'self'", 'blob:'],
      'frame-src': ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      'media-src': ["'self'", 'blob:'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', 'https://api.qrserver.com'],
      // Flutter downloads fonts for symbols such as ★ and for Indian scripts with fetch, so they need connect-src too.
      'connect-src': ["'self'", 'ws:', 'wss:', 'https://fonts.gstatic.com', 'https://nominatim.openstreetmap.org', 'https://lumberjack.razorpay.com', 'https://api.razorpay.com'],
      'upgrade-insecure-requests': lib.IS_PROD ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use((_req, res, next) => { res.set('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(self), payment=(self "https://checkout.razorpay.com")'); next(); });
// Razorpay webhook needs the raw body for its signature check, so it is parsed before express.json.
app.use('/api/payments/razorpay/webhook', express.raw({ type: '*/*', limit: '200kb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Health check for the server, Redis and PostgreSQL. The host calls this every few seconds, so a healthy database
// is only re-checked every 30 minutes: querying it each time would never let the free database go to sleep and
// would use up its monthly compute hours. A failed check is repeated on every call until the database is back.
const DB_CHECK_MS = 30 * 60 * 1000;
let dbCheckedAt = 0;
app.get('/healthz', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (!require('./cache').ready()) return res.sendStatus(503);
    if (Date.now() - dbCheckedAt > DB_CHECK_MS) {
      dbCheckedAt = 0;
      await q.get('SELECT 1 AS ok');
      dbCheckedAt = Date.now();
    }
    res.json({ status: 'ok' });
  } catch {
    res.sendStatus(503);
  }
});

app.use(lib.loadUser);
app.use('/api', (req, res, next) => {
  const allowed = lib.getAllowedOrigins();
  if (!allowed.size) return next();
  const origin = req.headers.origin;
  if (origin && allowed.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With, X-Tutehop-App');
      res.set('Access-Control-Max-Age', '600');
      return res.status(204).end();
    }
  } else if (req.method === 'OPTIONS' && origin) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  next();
});
app.use('/api', rateLimit({ ...require('./cache').store('api'), windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.use('/api', (req, res, next) => (req.path === '/payments/razorpay/webhook' ? next() : lib.csrfGuard(req, res, next)));
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

app.use('/api/auth', require('./routes/auth').router);
app.use('/api', require('./routes/tutor'));
app.use('/api', require('./routes/bookings').router);
app.use('/api', require('./routes/money'));
app.use('/api', require('./routes/community'));
app.use('/api', require('./routes/tickets'));
app.use('/api', require('./routes/extras'));
app.use('/api', require('./routes/ops').router);
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (_req, _res, next) => next(lib.notFound('Unknown API route')));

// Controlled public upload delivery (works across pg, s3, and local dev modes).
app.get('/uploads/:name', (req, res, next) => {
  Promise.resolve(sendPublic(res, req.params.name)).catch(next);
});
app.use('/vendor/leaflet', express.static(path.join(__dirname, '..', 'node_modules', 'leaflet', 'dist'), { maxAge: '7d' }));

// Portals: parent and tutor open the Flutter web app, team roles open the console.
for (const role of ['parent', 'tutor']) app.get('/' + role + '/', (_req, res) => res.redirect('/tutehop/?portal=' + role));
for (const role of ['admin', 'staff', 'accounts']) app.get('/' + role + '/', (_req, res) => res.redirect('/portal.html?product=tutehop&portal=' + role));
app.use('/tutehop', express.static(path.join(__dirname, '..', 'flutter_app', 'build', 'web')));

// Public Tutehop website at the root, then the team console files (portal.html and its scripts).
const siteDir = path.join(__dirname, '..', 'tutehop-web');
app.use(['/fonts', '/img'], (_req, res, next) => { if (lib.IS_PROD) res.set('Cache-Control', 'public, max-age=86400'); next(); });
app.use(express.static(siteDir, { extensions: ['html'], cacheControl: false }));
app.use(express.static(path.join(__dirname, '..', 'eduantum-web'), { index: false, dotfiles: 'deny' }));
app.get('*', (_req, res) => res.status(404).sendFile(path.join(siteDir, '404.html')));

// Errors: friendly message for known errors, no stack traces leak to the client.
app.use((err, req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'File is too large (max 5 MB)' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

// ---------- Real-time: live tutor tracking & notifications ----------
const server = http.createServer(app);
// Live connections only from this site's own pages (blocks cross-site WebSocket hijacking).
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e4,
  allowRequest: (req, cb) => {
    const origin = req.headers.origin;
    if (!origin) return cb(null, true); // native apps / same-origin polling without Origin
    try {
      const o = new URL(origin);
      const allowed = lib.getAllowedOrigins();
      cb(null, o.host === req.headers.host || allowed.has(o.origin));
    } catch { cb(null, false); }
  } });
lib.io = io;

io.use(async (socket, next) => {
  try {
    const cookies = cookie.parse(socket.handshake.headers.cookie || '');
    const portal = socket.handshake.auth?.portal;
    const user = await lib.userFromToken(cookies[lib.cookieName(portal)]);
    if (!user || (portal && portal !== user.role)) return next(new Error('unauthorised'));
    socket.user = user;
    next();
  } catch {
    next(new Error('unauthorised'));
  }
});

io.on('connection', (socket) => {
  const u = socket.user;
  socket.join(`user:${u.id}`);
  if (u.role === 'admin' || (u.role === 'staff' && u.permissions.includes('sos'))) socket.join('responders');

  // Re-checks the account on sensitive events, so a suspended or logged-out user's open connection stops working.
  const stillValid = async () => {
    const x = await q.get('SELECT status, token_version FROM users WHERE id = ?', u.id);
    return x && x.status === 'active' && x.token_version === u.token_version;
  };
  const safe = (fn) => async (...args) => {
    try { await fn(...args); } catch (e) { console.error('[tutehop] socket error:', e.message); }
  };

  socket.on('track', safe(async (bookingId) => {
    if (!(await stillValid())) return socket.disconnect(true);
    const b = await q.get("SELECT id, parent_id FROM bookings WHERE id = ? AND status = 'accepted' AND mode = 'offline'", Number(bookingId));
    if (!b) return;
    const allowed = b.parent_id === u.id || u.role === 'admin' || (u.role === 'staff' && u.permissions.includes('sos'));
    if (allowed) socket.join(`booking:${b.id}`);
  }));
  socket.on('untrack', (bookingId) => socket.leave(`booking:${Number(bookingId)}`));

  // ---------- Video class signalling (WebRTC offer/answer/ICE relayed between the parent and tutor only) ----------
  const videoRooms = new Set();
  const canVideo = async (bookingId) => {
    if (db.getSetting('video_enabled', '1') !== '1') return null;
    const b = await q.get("SELECT id, parent_id, tutor_id FROM bookings WHERE id = ? AND mode = 'online' AND status = 'accepted'", Number(bookingId));
    return b && (b.parent_id === u.id || b.tutor_id === u.id) ? b : null;
  };
  const leaveVideo = async (bookingId) => {
    if (!videoRooms.has(bookingId)) return;
    videoRooms.delete(bookingId);
    socket.leave(`video:${bookingId}`);
    await q.run("UPDATE call_logs SET ended_at = unixepoch(), status = 'left' WHERE booking_id = ? AND caller_id = ? AND kind = 'video' AND ended_at IS NULL", bookingId, u.id);
    socket.to(`video:${bookingId}`).emit('video:peer-left');
  };

  socket.on('video:join', safe(async (bookingId) => {
    if (!(await stillValid())) return socket.disconnect(true);
    const b = await canVideo(bookingId);
    if (!b) return socket.emit('video:error', 'Not allowed to join this class');
    const room = `video:${b.id}`;
    const size = io.sockets.adapter.rooms.get(room)?.size || 0;
    if (size >= 2) return socket.emit('video:error', 'This class already has two participants');
    socket.join(room); videoRooms.add(b.id);
    await q.run("INSERT INTO call_logs(booking_id, caller_id, kind, status) VALUES (?,?,'video','joined')", b.id, u.id);
    socket.to(room).emit('video:peer-joined', { name: u.name });
    socket.emit('video:joined', { others: size });
  }));
  socket.on('video:signal', safe(async (p) => {
    if (!p || !videoRooms.has(Number(p.bookingId))) return;
    if (!(await canVideo(p.bookingId))) return leaveVideo(Number(p.bookingId)); // booking cancelled / video turned off mid-call
    const s = JSON.stringify(p.data || {});
    if (s.length > 20000) return;
    socket.to(`video:${Number(p.bookingId)}`).emit('video:signal', { data: p.data });
  }));
  socket.on('video:leave', safe(async (id) => leaveVideo(Number(id))));
  socket.on('disconnect', safe(async () => { for (const id of [...videoRooms]) await leaveVideo(id); }));

  // Tutor phone sends GPS updates. Stored and forwarded ONLY to parents of bookings with a live session.
  let last = 0;
  socket.on('location', safe(async (p) => {
    if (u.role !== 'tutor' || !p || typeof p !== 'object') return;
    const now = Date.now();
    if (now - last < 3000) return; // throttle
    last = now;
    if (!(await stillValid())) return socket.disconnect(true);
    const lat = Number(p.lat), lng = Number(p.lng), acc = Number(p.accuracy) || null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    const live = await q.all(`SELECT DISTINCT b.id FROM bookings b JOIN sessions s ON s.booking_id=b.id
      WHERE b.tutor_id=? AND b.status='accepted' AND s.status IN ('on_the_way','in_progress')`, u.id);
    if (!live.length) return;
    await q.run(`INSERT INTO tutor_locations(tutor_id,lat,lng,accuracy,updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(tutor_id) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, accuracy=excluded.accuracy, updated_at=excluded.updated_at`,
      u.id, lat, lng, acc, Math.floor(now / 1000));
    for (const b of live) io.to(`booking:${b.id}`).emit('tutor_location', { booking_id: b.id, lat, lng, accuracy: acc, at: now });
    io.to('responders').emit('live_update', { tutor_id: u.id, lat, lng });
  }));
});

const ready = db.init({ seedDemo: process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO === '1' });

const PORT = Number(process.env.PORT || 3000);
if (require.main === module) {
  try {
    assertUploadsReady();
  } catch (err) {
    console.error('[tutehop] Upload storage configuration error:', err.message);
    process.exit(1);
  }
  ready.then(async () => {
    await require('./cache').check();
    if (process.env.REDIS_URL) console.log('[tutehop] Redis PONG, shared limits ready');
    await require('./mailer').initialize();
    server.listen(PORT, () => console.log(`[tutehop] Running at http://localhost:${PORT}`));
    require('./jobs').start();
  }).catch((err) => {
    console.error('[tutehop] Failed to initialize service:', err);
    process.exit(1);
  });
}

module.exports = { app, server, ready };
