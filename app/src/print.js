// Poster: the year's sun print at one place on an 18 x 24 in sheet, the type set over it.
// The print is drawn offscreen by the page's own shader, fully developed (sunprint.js), then the type is laid out once
// and set twice: in vector over the print for the SVG, the preview and Print, and onto the pixels for the PNG.
// Rows follow the page: moon days or clock days, whichever is showing. Loaded on the first click, never with the page.
import { modal } from './panel.js';
import { palette } from './palette.js';
import { renderSunPrint } from './sunprint.js';
import { yearSpan, layout, fieldGrid, ft1, MOON_DAY_H, HOUR, DAY } from './field.js';
import { day } from './about.js';

// The sheet in hundredths of an inch; the print's box on it.
const PW = 1800, PH = 2400, X0 = 240, X1 = 1560, Y0 = 260, Y1 = 1840;
// Pixels per hundredth: 150 dpi on a computer (2700 x 3600, 9.7 MP), 112 on a phone (2016 x 2688, 5.4 MP, well under
// iOS's 16.7 MP canvas cap and kind to its memory). The device may cut it further (sunprint.js).
// BRUSH: the brush and grain a little larger than on a screen, as they would be on a sheet this size.
const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
const BRUSH = 1.6, MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATES = { AK: 'Alaska', AL: 'Alabama', AS: 'American Samoa', CA: 'California', CT: 'Connecticut', DC: 'District of Columbia', DE: 'Delaware', FL: 'Florida', FM: 'Micronesia', GA: 'Georgia', GU: 'Guam', HI: 'Hawaii', LA: 'Louisiana', MA: 'Massachusetts', MD: 'Maryland', ME: 'Maine', MS: 'Mississippi', NC: 'North Carolina', NH: 'New Hampshire', NJ: 'New Jersey', NY: 'New York', OR: 'Oregon', PA: 'Pennsylvania', PR: 'Puerto Rico', RI: 'Rhode Island', SC: 'South Carolina', TX: 'Texas', VA: 'Virginia', VI: 'U.S. Virgin Islands', WA: 'Washington' };
const SERIF = 'Gelasio, Georgia, serif', esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const placeName = (s) => { const st = STATES[s.state]; return !st || s.name.endsWith(st) ? s.name : `${s.name}, ${st}`; };
const slug = (s) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_-]+/g, '-');

// Width of a line in hundredths at a size, in the bundled face.
const meter = document.createElement('canvas').getContext('2d');
const width = (txt, size, it) => { meter.font = `${it ? 'italic ' : ''}100px ${SERIF}`; return (meter.measureText(txt).width * size) / 100; };
function wrap(txt, size, w, it) {
  const lines = [''];
  for (const word of txt.split(' ')) { const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word; if (width(t, size, it) <= w || !lines[lines.length - 1]) lines[lines.length - 1] = t; else lines.push(word); }
  return lines;
}

