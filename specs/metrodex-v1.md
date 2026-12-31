# Metrodex v1: make it exist (ship 2 Jan 2027)

Metro Reach is now called **Metrodex**. The data is done; this plan is only about the website in `web/`.
Rule: **make it exist first, then make it perfect.** The design is frozen until v1 is live. New ideas go under "After launch".

## Spec

| # | Requirement | Accepted when |
|---|---|---|
| R8 | Dark map, light reach | Reachable areas are cream on a dark blue map, and streets stay visible in both |
| R9 | The map fills the window | On a laptop nothing scrolls; only the map moves |
| R10 | 5, 10 and 15 are always visible | One click changes the map, the % and the number of people |
| R11 | Click anything | A station shows its trains; any other spot shows the walk and the nearest station |
| R12 | Bulgarian and English | One button switches every word on the page; the name stays "Metrodex" |
| R13 | Coloured metro lines | M1 red, M2 blue, M3 green and M4 yellow, drawn under the stations |
| R14 | Opening animation | The name appears letter by letter while the streets connect, then the map opens by itself. A click or key skips it |
| R15 | The phone doesn't break | Map on top, panel below, readable, tapping works. No phone design yet |

**Not in v1:** region list, exact departure times, finding your location.

## Plan

- Still plain JavaScript and static files. No new packages in the app itself. Playwright is only for testing.
- Logic that can be tested moves out of `map.js` into `web/logic.mjs`: no page, no map, only values in and values out.
- Tests go in `tests/web/logic.test.mjs` and run with Node's own test runner: `node --test tests/web/logic.test.mjs`
- `web/data/names.json` holds clean station names in both languages. The feed has them in capitals.
- `web/data/lines.geojson` holds the four metro lines, straight from station to station. It follows the weekday timetable, where M1 and M4 end at Сливница, so there is no line between Сливница and Обеля.
- `web/opening/` holds the finished opening animation: three files, no packages.

## Tasks

Do them in order. Each ends with something you can see on the live site.
**Test first:** write these failing tests before the code. **Limit:** when time is up, cut the "Cut" line and move on.

### M1 New look and metro lines (limit: 2.5 h)
- [ ] In `map.js`, change `BASEMAP` to `https://tiles.openfreemap.org/styles/fiord`
- [ ] After the map loads, recolour it with `map.setPaintProperty`: `background` #0f2650, `water` #0a1b3d, `landuse_residential` #132c5a, `highway_minor` #3f5f8f, `highway_major_inner` #5c779c
- [ ] Colours in `style.css`: text #0d1b33, panel #ffffff, answer card #f2e6c8, chosen button #33465e, `--map-reach` #f2e6c8, `--map-reach-opacity` 0.9
- [ ] Add the reach layer *under* the streets: `map.addLayer({...}, "tunnel_motorway_casing")`
- [ ] Load `lines.geojson` like the other files, and add it as line layers above the reach and below the stations. Colours: M1 #d6212a, M2 #1f6fc4, M3 #2e9a47, M4 #f2c500
- [ ] M1 and M4 share most of their track: give M4 a `line-offset` so both show
- [ ] Font Sofia Sans, `lang="bg"` on the page, and the name Metrodex in the title
- **Test first:** `lines.geojson` has four lines, and every station in `stations.geojson` lies on each line it lists. The rest is looks: check by eye at 5, 10 and 15 minutes
- **Cut:** exact street colours
- **Know:** What does the second argument of `addLayer` do? Why do the streets disappear without it?

### M2 Full-window map and the three buttons (limit: 3 h)
- [ ] The map fills the page; the answer card floats top left, the 5/10/15 bar sits bottom centre
- [ ] Three buttons replace the slider; show the % large and the people next to it
- [ ] Keep the legend and the OpenStreetMap credit visible
- **Test first:** `coverageText(row, "bg")` gives "27%" and "357 000"; `coverageText(row, "en")` gives "27%" and "357,000"; 8.9 becomes "8,9%" in Bulgarian
- **Cut:** none, this is the main function
- **Know:** Why do we round people to thousands?

