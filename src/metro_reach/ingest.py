import pandas as pd
import time
import zipfile
from datetime import date
from io import BytesIO
from pathlib import Path
from sqlalchemy import create_engine, text
import requests

FEED_URL = "https://gtfs.sofiatraffic.bg/api/v1/static"


def download(url, root, attempts=3):
    for attempt in range(1, attempts + 1):
        try:
            response = requests.get(url, timeout=30)
            response.raise_for_status()
            break
        except requests.RequestException:
            if attempt == attempts:
                raise
            time.sleep(5)

    folder = Path(root) / date.today().isoformat()
    with zipfile.ZipFile(BytesIO(response.content)) as feed:
        feed.extractall(folder)
    return folder

def parse_time(time):
    time = time.split(':')
    hours, minutes, seconds = time 
    h_sec = int(hours) * 3600
    m_sec = int(minutes) * 60
    total_seconds = h_sec + m_sec + int(seconds)
    return total_seconds


tables = ['agency', 'calendar_dates','routes', 'stop_times', 'stops', 'trips']

def load(folder, engine, tables):
    for table in tables:
        df = pd.read_csv(folder / f"{table}.txt", dtype=str)
        df.to_sql(table, con=engine, if_exists='replace', index=False, schema='raw', method='multi', chunksize=1000)
        print(table, len(df))


if __name__ == "__main__":
    engine = create_engine("postgresql+pg8000://postgres:dev@localhost:5432/metro")
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS raw"))
    folder = download(FEED_URL, "data/raw/gtfs_sofia")
    load(folder, engine, tables)