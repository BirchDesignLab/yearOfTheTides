// One-off, 11-24-26: bring the issues in line with the pivot to the sun print (PR #23).
// Closes what the pivot settled or made moot, rewrites what changed, opens what it added, and keeps
// the project board in step (closed: Done, new: Todo). Board calls use the BirchDesignLab token.
// Safe to rerun: closing a closed issue and editing to the same text are harmless; new issues are skipped by title.
// Run: node scripts/github/pivot-issues.mjs
import { execFileSync } from 'node:child_process';

const REPO = 'BirchDesignLab/yearOfTheTides', OWNER = 'BirchDesignLab', PROJECT = '5', PROJECT_ID = 'PVT_kwHOEksGhs4BtDkX';
const STATUS_FIELD = 'PVTSSF_lAHOEksGhs4BtDkXzhrOzJI', TODO = 'f75ad846', DONE = '98236657';
const gh = (args, env = {}) => execFileSync('gh', args, { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const board = { GH_TOKEN: gh(['auth', 'token', '--user', OWNER]) };
const url = (n) => `https://github.com/${REPO}/issues/${n}`;
function setStatus(issueUrl, option) {
  const id = JSON.parse(gh(['project', 'item-add', PROJECT, '--owner', OWNER, '--url', issueUrl, '--format', 'json'], board)).id;
  gh(['project', 'item-edit', '--id', id, '--project-id', PROJECT_ID, '--field-id', STATUS_FIELD, '--single-select-option-id', option], board);
}
const state = (n) => JSON.parse(gh(['issue', 'view', String(n), '-R', REPO, '--json', 'state'])).state;

const CLOSE = [
  [2, 'completed', 'Checked 11-24-26 in the browser: the credit line says the tides are computed here, the console shows no 404 and no errors, and the reading says "about". The sun print (PR #23) uses the same computed path.'],
  [8, 'not planned', 'Moot: the pivot to the sun print (PR #23) drops the 3D block view.'],
  [9, 'not planned', 'Folded into #6: the poster is to become the sun print itself, so its layout follows the print (moon days or clock days) rather than this choice.'],
];

const EDIT = {
  1: { body: `Nothing has been seen on a real phone yet; only the browser's phone-size view (375 x 812).

The app is now the sun print (PR #23): one WebGL fragment shader over the whole screen, a short develop animation on open, a 2D canvas for labels on top.

- Does the print draw quickly and look right on a phone without a strong graphics card? Watch the develop animation for stutter.
- Tap a row: does the day line appear where the finger was, and is it easy to clear?
- Controls: 40 px targets, one row; does anything wrap or overlap on a small phone (320 px wide)?
- Place picker: dot map zoom, search, "Near me".
- About and Poster panels fit the screen.` },
  6: { title: 'Poster: make it the sun print, then print one', body: `The screen is now the sun print (PR #23) but the Poster button still draws the older ink-line SVG. The critique's point was that the screen and the print should be the same picture.

- Render the sun print at print size (18 x 24 in) and offer it as a PNG (WebGL can draw to a large canvas; check the size limit on phones) with the same caption and credit as the screen.
- Moon days or clock days, as on screen.
- Then print one at size and check the paper colour, the blue, the type and the margins. The old ink-line poster's footer ran past the right edge; do not carry that over.

Replaces the separate question of the poster's calendar layout (#9).` },
  7: { body: `\`app/src/about.js\` was rewritten for the sun print (PR #23): how to read the print, moon days and clock days, tapping a row, what it is not, where the numbers come from, credits. The wording is the session's draft and has not been reviewed.

Must keep the public copy rules (predictions not measurements, wind moves the water, not for navigation, each place printed to its own range, NOAA credit, no em dashes, no named individual). Run \`node scripts/check-copy.mjs app README.md\` after edits.` },
  10: { body: `**Near flood talk; the developer rules.** Marking the year's highest predicted water is one step from flood and surge.

On the sun print this would mean marking the palest spots of the year. Options: (a) mark them, as curiosity; (b) mark only the widest and flattest days, no "highest"; (c) nothing.` },
  17: { body: `Repo and board are private for now. Nothing goes public without the developer's yes.

- Licence: MIT, in PR #22.
- What has to be done before the first public step? (Real phone check #1, About review #7, the poster as the sun print #6 are the likely gate.)
- Static hosting that stays free with no upkeep (for example GitHub Pages from this repo). Say what any choice adds to upkeep.` },
};

const NEW = [
  { title: 'Check the sun print without WebGL', labels: ['verify'], body: `\`app/src/sunprint.js\` falls back to a flat 2D canvas print of the same field when WebGL is missing or the shader fails. That path has not been seen running.

- Force it (for example, make \`getContext('webgl')\` return null) and check the print, labels, now ring and tap-a-row still work and still look good.
- The develop animation is skipped there; confirm nothing waits on it.` },
  { title: 'Sun print reads as stripes on clock days', labels: ['question'], body: `On clock days a semidiurnal tide prints as about 25 near-horizontal bands across the year (one every 15 days), true but flat; moon days fix this and are the default. Diurnal coasts such as the Mississippi Sound print horizontal bands on both, following the moon's swing north and south.

Options: leave as is; add a short note on screen when clock days are showing; or drop clock days.` },
];

for (const [n, reason, comment] of CLOSE) {
  if (state(n) !== 'CLOSED') gh(['issue', 'close', String(n), '-R', REPO, '--reason', reason, '--comment', comment]);
  setStatus(url(n), DONE); console.log('closed ', n);
}
for (const [n, e] of Object.entries(EDIT)) {
  gh(['issue', 'edit', n, '-R', REPO, ...(e.title ? ['--title', e.title] : []), '--body', e.body]); console.log('edited ', n);
}
const titles = new Set(JSON.parse(gh(['issue', 'list', '-R', REPO, '--state', 'all', '--limit', '500', '--json', 'title'])).map((i) => i.title));
for (const i of NEW) {
  if (titles.has(i.title)) { console.log('exists ', i.title); continue; }
  const u = gh(['issue', 'create', '-R', REPO, '--title', i.title, '--body', i.body, ...i.labels.flatMap((l) => ['--label', l])]);
  setStatus(u, TODO); console.log('created', u);
}
