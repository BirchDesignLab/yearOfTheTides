// Build app/data/stations.json from NOAA's list of tide prediction stations.
// Keeps stations with full curves (type R, harmonic). Rerun only if NOAA adds stations.
//   node scripts/build-stations.mjs
import { writeFileSync } from 'node:fs';
const url = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions';
const j = await (await fetch(url)).json();
const rows = j.stations.filter((s) => s.type === 'R' && Number.isFinite(s.lat) && Number.isFinite(s.lng))
  .map((s) => [s.id, s.name, s.state || '', Math.round(s.lat * 1e4) / 1e4, Math.round(s.lng * 1e4) / 1e4, s.timezonecorr])
  .sort((a, b) => a[2].localeCompare(b[2]) || a[1].localeCompare(b[1]));
writeFileSync('app/data/stations.json', JSON.stringify({ source: url, fetched: new Date().toISOString().slice(0, 10), fields: ['id', 'name', 'state', 'lat', 'lng', 'utcOffsetHours'], stations: rows }));
const noTz = rows.filter((r) => typeof r[5] !== 'number').length;
console.log(`${rows.length} stations with full curves of ${j.stations.length}; ${noTz} without a time zone offset`);
