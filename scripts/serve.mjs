// Tiny static server (no dependencies).  node scripts/serve.mjs [dir] [port]   default: sketches 5173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const a = process.argv.slice(2), isNum = (x) => /^[0-9]+$/.test(x);
const root = resolve(a.find((x) => !isNum(x)) ?? 'sketches'), port = Number(a.find(isNum) ?? 5173);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = resolve(root, '.' + p);
  if (f !== root && !f.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }
  catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`${root} at http://localhost:${port}/`));
