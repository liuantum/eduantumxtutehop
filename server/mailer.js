'use strict';
// Email via SMTP (default: Hostinger Email, smtp.hostinger.com:465 SSL). Configured by the admin in Config.
// Used for login OTPs, email verification and notifications (bookings, tutor arrival, payments, tickets).
const nodemailer = require('nodemailer');
const { q, assertNotInTx, getSetting, getSecret, flag } = require('./db');

let cached = null, cacheKey = '';
function transport() {
  const cfg = {
    host: getSetting('smtp_host', 'smtp.hostinger.com'),
    port: Number(getSetting('smtp_port', '465')),
    user: getSetting('smtp_user', ''),
    pass: getSecret('smtp_pass'),
  };
  if (!cfg.user || !cfg.pass) return null;
  const key = JSON.stringify(cfg);
  if (key !== cacheKey) {
    cached = nodemailer.createTransport({
      host: cfg.host, port: cfg.port, secure: cfg.port === 465, auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 20000,
      tls: { minVersion: 'TLSv1.2' },
    });
    cacheKey = key;
  }
  return cached;
}
const hostinger = require('./hostinger');
const useApi = () => !!process.env.HOSTINGER_MAIL_API_TOKEN;
const isConfigured = () => useApi() || !!(getSetting('smtp_user', '') && getSecret('smtp_pass'));
const emailEnabled = () => flag('email_enabled') && isConfigured();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(title, bodyHtml) {
  const app = esc(getSetting('app_url', ''));
  return `<!doctype html><html><body style="margin:0;background:#f6f7fb;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <div style="max-width:520px;margin:0 auto;padding:24px 16px">
    <div style="font-weight:800;font-size:22px;color:#004743;margin-bottom:14px">Tutehop by Eduantum</div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px">
      <h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>${bodyHtml}
      ${app ? `<p style="margin-top:18px"><a href="${app}" style="background:#004743;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Open Tutehop</a></p>` : ''}
    </div>
    <p style="font-size:12px;color:#64748b;margin-top:14px">You received this because you have a Tutehop account. For safety, Tutehop staff will never ask for your password or OTP.</p>
  </div></body></html>`;
}

async function sendMail(to, subject, title, bodyHtml, { force = false } = {}) {
  assertNotInTx('SMTP sendMail');
  if (!force && !emailEnabled()) { await q.run('INSERT INTO email_log(to_email,subject,status) VALUES (?,?,?)', to, subject, 'skipped'); return { skipped: true }; }
  const t = useApi() ? { sendMail: hostinger.send } : transport();
  if (!t) { await q.run('INSERT INTO email_log(to_email,subject,status,error) VALUES (?,?,?,?)', to, subject, 'failed', 'SMTP not configured'); return { skipped: true }; }
  const fromName = getSetting('smtp_from_name', 'Tutehop');
  try {
    await t.sendMail({ from: `"${fromName.replace(/"/g, '')}" <${getSetting('smtp_user', '')}>`, to, subject, html: layout(title, bodyHtml),
      text: bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
    await q.run('INSERT INTO email_log(to_email,subject,status) VALUES (?,?,?)', to, subject, 'sent');
    return { sent: true };
  } catch (e) {
    await q.run('INSERT INTO email_log(to_email,subject,status,error) VALUES (?,?,?,?)', to, subject, 'failed', String(e.message).slice(0, 300));
    console.error('[tutehop] email failed:', e.message);
    return { error: e.message };
  }
}

// Fire-and-forget notification email. Never blocks or fails the request that triggered it.
async function notifyEmail(userId, text) {
  if (!emailEnabled() || !flag('email_notifications_enabled', '1')) return;
  const u = await q.get('SELECT email, name, email_notifications, email_verified FROM users WHERE id = ?', userId);
  if (!u || !u.email_notifications) return;
  setImmediate(() => sendMail(u.email, 'Tutehop: ' + text.slice(0, 70), `Hi ${u.name.split(' ')[0]},`, `<p style="font-size:15px">${esc(text)}</p>`).catch(() => {}));
}

// Claim a single verification send across rolling deploys. Respect later admin opt-outs.
async function initialize() {
  if (!useApi()) return;
  const key = 'hostinger-support-setup';
  const claim = await q.run("INSERT INTO job_runs(name,last_key,ran_at) VALUES (?, 'pending', unixepoch()) ON CONFLICT DO NOTHING", key);
  if (!claim.changes) {
    const job = await q.get('SELECT last_key FROM job_runs WHERE name = ?', key);
    if (job?.last_key !== 'sent') throw Error('Hostinger verification incomplete');
    return;
  }
  const result = await sendMail(hostinger.address, 'Tutehop delivery check', 'Tutehop email is connected',
    '<p>This is a delivery check from the Tutehop production server.</p>', { force: true });
  if (!result.sent) {
    await q.run("DELETE FROM job_runs WHERE name = ? AND last_key = 'pending'", key);
    throw Error('Hostinger verification failed');
  }
  const db = require('./db');
  await db.tx(async () => {
    // Only move the original bootstrap admin for the Eduantum deployment.
    if (process.env.ADMIN_EMAIL === 'admin@eduantum.online') {
      const moved = await q.run("UPDATE users SET email = ?, email_verified = 0, token_version = token_version + 1 WHERE role = 'admin' AND email = ?", process.env.ADMIN_EMAIL, 'admin@eduantum.in');
      if (moved.changes) {
        await q.run("UPDATE otps SET used = 1 WHERE email IN (?, ?) AND used = 0", process.env.ADMIN_EMAIL, 'admin@eduantum.in');
      }
    }
    await db.setSetting('email_enabled', '1');
    await q.run("UPDATE job_runs SET last_key = 'sent' WHERE name = ?", key);
  });
  console.log('[tutehop] Hostinger accepted the support mailbox check');
}

module.exports = { initialize, sendMail, notifyEmail, emailEnabled, isConfigured, esc };
