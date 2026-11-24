// One-off, 11-24-26: organise the repo's issues and project 5 into a board that reads at a glance.
//   Labels: one type per issue (ruling, verify, bug, feature, docs); unused defaults removed.
//   Milestones: Ready to show (the gate for going public), Sharper numbers, Later.
//   Project fields: Status gains "Needs ruling" and "In review"; new Priority, Area, Size.
//   Every issue gets type, milestone, priority, area, size; rulings and hands-on checks go to the developer.
//   "Going public" (#17) becomes the parent of the issues that gate it.
//   Views: Board, Ready to show, Needs your call, By area, Done. Project README, description, a status update.
// Runs as the active gh account (needs project access); repo description and topics use the owner's token.
// Safe to rerun: everything is looked up before it is created.
// Run: node scripts/github/organize-board.mjs
import { execFileSync } from 'node:child_process';

const REPO = 'BirchDesignLab/yearOfTheTides', OWNER = 'BirchDesignLab', PROJECT_ID = 'PVT_kwHOEksGhs4BtDkX', DEV = 'THobbs23';
const gh = (args, env = {}) => execFileSync('gh', args, { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 24 }).trim();
const ownerEnv = () => ({ GH_TOKEN: gh(['auth', 'token', '--user', OWNER]) });
// GraphQL with an input literal: strings JSON-quoted, enums passed as { enum: 'NAME' }.
const lit = (v) => v && v.enum ? v.enum : Array.isArray(v) ? `[${v.map(lit).join(',')}]` : v && typeof v === 'object' ? `{${Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${k}:${lit(x)}`).join(',')}}` : JSON.stringify(v);
const gql = (q) => { const r = JSON.parse(gh(['api', 'graphql', '-f', `query=${q}`])); if (r.errors) throw new Error(JSON.stringify(r.errors)); return r.data; };
const E = (name) => ({ enum: name });
const log = (...a) => console.log(...a);

// ---------- labels ----------
const LABELS = {
  ruling: { from: 'question', color: '8250df', description: "Needs the developer's call" },
  verify: { color: 'fbca04', description: 'Written down but not yet checked' },
  bug: { color: 'd73a4a', description: 'Something is wrong' },
  feature: { from: 'enhancement', color: '0a1e4a', description: 'Something new to build' },
  docs: { from: 'documentation', color: '0075ca', description: 'README, About panel, copy' },
};
const have = new Set(JSON.parse(gh(['label', 'list', '-R', REPO, '--limit', '100', '--json', 'name'])).map((l) => l.name));
for (const [name, l] of Object.entries(LABELS)) {
  if (have.has(name)) gh(['label', 'edit', name, '-R', REPO, '--color', l.color, '--description', l.description]);
  else if (l.from && have.has(l.from)) gh(['label', 'edit', l.from, '-R', REPO, '--name', name, '--color', l.color, '--description', l.description]);
  else gh(['label', 'create', name, '-R', REPO, '--color', l.color, '--description', l.description]);
}
for (const unused of ['good first issue', 'help wanted', 'invalid']) if (have.has(unused)) gh(['label', 'delete', unused, '-R', REPO, '--yes']); // checked unused 11-24-26
log('labels done');

// ---------- new issues the critique and the pivot left open ----------
const NEW = [
  { title: 'Read a day by keyboard and screen reader', labels: ['feature'], body: `Tapping a row to read a day is pointer-only. Add keyboard row picking (up and down arrows move the picked row, Escape clears) and an accessible text summary of the picked day (date, highs and lows, wall-clock times) in the live region that already exists (\`#day\`).

Also give the print canvas a short description of the year for screen readers that updates with place and year.` },
  { title: 'Install as an app and work offline', labels: ['feature'], body: `Everything is computed on the device already, so a small service worker and a web app manifest would let the print open with no signal (at the dock, on a boat). No upkeep beyond bumping a cache version when files change.

- Cache the app shell, vendor files, \`stations.json\` and \`harmonics.json\`.
- Stations that fall back to live NOAA calls still need a network; say so.` },
];
let issues = JSON.parse(gh(['issue', 'list', '-R', REPO, '--state', 'all', '--limit', '200', '--json', 'number,title,id,state']));
for (const i of NEW) if (!issues.some((x) => x.title === i.title)) { log('created', gh(['issue', 'create', '-R', REPO, '--title', i.title, '--body', i.body, ...i.labels.flatMap((l) => ['--label', l])])); }
issues = JSON.parse(gh(['issue', 'list', '-R', REPO, '--state', 'all', '--limit', '200', '--json', 'number,title,id,state']));
const byTitle = (t) => issues.find((x) => x.title === t).number;
const KEYS = byTitle('Read a day by keyboard and screen reader'), OFFLINE = byTitle('Install as an app and work offline');

