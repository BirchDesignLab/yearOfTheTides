// A place's tide as a small swatch for the picker: its coming season as moon-day rows, printed like the sheet,
// from its four main tides only (M2 and S2, twice a day; K1 and O1, once a day). Pure, no DOM, so it runs in tests.
import { computeHourly } from './data.js';
import { HOUR, DAY, MOON_DAY_H, yearSpan } from './field.js';

export const FOUR = ['M2', 'S2', 'K1', 'O1'];
const SPEED = [28.9841042, 30, 15.0410686, 13.9430356].map((d) => (d * Math.PI) / 180); // radians per hour
const R = Math.PI / 180;

// The four tides' amplitude and phase at a station, from harmonics.json's packed [offset, nameIndex, amplitude, phase, ...];
// null if it has none of them.
export function fourOf(names, packed) {
  if (!packed) return null;
  const amp = [0, 0, 0, 0], ph = [0, 0, 0, 0];
  for (let i = 1; i < packed.length; i += 3) { const k = FOUR.indexOf(names[packed[i]]); if (k >= 0) { amp[k] = packed[i + 1]; ph[k] = packed[i + 2]; } }
  return amp.some((a) => a > 0) ? { amp, ph } : null;
}

// Form factor F = (K1 + O1) / (M2 + S2) and its plain words.
export const formFactor = ({ amp }) => (amp[2] + amp[3]) / (amp[0] + amp[1]);
export function tideKind(F) {
  if (!(F >= 0)) return '';
  return F < 0.25 ? 'two tides a day' : F < 1.5 ? 'two uneven tides a day' : F <= 3 ? 'mostly one tide a day' : 'one tide a day';
}

// The sky's part, the same for every station: each tide's node factor f and its argument at tRef (radians), read from the
// tide predictor by asking it for one tide of unit amplitude at phase 0 and at 90 degrees. Changes by a hair in a month.
export function skyAt(tRef) {
  const f = [], v = [];
  FOUR.forEach((_, k) => { const c = computeHourly(FOUR, [0, k, 1, 0], tRef, 1)[0], s = computeHourly(FOUR, [0, k, 1, 90], tRef, 1)[0]; f.push(Math.hypot(c, s)); v.push(Math.atan2(s, c)); });
  return { tRef, f, v };
}

// Where the swatch starts: the moon-day row of this year's sheet that holds now, so the swatch is the coming season of
// the print as the page lays it out.
export const ROW_MS = MOON_DAY_H * HOUR;
export function swatchStart(station, now) {
  const year = new Date(now + station.tz * HOUR).getUTCFullYear(), span = yearSpan(station, year);
  return span.start + Math.floor((now - span.start) / ROW_MS) * ROW_MS;
}

// Feet (relative, no datum) at time t from the four tides.
export function level4(four, sky, t) {
  const hr = (t - sky.tRef) / HOUR; let h = 0;
  for (let k = 0; k < 4; k++) if (four.amp[k]) h += sky.f[k] * four.amp[k] * Math.cos(sky.v[k] + SPEED[k] * hr - four.ph[k] * R);
  return h;
}

// rows x cols of water, 0 (lowest) to 1 (highest), row-major, scaled to the swatch's own range like the sheet.
export function swatchField(four, sky, t0, rows, cols) {
  const out = new Float32Array(rows * cols); let lo = Infinity, hi = -Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const h = (out[r * cols + c] = Math.fround(level4(four, sky, t0 + (r + c / (cols - 1)) * ROW_MS))); if (h < lo) lo = h; if (h > hi) hi = h; }
  const span = hi - lo || 1; for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / span;
  return out;
}

// The sheet's tone ramp (sunprint.js): low water deep blue, high water bare paper. P: palette() rgb arrays.
export function toneOf(P) {
  const DEEP = P.rgb('deep'), MID = P.rgb('mid'), UPPER = P.rgb('print-upper'), PAPER = P.rgb('paper'), mix = (a, b, f, i) => a[i] + (b[i] - a[i]) * f;
  return (t, out) => { t = Math.min(1, Math.max(0, (t - 0.12) / 0.8)); t = t * t * (3 - 2 * t);
    let a, b, f; if (t < 0.55) { a = DEEP; b = MID; f = t / 0.55; } else { const g = Math.pow((t - 0.55) / 0.45, 1.4); if (g < 0.5) { a = MID; b = UPPER; f = g / 0.5; } else { a = UPPER; b = PAPER; f = (g - 0.5) / 0.5; } }
    out[0] = mix(a, b, f, 0); out[1] = mix(a, b, f, 1); out[2] = mix(a, b, f, 2); return out; };
}

