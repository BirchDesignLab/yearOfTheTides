// Stations and tide predictions. Hourly values, UTC, feet above MLLW.
// Tides are computed here in the browser from NOAA's harmonic constants (data/harmonics.json), so there
// is no data call and any year works. Checked against NOAA's published predictions at every station with
// constants (scripts/tides/sweep.mjs, 2027 hourly): within 0.05 ft. A station with no constants on file falls
// back to a live NOAA call (no key, browser calls allowed), cached for the day.
import { astro, constituents as C } from '../vendor/tide-predictor.js';
const API = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const DAY = 86400e3, HOUR = 3600e3;
export const SPAN_DAYS = 736; // two years, so the view can run a year ahead and still see a year beyond

// Names shown differently from NOAA's. 8762483 is NOAA's "I-10 Bonnet Carre Floodway": the last word is left off,
// since this page says nothing about high water on land. The station id in the credit still identifies it.
export const RENAME = { 8762483: 'I-10 Bonnet Carre' };
export async function loadStations() {
  const j = await (await fetch('data/stations.json')).json();
  return j.stations.map(([id, name, state, lat, lng, tz]) => ({ id, name: RENAME[id] || titleCase(name), state, lat, lng, tz }));
}

// NOAA sets many names, or parts of them, in capitals (BOSTON; ANCHORAGE, Knik Arm). Set those words in title case,
// keeping abbreviations. In a name that is all capitals every word is set; otherwise only words of three letters or more.
const KEEP = new Set(['ICWW', 'ICW', 'USCG', 'NERR', 'NOAA', 'ANVSA', 'GNSS', 'USS', 'NAS', 'PGA', 'MSF', 'GPS', 'HVN', 'HBR', 'CBBT', 'MARAD', 'LAWMA', 'A1A', 'US', 'RR', 'NE', 'NW', 'SE', 'SW']);
export function titleCase(s) {
  const all = s === s.toUpperCase();
  return s.replace(/[A-Z][A-Z0-9']*/g, (w) => (KEEP.has(w) || /\d/.test(w) || (!all && w.length < 3) ? w : w[0] + w.slice(1).toLowerCase()))
    .replace(/\b([OD])'([a-z])/g, (m, a, b) => a + "'" + b.toUpperCase()).replace(/(?<!^|\()\b(Of|The|And|At|On|In)\b/g, (w) => w.toLowerCase());
}

const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');

// The constants, fetched once. Call early to start the download alongside the station list.
let harmonics = null;
export function loadHarmonics() {
  if (!harmonics) harmonics = fetch('data/harmonics.json').then((r) => { if (!r.ok) throw new Error(`harmonics ${r.status}`); return r.json(); }).catch((err) => { console.error(err); return { names: [], stations: {} }; });
  return harmonics;
}

// Hourly values from t0 for a number of days, computed from harmonic constants. packed: [offset, nameIndex, amplitude, phase, ...]
// Done NOAA's way, so the result matches its published predictions (issue #3): per calendar year, each tide's
// equilibrium argument at 1 January and its node factor for the middle of the year, held for that year. The
// vendored predictor gives the tides' speeds and arguments; it recomputes node factors daily, which drifts from
// NOAA by up to 0.4 ft, so the sum is done here.
export function computeHourly(names, packed, t0, days) {
  const cons = []; for (let i = 1; i < packed.length; i += 3) if (C[names[packed[i]]]) cons.push({ m: tideModel(names[packed[i]]), amp: packed[i + 1], g: packed[i + 2] });
  const n = days * 24, out = new Array(n);
  for (let k = 0; k < n;) {
    const jan1 = Date.UTC(new Date(t0 + k * HOUR).getUTCFullYear(), 0, 1), next = Date.UTC(new Date(jan1).getUTCFullYear() + 1, 0, 1);
    const a0 = astro(new Date(jan1)), mid = astro(new Date((jan1 + next) / 2));
    const p = cons.map(({ m, amp, g }) => { const { f, u } = m.fu(mid); return [amp * f, D2R * m.speed, D2R * (m.V(a0) + u - g)]; });
    for (; k < n && t0 + k * HOUR < next; k++) {
      const x = (t0 + k * HOUR - jan1) / HOUR; let s = packed[0];
      for (const [A, w, phi] of p) s += A * Math.cos(w * x + phi);
      out[k] = s;
    }
  }
  return out;
}

// Schureman's node factors f and corrections u (degrees), as in the vendored predictor (which does not export them),
// except that M1's angle Q is kept in the quadrant of P.
const D2R = Math.PI / 180, R2D = 180 / Math.PI, rad = (x) => D2R * x.value;
const fM2 = (a) => Math.cos(rad(a.I) / 2) ** 4 / (Math.cos(rad(a.omega) / 2) ** 4 * Math.cos(rad(a.i) / 2) ** 4);
const fO1 = (a) => { const I = rad(a.I), o = rad(a.omega); return (Math.sin(I) * Math.cos(I / 2) ** 2) / (Math.sin(o) * Math.cos(o / 2) ** 2 * Math.cos(rad(a.i) / 2) ** 4); };
const iFactor = (a) => 1 - 1.5 * Math.sin(rad(a.i)) ** 2;
const SCHUREMAN = {
  Mm: (a) => ({ f: (2 / 3 - Math.sin(rad(a.I)) ** 2) / ((2 / 3 - Math.sin(rad(a.omega)) ** 2) * iFactor(a)), u: 0 }),
  Mf: (a) => ({ f: Math.sin(rad(a.I)) ** 2 / (Math.sin(rad(a.omega)) ** 2 * Math.cos(rad(a.i) / 2) ** 4), u: -2 * a.xi.value }),
  O1: (a) => ({ f: fO1(a), u: 2 * a.xi.value - a.nu.value }),
  K1: (a) => { const I = rad(a.I); return { f: Math.sqrt(0.2523 * Math.sin(2 * I) ** 2 + 0.1689 * Math.sin(2 * I) * Math.cos(rad(a.nu)) + 0.0283) / (0.5023 * Math.sin(2 * rad(a.omega)) * iFactor(a) + 0.1681), u: -a.nup.value }; },
  J1: (a) => ({ f: Math.sin(2 * rad(a.I)) / (Math.sin(2 * rad(a.omega)) * iFactor(a)), u: -a.nu.value }),
  OO1: (a) => { const I = rad(a.I), o = rad(a.omega); return { f: (Math.sin(I) * Math.sin(I / 2) ** 2) / (Math.sin(o) * Math.sin(o / 2) ** 2 * Math.cos(rad(a.i) / 2) ** 4), u: -2 * a.xi.value - a.nu.value }; },
  M2: (a) => ({ f: fM2(a), u: 2 * a.xi.value - 2 * a.nu.value }),
  K2: (a) => { const I = rad(a.I); return { f: Math.sqrt(0.2523 * Math.sin(I) ** 4 + 0.0367 * Math.sin(I) ** 2 * Math.cos(2 * rad(a.nu)) + 0.0013) / (0.5023 * Math.sin(rad(a.omega)) ** 2 * iFactor(a) + 0.0365), u: -2 * a.nupp.value }; },
  L2: (a) => { const P = rad(a.P), t = Math.tan(rad(a.I) / 2); return { f: fM2(a) * Math.sqrt(1 - 12 * t * t * Math.cos(2 * P) + 36 * t ** 4), u: 2 * a.xi.value - 2 * a.nu.value - R2D * Math.atan(Math.sin(2 * P) / (1 / (6 * t * t) - Math.cos(2 * P))) }; },
  M1: (a) => { const P = rad(a.P), I = rad(a.I), c = Math.cos(I); return { f: fO1(a) * Math.sqrt(0.25 + 1.5 * c * Math.cos(2 * P) * Math.cos(I / 2) ** -0.5 + 2.25 * c * c * Math.cos(I / 2) ** -4), u: a.xi.value - a.nu.value + R2D * Math.atan2(((5 * c - 1) / (7 * c + 1)) * Math.sin(P), Math.cos(P)) }; },
  M3: (a) => ({ f: fM2(a) ** 1.5, u: 3 * (a.xi.value - a.nu.value) }),
};
// Where NOAA's conventions differ from the predictor's tables (found by scripts/tides/drift.mjs, held over 2022 to 2036).
// These compounds NOAA builds from their members, L2 with its own node factor and its 180 degrees.
const MEMBERS = { ML4: 'M2 L2', '3ML8': '3M2 L2', MLN2S2: 'M2 L2 N2 -2S2', '2ML2S2': '2M2 L2 -2S2', MKL2S2: 'M2 K2 L2 -2S2', '2MLNS6': '2M2 L2 N2 -S2',
  '3MLS6': '3M2 L2 -S2', '2NMLS6': '2N2 M2 L2 -S2', '4MLS8': '4M2 L2 -S2', '4MSL12': '4M2 S2 L2', MP1: 'M2 -P1', MSK5: 'M2 S2 K1' };
const SHIFT = { M3: 180, '3KM5': 180, RP1: 180 }; // degrees added to the predictor's argument
const nodal = (name, a) => C[name].correction(a, SCHUREMAN);
function tideModel(name) {
  const c = C[name];
  if (name === 'M1') return { speed: c.speed, V: (a) => a['T+h-s'].value - 90, fu: SCHUREMAN.M1 }; // NOAA's M1 argument leaves out p
  if (name === 'SIGMA1') return { speed: c.speed, V: (a) => c.value(a), fu: (a) => { const o = nodal('O1', a); return { f: o.f * o.f, u: 2 * o.u }; } }; // O1's node factor twice
  if (!MEMBERS[name]) return { speed: c.speed, V: (a) => c.value(a) + (SHIFT[name] ?? 0), fu: (a) => nodal(name, a) };
  const m = MEMBERS[name].split(' ').map((t) => { const [, k, n] = /^(-?\d*)(.+)$/.exec(t); return [n, k === '-' ? -1 : Number(k || 1)]; });
  return { speed: c.speed, V: (a) => m.reduce((s, [n, k]) => s + k * C[n].value(a), 0),
    fu: (a) => m.reduce((r, [n, k]) => { const x = nodal(n, a); return { f: r.f * x.f ** Math.abs(k), u: r.u + k * x.u }; }, { f: 1, u: 0 }) };
}

// Hourly values for any span: computed if the station has constants, else asked of NOAA.
export async function loadSpan(station, t0, days) {
  const h = await loadHarmonics(), packed = h.stations[station.id];
  if (packed) return series(station, t0, computeHourly(h.names, packed, t0, days), h.fetched, 'computed');
  const v = [];
  for (let d = 0; d < days; d += 184) {
    const q = new URLSearchParams({ product: 'predictions', application: 'year-of-tides', station: station.id, begin_date: ymd(t0 + d * DAY), end_date: ymd(t0 + (Math.min(days, d + 184) - 1) * DAY), datum: 'MLLW', time_zone: 'gmt', units: 'english', interval: 'h', format: 'json' });
    const j = await (await fetch(`${API}?${q}`)).json(); if (!j.predictions) throw new Error(j.error?.message || 'NOAA returned no predictions for this station');
    for (const p of j.predictions) v.push(Number(p.v));
  }
  if (v.length !== days * 24) throw new Error(`expected ${days * 24} hourly values, got ${v.length}`);
  return series(station, t0, v, new Date().toISOString().slice(0, 10), 'noaa');
}

// US daylight time: second Sunday of March to first Sunday of November, 2 am. Hawaii and the territories keep standard time.
// Stations outside the US keep standard time, except Bermuda and the Bahamas, which follow the US dates.
// Mexico dropped daylight time in 2022 outside the border strip; none of its stations here are in that strip.
const NO_DST = new Set(['HI', 'PR', 'VI', 'GU', 'AS', 'FM', 'MH', 'PW', 'MP', '']);
const US_RULE_ABROAD = new Set(['2695535', '2695540', '9710441']);
export function isDaylight(station, ms) {
  if (NO_DST.has(station.state) && !US_RULE_ABROAD.has(station.id)) return false;
  const y = new Date(ms + station.tz * HOUR).getUTCFullYear(), nth = (month, n) => { const first = new Date(Date.UTC(y, month, 1)).getUTCDay(); return Date.UTC(y, month, 1 + ((7 - first) % 7) + (n - 1) * 7, 2) - station.tz * HOUR; };
  return ms >= nth(2, 2) && ms < nth(10, 1) - HOUR;
}
// Hours to add to UTC for the clock on the wall at this place and moment.
export const wallOffset = (station, ms) => station.tz + (isDaylight(station, ms) ? 1 : 0);

// Hourly predictions from the UTC midnight before yesterday, SPAN_DAYS long.
export async function loadTides(station, nowMs = Date.now()) {
  const t0 = Math.floor(nowMs / DAY) * DAY - DAY, key = `yot1:${station.id}:${ymd(t0)}`, h = await loadHarmonics();
  if (h.stations[station.id]) return loadSpan(station, t0, SPAN_DAYS);
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && c.v.length === SPAN_DAYS * 24) return series(station, t0, c.v, c.fetched, 'noaa'); } catch { /* no cache */ }
  const v = [];
  for (let d = 0; d < SPAN_DAYS; d += 184) { // NOAA limits one request to about a year
    const q = new URLSearchParams({ product: 'predictions', application: 'year-of-tides', station: station.id, begin_date: ymd(t0 + d * DAY), end_date: ymd(t0 + (Math.min(SPAN_DAYS, d + 184) - 1) * DAY),
      datum: 'MLLW', time_zone: 'gmt', units: 'english', interval: 'h', format: 'json' });
    const j = await (await fetch(`${API}?${q}`)).json();
    if (!j.predictions) throw new Error(j.error?.message || 'NOAA returned no predictions for this station');
    for (const p of j.predictions) v.push(Number(p.v));
  }
  if (v.length !== SPAN_DAYS * 24) throw new Error(`expected ${SPAN_DAYS * 24} hourly values, got ${v.length}`);
  const fetched = new Date().toISOString().slice(0, 10);
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('yot1:') && !k.endsWith(ymd(t0))) localStorage.removeItem(k); localStorage.setItem(key, JSON.stringify({ v, fetched })); } catch { /* storage full or blocked: fine */ }
  return series(station, t0, v, fetched, 'noaa');
}

export function series(station, t0, values, fetched, source = 'noaa') {
  const v = Float32Array.from(values); let min = Infinity, max = -Infinity; for (const x of v) { if (x < min) min = x; if (x > max) max = x; }
  const n = v.length, span = max - min || 1;
  // Smooth value at a UTC moment (Catmull-Rom through the hourly points), in feet.
  const feet = (ms) => {
    const h = Math.min(n - 1, Math.max(0, (ms - t0) / HOUR)), i = Math.min(n - 2, Math.floor(h)), f = h - i;
    const p0 = v[Math.max(0, i - 1)], p1 = v[i], p2 = v[Math.min(n - 1, i + 1)], p3 = v[Math.min(n - 1, i + 2)];
    return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
  };
  return { station, t0, end: t0 + (n - 1) * HOUR, v, min, max, fetched, source, feet, level: (ms) => (feet(ms) - min) / span };
}
