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