// A small random source, the same for the same seed.
function rng(seed) { let s = ((seed >>> 0) * 2654435761 || 1) >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// Smooth noise along a line, n points with a feature every `step` points, 0..1.
function line(n, step, rnd) { const k = Math.ceil(n / step) + 2, p = Array.from({ length: k }, rnd), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = i / step, j = Math.floor(u), f = u - j, g = f * f * (3 - 2 * f); out[i] = p[j] + (p[j + 1] - p[j]) * g; } return out; }

// The coat's edge as the sheet has it, at swatch size: the brush pulled across, so the left and right ends are bristle
// fingers of differing reach and the top and bottom a steadier wavering line. Alpha 0..1 for w x h; d: pixels per CSS px.
export function coatEdge(w, h, d, seed = 1) {
  const rnd = rng(seed + 977), a = new Float32Array(w * h), soft = 0.7 * d;
  const bl = line(h, 1.6 * d, rnd), br = line(h, 1.6 * d, rnd), wl = line(h, 9 * d, rnd), wr = line(h, 9 * d, rnd), wt = line(w, 14 * d, rnd), wb = line(w, 14 * d, rnd);
  for (let y = 0; y < h; y++) {
    const L = d * (0.4 + 1.1 * wl[y] + 1.6 * bl[y] * bl[y]), Rr = d * (0.4 + 1.1 * wr[y] + 1.6 * br[y] * br[y]);
    for (let x = 0; x < w; x++) {
      const T = d * (0.3 + 0.8 * wt[x]), B = d * (0.3 + 0.8 * wb[x]);
      const e = Math.min(x + 0.5 - L, w - x - 0.5 - Rr, y + 0.5 - T, h - y - 0.5 - B);
      a[y * w + x] = Math.min(1, Math.max(0, e / soft + 0.5));
    }
  }
  return a;
}

// The unexposed coat in that edge, for a swatch whose tide is not known yet. coat: [r, g, b].
export function paintCoat(w, h, d, coat, seed = 1) {
  const px = new Uint8ClampedArray(w * h * 4), edge = coatEdge(w, h, d, seed), rnd = rng(seed);
  for (let i = 0; i < w * h; i++) { const k = 0.97 + 0.05 * rnd(); px[i * 4] = coat[0] * k; px[i * 4 + 1] = coat[1] * k; px[i * 4 + 2] = coat[2] * k; px[i * 4 + 3] = 255 * edge[i]; }
  return px;
}

// Paint a field into RGBA pixels w x h (rows stretched down, columns resampled across), with a fine print grain, inside
// the coat's edge. d: pixels per CSS px.
export function paintSwatch(field, rows, cols, w, h, tone, seed = 0, d = 1) {
  const px = new Uint8ClampedArray(w * h * 4), c = [0, 0, 0], rnd = rng(seed), edge = coatEdge(w, h, d, seed), line = new Float32Array(cols);
  for (let y = 0; y < h; y++) {
    // This pixel row's water: rows blended where they are finer than a pixel, eased between where they are coarser.
    const a = (y * rows) / h, b = ((y + 1) * rows) / h; line.fill(0);
    if (b - a <= 1) { const m = Math.min(rows - 1, Math.max(0, (a + b) / 2 - 0.5)), r0 = Math.floor(m), r1 = Math.min(rows - 1, r0 + 1), f = m - r0;
      for (let i = 0; i < cols; i++) line[i] = field[r0 * cols + i] * (1 - f) + field[r1 * cols + i] * f; }
    else for (let r = Math.floor(a); r < Math.min(rows, Math.ceil(b)); r++) { const wt = (Math.min(b, r + 1) - Math.max(a, r)) / (b - a); for (let i = 0; i < cols; i++) line[i] += field[r * cols + i] * wt; }
    for (let x = 0; x < w; x++) {
      const u = (x / (w - 1)) * (cols - 1), i = Math.min(cols - 2, Math.floor(u)), fr = u - i, v = line[i] * (1 - fr) + line[i + 1] * fr;
      const mt = 0.3 + 2.8 * v * (1 - v); tone(v * 0.9 + mt * (rnd() - 0.5) * 0.06, c);
      const p = (y * w + x) * 4; px[p] = c[0]; px[p + 1] = c[1]; px[p + 2] = c[2]; px[p + 3] = 255 * edge[y * w + x];
    }
  }
  return px;
}

export const startOfDay = (ms) => Math.floor(ms / DAY) * DAY;
