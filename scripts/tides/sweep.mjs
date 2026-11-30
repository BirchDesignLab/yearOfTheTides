// Issue #4: do the tides the site computes match NOAA's own predictions at every station, not just seven?
// For each station with constants in app/data/harmonics.json, computes 2027 hourly (UTC) with the same code
// the site runs (computeHourly in app/src/data.js) and compares with NOAA's published hourly predictions
// (datagetter, MLLW, GMT, feet). One NOAA call per station, one at a time with a pause, retried with backoff.
// Every response is cached in scripts/tides/out/sweep-cache/ (gitignored, large), so a rerun costs nothing
// and an interrupted run resumes. Writes scripts/tides/out/sweep-2027.json and sweep-2027.md.
//   node scripts/tides/sweep.mjs              fetch what is missing, then write the summary
//   node scripts/tides/sweep.mjs --offline    summary from the cache only
//   node scripts/tides/sweep.mjs 9455920 ...  only these stations (prints, summary files are not written)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { computeHourly } from '../../app/src/data.js';

const root = new URL('../../', import.meta.url), at = (p) => new URL(p, root);
const cacheDir = at('scripts/tides/out/sweep-cache/'), YEAR = 2027, DAYS = 365, T0 = Date.UTC(YEAR, 0, 1);
const API = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const h = JSON.parse(readFileSync(at('app/data/harmonics.json')));
const meta = new Map(JSON.parse(readFileSync(at('app/data/stations.json'))).stations.map((s) => [s[0], { name: s[1], state: s[2], lat: s[3], lng: s[4] }]));
const args = process.argv.slice(2), offline = args.includes('--offline'), only = args.filter((a) => !a.startsWith('--'));
const ids = (only.length ? only : [...meta.keys()]).filter((id) => h.stations[id]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(cacheDir, { recursive: true });

// One year of NOAA hourly predictions, from the cache or the network. Errors NOAA answers with are cached too.
async function noaa(id) {
  const file = new URL(`${id}-${YEAR}.json`, cacheDir);
  if (existsSync(file)) return JSON.parse(readFileSync(file));
  if (offline) return null;
  const q = new URLSearchParams({ product: 'predictions', application: 'year-of-tides', station: id, begin_date: `${YEAR}0101`, end_date: `${YEAR}1231`,
    datum: 'MLLW', time_zone: 'gmt', units: 'english', interval: 'h', format: 'json' });
  const today = new Date().toISOString().slice(0, 10);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const r = await fetch(`${API}?${q}`);
      if (r.ok) {
        const j = await r.json(), p = j.predictions;
        const out = p ? { id, fetched: today, first: p[0].t, last: p.at(-1).t, v: p.map((x) => Number(x.v)) } : { id, fetched: today, error: j.error?.message ?? 'no predictions' };
        writeFileSync(file, JSON.stringify(out)); await sleep(400); return out;
      }
      if (r.status < 500 && r.status !== 429) { const out = { id, fetched: today, error: `HTTP ${r.status}` }; writeFileSync(file, JSON.stringify(out)); return out; }
    } catch { /* network: retry */ }
    await sleep(2000 * 2 ** attempt);
  }
  return { id, error: 'gave up after retries (not cached)' };
}

