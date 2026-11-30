// README images: the real site in headless Chrome, written to .github/readme/.
// Same DevTools-over-WebSocket approach as scripts/ci/smoke.mjs, so there is nothing to install.
// The clock is frozen and every URL names its year, so a rerun gives the same pictures (the gold "now" ring
// sits at the same moment on every print). Reduced motion, so each print is fully developed. The app is not
// changed: each picture is the real page, cropped; the gallery, the pair and the social card lay those crops
// out on a small HTML page and capture it once more. (Crops go through such a page too: Chrome's own
// screenshot clip comes out wrong when the page is emulated at 2x pixels.)
//   hero.webp            Eastport as the page prints it: months, row note, caption
//   gallery.webp         six other coasts, the same year
//   rows.webp            Eastport in moon days and in clock days
//   phone.webp           the whole page on a phone, one row tapped and read back
//   social-preview.png   1280 x 640, for the repo's social card (uploaded by hand in Settings)
//   node scripts/readme/shots.mjs          (CHROME=path to override the browser; DRAFT=dir also keeps each crop as PNG)
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = `${root}.github/readme`, PORT = 5188, YEAR = 2027, DRAFT = process.env.DRAFT;
const CHROME = process.env.CHROME || ['google-chrome', 'google-chrome-stable', 'chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((c) => { try { return c.includes('/') ? existsSync(c) : (execFileSync(process.platform === 'win32' ? 'where' : 'which', [c], { stdio: 'pipe' }), true); } catch { return false; } });
if (!CHROME) { console.error('No Chrome found; set CHROME.'); process.exit(1); }
mkdirSync(out, { recursive: true }); if (DRAFT) mkdirSync(DRAFT, { recursive: true });

const NOW = Date.UTC(YEAR, 4, 21, 17, 0); // the frozen moment: May 21, 17:00 UTC
const P = {
  eastport: { id: '8410140', label: 'Eastport, Maine' },
  stlouis: { id: '8747437', label: 'St. Louis Bay, Mississippi' },
  anchorage: { id: '9455920', label: 'Anchorage, Alaska' },
  honolulu: { id: '1612340', label: 'Honolulu, Hawaii' },
  seattle: { id: '9447130', label: 'Seattle, Washington' },
  keywest: { id: '8724580', label: 'Key West, Florida' },
  sanfrancisco: { id: '9414290', label: 'San Francisco, California' },
};
const GALLERY = ['stlouis', 'anchorage', 'honolulu', 'seattle', 'keywest', 'sanfrancisco'];
const PAPER = '#ece6d8', INK = '#1c2a3d', SOFT = '#1c2a3dbb';

// ---- a tiny DevTools protocol client ----
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(`${tmpdir()}/yot-shots-`);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => { let e = ''; chrome.stderr.on('data', (d) => { e += d; const m = e.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start: ' + e)), 15000); });
const ws = new WebSocket(wsUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

// Freeze the clock (Date.now and new Date()) at NOW, still ticking forward from there.
const FREEZE = `(() => { const D = Date, off = ${NOW} - D.now();
  class F extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }
  globalThis.Date = F; })();`;

// A tab at a size. With q it opens the site and waits for the print; with html it lays out that page
// (h: 'auto' grows the tab to fit the page).
async function tab({ w, h, dpr = 1, mobile = false }, { q, html }) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, s); await send('Runtime.enable', {}, s);
  const size = (height) => send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: dpr, mobile }, s);
  await size(h === 'auto' ? 100 : h);
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, s);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, s);
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, s)).result.value;
  let box = null;
  if (q != null) {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: FREEZE }, s);
    await send('Page.navigate', { url: `http://localhost:${PORT}/${q}` }, s);
    let ready = false; for (let i = 0; i < 80 && !ready; i++) { await sleep(250); ready = await ev(`!!document.querySelector('#read')?.textContent.trim() && document.querySelector('#status').hidden`).catch(() => false); }
    if (!ready) throw new Error(`page did not load: ${q}`);
    await sleep(700);
    // The sheet's box, worked out the same way main.js place() does it.
    box = await ev(`(() => { const W = innerWidth, phone = W < 640;
      const top = document.querySelector('.hud').getBoundingClientRect().bottom + (phone ? 26 : 34), bottom = document.querySelector('footer').getBoundingClientRect().top - 40;
      const left = phone ? 40 : 76, right = phone ? 14 : 40, availW = W - left - right, w = Math.min(availW, (bottom - top) * 1.7), x0 = left + (availW - w) / 2;
      return { x0, y0: top, x1: x0 + w, y1: bottom }; })()`);
  } else {
    const { frameTree } = await send('Page.getFrameTree', {}, s);
    await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html }, s);
    await ev(`Promise.all([...document.images].map((i) => i.decode())).then(() => document.fonts.ready).then(() => true)`);
    await ev(MATCH_PAPER);
    if (h === 'auto') await size(Math.ceil(await ev('document.body.scrollHeight')));
    await sleep(200);
  }
  const shot = async (format = 'png', quality) => Buffer.from((await send('Page.captureScreenshot', { format, ...(quality ? { quality } : {}) }, s)).data, 'base64');
  const tap = async (x, y) => {
    if (mobile) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }, s); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, s); }
    else { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, s); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, s); }
    await sleep(400);
  };
  return { box, shot, tap, ev, close: () => send('Target.closeTarget', { targetId }) };
}

