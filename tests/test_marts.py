from sqlalchemy import text


def rows(engine, sql):
    with engine.connect() as conn:
        return [tuple(row) for row in conn.execute(text(sql))]


def test_dim_station(marts):
    assert rows(marts, "SELECT station_id, name, lines FROM marts.dim_station ORDER BY 1") == [
        ("S1", "Alpha", ["L1"]),
        ("S2", "Beta", ["L1", "L2"]),
        ("S3", "Gamma", ["L2"]),
    ]


def test_station_service(marts):
    # Nothing leaves Gamma: both L2 trains end there.
    assert rows(marts, "SELECT * FROM marts.station_service ORDER BY 1, 2, 3, 4") == [
        ("S1", "L1", "Beta", 8, 3),
        ("S2", "L1", "Alpha", 8, 1),
        ("S2", "L2", "Gamma", 8, 1),
        ("S2", "L2", "Gamma", 24, 1),
    ]
