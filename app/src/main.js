// A Year of Tides: a year of predicted tides at one place, printed as a sun print.
// Loads a place and a year, lays the year out as rows (moon days or clock days), prints it, marks now,
// and lets a row be tapped to read that day.
import { loadStations, loadSpan, wallOffset } from './data.js';
import { yearSpan, layout, fieldGrid, turns, MOON_DAY_H, HOUR, DAY } from './field.js';
import { makeSunPrint, COAT_INSET } from './sunprint.js';
import { makePoster } from './print.js';
import { makeAbout } from './about.js';
import { makePicker } from './picker.js';
import { skyAt, moonQuarters } from './sky.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const $ = (s) => document.querySelector(s), params = new URLSearchParams(location.search);
const name = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
const status = (t) => { $('#status').textContent = t; $('#status').hidden = !t; };
// Colours drawn on the marks layer: INK matches the page's ink, PALE is the light line of a tapped day, DEEP (as r,g,b)
// the print's deepest blue (sunprint.js has the print's own), GOLD marks now and nothing else.
const INK = '#1c2a3d', PALE = '#f4f1e6', GOLD = '#b8862b', DEEP = '10,30,74';
const DEVELOP_MS = 3200, CHANGE_MS = 450, LIFT_MS = 220; // full develop (first load, new place); new year or row length; a tapped day lifting
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => !printer.gpu || reduced();
const ft1 = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1); // no "-0.0"

const state = { station: null, year: 0, moonRows: params.get('rows') !== 'clock', series: null, now: null, lay: null, grid: null, pick: null, box: null, dev: 1, mix: 1 };
const printCv = $('#print'), marksCv = $('#marks'), mg = marksCv.getContext('2d'), printer = makeSunPrint(printCv);
document.body.dataset.render = printer.gpu ? 'webgl' : '2d'; // which path drew the print (read by the CI smoke test)

// Wall-clock text for a moment at the station.
function clock(ms, withDate = true) {
  const d = new Date(ms + wallOffset(state.station, ms) * HOUR), h = d.getUTCHours();
  const t = `${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return withDate ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${t}` : t;
}

