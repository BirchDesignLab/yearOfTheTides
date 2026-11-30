// Check public-facing copy for em dashes and for words on the private forbidden list.
// Prints file and word length only, never the word, so the list stays private.
// The list lives outside the repo (COPY_WORD_LIST, or a sibling folder); where it is missing (CI), only em dashes are checked.
// Exits 1 on any hit.
//   node scripts/check-copy.mjs [dir or file ...]   (default: all public copy)
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const list = process.env.COPY_WORD_LIST || new URL('../../birchdesignlab-private/forbidden-words.txt', import.meta.url);
const words = !existsSync(list) ? [] : readFileSync(list, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ['app', 'README.md', 'CONTRIBUTING.md', 'scripts/README.md', 'sketches/README.md'];
let hits = 0;
const walk = (d) => statSync(d).isFile() ? [d] : readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (/vendor|data|node_modules/.test(f) ? [] : walk(p)) : /\.(html|js|css|md|svg)$/.test(f) ? [p] : []; });
for (const f of dirs.flatMap(walk)) {
  const t = readFileSync(f, 'utf8'), low = t.toLowerCase();
  if (t.includes('\u2014')) { hits++; console.log(`${f}: em dash`); }
  for (const w of words) if (new RegExp(`\\b${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(low)) { hits++; console.log(`${f}: listed word (${w.length} letters, starts "${w[0]}")`); }
}
console.log(`${words.length ? words.length + ' listed words' : 'no word list here, em dashes only;'} checked, ${hits} hits`);
if (hits) process.exitCode = 1;