const STYLE = `html, body { margin: 0; background: ${PAPER}; color: ${INK}; font-family: Georgia, "Times New Roman", serif; overflow: hidden; }
  .fade { display: block; -webkit-mask-image: linear-gradient(to right, transparent, #000 18px, #000 calc(100% - 18px), transparent), linear-gradient(to bottom, transparent, #000 18px, #000 calc(100% - 18px), transparent);
    -webkit-mask-composite: source-in; mask-composite: intersect; }
  figure { margin: 0; } figcaption { text-align: center; } figcaption b { display: block; font-weight: 400; } figcaption i { color: ${SOFT}; }`;
// Lay the crops on the paper they were printed on: the page takes its colour from the first crop's corner.
const MATCH_PAPER = `(() => { const i = document.querySelector('img.fade'); if (!i) return; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1;
  g.drawImage(i, 0, 0, 4, 4, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; document.body.style.background = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; })()`;
const page = (body) => `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><body>${body}</body>`;
const dataUrl = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const save = (file, buf) => { writeFileSync(`${out}/${file}`, buf); console.log(`${file.padEnd(20)} ${(buf.length / 1024).toFixed(0).padStart(5)} KB`); };
const url = (k, rows) => `?station=${P[k].id}&year=${YEAR}${rows === 'clock' ? '&rows=clock' : ''}`;

// The page at a size, cropped around the sheet: pad.l/t/r/b in CSS px beyond its box
// (months sit to the left, the row note above, the caption below). Returns a PNG at the tab's pixel density.
async function crop(name, q, size, pad) {
  const t = await tab(size, { q });
  const full = await t.shot(), b = t.box; await t.close();
  const x = Math.round(b.x0 - pad.l), y = Math.round(b.y0 - pad.t), w = Math.round(b.x1 - b.x0 + pad.l + pad.r), h = Math.round(b.y1 - b.y0 + pad.t + pad.b);
  const c = await tab({ w, h, dpr: size.dpr || 1 }, { html: page(`<img src="${dataUrl(full)}" style="display:block;width:${size.w}px;height:${size.h}px;margin:${-y}px 0 0 ${-x}px">`) });
  const img = await c.shot(); await c.close();
  if (DRAFT) writeFileSync(`${DRAFT}/${name}.png`, img);
  return img;
}
async function compose(file, size, body, format, quality) {
  const t = await tab(size, { html: page(body) }); save(file, await t.shot(format, quality)); await t.close();
}

