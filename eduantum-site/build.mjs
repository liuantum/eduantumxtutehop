// Builds the static site into dist/. No dependencies.
import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { site, nav, services, redirects } from './src/site.mjs';
import { pages } from './src/pages.mjs';
import { logo } from './src/ui.mjs';

const root = import.meta.dirname;
const out = path.join(root, 'dist');
const version = async (f) => createHash('sha256').update(await readFile(path.join(root, 'public/assets', f))).digest('hex').slice(0, 8);
const css = `/assets/site.css?v=${await version('site.css')}`;
const js = `/assets/site.js?v=${await version('site.js')}`;
const icon = async (f) => `/assets/${f}?v=${await version(f)}`;
const icons = { svg: await icon('icon.svg'), png: await icon('icon-96.png'), apple: await icon('icon-180.png'), share: await icon('share.png') };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const list = (items) => `<ul>${items.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>`;

const org = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Organization', name: site.name, alternateName: 'Eduantum', description: 'EdTech company that builds education platforms, apps and websites', url: site.origin + '/', logo: site.origin + '/assets/icon-512.png', email: site.email,
  founder: { '@type': 'Person', name: site.founder, jobTitle: site.founderRole },
  address: { '@type': 'PostalAddress', streetAddress: site.address.slice(0, 2).join(', ') + ', Electronic City', addressLocality: 'Bengaluru', addressRegion: 'Karnataka', postalCode: '560100', addressCountry: 'IN' },
});

const render = (p) => {
  const url = site.origin + p.path;
  const current = p.section || p.path;
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site.origin}${icons.share}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${icons.png}" type="image/png" sizes="96x96"><link rel="icon" href="${icons.svg}" type="image/svg+xml" sizes="any"><link rel="apple-touch-icon" href="${icons.apple}"><link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/host-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}">
${p.path === '/' ? `<script type="application/ld+json">${org}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap"><a class="home" href="/" aria-label="Eduantum, home">${logo()}</a><button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav" aria-label="Main">${nav.map(([h, t]) => `<a href="${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn" href="/contact/"${current === '/contact/' ? ' aria-current="page"' : ''}>Start a project</a></nav></div></header>
<main id="main">${p.body}</main>
<footer><div class="wrap"><div class="cols">
<p><img class="mark" src="/assets/mark.svg" width="602" height="505" alt="" loading="lazy">EdTech platforms, apps and websites from Electronic City, Bengaluru.</p>
<div><h2>Services</h2>${list(services.map((s) => [`/services/${s.slug}/`, s.name]))}<h2 style="margin-top:26px">Products</h2>${list([['/products/tutehop/', 'Tutehop'], ['/products/edvitta/', 'Edvitta']])}</div>
<div><h2>Company</h2>${list([['/about/', 'About'], ['/process/', 'How we work'], ['/who-we-help/', 'Who we help'], ['/platforms/', 'What we build'], ['/learning/', 'Learning plans'], ['/faq/', 'Questions']])}</div>
<div><h2>Contact</h2><ul><li><a href="mailto:${site.email}">${site.email}</a></li></ul><address>${site.address.join('<br>')}</address></div>
</div><div class="base"><span>© ${site.year} ${site.name}</span><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div></div><div class="giant" aria-hidden="true">${logo()}</div></footer>
<script src="${js}"></script>
</body>
</html>
`;
};

await rm(out, { recursive: true, force: true });
await cp(path.join(root, 'public'), out, { recursive: true });
for (const p of pages) {
  const file = path.join(out, p.path.endsWith('/') ? p.path + 'index.html' : p.path);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, render(p));
}
const listed = pages.filter((p) => !p.noindex);
await writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((p) => `  <url><loc>${site.origin}${p.path}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`);
// Old addresses become small redirect pages, so they work on any static host.
for (const [from, to] of Object.entries(redirects)) {
  await mkdir(path.join(out, from), { recursive: true });
  await writeFile(path.join(out, from, 'index.html'), `<!doctype html><html lang="en-IN"><meta charset="utf-8"><title>This page has moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${site.origin}${to}"><meta http-equiv="refresh" content="0;url=${to}"><p>This page has moved to <a href="${to}">${to}</a>.</p></html>\n`);
}
console.log(`Built ${pages.length} pages into dist/`);
