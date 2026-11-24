// One-off probe for brief 07 (A Year of Tides), 2026-11-23.
// Question: does a real year of predicted tide at a Mississippi Coast station
// have the two-week swell-and-flatten shape the brief assumes?
// Fetches hourly NOAA predictions month by month, prints per-month stats,
// writes the raw values and a rough twelve-row SVG next to this script's output dir.
//   node scripts/tides/probe-year.mjs [station] [year]
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const station = process.argv[2] ?? '8747437'; // Bay Waveland Yacht Club
const year = Number(process.argv[3] ?? 2027);
const outDir = resolve('scripts/tides/out');
mkdirSync(outDir, { recursive: true });

const base = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const pad = (n) => String(n).padStart(2, '0');
const months = [];
for (let m = 1; m <= 12; m++) {
  const last = new Date(year, m, 0).getDate();
  const q = new URLSearchParams({
    product: 'predictions', application: 'tide-poster-probe', station,
    begin_date: `${year}${pad(m)}01`, end_date: `${year}${pad(m)}${pad(last)}`,
    datum: 'MLLW', time_zone: 'lst_ldt', units: 'english', interval: 'h', format: 'json',
  });
  const r = await fetch(`${base}?${q}`);
  const j = await r.json();
  if (!j.predictions) { console.log(`month ${m}: no predictions`, JSON.stringify(j).slice(0, 300)); process.exit(1); }
  months.push(j.predictions.map((p) => ({ t: p.t, v: Number(p.v) })));
}

const all = months.flat();
const vals = all.map((p) => p.v);
const min = Math.min(...vals), max = Math.max(...vals);
console.log(`station ${station}, ${year}: ${all.length} hourly values, min ${min.toFixed(2)} ft, max ${max.toFixed(2)} ft (MLLW)`);

// Per-day range and number of highs (local maxima) per day.
const byDay = new Map();
for (const p of all) { const d = p.t.slice(0, 10); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(p.v); }
const ranges = [...byDay.entries()].map(([d, v]) => ({ d, range: Math.max(...v) - Math.min(...v) }));
let highs = 0;
for (let i = 1; i < vals.length - 1; i++) if (vals[i] > vals[i - 1] && vals[i] >= vals[i + 1]) highs++;
const sorted = ranges.map((r) => r.range).sort((a, b) => a - b);
const q = (f) => sorted[Math.floor(f * (sorted.length - 1))].toFixed(2);
console.log(`daily range ft: min ${q(0)}, 10th pct ${q(0.1)}, median ${q(0.5)}, 90th pct ${q(0.9)}, max ${q(1)}`);
console.log(`highs per day, year average: ${(highs / byDay.size).toFixed(2)}`);
console.log(`days with range under 0.5 ft: ${ranges.filter((r) => r.range < 0.5).length} of ${ranges.length}`);
console.log('daily range, January:', ranges.slice(0, 31).map((r) => r.range.toFixed(1)).join(' '));
const hi = all.reduce((a, b) => (b.v > a.v ? b : a)), lo = all.reduce((a, b) => (b.v < a.v ? b : a));
console.log(`highest ${hi.v} ft at ${hi.t}; lowest ${lo.v} ft at ${lo.t}`);

writeFileSync(resolve(outDir, `predictions-${station}-${year}.json`), JSON.stringify(all));

// Rough twelve-row drawing, real values. Not the design; a look at the shape.
const W = 1200, rowH = 78, x0 = 70, w = W - x0 - 20, H = 60 + 12 * rowH;
const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mid = (min + max) / 2, scale = (rowH * 0.42) / ((max - min) / 2);
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fbfaf6"/>`;
svg += `<text x="${x0}" y="34" font-family="Georgia,serif" font-size="22" fill="#222">Predicted tide, NOAA station ${station}, ${year} (probe, real values)</text>`;
months.forEach((mm, i) => {
  const y = 60 + i * rowH + rowH / 2;
  const d = mm.map((p, k) => `${k ? 'L' : 'M'}${(x0 + (w * k) / (31 * 24)).toFixed(1)} ${(y - (p.v - mid) * scale).toFixed(1)}`).join('');
  svg += `<text x="16" y="${y + 5}" font-family="Arial,sans-serif" font-size="15" fill="#555">${names[i]}</text>`;
  svg += `<path d="${d}" fill="none" stroke="#0f6e56" stroke-width="1.3" stroke-linejoin="round"/>`;
});
svg += '</svg>';
const svgPath = resolve(outDir, `probe-${station}-${year}.svg`);
writeFileSync(svgPath, svg);
console.log('wrote', svgPath);
