// Shared helpers for the year-field spike (sketches 09 to 11), 11-24-26. Throwaway.
// The year as one field: 365 days down, 24 hours across, height = predicted water.
// Data: the 2027 hourly files in sketches/data (local standard time). "Now" maps to the same
// day of year and hour in 2027, so the spike can show the present without a 2026 file.

const DAYS = 365, LUNAR = 24.8412; // hours in a lunar day: moonrise to moonrise
// Row length: a clock day (24 h) or a lunar day, so the moon's tides stack straight down. Toggle with M.
let ROW_H = /moon/.test(location.hash) ? LUNAR : 24;
// Height grid: rows x cols, 0..1, Catmull-Rom between hours.
function grid(id, cols = 96) {
  const n = norm(id), rows = Math.floor(8760 / ROW_H), g = new Float32Array(rows * cols);
  for (let d = 0; d < rows; d++) for (let c = 0; c < cols; c++) g[d * cols + c] = Math.min(1, Math.max(0, sample(n, Math.min(8759, d * ROW_H + (c / cols) * ROW_H))));
  return { g, cols, rows };
}
// Field position of an hour of the year: row (fractional) and column fraction 0..1.
const rowOf = (hourOfYear) => hourOfYear / ROW_H, colOf = (hourOfYear) => (hourOfYear % ROW_H) / ROW_H;
function rowMode(onChange) {
  const b = document.createElement('button'); b.className = 'f-mode';
  const label = () => { b.textContent = ROW_H === 24 ? 'rows: clock days' : 'rows: moon days'; b.title = 'Each row is one day by the clock (24 h) or by the moon (24 h 50 min)'; };
  b.onclick = () => { ROW_H = ROW_H === 24 ? LUNAR : 24; location.hash = ROW_H === 24 ? '' : 'moon'; label(); onChange(); };
  addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') b.onclick(); });
  label(); document.body.appendChild(b); return b;
}
// Now at the station: fractional day of year and hour, local standard time from longitude.
function nowAt(id, ms = Date.now()) {
  const t = tide(id), tz = Math.round(t.lng / 15), d = new Date(ms + tz * 3600e3);
  const doy = (Date.UTC(2027, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(2027, 0, 1)) / 86400e3;
  const hr = d.getUTCHours() + d.getUTCMinutes() / 60;
  return { day: Math.min(DAYS - 1, doy), hour: hr, frac: (doy * 24 + hr) / (DAYS * 24), utc: ms };
}
// Sun position (degrees): altitude and azimuth from north, clockwise. Same low-precision formula as lib.js.
function sunPos(utcMs, lat, lng) {
  const d = utcMs / 86400e3 - 10957.5, r = Math.PI / 180;
  const g = (357.529 + 0.98560028 * d) * r, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = (gmst * 15 + lng) * r - ra, la = lat * r;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { alt: alt / r, az: ((az / r) + 360) % 360 };
}
// Where the light comes from: the sun if up, else a cool low "moon" light from the opposite side.
function lightNow(id, ms = Date.now()) {
  const t = tide(id), s = sunPos(ms, t.lat, t.lng);
  if (s.alt > -4) return { alt: Math.max(6, s.alt), az: s.az, day: true, warm: Math.max(0, 1 - s.alt / 35) };
  return { alt: 28, az: (s.az + 180) % 360, day: false, warm: 0 };
}
const MON_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

// Minimal page chrome: place name, one line of reading, a place menu, one credit line.
function chrome(opts) {
  const h = document.createElement('div'); h.className = 'f-hud';
  h.innerHTML = `<h1 id="f-name"></h1><div id="f-read" class="f-read"></div>`;
  const sel = document.createElement('select'); sel.className = 'f-place'; sel.setAttribute('aria-label', 'Place');
  for (const id of STATIONS) { const t = tide(id), o = document.createElement('option'); o.value = id; o.textContent = `${t.name}${t.state ? ', ' + t.state : ''}`; sel.appendChild(o); }
  const cr = document.createElement('p'); cr.className = 'f-credit';
  document.body.append(h, sel, cr);
  const set = (id) => {
    const t = tide(id); sel.value = id;
    document.getElementById('f-name').textContent = `${t.name}${t.state ? ', ' + t.state : ''}`;
    cr.textContent = `Predicted tides, not measurements; wind moves the water too. Not for navigation. Heights exaggerated. NOAA CO-OPS station ${t.station}, 2027, fetched ${t.fetched}. Sketch.`;
  };
  sel.onchange = () => { set(sel.value); opts.onPick(sel.value); };
  return { set, read: (s) => { document.getElementById('f-read').textContent = s; } };
}
function readout(id, n = nowAt(id)) {
  const t = tide(id), v = sample(t.v, Math.min(8759, n.day * 24 + n.hour)), d = dateOf(2027, n.day * 24 + n.hour);
  return `${fmtDate(d)}  ${fmtTime(d)}   ${v.toFixed(1)} ft`;
}
