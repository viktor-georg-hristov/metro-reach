import os
import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest
from sqlalchemy import create_engine, text

from metro_reach.stations import build_stations

ROOT = Path(__file__).parent.parent
MINI_FEED = ROOT / "tests" / "fixtures" / "mini_feed"


@pytest.fixture(scope="session")
def run_sql():
    engine = create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro_test")

    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS raw"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))

    for file in MINI_FEED.glob("*.txt"):
        df = pd.read_csv(file, dtype=str)
        df.to_sql(file.stem, con=engine, schema="raw", if_exists="replace", index=False)

    def run(filename):
        query = (ROOT / "sql" / filename).read_text(encoding="utf-8")
        with engine.connect() as conn:
            return [tuple(row) for row in conn.execute(text(query))]

    return run


@pytest.fixture(scope="session")
def marts(run_sql):
    """The mini feed taken through the whole pipeline, with circles as walking areas."""
    engine = create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro_test")
    build_stations(engine)
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS marts.isochrones, marts.coverage"))
        conn.execute(text("""
            CREATE TABLE marts.isochrones AS
            SELECT station_id, minutes, ST_Buffer(geom, minutes * 80) AS geom
            FROM marts.stations, unnest(ARRAY[5, 10, 15]) AS minutes
        """))
        conn.execute(text("""
            CREATE TABLE marts.coverage AS
            SELECT * FROM (VALUES ('city', 5, 100.0, 10.0), ('city', 10, 300.4, 30.04),
                                  ('city', 15, 500.0, 50.0))
                AS c (scope, minutes, residents_covered, pct)
        """))

    result = subprocess.run(
        [sys.executable, "-m", "dbt.cli.main", "build", "--project-dir", "dbt", "--profiles-dir", "dbt"],
        cwd=ROOT,
        env={**os.environ, "METRO_DB": "metro_test", "PYTHONUTF8": "1"},
        capture_output=True,
        encoding="utf-8",
    )
    assert result.returncode == 0, result.stdout
    return engine
