// Year of the Tides: a year of predicted tides at one place, printed as a sun print.
// Loads a place and a year, lays the year out as rows (moon days or clock days), prints it, marks now,
// and lets a row be picked (tap, drag, or the arrow keys) to read that day.
import { loadStations, loadHarmonics, loadSpan, wallOffset, isDaylight } from './data.js';
import { yearSpan, layout, fieldGrid, turns, clockAt, dayReading, rowClock, ft1, MOON_DAY_H, HOUR, DAY } from './field.js';
import { makeSunPrint, COAT_INSET } from './sunprint.js';
import { makeAbout, day as isoDay } from './about.js';
import { makePicker } from './picker.js';
import { palette } from './palette.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const $ = (s) => document.querySelector(s), params = new URLSearchParams(location.search);
const name = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
// Colours from the page's palette (style.css): ink for marks, on-print for the light line of a picked day, deep for the
// band and halos under it, gold for now and nothing else.
const P = palette(), INK = P.ink, ON_PRINT = P['on-print'], GOLD = P.gold, deep = (a) => P.rgba('deep', a);
const DEVELOP_MS = 3200, CHANGE_MS = 450, LIFT_MS = 220; // full develop (first load, new place); new year or row length; a picked day lifting
const phoneMq = matchMedia('(max-width: 640px)'); // the stylesheet's phone breakpoint
// Canvas text in the page's serif (style.css --serif, led by the bundled face), read once.
const SERIF = getComputedStyle(document.documentElement).getPropertyValue('--serif').trim() || 'Georgia, serif';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => !printer.gpu || reduced();
const YEARS = [1900, 2100];

const thisYearAt = (station) => new Date(Date.now() + station.tz * HOUR).getUTCFullYear();
const startYear = () => { const y = Number(params.get('year')); return y >= YEARS[0] && y <= YEARS[1] ? y : new Date().getFullYear(); };
const state = { station: null, year: startYear(), moonRows: params.get('rows') !== 'clock', series: null, now: null, lay: null, grid: null, pick: null, box: null, band: null, dev: 1, mix: 1, printed: false, places: 0 };
// The moon (astronomy-engine, the largest file) loads alongside, not ahead of, the coated sheet.
let sky = null; const skyReady = import('./sky.js').then((m) => (sky = m)).catch((err) => { console.error(err); return null; });
const printCv = $('#print'), marksCv = $('#marks'), mg = marksCv.getContext('2d'), printer = makeSunPrint(printCv);
document.body.dataset.render = printer.gpu ? 'webgl' : '2d'; // which path drew the print (read by the CI smoke test)

// A moment as the clock on the wall reads it at the station.
const wall = (ms) => wallOffset(state.station, ms);
function clock(ms) { const c = clockAt(ms, wall(ms)); return `${c.date}, ${c.time}`; }

// The status line: loading words or a note under the sheet, or a failure written on the unprinted sheet.
let statusTimer = 0;
function status(text, kind = '') {
  clearTimeout(statusTimer); const el = $('#status');
  el.textContent = text; el.hidden = !text; el.className = `status ${kind}`;
  if (kind === 'note') statusTimer = setTimeout(() => status(''), 10e3);
  drawMarks(); // the caption gives way to the status
}

// Where the sheet sits: clear of the heading at the top and the controls at the bottom, room for months on the left
// and moons on the right.
function place() {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, phone = phoneMq.matches, short = H < 500 && !phone;
  for (const cv of [printCv, marksCv]) { const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h; }
  const top = $('.hud').getBoundingClientRect().bottom + (phone ? 26 : short ? 24 : 34), bottom = $('footer').getBoundingClientRect().top - (short ? 34 : 40);
  const left = phone ? 40 : 76, right = phone ? 26 : 40, availW = W - left - right, availH = Math.max(40, bottom - top), w = Math.min(availW, availH * 1.7);
  const x0 = left + (availW - w) / 2;
  state.box = { css: { x0, y0: top, x1: x0 + w, y1: top + availH }, dpr, phone };
  // The stylesheet lines the heading, controls, credit and status up with the sheet. Set only on change, so the
  // ResizeObserver that calls place() settles: a narrower sheet can only make the credit taller, never the other way.
  const rs = document.documentElement.style;
  for (const [k, v] of [['--sheet-x', x0], ['--sheet-w', w], ['--sheet-y0', top], ['--sheet-y1', top + availH]]) { const px = `${Math.round(v)}px`; if (rs.getPropertyValue(k) !== px) rs.setProperty(k, px); }
}
const devBox = () => { const { css, dpr } = state.box; return { x0: css.x0 * dpr, y0: css.y0 * dpr, x1: css.x1 * dpr, y1: css.y1 * dpr }; };

