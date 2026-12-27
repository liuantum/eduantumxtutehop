'use strict';
// Wallet, manual QR payments, withdrawals, coupons check, referrals, ads.
const express = require('express');
const crypto = require('crypto');
const { q, tx, getSetting, getSecret, flag } = require('../db');
const { createRouter, v, bad, notFound, requireAuth, requireVerified, audit, walletMove, evaluateCoupon, IS_PROD } = require('../lib');
const { upload, saveFile } = require('../uploads');

const r = createRouter();

r.get('/wallet', requireAuth('parent', 'tutor'), async (req, res) => {
  const u = await q.get('SELECT wallet_balance FROM users WHERE id = ?', req.user.id);
  res.json({
    balance: u.wallet_balance,
    txns: await q.all('SELECT * FROM wallet_txns WHERE user_id = ? ORDER BY id DESC LIMIT 100', req.user.id),
    manual: await q.all('SELECT id, amount, utr, status, note, created_at FROM manual_payments WHERE user_id = ? ORDER BY id DESC LIMIT 20', req.user.id),
    withdrawals: await q.all('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT 20', req.user.id),
    upi_id: getSetting('admin_upi_id', ''),
    upi_name: getSetting('admin_upi_name', 'Eduantum'),
    qr_image: getSetting('admin_qr_image', ''),
    gateway_enabled: gatewayOn(),
    razorpay_key_id: gatewayOn() ? getSetting('razorpay_key_id', '') : '',
    demo_enabled: demoOn(),
  });
});

// ---------- Online payments (Razorpay) ----------
// Switched OFF by default. The admin turns it on in Config once a Razorpay account is ready.
const gatewayOn = () => flag('payment_gateway_enabled') && !!getSetting('razorpay_key_id', '') && !!getSecret('razorpay_key_secret');
// Demo top-up (instant credit) exists only for testing and is never available in production.
const demoOn = () => flag('demo_payments_enabled') && !(IS_PROD && process.env.ALLOW_DEMO_PAYMENTS !== '1');

r.post('/wallet/topup', requireAuth('parent', 'tutor'), async (req, res) => {
  if (!demoOn()) throw bad('Online payments are not enabled yet. Please use the UPI QR payment.');
  const amount = v.rupees(req.body.amount, 'Amount', { min: 10, max: 50000 });
  const bal = await tx(() => walletMove(req.user.id, 'credit', amount, 'Wallet top-up (demo payment)', 'demo:' + crypto.randomBytes(6).toString('hex')));
  await audit(req, 'wallet_topup_demo', `user:${req.user.id}`, { amount });
  res.json({ balance: bal });
});

function rzpAuth() {
  return 'Basic ' + Buffer.from(`${getSetting('razorpay_key_id', '')}:${getSecret('razorpay_key_secret')}`).toString('base64');
}

