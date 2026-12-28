import zipfile
from io import BytesIO

import pytest
import requests

from metro_reach import ingest
from metro_reach.ingest import download, parse_time


def test_parse_time():
    assert parse_time("00:01:00") == 60
    assert parse_time("08:30:00") == 30600
    assert parse_time("25:10:00") == 90600


def fake_answer(status, content=b""):
    response = requests.Response()
    response.status_code = status
    response._content = content
    return response


def small_zip():
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as feed:
        feed.writestr("stops.txt", "stop_id\n0012\n")
    return buffer.getvalue()


def test_download_retries_then_saves(monkeypatch, tmp_path):
    answers = [fake_answer(500), fake_answer(200, small_zip())]
    monkeypatch.setattr(ingest.requests, "get", lambda url, timeout: answers.pop(0))
    monkeypatch.setattr(ingest.time, "sleep", lambda seconds: None)

    folder = download("http://fake", tmp_path)

    assert (folder / "stops.txt").read_text().split() == ["stop_id", "0012"]


def test_download_gives_up_on_errors(monkeypatch, tmp_path):
    monkeypatch.setattr(ingest.requests, "get", lambda url, timeout: fake_answer(500))
    monkeypatch.setattr(ingest.time, "sleep", lambda seconds: None)

    with pytest.raises(requests.HTTPError):
        download("http://fake", tmp_path)

    assert list(tmp_path.iterdir()) == []