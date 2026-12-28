# Log: Metro Reach

One row per status change. Claude writes the row when a slice is finished, blocked or dropped.
Status: `done` · `in progress` · `blocked` · `dropped`. Note: one line, only what matters later.

| Date | Slice | Status | Note |
|---|---|---|---|
| 2026-12-20 | S0 Setup | done | Docker needed `wsl --install`; Git push fixed by removing an old GitHub login; repo made public |
| 2026-12-22 | S10 What-if API | dropped | MVP scope: what-if tool, Playwright and Docker packaging moved to future features; local PostGIS container stays |
| 2026-12-23 | S1b Test harness | done | Smart App Control blocks pytest.exe: use `uv run python -m pytest`. Mini feed: Beta is the transfer station, L1 average headway 15 min |
| 2026-12-27 | S1 Raw data in + grid check | done | Feed has no calendar.txt, only calendar_dates. Population: WorldPop 2026, 100 m, checked over Sofia in QGIS (in Ubuntu, as Smart App Control blocks it on Windows) |
| 2026-12-27 | S2 Schedule facts in SQL | done | Both directions share one stop_id and direction_id is empty, so trains per hour is split by trip_headsign. Headway dropped: not in spec.md, the app measures walking access |
| 2026-12-28 | S3 Proper loader | done | One command downloads and loads the feed in about 10 min. Two runs gave identical counts (stop_times 1,003,229). Raw times stay text; parse_time is ready but not used yet, decide in S7 |
| 2026-12-28 | S4 Stations in PostGIS | done | 50 stations, one point each in EPSG:32634, saved in marts.stations with a GiST index. Obelya to Joliot-Curie: 9,840 m in the query, 9.85 km on Google Maps |
