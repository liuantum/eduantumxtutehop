import { PRODUCTS, SITE } from './products.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (paise) => '₹' + (Number(paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function createAdminClient(product, role) {
  const configured = (typeof window !== 'undefined' && window.EDUANTUM_API_BASE) || product.apiBase || '';
  const apiBase = String(configured).replace(/\/+$/, '');
  const headers = (json = false) => ({
    'X-Requested-With': 'tutehop',
    'X-Tutehop-App': role,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  });
  async function request(path, { method = 'GET', body, form } = {}) {
    const res = await fetch(apiBase + '/api' + path, {
      method,
      headers: headers(body !== undefined),
      credentials: 'include',
      ...(form ? { body: form } : body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }
  // Address for opening a protected file (KYC document, payment screenshot) in a new tab.
  const fileUrl = (path) => `${apiBase}/api${path}?portal=${role}`;
  return { apiBase, request, fileUrl };
}

function tabsForRole(role, permissions = []) {
  const all = [
    { id: 'overview', label: 'Overview', icon: '📊', roles: ['admin', 'staff', 'accounts'] },
    { id: 'kyc', label: 'KYC Approvals', icon: '🪪', roles: ['admin', 'staff'], perm: 'kyc' },
    { id: 'payments', label: 'Payments & Payouts', icon: '💳', roles: ['admin', 'accounts'] },
    { id: 'payouts', label: 'Weekly Payouts', icon: '🏦', roles: ['admin', 'accounts'] },
    { id: 'bookings', label: 'Bookings', icon: '📅', roles: ['admin', 'staff'], perm: 'bookings' },
    { id: 'users', label: 'Users', icon: '👥', roles: ['admin', 'staff'], perm: 'users' },
    { id: 'tickets', label: 'Helpline Tickets', icon: '💬', roles: ['admin', 'staff'], perm: 'tickets' },
    { id: 'sos', label: 'SOS Alerts', icon: '🚨', roles: ['admin', 'staff'], perm: 'sos' },
    { id: 'team', label: 'Team', icon: '🧑‍💼', roles: ['admin'] },
    { id: 'settings', label: 'Settings', icon: '⚙️', roles: ['admin'] },
  ];
  return all.filter((t) => t.roles.includes(role) && (role !== 'staff' || !t.perm || permissions.includes(t.perm)));
}

export function renderProductSwitcher(root, user, role, onSelectProduct, onLogout) {
  document.body.className = 'ws-body';
  root.innerHTML = `
    <div class="picker-page">
      <header class="ws-topbar">
        <a class="brand" href="./index.html"><span class="brand-mark">E</span><span>Eduantum Admin Hub</span></a>
        <div class="ws-top-right">
          <span class="ws-user-chip">${esc(user.name || user.email)} · ${esc(role)}</span>
          <button class="btn btn-sm btn-outline-nav" id="hub-logout">Log out</button>
        </div>
      </header>
      <main class="container picker-main">
        <div class="eyebrow-pill eyebrow-soft">Unified Admin Hub</div>
        <h1 class="picker-title">Choose a product workspace</h1>
        <p class="muted" style="max-width:560px">One login, every Eduantum product. Selecting a product opens its full Admin / Staff / Accounts panel inside this hub.</p>
        <div class="picker-grid">
          ${PRODUCTS.map((p) => `
            <article class="picker-card">
              <div class="picker-card-head">
                <img src="${esc(p.logo)}" alt="${esc(p.name)} logo" class="product-logo">
                <div>
                  <h3>${esc(p.name)}</h3>
                  <small>${esc(p.category)}</small>
                </div>
                <span class="status-pill status-${esc(p.status)}">${esc(p.status)}</span>
              </div>
              <p class="muted">${esc(p.tagline)}</p>
              <button class="btn btn-primary" data-pick="${esc(p.id)}" style="width:100%">Open ${esc(p.name)} ${esc(role[0].toUpperCase() + role.slice(1))} Panel →</button>
            </article>
          `).join('')}
          <article class="picker-card picker-future">
            <h3>+ Future Product Slot</h3>
            <p class="muted">Add a product to <code>products.js</code> and register its workspace module to manage it here automatically.</p>
          </article>
        </div>
      </main>
    </div>
  `;
  root.querySelector('#hub-logout').onclick = onLogout;
  root.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.onclick = () => onSelectProduct(btn.dataset.pick);
  });
}

