import json

import pytest

from metro_reach.export import check, export


@pytest.fixture
def folder(marts, tmp_path):
    export(marts, tmp_path)
    return tmp_path


def read(folder, name):
    return json.loads((folder / name).read_text(encoding="utf-8"))


def change(folder, name, edit):
    content = read(folder, name)
    edit(content)
    (folder / name).write_text(json.dumps(content), encoding="utf-8")


def test_good_export_has_no_problems(folder):
    assert check(folder, min_stations=3) == []


def test_station_properties(folder):
    beta = read(folder, "stations.geojson")["features"][1]
    assert beta["geometry"]["coordinates"] == pytest.approx([23.32, 42.71], abs=1e-4)
    assert beta["properties"] == {
        "station_id": "S2",
        "name": "Beta",
        "lines": ["L1", "L2"],
        "service": [
            {"line": "L1", "headsign": "Alpha", "trains": {"8": 1}},
            {"line": "L2", "headsign": "Gamma", "trains": {"8": 1, "24": 1}},
        ],
    }


def test_summary(folder):
    summary = read(folder, "summary.json")
    assert summary["weekday"] == "2027-01-04"
    assert summary["coverage"][1] == {"minutes": 10, "residents_covered": 300, "pct": 30.0}


def test_stand_in_data_is_refused(marts, tmp_path):
    export(marts, tmp_path, stand_in=True)
    assert "summary: this is stand-in data" in check(tmp_path, min_stations=3)


def test_mini_feed_is_refused_as_real_data(folder):
    assert "expected at least 40" in check(folder)[0]


def test_missing_file_is_refused(folder):
    (folder / "reach.geojson").unlink()
    assert check(folder, min_stations=3) == ["missing file: reach.geojson"]


def test_swapped_coordinates_are_refused(folder):
    def swap(content):
        content["features"][0]["geometry"]["coordinates"].reverse()

    change(folder, "stations.geojson", swap)
    assert "swapped" in check(folder, min_stations=3)[0]


def test_missing_area_is_refused(folder):
    change(folder, "isochrones.geojson", lambda content: content["features"].pop())
    assert "every station" in check(folder, min_stations=3)[0]


def test_impossible_coverage_is_refused(folder):
    def too_high(content):
        content["coverage"][2]["pct"] = 120

    change(folder, "summary.json", too_high)
    assert "shares must grow" in check(folder, min_stations=3)[0]
