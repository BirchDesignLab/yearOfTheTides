// Stations and tide predictions. Hourly values, UTC, feet above MLLW.
// Tides are computed here in the browser from NOAA's harmonic constants (data/harmonics.json), so there
// is no data call and any year works. In checks (scripts/tides/compare-harmonic.mjs) the result is within
// about 1% of a place's range of NOAA's published predictions. A station with no constants on file falls
// back to a live NOAA call (no key, browser calls allowed), cached for the day.
import { createTidePredictor } from '../vendor/tide-predictor.js';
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
export function computeHourly(names, packed, t0, days) {
  const cons = []; for (let i = 1; i < packed.length; i += 3) cons.push({ name: names[packed[i]], amplitude: packed[i + 1], phase: packed[i + 2] });
  const pts = createTidePredictor(cons, { offset: packed[0], nodeCorrections: 'schureman' }).getTimelinePrediction({ start: new Date(t0), end: new Date(t0 + (days * 24 - 1) * HOUR), timeFidelity: 3600 });
  return pts.map((p) => p.level);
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
