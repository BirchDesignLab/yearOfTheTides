<p align="center">
  <img src=".github/readme/hero.webp" width="680" alt="A year of tides at Eastport, Maine, printed as a cyanotype: two pale columns of high water run down a deep blue sheet, swelling and thinning through the year.">
</p>

<h1 align="center">Year of the Tides</h1>

<p align="center"><i>A year of predicted tides at a place you choose, printed as a sun print.</i></p>

A cyanotype is paper coated by hand and left to the light. Here the light is the water. Each row of the sheet is one day, top to bottom through the year, and across it runs the water through that day. Where the tide stands high the paper stays pale; where it falls away the paper prints deep Prussian blue.

It is a static site: no build step, no server, no keys. The tides are worked out in your browser from the harmonic constants NOAA publishes for each station.

<!-- LIVE-LINK -->

<p align="center">
  <a href="https://github.com/BirchDesignLab/yearOfTheTides/actions/workflows/ci.yml"><img src="https://github.com/BirchDesignLab/yearOfTheTides/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

## Every coast prints its own sheet

<p align="center">
  <img src=".github/readme/gallery.webp" width="840" alt="Six sheets for 2027: St. Louis Bay prints broad horizontal bands, Anchorage strong columns, Honolulu a dark sheet with small pale marks, Seattle a pale weave, Key West and San Francisco each a different pattern of bands and columns.">
</p>

The same year at six NOAA stations. Some coasts get two tides a day and print as columns; some get one and print as bands; others mix the two. Each place is printed to its own range, so a 3 ft tide and a 30 ft tide print just as strongly.

## Moon days and clock days

<p align="center">
  <img src=".github/readme/rows.webp" width="840" alt="Eastport, 2027, twice. Left, in moon days: the highs stack into two wavering columns. Right, in clock days: the same highs become fine slanting bands.">
</p>

The tide follows the moon. By default each row is a moon day, 24 hours and 50 minutes, the time the moon takes to come back to the same place in the sky, so the highs stack into columns and you can see them swell and thin twice a month as the sun and moon pull together and apart. Switch to clock days (midnight to midnight, in standard time all year) and the same highs slip about 50 minutes later each day, so the year reads as slanting bands. The moon days / clock days note under the print (the one showing is circled) or the <kbd>M</kbd> key changes between them.

## Reading it

<img src=".github/readme/phone.webp" width="280" align="right" alt="The page on a phone: St. Louis Bay, Mississippi, with one day in July lifted off the print as a white line, its high and low marked with times.">

- **The sheet** is the whole year. It develops from the yellow-green of unexposed cyanotype when it opens.
- **Now** is a gold ring.
- **Tap a row** to lift that day off the print as a line, with its highs and lows and their times. Drag to move through the days, or focus the print and step with <kbd>&uarr;</kbd> <kbd>&darr;</kbd> (<kbd>Esc</kbd> puts the day back).
- **The controls** are written in the margin under the print like pencil notes on a signed print: rows at left, the year in the middle, poster and about at right. The place's name at the top opens the picker.
- **Any year** from 1900 to 2100, with the year arrows or the <kbd>&larr;</kbd> <kbd>&rarr;</kbd> keys.
- **Place picker**: search, a dot map of stations, or "Near me". Every NOAA tide station with a full tide curve that prints: 1,255 places, most on the coasts and islands of the United States, a few far beyond them. Each place in the list, and the one under the pointer on the map, shows a small swatch of its predicted tide: the coming season in moon-day rows, worked out from just its four main tidal constituents and printed to its own range, with a few words for its kind (two tides a day, two uneven tides a day, mostly one tide a day, one tide a day). A place with no harmonic constants on file shows none.
- **Poster**: the sun print itself on an 18 x 24 in sheet, the place shown as its title, any year from 1900 to 2100, rows as the page shows them. Made on click by the same shader, offscreen. Saved as a PNG (2700 x 3600, 150 dpi; a little smaller on a phone), as an SVG with the type in vector and the face inside the file, or printed.
- **About** says how to read it and where the numbers come from, with the station id and the date its data was fetched.

<br clear="right">

## Please note

- **These are predictions, not measurements.** They come from the pull of the moon and sun alone. Wind, weather and rivers move the real water too.
- **Not for navigation.** Do not use this to plan anything that depends on the water.
- **Each place is printed to its own range**, so a small tide prints as strongly as a large one. Heights are not to a common scale.

## Run it

Needs Node (CI uses Node 24). No install step, no dependencies.