// ---------- milestones ----------
const MILESTONES = {
  'Ready to show': "Done means the developer can share the link: checked on a real phone, About reviewed, the poster is the sun print, a name, and the go-ahead.",
  'Sharper numbers': 'Tighten and widen the tide checks so the "about" in the reading is earned everywhere.',
  'Later': 'Good ideas and open rulings that do not gate going public.',
};
const ms = JSON.parse(gh(['api', `repos/${REPO}/milestones?state=all&per_page=100`]));
for (const [title, description] of Object.entries(MILESTONES)) {
  const m = ms.find((x) => x.title === title);
  if (m) gh(['api', '-X', 'PATCH', `repos/${REPO}/milestones/${m.number}`, '-f', `description=${description}`]);
  else gh(['api', `repos/${REPO}/milestones`, '-f', `title=${title}`, '-f', `description=${description}`]);
}
log('milestones done');

// ---------- project fields ----------
const fieldsQ = () => gql(`{ node(id:"${PROJECT_ID}") { ... on ProjectV2 { fields(first:50) { nodes { ... on ProjectV2FieldCommon { id name } ... on ProjectV2SingleSelectField { options { id name } } } } } } }`).node.fields.nodes;
let fields = fieldsQ();
const field = (n) => fields.find((f) => f.name === n);
const opt = (o) => ({ name: o[0], color: E(o[1]), description: o[2] });
// Status keeps its three original option ids so existing values survive; two new options slot in.
const st = field('Status'), sid = (n) => st.options.find((o) => o.name.toLowerCase() === n.toLowerCase())?.id;
const STATUS = [['Needs ruling', 'PURPLE', "Waiting on the developer's call"], ['Todo', 'GRAY', 'Ready to pick up'], ['In progress', 'YELLOW', 'Someone is on it'], ['In review', 'BLUE', 'A pull request is open'], ['Done', 'GREEN', 'Merged, checked or closed']];
gql(`mutation { updateProjectV2Field(input:${lit({ fieldId: st.id, singleSelectOptions: STATUS.map((o) => ({ ...(sid(o[0]) ? { id: sid(o[0]) } : {}), ...opt(o) })) })}) { clientMutationId } }`);
const CUSTOM = {
  Priority: [['P0', 'RED', 'Blocks showing it to anyone'], ['P1', 'ORANGE', 'Needed before going public'], ['P2', 'YELLOW', 'Should do'], ['P3', 'GRAY', 'Nice to have']],
  Area: [['Print', 'BLUE', 'The sun print on screen'], ['Poster', 'PURPLE', 'The print-size sheet'], ['Data', 'GREEN', 'Stations, constants, tide arithmetic'], ['Phone', 'ORANGE', 'Small screens, touch, weak graphics'], ['Words', 'PINK', 'About, captions, the name'], ['Release', 'RED', 'Going public, hosting, licence']],
  Size: [['S', 'GREEN', 'Under an hour'], ['M', 'YELLOW', 'About a session'], ['L', 'RED', 'More than a session']],
};
for (const [name, options] of Object.entries(CUSTOM)) {
  const f = field(name), body = { singleSelectOptions: options.map(opt) };
  if (f) gql(`mutation { updateProjectV2Field(input:${lit({ fieldId: f.id, ...body, singleSelectOptions: options.map((o) => ({ ...(f.options.find((x) => x.name === o[0]) ? { id: f.options.find((x) => x.name === o[0]).id } : {}), ...opt(o) })) })}) { clientMutationId } }`);
  else gql(`mutation { createProjectV2Field(input:${lit({ projectId: PROJECT_ID, dataType: E('SINGLE_SELECT'), name, ...body })}) { clientMutationId } }`);
}
fields = fieldsQ(); log('fields done');

