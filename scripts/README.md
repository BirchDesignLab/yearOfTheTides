# Scripts

Every script this project has run is kept here, one-offs included, so that anything can be rerun or read later. All are plain Node with no dependencies. Run them from the repo root. Each file opens with a comment saying what it does and why.

## Every day

| Script | What it does |
|---|---|
| `serve.mjs` | Tiny static server. `node scripts/serve.mjs app 5174`; add `--lan` to open it from a phone on the same wifi. |
| `check-copy.mjs` | Checks public copy for em dashes. `node scripts/check-copy.mjs app README.md` |

## Checks (the same ones CI runs)

| Script | What it proves |
|---|---|
| `ci/accuracy.mjs` | Tides computed here stay within limits of NOAA's own predictions at seven stations over a year. No network. |
| `ci/budget.mjs` | What a phone downloads on first load stays under budget. |
| `ci/smoke.mjs` | Headless Chrome opens the real page at desktop and phone sizes, checks it, and saves screenshots to `ci-out/`. |

## Data builds

Rerun only if NOAA adds stations or revises constants.

| Script | Writes |
|---|---|
| `build-stations.mjs` | `app/data/stations.json`, every NOAA station with a full tide curve. |
| `build-harmonics.mjs` | `app/data/harmonics.json`, harmonic constants per station. Slow (two NOAA calls per station) and safe to stop and rerun; progress is kept in `tides/out/harmonics-cache.json`. |
| `astro/fetch-horizons.mjs` | `tests/horizons-reference.json`, moon and sun reference values from NASA JPL Horizons for the sky tests. |

## README images

| Script | Writes |
|---|---|
| `readme/shots.mjs` | The images in `.github/readme/`, taken from the real page in headless Chrome. Rerun when the print changes. |

## Probes and one-offs

Kept as a record of how things were found out.

| Script | The question it answered |
|---|---|
| `tides/probe-year.mjs` | Does a real year of predicted tide have the two-week swell and flatten the idea assumed? Output in `tides/out/`. |
| `tides/compare-harmonic.mjs` | Does the open tide predictor, fed NOAA's constants, reproduce NOAA's own predictions? |
| `tides/fetch-station.mjs` | Fetches a year of hourly NOAA predictions per station for the sketches and the accuracy check (`sketches/data/`). |
| `tides/sweep.mjs` | Do the tides computed here match NOAA's own predictions at every station, not just seven (#4)? Compares 2027 hourly at all stations with constants; NOAA responses cached in `tides/out/sweep-cache/` (not committed), results in `tides/out/sweep-2027.md` and `.json`. |
| `tides/drift.mjs` | Where does a station's computed tide part from NOAA's (#3)? Fits the difference tide by tide and gives each one's amplitude ratio and phase shift; found the conventions now handled in `app/src/data.js`. |
| `compare/portrait.mjs` | Would the desktop sheet read better portrait (3:4) than wide (capped at 1.7:1)? Shoots both side by side in headless Chrome, moon and clock days; `app/` is left untouched. |
| `github/seed-issues.mjs` | Turned the open work into issues on the project board. |
| `github/pivot-issues.mjs` | Brought the issues in line with the move to the sun print. |
| `github/organize-board.mjs` | Set up the board: statuses, fields, milestones, views. |

The `github/` scripts need the `gh` CLI signed in with access to the board; they are of use to the maintainer only.
