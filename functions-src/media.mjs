import { getStore } from '@netlify/blobs';

export default async function handler(req) {
  const m = /^\/media\/([a-f0-9-]{36})\.\w+$/.exec(new URL(req.url).pathname);
  if (!m) return new Response('Not found', { status: 404 });
  const r = await getStore({ name: 'media', consistency: 'strong' }).getWithMetadata(m[1], { type: 'arrayBuffer' });
  if (!r) return new Response('Not found', { status: 404 });
  return new Response(r.data, { headers: { 'content-type': r.metadata?.mime || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}
export const config = { path: '/media/*' };
