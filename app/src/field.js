// The year as one field: rows down, time across, value = predicted water from 0 (lowest) to 1 (highest).
// A row is a clock day (24 h, local standard time, so no row is torn by daylight time) or a moon day
// (24 h 50 min, moonrise to moonrise), which stacks the moon's tides into columns.
// Pure functions, no DOM, so they run in tests.
export const HOUR = 3600e3, DAY = 86400e3, MOON_DAY_H = 24.8412;

// The span a calendar year covers at a station, in local standard time.
export function yearSpan(station, year) {
  const start = Date.UTC(year, 0, 1) - station.tz * HOUR, end = Date.UTC(year + 1, 0, 1) - station.tz * HOUR;
  return { year, start, end, days: Math.round((end - start) / DAY) };
}

// Field layout for a year and a row length (hours). The last row may run a little past the year's end.
export function layout(span, rowH) {
  const rowMs = rowH * HOUR, rows = Math.ceil((span.end - span.start) / rowMs);
  return { ...span, rowH, rowMs, rows,
    rowOf: (ms) => (ms - span.start) / rowMs,                    // fractional row
    colOf: (ms) => (((ms - span.start) % rowMs) + rowMs) % rowMs / rowMs, // 0..1 across a row
    timeAt: (row, col) => span.start + (row + col) * rowMs };
}

// Grid of levels, rows x cols, row-major, as bytes 0..255 for a texture and floats 0..1.
export function fieldGrid(series, lay, cols = 128) {
  const f = new Float32Array(lay.rows * cols), b = new Uint8Array(lay.rows * cols);
  for (let r = 0; r < lay.rows; r++) for (let c = 0; c < cols; c++) {
    const v = Math.min(1, Math.max(0, series.level(lay.timeAt(r, c / (cols - 1))))), i = r * cols + c;
    f[i] = v; b[i] = Math.round(v * 255);
  }
  return { cols, rows: lay.rows, f, b };
}

// Words for reading a row. Kept here, pure, so the tests can hold them to the axis.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// A height in feet to one place, with a true minus sign and no "-0.0".
export const ft1 = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace('-', '−');
// A moment as the clock reads it at a fixed offset from UTC (hours): { date: 'Jul 2', time: '1:39 pm', day: whole days since 1970 }.
export function clockAt(ms, offsetH) {
  const local = ms + offsetH * HOUR, d = new Date(local), h = d.getUTCHours();
  return { date: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`, time: `${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`, day: Math.floor(local / DAY) };
}
// The clock a row's times are read on. Clock-day rows are laid out in standard time, so their times stay in standard
// time to agree with the axis; moon-day rows have no axis of hours and read the clock on the wall.
// wall(ms): hours from UTC on the wall at that moment (data.js wallOffset).
export const rowClock = (station, moonRows, wall) => (moonRows ? (ms) => wall(ms) : () => station.tz);
// One row read back: "Jul 2, from 5:03 am: high about 2.1 ft at 1:39 pm, low 0.0 ft at 12:39 am (Jul 3)".
// t0: the row's start; ts: its turns from turns(); offset(ms): hours from UTC; about: heights are computed, so say
// "about" once, on the first; moonRows: say where the row starts; standard: the row keeps standard time while the wall clock does not.
export function dayReading(t0, ts, offset, { moonRows, about, standard = false }) {
  const start = clockAt(t0, offset(t0));
  const head = moonRows ? `${start.date}, from ${start.time}` : `${start.date}${standard ? ', standard time' : ''}`;
  let date = start.day; // a turn on a new date is marked once, on the first turn of that date
  const parts = ts.map((p, i) => { const c = clockAt(p.ms, offset(p.ms)), mark = c.day !== date ? ` (${c.date})` : ''; date = c.day; return `${p.high ? 'high' : 'low'} ${about && i === 0 ? 'about ' : ''}${ft1(p.ft)} ft at ${c.time}${mark}`; });
  return `${head}: ${parts.join(', ') || 'no high or low in this row'}`;
}

// Highs and lows between two moments, from the smooth series sampled every 6 minutes. [{ ms, ft, high }]
export function turns(series, from, to) {
  const step = 6 * 60e3, out = []; let a = series.feet(from - step), b = series.feet(from);
  for (let t = from; t <= to; t += step) {
    const c = series.feet(t + step);
    if (b > a && b >= c) out.push({ ms: t, ft: b, high: true }); else if (b < a && b <= c) out.push({ ms: t, ft: b, high: false });
    a = b; b = c;
  }
  return out;
}