const r3 = (x) => Math.round(x * 1000) / 1000, results = [], errors = [], started = Date.now();
for (const [k, id] of ids.entries()) {
  const n = await noaa(id), m = meta.get(id), packed = h.stations[id];
  if (!n) continue;
  if (n.error || n.v.length !== DAYS * 24 || !n.first.startsWith(`${YEAR}-01-01 00:00`)) { errors.push({ id, name: m.name, error: n.error ?? `got ${n.v.length} values from ${n.first}` }); continue; }
  const v = computeHourly(h.names, packed, T0, DAYS);
  let sum = 0, bias = 0, sq = 0, worst = 0, worstAt = 0, lo = Infinity, hi = -Infinity;
  for (let i = 0; i < v.length; i++) {
    const d = v[i] - n.v[i], e = Math.abs(d); sum += e; bias += d; sq += d * d; if (e > worst) { worst = e; worstAt = i; }
    lo = Math.min(lo, n.v[i]); hi = Math.max(hi, n.v[i]);
  }
  const N = v.length, range = hi - lo;
  results.push({ id, name: m.name, state: m.state, lat: m.lat, lng: m.lng, constituents: (packed.length - 1) / 3, range: r3(range), meanAbs: r3(sum / N), rms: r3(Math.sqrt(sq / N)), bias: r3(bias / N),
    worst: r3(worst), worstRel: Math.round((worst / range) * 10000) / 10000, worstAt: new Date(T0 + worstAt * 3600e3).toISOString().slice(0, 13) + 'Z' });
  if (only.length) console.log(JSON.stringify(results.at(-1)));
  else if (!offline && (k + 1) % 25 === 0) console.log(`${k + 1} of ${ids.length}, ${Math.round((Date.now() - started) / 1000)} s`);
}
if (only.length) { for (const e of errors) console.log('error', JSON.stringify(e)); process.exit(0); }

// Summary files.
results.sort((a, b) => b.worst - a.worst);
const fetched = [...new Set(ids.map((id) => { const f = new URL(`${id}-${YEAR}.json`, cacheDir); return existsSync(f) ? JSON.parse(readFileSync(f)).fetched : null; }).filter(Boolean))].sort();
writeFileSync(at('scripts/tides/out/sweep-2027.json'), JSON.stringify({ about: `Computed (app/src/data.js computeHourly, app/data/harmonics.json fetched ${h.fetched}) vs NOAA CO-OPS hourly predictions, ${YEAR}, MLLW, GMT, feet. diff = computed - NOAA. worstRel = worst / NOAA range.`,
  noaaFetched: fetched, stations: results.length, errors, results: results.map(({ id, name, state, range, meanAbs, worst, worstRel, rms, bias, constituents, worstAt }) => ({ id, name, state, range, meanAbs, worst, worstRel, rms, bias, constituents, worstAt })) }, null, 0).replace(/\},\{/g, '},\n{'));

const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f2 = (x) => x.toFixed(3), pct = (x) => (x * 100).toFixed(1) + '%';
const over = (t) => results.filter((r) => r.worst > t).length;
const REGION = { AK: 'Alaska', WA: 'Pacific coast', OR: 'Pacific coast', CA: 'Pacific coast', HI: 'Pacific islands', GU: 'Pacific islands', AS: 'Pacific islands', MP: 'Pacific islands', FM: 'Pacific islands', MH: 'Pacific islands', PW: 'Pacific islands',
  TX: 'Gulf', LA: 'Gulf', MS: 'Gulf', AL: 'Gulf', PR: 'Caribbean', VI: 'Caribbean', '': 'Outside the US' };
