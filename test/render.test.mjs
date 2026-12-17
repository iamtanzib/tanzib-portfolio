// node --test test/  (run after `npm run build`, which writes worker/build/)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { render, llms, copyCatalog } from '../src/render.mjs';

const tpl = fs.readFileSync('worker/build/template.html', 'utf8');
const data = JSON.parse(fs.readFileSync('src/content.json', 'utf8'));
const page = (d = data, path = '/') => render(tpl, d, { origin: 'https://example.com', path });

test('head: title, canonical, share image and parseable JSON-LD', () => {
  const html = page();
  assert.match(html, new RegExp(`<title>${data.seo.title.replace(/[|&]/g, c => c === '&' ? '&amp;' : '\\|')}</title>`));
  assert.match(html, /<link rel="canonical" href="https:\/\/example.com\/">/);
  assert.match(html, /og:image" content="https:\/\/example.com\/assets\/og-share.jpg"/);
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1]);
  const types = ld['@graph'].map(n => n['@type']);
  for (const t of ['WebSite', 'ProfilePage', 'Person', 'ItemList']) assert.ok(types.includes(t), t);
  // FAQ markup only when the FAQ is on the page (Google requires the answers to be visible).
  const graph = on => JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(page({ ...data, sections: { ...data.sections, faq: on } }))[1])['@graph'];
  assert.equal(graph(true).find(n => n['@type'] === 'FAQPage').mainEntity.length, data.faq.length);
  assert.ok(!graph(false).some(n => n['@type'] === 'FAQPage'));
});

test('content crawlers can read without JavaScript', () => {
  const html = page();
  assert.equal((html.match(/<details>/g) || []).length, data.faq.length);
  assert.ok(html.includes(data.testimonials[0].text.slice(0, 40).replace(/’/g, '’')));
  assert.ok(html.includes(data.projects[0].title));
  assert.ok(!html.includes('<!--FAQ-->') && !html.includes('<!--STATS-->') && !html.includes('<!--HEAD-->'));
});

test('admin text edits, escaping and hidden sections', () => {
  const html = page({ ...data, copy: { 'hero-title': 'One\n<Two>', 'faq-title': 'Asked & answered' }, sections: { ...data.sections, pricing: false } });
  assert.match(html, /<span class="line"><span>One<\/span><\/span><span class="line"><span>&lt;Two&gt;<\/span><\/span>/);
  assert.match(html, /data-cms-text="faq-title">Asked &amp; answered</);
  assert.match(html, /<section[^>]*id="pricing" hidden/);
  assert.match(html, /<a href="#pricing" hidden>/);
});

test('WhatsApp gets the square share image', () => {
  const html = render(tpl, data, { origin: 'https://example.com', square: true });
  assert.match(html, /og:image" content="https:\/\/example.com\/assets\/og-square-v2.jpg"/);
  assert.match(html, /og:image:width" content="600"/);
});

test('/work gets its own title and canonical', () => {
  const html = page(data, '/work');
  assert.match(html, /<link rel="canonical" href="https:\/\/example.com\/work">/);
});

test('copy catalog lists every editable line once', () => {
  const keys = copyCatalog(fs.readFileSync('src/template.html', 'utf8')).map(c => c.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.includes('hero-title') && keys.includes('process-3-text'));
});

test('llms.txt names the person and every tab', () => {
  const t = llms(data, 'https://example.com');
  assert.ok(t.startsWith(`# ${data.name}`));
  for (const c of data.categories) assert.ok(t.includes(c.label));
});

test('full name in Google data, first name on the wordmark, favicon.ico linked', () => {
  const html = page({ ...data, name: 'Tanzib Sajib' });
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1])['@graph'];
  assert.equal(ld.find(n => n['@type'] === 'Person').name, 'Tanzib Sajib');
  assert.deepEqual(ld.find(n => n['@type'] === 'WebSite').alternateName, ['Tanzib', 'example.com']);
  assert.match(html, /<span data-short-name>Tanzib<\/span><span class="brand-dot">/);
  assert.ok(!html.includes('<span data-short-name>Tanzib Sajib'));
  assert.match(html, /profile:last_name" content="Sajib"/);
  assert.match(html, /<link rel="icon" href="\/favicon.ico" sizes="48x48">/);
});
