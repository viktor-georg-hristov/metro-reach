# Tasks: Metro Reach (ship 2 Jan 2027)

Each slice ends with something working. **Test first:** write these failing tests before the code.
**Done:** it works, tests pass, it's committed. **Know:** I can answer without notes.
A slice is finished only when all three are true. Status changes go in `log.md`.

**Timebox rule:** if a slice runs past 2× its estimate, cut per-line coverage first. Playwright tests and the what-if tool are already dropped (22 Dec). Never cut tests on core logic.

| Day | Slices |
|---|---|
| Mon 21 Dec | S1, S1b |
| Tue 22 Dec | S2, S3 |
| Wed 23 Dec | S4, S5 |
| Thu 24 Dec | S6, S7 |
| Fri 25 Dec | S8, S9 |
| Sat 26 Dec | Catch-up (freed by dropping S10) |
| Sun 27 Dec | S11: ship |

## Data in
- [x] **S0 Setup.** Repo, .gitignore, Docker + PostGIS compose
- [x] **S1 Raw data in + grid check** (2 h)
  - Download the GTFS feed and load the core tables; download a 100 m population grid tile covering Sofia (GHS-POP or WorldPop) and note resolution, year and licence in `spec.md`
  - Test first: none (exploration slice)
  - Done: a query lists the metro routes (`route_type = 1`); the grid opens in QGIS over Sofia
  - Know: Which table links routes to stop_times? Why do stops include platforms? Why is a 1 km grid too coarse?
- [x] **S1b Test harness** (1.5 h)
  - uv project, pytest, test database, mini fixture feed, GitHub Actions running tests on every push
  - Test first: one trivial test that connects to the test DB
  - Done: `uv run pytest` green locally and in CI
  - Know: Why a separate test database? Why a hand-made fixture feed?
- [x] **S2 Schedule facts in SQL** (2.5 h)
  - Pick the representative weekday from calendar_dates (the feed has no calendar file): the earliest date with the most common number of metro trips; stations per line, transfer stations, trains per hour by destination
  - Test first: on the mini fixture feed, the chosen day's service_ids and each query's result match answers worked out by hand
  - Done: queries in `sql/`, tests green
  - Know: How does the query pick a normal weekday without a calendar file? What happens to the counts when a join matches several dates? Why split trains per hour by destination?
- [x] **S3 Proper loader** (2.5 h)
  - `uv run python -m metro_reach.ingest`: dated raw copy, timeouts and retries, IDs as strings, parse_time for times in seconds, idempotent
  - Test first: `parse_time('25:10:00') == 90600`; IDs keep leading zeros; loading twice gives identical row counts; a recorded download replays without network
  - Done: tests green; ingest runs end to end on the real feed
  - Know: Why keep raw files? What makes a load idempotent?

## Geography
- [ ] **S4 Stations in PostGIS** (1.5 h)
  - One point per station, GiST index, transformed to 32634
  - Test first: distance between two fixture points matches a hand-computed value in metres (within tolerance); platforms collapse to one station
  - Done: tests green; one real distance checked on a map
  - Know: Why are distances in EPSG:4326 not in metres?
- [ ] **S5 Isochrones** (3 h)
  - OSMnx walking graph cropped to about 3 km around the stations; multi-source Dijkstra; 5/10/15-min polygons stored
  - Test first: on a 6-node hand-made graph, the reachable set within the cutoff is exactly the expected one; the 10-min area contains the 5-min area
  - Done: tests green; one station's 10-min isochrone compared with an 800 m circle in QGIS
  - Know: Why is a network isochrone smaller than a buffer? What does Dijkstra need? Why crop the graph?
- [ ] **S6 Coverage** (2 h)
  - Load the 100 m grid; area-weighted coverage city-wide (per line: cut 1st)
  - Test first: one half-covered and one fully covered fixture cell → expected residents; coverage never above 100%
  - Done: tests green; headline number "X% of residents within 10 min"
  - Know: What is area weighting and what error does it introduce?
- [ ] **S7 dbt** (2.5 h)
  - Staging models, dim_station, fct_departures, station_service, marts
  - Test first: dbt data tests (unique, not_null, relationships, accepted_values) and one dbt unit test on a mart
  - Done: `dbt build` green locally and in CI; one test broken on purpose and fixed
  - Know: What is the grain of fct_departures? What does `ref()` do?

## Product
- [ ] **S8 Static export** (1.5 h)
  - Marts → simplified GeoJSON/JSON files in `web/data/`
  - Test first: every file parses; coordinates are [lon, lat] inside Sofia's bounding box; station count matches dim_station
  - Done: tests green; total export size under about 5 MB
  - Know: Why precompute and serve files instead of querying per request?
- [ ] **S9 Map UI** (3 h)
  - MapLibre: stations, isochrone layer, minutes slider, station panel, headline coverage, loading and error states
  - Test first: none automated (Playwright dropped); check by hand that the page loads and the slider changes the layer
  - Done: works locally from the static files. **Start applying from here.**
  - Know: Why [lon, lat]? How does the map load a GeoJSON source?
- [ ] **S11 Ship** (3 h)
  - CI deploy gate; site on GitHub Pages; README case study (result first, assumptions, limits, future features); demo GIF
  - Test first: deploy jobs only run after all checks pass
  - Done: public URL in the README, CI badge green
  - Know: Explain the whole project in 2 minutes: question, data, method, result, limits

## Future features (only after S11)
- [ ] What-if tool (was S10)
- [ ] Playwright browser tests
- [ ] Docker packaging of the app
- [ ] Per-line coverage, if it was cut
- [ ] One comparison city via per-city config
- [ ] Door-to-door travel time (r5py)
- [ ] Live vehicles from GTFS-Realtime