export function renderProductWorkspace(root, product, user, role, onSwitchHub, onSelectProduct, onLogout) {
  document.body.className = 'ws-body';
  const client = createAdminClient(product, role);
  const tabs = tabsForRole(role, user.permissions);
  let activeTab = tabs[0].id;

  root.innerHTML = `
    <div class="ws-shell">
      <aside class="ws-side">
        <div class="ws-brand">
          <img src="${esc(product.logo)}" alt="${esc(product.name)}" class="ws-logo">
          <div>
            <strong>${esc(product.name)}</strong>
            <small>${esc(role)} console</small>
          </div>
        </div>
        <div class="ws-switcher">
          <label for="ws-product-sel">Product</label>
          <select id="ws-product-sel">
            <option value="__hub__">← All Eduantum Products</option>
            ${PRODUCTS.map((p) => `<option value="${esc(p.id)}" ${p.id === product.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <nav class="ws-nav" id="ws-nav">
          ${tabs.map((t) => `<button class="ws-nav-item ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}"><span>${t.icon}</span><span>${esc(t.label)}</span></button>`).join('')}
        </nav>
        <div class="ws-side-foot">
          <a href="./index.html" class="ws-foot-link">← Eduantum Site</a>
          <button id="ws-logout" class="ws-foot-link ws-logout-btn">Log out</button>
        </div>
      </aside>

      <div class="ws-main">
        <header class="ws-topbar">
          <div>
            <h1 id="ws-title">${esc(tabs[0].label)}</h1>
            <small class="muted">${esc(product.name)} · ${esc(role)}.${esc(product.id)}.in</small>
          </div>
          <div class="ws-top-right">
            <span class="ws-user-chip">${esc(user.name || user.email)}</span>
            <button class="btn btn-sm btn-outline-nav" id="ws-refresh">Refresh</button>
          </div>
        </header>
        <div id="ws-toast" class="ws-toast" hidden></div>
        <section id="ws-view" class="ws-view"></section>
      </div>
    </div>
  `;

  const view = root.querySelector('#ws-view');
  const titleEl = root.querySelector('#ws-title');
  const toastEl = root.querySelector('#ws-toast');

  const notify = (text, err = false) => {
    toastEl.hidden = false;
    toastEl.className = 'ws-toast ' + (err ? 'err' : 'ok');
    toastEl.textContent = text;
    clearTimeout(notify._t);
    notify._t = setTimeout(() => (toastEl.hidden = true), 3200);
  };

  root.querySelector('#ws-logout').onclick = onLogout;
  root.querySelector('#ws-product-sel').onchange = (e) => {
    if (e.target.value === '__hub__') onSwitchHub();
    else onSelectProduct(e.target.value);
  };
  root.querySelector('#ws-refresh').onclick = () => loadTab(activeTab);

  root.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      root.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
      const t = tabs.find((x) => x.id === activeTab);
      titleEl.textContent = t ? t.label : activeTab;
      loadTab(activeTab);
    };
  });

  async function loadTab(tab) {
    view.innerHTML = `<div class="ws-card muted">Loading ${esc(tab)}…</div>`;
    try {
      if (tab === 'overview') return await renderOverview();
      if (tab === 'kyc') return await renderKyc();
      if (tab === 'payments') return await renderPayments();
      if (tab === 'payouts') return await renderPayouts();
      if (tab === 'bookings') return await renderBookings();
      if (tab === 'users') return await renderUsers();
      if (tab === 'tickets') return await renderTickets();
      if (tab === 'sos') return await renderSos();
      if (tab === 'team') return await renderTeam();
      if (tab === 'settings') return await renderSettings();
    } catch (e) {
      view.innerHTML = `<div class="notice err">${esc(e.message)}</div>`;
    }
  }

  async function renderOverview() {
    const stats = await client.request('/admin/stats');
    const items = Object.entries(stats).filter(([, v]) => typeof v === 'number');
    view.innerHTML = `
      <div class="ws-stats">
        ${items.map(([k, v]) => `
          <div class="ws-stat">
            <span>${esc(k.replace(/_/g, ' '))}</span>
            <strong>${esc(['gmv', 'payouts', 'ad_revenue', 'wallet_float'].includes(k) ? rs(v) : v)}</strong>
          </div>
        `).join('')}
      </div>
    `;
  }

  async function renderKyc() {
    const data = await client.request('/admin/kyc');
    const items = data.items || [];
    if (!items.length) {
      view.innerHTML = `<div class="ws-card muted">No tutors waiting for KYC review.</div>`;
      return;
    }
    view.innerHTML = `
      <div class="ws-card ws-table-wrap">
        <table class="ws-table">
          <thead><tr><th>Tutor</th><th>Qualification</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map((t) => `
              <tr>
                <td><strong>${esc(t.name)}</strong><br><small class="muted">${esc(t.email || t.phone || '')}</small></td>
                <td>${esc(t.qualification || '-')}</td>
                <td><span class="status-pill status-${t.kyc_status === 'approved' ? 'live' : t.kyc_status === 'rejected' ? 'coming_soon' : 'beta'}">${esc(t.kyc_status)}</span></td>
                <td class="ws-actions">
                  <button class="btn btn-sm btn-ghost" data-kyc-view="${t.id}">View documents</button>
                  ${t.kyc_status !== 'approved' ? `<button class="btn btn-sm btn-primary" data-kyc-ok="${t.id}">Approve</button>` : ''}
                  ${t.kyc_status !== 'rejected' ? `<button class="btn btn-sm btn-ghost" data-kyc-no="${t.id}">Reject</button>` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div id="ws-detail"></div>
    `;
    view.querySelectorAll('[data-kyc-view]').forEach((b) => (b.onclick = async () => {
      try { showKyc(await client.request('/admin/kyc/' + b.dataset.kycView)); } catch (e) { notify(e.message, true); }
    }));
    view.querySelectorAll('[data-kyc-ok]').forEach((b) => {
      b.onclick = async () => {
        try {
          await client.request(`/admin/kyc/${b.dataset.kycOk}/decision`, { method: 'POST', body: { decision: 'approved' } });
          notify('KYC approved');
          renderKyc();
        } catch (e) { notify(e.message, true); }
      };
    });
    view.querySelectorAll('[data-kyc-no]').forEach((b) => {
      b.onclick = async () => {
        const note = prompt('Reason for rejecting KYC:');
        if (!note) return;
        try {
          await client.request(`/admin/kyc/${b.dataset.kycNo}/decision`, { method: 'POST', body: { decision: 'rejected', note } });
          notify('KYC rejected');
          renderKyc();
        } catch (e) { notify(e.message, true); }
      };
    });
  }

  function showKyc({ tutor, docs }) {
    const box = view.querySelector('#ws-detail');
    box.innerHTML = `
      <div class="ws-card" style="margin-top:18px">
        <h3 style="margin:0 0 6px">${esc(tutor.name)}</h3>
        <p class="muted">${esc(tutor.phone)} · ${esc(tutor.address || 'No address')} · Teaches ${esc(tutor.categories.join(', ') || 'nothing yet')} · ${rs(tutor.rate_per_session)} an hour</p>
        <p class="ws-actions">${docs.map((d) => `<a class="btn btn-sm btn-ghost" href="${esc(client.fileUrl('/admin/kyc-doc/' + d.id))}" target="_blank" rel="noopener">${esc(d.doc_type.replace(/_/g, ' '))}</a>`).join('') || 'No documents uploaded.'}</p>
        <form class="ws-form">
          <label>Background check
            <select name="status">${['not_started', 'in_progress', 'clear', 'flagged'].map((x) => `<option value="${x}" ${x === tutor.background_check ? 'selected' : ''}>${x.replace('_', ' ')}</option>`).join('')}</select></label>
          <label>Note (needed when flagged) <input name="note" maxlength="500" value="${esc(tutor.background_note || '')}"></label>
          <label class="ws-check"><input type="checkbox" name="police_verified" ${tutor.police_verification ? 'checked' : ''}> Police verification seen</label>
          <button class="btn btn-sm btn-primary">Save background check</button>
        </form>
      </div>`;
    box.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      try {
        await client.request(`/admin/kyc/${tutor.id}/background`, { method: 'POST', body: { status: f.status.value, note: f.note.value.trim(), police_verified: f.police_verified.checked } });
        notify('Background check saved');
      } catch (err) { notify(err.message, true); }
    };
    box.scrollIntoView({ behavior: 'smooth' });
  }

  async function renderPayments() {
    const data = await client.request('/admin/payments?status=pending');
    const pay = data.items || [];
    const wd = data.withdrawals || [];
    view.innerHTML = `
      <div class="ws-card ws-table-wrap" style="margin-bottom:18px">
        <h3 style="margin:0 0 12px">Pending UPI Top-Ups (${pay.length})</h3>
        ${!pay.length ? '<p class="muted">No pending manual payments.</p>' : `
          <table class="ws-table">
            <thead><tr><th>User</th><th>UTR</th><th>Amount</th><th>Actions</th></tr></thead>
            <tbody>
              ${pay.map((m) => `
                <tr>
                  <td><strong>${esc(m.name)}</strong><br><small class="muted">${esc(m.phone || '')}</small></td>
                  <td><code>${esc(m.utr)}</code></td>
                  <td><strong>${rs(m.amount)}</strong></td>
                  <td class="ws-actions">
                    ${m.proof_name ? `<a class="btn btn-sm btn-ghost" href="${esc(client.fileUrl(`/admin/payments/${m.id}/proof`))}" target="_blank" rel="noopener">Screenshot</a>` : ''}
                    <button class="btn btn-sm btn-primary" data-pay-ok="${m.id}">Approve</button>
                    <button class="btn btn-sm btn-ghost" data-pay-no="${m.id}">Reject</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>
      <div class="ws-card ws-table-wrap">
        <h3 style="margin:0 0 12px">Pending Withdrawals (${wd.length})</h3>
        ${!wd.length ? '<p class="muted">No pending withdrawals.</p>' : `
          <table class="ws-table">
            <thead><tr><th>User</th><th>UPI ID</th><th>Amount</th><th>Actions</th></tr></thead>
            <tbody>
              ${wd.map((w) => `
                <tr>
                  <td><strong>${esc(w.name)}</strong></td>
                  <td><code>${esc(w.upi_id)}</code></td>
                  <td><strong>${rs(w.amount)}</strong></td>
                  <td class="ws-actions">
                    <button class="btn btn-sm btn-primary" data-wd-ok="${w.id}">Mark Paid</button>
                    <button class="btn btn-sm btn-ghost" data-wd-no="${w.id}">Reject</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>
    `;
    view.querySelectorAll('[data-pay-ok]').forEach((b) => (b.onclick = async () => {
      try { await client.request(`/admin/payments/${b.dataset.payOk}/decision`, { method: 'POST', body: { decision: 'approved' } }); notify('Payment approved'); renderPayments(); } catch (e) { notify(e.message, true); }
    }));
    view.querySelectorAll('[data-pay-no]').forEach((b) => (b.onclick = async () => {
      try { await client.request(`/admin/payments/${b.dataset.payNo}/decision`, { method: 'POST', body: { decision: 'rejected' } }); notify('Payment rejected'); renderPayments(); } catch (e) { notify(e.message, true); }
    }));
    view.querySelectorAll('[data-wd-ok]').forEach((b) => (b.onclick = async () => {
      try { await client.request(`/admin/withdrawals/${b.dataset.wdOk}/decision`, { method: 'POST', body: { decision: 'paid' } }); notify('Withdrawal marked paid'); renderPayments(); } catch (e) { notify(e.message, true); }
    }));
    view.querySelectorAll('[data-wd-no]').forEach((b) => (b.onclick = async () => {
      try { await client.request(`/admin/withdrawals/${b.dataset.wdNo}/decision`, { method: 'POST', body: { decision: 'rejected' } }); notify('Withdrawal rejected'); renderPayments(); } catch (e) { notify(e.message, true); }
    }));
  }

  async function renderPayouts() {
    const data = await client.request('/admin/payouts');
    const rows = data.rows || data.items || [];
    view.innerHTML = `
      <div class="ws-card ws-table-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">Week: ${esc(data.week_start || '')} → ${esc(data.week_end || '')}</h3>
            <small class="muted">Totals: Gross ${rs(data.totals?.gross)} · Net ${rs(data.totals?.net)}</small>
          </div>
          <a class="btn btn-sm btn-ghost" href="${esc(client.apiBase)}/api/admin/payouts.csv?portal=${esc(role)}" target="_blank" rel="noopener">Export CSV</a>
        </div>
        ${!rows.length ? '<p class="muted">No tutor payouts for this week.</p>' : `
          <table class="ws-table">
            <thead><tr><th>Tutor</th><th>Classes</th><th>Gross</th><th>Net</th><th>UPI</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td><strong>${esc(r.name)}</strong></td>
                  <td>${esc(r.classes)}</td>
                  <td>${rs(r.gross)}</td>
                  <td><strong>${rs(r.net)}</strong></td>
                  <td><code>${esc(r.payout_upi || '-')}</code></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>
    `;
  }

  async function renderBookings() {
    const data = await client.request('/admin/bookings');
    const items = data.items || [];
    view.innerHTML = `
      <div class="ws-card ws-table-wrap">
        <table class="ws-table">
          <thead><tr><th>ID</th><th>Parent / Tutor</th><th>Subject</th><th>Mode</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            ${items.slice(0, 100).map((b) => `
              <tr>
                <td>#${b.id}</td>
                <td><strong>${esc(b.parent || '-')}</strong><br><small class="muted">${esc(b.tutor || '-')}</small></td>
                <td>${esc(b.category)}</td>
                <td>${esc(b.mode)}</td>
                <td>${rs(b.amount)}</td>
                <td><span class="status-pill status-${b.status === 'completed' || b.status === 'accepted' ? 'live' : 'beta'}">${esc(b.status)}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderUsers() {
    const data = await client.request('/admin/users');
    const items = data.items || [];
    view.innerHTML = `
      <div class="ws-card ws-table-wrap">
        <table class="ws-table">
          <thead><tr><th>User</th><th>Role</th><th>Wallet</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${items.slice(0, 150).map((u) => `
              <tr>
                <td><strong>${esc(u.name)}</strong><br><small class="muted">${esc(u.email)} · ${esc(u.phone)}</small></td>
                <td>${esc(u.role)}</td>
                <td>${rs(u.wallet_balance)}</td>
                <td><span class="status-pill status-${u.status === 'active' ? 'live' : 'coming_soon'}">${esc(u.status)}</span></td>
                <td>
                  ${u.role !== 'admin' ? `<button class="btn btn-sm btn-ghost" data-user-toggle="${u.id}" data-next="${u.status === 'active' ? 'suspended' : 'active'}">${u.status === 'active' ? 'Suspend' : 'Reactivate'}</button>` : '-'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    view.querySelectorAll('[data-user-toggle]').forEach((b) => (b.onclick = async () => {
      try {
        await client.request(`/admin/users/${b.dataset.userToggle}/status`, { method: 'POST', body: { status: b.dataset.next } });
        notify(`User ${b.dataset.next}`);
        renderUsers();
      } catch (e) { notify(e.message, true); }
    }));
  }

  async function renderTickets() {
    const data = await client.request('/tickets');
    const items = data.items || [];
    view.innerHTML = !items.length
      ? `<div class="ws-card muted">No helpline tickets yet.</div>`
      : `<div class="ws-card ws-table-wrap"><table class="ws-table"><thead><tr><th>ID</th><th>Subject</th><th>Category</th><th>Priority</th><th>Status</th><th></th></tr></thead><tbody>
          ${items.map((t) => `<tr><td>#${t.id}</td><td><strong>${esc(t.subject)}</strong></td><td>${esc(t.category)}</td><td>${esc(t.priority)}</td><td>${esc(t.status.replace('_', ' '))}</td><td><button class="btn btn-sm btn-ghost" data-ticket="${t.id}">Open</button></td></tr>`).join('')}
        </tbody></table></div><div id="ws-detail"></div>`;
    view.querySelectorAll('[data-ticket]').forEach((b) => (b.onclick = () => showTicket(b.dataset.ticket).catch((e) => notify(e.message, true))));
  }

  async function showTicket(id) {
    const { ticket: t, messages } = await client.request('/tickets/' + id);
    const box = view.querySelector('#ws-detail');
    box.innerHTML = `
      <div class="ws-card" style="margin-top:18px">
        <h3 style="margin:0 0 6px">#${t.id} ${esc(t.subject)}</h3>
        <p class="muted">${esc(t.user_name)} (${esc(t.user_role)}) · ${esc(t.user_phone)} · ${esc(t.user_email)}</p>
        ${messages.map((m) => `<p class="ws-message"><strong>${esc(m.author)}</strong>${m.internal ? ' <em>(internal note)</em>' : ''}<br>${esc(m.body)}</p>`).join('')}
        <form class="ws-form">
          <label>Reply <textarea name="body" rows="3" maxlength="3000"></textarea></label>
          <label class="ws-check"><input type="checkbox" name="internal"> Internal note, hidden from the customer</label>
          <label>Status <select name="status">${['open', 'in_progress', 'resolved', 'closed'].map((x) => `<option value="${x}" ${x === t.status ? 'selected' : ''}>${x.replace('_', ' ')}</option>`).join('')}</select></label>
          <button class="btn btn-sm btn-primary">Save</button>
        </form>
      </div>`;
    box.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      try {
        if (f.body.value.trim()) await client.request(`/tickets/${t.id}/reply`, { method: 'POST', body: { body: f.body.value.trim(), internal: f.internal.checked } });
        if (f.status.value !== t.status) await client.request(`/tickets/${t.id}/update`, { method: 'POST', body: { status: f.status.value } });
        notify('Ticket saved');
        await renderTickets();
        await showTicket(t.id);
      } catch (err) { notify(err.message, true); }
    };
  }

  // ---------- Team: staff and accounts logins ----------
  async function renderTeam() {
    const [staff, accounts] = await Promise.all(['staff', 'accounts'].map((x) => client.request('/admin/users?role=' + x)));
    const people = [...staff.items, ...accounts.items];
    const perms = staff.perms;
    const boxes = (chosen) => perms.map((p) => `<label class="ws-check"><input type="checkbox" name="perm" value="${esc(p)}" ${chosen.includes(p) ? 'checked' : ''}> ${esc(p)}</label>`).join('');
    const picked = (form) => [...form.querySelectorAll('[name=perm]:checked')].map((x) => x.value);
    view.innerHTML = `
      <div class="ws-card" style="margin-bottom:18px">
        <h3 style="margin:0 0 12px">Add a team member</h3>
        <form class="ws-form" id="ws-team-add">
          <label>Name <input name="name" required maxlength="80"></label>
          <label>Email (sign-in codes are sent here) <input name="email" type="email" required></label>
          <label>Mobile number <input name="phone" required inputmode="tel"></label>
          <label>Password <input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
          <label>Role <select name="role"><option value="staff">Staff</option><option value="accounts">Accounts</option></select></label>
          <fieldset><legend>What staff can open (accounts logins always see payments only)</legend>${boxes(['tickets'])}</fieldset>
          <button class="btn btn-sm btn-primary">Create login</button>
        </form>
      </div>
      ${people.map((u) => `
        <div class="ws-card" style="margin-bottom:12px">
          <strong>${esc(u.name)}</strong> <span class="muted">${esc(u.email)} · ${esc(u.role)} · ${esc(u.status)}</span>
          ${u.role === 'staff' ? `<form class="ws-form" data-perms="${u.id}"><fieldset>${boxes(JSON.parse(u.staff_permissions || '[]'))}</fieldset><button class="btn btn-sm btn-ghost">Save permissions</button></form>` : ''}
        </div>`).join('') || '<div class="ws-card muted">No staff or accounts logins yet.</div>'}`;
    view.querySelector('#ws-team-add').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      try {
        await client.request('/admin/staff', { method: 'POST', body: { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), password: f.password.value, role: f.role.value, permissions: picked(e.target) } });
        notify('Login created');
        renderTeam();
      } catch (err) { notify(err.message, true); }
    };
    view.querySelectorAll('[data-perms]').forEach((form) => (form.onsubmit = async (e) => {
      e.preventDefault();
      try { await client.request(`/admin/staff/${form.dataset.perms}/permissions`, { method: 'POST', body: { permissions: picked(form) } }); notify('Permissions saved'); } catch (err) { notify(err.message, true); }
    }));
  }

  // ---------- Settings: everything the server lists in /admin/config, one form per group ----------
  async function renderSettings() {
    const data = await client.request('/admin/config');
    const groups = Map.groupBy(data.items, (i) => i.group);
    const field = (i) => {
      const name = `name="${esc(i.key)}"`;
      if (i.type === 'bool') return `<label class="ws-check"><input type="checkbox" ${name} ${i.value === '1' ? 'checked' : ''}> ${esc(i.label)}</label>`;
      if (i.type.startsWith('choice:')) return `<label>${esc(i.label)} <select ${name}>${i.type.slice(7).split('|').map((x) => `<option ${x === i.value ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
      if (i.type === 'secret') return `<label>${esc(i.label)} <input type="password" ${name} autocomplete="new-password" placeholder="${i.is_set ? 'Saved. Type a new value to replace it' : 'Not set'}"></label>`;
      return `<label>${esc(i.label)} <input ${i.type === 'str' ? '' : 'type="number" step="any"'} ${name} value="${esc(i.value)}"></label>`;
    };
    const extra = {
      Payments: `<p class="muted">Razorpay webhook address: <code>${esc(location.origin)}/api/payments/razorpay/webhook</code><br>Webhook events: <code>payment.authorized</code>, <code>payment.captured</code>, <code>order.paid</code></p>
        <label>UPI QR image for manual payments ${data.admin_qr_image ? `<img src="${esc(client.apiBase + data.admin_qr_image)}" alt="Current UPI QR code" width="120">` : ''}<input type="file" id="ws-qr" accept="image/png,image/jpeg,image/webp"></label>`,
      'Email (Hostinger)': `<p class="muted">Email is ${data.email_configured ? 'connected' : 'not connected'}. <button type="button" class="btn btn-sm btn-ghost" id="ws-test-email">Send me a test email</button></p>`,
    };
    view.innerHTML = [...groups].map(([group, items]) => `
      <details class="ws-card" style="margin-bottom:12px" ${group === 'Payments' ? 'open' : ''}>
        <summary><strong>${esc(group)}</strong></summary>
        <form class="ws-form">${items.map(field).join('')}${extra[group] || ''}<button class="btn btn-sm btn-primary">Save ${esc(group)}</button></form>
      </details>`).join('');
    view.querySelectorAll('form').forEach((form) => (form.onsubmit = async (e) => {
      e.preventDefault();
      const body = {};
      for (const el of form.querySelectorAll('[name]')) {
        if (el.type === 'checkbox') body[el.name] = el.checked ? '1' : '0';
        else if (el.type !== 'password' || el.value) body[el.name] = el.value.trim();
      }
      try {
        await client.request('/admin/config', { method: 'POST', body });
        form.querySelectorAll('[type=password]').forEach((el) => { if (el.value) { el.value = ''; el.placeholder = 'Saved. Type a new value to replace it'; } });
        notify('Settings saved');
      } catch (err) { notify(err.message, true); }
    }));
    view.querySelector('#ws-qr').onchange = async (e) => {
      const form = new FormData();
      form.append('qr', e.target.files[0]);
      try { await client.request('/admin/settings/qr', { method: 'POST', form }); notify('QR image saved'); renderSettings(); } catch (err) { notify(err.message, true); }
    };
    view.querySelector('#ws-test-email').onclick = async () => {
      try { await client.request('/admin/config/test-email', { method: 'POST', body: {} }); notify('Test email sent to ' + user.email); } catch (err) { notify(err.message, true); }
    };
  }


  async function renderSos() {
    const data = await client.request('/admin/sos');
    const items = data.items || [];
    view.innerHTML = !items.length
      ? `<div class="ws-card muted">No SOS alerts. All clear!</div>`
      : `<div class="ws-card ws-table-wrap"><table class="ws-table"><thead><tr><th>User</th><th>Message</th><th>Status</th><th>Action</th></tr></thead><tbody>
          ${items.map((s) => `<tr><td><strong>${esc(s.name || s.user_id)}</strong></td><td>${esc(s.message || '')}</td><td>${esc(s.status)}</td><td>${s.status === 'open' ? `<button class="btn btn-sm btn-primary" data-sos="${s.id}">Mark handled</button>` : 'Done'}</td></tr>`).join('')}
        </tbody></table></div>`;
    view.querySelectorAll('[data-sos]').forEach((b) => (b.onclick = async () => {
      try { await client.request(`/admin/sos/${b.dataset.sos}/handle`, { method: 'POST', body: {} }); notify('SOS marked handled'); renderSos(); } catch (e) { notify(e.message, true); }
    }));
  }

  loadTab(activeTab);
}
