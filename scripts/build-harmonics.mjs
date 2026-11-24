// Build app/data/harmonics.json: NOAA's harmonic constants and the mean-sea-level offset for every
// station in app/data/stations.json, so the site can compute tides itself with no data call.
// Two NOAA calls per station, with a pause between; takes a while. Safe to stop and rerun: finished
// stations are kept in scripts/tides/out/harmonics-cache.json. Rerun only if NOAA revises constants.
//   node scripts/build-harmonics.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const api = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations', cacheFile = 'scripts/tides/out/harmonics-cache.json';
const stations = JSON.parse(readFileSync('app/data/stations.json')).stations, cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile)) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch { /* retry */ } await sleep(1500 * (i + 1)); } return null; };
let done = 0;
for (const [id] of stations) {
  if (cache[id]) continue;
  const har = await get(`${api}/${id}/harcon.json`); await sleep(120); const dat = await get(`${api}/${id}/datums.json`); await sleep(120);
  const d = Object.fromEntries((dat?.datums ?? []).map((x) => [x.name, x.value])), cons = har?.HarmonicConstituents;
  if (!cons?.length || typeof d.MSL !== 'number' || typeof d.MLLW !== 'number') cache[id] = { skip: !cons?.length ? 'no constants' : 'no MSL or MLLW datum' };
  else cache[id] = { units: har.units, o: Math.round((d.MSL - d.MLLW) * 1000) / 1000, c: cons.filter((c) => c.amplitude > 0).map((c) => [c.name, c.amplitude, c.phase_GMT]) };
  if (++done % 25 === 0) { writeFileSync(cacheFile, JSON.stringify(cache)); console.log(`${Object.keys(cache).length} of ${stations.length}`); }
}
writeFileSync(cacheFile, JSON.stringify(cache));
// Compact output: one shared list of constituent names; per station the offset and [nameIndex, amplitude, phase] triples flattened.
const names = [], idx = (n) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; }, out = {}, skipped = {};
for (const [id] of stations) { const s = cache[id]; if (!s || s.skip) { skipped[id] = s?.skip ?? 'not fetched'; continue; } if (s.units !== 'feet') { skipped[id] = `units ${s.units}`; continue; } out[id] = [s.o, ...s.c.flatMap(([n, a, p]) => [idx(n), a, p])]; }
writeFileSync('app/data/harmonics.json', JSON.stringify({ source: 'NOAA CO-OPS harmonic constituents (phase GMT, feet) and MSL minus MLLW', fetched: new Date().toISOString().slice(0, 10), names, stations: out }));
console.log(`wrote ${Object.keys(out).length} stations, ${names.length} constituent names; skipped ${Object.keys(skipped).length}:`, JSON.stringify(skipped).slice(0, 600));
