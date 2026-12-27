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