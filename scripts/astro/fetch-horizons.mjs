// Fetch reference moon and sun values from JPL Horizons (free, no key) for the sky tests.
// Writes tests/horizons-reference.json. Observer: Bay Waveland, MS.
//   node scripts/astro/fetch-horizons.mjs
import { writeFileSync } from 'node:fs';
const site = { lat: 30.3263, lng: -89.3258 };
async function body(command) {
  const q = new URLSearchParams({
    format: 'text', COMMAND: `'${command}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'OBSERVER',
    CENTER: "'coord@399'", COORD_TYPE: 'GEODETIC', SITE_COORD: `'${site.lng},${site.lat},0'`,
    START_TIME: "'2027-01-01 00:00'", STOP_TIME: "'2027-12-27 00:00'", STEP_SIZE: "'9 d'",
    QUANTITIES: "'2,4,10'", ANG_FORMAT: 'DEG', CSV_FORMAT: 'YES', CAL_FORMAT: 'JD', APPARENT: 'AIRLESS',
  });
  const txt = await (await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`)).text();
  const block = txt.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) { console.log(txt.slice(0, 1500)); throw new Error('no ephemeris in reply'); }
  // Columns with QUANTITIES 2,4,10 in CSV: JD, sun flag, moon flag, RA, DEC, Azi, Elev, Illu%
  return block.trim().split('\n').map((l) => { const c = l.split(',').map((s) => s.trim()); return { jd: Number(c[0]), dec: Number(c[4]), az: Number(c[5]), alt: Number(c[6]), lit: Number(c[7]) }; });
}
const moon = await body('301'), sun = await body('10');
writeFileSync('tests/horizons-reference.json', JSON.stringify({ source: 'JPL Horizons API, apparent RA/DEC of date, airless azimuth and elevation, illuminated percent', fetched: new Date().toISOString().slice(0, 10), site, moon, sun }, null, 1));
console.log(`moon ${moon.length} rows, sun ${sun.length} rows; first moon row`, moon[0]);
