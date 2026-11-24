import test from 'node:test';
import assert from 'node:assert/strict';
import { yearSpan, layout, fieldGrid, turns, MOON_DAY_H, HOUR } from '../app/src/field.js';
import { series } from '../app/src/data.js';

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

test('turns finds the highs and lows of a day', () => {
  const vals = Array.from({ length: 72 }, (_, i) => Math.sin((2 * Math.PI * i) / 12.42)), s = series(ms, 0, vals, '');
  const t = turns(s, 12 * HOUR, 36 * HOUR);
  assert.equal(t.filter((x) => x.high).length, 2); assert.equal(t.filter((x) => !x.high).length, 2);
  for (const x of t) assert.ok(Math.abs(Math.abs(x.ft) - 1) < 0.02);
});
