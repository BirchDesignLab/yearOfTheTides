# Sketches

How the piece found its form. These are throwaway experiments, rough on purpose and kept on purpose: eleven tries at showing a year of tides, of which one became the site.

```
node scripts/serve.mjs sketches 5173
```

Open http://localhost:5173/ for the index. All use real NOAA predictions for 2027 at seven stations, fetched 2026-11-23 (`data/`).

## First round

| | Sketch | The idea |
|---|---|---|
| 01 | Fingerprint | The year as a ring. Set aside. |
| 02 | The year as a sea | A 3D surface you can turn, one ridge per day. |
| 03 | The water, now | Stand at the shore; water, sun and moon move. |
| 04 | Poster | A print sheet of 365 lines, saved as SVG. |

## Second round: the sea and the shore as one

| | Sketch | The idea |
|---|---|---|
| 05 | Rise | Stand in the water at this hour, then lift: the same water is the front edge of the whole year. |
| 06 | The year rolls in | The sea in front of you is the year; the horizon is a year away. |
| 07 | A block of sea | The year as an object, a slab of water in glass. |
| 08 | Ride the year | Travel across the year toward a moon that changes phase. |

Sketches 05 and 07 were built out as one 3D view. It did not land, and was dropped.

## Third round: the year as one field

| | Sketch | The idea |
|---|---|---|
| 09 | Relief | The year as a landscape lit by the sun or a low moon. |
| 10 | Sun print | A hand-coated cyanotype exposed to a year of water. Pale is high. |
| 11 | Cut paper | One sheet per day, its edge cut to the tide, each shadowing the next. |

Sketch 10 became the site in [`app/`](../app/).

Predicted tides, not measurements. Not for navigation. Source: NOAA CO-OPS. The 3D sketches use [three.js](https://threejs.org/) (MIT), vendored in `vendor/`.
