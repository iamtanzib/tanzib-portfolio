// Cloudflare Worker: renders the pages from the published content, streams media from R2 and runs the admin API.
// Bindings: ASSETS (static files), BUCKET (R2 tanzib-videos), STATS (D1 tanzib-analytics, optional). Secret: ADMIN_PASSWORD.
import tpl from './build/template.html';
import notFound from './build/404.html';
import defaults from './build/content.json';
import { render, llms } from '../src/render.mjs';
import { contentSchema } from './schema.ts';

const STATE = 'cms/state.json', VERSIONS = 'cms/versions.json';
const SEC = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN', 'permissions-policy': 'camera=(), microphone=(), geolocation=()' };
class E extends Error { constructor(s, m) { super(m); this.status = s; } }
const J = (v, s = 200, h = {}) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...SEC, ...h } });
const enc = new TextEncoder();
// IndexNow: Bing (and through it ChatGPT search, Copilot, Yandex) recrawls on publish. The key is public by design.
const INDEXNOW_KEY = '905bae3dbb8923e1c7d8bd45cf6bb759';
const indexNow = origin => fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(origin).host, key: INDEXNOW_KEY, urlList: [origin + '/', origin + '/work'] }) }).catch(() => {});
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// ---- Content state (R2 JSON). Cached per isolate for a few seconds so page views don't each hit R2.
let cache = { at: 0, state: null };
async function readState(env, fresh = false) {
  if (!fresh && cache.state && Date.now() - cache.at < 15000) return cache.state;
  const o = await env.BUCKET.get(STATE);
  const s = o ? await o.json() : { draft: defaults, published: defaults, revision: 0, updatedAt: null, publishedAt: null };
  cache = { at: Date.now(), state: s };
  return s;
}
async function writeState(env, s) { await env.BUCKET.put(STATE, JSON.stringify(s), { httpMetadata: { contentType: 'application/json' } }); cache = { at: Date.now(), state: s }; }

