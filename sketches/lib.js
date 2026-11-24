// Shared helpers for the throwaway sketches. Not the real build.
const STATIONS = ['8747437', '8724580', '1612340', '9414290', '8443970', '8410140', '9455920'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function tide(id) { return window.TIDES[id]; }
// Values scaled 0..1 against the station's own year.
function norm(id) { const t = tide(id); return t.n || (t.n = Float32Array.from(t.v, (x) => (x - t.min) / (t.max - t.min))); }
// Smooth sample at fractional hour index (Catmull-Rom).
function sample(a, h) {
  const n = a.length, i = Math.floor(h), f = h - i;
  const p = (k) => a[Math.min(n - 1, Math.max(0, k))];
  const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
  return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
}
function dateOf(year, hourIndex) { return new Date(Date.UTC(year, 0, 1) + hourIndex * 3600e3); } // LST shown as if UTC
function fmtDate(d) { return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; }
function fmtTime(d) { const h = d.getUTCHours(), m = d.getUTCMinutes(); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }

// Moon phase 0..1 (0 new, 0.5 full), mean synodic month. Approximate: fine for a sketch.
function moonPhase(utcMs) { const jd = utcMs / 86400e3 + 2440587.5; return (((jd - 2451550.1) / 29.530588853) % 1 + 1) % 1; }
// Sun altitude in degrees. lat/lng degrees, utcMs.
function sunAlt(utcMs, lat, lng) {
  const d = utcMs / 86400e3 - 10957.5, r = Math.PI / 180;
  const g = (357.529 + 0.98560028 * d) * r, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lng) * r - ra;
  return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha)) / r;
}

// Colour ramp: abyss, deep blue, teal, foam, gold at the very top.
const RAMP = [[0, [4, 8, 22]], [0.25, [10, 38, 84]], [0.5, [16, 110, 140]], [0.72, [96, 200, 196]], [0.9, [232, 244, 226]], [1, [255, 214, 130]]];
function ramp(t) {
  t = Math.min(1, Math.max(0, t));
  for (let i = 1; i < RAMP.length; i++) if (t <= RAMP[i][0]) {
    const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], f = (t - a) / (b - a);
    return [ca[0] + (cb[0] - ca[0]) * f, ca[1] + (cb[1] - ca[1]) * f, ca[2] + (cb[2] - ca[2]) * f];
  }
  return RAMP[RAMP.length - 1][1];
}
const ease = (t) => t * t * (3 - 2 * t);

function stationButtons(el, current, onPick) {
  for (const id of STATIONS) {
    const b = document.createElement('button');
    b.textContent = tide(id).name.split(',')[0] + (tide(id).state ? ', ' + tide(id).state : '');
    b.dataset.id = id; if (id === current) b.className = 'on';
    b.onclick = () => { el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onPick(id); };
    el.appendChild(b);
  }
}
function credit(id, extra) {
  const t = tide(id);
  return `Predicted tides, not measurements. Not for navigation. ${extra || ''} Source: NOAA CO-OPS, station ${t.station} (${t.name}), ${t.year}, fetched ${t.fetched}. Sketch.`;
}
const DATA_TAGS = STATIONS.map((id) => `<script src="data/${id}-2027.js"><\/script>`).join('');