function drawPrint() { printer.draw(devBox(), state.dev, state.box.dpr, state.mix); }

// The coated sheet before any tide is known, the loading state: lays the sheet out and shows it unexposed.
// The next relayout(true) develops it.
function drawUnexposed() { place(); cancelAnimationFrame(anim); printer.setField(null); state.dev = 0; state.mix = 1; state.lay = null; state.pick = null; drawPrint(); drawMarks(); }

let lift = { pick: null, t0: 0, raf: 0 }, moons = { start: null, list: [] };
// Months, moons, the row label, the caption, now, and a picked day, on a clear canvas over the print.
function drawMarks() {
  if (!state.box) return;
  const { css, dpr, phone } = state.box, lay = state.lay;
  mg.setTransform(dpr, 0, 0, dpr, 0, 0); mg.clearRect(0, 0, innerWidth, innerHeight); state.band = null;
  if (!lay || !state.series) return;
  const bw = css.x1 - css.x0, bh = css.y1 - css.y0, yOf = (row) => css.y0 + (row / (lay.rows - 1)) * bh, rowY = (ms) => yOf(lay.rowOf(ms));
  const cx0 = css.x0 + COAT_INSET.x, cx1 = css.x1 - COAT_INSET.x; // the coated part of the sheet, across
  mg.fillStyle = INK; mg.strokeStyle = INK; mg.textBaseline = 'middle'; mg.globalAlpha = 0.78; mg.font = `italic ${phone ? 12 : 13}px ${SERIF}`; mg.textAlign = 'right';
  const everyOther = bh / 12 < 19; // a short sheet (a phone on its side) names every other month
  for (let m = 0; m < 12; m++) if (!everyOther || m % 2 === 0) mg.fillText(MONTHS[m], css.x0 - (phone ? 13 : 16), rowY(Date.UTC(state.year, m, 1) - state.station.tz * HOUR + 12 * HOUR));
  mg.font = `italic 12px ${SERIF}`;
  if (state.moonRows) { mg.textAlign = 'center'; mg.fillText('each row: one moon day, 24 h 50 min', css.x0 + bw / 2, css.y0 - 14); }
  else ['midnight', '6 am', 'noon', '6 pm', 'midnight'].forEach((l, k) => { mg.textAlign = k === 0 ? 'left' : k === 4 ? 'right' : 'center'; mg.fillText(l, css.x0 + (bw * k) / 4, css.y0 - 14); });
  // Moons down the right margin at their rows: new filled, full open, quarters half lit on the side the sky shows.
  // All four quarters only where they stand well apart; otherwise new and full; on a very short sheet none.
  if (moons.start !== lay.start && sky) moons = { start: lay.start, list: sky.moonQuarters(lay.start, lay.start + lay.rows * lay.rowMs) };
  const mr = phone ? 3 : 3.4, mx = css.x1 + (phone ? 17 : 21), northern = state.station.lat >= 0;
  const gap = bh / Math.max(1, moons.list.length), all = gap >= 14;
  mg.globalAlpha = 0.48; mg.lineWidth = 1;
  for (const q of gap * 2 < mr * 2.6 ? [] : moons.list) {
    const y = rowY(q.ms); if (y < css.y0 - 1 || y > css.y1 + 1 || (!all && q.quarter % 2)) continue;
    mg.beginPath(); mg.arc(mx, y, mr, 0, 7);
    if (q.quarter === 0) { mg.fill(); continue; }
    mg.stroke(); if (q.quarter === 2) continue;
    mg.beginPath(); mg.arc(mx, y, mr, -Math.PI / 2, Math.PI / 2, (q.quarter === 1) === northern); mg.closePath(); mg.fill(); // shade the dark half
  }
  if ($('#status').hidden) { // the caption, unless the status line is standing in its place
    mg.textAlign = 'left'; mg.globalAlpha = 0.78; mg.font = `italic ${phone ? 13 : 15}px ${SERIF}`;
    mg.fillText(`${phone ? '' : name(state.station) + ', ' + state.year + '. '}Pale is high water, deep blue is low.`, css.x0, css.y1 + (phone ? 22 : 24), bw); // on a phone the year is in the note just under it
  }
  // Keyboard focus on the print: a quiet line round the sheet.
  if (marksCv.matches(':focus-visible')) { mg.globalAlpha = 0.7; mg.strokeStyle = P.deep; mg.lineWidth = 1.5; mg.setLineDash([2, 4]); mg.strokeRect(css.x0 - 4.5, css.y0 - 4.5, bw + 9, bh + 9); mg.setLineDash([]); }
  const tick = (y, color, alpha) => { mg.globalAlpha = alpha; mg.strokeStyle = color; mg.lineWidth = 1.5; mg.lineCap = 'butt'; mg.beginPath(); mg.moveTo(css.x0 - 11, y); mg.lineTo(css.x0 - 2, y); mg.moveTo(css.x1 + 2, y); mg.lineTo(css.x1 + 11, y); mg.stroke(); };
  // A picked row: that day lifted off the print as a line on a soft band, highs and lows marked, the row ticked in the margins.
  // The band goes down first, so now's ring sits over it and the line over both. It lifts when a day is first picked;
  // moving from row to row (a drag, the arrow keys) it follows without lifting again.
  if (state.pick !== lift.pick) { if (lift.pick == null) lift.t0 = performance.now(); lift.pick = state.pick; }
  let pick = null;
  if (state.pick != null) {
    let up = 1;
    if (!reduced()) { const k = Math.min(1, Math.max(0, (performance.now() - lift.t0) / LIFT_MS)); up = 1 - (1 - k) ** 3; if (k < 1) { cancelAnimationFrame(lift.raf); lift.raf = requestAnimationFrame(() => drawMarks()); } }
    const y = yOf(state.pick), full = Math.min(46, bh * 0.08), fs = 12, lh = fs * 1.2, reach = full + 12 + lh + fs;
    const yc = y + (Math.min(Math.max(y, css.y0 + reach), css.y1 - reach) - y) * up; // near the top or bottom the band floats inside the sheet
    pick = { up, y, yc, amp: full * up, fs, lh };
    tick(y, INK, 0.85);
    const by = yc - reach - 6, bhh = reach * 2 + 12, band = mg.createLinearGradient(0, by, 0, by + bhh);
    state.band = { y0: by + bhh * 0.15, y1: by + bhh * 0.85 }; // the band's dense middle: a tap there puts the day back
    [[0, 0], [0.18, 0.3], [0.5, 0.5], [0.82, 0.3], [1, 0]].forEach(([o, a]) => band.addColorStop(o, deep(a)));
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
    const { up, yc, amp, fs, lh } = pick, t0 = lay.timeAt(state.pick, 0), s = state.series, off = rowOff();
    const yAt = (ms) => yc + amp - s.level(ms) * amp * 2, c0 = COAT_INSET.x / bw, N = 120;
    mg.beginPath();
    for (let k = 0; k <= N; k++) { const c = c0 + ((1 - 2 * c0) * k) / N, xx = css.x0 + c * bw, yy = yAt(t0 + c * lay.rowMs); k ? mg.lineTo(xx, yy) : mg.moveTo(xx, yy); }
    mg.save(); mg.shadowColor = deep(0.75); mg.shadowBlur = 4 * dpr; mg.shadowOffsetY = 1.5 * dpr;
    mg.lineCap = 'round'; mg.lineJoin = 'round'; mg.strokeStyle = ON_PRINT; mg.lineWidth = 1.7; mg.globalAlpha = Math.min(1, up * 1.4); mg.stroke();
    const ts = turns(s, t0, t0 + lay.rowMs).filter((p) => p.ms >= t0 + c0 * lay.rowMs && p.ms <= t0 + (1 - c0) * lay.rowMs);
    mg.fillStyle = ON_PRINT; for (const p of ts) { mg.beginPath(); mg.arc(css.x0 + ((p.ms - t0) / lay.rowMs) * bw, yAt(p.ms), 2.5, 0, 7); mg.fill(); }
    mg.restore();
    // Labels: height over time, a dark halo under paper-coloured text, kept inside the sheet and clear of each other.
    // Times on the same clock as the rows: standard time on clock days, so they agree with the axis.
    mg.font = `${fs}px ${SERIF}`; mg.textAlign = 'center'; mg.lineJoin = 'round'; mg.lineWidth = 3; mg.strokeStyle = deep(0.92); mg.fillStyle = ON_PRINT; mg.globalAlpha = up;
    const right = { true: -Infinity, false: -Infinity };
    for (const p of ts) {
      const a = `${ft1(p.ft)} ft`, b = clockAt(p.ms, off(p.ms)).time, w = Math.max(mg.measureText(a).width, mg.measureText(b).width), yy = yAt(p.ms);
      const lx = Math.min(Math.max(css.x0 + ((p.ms - t0) / lay.rowMs) * bw, cx0 + w / 2 + 3), cx1 - w / 2 - 3);
      if (lx - w / 2 < right[p.high] + 8) continue; right[p.high] = lx + w / 2;
      const ya = p.high ? yy - 9 - fs / 2 - lh : yy + 9 + fs / 2;
      for (const [txt, ty] of [[a, ya], [b, ya + lh]]) { mg.strokeText(txt, lx, ty); mg.fillText(txt, lx, ty); }
    }
  }
  mg.globalAlpha = 1;
}

