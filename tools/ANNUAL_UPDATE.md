# Annual update

Run this each January, after WMO confirms the global temperature of the year before. In 2026, WMO confirmed the 2025 figure on 14 January.

The update keeps two things current: the year the page calls "today", and the observed numbers shown beside the model. It does not change the model or its validation.

## 1. Collect the numbers

Check every figure against its primary source and note the URL for the commit message.

| Number | Source | Where it goes |
| --- | --- | --- |
| Global temperature of the past year, above 1850–1900 | WMO press release confirming the year (mid-January) | `OBS.t`, `OBS.tLabel`, `OBS.tSrc` in `src/app.js`; the Methods paragraph on observed temperature in `src/index.html` |
| Atmospheric CO₂ | NOAA GML global annual mean (https://gml.noaa.gov/ccgg/trends/global.html); until that is out, the Global Carbon Budget projection published each November | `OBS.co2`, `OBS.co2Label`, `OBS.co2Src` |
| Arctic sea-ice September minimum | NASA and NSIDC, late September | `OBS.ice`, `OBS.iceLabel`; the Methods line on sea ice |
| Year in which human-caused warming reaches 1.5 °C at the current rate | Indicators of Global Climate Change, Earth System Science Data, each June | `OBS.x15`, `OBS.x15Src`; the Methods paragraph and README limit that compare it with the model |
| Tipping thresholds | Global Tipping Points Report, when a new edition appears | `TIPS` in `src/app.js`; the Methods line on tipping elements |

## 2. Move "today"

1. In `src/app.js`, set `TODAY` to the new year.
2. Keep `YN` at 2026. It is the first year of the stored ensemble state and of the pathways (`meta.y0` in `docs/data/engine.json`). Change it only after step 5.
3. In `src/index.html`, set the placeholder year in `#mini-y`, `#r-year` and the value of the `#yr` slider to the new year.
4. Update the README sentence that starts "Today's readouts also show observed values beside the model" to the new periods and sources.

## 3. Build and check

1. `python3 -I build.py --public --out docs --site-url https://climate.sesu.ai/`, then the preview page from the same source: `python3 -I build.py --public --preview --out docs/next`. Both carry the address of the arcade's board service by themselves (`BOARDS` in `build.py`); do not pass `--api none`, or the live boards go back into each browser. In the same way both carry the site tag of Cloudflare Web Analytics (`COUNT`), so do not pass `--analytics none`; and do not pass `--locate`: whether the live page has the button that goes to the place of the device is the owner's decision, written in `build.py` as `LOCATE_LIVE`; and the live build writes `docs/robots.txt` from `src/robots.txt`. In the same way do not pass `--held`, do not set `HELD_LIVE`, and leave every mark `/*HELD*/` and every block `<!--HELD: … :HELD-->` of the sources where it is: they hold what the owner of the site has not released to the live page yet (the README says how, under Build), and the build line says how many it left out. Work on `main`, where the source of the live page is.
2. All twelve tests: `node tests/test_engine.js`, `test_levers.js`, `test_places.js`, `test_tiles.js`, `test_streets.js`, `test_arcade.js`, `test_server.js`, `test_facts.js`, `test_search.js`, `test_guard.js`, `test_weather.js` and `test_relief.js`. The first three test the model, so they must print the same numbers as before the update.
3. Serve `docs/` locally (`python3 -m http.server 8765 --bind 127.0.0.1`) and open it in a headless browser, once plain and once with `?place=TV`. Check that:
   - the year shows the new `TODAY`, and the Today button returns to it;
   - the observed line under the warming gauge, the CO₂ note and the sea-ice note show the new figures;
   - Readouts shows the 1.5 °C year with the IGCC estimate;
   - the Tuvalu card reads correctly;
   - the page logs no errors other than failed requests to the outside services: gibs.earthdata.nasa.gov and tiles.mapterhorn.com (imagery and terrain), and, a few seconds after the page opens, noaa-gfs-bdp-pds.s3.amazonaws.com, www.gdacs.org and earthquake.usgs.gov (winds of now and signals of disaster; the weather relay of the board service, ccg-arcade.jazzson.workers.dev/wx, and api.weather.gov only once the view is below 2,000 km; photon.komoot.io only when the last row of the search box is chosen). A sandbox often cannot reach them; the page then shows its bundled Blue Marble, the winds of 31 January 2014 and no signals, and that is expected. `?weather=off` keeps the weather requests out of a check. The street map (tiles.openfreemap.org) only loads when the view goes below the imagery, which this check does not do.

   three.js loads from cdnjs. If the sandbox cannot reach it, serve the same release locally for the check, or check the 2D fallback.

The weather, the signals and the relief need no yearly step: they are read live. Once a year it is worth opening each of these and reading whether its terms or its address changed: the terms of MET Norway's API (https://api.met.no/doc/TermsOfService), Mapterhorn's list of sources (https://mapterhorn.com/attribution), the notice on Photon's page about fair use (https://photon.komoot.io/), and whether `docs/data/tz.js` (tz-lookup, the time zone of a point) has a newer release with redrawn boundaries.

## 4. Publish

1. Commit with author `sesu.ai <https://www.sesu.ai>`. End the message with `Research-with: Claude, AI researcher (Anthropic's AI model)`. Do not add a Co-Authored-By line or a model version.
2. Push to `main` only if step 3 passed. GitHub Pages serves `docs/` at https://climate.sesu.ai/ within about a minute. Never force-push.
3. If a check failed, push the work to a branch instead and leave `main` as it was.

## 5. Restarting the pathways in a later year (needs FaIR)

The ensemble's starting state (`docs/data/ensemble.json`: `st`, `cc`, `hm`, `hl`) and the preset pathways (`docs/data/engine.json`) begin in 2026. Restarting them in a later year means running FaIR 2.2.5 again with the scripts in `tools/fair/`, exporting a new state and new validation targets (`tests/fair_validation.json`), and confirming that `tests/test_engine.js` still agrees with FaIR. Never edit those files by hand. Until that is done, the page shows "today" as a model year on pathways that start in 2026.
