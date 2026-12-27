// Builds the static site into dist/. No dependencies.
import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { site, nav, services, redirects } from './src/site.mjs';
import { pages } from './src/pages.mjs';

const root = import.meta.dirname;
const out = path.join(root, 'dist');
const version = async (f) => createHash('sha256').update(await readFile(path.join(root, 'public/assets', f))).digest('hex').slice(0, 8);
const css = `/assets/site.css?v=${await version('site.css')}`;
const js = `/assets/site.js?v=${await version('site.js')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const list = (items) => `<ul>${items.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>`;

const org = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Organization', name: site.name, url: site.origin + '/', logo: site.origin + '/assets/icon-512.png', email: site.email,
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
<meta property="og:type" content="website"><meta property="og:site_name" content="${site.name}"><meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site.origin}/assets/share.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#12343c">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="preload" href="/assets/outfit.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/assets/figtree.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}">
${p.path === '/' ? `<script type="application/ld+json">${org}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/assets/logo.svg" width="658" height="180" alt="Eduantum Technologies, home"></a><button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav" aria-label="Main">${nav.map(([h, t]) => `<a href="${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn" href="/contact/"${current === '/contact/' ? ' aria-current="page"' : ''}>Contact us</a></nav></div></header>
<main id="main">${p.body}</main>
<footer class="dark"><div class="wrap"><div class="cols">
<div><a class="logo" href="/"><img src="/assets/logo-light.svg" width="658" height="180" alt="Eduantum Technologies, home" loading="lazy"></a><p class="soft" style="max-width:24em">App development, web design and data analysis from Electronic City, Bengaluru.</p></div>
<div><h2>Services</h2>${list(services.map((s) => [`/services/${s.slug}/`, s.name]))}</div>
<div><h2>Company</h2>${list([['/about/', 'About'], ['/products/tutehop/', 'Tutehop'], ['/products/#edvitta', 'Edvitta'], ['/learning/', 'Learning plans']])}</div>
<div><h2>Contact</h2><ul><li><a href="mailto:${site.email}">${site.email}</a></li></ul><address class="soft" style="margin-top:8px">${site.address.join('<br>')}</address></div>
</div><div class="base soft"><span>© ${site.year} ${site.name}</span><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div></div></footer>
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
// Apache/LiteSpeed rules, used when dist/ is uploaded to Hostinger's public_html.
await writeFile(path.join(out, '.htaccess'), `ErrorDocument 404 /404.html
Options -Indexes
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
${Object.entries(redirects).map(([a, b]) => `RewriteRule ^${a.slice(1, -1)}/?$ ${b} [R=301,L]`).join('\n')}
<IfModule mod_headers.c>
Header set X-Content-Type-Options "nosniff"
Header set Referrer-Policy "strict-origin-when-cross-origin"
Header set X-Frame-Options "SAMEORIGIN"
<FilesMatch "\\.(webp|png|svg|woff2|css|js)$">
Header set Cache-Control "public, max-age=604800"
</FilesMatch>
<FilesMatch "\\.html$">
Header set Cache-Control "no-cache"
</FilesMatch>
</IfModule>
`);
console.log(`Built ${pages.length} pages into dist/`);
