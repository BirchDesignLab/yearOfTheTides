// Tiny static server (no dependencies).  node scripts/serve.mjs [dir] [port] [--lan]   default: sketches 5173
// --lan also listens on this computer's network address, so a phone on the same wifi can open the page.
// Only for trying the page on a real phone at home; it serves the folder to anyone on that network while it runs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { resolve, extname, sep } from 'node:path';
const a = process.argv.slice(2), lan = a.includes('--lan'), args = a.filter((x) => x !== '--lan'), isNum = (x) => /^[0-9]+$/.test(x);
const root = resolve(args.find((x) => !isNum(x)) ?? 'sketches'), port = Number(args.find(isNum) ?? 5173);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = resolve(root, '.' + p);
  if (f !== root && !f.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }
  catch { res.writeHead(404).end('not found'); }
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`${root} at http://localhost:${port}/`);
  if (lan) for (const nets of Object.values(networkInterfaces())) for (const n of nets ?? []) if (n.family === 'IPv4' && !n.internal) console.log(`  on this network: http://${n.address}:${port}/`);
});
