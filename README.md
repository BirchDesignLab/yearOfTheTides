# A Year of Tides

[![CI](https://github.com/BirchDesignLab/yearOfTheTides/actions/workflows/ci.yml/badge.svg)](https://github.com/BirchDesignLab/yearOfTheTides/actions/workflows/ci.yml)

A year of predicted tides at a place you choose, printed as a sun print. A static site with no build step, no server and no keys.

Working name. MVP stage: it works, it is not polished.

## What you see

- **The sun print**: the whole year on one sheet, printed like a cyanotype. Each row is a day; across it runs the water through that day. High water prints pale, low water deep Prussian blue. It develops from the yellow-green of unexposed cyanotype when it opens.
- **Moon days or clock days**: by default each row is a moon day (24 h 50 min), so the tides stack into columns and swell and thin twice a month. Switch to clock days (midnight to midnight, standard time) with the rows button or the M key.
- **Now** is a gold ring. **Tap a row** to lift that day off the print as a line, with its highs and lows.
- **Any year** from 1900 to 2100 with the year arrows (or the arrow keys).
- **Place picker**: search, a dot map of stations, or "Near me". Every NOAA tide station in the United States and its territories with a full tide curve (1,260).
- **Poster**: the place shown, any year from 1900 to 2100, 18 x 24 in, saved as SVG or printed.
- **About** panel: how to read it and where the numbers come from.

## Run it

Needs Node (CI uses Node 24). No install step, no dependencies.

```
node scripts/serve.mjs app 5174
```

Open http://localhost:5174/

| Task | Command |
|---|---|
| Tests | `node --test` |
| Public copy check (em dashes) | `node scripts/check-copy.mjs app README.md` |
| Early sketches | `node scripts/serve.mjs sketches 5173` |

CI (GitHub Actions) runs four checks side by side on every pull request, each with its own section on the run's summary page:

| Check | What it proves |
|---|---|
| Code and copy | Every file parses, the unit tests pass, no em dashes in public copy. |
| Tide accuracy | Tides computed here stay within limits of NOAA's own predictions at seven stations over a year (`scripts/ci/accuracy.mjs`). |
| Phone budget | What a phone downloads on first load stays under 450 KB gzipped (`scripts/ci/budget.mjs`). |
| Real page in Chrome | Headless Chrome opens the site at desktop and true phone sizes: it prints, fits the screen, logs no errors, and a tapped row reads back its day. Screenshots are kept with the run (`scripts/ci/smoke.mjs`). |

Each check runs locally with the same command, for example `node scripts/ci/smoke.mjs`.

## How it works

- **Tides** are computed in the browser from the harmonic constants NOAA publishes for each station, with the neaps tide predictor. Nothing is requested while you watch. A station with no constants on file falls back to a live call for NOAA's own predictions.
- **Accuracy**: checked against NOAA's hourly predictions for 2027 at seven stations. At six the worst difference was 0.2 ft or less; at Anchorage (37 ft range) it reached 1.5 ft. The readout says "about" for computed heights.
- **The print** is one WebGL fragment shader (`app/src/sunprint.js`): the year's levels as a small texture, plus procedural paper fibre, a brushed coating edge, uneven exposure and grain. Without WebGL it falls back to a flat 2D print of the same field.
- **The moon's phase** in the reading comes from astronomy-engine, checked against NASA JPL Horizons in the tests.
- **Time** is the wall clock at the place shown, with daylight time where it is observed.

## Layout

| Path | What |
|---|---|
| `app/` | The site. Plain ES modules. |
| `app/src/` | `main.js` the page, `field.js` the year laid out as rows, `sunprint.js` the print, `data.js` stations and tides, `sky.js` sun and moon, `picker.js` place picker, `print.js` poster, `about.js` About panel |
| `app/data/` | `stations.json` and `harmonics.json`, built by the scripts below |
| `app/vendor/` | Vendored libraries |
| `scripts/` | Data builds, probes and one-off scripts, all kept |
| `sketches/` | Early experiments, kept on purpose |
| `tests/` | Node test runner tests |

The data files only need rebuilding if NOAA adds stations or revises constants:

```
node scripts/build-stations.mjs
node scripts/build-harmonics.mjs
```

`build-harmonics.mjs` is slow (two NOAA calls per station) and safe to stop and rerun.

## Please note

- **These are predictions, not measurements.** Wind, weather and rivers move the real water too.
- **Not for navigation.** Do not use this to plan anything that depends on the water.
- **Each place is printed to its own range**, so a small tide prints as strongly as a large one.

## Credits

- Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). The About panel names the station and the date the data was fetched. This project is not a NOAA product and NOAA does not endorse it.
- Sky reference values for tests: NASA JPL Horizons.
- Libraries, all MIT: [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19, [neaps tide predictor](https://github.com/neaps/neaps) 0.11.0. The sketches also use [three.js](https://threejs.org/).

## Licence

MIT, see [LICENSE](LICENSE). Vendored libraries keep their own MIT licences. NOAA data is a US government work.
