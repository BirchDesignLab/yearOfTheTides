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
