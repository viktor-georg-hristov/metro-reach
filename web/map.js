import * as maplibregl from "./vendor/maplibre/maplibre-gl.mjs";
import {
  coverageText, distanceText, howOften, nearestStation, outline, walkMinutes,
} from "./logic.mjs";
import { playOpening } from "./opening/opening.mjs";
import { words } from "./words.mjs";

const BASEMAP = "https://tiles.openfreemap.org/styles/fiord";
const folder = new URLSearchParams(location.search).has("stand-in") ? "stand-in" : "data";

const byId = (id) => document.getElementById(id);
const style = getComputedStyle(document.documentElement);
const css = (name) => style.getPropertyValue(name).trim();
const empty = { type: "FeatureCollection", features: [] };

let data; // the exported files
let map;
let language = "bg";
let minutes = 10;
let answer = null; // null, { station } or { place: [lon, lat] }: one answer at a time
let pin;

// ---------- loading ----------

async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function readAll() {
  const [summary, stations, reach, names, lines] = await Promise.all([
    read(`${folder}/summary.json`),
    read(`${folder}/stations.geojson`),
    read(`${folder}/reach.geojson`),
    read("data/names.json"),
    read("data/lines.geojson"),
  ]);
  return { summary, stations, reach, names, lines };
}

function showError(key) {
  byId("answer").classList.add("error");
  document.querySelector("h1").textContent = words[language][key];
}

// ---------- words ----------

const stationName = (station) =>
  data.names.stations[station.properties.station_id]?.[language] ?? station.properties.name;
const headsign = (name) => data.names.headsigns[name]?.[language] ?? name;

// Fill in every word again. Called at the start and when the language changes.
function showWords() {
  const word = words[language];
  document.documentElement.lang = language; // also picks the Bulgarian letter shapes
  document.title = word.title;
  for (const element of document.querySelectorAll("[data-word]")) {
    element.textContent = word[element.dataset.word];
  }
  for (const element of document.querySelectorAll("[data-label]")) {
    element.setAttribute("aria-label", word[element.dataset.label]);
  }
  byId("language").textContent = word.other;
  byId("language").setAttribute("aria-label", word.switch);
  if (!data) return;

  const options = data.stations.features
    .map((station) => [stationName(station), station])
    .sort(([a], [b]) => a.localeCompare(b, language))
    .map(([name, { properties }]) =>
      new Option(`${name} (${properties.lines.join(", ")})`, properties.station_id));
  byId("find").replaceChildren(new Option(word.find, ""), ...options);
  showMinutes();
  showAnswer();
}

// ---------- the 5, 10 and 15 buttons ----------

function showMinutes() {
  const word = words[language];
  const row = data.summary.coverage.find((c) => c.minutes === minutes);
  const { percent, people } = coverageText(row, language);
  byId("percent").textContent = percent;
  byId("people").textContent = word.people(people);
  byId("legend-near").textContent = word.near(minutes);
  for (const button of byId("minutes").children) {
    button.setAttribute("aria-pressed", Number(button.value) === minutes);
  }
  if (!map?.getLayer("reach")) return;
  map.setFilter("reach", ["==", ["get", "minutes"], minutes]);
  map.setFilter("reach-edge", ["==", ["get", "minutes"], minutes]);
}

// ---------- the answer card ----------

function showAnswer() {
  byId("start").hidden = answer !== null;
  byId("result").hidden = answer === null;
  byId("trains").hidden = !answer?.station;
  byId("result-text").hidden = !answer?.place;
  byId("find").value = answer?.station?.properties.station_id ?? "";
  if (answer?.place) showPlace();
  if (answer?.station) showStation();
  drawAnswer();
}

function showPlace() {
  const word = words[language];
  const walk = walkMinutes(answer.place, data.reach.features);
  const { station, metres } = nearestStation(answer.place, data.stations.features);
  byId("result-title").textContent = walk ? word.within(walk) : word.beyond;
  byId("result-text").textContent = word.nearest(stationName(station), distanceText(metres, language));
}

function showStation() {
  const word = words[language];
  const { service } = answer.station.properties;
  byId("result-title").textContent = stationName(answer.station);
  const [year, month, day] = data.summary.weekday.split("-").map(Number);
  byId("timetable").textContent = word.timetable(`${day}.${String(month).padStart(2, "0")}.${year}`);

  // Timetable hours pass 24 after midnight: hour 24 is 00:00 the next day.
  const hours = [...new Set(service.flatMap((d) => Object.keys(d.trains).map(Number)))];
  hours.sort((a, b) => a - b);
  const clock = (hour) => `${hour % 24}:00`;
  const previous = Number(byId("hour").value || 8);
  byId("hour").replaceChildren(
    ...hours.map((hour) => new Option(word.hours(clock(hour), clock(hour + 1)), hour)),
  );
  byId("hour").value = hours.includes(previous) ? previous : hours[0];
  showTrains();
}

