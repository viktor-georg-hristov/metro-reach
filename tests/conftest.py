from pathlib import Path

import pandas as pd
import pytest
from sqlalchemy import create_engine, text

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