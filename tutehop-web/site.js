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

// Parent and tutor guides share one place on the page. Without this script both are simply shown in full.
const tabs = [...document.querySelectorAll('.switch [role=tab]')];
if (tabs.length) {
  document.querySelector('.switch').hidden = false;
  const show = (tab, focus) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') show(tabs[(i + 1) % tabs.length], true);
    });
  });
  const pick = () => show(tabs.find((t) => '#' + t.getAttribute('aria-controls') === location.hash) || tabs[0]);
  pick();
  window.addEventListener('hashchange', () => {
    if (tabs.some((t) => '#' + t.getAttribute('aria-controls') === location.hash)) {
      pick();
      document.querySelector(location.hash).scrollIntoView();
    }
  });
}

// Version and size of the Android apps, written by build-android.sh when they are built.
const metas = document.querySelectorAll('[data-app]');
if (metas.length) {
  fetch('/downloads/apps.json').then((r) => (r.ok ? r.json() : null)).then((apps) => {
    for (const el of metas) {
      const a = apps && apps[el.dataset.app];
      if (a) el.textContent = `Version ${a.version}, ${Math.round(a.bytes / 1048576)} MB, ${el.textContent}`;
    }
  }).catch(() => {});
}