// The clock a row's times are read on (standard time on clock days, the wall on moon days).
const rowOff = () => rowClock(state.station, state.moonRows, wall);

function readNow() {
  const now = Date.now(), s = state.now; if (!s) return;
  const ft = s.feet(now), up = s.feet(now + 10 * 60e3) > ft, moon = sky ? `  ·  ${sky.skyAt(now, state.station.lat, state.station.lng).moon.name}` : '';
  $('#read').textContent = `${clock(now)}  ·  ${s.source === 'computed' ? 'about ' + ft1(ft) : ft.toFixed(2).replace('-', '−')} ft, ${up ? 'rising' : 'falling'}${moon}`;
}
// Keep room in the heading for the longest reading this year's rows can give, so picking a day never moves the sheet.
let longest = [];
function reserveDay() {
  const el = $('#day'), probe = el.cloneNode(); probe.removeAttribute('id'); probe.removeAttribute('aria-live'); probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;left:0;right:0;visibility:hidden;min-height:0'; el.parentNode.appendChild(probe);
  let h = 0; for (const t of longest) { probe.textContent = t; h = Math.max(h, probe.getBoundingClientRect().height); } probe.remove();
  const px = h ? `${Math.ceil(h)}px` : ''; if (el.style.minHeight !== px) el.style.minHeight = px;
}
const readingAt = (row) => { const lay = state.lay, t0 = lay.timeAt(row, 0); return dayReading(t0, turns(state.series, t0, t0 + lay.rowMs), rowOff(), { moonRows: state.moonRows, about: state.series.source === 'computed', standard: !state.moonRows && isDaylight(state.station, t0 + 12 * HOUR) }); };
function readDay() {
  const lay = state.lay;
  if (!lay) { $('#day').textContent = ''; marksCv.setAttribute('aria-valuetext', 'No day picked'); return; }
  if (state.pick == null) {
    $('#day').textContent = Math.abs(state.year - new Date().getFullYear()) > 20 ? 'Far from today the constants fit less well; treat this year as a sketch.' : 'Tap a row to read that day.';
    marksCv.setAttribute('aria-valuetext', 'No day picked'); return;
  }
  const text = readingAt(state.pick);
  $('#day').textContent = text;
  marksCv.setAttribute('aria-valuenow', state.pick + 1); marksCv.setAttribute('aria-valuetext', text.replace(/:.*/, ''));
}
function credit() {
  const s = state.series, st = state.station;
  $('#credit').textContent = `Predicted tides, not measurements; wind, weather and rivers move the water too. Not for navigation. Printed to this place's own range, so a small tide prints as strongly as a large one. ${s.source === 'computed' ? `Computed here from NOAA CO-OPS harmonic constants for station ${st.id}, fetched ${isoDay(s.fetched)}.` : `NOAA CO-OPS predictions for station ${st.id}, fetched ${isoDay(s.fetched)}.`} Not a NOAA product.`;
}
function describe() {
  const lay = state.lay;
  marksCv.setAttribute('aria-label', `A year of predicted tides at ${name(state.station)}, ${state.year}, printed as a cyanotype. ${state.moonRows ? 'One row a moon day' : 'One row a day, midnight to midnight in standard time'}, January at the top; pale is high water, deep blue is low.`);
  if (lay) marksCv.setAttribute('aria-valuemax', lay.rows);
}

