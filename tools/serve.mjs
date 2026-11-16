// Local web server for site/ that answers like Cloudflare does: /flash-anzan is served from
// site/flash-anzan.html, /es/flash-anzan from site/es/flash-anzan.html, and unknown addresses get
// the nearest 404.html (site/es/404.html under /es/, else site/404.html) with status 404.
// Run: node tools/serve.mjs [port]   then open http://localhost:8000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../site/', import.meta.url));
const PORT = Number(process.argv[2]) || 8000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.xml': 'application/xml' };

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  let status = 200;
  if (!path.extname(file) && fs.existsSync(`${file}.html`)) file += '.html';
  // /es redirects to /es/, as on Cloudflare.
  if (file.startsWith(ROOT) && fs.existsSync(path.join(file, 'index.html')) && !p.endsWith('/')) { res.writeHead(307, { location: `${p}/` }); res.end(); return; }
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // The nearest 404.html: /es/nope gets site/es/404.html, other addresses site/404.html.
    const near = path.join(ROOT, p.split('/')[1] || '', '404.html');
    file = near.startsWith(ROOT) && fs.existsSync(near) ? near : path.join(ROOT, '404.html');
    status = 404;
  }
  res.writeHead(status, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`serving site/ at http://localhost:${PORT}`));
