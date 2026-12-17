import { getStore } from '@netlify/blobs';
import defaults from './default-content.json';

export default async function handler() {
  let c = defaults;
  try { const s = await getStore({ name: 'cms', consistency: 'strong' }).get('state', { type: 'json' }); if (s?.published) c = s.published; } catch {}
  return new Response(`window.PORTFOLIO=${JSON.stringify(c).replace(/</g, '\\u003c')};`, { headers: {
    'content-type': 'text/javascript; charset=utf-8', 'x-content-type-options': 'nosniff',
    'cache-control': 'public, max-age=0, must-revalidate',
    'netlify-cdn-cache-control': 'public, s-maxage=60, stale-while-revalidate=600', 'cache-tag': 'content' } });
}
export const config = { path: '/content.js' };
