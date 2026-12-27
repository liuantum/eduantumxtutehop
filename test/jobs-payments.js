'use strict';
// Scheduled jobs and the Razorpay payment flow, with Razorpay's API replaced by a small fake.
for (const key of ['DATABASE_URL', 'REDIS_URL', 'RENDER']) delete process.env[key];
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const os = require('node:os'), path = require('node:path'), fs = require('node:fs');
const { createIsolatedSchema } = require('./pg-helper');

(async () => {
  const iso = await createIsolatedSchema('t_jobs_');
  Object.assign(process.env, { DATABASE_URL: iso.schemaUrl, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-')),
    SEED_DEMO: '1', JWT_SECRET: 'test-secret-test-secret-test-secret', DISABLE_JOBS: '1', DISABLE_SETTINGS_LISTEN: '1' });
  const { server, ready } = require('../server/index.js');
  const db = require('../server/db');
  const jobs = require('../server/jobs');
  const schedule = require('../server/schedule');
  const { q } = db;
  const t = (name) => console.log('  ✓', name);
  const realFetch = globalThis.fetch;
  try {
    await ready;
    await new Promise((resolve) => server.listen(0, resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    let cookie = '';
    const api = async (method, url, body) => {
      const r = await realFetch(base + '/api' + url, { method, headers: { 'X-Requested-With': 'tutehop', 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body) });
      if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
      return { status: r.status, ...(await r.json()) };
    };

    // ---------- Payments ----------
    const orders = {}, payments = {};
    let down = false, captures = 0;
    globalThis.fetch = async (url, opts) => {
      const u = new URL(url);
      assert.equal(u.host, 'api.razorpay.com');
      assert.equal(opts.headers.Authorization, 'Basic ' + Buffer.from('rzp_test_key:key-secret').toString('base64'));
      if (down) throw new TypeError('fetch failed');
      const answer = (j, status = 200) => new Response(JSON.stringify(j), { status });
      const [, , kind, id, action] = u.pathname.split('/');
      const body = opts.body && JSON.parse(opts.body);
      if (kind === 'orders' && !id) { const o = { id: 'order_' + (Object.keys(orders).length + 1), ...body }; orders[o.id] = o; return answer(o); }
      if (kind === 'orders' && action === 'payments') return answer({ items: Object.values(payments).filter((p) => p.order_id === id) });
      if (kind === 'payments' && action === 'capture') { captures++; assert.equal(body.amount, payments[id].amount); payments[id].status = 'captured'; return answer(payments[id]); }
      if (kind === 'payments' && payments[id]) return answer(payments[id]);
      return answer({ error: { description: 'not found' } }, 404);
    };
    const pay = (order, status, extra = {}) => { const id = 'pay_' + (Object.keys(payments).length + 1); payments[id] = { id, order_id: order.order_id, amount: order.amount, currency: 'INR', status, ...extra }; return id; };
    const verify = (order, payment) => api('POST', '/wallet/order/verify', { razorpay_order_id: order.order_id, razorpay_payment_id: payment,
      razorpay_signature: crypto.createHmac('sha256', 'key-secret').update(`${order.order_id}|${payment}`).digest('hex') });
    const webhook = (event, payment) => {
      const body = JSON.stringify({ event, payload: { payment: { entity: payment } } });
      return realFetch(base + '/api/payments/razorpay/webhook', { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': crypto.createHmac('sha256', 'hook-secret').update(body).digest('hex') } });
    };

    await api('POST', '/auth/login', { login: 'parent@demo.in', password: 'Demo@1234' });
    const balance = async () => (await api('GET', '/wallet')).balance;
    assert.equal((await api('POST', '/wallet/order', { amount: 100 })).status, 400);
    await db.setSetting('payment_gateway_enabled', '1');
    await db.setSetting('razorpay_key_id', 'rzp_test_key');
    assert.equal((await api('GET', '/config')).online_payments, false);
    await db.setSecret('razorpay_key_secret', 'key-secret');
    await db.setSecret('razorpay_webhook_secret', 'hook-secret');
    assert.equal((await api('GET', '/config')).online_payments, true);
    t('Online payment is offered only when both Razorpay keys are saved');

    let start = await balance();
    let order = await api('POST', '/wallet/order', { amount: 250 });
    assert.equal(order.amount, 25000);
    let id = pay(order, 'captured');
    assert.equal((await verify(order, id)).pending, false);
    await verify(order, id);
    assert.equal((await webhook('payment.captured', payments[id])).status, 200);
    assert.equal(await balance(), start + 25000);
    t('A captured payment credits the wallet once, even when it is confirmed three times');

    order = await api('POST', '/wallet/order', { amount: 100 });
    id = pay(order, 'authorized');
    assert.equal((await verify(order, id)).pending, false);
    assert.equal(captures, 1);
    assert.equal(await balance(), start += 35000);
    t('An authorised payment is captured before the wallet is credited');

    order = await api('POST', '/wallet/order', { amount: 100 });
    assert.equal((await verify(order, pay(order, 'captured', { amount: 100 }))).pending, true);
    order = await api('POST', '/wallet/order', { amount: 100 });
    assert.equal((await verify(order, pay(order, 'failed'))).pending, true);
    assert.equal((await api('POST', '/wallet/order/verify', { razorpay_order_id: order.order_id, razorpay_payment_id: 'pay_1', razorpay_signature: 'f'.repeat(64) })).status, 400);
    assert.equal(await balance(), start);
    t('Wrong amounts, failed payments and forged signatures are never credited');

    order = await api('POST', '/wallet/order', { amount: 100 });
    id = pay(order, 'authorized');
    down = true;
    assert.equal((await webhook('payment.authorized', payments[id])).status, 500);
    assert.equal((await verify(order, id)).pending, true);
    assert.equal((await api('POST', '/wallet/order', { amount: 100 })).status, 400);
    down = false;
    assert.equal((await webhook('payment.authorized', payments[id])).status, 200);
    assert.equal(await balance(), start += 10000);
    t('When Razorpay is unreachable the payment stays pending and the next webhook credits it');

    order = await api('POST', '/wallet/order', { amount: 100 });
    pay(order, 'captured');

    // ---------- Jobs ----------
    const today = schedule.todayIST(), yesterday = schedule.addDays(today, -1);
    const parent = await q.get("SELECT id FROM users WHERE email = 'parent@demo.in'"), tutor = await q.get("SELECT id FROM users WHERE email = 'tutor@demo.in'");
    const child = await q.get('SELECT id FROM children WHERE parent_id = ? LIMIT 1', parent.id);
    const b = await q.get(`INSERT INTO bookings(parent_id,tutor_id,child_id,category,mode,schedule_type,start_date,end_date,days,time,duration_min,rate,total_sessions,gross_amount,discount,amount,status)
      VALUES (?,?,?,'maths','online','once',?,?,'[]','17:00',60,40000,1,40000,0,40000,'accepted') RETURNING id`, parent.id, tutor.id, child.id, yesterday, yesterday);
    await q.run("INSERT INTO sessions(booking_id, date, start_otp) VALUES (?,?,'1234')", b.id, yesterday);
    down = true;
    assert.equal(await jobs.tick(), false);
    down = false;
    assert.equal(await jobs.tick(), true);
    assert.equal(await balance(), start += 10000);
    t('The daily job credits a payment nobody confirmed, and runs again after a failure');
    const sessions = await q.all('SELECT status, date FROM sessions WHERE booking_id = ? ORDER BY id', b.id);
    assert.deepEqual(sessions.map((s) => s.status), ['missed', 'scheduled']);
    assert.ok(sessions[1].date > today);
    await jobs.tick();
    assert.equal((await q.get('SELECT COUNT(*) n FROM sessions WHERE booking_id = ?', b.id)).n, 2);
    const runs = Object.fromEntries((await q.all('SELECT name, last_key FROM job_runs')).map((r) => [r.name, r.last_key]));
    assert.deepEqual(runs, { auto_mark_missed: today, reconcile_payments: today, weekly_payouts: require('../server/routes/ops').weekOf(today) });
    t('A class nobody marked gets one make-up class; the weekly job runs on the first day the server is awake');

    // ---------- Cancelling while a class is under way ----------
    const live = await q.get("UPDATE sessions SET status = 'in_progress', date = ? WHERE booking_id = ? AND status = 'scheduled' RETURNING id", today, b.id);
    const cancelled = await api('POST', `/bookings/${b.id}/cancel`);
    assert.equal(cancelled.refund, 0);
    await api('POST', '/auth/login', { login: 'tutor@demo.in', password: 'Demo@1234' });
    const done = await api('POST', `/sessions/${live.id}/complete`);
    assert.equal(done.status, 200); assert.ok(done.payout > 0);
    assert.equal((await q.get('SELECT status FROM bookings WHERE id = ?', b.id)).status, 'completed');
    t('A tutor can finish and be paid for a class that was running when the booking was cancelled');
    console.log('Jobs and payment tests passed.');
  } finally {
    globalThis.fetch = realFetch;
    server.close();
    await db.close();
    await iso.drop();
    fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
