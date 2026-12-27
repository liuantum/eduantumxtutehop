// Shared safe same-origin proxy helper for Cloudflare Pages Functions.
// Requires explicit env.API_ORIGIN (no hardcoded live URL, prevents open-proxy/SSRF).

const SAFE_PUBLIC_UPLOAD = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const STRIPPED_REQ_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'proxy-authorization',
  'proxy-authenticate',
  'x-forwarded-host',
  'x-original-url',
  'x-rewrite-url',
]);
const ALLOWED_PATH_PREFIXES = ['/api/', '/uploads/', '/socket.io/'];

export function resolveApiOrigin(env) {
  const raw = String(env?.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  const isLocal = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (u.protocol === 'https:') return u;
  if (u.protocol === 'http:' && isLocal && env?.ALLOW_LOCAL_UPSTREAM === '1') return u;
  return null;
}

export function isSafeProxyPath(pathname) {
  if (typeof pathname !== 'string') return false;
  if (!ALLOWED_PATH_PREFIXES.some((p) => pathname.startsWith(p))) return false;
  if (pathname.includes('\\') || pathname.includes('\0')) return false;
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return false; }
  if (decoded.includes('..') || decoded.includes('\\') || decoded.includes('\0')) return false;
  if (pathname.startsWith('/uploads/')) {
    const name = pathname.slice('/uploads/'.length);
    return SAFE_PUBLIC_UPLOAD.test(name);
  }
  return true;
}

export async function proxyToApi(context, { fetchImpl = globalThis.fetch } = {}) {
  const upstreamOrigin = resolveApiOrigin(context.env);
  if (!upstreamOrigin) {
    return new Response(JSON.stringify({ error: 'API upstream is not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const incomingUrl = new URL(context.request.url);
  if (!isSafeProxyPath(incomingUrl.pathname)) {
    return new Response(JSON.stringify({ error: 'Invalid request path' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  // Build target strictly from validated upstream origin + validated pathname + search.
  const targetUrl = new URL(incomingUrl.pathname + incomingUrl.search, upstreamOrigin.origin);
  if (targetUrl.origin !== upstreamOrigin.origin) {
    return new Response(JSON.stringify({ error: 'Invalid request target' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const headers = new Headers();
  for (const [k, v] of context.request.headers.entries()) {
    if (!STRIPPED_REQ_HEADERS.has(k.toLowerCase())) {
      headers.set(k, v);
    }
  }
  headers.set('Host', upstreamOrigin.host);
  headers.set('Origin', incomingUrl.origin);

  const method = context.request.method;
  const init = {
    method,
    headers,
    redirect: 'manual',
    ...(method === 'GET' || method === 'HEAD' ? {} : { body: context.request.body, duplex: 'half' }),
  };

  try {
    const upstreamRes = await fetchImpl(targetUrl.toString(), init);
    const outHeaders = new Headers(upstreamRes.headers);
    outHeaders.delete('transfer-encoding');
    outHeaders.set('X-Content-Type-Options', outHeaders.get('X-Content-Type-Options') || 'nosniff');
    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: outHeaders,
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Upstream service unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
}
