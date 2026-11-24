// Sun and moon against JPL Horizons reference values (tests/horizons-reference.json,
// made by scripts/astro/fetch-horizons.mjs).   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../app/vendor/astronomy.js';
import { skyAt, moonQuarters } from '../app/src/sky.js';

const ref = JSON.parse(readFileSync(new URL('./horizons-reference.json', import.meta.url)));
const ms = (jd) => (jd - 2440587.5) * 86400e3;
const dAng = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

test('moon position and lit fraction match JPL Horizons', () => {
  let worst = { alt: 0, az: 0, dec: 0, lit: 0 };
  for (const r of ref.moon) {
    const date = new Date(ms(r.jd)), obs = new A.Observer(ref.site.lat, ref.site.lng, 0);
    const eq = A.Equator(A.Body.Moon, date, obs, true, true), h = A.Horizon(date, obs, eq.ra, eq.dec); // no refraction, like the reference
    worst.alt = Math.max(worst.alt, Math.abs(h.altitude - r.alt)); worst.az = Math.max(worst.az, dAng(h.azimuth, r.az) * Math.cos((r.alt * Math.PI) / 180));
    worst.dec = Math.max(worst.dec, Math.abs(eq.dec - r.dec)); worst.lit = Math.max(worst.lit, Math.abs(skyAt(ms(r.jd), ref.site.lat, ref.site.lng).moon.lit * 100 - r.lit));
  }
  console.log('moon worst differences (degrees, degrees, degrees, percent):', worst);
  assert.ok(worst.alt < 0.05 && worst.az < 0.05 && worst.dec < 0.05, 'moon within 0.05 degrees');
  assert.ok(worst.lit < 0.5, 'lit fraction within half a percent');
});

test('sun position matches JPL Horizons', () => {
  let worst = 0;
  for (const r of ref.sun) {
    const date = new Date(ms(r.jd)), obs = new A.Observer(ref.site.lat, ref.site.lng, 0);
    const eq = A.Equator(A.Body.Sun, date, obs, true, true), h = A.Horizon(date, obs, eq.ra, eq.dec);
    worst = Math.max(worst, Math.abs(h.altitude - r.alt), Math.abs(eq.dec - r.dec));
  }
  console.log('sun worst difference, degrees:', worst);
  assert.ok(worst < 0.05);
});

test('a year has 49 or 50 moon quarters, in order', () => {
  const q = moonQuarters(Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1));
  assert.ok(q.length >= 49 && q.length <= 50, String(q.length));
  for (let i = 1; i < q.length; i++) { assert.ok(q[i].ms > q[i - 1].ms); assert.equal(q[i].quarter, (q[i - 1].quarter + 1) % 4); }
});

test('a young evening moon leans toward the set sun (lower right, facing south)', () => {
  const m = skyAt(Date.UTC(2026, 10, 13, 0, 30), 30.3263, -89.3258).moon; // 6:30 pm CST, a few days after new
  console.log('lit', m.lit.toFixed(2), 'alt', m.alt.toFixed(1), 'tilt degrees', ((m.tilt * 180) / Math.PI).toFixed(0));
  assert.ok(m.lit > 0.02 && m.lit < 0.3 && m.alt > 0); assert.ok(Math.cos(m.tilt) > 0 && Math.sin(m.tilt) > 0, 'bright side points right and down');
});