const server = spawn(process.execPath, ['scripts/serve.mjs', 'app', String(PORT)], { cwd: root, stdio: 'ignore' });
await sleep(800);
try {
  // Hero: Eastport as the page prints it, at 2x pixels, on a wider margin of paper.
  const hero = await crop('hero', url('eastport'), { w: 820, h: 980, dpr: 2 }, { l: 72, t: 30, r: 36, b: 36 }), M = 34;
  await compose('hero.webp', { w: hero.readUInt32BE(16) / 2 + 2 * M, h: hero.readUInt32BE(20) / 2 + 2 * M, dpr: 2 }, `<img class="fade" src="${dataUrl(hero)}" style="width:${hero.readUInt32BE(16) / 2}px;margin:${M}px">`, 'webp', 84);

  // Gallery: six more coasts, the same year, each sheet on a little of its own paper.
  const TILE = { w: 660, h: 900, dpr: 2 }, SHEET = { l: 12, t: 6, r: 12, b: 14 }, tiles = [];
  for (const k of GALLERY) tiles.push(await crop(k, url(k), TILE, SHEET));
  await compose('gallery.webp', { w: 1680, h: 'auto' }, `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:48px 56px;padding:60px 68px 56px">${GALLERY.map((k, i) =>
    `<figure><img class="fade" src="${dataUrl(tiles[i])}" style="width:100%"><figcaption style="margin-top:14px"><b style="font-size:26px">${P[k].label}</b><i style="font-size:19px">station ${P[k].id}</i></figcaption></figure>`).join('')}</div>`, 'webp', 80);

  // Rows: the same year at Eastport, laid out two ways.
  const LAB = { l: 76, t: 30, r: 50, b: 10 }, moon = await crop('eastport-moon', url('eastport'), TILE, LAB), clock = await crop('eastport-clock', url('eastport', 'clock'), TILE, LAB);
  const half = (img, a, b) => `<figure><img class="fade" src="${dataUrl(img)}" style="width:100%"><figcaption style="margin-top:12px"><b style="font-size:26px">${a}</b><i style="font-size:19px">${b}</i></figcaption></figure>`;
  await compose('rows.webp', { w: 1440, h: 'auto' }, `<div style="display:grid;grid-template-columns:1fr 1fr;gap:52px;padding:48px 56px 52px">${
    half(moon, 'Moon days', 'each row 24 h 50 min: the highs stack into columns')}${half(clock, 'Clock days', 'midnight to midnight: the highs slip later each day')}</div>`, 'webp', 80);

  // Phone: the whole page, one row tapped and read back.
  { const t = await tab({ w: 390, h: 844, dpr: 2, mobile: true }, { q: url('stlouis') }); await t.tap(390 * 0.55, (t.box.y0 + t.box.y1) / 2 + 24); await sleep(700); save('phone.webp', await t.shot('webp', 90)); await t.close(); }

  // Social card: the name, one line, three coasts.
  const NARROW = { w: 380, h: 1000, dpr: 1 }, three = ['eastport', 'stlouis', 'anchorage'], strips = [];
  for (const k of three) strips.push(await crop(`social-${k}`, url(k), NARROW, { l: 6, t: 6, r: 6, b: 10 }));
  await compose('social-preview.png', { w: 1280, h: 640 }, `<div style="display:flex;height:640px;align-items:center;justify-content:center;gap:44px">
    <div style="flex:0 0 440px"><div style="font-size:56px;line-height:1.05;white-space:nowrap">A Year of Tides</div>
      <p style="font-size:23px;line-height:1.45;margin:22px 0 0;color:${SOFT}">A year of predicted tides at a place you choose, printed as a sun print.</p>
      <p style="font-size:17px;font-style:italic;margin:30px 0 0;color:${SOFT}">Pale is high water.<br>${three.map((k) => P[k].label.split(',')[0]).join(', ')}, ${YEAR}</p></div>
    <div style="display:flex;gap:16px;height:500px">${strips.map((s) => `<img class="fade" src="${dataUrl(s)}" style="height:100%;width:auto">`).join('')}</div></div>`, 'png');
} finally { server.kill(); try { await send('Browser.close'); } catch { /* gone */ } chrome.kill(); }
await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may hold it a moment; it is in the temp folder */ }
