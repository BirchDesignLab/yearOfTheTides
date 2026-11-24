// Sun and moon for a place and moment, from the astronomy-engine library (MIT).
// Checked against JPL Horizons in tests/sky.test.mjs.
import * as A from '../vendor/astronomy.js';

const PHASES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];

// Everything the views need at one moment. ms: UTC milliseconds. lat, lng: degrees.
export function skyAt(ms, lat, lng) {
  const date = new Date(ms), obs = new A.Observer(lat, lng, 0);
  const body = (b) => { const eq = A.Equator(b, date, obs, true, true), h = A.Horizon(date, obs, eq.ra, eq.dec, 'normal'); return { alt: h.altitude, az: h.azimuth, ra: eq.ra, dec: eq.dec, dist: eq.dist }; };
  const sun = body(A.Body.Sun), moon = body(A.Body.Moon);
  const angle = A.MoonPhase(date); // 0 new, 90 first quarter, 180 full, 270 last quarter
  const lit = A.Illumination(A.Body.Moon, date).phase_fraction;
  // Which way the bright side leans in the sky: position angle of the bright limb, less the parallactic angle,
  // turned into a canvas angle (0 = right, clockwise, zenith up, east to the left).
  const r = Math.PI / 180, aS = sun.ra * 15 * r, dS = sun.dec * r, aM = moon.ra * 15 * r, dM = moon.dec * r, phi = lat * r;
  const chi = Math.atan2(Math.cos(dS) * Math.sin(aS - aM), Math.sin(dS) * Math.cos(dM) - Math.cos(dS) * Math.sin(dM) * Math.cos(aS - aM));
  const H = (A.SiderealTime(date) + lng / 15 - moon.ra) * 15 * r, q = Math.atan2(Math.sin(H), Math.tan(phi) * Math.cos(dM) - Math.sin(dM) * Math.cos(H));
  const zeta = chi - q, tilt = Math.atan2(-Math.cos(zeta), -Math.sin(zeta));
  return {
    sun, moon: { ...moon, angle, lit, tilt, name: PHASES[Math.round(angle / 45) % 8], distKm: moon.dist * 149597870.7 },
  };
}

// New, first quarter, full and last quarter moons between two moments. [{ ms, quarter 0..3 }]
export function moonQuarters(fromMs, toMs) {
  const out = []; let q = A.SearchMoonQuarter(new Date(fromMs));
  while (q.time.date.getTime() <= toMs) { out.push({ ms: q.time.date.getTime(), quarter: q.quarter }); q = A.NextMoonQuarter(q); }
  return out;
}

// The moon's declination once a day across a span: the north-south swing that drives once-a-day tides.
export function moonDeclinations(fromMs, days) {
  const out = new Float32Array(days);
  for (let d = 0; d < days; d++) out[d] = A.Equator(A.Body.Moon, new Date(fromMs + d * 86400e3), new A.Observer(0, 0, 0), true, true).dec;
  return out;
}
