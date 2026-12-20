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
- Play the arcade. Small games in the style of old machines are played on the real map, each where it belongs: slide a wide landmark as the paddle of CARBON BREAKER or the gun of SMOG INVADERS, solve GRID SUDOKU on a street grid, trade shots across a launch site in LAUNCH DUEL, fly the rings and land on a real runway in SKY PILOT, and climb the Sphere in Las Vegas, slide off it and dive into a pool in SPHERE CLIMB + DIVE. Every place has a ladder of its own, 10 to 20 stages long: a stage is short, each is harder than the one before and worth a quarter more, a cleared stage is banked and a failed one can be tried again, and the stage you reached is kept. In every game things lie about to be picked up for points (a sun, a leaf, a battery), more of them and more often the better ones the higher the stage; every cleared stage brings a souvenir, and the last one the trophy of the place. Every place of the list has a trophy of its own, 384 in all and no two alike (a tower in the rain under an umbrella, a goose in a lab coat, a ball with a crown); it shows from the ground up as the ladder is climbed, and MY TROPHIES in the menu shows the ones you have. A coin appears on the map where a game waits, and the menu lists places to start from, each with its board. The stage and the totals are kept in your browser; under an @name of your choice the best total of a place, the stage it reached and a line of your own go on that place's board, which shows the fifty best of everyone who plays, and a name that could be an Instagram name opens that page. SHARE, after any cleared stage, makes a card for Instagram, as a post (4:5) or a story (9:16): the place and the game, a picture of your best run there (the screen at the moment the best total was set), the trophy, as much of it as is won, your stage, score, name and rank on the board, who is next above you, and where to play. On a phone the card goes to the share sheet, where Instagram is one of the choices; on a computer it is saved, to be posted by hand. What is copied goes with the picture: for a post the words, to be pasted as the caption, and for a story the link, to be pasted into a Link sticker; COPY LINK copies the link at any time. The link flies whoever opens it to the same place and tells them the total to beat. A second card shows all your trophies. Nothing is posted for you. After a cleared stage a card says one thing about the climate of the place, and you can stay for the next stage or fly on to the nearest place that your trip has not been to; while a stage is played, two lines under what you steer say where this is, how much it has warmed, and the one thing that says most about the climate there.
- Play in a capital. A landmark in each of 150 capitals has a game that suits it: SKY STACK at a tower, TOWER CLIMB up a dome or a stairway (past closed shutters, ahead of rising water), STREET HOP at a crossing or a bridge, GREAT RALLY at a stadium, RHYTHM ROW on the water, METRO LINE at a station, ARCH FLIGHT through a gate, CARBON BREAKER or SMOG INVADERS at a hall, POWER GRID where the power is clean, GRID SUDOKU on a planned street grid, and SKY PILOT where the capital's landmark is its runway.
- Play at a university. Each of 100 universities around the world has a Sudoku on its grounds. At the 24 of them that stand among the first 25 of the [QS World University Rankings 2027](https://www.qs.com/en-us/insights/qs-world-university-rankings), and at four more that the owner of the site named (Seoul National University, Yonsei University, Korea University and KAIST), it is HARD SUDOKU: 26 empty squares at the first stage and more than 50 at the last, on a ladder of 20 stages. At 93 of them a second game stands beside the Sudoku, the one the list gives the university (a circuit to wire at MIT, a rally at Yonsei, a cheering rhythm at Korea University, salmon swimming upstream at UBC). At twelve universities a further game has the symbol of the place for its landmark: a tiger, a lion, an eagle, a hawk on its column, a red gate, a tower, a clock tower or a dome; the shooting game at KAIST has a goose. The symbols are plain drawings of pixels made for this page, not the emblem, logo or mascot of a university, and not a copy of a statue. The arcade's menu shows the places you have begun and the nearest ones; the others are found by name.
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
node tests/test_guard.js
```

The first three test the climate model. The next two test the tile arithmetic of the imagery and the street map, the vector tile reader, the single-precision placement of the map near the ground, and the buildings: roof triangles, wall directions, landmarks and the meshes handed to the page. The sixth checks the arcade: the pixel font, names, ladders and boards, what can be picked up and the souvenirs, the long list of places and the trophies (one for each place, no two alike), and each of the thirty-three games played by a program at the first, a middle and the last stage of a ladder, against a stand-in screen and map (a careful player clears the stage, an absent one fails it, a stage asks more the higher it stands, every Sudoku has one answer, an autopilot flies the rings and lands, a shot at goal does what it was judged to do when it was struck); in every game it also checks that what lies about can be taken and that the game says where its player stands. The seventh runs the board service's own code against an SQLite database: what is written, what is refused, the fifty best, the daily limit, and that the service allows exactly what the page can bank by each stage. The eighth checks the cards about the climate of a place and the two lines for under the player: which cards a place gets, what they say for given figures, and that a card or a line about the whole world says so. The ninth checks the search box's finding: how what is typed is compared (case, accents, `St.` for `Saint`), that the places of the arcade are found by city, campus, landmark and game in English and in Korean, that a town brings the games around it, and the list of towns itself.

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

## Keeping the site

- **Visits are counted** with Cloudflare Web Analytics since 20 December 2026: one script from Cloudflare, and by Cloudflare's account no cookie, nothing kept in the browser and no address stored. A public build carries the site tag written in `build.py` (`COUNT`; `--analytics none` leaves it out); a private build carries none. The page says what is counted, under Methods.
- **The keeper's view of the boards** opens with `?keeper=1` in the address. It reads the board of every place, lists every line, newest first, and takes a line off with the key of the board service (`ADMIN_KEY`, see `server/README.md`). The key is typed by the keeper, kept nowhere, and sent to the board service alone; without it the view changes nothing.
- **Where the page runs.** A copy served from another address, or the page inside the frame of a site that is not SESU's, does not start and says where the original is (`src/guard.js`; `build.py --hosts` adds hosts, for a build made for an exhibition). This stops the mirror that copies a page whole and the portal that wraps it in a frame. It is not a lock: anyone who changes the code can take the check out.
- **Crawlers.** `robots.txt` (written from `src/robots.txt`) lets search engines in and asks the crawlers that gather training data for AI models to stay out, by name and by a content signal; the page carries the same wish in its head. These are requests. A crawler that does not honour them is not stopped by them: stopping one takes a server in front of the site that refuses it, and GitHub Pages is not one.

`node tests/test_guard.js` checks where the page may start, and the keeper's reading and taking off against the board service's own code.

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
| Positions of the universities and of their landmarks (`src/campus.js`), of the capitals' landmarks and their runways, and of the universities' second games (`src/world.js`) | [OpenStreetMap](https://www.openstreetmap.org/copyright), looked up with Nominatim and Overpass in December 2026 | © OpenStreetMap contributors, Open Database Licence |
| Which universities have the hard Sudoku | [QS World University Rankings 2027](https://www.qs.com/en-us/insights/qs-world-university-rankings), the first 25; and four named by the owner of the site | the ranks are QS's; only the order is used |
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
- The arcade finds its places in the map data: a landmark becomes a paddle only if it is mapped as one building, wider than it is tall and whole inside one map tile; runways, street grids and the Sphere are read the same way, and launch pads come from a short list in the code. Where the data lack these, no coin appears. Places of worship, of burial and remembrance, and royal houses are named and built like other landmarks, but no game is played on them. Stages, totals and souvenirs stay in the browser's storage on the device, and clearing the browser's data removes them. The boards are shared (on the live page since 19 December 2026): a small service (`server/`, a Cloudflare Worker over a database) keeps the fifty best lines of each place, and a name, total, stage and line written there are shown to everyone; without a name nothing is sent. A name is not checked against any account. A score is reckoned in the browser, so a shared board cannot be made proof against a player who alters the page. How hard each ladder gets was set with programs that play the games the way people do (a little early or late, sometimes wrong), at six stages of a ladder; nobody has yet played a ladder through by hand, the sound has not been judged by ear, and the touch controls have not been tried on a real phone. The search box finds only what it knows: a village, a street or a building outside the arcade's list is not found, a town is found by its English name or, for the larger ones, its Korean name, and two towns of one name are told apart only by the country code beside them. Four games were asked for by name and stand at their places: MATRYOSHKA RUSH (Arbat Street in Moscow, Nevsky Prospekt in Saint Petersburg), made to be the fastest and hardest game of the arcade, BIG CATCH (Funafuti Lagoon, Tuvalu), SUSHI RUSH (Tsukiji Outer Market, Tokyo), and PENALTY PANIC at the largest football ground of each country that won one of the last three men's World Cups (Camp Nou for Spain, 2026; Estadio Monumental for Argentina, 2022; Stade de France for France, 2018). Camp Nou is counted by the capacity it is being rebuilt to; while the work goes on, fewer seats are open there than at the Santiago Bernabéu. No team, player or emblem appears in that game. Eleven more places were asked for by name, on three campuses. At the University of Seoul: POND ANGLER on Haneul Pond (strike when the float goes under, follow the fish, and at the third slip the angler is in the pond). At KAIST in Daejeon, eight: DUCK POND NET at its duck pond (a net thrown ahead of a duck, which is ringed and let go; the white geese of the campus are not to be netted), THIRTY OR LESS from the main gate (ride to class in time without staying over 30 km/h, and wait where geese cross), CUE LAB (pocket billiards, worked out ball by ball), PROBABILITY POKER (five-card draw, measured against a player who keeps the sensible cards, so that a stage can always be cleared), TWO-DIGIT PLUS and TWO-DIGIT TIMES, GRID SUDOKU by the library and SMOG INVADERS by the satellite research centre. By the University of British Columbia: RAMEN RUSH on University Boulevard (toppings in the order shown) and MAPLE HEIST in Pacific Spirit Park beside the campus (a board game: tap the maples, carry the sap past the rangers, boil it into treats). The positions are those of the map; the 30 km/h limit is as it was given to us, not checked against the campus rules; nothing in these games is a real shop, team or person. Nine games that need nothing from the map (SKY STACK, ARCH FLIGHT, STREET HOP, TOWER CLIMB, GREAT RALLY, METRO LINE, POWER GRID, FORMULA RUSH, RHYTHM ROW) stand at the places of the long list; every game can also be tried on a test bench by Seoul City Hall, at an address that asks for them (`?lab=1`). The cards about the climate that the arcade shows on a trip hold no figure of their own: each is written from what the page already works out for the place (the regional pattern of warming and rainfall, the pathways, the nearest tipping element, the country's emissions) or for the world, and a card about the world says so; a place's country is known only for the places of the list. After a cleared stage the arcade does what the player chose last, and at first that is staying for the next stage: a ladder is short now, and its last stages are worth the most. A player who only travels still meets the low stages everywhere. The two lines under the player are written from the same figures as the cards, and say `Global` or `Arctic` where the figure is not the place's own. `?arcade=off` leaves the arcade out.
- The long list (a landmark in each of 150 capitals, and the game of each university) was drawn up for the owner of the site and approved by the owner as a table; it is a choice, not a ranking, and nobody in these cities or at these universities has reviewed it. A capital's point is the landmark as OpenStreetMap has it (for an airport, the middle of its longest runway, with the runway's length and bearing, so that the flying game does not depend on what a map tile holds). The games stand over their places and use nothing of the buildings: a hall or a bridge in a landmark game is a drawing, not the building, and what the map itself finds at the same spot is not offered a second time. No place of the list is a place of worship or of remembrance or a palace, and none stands within 40 m of one that the map shows (a plaque, a bust, a statue or a stele was not counted); the four Sudoku boards among the capitals stand 100 m or more from them. Three landmarks of the table were changed for this reason: in Kathmandu the game is at the Ghantaghar clock tower, not at Dharahara, where the remains of the tower that fell in 2015 are kept in memory of the dead; in Santo Domingo it is at the Obelisco Hembra, not at the obelisk that carries the mural for the Mirabal sisters; and on the Rideau Canal in Ottawa it is at the Corktown Footbridge, not at the locks beside the memorial busts. Six more points were moved away, most by a few tens of metres, from a temple, a church, a mosque or a cenotaph (Bangkok, Islamabad, Berlin, Copenhagen, Valletta, Bridgetown). Three halls of the list carry the word palace in their names (a house of culture and science in Warsaw, a congress centre in Sofia, the parliament building in Bucharest), and Kokhi Navruz in Dushanbe, a hall of state receptions and a teahouse, is mapped as one; none is a royal house. A university's second game stands 110 to 150 m from its Sudoku, on the side farthest from any place of worship or remembrance (136 m or more from each); these points were not each checked to lie inside the grounds. The trophies are drawings made for this page from parts (a body, an outfit, colours); none is a copy of a logo, a mascot, a statue or a building's design, and the gate in the trophy of Seoul National University is a plain gate, not the university's own. The picture of the best run is taken from the screen when a cleared stage sets a new best total; it is kept in the browser only (for the six places played last, about 100 KB each) and leaves the device only on a card that the player shares or saves. A card is made in the browser; the page cannot post to Instagram, and sends the card nowhere. A link written in the caption of a post is plain text on Instagram for most accounts, and the Link sticker of a story is where one can be tapped (guides to Instagram read in December 2026 say so; the page cannot check it): that is why the card prints the address, and why the link is copied for a story. The link in the words of a card names the player and the total to beat (`?play=…&vs=name~total`); whoever opens it sees that name and number, which nobody has checked. The cards, the share panel and the trophies have been looked at on a computer and at the size of a phone in a test browser, not yet on a real phone, where the share sheet decides what Instagram receives.
- The universities are a list the owner of the site had made, not a ranking of this page. Each point lies inside the grounds that OpenStreetMap draws for the university, or at one of its buildings, and 100 m or more from every place of worship, burial ground, tomb and war memorial that the map shows (a plaque, a bust or a statue of a person was not counted); a Sudoku board is 540 m wide, so on an old campus it reaches over such places nearby. A symbol is the one the university names for itself or one the map shows on its grounds (a statue, a gate, a tower); the goose of KAIST is a campus habit, not an official symbol. Nobody at these universities has reviewed any of it. A landmark that the map itself finds near a campus (a station, a museum, a hall) is played as the building it is, as before.
- Probabilities describe uncertainty in the climate response for a given pathway. They say nothing about which pathway the world will follow.

## Research with Claude, AI researcher

Claude is an AI model made by Anthropic. In this project it worked as an AI researcher under SESU's direction and wrote the page, the engine port and the data preparation. The tests above are the evidence that the engine matches FaIR. If you find an error, please open an issue.

## Licence

Code is licensed under the Apache License 2.0; see `LICENSE` and `NOTICE`. Third-party data keeps the licences listed above.

The SESU name and logo (`brand/`, `docs/img/sesu_logo.png`) are trademarks of SESU Co., Ltd. They are not covered by the Apache licence.
