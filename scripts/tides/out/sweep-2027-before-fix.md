# Computed tides vs NOAA, 2027, before the fix for #3

Kept as a record: this is the sweep of the code as it was before `computeHourly` held node factors for the year and took NOAA's conventions for M1 and some compound tides (issue #3). The current results are in `sweep-2027.md`.

Written by `scripts/tides/sweep.mjs`. Every station with constants in `app/data/harmonics.json` (fetched 2026-11-23), computed hourly over 2027 in UTC with the code the site runs, against NOAA CO-OPS hourly predictions for the same hours (MLLW, feet, fetched 2026-11-30). Difference = computed minus NOAA. Both are predictions; neither is a measurement.

1255 stations compared.

## Distribution

| | Median | 90th pct | 99th pct | Max |
|---|---:|---:|---:|---:|
| Mean abs diff, ft | 0.03 | 0.09 | 0.14 | 0.36 |
| Worst diff, ft | 0.09 | 0.27 | 0.36 | 1.51 |
| Worst / range | 1.6% | 2.6% | 3.6% | 6.5% |

Worst hourly difference over 0.1 ft: 556; over 0.25 ft: 146; over 0.5 ft: 1; over 1 ft: 1.
Worst over 5% of the station's range: 1; over 10%: 0.

## Worst 25 by worst hourly difference

| Station | Id | State | Range ft | Constituents | Mean ft | Bias ft | Worst ft | Worst / range | When (UTC) |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| ANCHORAGE, Knik Arm | 9455920 | AK | 37.31 | 120 | 0.36 | 0.00 | 1.51 | 4.0% | 2027-01-14T16Z |
| Quinhagak (Kwinak), Kanektok River | 9465831 | AK | 16.59 | 32 | 0.14 | 0.00 | 0.48 | 2.9% | 2027-01-12T19Z |
| Goose Creek, Knik Arm, Cook Inlet | 9455963 | AK | 41.41 | 29 | 0.14 | 0.00 | 0.47 | 1.1% | 2027-01-24T17Z |
| Point Possession | 9455866 | AK | 35.45 | 25 | 0.14 | -0.01 | 0.44 | 1.2% | 2027-01-25T16Z |
| Fire Island | 9455912 | AK | 36.63 | 27 | 0.13 | -0.01 | 0.43 | 1.2% | 2027-01-24T16Z |
| Port MacKenzie | 9455934 | AK | 38.53 | 25 | 0.13 | 0.00 | 0.41 | 1.1% | 2027-01-25T17Z |
| Hut Point, Behm Canal | 9450695 | AK | 23.70 | 33 | 0.11 | 0.01 | 0.38 | 1.6% | 2027-01-25T10Z |
| Carter Bay, Kuskokwim Bay | 9465601 | AK | 15.04 | 32 | 0.11 | 0.00 | 0.38 | 2.5% | 2027-01-13T19Z |
| Protection Point | 9465056 | AK | 23.33 | 25 | 0.16 | 0.00 | 0.37 | 1.6% | 2027-01-25T08Z |
| Nushagak Bay (Clarks Point) | 9465261 | AK | 26.09 | 25 | 0.15 | 0.00 | 0.37 | 1.4% | 2027-01-25T08Z |
| Cape Kasilof | 9455711 | AK | 30.50 | 27 | 0.12 | 0.00 | 0.37 | 1.2% | 2027-01-24T13Z |
| Snag Point | 9465374 | AK | 25.27 | 25 | 0.14 | 0.00 | 0.36 | 1.4% | 2027-01-25T09Z |
| Chinulna Point, Cook Inlet | 9455735 | AK | 30.31 | 27 | 0.12 | -0.00 | 0.36 | 1.2% | 2027-01-24T13Z |
| Kalgin Island (north end),  Cook Inlet | 9455732 | AK | 28.32 | 26 | 0.12 | -0.00 | 0.36 | 1.3% | 2027-01-24T13Z |
| NIKISKI | 9455760 | AK | 29.54 | 34 | 0.10 | -0.00 | 0.36 | 1.2% | 2027-01-09T19Z |
| Tacoma, Commencement Bay, Sitcum Waterway | 9446484 | WA | 17.27 | 34 | 0.13 | -0.00 | 0.35 | 2.0% | 2027-01-11T19Z |
| North Foreland | 9455869 | AK | 28.70 | 27 | 0.11 | -0.00 | 0.35 | 1.2% | 2027-01-25T16Z |
| Ninilchik | 9455653 | AK | 28.95 | 27 | 0.11 | -0.01 | 0.35 | 1.2% | 2027-01-24T13Z |
| Union | 9445478 | WA | 18.00 | 28 | 0.15 | -0.00 | 0.34 | 1.9% | 2027-01-25T12Z |
| Greenbank, Whidbey Island | 9447883 | WA | 17.61 | 28 | 0.14 | -0.00 | 0.34 | 1.9% | 2027-01-25T13Z |
| Quilcene, Quilcene Bay, Dabob Bay | 9445272 | WA | 16.93 | 27 | 0.15 | 0.00 | 0.34 | 2.0% | 2027-01-24T12Z |
| Homer, Coal Point, Kachemak Bay | 9455558 | AK | 27.91 | 27 | 0.11 | -0.00 | 0.34 | 1.2% | 2027-01-24T12Z |
| Bear Cove, Kachemak Bay | 9455595 | AK | 27.99 | 25 | 0.11 | 0.00 | 0.34 | 1.2% | 2027-01-24T12Z |
| Kasitsna Bay, Kachemak Bay | 9455517 | AK | 27.25 | 25 | 0.11 | -0.00 | 0.34 | 1.2% | 2027-01-24T12Z |
| Everett | 9447659 | WA | 16.69 | 28 | 0.14 | -0.00 | 0.34 | 2.0% | 2027-01-25T13Z |

