import { TUTEHOP } from './products.js';
import { createAdminClient, renderProductWorkspace } from './admin-workspace.js';

const ROLES = ['admin', 'staff', 'accounts'];
const NAMES = { admin: 'Admin', staff: 'Staff', accounts: 'Accounts' };

const root = document.getElementById('portal-root');
const roleSelect = document.getElementById('role');
const titleEl = document.getElementById('portal-title');
const msgEl = document.getElementById('msg');
const mfaWrap = document.getElementById('mfa-wrap');
const mfaInput = document.getElementById('mfa');
const submitBtn = document.getElementById('submit-btn');

// The role comes from the link (/admin/, /staff/, /accounts/) or from a role subdomain such as admin.example.com.
const asked = [new URLSearchParams(location.search).get('portal'), location.hostname.split('.')[0]].find((r) => ROLES.includes(r));
if (asked) roleSelect.value = asked;

const updateHeading = () => { titleEl.textContent = `${NAMES[roleSelect.value]} sign-in`; };
updateHeading();

const showMsg = (text, ok = false) => {
  msgEl.className = 'notice ' + (ok ? 'ok' : 'err');
  msgEl.textContent = text;
};

let mfaEmail = null;
// A code belongs to the role that asked for it, so changing role starts the sign-in again.
roleSelect.addEventListener('change', () => {
  updateHeading();
  mfaEmail = null;
  mfaInput.value = '';
  mfaWrap.style.display = 'none';
  submitBtn.textContent = 'Sign in';
  msgEl.className = '';
  msgEl.textContent = '';
});

function enterApp(user, role) {
  renderProductWorkspace(root, TUTEHOP, user, role, async () => {
    await createAdminClient(TUTEHOP, role).request('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    location.reload();
  });
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const role = roleSelect.value;
  const client = createAdminClient(TUTEHOP, role);
  submitBtn.disabled = true;
  msgEl.className = '';
  msgEl.textContent = '';

  try {
    const data = mfaEmail
      ? await client.request('/auth/mfa', { method: 'POST', body: { email: mfaEmail, code: mfaInput.value.trim() } })
      : await client.request('/auth/login', {
          method: 'POST',
          body: { login: document.getElementById('login').value.trim(), password: document.getElementById('password').value },
        });

    if (data.mfa) {
      mfaEmail = data.email;
      mfaWrap.style.display = 'block';
      submitBtn.textContent = 'Verify code and sign in';
      mfaInput.focus();
      showMsg(data.dev_code ? `Email code (dev mode): ${data.dev_code}` : 'Enter the 6-digit code sent to your email.', true);
      return;
    }
    if (data.user?.role !== role) throw new Error('Choose the role that matches your account.');
    enterApp(data.user, role);
  } catch (err) {
    showMsg(err.message);
  } finally {
    submitBtn.disabled = false;
  }
});
