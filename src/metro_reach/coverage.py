"""Count the residents inside the walking areas: the headline of the app.

uv run python -m metro_reach.coverage
"""

from pathlib import Path

import geopandas as gpd
import numpy as np
import osmnx as ox
import pandas as pd
import rasterio
from rasterio.mask import mask
from shapely import box, covers, intersects, prepare
from sqlalchemy import create_engine

GRID_FILE = Path("data/raw/population/bgr_pop_2026_CN_100m_R2025A_v1.tif")
BOUNDARY_FILE = Path("data/raw/osm/sofia.geojson")
SOFIA = "R7276261"  # Sofia municipality (Столична община) on openstreetmap.org/relation/7276261
METRES = "EPSG:32634"


def covered_residents(cells, area):
    """Residents inside the area. A square that is half inside counts for half its residents."""
    prepare(area)  # makes the many comparisons with the same area much faster
    inside = covers(area, cells.geometry)
    on_the_edge = cells[intersects(area, cells.geometry) & ~inside]
    share_inside = on_the_edge.intersection(area).area / on_the_edge.area
    return cells["residents"][inside].sum() + (on_the_edge["residents"] * share_inside).sum()


def coverage_table(cells, city, areas):
    """One row per walking time. `areas` has one row per station and walking time."""
    everyone = covered_residents(cells, city)
    rows = []
    for minutes, stations in areas.groupby("minutes"):
        # Merge the stations first, so someone near two of them counts once.
        area = stations.union_all().intersection(city)
        residents = covered_residents(cells, area)
        rows.append(("city", minutes, residents, 100 * residents / everyone))
    return pd.DataFrame(rows, columns=["scope", "minutes", "residents_covered", "pct"])


def load_city():
    """The Sofia municipality border from OpenStreetMap, downloaded once."""
    if not BOUNDARY_FILE.exists():
        BOUNDARY_FILE.parent.mkdir(parents=True, exist_ok=True)
        ox.geocode_to_gdf(SOFIA, by_osmid=True)[["display_name", "geometry"]].to_file(BOUNDARY_FILE)
    return gpd.read_file(BOUNDARY_FILE).to_crs(METRES).geometry.iloc[0]


def load_cells(grid_file, city):
    """The grid squares that touch the city, as shapes with a number of residents."""
    with rasterio.open(grid_file) as grid:
        crs = grid.crs
        outline = gpd.GeoSeries([city], crs=METRES).to_crs(crs)
        # filled=False hides the "nodata" squares, so their special value is never added up.
        # all_touched=True keeps squares that are only partly inside the city.
        residents, corner = mask(grid, outline, crop=True, all_touched=True, filled=False, indexes=1)

    rows, columns = np.nonzero(residents.filled(0) > 0)
    west, north = corner @ (columns, rows)
    east, south = corner @ (columns + 1, rows + 1)
    return gpd.GeoDataFrame(
        {"residents": residents.data[rows, columns].astype(float)},
        geometry=box(west, south, east, north),
        crs=crs,
    ).to_crs(METRES)


if __name__ == "__main__":
    engine = create_engine("postgresql+psycopg://postgres:dev@localhost:5432/metro")
    areas = gpd.read_postgis(
        "SELECT station_id, minutes, geom FROM marts.isochrones", engine, geom_col="geom"
    )
    city = load_city()
    cells = load_cells(GRID_FILE, city)
    print(f"Residents in the grid: {covered_residents(cells, city):,.0f}")

    table = coverage_table(cells, city, areas)
    table.to_sql("coverage", engine, schema="marts", if_exists="replace", index=False)
    print(table.round(1).to_string(index=False))
