# Climate Crisis Globe

An interactive 3D Earth that runs the FaIR climate model in your browser. Pick an emissions pathway, or set your own with nine levers, and watch 1850 to 2100 play out: global and regional warming, rainfall change, winds, ocean currents, sea ice, coral reefs and tipping elements. Zoom in and the data lift away to NASA satellite imagery, down to 30 m Landsat pixels.

![Climate Crisis Globe in 2100 on the current-trend pathway](docs/og.png)

Live page: https://climate.sesu.ai/

Published by [SESU](https://sesu.ai).

## What you can do

- Compare three preset pathways: the current trend, renewables plus carbon capture only, and an integrated strategy.
- Build your own pathway with levers for clean electricity, electrification, efficiency, industry, carbon capture, carbon removal, methane, forests and other gases, plus a delay in years.
- Scrub or play the timeline from 1850 to 2100 and read the ensemble median with its 5–95% range.
- Switch map layers on and off, and point at a region for its local outlook.
- Zoom from orbit down to street level. Imagery streams from NASA GIBS as you go: the Blue Marble at 500 m, then the Landsat Global WELD mosaic at 30 m over land, each tile revealed in place as it arrives. Below about 30 km a street map takes over, drawn in the browser from OpenStreetMap data: first the roads over the photograph, then water, parks, buildings and names, down to about 600 m above the ground. From about 9 km the buildings stand up in three dimensions: each area's tallest buildings and its landmarks first, then, below about 3 km, every building around the point in view. Landmarks are drawn in a warmer colour with their names on the roof. Close to the ground the view tilts toward the horizon; shift-drag or right-drag tilts and turns it.
- Open nine stories, from Ulaanbaatar to Tuvalu, each with a NASA photograph and the model's numbers for that place, or take them as a guided tour.
- Play the arcade. Small games in the style of old machines are played on the real map, each where it belongs: slide a wide landmark as the paddle of CARBON BREAKER or the gun of SMOG INVADERS, solve GRID SUDOKU on a street grid, trade shots across a launch site in LAUNCH DUEL, fly the rings and land on a real runway in SKY PILOT, and climb the Sphere in Las Vegas, slide off it and dive into a pool in SPHERE CLIMB + DIVE. Every place has a ladder of its own, 10 to 20 stages long: a stage is short, each is harder than the one before and worth a quarter more, a cleared stage is banked and a failed one can be tried again, and the stage you reached is kept. In every game things lie about to be picked up for points (a sun, a leaf, a battery), more of them and more often the better ones the higher the stage; every cleared stage brings a souvenir, and the last one the prize of the place. A coin appears on the map where a game waits, and the menu lists places to start from, each with its board. The stage and the totals are kept in your browser; under an @name of your choice the best total of a place, the stage it reached and a line of your own go on that place's board, which shows the fifty best of everyone who plays; a card of the result can be handed to the phone's share sheet (for Instagram, say), and a name that could be an Instagram name opens that page. After a cleared stage a card says one thing about the climate of the place, and you can stay for the next stage or fly on to the nearest place that your trip has not been to; while a stage is played, two lines under what you steer say where this is, how much it has warmed, and the one thing that says most about the climate there.
- Play at a university. Each of 100 universities around the world has a Sudoku on its grounds. At the 24 of them that stand among the first 25 of the [QS World University Rankings 2027](https://www.qs.com/en-us/insights/qs-world-university-rankings) it is HARD SUDOKU: 26 empty squares at the first stage and more than 50 at the last, on a ladder of 20 stages. At twelve universities a second game has the symbol of the place for its landmark: a tiger, a lion, an eagle, a hawk on its column, a red gate, a tower, a clock tower or a dome; the shooting game at KAIST has a goose. The symbols are plain drawings of pixels made for this page, not the emblem, logo or mascot of a university, and not a copy of a statue. The arcade's menu shows the places you have begun and the nearest ones; the others are found by name.
- Find a place by its name. The magnifier opens a box: type a city, a landmark, a stadium or a campus, in English or in Korean, and the globe flies there with a small aeroplane over it. A place of the arcade starts its game on arrival; a town named in full is listed first, with the games in and around it under it. The box knows the places of the arcade and about 3,100 towns (every town of 200,000 people or more, and every capital); it asks no outside service.
- Keep the screen quiet. The page opens on the globe, the timeline, one readout and a ☰ menu; the pathway and its levers, the readouts, the map layers, the note about your place and the methods open from the menu. `?ui=full` opens every panel at once, and the menu remembers your choice.
- Start where you are: the page reads the time zone set on your device, centres the globe on your country and opens on what matters most there (sea level and reefs for small islands, Arctic sea ice for the far north, rainfall where it dries, the nearest tipping element elsewhere). Nothing is sent anywhere. Add `?place=TV` or `?place=47.9,106.9` to the address to open on another place, or `?place=off` to switch this off.

Every change reruns 841 ensemble members in the browser. One run takes about 30–60 ms on a laptop.

## What is observed, what is modelled, what is illustrative

| Kind | What it covers |
| --- | --- |
| Observed | Satellite imagery streamed from NASA GIBS: Blue Marble with shaded relief and bathymetry (500 m), Black Marble 2016 (500 m) and the Landsat Global WELD annual mosaic (30 m, around 2000). The street map below the imagery (OpenStreetMap data as mapped today, served as vector tiles by OpenFreeMap). The story photographs (NASA Image and Video Library). Wind field (NOAA GFS analysis, 10 m wind, 31 January 2014). Ocean surface currents (NASA/ESR OSCAR, 31 January 2014). Coastlines, borders and reefs (Natural Earth). National fossil CO₂ emissions to 2025 (Global Carbon Project via Our World in Data). |
| Modelled | Global temperature, CO₂ concentration and radiative forcing, from the FaIR equations for each of 841 ensemble members. Regional warming and rainfall change, from CMIP6 Earth system models (35 models for temperature, 34 for precipitation) scaled by global mean warming. |
| Illustrative | CO₂ plumes (particles released in proportion to national emissions and carried by the wind snapshot; not a transport model). Sea-ice cap (a schematic area, not an ice-edge forecast). Sea level (a one-line emulator fitted to IPCC AR6). Bleaching of individual reef markers. |

Winds and currents are one real day. They do not change with the pathway.

## The climate engine

`src/engine.js` is a JavaScript port of the parts of [FaIR v2.2.5](https://github.com/OMS-NetZero/FAIR) that the page needs: the carbon cycle, methane and nitrous oxide, aerosol and ozone forcing, and the three-layer energy balance. It runs the [fair-calibrate v1.4.1](https://doi.org/10.5194/gmd-17-8569-2024) ensemble of 841 parameter sets, starting from FaIR's own state at the start of 2026.

The port is checked against FaIR itself:

| Check | Result |
| --- | --- |
| Each member's temperature in 2050 and 2100, three pathways | within 0.0005 °C of FaIR |
| Ensemble percentiles (5, 17, 50, 83, 95) in every year | within 0.004 °C of FaIR |
| Lever presets against the stored pathways | identical |

Run the checks with Node:

```
node tests/test_engine.js
node tests/test_levers.js
node tests/test_places.js
node tests/test_tiles.js
node tests/test_streets.js
node tests/test_arcade.js
node tests/test_server.js
node tests/test_facts.js
node tests/test_search.js
```

The first three test the climate model. The next two test the tile arithmetic of the imagery and the street map, the vector tile reader, the single-precision placement of the map near the ground, and the buildings: roof triangles, wall directions, landmarks and the meshes handed to the page. The sixth checks the arcade: the pixel font, names, ladders and boards, what can be picked up and the souvenirs, and each of the thirty-one games played by a program at the first, a middle and the last stage of a ladder, against a stand-in screen and map (a careful player clears the stage, an absent one fails it, a stage asks more the higher it stands, every Sudoku has one answer, an autopilot flies the rings and lands, a shot at goal does what it was judged to do when it was struck); in every game it also checks that what lies about can be taken and that the game says where its player stands. The seventh runs the board service's own code against an SQLite database: what is written, what is refused, the fifty best, the daily limit, and that the service allows exactly what the page can bank by each stage. The eighth checks the cards about the climate of a place and the two lines for under the player: which cards a place gets, what they say for given figures, and that a card or a line about the whole world says so. The ninth checks the search box's finding: how what is typed is compared (case, accents, `St.` for `Saint`), that the places of the arcade are found by city, campus, landmark and game in English and in Korean, that a town brings the games around it, and the list of towns itself.

Preset results in 2100, median with the 5–95% range:

| Pathway | Warming in 2100 | Note |
| --- | --- | --- |
| Current trend | 2.63 °C (1.95–3.61) | still rising |
| Renewables + capture only | 2.35 °C (1.72–3.31) | still rising |
| Integrated strategy | 1.76 °C (1.26–2.58) | peaks near 1.86 °C around 2059; 37% chance that the peak passes 2 °C |

Temperatures are relative to 1850–1900 and describe the forced trend, without year-to-year weather.

## Run it locally

The site is static. Serve the `docs` folder with any web server:

```
cd docs
python3 -m http.server 8000
```

Then open http://localhost:8000. The 3D view needs WebGL. three.js (r187) and the fonts load from public CDNs, the satellite tiles from NASA GIBS and the street map tiles from OpenFreeMap; if GIBS cannot be reached the globe uses its bundled Blue Marble and stops zooming further in, if OpenFreeMap cannot be reached the view stops at the imagery, and if three.js cannot load the page falls back to a 2D view with the charts and readouts. For offline tests, `?tiles=local` reads tiles from a `tiles/` folder laid out like GIBS (`tiles/<layer>/<level>/<row>/<column>.<ext>`), and street map tiles from `tiles/streets/<level>/<column>/<row>.pbf`; `?streets=off` leaves the street map out.

## Build

`docs/index.html` is assembled from the files in `src`:

```
python3 build.py --public --out docs --site-url https://climate.sesu.ai/
```

A preview one folder down, which reads its data and images from the live folders and asks search engines not to index it:

```
python3 build.py --public --preview --out docs/next
```

A public build carries the address of the arcade's board service (`BOARDS` in `build.py`), so the shared boards do not fall away when the site is rebuilt. `--api none` builds a page whose boards stay in each browser, and `--api https://…` one that uses another service.

## Rebuilding the data

The prepared files under `docs/img` and `docs/data` are committed, so you do not need these steps to run the page.

- `tools/build_data.py` rebuilds the images, flow fields, regional patterns and country data from the public source repositories listed at the top of the script, plus three NASA Earth Observatory images:
  - [world.topo.bathy.200404.3x5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/april/world.topo.bathy.200404.3x5400x2700.jpg) (Blue Marble: Next Generation with topography and bathymetry, April 2004)
  - [BlackMarble_2016_01deg.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg) (Earth at Night 2016, colour map)
  - [gebco_08_rev_elev_5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/topography/gebco_08_rev_elev_5400x2700.jpg) (topography)

  The page uses them resampled to its texture sizes and otherwise unchanged.
- `tools/build_imagery.py` rebuilds the sky from NASA's [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/) (`milkyway_2020_8k.exr`, the Milky Way background without the bright stars, which the page draws itself), the list of stars brighter than magnitude 6 from the Yale Bright Star Catalogue, and the story photographs from the NASA Image and Video Library.
- `tools/fair/` holds the scripts that ran FaIR and exported the ensemble for the browser: `fair_run.py` (pathways through FaIR), `fair_export.py` and `fair_export2.py` (per-member parameters, the state in 2026, validation targets). They need FaIR 2.2.5 and a checkout of the FaIR repository for its calibration files. `pathways.json` holds the pathway definitions.
- `tools/cities.py` rebuilds `docs/data/cities.json`, the towns the search box knows, from the list of [GeoNames](https://www.geonames.org/) as packaged in `geonamescache` (3.0.2): every town of 200,000 people or more and every capital, with its position and, where GeoNames has one, its Korean name.
- `tools/ANNUAL_UPDATE.md` is the January checklist: move the year the page calls today and refresh the observed values shown beside the model.

## Data sources and licences

| Data or code | Source | Licence |
| --- | --- | --- |
| FaIR equations and calibrated ensemble | [OMS-NetZero/FAIR](https://github.com/OMS-NetZero/FAIR), [Smith et al. 2024](https://doi.org/10.5194/gmd-17-8569-2024) | Apache-2.0 |
| Regional temperature and rainfall patterns | [IPCC WGI Atlas](https://github.com/IPCC-WG1/Atlas), CMIP6 on the AR6 reference regions | CC BY 4.0 |
| National CO₂ emissions | [Our World in Data](https://github.com/owid/co2-data), from the Global Carbon Project | CC BY 4.0 |
| Satellite imagery | [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/): BlueMarble_ShadedRelief_Bathymetry, VIIRS_Black_Marble (2016) and Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual (time step 1999-12-01), streamed by the page | NASA; see the acknowledgment below |
| Street map | [OpenStreetMap](https://www.openstreetmap.org/copyright) data, fetched by the page as vector tiles in the [OpenMapTiles](https://openmaptiles.org/) schema from [OpenFreeMap](https://openfreemap.org/) | © OpenStreetMap contributors, Open Database Licence; © OpenMapTiles |
| Roof triangulation | A port of [earcut](https://github.com/mapbox/earcut) in `src/streets.js` | ISC, © 2016 Mapbox |
| Sky | NASA Scientific Visualization Studio, [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/), Milky Way background (Gaia DR2) | Credit: NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC |
| Bright stars | Yale Bright Star Catalogue, 5th revised edition (Hoffleit & Warren 1991), as JSON from [brettonw/YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog) | MIT (JSON) |
| Story photographs | [NASA Image and Video Library](https://images.nasa.gov/); each story names the photograph and its credit | Credit: NASA |
| Fallback base map, night lights, topography | NASA Earth Observatory: [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/) (April 2004) with its [topography map](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/topography-bathymetry-maps), and [Earth at Night 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps) | Credit: NASA. See the [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) |
| Wind and ocean-current samples | NOAA GFS and NASA/ESR OSCAR, as packaged in [cambecc/earth](https://github.com/cambecc/earth) (MIT) | public data |
| Land outline, coastlines, borders, reefs, cities | [Natural Earth](https://www.naturalearthdata.com/) | public domain |
| Positions of the universities and of their landmarks (`src/campus.js`) | [OpenStreetMap](https://www.openstreetmap.org/copyright), looked up with Nominatim and Overpass in December 2026 | © OpenStreetMap contributors, Open Database Licence |
| Which universities have the hard Sudoku | [QS World University Rankings 2027](https://www.qs.com/en-us/insights/qs-world-university-rankings), the first 25 | the ranks are QS's; only the order is used |
| Towns for the search box (name, country, position, Korean name) | [GeoNames](https://www.geonames.org/), by way of [geonamescache](https://github.com/yaph/geonamescache) 3.0.2 | CC BY 4.0 |
| Time zone to place table | [IANA Time Zone Database](https://www.iana.org/time-zones) 2026e | public domain |
| 3D rendering | [three.js](https://threejs.org/) r187, loaded from cdnjs | MIT |

We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS).

Impact indicators use published numbers: tipping-element thresholds from Armstrong McKay et al. (2022), except warm-water coral reefs from the [Global Tipping Points Report 2025](https://global-tipping-points.org/) (central estimate 1.2 °C, range 1.0–1.5 °C), extreme-heat frequencies from IPCC AR6 WGI Figure SPM.6, sea-level ranges from IPCC AR6 WGI Chapter 9, Arctic sea ice from NSIDC and Poltronieri et al. (2024), and carbon budgets from Indicators of Global Climate Change 2025. Today's readouts also show observed values beside the model: global temperature for January to September 2026 from the [WMO State of the Climate Update for COP31](https://wmo.int/resources/publication-series/state-of-climate-update-cop/state-of-climate-update-cop31), atmospheric CO₂ for 2026 from the [Global Carbon Budget 2026](https://globalcarbonbudget.org/), and the 2026 Arctic sea-ice minimum from [NASA and NSIDC](https://science.nasa.gov/science-research/earth-science/climate-science/sea-ice/arctic-sea-ice-2026-min/). The full list with links is in the page under "Methods & sources".

## Known limits

- This is an emulator-driven view. It is not a full Earth system model and not an operational digital twin.
- FaIR's median puts warming in 2025 at 1.36 °C, close to the 1.37 °C of human-caused warming in Indicators of Global Climate Change 2025. On the current trend it then warms by 0.22 °C per decade over 2026–2036, slower than the 0.27 °C per decade IGCC measured for 2016–2025. The median therefore crosses 1.5 °C in 2032, about two years after IGCC's estimate of around 2030, and the page shows both.
- How fast air pollution falls as fossil fuel use falls is an assumption of this project. It moves the peak of deep-mitigation pathways by a few tenths of a degree.
- Regional patterns are fixed factors times global mean warming. They do not capture changes in circulation.
- Future national emissions keep each country's 2025 share of the global total.
- The 30 m Landsat imagery is a mosaic from around 2000, so cities, forests and coasts appear as they were then. The story photographs show the places, not the model.
- The street map shows the world as mapped today, over a photograph of about 2000. It comes from OpenFreeMap's public server, which runs without a service guarantee; when it does not answer, zooming stops at the imagery. Names on the map are in English: the English name where the map data has one, else the name in Latin letters. A name the data gives only in Cyrillic, Greek or Hangul is spelled out letter by letter, roughly; a name only in another writing (Chinese, Japanese, Arabic, Thai and others) gets no label, so in those countries the small places, which rarely carry an English name in the data, stay unnamed. `?lang=ko` (or another two-letter code) asks for that language instead, with local names where it is missing.
- Buildings are their mapped footprints lifted to their mapped height, with flat roofs. A building with no recorded height is drawn about 5 m tall, and a structure that is not mapped as a building, such as the upper part of some towers, does not stand up. The ground is flat: hills are not raised. Landmarks are chosen by how many languages the map names a place in, which favours places known abroad.
- The arcade finds its places in the map data: a landmark becomes a paddle only if it is mapped as one building, wider than it is tall and whole inside one map tile; runways, street grids and the Sphere are read the same way, and launch pads come from a short list in the code. Where the data lack these, no coin appears. Places of worship, of burial and remembrance, and royal houses are named and built like other landmarks, but no game is played on them. Stages, totals and souvenirs stay in the browser's storage on the device, and clearing the browser's data removes them. The boards are shared (on the live page since 19 December 2026): a small service (`server/`, a Cloudflare Worker over a database) keeps the fifty best lines of each place, and a name, total, stage and line written there are shown to everyone; without a name nothing is sent. A name is not checked against any account. A score is reckoned in the browser, so a shared board cannot be made proof against a player who alters the page. How hard each ladder gets was set with programs that play the games the way people do (a little early or late, sometimes wrong), at six stages of a ladder; nobody has yet played a ladder through by hand, the sound has not been judged by ear, and the touch controls have not been tried on a real phone. The search box finds only what it knows: a village, a street or a building outside the arcade's list is not found, a town is found by its English name or, for the larger ones, its Korean name, and two towns of one name are told apart only by the country code beside them. Four games were asked for by name and stand at their places: MATRYOSHKA RUSH (Arbat Street in Moscow, Nevsky Prospekt in Saint Petersburg), made to be the fastest and hardest game of the arcade, BIG CATCH (Funafuti Lagoon, Tuvalu), SUSHI RUSH (Tsukiji Outer Market, Tokyo), and PENALTY PANIC at the largest football ground of each country that won one of the last three men's World Cups (Camp Nou for Spain, 2026; Estadio Monumental for Argentina, 2022; Stade de France for France, 2018). Camp Nou is counted by the capacity it is being rebuilt to; while the work goes on, fewer seats are open there than at the Santiago Bernabéu. No team, player or emblem appears in that game. Eleven more places were asked for by name, on three campuses. At the University of Seoul: POND ANGLER on Haneul Pond (strike when the float goes under, follow the fish, and at the third slip the angler is in the pond). At KAIST in Daejeon, eight: DUCK POND NET at its duck pond (a net thrown ahead of a duck, which is ringed and let go; the white geese of the campus are not to be netted), THIRTY OR LESS from the main gate (ride to class in time without staying over 30 km/h, and wait where geese cross), CUE LAB (pocket billiards, worked out ball by ball), PROBABILITY POKER (five-card draw, measured against a player who keeps the sensible cards, so that a stage can always be cleared), TWO-DIGIT PLUS and TWO-DIGIT TIMES, GRID SUDOKU by the library and SMOG INVADERS by the satellite research centre. By the University of British Columbia: RAMEN RUSH on University Boulevard (toppings in the order shown) and MAPLE HEIST in Pacific Spirit Park beside the campus (a board game: tap the maples, carry the sap past the rangers, boil it into treats). The positions are those of the map; the 30 km/h limit is as it was given to us, not checked against the campus rules; nothing in these games is a real shop, team or person. Eight more games that need nothing from the map (SKY STACK, ARCH FLIGHT, STREET HOP, GREAT RALLY, METRO LINE, POWER GRID, FORMULA RUSH, RHYTHM ROW) are in the code and are played by the checks, but the list of their places is still under review, so they can be tried only on test benches by Seoul City Hall, at an address that asks for them (`?lab=1`). The cards about the climate that the arcade shows on a trip hold no figure of their own: each is written from what the page already works out for the place (the regional pattern of warming and rainfall, the pathways, the nearest tipping element, the country's emissions) or for the world, and a card about the world says so; a place's country is known only for the places of the list. After a cleared stage the arcade does what the player chose last, and at first that is staying for the next stage: a ladder is short now, and its last stages are worth the most. A player who only travels still meets the low stages everywhere. The two lines under the player are written from the same figures as the cards, and say `Global` or `Arctic` where the figure is not the place's own. `?arcade=off` leaves the arcade out.
- The universities are a list the owner of the site had made, not a ranking of this page. Each point lies inside the grounds that OpenStreetMap draws for the university, or at one of its buildings, and 100 m or more from every place of worship, burial ground, tomb and war memorial that the map shows (a plaque, a bust or a statue of a person was not counted); a Sudoku board is 540 m wide, so on an old campus it reaches over such places nearby. A symbol is the one the university names for itself or one the map shows on its grounds (a statue, a gate, a tower); the goose of KAIST is a campus habit, not an official symbol. Nobody at these universities has reviewed any of it. A wide landmark that the map finds within 600 m of the middle of such a campus is played as the symbol too, which can reach a building just outside the grounds.
- Probabilities describe uncertainty in the climate response for a given pathway. They say nothing about which pathway the world will follow.

## Research with Claude, AI researcher

Claude is an AI model made by Anthropic. In this project it worked as an AI researcher under SESU's direction and wrote the page, the engine port and the data preparation. The tests above are the evidence that the engine matches FaIR. If you find an error, please open an issue.

## Licence

Code is licensed under the Apache License 2.0; see `LICENSE` and `NOTICE`. Third-party data keeps the licences listed above.

The SESU name and logo (`brand/`, `docs/img/sesu_logo.png`) are trademarks of SESU Co., Ltd. They are not covered by the Apache licence.
