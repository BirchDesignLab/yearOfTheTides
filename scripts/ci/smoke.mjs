// CI: open the real site in headless Chrome at desktop and true phone sizes, and make sure it prints.
// Drives Chrome over the DevTools protocol with Node's built-in WebSocket, so there is nothing to install.
// For each case: emulate the device (phones get touch, a real 390 px viewport, 3x pixels), ask for
// reduced motion so the print is fully developed, load, wait for the reading, then check:
//   the place loaded, the reading is filled in, no error is showing, a renderer was chosen, the sheet is inked
//   blue and the margin round it is not, nothing overflows the screen sideways, no console errors or uncaught exceptions,
//   and tapping a row reads that day back. Where a case asks, the poster is made (the print rendered offscreen, type over
//   it) and must come back with the print, the place as its title, and both files ready to save. On desktop, also: with About open the arrow keys leave the year alone
//   (the panel is modal), and the focused print steps to a day with the down arrow. Two cases force the 2D print
//   (no WebGL; WebGL whose shader will not compile) and must report it, print, and read a day back all the same.
// Screenshots land in ci-out/ for the workflow to upload. Writes a Markdown table to the job summary.
//   node scripts/ci/smoke.mjs            (CHROME=path to override the browser)
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = `${root}ci-out`, PORT = 5199;
const CHROME = process.env.CHROME || ['google-chrome', 'google-chrome-stable', 'chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((c) => { try { return c.includes('/') ? existsSync(c) : (execFileSync(process.platform === 'win32' ? 'where' : 'which', [c], { stdio: 'pipe' }), true); } catch { return false; } });
if (!CHROME) { console.error('No Chrome found; set CHROME.'); process.exit(1); }
mkdirSync(out, { recursive: true });

const CASES = [
  { name: 'desktop-default', w: 1280, h: 800, dpr: 1, q: '', keys: true, poster: true },
  { name: 'desktop-boston-clock-2027', w: 1440, h: 900, dpr: 1, q: '?station=8443970&year=2027&rows=clock' },
  { name: 'phone-eastport', w: 390, h: 844, dpr: 3, mobile: true, q: '?station=8410140', poster: true },
  { name: 'small-phone-honolulu-2030', w: 320, h: 640, dpr: 2, mobile: true, q: '?station=1612340&year=2030' },
  // The 2D print, forced: a phone with no WebGL at all, and a computer whose WebGL will not build the shader.
  { name: 'phone-2d-no-webgl', w: 390, h: 844, dpr: 2, mobile: true, q: '?station=8410140', force2d: 'no-webgl' },
  { name: 'desktop-2d-shader-fails', w: 1440, h: 900, dpr: 1, q: '?station=9414290&rows=clock', force2d: 'shader-fails', poster: true },
];
// Run before the page's own scripts: getContext gives no WebGL, or WebGL whose shaders never compile.
const FORCE_2D = {
  'no-webgl': `(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; })();`,
  'shader-fails': `(() => { for (const C of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext].filter(Boolean)) { const p = C.prototype.getShaderParameter;
    C.prototype.getShaderParameter = function (s, n) { return n === this.COMPILE_STATUS ? false : p.call(this, s, n); }; } })();`,
};
// How much of the sheet is inked blue and how much of the margin round it is not, read off the print canvas
// (copied onto a 2D canvas, so it works for either renderer).
const INK = `(() => { const cv = document.querySelector('#print'), v = (k) => parseFloat(document.documentElement.style.getPropertyValue('--sheet-' + k)), k = cv.width / innerWidth;
  const x0 = v('x'), x1 = x0 + v('w'), y0 = v('y0'), y1 = v('y1'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, blue = (x, y) => { const i = (Math.round(y * k) * c.width + Math.round(x * k)) * 4; return d[i + 2] - d[i] > 30; };
  let ink = 0, n = 0, out = 0, m = 0;
  for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { n++; if (blue(x0 + (x1 - x0) * (0.03 + 0.94 * i / 39), y0 + (y1 - y0) * (0.03 + 0.94 * j / 39))) ink++; }
  for (let j = 0; j < 40; j++) for (const x of [x0 - 6, x1 + 6]) { m++; if (blue(x, y0 + (y1 - y0) * j / 39)) out++; }
  return { ink: ink / n, out: out / m }; })()`;

// ---- a tiny DevTools protocol client ----
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(`${tmpdir()}/yot-chrome-`);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => { let e = ''; chrome.stderr.on('data', (d) => { e += d; const m = e.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start: ' + e)), 15000); });
const ws = new WebSocket(wsUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(), listeners = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } else listeners.forEach((f) => f(m)); });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const server = spawn(process.execPath, ['scripts/serve.mjs', 'app', String(PORT)], { cwd: root, stdio: 'ignore' });
await sleep(800);
const rows = []; let failed = 0;
try {
  for (const c of CASES) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [], onMsg = (m) => {
      if (m.sessionId !== s) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`.trim());
    };
    listeners.push(onMsg);
    await send('Runtime.enable', {}, s); await send('Log.enable', {}, s); await send('Page.enable', {}, s);
    await send('Emulation.setDeviceMetricsOverride', { width: c.w, height: c.h, deviceScaleFactor: c.dpr, mobile: !!c.mobile }, s);
    if (c.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, s);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, s);
    if (c.force2d) await send('Page.addScriptToEvaluateOnNewDocument', { source: FORCE_2D[c.force2d] }, s);
    await send('Page.navigate', { url: `http://localhost:${PORT}/${c.q}` }, s);
    const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, s)).result.value;
    let ready = false; for (let i = 0; i < 60 && !ready; i++) { await sleep(250); ready = await ev(`!!document.querySelector('#read')?.textContent.trim()`).catch(() => false); }
    await sleep(600);
    const st = await ev(`(() => { const st = document.querySelector('#status'); return { name: document.querySelector('#name').textContent, read: document.querySelector('#read').textContent,
      render: document.body.dataset.render || 'none', status: st.hidden ? '' : st.textContent, overflow: document.documentElement.scrollWidth - innerWidth, vw: innerWidth,
      offscreen: [...document.querySelectorAll('header *, footer button, footer .chip, footer p')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1); }).map((e) => e.id || e.textContent.trim().slice(0, 20)) }; })()`);
    const ink = await ev(INK).catch(() => null), printProblems = [];
    if (!ink || ink.ink < 0.25) printProblems.push(`sheet not inked (${ink ? Math.round(ink.ink * 100) + '% blue' : 'unreadable'})`);
    else if (ink.out > 0.05) printProblems.push(`ink outside the sheet (${Math.round(ink.out * 100)}% of the margin)`);
    if (c.force2d && st.render !== '2d') printProblems.push(`forced 2D but rendered ${st.render}`);
    if (ink) st.render += `, ink ${Math.round(ink.ink * 100)}%`;
    const shot = await send('Page.captureScreenshot', { format: 'png' }, s); writeFileSync(`${out}/${c.name}.png`, Buffer.from(shot.data, 'base64'));
    // Tap the middle of the print and expect that day read back.
    const y = c.h * 0.5, x = c.w * 0.55;
    if (c.mobile) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }, s); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, s); }
    else { await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, s); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, s); }
    await sleep(300);
    const day = await ev(`document.querySelector('#day').textContent`);
    if (/high|low/.test(day)) { const tap = await send('Page.captureScreenshot', { format: 'png' }, s); writeFileSync(`${out}/${c.name}-tap.png`, Buffer.from(tap.data, 'base64')); }
    const key = async (k, code, keyCode) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: keyCode }, s); };
    const keyProblems = [];
    if (c.keys) {
      // About is modal: ArrowRight behind it must not change the year; Escape closes it.
      const y0 = await ev(`document.querySelector('#year').textContent`);
      await ev(`document.querySelector('#about-btn').focus(), document.querySelector('#about-btn').click()`); await sleep(300);
      await key('ArrowRight', 'ArrowRight', 39); await sleep(400);
      const open = await ev(`!!document.querySelector('dialog.about-panel[open]')`), y1 = await ev(`document.querySelector('#year').textContent`);
      if (!open) keyProblems.push('About did not open'); if (y1 !== y0) keyProblems.push(`ArrowRight behind About changed the year ${y0} to ${y1}`);
      await key('Escape', 'Escape', 27); await sleep(200);
      if (await ev(`!!document.querySelector('dialog[open]')`)) keyProblems.push('Escape did not close About');
      if (await ev(`document.activeElement?.id`) !== 'about-btn') keyProblems.push('focus did not return to About');
      // The print takes the keyboard: Escape puts the tapped day back, ArrowDown picks one again.
      await ev(`document.querySelector('#marks').focus()`); await key('Escape', 'Escape', 27); await sleep(100);
      if (/high|low/.test(await ev(`document.querySelector('#day').textContent`))) keyProblems.push('Escape did not put the day back');
      await key('ArrowDown', 'ArrowDown', 40); await key('ArrowDown', 'ArrowDown', 40); await sleep(300);
      if (!/high|low/.test(await ev(`document.querySelector('#day').textContent`))) keyProblems.push('ArrowDown on the print did not read a day');
    }
    const posterProblems = [];
    if (c.poster) {
      // The poster: made on click, offscreen; the panel shows it with the place as its title, and both saves are ready.
      await ev(`document.querySelector('#poster').click()`);
      let done = null; for (let i = 0; i < 120 && !done; i++) { await sleep(250); done = await ev(`(() => { const d = document.querySelector('dialog.poster'), n = d?.querySelector('.poster-note')?.textContent || '';
        return d?.dataset.ms ? 'made' : /did not/.test(n) ? n : null; })()`); }
      const pst = await ev(`(() => { const d = document.querySelector('dialog.poster'), svg = d?.querySelector('.poster-sheet svg'), r = svg?.getBoundingClientRect();
        return { open: !!d?.open, render: d?.dataset.render, ms: Number(d?.dataset.ms), image: !!svg?.querySelector('image[href]'), texts: [...(svg?.querySelectorAll('text') || [])].map((t) => t.textContent),
          ready: [...(d?.querySelectorAll('[data-a=png], [data-a=svg], [data-a=print]') || [])].every((b) => !b.disabled), aspect: r ? r.width / r.height : 0, inside: r ? r.right <= innerWidth + 1 && r.left >= -1 : false }; })()`);
      if (done !== 'made') posterProblems.push(`poster: ${done || 'not made in 30 s'}`);
      else {
        if (!pst.image) posterProblems.push('poster has no print'); if (!pst.texts.some((t) => t.startsWith(st.name.split(',')[0]))) posterProblems.push('poster title is not the place');
        if (!pst.texts.join(' ').includes('Not for navigation')) posterProblems.push('poster colophon lacks "Not for navigation"');
        if (!pst.ready) posterProblems.push('poster saves not ready'); if (c.force2d && pst.render !== '2d') posterProblems.push(`forced 2D but the poster rendered ${pst.render}`); if (Math.abs(pst.aspect - 0.75) > 0.01) posterProblems.push(`poster aspect ${pst.aspect.toFixed(3)}`); if (!pst.inside) posterProblems.push('poster off screen');
        const ps = await send('Page.captureScreenshot', { format: 'png' }, s); writeFileSync(`${out}/${c.name}-poster.png`, Buffer.from(ps.data, 'base64'));
      }
      await key('Escape', 'Escape', 27); await sleep(200);
      if (await ev(`!!document.querySelector('dialog[open]')`)) posterProblems.push('Escape did not close the poster');
      if (pst.render) st.render += `, poster ${pst.render} ${pst.ms} ms`;
    }
    const problems = [...printProblems, ...keyProblems, ...posterProblems, st.name === 'Year of the Tides' && 'place not loaded', !st.read.trim() && 'reading empty', st.render === 'none' && 'no renderer', st.status && `status: ${st.status}`,
      st.overflow > 0 && `overflows sideways by ${st.overflow}px`, st.offscreen.length > 0 && `off screen: ${st.offscreen.join(', ')}`, !/high|low/.test(day) && 'tap did not read a day', ...errors.map((e) => `console: ${e}`)].filter(Boolean);
    if (problems.length) failed++;
    rows.push(`| ${c.name} | ${c.w} x ${c.h} @${c.dpr}x${c.mobile ? ' touch' : ''} | ${st.name} | ${st.render} | ${st.read.replace(/\s+/g, ' ')} | ${day.replace(/\s+/g, ' ').slice(0, 70)} | ${problems.length ? 'FAIL: ' + problems.join('; ') : 'pass'} |`);
    listeners.splice(listeners.indexOf(onMsg), 1); await send('Target.closeTarget', { targetId });
  }
} finally { server.kill(); try { await send('Browser.close'); } catch { /* gone */ } chrome.kill(); }
const md = ['### Smoke test: the real page in headless Chrome', '', '| Case | Viewport | Place | Renderer | Reading | Tapped a row | Result |', '|---|---|---|---|---|---|---|', ...rows, '',
  failed ? `**${failed} case(s) failed.**` : `All ${rows.length} cases printed, fit the screen, logged no errors and read back a tapped day. Screenshots are in this run's \`screenshots\` artifact.`, ''].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may hold it a moment; it is in the temp folder */ }
process.exitCode = failed ? 1 : 0;