// ---------- every issue: type, milestone, owner, and its place on the board ----------
// [type label, milestone, status, priority, area, size, developer owns it]
const PLAN = {
  1: ['verify', 'Ready to show', 'Todo', 'P0', 'Phone', 'S', true],
  2: ['verify', null, 'Done', 'P1', 'Data', 'S', false],
  3: ['bug', 'Sharper numbers', 'Todo', 'P2', 'Data', 'M', false],
  4: ['verify', 'Sharper numbers', 'Todo', 'P2', 'Data', 'M', false],
  5: ['feature', 'Sharper numbers', 'Todo', 'P3', 'Data', 'S', false],
  6: ['feature', 'Ready to show', 'Todo', 'P1', 'Poster', 'L', false],
  7: ['ruling', 'Ready to show', 'Needs ruling', 'P1', 'Words', 'S', true],
  8: ['ruling', null, 'Done', 'P3', 'Print', 'S', false],
  9: ['ruling', null, 'Done', 'P3', 'Poster', 'S', false],
  10: ['ruling', 'Later', 'Needs ruling', 'P3', 'Print', 'S', true],
  11: ['ruling', 'Later', 'Needs ruling', 'P3', 'Data', 'M', true],
  12: ['ruling', 'Later', 'Needs ruling', 'P3', 'Data', 'L', true],
  13: ['ruling', 'Later', 'Needs ruling', 'P2', 'Release', 'S', true],
  14: ['ruling', 'Later', 'Needs ruling', 'P3', 'Print', 'M', true],
  15: ['ruling', 'Later', 'Needs ruling', 'P3', 'Words', 'S', true],
  16: ['ruling', 'Ready to show', 'Needs ruling', 'P1', 'Words', 'S', true],
  17: ['ruling', 'Ready to show', 'Needs ruling', 'P0', 'Release', 'M', true],
  24: ['verify', 'Ready to show', 'Todo', 'P1', 'Print', 'S', false],
  25: ['ruling', 'Later', 'Needs ruling', 'P3', 'Print', 'S', true],
  [KEYS]: ['feature', 'Later', 'Todo', 'P2', 'Print', 'M', false],
  [OFFLINE]: ['feature', 'Later', 'Todo', 'P3', 'Release', 'M', false],
};
const TYPES = Object.keys(LABELS);
const items = () => gql(`{ node(id:"${PROJECT_ID}") { ... on ProjectV2 { items(first:100) { nodes { id content { ... on Issue { number } } } } } } }`).node.items.nodes;
let itemByNum = new Map(items().map((n) => [n.content?.number, n.id]));
const setSel = (itemId, fname, oname) => { const f = field(fname), o = f.options.find((x) => x.name === oname);
  gql(`mutation { updateProjectV2ItemFieldValue(input:${lit({ projectId: PROJECT_ID, itemId, fieldId: f.id, value: { singleSelectOptionId: o.id } })}) { clientMutationId } }`); };
