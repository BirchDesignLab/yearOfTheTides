// A Year of Tides: a year of predicted tides at one place, printed as a sun print.
// Loads a place and a year, lays the year out as rows (moon days or clock days), prints it, marks now,
// and lets a row be tapped to read that day.
import { loadStations, loadSpan, wallOffset } from './data.js';
import { yearSpan, layout, fieldGrid, turns, MOON_DAY_H, HOUR, DAY } from './field.js';
import { makeSunPrint } from './sunprint.js';
import { makePoster } from './print.js';
import { makeAbout } from './about.js';
import { makePicker } from './picker.js';
import { skyAt, moonQuarters } from './sky.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const $ = (s) => document.querySelector(s), params = new URLSearchParams(location.search);
const name = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
const status = (t) => { $('#status').textContent = t; $('#status').hidden = !t; };
const INK = '#1c2a3d', GOLD = '#b8862b';
const ft1 = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1); // no "-0.0"

const state = { station: null, year: 0, moonRows: params.get('rows') !== 'clock', series: null, now: null, lay: null, grid: null, pick: null, box: null, dev: 1 };
const printCv = $('#print'), marksCv = $('#marks'), mg = marksCv.getContext('2d'), printer = makeSunPrint(printCv);
document.body.dataset.render = printer.gpu ? 'webgl' : '2d'; // which path drew the print (read by the CI smoke test)

// Wall-clock text for a moment at the station.
function clock(ms, withDate = true) {
  const d = new Date(ms + wallOffset(state.station, ms) * HOUR), h = d.getUTCHours();
  const t = `${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return withDate ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${t}` : t;
}