```
node scripts/serve.mjs app 5174
```

Open http://localhost:5174/. A place and year can go in the address, for example `?station=8410140&year=2027&rows=clock`.

| Task | Command |
|---|---|
| Tests | `node --test` |
| Public copy check (em dashes) | `node scripts/check-copy.mjs` |
| Early sketches | `node scripts/serve.mjs sketches 5173` |
| Try it on a phone on the same wifi (prints the address to open; serves the folder to that network while it runs) | `node scripts/serve.mjs app 5174 --lan` |
| The pictures in this README, from the real page (needs Chrome) | `node scripts/readme/shots.mjs` |

## How it works

- **Tides** are computed in the browser from the harmonic constants NOAA publishes for each station, with the neaps tide predictor. Nothing is requested while you watch. A station with no constants on file falls back to a live call for NOAA's own predictions.
- **Accuracy**: checked against NOAA's hourly predictions for 2027 at every station with harmonic constants (1,255). The largest difference at any station was 0.05 ft; the typical worst was about 0.01 ft (`scripts/tides/sweep.mjs`). Both are predictions, not measurements. The readout says "about" for computed heights.
- **The print** is one WebGL fragment shader (`app/src/sunprint.js`): the year's levels as a small texture, plus procedural paper fibre, a brushed coating edge, uneven exposure and grain. Without WebGL it falls back to a flat 2D print of the same field. The poster (`app/src/print.js`) runs the same shader once at poster size, then sets the type over it.
- **The moon's phase** in the reading comes from astronomy-engine, checked against NASA JPL Horizons in the tests.
- **Time** is the wall clock at the place shown, with daylight time where it is observed.

## Checked on every pull request

GitHub Actions runs four checks side by side on every pull request, each with its own section on the run's summary page.

| Check | What it proves |
|---|---|
| Code and copy | Every file parses, the unit tests pass, no em dashes in public copy. |
| Tide accuracy | Tides computed here stay within limits of NOAA's own predictions at seven stations over a year, within 0.1 ft (`scripts/ci/accuracy.mjs`). |
| Phone budget | What a phone downloads on first load stays under 450 KB gzipped (`scripts/ci/budget.mjs`). |
| Real page in Chrome | Headless Chrome opens the site at desktop and true phone sizes: it prints, fits the screen, logs no errors, and a tapped row reads back its day; About holds the keyboard while open, and the arrow keys read a day. Screenshots are kept with the run (`scripts/ci/smoke.mjs`). |

Each check runs locally with the same command, for example `node scripts/ci/smoke.mjs`.

<details>
<summary><b>Layout</b></summary>

<br>

| Path | What |
|---|---|
| `app/` | The site. Plain ES modules. |
| `app/src/` | `main.js` the page, `field.js` the year laid out as rows, `sunprint.js` the print, `data.js` stations and tides, `sky.js` sun and moon, `picker.js` place picker, `swatch.js` its tide swatches, `print.js` poster (loaded on click), `about.js` About panel, `panel.js` the panels as modal dialogs, `palette.js` the colours, read from `style.css` |
| `app/data/` | `stations.json` and `harmonics.json`, built by the scripts below |
| `app/vendor/` | Vendored libraries, and the typeface in `fonts/` |
| `scripts/` | Data builds, probes and one-off scripts, all kept |
| `sketches/` | Early experiments, kept on purpose |
| `tests/` | Node test runner tests |
| `.github/readme/` | The pictures in this README and the social card, made by `scripts/readme/shots.mjs` |

The data files only need rebuilding if NOAA adds stations or revises constants:

```
node scripts/build-stations.mjs
node scripts/build-harmonics.mjs
```

`build-harmonics.mjs` is slow (two NOAA calls per station) and safe to stop and rerun.

</details>

## Contributing

Ideas, bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). The About panel names the station and the date the data was fetched. This project is not a NOAA product and NOAA does not endorse it.
- Sky reference values for tests: NASA JPL Horizons.
- Libraries, all MIT: [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19, [neaps tide predictor](https://github.com/neaps/neaps) 0.11.0. The sketches also use [three.js](https://threejs.org/).
- Typeface: [Gelasio](https://fonts.google.com/specimen/Gelasio), roman and italic, Latin subset, under the SIL Open Font License 1.1 (`app/vendor/fonts/gelasio/OFL.txt`).

## Licence

MIT, see [LICENSE](LICENSE). Vendored libraries keep their own MIT licences; the Gelasio typeface keeps its SIL Open Font License. NOAA data is a US government work.
