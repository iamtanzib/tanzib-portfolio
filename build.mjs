// Builds the static assets (deploy/dist) and the Worker's inputs (worker/build). The Worker renders the pages.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { transformSync } from 'esbuild';
import { render, copyCatalog } from './src/render.mjs';

const S = 'src/', OUT = 'deploy/dist/', WB = 'worker/build/';
const read = f => fs.readFileSync(S + f, 'utf8');
const hash = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 10);
const data = JSON.parse(read('content.json'));

// Empty the folder rather than deleting it: wrangler dev watches it and Windows locks it.
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f !== 'admin') fs.rmSync(OUT + f, { recursive: true, force: true });
fs.mkdirSync(WB, { recursive: true });

const css = transformSync(['styles', 'premium', 'social', 'experience', 'pet', 'cms', 'overrides', 'luxe', 'studio', 'showcase', 'polish'].map(n => read(n + '.css')).join('\n'), { loader: 'css', minify: true }).code;
const js = transformSync(['cms', 'premium', 'social', 'app', 'showcase', 'experience', 'pet', 'luxe', 'studio', 'polish', 'track'].map(n => read(n + '.js')).join(';\n'), { minify: true, target: 'es2020' }).code;
const cssName = `site.${hash(css)}.css`, jsName = `site.${hash(js)}.js`;
fs.writeFileSync(OUT + cssName, css);
fs.writeFileSync(OUT + jsName, js);

// The main stylesheet loads without blocking, so the skeleton paints first. polish.js lifts the skeleton once it is in.
const assets = `<link rel="preload" href="/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/instrument-serif-italic-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/${cssName}" as="style">
  <link rel="stylesheet" href="/${cssName}" media="print" onload="this.media='all';document.documentElement.classList.add('css-ok')">
  <noscript><link rel="stylesheet" href="/${cssName}"></noscript>
  <script src="/${jsName}" defer></script>
  <link rel="preconnect" href="https://calendly.com"><link rel="preconnect" href="https://assets.calendly.com" crossorigin>`;
const tpl = read('template.html').replace('<!--HEAD-->', '<!--HEAD-->\n  ' + assets);
fs.writeFileSync(WB + 'template.html', tpl);
fs.writeFileSync(WB + 'content.json', JSON.stringify(data));
fs.writeFileSync(WB + 'copy-catalog.json', JSON.stringify(copyCatalog(read('template.html'))));

// 404 page: same look, no scripts needed.
fs.writeFileSync(WB + '404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | ${data.name}</title><link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml"><link rel="stylesheet" href="/${cssName}"></head>
<body class="nf"><main class="nf-box"><p class="eyebrow">404</p><h1>This page didn’t make the final cut.</h1><p>The link may be old or mistyped. The work is still here.</p><div class="nf-actions"><a class="button" href="/">Go to the homepage</a><a class="text-link" href="/work">See the work</a></div></main></body></html>`);

fs.cpSync(S + 'assets', OUT + 'assets', { recursive: true });
fs.cpSync(S + 'fonts', OUT + 'fonts', { recursive: true });
fs.copyFileSync(S + 'favicon.ico', OUT + 'favicon.ico');
fs.writeFileSync(OUT + 'site.webmanifest', JSON.stringify({ name: `${data.name}, video editor`, short_name: data.name, start_url: '/', display: 'standalone', background_color: data.appearance.background, theme_color: data.appearance.accent, icons: [{ src: '/assets/icon-192.png?v=2', sizes: '192x192', type: 'image/png' }, { src: '/assets/icon-512.png?v=2', sizes: '512x512', type: 'image/png' }] }));
fs.writeFileSync(OUT + '_headers', [
  '/site.*\n  Cache-Control: public, max-age=31536000, immutable',
  '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n  Access-Control-Allow-Origin: *',
  '/assets/*\n  Cache-Control: public, max-age=2592000',
  '/admin/*\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex, nofollow',
  '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN'
].join('\n') + '\n');
// Static copy for checking the markup without the Worker; the Worker never serves it.
fs.writeFileSync(WB + 'index.static.html', render(tpl, data, { origin: data.seo.url || '' }));
console.log(cssName, css.length, jsName, js.length);