// Run frame(k) with k from 0 to 1 over ms, one animation at a time.
let anim = 0;
function animate(ms, frame) {
  cancelAnimationFrame(anim); const t0 = performance.now();
  const step = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / ms)); frame(k); if (k < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}

// The controls show the state: which rows, which year, the arrows stopping at 1900 and 2100.
function syncControls() {
  $('#rows-moon').setAttribute('aria-pressed', state.moonRows); $('#rows-clock').setAttribute('aria-pressed', !state.moonRows);
  $('#year').textContent = state.year; $('#prev').disabled = state.year <= YEARS[0]; $('#next').disabled = state.year >= YEARS[1];
}
function busy(on) { $('.year').setAttribute('aria-busy', on); marksCv.setAttribute('aria-busy', on); }
// The circle round the row choice showing is drawn on as the first print comes up (style.css, .inked); after that it
// follows the choice.
const inkRing = () => { if (!document.documentElement.classList.contains('inked')) setTimeout(() => document.documentElement.classList.add('inked'), still() ? 0 : DEVELOP_MS * 0.6); };

// Lay the loaded year out again and print it. develop: the full develop from the unexposed coat (first load, new place);
// otherwise a quick change-over from the last print (new year, new row length), so stepping through years never waits.
function relayout(develop) {
  state.lay = layout(yearSpan(state.station, state.year), state.moonRows ? MOON_DAY_H : 24);
  state.grid = fieldGrid(state.series, state.lay, 128); printer.setField(state.grid); state.pick = null;
  longest = Array.from({ length: state.lay.rows }, (_, r) => readingAt(r)).sort((a, b) => b.length - a.length).slice(0, 4);
  syncControls(); describe(); reserveDay(); place();
  if (still()) { cancelAnimationFrame(anim); state.dev = 1; state.mix = 1; drawPrint(); }
  else if (develop) { state.dev = 0; state.mix = 1; drawPrint(); animate(DEVELOP_MS, (k) => { state.dev = 0.5 - Math.cos(Math.PI * k) / 2; drawPrint(); }); }
  else { state.dev = 1; state.mix = 0; drawPrint(); animate(CHANGE_MS, (k) => { state.mix = 1 - (1 - k) ** 2; drawPrint(); }); }
  drawMarks(); readDay();
}

