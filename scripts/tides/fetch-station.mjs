// Fetch one year of hourly NOAA tide predictions for sketch use, 2026-11-23.
// One request per station (a full year at one-hour steps works in one call).
// Local standard time (no daylight-saving jumps) so every day has 24 values.
// Writes sketches/data/<station>-<year>.js as a global so sketches open without a server too.
//   node scripts/tides/fetch-station.mjs <year> <station> [station...]
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const [year, ...stations] = process.argv.slice(2);
if (!year || !stations.length) { console.log('usage: fetch-station.mjs <year> <station...>'); process.exit(1); }
const outDir = resolve('sketches/data');
mkdirSync(outDir, { recursive: true });
const api = 'https://api.tidesandcurrents.noaa.gov';

for (const station of stations) {
  const meta = (await (await fetch(`${api}/mdapi/prod/webapi/stations/${station}.json`)).json()).stations[0];
  const q = new URLSearchParams({
    product: 'predictions', application: 'year-of-tides-sketch', station,
    begin_date: `${year}0101`, end_date: `${year}1231`,
    datum: 'MLLW', time_zone: 'lst', units: 'english', interval: 'h', format: 'json',
  });
  const j = await (await fetch(`${api}/api/prod/datagetter?${q}`)).json();
  if (!j.predictions) { console.log(station, 'failed', JSON.stringify(j).slice(0, 200)); continue; }
  const v = j.predictions.map((p) => Number(p.v));
  const days = v.length / 24;
  const range = [];
  for (let d = 0; d < days; d++) { const s = v.slice(d * 24, d * 24 + 24); range.push(Math.max(...s) - Math.min(...s)); }
  // Count the flat spots (local minima of the 3-day smoothed daily range) to see which moon cycle drives the pulse.
  const sm = range.map((_, i) => (range[Math.max(0, i - 1)] + range[i] + range[Math.min(days - 1, i + 1)]) / 3);
  let flats = 0;
  for (let i = 2; i < days - 2; i++) if (sm[i] < sm[i - 1] && sm[i] <= sm[i + 1] && sm[i] < sm[i - 2] && sm[i] <= sm[i + 2]) flats++;
  const out = {
    station, name: meta.name, state: meta.state, lat: meta.lat, lng: meta.lng, year: Number(year),
    units: 'ft', datum: 'MLLW', time: 'local standard time', interval: 'hourly',
    source: 'NOAA CO-OPS tide predictions', fetched: new Date().toISOString().slice(0, 10),
    min: Math.min(...v), max: Math.max(...v), v,
  };
  writeFileSync(resolve(outDir, `${station}-${year}.js`), `(window.TIDES = window.TIDES || {})['${station}'] = ${JSON.stringify(out)};\n`);
  const sorted = [...range].sort((a, b) => a - b);
  console.log(`${station} ${meta.name}, ${meta.state}: ${v.length} values, min ${out.min}, max ${out.max}, median daily range ${sorted[days >> 1].toFixed(2)}, flat spots in year ${flats}`);
}