const regionOf = (r) => REGION[r.state] ?? (r.state === 'FL' ? (r.lng < -81.2 && r.lat < 30.3 ? 'Gulf' : 'Atlantic') : 'Atlantic');
const groupTable = (label, keyOf, order) => {
  const g = new Map(); for (const r of results) { const k = keyOf(r); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
  const keys = order ?? [...g.keys()].sort();
  return [`| ${label} | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |`, '|---|---:|---:|---:|---:|---:|---:|',
    ...keys.filter((k) => g.has(k)).map((k) => { const a = g.get(k); return `| ${k} | ${a.length} | ${f2(q(a.map((r) => r.worst), 0.5))} | ${pct(q(a.map((r) => r.worstRel), 0.5))} | ${a.filter((r) => r.worst > 0.25).length} | ${a.filter((r) => r.worst > 0.5).length} | ${a.filter((r) => r.worst > 1).length} |`; })];
};
const rangeBand = (r) => r.range < 2 ? 'under 2 ft' : r.range < 5 ? '2 to 5 ft' : r.range < 10 ? '5 to 10 ft' : r.range < 20 ? '10 to 20 ft' : '20 ft and over';
const consBand = (r) => r.constituents <= 37 ? '37 or fewer' : r.constituents <= 60 ? '38 to 60' : 'over 60';
const worsts = results.map((r) => r.worst), means = results.map((r) => r.meanAbs), rels = results.map((r) => r.worstRel);
const md = [
  `# Computed tides vs NOAA, ${YEAR}`, '',
  `Written by \`scripts/tides/sweep.mjs\`. Every station with constants in \`app/data/harmonics.json\` (fetched ${h.fetched}), computed hourly over ${YEAR} in UTC with the code the site runs, against NOAA CO-OPS hourly predictions for the same hours (MLLW, feet, fetched ${fetched.join(', ')}). Difference = computed minus NOAA. Both are predictions; neither is a measurement.`, '',
  `${results.length} stations compared${errors.length ? `; ${errors.length} could not be (listed at the end)` : ''}.`, '',
  '## Distribution', '',
  '| | Median | 90th pct | 99th pct | Max |', '|---|---:|---:|---:|---:|',
  `| Mean abs diff, ft | ${f2(q(means, 0.5))} | ${f2(q(means, 0.9))} | ${f2(q(means, 0.99))} | ${f2(Math.max(...means))} |`,
  `| Worst diff, ft | ${f2(q(worsts, 0.5))} | ${f2(q(worsts, 0.9))} | ${f2(q(worsts, 0.99))} | ${f2(Math.max(...worsts))} |`,
  `| Worst / range | ${pct(q(rels, 0.5))} | ${pct(q(rels, 0.9))} | ${pct(q(rels, 0.99))} | ${pct(Math.max(...rels))} |`, '',
  `Worst hourly difference over 0.1 ft: ${over(0.1)}; over 0.25 ft: ${over(0.25)}; over 0.5 ft: ${over(0.5)}; over 1 ft: ${over(1)}.`,
  `Worst over 5% of the station's range: ${results.filter((r) => r.worstRel > 0.05).length}; over 10%: ${results.filter((r) => r.worstRel > 0.1).length}.`, '',
  '## Worst 25 by worst hourly difference', '',
  '| Station | Id | State | Range ft | Constituents | Mean ft | Bias ft | Worst ft | Worst / range | When (UTC) |', '|---|---|---|---:|---:|---:|---:|---:|---:|---|',
  ...results.slice(0, 25).map((r) => `| ${r.name} | ${r.id} | ${r.state || '-'} | ${f2(r.range)} | ${r.constituents} | ${f2(r.meanAbs)} | ${f2(r.bias)} | ${f2(r.worst)} | ${pct(r.worstRel)} | ${r.worstAt} |`), '',
  '## Worst 10 relative to range', '',
  '| Station | Id | State | Range ft | Worst ft | Worst / range |', '|---|---|---|---:|---:|---:|',
  ...[...results].sort((a, b) => b.worstRel - a.worstRel).slice(0, 10).map((r) => `| ${r.name} | ${r.id} | ${r.state || '-'} | ${f2(r.range)} | ${f2(r.worst)} | ${pct(r.worstRel)} |`), '',
  '## By region', '', ...groupTable('Region', regionOf, ['Atlantic', 'Gulf', 'Caribbean', 'Pacific coast', 'Alaska', 'Pacific islands', 'Outside the US']), '',
  '## By tide range', '', ...groupTable('Range', rangeBand, ['under 2 ft', '2 to 5 ft', '5 to 10 ft', '10 to 20 ft', '20 ft and over']), '',
  '## By number of constituents', '', ...groupTable('Constituents', consBand, ['37 or fewer', '38 to 60', 'over 60']), '',
  ...(errors.length ? ['## Not compared', '', ...errors.map((e) => `- ${e.id} ${e.name}: ${e.error}`), ''] : []),
].join('\n');
writeFileSync(at('scripts/tides/out/sweep-2027.md'), md);
console.log(`${results.length} compared, ${errors.length} errors; over 0.25 / 0.5 / 1 ft: ${over(0.25)} / ${over(0.5)} / ${over(1)}`);
