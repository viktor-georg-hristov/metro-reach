# Metro Reach: resources

## Primary sources (read these, not summaries)
- **GTFS Schedule reference:** https://gtfs.org/documentation/schedule/reference/
- GTFS "Base" features overview (gentle start): https://gtfs.org/getting-started/features/base/
- GTFS example feed: https://gtfs.org/schedule/example-feed
- **PostGIS workshop** ("Introduction to PostGIS"): postgis.net, workshops
- **OSMnx examples** (official notebooks; #13 is isochrones): https://github.com/gboeing/osmnx-examples
- *Geographic Data Science with Python* (Rey, Arribas-Bel, Wolf): free online book
- *Python for Data Analysis* (Wes McKinney): free online
- CS50 SQL lectures (alongside module 1)

## Similar open-source projects (read for structure and method, don't copy)
- **IDEO, Frequency is Freedom:** walking + transit isochrones, Chicago, osmnx; clean `src/` structure. https://github.com/ideo/frequency-is-freedom
- **UrbanAccess (UDST):** GTFS + OSM pedestrian network accessibility, including headway-based wait time. AGPL licence; last pushed 2023. Read the method, don't copy code. https://github.com/UDST/urbanaccess
- **r5py:** multimodal travel-time matrices (walk + transit); needs Java. For the door-to-door stretch goal.
- **isolines:** street-network isochrone polygons; see its boundary-smoothing example. https://github.com/mlichter2/isolines
- **Pavlin's Sofia transit map:** write-up on the same official feed and its data quirks (invalid coordinates, negative speeds, times over 24 h). https://www.pavlinbg.com/posts/sofia-map
- Dimitar5555/sofiatraffic-gtfs: older community Sofia GTFS feed; history only, use the official feed for data.

## Data
- Sofia GTFS static: https://gtfs.sofiatraffic.bg/api/v1/static
- Feed listing with validation report: https://mobilitydatabase.org/feeds/gtfs/mdb-2848
