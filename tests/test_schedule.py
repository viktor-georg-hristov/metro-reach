def test_metro_routes(run_sql):
    rows = run_sql("metro_routes.sql")
    lines = {row[0] for row in rows}
    assert lines == {"L1", "L2"}

def test_stations_per_line(run_sql):
    rows = run_sql("stations_per_line.sql")
    assert dict(rows) == {"L1": 2, "L2": 2}