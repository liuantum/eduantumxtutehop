'use strict';
document.documentElement.classList.add('js');

const menu = document.getElementById('menu');
const nav = document.getElementById('nav');
if (menu && nav) {
  const toggle = (open) => {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); menu.focus(); }
  });
}

// Tutor earnings. The platform fee is set in Admin, so read the live value and keep 15% only as a fallback.
const fee = document.getElementById('fee');
if (fee) {
  let percent = 15;
  let gst = false;
  const rupees = (n) => '₹' + n.toLocaleString('en-IN');
  const draw = () => {
    const gross = Number(fee.value);
    document.getElementById('fee-now').textContent = rupees(gross);
    document.getElementById('keep').textContent = rupees(Math.round(gross * (100 - percent) / 100));
    document.getElementById('fee-note').textContent =
      `After Tutehop's ${percent}% fee on each completed class${gst ? ', before GST on that fee' : ''}. You set your own price.`;
  };
  fee.addEventListener('input', draw);
  draw();
  fetch('/api/config').then((r) => (r.ok ? r.json() : null)).then((c) => {
    if (!c || !Number.isFinite(c.commission_percent)) return;
    percent = c.commission_percent;
    gst = !!c.gst;
    draw();
  }).catch(() => {});
}
