// The thinking part of the app: values in, values out. No page and no map, so it is easy to test.

// Ray casting: draw a line from the point to the east and count how many edges
// of the ring it crosses. An odd number means the point is inside.
export function insideRing([lon, lat], ring) {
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
export function insideArea(point, geometry) {
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(
    ([outer, ...holes]) =>
      insideRing(point, outer) && !holes.some((hole) => insideRing(point, hole)),
  );
}

// 5, 10 or 15: the shortest walk whose area contains the point. Nothing if it is further away.
export function walkMinutes(point, areas) {
  const reached = areas.filter((area) => insideArea(point, area.geometry));
  return reached.length ? Math.min(...reached.map((area) => area.properties.minutes)) : undefined;
}

// Straight-line metres. A degree of longitude gets shorter away from the equator.
export function metresBetween([lonA, latA], [lonB, latB]) {
  const degree = 111_320;
  const shrink = Math.cos((((latA + latB) / 2) * Math.PI) / 180);
  return Math.hypot((lonB - lonA) * degree * shrink, (latB - latA) * degree);
}

export function nearestStation(point, stations) {
  let nearest;
  for (const station of stations) {
    const metres = metresBetween(point, station.geometry.coordinates);
    if (!nearest || metres < nearest.metres) nearest = { station, metres };
  }
  return nearest;
}

// 870 m, or 2,6 km in Bulgarian and 2.6 km in English.
export function distanceText(metres, language) {
  const units = { bg: ["м", "км"], en: ["m", "km"] }[language];
  if (metres < 995) return `${Math.round(metres / 10) * 10} ${units[0]}`;
  return `${number((metres / 1000).toFixed(1), language)} ${units[1]}`;
}

// The figures are estimates, so people are rounded to the nearest thousand.
export function coverageText(row, language) {
  const thousands = Math.round(row.residents_covered / 1000);
  return {
    percent: `${number(row.pct, language)}%`,
    people: language === "bg" ? `${thousands}\u00a0000` : `${thousands},000`,
  };
}

function number(value, language) {
  return language === "bg" ? String(value).replace(".", ",") : String(value);
}

// The border of an area without its tiny islands and holes, which would look like specks.
export function outline(area, smallest = 125_000) {
  const { type, coordinates } = area.geometry;
  const rings = type === "Polygon" ? coordinates : coordinates.flat();
  return {
    ...area,
    geometry: {
      type: "MultiLineString",
      coordinates: rings.filter((ring) => ringArea(ring) >= smallest),
    },
  };
}

// The shoelace formula, in square metres.
function ringArea(ring) {
  const degree = 111_320;
  const shrink = Math.cos((ring[0][1] * Math.PI) / 180);
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] - ring[0][0]) * (ring[i][1] - ring[0][1]);
    sum -= (ring[i][0] - ring[0][0]) * (ring[j][1] - ring[0][1]);
  }
  return (Math.abs(sum) / 2) * degree * degree * shrink;
}

// "Every 6 minutes" is only fair for a full hour with enough trains.
// The first and last hours are cut short, so there we give the number of trains.
export function howOften(trains, hour) {
  const partHour = hour <= 5 || hour >= 23;
  return partHour || trains < 3 ? { trains } : { minutes: Math.round(60 / trains) };
}
