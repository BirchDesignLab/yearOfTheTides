# Computed tides vs NOAA, 2027

Written by `scripts/tides/sweep.mjs`. Every station with constants in `app/data/harmonics.json` (fetched 2026-11-23), computed hourly over 2027 in UTC with the code the site runs, against NOAA CO-OPS hourly predictions for the same hours (MLLW, feet, fetched 2026-11-30). Difference = computed minus NOAA. Both are predictions; neither is a measurement.

1255 stations compared.

## Distribution

| | Median | 90th pct | 99th pct | Max |
|---|---:|---:|---:|---:|
| Mean abs diff, ft | 0.003 | 0.007 | 0.010 | 0.012 |
| Worst diff, ft | 0.008 | 0.012 | 0.016 | 0.046 |
| Worst / range | 0.1% | 0.4% | 0.9% | 2.6% |

Worst hourly difference over 0.1 ft: 0; over 0.25 ft: 0; over 0.5 ft: 0; over 1 ft: 0.
Worst over 5% of the station's range: 0; over 10%: 0.

## Worst 25 by worst hourly difference

| Station | Id | State | Range ft | Constituents | Mean ft | Bias ft | Worst ft | Worst / range | When (UTC) |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| Port Lavaca | 8773259 | TX | 2.569 | 20 | 0.011 | -0.002 | 0.046 | 1.8% | 2027-02-02T23Z |
| Mekoryuk, Mekoryuk River Ent., Nunivak Island | 9466217 | AK | 10.523 | 23 | 0.012 | 0.008 | 0.044 | 0.4% | 2027-04-10T09Z |
| Clear Lake | 8770933 | TX | 2.700 | 22 | 0.011 | 0.007 | 0.044 | 1.6% | 2027-10-05T04Z |
| MONTEREY, MONTEREY BAY | 9413450 | CA | 8.575 | 24 | 0.011 | 0.002 | 0.042 | 0.5% | 2027-08-27T09Z |
| Seadrift | 8773037 | TX | 1.427 | 11 | 0.009 | 0.003 | 0.037 | 2.6% | 2027-07-18T01Z |
| Point Lockwood, Woewodski Island | 9451263 | AK | 21.957 | 25 | 0.009 | 0.004 | 0.035 | 0.2% | 2027-08-12T22Z |
| Hyannis Port | 8447605 | MA | 5.223 | 24 | 0.009 | 0.001 | 0.035 | 0.7% | 2027-02-21T10Z |
| Lindeman Cove | 9450625 | AK | 23.565 | 27 | 0.011 | 0.011 | 0.019 | 0.1% | 2027-05-28T07Z |
| ANCHORAGE, Knik Arm | 9455920 | AK | 37.308 | 120 | 0.004 | 0.000 | 0.017 | 0.1% | 2027-08-10T08Z |
| Bradfield Canal, Ernest Sound | 9451012 | AK | 24.066 | 24 | 0.010 | -0.010 | 0.016 | 0.1% | 2027-04-22T15Z |
| Hoonah, Port Fredrick | 9452438 | AK | 21.569 | 25 | 0.010 | -0.010 | 0.016 | 0.1% | 2027-06-16T10Z |
| Joseph Harbor | 8766941 | LA | 4.228 | 26 | 0.010 | -0.010 | 0.016 | 0.4% | 2027-01-12T13Z |
| CHARLESTON (Customhouse Wharf) | 8665530 | SC | 8.314 | 34 | 0.010 | 0.010 | 0.016 | 0.2% | 2027-12-02T12Z |
| Priest Point | 9447717 | WA | 16.689 | 28 | 0.008 | 0.008 | 0.016 | 0.1% | 2027-04-04T13Z |
| Swinomish Channel ent., Padilla Bay | 9448682 | WA | 13.508 | 33 | 0.009 | -0.009 | 0.016 | 0.1% | 2027-10-14T13Z |
| Village Point, Lummi Island | 9449161 | WA | 14.441 | 27 | 0.010 | 0.010 | 0.016 | 0.1% | 2027-05-23T08Z |
| Hidden Inter Entrance, Pearse Inlet | 9450192 | AK | 23.394 | 26 | 0.009 | 0.009 | 0.015 | 0.1% | 2027-10-11T23Z |
| Pelican Harbor, Lisianski Inlet, AK | 9452611 | AK | 15.444 | 25 | 0.009 | 0.009 | 0.015 | 0.1% | 2027-04-30T09Z |
| VINEYARD HAVEN, VINEYARD HVN HBR | 8448157 | MA | 2.923 | 25 | 0.010 | -0.010 | 0.015 | 0.5% | 2027-07-23T14Z |
| Harlem River, Randalls Island | 8518643 | NY | 6.960 | 27 | 0.010 | 0.010 | 0.015 | 0.2% | 2027-06-21T00Z |
| Kingsmill | 8638424 | VA | 3.668 | 27 | 0.009 | -0.009 | 0.015 | 0.4% | 2027-09-04T05Z |
| Akutan, Akutan Island | 9462694 | AK | 6.434 | 24 | 0.009 | -0.009 | 0.014 | 0.2% | 2027-12-11T12Z |
| Nelson Island, Tooksook Bay | 9466298 | AK | 12.643 | 25 | 0.010 | -0.010 | 0.014 | 0.1% | 2027-01-24T18Z |
| Platinum | 9465396 | AK | 12.141 | 24 | 0.008 | -0.008 | 0.014 | 0.1% | 2027-03-03T13Z |
| Port Alexander, Baranof Island | 9451054 | AK | 16.743 | 31 | 0.008 | -0.008 | 0.014 | 0.1% | 2027-03-03T00Z |