function setUrl() {
  const q = new URLSearchParams({ station: state.station.id }); if (state.year !== thisYearAt(state.station)) q.set('year', state.year); if (!state.moonRows) q.set('rows', 'clock');
  history.replaceState(null, '', `?${q}`);
}

// Load a place and year. The newest call wins; an older one finishing late is dropped.
let loads = 0;
async function load(station, year, note = '') {
  const my = ++loads, newPlace = state.station?.id !== station.id || !state.series;
  Object.assign(state, { station, year }); syncControls(); busy(true); setUrl();
  $('#name').textContent = name(station); document.title = `${name(station)} · Year of the Tides`;
  if (newPlace) { state.series = null; state.now = null; $('#read').textContent = ''; drawUnexposed(); readDay(); }
  // Loading words only if the wait is long enough to notice (a computed year takes a moment; a NOAA call can take seconds).
  const words = setTimeout(() => { if (my === loads) status(`${newPlace ? 'Coating the paper' : 'Printing ' + year} for ${name(station)}`); }, state.printed ? 300 : 0);
  try {
    const span = yearSpan(station, year), thisYear = thisYearAt(station);
    const series = await loadSpan(station, span.start - DAY, span.days + 3);
    const now = year === thisYear ? series : (!newPlace && state.now) || (await loadSpan(station, yearSpan(station, thisYear).start - DAY, yearSpan(station, thisYear).days + 3));
    await skyReady;
    if (my !== loads) return;
    clearTimeout(words); Object.assign(state, { series, now, printed: true });
    status(note, note ? 'note' : ''); credit(); readNow(); place(); relayout(newPlace); // text first: place() measures the heading and footer
  } catch (err) {
    if (my !== loads) return;
    clearTimeout(words); console.error(err);
    state.series = null; state.now = null; $('#read').textContent = ''; drawUnexposed(); readDay();
    status('This place did not print. NOAA may not be answering. Choose another place.', 'fail');
  } finally { if (my === loads) { busy(false); inkRing(); } }
}

