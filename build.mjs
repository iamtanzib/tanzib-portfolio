import fs from 'node:fs';
import crypto from 'node:crypto';
import { transformSync } from 'esbuild';
const S = 'src/', OUT = 'deploy/dist/';
const read = f => fs.readFileSync(S + f, 'utf8');
const hash = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 10);
const data = JSON.parse(read('content.json'));
data.booking = { ...data.booking, preload: false }; // Calendly iframe loads on hover/click, not on page load.

fs.writeFileSync('functions-src/default-content.json', JSON.stringify(data));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const css = transformSync(['styles', 'premium', 'social', 'experience', 'pet', 'cms', 'overrides', 'luxe', 'studio', 'showcase'].map(n => read(n + '.css')).join('\n'), { loader: 'css', minify: true }).code;
const js = transformSync(
  ['cms', 'premium', 'social', 'app', 'showcase', 'experience', 'pet', 'luxe', 'studio'].map(n => read(n + '.js')).join(';\n'),
  { minify: true, target: 'es2020' }).code;
const cssName = `site.${hash(css)}.css`, jsName = `site.${hash(js)}.js`;
fs.writeFileSync(OUT + cssName, css);
fs.writeFileSync(OUT + jsName, js);

const esc = v => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let html = read('template.html')
  .replace(/<link rel="stylesheet"[^>]*>\s*/g, '')
  .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<script src="[^"]*" defer><\/script>\s*/g, '')
  .replace(/<title>.*?<\/title>/, `<title>${esc(data.seo.title)}</title>`)
  .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(data.seo.description)}">`)
  .replace('</head>', `<meta property="og:title" content="${esc(data.seo.title)}"><meta property="og:description" content="${esc(data.seo.description)}">${data.seo.image ? `<meta property="og:image" content="${esc(data.seo.image)}">` : ''}
<link rel="preload" href="/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&display=swap" media="print" onload="this.media='all'">
<link rel="preconnect" href="https://pub-dd78fff1813b46d2a9deee8e5e7868be.r2.dev" crossorigin>
<link rel="dns-prefetch" href="https://assets.calendly.com"><link rel="dns-prefetch" href="https://calendly.com">
<link rel="stylesheet" href="/${cssName}">
<script src="/content.js" defer></script>
<script src="/${jsName}" defer></script>
</head>`);
if (data.seo.favicon) html = html.replace('href="assets/favicon.svg"', `href="${esc(data.seo.favicon)}"`).replace('type="image/svg+xml"', '');
fs.writeFileSync(OUT + 'index.html', html);
fs.writeFileSync(OUT + 'work.html', html);
fs.cpSync(S + 'assets', OUT + 'assets', { recursive: true });
fs.cpSync(S + 'fonts', OUT + 'fonts', { recursive: true });
fs.writeFileSync(OUT + 'robots.txt', 'User-agent: *\nAllow: /\n');
// Static hosts (Cloudflare Pages) serve this file; on Netlify the content function takes the path first.
fs.writeFileSync(OUT + 'content.js', `window.PORTFOLIO=${JSON.stringify(data).replace(/</g, '\\u003c')};`);
fs.writeFileSync(OUT + '_headers', '/site.*\n  Cache-Control: public, max-age=31536000, immutable\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/*\n  Cache-Control: public, max-age=604800\n/content.js\n  Cache-Control: public, max-age=0, must-revalidate\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n');
console.log(cssName, css.length, jsName, js.length, 'html', html.length);