// Where the sheet sits: clear of the heading at the top and the controls at the bottom, room for months on the left
// and moons on the right.
function place() {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, phone = W < 640;
  for (const cv of [printCv, marksCv]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const top = $('.hud').getBoundingClientRect().bottom + (phone ? 26 : 34), bottom = $('footer').getBoundingClientRect().top - (phone ? 40 : 40);
  const left = phone ? 40 : 76, right = phone ? 26 : 40, availW = W - left - right, availH = bottom - top, w = Math.min(availW, availH * 1.7);
  const x0 = left + (availW - w) / 2;
  state.box = { css: { x0, y0: top, x1: x0 + w, y1: bottom }, dpr, phone };
  // The stylesheet lines the heading, controls and credit up with the sheet on wider screens. Set only on change, so the
  // ResizeObserver that calls place() settles: a narrower sheet can only make the credit taller, never the other way.
  const rs = document.documentElement.style, sx = `${Math.round(x0)}px`, sw = `${Math.round(w)}px`;
  if (rs.getPropertyValue('--sheet-x') !== sx) rs.setProperty('--sheet-x', sx);
  if (rs.getPropertyValue('--sheet-w') !== sw) rs.setProperty('--sheet-w', sw);
}
const devBox = () => { const { css, dpr } = state.box; return { x0: css.x0 * dpr, y0: css.y0 * dpr, x1: css.x1 * dpr, y1: css.y1 * dpr }; };

function drawPrint() { printer.draw(devBox(), state.dev, state.box.dpr, state.mix); }

// The coated sheet before any tide is known, for a loading state: lays the sheet out and shows it unexposed.
// The next relayout(true) develops it.
function drawUnexposed() { place(); cancelAnimationFrame(anim); printer.setField(null); state.dev = 0; state.mix = 1; drawPrint(); }

let lift = { pick: null, t0: 0, raf: 0 }, moons = { start: null, list: [] };
// Months, moons, the row label, the caption, now, and a tapped day, on a clear canvas over the print.
function drawMarks() {
  const { css, dpr, phone } = state.box, lay = state.lay; if (!lay) return;
  mg.setTransform(dpr, 0, 0, dpr, 0, 0); mg.clearRect(0, 0, innerWidth, innerHeight);
  const bw = css.x1 - css.x0, bh = css.y1 - css.y0, yOf = (row) => css.y0 + (row / (lay.rows - 1)) * bh, rowY = (ms) => yOf(lay.rowOf(ms));
  const cx0 = css.x0 + COAT_INSET.x, cx1 = css.x1 - COAT_INSET.x; // the coated part of the sheet, across
  mg.fillStyle = INK; mg.strokeStyle = INK; mg.textBaseline = 'middle'; mg.globalAlpha = 0.78; mg.font = `italic ${phone ? 11 : 13}px Georgia, serif`; mg.textAlign = 'right';
  for (let m = 0; m < 12; m++) mg.fillText(MONTHS[m], css.x0 - (phone ? 13 : 16), rowY(Date.UTC(state.year, m, 1) - state.station.tz * HOUR + 12 * HOUR));
  mg.font = `italic ${phone ? 11 : 12}px Georgia, serif`;
  if (state.moonRows) { mg.textAlign = 'center'; mg.fillText('each row: one moon day, 24 h 50 min', css.x0 + bw / 2, css.y0 - 14); }
  else ['midnight', '6 am', 'noon', '6 pm', 'midnight'].forEach((l, k) => { mg.textAlign = k === 0 ? 'left' : k === 4 ? 'right' : 'center'; mg.fillText(l, css.x0 + (bw * k) / 4, css.y0 - 14); });
  // Moons down the right margin at their rows: new filled, full open, quarters half lit on the side the sky shows.
  if (moons.start !== lay.start) moons = { start: lay.start, list: moonQuarters(lay.start, lay.start + lay.rows * lay.rowMs) };
  const mr = phone ? 3 : 3.6, mx = css.x1 + (phone ? 17 : 21), northern = state.station.lat >= 0;
  const gap = bh / Math.max(1, moons.list.length), crowded = gap < mr * 3; // a short sheet keeps only new and full moons, a very short one none
  mg.globalAlpha = 0.6; mg.lineWidth = 1;
  for (const q of gap * 2 < mr * 2.6 ? [] : moons.list) {
    const y = rowY(q.ms); if (y < css.y0 - 1 || y > css.y1 + 1 || (crowded && q.quarter % 2)) continue;
    mg.beginPath(); mg.arc(mx, y, mr, 0, 7);
    if (q.quarter === 0) { mg.fill(); continue; }
    mg.stroke(); if (q.quarter === 2) continue;
    mg.beginPath(); mg.arc(mx, y, mr, -Math.PI / 2, Math.PI / 2, (q.quarter === 1) === northern); mg.closePath(); mg.fill(); // shade the dark half
  }
  mg.textAlign = 'left'; mg.globalAlpha = 0.78; mg.font = `italic ${phone ? 12 : 14}px Georgia, serif`;
  const rowsNote = state.moonRows ? 'One row a moon day.' : 'One row a day, standard time.'; // the phone heading already names the place
  mg.fillText(phone ? `${state.year}. ${rowsNote} Pale is high water.` : `${name(state.station)}, ${state.year}. ${rowsNote} Pale is high water.`, css.x0, css.y1 + (phone ? 22 : 24), bw);
  const tick = (y, color, alpha) => { mg.globalAlpha = alpha; mg.strokeStyle = color; mg.lineWidth = 1.5; mg.lineCap = 'butt'; mg.beginPath(); mg.moveTo(css.x0 - 11, y); mg.lineTo(css.x0 - 2, y); mg.moveTo(css.x1 + 2, y); mg.lineTo(css.x1 + 11, y); mg.stroke(); };
  // A tapped row: that day lifted off the print as a line on a soft band, highs and lows marked, the row ticked in the margins.
  // The band goes down first, so now's ring sits over it and the line over both.
  if (state.pick !== lift.pick) lift = { ...lift, pick: state.pick, t0: performance.now() };
  let pick = null;
  if (state.pick != null) {
    let up = 1;
    if (!reduced()) { const k = Math.min(1, Math.max(0, (performance.now() - lift.t0) / LIFT_MS)); up = 1 - (1 - k) ** 3; if (k < 1) { cancelAnimationFrame(lift.raf); lift.raf = requestAnimationFrame(() => drawMarks()); } }
    const y = yOf(state.pick), full = Math.min(46, bh * 0.08), fs = phone ? 10 : 11, lh = fs * 1.2, reach = full + 12 + lh + fs;
    const yc = y + (Math.min(Math.max(y, css.y0 + reach), css.y1 - reach) - y) * up; // near the top or bottom the band floats inside the sheet
    pick = { up, y, yc, amp: full * up, fs, lh };
    tick(y, INK, 0.85);
    const by = yc - reach - 6, bhh = reach * 2 + 12, band = mg.createLinearGradient(0, by, 0, by + bhh);
    [[0, 0], [0.18, 0.3], [0.5, 0.5], [0.82, 0.3], [1, 0]].forEach(([o, a]) => band.addColorStop(o, `rgba(${DEEP},${a})`));
    mg.globalAlpha = up; mg.fillStyle = band; mg.fillRect(css.x0, by, bw, bhh);
    // Fade the band out across the brushed ends, so it never shows a hard edge between the bristle marks.
    mg.globalCompositeOperation = 'destination-out'; mg.globalAlpha = 1;
    for (const [xa, xb] of [[css.x0, css.x0 + 24], [css.x1, css.x1 - 24]]) { const g = mg.createLinearGradient(xa, 0, xb, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); mg.fillStyle = g; mg.fillRect(Math.min(xa, xb), by, 24, bhh); }
    mg.globalCompositeOperation = 'source-over';
  }
  // Now: a gold ring where this moment sits, with an ink keyline so it holds on pale and deep; gold ticks in both margins.
  const now = Date.now();
  if (now >= lay.start && now < lay.start + lay.rows * lay.rowMs) {
    const y = rowY(now), x = css.x0 + lay.colOf(now) * bw;
    tick(y, GOLD, 1);
    mg.globalAlpha = 0.8; mg.strokeStyle = INK; mg.lineWidth = 4.2; mg.beginPath(); mg.arc(x, y, 6.5, 0, 7); mg.stroke();
    mg.globalAlpha = 1; mg.strokeStyle = GOLD; mg.lineWidth = 2.2; mg.beginPath(); mg.arc(x, y, 6.5, 0, 7); mg.stroke();
  }
  if (pick) {
    const { up, yc, amp, fs, lh } = pick, t0 = lay.timeAt(state.pick, 0), s = state.series;
    const yAt = (ms) => yc + amp - s.level(ms) * amp * 2, c0 = COAT_INSET.x / bw, N = 120;
    mg.beginPath();
    for (let k = 0; k <= N; k++) { const c = c0 + ((1 - 2 * c0) * k) / N, xx = css.x0 + c * bw, yy = yAt(t0 + c * lay.rowMs); k ? mg.lineTo(xx, yy) : mg.moveTo(xx, yy); }
    mg.save(); mg.shadowColor = `rgba(${DEEP},.75)`; mg.shadowBlur = 4 * dpr; mg.shadowOffsetY = 1.5 * dpr;
    mg.lineCap = 'round'; mg.lineJoin = 'round'; mg.strokeStyle = PALE; mg.lineWidth = 1.7; mg.globalAlpha = Math.min(1, up * 1.4); mg.stroke();
    const ts = turns(s, t0, t0 + lay.rowMs).filter((p) => p.ms >= t0 + c0 * lay.rowMs && p.ms <= t0 + (1 - c0) * lay.rowMs);
    mg.fillStyle = PALE; for (const p of ts) { mg.beginPath(); mg.arc(css.x0 + ((p.ms - t0) / lay.rowMs) * bw, yAt(p.ms), 2.5, 0, 7); mg.fill(); }
    mg.restore();
    // Labels: height over time, a dark halo under paper-coloured text, kept inside the sheet and clear of each other.
    mg.font = `${fs}px Georgia, serif`; mg.textAlign = 'center'; mg.lineJoin = 'round'; mg.lineWidth = 3; mg.strokeStyle = `rgba(${DEEP},.92)`; mg.fillStyle = PALE; mg.globalAlpha = up;
    const right = { true: -Infinity, false: -Infinity };
    for (const p of ts) {
      const a = `${ft1(p.ft)} ft`, b = clock(p.ms, false), w = Math.max(mg.measureText(a).width, mg.measureText(b).width), yy = yAt(p.ms);
      const lx = Math.min(Math.max(css.x0 + ((p.ms - t0) / lay.rowMs) * bw, cx0 + w / 2 + 3), cx1 - w / 2 - 3);
      if (lx - w / 2 < right[p.high] + 8) continue; right[p.high] = lx + w / 2;
      const ya = p.high ? yy - 9 - fs / 2 - lh : yy + 9 + fs / 2;
      for (const [txt, ty] of [[a, ya], [b, ya + lh]]) { mg.strokeText(txt, lx, ty); mg.fillText(txt, lx, ty); }
    }
  }
  mg.globalAlpha = 1;
}

function readNow() {
  const now = Date.now(), s = state.now; if (!s) return;
  const ft = s.feet(now), up = s.feet(now + 10 * 60e3) > ft, m = skyAt(now, state.station.lat, state.station.lng).moon;
  $('#read').textContent = `${clock(now)}  ·  ${s.source === 'computed' ? 'about ' + ft1(ft) : ft.toFixed(2)} ft, ${up ? 'rising' : 'falling'}  ·  ${m.name}`;
}
function readDay() {
  if (state.pick == null) { $('#day').textContent = Math.abs(state.year - new Date().getFullYear()) > 20 ? 'Far from today the constants fit less well; treat this year as a sketch.' : 'Tap a row to read that day.'; return; }
  const lay = state.lay, t0 = lay.timeAt(state.pick, 0), ts = turns(state.series, t0, t0 + lay.rowMs), f = (p) => `${p.high ? 'high' : 'low'} ${ft1(p.ft)} ft ${clock(p.ms, false)}`;
  $('#day').textContent = `${clock(t0).replace(/,.*/, '')}${state.moonRows ? ` (from ${clock(t0, false)})` : ''}: ${ts.map(f).join('  ·  ') || 'no turn this row'}`;
}
function credit() {
  const s = state.series, st = state.station;
  $('#credit').textContent = `Predicted tides, not measurements; wind and weather move the water too. Not for navigation. Each place is printed to its own range (${s.min.toFixed(1)} to ${s.max.toFixed(1)} ft above mean lower low water), so a small tide prints as strongly as a large one. ${s.source === 'computed' ? `Computed here from NOAA CO-OPS harmonic constants, station ${st.id}, fetched ${s.fetched}.` : `NOAA CO-OPS predictions, station ${st.id}, fetched ${s.fetched}.`}`;
}

// Run frame(k) with k from 0 to 1 over ms, one animation at a time.
let anim = 0;
function animate(ms, frame) {
  cancelAnimationFrame(anim); const t0 = performance.now();
  const step = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / ms)); frame(k); if (k < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}