// ---- controls: attached at once, so the page answers before the tides arrive ----
const stationsReady = loadStations(); loadHarmonics(); // both downloads start together
stationsReady.then((s) => { state.places = s.length; }).catch(() => {});
syncControls();
const picker = makePicker(stationsReady, (s, note) => { if (s.id !== state.station?.id || !state.series) load(s, state.year, note); else if (note) status(note, 'note'); });
const about = makeAbout();
// The poster's code loads on the first click, so it never weighs on the first load.
let poster = null; const posterReady = () => (poster ||= import('./print.js').then((m) => m.makePoster({ loadSpan, moonQuarters: async (a, b) => (await skyReady)?.moonQuarters(a, b) ?? [] })));
const anyOpen = () => !!document.querySelector('dialog[open]');
$('#place').onclick = () => picker.open(state.station);
$('#about-btn').onclick = () => about.open(state.series, state.places, state.moonRows);
$('#poster').onclick = () => { if (state.station) posterReady().then((p) => p.open(state.station, state.year, state.moonRows), (err) => { console.error(err); poster = null; }); };
const setRows = (moon) => {
  if (moon === state.moonRows) return; state.moonRows = moon; syncControls();
  if (state.station) setUrl(); if (state.series) relayout(false); else describe();
};
const shiftYear = (d) => { if (!state.station) return; const y2 = Math.min(YEARS[1], Math.max(YEARS[0], state.year + d)); if (y2 !== state.year) load(state.station, y2); };
$('#rows-moon').onclick = () => setRows(true); $('#rows-clock').onclick = () => setRows(false);
$('#prev').onclick = () => shiftYear(-1); $('#next').onclick = () => shiftYear(1);
addEventListener('keydown', (e) => {
  if (anyOpen() || e.target.closest?.('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'm' || e.key === 'M') setRows(!state.moonRows);
  else if (e.key === 'ArrowLeft') shiftYear(-1);
  else if (e.key === 'ArrowRight') shiftYear(1);
  else if (e.key === 'Escape' && state.pick != null) setPick(null);
});

// ---- picking a day: tap, drag, or the arrow keys on the focused print ----
function setPick(row) {
  const lay = state.lay; if (!lay) return;
  const r = row == null ? null : Math.min(lay.rows - 1, Math.max(0, Math.round(row)));
  if (r === state.pick) return; state.pick = r; drawMarks(); readDay();
}
const nowRow = () => { const lay = state.lay, r = Math.floor(lay.rowOf(Date.now())); return r >= 0 && r < lay.rows ? r : 0; };
marksCv.addEventListener('keydown', (e) => {
  const lay = state.lay; if (!lay || anyOpen()) return;
  const month = Math.round(lay.rows / 12), p = state.pick;
  const to = { ArrowDown: p == null ? nowRow() : p + 1, ArrowUp: p == null ? nowRow() : p - 1, PageDown: (p ?? nowRow()) + month, PageUp: (p ?? nowRow()) - month, Home: 0, End: lay.rows - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); setPick(to); }
});
marksCv.addEventListener('focus', () => drawMarks()); marksCv.addEventListener('blur', () => drawMarks());

const rowAt = (y) => { const { css } = state.box; return ((y - css.y0) / (css.y1 - css.y0)) * (state.lay.rows - 1); };
const pointers = new Set(); let drag = null;
function endDrag(e, cancelled) {
  pointers.delete(e.pointerId); if (!drag || drag.id !== e.pointerId) return;
  clearTimeout(drag.wait);
  if (cancelled) setPick(drag.before); // the browser took the gesture (a pinch): put the day back as it was
  else if (drag.band && !drag.moved) setPick(null); // a tap on the lifted band puts the day back
  else if (!drag.picked) setPick(rowAt(drag.y));
  drag = null;
}
marksCv.addEventListener('pointerdown', (e) => {
  if (!state.lay) return;
  pointers.add(e.pointerId);
  if (pointers.size > 1) { if (drag) { clearTimeout(drag.wait); setPick(drag.before); drag = null; } return; } // two fingers: a pinch, not a pick
  const { css } = state.box, v = (e.clientY - css.y0) / (css.y1 - css.y0), u = (e.clientX - css.x0) / (css.x1 - css.x0);
  if (v < -0.01 || v > 1.01 || u < -0.05 || u > 1.05) { setPick(null); return; } // off the sheet: put the day back
  const band = !!state.band && e.clientY >= state.band.y0 && e.clientY <= state.band.y1;
  drag = { id: e.pointerId, before: state.pick, x0: e.clientX, y0: e.clientY, y: e.clientY, moved: false, band, picked: false, wait: 0 };
  try { marksCv.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  if (band) return;
  // A finger waits a moment, in case a second one follows for a pinch; a mouse or pen picks at once.
  const pick = () => { if (drag && !drag.picked) { drag.picked = true; setPick(rowAt(drag.y)); } };
  if (e.pointerType === 'touch') drag.wait = setTimeout(pick, 90); else pick();
});
marksCv.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  drag.y = e.clientY; if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true;
  if (drag.moved) { clearTimeout(drag.wait); drag.picked = true; setPick(rowAt(e.clientY)); }
});
marksCv.addEventListener('pointerup', (e) => endDrag(e, false));
marksCv.addEventListener('pointercancel', (e) => endDrag(e, true));

