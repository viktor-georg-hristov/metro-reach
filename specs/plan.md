# Plan: Metro Reach

## Architecture
```
GTFS zip ──┐
OSM walk ──┼─► ingest (Python) ─► Postgres/PostGIS: raw → staging (dbt) → marts (dbt)
Pop grid ──┘                                │
                  isochrones + coverage (Python, precomputed) ─► marts
                                                │
                    export ─► static GeoJSON/JSON ─► GitHub Pages (MapLibre UI)
```
- PostGIS is the **build-time** database (local and CI). It is not deployed.
- The live site is **static**: precomputed layers served as files. Cheap, fast and reliable.
- There is no API or server in the MVP.
- The walking graph covers only the area within about 3 km of any station, so isochrones compute quickly.

## Stack and why
| Choice | Why |
|---|---|
| uv | Fast installs, lock file pins versions; avoids Windows geo-library pain |
| PostgreSQL + PostGIS | Spatial SQL and indexes; runs from the existing local container, no further Docker work |
| Python, pandas, GeoPandas | Ingestion and geo processing; asked for by every target role |
| OSMnx + NetworkX | Real walking network; multi-source Dijkstra for isochrones |
| dbt | Tested, versioned transformations (staging → marts) |
| MapLibre GL JS (plain JS) | Open-source web maps; minimal JavaScript |
| GitHub Pages | Free static hosting, nothing to keep running |
| pytest, dbt tests, GitHub Actions | Test-first development and a CI gate before deploy |

## Key technical decisions
- Store geometry as EPSG:4326; measure in **EPSG:32634 (UTM 34N)**, in metres
- GTFS times → **seconds after midnight** (times can exceed 24:00)
- Metro = `route_type = 1`; stations grouped by `parent_station`
- Schedule facts use **one representative weekday**, chosen from `calendar` + `calendar_dates`
- Raw files kept dated and untouched; loads idempotent; IDs read as strings
- Exported GeoJSON is always [lon, lat]; geometries simplified before export

## Testing (TDD)
Per slice: write the failing test → simplest code that passes → refactor. No new core logic without a test first.

| Layer | Tool | What it proves |
|---|---|---|
| Unit | pytest | Time parsing, distances, Dijkstra cutoff, area weighting, coverage maths |
| SQL | pytest + mini fixture GTFS feed | Saved queries give hand-checked answers on a tiny known feed |
| Data | dbt tests (+ dbt unit tests) | Keys unique, no nulls, relationships hold, values allowed |
| Integration | pytest + test Postgres | Loader is idempotent; export files are valid |

Rules:
- Tests never touch the network: downloads recorded once and replayed
- Separate test database, small fixtures, never the real full feed
- Floats compared with `pytest.approx`
- **Deploy gate:** CI runs ruff → pytest (coverage ≥ 70% on core logic in `src/metro_reach/`, including a full `dbt build` on the mini feed) → check of the exported files. Deploys run only if all pass.

## Repo structure
```
metro-reach/
├── src/metro_reach/    # ingest, stations, isochrones, coverage, export
├── sql/                # S2 queries and the stations query
├── dbt/                # models/staging, models/marts, tests
├── web/                # index.html, map.js, data/ (exported on my PC and committed: the real feed is too big for CI)
├── tests/              # unit/, integration/, fixtures/mini_feed/
├── specs/              # spec.md, plan.md, tasks.md, log.md
├── data/               # gitignored: raw/, staging/
├── pyproject.toml, uv.lock
├── docker-compose.yml
└── README.md
```

## Data model (marts)
- `dim_station`: station_id, name, lines, geom
- `stations`: station_id, name, geom (built by Python, feeds `dim_station`)
- `fct_departures`: one scheduled metro departure per trip and station on the representative weekday, without the trip's last stop
- `station_service`: station_id, line, headsign, hour, trains (split by direction)
- `isochrones`: station_id, minutes (5/10/15), geom
- `coverage`: scope (city, or line if not cut), minutes, residents_covered, pct