## Worst 10 relative to range

| Station | Id | State | Range ft | Worst ft | Worst / range |
|---|---|---|---:|---:|---:|
| Seadrift | 8773037 | TX | 1.427 | 0.037 | 2.6% |
| Umuruk Basin | 9469146 | AK | 0.370 | 0.009 | 2.5% |
| Shoalwater Flats, Espiritu Santo Bay | 8773896 | TX | 0.440 | 0.010 | 2.3% |
| Port Lavaca | 8773259 | TX | 2.569 | 0.046 | 1.8% |
| Oriental, Neuse River | 8655133 | NC | 0.690 | 0.012 | 1.8% |
| Clear Lake | 8770933 | TX | 2.700 | 0.044 | 1.6% |
| Copano Bay | 8774513 | TX | 0.628 | 0.010 | 1.6% |
| Peter's Ditch | 8653951 | NC | 0.619 | 0.009 | 1.5% |
| Roanoke Marshes Light, Croatan Sound | 8652547 | NC | 0.786 | 0.009 | 1.1% |
| Bayside, Copano Bay | 8774652 | TX | 0.653 | 0.007 | 1.1% |

## By region

| Region | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| Atlantic | 466 | 0.008 | 0.1% | 0 | 0 | 0 |
| Gulf | 280 | 0.008 | 0.2% | 0 | 0 | 0 |
| Caribbean | 59 | 0.007 | 0.4% | 0 | 0 | 0 |
| Pacific coast | 150 | 0.008 | 0.1% | 0 | 0 | 0 |
| Alaska | 260 | 0.008 | 0.1% | 0 | 0 | 0 |
| Pacific islands | 15 | 0.009 | 0.3% | 0 | 0 | 0 |
| Outside the US | 25 | 0.005 | 0.2% | 0 | 0 | 0 |

## By tide range

| Range | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| under 2 ft | 138 | 0.007 | 0.5% | 0 | 0 | 0 |
| 2 to 5 ft | 436 | 0.008 | 0.2% | 0 | 0 | 0 |
| 5 to 10 ft | 313 | 0.008 | 0.1% | 0 | 0 | 0 |
| 10 to 20 ft | 277 | 0.008 | 0.1% | 0 | 0 | 0 |
| 20 ft and over | 91 | 0.009 | 0.0% | 0 | 0 | 0 |

## By number of constituents

| Constituents | Stations | Median worst ft | Median worst / range | Worst > 0.25 ft | Worst > 0.5 ft | Worst > 1 ft |
|---|---:|---:|---:|---:|---:|---:|
| 37 or fewer | 1254 | 0.008 | 0.1% | 0 | 0 | 0 |
| over 60 | 1 | 0.017 | 0.1% | 0 | 0 | 0 |
