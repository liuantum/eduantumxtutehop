// Checks the built site: every internal link and anchor resolves, page metadata is unique, and old addresses redirect.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './build.mjs';
import { pages } from './src/pages.mjs';
import { site, redirects } from './src/site.mjs';
import { server } from './server.mjs';

await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const get = (u) => fetch(base + u, { redirect: 'manual' });
try {
  const html = new Map();
  for (const p of pages) {
    const res = await get(p.path);
    assert.equal(res.status, 200, p.path);
    html.set(p.path, await res.text());
  }
  for (const key of ['title', 'description']) assert.equal(new Set(pages.map((p) => p[key])).size, pages.length, `duplicate ${key}`);
  let links = 0;
  for (const [from, text] of html) {
    assert.equal(text.match(/<h1[\s>]/g)?.length, 1, `${from} needs one h1`);
    assert.doesNotMatch(text, /undefined|\[object/, from);
    for (const img of text.match(/<img [^>]*>/g) || []) assert.match(img, /alt="/, `${from}: ${img}`);
    for (const [, url] of text.replace(/&amp;/g, '&').matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const [target, hash] = url.split('#');
      const clean = target.split('?')[0];
      if (!html.has(clean)) assert.equal((await get(target)).status, 200, `${from} links to ${url}`);
      if (hash) assert.ok(html.get(clean).includes(`id="${hash}"`), `${from}: missing anchor ${url}`);
      links++;
    }
  }
  for (const [old, to] of Object.entries(redirects)) for (const u of [old, old.slice(0, -1)]) {
    const res = await get(u);
    assert.equal(res.status, 301); assert.equal(res.headers.get('location'), to);
  }
  for (const u of ['/favicon.ico', '/site.webmanifest', ...JSON.parse(await (await get('/site.webmanifest')).text()).icons.map((i) => i.src)]) assert.equal((await get(u)).status, 200, u);
  assert.equal((await get('/about')).headers.get('location'), '/about/');
  assert.equal((await get('/nope/')).status, 404);
  for (const u of ['/..%2f..%2fpackage.json', '/.htaccess', '/%zz']) assert.ok((await get(u)).status >= 400, u);
  const map = await (await get('/sitemap.xml')).text();
  for (const p of pages) assert.equal(map.includes(`<loc>${site.origin}${p.path}</loc>`), !p.noindex);
  for (const [old, to] of Object.entries(redirects)) assert.ok((await readFile(new URL(`./dist${old}index.html`, import.meta.url), 'utf8')).includes(`url=${to}`), old);
  console.log(`OK: ${pages.length} pages, ${links} links`);
} finally { server.close(); }
