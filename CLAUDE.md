# Year of the Tides

A year of predicted tides at a place you choose, printed as a sun print. Static site, free to run.
Repo: https://github.com/BirchDesignLab/yearOfTheTides (public, MIT, branch `main`). Open work is tracked as GitHub issues on the project board (also public).

## State (11-29-26)

The year as a sun print (developer's pick after a critique and a three-material spike, `sketches/09` to `11`): one sheet, rows down through the year, water across each row, pale is high water. Rows are moon days (24 h 50 min) by default, clock days on a toggle. Tap, drag or arrow keys to read a day. Two polish waves after a critique are merged (PR #31); a third added controls as pencil notes under the print, a bundled serif (Gelasio), tide swatches in the picker and the poster as the sun print; the desktop sheet stays wide (a portrait comparison was ruled out). Wave 4: the 2D fallback matches the shader and is tested in CI, computed tides match NOAA within 0.05 ft everywhere, and three stations that only predict a flat line are dropped. The old 3D view (stand in the water, lift into a glass block) is dropped; its mockups stay in `sketches/`.

The repo and board are public. The site is not hosted yet: where and when is the developer's call (#17). Everything tracked is read by strangers, so the public copy rules cover every tracked file a visitor reads, not only `app/`.

`docs/` is local only (gitignored): research, the developer's decisions in their words, and handoffs. If it exists, read `docs/decisions.md` first; where `docs/01` to `03` disagree with it, `decisions.md` wins.

## Run

- App: `node scripts/serve.mjs app 5174`, open http://localhost:5174/; add `--lan` to open it from a phone on the same wifi (#1)
- Sketches (kept on purpose, do not delete): `node scripts/serve.mjs sketches 5173`
- Tests: `node --test`
- Public copy check: `node scripts/check-copy.mjs` (exits 1 on a hit; the private word list is local only, found through `COPY_WORD_LIST` or the sibling folder named in the script)
- README images: `node scripts/readme/shots.mjs` (headless Chrome, writes `.github/readme/`). Rerun when the print changes.
- CI (`.github/workflows/ci.yml`): four parallel jobs on every PR and on `main`: code and copy, tide accuracy vs NOAA (`scripts/ci/accuracy.mjs`), phone budget (`scripts/ci/budget.mjs`), real page in headless Chrome over DevTools (`scripts/ci/smoke.mjs`, screenshots as an artifact). Each runs locally with the same command. Dependabot bumps action versions monthly. The radar plugin reports results; do not poll.

## Layout

- `app/` the site. No build step: plain ES modules, libraries vendored in `app/vendor/` (astronomy-engine 2.1.19, neaps tide-predictor 0.11.0, both MIT; Gelasio roman and italic, Latin subset, OFL, in `app/vendor/fonts/`). The sketches vendor their own three.js.
- `app/src/data.js` stations, tides computed from NOAA harmonic constants (NOAA call as fallback), daylight time. `main.js` the page. `field.js` the year as rows (pure, tested). `sunprint.js` the WebGL print and its 2D fallback. `print.js` poster: the sun print rendered offscreen, 18 x 24 in, saved as PNG or SVG or printed (loaded on click). `about.js` About panel copy. `sky.js` sun and moon (loaded after the first paint). `picker.js` place picker. `swatch.js` each place's tide as a small print for the picker (M2, S2, K1, O1 only; pure, tested). `panel.js` panels as native modal dialogs. `palette.js` reads the one palette from `style.css` `:root` for the canvas, shader, picker and poster.
- `app/data/stations.json` is built by `scripts/build-stations.mjs`, `app/data/harmonics.json` by `scripts/build-harmonics.mjs` (slow, resumable). Rerun only if NOAA adds stations or revises constants.
- `README.md` the public face; keep it in step when features, commands or layout change. Its images live in `.github/readme/`. `CONTRIBUTING.md` house rules for outside contributors. `scripts/README.md` and `sketches/README.md` index those folders; add a line when adding a script or sketch.
- `scripts/` every one-off script, committed. `sketches/` throwaway experiments.

## Board

Project: https://github.com/users/BirchDesignLab/projects/5 (`gh project ... --owner BirchDesignLab`).
- Status: Needs ruling (the developer's call), Todo, In progress, In review (PR open), Done. Move an issue to In progress when starting it and In review when its PR opens; put `Closes #n` in the PR.
- Fields: Priority P0 to P3, Area (Print, Poster, Data, Phone, Words, Release), Size S/M/L. Labels: one type each (ruling, verify, bug, feature, docs).
- Milestones: Ready to show (the gate for hosting the site, sub-issues of #17), Sharper numbers, Later.
- New issues: use the forms in `.github/ISSUE_TEMPLATE/` (they add to the board), or set the fields by hand. Setup script: `scripts/github/organize-board.mjs`.

## Rules

- **Free to run.** No paid services, no keys, no server, no scheduled job. Nothing that creates a yearly chore; say what any new idea adds to upkeep.
- **Nothing near flood, surge, warning or safety.** Predicted tides as a thing of beauty. If an idea edges that way, flag it and let the developer rule.
- **Phone.** Must hold up on a phone or fall back to something that still looks good. Do not assume a strong graphics card.
- **Public copy** (anything in `app/`, the READMEs, `CONTRIBUTING.md`): predictions, not measurements; wind moves the water too. Not for navigation. Say when heights are exaggerated. Credit NOAA with station id and fetch date. No em dashes. No individual named. No emoji. Run the copy check.
- **Changes go through pull requests.** Branch off `main`, push the branch, open a PR; never push to `main` directly. The developer approves and merges every PR; never merge one yourself. Nothing public without the developer's yes.
- **Nothing personal in the repo.** Decisions, handoffs and notes go in local `docs/`, not in tracked files or issues. Commit with the GitHub noreply email (set in this repo's git config).
- Record the developer's decisions in `docs/decisions.md` in their words; mark a session's reading as such. Verify before writing a claim down; mark what was not verified.
- Subagents: always give a model; cheap tiers for lookups, Opus for anything that needs taste (design, copy, critique).
- Handoffs: `docs/handoffs/README.md`.

## Known facts (checked 11-23-26)

- NOAA CO-OPS: 3,502 prediction stations, 1,260 with full curves; the picker has 1,255 (five excluded in `scripts/build-stations.mjs`: two return no predictions, three have no constants and predict a flat line). Computed tides match NOAA within 0.05 ft at all 1,255 for 2027 (`scripts/tides/sweep.mjs`, checked 11-30-26). No key. Browser calls allowed. Over a year of hourly values in one request.
