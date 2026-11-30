import test from 'node:test';
import assert from 'node:assert/strict';
import { yearSpan, layout, fieldGrid, turns, MOON_DAY_H, HOUR, dayReading, rowClock, ft1 } from '../app/src/field.js';
import { series, wallOffset } from '../app/src/data.js';

const ms = { id: 'x', tz: -6, state: 'MS' };

test('a year in local standard time, clock rows and moon rows', () => {
  const y = yearSpan(ms, 2027); assert.equal(y.days, 365); assert.equal(y.start, Date.UTC(2027, 0, 1, 6));
  assert.equal(layout(y, 24).rows, 365);
  const m = layout(y, MOON_DAY_H); assert.equal(m.rows, Math.ceil((365 * 24) / MOON_DAY_H)); assert.equal(m.rows, 353);
  assert.equal(yearSpan(ms, 2028).days, 366);
});

test('row and column round-trip', () => {
  const lay = layout(yearSpan(ms, 2027), MOON_DAY_H), t = lay.timeAt(100, 0.25);
  assert.ok(Math.abs(lay.rowOf(t) - 100.25) < 1e-9); assert.ok(Math.abs(lay.colOf(t) - 0.25) < 1e-9);
});

test('a semidiurnal tide stacks into two straight columns on moon rows', () => {
  const y = yearSpan(ms, 2027), period = MOON_DAY_H / 2, n = 368 * 24;
  const vals = Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * i) / period));
  const s = series(ms, y.start, vals, '2026-11-24'), g = fieldGrid(s, layout(y, MOON_DAY_H), 64);
  // Each row's highest column stays put from top to bottom (two equal peaks per row, so compare modulo half a row).
  const peak = (r) => { let best = 0; for (let c = 1; c < 64; c++) if (g.f[r * 64 + c] > g.f[r * 64 + best]) best = c; return best; };
  const near = (a, b) => { const d = (((a - b) % 32) + 32) % 32; return Math.min(d, 32 - d) <= 1; };
  for (const r of [0, 50, 200, 352]) assert.ok(near(peak(r), peak(0)), `row ${r}`);
  assert.equal(g.b.length, 353 * 64); assert.ok(g.b.every((v) => v >= 0 && v <= 255));
});

test('clock-day rows read their times in standard time, moon-day rows on the wall clock', () => {
  const me = { tz: -5, state: 'ME' }, lay = layout(yearSpan(me, 2026), 24), t0 = lay.timeAt(182, 0); // Jul 2, midnight standard time
  const peak = t0 + (7 * 60 + 18) * 60e3; // drawn at 7:18 on the clock-day axis
  assert.ok(Math.abs(lay.colOf(peak) - (7.3 / 24)) < 1e-9);
  const ts = [{ ms: peak, ft: 2.14, high: true }, { ms: t0 + 23.5 * HOUR, ft: -0.31, high: false }];
  const clockRows = dayReading(t0, ts, rowClock(me, false, (ms) => wallOffset(me, ms)), { moonRows: false, about: true, standard: true });
  assert.equal(clockRows, 'Jul 2, standard time: high about 2.1 ft at 7:18 am, low −0.3 ft at 11:30 pm');
  const moon = dayReading(t0, ts, rowClock(me, true, (ms) => wallOffset(me, ms)), { moonRows: true, about: false });
  assert.equal(moon, 'Jul 2, from 1:00 am: high 2.1 ft at 8:18 am, low −0.3 ft at 12:30 am (Jul 3)');
  const late = [{ ms: t0 + 23.5 * HOUR, ft: 1, high: true }, { ms: t0 + 29.5 * HOUR, ft: 0, high: false }];
  assert.equal(dayReading(t0, late, () => -4, { moonRows: true, about: false }), 'Jul 2, from 1:00 am: high 1.0 ft at 12:30 am (Jul 3), low 0.0 ft at 6:30 am', 'the new date marked once');
  assert.equal(dayReading(t0, [], () => -5, { moonRows: false, about: true }), 'Jul 2: no high or low in this row');
  assert.equal(ft1(-0.04), '0.0'); assert.equal(ft1(-1.25), '−1.3');
});

test('turns finds the highs and lows of a day', () => {
  const vals = Array.from({ length: 72 }, (_, i) => Math.sin((2 * Math.PI * i) / 12.42)), s = series(ms, 0, vals, '');
  const t = turns(s, 12 * HOUR, 36 * HOUR);
  assert.equal(t.filter((x) => x.high).length, 2); assert.equal(t.filter((x) => !x.high).length, 2);
  for (const x of t) assert.ok(Math.abs(Math.abs(x.ft) - 1) < 0.02);
});
