# Metro Reach

[![tests](https://github.com/viktor-georg-hristov/metro-reach/actions/workflows/tests.yml/badge.svg)](https://github.com/viktor-georg-hristov/metro-reach/actions/workflows/tests.yml)

**27% of Sofia's residents, about 357,000 people, live within a 10-minute walk of a metro station.**

| Walk | Residents | Share |
|---|---|---|
| 5 minutes | 117,000 | 8.9% |
| 10 minutes | 357,000 | 27.0% |
| 15 minutes | 534,000 | 40.4% |

About six in ten residents live more than a 15-minute walk from every station.

**Live map:** https://viktor-georg-hristov.github.io/metro-reach/
Move the slider, click a station to see its trains, or click any place to check it.

## Why not just draw circles?
An 800 m circle around each station would say 36.8%, about 130,000 people too many. People walk on streets, around rivers, railways and blocks. Metro Reach follows the street network, then counts the residents inside the area you can really reach.

## How it works
```mermaid
flowchart LR
    GTFS[Sofia timetable, GTFS] --> RAW[(PostGIS: raw)]
    RAW --> ST[Stations]
    OSM[OpenStreetMap streets] --> ISO[Walking areas 5/10/15 min]
    ST --> ISO
    POP[WorldPop 100 m grid] --> COV[Residents covered]
    ISO --> COV
    RAW --> DBT[dbt: lines, trains per hour]
    ST --> DBT
    ISO --> EXP[Export: GeoJSON and JSON]
    COV --> EXP
    DBT --> EXP
    EXP --> MAP[Static map on GitHub Pages]
```
1. **Stations:** 50 metro stations from the official timetable feed, one point each.
2. **Walking areas:** Dijkstra's algorithm finds every crossing within 400, 800 and 1,200 m of a station along the streets. The streets between them, widened by 50 m on each side, are the walking area.
3. **Residents:** the areas are merged, so nobody is counted twice, and laid over a 100 m population grid. A square that is half inside counts for half its residents.
4. **Map:** the results are saved as files. The live site is static, so there is no server to keep running.

## Assumptions and limits
- "Sofia" is the whole municipality (Столична община), including villages far from the metro. For the built-up city alone, the share would be higher.
- Everyone walks 80 m a minute (about 4.8 km/h). Hills, stairs and traffic lights are not counted.
- A walk starts at one point per station, not at each entrance. This probably makes the figures a little low.
- The walking network is only as complete as OpenStreetMap.
- Residents are spread evenly inside each 100 m square. WorldPop is a modelled estimate, not a count. Its total for the municipality is 1,320,485, which is 1.3% above the official figure of 1,303,813 (NSI, 31 December 2025).
- Trains per hour come from one normal weekday, 1 December 2026: the earliest date with the most common number of metro trips.

## Run it
You need Docker, [uv](https://docs.astral.sh/uv/) and the WorldPop file `bgr_pop_2026_CN_100m_R2025A_v1.tif` (DOI [10.5258/SOTON/WP00839](https://doi.org/10.5258/SOTON/WP00839)) in `data/raw/population/`.
```
docker compose up -d
uv sync
uv run python -m metro_reach.ingest
uv run python -m metro_reach.stations
uv run python -m metro_reach.isochrones
uv run python -m metro_reach.coverage
uv run python -m dbt.cli.main build --project-dir dbt --profiles-dir dbt
uv run python -m metro_reach.export
uv run python -m http.server 8000 -d web
```
The tests use a second database:
```
docker compose exec db createdb -U postgres metro_test
uv run python -m pytest
```

## Checks before every deploy
Lint, unit and SQL tests, a full dbt build on a small hand-made feed, and a check of the exported files (station count, coordinates, coverage figures, size). The site is only published if all of them pass.

## Data
- Timetable: [Sofia public transport GTFS](https://gtfs.sofiatraffic.bg/api/v1/static)
- Streets and city border: © OpenStreetMap contributors, ODbL
- Population: WorldPop R2025A, CC BY 4.0
- Background map: OpenFreeMap, © OpenMapTiles

## Later
- What-if tool: drop a new station and see how many more residents it reaches
- Coverage per line
- Browser tests with Playwright
- Docker packaging of the app