// Everything set on the sheet, as plain marks: { text, x, y, size, it, anchor, o } and { moon, x, y, r, north }.
function typeset({ station, year, series, lay, quarters, moonRows }) {
  const out = [], text = (txt, x, y, size, o, it = false, anchor = 'start') => out.push({ text: txt, x, y, size, o, it, anchor });
  const yOf = (ms) => Y0 + (lay.rowOf(ms) / (lay.rows - 1)) * (Y1 - Y0), BW = X1 - X0;
  // Over the print: what a row is.
  if (moonRows) text('each row: one moon day, 24 h 50 min', PW / 2, Y0 - 30, 22, 0.72, true, 'middle');
  else ['midnight', '6 am', 'noon', '6 pm', 'midnight'].forEach((l, k) => text(l, X0 + (BW * k) / 4, Y0 - 30, 22, 0.72, true, ['start', 'middle', 'middle', 'middle', 'end'][k]));
  // Months down the left, at the middle of each month's first day; moons down the right at their rows.
  for (let m = 0; m < 12; m++) text(MONTHS[m], X0 - 30, yOf(Date.UTC(year, m, 1) - station.tz * HOUR + 12 * HOUR) + 8, 25, 0.76, true, 'end');
  for (const q of quarters) { const y = yOf(q.ms); if (y >= Y0 - 2 && y <= Y1 + 2) out.push({ moon: q.quarter, x: X1 + 34, y, r: 6.5, north: station.lat >= 0 }); }
  // Under the print: the place and the year, signed like a print; what it is, and where.
  const name = placeName(station), yw = width(String(year), 72, true) + 60, room = BW - yw;
  let lines = [name], size = Math.min(92, (92 * room) / width(name, 92));
  if (size < 64) { // a long name goes on two lines, broken at the comma that balances them best
    const parts = name.split(', '); let best = 0;
    for (let i = 1; i < parts.length; i++) { const l = [parts.slice(0, i).join(', ') + ',', parts.slice(i).join(', ')], s = Math.min(76, (92 * room) / Math.max(...l.map((t) => width(t, 92)))); if (s > best) { best = s; lines = l; } }
    size = Math.max(best, size);
    if (lines.length === 1) lines = [name];
  }
  const tb = Y1 + 92 + size * 0.72;
  lines.forEach((l, i) => text(l, X0, tb + i * size * 1.08, size, 0.94));
  text(String(year), X1, tb, 72, 0.8, true, 'end');
  const sub = tb + (lines.length - 1) * size * 1.08 + 58;
  text('Predicted tides through the year, printed as a sun print. Pale is high water, deep blue is low.', X0, sub, 24, 0.8, true);
  text(`${Math.abs(station.lat).toFixed(3)}° ${station.lat < 0 ? 'S' : 'N'}, ${Math.abs(station.lng).toFixed(3)}° ${station.lng < 0 ? 'W' : 'E'}`, X1, sub, 22, 0.66, true, 'end');
  // The colophon, in two columns under it: how to read the sheet, and what it is not.
  const src = series.source === 'computed' ? `computed from NOAA CO-OPS harmonic constants for station ${station.id}, fetched ${day(series.fetched)}` : `NOAA CO-OPS predictions for station ${station.id}, fetched ${day(series.fetched)}`;
  const cols = [
    `${moonRows ? 'Each row is one moon day of 24 h 50 min, the time the moon takes to come round again, so its tides stack into columns.' : 'Each row is one day, midnight to midnight in local standard time.'} January is at the top. Across each row the water rises and falls: pale where it stands high, deep blue where it falls away. Months at the left; at the right the moon, new, first quarter, full and last quarter, on its days.`,
    `Predicted tides, not measurements: wind, weather and rivers move the water too. Not for navigation. Printed to this place's own range, ${ft1(series.min)} to ${ft1(series.max)} ft above mean lower low water, so a small tide prints as strongly as a large one and no two places share a scale. Tides ${src}. Moon from astronomy-engine. Not a NOAA product.${Math.abs(year - new Date().getFullYear()) > 20 ? ' Far from today the constants fit less well; treat this year as a sketch.' : ''}`,
  ];
  const cw = (BW - 80) / 2, cy = sub + 76;
  cols.forEach((c, i) => wrap(c, 16.5, cw, false).forEach((l, k) => text(l, X0 + i * (cw + 80), cy + k * 25, 16.5, 0.72)));
  return out;
}