// Where the sheet sits: clear of the heading at the top and the controls at the bottom, room for months on the left.
function place() {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, phone = W < 640;
  for (const cv of [printCv, marksCv]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const top = $('.hud').getBoundingClientRect().bottom + (phone ? 26 : 34), bottom = $('footer').getBoundingClientRect().top - (phone ? 40 : 40);
  const left = phone ? 40 : 76, right = phone ? 14 : 40, availW = W - left - right, availH = bottom - top, w = Math.min(availW, availH * 1.7);
  const x0 = left + (availW - w) / 2;
  state.box = { css: { x0, y0: top, x1: x0 + w, y1: bottom }, dpr, phone };
}
const devBox = () => { const { css, dpr } = state.box; return { x0: css.x0 * dpr, y0: css.y0 * dpr, x1: css.x1 * dpr, y1: css.y1 * dpr }; };

function drawPrint() { printer.draw(devBox(), state.dev, state.box.dpr); }

// Months, the row label, the caption, now, and a tapped day, on a clear canvas over the print.
function drawMarks() {
  const { css, dpr, phone } = state.box, lay = state.lay; if (!lay) return;
  mg.setTransform(dpr, 0, 0, dpr, 0, 0); mg.clearRect(0, 0, innerWidth, innerHeight);
  const bw = css.x1 - css.x0, bh = css.y1 - css.y0, yOf = (row) => css.y0 + (row / (lay.rows - 1)) * bh;
  mg.fillStyle = INK; mg.textBaseline = 'middle'; mg.globalAlpha = 0.66; mg.font = `italic ${phone ? 11 : 13}px Georgia, serif`; mg.textAlign = 'right';
  for (let m = 0; m < 12; m++) mg.fillText(MONTHS[m], css.x0 - (phone ? 8 : 14), yOf(lay.rowOf(Date.UTC(state.year, m, 1) - state.station.tz * HOUR + 12 * HOUR)));
  mg.textAlign = 'center'; mg.font = `italic ${phone ? 11 : 12}px Georgia, serif`;
  if (state.moonRows) mg.fillText('each row: one moon day, 24 h 50 min', css.x0 + bw / 2, css.y0 - 14);
  else ['midnight', '6 am', 'noon', '6 pm', 'midnight'].forEach((l, k) => mg.fillText(l, css.x0 + (bw * k) / 4, css.y0 - 14));
  mg.textAlign = 'left'; mg.globalAlpha = 0.78; mg.font = `italic ${phone ? 12 : 14}px Georgia, serif`;
  const rowsNote = state.moonRows ? 'One row a moon day.' : 'One row a day, standard time.'; // the phone heading already names the place
  mg.fillText(phone ? `${state.year}. ${rowsNote} Pale is high water.` : `${name(state.station)}, ${state.year}. ${rowsNote} Pale is high water.`, css.x0, css.y1 + (phone ? 22 : 24), bw);
  // Now: a gold ring where this moment sits, ticks in both margins.
  const now = Date.now();
  if (now >= lay.start && now < lay.start + lay.rows * lay.rowMs) {
    const y = yOf(lay.rowOf(now)), x = css.x0 + lay.colOf(now) * bw;
    mg.globalAlpha = 1; mg.strokeStyle = GOLD; mg.lineWidth = 1.5;
    mg.beginPath(); mg.moveTo(css.x0 - 7, y); mg.lineTo(css.x0 - 2, y); mg.moveTo(css.x1 + 2, y); mg.lineTo(css.x1 + 7, y); mg.stroke();
    mg.strokeStyle = '#f3d79a'; mg.lineWidth = 2; mg.beginPath(); mg.arc(x, y, 5, 0, 7); mg.stroke();
  }
  // A tapped row: that day drawn as a line lifted off the print, highs and lows marked.
  if (state.pick != null) {
    const r = state.pick, y = yOf(r), amp = Math.min(46, bh * 0.08), t0 = lay.timeAt(r, 0), s = state.series;
    mg.globalAlpha = 0.9; mg.fillStyle = 'rgba(10,30,74,.35)'; mg.fillRect(css.x0, y - amp - 6, bw, amp * 2 + 12);
    mg.strokeStyle = '#f4f1e6'; mg.lineWidth = 1.6; mg.beginPath();
    for (let k = 0; k <= 120; k++) { const t = t0 + (k / 120) * lay.rowMs, yy = y + amp - s.level(t) * amp * 2; k ? mg.lineTo(css.x0 + (k / 120) * bw, yy) : mg.moveTo(css.x0, yy); }
    mg.stroke(); mg.fillStyle = '#f4f1e6'; mg.font = `${phone ? 10 : 11}px Georgia, serif`; mg.textAlign = 'center';
    for (const p of turns(s, t0, t0 + lay.rowMs)) { const x = css.x0 + ((p.ms - t0) / lay.rowMs) * bw, yy = y + amp - s.level(p.ms) * amp * 2; mg.beginPath(); mg.arc(x, yy, 2.5, 0, 7); mg.fill(); mg.fillText(clock(p.ms, false), x, p.high ? yy - 10 : yy + 11); }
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

// Lay the loaded year out again (after a row-length change) and print it, developing if asked.
function relayout(develop) {
  state.lay = layout(yearSpan(state.station, state.year), state.moonRows ? MOON_DAY_H : 24);
  state.grid = fieldGrid(state.series, state.lay, 128); printer.setField(state.grid); state.pick = null;
  $('#rows').textContent = state.moonRows ? 'moon days' : 'clock days'; $('#rows').setAttribute('aria-label', `Rows are ${$('#rows').textContent}; switch`); $('#year').textContent = state.year;
  if (develop && printer.gpu && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t0 = performance.now(), step = (now) => { state.dev = Math.min(1, (now - t0) / 2600); drawPrint(); if (state.dev < 1) requestAnimationFrame(step); };
    state.dev = 0; requestAnimationFrame(step);
  } else { state.dev = 1; drawPrint(); }
  drawMarks(); readDay();
}

async function load(station, year) {
  const span = yearSpan(station, year);
  status(`Printing ${year} at ${name(station)}`);
  const series = await loadSpan(station, span.start - DAY, span.days + 3);
  const thisYear = new Date(Date.now() + station.tz * HOUR).getUTCFullYear();
  const now = year === thisYear ? series : (state.station?.id === station.id && state.now) || (await loadSpan(station, yearSpan(station, thisYear).start - DAY, yearSpan(station, thisYear).days + 3));
  Object.assign(state, { station, year, series, now });
  const q = new URLSearchParams({ station: station.id }); if (year !== thisYear) q.set('year', year); if (!state.moonRows) q.set('rows', 'clock');
  history.replaceState(null, '', `?${q}`); document.title = `${name(station)} · A Year of Tides`; $('#name').textContent = name(station);
  status(''); credit(); readNow(); place(); relayout(true); // text first: place() measures the heading and footer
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
