import fs from 'node:fs';
import { build } from 'esbuild';

const out = 'deploy/dist/admin/';
fs.rmSync(out, { recursive: true, force: true });
await build({ entryPoints: ['src/admin/main.tsx'], bundle: true, minify: true, outdir: out, jsx: 'automatic', format: 'esm', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@/lib': './src/admin/lib' }, logLevel: 'warning' });
fs.writeFileSync(out + 'index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tanzib Studio — Admin</title><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/admin/main.css"><style>body{margin:0}.admin-login,.admin-loading{min-height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;padding:24px}</style></head><body><div id="root"></div><script type="module" src="/admin/main.js"></script></body></html>`);
console.log('admin', fs.readdirSync(out).join(' '));
