import * as maplibregl from "./vendor/maplibre/maplibre-gl.mjs";

const BASEMAP = "https://tiles.openfreemap.org/styles/positron";
const SOFIA = [23.33, 42.69]; // [lon, lat]
const folder = new URLSearchParams(location.search).has("stand-in") ? "stand-in" : "data";

const byId = (id) => document.getElementById(id);
const style = getComputedStyle(document.documentElement);
const css = (name) => style.getPropertyValue(name).trim();

let data; // the four exported files
let selected = null; // the clicked station

// ---------- loading ----------

async function read(name) {
  const response = await fetch(`${folder}/${name}`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.json();
}

async function readAll() {
  const [summary, stations, isochrones, reach] = await Promise.all(
    ["summary.json", "stations.geojson", "isochrones.geojson", "reach.geojson"].map(read),
  );
  return { summary, stations, isochrones, reach };
}

function showError(message) {
  byId("headline").textContent = message;
  byId("headline").classList.add("error");
}

// ---------- which area is a point in? ----------

// Ray casting: draw a line from the point to the east and count how many edges
// of the ring it crosses. An odd number means the point is inside.
function insideRing([lon, lat], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [lonA, latA] = ring[i];
    const [lonB, latB] = ring[j];
    const crosses =
      latA > lat !== latB > lat &&
      lon < ((lonB - lonA) * (lat - latA)) / (latB - latA) + lonA;
    if (crosses) inside = !inside;
  }
  return inside;
}

// A polygon is an outer ring followed by its holes.
function insideArea(point, geometry) {
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(
    ([outer, ...holes]) =>
      insideRing(point, outer) && !holes.some((hole) => insideRing(point, hole)),
  );
}

function checkPlace(point) {
  const areas = data.isochrones.features.filter((area) => insideArea(point, area.geometry));
  if (areas.length === 0) {
    return "This place is more than a 15-minute walk from every metro station.";
  }
  const minutes = Math.min(...areas.map((area) => area.properties.minutes));
  const names = areas
    .filter((area) => area.properties.minutes === minutes)
    .map((area) => findStation(area.properties.station_id).name);
  return `This place is within a ${minutes}-minute walk of ${names.join(" and ")}.`;
}

// ---------- the side panel ----------

function findStation(id) {
  return data.stations.features.find((s) => s.properties.station_id === id).properties;
}

function showMinutes(map) {
  const minutes = Number(byId("minutes").value);
  const row = data.summary.coverage.find((c) => c.minutes === minutes);
  const residents = row.residents_covered.toLocaleString("en");
  byId("minutes-label").textContent = `${minutes} minutes`;
  byId("headline").classList.remove("error");
  byId("headline").textContent =
    `${row.pct}% of Sofia's residents (${residents}) live within a ${minutes}-minute walk of the metro.`;

  map.setFilter("reach", ["==", ["get", "minutes"], minutes]);
  map.setFilter("selected-area", [
    "all",
    ["==", ["get", "minutes"], minutes],
    ["==", ["get", "station_id"], selected ? selected.station_id : ""],
  ]);
}

function showTrains() {
  const hour = byId("hour").value;
  const rows = selected.service
    .filter((direction) => direction.trains[hour])
    .map(({ line, headsign, trains }) => {
      const row = document.createElement("tr");
      for (const value of [line, headsign, trains[hour]]) {
        row.insertCell().textContent = value;
      }
      return row;
    });
  byId("trains").replaceChildren(...rows);
}

function showStation() {
  byId("station").hidden = false;
  byId("station-name").textContent = selected.name;
  byId("station-lines").textContent = selected.lines.join(", ");

  // Timetable hours pass 24 after midnight: hour 24 is 00:00 the next day.
  const hours = [...new Set(selected.service.flatMap((d) => Object.keys(d.trains).map(Number)))];
  hours.sort((a, b) => a - b);
  const clock = (hour) => `${String(hour % 24).padStart(2, "0")}:00`;
  const previous = byId("hour").value || "8";
  byId("hour").replaceChildren(
    ...hours.map((hour) => new Option(`${clock(hour)} to ${clock(hour + 1)}`, hour)),
  );
  if (hours.includes(Number(previous))) byId("hour").value = previous;
  showTrains();
}

// ---------- the map ----------

function addLayers(map) {
  for (const name of ["reach", "isochrones", "stations"]) {
    map.addSource(name, { type: "geojson", data: data[name] });
  }
  map.addLayer({
    id: "reach",
    type: "fill",
    source: "reach",
    paint: {
      "fill-color": css("--map-reach"),
      "fill-opacity": Number(css("--map-reach-opacity")),
    },
  });
  map.addLayer({
    id: "selected-area",
    type: "line",
    source: "isochrones",
    paint: { "line-color": css("--map-selected"), "line-width": 2 },
  });
  map.addLayer({
    id: "stations",
    type: "circle",
    source: "stations",
    paint: {
      "circle-color": css("--map-station"),
      "circle-radius": Number(css("--map-station-size")),
      "circle-stroke-color": css("--map-station-outline"),
      "circle-stroke-width": 1.5,
    },
  });
}

function connectControls(map) {
  const marker = new maplibregl.Marker({ color: css("--map-selected") });

  byId("minutes").disabled = false;
  byId("minutes").addEventListener("input", () => showMinutes(map));
  byId("hour").addEventListener("change", showTrains);

  map.on("click", (event) => {
    const [station] = map.queryRenderedFeatures(event.point, { layers: ["stations"] });
    if (station) {
      selected = findStation(station.properties.station_id);
      showStation();
      showMinutes(map);
    } else {
      const { lng, lat } = event.lngLat;
      marker.setLngLat([lng, lat]).addTo(map);
      byId("place").textContent = checkPlace([lng, lat]);
    }
  });
  map.on("mouseenter", "stations", () => (map.getCanvas().style.cursor = "pointer"));
  map.on("mouseleave", "stations", () => (map.getCanvas().style.cursor = ""));
}

async function start() {
  try {
    data = await readAll();
  } catch (error) {
    console.error(error);
    showError("The map data could not be loaded. Please reload the page.");
    return;
  }
  byId("stand-in").hidden = !data.summary.stand_in;
  byId("weekday").textContent = `, ${data.summary.weekday}`;

  try {
    const map = new maplibregl.Map({ container: "map", style: BASEMAP, center: SOFIA, zoom: 11 });
    map.addControl(new maplibregl.NavigationControl());

    let ready = false;
    map.on("load", () => {
      ready = true;
      addLayers(map);
      connectControls(map);
      showMinutes(map);
    });
    map.on("error", (event) => {
      console.error(event.error);
      if (!ready) showError("The background map could not be loaded. Please reload the page.");
    });
  } catch (error) {
    console.error(error);
    showError("This browser cannot show the map (it needs WebGL2).");
  }
}

start();
