import heapq

import geopandas as gpd
import osmnx as ox
from sqlalchemy import create_engine

from metro_reach.streets import load_streets, read_stations


def reachable(graph, source, cutoff):
    finished = {}
    to_visit = [(0, source)]
    while to_visit:
        distance, place = heapq.heappop(to_visit)
        if place in finished:
            continue
        elif distance > cutoff:
            break
        finished[place] = distance
        for neighbour, streets in graph[place].items():
            metres = min(s["length"] for s in streets.values())
            counter = distance + metres
            heapq.heappush(to_visit, (counter, neighbour))
    return finished


def walking_area(graph, places):
    small_graph = graph.subgraph(places)
    lines = ox.graph_to_gdfs(small_graph, nodes=False)
    thick = lines.buffer(50)
    return thick.union_all()


if __name__ == "__main__":
    engine = create_engine("postgresql+psycopg://postgres:dev@localhost:5432/metro")
    stations = read_stations(engine)
    streets = load_streets(stations)

    rows = []
    for station in stations.itertuples():
        start = ox.distance.nearest_nodes(streets, station.geom.x, station.geom.y)
        for minutes in [5, 10, 15]:
            metres = minutes * 80
            places = reachable(streets, start, metres)
            area = walking_area(streets, places)
            rows.append({"station_id": station.station_id, "minutes": minutes, "geom": area})
        print(station.name, "done")

    table = gpd.GeoDataFrame(rows, geometry="geom", crs="EPSG:32634")
    table.to_postgis("isochrones", engine, schema="marts", if_exists="replace", index=False)
    print(len(table), "rows saved")