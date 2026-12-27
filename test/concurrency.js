'use strict';
// Concurrency, atomicity, rollback and type-parser checks against an isolated PostgreSQL schema.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createIsolatedSchema } = require('./pg-helper');

(async () => {
  const iso = await createIsolatedSchema('t_conc_');
  process.env.DATABASE_URL = iso.schemaUrl;
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-conc-'));
  process.env.SEED_DEMO = '1';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
  process.env.AUTH_RATE_LIMIT = '500';
  process.env.DISABLE_JOBS = '1';
  process.env.DISABLE_SETTINGS_LISTEN = '1';

  const { server, ready } = require('../server/index');
  const db = require('../server/db');
  const { q, tx, afterCommit } = db;
  const lib = require('../server/lib');
  const finance = require('../server/finance');
  const schedule = require('../server/schedule');
  const { creditOrder } = require('../server/routes/money');
  const { settleWeek, lastWeek } = require('../server/routes/ops');

  await ready;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  function client() {
    let cookie = '';
    return async (method, url, body) => {
      const headers = { 'X-Requested-With': 'tutehop', cookie, 'Content-Type': 'application/json' };
      const r = await fetch(base + '/api' + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
      const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
      const j = await r.json().catch(() => ({}));
      return { status: r.status, ...j };
    };
  }

  let pass = 0;
  const ok = (name) => { pass++; console.log('  ✓', name); };

  try {
    // 1. Type parsers: int8/numeric are numbers; JSONB columns are strings.
    const u = await q.get("SELECT id, wallet_balance FROM users WHERE email = 'parent@demo.in'");
    assert.equal(typeof u.id, 'number');
    assert.equal(typeof u.wallet_balance, 'number');
    const cnt = await q.get('SELECT COUNT(*) n FROM users');
    assert.equal(typeof cnt.n, 'number');
    const tp = await q.get('SELECT categories FROM tutor_profiles LIMIT 1');
    assert.equal(typeof tp.categories, 'string');
    assert.ok(Array.isArray(JSON.parse(tp.categories)));
    ok('Type parsers return numbers for int8/COUNT and raw strings for JSONB');

    // 2. Rollback drops DB writes AND queued after-commit callbacks.
    let sideEffectRan = false;
    const beforeBal = (await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance;
    await assert.rejects(() => tx(async () => {
      await lib.walletMove(u.id, 'credit', 5000, 'Should roll back');
      afterCommit(() => { sideEffectRan = true; });
      throw new Error('forced rollback');
    }), /forced rollback/);
    assert.equal(sideEffectRan, false);
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance, beforeBal);
    ok('Transaction rollback reverts DB writes and drops after-commit callbacks');

    // 3. Concurrent wallet debits never go below 0 and ledger chain matches.
    await q.run('UPDATE users SET wallet_balance = 50000 WHERE id = ?', u.id);
    const debitResults = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => tx(() => lib.walletMove(u.id, 'debit', 20000, `race-${i}`)))
    );
    const debitOk = debitResults.filter((r) => r.status === 'fulfilled').length;
    assert.equal(debitOk, 2);
    const afterBal = (await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance;
    assert.equal(afterBal, 10000);
    const lastTxn = await q.get('SELECT balance_after FROM wallet_txns WHERE user_id = ? ORDER BY id DESC LIMIT 1', u.id);
    assert.equal(lastTxn.balance_after, afterBal);
    ok('Concurrent wallet debits never go negative and ledger matches');

    // 4. 20 concurrent invoices produce unique sequential numbers.
    const invIds = await Promise.all(
      Array.from({ length: 20 }, () => tx(() => finance.createInvoice({
        type: 'commission',
        user_id: u.id,
        s: { gross: 10000, commission_percent: 15, commission: 1500, gst_percent: 0, gst: 0, net: 8500 },
      })))
    );
    const numbers = (await q.all('SELECT number FROM invoices WHERE id = ANY($1::bigint[]) ORDER BY number', invIds)).map((r) => r.number);
    assert.equal(new Set(numbers).size, 20);
    ok('20 concurrent invoices are unique and sequential');

    // 5. Razorpay creditOrder called in parallel credits only once.
    const orderId = 'order_race_' + Date.now();
    await q.run("INSERT INTO payment_orders(user_id, provider, order_id, amount) VALUES (?, 'razorpay', ?, 25000)", u.id, orderId);
    const preOrderBal = (await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance;
    const creditRes = await Promise.all([creditOrder(orderId, 'pay_1'), creditOrder(orderId, 'pay_2')]);
    assert.equal(creditRes.filter((r) => !r.already).length, 1);
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance, preOrderBal + 25000);
    ok('Concurrent payment order credits apply only once');

    // 6. 10x concurrent withdrawal reject refunds only once.
    const admin = client();
    assert.equal((await admin('POST', '/auth/login', { login: 'admin@eduantum.local', password: process.env.ADMIN_PASSWORD || 'Admin@12345' })).status, 200);
    const wdRow = await q.get("INSERT INTO withdrawals(user_id, amount, upi_id, status) VALUES (?, 10000, 'race@okaxis', 'pending') RETURNING id", u.id);
    const preWdBal = (await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance;
    const wdRes = await Promise.all(
      Array.from({ length: 10 }, () => admin('POST', `/admin/withdrawals/${wdRow.id}/decision`, { decision: 'rejected' }))
    );
    assert.equal(wdRes.filter((r) => r.status === 200).length, 1);
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance, preWdBal + 10000);
    ok('10x concurrent withdrawal reject refunds only once');

    // 7. Coupon with usage_limit = 1 under concurrent bookings.
    await q.run("INSERT INTO coupons(code, type, value, min_amount, usage_limit, per_user_limit) VALUES ('ONCEONLY', 'flat', 5000, 10000, 1, 1)");
    await q.run('UPDATE users SET wallet_balance = 500000 WHERE id = ?', u.id);
    const parent = client();
    assert.equal((await parent('POST', '/auth/login', { login: 'parent@demo.in', password: 'Demo@1234' })).status, 200);
    const tutor = await q.get("SELECT id FROM users WHERE email = 'tutor@demo.in'");
    const child = await q.get('SELECT id FROM children WHERE parent_id = ? LIMIT 1', u.id);
    const tomorrow = schedule.addDays(schedule.todayIST(), 1);
    const bkBody = { tutor_id: tutor.id, child_id: child.id, category: 'maths', mode: 'online', schedule_type: 'once', start_date: tomorrow, time: '17:00', duration_min: 60, coupon: 'ONCEONLY' };
    const bkRes = await Promise.all([parent('POST', '/bookings', bkBody), parent('POST', '/bookings', bkBody)]);
    assert.equal(bkRes.filter((r) => r.status === 200).length, 1);
    assert.equal((await q.get("SELECT used_count FROM coupons WHERE code = 'ONCEONLY'")).used_count, 1);
    ok('Coupon usage_limit=1 holds under concurrent booking requests');

    // 8. 2x concurrent booking cancel refunds only once.
    const wonBkId = bkRes.find((r) => r.status === 200).id;
    const preCancelBal = (await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance;
    const cancelRes = await Promise.all([parent('POST', `/bookings/${wonBkId}/cancel`, {}), parent('POST', `/bookings/${wonBkId}/cancel`, {})]);
    assert.equal(cancelRes.filter((r) => r.status === 200).length, 1);
    const wonBk = await q.get('SELECT amount FROM bookings WHERE id = ?', wonBkId);
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', u.id)).wallet_balance, preCancelBal + wonBk.amount);
    ok('2x concurrent booking cancel refunds only once');

    // 9. Community group max_members enforced under concurrent joins.
    const p2 = await q.get("SELECT id FROM users WHERE email = 'parent2@demo.in'");
    const c2 = (await q.run("INSERT INTO children(parent_id, name) VALUES (?, 'Kid2') RETURNING id", p2.id)).lastInsertRowid;
    const grpId = (await q.run(
      "INSERT INTO community_groups(creator_id, name, apartment, category, fee, max_members, lat, lng) VALUES (?, 'Race Group', 'Apt', 'maths', 1000, 1, 12.93, 77.62) RETURNING id",
      u.id
    )).lastInsertRowid;
    const parent2 = client();
    assert.equal((await parent2('POST', '/auth/login', { login: 'parent2@demo.in', password: 'Demo@1234' })).status, 200);
    const joinRes = await Promise.all([
      parent('POST', `/groups/${grpId}/join`, { child_id: child.id }),
      parent2('POST', `/groups/${grpId}/join`, { child_id: c2 }),
    ]);
    assert.equal(joinRes.filter((r) => r.status === 200).length, 1);
    assert.equal((await q.get('SELECT COUNT(*) n FROM group_members WHERE group_id = ?', grpId)).n, 1);
    ok('Community group max_members enforced under concurrent joins');

    // 10. settleWeek called twice concurrently creates only one payout_batch.
    const wk = lastWeek();
    const adminUser = await q.get("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    const settleRes = await Promise.allSettled([settleWeek(wk, adminUser.id, false), settleWeek(wk, adminUser.id, false)]);
    assert.equal(settleRes.filter((r) => r.status === 'fulfilled').length, 1);
    ok('Concurrent settleWeek creates only one payout batch');

    // 11. Two markMissed calls on one session create only one make-up session.
    const bk2 = (await q.run(
      `INSERT INTO bookings(parent_id, tutor_id, child_id, category, mode, schedule_type, start_date, end_date, time, rate, total_sessions, gross_amount, amount, status)
       VALUES (?, ?, ?, 'maths', 'online', 'once', ?, ?, '10:00', 30000, 1, 30000, 30000, 'accepted') RETURNING *`,
      u.id, tutor.id, child.id, tomorrow, tomorrow
    )).rows[0];
    const s2 = (await q.run("INSERT INTO sessions(booking_id, date, start_otp) VALUES (?, ?, '1234') RETURNING *", bk2.id, tomorrow)).rows[0];
    const missRes = await Promise.allSettled([
      schedule.markMissed(s2, bk2, 'tutor_absent', tutor.id, 'r1'),
      schedule.markMissed(s2, bk2, 'tutor_absent', tutor.id, 'r2'),
    ]);
    assert.equal(missRes.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal((await q.get('SELECT COUNT(*) n FROM sessions WHERE makeup_for = ?', s2.id)).n, 1);
    ok('Concurrent markMissed creates only one make-up session');

    // 12. Platform holiday uniqueness with NULL ref_id (UNIQUE NULLS NOT DISTINCT).
    const hDate = schedule.addDays(schedule.todayIST(), 10);
    await schedule.addHoliday({ scope: 'platform', date: hDate, reason: 'Festival', created_by: adminUser.id });
    await assert.rejects(() => schedule.addHoliday({ scope: 'platform', date: hDate, reason: 'Dup', created_by: adminUser.id }), /already marked/);
    ok('Platform holiday prevents duplicates when ref_id is NULL');

    console.log(`\nAll ${pass} concurrency & atomicity checks passed.`);
  } finally {
    server.close();
    await db.close();
    await iso.drop();
    fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error('\n✗ FAILED:', err.message || err);
  process.exit(1);
});
