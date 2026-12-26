import { SITE, LEARNING_PILLS, PRODUCTS } from './products.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const emailEl = document.getElementById('contact-email');
if (emailEl) {
  emailEl.textContent = SITE.supportEmail;
  emailEl.href = `mailto:${SITE.supportEmail}`;
}

const pillsEl = document.getElementById('learning-pills');
if (pillsEl) {
  pillsEl.innerHTML = LEARNING_PILLS.map(
    (p) => `
      <span class="learn-pill" style="background:${esc(p.bg)};color:${esc(p.color)}">
        <span aria-hidden="true">${esc(p.icon)}</span>
        ${esc(p.label)}
      </span>
    `
  ).join('');
}

const productsGrid = document.getElementById('products-grid');
if (productsGrid) {
  const statusLabel = { live: 'Live', beta: 'Beta', coming_soon: 'Coming soon' };
  productsGrid.innerHTML =
    PRODUCTS.map(
      (p) => `
      <article class="bento-card">
        <div class="bento-info">
          <div class="bento-top">
            <img class="product-logo" src="${esc(p.logo)}" alt="${esc(p.name)} logo">
            <div>
              <h3>${esc(p.name)}</h3>
              <small>${esc(p.category)} · ${esc(p.tagline)}</small>
            </div>
            <span class="status-pill status-${esc(p.status)}">${esc(statusLabel[p.status] || p.status)}</span>
          </div>
          <p class="bento-desc">${esc(p.description)}</p>
          <ul class="feat-grid">
            ${(p.features || []).map((f) => `<li>✓ ${esc(f)}</li>`).join('')}
          </ul>
          <div class="app-row">
            ${(p.apps || [])
              .map(
                (a) => `
              <a class="app-tile" href="${esc(a.href)}">
                ${a.icon ? `<img src="${esc(a.icon)}" alt="${esc(a.label)}">` : ''}
                <div>
                  <strong>${esc(a.label)}</strong>
                  <span>${esc(a.sub || 'Mobile App')}</span>
                </div>
              </a>
            `
              )
              .join('')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${(p.portals || [])
              .slice(0, 1)
              .map((pt) => `<a class="btn btn-primary" href="${esc(pt.href)}">Open ${esc(p.name)} ${esc(pt.label)} →</a>`)
              .join('')}
            <a class="btn btn-ghost" href="#portals">All Team Subdomains</a>
          </div>
        </div>
        <div class="bento-visual" style="background:linear-gradient(180deg, ${esc(p.accentSoft || '#eef2ff')} 0%, #ffffff 100%)">
          <div class="visual-stats">
            ${(p.stats || [])
              .map(
                (s) => `
              <div class="v-stat">
                <strong>${esc(s.value)}</strong>
                <span>${esc(s.label)}</span>
              </div>
            `
              )
              .join('')}
          </div>
          <img
            class="cutout-img"
            src="${esc(p.cutout || p.logo)}"
            alt="${esc(p.name)} tutor showcase"
          >
        </div>
      </article>
    `
    ).join('') +
    `
      <div class="future-slot">
        <div>
          <h3>More Eduantum Apps Plug Right In</h3>
          <p>Built on a modular product registry — add a new object to <code>eduantum-web/products.js</code> and it appears here with its own app cards &amp; admin subdomain.</p>
        </div>
        <a href="#portals" class="btn btn-ghost">View Subdomain Hub</a>
      </div>
    `;
}

const portalsGrid = document.getElementById('portals-grid');
if (portalsGrid) {
  portalsGrid.innerHTML = PRODUCTS.flatMap((p) =>
    (p.portals || []).map(
      (pt) => `
      <article class="portal-card">
        <span class="portal-tag">${esc(p.name)} · ${esc(pt.role)}</span>
        <h3>${esc(pt.label)}</h3>
        <p>${esc(pt.desc || 'Protected team workspace.')}</p>
        <code>${esc(pt.subdomain)}</code>
        <a class="btn" href="${esc(pt.href)}">Sign in →</a>
      </article>
    `
    )
  ).join('');
}
