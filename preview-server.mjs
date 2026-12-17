// Local preview: serves deploy/dist and mimics the /content.js function with default content.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, root = path.join(here, 'deploy/dist'), port = Number(process.env.PORT || 4321);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/content.js') {
    res.writeHead(200, { 'content-type': 'text/javascript' });
    return res.end(`window.PORTFOLIO=${fs.readFileSync(path.join(here, 'functions-src/default-content.json'), 'utf8').replace(/</g, '\u003c')};`);
  }
  if (p === '/' ) p = '/index.html';
  if (p === '/work') p = '/work.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`preview on http://127.0.0.1:${port}`));
