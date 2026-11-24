// CI: what a phone downloads to open the site, raw and gzipped, against a budget.
// The rule is "must hold up on a phone"; this keeps the first load honest. Every file under app/ counts
// (the page loads all of it). Writes a Markdown table to the job summary; fails if over budget.
//   node scripts/ci/budget.mjs
import { readFileSync, readdirSync, statSync, appendFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const BUDGET_GZ_KB = 450; // first load, gzipped
const app = fileURLToPath(new URL('../../app/', import.meta.url));
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(app).map((p) => { const b = readFileSync(p); return { path: relative(app, p).replace(/\\/g, '/'), raw: b.length, gz: gzipSync(b, { level: 9 }).length }; }).sort((a, b) => b.gz - a.gz);
const kb = (n) => (n / 1024).toFixed(1), raw = files.reduce((s, f) => s + f.raw, 0), gz = files.reduce((s, f) => s + f.gz, 0), ok = gz / 1024 <= BUDGET_GZ_KB;
const bar = (n) => '█'.repeat(Math.max(1, Math.round((n / gz) * 30)));
const md = ['### First load on a phone', '', `**${kb(gz)} KB gzipped** (${kb(raw)} KB raw) of a ${BUDGET_GZ_KB} KB budget: ${ok ? 'within budget' : '**over budget**'}.`, '',
  '| File | Raw KB | Gzip KB | Share |', '|---|---:|---:|---|', ...files.map((f) => `| \`${f.path}\` | ${kb(f.raw)} | ${kb(f.gz)} | ${bar(f.gz)} |`), ''].join('\n');
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
process.exitCode = ok ? 0 : 1;
