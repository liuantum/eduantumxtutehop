'use strict';
// Background jobs (run inside the app; each runs at most once per day / week, even across restarts and instances).
// The clock is checked in memory every minute and the database is only used when a new day (India time) starts,
// so the jobs do not keep a free, sleeping database awake. After a restart or sleep, anything missed runs at once.
const { q, flag } = require('./db');
const schedule = require('./schedule');
const { notify } = require('./lib');

// Returns false when the job failed. With { retry: true } a failed job is released so that a later tick runs it again.
async function once(name, key, fn, { retry = false } = {}) {
  const claimed = await q.get(
    `INSERT INTO job_runs(name, last_key, ran_at) VALUES (?,?,unixepoch())
     ON CONFLICT(name) DO UPDATE SET last_key = excluded.last_key, ran_at = excluded.ran_at
     WHERE job_runs.last_key IS DISTINCT FROM excluded.last_key
     RETURNING name`,
    name, key
  );
  if (!claimed) return true;
  try { await fn(); return true; } catch (e) {
    console.error(`[tutehop] job ${name} failed:`, e.message);
    if (retry) await q.run('UPDATE job_runs SET last_key = NULL WHERE name = ? AND last_key = ?', name, key);
    return false;
  }
}

async function tick() {
  const today = schedule.todayIST();
  // Classes from earlier days that never started get "not marked" and a free make-up class.
  const marked = await once('auto_mark_missed', today, async () => {
    const n = await schedule.autoMarkPast();
    if (n) console.log(`[tutehop] ${n} unmarked classes rescheduled`);
  }, { retry: true });
  // Online payments that were made but never confirmed (browser closed, webhook missed) are credited.
  const reconciled = await once('reconcile_payments', today, () => require('./routes/money').reconcileOrders(), { retry: true });
  // First run of every week (Monday, or later if the server was asleep): weekly earnings summary to each tutor, and (if switched on) automatic weekly settlement.
  const ops = require('./routes/ops');
  const thisWeek = ops.weekOf(today);
  await once('weekly_payouts', thisWeek, async () => {
    const week = ops.lastWeek();
    const rep = await ops.payoutReport(week);
    if (flag('weekly_payout_report_enabled', '1')) for (const x of rep.rows)
      await notify(x.tutor_id, `Your earnings for ${week} to ${rep.week_end}: ${x.classes} classes, ₹${(x.net / 100).toFixed(2)} after commission.`, '#/tutor/earnings');
    if (flag('auto_weekly_settlement')) {
      const admin = await q.get("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
      try { await ops.settleWeek(week, admin?.id ?? null, true); } catch (e) { console.error('[tutehop] weekly settlement:', e.message); }
    }
  });
  return marked && reconciled;
}

const RETRY_MS = 30 * 60 * 1000;
let doneDay = null, retryAt = 0, running = false;
async function check() {
  const today = schedule.todayIST();
  if (running || today === doneDay || Date.now() < retryAt) return;
  running = true;
  try {
    if (await tick()) doneDay = today;
    else retryAt = Date.now() + RETRY_MS;
  } catch (e) {
    console.error('[tutehop] job tick failed:', e.message);
    retryAt = Date.now() + RETRY_MS;
  } finally { running = false; }
}

function start() {
  if (process.env.DISABLE_JOBS === '1') return;
  setTimeout(check, 5000).unref();
  setInterval(check, 60 * 1000).unref();
}

module.exports = { start, tick, once };
