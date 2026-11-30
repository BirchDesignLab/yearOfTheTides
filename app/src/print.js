// Poster: one calendar year at one place as a print sheet (18 x 24 in, SVG).
// 365 lines, one per day, midnight to midnight, January at the top. Each line hides the ones behind it.
// Months down the right, moons down the left, to match the block on screen.
import { modal } from './panel.js';
import { palette } from './palette.js';
const DAY = 86400e3, HOUR = 3600e3, MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return m ? `${MONTHS[m - 1]} ${d}, ${y}` : String(iso); }; // "Nov 23, 2026"
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// series: hourly tides covering the year. quarters: [{ ms, quarter }]. Rows are local standard time (no daylight shift, so no torn rows).
export function posterSvg(station, year, series, quarters) {
  const PW = 1800, PH = 2400, X0 = 230, X1 = 1610, Y0 = 440, Y1 = 2120, AMP = 95, P = palette(), ink = P.ink, paper = P['paper-raised'];
  const start = Date.UTC(year, 0, 1) - station.tz * HOUR, days = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY), step = (Y1 - Y0) / (days - 1);
  const place = `${station.name}${station.state ? ', ' + station.state : ''}`, t = (x, y, txt, size, extra = '') => `<text x="${x}" y="${y}" font-family="Georgia,serif" font-size="${size}" fill="${ink}" ${extra}>${esc(txt)}</text>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="18in" height="24in"><rect width="${PW}" height="${PH}" fill="${paper}"/>`;
  s += t(X0, 215, 'A Year of Tides', 92) + t(X0, 278, `${place}  ·  ${year}`, 36, 'opacity=".8"');
  s += t(X1, 278, `${Math.abs(station.lat).toFixed(3)}° ${station.lat < 0 ? 'S' : 'N'}, ${Math.abs(station.lng).toFixed(3)}° ${station.lng < 0 ? 'W' : 'E'}`, 26, 'text-anchor="end" opacity=".6"');
  ['midnight', '6 am', 'noon', '6 pm', 'midnight'].forEach((l, i) => { s += t(X0 + ((X1 - X0) * i) / 4, Y0 - AMP - 26, l, 20, 'text-anchor="middle" opacity=".55"'); });
  for (let m = 0; m < 12; m++) s += t(X1 + 34, Y0 + ((Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / DAY + 2) * step + 6, MONTHS[m], 22, 'opacity=".7"');
  for (let d = 0; d < days; d++) {
    const y = Y0 + d * step; let p = '';
    for (let k = 0; k <= 48; k++) p += `${k ? 'L' : 'M'}${(X0 + ((X1 - X0) * k) / 48).toFixed(1)} ${(y - series.level(start + d * DAY + k * HOUR / 2) * AMP).toFixed(1)}`;
    s += `<path d="${p}L${X1} ${y + 40}L${X0} ${y + 40}Z" fill="${paper}"/><path d="${p}" fill="none" stroke="${ink}" stroke-width="${d % 7 ? 1.1 : 1.9}" stroke-linejoin="round"/>`;
  }
  s += `<rect x="${X0 - 2}" y="${Y1 + 2}" width="${X1 - X0 + 4}" height="60" fill="${paper}"/>`;
  for (const q of quarters) { // moons at their real dates, down the left
    const d = (q.ms - start) / DAY; if (d < 0 || d >= days) continue; const cx = X0 - 46, cy = Y0 + d * step, r = 9, right = station.lat >= 0 ? 1 : 0;
    if (q.quarter === 0) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${ink}"/>`;
    else if (q.quarter === 2) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${paper}" stroke="${ink}" stroke-width="2"/>`;
    else { const litRight = (q.quarter === 1) === !!right; s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${paper}" stroke="${ink}" stroke-width="2"/><path d="M${cx} ${cy - r}A${r} ${r} 0 0 ${litRight ? 0 : 1} ${cx} ${cy + r}Z" fill="${ink}"/>`; }
  }
  const src = series.source === 'computed' ? `computed from NOAA CO-OPS harmonic constants for station ${station.id}, fetched ${day(series.fetched)}` : `NOAA CO-OPS predictions, station ${station.id}, fetched ${day(series.fetched)}`;
  [`Each line is one day, midnight to midnight in local standard time, January at the top. Moons on the left: new, first quarter, full, last quarter, at their dates.`,
    `Line height is water height, exaggerated: the year's full range (${series.min.toFixed(1).replace('-', '−')} to ${series.max.toFixed(1).replace('-', '−')} ft from mean lower low water) is drawn ${(AMP / step).toFixed(0)} days tall.`,
    `These are predictions, not measurements: wind, weather and rivers move the water too. Not for navigation.`,
    `Tides: ${src}. Moon: astronomy-engine. Not a NOAA product.`,
  ].forEach((l, i) => { s += t(X0, Y1 + 110 + i * 32, l, 17, 'opacity=".75"'); });
  return s + '</svg>';
}

export function makePoster({ loadSpan, moonQuarters }) {
  const panel = modal('poster', { label: 'Poster' }), el = panel.el;
  el.innerHTML = `<div class="poster-head"><label><span class="poster-year">Year</span> <input type="number" min="1900" max="2100" step="1" inputmode="numeric"></label><button data-a="save">Save SVG</button><button data-a="print">Print</button><button data-a="close">Close</button><span class="poster-note" role="status"></span></div><div class="poster-sheet"></div>`;
  const year = el.querySelector('input'), sheet = el.querySelector('.poster-sheet'), note = el.querySelector('.poster-note'); let station = null, svg = '';
  async function build() {
    const y = Math.round(Number(year.value)); if (!(y >= 1900 && y <= 2100)) { note.textContent = 'Pick a year from 1900 to 2100.'; return; }
    note.textContent = 'Drawing'; const start = Date.UTC(y, 0, 1) - station.tz * HOUR;
    try { const series = await loadSpan(station, start - DAY, 369); svg = posterSvg(station, y, series, moonQuarters(start - DAY, start + 368 * DAY)); sheet.innerHTML = svg;
      note.textContent = Math.abs(y - new Date().getFullYear()) > 20 ? 'Far from today the constants fit less well; treat this year as a sketch.' : '18 x 24 inches.'; }
    catch (err) { console.error(err); note.textContent = 'This year did not draw. NOAA may not be answering; try again in a while.'; }
  }
  year.addEventListener('change', build);
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'close') panel.close(); if (a === 'print' && svg) window.print();
    if (a === 'save' && svg) { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); link.download = `year-of-tides-${station.id}-${year.value}.svg`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 5000); }
  });
  return { open(s, y) { station = s; year.value = y; panel.open(el.querySelector('[data-a=close]')); build(); } };
}
