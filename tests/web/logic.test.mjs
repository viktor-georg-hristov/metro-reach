// Run with: node --test tests/web/logic.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  coverageText, distanceText, howOften, insideArea, metresBetween, nearestStation, outline,
  walkMinutes,
} from "../../web/logic.mjs";
import { letterDelay, shouldPlay } from "../../web/opening/opening.mjs";
import { words } from "../../web/words.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}`, import.meta.url)));
const square = (size) => [[-size, -size], [size, -size], [size, size], [-size, size], [-size, -size]];
const area = (minutes, size) => ({
  properties: { minutes }, geometry: { type: "Polygon", coordinates: [square(size)] },
});

test("a point in a hole is outside the area", () => {
  const ring = { type: "Polygon", coordinates: [square(2), square(1)] };
  assert.equal(insideArea([1.5, 0], ring), true);
  assert.equal(insideArea([0, 0], ring), false);
  assert.equal(insideArea([3, 0], ring), false);
});

test("a place gets the shortest walk that reaches it", () => {
  const areas = [area(15, 3), area(5, 1), area(10, 2)];
  assert.equal(walkMinutes([0, 0], areas), 5);
  assert.equal(walkMinutes([1.5, 0], areas), 10);
  assert.equal(walkMinutes([9, 0], areas), undefined);
});

test("distance is right to within 1%", () => {
  // 0.01 degrees north is 1,113 m. East at 42.7 degrees north it is only 818 m.
  assert.ok(Math.abs(metresBetween([23.3, 42.7], [23.3, 42.71]) - 1113) < 11);
  assert.ok(Math.abs(metresBetween([23.3, 42.7], [23.31, 42.7]) - 818) < 8);
});

test("the nearest station is the closer one", () => {
  const near = { geometry: { coordinates: [23.31, 42.7] } };
  const far = { geometry: { coordinates: [23.4, 42.7] } };
  assert.equal(nearestStation([23.3, 42.7], [far, near]).station, near);
});

test("the outline drops tiny holes and keeps big ones", () => {
  // 0.1 degrees is several kilometres, 0.0005 is about 50 metres.
  const shape = { geometry: { type: "Polygon", coordinates: [square(0.1), square(0.05), square(0.0005)] } };
  assert.equal(outline(shape).geometry.coordinates.length, 2);
});

test("numbers are written the local way", () => {
  const row = { pct: 8.9, residents_covered: 117006 };
  assert.deepEqual(coverageText(row, "bg"), { percent: "8,9%", people: "117\u00a0000" });
  assert.deepEqual(coverageText(row, "en"), { percent: "8.9%", people: "117,000" });
  assert.equal(distanceText(868, "bg"), "870 м");
  assert.equal(distanceText(2590, "bg"), "2,6 км");
  assert.equal(distanceText(2590, "en"), "2.6 km");
});

test("how often: an interval for full hours, a count for the rest", () => {
  assert.deepEqual(howOften(10, 8), { minutes: 6 });
  assert.deepEqual(howOften(2, 12), { trains: 2 });
  assert.deepEqual(howOften(7, 5), { trains: 7 });
  assert.deepEqual(howOften(7, 23), { trains: 7 });
});

test("both languages have the same words", () => {
  assert.deepEqual(Object.keys(words.bg).sort(), Object.keys(words.en).sort());
});

test("every station and direction has a name in both languages", () => {
  const names = read("names.json");
  for (const { properties } of read("stations.geojson").features) {
    assert.ok(names.stations[properties.station_id]?.bg && names.stations[properties.station_id]?.en);
    for (const { headsign } of properties.service) assert.ok(names.headsigns[headsign]?.en, headsign);
  }
});

test("every station lies on each of its lines", () => {
  const lines = read("lines.geojson").features;
  assert.equal(lines.length, 4);
  for (const { geometry, properties } of read("stations.geojson").features) {
    for (const name of properties.lines) {
      const line = lines.find((l) => l.properties.line === name);
      assert.ok(line.geometry.coordinates.some((c) => c.join() === geometry.coordinates.join()));
    }
  }
});

test("the opening plays once, and never when motion is off", () => {
  assert.equal(shouldPlay(false, false), true);
  assert.equal(shouldPlay(true, false), false);
  assert.equal(shouldPlay(false, true), false);
  assert.ok(letterDelay(1) > letterDelay(0));
});
