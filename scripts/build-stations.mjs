// Build app/data/stations.json from NOAA's list of tide prediction stations.
// Keeps stations with full curves (type R, harmonic). Rerun only if NOAA adds stations.
//   node scripts/build-stations.mjs
import { writeFileSync } from 'node:fs';
const url = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions';
// Listed with full curves, but no harmonic constants on file and NOAA's predictions call returns nothing for them
// (checked 11-29-26), so they could never print: Big Salt Lake, AK and Eugene Island, LA.
// Also no constants, and NOAA's predictions for them are one flat value all year (checked 11-30-26; short-term
// stations, since closed), so they would print a blank sheet: I-10 Bonnet Carre Floodway, LA; Fish Bay, St. John;
// Carolina Forest, ICWW, SC.
const EXCLUDE = new Set(['9450623', '8764311', '8762483', '9751388', '8660754']);
const j = await (await fetch(url)).json();
const rows = j.stations.filter((s) => s.type === 'R' && Number.isFinite(s.lat) && Number.isFinite(s.lng) && !EXCLUDE.has(s.id))
  .map((s) => [s.id, s.name, s.state || '', Math.round(s.lat * 1e4) / 1e4, Math.round(s.lng * 1e4) / 1e4, s.timezonecorr])
  .sort((a, b) => a[2].localeCompare(b[2]) || a[1].localeCompare(b[1]));
writeFileSync('app/data/stations.json', JSON.stringify({ source: url, fetched: new Date().toISOString().slice(0, 10), fields: ['id', 'name', 'state', 'lat', 'lng', 'utcOffsetHours'], stations: rows }));
const noTz = rows.filter((r) => typeof r[5] !== 'number').length;
console.log(`${rows.length} stations with full curves of ${j.stations.length}; ${noTz} without a time zone offset`);
