import { getStore } from '@netlify/blobs';
import { purgeCache } from '@netlify/functions';
import crypto from 'node:crypto';
import defaults from './default-content.json';
import { contentSchema } from './cms-validation.ts';

class E extends Error { constructor(s, m) { super(m); this.status = s; } }
const store = () => getStore({ name: 'cms', consistency: 'strong' });
const media = () => getStore({ name: 'media', consistency: 'strong' });
const J = (v, s = 200, h = {}) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
const password = () => { const p = process.env.ADMIN_PASSWORD; if (!p) throw new E(503, 'Admin password is not configured.'); return p; };
const sign = exp => crypto.createHmac('sha256', password()).update(String(exp)).digest('hex');
const eq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const authed = req => { const m = /(?:^|; )tz_admin=(\d+)\.([a-f0-9]{64})/.exec(req.headers.get('cookie') || ''); return !!m && Number(m[1]) > Date.now() && eq(m[2], sign(m[1])); };
const sha = v => crypto.createHash('sha256').update(v).digest('hex');

// shortcut: read-modify-write without compare-and-swap, single owner; add a lock if several editors appear.
async function readState() {
  const s = await store().get('state', { type: 'json' });
  return s || { draft: defaults, published: defaults, revision: 0, updatedAt: null, publishedAt: null };
}
async function saveDraft(value, revision) {
  const parsed = contentSchema.safeParse(value);
  if (!parsed.success) throw new E(400, parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).slice(0, 8).join('\n'));
  const state = await readState();
  if (state.revision !== revision) throw new E(409, 'A newer edit was saved elsewhere. Reload before saving.');
  const updatedAt = new Date().toISOString();
  await store().setJSON('state', { ...state, draft: parsed.data, revision: revision + 1, updatedAt });
  return { revision: revision + 1, updatedAt };
}
async function publish(revision) {
  const state = await readState();
  if (state.revision !== revision) throw new E(409, 'Save your latest draft before publishing.');
  const time = new Date().toISOString();
  const versions = (await store().get('versions', { type: 'json' })) || [];
  versions.unshift({ id: crypto.randomUUID(), content: state.published, created_at: time, label: state.publishedAt ? 'Previous published version' : 'Original portfolio' });
  await store().setJSON('versions', versions.slice(0, 50));
  await store().setJSON('state', { ...state, published: state.draft, publishedAt: time });
  try { await purgeCache({ tags: ['content'] }); } catch {}
  return { publishedAt: time };
}
const listVersions = async () => ((await store().get('versions', { type: 'json' })) || []).map(({ id, created_at, label }) => ({ id, created_at, label }));
async function restore(id, revision) {
  const v = ((await store().get('versions', { type: 'json' })) || []).find(x => x.id === id);
  if (!v) throw new E(404, 'Version not found.');
  return saveDraft(v.content, revision);
}
const listMedia = async () => ((await store().get('media-index', { type: 'json' })) || []).filter(m => !m.archived);
const EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
async function uploadMedia(req) {
  const mime = req.headers.get('content-type') || '';
  if (!EXT[mime]) throw new E(400, 'Choose an image, MP4 or WebM file.');
  const body = await req.arrayBuffer();
  if (!body.byteLength || body.byteLength > 4 * 1024 * 1024) throw new E(400, 'Upload up to 4 MB. Use a hosted video link for larger files.');
  let name = 'media'; try { name = decodeURIComponent(req.headers.get('x-file-name') || 'media').slice(0, 200); } catch {}
  const id = crypto.randomUUID(), url = `/media/${id}.${EXT[mime]}`;
  await media().set(id, body, { metadata: { mime } });
  const index = (await store().get('media-index', { type: 'json' })) || [];
  const item = { id, name, url, mime, size: body.byteLength, created_at: new Date().toISOString(), archived: 0 };
  await store().setJSON('media-index', [item, ...index]);
  return item;
}
async function archiveMedia(id) {
  const index = (await store().get('media-index', { type: 'json' })) || [];
  await store().setJSON('media-index', index.map(m => m.id === id ? { ...m, archived: 1 } : m));
  return { archived: true };
}

export default async function handler(req) {
  try {
    const path = new URL(req.url).pathname.replace(/^\/api\/admin\/?/, '');
    if (req.method !== 'GET' && req.headers.get('origin') !== new URL(req.url).origin) throw new E(403, 'This action must come from your dashboard.');
    if (path === 'login' && req.method === 'POST') {
      const b = await req.json();
      if (!eq(sha(String(b.password || '')), sha(password()))) { await new Promise(r => setTimeout(r, 800)); throw new E(401, 'Wrong password.'); }
      const exp = Date.now() + 7 * 864e5;
      return J({ ok: true }, 200, { 'set-cookie': `tz_admin=${exp}.${sign(exp)}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Strict` });
    }
    if (path === 'logout' && req.method === 'POST') return J({ ok: true }, 200, { 'set-cookie': 'tz_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
    if (path === 'session') return J({ ok: authed(req) });
    if (!authed(req)) throw new E(401, 'Sign in to continue.');
    if (path === 'state' && req.method === 'GET') return J({ ...await readState(), user: { displayName: 'Owner' } });
    if (path === 'draft' && req.method === 'PUT') { const b = await req.json(); return J(await saveDraft(b.content, b.revision)); }
    if (path === 'publish' && req.method === 'POST') { const b = await req.json(); return J(await publish(b.revision)); }
    if (path === 'versions' && req.method === 'GET') return J(await listVersions());
    if (path === 'restore' && req.method === 'POST') { const b = await req.json(); return J(await restore(b.id, b.revision)); }
    if (path === 'media' && req.method === 'GET') return J(await listMedia());
    if (path === 'media' && req.method === 'POST') return J(await uploadMedia(req), 201);
    if (path === 'media/archive' && req.method === 'POST') { const b = await req.json(); return J(await archiveMedia(b.id)); }
    throw new E(404, 'Not found.');
  } catch (e) {
    if (e instanceof E) return J({ error: e.message }, e.status);
    console.error('admin api failed', e?.message);
    return J({ error: 'The change could not be saved. Please try again.' }, 500);
  }
}
export const config = { path: '/api/admin/*' };