// Calls the Razorpay API. Throws on network errors, timeouts and error responses.
async function rzp(path, body) {
  const resp = await fetch('https://api.razorpay.com/v1' + path, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(12000),
    headers: { Authorization: rzpAuth(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await resp.json().catch(() => ({}));
  if (!resp.ok) throw Object.assign(new Error(`Razorpay HTTP ${resp.status}: ${j?.error?.description || 'unknown error'}`), { rzpStatus: resp.status });
  return j;
}

// Makes sure the money for one payment is really captured (authorised payments are refunded by Razorpay if they are
// never captured), then credits the wallet once. Returns true when the wallet has the money.
async function confirmPayment(orderId, paymentId) {
  const o = await q.get('SELECT amount, status FROM payment_orders WHERE order_id = ?', orderId);
  if (!o) return false;
  if (o.status === 'paid') return true;
  const path = '/payments/' + encodeURIComponent(paymentId);
  let p = await rzp(path);
  if (p.order_id !== orderId || Number(p.amount) !== o.amount || p.currency !== 'INR') return false;
  if (p.status === 'authorized') {
    // A capture can fail because Razorpay captured the payment itself in the meantime, so look at it again.
    p = await rzp(path + '/capture', { amount: o.amount, currency: 'INR' }).catch(() => rzp(path));
  }
  if (p.status !== 'captured') return false;
  await creditOrder(orderId, paymentId);
  return true;
}

// Daily job: looks up recent unpaid orders at Razorpay and credits the ones that were paid after all.
async function reconcileOrders() {
  if (!gatewayOn()) return;
  let failed = 0;
  for (const o of await q.all("SELECT order_id FROM payment_orders WHERE status = 'created' AND created_at > unixepoch() - 4 * 86400 ORDER BY id LIMIT 200")) {
    try {
      const { items = [] } = await rzp(`/orders/${encodeURIComponent(o.order_id)}/payments`);
      const paid = items.find((p) => ['captured', 'authorized'].includes(p.status));
      if (paid && await confirmPayment(o.order_id, paid.id)) console.log(`[tutehop] late online payment credited for order ${o.order_id}`);
    } catch (e) {
      // Razorpay doesn't know the order, e.g. it was made with test keys before going live. Trying again won't help.
      if ([400, 404].includes(e.rzpStatus)) continue;
      failed++;
      console.error('[tutehop] payment check failed:', o.order_id, e.message);
    }
  }
  if (failed) throw new Error(`${failed} orders could not be checked`);
}

async function creditOrder(orderId, paymentId) {
  return tx(async () => {
    const o = await q.get('SELECT * FROM payment_orders WHERE order_id = ? FOR UPDATE', orderId);
    if (!o) throw bad('Unknown order');
    if (o.status === 'paid') return { already: true, user_id: o.user_id };
    await q.run("UPDATE payment_orders SET status='paid', payment_id=? WHERE id=?", paymentId, o.id);
    await walletMove(o.user_id, 'credit', o.amount, 'Wallet top-up (online payment)', `rzp:${paymentId}`);
    return { user_id: o.user_id, amount: o.amount };
  });
}

r.post('/wallet/order', requireAuth('parent', 'tutor'), async (req, res) => {
  if (!gatewayOn()) throw bad('Online payments are not enabled yet. Please use the UPI QR payment.');
  const amount = v.rupees(req.body.amount, 'Amount', { min: 10, max: 100000 });
  let j;
  try {
    j = await rzp('/orders', { amount, currency: 'INR', receipt: `w${req.user.id}-${Date.now()}`, notes: { user_id: String(req.user.id) } });
  } catch (e) {
    console.error('[tutehop] could not create payment order:', e.message);
    throw bad('Payment gateway error. Please try again.');
  }
  await q.run('INSERT INTO payment_orders(user_id, provider, order_id, amount) VALUES (?,?,?,?)', req.user.id, 'razorpay', j.id, amount);
  res.json({ key_id: getSetting('razorpay_key_id', ''), order_id: j.id, amount, name: req.user.name, email: req.user.email, phone: req.user.phone });
});

// Browser confirms the payment; we verify Razorpay's HMAC signature before crediting.
r.post('/wallet/order/verify', requireAuth('parent', 'tutor'), async (req, res) => {
  const orderId = v.str(req.body.razorpay_order_id, 'Order', { max: 60 }), paymentId = v.str(req.body.razorpay_payment_id, 'Payment', { max: 60 });
  const sig = v.str(req.body.razorpay_signature, 'Signature', { max: 200 });
  // Never verify with an empty key (it would let anyone compute a valid signature).
  if (!getSecret('razorpay_key_secret')) throw bad('Online payments are not enabled');
  const expected = crypto.createHmac('sha256', getSecret('razorpay_key_secret')).update(`${orderId}|${paymentId}`).digest('hex');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) throw bad('Payment could not be verified');
  const o = await q.get('SELECT user_id FROM payment_orders WHERE order_id = ?', orderId);
  if (!o || o.user_id !== req.user.id) throw bad('Unknown order');
  // If Razorpay can't be reached or has not captured the money yet, the webhook or the daily check credits it later.
  const credited = await confirmPayment(orderId, paymentId).catch((e) => { console.error('[tutehop] payment confirmation:', e.message); return false; });
  await audit(req, 'wallet_topup_online', `user:${req.user.id}`, { orderId, credited });
  res.json({ ok: true, pending: !credited, balance: (await q.get('SELECT wallet_balance FROM users WHERE id = ?', req.user.id)).wallet_balance });
});

// Server-to-server webhook (backup in case the browser closes before verify). Raw body is required for the signature.
r.post('/payments/razorpay/webhook', express.raw({ type: '*/*', limit: '200kb' }), async (req, res) => {
  const secret = getSecret('razorpay_webhook_secret');
  const sig = String(req.get('X-Razorpay-Signature') || '');
  const expected = secret ? crypto.createHmac('sha256', secret).update(req.body).digest('hex') : '';
  if (!secret || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return res.status(400).json({ error: 'bad signature' });
  let ev;
  try { ev = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).json({ error: 'bad body' }); }
  if (ev.event === 'payment.captured' || ev.event === 'order.paid') {
    const p = ev.payload?.payment?.entity;
    const o = p?.order_id && await q.get('SELECT amount FROM payment_orders WHERE order_id = ?', p.order_id);
    // Credit only the amount we created the order for, and only when Razorpay reports that exact amount in INR.
    if (o && Number(p.amount) === o.amount && (p.currency || 'INR') === 'INR') await creditOrder(p.order_id, String(p.id).slice(0, 60));
  }
  // Not captured yet (the Razorpay account uses manual capture): capture it now. An error makes Razorpay send the event again.
  if (ev.event === 'payment.authorized') {
    const p = ev.payload?.payment?.entity;
    if (p?.order_id && p.id && gatewayOn()) await confirmPayment(String(p.order_id), String(p.id));
  }
  res.json({ ok: true });
});

// Manual payment: user pays the admin UPI QR, then submits UTR / reference number + screenshot for verification.
r.post('/wallet/manual', requireAuth('parent', 'tutor'), upload.single('proof'), async (req, res) => {
  const amount = v.rupees(req.body.amount, 'Amount', { min: 10, max: 100000 });
  const utr = v.str(req.body.utr, 'UTR / Transaction ID', { min: 6, max: 40 }).toUpperCase();
  if (!/^[A-Z0-9]+$/.test(utr)) throw bad('UTR should contain only letters and numbers');
  if (await q.get('SELECT 1 FROM manual_payments WHERE utr = ?', utr)) throw bad('This transaction ID was already submitted');
  const proof = req.file ? (await saveFile(req.file, { visibility: 'private', imagesOnly: true })).stored_name : null;
  try {
    await q.run('INSERT INTO manual_payments(user_id, amount, utr, proof_name) VALUES (?,?,?,?)', req.user.id, amount, utr, proof);
  } catch (e) {
    if (e.code === '23505') throw bad('This transaction ID was already submitted');
    throw e;
  }
  await audit(req, 'manual_payment_submit', `user:${req.user.id}`, { amount, utr });
  res.json({ ok: true });
});

r.post('/wallet/withdraw', requireAuth('tutor', 'parent'), requireVerified, async (req, res) => {
  const amount = v.rupees(req.body.amount, 'Amount', { min: 100, max: 200000 });
  const upi = v.str(req.body.upi_id, 'UPI ID', { max: 60 });
  if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) throw bad('Enter a valid UPI ID (e.g. name@okbank)');
  await tx(async () => {
    const u = await q.get('SELECT wallet_balance FROM users WHERE id = ? FOR UPDATE', req.user.id);
    // Reward money (referral / welcome bonus from the last 90 days) can be spent on classes but not withdrawn.
    const bonus = (await q.get(`SELECT COALESCE(SUM(amount),0) n FROM wallet_txns WHERE user_id = ? AND type = 'credit'
      AND reason IN ('Referral reward','Referral joining reward','Welcome bonus') AND created_at > unixepoch() - 90 * 86400`, req.user.id)).n;
    const withdrawable = Math.max(0, u.wallet_balance - bonus);
    if (amount > withdrawable) throw bad(`You can withdraw up to ₹${(withdrawable / 100).toFixed(2)}. Reward money can be used for classes but not withdrawn.`);
    await walletMove(req.user.id, 'debit', amount, 'Withdrawal request (on hold)', 'withdrawal');
    await q.run('INSERT INTO withdrawals(user_id, amount, upi_id) VALUES (?,?,?)', req.user.id, amount, upi);
  });
  await audit(req, 'withdraw_request', `user:${req.user.id}`, { amount });
  res.json({ ok: true });
});

r.post('/coupons/check', requireAuth('parent'), async (req, res) => {
  const amount = v.rupees(req.body.amount, 'Amount');
  const { coupon, discount } = await evaluateCoupon(v.str(req.body.code, 'Coupon', { max: 30 }), req.user.id, amount);
  res.json({ code: coupon.code, discount });
});
r.get('/coupons/available', requireAuth('parent'), async (_req, res) => {
  res.json({ items: await q.all(`SELECT code, type, value, max_discount, min_amount, expires_at FROM coupons
    WHERE active = 1 AND (expires_at IS NULL OR expires_at >= to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')) AND (usage_limit IS NULL OR used_count < usage_limit)`) });
});

r.get('/referrals', requireAuth('parent', 'tutor'), async (req, res) => {
  const people = (await q.all('SELECT name, role, referral_rewarded, created_at FROM users WHERE referred_by = ? ORDER BY id DESC', req.user.id))
    .map((p) => ({ ...p, name: p.name.split(' ')[0] }));
  const earned = (await q.get("SELECT COALESCE(SUM(amount),0) s FROM wallet_txns WHERE user_id = ? AND reason = 'Referral reward'", req.user.id)).s;
  res.json({ code: req.user.referral_code, people, earned,
    bonus_referrer: Number(getSetting('referral_bonus_referrer', '10000')), bonus_referee: Number(getSetting('referral_bonus_referee', '5000')) });
});

// ---------- Advertisements ----------
r.get('/ads', async (req, res) => {
  const placement = ['home', 'search', 'community', 'dashboard'].includes(req.query.placement) ? req.query.placement : 'home';
  const now = Math.floor(Date.now() / 1000);
  await q.run("UPDATE ads SET status='expired' WHERE status='active' AND ends_at < ?", now);
  const ads = await q.all("SELECT id, title, body, image_url, link FROM ads WHERE status='active' AND placement=? ORDER BY RANDOM() LIMIT 2", placement);
  for (const a of ads) await q.run('UPDATE ads SET impressions = impressions + 1 WHERE id = ?', a.id);
  res.json({ items: ads.map((a) => ({ ...a, link: a.link ? `/api/ads/${a.id}/click` : null })) });
});

r.get('/ads/:id/click', async (req, res) => {
  const a = await q.get("SELECT id, link FROM ads WHERE id = ? AND status='active'", Number(req.params.id));
  if (!a || !a.link) throw notFound();
  await q.run('UPDATE ads SET clicks = clicks + 1 WHERE id = ?', a.id);
  res.redirect(302, a.link);
});

r.get('/ads/pricing', requireAuth(), (_req, res) => res.json({ prices: adPrices() }));
function adPrices() {
  return { home: Number(getSetting('ad_price_home', '20000')), search: Number(getSetting('ad_price_search', '15000')),
    community: Number(getSetting('ad_price_community', '10000')), dashboard: Number(getSetting('ad_price_dashboard', '10000')) };
}

r.get('/my-ads', requireAuth('parent', 'tutor'), async (req, res) => {
  res.json({ items: await q.all('SELECT * FROM ads WHERE advertiser_id = ? ORDER BY id DESC', req.user.id), prices: adPrices() });
});

// Anyone can buy an ad slot from their wallet. Admin reviews it before it goes live; rejected ads are refunded.
r.post('/my-ads', requireAuth('parent', 'tutor'), upload.single('image'), async (req, res) => {
  const b = req.body;
  const placement = v.oneOf(b.placement, 'Placement', ['home', 'search', 'community', 'dashboard']);
  const days = v.int(b.days, 'Days', { min: 1, max: 90 });
  const price = adPrices()[placement] * days;
  const image = req.file ? '/uploads/' + (await saveFile(req.file, { visibility: 'public', imagesOnly: true })).stored_name : null;
  const id = await tx(async () => {
    const info = await q.run('INSERT INTO ads(advertiser_id,title,body,image_url,link,placement,days,price) VALUES (?,?,?,?,?,?,?,?) RETURNING id',
      req.user.id, v.str(b.title, 'Title', { max: 80 }), v.str(b.body, 'Description', { max: 300, optional: true }), image,
      v.url(b.link, 'Link', { optional: true }), placement, days, price);
    const id = Number(info.lastInsertRowid);
    await walletMove(req.user.id, 'debit', price, `Advertisement #${id} (${days} days, ${placement})`, `ad:${id}`);
    return id;
  });
  await audit(req, 'ad_create', `ad:${id}`);
  res.json({ id });
});

module.exports = r;
module.exports.creditOrder = creditOrder;
module.exports.reconcileOrders = reconcileOrders;