// ---- Auth: HMAC-signed expiring cookie.
const password = env => { if (!env.ADMIN_PASSWORD) throw new E(503, 'Set the ADMIN_PASSWORD secret first.'); return env.ADMIN_PASSWORD; };
async function sign(env, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(password(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(String(msg))));
}
const same = async (a, b) => { const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest('SHA-256', enc.encode(v)))); return crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(x, y) : hex(x) === hex(y); };
async function authed(req, env) {
  const m = /(?:^|; )tz_admin=(\d+)\.([a-f0-9]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && Number(m[1]) > Date.now() && env.ADMIN_PASSWORD && await same(m[2], await sign(env, m[1]));
}

// ---- Media from R2 with Range support. Only public prefixes are reachable.
const warming = new Set();
async function media(req, env, ctx, key) {
  if (!/^(portfolio|media)\/[\w./-]+$/.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const c = caches.default, hit = await c.match(req);
  if (hit) return hit;
  // Parse the Range header ourselves: phones (Safari above all) give up on a malformed Content-Range.
  const m = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim());
  const range = !m || (!m[1] && !m[2]) ? null : !m[1] ? { suffix: Number(m[2]) } : m[2] ? { offset: Number(m[1]), length: Number(m[2]) - Number(m[1]) + 1 } : { offset: Number(m[1]) };
  let obj;
  try { obj = await env.BUCKET.get(key, range ? { range } : { onlyIf: req.headers }); }
  catch { const head = await env.BUCKET.head(key); return new Response(null, { status: 416, headers: { 'content-range': `bytes */${head?.size ?? 0}` } }); }
  if (!obj) return env.MEDIA_FALLBACK ? Response.redirect(env.MEDIA_FALLBACK + key, 302) : new Response('Not found', { status: 404 });
  const h = new Headers(SEC);
  obj.writeHttpMetadata(h);
  h.set('etag', obj.httpEtag); h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=31536000, immutable');
  h.set('access-control-allow-origin', '*');
  if (!('body' in obj)) return new Response(null, { status: 304, headers: h });
  if (range) {
    const start = 'suffix' in range ? Math.max(0, obj.size - range.suffix) : range.offset;
    const end = 'length' in range ? Math.min(start + range.length, obj.size) - 1 : obj.size - 1;
    h.set('content-range', `bytes ${start}-${end}/${obj.size}`); h.set('content-length', String(end - start + 1));
    // Copy the whole file into this edge's cache once, so the next range requests don't cross the ocean to R2.
    if (obj.size < 500e6 && !warming.has(key)) { warming.add(key); ctx.waitUntil(env.BUCKET.get(key).then(full => full && c.put(new Request(req.url), new Response(full.body, { headers: { 'content-type': h.get('content-type') || 'application/octet-stream', 'content-length': String(full.size), 'cache-control': 'public, max-age=31536000, immutable', etag: obj.httpEtag, 'accept-ranges': 'bytes', 'access-control-allow-origin': '*' } }))).catch(() => {}).finally(() => warming.delete(key))); }
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set('content-length', String(obj.size));
  const res = new Response(obj.body, { headers: h });
  ctx.waitUntil(c.put(req, res.clone()).catch(() => {}));
  return res;
}

// ---- Admin API.
const EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' };
const slug = n => String(n || 'file').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';
const newKey = (name, mime) => `media/${crypto.randomUUID().slice(0, 8)}-${slug(name)}.${EXT[mime]}`;
const mediaItem = o => ({ id: o.key, name: o.customMetadata?.name || o.key.split('/').pop(), url: '/v/' + o.key, mime: o.httpMetadata?.contentType || '', size: o.size, created_at: o.uploaded });
const META = mime => ({ contentType: mime, cacheControl: 'public, max-age=31536000, immutable' });

async function saveDraft(env, value, revision) {
  const parsed = contentSchema.safeParse(value);
  if (!parsed.success) throw new E(400, parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).slice(0, 8).join('\n'));
  const s = await readState(env, true);
  if (s.revision !== revision) throw new E(409, 'A newer edit was saved somewhere else. Reload the page before saving.');
  const next = { ...s, draft: parsed.data, revision: revision + 1, updatedAt: new Date().toISOString() };
  await writeState(env, next);
  return { revision: next.revision, updatedAt: next.updatedAt };
}

async function api(req, env, path, ctx) {
  const url = new URL(req.url);
  if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new E(403, 'This action must come from your dashboard.');
  if (path === 'login' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!await same(String(b.password || ''), password(env))) { await new Promise(r => setTimeout(r, 900)); throw new E(401, 'Wrong password.'); }
    const exp = Date.now() + 14 * 864e5, secure = url.protocol === 'https:' ? ' Secure;' : '';
    return J({ ok: true }, 200, { 'set-cookie': `tz_admin=${exp}.${await sign(env, exp)}; Path=/; Max-Age=1209600; HttpOnly;${secure} SameSite=Strict` });
  }
  if (path === 'logout' && req.method === 'POST') return J({ ok: true }, 200, { 'set-cookie': 'tz_admin=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict' });
  if (path === 'session') return J({ ok: await authed(req, env) });
  if (!await authed(req, env)) throw new E(401, 'Sign in to continue.');

  if (path === 'state' && req.method === 'GET') return J(await readState(env, true));
  if (path === 'draft' && req.method === 'PUT') { const b = await req.json(); return J(await saveDraft(env, b.content, b.revision)); }
  if (path === 'publish' && req.method === 'POST') {
    const b = await req.json(), s = await readState(env, true);
    if (s.revision !== b.revision) throw new E(409, 'Save your latest draft before publishing.');
    const time = new Date().toISOString(), vo = await env.BUCKET.get(VERSIONS), versions = vo ? await vo.json() : [];
    versions.unshift({ id: crypto.randomUUID(), content: s.published, created_at: time, label: s.publishedAt ? 'Before publish on ' + time.slice(0, 10) : 'Original site' });
    await env.BUCKET.put(VERSIONS, JSON.stringify(versions.slice(0, 40)));
    await writeState(env, { ...s, published: { ...s.draft, updatedAt: time }, publishedAt: time });
    if (env.SITE_URL) ctx.waitUntil(indexNow(env.SITE_URL));
    return J({ publishedAt: time });
  }
  if (path === 'versions') { const vo = await env.BUCKET.get(VERSIONS); return J((vo ? await vo.json() : []).map(({ id, created_at, label }) => ({ id, created_at, label }))); }
  if (path === 'restore' && req.method === 'POST') {
    const b = await req.json(), vo = await env.BUCKET.get(VERSIONS), v = (vo ? await vo.json() : []).find(x => x.id === b.id);
    if (!v) throw new E(404, 'That version no longer exists.');
    return J(await saveDraft(env, v.content, b.revision));
  }
  if (path === 'media' && req.method === 'GET') {
    const list = await env.BUCKET.list({ prefix: 'media/', include: ['httpMetadata', 'customMetadata'], limit: 1000 });
    return J(list.objects.map(mediaItem).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))));
  }
  // Small files (images) in one request.
  if (path === 'media' && req.method === 'POST') {
    const mime = req.headers.get('content-type') || '';
    if (!EXT[mime]) throw new E(400, 'Choose an image or a video file (MP4, MOV, WebM).');
    const len = Number(req.headers.get('content-length') || 0);
    if (len > 90e6) throw new E(400, 'Large files go through the chunked uploader.');
    const name = decodeURIComponent(req.headers.get('x-file-name') || 'file').slice(0, 120);
    const o = await env.BUCKET.put(newKey(name, mime), req.body, { httpMetadata: META(mime), customMetadata: { name } });
    return J(mediaItem({ ...o, httpMetadata: { contentType: mime }, customMetadata: { name } }), 201);
  }
  // Big videos: R2 multipart upload in chunks the browser sends one by one.
  if (path === 'upload/start' && req.method === 'POST') {
    const b = await req.json();
    if (!EXT[b.type]) throw new E(400, 'Choose an MP4, MOV or WebM video.');
    const name = String(b.name || 'video').slice(0, 120), key = newKey(name, b.type);
    const up = await env.BUCKET.createMultipartUpload(key, { httpMetadata: META(b.type), customMetadata: { name } });
    return J({ key, uploadId: up.uploadId });
  }
  if (path === 'upload/part' && req.method === 'PUT') {
    const key = url.searchParams.get('key'), id = url.searchParams.get('uploadId'), n = Number(url.searchParams.get('part'));
    if (!/^media\//.test(key || '') || !id || !(n >= 1 && n <= 10000)) throw new E(400, 'Bad upload part.');
    const part = await env.BUCKET.resumeMultipartUpload(key, id).uploadPart(n, req.body);
    return J(part);
  }
  if (path === 'upload/complete' && req.method === 'POST') {
    const b = await req.json();
    if (!/^media\//.test(b.key || '')) throw new E(400, 'Bad upload.');
    const o = await env.BUCKET.resumeMultipartUpload(b.key, b.uploadId).complete(b.parts);
    return J(mediaItem({ ...o, httpMetadata: { contentType: b.type }, customMetadata: { name: b.name } }), 201);
  }
  if (path === 'upload/abort' && req.method === 'POST') { const b = await req.json(); if (/^media\//.test(b.key || '')) await env.BUCKET.resumeMultipartUpload(b.key, b.uploadId).abort().catch(() => {}); return J({ ok: true }); }
  if (path === 'media/delete' && req.method === 'POST') {
    const b = await req.json();
    if (!/^media\/[\w.-]+$/.test(b.id || '')) throw new E(400, 'Only uploaded files can be deleted here.');
    const s = await readState(env, true), used = JSON.stringify([s.draft, s.published]).includes('/v/' + b.id);
    if (used) throw new E(409, 'This file is still used on the site or in your draft. Remove it there first.');
    await env.BUCKET.delete(b.id);
    return J({ ok: true });
  }
  // Visit stats for the Visitors tab; rows older than 180 days are dropped here.
  if (path === 'stats' && req.method === 'GET') {
    if (!env.STATS) return J({ rows: [], off: true });
    const days = Math.min(180, Math.max(1, Number(url.searchParams.get('days')) || 7));
    await env.STATS.prepare('DELETE FROM visits WHERE ts < ?').bind(Date.now() - 180 * 864e5).run();
    const { results } = await env.STATS.prepare('SELECT * FROM visits WHERE ts > ? ORDER BY ts DESC LIMIT 5000').bind(Date.now() - days * 864e5).all();
    return J({ rows: results.map(r => ({ ...r, acts: JSON.parse(r.acts || '[]'), errs: JSON.parse(r.errs || '[]') })) });
  }
  throw new E(404, 'Not found.');
}

// ---- Anonymous visit beacon from src/track.js. Never fails loudly: a stats problem must not show on the site.
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|python|curl|wget/i;
const num = (v, max) => Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.round(+v))) : null;
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
function agent(ua) {
  const device = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Phone' : 'Desktop';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung' : /FBAN|FBAV|Instagram/.test(ua) ? 'In-app' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const os = /iPhone|iPad|iOS/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other';
  return { device, browser, os };
}
async function track(req, env) {
  const ua = req.headers.get('user-agent') || '', url = new URL(req.url);
  if (!env.STATS || req.headers.get('origin') !== url.origin || BOT.test(ua) || await authed(req, env)) return new Response(null, { status: 204 });
  const body = await req.text();
  if (body.length > 20000) return new Response(null, { status: 204 });
  let v; try { v = JSON.parse(body); } catch { return new Response(null, { status: 204 }); }
  if (!/^[\w-]{8,48}$/.test(v.id || '')) return new Response(null, { status: 204 });
  let ref = ''; try { const r = new URL(v.ref); if (r.host !== url.host) ref = r.host.replace(/^www\./, ''); } catch {}
  const q = new URLSearchParams(str(v.q, 300)), source = str(q.get('utm_source') || q.get('ref') || q.get('fbclid') && 'facebook' || q.get('gclid') && 'google ads' || '', 60);
  const { device, browser, os } = agent(ua), cf = req.cf || {};
  const list = (a, n, f) => JSON.stringify(Array.isArray(a) ? a.slice(0, n).map(f) : []);
  await env.STATS.prepare(`INSERT INTO visits (id, ts, updated, path, ref, source, country, city, device, browser, os, lang, width, ttfb, load_ms, lcp, active, scroll, acts, errs)
    VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)
    ON CONFLICT(id) DO UPDATE SET updated = ?2, ttfb = coalesce(?13, ttfb), load_ms = coalesce(?14, load_ms), lcp = coalesce(?15, lcp), active = max(coalesce(active, 0), ?16), scroll = max(coalesce(scroll, 0), ?17), acts = ?18, errs = ?19`)
    .bind(v.id, Date.now(), str(v.path, 80), ref, source, str(cf.country, 4), str(cf.city, 60), device, browser, os, str(v.lang, 20), num(v.w, 10000), num(v.ttfb, 600000), num(v.load, 600000), num(v.lcp, 600000), num(v.active, 86400) || 0, num(v.scroll, 100) || 0,
      list(v.acts, 40, x => ({ t: num(x?.t, 86400), a: str(x?.a, 80) })), list(v.errs, 10, x => str(x, 300))).run();
  return new Response(null, { status: 204 });
}

// ---- Pages.
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', ...SEC, ...extra } });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname, origin = env.SITE_URL || url.origin;
    try {
      if (p.startsWith('/api/admin/')) return await api(req, env, p.slice('/api/admin/'.length), ctx);
      if (p === '/api/t' && req.method === 'POST') return await track(req, env).catch(e => { console.error('stats failed', e?.stack || e); return new Response(null, { status: 204 }); });
      if (p === `/${INDEXNOW_KEY}.txt`) return new Response(INDEXNOW_KEY, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      if (p.startsWith('/v/')) return await media(req, env, ctx, decodeURIComponent(p.slice(3)));
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
      // One canonical host: send *.workers.dev visitors to the real domain once SITE_URL is set.
      if (env.SITE_URL && url.origin !== env.SITE_URL && !url.hostname.endsWith('localhost') && url.hostname !== '127.0.0.1') return Response.redirect(env.SITE_URL + p + url.search, 301);
      if (p === '/' || p === '/index.html' || p === '/work' || p === '/work/' || p === '/work.html') {
        if (p === '/index.html') return Response.redirect(origin + '/', 301);
        if (p !== '/' && p !== '/work') return Response.redirect(origin + '/work', 301);
        const s = await readState(env);
        if (url.searchParams.has('preview') && await authed(req, env)) {
          return html(render(tpl, s.draft, { origin, path: p }).replace('<head>', '<head><meta name="robots" content="noindex">'), 200, { 'cache-control': 'no-store' });
        }
        return html(render(tpl, s.published, { origin, path: p, square: /WhatsApp/i.test(req.headers.get('user-agent') || '') }), 200, { vary: 'User-Agent' });
      }
      if (p === '/robots.txt') return new Response(robots(origin), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      if (p === '/sitemap.xml') { const s = await readState(env); return new Response(sitemap(origin, s.publishedAt), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } }); }
      if (p === '/llms.txt' || p === '/llms-full.txt') { const s = await readState(env); return new Response(llms(s.published, origin), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } }); }
      if (p === '/admin') return Response.redirect(url.origin + '/admin/', 301);
      const res = await env.ASSETS.fetch(req);
      if (res.status === 404) return html(notFound, 404, { 'cache-control': 'no-store' });
      return res;
    } catch (e) {
      if (e instanceof E) return J({ error: e.message }, e.status);
      console.error('request failed', p, e?.stack || e);
      return p.startsWith('/api/') ? J({ error: 'Something went wrong. Please try again.' }, 500) : new Response('Something went wrong.', { status: 500 });
    }
  }
};

// Search engines and AI crawlers are welcome; the admin is not for indexing.
function robots(origin) {
  const bots = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'DuckAssistBot', 'meta-externalagent', 'Amazonbot', 'CCBot'];
  return `${bots.map(b => `User-agent: ${b}\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n`).join('\n')}
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;
}
function sitemap(origin, at) {
  const mod = (at || new Date().toISOString()).slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc><lastmod>${mod}</lastmod><priority>1.0</priority></url>
  <url><loc>${origin}/work</loc><lastmod>${mod}</lastmod><priority>0.8</priority></url>
</urlset>
`;
}