// Lay the loaded year out again and print it. develop: the full develop from the unexposed coat (first load, new place);
// otherwise a quick change-over from the last print (new year, new row length), so stepping through years never waits.
function relayout(develop) {
  state.lay = layout(yearSpan(state.station, state.year), state.moonRows ? MOON_DAY_H : 24);
  state.grid = fieldGrid(state.series, state.lay, 128); printer.setField(state.grid); state.pick = null;
  $('#rows').textContent = state.moonRows ? 'moon days' : 'clock days'; $('#rows').setAttribute('aria-label', `Rows are ${$('#rows').textContent}; switch`); $('#year').textContent = state.year;
  if (still()) { cancelAnimationFrame(anim); state.dev = 1; state.mix = 1; drawPrint(); }
  else if (develop) { state.dev = 0; state.mix = 1; drawPrint(); animate(DEVELOP_MS, (k) => { state.dev = 0.5 - Math.cos(Math.PI * k) / 2; drawPrint(); }); }
  else { state.dev = 1; state.mix = 0; drawPrint(); animate(CHANGE_MS, (k) => { state.mix = 1 - (1 - k) ** 2; drawPrint(); }); }
  drawMarks(); readDay();
}

async function load(station, year) {
  const span = yearSpan(station, year), newPlace = state.station?.id !== station.id;
  status(`Printing ${year} at ${name(station)}`);
  const series = await loadSpan(station, span.start - DAY, span.days + 3);
  const thisYear = new Date(Date.now() + station.tz * HOUR).getUTCFullYear();
  const now = year === thisYear ? series : (state.station?.id === station.id && state.now) || (await loadSpan(station, yearSpan(station, thisYear).start - DAY, yearSpan(station, thisYear).days + 3));
  Object.assign(state, { station, year, series, now });
  const q = new URLSearchParams({ station: station.id }); if (year !== thisYear) q.set('year', year); if (!state.moonRows) q.set('rows', 'clock');
  history.replaceState(null, '', `?${q}`); document.title = `${name(station)} · A Year of Tides`; $('#name').textContent = name(station);
  status(''); credit(); readNow(); place(); relayout(newPlace); // text first: place() measures the heading and footer
}

