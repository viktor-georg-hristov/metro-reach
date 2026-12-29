# Spec: Metro Reach

## Problem
Metro maps show where stations are, not who they serve. Circles around stations overstate reach; real walking reach depends on the street network and where people live.

## Goal
A live web app that answers, with real data:
1. What share of Sofia's residents can walk to a metro station within 5, 10 and 15 minutes?
2. Where are the biggest gaps?

Portfolio goal: a finished, deployed product I can explain line by line in an interview.
**Ship date: 2 Jan 2027.**

## Result (29 Dec 2026)
| Walk | Residents | Share |
|---|---|---|
| 5 min | 117,006 | 8.9% |
| 10 min | 356,863 | 27.0% |
| 15 min | 533,976 | 40.4% |

With 800 m circles instead of streets, the 10-minute share would be 36.8%.

## Users and stories
- **Resident:** "I click my location and see whether I'm within a 10-minute walk of the metro."
- **Curious citizen / journalist:** "I see the city-wide coverage figure and which areas are left out."
- **Recruiter / interviewer:** "I open the live link and README and understand the result, method and limits in 60 seconds."

## Requirements
| # | Requirement | Accepted when | Cut order |
|---|---|---|---|
| R1 | Map of all metro stations | Every station from the official GTFS feed appears once (platforms grouped) | Never |
| R2 | Walking isochrones 5/10/15 min | Computed on the OSM walking network, not circles; selectable with a slider | Never |
| R3 | Coverage figures | City-wide % of residents within each band, from a 100 m population grid | City-wide: never. **Per-line: cut 1st** |
| R4 | Station panel | Click a station → name, lines, trains per hour on a weekday | Never |
| R6 | Trustworthy pipeline | Re-running ingest gives identical tables; tests and data tests pass | Never |
| R7 | Shipped | Public URL, CI green, README case study with result first, demo GIF | Never |

The what-if tool (was R5) and Playwright tests were dropped from the MVP on 22 Dec 2026. See Future features.

## Non-goals
Other cities, door-to-door transit routing, live vehicle positions, mobile app, user accounts.
Stretch only after all requirements ship: one comparison city, transit travel time, GTFS-Realtime.

## Future features (listed in the README, not built for the MVP)
- What-if tool: drop a hypothetical station and see how many more residents it reaches
- Playwright browser tests
- Docker packaging of the app (the local PostGIS container is a development tool only)

## Assumptions (stated in the README)
- Walking speed 80 m/min (about 4.8 km/h), the same for everyone
- OSM walking network is complete enough for Sofia
- Population spread evenly within each 100 m cell (area weighting)
- "Sofia" is the whole municipality (Столична община), border from OpenStreetMap relation 7276261
- A walk starts at one point per station, not at each entrance, so the figures are probably a little low
- A walking area is the streets between reachable crossings, widened by 50 m on each side
- Schedule = one representative weekday from the GTFS feed

## Data
- Official Sofia GTFS static feed: https://gtfs.sofiatraffic.bg/api/v1/static
- OpenStreetMap walking network via OSMnx, cropped to the area around the metro
- Population: WorldPop R2025A v1, Bulgaria, 2026, 100 m grid (constrained, residents per cell). Licence CC BY 4.0, DOI 10.5258/SOTON/WP00839. A modelled estimate, not a count. Its total for the municipality is 1,320,485, against 1,303,813 from NSI (31 Dec 2025). The year 2026 matches the timetable. A 1 km grid is too coarse for a roughly 800 m walking radius.
