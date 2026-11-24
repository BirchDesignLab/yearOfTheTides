# A Year of Tides

A year of predicted tides at a place you choose, shown as moving water. A static site with no build step, no server and no keys.

Working name. MVP stage: it works, it is not polished.

## What you see

- **Down low** you stand in the water at this moment, under the sun and moon where they really are. A gold staff is fixed; the water climbs and drops on it.
- **Lift** the camera and that water becomes the front corner of a glass block of sea cut from the year. The front edge is the next 24 hours, each row back is one day later, a year deep. Months run down the right edge, the moon's quarters down the left.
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

CI (GitHub Actions) runs a syntax check, the tests and the copy check on every pull request.

## How it works

- **Tides** are computed in the browser from the harmonic constants NOAA publishes for each station, with the neaps tide predictor. Nothing is requested while you watch. A station with no constants on file falls back to a live call for NOAA's own predictions.
- **Accuracy**: checked against NOAA's hourly predictions for 2027 at seven stations. At six the worst difference was 0.2 ft or less; at Anchorage (37 ft range) it reached 1.5 ft. The readout says "about" for computed heights.
- **Sun and moon** positions, phase and tilt come from astronomy-engine, checked against NASA JPL Horizons in the tests.
- **Time** is the wall clock at the place shown, with daylight time where it is observed.

## Layout

| Path | What |
|---|---|
| `app/` | The site. Plain ES modules. |
| `app/src/` | `data.js` stations and tides, `view.js` the view, `stage.js` shared 3D, `sky.js` sun and moon, `picker.js` place picker, `print.js` poster, `about.js` About panel |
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
- **Heights are exaggerated**, and each place is drawn to its own range.

## Credits

- Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). The About panel names the station and the date the data was fetched. This project is not a NOAA product and NOAA does not endorse it.
- Sky reference values for tests: NASA JPL Horizons.
- Libraries, all MIT: [three.js](https://threejs.org/) r128, [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19, [neaps tide predictor](https://github.com/neaps/neaps) 0.11.0.

## Licence

MIT, see [LICENSE](LICENSE). Vendored libraries keep their own MIT licences. NOAA data is a US government work.
