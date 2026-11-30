// Side by side for a ruling: the desktop sheet as it is (wide, capped at 1.7:1) and as a portrait sheet (3:4).
// Copies app/ to a temp folder, changes only the aspect cap in place(), serves both, and shoots each in
// headless Chrome, moon days and clock days. Nothing in app/ changes. Writes PNGs to the folder given
// (default: a temp folder) and prints their paths.
//   node scripts/compare/portrait.mjs [outDir]
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = process.argv[2] || mkdtempSync(join(tmpdir(), 'portrait-'));
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync);
mkdirSync(out, { recursive: true });

const tmp = mkdtempSync(join(tmpdir(), 'portrait-app-')), main = join(tmp, 'src', 'main.js');
cpSync(join(root, 'app'), tmp, { recursive: true });
const src = readFileSync(main, 'utf8'), patched = src.replace('availH * 1.7)', 'availH * 0.75)');
if (patched === src) throw new Error('aspect cap not found in place(); update this script');
writeFileSync(main, patched);

const serve = (dir, port) => spawn(process.execPath, [join(root, 'scripts', 'serve.mjs'), dir, String(port)], { stdio: 'ignore' });
const servers = [serve(join(root, 'app'), 5191), serve(tmp, 5192)];
await new Promise((r) => setTimeout(r, 800));

const shots = [];
try {
  for (const [w, h] of [[1440, 900], [1280, 720]]) for (const rows of ['moon', 'clock']) for (const [name, port] of [['wide', 5191], ['portrait', 5192]]) {
    const file = join(out, `${w}x${h}-${rows}-${name}.png`);
    execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-prefers-reduced-motion', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${w},${h}`, '--virtual-time-budget=15000',
      `--screenshot=${file}`, `http://localhost:${port}/?station=8410140&year=2027&rows=${rows}`], { stdio: 'ignore' });
    shots.push(file);
  }
} finally { for (const s of servers) s.kill(); }
console.log(shots.join('\n'));
