import { PRODUCTS, SITE } from './products.js';
import { createAdminClient, renderProductSwitcher, renderProductWorkspace } from './admin-workspace.js';

const root = document.getElementById('portal-root');
const params = new URLSearchParams(location.search);
const hostParts = location.hostname.split('.');
const detectedRole = ['admin', 'staff', 'accounts'].includes(hostParts[0]) ? hostParts[0] : null;
const detectedProduct = PRODUCTS.find((p) => hostParts.includes(p.id))?.id || null;

const productSelect = document.getElementById('product');
const roleSelect = document.getElementById('role');
const titleEl = document.getElementById('portal-title');
const subEl = document.getElementById('portal-sub');
const msgEl = document.getElementById('msg');
const mfaWrap = document.getElementById('mfa-wrap');
const mfaInput = document.getElementById('mfa');
const submitBtn = document.getElementById('submit-btn');

PRODUCTS.forEach((p) => {
  const opt = document.createElement('option');
  opt.value = p.id;
  opt.textContent = p.name;
  productSelect.appendChild(opt);
});

if (params.get('product') || detectedProduct) productSelect.value = params.get('product') || detectedProduct;
if (params.get('portal') || detectedRole) roleSelect.value = params.get('portal') || detectedRole;

const getAuthProduct = () => PRODUCTS.find((p) => p.id === productSelect.value) || PRODUCTS[0];
const updateHeading = () => {
  const val = productSelect.value;
  const role = roleSelect.value;
  const rTitle = role[0].toUpperCase() + role.slice(1);
  if (val === '__hub__') {
    titleEl.textContent = `Eduantum ${rTitle} Hub`;
    subEl.textContent = `Sign in once to open Tutehop or any future Eduantum product.`;
  } else {
    const p = getAuthProduct();
    titleEl.textContent = `${p.name} ${rTitle} Console`;
    subEl.textContent = `${role}.${p.id}.in · Email 2-step verification enabled`;
  }
};
updateHeading();
productSelect.addEventListener('change', updateHeading);
roleSelect.addEventListener('change', updateHeading);

const showMsg = (text, ok = false) => {
  msgEl.className = 'notice ' + (ok ? 'ok' : 'err');
  msgEl.textContent = text;
};

function enterApp(user, role, initialProductId) {
  const doLogout = async () => {
    const p = PRODUCTS.find((x) => x.id === initialProductId) || PRODUCTS[0];
    await createAdminClient(p, role).request('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    location.reload();
  };
  const openHub = () => renderProductSwitcher(root, user, role, openProduct, doLogout);
  const openProduct = (pid) => {
    const p = PRODUCTS.find((x) => x.id === pid) || PRODUCTS[0];
    renderProductWorkspace(root, p, user, role, openHub, openProduct, doLogout);
  };
  if (initialProductId && initialProductId !== '__hub__') openProduct(initialProductId);
  else openHub();
}

let mfaEmail = null;
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const role = roleSelect.value;
  const authProduct = getAuthProduct();
  const client = createAdminClient(authProduct, role);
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
      submitBtn.textContent = 'Verify email code & enter';
      showMsg(data.dev_code ? `Email code (dev mode): ${data.dev_code}` : 'Enter the 6-digit code sent to your email.', true);
      return;
    }
    if (data.user?.role !== role) throw new Error("Sign in with the selected team role.");
    enterApp(data.user, role, productSelect.value);
  } catch (err) {
    showMsg(err.message);
  } finally {
    submitBtn.disabled = false;
  }
});