// The marks in SVG, over the print at href; fonts: @font-face rules to carry the face inside the file.
function svgOf(marks, href, label, fonts = '') {
  const ink = palette().ink;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="18in" height="24in" role="img" aria-label="${esc(label)}" font-family="${SERIF}" fill="${ink}"><title>${esc(label)}</title>`;
  if (fonts) s += `<style>${fonts}</style>`;
  s += `<image href="${href}" width="${PW}" height="${PH}" preserveAspectRatio="none"/>`;
  for (const m of marks) {
    if (m.text != null) { s += `<text x="${m.x.toFixed(1)}" y="${m.y.toFixed(1)}" font-size="${m.size.toFixed(1)}"${m.it ? ' font-style="italic"' : ''}${m.anchor !== 'start' ? ` text-anchor="${m.anchor}"` : ''} fill-opacity="${m.o}">${esc(m.text)}</text>`; continue; }
    const { x, y, r } = m, ring = `<circle cx="${x}" cy="${y.toFixed(1)}" r="${r}" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
    s += `<g opacity=".6">${m.moon === 0 ? `<circle cx="${x}" cy="${y.toFixed(1)}" r="${r + 0.8}"/>` : ring}${m.moon % 2 ? `<path d="M${x} ${(y - r).toFixed(1)}A${r} ${r} 0 0 ${(m.moon === 1) === m.north ? 0 : 1} ${x} ${(y + r).toFixed(1)}Z"/>` : ''}</g>`;
  }
  return `${s}</svg>`;
}
// The same marks onto the pixels, k pixels to the hundredth.
function paint(g, marks, k) {
  g.fillStyle = g.strokeStyle = palette().ink; g.textBaseline = 'alphabetic';
  for (const m of marks) {
    if (m.text != null) { g.globalAlpha = m.o; g.font = `${m.it ? 'italic ' : ''}${m.size * k}px ${SERIF}`; g.textAlign = { start: 'left', middle: 'center', end: 'right' }[m.anchor]; g.fillText(m.text, m.x * k, m.y * k); continue; }
    const x = m.x * k, y = m.y * k, r = m.r * k; g.globalAlpha = 0.6; g.lineWidth = 1.6 * k; g.beginPath();
    if (m.moon === 0) { g.arc(x, y, r + 0.8 * k, 0, 7); g.fill(); continue; }
    g.arc(x, y, r, 0, 7); g.stroke(); if (m.moon === 2) continue;
    g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, (m.moon === 1) === m.north); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
}

const blob = (cv, type, q) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('the poster did not encode'))), type, q));
const dataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
let fontCss = null; // the bundled face as @font-face rules, fetched once
const fontFaces = () => (fontCss ||= Promise.all([['normal', 'gelasio-latin-400'], ['italic', 'gelasio-latin-400-italic']].map(async ([style, file]) => {
  const b = await (await fetch(new URL(`../vendor/fonts/gelasio/${file}.woff2`, import.meta.url))).blob();
  return `@font-face{font-family:Gelasio;font-style:${style};font-weight:400;src:url(${(await dataUrl(b)).replace(/^data:[^;]*/, 'data:font/woff2')}) format('woff2')}`;
})).then((r) => r.join(''), (err) => { fontCss = null; throw err; }));

// One poster. series: hourly tides covering the year; quarters: [{ ms, quarter }] over it.
// Returns the preview SVG (print by object URL), the SVG file and the PNG file as Blobs, and how it went.
export async function buildPoster({ station, year, series, quarters, moonRows }) {
  const t0 = performance.now(), lay = layout(yearSpan(station, year), moonRows ? MOON_DAY_H : 24);
  if (document.fonts) await Promise.all([`100px ${SERIF}`, `italic 100px ${SERIF}`].map((f) => document.fonts.load(f))).catch(() => {});
  const marks = typeset({ station, year, series, lay, quarters, moonRows }), k0 = phone() ? 1.12 : 1.5;
  const { canvas, gpu } = renderSunPrint(fieldGrid(series, lay, 256), Math.round(PW * k0), Math.round(PH * k0), { x0: X0 / PW, y0: Y0 / PH, x1: X1 / PW, y1: Y1 / PH }, k0 * BRUSH);
  const k = canvas.width / PW, size = [canvas.width, canvas.height], drawn = performance.now() - t0;
  try {
    const print = await blob(canvas, 'image/jpeg', 0.93); // the print alone, for the SVG
    paint(canvas.getContext('2d'), marks, k);
    const png = await blob(canvas, 'image/png');
    const label = `A year of predicted tides at ${placeName(station)}, ${year}, printed as a sun print`;
    const svg = new Blob([svgOf(marks, await dataUrl(print), label, await fontFaces())], { type: 'image/svg+xml' });
    const href = URL.createObjectURL(print);
    return { preview: svgOf(marks, href, label), href, svg, png, gpu, size, ms: { drawn: Math.round(drawn), total: Math.round(performance.now() - t0) } };
  } finally { canvas.width = canvas.height = 1; } // hand the pixels back
}

