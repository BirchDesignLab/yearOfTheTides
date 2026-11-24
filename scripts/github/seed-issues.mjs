// One-off, 11-24-26: turn the open work in the private working notes into
// GitHub issues on BirchDesignLab/yearOfTheTides and add them to project 5 with Status "Todo".
// Safe to rerun: an issue whose exact title already exists gets its body and labels refreshed (and is still added to the board).
// Issues are created with the active gh account; the board is a private BirchDesignLab user project,
// so board calls use that account's token (gh auth token --user BirchDesignLab).
// Run: node scripts/github/seed-issues.mjs
import { execFileSync } from 'node:child_process';

const REPO = 'BirchDesignLab/yearOfTheTides';
const OWNER = 'BirchDesignLab';
const PROJECT = '5';
const PROJECT_ID = 'PVT_kwHOEksGhs4BtDkX';
const STATUS_FIELD = 'PVTSSF_lAHOEksGhs4BtDkXzhrOzJI';
const TODO = 'f75ad846';

const gh = (args, env = {}) => execFileSync('gh', args, { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const boardEnv = { GH_TOKEN: gh(['auth', 'token', '--user', OWNER]) };

const LABELS = [['verify', 'fbca04', 'Written down but not yet checked']];

const ISSUES = [
  {
    title: 'Check the app on a real phone',
    labels: ['verify'],
    body: `Nothing has been seen on a real phone yet. The developer put this off on 11-23-26.

- Does the view hold up, or fall back to something that still looks good, on a phone without a strong graphics card?
- Pinch zoom (two fingers) on a real touch screen. Only wheel and drag have been seen working.
- Place picker: dot map zoom, search, "Near me".
- About and Poster panels fit the screen.`,
  },
  {
    title: 'Confirm the computed tide path runs in the browser',
    labels: ['verify'],
    body: `The computation was checked in Node (\`scripts/tides/compare-harmonic.mjs\`) and \`node --test\` passes 7/7 with nothing skipped (11-24-26). The in-browser computed path itself has not been watched running; only the NOAA fallback was.

- Open the app, pick a station with constants.
- Credit line says "computed here".
- No 404 for \`app/data/harmonics.json\` in the console.
- Height readout says "about" with one decimal.
- A station without constants still falls back to NOAA.`,
  },
  {
    title: 'Anchorage computed tides differ from NOAA by up to 1.5 ft',
    labels: ['bug'],
    body: `Computed against NOAA, hourly over 2027: Anchorage mean 0.36 ft, worst 1.51 ft (range about 37 ft). Every other checked station is within 0.2 ft worst case.

Cause unexplained. The previous session guessed missing shallow-water constituents; not verified.

Developer ruled the readout says "about" for computed values, which softens this, but 1.5 ft is still large. Options: find the cause; fall back to NOAA for stations known to drift; accept it.

Script: \`scripts/tides/compare-harmonic.mjs\`.`,
  },
  {
    title: 'Check computed tides against NOAA across more stations',
    labels: ['verify'],
    body: `Only seven stations have been compared (hourly over 2027, mean / worst difference in feet):

| Station | Mean | Worst |
|---|---|---|
| Bay Waveland | 0.03 | 0.08 |
| Boston | 0.03 | 0.12 |
| San Francisco | 0.05 | 0.13 |
| Eastport | 0.05 | 0.20 |
| Honolulu | 0.02 | 0.06 |
| Key West | 0.02 | 0.05 |
| Anchorage | 0.36 | 1.51 |

A wider sweep (all 1,255 or a large sample) would show whether Anchorage is alone and which kinds of place drift. Same script, \`scripts/tides/compare-harmonic.mjs\`. Mind NOAA load: cache responses.`,
  },
  {
    title: 'Five full-curve stations have no harmonic constants',
    labels: ['enhancement'],
    body: `\`app/data/harmonics.json\` holds constants for 1,255 of the 1,260 full-curve stations. The other five fall back to a live NOAA call.

- Which five, and why (NOAA has none, or the build script failed on them)?
- Fine to leave on the fallback, or rerun \`node scripts/build-harmonics.mjs\` for them.`,
  },
  {
    title: 'Print a real poster',
    labels: ['verify'],
    body: `Poster (18 x 24 in SVG, any year 1900 to 2100, Save SVG and Print) has not been printed. Print dialog output also not checked.

- Print one, at size if possible.
- Check type, margins, moon marks (sketch 4 note: phase-only moon marks mislead on the Sound).`,
  },
  {
    title: 'Review the About panel copy',
    labels: ['question', 'documentation'],
    body: `\`app/src/about.js\` is the session's draft; the developer has not reviewed the wording. Must keep the public copy rules (predictions not measurements, wind moves the water, not for navigation, exaggerated heights, NOAA credit, no em dashes, no named individual). Run \`node scripts/check-copy.mjs app\` after edits.`,
  },
  {
    title: 'Ruling: block layout runs "from now", not calendar days',
    labels: ['question'],
    body: `When Rise and Block merged into one view, the session chose Block's layout: front edge is the next 24 hours from now, so "now" is always the front corner and the year flows through. The alternative is Rise's: left to right as a calendar day.

Open to the developer's ruling.`,
  },
  {
    title: 'Ruling: poster uses calendar days in local standard time',
    labels: ['question'],
    body: `The poster draws calendar days top to bottom in local standard time, not the view's "from now" layout. Session's choice; keep?`,
  },
  {
    title: 'Ruling: biggest tides of the year',
    labels: ['question'],
    body: `**Near flood talk; the developer rules.** Marking the year's highest predicted water is one step from flood and surge.

Options: (a) in, as curiosity; (b) only the widest and flattest days, no "highest"; (c) out.

The staff's "highest" and "lowest" range marks stay as scale only (ruled 11-23-26); that did not settle this.`,
  },
  {
    title: 'Ruling: stations with highs and lows only',
    labels: ['question'],
    body: `The picker leaves out stations that publish highs and lows only (session default for the MVP). Pass Christian and Biloxi Cadet Point are this kind.

Options: (a) include, with the curve drawn in and labelled; (b) keep them out.`,
  },
  {
    title: 'Ruling: reach beyond the US',
    labels: ['question'],
    body: `Picker covers US stations with full curves (1,260). World coverage would need open constants from elsewhere, and their terms read.`,
  },
  {
    title: 'Ruling: prints given away or sold',
    labels: ['question'],
    body: `Sold prints need the NOAA terms read properly and rule out some non-US data. Given away only is simpler.`,
  },
  {
    title: 'Ruling: sound',
    labels: ['question'],
    body: `Wanted, or leave it?`,
  },
  {
    title: 'Ruling: units (feet only, or metres too)',
    labels: ['question'],
    body: `Feet only for now (session default). Add metres?`,
  },
  {
    title: 'Ruling: name',
    labels: ['question'],
    body: `"A Year of Tides" is a working name. Keep it?`,
  },
  {
    title: 'Going public: when, and where the site is hosted',
    labels: ['question'],
    body: `Repo and board are private for now. Nothing goes public without the developer's yes.

- What has to be done before the first public step?
- Static hosting that stays free with no upkeep (for example GitHub Pages from this repo). Say what any choice adds to upkeep.`,
  },
];

for (const [name, color, description] of LABELS) {
  try { gh(['label', 'create', name, '-R', REPO, '--color', color, '--description', description]); } catch { /* exists */ }
}

const existing = new Map(JSON.parse(gh(['issue', 'list', '-R', REPO, '--state', 'all', '--limit', '500', '--json', 'title,url'])).map((i) => [i.title, i.url]));

for (const issue of ISSUES) {
  let url = existing.get(issue.title);
  if (!url) {
    url = gh(['issue', 'create', '-R', REPO, '--title', issue.title, '--body', issue.body, ...issue.labels.flatMap((l) => ['--label', l])]);
    console.log('created', url);
  } else {
    gh(['issue', 'edit', url, '-R', REPO, '--body', issue.body, ...issue.labels.flatMap((l) => ['--add-label', l])]);
    console.log('updated', url);
  }
  const itemId = JSON.parse(gh(['project', 'item-add', PROJECT, '--owner', OWNER, '--url', url, '--format', 'json'], boardEnv)).id;
  gh(['project', 'item-edit', '--id', itemId, '--project-id', PROJECT_ID, '--field-id', STATUS_FIELD, '--single-select-option-id', TODO], boardEnv);
}
