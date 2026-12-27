// Drawings used on the site. Decorative ones are hidden from screen readers.
export const bigE = `<svg class="big-e" viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-12 9 31 -9A32.3 32.3 0 1 0 0 32.3H27" fill="none" stroke="currentColor" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const phone = (img, alt, cls = '', eager = false) =>
  `<div class="phone ${cls}"><img src="/assets/${img}.webp" width="780" height="1688" alt="${alt}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}></div>`;

export const webArt = `<svg class="art" viewBox="0 0 420 300" role="img" aria-label="One web page shown on a desktop screen and on a phone">
<rect x="26" y="34" width="330" height="224" rx="12" fill="#fff"/><path d="M26 46a12 12 0 0 1 12-12h306a12 12 0 0 1 12 12v12H26z" fill="#17404a"/>
<circle cx="42" cy="46" r="3.5" fill="#c9ead8"/><circle cx="54" cy="46" r="3.5" fill="#c9ead8" opacity=".6"/><circle cx="66" cy="46" r="3.5" fill="#c9ead8" opacity=".35"/>
<rect x="46" y="74" width="46" height="8" rx="4" fill="#17404a"/><g fill="#c3d2d2"><rect x="214" y="75" width="26" height="6" rx="3"/><rect x="250" y="75" width="26" height="6" rx="3"/><rect x="286" y="75" width="26" height="6" rx="3"/></g>
<rect x="46" y="106" width="128" height="13" rx="4" fill="#17404a"/><rect x="46" y="126" width="96" height="13" rx="4" fill="#17404a"/><g fill="#c3d2d2"><rect x="46" y="150" width="120" height="6" rx="3"/><rect x="46" y="162" width="104" height="6" rx="3"/></g><rect x="46" y="180" width="62" height="20" rx="10" fill="#17404a"/>
<path d="M196 104h134a8 8 0 0 1 8 8v98H188v-98a8 8 0 0 1 8-8z" fill="#c9ead8"/><circle cx="304" cy="134" r="14" fill="#fff"/><path d="M188 210v-26l42-38 38 34 24-20 46 38v12z" fill="#2c6470"/><path d="M188 210v-10l42-54 20 18-34 46z" fill="#17404a"/>
<g fill="#e9f3ee"><rect x="46" y="224" width="88" height="34"/><rect x="146" y="224" width="88" height="34"/><rect x="246" y="224" width="92" height="34"/></g>
<rect x="300" y="112" width="96" height="172" rx="15" fill="#0d2a30"/><rect x="305" y="117" width="86" height="162" rx="11" fill="#fff"/><rect x="314" y="128" width="26" height="6" rx="3" fill="#17404a"/><rect x="314" y="144" width="62" height="9" rx="3" fill="#17404a"/><rect x="314" y="157" width="46" height="9" rx="3" fill="#17404a"/><rect x="314" y="174" width="68" height="5" rx="2.5" fill="#c3d2d2"/><rect x="314" y="183" width="56" height="5" rx="2.5" fill="#c3d2d2"/>
<rect x="314" y="196" width="40" height="14" rx="7" fill="#17404a"/><rect x="314" y="220" width="68" height="46" rx="6" fill="#c9ead8"/><path d="M314 266v-14l20-18 17 15 10-8 21 18v1a6 6 0 0 1-6 6z" fill="#2c6470"/></svg>`;

const bars = [38, 46, 42, 58, 66, 61, 79, 92];
export const dataArt = `<svg class="art" viewBox="0 0 420 300" role="img" aria-label="Example bar chart, drawn with sample data, showing monthly orders rising from 38 in January to 92 in August">
<rect x="26" y="26" width="368" height="248" rx="12" fill="#fff"/>
<text x="48" y="58" font-size="16" font-weight="600" fill="#10292e">Orders have more than doubled</text><text x="48" y="78" font-size="12.5" fill="#4c6468">Orders per month, sample data</text>
${bars.map((v, i) => `<rect x="${50 + i * 41}" y="${240 - v * 1.35}" width="29" height="${v * 1.35}" rx="4" fill="${i === 7 ? '#17404a' : '#a9d3c0'}"/><text x="${64.5 + i * 41}" y="258" font-size="12" text-anchor="middle" fill="#4c6468">${'JFMAMJJA'[i]}</text>`).join('')}
<text x="64.5" y="${233 - 38 * 1.35}" font-size="13" font-weight="600" text-anchor="middle" fill="#10292e">38</text><text x="351.5" y="${233 - 92 * 1.35}" font-size="13" font-weight="600" text-anchor="middle" fill="#10292e">92</text></svg>`;