function showTrains() {
  const word = words[language];
  const hour = Number(byId("hour").value);
  const rows = answer.station.properties.service
    .filter((direction) => direction.trains[hour])
    .map((direction) => {
      const row = document.createElement("li");
      const line = document.createElement("b");
      line.className = line.textContent = direction.line;
      const towards = document.createElement("span");
      towards.textContent = word.towards(headsign(direction.headsign));
      const often = howOften(direction.trains[hour], hour);
      const count = document.createElement("strong");
      count.textContent = often.minutes ? word.every(often.minutes) : word.trains(often.trains);
      row.append(line, towards, count);
      return row;
    });
  byId("directions").replaceChildren(...rows);
}

// ---------- the map ----------

// Fiord is a ready-made dark map. This paints it in our colours and keeps only useful names.
function paintCity() {
  const colours = {
    "--map-land": ["background", "road_area_pier", "road_pier"],
    "--map-town": ["landuse_residential", "building", "aeroway-area"],
    "--map-green": ["landcover_wood", "park", "park_outline"],
    "--map-water": ["water", "waterway"],
    "--map-street": [
      "highway_path", "highway_minor", "highway_major_casing", "highway_motorway_casing",
      "tunnel_motorway_casing", "aeroway-taxiway", "aeroway-runway-casing", "railway_dashline",
    ],
    "--map-road": [
      "highway_major_inner", "highway_major_subtle", "highway_motorway_inner",
      "tunnel_motorway_inner", "aeroway-runway",
    ],
  };
  for (const [colour, layers] of Object.entries(colours)) {
    for (const id of layers) {
      const layer = map.getLayer(id);
      if (layer) map.setPaintProperty(id, `${layer.type}-color`, css(colour));
    }
  }

  const name = ["coalesce", ["get", "name"], ""];
  const startsWith = (text) => ["==", ["slice", name, 0, text.length], text];
  for (const id of ["place_suburb", "place_village", "place_town", "highway_name_other"]) {
    if (!map.getLayer(id)) continue;
    map.setLayoutProperty(id, "text-transform", "none");
    map.setLayoutProperty(id, "text-field", ["case",
      startsWith("кв. "), ["slice", name, 4],
      startsWith("ж.к. "), ["slice", name, 5],
      name,
    ]);
    map.setPaintProperty(id, "text-color", css("--map-label"));
    map.setPaintProperty(id, "text-halo-color", css("--map-label-edge"));
    map.setPaintProperty(id, "text-halo-width", 1.6);
    map.setPaintProperty(id, "text-halo-blur", 0);
  }
  if (map.getLayer("place_suburb")) {
    map.setLayoutProperty("place_suburb", "text-size", 14);
    // Real neighbourhoods only: no industrial zones or villa areas.
    map.setFilter("place_suburb",
      ["all", map.getFilter("place_suburb"), ["any", startsWith("кв. "), startsWith("ж.к. ")]]);
  }
  for (const id of ["place_other", "place_city_large", "place_city"]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
  }
}

function addLayers() {
  for (const name of ["reach", "stations", "lines"]) {
    map.addSource(name, { type: "geojson", data: data[name] });
  }
  map.addSource("reach-edge", {
    type: "geojson",
    data: { type: "FeatureCollection", features: data.reach.features.map((area) => outline(area)) },
  });
  map.addSource("link", { type: "geojson", data: empty });

  // The second value of addLayer is the layer to go under. Without it the reach hides the streets.
  const under = (id) => (map.getLayer(id) ? id : undefined);
  const streets = under("tunnel_motorway_casing");
  const names = under("water_name");
  const round = { "line-join": "round", "line-cap": "round" };
  const offset = ["match", ["get", "line"], "M4", 4, 0]; // M4 runs beside M1

  map.addLayer({
    id: "reach", type: "fill", source: "reach",
    paint: { "fill-color": css("--map-reach") },
  }, streets);
  map.addLayer({
    id: "reach-edge", type: "line", source: "reach-edge", layout: round,
    paint: { "line-color": css("--map-reach-edge"), "line-width": 2.5 },
  }, names);
  map.addLayer({
    id: "lines-edge", type: "line", source: "lines", layout: round,
    paint: { "line-color": css("--map-line-edge"), "line-width": 7.5, "line-offset": offset },
  }, names);
  map.addLayer({
    id: "lines", type: "line", source: "lines", layout: round,
    paint: {
      "line-color": ["match", ["get", "line"],
        "M1", "#d6212a", "M2", "#1f6fc4", "M3", "#2e9a47", "#f2c500"],
      "line-width": 4.5,
      "line-offset": offset,
    },
  }, names);
  map.addLayer({
    id: "link-edge", type: "line", source: "link", layout: round,
    paint: { "line-color": css("--map-line-edge"), "line-width": 7 },
  });
  map.addLayer({
    id: "link", type: "line", source: "link", layout: round,
    paint: { "line-color": "#ffffff", "line-width": 3, "line-dasharray": [0.1, 2.2] },
  });
  map.addLayer({
    id: "stations", type: "circle", source: "stations",
    paint: {
      "circle-color": css("--map-station"),
      "circle-radius": 5.5,
      "circle-stroke-color": css("--map-station-outline"),
      "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: "station-chosen", type: "circle", source: "stations", filter: ["==", ["get", "station_id"], ""],
    paint: {
      "circle-color": css("--map-reach-edge"),
      "circle-radius": 11,
      "circle-stroke-color": css("--map-station-outline"),
      "circle-stroke-width": 3,
    },
  });
}

// Show the answer on the map: a pin and a dotted line, or a highlighted station.
function drawAnswer() {
  if (!map?.getLayer("station-chosen")) return;
  pin.remove();
  let chosen = answer?.station;
  let link = empty;
  if (answer?.place) {
    chosen = nearestStation(answer.place, data.stations.features).station;
    pin.setLngLat(answer.place).addTo(map);
    link = {
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates: [answer.place, chosen.geometry.coordinates] },
    };
  }
  map.getSource("link").setData(link);
  map.setFilter("station-chosen",
    ["==", ["get", "station_id"], chosen?.properties.station_id ?? ""]);
}

