import geopandas as gpd
import numpy as np
import pytest
import rasterio
from rasterio.transform import from_origin
from shapely.geometry import box

from metro_reach.coverage import coverage_table, covered_residents, load_cells


@pytest.fixture
def cells():
    # three 100 m squares side by side, with 50, 80 and 30 residents
    return gpd.GeoDataFrame(
        {"residents": [50.0, 80.0, 30.0]},
        geometry=[box(0, 0, 100, 100), box(100, 0, 200, 100), box(200, 0, 300, 100)],
        crs="EPSG:32634",
    )


def test_one_full_and_one_half_cell(cells):
    area = box(0, 0, 150, 100)
    assert covered_residents(cells, area) == pytest.approx(90)


def test_nothing_covered(cells):
    assert covered_residents(cells, box(1000, 1000, 1100, 1100)) == pytest.approx(0)


def test_never_more_than_everyone(cells):
    area = box(-500, -500, 900, 900)
    assert covered_residents(cells, area) == pytest.approx(160)


def test_table_counts_people_near_two_stations_once(cells):
    # The city is the first two squares: 130 residents.
    # At 5 minutes both stations reach the first square. At 10, one goes past the border.
    city = box(0, 0, 200, 100)
    areas = gpd.GeoDataFrame(
        {"station_id": ["A", "B", "A", "B"], "minutes": [5, 5, 10, 10]},
        geometry=[box(0, 0, 100, 100), box(0, 0, 100, 100), box(0, 0, 100, 100), box(0, 0, 300, 100)],
        crs="EPSG:32634",
    )
    table = coverage_table(cells, city, areas)
    assert table["scope"].tolist() == ["city", "city"]
    assert table["minutes"].tolist() == [5, 10]
    assert table["residents_covered"].tolist() == pytest.approx([50, 130])
    assert table["pct"].tolist() == pytest.approx([100 * 50 / 130, 100])


def test_load_cells_skips_nodata_and_keeps_places(tmp_path):
    # Four squares: 10 residents top left, 20 bottom right, the other two are "nodata".
    file = tmp_path / "grid.tif"
    grid = np.array([[10, -99999], [-99999, 20]], dtype="float32")
    with rasterio.open(
        file, "w", driver="GTiff", height=2, width=2, count=1, dtype="float32",
        crs="EPSG:32634", transform=from_origin(0, 200, 100, 100), nodata=-99999,
    ) as target:
        target.write(grid, 1)

    cells = load_cells(file, box(0, 0, 200, 200))

    assert covered_residents(cells, box(0, 100, 100, 200)) == pytest.approx(10)
    assert covered_residents(cells, box(100, 0, 200, 100)) == pytest.approx(20)
    assert covered_residents(cells, box(0, 0, 200, 200)) == pytest.approx(30)
