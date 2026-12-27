'use strict';
// Drives the real parent and tutor web app and the admin console in a browser, against a real server and database:
// a new tutor gets verified, a parent pays online and books a home class, and the tutor teaches it and is paid.
// The app is a canvas, so the test uses its accessibility tree. Address search and Razorpay Checkout are replaced by fakes.
// Needs the unpacked app in flutter_app/build/web and TEST_DATABASE_URL. SHOTS=<folder> saves screenshots.
for (const key of ['DATABASE_URL', 'REDIS_URL', 'RENDER']) delete process.env[key];
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const os = require('node:os'), path = require('node:path'), fs = require('node:fs');
const { chromium } = require('playwright');
const { createIsolatedSchema } = require('./pg-helper');

const PLACE = { lat: '12.9352', lon: '77.6245', display_name: 'Koramangala, Bengaluru, Karnataka, 560034, India' };
const CHECKOUT = `window.Razorpay = class {
  constructor(options) { this.options = options; }
  open() { fetch('/fake-razorpay-pay', { method: 'POST', body: this.options.order_id }).then((r) => r.json()).then((r) => this.options.handler(r)); }
};`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const iso = await createIsolatedSchema('t_app_');
  Object.assign(process.env, { DATABASE_URL: iso.schemaUrl, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'tutehop-')), SEED_DEMO: '1',
    AUTH_RATE_LIMIT: '200', JWT_SECRET: 'test-secret-test-secret-test-secret', DISABLE_JOBS: '1', DISABLE_SETTINGS_LISTEN: '1' });
  const { server, ready } = require('../server/index.js');
  const db = require('../server/db');
  const { q } = db;
  const { todayIST } = require('../server/schedule');
  const realFetch = globalThis.fetch;
  const t = (name) => console.log('  ✓', name);
  let browser, current;
  try {
    await ready;
    await q.run('DELETE FROM holidays'); // the class below must stay on today's date
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;

    // Razorpay's API as the server sees it: every payment made in the fake checkout is captured.
    const orders = {};
    globalThis.fetch = async (url, opts) => {
      const parts = new URL(url).pathname.split('/');
      if (parts[2] === 'orders') { const o = { id: 'order_' + (Object.keys(orders).length + 1), ...JSON.parse(opts.body) }; orders[o.id] = o; return Response.json(o); }
      const orderId = parts[3].replace('pay_', '');
      return Response.json({ id: parts[3], order_id: orderId, amount: orders[orderId].amount, currency: 'INR', status: 'captured' });
    };

    browser = await chromium.launch();
    const open = async (url) => {
      const context = await browser.newContext({ viewport: { width: 420, height: 900 }, timezoneId: 'Asia/Kolkata' });
      await context.route('https://nominatim.openstreetmap.org/**', (r) => r.fulfill({ json: [PLACE], headers: { 'Access-Control-Allow-Origin': '*' } }));
      await context.route('https://checkout.razorpay.com/v1/checkout.js', (r) => r.fulfill({ contentType: 'text/javascript', body: CHECKOUT }));
      await context.route('**/fake-razorpay-pay', (r) => {
        const order = r.request().postData(), payment = 'pay_' + order;
        return r.fulfill({ json: { razorpay_order_id: order, razorpay_payment_id: payment,
          razorpay_signature: crypto.createHmac('sha256', 'key-secret').update(`${order}|${payment}`).digest('hex') } });
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      current = page;
      page.on('pageerror', (e) => console.error('page error:', e.message));
      await page.goto(base + url);
      return page;
    };
    let shots = 0;
    const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${String(++shots).padStart(2, '0')}-${name}.png`) }); };
    // A Flutter page and the actions a person takes on it.
    const app = async (role) => {
      const page = await open(`/${role}/`);
      await page.waitForSelector('flt-semantics-placeholder', { state: 'attached', timeout: 60000 });
      await page.evaluate(() => document.querySelector('flt-semantics-placeholder').click());
      const loc = (name, kind = 'button') => page.getByRole(kind, { name }).last();
      return {
        page,
        tap: async (name, kind) => { current = page; await loc(name, kind).click(); },
        type: async (label, text) => {
          const box = loc(label, 'textbox');
          await box.click();
          await page.waitForTimeout(150); // Flutter attaches its text input after the tap
          await page.keyboard.press('ControlOrMeta+a');
          await page.keyboard.type(text);
          await page.waitForTimeout(50);
        },
        see: async (text) => { current = page; await page.getByText(text).or(page.getByLabel(text)).first().waitFor({ state: 'attached' }); },
        // Flutter only lists what is on or near the screen, so go down until the button is there.
        scrollTo: async (name) => {
          await page.mouse.move(210, 450);
          for (let i = 0; i < 20 && !(await loc(name).count()); i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(150); }
          await page.waitForTimeout(300);
        },
        shot: (name) => shot(page, name),
      };
    };
    const login = async (role, email) => {
      const a = await app(role);
      await a.type('Email or phone', email);
      await a.type('Password', 'Demo@1234');
      await a.tap('Sign in');
      await a.see(/^Hi, /);
      return a;
    };

    // ---------- Admin switches on online payments ----------
    const admin = await open('/admin/');
    await admin.fill('#login', 'admin@eduantum.local');
    await admin.fill('#password', 'Admin@12345');
    await admin.click('#submit-btn');
    await admin.getByRole('button', { name: 'Settings' }).click();
    await admin.fill('[name=razorpay_key_id]', 'rzp_test_key');
    await admin.fill('[name=razorpay_key_secret]', 'key-secret');
    await admin.check('[name=payment_gateway_enabled]');
    await admin.getByRole('button', { name: 'Save Payments' }).click();
    await admin.getByText('Settings saved').waitFor();
    await shot(admin, 'admin-settings');
    assert.equal(db.getSecret('razorpay_key_secret'), 'key-secret');
    t('Admin saves the Razorpay keys and switches on online payment');

    // ---------- A new tutor signs up and is verified ----------
    const nt = await app('tutor');
    await nt.tap('Create account');
    await nt.type('Full name', 'Asha Rao');
    await nt.type('Email', 'asha@test.in');
    await nt.type('10-digit mobile number', '9123456701');
    await nt.type('Password', 'Passw0rd!');
    await nt.tap('Create account');
    await nt.see(/^Hi, /);
    await nt.tap('Open');
    await nt.type('Fee per hour (₹)', '400');
    await nt.tap('Set teaching location');
    await nt.type('Area, street or apartment', 'Koramangala');
    await nt.tap('Search address');
    await nt.tap(/Koramangala, Bengaluru/);
    await nt.tap('Mathematics', 'checkbox');
    await nt.shot('tutor-profile');
    await nt.tap('Save profile');
    await nt.see('Profile saved');
    await nt.scrollTo('Submit KYC for approval');
    for (const doc of ['aadhaar front', 'aadhaar back', 'pan', 'photo']) {
      const [chooser] = await Promise.all([nt.page.waitForEvent('filechooser'), nt.tap(doc)]);
      await chooser.setFiles({ name: doc + '.png', mimeType: 'image/png', buffer: PNG });
      await nt.see('Uploaded ' + doc);
    }
    await nt.tap('Submit KYC for approval');
    await nt.see('KYC submitted for review');
    const asha = await q.get("SELECT t.* FROM tutor_profiles t JOIN users u ON u.id = t.user_id WHERE u.email = 'asha@test.in'");
    assert.equal(asha.kyc_status, 'submitted'); assert.deepEqual(JSON.parse(asha.categories), ['maths']); assert.ok(asha.lat);
    t('A new tutor sets subject and location, uploads documents and submits them');

    current = admin;
    await admin.getByRole('button', { name: 'KYC Approvals' }).click();
    await admin.getByRole('button', { name: 'View documents' }).click();
    const [doc] = await Promise.all([admin.waitForEvent('popup'), admin.getByRole('link', { name: 'pan' }).click()]);
    await doc.waitForLoadState();
    assert.equal(await doc.evaluate(() => document.contentType), 'image/png');
    await doc.close();
    await admin.getByRole('button', { name: 'Approve' }).click();
    await admin.getByText('KYC approved').waitFor();
    assert.equal((await q.get('SELECT kyc_status FROM tutor_profiles WHERE user_id = ?', asha.user_id)).kyc_status, 'approved');
    t('Admin opens the documents and approves the tutor');

    // ---------- Parent pays online and books a home class ----------
    const parent = await login('parent', 'parent@demo.in');
    const user = await q.get("SELECT id, wallet_balance FROM users WHERE email = 'parent@demo.in'");
    await parent.tap('Wallet', 'tab');
    await parent.tap('Add money');
    await parent.type('Amount in ₹', '750');
    await parent.tap('Add');
    await parent.see('Money added to your wallet!');
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', user.id)).wallet_balance, user.wallet_balance + 75000);
    await parent.shot('parent-wallet');
    t('Parent adds money with Razorpay Checkout');

    await parent.tap('Explore', 'tab');
    await parent.tap('Home (3 km)');
    await parent.tap('Set');
    await parent.type('Area, street or apartment', 'Koramangala');
    await parent.tap('Search address');
    await parent.tap(/Koramangala, Bengaluru/);
    await parent.shot('parent-search');
    const demoTutor = await q.get("SELECT id, name, wallet_balance FROM users WHERE email = 'tutor@demo.in'");
    await parent.tap(new RegExp(demoTutor.name));
    await parent.see('Book a class');
    // Today in India, because a class can only be started on its own day.
    const [y, m, d] = todayIST().split('-');
    await parent.scrollTo(/^\d{4}-\d\d-\d\d$|^\d+ \w{3} \d{4}$/);
    await parent.tap(/^\d{4}-\d\d-\d\d$|^\d+ \w{3} \d{4}$/);
    await parent.tap('Switch to input');
    await parent.type('Enter Date', `${m}/${d}/${y}`);
    await parent.tap('OK');
    await parent.type('Full address with flat or house number', '12, 5th Cross, Koramangala, Bengaluru');
    await parent.tap('Continue');
    await parent.see(/Total: ₹350/);
    await parent.shot('parent-booking');
    await parent.tap(/^Pay ₹/);
    await parent.see(/Booking #/);
    const booking = await q.get('SELECT * FROM bookings WHERE parent_id = ? ORDER BY id DESC LIMIT 1', user.id);
    assert.deepEqual([booking.mode, booking.status, booking.address, booking.schedule_type], ['offline', 'requested', '12, 5th Cross, Koramangala, Bengaluru', 'once']);
    t('Parent sets the home location, sees the price and books a home class');

    // ---------- Tutor accepts, teaches and is paid ----------
    const tutor = await login('tutor', 'tutor@demo.in');
    await tutor.tap(/requested/);
    await tutor.tap('Accept');
    await tutor.see('Booking accepted');
    const session = await q.get('SELECT * FROM sessions WHERE booking_id = ?', booking.id);
    await parent.page.reload();
    await parent.page.waitForSelector('flt-semantics-placeholder', { state: 'attached' });
    await parent.page.evaluate(() => document.querySelector('flt-semantics-placeholder').click());
    await parent.tap(/accepted/);
    await parent.see(new RegExp('Start code: ' + session.start_otp));
    await parent.shot('parent-start-code');
    t('Tutor accepts, and the parent sees the class and its start code');

    await tutor.tap("I'm on the way");
    await tutor.tap('Start');
    await tutor.type('Parent OTP', session.start_otp);
    await tutor.tap('Start');
    await tutor.tap('Complete');
    await tutor.see('completed');
    await tutor.shot('tutor-completed');
    const after = await q.get('SELECT b.status, s.status session, s.payout FROM bookings b JOIN sessions s ON s.booking_id = b.id WHERE b.id = ?', booking.id);
    assert.equal(after.status, 'completed'); assert.equal(after.session, 'completed');
    assert.equal((await q.get('SELECT wallet_balance FROM users WHERE id = ?', demoTutor.id)).wallet_balance, demoTutor.wallet_balance + after.payout);
    t('Tutor starts with the code, completes the class and is paid');

    // ---------- Review, weekday plan, support ticket, staff login ----------
    await parent.tap('Back');
    await parent.tap(/completed/);
    await parent.tap('Review');
    await parent.tap('4 stars');
    await parent.type('Comment (optional)', 'Clear and patient');
    await parent.tap('Submit');
    for (let i = 0; i < 50 && !(await q.get('SELECT 1 FROM reviews WHERE booking_id = ?', booking.id)); i++) await parent.page.waitForTimeout(100);
    assert.deepEqual({ ...(await q.get('SELECT rating, comment FROM reviews WHERE booking_id = ?', booking.id)) }, { rating: 4, comment: 'Clear and patient' });
    await parent.tap('Back');
    t('Parent reviews the tutor');

    await parent.tap('Explore', 'tab');
    await parent.tap('Online');
    await parent.tap(new RegExp(demoTutor.name));
    await parent.tap(/^Plan/);
    await parent.tap('Chosen weekdays', 'menuitem');
    await parent.scrollTo('Continue');
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
      const chip = parent.page.getByRole('checkbox', { name: day });
      if ((await chip.isChecked()) !== ['Mon', 'Wed'].includes(day)) await chip.click();
    }
    await parent.tap('Continue');
    await parent.scrollTo(/^Pay ₹/);
    await parent.shot('parent-weekday-plan');
    await parent.tap(/^Pay ₹/);
    await parent.see(/Booking #/);
    const plan = await q.get('SELECT * FROM bookings WHERE parent_id = ? ORDER BY id DESC LIMIT 1', user.id);
    assert.deepEqual([plan.schedule_type, plan.mode, plan.total_sessions], ['custom', 'online', 2]);
    assert.deepEqual(JSON.parse(plan.days).sort(), [1, 3]);
    await parent.tap('Back');
    t('Parent books a Monday and Wednesday plan');

    if (await parent.page.getByRole('button', { name: 'Back' }).count()) await parent.tap('Back');
    await parent.tap('More', 'tab');
    await parent.tap(/Help & SOS/);
    await parent.tap('New ticket');
    await parent.type('Subject', 'Change my address');
    await parent.type('Message', 'We moved to a new flat.');
    await parent.tap('Submit ticket');
    await parent.see(/Change my address/);
    current = admin;
    await admin.getByRole('button', { name: 'Helpline Tickets' }).click();
    await admin.getByRole('row', { name: /Change my address/ }).getByRole('button').click();
    await admin.fill('[name=body]', 'Please set the new address when you book.');
    await admin.getByRole('button', { name: 'Save' }).click();
    await admin.getByText('Ticket saved').waitFor();
    await shot(admin, 'admin-ticket');
    await parent.tap(/Change my address/);
    await parent.see(/Please set the new address/);
    t('Parent opens a support ticket and reads the reply from the admin console');

    current = admin;
    await admin.getByRole('button', { name: 'Team' }).click();
    await admin.fill('[name=name]', 'Ravi Support');
    await admin.fill('[name=email]', 'ravi@test.in');
    await admin.fill('[name=phone]', '9123456702');
    await admin.fill('[name=password]', 'Passw0rd!');
    await admin.locator('form').filter({ hasText: 'Create login' }).locator('[name=perm][value=tickets]').check();
    await admin.getByRole('button', { name: 'Create login' }).click();
    await admin.getByText('Ravi Support').first().waitFor();
    await shot(admin, 'admin-team');
    const staff = await q.get("SELECT role, staff_permissions FROM users WHERE email = 'ravi@test.in'");
    assert.equal(staff.role, 'staff'); assert.deepEqual(JSON.parse(staff.staff_permissions), ['tickets']);
    t('Admin creates a staff login that can only handle tickets');
    console.log('App journey passed.');
  } catch (e) {
    if (current && process.env.SHOTS) await current.screenshot({ path: path.join(process.env.SHOTS, 'failure.png') }).catch(() => {});
    if (current) console.error(await current.locator('body').ariaSnapshot().catch(() => ''));
    throw e;
  } finally {
    globalThis.fetch = realFetch;
    await browser?.close();
    server.closeAllConnections();
    server.close();
    await db.close();
    await iso.drop();
    fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
