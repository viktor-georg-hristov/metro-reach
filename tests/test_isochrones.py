import networkx as nx
import pytest
from shapely.geometry import Point

from metro_reach.isochrones import reachable, walking_area


@pytest.fixture
def town():
    # station -400- a -300- b -200- c       shortcut: station -1000- b
    #    station -800- d                    e is not connected to anything
    g = nx.MultiDiGraph()
    g.add_node("e")
    for u, v, metres in [
        ("station", "a", 400),
        ("a", "b", 300),
        ("b", "c", 200),
        ("station", "b", 1000),
        ("station", "d", 800),
    ]:
        g.add_edge(u, v, length=metres)
        g.add_edge(v, u, length=metres)
    return g


def test_five_minutes(town):
    assert set(reachable(town, "station", 400)) == {"station", "a"}


def test_ten_minutes_uses_shortest_path_and_includes_the_limit(town):
    assert set(reachable(town, "station", 800)) == {"station", "a", "b", "d"}


def test_fifteen_minutes(town):
    assert set(reachable(town, "station", 1200)) == {"station", "a", "b", "c", "d"}


def test_distances_are_the_shortest(town):
    assert reachable(town, "station", 1200)["b"] == 700


def test_ten_minutes_contains_five(town):
    assert set(reachable(town, "station", 400)) <= set(reachable(town, "station", 800))




def test_walking_area_follows_reachable_streets():
    # a -100- b -900- c, all on one straight line
    g = nx.MultiDiGraph(crs="EPSG:32634")
    for name, x in [("a", 0), ("b", 100), ("c", 1000)]:
        g.add_node(name, x=x, y=0)
    for u, v, metres in [("a", "b", 100), ("b", "c", 900)]:
        g.add_edge(u, v, length=metres)
        g.add_edge(v, u, length=metres)

    area = walking_area(g, {"a": 0, "b": 100})

    assert area.contains(Point(50, 40))
    assert not area.contains(Point(50, 60))
    assert not area.contains(Point(500, 0))
