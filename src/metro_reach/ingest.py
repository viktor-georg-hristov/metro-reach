import time
import zipfile
from datetime import date
from io import BytesIO
from pathlib import Path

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