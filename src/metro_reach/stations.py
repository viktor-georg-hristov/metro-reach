from pathlib import Path

from sqlalchemy import create_engine, text


def build_stations(engine):
    query = Path("sql/stations.sql").read_text(encoding="utf-8").strip().rstrip(";")
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS marts"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        conn.execute(text("DROP TABLE IF EXISTS marts.stations"))
        conn.execute(text(f"CREATE TABLE marts.stations AS {query}"))
        conn.execute(text("CREATE INDEX ON marts.stations USING GIST (geom)"))


if __name__ == "__main__":
    build_stations(create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro"))