for (const [num, [type, milestone, status, pri, area, size, mine]] of Object.entries(PLAN)) {
  const n = Number(num), cur = JSON.parse(gh(['issue', 'view', String(n), '-R', REPO, '--json', 'labels,assignees,id'])), drop = cur.labels.map((l) => l.name).filter((l) => TYPES.includes(l) && l !== type && !(n === 7 && l === 'docs'));
  gh(['issue', 'edit', String(n), '-R', REPO, '--add-label', type, ...(drop.length ? ['--remove-label', drop.join(',')] : []), ...(milestone ? ['--milestone', milestone] : []), ...(mine && !cur.assignees.some((a) => a.login === DEV) ? ['--add-assignee', DEV] : [])]);
  if (!itemByNum.has(n)) { gql(`mutation { addProjectV2ItemById(input:${lit({ projectId: PROJECT_ID, contentId: cur.id })}) { item { id } } }`); itemByNum = new Map(items().map((x) => [x.content?.number, x.id])); }
  const it = itemByNum.get(n); setSel(it, 'Status', status); setSel(it, 'Priority', pri); setSel(it, 'Area', area); setSel(it, 'Size', size);
  log('issue', n, type, milestone || '-', status, pri, area, size);
}

// ---------- going public is the parent of what gates it ----------
const nodeId = (n) => issues.find((x) => x.number === n).id;
const subs = new Set(gql(`{ node(id:"${nodeId(17)}") { ... on Issue { subIssues(first:50) { nodes { number } } } } }`).node.subIssues.nodes.map((x) => x.number));
for (const n of [1, 6, 7, 16, 24]) if (!subs.has(n)) gql(`mutation { addSubIssue(input:${lit({ issueId: nodeId(17), subIssueId: nodeId(n) })}) { clientMutationId } }`);
log('sub-issues done');

// ---------- views ----------
const views = () => gql(`{ node(id:"${PROJECT_ID}") { ... on ProjectV2 { views(first:20) { nodes { id name } } } } }`).node.views.nodes;
const ids = (...names) => names.map((n) => field(n).id);
const VIEWS = [
  { name: 'Board', layout: 'BOARD_LAYOUT', filter: '', fields: ['Title', 'Assignees', 'Priority', 'Area', 'Size', 'Sub-issues progress'], rename: 'View 1' },
  { name: 'Ready to show', layout: 'TABLE_LAYOUT', filter: 'milestone:"Ready to show"', fields: ['Title', 'Status', 'Priority', 'Area', 'Size', 'Assignees', 'Sub-issues progress'] },
  { name: 'Needs your call', layout: 'TABLE_LAYOUT', filter: 'status:"Needs ruling"', fields: ['Title', 'Priority', 'Area', 'Milestone'] },
  { name: 'By area', layout: 'TABLE_LAYOUT', filter: 'is:open', fields: ['Title', 'Area', 'Status', 'Priority', 'Size', 'Milestone', 'Labels'] },
  { name: 'Done', layout: 'TABLE_LAYOUT', filter: 'is:closed', fields: ['Title', 'Area', 'Labels', 'Closed'] },
];
for (const v of VIEWS) {
  const ex = views().find((x) => x.name === v.name || x.name === v.rename), cfg = { visibleFieldIds: ids(...v.fields) };
  if (ex) gql(`mutation { updateProjectV2View(input:${lit({ viewId: ex.id, name: v.name, layout: E(v.layout), filter: v.filter, configuration: cfg })}) { clientMutationId } }`);
  else { const id = gql(`mutation { createProjectV2View(input:${lit({ projectId: PROJECT_ID, name: v.name, layout: E(v.layout), configuration: cfg })}) { projectV2View { id } } }`).createProjectV2View.projectV2View.id;
    if (v.filter) gql(`mutation { updateProjectV2View(input:${lit({ viewId: id, filter: v.filter })}) { clientMutationId } }`); }
}
log('views done');

