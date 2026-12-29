from pathlib import Path

import geopandas as gpd
import osmnx as ox
from sqlalchemy import create_engine

STREETS_FILE = Path("data/raw/osm/walk.graphml")


def read_stations(engine):
    return gpd.read_postgis("SELECT station_id, name, geom FROM marts.stations", engine, geom_col="geom")


def load_streets(stations):
    if not STREETS_FILE.exists():
        area = stations.buffer(3000).union_all()
        area = gpd.GeoSeries([area], crs=stations.crs).to_crs("EPSG:4326").iloc[0]
        graph = ox.graph_from_polygon(area, network_type="walk")
        STREETS_FILE.parent.mkdir(parents=True, exist_ok=True)
        ox.save_graphml(graph, STREETS_FILE)
    return ox.project_graph(ox.load_graphml(STREETS_FILE), to_crs="EPSG:32634")


if __name__ == "__main__":
    engine = create_engine("postgresql+psycopg://postgres:dev@localhost:5432/metro")
    stations = read_stations(engine)
    streets = load_streets(stations)
    print(len(stations), "stations")
    print(len(streets.nodes), "crossings,", len(streets.edges), "streets")