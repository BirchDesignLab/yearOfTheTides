// CI: are the tides we compute still close to NOAA's own predictions?
// Compares a full year (2027, hourly) of tides computed from app/data/harmonics.json, with the same code
// the site runs (app/src/data.js), against NOAA's published predictions saved in sketches/data (fetched
// 2026-11-23, local standard time). No network. Writes a Markdown table to the job summary and fails if
// any station drifts past its limit. Since #3 every station NOAA publishes constants for is within 0.05 ft
// (scripts/tides/sweep.mjs), so the limit is 0.1 ft.
//   node scripts/ci/accuracy.mjs
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { computeHourly } from '../../app/src/data.js';

const root = new URL('../../', import.meta.url), HOUR = 3600e3;
const h = JSON.parse(readFileSync(new URL('app/data/harmonics.json', root)));
const tz = new Map(JSON.parse(readFileSync(new URL('app/data/stations.json', root))).stations.map((s) => [s[0], s[5]]));
const LIMIT = { default: 0.1 }; // worst hourly difference allowed, ft
const rows = []; let failed = 0;
for (const f of readdirSync(new URL('sketches/data/', root)).filter((x) => x.endsWith('.js')).sort()) {
  const src = readFileSync(new URL(`sketches/data/${f}`, root), 'utf8'), d = JSON.parse(src.slice(src.indexOf('= {') + 2).replace(/;\s*$/, ''));
  const packed = h.stations[d.station]; if (!packed) { rows.push([d.name, d.station, '-', '-', '-', 'no constants']); continue; }
  const t0 = Date.UTC(d.year, 0, 1) - tz.get(d.station) * HOUR, v = computeHourly(h.names, packed, t0, d.v.length / 24);
  let sum = 0, worst = 0; for (let i = 0; i < d.v.length; i++) { const e = Math.abs(v[i] - d.v[i]); sum += e; worst = Math.max(worst, e); }
  const range = d.max - d.min, limit = LIMIT[d.station] ?? LIMIT.default, ok = worst <= limit; if (!ok) failed++;
  rows.push([d.name.replace(/\b[A-Z]{2,}\b/g, (w) => w[0] + w.slice(1).toLowerCase()), d.station, range.toFixed(1), (sum / d.v.length).toFixed(3), worst.toFixed(3), `${ok ? 'pass' : 'FAIL'} (limit ${limit})`, ((worst / range) * 100).toFixed(1)]);
}
const md = [`### Tide accuracy: computed here vs NOAA, 2027 hourly`, '', '| Station | Id | Range ft | Mean diff ft | Worst ft | Worst as % of range | Result |', '|---|---|---:|---:|---:|---:|---|',
  ...rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} | ${r[6] ?? '-'} | ${r[5]} |`), '',
  failed ? `**${failed} station(s) past the limit.**` : `All ${rows.length} stations within their limits.`, ''].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
process.exitCode = failed ? 1 : 0;