// ---------- project readme, description, repository link ----------
const README = `## A Year of Tides

A year of predicted tides at a place you choose, printed as a sun print. Static site, free to run, no keys, no server.

**Repo:** [BirchDesignLab/yearOfTheTides](https://github.com/BirchDesignLab/yearOfTheTides)

### How to read this board

| Column | Means |
|---|---|
| **Needs ruling** | Waiting on the developer's call. Nothing moves until it is decided. |
| **Todo** | Ready to pick up. |
| **In progress** | Someone is on it. |
| **In review** | A pull request is open. The developer approves and merges every one. |
| **Done** | Merged, checked or closed. |

**Priority:** P0 blocks showing it to anyone, P1 is needed before going public, P2 should happen, P3 is nice to have.
**Area:** Print (the screen), Poster (the print-size sheet), Data (stations and tide arithmetic), Phone, Words (About, captions, name), Release.
**Size:** S under an hour, M about a session, L more.

### Labels

\`ruling\` needs a decision · \`verify\` written down but not checked · \`bug\` something is wrong · \`feature\` something new · \`docs\` words.

### Milestones

1. **Ready to show**: the gate for sharing the link. Tracked as sub-issues of *Going public*.
2. **Sharper numbers**: earn the "about" in the reading everywhere.
3. **Later**: ideas and rulings that do not gate going public.

### Views

**Board** for the flow, **Ready to show** for the gate, **Needs your call** for open rulings, **By area** for everything open, **Done** for the record.

### House rules

Free to run, no yearly chores. Nothing near flood, surge or safety. Must hold up on a phone. Public copy says predictions, not measurements, and not for navigation. Every change goes through a pull request; the developer merges.`;
gql(`mutation { updateProjectV2(input:${lit({ projectId: PROJECT_ID, title: 'A Year of Tides', shortDescription: 'A year of predicted tides, printed as a sun print. Work, checks and rulings.', readme: README })}) { clientMutationId } }`);
const repoId = JSON.parse(gh(['repo', 'view', REPO, '--json', 'id'])).id;
try { gql(`mutation { linkProjectV2ToRepository(input:${lit({ projectId: PROJECT_ID, repositoryId: repoId })}) { clientMutationId } }`); } catch (e) { if (!/already/i.test(e.message)) throw e; }
log('readme and link done');

// ---------- a status update on the project ----------
const updates = gql(`{ node(id:"${PROJECT_ID}") { ... on ProjectV2 { statusUpdates(first:20) { nodes { body } } } } }`).node.statusUpdates.nodes;
if (!updates.some((u) => u.body.startsWith('**The sun print is live on main.**'))) {
  const body = `**The sun print is live on main.** After a three-lens critique said the 3D view was not landing, three materials were spiked and the sun print won. The app is now one cyanotype of the year: moon-day rows by default, tap a row to read a day, any year 1900 to 2100, MIT licensed.

**Next: Ready to show.** Check it on a real phone (#1), make the poster the sun print (#6), review the About words (#7), pick a name (#16), check the no-WebGL fallback (#24), then the go-ahead (#17).

**Waiting on the developer:** ${Object.values(PLAN).filter((p) => p[2] === 'Needs ruling').length} rulings, listed in *Needs your call*.`;
  gql(`mutation { createProjectV2StatusUpdate(input:${lit({ projectId: PROJECT_ID, status: E('ON_TRACK'), startDate: '2026-11-23', body })}) { clientMutationId } }`);
}
log('status update done');

// ---------- repository front page ----------
gh(['repo', 'edit', REPO, '--description', 'A year of predicted tides at a place you choose, printed as a sun print. Static, free to run, computed in the browser from NOAA harmonic constants.',
  '--add-topic', 'tides', '--add-topic', 'noaa', '--add-topic', 'cyanotype', '--add-topic', 'webgl', '--add-topic', 'data-art', '--add-topic', 'generative-art', '--add-topic', 'static-site', '--enable-wiki=false'], ownerEnv());
log('repo front page done');
