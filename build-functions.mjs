import fs from 'node:fs';
import { build } from 'esbuild';

fs.rmSync('deploy/functions', { recursive: true, force: true });
await build({ entryPoints: ['functions-src/api.mjs', 'functions-src/content.mjs', 'functions-src/media.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node20',
  outdir: 'deploy/functions', outExtension: { '.js': '.mjs' }, minify: true, logLevel: 'warning',
  banner: { js: "import{createRequire as __cr}from'module';const require=__cr(import.meta.url);" } });
console.log('functions', fs.readdirSync('deploy/functions').join(' '));