## Worst 10 relative to range

| Station | Id | State | Range ft | Worst ft | Worst / range |
|---|---|---|---:|---:|---:|
| Shoalwater Flats, Espiritu Santo Bay | 8773896 | TX | 0.44 | 0.03 | 6.5% |
| Barroom Bay | 8773808 | TX | 0.53 | 0.03 | 5.0% |
| Bethel | 9466477 | AK | 6.08 | 0.29 | 4.7% |
| Golden Meadow, Plaisance Canal | 8762184 | LA | 0.83 | 0.04 | 4.5% |
| Copano Bay | 8774513 | TX | 0.63 | 0.03 | 4.5% |
| Stouts Pass at Six Mile Lake | 8764025 | LA | 1.08 | 0.05 | 4.3% |
| ANCHORAGE, Knik Arm | 9455920 | AK | 37.31 | 1.51 | 4.0% |
| Blue Angels Park | 8729941 | FL | 1.26 | 0.05 | 4.0% |
| Portland, Nueces Bay | 8775131 | TX | 1.21 | 0.05 | 3.9% |
| Mays Landing, Great Egg Harbor River | 8534468 | NJ | 5.24 | 0.19 | 3.7% |

## By region

| Region | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| Atlantic | 466 | 0.07 | 1.2% | 3 | 0 | 0 |
| Gulf | 280 | 0.07 | 2.1% | 0 | 0 | 0 |
| Caribbean | 59 | 0.04 | 2.5% | 0 | 0 | 0 |
| Pacific coast | 150 | 0.17 | 1.8% | 30 | 0 | 0 |
| Alaska | 260 | 0.24 | 1.4% | 113 | 1 | 1 |
| Pacific islands | 15 | 0.07 | 2.0% | 0 | 0 | 0 |
| Outside the US | 25 | 0.06 | 1.1% | 0 | 0 | 0 |

## By tide range

| Range | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| under 2 ft | 138 | 0.03 | 2.3% | 0 | 0 | 0 |
| 2 to 5 ft | 436 | 0.06 | 1.9% | 0 | 0 | 0 |
| 5 to 10 ft | 313 | 0.11 | 1.5% | 2 | 0 | 0 |
| 10 to 20 ft | 277 | 0.20 | 1.4% | 57 | 0 | 0 |
| 20 ft and over | 91 | 0.29 | 1.3% | 87 | 1 | 1 |

## By number of constituents

| Constituents | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| 37 or fewer | 1254 | 0.09 | 1.6% | 145 | 0 | 0 |
| over 60 | 1 | 1.51 | 4.0% | 1 | 1 | 1 |
