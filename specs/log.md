# Log: Metro Reach

One row per status change. Claude writes the row when a slice is finished, blocked or dropped.
Status: `done` · `in progress` · `blocked` · `dropped`. Note: one line, only what matters later.

| Date | Slice | Status | Note |
|---|---|---|---|
| 2026-12-20 | S0 Setup | done | Docker needed `wsl --install`; Git push fixed by removing an old GitHub login; repo made public |
| 2026-12-22 | S10 What-if API | dropped | MVP scope: what-if tool, Playwright and Docker packaging moved to future features; local PostGIS container stays |
| 2026-12-23 | S1b Test harness | done | Smart App Control blocks pytest.exe: use `uv run python -m pytest`. Mini feed: Beta is the transfer station, L1 average headway 15 min |
- Population: WorldPop R2025A v1, Bulgaria, year 2026, about 100 m grid, CC BY 4.0, DOI 10.5258/SOTON/WP00839. Modelled estimate, not a census count. Why 2026: ...