function makePin() {
  const element = document.createElement("div");
  element.className = "pin";
  element.innerHTML =
    '<svg viewBox="-17 -45 34 46" width="34" height="46"><path d="M0,0C-4,-11 -14,-16 -14,-29a14,14 0 1,1 28,0C14,-16 4,-11 0,0z" fill="#ffffff" stroke="#0d1b33" stroke-width="2.6"/><circle cy="-29" r="5.2" fill="#0d1b33"/></svg>';
  return new maplibregl.Marker({ element, anchor: "bottom" });
}

// Leave room for the cards that float over the map on a wide window.
const phone = () => innerWidth <= 700;
const room = () => {
  if (phone()) return { top: 24, right: 24, bottom: 24, left: 24 };
  const share = Math.min(1, innerWidth / 1360); // smaller windows have smaller cards
  return { top: 30, right: 60 * share, bottom: innerWidth > 1180 ? 40 : 84, left: 330 * share };
};

function wholeCity() {
  const bounds = new maplibregl.LngLatBounds();
  for (const station of data.stations.features) bounds.extend(station.geometry.coordinates);
  return bounds;
}

const findStation = (id) =>
  data.stations.features.find((station) => station.properties.station_id === id);

function connectMap() {
  map.on("click", (event) => {
    // A few pixels of tolerance, because stations are small.
    const { x, y } = event.point;
    const [hit] = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ["stations"] });
    answer = hit
      ? { station: findStation(hit.properties.station_id) }
      : { place: [event.lngLat.lng, event.lngLat.lat] };
    showAnswer();
  });
  map.on("mouseenter", "stations", () => (map.getCanvas().style.cursor = "pointer"));
  map.on("mouseleave", "stations", () => (map.getCanvas().style.cursor = ""));
}

function connectPage() {
  byId("minutes").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    minutes = Number(button.value);
    showMinutes();
  });
  byId("hour").addEventListener("change", showTrains);
  byId("close").addEventListener("click", () => {
    answer = null;
    showAnswer();
  });
  byId("find").addEventListener("change", (event) => {
    const station = findStation(event.target.value);
    answer = station ? { station } : null;
    showAnswer();
    if (station) map?.flyTo({ center: station.geometry.coordinates, zoom: 13.5 });
  });
}

// ---------- start ----------

async function start() {
  playOpening();
  showWords();
  byId("language").addEventListener("click", () => {
    language = language === "bg" ? "en" : "bg";
    showWords();
  });

  try {
    data = await readAll();
  } catch (error) {
    console.error(error);
    showError("noData");
    return;
  }
  byId("stand-in").hidden = !data.summary.stand_in;
  connectPage();
  showWords();

  try {
    map = new maplibregl.Map({
      container: "map",
      style: BASEMAP,
      bounds: wholeCity(),
      fitBoundsOptions: { padding: room() },
      attributionControl: false, // the credits are in the footer, always visible
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    pin = makePin();

    // Fit the city again when the window changes size, unless the visitor has moved the map.
    let moved = false;
    map.on("movestart", (event) => (moved ||= Boolean(event.originalEvent) || answer !== null));
    map.on("resize", () => {
      if (!moved) map.fitBounds(wholeCity(), { padding: room(), animate: false });
    });

    let ready = false;
    map.on("load", () => {
      ready = true;
      paintCity();
      addLayers();
      connectMap();
      showMinutes();
      drawAnswer();
      // Tells the browser tests that everything is drawn.
      map.once("idle", () => (document.body.dataset.map = "ready"));
    });
    map.on("error", (event) => {
      console.error(event.error);
      if (!ready) showError("noMap");
    });
  } catch (error) {
    console.error(error);
    showError("noWebgl");
  }
}

start();
