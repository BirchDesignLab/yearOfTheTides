import test from 'node:test';
import assert from 'node:assert/strict';
import { series } from '../app/src/data.js';

test('series passes through hourly points and scales 0 to 1', () => {
  const vals = Array.from({ length: 48 }, (_, i) => Math.sin(i / 4) * 2 + 1), s = series({ id: 'x' }, 1000 * 3600e3, vals, '2026-01-01');
  for (let i = 0; i < 48; i++) assert.ok(Math.abs(s.feet(s.t0 + i * 3600e3) - vals[i]) < 1e-4);
  assert.ok(Math.abs(s.level(s.t0 + vals.indexOf(Math.max(...vals)) * 3600e3) - 1) < 1e-4);
  const mid = s.feet(s.t0 + 10.5 * 3600e3); assert.ok(mid > Math.min(vals[10], vals[11]) - 0.05 && mid < Math.max(vals[10], vals[11]) + 0.05);
  assert.ok(Number.isFinite(s.feet(s.t0 - 1e9)) && Number.isFinite(s.feet(s.end + 1e9)), 'clamps outside the span');
});

import { isDaylight, wallOffset, computeHourly } from '../app/src/data.js';
import { readFileSync, existsSync } from 'node:fs';

test('daylight time follows the US rule and skips Hawaii', () => {
  const ms = { tz: -6, state: 'MS' }, hi = { tz: -10, state: 'HI' };
  assert.equal(isDaylight(ms, Date.UTC(2027, 0, 15)), false); assert.equal(isDaylight(ms, Date.UTC(2027, 6, 15)), true);
  assert.equal(isDaylight(ms, Date.UTC(2027, 2, 14, 7, 59)), false, 'one minute before 2 am CST on Mar 14 2027'); assert.equal(isDaylight(ms, Date.UTC(2027, 2, 14, 8)), true);
  assert.equal(isDaylight(ms, Date.UTC(2027, 10, 7, 6, 59)), true, 'just before 2 am CDT on Nov 7 2027'); assert.equal(isDaylight(ms, Date.UTC(2027, 10, 7, 7)), false);
  assert.equal(isDaylight(hi, Date.UTC(2027, 6, 15)), false); assert.equal(wallOffset(ms, Date.UTC(2027, 6, 15)), -5);
});

test('abroad: Bermuda and the Bahamas keep US daylight dates, Mexico and Panama do not', () => {
  const july = Date.UTC(2027, 6, 15), bermuda = { id: '2695540', tz: -4, state: '' }, bahamas = { id: '9710441', tz: -5, state: '' };
  assert.equal(wallOffset(bermuda, july), -3); assert.equal(wallOffset(bermuda, Date.UTC(2027, 0, 15)), -4); assert.equal(wallOffset(bahamas, july), -4);
  for (const id of ['9500966', '9507601', '9504651', '9812501']) assert.equal(isDaylight({ id, tz: -6, state: '' }, july), false, id);
});

test('computed tides stay close to NOAA predictions for Bay Waveland', { skip: !existsSync(new URL('../app/data/harmonics.json', import.meta.url)) }, () => {
  const h = JSON.parse(readFileSync(new URL('../app/data/harmonics.json', import.meta.url))), noaa = JSON.parse(readFileSync(new URL('../scripts/tides/out/predictions-8747437-2027.json', import.meta.url)));
  // The probe file is local time with daylight shifts; compare January only, when local = UTC-6.
  const v = computeHourly(h.names, h.stations['8747437'], Date.UTC(2027, 0, 1, 6), 30); let worst = 0;
  for (let i = 0; i < 30 * 24; i++) worst = Math.max(worst, Math.abs(v[i] - noaa[i].v));
  console.log('worst difference from NOAA, ft:', worst.toFixed(3)); assert.ok(worst < 0.05);
});

test('computed hours do not depend on where the span starts, across a new year too', { skip: !existsSync(new URL('../app/data/harmonics.json', import.meta.url)) }, () => {
  const h = JSON.parse(readFileSync(new URL('../app/data/harmonics.json', import.meta.url))), p = h.stations['9455920'];
  const whole = computeHourly(h.names, p, Date.UTC(2026, 11, 1), 61), part = computeHourly(h.names, p, Date.UTC(2027, 0, 1) - 5 * 3600e3, 3); // starts 5 h before 1 January
  for (let i = 0; i < part.length; i++) assert.ok(Math.abs(part[i] - whole[31 * 24 - 5 + i]) < 1e-9, `hour ${i}`);
});

import { titleCase } from '../app/src/data.js';
test('all-capital station names are set in title case, others left alone', () => {
  assert.equal(titleCase('BOSTON'), 'Boston');
  assert.equal(titleCase('MARTELLO CASTLE, LAKE BORGNE'), 'Martello Castle, Lake Borgne');
  assert.equal(titleCase('PORT OF NEW YORK'), 'Port of New York');
  assert.equal(titleCase('New Canal USCG station'), 'New Canal USCG station');
  assert.equal(titleCase('ANCHORAGE, Knik Arm'), 'Anchorage, Knik Arm');
  assert.equal(titleCase('SAN FRANCISCO (Golden Gate)'), 'San Francisco (Golden Gate)');
  assert.equal(titleCase("PORT O'CONNOR, Matagorda Bay"), "Port O'Connor, Matagorda Bay");
  assert.equal(titleCase('I-10 BONNET CARRE'), 'I-10 Bonnet Carre');
  assert.equal(titleCase('Myakka River, US 41 bridge'), 'Myakka River, US 41 bridge');
});