// Re-lay the sheet when the window changes, or when the heading or controls change height (text arriving, wrapping on a small phone).
let rt = 0; const reflow = () => { clearTimeout(rt); rt = setTimeout(() => { reserveDay(); place(); if (state.dev >= 1 || !state.series) drawPrint(); drawMarks(); }, 60); };
addEventListener('resize', reflow);
const ro = new ResizeObserver(reflow); ro.observe($('.hud')); ro.observe($('footer'));
setInterval(() => { readNow(); drawMarks(); }, 30e3);

// The bundled serif: the page paints at once in whatever face is ready, and lays out and draws again when it arrives
// (the heading may change height, and canvas text is drawn in the face as it stands when drawn).
if (document.fonts) Promise.all([`15px ${SERIF}`, `italic 15px ${SERIF}`].map((f) => document.fonts.load(f))).then(reflow, () => {});

// ---- first load: the coated sheet at once, then the tides ----
drawUnexposed(); status('Coating the paper');
stationsReady.then((stations) => {
  const byId = new Map(stations.map((s) => [s.id, s])), first = byId.get(params.get('station')) || byId.get('8747437') || stations[0];
  const y = Number(params.get('year')); if (!state.station) load(first, y >= YEARS[0] && y <= YEARS[1] ? y : thisYearAt(first));
}).catch((err) => { console.error(err); busy(false); status('The places did not load. Check the connection and reload the page.', 'fail'); });
