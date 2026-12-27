// Small static server for local preview, and for hosts that run the site as a Node app.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { redirects } from './src/site.mjs';

const root = path.join(import.meta.dirname, 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };

export const server = createServer(async (req, res) => {
  const base = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' };
  const send = (status, headers, body) => { res.writeHead(status, { ...base, ...headers }); res.end(req.method === 'HEAD' ? undefined : body); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { Allow: 'GET, HEAD' });
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { return send(400, {}); }
  const to = redirects[url.endsWith('/') ? url : url + '/'];
  if (to) return send(301, { Location: to });
  const file = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(root + path.sep) || path.basename(file).startsWith('.')) return send(404, { 'Content-Type': types['.html'] }, await readFile(path.join(root, '404.html')));
  try {
    const ext = path.extname(file);
    return send(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=604800' }, await readFile(file));
  } catch (err) {
    if (err.code === 'EISDIR') return send(301, { Location: url.replace(/^\/+/, '/') + '/' });
    return send(404, { 'Content-Type': types['.html'] }, await readFile(path.join(root, '404.html')));
  }
});

if (process.argv[1] === import.meta.filename) {
  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => console.log(`Eduantum site on port ${port}`));
}