async function start() {
  const stations = await loadStations(), byId = new Map(stations.map((s) => [s.id, s]));
  const first = byId.get(params.get('station')) || byId.get('8747437') || stations[0];
  const y = Number(params.get('year')), year = y >= 1900 && y <= 2100 ? y : new Date(Date.now() + first.tz * HOUR).getUTCFullYear();
  await load(first, year);

  const picker = makePicker(stations, (s) => { if (s.id !== state.station.id) load(s, state.year).catch(fail); });
  $('#place').onclick = () => picker.open(state.station);
  const about = makeAbout(); $('#about-btn').onclick = () => about.open(state.series, stations.length, state.moonRows);
  const poster = makePoster({ loadSpan, moonQuarters }); $('#poster').onclick = () => poster.open(state.station, state.year);
  const toggleRows = () => { state.moonRows = !state.moonRows; const q = new URLSearchParams(location.search); state.moonRows ? q.delete('rows') : q.set('rows', 'clock'); history.replaceState(null, '', `?${q}`); relayout(false); };
  const shiftYear = (d) => { const y2 = Math.min(2100, Math.max(1900, state.year + d)); if (y2 !== state.year) load(state.station, y2).catch(fail); };
  $('#rows').onclick = toggleRows; $('#prev').onclick = () => shiftYear(-1); $('#next').onclick = () => shiftYear(1);
  addEventListener('keydown', (e) => { if (e.target.closest?.('input, .picker, .poster, .about-panel')) return; if (e.key === 'm' || e.key === 'M') toggleRows(); if (e.key === 'ArrowLeft') shiftYear(-1); if (e.key === 'ArrowRight') shiftYear(1); });
  marksCv.addEventListener('pointerdown', (e) => {
    const { css } = state.box, v = (e.clientY - css.y0) / (css.y1 - css.y0), u = (e.clientX - css.x0) / (css.x1 - css.x0);
    const r = Math.round(v * (state.lay.rows - 1)); state.pick = v < 0 || v > 1 || u < -0.05 || u > 1.05 || r === state.pick ? null : r; drawMarks(); readDay();
  });
  // Re-lay the sheet when the window changes, or when the heading or controls change height (text arriving, wrapping on a small phone).
  let rt = 0; const reflow = () => { clearTimeout(rt); rt = setTimeout(() => { place(); if (state.dev >= 1) drawPrint(); drawMarks(); }, 60); };
  addEventListener('resize', reflow);
  const ro = new ResizeObserver(reflow); ro.observe($('.hud')); ro.observe($('footer'));
  setInterval(() => { readNow(); drawMarks(); }, 30e3);
}
const fail = (err) => { console.error(err); status(`Something went wrong: ${err.message}`); setTimeout(() => status(''), 6000); };
start().catch(fail);
