// Issue #3: where does a drifting station's computed tide part from NOAA's? Fits the hourly residual
// (computed minus NOAA) with a sinusoid at every constituent's speed by least squares, then for each
// constituent compares what computeHourly puts in with what NOAA's series holds at that speed: the
// amplitude ratio and the phase shift NOAA's has relative to ours. A clean 180 or 90 degree shift that holds
// across years points at a phase convention, a shift that changes with the year at the node correction.
// Found the conventions now handled in app/src/data.js (#3); before that, Anchorage showed MP1 and MSK5 90 degrees
// off, M3, ML4 and 3KM5 180 off, the L2 compounds 180 off plus L2's node factor, and M1 drifting year to year.
// Reads NOAA predictions from the sweep cache (scripts/tides/out/sweep-cache/), fetching a missing year once.
//   node scripts/tides/drift.mjs 9455920 [year] [top]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { computeHourly } from '../../app/src/data.js';
import { constituents as C } from '../../app/vendor/tide-predictor.js';

const root = new URL('../../', import.meta.url), at = (p) => new URL(p, root);
const id = process.argv[2] ?? '9455920', year = Number(process.argv[3] ?? 2027), top = Number(process.argv[4] ?? 25);
const T0 = Date.UTC(year, 0, 1), DAYS = (Date.UTC(year + 1, 0, 1) - T0) / 864e5;
const h = JSON.parse(readFileSync(at('app/data/harmonics.json'))), packed = h.stations[id];

async function noaaYear(id, year) {
  const file = at(`scripts/tides/out/sweep-cache/${id}-${year}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file)).v;
  const q = new URLSearchParams({ product: 'predictions', application: 'year-of-tides', station: id, begin_date: `${year}0101`, end_date: `${year}1231`, datum: 'MLLW', time_zone: 'gmt', units: 'english', interval: 'h', format: 'json' });
  const p = (await (await fetch(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${q}`)).json()).predictions;
  writeFileSync(file, JSON.stringify({ id, fetched: new Date().toISOString().slice(0, 10), first: p[0].t, last: p.at(-1).t, v: p.map((x) => Number(x.v)) }));
  return p.map((x) => Number(x.v));
}

// Least squares fit of y with a constant plus cos and sin at each speed (deg per hour). Returns [c0, [cos, sin] per speed].
function fitSpeeds(y, speeds) {
  const N = y.length, P = 1 + 2 * speeds.length, w = speeds.map((s) => (s * Math.PI) / 180);
  const A = Array.from({ length: P }, () => new Float64Array(P)), b = new Float64Array(P), row = new Float64Array(P);
  for (let t = 0; t < N; t++) {
    row[0] = 1; for (let k = 0; k < w.length; k++) { row[1 + 2 * k] = Math.cos(w[k] * t); row[2 + 2 * k] = Math.sin(w[k] * t); }
    for (let j = 0; j < P; j++) { b[j] += row[j] * y[t]; for (let k = j; k < P; k++) A[j][k] += row[j] * row[k]; }
  }
  for (let j = 0; j < P; j++) for (let k = 0; k < j; k++) A[j][k] = A[k][j];
  const x = Float64Array.from(b);
  for (let i = 0; i < P; i++) {
    let m = i; for (let k = i + 1; k < P; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
    [A[i], A[m]] = [A[m], A[i]]; [x[i], x[m]] = [x[m], x[i]];
    for (let k = i + 1; k < P; k++) { const f = A[k][i] / A[i][i]; if (!f) continue; for (let j = i; j < P; j++) A[k][j] -= f * A[i][j]; x[k] -= f * x[i]; }
  }
  for (let i = P - 1; i >= 0; i--) { let s = x[i]; for (let j = i + 1; j < P; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
  return x;
}

{
  const noaa = await noaaYear(id, year), v = computeHourly(h.names, packed, T0, DAYS), r = v.map((x, i) => x - noaa[i]);
  const cons = []; for (let i = 1; i < packed.length; i += 3) cons.push({ name: h.names[packed[i]], idx: packed[i], amplitude: packed[i + 1], phase: packed[i + 2] });
  const uniq = [...new Map(cons.map((c) => [C[c.name].speed.toFixed(7), c])).values()], speeds = uniq.map((c) => C[c.name].speed);
  const xr = fitSpeeds(r, speeds);
  const rms = (a) => Math.sqrt(a.reduce((s, y) => s + y * y, 0) / a.length), worst = (a) => a.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
  const left = r.map((y, t) => { let s = xr[0]; for (let k = 0; k < speeds.length; k++) { const w = (speeds[k] * Math.PI) / 180; s += xr[1 + 2 * k] * Math.cos(w * t) + xr[2 + 2 * k] * Math.sin(w * t); } return y - s; });
  console.log(`${id} ${year}: residual rms ${rms(r).toFixed(3)} ft, worst ${worst(r).toFixed(3)}; with the fitted sinusoids removed rms ${rms(left).toFixed(3)}, worst ${worst(left).toFixed(3)}`);
  const rows = uniq.map((c, k) => {
    // What we put in at this speed: compute this constituent alone and fit.
    const solo = computeHourly(h.names, [0, c.idx, c.amplitude, c.phase], T0, DAYS);
    const xs = fitSpeeds(solo, [speeds[k]]), zc = [xs[1], xs[2]], zr = [xr[1 + 2 * k], xr[2 + 2 * k]], zn = [zc[0] - zr[0], zc[1] - zr[1]];
    const ang = (z) => Math.atan2(-z[1], z[0]) * 180 / Math.PI, shift = ((ang(zn) - ang(zc) + 540) % 360) - 180; // a cos(wt + phi): cos coef a cos phi, sin coef -a sin phi
    return { name: c.name, amp: c.amplitude, res: Math.hypot(...zr), ratio: Math.hypot(...zn) / Math.hypot(...zc), shift };
  }).sort((a, b) => b.res - a.res);
  console.log('name\tamp ft\tresidual ft\tNOAA/ours amp\tNOAA phase shift deg');
  for (const f of rows.slice(0, top)) console.log(`${f.name}\t${f.amp}\t${f.res.toFixed(3)}\t${f.ratio.toFixed(2)}\t${f.shift.toFixed(0)}`);
}