### M3 Click anything (limit: 3 h)
- [ ] Move `insideRing` and `insideArea` to `logic.mjs` unchanged, then test them
- [ ] A click on a spot shows "До 10 минути пеша", the nearest station and its distance, with a dotted line to it
- [ ] A click on a station shows each direction with "на ~6 мин"
- [ ] Only one answer at a time, with a button to close it
- **Test first:**
  - a point inside a square is inside; in its hole it is outside
  - `nearestStation` picks the closer of two stations; the distance is within 1% of one you worked out by hand
  - `every(10)` gives 6 minutes; fewer than 3 trains, or a part hour (5:00, 23:00 and later), shows the number of trains instead
- **Cut:** the dotted line
- **Know:** Why is the distance a straight line while the minutes follow real streets?

### M4 Bulgarian and English (limit: 2 h)
- [ ] All words in one object: `words.bg` and `words.en`. Station names come from `names.json`
- [ ] The button changes the words and the page's `lang`
- **Test first:** `words.bg` and `words.en` have exactly the same keys; `names.json` has every station and headsign in `stations.geojson`
- **Cut:** remembering the choice for next time
- **Know:** Why does `lang="bg"` change how some letters look?

### M5 Opening animation (limit: 1 h)
- [ ] Put the `opening` folder in `web/`, and link `opening/opening.css` in `index.html`
- [ ] At the top of `map.js`: `import { playOpening } from "./opening/opening.mjs";` then `playOpening();`
- [ ] Read all three files until you can explain them. Change `LENGTH` if 3 seconds feels long
- **Test first:** `shouldPlay(false, false)` is true; it is false when motion is off or it has been seen; `letterDelay` grows with each letter
- **Cut:** `streets.svg` (the name still plays without it)
- **Know:** Why does the map load underneath instead of after? Why does it play only once per tab?

### M6 Ship (limit: 2 h)
- [ ] Netlify: publish the `web` folder. Turn GitHub Pages off only after the new address works
- [ ] Run `npm test`, look through `screenshots/`, and fix what looks wrong
- [ ] Run it once against the live address too
- [ ] After launch: run both kinds of tests in `.github/workflows/tests.yml`, next to pytest
- [ ] Try it on a real phone (R15), and in Chrome and Firefox
- [ ] README: new name, new screenshot or GIF, result first. Mention the 2022 GATE Institute paper as earlier work
- [ ] Choose a licence and add the `LICENSE` file
- [ ] Update old tasks in `tasks.md`: S5 to S9 look finished but are still unticked
- **Done:** the public link works, and someone who has never seen it understands it without help
- **Cut:** the GIF (use a screenshot)

If you rename the repo to `metrodex`, do it **before** sharing the link: the site address changes with it.

## After launch, in this order

1. **Exact departure times.** They are already in `marts.fct_departures` (`departure_seconds`); only the export adds them up by hour.
2. **Region list** that flies to a district. Needs the city's own district borders and a check of their licence.
3. **Metro lines from the export**, so they update with the timetable. `lines.geojson` is made by hand from the station order.
4. Phone design, real station entrances, people without a metro nearby in each district.

## Log

| Date | Task | Status | Note |
|---|---|---|---|
| 2026-12-31 | Design | done | Frozen. Name chosen: Metrodex. District lift-off dropped: too much, a thin outline is calmer |
| 2026-12-31 | Scope | done | Metro lines and opening animation moved into v1; their files are ready |
| 2026-12-31 | M1 to M5 | in progress | Code for all five is in place and 11 tests pass. Still to do: check it on the real map, then answer each "Know" question. Region list still after launch |
| 2026-12-31 | Playwright and Netlify | in progress | Back in scope. 7 browser tests, each saving a picture. Netlify over Vercel: previews are easier to share |
| 2026-12-31 | Smaller desktop windows | done | Large Windows text made a full HD screen count as a phone. The phone layout now starts at 700 px, not 1080. 6 desktop sizes tested |
