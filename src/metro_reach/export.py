"""Turn the marts tables into the static files the map reads.

uv run python -m metro_reach.export              real results -> web/data/
uv run python -m metro_reach.export --stand-in   circles, invented numbers -> web/stand-in/
uv run python -m metro_reach.export --check      only check web/data/
"""

import json
import sys
from pathlib import Path

from sqlalchemy import create_engine, text

DATA = Path("web/data")
STAND_IN = Path("web/stand-in")
MINUTES = [5, 10, 15]
SOFIA = (23.0, 42.4, 23.8, 43.0)  # west, south, east, north
MAX_BYTES = 5_000_000

# Outlines are simplified by up to 10 m while still in metres (32634),
# then turned into degrees (4326), which is what web maps expect.
SHAPE = "ST_AsGeoJSON(ST_Transform(ST_SimplifyPreserveTopology({}, 10), 4326), 5)"

ISOCHRONES = "SELECT station_id, minutes, geom FROM marts.isochrones"
CIRCLES = """
    SELECT station_id, minutes, ST_Buffer(geom, minutes * 80) AS geom
    FROM marts.stations, unnest(ARRAY[5, 10, 15]) AS minutes
"""


def query(engine, sql):
    with engine.connect() as conn:
        return [dict(row) for row in conn.execute(text(sql)).mappings()]


def feature(shape, properties):
    return {"type": "Feature", "geometry": json.loads(shape), "properties": properties}


def stations(engine):
    service = {}
    for row in query(engine, "SELECT * FROM marts.station_service ORDER BY line, headsign, hour"):
        directions = service.setdefault(row["station_id"], {})
        key = (row["line"], row["headsign"])
        directions.setdefault(key, {})[str(row["hour"])] = row["trains"]

    rows = query(engine, f"""
        SELECT station_id, name, lines, {SHAPE.format('geom')} AS shape
        FROM marts.dim_station ORDER BY station_id
    """)
    return [
        feature(row["shape"], {
            "station_id": row["station_id"],
            "name": row["name"],
            "lines": row["lines"],
            "service": [
                {"line": line, "headsign": headsign, "trains": trains}
                for (line, headsign), trains in service.get(row["station_id"], {}).items()
            ],
        })
        for row in rows
    ]


def isochrones(engine, areas):
    """One shape per station and number of minutes."""
    rows = query(engine, f"""
        SELECT station_id, minutes, {SHAPE.format('geom')} AS shape
        FROM ({areas}) a ORDER BY station_id, minutes
    """)
    return [
        feature(row["shape"], {"station_id": row["station_id"], "minutes": row["minutes"]})
        for row in rows
    ]


def reach(engine, areas):
    """All stations merged: one shape per number of minutes, so overlaps are drawn once."""
    rows = query(engine, f"""
        SELECT minutes, {SHAPE.format('ST_Union(geom)')} AS shape
        FROM ({areas}) a GROUP BY minutes ORDER BY minutes
    """)
    return [feature(row["shape"], {"minutes": row["minutes"]}) for row in rows]


def coverage(engine):
    rows = query(engine, """
        SELECT minutes, residents_covered, pct
        FROM marts.coverage WHERE scope = 'city' ORDER BY minutes
    """)
    return [
        {
            "minutes": row["minutes"],
            "residents_covered": round(row["residents_covered"]),
            "pct": round(float(row["pct"]), 1),
        }
        for row in rows
    ]


def export(engine, folder, stand_in=False):
    if stand_in:
        areas = CIRCLES
        figures = [
            {"minutes": m, "residents_covered": 0, "pct": 0.0} for m in MINUTES
        ]
    else:
        areas = ISOCHRONES
        figures = coverage(engine)

    weekday = query(engine, "SELECT service_date FROM staging.stg_representative_weekday")
    layers = {
        "stations": stations(engine),
        "isochrones": isochrones(engine, areas),
        "reach": reach(engine, areas),
    }
    files = {
        f"{name}.geojson": {"type": "FeatureCollection", "features": features}
        for name, features in layers.items()
    }
    files["summary.json"] = {
        "stand_in": stand_in,
        "weekday": weekday[0]["service_date"].isoformat(),
        "coverage": figures,
    }

    folder.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        body = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
        (folder / name).write_text(body, encoding="utf-8", newline="\n")


def points(coordinates):
    """Every [lon, lat] pair, however deeply the shape is nested."""
    if isinstance(coordinates[0], (int, float)):
        yield coordinates
    else:
        for part in coordinates:
            yield from points(part)


def check(folder, min_stations=40):
    """Return a list of problems. An empty list means the files may go live."""
    names = ["stations.geojson", "isochrones.geojson", "reach.geojson", "summary.json"]
    missing = [name for name in names if not (folder / name).exists()]
    if missing:
        return [f"missing file: {name}" for name in missing]

    files = {name: json.loads((folder / name).read_text(encoding="utf-8")) for name in names}
    summary = files.pop("summary.json")
    problems = []

    west, south, east, north = SOFIA
    for name, content in files.items():
        for item in content["features"]:
            if not all(
                west < lon < east and south < lat < north
                for lon, lat in points(item["geometry"]["coordinates"])
            ):
                problems.append(f"{name}: coordinates outside Sofia, or [lat, lon] swapped")
                break

    ids = [f["properties"]["station_id"] for f in files["stations.geojson"]["features"]]
    if len(ids) < min_stations or len(set(ids)) != len(ids):
        problems.append(f"stations: expected at least {min_stations}, each once, got {len(ids)}")

    found = sorted(
        (f["properties"]["station_id"], f["properties"]["minutes"])
        for f in files["isochrones.geojson"]["features"]
    )
    if found != sorted((station, minutes) for station in ids for minutes in MINUTES):
        problems.append("isochrones: every station needs exactly one 5, 10 and 15 minute area")

    if [f["properties"]["minutes"] for f in files["reach.geojson"]["features"]] != MINUTES:
        problems.append("reach: expected one shape each for 5, 10 and 15 minutes")

    if summary["stand_in"]:
        problems.append("summary: this is stand-in data")
    if [row["minutes"] for row in summary["coverage"]] != MINUTES:
        problems.append("coverage: expected rows for 5, 10 and 15 minutes")
    shares = [row["pct"] for row in summary["coverage"]]
    if not (all(0 < pct <= 100 for pct in shares) and shares == sorted(set(shares))):
        problems.append(f"coverage: shares must grow with walking time, up to 100: {shares}")

    size = sum((folder / name).stat().st_size for name in names)
    if size > MAX_BYTES:
        problems.append(f"files are {size:,} bytes, the limit is {MAX_BYTES:,}")
    return problems


def main(arguments):
    if "--check" not in arguments:
        engine = create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro")
        if "--stand-in" in arguments:
            export(engine, STAND_IN, stand_in=True)
            print(f"Stand-in files written to {STAND_IN}. Open the page with ?stand-in")
            return
        export(engine, DATA)

    problems = check(DATA)
    if problems:
        sys.exit("Not ready to publish:\n- " + "\n- ".join(problems))
    print(f"{DATA} is ready to publish")


if __name__ == "__main__":
    main(sys.argv[1:])
