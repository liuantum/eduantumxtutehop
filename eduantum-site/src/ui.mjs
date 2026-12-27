// Pieces of interface used as illustrations. They are drawn in HTML and filled with sample data.
export const logo = (tag = 'span') => `<${tag} class="logo">eduantum<i>.</i></${tag}>`;
const tick = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10"/><path d="m5.8 10.4 2.9 2.8 5.6-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const arrow = '<svg class="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 4.5 16.5 10 11 15.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const phone = (img, alt, cls = '', eager = false) => `<div class="phone ${cls}"><img src="/assets/app/${img}.webp" width="585" height="1200" alt="${alt}"${eager ? '' : ' loading="lazy"'}></div>`;
export const person = (img, w, h, alt, cls = '', eager = false) => `<img class="person ${cls}" src="/assets/people/${img}.webp" width="${w}" height="${h}" alt="${alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;

const deco = (cls, inner) => `<div class="ui ${cls}" aria-hidden="true">${inner}</div>`;
const bars = (v, hot) => `<div class="bars">${v.map((n, i) => `<i style="height:${n}%"${i === hot ? ' class="hot"' : ''}></i>`).join('')}</div>`;

export const ordersCard = (cls = '') => deco(cls, `<small>Orders this week</small><b class="num">248</b>${bars([42, 55, 48, 66, 60, 100, 82], 5)}<div class="axis"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>`);
export const checksCard = (cls = '') => deco(cls, `<b>Ready to launch</b><ul>${['Every link tested', 'Readable on phones', 'Forms reach your inbox'].map((t) => `<li>${tick}${t}</li>`).join('')}</ul>`);
export const enquiryCard = (cls = '') => deco('row ' + cls, `<span class="badge">1</span><div><b>New enquiry</b><small>From your website, just now</small></div>`);
export const codeCard = (cls = '') => deco(cls, `<small>Today’s start code</small><b class="code">8048</b>`);
export const chatCard = (cls = '') => deco('chat ' + cls, `<p>Can we move Friday’s class to 6?</p><p class="me">Yes, 6 works for me.</p>`);
export const briefCard = (cls = '') => deco('chat ' + cls, `<p>We’d like to be live before March.</p><p class="me">Let’s see what fits in the first release.</p>`);
export const feeCard = (cls = '') => deco('row ' + cls, `${tick}<div><b>Class completed</b><small>Fee released to the tutor</small></div>`);

export const site = (cls = '') => `<div class="browser ${cls}" aria-hidden="true"><div class="bar"><i></i><i></i><i></i><span>yourbusiness.in</span></div><div class="view"><div class="vnav"><b>Oakline</b><span>Rooms</span><span>Studio</span><span>Contact</span></div><div class="vhero"><div><strong>Homes with room to breathe</strong><p>Interiors planned around how you live.</p><em>See our rooms</em></div>${room}</div><div class="vrow"><span>Living rooms</span><span>Kitchens</span><span>Bedrooms</span></div></div></div>`;
const room = `<svg viewBox="0 0 300 220" preserveAspectRatio="xMidYMax slice"><path fill="#f3c9b8" d="M0 0h300v220H0z"/><path fill="#c98d74" d="M0 172h300v48H0z"/><path fill="#fff3ea" d="M196 22h74v92h-74z"/><path fill="#a9cfe0" d="M202 28h62v80h-62z"/><path stroke="#fff3ea" stroke-width="5" d="M233 28v80"/><circle cx="78" cy="58" r="25" fill="#ff4a2e"/><rect x="38" y="118" width="146" height="50" rx="16" fill="#2c4a4c"/><rect x="26" y="134" width="30" height="48" rx="12" fill="#3a6063"/><rect x="166" y="134" width="30" height="48" rx="12" fill="#3a6063"/><rect x="52" y="140" width="118" height="28" rx="9" fill="#3a6063"/><path fill="#1c3132" d="M44 180h7v14h-7zM172 180h7v14h-7z"/><path fill="#fff3ea" d="M236 172h32l-5 30h-22z"/><path fill="none" stroke="#2f6b4a" stroke-width="6" stroke-linecap="round" d="M252 172c0-28-4-38-16-50M252 168c0-24 5-34 18-42M252 170v-56"/></svg>`;

export const dashboard = (cls = '') => `<div class="dash ${cls}" aria-hidden="true"><div class="dtop"><b>Sales overview</b><span>October</span></div><div class="dnums"><div><small>Orders</small><b>1,084</b></div><div><small>Average order</small><b>₹412</b></div><div><small>Repeat buyers</small><b>38%</b></div></div><div class="dmain"><div><small>Orders by week</small>${bars([58, 64, 61, 88, 100], 4)}<div class="axis"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div></div><div><small>Top products</small><ul class="hb">${[['Filter coffee', 100], ['Banana chips', 74], ['Mixture', 61], ['Murukku', 40]].map(([n, w]) => `<li><span>${n}</span><i style="width:${w}%"></i></li>`).join('')}</ul></div></div></div>`;

const minis = {
  slots: `<b>Dr. Rao, Tuesday</b><div class="slots">${['9:30', '10:00', '10:30', '11:00', '11:30', '12:00'].map((t, i) => `<span class="${i === 2 ? 'on' : i === 0 || i === 4 ? 'off' : ''}">${t}</span>`).join('')}</div><em>Book 10:30</em>`,
  sales: `<small>Best days for sales</small>${bars([44, 38, 52, 60, 78, 100, 90], 5)}<div class="axis"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div><p class="flag">Rice flour is running low</p>`,
  attendance: `<b>Class 9 Maths, 5 pm</b><ul class="att">${[['Diya', 1], ['Kabir', 1], ['Nila', 0], ['Rohan', 1]].map(([n, p]) => `<li>${n}<span class="${p ? 'yes' : 'no'}">${p ? 'Present' : 'Absent'}</span></li>`).join('')}</ul>`,
  menu: `<b>Today’s menu</b><ul class="att">${[['Masala dosa', '₹90'], ['Lemon rice', '₹80'], ['Filter coffee', '₹30']].map(([n, p]) => `<li>${n}<span>${p}</span></li>`).join('')}</ul><em>Request a table</em>`,
  rooms: `<div class="rm">${room}</div><b>Two-bedroom flat, Whitefield</b><em>Ask about this room</em>`,
  jobs: `<b>Job 214, AC not cooling</b><ol class="trail"><li class="done">Request received</li><li class="done">Technician assigned</li><li class="now">On the way</li><li>Invoice sent</li></ol>`,
};
export const mini = (k) => deco('mini', minis[k]);
