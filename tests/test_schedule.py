from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

def test_metro_routes(run_sql):
    rows = run_sql("metro_routes.sql")
    lines = {row[0] for row in rows}
    assert lines == {"L1", "L2"}

def test_stations_per_line(run_sql):
    rows = run_sql("stations_per_line.sql")
    assert dict(rows) == {"L1": 2, "L2": 2}

def test_transfer_stations(run_sql):
    rows = run_sql("transfer_stations.sql")
    assert [row[0] for row in rows] == ["S2"]

def test_representative_weekday(run_sql):
    rows = run_sql("representative_weekday.sql")
    assert rows == [("20270104",)]

def test_trains_per_hour(run_sql):
    rows = run_sql("trains_per_hour.sql")
    assert sorted(rows) == [
        ("L1", "S1_A", "Alpha", "08", 1),
        ("L1", "S1_A", "Beta", "08", 3),
        ("L1", "S2_A", "Alpha", "08", 1),
        ("L1", "S2_A", "Beta", "08", 3),
        ("L2", "S2_B", "Gamma", "08", 1),
        ("L2", "S2_B", "Gamma", "24", 1),
        ("L2", "S3_A", "Gamma", "08", 1),
        ("L2", "S3_A", "Gamma", "24", 1),
    ]



def test_one_row_per_station(run_sql):
    rows = run_sql("stations.sql")
    assert sorted(row[:2] for row in rows) == [
        ("S1", "Alpha"),
        ("S2", "Beta"),
        ("S3", "Gamma"),
    ]



def test_distance_in_metres(run_sql):
    run_sql("stations.sql")
    engine = create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro_test")
    query = Path("sql/stations.sql").read_text(encoding="utf-8").strip().rstrip(";")

    def distance(a, b):
        sql = f"""
            WITH stations AS ({query})
            SELECT ST_Distance(x.geom, y.geom)
            FROM stations x, stations y
            WHERE x.station_id = '{a}' AND y.station_id = '{b}'
        """
        with engine.connect() as conn:
            return conn.execute(text(sql)).scalar()

    assert distance("S1", "S2") == pytest.approx(1111, abs=5)
    assert distance("S1", "S3") == pytest.approx(819, abs=5)