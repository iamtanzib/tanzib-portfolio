import fs from 'node:fs';
import { build } from 'esbuild';

const out = 'deploy/dist/admin/';
fs.mkdirSync(out, { recursive: true });
await build({ entryPoints: ['src/admin/main.tsx'], bundle: true, minify: true, outdir: out, jsx: 'automatic', format: 'esm', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning' });
fs.writeFileSync(out + 'index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Site manager</title><link rel="icon" href="/assets/favicon.svg?v=2"><link rel="stylesheet" href="/admin/main.css"></head><body><div id="root"></div><script type="module" src="/admin/main.js"></script></body></html>`);
console.log('admin', fs.readdirSync(out).join(' '));