export function makePoster({ loadSpan, moonQuarters }) {
  const panel = modal('poster', { label: 'Poster' }), el = panel.el;
  el.innerHTML = `<div class="poster-head"><label><span class="poster-year">Year</span> <input type="number" min="1900" max="2100" step="1" inputmode="numeric"></label><button data-a="png" disabled><span class="long">Save </span>PNG</button><button data-a="svg" disabled><span class="long">Save </span>SVG</button><button data-a="print" disabled>Print</button><button data-a="close">Close</button><span class="poster-note" role="status"></span></div><div class="poster-sheet"></div>`;
  const year = el.querySelector('input'), sheet = el.querySelector('.poster-sheet'), note = el.querySelector('.poster-note'), acts = [...el.querySelectorAll('[data-a=png], [data-a=svg], [data-a=print]')];
  let station = null, moonRows = true, done = null, builds = 0, key = '';
  const blank = `<svg viewBox="0 0 ${PW} ${PH}" aria-hidden="true"><rect width="${PW}" height="${PH}" fill="${palette()['paper-raised']}"/></svg>`;
  const ready = (on) => acts.forEach((b) => (b.disabled = !on));
  async function build() {
    const y = Math.round(Number(year.value)); if (!(y >= 1900 && y <= 2100)) { note.textContent = 'Pick a year from 1900 to 2100.'; return; }
    const my = ++builds; key = `${station.id} ${moonRows} ${y}`; note.textContent = `Printing ${y}`; ready(false); sheet.setAttribute('aria-busy', 'true');
    try {
      const start = Date.UTC(y, 0, 1) - station.tz * HOUR, series = await loadSpan(station, start - DAY, 369), quarters = await moonQuarters(start - DAY, start + 368 * DAY);
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); // let "Printing" show before the GPU is busy
      if (my !== builds) return;
      const p = await buildPoster({ station, year: y, series, quarters, moonRows });
      if (my !== builds) { URL.revokeObjectURL(p.href); return; }
      if (done) URL.revokeObjectURL(done.href);
      done = { ...p, name: `${slug(placeName(station))}-tides-${y}` }; sheet.innerHTML = p.preview; ready(true);
      el.dataset.render = p.gpu ? 'webgl' : '2d'; el.dataset.ms = p.ms.total; // read by the CI smoke test
      note.textContent = `18 x 24 inches, ${moonRows ? 'one row a moon day' : 'one row a clock day'}, as on the page.${Math.abs(y - new Date().getFullYear()) > 20 ? ' Far from today the constants fit less well; treat this year as a sketch.' : ''}`;
    } catch (err) { if (my !== builds) return; console.error(err); key = ''; note.textContent = 'This year did not print. NOAA may not be answering; try again in a while.'; }
    finally { if (my === builds) sheet.removeAttribute('aria-busy'); }
  }
  const save = (b, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${done.name}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10e3); };
  year.addEventListener('change', build);
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'close') panel.close(); if (!done) return;
    if (a === 'print') window.print(); if (a === 'png') save(done.png, 'png'); if (a === 'svg') save(done.svg, 'svg');
  });
  return {
    // s: the station; y: the year; moon: rows as moon days (else clock days), as the page shows them.
    open(s, y, moon) {
      station = s; moonRows = moon; year.value = y; panel.open(el.querySelector('[data-a=close]'));
      if (key === `${s.id} ${moon} ${y}`) return; // already printed, or printing
      if (done) { URL.revokeObjectURL(done.href); done = null; } sheet.innerHTML = blank; build();
    },
  };
}
