import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { computeHourly } from '../app/src/data.js';
import { FOUR, fourOf, formFactor, tideKind, skyAt, level4, swatchField, swatchStart, ROW_MS, paintSwatch, toneOf } from '../app/src/swatch.js';
import { palette } from '../app/src/palette.js';

const HOUR = 3600e3, file = new URL('../app/data/harmonics.json', import.meta.url), have = existsSync(file);
const H = have ? JSON.parse(readFileSync(file)) : null;

test('tide kind follows the form factor bands', () => {
  assert.equal(tideKind(0.1), 'two tides a day'); assert.equal(tideKind(0.25), 'two uneven tides a day');
  assert.equal(tideKind(1.49), 'two uneven tides a day'); assert.equal(tideKind(1.5), 'mostly one tide a day');
  assert.equal(tideKind(3), 'mostly one tide a day'); assert.equal(tideKind(3.01), 'one tide a day');
  assert.equal(tideKind(Infinity), 'one tide a day'); assert.equal(tideKind(NaN), '');
});

test('known places get the right kind', { skip: !have }, () => {
  const kind = (id) => tideKind(formFactor(fourOf(H.names, H.stations[id])));
  assert.equal(kind('8410140'), 'two tides a day', 'Eastport');
  assert.equal(kind('1612340'), 'two uneven tides a day', 'Honolulu');
  assert.equal(kind('9447130'), 'two uneven tides a day', 'Seattle');
  assert.equal(kind('8729840'), 'one tide a day', 'Pensacola');
  assert.equal(kind('8747437'), 'one tide a day', 'St. Louis Bay entrance');
  assert.equal(fourOf(H.names, H.stations['8762483']), null, 'no constants, no swatch');
});

test('the four tides match the predictor run on those four alone', { skip: !have }, () => {
  for (const id of ['8410140', '1612340', '8729840', '9455920']) {
    const packed = H.stations[id], four = [0];
    for (let i = 1; i < packed.length; i += 3) if (FOUR.includes(H.names[packed[i]])) four.push(packed[i], packed[i + 1], packed[i + 2]);
    const t0 = Date.UTC(2027, 3, 1), ref = computeHourly(H.names, four, t0, 30), sky = skyAt(Date.UTC(2027, 3, 3)), f4 = fourOf(H.names, packed);
    const scale = f4.amp.reduce((a, b) => a + b); let worst = 0;
    for (let i = 0; i < ref.length; i++) worst = Math.max(worst, Math.abs(level4(f4, sky, t0 + i * HOUR) - ref[i]));
    assert.ok(worst / scale < 0.01, `${id}: off by ${(worst / scale * 100).toFixed(2)}% of the swing`);
  }
});

test('a swatch spans 0 to 1 and starts on a moon-day row of the sheet', { skip: !have }, () => {
  const st = { tz: -5 }, now = Date.UTC(2027, 5, 10, 15), t0 = swatchStart(st, now), start = Date.UTC(2027, 0, 1, 5);
  assert.ok(t0 <= now && now < t0 + ROW_MS); assert.ok(Math.abs(((t0 - start) / ROW_MS) % 1) < 1e-9);
  const f = swatchField(fourOf(H.names, H.stations['8410140']), skyAt(now), t0, 30, 48);
  assert.equal(Math.min(...f), 0); assert.equal(Math.max(...f), 1);
  const px = paintSwatch(f, 30, 48, 120, 60, toneOf(palette()), 7);
  assert.equal(px.length, 120 * 60 * 4); assert.ok(px.every((v) => Number.isFinite(v)));
});
