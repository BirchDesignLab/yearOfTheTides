// Does the open tide predictor, fed NOAA's harmonic constants, reproduce NOAA's own predictions?
// Compares hourly values over a year for a spread of stations.
//   node scripts/tides/compare-harmonic.mjs [station ...]
import * as TP from '../../app/vendor/tide-predictor.js';
const api = 'https://api.tidesandcurrents.noaa.gov';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['8747437', '8443970', '9414290', '8410140', '9455920', '1612340', '8724580'];
const get = async (u) => (await fetch(u)).json();
for (const id of ids) {
  const har = await get(`${api}/mdapi/prod/webapi/stations/${id}/harcon.json`), dat = await get(`${api}/mdapi/prod/webapi/stations/${id}/datums.json`);
  const d = Object.fromEntries(dat.datums.map((x) => [x.name, x.value])), offset = d.MSL - d.MLLW;
  const cons = har.HarmonicConstituents.map((c) => ({ name: c.name, amplitude: c.amplitude, phase: c.phase_GMT, speed: c.speed }));
  const q = new URLSearchParams({ product: 'predictions', application: 'year-of-tides', station: id, begin_date: '20270101', end_date: '20271231', datum: 'MLLW', time_zone: 'gmt', units: 'english', interval: 'h', format: 'json' });
  const noaa = (await get(`${api}/api/prod/datagetter?${q}`)).predictions.map((p) => Number(p.v));
  const start = new Date(Date.UTC(2027, 0, 1)), end = new Date(Date.UTC(2027, 11, 31, 23));
  for (const [label, opts] of [['default', {}], ['schureman', { nodeCorrections: 'schureman' }]]) {
    let line;
    try {
      const pts = TP.createTidePredictor(cons, { offset, ...opts }).getTimelinePrediction({ start, end, timeFidelity: 3600 });
      let worst = 0, sum = 0; const n = Math.min(pts.length, noaa.length); for (let i = 0; i < n; i++) { const e = Math.abs(pts[i].level - noaa[i]); sum += e; if (e > worst) worst = e; }
      line = `${pts.length} points vs ${noaa.length}; mean abs diff ${(sum / n).toFixed(4)} ft, worst ${worst.toFixed(4)} ft`;
    } catch (e) { line = 'failed: ' + e.message; }
    console.log(`${id} ${label}: ${line}  (range ${(Math.max(...noaa) - Math.min(...noaa)).toFixed(1)} ft, MSL-MLLW ${offset.toFixed(3)})`);
  }
}
