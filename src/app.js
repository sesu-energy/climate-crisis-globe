/* ------------------------------------------------------------------ application */
const $ = function (id) { return document.getElementById(id); };
const AP = '';                  /* where the data and img folders are, relative to this page; the preview build sets '../' */
const Y0 = 1850, YN = 2026, Y1 = 2100, NALL = Y1 - Y0 + 1, NH = YN - Y0, NF = Y1 - YN + 1;
/* YN is the first model year, where the ensemble's stored state and the pathways begin. TODAY is the year the page
   opens on and labels 'today'. Move TODAY each January (tools/ANNUAL_UPDATE.md); YN changes only with a new FaIR export. */
const TODAY = 2026;
function num(v, d) { if (!isFinite(v)) return '–'; const s = Math.abs(v).toFixed(d == null ? 1 : d); return (v < 0 && +s !== 0 ? '−' : '') + s; }
function signed(v, d) { const s = num(v, d); return v >= 0 || s.charAt(0) !== '−' ? '+' + s : s; }
function lerpArr(a, x) { const i = Math.max(0, Math.min(a.length - 1, x)), i0 = Math.floor(i), i1 = Math.min(a.length - 1, i0 + 1); return a[i0] + (a[i1] - a[i0]) * (i - i0); }
function pw(an, x) { if (x <= an[0][0]) return an[0][1]; for (let i = 1; i < an.length; i++) if (x <= an[i][0]) return an[i - 1][1] + (an[i][1] - an[i - 1][1]) * (x - an[i - 1][0]) / (an[i][0] - an[i - 1][0]); return an[an.length - 1][1]; }
function regionName(n) {
  return n.replace('West&Central', 'West and Central').replace('N.W.', 'North-West ').replace('N.E.', 'North-East ').replace('S.W.', 'South-West ').replace('S.E.', 'South-East ')
    .replace('W.C.', 'West Central ').replace('E.C.', 'East Central ').replace(/^N\./, 'North ').replace(/^S\./, 'South ').replace(/^E\./, 'East ').replace(/^W\./, 'West ').replace(/^C\./, 'Central ')
    .replace(/[.-]/g, ' ').replace(/\s+/g, ' ').trim();
}
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

const SC = {
  trend: { name: 'Current trend', short: 'Trend', color: '#338ced', desc: 'Policies stay as they are today. Fossil CO₂ peaks in 2028 and falls slowly, to 20 Gt a year by 2100. Methane, deforestation and industry follow current trends.' },
  max: { name: 'Renewables + capture only', short: 'RE + capture', color: '#e76624', desc: 'Clean power, carbon capture and removal grow at their realistic maximum. Transport, heating, industry, methane and forests stay on the current trend. Warming slows but does not stop.' },
  plan: { name: 'Integrated strategy', short: 'Strategy', color: '#00a888', desc: 'Every lever together: net-zero CO₂ in 2054, methane down 44% by 2050, forests turned into a sink, 5 Gt of CO₂ removed a year by 2100. Warming peaks, then eases.' },
  custom: { name: 'Your pathway', short: 'Yours', color: '#d28e05', desc: 'Set each lever yourself. 0% is the current trend and 100% the integrated strategy. The top of each slider is the ceiling found in the literature.' }
};
const LEVERS = [
  { id: 'power', label: 'Clean electricity', hint: 'Solar, wind, storage, grids and nuclear replacing fossil power' },
  { id: 'elec', label: 'Electrification', hint: 'Electric vehicles, heat pumps, electric industrial heat' },
  { id: 'eff', label: 'Efficiency and demand', hint: 'Buildings, appliances, materials, travel demand' },
  { id: 'ind', label: 'Industry and clean fuels', hint: 'Hydrogen and new processes for steel, cement, chemicals' },
  { id: 'ccs', label: 'Carbon capture at source', hint: 'Capture on cement, chemicals and remaining fossil plants' },
  { id: 'cdr', label: 'Carbon removal', hint: 'Durable removal from the air: DACCS, BECCS, biochar, weathering' },
  { id: 'ch4', label: 'Methane', hint: 'Leaks from oil, gas and coal; livestock; waste' },
  { id: 'land', label: 'Forests and land', hint: 'Ending deforestation, restoring forests and peat' },
  { id: 'other', label: 'N₂O and F-gases', hint: 'Fertiliser management, refrigerants' },
  { id: 'delay', label: 'Delay before action starts', hint: 'Years lost before the levers begin to move', years: true }
];
const LAYERS = [['temp', 'Temperature', '#e87a40'], ['rain', 'Rainfall', '#1f8f86'], ['nowC', 'Clouds & rain now', '#dfeaf6'], ['nowT', 'Temperature now', '#f4a650'], ['wind', 'Winds', '#9edbff'], ['ocean', 'Ocean currents', '#40ffd1'], ['co2', 'CO₂ plumes', '#c98bff'],
  ['ice', 'Sea ice', '#dcecff'], ['reefs', 'Coral reefs', '#1af2cc'], ['tipping', 'Tipping elements', '#fbb315'], ['night', 'Night lights', '#ffd27a'], ['borders', 'Borders', '#ffffff']];
/* threshold ranges: Armstrong McKay et al. 2022, except warm-water coral reefs from the Global Tipping Points Report 2025;
   global warming in degC, central estimate (minimum to maximum) */
const TIPS = [
  { n: 'Greenland ice sheet', lon: -42, lat: 72, b: 1.5, lo: 0.8, hi: 3.0 }, { n: 'West Antarctic ice sheet', lon: -105, lat: -79, b: 1.5, lo: 1.0, hi: 3.0 },
  { n: 'Warm-water coral reefs', lon: 148, lat: -17, b: 1.2, lo: 1.0, hi: 1.5 }, { n: 'Boreal permafrost, abrupt thaw', lon: 115, lat: 66, b: 1.5, lo: 1.0, hi: 2.3 },
  { n: 'Barents Sea ice', lon: 40, lat: 76, b: 1.6, lo: 1.5, hi: 1.7 }, { n: 'Labrador–Irminger Sea convection', lon: -48, lat: 58, b: 1.8, lo: 1.1, hi: 3.8 },
  { n: 'Mountain glaciers', lon: 84, lat: 30, b: 2.0, lo: 1.5, hi: 3.0 }, { n: 'West African monsoon', lon: 2, lat: 14, b: 2.8, lo: 2.0, hi: 3.5 },
  { n: 'East Antarctic subglacial basins', lon: 125, lat: -71, b: 3.0, lo: 2.0, hi: 6.0 }, { n: 'Amazon rainforest', lon: -62, lat: -5, b: 3.5, lo: 2.0, hi: 6.0 },
  { n: 'Atlantic overturning circulation', lon: -32, lat: 38, b: 4.0, lo: 1.4, hi: 8.0 }, { n: 'Boreal forest, southern dieback', lon: -100, lat: 55, b: 4.0, lo: 1.4, hi: 5.0 },
  { n: 'Boreal permafrost, collapse', lon: 140, lat: 68, b: 4.0, lo: 3.0, hi: 6.0 }
];
const SOURCES = [
  ['FaIR v2.2.5 climate model, source code (OMS-NetZero/FAIR)', 'https://github.com/OMS-NetZero/FAIR'],
  ['Smith et al. 2024, fair-calibrate v1.4.1, Geoscientific Model Development 17', 'https://doi.org/10.5194/gmd-17-8569-2024'],
  ['IPCC WGI Atlas: CMIP6 temperature and precipitation aggregated on the AR6 reference regions', 'https://github.com/IPCC-WG1/Atlas'],
  ['Forster et al. 2026, Indicators of Global Climate Change 2025, Earth System Science Data 18', 'https://doi.org/10.5194/essd-18-3889-2026'],
  ['Global Carbon Project, Global Carbon Budget 2026', 'https://globalcarbonbudget.org/'],
  ['Our World in Data, CO₂ and greenhouse gas emissions dataset', 'https://github.com/owid/co2-data'],
  ['IPCC AR6 Working Group I, Summary for Policymakers (Figure SPM.6 for extremes)', 'https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/'],
  ['IPCC AR6 Working Group I, Chapter 9 (sea-level projections)', 'https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-9/'],
  ['IPCC Special Report on Global Warming of 1.5 °C, Summary for Policymakers', 'https://www.ipcc.ch/sr15/chapter/spm/'],
  ['Armstrong McKay et al. 2022, Exceeding 1.5 °C global warming could trigger multiple climate tipping points, Science 377', 'https://doi.org/10.1126/science.abn7950'],
  ['Lenton et al. 2025, Global Tipping Points Report 2025, University of Exeter (warm-water coral reefs)', 'https://global-tipping-points.org/'],
  ['WMO, State of the Climate Update for COP31, 9 November 2026', 'https://wmo.int/resources/publication-series/state-of-climate-update-cop/state-of-climate-update-cop31'],
  ['Poltronieri et al. 2024, Arctic summer sea ice loss will accelerate in coming decades, Environmental Research Letters 19', 'https://doi.org/10.1088/1748-9326/ad5194'],
  ['NSIDC, Sea Ice Today', 'https://nsidc.org/sea-ice-today'],
  ['NASA and NSIDC, Arctic sea ice reaches 2026 annual minimum extent', 'https://science.nasa.gov/science-research/earth-science/climate-science/sea-ice/arctic-sea-ice-2026-min/'],
  ['NASA Global Imagery Browse Services (GIBS): Blue Marble shaded relief and bathymetry (500 m), Black Marble 2016 and Landsat Global WELD annual mosaic', 'https://nasa-gibs.github.io/gibs-api-docs/'],
  ['OpenStreetMap contributors: the data of the street map below the imagery (Open Database Licence)', 'https://www.openstreetmap.org/copyright'],
  ['OpenFreeMap: vector tiles of OpenStreetMap data in the OpenMapTiles schema', 'https://openfreemap.org/'],
  ['GeoNames: the names and positions of the towns the search box finds (CC BY 4.0)', 'https://www.geonames.org/'],
  ['NASA Scientific Visualization Studio, Deep Star Maps 2020: the Milky Way background (Gaia DR2 stars, without the Hipparcos and Tycho stars)', 'https://svs.gsfc.nasa.gov/4851/'],
  ['Yale Bright Star Catalogue, 5th revised edition (Hoffleit & Warren 1991): the stars brighter than magnitude 6, as JSON by B. Wade (MIT)', 'https://github.com/brettonw/YaleBrightStarCatalog'],
  ['NASA Image and Video Library: the photographs in the stories (credits in each story)', 'https://images.nasa.gov/'],
  ['NASA Earth Observatory: Blue Marble Next Generation (April 2004) and topography, used if the imagery service cannot be reached', 'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/'],
  ['NASA Earth Observatory: Earth at Night (Black Marble) 2016', 'https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps'],
  ['NOAA GFS wind and OSCAR ocean-current samples, as packaged in cambecc/earth', 'https://github.com/cambecc/earth'],
  ['MET Norway, Locationforecast 2.0: the weather shown for the place in view (data from MET Norway, CC BY 4.0)', 'https://api.met.no/doc/License'],
  ['NOAA Global Forecast System, read from NOAA Open Data Dissemination: the winds now and the live maps of temperature, cloud, rain and snow (open data; this page reads and redraws it, and is not affiliated with NOAA)', 'https://registry.opendata.aws/noaa-gfs-bdp-pds/'],
  ['GDACS, the Global Disaster Alert and Coordination System of the United Nations and the European Commission: orange and red alerts', 'https://www.gdacs.org/'],
  ['U.S. Geological Survey, Earthquake Hazards Program: earthquakes of magnitude 6 and more', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php'],
  ['U.S. National Weather Service: severe and extreme warnings in force, for places in the United States', 'https://www.weather.gov/documentation/services-web-api'],
  ['Photon, the open search service of komoot: places found by name where the page’s own lists do not hold them (data © OpenStreetMap contributors, ODbL)', 'https://photon.komoot.io/'],
  ['Time zones of places: tz-lookup by PhotoStructure (CC0), made from timezone-boundary-builder, which is built on OpenStreetMap data (ODbL)', 'https://github.com/photostructure/tz-lookup'],
  ['Copernicus Sentinel-2 cloud-free mosaic at 10 m and terrain heights, as tiles by Mapterhorn: the photograph from about 600 km down, and the relief of the ground. Contains modified Copernicus Sentinel data. The heights are Copernicus GLO-30 (DLR and Airbus, provided under Copernicus by the European Union and ESA) and, where finer, open national surveys (among them the USGS, swisstopo and the Geospatial Information Authority of Japan); in Switzerland the photograph is SWISSIMAGE of swisstopo. Mapterhorn lists every source and its licence', 'https://mapterhorn.com/attribution'],
  ['Natural Earth: land outline, coastlines, borders and reefs (public domain)', 'https://www.naturalearthdata.com/'],
  ['three.js r187 (MIT licence), loaded from cdnjs', 'https://threejs.org/'],
];
/* observed values shown beside the model in today's readouts; refresh them each year (tools/ANNUAL_UPDATE.md) */
const OBS = {
  t: 1.47, tLabel: 'January–September 2026', tSrc: 'WMO',
  co2: 427.7, co2Label: '2026', co2Src: 'Global Carbon Budget 2026',
  ice: 4.6, iceLabel: '2026',
  x15: 'around 2030', x15Src: 'IGCC 2025'
};
/* places to visit, each with a NASA photograph (images.nasa.gov) and live numbers from the model */
const STORIES = [
  { id: 'mongolia', aka: '몽골 울란바토르 ulaanbaatar coal emissions', kick: 'Emissions', name: 'Mongolia', place: 'Ulaanbaatar', lon: 106.92, lat: 47.92, range: 0.03, cc: 'MN', facts: 'emissions',
    cap: 'Ulaanbaatar at about 12:42 a.m. local time on 14 March 2026, photographed from the International Space Station.', credit: 'NASA/Jessica Meir', nasa: 'iss074e0381391' },
  { id: 'himalaya', aka: '히말라야 빙하 에베레스트 himalaya everest glacier', kick: 'Tipping element', name: 'Mountain glaciers', place: 'Mount Everest, Himalaya', lon: 86.925, lat: 27.988, range: 0.035, tip: 6,
    cap: 'Clouds gather on Nepal’s side of the Himalaya, with Mount Everest at the centre. Photographed from the International Space Station on 13 April 2023.', credit: 'NASA', nasa: 'iss069e003192' },
  { id: 'permafrost', aka: '영구동토 시베리아 siberia lena tundra', kick: 'Tipping element', name: 'Boreal permafrost', place: 'Lena River delta, Siberia', lon: 126.15, lat: 72.2, range: 0.07, tip: 3,
    cap: 'The Lena River delta on 27 July 2000, in a false-colour Landsat 7 image.', credit: 'NASA', nasa: 'GSFC_20171208_Archive_e002160' },
  { id: 'seaice', aka: '북극 해빙 arctic ice', kick: 'Tipping element', name: 'Arctic sea ice', place: 'Chukchi Sea', lon: -166, lat: 72.5, range: 0.12, tip: 4, facts: 'ice',
    cap: 'Melt ponds on sea ice in the Chukchi Sea on 4 July 2010, during NASA’s ICESCAPE mission. The people on the ice give the scale.', credit: 'NASA/Kathryn Hansen', nasa: '201007040006HQ' },
  { id: 'greenland', aka: '그린란드 빙상 ice sheet', kick: 'Tipping element', name: 'Greenland ice sheet', place: 'K.J.V. Steenstrup Glacier, south-east Greenland', lon: -34.57, lat: 66.53, range: 0.05, tip: 0,
    cap: 'Steenstrup Glacier on 11 September 2016, seen from a NASA Operation IceBridge flight, with the Denmark Strait behind.', credit: 'NASA/John Sonntag', nasa: 'GSFC_20171208_Archive_e000213' },
  { id: 'amazon', aka: '아마존 열대우림 rainforest brazil', kick: 'Tipping element', name: 'Amazon rainforest', place: 'Rondônia, Brazil', lon: -63.0, lat: -10.0, range: 0.05, tip: 9, facts: 'rain',
    cap: 'Forest cleared for farms along roads in Rondônia, western Brazil, photographed by the crew of Space Shuttle mission STS-46 in 1992.', credit: 'NASA', nasa: 'sts046-103-053' },
  { id: 'antarctica', aka: '남극 빙상 antarctic pine island glacier', kick: 'Tipping element', name: 'West Antarctic ice sheet', place: 'Pine Island Glacier', lon: -101.0, lat: -75.1, range: 0.09, tip: 1,
    cap: 'A rift spreading across the ice shelf of Pine Island Glacier, photographed from NASA’s DC-8 on 26 October 2011.', credit: 'NASA/DMS (Operation IceBridge)', nasa: 'GSFC_20171208_Archive_e001867' },
  { id: 'reef', aka: '산호초 대보초 coral great barrier reef australia', kick: 'Tipping element', name: 'Warm-water coral reefs', place: 'Great Barrier Reef, Queensland', lon: 145.4, lat: -15.6, range: 0.1, tip: 2, facts: 'reef',
    cap: 'The northern Great Barrier Reef along the Queensland coast, photographed by the crew of Space Shuttle mission STS-72 in January 1996.', credit: 'NASA', nasa: 'sts072-727-085' },
  { id: 'tuvalu', aka: '투발루 해수면 sea level island pacific', kick: 'Sea level', name: 'Tuvalu', place: 'Nukulaelae Atoll', lon: 179.81, lat: -9.38, range: 0.016, facts: 'sea',
    cap: 'Nukulaelae Atoll, with Niuoko, Tuvalu’s easternmost islet, photographed from the International Space Station on 4 September 2022.', credit: 'NASA', nasa: 'iss067e315980' }
];
const SL_HIST = [[1850, 0], [1901, 0], [1975, 89], [1995, 123], [2015, 191], [2025, 230]];   /* mm above 1901 */
const HEAT = [[0, 1], [1, 2.8], [1.5, 4.1], [2, 5.6], [4, 9.4]];
const BUDGET = { 15: 130, 17: 500, 20: 1050 };
/* monotone cubic (Fritsch-Carlson) through anchor points */
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; } const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  return function (x) {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
/* September Arctic sea-ice minimum, million km2, against global warming: pre-industrial guess, 1981-2010 mean, 2025, then the ice-free window */
const iceArea = monotone([0, 0.65, 1.36, 1.85, 2.2], [7.6, 6.22, 4.60, 1.0, 0]);

const loadbar = document.querySelector('#loadbar div'); let loaded = 0; const TOTAL = 15;
function tick() { loaded++; loadbar.style.width = Math.round(100 * loaded / TOTAL) + '%'; }
function getJSON(p) { return fetch(p).then(function (r) { if (!r.ok) throw new Error('could not load ' + p); return r.json(); }).then(function (j) { tick(); return j; }); }
function loadImg(p) { return new Promise(function (res, rej) { const im = new Image(); im.onload = function () { tick(); res(im); }; im.onerror = function () { rej(new Error('could not load ' + p)); }; im.src = p; }); }
function pixels(img) { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }

/* stand-in when the 3D view cannot start (no WebGL, or three.js blocked): the panels, charts and timeline still work */
function nullGlobe() {
  let cb = null, last = performance.now();
  return {
    view: { auto: false }, layers: {}, pick: function () { return null; }, project: function (lon, lat, out) { out.x = out.y = 0; out.visible = false; return out; },
    flyTo: function () { return Promise.resolve(false); }, startOpening: function () {}, holdData: function () {}, loadSky: function () {}, imagery: function () { return null; }, streets: function () { return null; }, buildings: function () { return null; }, altitudeKm: function () { return 0; }, defaultRange: function () { return 1; }, setFocus: function () {},
    resize: function () {}, setLayers: function () {}, setClimate: function () {}, setEmitters: function () {}, setPaused: function () {}, warm: function () {},
    pointScale: function () { return 1; }, emitterSize: function () { return 0; }, onFrame: function (f) { cb = f; },
    start: function () { requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; if (cb) cb(dt); }); }
  };
}
function fail(msg) { const l = $('loading'); l.hidden = false; $('loadmsg').textContent = msg; }
function breathe() { return new Promise(function (r) { setTimeout(r, 0); }); }          /* let the browser paint and answer between heavy start-up steps */
function pageLoaded() { return new Promise(function (r) { if (document.readyState === 'complete') r(); else window.addEventListener('load', function () { r(); }, { once: true }); }); }

(async function main() {
  let cfg, ens, regions, countries, vector, fmeta, places, im;
  { /* the page starts at home only (src/guard.js): not as a copy served from another address, and not inside a stranger's frame */
    let framed = false; const parents = []; try { framed = window.top !== window.self; } catch (e) { framed = true; }
    try { const a = location.ancestorOrigins; for (let i = 0; a && i < a.length; i++) parents.push(a[i]); } catch (e) { /* this browser does not say */ }
    const away = ccgAway(location, framed, parents, document.referrer, CCG_MORE); if (away) { ccgNotice(away); return; } }
  const threeLoad = import(THREE_URL).then(function (m) { THREE = m; }).catch(function () { THREE = null; });
  /* the coarse satellite base comes straight from NASA GIBS while the rest of the page loads; ?tiles=local reads a local copy for tests */
  const TILE_BASE = (function () { try { return new URLSearchParams(location.search).get('tiles') === 'local' ? 'tiles/' : null; } catch (e) { return null; } })();
  const baseTiles = baseTileList().map(function (t) {
    const blob = fetch(tileUrl(tileSource('day', t[0]), t[0], t[1], t[2], TILE_BASE), { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.blob(); });
    blob.catch(function () {}); return { row: t[1], col: t[2], blob: blob };
  });
  try {
    const jsonLoad = Promise.all(['engine', 'ensemble', 'regions', 'countries', 'vector', 'flow_meta', 'places'].map(function (n) { return getJSON(AP + 'data/' + n + '.json'); }));
    await pageLoaded(); await breathe();                 /* the page itself finishes loading first; images and the heavy work follow */
    const js = await jsonLoad;
    cfg = js[0]; ens = js[1]; regions = js[2]; countries = js[3]; vector = js[4]; fmeta = js[5]; places = js[6];
    const files = { night: 'earth_night.jpg', topo: 'earth_topo.jpg', mask: 'landmask.png', wind: 'wind.png', cur: 'currents.png', pattern: 'pattern_tas.png', regions: 'regions.png', precip: 'pattern_pr.png' };
    const keys = Object.keys(files), got = await Promise.all(keys.map(function (k) { return loadImg(AP + 'img/' + files[k]); })); im = {}; keys.forEach(function (k, i) { im[k] = got[i]; });
  } catch (e) { fail('The page could not load its data files (' + e.message + '). Reload to try again.'); return; }
  await threeLoad;
  try {

  /* ---- decode gridded fields ---- */
  const wd = pixels(im.wind), nw = 360 * 181, wind = { u: new Float32Array(nw), v: new Float32Array(nw) };
  for (let i = 0; i < nw; i++) { wind.u[i] = wd[i * 4] / 255 * fmeta.wind.scale + fmeta.wind.offset; wind.v[i] = wd[i * 4 + 1] / 255 * fmeta.wind.scale + fmeta.wind.offset; }
  const cd = pixels(im.cur), nc = 720 * 360, cur = { u: new Float32Array(nc), v: new Float32Array(nc), ok: new Uint8Array(nc) };
  for (let i = 0; i < nc; i++) { cur.u[i] = cd[i * 4] / 255 * fmeta.currents.scale + fmeta.currents.offset; cur.v[i] = cd[i * 4 + 1] / 255 * fmeta.currents.scale + fmeta.currents.offset; cur.ok[i] = cd[i * 4 + 2] > 127 ? 1 : 0; }
  const maskData = pixels(im.mask), patData = pixels(im.pattern), regData = pixels(im.regions), prData = pixels(im.precip);

  /* ---- climate engine and pathways ---- */
  const eng = FairEngine.create(ens, cfg), LM = makeLeverModel(cfg);
  const HQ = cfg.fair.S1, HIST = cfg.hist;
  const c26 = (function () { const a = ens.map(function (r) { return r.cc[4] + cfg.shared.cpe.CO2 * (r.st[0] + r.st[1] + r.st[2] + r.st[3]); }).sort(function (x, y) { return x - y; }); return FairEngine.quantile(a, 0.5); })();
  function makeSeries(path, res) {
    const s = { path: path, res: res }; ['q5', 'q17', 'q50', 'q83', 'q95', 'co2', 'net', 'fossil', 'luc', 'cdr', 'sl', 'cum', 'ice'].forEach(function (k) { s[k] = new Float32Array(NALL); });
    const tb = new Float64Array(NALL + 1);                       /* CO2 at the start of each year; shown value is the mid-year mean */
    for (let i = 0; i < NH; i++) {
      s.q5[i] = HQ.q5[i]; s.q17[i] = HQ.q17[i]; s.q50[i] = HQ.q50[i]; s.q83[i] = HQ.q83[i]; s.q95[i] = HQ.q95[i];
      tb[i] = HIST.co2ppm[i]; s.fossil[i] = HIST.ffi[i]; s.luc[i] = HIST.afolu[i]; s.net[i] = HIST.ffi[i] + HIST.afolu[i]; s.sl[i] = pw(SL_HIST, Y0 + i);
    }
    tb[NH] = c26; let c = 0; s.netZero = null;
    for (let k = 0; k < NF; k++) {
      const i = NH + k;
      s.q5[i] = res.q5[k]; s.q17[i] = res.q17[k]; s.q50[i] = res.q50[k]; s.q83[i] = res.q83[k]; s.q95[i] = res.q95[k]; tb[i + 1] = res.co2[k];
      s.fossil[i] = path.fossil[k]; s.luc[i] = path.luc[k]; s.cdr[i] = path.cdr[k]; s.net[i] = path.fossil[k] + path.luc[k] - path.cdr[k];
      c += s.net[i]; s.cum[i] = c; if (s.netZero === null && s.net[i] <= 0) s.netZero = YN + k;
      s.sl[i] = s.sl[i - 1] + 3.3 * (s.q50[i] - 0.22);
    }
    for (let i = 0; i < NALL; i++) { s.co2[i] = 0.5 * (tb[i] + tb[i + 1]); s.ice[i] = iceArea(s.q50[i]); }
    return s;
  }
  function runLevers(lv) { const p = LM.build(lv); return makeSeries(p, eng.run(p)); }
  const S = {
    year: TODAY, playing: false, speed: 9, scen: 'trend', lv: Object.assign({}, LM.presets.trend),
    layers: { temp: true, rain: false, nowT: false, nowC: false, wind: true, ocean: false, co2: true, ice: true, reefs: false, tipping: true, night: false, borders: true },
    series: {}
  };
  for (const k of ['trend', 'max', 'plan']) { S.series[k] = runLevers(LM.presets[k]); await breathe(); }
  function active() { return S.series[S.scen]; }

  /* ---- globe ---- */
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bigScreen = Math.min(window.innerWidth, window.innerHeight) >= 600 && (navigator.hardwareConcurrency || 8) > 4;
  let globe = null, noGlobe = THREE ? '' : 'the three.js library could not be loaded from cdnjs.cloudflare.com';
  if (THREE) try {
    globe = createGlobe($('gl'), { img: im, wind: wind, cur: cur, vector: vector, countries: countries, maskData: maskData, baseTiles: baseTiles, tileBase: TILE_BASE, imagery: /[?&]imagery=plain(&|#|$)/.test(location.search) ? 'plain' : '', noRelief: /[?&]relief=off(&|#|$)/.test(location.search),
      fallbackDay: AP + 'img/earth_day.jpg', sky: [AP + 'img/sky_2k.jpg'], reduceMotion: reduce, labelCanvas: $('lbl'), noPatch: /[?&]patch=off/.test(location.search), noBuildings: /[?&]buildings=off/.test(location.search),
      /* the street map below the imagery: OpenStreetMap data from OpenFreeMap; ?tiles=local reads a local copy for tests, ?streets=off leaves it out */
      streets: /[?&]streets=off/.test(location.search) ? null : { json: STREETS.json, tpl: TILE_BASE ? new URL('tiles/streets/', location.href).href + '{z}/{x}/{y}.pbf' : null,
        lang: (/[?&]lang=([a-z]{2})(?![a-z])/.exec(location.search) || ['', 'en'])[1], noWorker: /[?&]streets=inline/.test(location.search) } }, $('globearea'));
  } catch (e) { globe = null; noGlobe = 'WebGL is not available in this browser'; }
  if (!globe) {
    globe = nullGlobe(); document.body.classList.add('noglobe');
    $('globemsg').textContent = 'The 3D globe could not start here: ' + noGlobe + '. The pathways, levers, charts and readouts still work.';
  }
  if (reduce) { globe.view.auto = false; S.layers.wind = false; S.layers.co2 = false; }

  /* ---- the visitor's place: read from the time zone set on the device, looked up in the page's own table; nothing is sent anywhere ---- */
  function findPlace() {
    let q = null; try { q = new URLSearchParams(location.search).get('place'); } catch (e) { q = null; }
    if (q === 'off') return null;
    let tz = null;
    if (q) {
      const m = q.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
      if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) return { lat: +m[1], lon: +m[2], cc: null, how: 'link' };
      if (/^[A-Za-z]{2}$/.test(q)) {
        const cc = q.toUpperCase(), z = Object.keys(places.zones).filter(function (k) { return places.zones[k][2] === cc; })[0], at = places.cap[cc] || (z && places.zones[z]);
        if (at) return { lat: at[0], lon: at[1], cc: cc, how: 'link' };
      }
      tz = q;
    } else { try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { tz = null; } }
    const z = tz && (places.zones[tz] || places.zones[places.alias[tz]]);
    return z ? { lat: z[0], lon: z[1], cc: z[2], how: q ? 'link' : 'tz' } : null;
  }
  function gcKm(la1, lo1, la2, lo2) {
    const D = Math.PI / 180, a = Math.pow(Math.sin((la2 - la1) * D / 2), 2) + Math.cos(la1 * D) * Math.cos(la2 * D) * Math.pow(Math.sin((lo2 - lo1) * D / 2), 2);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function placeFacts(pl) {
    const c = Math.max(0, Math.min(359, Math.floor(pl.lon + 180))), r = Math.max(0, Math.min(179, Math.floor(90 - pl.lat))), i = (r * 360 + c) * 4;
    const f = { reg: regions.regions[regData[i]], fac: patData[i] / 255 * 4, pr: prData[i] / 255 * regions.precip.scale + regions.precip.offset, ag: prData[i + 1] / 255 };
    let nl = 0, nt = 0; const r0 = Math.floor((90 - pl.lat) * 2), c0 = Math.floor((pl.lon + 180) * 2);      /* share of land within 1.5 degrees, on the half-degree mask */
    for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const rr = r0 + dr; if (rr < 0 || rr > 359) continue; nt++; if (maskData[(rr * 720 + ((c0 + dc) % 720 + 720) % 720) * 4] > 127) nl++; }
    f.landShare = nl / nt; f.reefKm = 1e9;
    for (let k = 0; k < vector.reefs.length; k += 2) f.reefKm = Math.min(f.reefKm, gcKm(pl.lat, pl.lon, vector.reefs[k + 1], vector.reefs[k]));
    f.tip = TIPS.map(function (t) { return [gcKm(pl.lat, pl.lon, t.lat, t.lon), t]; }).sort(function (a, b) { return a[0] - b[0]; })[0][1];
    /* what to open on: small islands and reef coasts get sea level and reefs; the far north gets sea ice; places that dry get rainfall; everywhere else the nearest tipping element */
    f.focus = (f.landShare < 0.15 || (f.reefKm < 200 && Math.abs(pl.lat) < 32)) ? 'coast' : pl.lat >= 58 ? 'north' : (f.ag >= 0.8 && f.pr <= -3) ? 'dry' : 'heat';
    return f;
  }
  /* the figures of one place for the arcade's cards about the climate (src/facts.js writes the sentences): the same figures as the page's own readouts.
     A place of the arcade's list carries its country in its name (x-kr-...), which gives the card about emissions */
  function arcadeFigures(pl) {
    const f = placeFacts(pl), tr = S.series.trend, pn = S.series.plan, iN = TODAY - Y0, iE = NALL - 1, T = tr.q50[iN], n = countries.years.length - 1;
    let y22 = null; for (let k = iN; k <= iE; k++) if (tr.q50[k] >= 2.2) { y22 = Y0 + k; break; }
    const m = /^[a-z]-([a-z]{2})-/.exec(pl.id || ''), cc = m ? m[1].toUpperCase() : null, a3 = cc && places.a3[cc], cn = a3 ? countries.countries.filter(function (k) { return k.iso === a3; })[0] : null;
    let cname = null; if (cn) { try { cname = new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch (e) { cname = null; } }
    return {
      region: f.reg ? regionName(f.reg.n) : null, fac: f.fac, T: T, T2100t: tr.q50[iE], T2100p: pn.q50[iE], pr: f.pr, ag: f.ag, landShare: f.landShare, reefKm: f.reefKm, lat: pl.lat, tip: f.tip, reef: TIPS[2], focus: f.focus,
      sl: { now: tr.sl[iN] / 10, lo: pn.sl[iE] / 10, hi: tr.sl[iE] / 10 }, ice: { now: tr.ice[iN], y22: y22, spared: pn.res.peak.q50 < 2.2 },
      x15: { year: tr.res.cross15 || null, obs: OBS.x15, src: OBS.x15Src }, co2: { obs: OBS.co2, label: OBS.co2Label, src: OBS.co2Src },
      heat: { now: pw(HEAT, T), end: pw(HEAT, tr.q50[iE]) }, budget: { left: BUDGET[15], rate: tr.net[iN], from: YN },
      country: cn && cname ? { name: cname, mt: cn.e[n], share: cn.e[n] / countries.world[n], year: countries.last } : null
    };
  }
  function arcadeFacts(pl) { return climateFacts(arcadeFigures(pl)); }
  function arcadeTag(pl) { return climateTag(arcadeFigures(pl)); }      /* the two lines under the player while a stage is played */
  /* the visitor's place can change while the page is open: the button of the top bar puts the device's own position in its stead (further down) */
  let place = findPlace(), pf = place ? placeFacts(place) : null;
  if (place) {
    try { place.name = place.cc ? new Intl.DisplayNames(['en'], { type: 'region' }).of(place.cc) : null; } catch (e) { place.name = place.cc; }
    place.label = place.name || (pf.reg ? regionName(pf.reg.n) : 'This place');
    if (globe.view) { globe.view.lon = place.lon; globe.view.lat = Math.max(-62, Math.min(66, place.lat)); globe.view.auto = false; if (globe.view.goal) { globe.view.goal.lon = globe.view.lon; globe.view.goal.lat = globe.view.lat; } }
    if (pf.focus === 'coast') S.layers.reefs = true;
    if (pf.focus === 'dry') { S.layers.rain = true; S.layers.temp = false; }
  }

  /* ---- static interface ---- */
  const layerBox = $('layers'), chipEl = {}, COLOURED = ['temp', 'rain', 'nowT', 'nowC'];
  let weather = null;                             /* the weather now and the signals of disaster, made further down (src/wx.js) */
  LAYERS.forEach(function (L) {
    const b = el('button', 'chip'); b.type = 'button'; b.style.setProperty('--c', L[2]); b.appendChild(el('i')); b.appendChild(document.createTextNode(L[1]));
    b.addEventListener('click', function () {
      S.layers[L[0]] = !S.layers[L[0]];
      if (COLOURED.indexOf(L[0]) >= 0 && S.layers[L[0]]) COLOURED.forEach(function (k) { if (k !== L[0]) S.layers[k] = false; });      /* one colour over the globe at a time */
      applyLayers();
    });
    layerBox.appendChild(b); chipEl[L[0]] = b;
  });
  const scenBox = $('scen'), scenBtn = {};
  ['trend', 'max', 'plan', 'custom'].forEach(function (k) {
    const b = el('button', 'scen'); b.type = 'button'; b.setAttribute('role', 'radio'); b.style.setProperty('--c', SC[k].color);
    b.appendChild(el('span', 'key')); b.appendChild(el('b', null, SC[k].name)); const v = el('span', 'val', ''); b.appendChild(v);
    b.addEventListener('click', function () { setScenario(k); }); scenBox.appendChild(b); scenBtn[k] = { b: b, v: v };
  });
  const leverBox = $('levers'), leverEl = {};
  LEVERS.forEach(function (L) {
    const row = el('div', 'lever'), lab = el('label', null, L.label), out = el('output'), inp = el('input'); row.title = L.hint;
    inp.type = 'range'; inp.id = 'lv-' + L.id; inp.min = 0; inp.max = L.years ? LM.MAX[L.id] : Math.round(LM.MAX[L.id] * 100); inp.step = L.years ? 1 : 5; lab.htmlFor = inp.id; out.htmlFor = inp.id;
    row.appendChild(lab); row.appendChild(out); row.appendChild(inp); leverBox.appendChild(row); leverEl[L.id] = { inp: inp, out: out, L: L };
    inp.addEventListener('input', function () { S.lv[L.id] = L.years ? +inp.value : +inp.value / 100; queueCustom(); });
  });
  $('reset-levers').addEventListener('click', function () { setScenario('trend'); });
  [[1850, '1850'], [1900, '1900', 1], [1950, '1950'], [2000, '2000', 1], [TODAY, 'today'], [2050, '2050', 1], [2100, '2100']].forEach(function (t) {
    const s = el('span', (t[1] === 'today' ? 'now' : '') + (t[2] ? ' opt' : ''), t[1]); s.style.left = ((t[0] - Y0) / (Y1 - Y0) * 100) + '%'; $('railticks').appendChild(s);
  });
  SOURCES.forEach(function (s) { const li = el('li'), a = el('a', null, s[0]); a.href = s[1]; li.appendChild(a); $('sources').appendChild(li); });
  $('m-rain').textContent = 'Rainfall change is the median across ' + regions.precip.models + ' CMIP6 models of the change in annual precipitation per degree of global warming, as a percentage of the 1850–1900 mean in each region. It is drawn at full strength only where at least 80% of the models agree on the direction, and faded elsewhere. Globally, precipitation rises ' + regions.precip.global_pct_per_degC.toFixed(1) + '% per degree in these models. Seasonal shifts and heavier downpours are not shown, and in deserts a large percentage is still very little water.';
  const hov = $('hover'), markerBox = $('markers'); let hoverAt = null, hoverTick = 0;
  function placeCard(cx, cy) {
    hov.hidden = false; const ar = $('app').getBoundingClientRect(), w = hov.offsetWidth, h = hov.offsetHeight;
    hov.style.left = Math.max(8, Math.min(ar.width - w - 8, cx - ar.left + 16)) + 'px'; hov.style.top = Math.max(8, Math.min(ar.height - h - 8, cy - ar.top + 16)) + 'px';
  }
  const tipEls = TIPS.map(function (t) {
    const d = el('div', 'tp'), sp = el('span', null, t.n + ' '); sp.appendChild(el('em', null, num(t.b) + ' °C')); d.appendChild(el('i')); d.appendChild(sp); markerBox.appendChild(d);
    function show(e) {
      const T = lerpArr(active().q50, S.year - Y0); hov.textContent = '';
      hov.appendChild(el('b', null, t.n)); hov.appendChild(el('div', 'big', 'Threshold ' + num(t.b) + ' °C (' + num(t.lo) + '–' + num(t.hi) + ')'));
      hov.appendChild(el('small', null, 'At ' + signed(T, 2) + ' °C in ' + Math.round(S.year) + ': ' + (T >= t.b ? 'past the central estimate of the threshold.' : T >= t.lo ? 'inside the range where tipping becomes possible.' : 'below the estimated range.') + ' Central estimate and range from Armstrong McKay et al. 2022.'));
      hoverAt = null; placeCard(e.clientX, e.clientY);
    }
    d.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(e); }); d.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hov.hidden = true; });
    const st = STORIES.filter(function (q) { return TIPS[q.tip] === t; })[0];
    if (st) d.classList.add('has-story');
    d.addEventListener('click', function (e) { if (st) { hov.hidden = true; visit(st); } else show(e); });
    return d;
  });
  const emEls = [0, 1, 2, 3, 4].map(function () { const d = el('div', 'em'); markerBox.appendChild(d); return d; });
  let youEl = null;
  function youMark() {                            /* the marker of the visitor's place: made when there is a place, and renamed with it */
    if (!place) return;
    if (!youEl) { youEl = el('div', 'you'); youEl.appendChild(el('i')); youEl.appendChild(el('span')); markerBox.appendChild(youEl); }
    youEl.lastChild.textContent = place.label;
  }
  youMark();

  /* ---- the card for the visitor's place. A place the device itself gave (the button of the top bar) adds the weather of now, read as
     the rest of the card is, in the browser; its lines are kept few ---- */
  function hereNow() {                            /* the weather at the device's position, looked up in the fields of the global model; a blank when they cannot be read */
    const row = $('here-now'), pl = place; if (!pl || pl.how !== 'gps' || !weather) { row.hidden = true; return; }
    weather.ownWeather().then(function (r) {
      if (place !== pl) return; row.textContent = ''; row.hidden = false;
      if (!r) { row.appendChild(el('small', null, 'The weather of now could not be read just now.')); return; }
      const w = r.w, ln = el('div', 'ln'), wet = w.rainMm != null && w.rainMm >= 0.05;
      ln.appendChild(wxIcon(w.sky)); ln.appendChild(el('b', null, wxTemp(w.tempC, r.unit.t)));
      if (w.windMs != null) ln.appendChild(el('span', null, 'wind ' + (w.windFrom != null && w.windMs >= 0.3 ? wxCompass(w.windFrom) + ' ' : '') + wxSpeed(w.windMs, r.unit.w)));
      ln.appendChild(el('span', null, wet ? (w.sky.falls || 'rain') + ' ' + wxAmount(w.rainMm, r.unit.t === 'F' ? 'in' : 'mm') : w.sky.words || 'dry'));
      ln.appendChild(el('span', 'tm', r.clock.day + ' ' + r.clock.time)); row.appendChild(ln);
      const src = el('small'), a = el('a', null, 'NOAA GFS'); a.href = 'https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast'; a.target = '_blank'; a.rel = 'noopener';
      src.append('Now, from the weather model ', a, ': its value for ' + r.hour.time + ', ' + Math.round((w.grid || 0.5) * 111) + ' km grid. Not a measurement.'); row.appendChild(src);
    });
  }
  function hereCard() {
    if (!place) return;
    const tr = S.series.trend, pn = S.series.plan, iN = TODAY - Y0, iE = NALL - 1, T = tr.q50[iN], f = pf, card = $('here'), body = $('here-body'), gps = place.how === 'gps';
    function li(parts) { const e = el('li'); parts.forEach(function (p) { e.appendChild(typeof p === 'string' ? document.createTextNode(p) : el('b', null, p[0])); }); body.appendChild(e); return e; }
    $('here-name').textContent = place.label; $('here-reg').textContent = f.reg ? 'IPCC region: ' + regionName(f.reg.n) : 'Open ocean';
    $('here-big').textContent = signed(f.fac * T, 1) + ' °C'; $('here-fac').textContent = 'so far · ' + f.fac.toFixed(2) + ' × world';
    body.textContent = '';
    li(['2100: ', [signed(f.fac * tr.q50[iE], 1) + ' °C'], ' on the current trend, ', [signed(f.fac * pn.q50[iE], 1) + ' °C'], ' with the integrated strategy.']);
    const t = f.tip, tipLine = ['Nearest tipping element: ', [t.n], ', threshold ' + num(t.b) + ' °C (' + num(t.lo) + '–' + num(t.hi) + '). The world, at ' + signed(T, 2) + ' °C, is ' + (T >= t.b ? 'past the central estimate.' : T >= t.lo ? 'inside that range.' : 'below that range.')];
    const heatLine = ['Heat extremes worldwide: a once-a-decade hot extreme of 1850–1900 now comes ', [num(pw(HEAT, T), 1) + ' times'], ' a decade, ', [num(pw(HEAT, tr.q50[iE]), 1) + ' times'], ' by 2100 on the current trend.'];
    if (f.focus === 'coast') {
      li(['Sea level, global mean: ', ['+' + num(tr.sl[iN] / 10, 0) + ' cm'], ' since 1900, ', ['+' + num(pn.sl[iE] / 10, 0) + ' to +' + num(tr.sl[iE] / 10, 0) + ' cm'], ' by 2100.']);
      const cr = TIPS[2], x = [tr.res.cross15, S.series.max.res.cross15, pn.res.cross15], same = x[0] && x[0] === x[1] && x[1] === x[2];
      if (!gps) li(['Warm-water coral reefs: tipping point near ' + num(cr.b) + ' °C (' + num(cr.lo) + '–' + num(cr.hi) + '), ' + (T >= cr.b ? 'already passed' : 'not yet reached') + ' (Global Tipping Points Report 2025). The world passes 1.5 °C' + (cr.hi === 1.5 ? ', the top of that range,' : '') + ' in ', [String(x[0] || 'no year before 2100')], (same ? ' on all three pathways' : ' on the current trend') + ' (' + OBS.x15Src + ': ' + OBS.x15 + ').']);
    } else if (f.focus === 'north') {
      let y22 = null; for (let k = iN; k <= iE; k++) if (tr.q50[k] >= 2.2) { y22 = Y0 + k; break; }
      li(['Arctic sea ice, September: ', [num(tr.ice[iN], 1) + ' M km²'], ' now. Ice-free Septembers are expected above about 2.2 °C: ' + (y22 ? 'from ' + y22 + ' on the current trend' : 'not before 2100 on the current trend') + (pn.res.peak.q50 < 2.2 ? ', not with the integrated strategy.' : '.')]);
      if (!gps) li(tipLine);
    } else if (f.focus === 'dry') {
      li(['Rainfall: ', [signed(f.pr * tr.q50[iE], 0) + '%'], ' by 2100 on the current trend; ' + Math.round(f.ag * 100) + '% of models agree on the direction.']);
      if (!gps) li(tipLine);
    } else if (gps) li(['Hot extremes, worldwide: once a decade in 1850–1900, ', [num(pw(HEAT, T), 1) + ' times'], ' a decade now, ', [num(pw(HEAT, tr.q50[iE]), 1) + ' times'], ' by 2100 on the current trend.']);
    else {
      li(tipLine);
      const a3 = place.cc && places.a3[place.cc], cn = a3 && countries.countries.filter(function (k) { return k.iso === a3; })[0], n = countries.years.length - 1;
      if (cn) li([place.label + ' emitted ', [(cn.e[n] >= 95 ? num(cn.e[n] / 1000, 1) : num(cn.e[n] / 1000, 2)) + ' Gt'], ' of fossil CO₂ in ' + countries.last + (cn.e[n] / countries.world[n] >= 0.01 ? ', ' + (cn.e[n] / countries.world[n] >= 0.1 ? Math.round(100 * cn.e[n] / countries.world[n]) : (100 * cn.e[n] / countries.world[n]).toFixed(1)) + '% of the world total.' : '.')]);
      else li(heatLine);
    }
    li([gps ? 'Your position stays in this browser: it is not sent to SESU or to any weather service.' + (place.acc >= 1000 ? ' The device gives it to within about ' + (place.acc >= 9500 ? Math.round(place.acc / 1000) : (place.acc / 1000).toFixed(1)) + ' km.' : '')
      : (place.how === 'tz' ? 'From the time zone set on your device. Nothing is sent anywhere. ' : 'Opened from a link to this place. ') + 'Click the globe for any other place.']).className = 'note';
    if (!gps) { $('here-now').hidden = true; card.open = !(window.matchMedia && window.matchMedia('(max-width:640px)').matches); } else { card.open = true; hereNow(); }
    card.hidden = false;
  }

  /* ---- charts ---- */
  const tip = $('tip'), MONO = '10.5px IBM Plex Mono, ui-monospace, Menlo, monospace', COND = '11.5px IBM Plex Sans Condensed, IBM Plex Sans, system-ui, sans-serif';
  function Chart(canvas, o) {
    const ctx = canvas.getContext('2d'), base = document.createElement('canvas'), bctx = base.getContext('2d');
    let W = 1, H = 1, d = 1, lo = 0, hi = 1, ser = [], hoverYear = null; const m = { l: 28, r: 98, t: 7, b: 18 };
    function X(y) { return m.l + (y - Y0) / (Y1 - Y0) * (W - m.l - m.r); }
    function Yv(v) { return m.t + (hi - v) / (hi - lo) * (H - m.t - m.b); }
    function path(c, arr, from, to) { c.beginPath(); for (let i = from; i <= to; i++) { const x = X(Y0 + i), y = Yv(arr[i]); if (i === from) c.moveTo(x, y); else c.lineTo(x, y); } }
    function band(c, a, b, from, to, color, alpha) {
      c.beginPath(); for (let i = from; i <= to; i++) c.lineTo(X(Y0 + i), Yv(b[i])); for (let i = to; i >= from; i--) c.lineTo(X(Y0 + i), Yv(a[i]));
      c.closePath(); c.globalAlpha = alpha; c.fillStyle = color; c.fill(); c.globalAlpha = 1;
    }
    function drawBase() {
      const r = canvas.getBoundingClientRect(); if (r.width < 10) return;
      d = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
      canvas.width = base.width = Math.round(W * d); canvas.height = base.height = Math.round(H * d);
      ser = o.series(); const rg = o.range(ser); lo = rg[0]; hi = rg[1];
      const c = bctx; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
      c.font = '600 ' + COND; let lw = 0; ser.forEach(function (s) { s.lab = num(s.vals[NALL - 1], o.dec) + '  ' + s.short; lw = Math.max(lw, c.measureText(s.lab).width); }); m.r = Math.ceil(lw) + 24;
      c.font = MONO; c.textBaseline = 'middle';
      o.ticks(lo, hi).forEach(function (v) { c.strokeStyle = v === 0 ? 'rgba(200,220,240,.38)' : 'rgba(150,185,220,.13)'; c.lineWidth = 1; c.beginPath(); c.moveTo(m.l, Math.round(Yv(v)) + 0.5); c.lineTo(W - m.r, Math.round(Yv(v)) + 0.5); c.stroke(); c.fillStyle = '#97a6b6'; c.textAlign = 'right'; c.fillText(num(v, 0), m.l - 5, Yv(v)); });
      c.textBaseline = 'alphabetic'; c.fillStyle = '#7c8b9b'; const used = [];
      [1850, 2100, 2000, 1900, 1950, 2050].forEach(function (y) {                      /* end labels first; the rest only where they fit */
        const tw = c.measureText(String(y)).width, x0 = y === 1850 ? X(y) - 2 : y === 2100 ? X(y) - tw + 2 : X(y) - tw / 2;
        if (used.some(function (u) { return x0 < u[1] + 5 && x0 + tw > u[0] - 5; })) return;
        used.push([x0, x0 + tw]); c.textAlign = 'left'; c.fillText(String(y), x0, H - 4);
      });
      (o.refs || []).forEach(function (rf) { if (rf.v > hi) return; c.setLineDash([4, 3]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(m.l, Math.round(Yv(rf.v)) + 0.5); c.lineTo(W - m.r, Math.round(Yv(rf.v)) + 0.5); c.stroke(); c.setLineDash([]); c.fillStyle = '#c9d3de'; c.textAlign = 'left'; c.fillText(rf.label, m.l + 4, Yv(rf.v) - 4); });
      c.strokeStyle = 'rgba(111,211,255,.35)'; c.beginPath(); c.moveTo(Math.round(X(YN - 1)) + 0.5, m.t); c.lineTo(Math.round(X(YN - 1)) + 0.5, H - m.b); c.stroke();
      ser.forEach(function (s) { if (s.band) { band(c, s.band.q5, s.band.q95, NH - 1, NALL - 1, s.color, 0.16); band(c, s.band.q17, s.band.q83, NH - 1, NALL - 1, s.color, 0.2); } });
      c.lineJoin = 'round';
      ser.forEach(function (s) { if (s.active) return; c.strokeStyle = s.color; c.globalAlpha = 0.8; c.lineWidth = 1.4; path(c, s.vals, NH - 1, NALL - 1); c.stroke(); c.globalAlpha = 1; });
      c.strokeStyle = '#c9d3de'; c.lineWidth = 1.6; path(c, ser[0].vals, 0, NH - 1); c.stroke();
      ser.forEach(function (s) { if (!s.active) return; c.strokeStyle = s.color; c.lineWidth = 2.3; path(c, s.vals, NH - 1, NALL - 1); c.stroke(); });
      const labs = ser.map(function (s) { return { s: s, y: Yv(s.vals[NALL - 1]) }; }).sort(function (a, b) { return a.y - b.y; });
      for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 13) labs[i].y = labs[i - 1].y + 13;
      for (let i = labs.length - 1; i >= 0; i--) { const lim = H - m.b - 4 - (labs.length - 1 - i) * 13; if (labs[i].y > lim) labs[i].y = lim; }
      c.textAlign = 'left'; c.textBaseline = 'middle';
      labs.forEach(function (l) { c.fillStyle = l.s.color; c.fillRect(W - m.r + 5, l.y - 1, 8, 2); c.fillStyle = l.s.active ? '#e8eef5' : '#97a6b6'; c.font = (l.s.active ? '600 ' : '500 ') + COND; c.fillText(l.s.lab, W - m.r + 17, l.y); });
      draw(S.year);
    }
    function draw(year) {
      if (W < 10) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(base, 0, 0); ctx.setTransform(d, 0, 0, d, 0, 0);
      const a = ser.filter(function (s) { return s.active; })[0] || ser[0], x = X(year), v = lerpArr(a.vals, year - Y0);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, m.t); ctx.lineTo(x, H - m.b); ctx.stroke();
      ctx.fillStyle = year >= YN - 1 ? a.color : '#c9d3de'; ctx.strokeStyle = '#04070c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, Yv(v), 4.5, 0, 6.3); ctx.fill(); ctx.stroke();
      if (hoverYear !== null) { const hx = X(hoverYear); ctx.strokeStyle = 'rgba(111,211,255,.85)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(hx, m.t); ctx.lineTo(hx, H - m.b); ctx.stroke(); ctx.setLineDash([]); }
    }
    function showTip(e) {
      const r = canvas.getBoundingClientRect(), yr = Math.round(Y0 + (e.clientX - r.left - m.l) / (W - m.l - m.r) * (Y1 - Y0));
      if (yr < Y0 || yr > Y1) { hoverYear = null; tip.hidden = true; draw(S.year); return; }
      hoverYear = yr; draw(S.year); tip.textContent = ''; tip.appendChild(el('div', 't', String(yr) + (yr < YN ? ' · history' : '')));
      const i = yr - Y0, act = ser.filter(function (s) { return s.active; })[0];
      (yr < YN ? [{ name: 'All pathways', color: '#c9d3de', vals: ser[0].vals, band: act ? act.band : null, active: true }] : ser).forEach(function (s) {
        const row = el('div', 'row'), k = el('i'); k.style.setProperty('--c', s.color); row.appendChild(k);
        row.appendChild(el('span', null, s.name)); row.appendChild(el('b', null, num(s.vals[i], o.dec2) + (s.band && s.active ? ' (' + num(s.band.q5[i], 1) + '–' + num(s.band.q95[i], 1) + ')' : ''))); tip.appendChild(row);
      });
      tip.hidden = false; const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(window.innerWidth - tw - 8, e.clientX - tw - 14)) + 'px'; tip.style.top = Math.max(8, e.clientY - th - 12) + 'px';
    }
    canvas.addEventListener('pointermove', showTip); canvas.addEventListener('pointerdown', showTip);
    canvas.addEventListener('pointerleave', function () { hoverYear = null; tip.hidden = true; draw(S.year); });
    return { drawBase: drawBase, draw: draw };
  }
  function chartSeries(field, withBand) {
    return ['trend', 'max', 'plan', 'custom'].filter(function (k) { return S.series[k]; }).map(function (k) {
      const s = S.series[k]; return { name: SC[k].name, short: SC[k].short, color: SC[k].color, vals: s[field], active: k === S.scen, band: withBand && k === S.scen ? s : null };
    });
  }
  const chT = Chart($('c-temp'), {
    series: function () { return chartSeries('q50', true); }, dec: 1, dec2: 2, refs: [{ v: 1.5, label: '1.5 °C' }, { v: 2, label: '2 °C' }],
    range: function (ser) { let mx = 3; ser.forEach(function (s) { mx = Math.max(mx, s.vals[NALL - 1] + 0.3); if (s.band) for (let i = NH; i < NALL; i++) mx = Math.max(mx, s.band.q95[i] + 0.15); }); return [-0.25, Math.min(6, Math.ceil(mx * 2) / 2)]; },
    ticks: function (lo, hi) { const t = []; for (let v = 0; v <= hi; v++) t.push(v); return t; }
  });
  const chE = Chart($('c-emis'), {
    series: function () { return chartSeries('net', false); }, dec: 0, dec2: 1,
    range: function (ser) { let mn = 0; ser.forEach(function (s) { for (let i = NH; i < NALL; i++) mn = Math.min(mn, s.vals[i]); }); return [Math.floor((mn - 2) / 10) * 10, 50]; },
    ticks: function (lo, hi) { const t = []; for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) t.push(v); return t; }
  });
  function legends() {
    const lg = $('lg-t'); lg.textContent = '';
    function item(color, text, cls) { const s = el('span'), i = el('i', cls); i.style.setProperty('--c', color); s.appendChild(i); s.appendChild(document.createTextNode(text)); lg.appendChild(s); }
    item('#c9d3de', 'History');
    ['trend', 'max', 'plan', 'custom'].forEach(function (k) { if (S.series[k]) item(SC[k].color, SC[k].short); });
    item(SC[S.scen].color, '5–95% and 17–83% of the ensemble', 'band');
  }

  /* ---- updates ---- */
  let customTimer = null;
  function queueCustom() {
    syncLevers(); if (customTimer) return;
    customTimer = setTimeout(function () { customTimer = null; S.series.custom = runLevers(S.lv); S.scen = 'custom'; refreshScenario(); }, 50);
  }
  function setScenario(k) {
    if (k === 'custom') { if (!S.series.custom) S.series.custom = runLevers(S.lv); S.scen = 'custom'; }
    else { S.scen = k; S.lv = Object.assign({}, LM.presets[k]); }
    syncLevers(); refreshScenario();
  }
  function syncLevers() {
    Object.keys(leverEl).forEach(function (id) {
      const L = leverEl[id].L, v = S.lv[id]; leverEl[id].inp.value = L.years ? v : Math.round(v * 100);
      if (L.years) leverEl[id].out.textContent = v === 0 ? 'none' : v + ' yr';
      else { const gt = LM.effect(id, S.lv, 2050); leverEl[id].out.textContent = Math.round(v * 100) + '% · ' + (gt > 0.05 ? '−' + gt.toFixed(1) : '0') + ' Gt'; }
    });
  }
  function refreshScenario() {
    const s = active(), r = s.res;
    Object.keys(scenBtn).forEach(function (k) { scenBtn[k].b.setAttribute('aria-checked', String(k === S.scen)); scenBtn[k].v.textContent = S.series[k] ? num(S.series[k].q50[NALL - 1], 1) + ' °C' : 'set levers'; });
    $('scen-desc').textContent = SC[S.scen].desc;
    $('o-2100').textContent = num(r.q50[NF - 1], 2) + ' °C (' + num(r.q5[NF - 1], 1) + '–' + num(r.q95[NF - 1], 1) + ')';
    $('o-peak').textContent = r.stillRising ? 'still rising in 2100' : num(r.peak.q50, 2) + ' °C near ' + r.peakYear;
    $('o-x15').textContent = r.cross15 ? r.cross15 + ' · ' + OBS.x15Src + ': ' + OBS.x15 : 'not before 2100'; $('o-x20').textContent = r.cross20 ? String(r.cross20) : 'not before 2100';
    $('o-nz').textContent = s.netZero ? String(s.netZero) : 'not before 2100'; $('o-cum').textContent = Math.round(s.cum[NALL - 1]).toLocaleString('en-US') + ' Gt';
    [['15', 1.5], ['20', 2], ['30', 3]].forEach(function (p) { const v = r.pPeak[p[1]], pc = v > 0.995 ? '>99%' : v < 0.005 ? '<1%' : Math.round(v * 100) + '%'; $('p-' + p[0]).style.width = Math.round(v * 100) + '%'; $('pv-' + p[0]).textContent = pc; });
    const tb = $('tbl').tBodies[0]; tb.textContent = '';
    [1900, 1950, 2000, 2025, 2030, 2040, 2050, 2060, 2070, 2080, 2090, 2100].forEach(function (y) {
      const i = y - Y0, tr = el('tr'); [String(y), num(s.q50[i], 2), num(s.q5[i], 2) + '–' + num(s.q95[i], 2), num(s.co2[i], 0), num(s.net[i], 1), num(s.sl[i] / 10, 0)].forEach(function (t) { tr.appendChild(el('td', null, t)); }); tb.appendChild(tr);
    });
    legends(); chT.drawBase(); chE.drawBase(); render(true);
  }
  function applyLayers() {
    Object.keys(S.layers).forEach(function (k) { if (k in globe.layers) globe.layers[k] = S.layers[k]; if (chipEl[k]) chipEl[k].setAttribute('aria-pressed', String(!!S.layers[k])); });
    globe.setLayers();
    const live = S.layers.nowT ? 'nowT' : S.layers.nowC ? 'nowC' : null, pic = weather ? weather.wantPicture(!!live) : null, wxBtn = $('btn-wx');
    if (wxBtn) wxBtn.setAttribute('aria-pressed', String(!!live));
    const mode = live ? (pic ? live : null) : S.layers.temp ? 'temp' : S.layers.rain ? 'rain' : null; $('templegend').style.display = mode || live ? '' : 'none';
    if (live) {
      const bar = $('tempbar'), tk = $('tempticks'), hour = pic ? utcHour(pic.valid) : ''; tk.textContent = '';
      const tick = function (at, text, last) { const e = el('span', null, text); e.style.left = at + '%'; if (last) e.style.transform = 'translateX(-100%)'; tk.appendChild(e); };
      if (live === 'nowT') {
        bar.style.background = 'linear-gradient(90deg,' + NOW_T_STOPS.filter(function (q) { return q[0] >= -40 && q[0] <= 45; }).map(function (q) { return q[1] + ' ' + ((q[0] + 40) / 85 * 100).toFixed(1) + '%'; }).join(',') + ')';
        [[-40, '−40'], [-20, '−20'], [0, '0'], [20, '20'], [40, '40']].forEach(function (q, i, arr) { tick((q[0] + 40) / 85 * 100, q[1], i === arr.length - 1); });
      } else {
        bar.style.background = 'linear-gradient(90deg,' + NOW_R_STOPS.map(function (q) { return q[1] + ' ' + (q[0] * 100).toFixed(0) + '%'; }).join(',') + ')';
        [[0.5, '0.5'], [2, '2'], [8, '8'], [30, '30']].forEach(function (q, i, arr) { tick(Math.sqrt(q[0] / 30) * 100, q[1], i === arr.length - 1); });
      }
      const cap = $('tempcap'), tail = ' · NOAA GFS for ' + hour + ' · a model, not a measurement';
      if (!pic) cap.textContent = 'Reading the fields of the hour from NOAA…';
      else if (live === 'nowT') cap.textContent = 'Air temperature now, °C, 2 m above the ground' + tail;
      else { const sw = el('i'); sw.style.cssText = 'display:inline-block;width:10px;height:10px;border-radius:2px;background:#ff9fb8;margin:0 4px 0 6px;vertical-align:-1px'; cap.textContent = 'Rain now, mm an hour;'; cap.append(sw, 'snow; the model’s cloud in white' + tail); }
    } else if (mode) {
      const stops = mode === 'temp' ? TEMP_STOPS.filter(function (s) { return s[0] >= -1; }) : RAIN_STOPS, a = mode === 'temp' ? -1 : -40, w = mode === 'temp' ? 9 : 80;
      $('tempbar').style.background = 'linear-gradient(90deg,' + stops.map(function (s) { return s[1] + ' ' + ((s[0] - a) / w * 100).toFixed(1) + '%'; }).join(',') + ')';
      const tk = $('tempticks'); tk.textContent = '';
      (mode === 'temp' ? [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8+']] : [[-40, '−40%'], [-20, '−20%'], [0, '0'], [20, '+20%'], [40, '+40%']]).forEach(function (t, i, arr) {
        const e = el('span', null, t[1]); e.style.left = ((t[0] - a) / w * 100) + '%'; if (i === 0 && mode === 'rain') e.style.transform = 'none'; if (i === arr.length - 1) e.style.transform = 'translateX(-100%)'; tk.appendChild(e);
      });
      $('tempcap').textContent = mode === 'temp' ? 'Local warming since 1850–1900, °C (CMIP6 regional pattern × global mean)' : 'Change in annual rainfall since 1850–1900: brown drier, teal wetter. Faded where under 80% of models agree.';
    }
    const fk = $('flowkey'); fk.textContent = '';
    function key(color, text, cls) { const s = el('span'), i = el('i', cls); i.style.setProperty('--c', color); s.appendChild(i); s.appendChild(document.createTextNode(text)); fk.appendChild(s); }
    const wnd = weather ? weather.wind() : null;
    if (S.layers.wind) key('#9edbff', wnd ? 'Winds now: NOAA GFS for ' + utcHour(wnd.valid) : 'Winds: NOAA GFS, 31 Jan 2014');
    if (S.layers.ocean) key('#40ffd1', 'Currents: OSCAR, 31 Jan 2014');
    if (S.layers.co2) key('#c98bff', 'CO₂ plumes: illustrative, scaled to national emissions');
    if (S.layers.tipping) { key('#b9c5d2', 'Tipping element: below range', 'dm'); key('#fbb315', 'in range', 'dm f'); key('#dc3c3d', 'past central estimate', 'dm f'); }
    if (S.layers.reefs) key('#1af2cc', 'Coral reefs: teal alive, white bleached');
    render(true); if (globe.resize) globe.resize();
  }
  const cE = new Float32Array(countries.countries.length); let lastYearInt = -1, topEm = [];
  function countryEmis(year, s) {
    const C = countries.countries, yrs = countries.years;
    if (year <= countries.last) { let j = 0; while (j < yrs.length - 2 && yrs[j + 1] < year) j++; const f = Math.max(0, Math.min(1, (year - yrs[j]) / (yrs[j + 1] - yrs[j]))); for (let i = 0; i < C.length; i++) cE[i] = C[i].e[j] + (C[i].e[j + 1] - C[i].e[j]) * f; }
    else { const ratio = Math.max(0, lerpArr(s.fossil, year - Y0)) / s.fossil[countries.last - Y0], n = yrs.length - 1; for (let i = 0; i < C.length; i++) cE[i] = C[i].e[n] * ratio; }
    let tot = 0; for (let i = 0; i < C.length; i++) tot += cE[i];
    topEm = Array.from(cE).map(function (v, i) { return [v, i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5);
    return tot / 1000;
  }
  const pr = { x: 0, y: 0, visible: false };
  function render(force) {
    const s = active(), x = S.year - Y0, t50 = lerpArr(s.q50, x), t5 = lerpArr(s.q5, x), t95 = lerpArr(s.q95, x), ice = lerpArr(s.ice, x);
    globe.setClimate(t50, S.layers.ice ? ice : 0);
    const yi = Math.round(S.year);
    if (yi !== lastYearInt || force) {
      lastYearInt = yi; const tot = countryEmis(S.year, s); globe.setEmitters(cE, tot);
      $('r-year').textContent = String(yi); $('yr').value = yi; $('yr').setAttribute('aria-valuetext', String(yi));
      $('r-t').textContent = signed(t50, 2); $('r-tr').textContent = '5–95%: ' + num(t5, 2) + ' to ' + num(t95, 2);
      $('r-obs').textContent = yi === TODAY ? 'Observed ' + OBS.tLabel + ': ' + signed(OBS.t, 2) + ' °C (' + OBS.tSrc + '), weather and El Niño included' : '';
      $('mini-y').textContent = String(yi); $('mini-t').textContent = signed(t50, 2) + ' °C'; $('mini-s').textContent = SC[S.scen].name;
      $('g-dot').style.left = Math.max(0, Math.min(100, t50 / 4 * 100)) + '%'; $('g-band').style.left = Math.max(0, t5 / 4 * 100) + '%'; $('g-band').style.width = Math.max(0.5, Math.min(100, t95 / 4 * 100) - Math.max(0, t5 / 4 * 100)) + '%';
      const r = s.res, st = $('status'); st.textContent = '';
      if (yi < YN) st.appendChild(document.createTextNode('History: the forced trend, without year-to-year weather.'));
      else if (t50 >= 2) { st.appendChild(el('b', null, 'Above 2 °C')); st.appendChild(document.createTextNode(' since ' + r.cross20 + ' on this pathway.')); }
      else if (t50 >= 1.5) { st.appendChild(el('b', null, 'Above 1.5 °C')); st.appendChild(document.createTextNode(' since ' + r.cross15 + (r.cross20 ? '; 2 °C follows in ' + r.cross20 + '.' : '; the median stays below 2 °C.'))); }
      else st.appendChild(document.createTextNode('Below 1.5 °C for now' + (r.cross15 ? '; crossed in ' + r.cross15 + ' on this pathway, ' + OBS.x15 + ' by the ' + OBS.x15Src + ' estimate.' : '.')));
      $('t-co2').textContent = num(lerpArr(s.co2, x), 0); $('t-co2s').textContent = yi === TODAY ? OBS.co2Src + ': ' + num(OBS.co2, 1) + ' in ' + OBS.co2Label + ' · 278 before industry' : 'Before industry: 278 ppm';
      const fo = lerpArr(s.fossil, x), lu = lerpArr(s.luc, x), cdv = lerpArr(s.cdr, x);
      $('t-net').textContent = num(fo + lu - cdv, 1); $('t-nets').textContent = 'Fossil ' + num(fo, 1) + ' · land ' + num(lu, 1) + (cdv > 0.05 ? ' · removal −' + cdv.toFixed(1) : '');
      const sl = lerpArr(s.sl, x); $('t-sl').textContent = yi < 1905 ? '0' : '+' + num(sl / 10, 0);
      $('t-sls').textContent = yi <= 2025 ? 'Above the 1900 level (observed)' : 'Above 1900; likely ' + num((230 + (sl - 230) * 0.75) / 10, 0) + '–' + num((230 + (sl - 230) * 1.4) / 10, 0) + ' cm';
      $('t-ice').textContent = num(ice, 1); $('t-ices').textContent = t50 >= 2.2 ? 'Ice-free Septembers expected' : t50 >= 1.5 ? 'Inside the 1.5–2.2 °C ice-free window' : 'September minimum; observed ' + num(OBS.ice, 1) + ' in ' + OBS.iceLabel;
      const hf = t50 <= 0 ? 1 : pw(HEAT, t50); $('t-heat').textContent = num(hf, 1) + (t50 > 4 ? '+' : ''); $('t-heats').textContent = 'A once-a-decade heat extreme of 1850–1900';
      const cum = yi < YN ? 0 : lerpArr(s.cum, x); $('t-cum').textContent = Math.round(cum).toLocaleString('en-US');
      [['15', 15], ['17', 17], ['20', 20]].forEach(function (b) { const f = cum / BUDGET[b[1]], e = $('b-' + b[0]); e.style.width = Math.max(0, Math.min(100, f * 100)) + '%'; e.className = 'fill' + (f >= 1 ? ' over' : ''); $('bv-' + b[0]).textContent = f >= 1 ? 'spent' : Math.max(0, Math.round(f * 100)) + '%'; });
      TIPS.forEach(function (t, i) { tipEls[i].className = 'tp ' + (t50 >= t.b ? 'likely' : t50 >= t.lo ? 'possible' : 'below'); });
      topEm.forEach(function (e, i) { const tx = countries.countries[e[1]].name.replace(' of America', '') + ' ' + (e[0] / 1000).toFixed(1) + ' Gt'; if (emEls[i].textContent !== tx) { emEls[i].textContent = tx; emEls[i].style.display = ''; emW[i] = emEls[i].offsetWidth; } });
      if (story.cur) storyFacts(story.cur);
    }
    chT.draw(S.year); chE.draw(S.year);
  }
  const tipW = new Float32Array(TIPS.length), emW = new Float32Array(5), boxes = []; let widthsFor = '';
  function measureLabels() { tipEls.forEach(function (d, i) { d.classList.remove('nolabel'); d.style.display = ''; tipW[i] = d.offsetWidth; }); }
  function free(x, y, w, h) { for (let i = 0; i < boxes.length; i++) { const b = boxes[i]; if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; } boxes.push([x, y, w, h]); return true; }
  const tipOrder = TIPS.map(function (t, i) { return i; }); let edgeL = 0, edgeR = 1e4;
  function placeMarkers() {
    boxes.length = 0; const T = lerpArr(active().q50, S.year - Y0);
    if (place) {
      const hr = $('here'); if (!hr.hidden) { const a = hr.getBoundingClientRect(), b = $('app').getBoundingClientRect(); boxes.push([a.left - b.left, a.top - b.top, a.width, a.height]); }
      globe.project(place.lon, place.lat, pr);
      if (pr.visible) { youEl.style.display = ''; youEl.style.transform = 'translate(' + pr.x.toFixed(1) + 'px,' + (pr.y - 10).toFixed(1) + 'px)'; boxes.push([pr.x - 10, pr.y - 12, youEl.offsetWidth + 12, 24]); } else youEl.style.display = 'none';
    }
    tipOrder.sort(function (a, b) { return (T >= TIPS[b].b ? 2 : T >= TIPS[b].lo ? 1 : 0) - (T >= TIPS[a].b ? 2 : T >= TIPS[a].lo ? 1 : 0) || a - b; });
    tipOrder.forEach(function (i) {
      const t = TIPS[i], d = tipEls[i]; globe.project(t.lon, t.lat, pr);
      if (!S.layers.tipping || !pr.visible) { d.style.display = 'none'; return; }
      d.style.display = ''; d.style.transform = 'translate(' + pr.x.toFixed(1) + 'px,' + (pr.y - 11).toFixed(1) + 'px)';
      d.classList.toggle('nolabel', pr.x + tipW[i] > edgeR || !free(pr.x - 8, pr.y - 12, tipW[i] + 10, 24));
    });
    emEls.forEach(function (d, i) {
      const e = topEm[i]; if (!e || !S.layers.co2 || e[0] < 150) { d.style.display = 'none'; return; }
      const c = countries.countries[e[1]]; globe.project(c.lon, c.lat, pr);
      const x = pr.x + globe.emitterSize(e[0]) * globe.pointScale() / 2 + 5, y = pr.y - 9;
      if (pr.visible && x + emW[i] < edgeR && free(x - 2, y - 2, emW[i] + 4, 22)) { d.style.display = ''; d.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; } else d.style.display = 'none';
    });
  }
  function setPlaying(p) { S.playing = p; $('play').textContent = p ? '❚❚' : '▶'; $('play').setAttribute('aria-label', p ? 'Pause timeline' : 'Play timeline'); }
  globe.onFrame(function (dt) {
    if (S.playing) { S.year += S.speed * dt; if (S.year >= Y1) { S.year = Y1; setPlaying(false); } render(false); }
    placeMarkers(); if (weather) weather.frame();
    if (++story.tick % 20 === 0) { credit(); veilLegend(); tiltHint(); nearView(); }
    if (hoverAt && !hov.hidden && ++hoverTick % 8 === 0) regionInfo(hoverAt[0], hoverAt[1]);       /* keep the card true while the globe turns or the year runs */
  });

  /* ---- stories: fly to a place, unveil its NASA photograph and the model's numbers for it. A story opens when its marker is pressed or
     when it is picked in the search box, and at no other time: nothing comes up over the map by itself ---- */
  const story = { cur: null, tick: 0 }, stEl = $('story');
  function tipLine(t, T) { return ['Threshold ' + num(t.b) + ' °C (' + num(t.lo) + '–' + num(t.hi) + '). At ', [signed(T, 2) + ' °C'], ' in ' + Math.round(S.year) + ': ' + (T >= t.b ? 'past the central estimate.' : T >= t.lo ? 'inside the range where tipping becomes possible.' : 'below the estimated range.')]; }
  function storyFacts(s) {
    const body = $('st-facts'); body.textContent = '';
    function li(parts) { const e = el('li'); parts.forEach(function (p) { e.appendChild(typeof p === 'string' ? document.createTextNode(p) : el('b', null, p[0])); }); body.appendChild(e); }
    const a = active(), tr = S.series.trend, pn = S.series.plan, x = S.year - Y0, T = lerpArr(a.q50, x), iE = NALL - 1, f = placeFacts(s), yr = String(Math.round(S.year));
    if (s.tip != null) li(tipLine(TIPS[s.tip], T));
    if (s.facts === 'reef') li(['The world passes 1.5 °C, the top of that range, in ', [String(tr.res.cross15 || 'no year before 2100')], ' on the current trend (' + OBS.x15Src + ': ' + OBS.x15 + ').']);
    if (s.facts === 'ice') { let y22 = null; for (let k = TODAY - Y0; k <= iE; k++) if (tr.q50[k] >= 2.2) { y22 = Y0 + k; break; } li(['September sea ice: ', [num(lerpArr(a.ice, x), 1) + ' M km²'], ' in ' + yr + '. Ice-free Septembers are expected above about 2.2 °C: ' + (y22 ? 'from ' + y22 + ' on the current trend.' : 'not before 2100 on the current trend.')]); }
    if (s.facts === 'sea') li(['Sea level, global mean: ', ['+' + num(lerpArr(a.sl, x) / 10, 0) + ' cm'], ' since 1900 in ' + yr + '; ', ['+' + num(pn.sl[iE] / 10, 0) + ' to +' + num(tr.sl[iE] / 10, 0) + ' cm'], ' by 2100 across the pathways.']);
    if (s.facts === 'emissions') { const a3 = places.a3[s.cc], cn = countries.countries.filter(function (k) { return k.iso === a3; })[0], n = countries.years.length - 1; if (cn) li([s.name + ' emitted ', [num(cn.e[n], 1) + ' Mt'], ' of fossil CO₂ in ' + countries.last + ', ' + (100 * cn.e[n] / countries.world[n]).toFixed(2) + '% of the world total.']); }
    if (s.facts === 'rain' && f.ag >= 0.8) li(['Rainfall here: ', [signed(f.pr * tr.q50[iE], 0) + '%'], ' by 2100 on the current trend; ' + Math.round(f.ag * 100) + '% of models agree on the direction.']);
    li(['Local warming here: ', [signed(f.fac * T, 1) + ' °C'], ' in ' + yr + '; by 2100 ', [signed(f.fac * tr.q50[iE], 1) + ' °C'], ' on the current trend, ', [signed(f.fac * pn.q50[iE], 1) + ' °C'], ' with the integrated strategy.']);
  }
  function openStory(s) {
    story.cur = s;
    const old = $('st-img'), pic = el('img'); pic.id = 'st-img'; pic.alt = s.cap; pic.decoding = 'async'; old.parentNode.replaceChild(pic, old);
    stEl.classList.remove('show'); stEl.hidden = false; $('here').hidden = true;
    $('st-kick').textContent = s.kick; $('st-name').textContent = s.name; $('st-place').textContent = s.place; $('st-credit').textContent = 'Photo: ' + s.credit;
    const cap = $('st-cap'); cap.textContent = s.cap + ' '; const a = el('a', null, 'NASA image ' + s.nasa); a.href = 'https://images.nasa.gov/details/' + s.nasa; a.target = '_blank'; a.rel = 'noopener'; cap.appendChild(a);
    storyFacts(s);
    /* the card comes in once its photograph is ready, then the photograph is unveiled */
    let shown = false; function reveal() {
      if (shown || story.cur !== s) return; shown = true; stEl.classList.add('on'); focusBeside();
      setTimeout(function () { if (story.cur === s) stEl.classList.add('show'); }, 160);
    }
    pic.onload = reveal; pic.onerror = reveal; pic.src = AP + 'img/stories/' + s.id + '.jpg'; if (pic.complete && pic.naturalWidth) reveal(); else setTimeout(reveal, 2500);
  }
  const warmed = {};
  function preload(s) { if (s && !warmed[s.id]) { const im = new Image(); im.decoding = 'async'; im.src = AP + 'img/stories/' + s.id + '.jpg'; warmed[s.id] = im; } }
  function closeStory() {
    if (!story.cur) return;
    story.cur = null; stEl.classList.remove('on', 'show'); globe.setFocus(null, null);
    setTimeout(function () { if (!story.cur) { stEl.hidden = true; if (place) $('here').hidden = false; } }, 450);
  }
  function focusBeside() {                       /* slide the place in view out from under the story card */
    if (!story.cur) return;
    const gr = $('gl').getBoundingClientRect(), sr = $('stage').getBoundingClientRect(), cr = stEl.getBoundingClientRect(), crr = cr.left + cr.width;
    if (window.matchMedia('(max-width:640px)').matches) { globe.setFocus(null, (sr.top + cr.top) / 2 - gr.top); return; }
    const right = sr.right - 8;
    globe.setFocus(Math.min(right - 40, Math.max(crr + 40, (crr + right) / 2)) - gr.left, null);
  }
  function visit(s) { preload(s); globe.flyTo(s.lon, s.lat, s.range).then(function (ok) { if (ok) openStory(s); }); }
  $('st-close').addEventListener('click', function () { closeStory(); });
  globe.onUser = function () { hideHint(); };
  /* which imagery is on screen, and from how high */
  let credKey = null, credAlt = null;
  function credit() {
    const im = globe.imagery(); if (!im) return;
    const st = globe.streets ? globe.streets() : null, map = !!(st && st.on), alt = globe.altitudeKm();
    const at = alt < 0.995 ? Math.round(alt * 100) * 10 + ' m' : alt < 9.95 ? alt.toFixed(1) + ' km' : alt < 1000 ? Math.round(alt) + ' km' : (Math.round(alt / 10) * 10).toLocaleString('en-US') + ' km';
    let t; const s2 = !!(im.src && im.src.merc) && !im.offline;
    if (im.offline || (im.fallback && im.level <= 2)) t = 'NASA Blue Marble, April 2004';
    else if (s2) t = 'Sentinel-2';
    else if (im.src && im.src.sparse) t = map ? 'Landsat, about 2000' : 'Landsat (Global WELD, about 2000), 30 m';
    else t = im.src.label + (im.level >= 6 ? ', ' + im.src.res : '');
    /* inside Switzerland the tiles are made from the photographs of swisstopo, which are credited by name (the box is a little wider than the country) */
    const v = globe.view, swiss = s2 && v.lat > 45.75 && v.lat < 47.9 && v.lon > 5.9 && v.lon < 10.6;
    const key = (map ? 'map|' : '') + t + (swiss ? '|ch' : '') + (globe.relief && globe.relief().on ? '|relief' : ''), box = $('imgcred');
    if (key !== credKey) {                        /* the credits are rebuilt only when they change, so their links stay clickable */
      credKey = key; box.textContent = '';
      const a = function (txt, href) { const e = el('a', null, txt); e.href = href; e.target = '_blank'; e.rel = 'noopener'; return e; };
      if (map) box.append('Map: ', a('© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'), ', ', a('© OpenMapTiles', 'https://openmaptiles.org/'), ', ', a('OpenFreeMap', 'https://openfreemap.org/'));
      /* the imagery and the altitude are a part of their own: a game on the street map keeps the map's credit and leaves this part out */
      const im2 = el('span', 'im'); im2.append((map ? ' · ' : '') + 'Imagery: ');
      if (s2) { im2.append('contains modified ', a('Copernicus Sentinel', 'https://dataspace.copernicus.eu/'), ' data, 10 m'); if (swiss) im2.append(', ', a('© swisstopo', 'https://www.swisstopo.admin.ch/de/orthobilder-swissimage-10-cm')); im2.append(', tiles ', a('© Mapterhorn', 'https://mapterhorn.com/attribution')); } else im2.append(t);
      if (/\|relief$/.test(key)) im2.append(' · terrain ', a('© Mapterhorn and its sources', 'https://mapterhorn.com/attribution'));
      im2.append(' · altitude '); credAlt = document.createTextNode(''); im2.append(credAlt); box.append(im2);
      if (!credSeen[key]) { credSeen[key] = 1; credShow(5000); }      /* each set of credits stands for five seconds the first time it comes up; after that it waits behind its button */
    }
    if (credAlt.nodeValue !== at) credAlt.nodeValue = at;
  }
  /* on a small screen the credits stand for five seconds when they first come up and then fold behind the button with an i; a touch brings them back */
  let credFold = 0; const credSeen = {};
  function credShow(ms) {
    const lg = $('legend'), b = $('cred-i'); lg.classList.remove('fold'); b.setAttribute('aria-expanded', 'true'); clearTimeout(credFold);
    credFold = setTimeout(function () { lg.classList.add('fold'); b.setAttribute('aria-expanded', 'false'); }, ms);
  }
  $('cred-i').addEventListener('click', function () { credShow(8000); });
  /* zoomed in to where the weather line shows, the page counts as near: a small screen then gives the room of the title to the map */
  let nearOn = false, homeOn = false, byOn = false, hereY = null;
  function nearView() {
    const a = globe.altitudeKm ? globe.altitudeKm() : 1e9, on = nearOn ? a < 2300 : a < 2000, small = !!(window.matchMedia && window.matchMedia('(max-width:640px)').matches);
    if (on !== nearOn) { nearOn = on; document.body.classList.toggle('near', on); if (small) window.dispatchEvent(new Event('resize')); }
    /* over the visitor's own place with its card open, the card already tells the weather: the line at the top makes room on a small screen */
    const home = !!(place && place.how === 'gps' && document.body.classList.contains('show-here') && $('here').open && !$('here').hidden && wxKm(globe.view.lon, globe.view.lat, place.lon, place.lat) < 15);
    if (home !== homeOn) { homeOn = home; document.body.classList.toggle('at-home', home); }
    /* and the spot itself is drawn in the room the card leaves under it, not behind the card; when the view leaves the spot the card is put away
       (the button brings it back) */
    const card = $('here'), by = !!(place && place.how === 'gps' && wxKm(globe.view.lon, globe.view.lat, place.lon, place.lat) < 15);
    if (small && byOn && !by && document.body.classList.contains('show-here')) { card.open = false; showHere(false); } byOn = by;
    const under = small && !story.cur && !!place && place.how === 'gps' && document.body.classList.contains('show-here') && card.open && !card.hidden && !document.body.classList.contains('arcade');
    if (under) { const cr = card.getBoundingClientRect(), gr = $('gl').getBoundingClientRect(), lg = $('legend').getBoundingClientRect(), y = Math.round((cr.bottom + Math.min(gr.bottom, lg.top)) / 2 - gr.top); if (y !== hereY && y > cr.bottom - gr.top + 20) { hereY = y; globe.setFocus(null, y); } }
    else if (hereY != null) { hereY = null; if (!story.cur) globe.setFocus(null, null); }
  }
  let legendVeiled = false;
  function veilLegend() {                         /* the colour key goes with the data it explains */
    const dv = globe.dataVisible ? globe.dataVisible() : 1, lg = $('legend'); lg.style.setProperty('--dv', dv.toFixed(2));
    if (!legendVeiled && dv < 0.04) { legendVeiled = true; lg.classList.add('veiled'); } else if (legendVeiled && dv > 0.1) { legendVeiled = false; lg.classList.remove('veiled'); }
  }
  let hintTimer = 0, hintHold = 0, tiltHinted = false;
  function showHint() { const h = $('hint'), im = globe.imagery(); if (!im || im.offline) return; h.hidden = false; requestAnimationFrame(function () { h.classList.add('on'); }); hintTimer = setTimeout(hideHint, window.matchMedia && window.matchMedia('(max-width:640px)').matches ? 6000 : 11000); }
  function hideHint(force) { const h = $('hint'); if (force !== true && performance.now() < hintHold) return; clearTimeout(hintTimer); if (h.hidden) return; h.classList.remove('on'); setTimeout(function () { h.hidden = true; }, 500); }
  $('hint-x').addEventListener('click', function () { hideHint(true); });
  function tiltHint() {                           /* once, when the buildings first stand up: how to look around them */
    const b = globe.buildings ? globe.buildings() : null;
    if (tiltHinted || !b || b.shown < 1 || b.G < 0.7 || !(window.matchMedia && window.matchMedia('(pointer: fine)').matches) || window.matchMedia('(max-width:640px)').matches) return;
    tiltHinted = true; clearTimeout(hintTimer); const h = $('hint');
    h.querySelector('span').textContent = 'Buildings stand up from here. Right-drag or Shift-drag to tilt and turn.';
    h.hidden = false; requestAnimationFrame(function () { h.classList.add('on'); }); hintHold = performance.now() + 6000; hintTimer = setTimeout(function () { hideHint(true); }, 12000);
  }

  /* ---- controls ---- */
  $('play').addEventListener('click', function () { if (!S.playing && S.year >= Y1 - 0.5) S.year = Y0; setPlaying(!S.playing); });
  $('yr').addEventListener('input', function () { S.year = +$('yr').value; setPlaying(false); render(true); });
  $('today').addEventListener('click', function () { S.year = TODAY; setPlaying(false); render(true); });
  $('speed').addEventListener('change', function () { S.speed = +$('speed').value; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { $('methods').hidden = true; hov.hidden = true; if (story.cur) closeStory(); ['left', 'right'].forEach(function (w) { $(w).classList.remove('open'); $('btn-' + w).setAttribute('aria-expanded', 'false'); }); }
    if (e.key === ' ' && !/INPUT|BUTTON|SELECT|SUMMARY|A/.test(document.activeElement.tagName)) { e.preventDefault(); $('play').click(); }
  });
  $('btn-methods').addEventListener('click', function () { $('methods').hidden = false; $('m-close').focus(); });
  $('m-close').addEventListener('click', function () { $('methods').hidden = true; $('btn-methods').focus(); });
  $('methods').addEventListener('click', function (e) { if (e.target === $('methods')) $('methods').hidden = true; });
  function drawer(which) {
    const other = which === 'left' ? 'right' : 'left', open = !$(which).classList.contains('open');
    $(which).classList.toggle('open', open); $(other).classList.remove('open');
    $('btn-' + which).setAttribute('aria-expanded', String(open)); $('btn-' + other).setAttribute('aria-expanded', 'false');
    if (which === 'right' && open) { chT.drawBase(); chE.drawBase(); }
  }
  $('btn-left').addEventListener('click', function () { drawer('left'); }); $('btn-right').addEventListener('click', function () { drawer('right'); });

  /* ---- a quiet screen: the panels, the layer switches and the captions wait behind one menu, as they do on a small screen ----
     The rules written for narrow windows are made to hold at every width; "Show all panels" brings the wide layout back. */
  const narrowRules = [];
  Array.prototype.forEach.call(document.styleSheets, function (sh) { let rules; try { rules = sh.cssRules; } catch (e) { return; } Array.prototype.forEach.call(rules, function (r) { if (r.media && /max-width:\s*1080px/.test(r.media.mediaText) && /grid-template-columns/.test(r.cssText)) narrowRules.push(r); }); });
  const menu = $('menu'), menuBtn = $('btn-menu');
  function setQuiet(q, keep) {
    document.body.classList.toggle('quiet', q); narrowRules.forEach(function (r) { r.media.mediaText = q ? 'all' : '(max-width:1080px)'; });
    menu.querySelector('[data-act=full]').setAttribute('aria-pressed', String(!q)); $('left').classList.remove('open'); $('right').classList.remove('open');
    if (keep) { try { localStorage.setItem('ccg.ui', q ? 'quiet' : 'full'); } catch (e) { /* fine */ } }
    window.dispatchEvent(new Event('resize')); chT.drawBase(); chE.drawBase();
  }
  function showMenu(on) { menu.hidden = !on; menuBtn.setAttribute('aria-expanded', String(on)); if (on) { const f = menu.querySelector('button'); if (f) f.focus(); } }
  menuBtn.addEventListener('click', function () { showMenu(menu.hidden); });
  document.addEventListener('pointerdown', function (e) { if (!menu.hidden && !(e.target.closest && (e.target.closest('#menu') || e.target.closest('#btn-menu')))) showMenu(false); }, true);
  menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { showMenu(false); menuBtn.focus(); } });
  menu.addEventListener('click', function (e) {
    const b = e.target.closest && e.target.closest('button'); if (!b) return; const act = b.getAttribute('data-act'), body = document.body;
    if (act === 'left' || act === 'right') { showMenu(false); drawer(act); }
    else if (act === 'layers') { b.setAttribute('aria-pressed', String(body.classList.toggle('show-layers'))); window.dispatchEvent(new Event('resize')); }
    else if (act === 'here') { const on = !body.classList.contains('show-here'); showHere(on); if (on) $('here').open = true; }
    else if (act === 'stories') { showMenu(false); findShow(true, true); }
    else if (act === 'arcade') { showMenu(false); if (arcade) arcade.openMenu(); }
    else if (act === 'methods') { showMenu(false); $('btn-methods').click(); }
    else if (act === 'full') setQuiet(!body.classList.contains('quiet'), true);
  });
  let quiet0 = true; try { quiet0 = localStorage.getItem('ccg.ui') !== 'full'; } catch (e) { /* fine */ }
  if (/[?&]ui=full/.test(location.search)) quiet0 = false; else if (/[?&]ui=quiet/.test(location.search)) quiet0 = true;
  setQuiet(quiet0, false);
  function showHere(on) { document.body.classList.toggle('show-here', on); const mi = menu.querySelector('[data-act=here]'); mi.hidden = !place; mi.setAttribute('aria-pressed', String(on)); }
  if (!place) menu.querySelector('[data-act=here]').hidden = true;
  $('here-x').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); $('here').open = false; showHere(false); });      /* inside the summary: the press hides the card and does not unfold it */

  /* ---- the arcade: retro games on the map ---- */
  let ARC_API = '';                               /* the address of the board service of the arcade, once there is one */
  /*PRIVATE*/ ARC_API = decodeURIComponent((/[?&]api=([^&#]+)/.exec(location.search) || ['', ''])[1]);
  /* the weather of a point is asked of MET Norway through the board service (server/worker.js, GET /wx): it keeps each answer until it runs
     out, so that many visitors looking at one town make one request, and MET Norway sees the service and no visitor. Without the service
     the page asks MET Norway itself */
  const WX_RELAY = ARC_API ? ARC_API + '/wx' : '';
  const arcade = globe.at && typeof createArcade === 'function' && !/[?&]arcade=off/.test(location.search) ? createArcade(globe, { canvas: $('arc'), ui: $('arcui'), coins: $('coins'), api: ARC_API, facts: arcadeFacts, tag: arcadeTag, site: /\/next\/(index\.html)?$/.test(location.pathname) ? location.origin + location.pathname.replace(/index\.html$/, '') : null }) : null;   /* a card made on the preview page leads back to the preview, where its place is known */
  if (!arcade) menu.querySelector('[data-act=arcade]').hidden = true;
  /* the keeper's view of the boards, for whoever opens the page with ?keeper=1: without the key of the board service it can change nothing */
  if (arcade && ARC_API && /[?&]keeper=1(&|#|$)/.test(location.search) && typeof createKeeper === 'function') createKeeper({ api: ARC_API, places: arcade.places.map(function (p) { return { id: p.id, name: p.name }; }), own: { name: ARC_SESU, key: function () { return arcade.store.key; }, has: function () { return arcade.own(); }, set: function (v) { arcade.own(!!v); } } });
  const playQ = arcade ? /[?&]play=([^&#]+)/.exec(location.search) : null;      /* a link from a shared card: fly to its place and start the game there */
  if (playQ) setTimeout(function () { try { const vs = /[?&]vs=([^&#]+)/.exec(location.search); arcade.play(decodeURIComponent(playQ[1]), vs ? decodeURIComponent(vs[1]) : null); } catch (e) { /* an address that names no place */ } }, 2600);
  /* ---- the search box: type the name of a city, a landmark, a stadium or a campus, and fly there. The places of the arcade and the nine
     stories are found at once (in English or in Korean); the list of the world's larger towns is read when the box is first opened. A place
     with a game is flown to as a trip is, and its game starts there; a town without one is simply flown to. Any other name can be put to
     a search of OpenStreetMap (src/search.js): that happens only when the last row is chosen, and then the words typed are all that is sent ---- */
  const findBox = $('find'), findBtn = $('btn-find'), findQ = $('find-q'), findList = $('find-list'), findCred = $('find-cred'); let towns = null, townsAsked = false, findRows = [], findSel = 0, findMode = 'list';
  function storyRows(q) {
    const nq = findNorm(q), toks = nq.split(' ').filter(Boolean), out = [];
    STORIES.forEach(function (st) { const sc = nq ? findScore(nq, toks, findNorm(st.name), findNorm(st.place + ' ' + st.kick + ' story ' + st.aka)) : 1; if (sc) out.push({ kind: 'story', name: st.name, sub: 'Story · ' + st.place, story: st, s: sc + 10 }); });
    return out;
  }
  function findRender(note) {
    findList.textContent = ''; findCred.hidden = findMode !== 'world' || !findRows.length;
    if (!findRows.length) { findList.appendChild(el('li', 'none', note || 'Nothing by that name')); return; }
    findRows.forEach(function (r, i) {
      const li = el('li', r.kind); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === findSel)); li.appendChild(el('b', null, r.name)); li.appendChild(el('small', null, r.sub));
      li.addEventListener('click', function () { findGo(r); }); findList.appendChild(li);
    });
  }
  function findFill() {
    const q = findQ.value.trim(), places = arcade ? arcade.places.filter(function (p) { return !/^lab-/.test(p.id); }) : [], title = function (g) { return arcade && arcade.games[g] ? arcade.games[g].title : ''; };
    findMode = 'list'; findSel = 0;
    findRows = q ? findPlaces(q, places, towns, 8, title).concat(storyRows(q)).sort(function (a, b) { return b.s - a.s; }).slice(0, 8) : [];
    if (findNorm(q).length >= 2 && globe.at) findRows.push({ kind: 'world', name: 'Search the world map', sub: q.length > 22 ? q.slice(0, 21) + '…' : q, q: q });      /* the last row: any other place, by a search of OpenStreetMap */
    findRender(!q ? 'Try KAIST, Tokyo, Camp Nou or 서울' : towns ? 'Nothing by that name' : 'Nothing by that name among the games (the towns are still loading)');
  }
  function findShow(on, stories) {
    findBox.hidden = !on; findBtn.setAttribute('aria-expanded', String(on)); if (!on) return; showMenu(false); findQ.value = '';
    if (stories) { findMode = 'list'; findSel = 0; findRows = storyRows(''); findRender(); } else findFill();
    if (!stories || !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) setTimeout(function () { findQ.focus(); }, 20);      /* the list of the stories is read, not typed into: on a touch screen no keyboard comes up over it */
    askTowns();
  }
  function askTowns() {
    if (townsAsked) return; townsAsked = true;
    fetch(AP + 'data/cities.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !Array.isArray(j.towns)) return; towns = j.towns; if (!findBox.hidden && findMode === 'list' && findQ.value.trim()) findFill();
      if (place && place.how === 'gps') { const n = nearName(place.lon, place.lat); if (n && n !== place.label) { place.label = n; youMark(); $('here-name').textContent = n; } }      /* the device's place gets its name once the towns are here */
    }).catch(function () { /* the places of the arcade can still be found */ });
  }
  /* a name the page's own lists do not hold: asked of Photon, never more often than every second and a half, and each answer is kept for this visit */
  let worldAt = 0, worldBusy = false; const worldMemo = new Map();
  function worldShow(q, rows) {                   /* the answer is always shown as a list: which of the places was meant is the visitor's to say */
    if (findBox.hidden || findQ.value.trim() !== q) return;      /* the box was closed, or the words have changed meanwhile */
    findMode = 'world'; findRows = rows; findSel = 0;
    findRender('Nothing by that name on the map. Try its English name, or its name where it is.');
  }
  function worldFind(q) {
    q = String(q || '').trim(); const key = findNorm(q); if (key.length < 2 || worldBusy) return;
    if (worldMemo.has(key)) { worldShow(q, worldMemo.get(key)); return; }
    worldBusy = true; findMode = 'wait'; findRows = []; findRender('Searching the map…');
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    setTimeout(function () {
      worldAt = Date.now(); const tm = setTimeout(function () { if (ac) ac.abort(); }, 9000);
      fetch(findWorldUrl(q), { signal: ac ? ac.signal : undefined }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { const rows = findWorld(j, q, 6); worldMemo.set(key, rows); if (worldMemo.size > 40) worldMemo.delete(worldMemo.keys().next().value); return rows; })
        .then(function (rows) { clearTimeout(tm); worldBusy = false; worldShow(q, rows); },
          function () { clearTimeout(tm); worldBusy = false; if (!findBox.hidden && findQ.value.trim() === q) { findMode = 'list'; findRows = []; findRender('The map search did not answer. The lists of this page still work.'); } });
    }, Math.max(0, 1500 - (Date.now() - worldAt)));
  }
  /* ---- the weather now, the local hour and signals of disaster (src/wx.js). The line at the top names the place in view: a place of the
     arcade when the view stands on one, otherwise the largest town close by ---- */
  function utcHour(ms) { const d = new Date(ms), p2 = function (v) { return (v < 10 ? '0' : '') + v; }; return d.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ' UTC'; }
  function nameHere(lon, lat) {
    if (arcade) { let best = null, bd = 1.0; arcade.places.forEach(function (p) { if (/^lab-/.test(p.id)) return; const km = wxKm(lon, lat, p.lon, p.lat); if (km < bd) { bd = km; best = p; } }); if (best) return best.name; }
    if (!towns) { askTowns(); return undefined; }
    const t = wxTown(towns, lon, lat); return t ? (t.at ? t.name : 'near ' + t.name) : null;
  }
  weather = globe.at && typeof createWeather === 'function' && !/[?&]weather=off/.test(location.search) ? createWeather({ box: $('stage'), markers: markerBox, globe: globe, base: AP, nameOf: nameHere, met: WX_RELAY,
    busy: function () { return !!story.cur || document.body.classList.contains('arcade'); },
    onWind: function (w) { if (globe.setWind(w.u, w.v)) applyLayers(); }, onPicture: function (p) { if (globe.setLive(p.px, p.nx, p.ny)) applyLayers(); } }) : null;
  const wxBtn = $('btn-wx');
  if (wxBtn && weather) wxBtn.addEventListener('click', function () {      /* the cloud in the top bar: the live map of cloud, rain and snow, on and off */
    const on = !(S.layers.nowC || S.layers.nowT); COLOURED.forEach(function (k) { S.layers[k] = false; }); if (on) S.layers.nowC = true; else S.layers.temp = true;
    document.body.classList.toggle('show-layers', on || menu.querySelector('[data-act=layers]').getAttribute('aria-pressed') === 'true'); applyLayers(); window.dispatchEvent(new Event('resize'));
  }); else if (wxBtn) wxBtn.hidden = true;
  function findGo(r) {
    if (r.kind === 'world') { worldFind(r.q); return; }
    findShow(false); closeStory();
    if (r.kind === 'story') { visit(r.story); return; }
    if (r.kind === 'game' && arcade) { arcade.flyTo(r.id); return; }
    const g = $('gl').getBoundingClientRect(), range = r.kind === 'map' ? findRange(r, g.height > 0 ? g.width / g.height : 1) : 0.0045;      /* a place of the world is seen whole; a town from where its streets show */
    if (arcade) arcade.cruise({ name: r.name, lon: r.lon, lat: r.lat, range: range }); else globe.flyTo(r.lon, r.lat, range);
  }
  /* ---- the button of the top bar: the place of the device itself. The browser asks the visitor before it gives a position. The page uses
     it here and nowhere else: the weather there is looked up in the fields of the global model, which are fetched whole, and within 15 km
     of it no service is asked about the point in view (src/wx.js). It is not kept, and it is not written into the address of the page ---- */
  const locBtn = $('btn-locate'), toastEl = $('toast'); let locBusy = false, toastTimer = 0, nowTimer = 0;
  function toast(text) { toastEl.textContent = text; toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 7000); }
  function nearName(lon, lat) {                  /* a name for a spot: near the closest of the larger towns; nothing while the list of towns is not here */
    if (!towns) { askTowns(); return null; }
    const t = wxTown(towns, lon, lat); return t ? 'Near ' + t.name : null;
  }
  function setPlace(p) {                          /* the device's position becomes the visitor's place: its marker, its card, and what the weather may ask */
    place = p; pf = placeFacts(p); p.cc = null; p.name = null;
    p.label = nearName(p.lon, p.lat) || (pf.reg ? regionName(pf.reg.n) : 'Your position');
    youMark(); if (weather) weather.own({ lon: p.lon, lat: p.lat, km: 15 }); hereCard(); showHere(true); locBtn.classList.add('on');
    clearInterval(nowTimer); nowTimer = setInterval(function () { if (place === p && !document.hidden && document.body.classList.contains('show-here')) hereNow(); }, 10 * 60000);
  }
  function locate() {
    if (locBusy) return;
    locBusy = true; locBtn.classList.add('busy'); showMenu(false); findShow(false);
    navigator.geolocation.getCurrentPosition(function (pos) {
      locBusy = false; locBtn.classList.remove('busy');
      const c = pos && pos.coords, la = c ? +c.latitude : NaN, lo = c ? +c.longitude : NaN;
      if (!(Math.abs(la) <= 90) || !(Math.abs(lo) <= 180)) { toast('The device gave no position. Try again.'); return; }
      closeStory(); setPlace({ lat: la, lon: lo, how: 'gps', acc: c.accuracy > 0 ? +c.accuracy : 0 });
      if (arcade) arcade.cruise({ name: 'WHERE YOU ARE', lon: lo, lat: la, range: 0.0045 }); else globe.flyTo(lo, la, 0.0045);
    }, function (e) {
      locBusy = false; locBtn.classList.remove('busy');
      toast(e && e.code === 1 ? 'Location is switched off for this page. Allow it for this site in the browser, then press the button again.' : e && e.code === 3 ? 'The device took too long to find its position. Try again.' : 'The device could not find its position just now.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60000 });
  }
  if (locBtn) { if (!navigator.geolocation || !globe.at) locBtn.hidden = true; else locBtn.addEventListener('click', locate); }
  if (findBtn && findBox) {
    findBtn.addEventListener('click', function () { findShow(findBox.hidden); });
    findQ.addEventListener('input', findFill);
    findQ.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;      /* a syllable is still being put together: the keys belong to the input method */
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!findRows.length) return; findSel = (findSel + (e.key === 'ArrowDown' ? 1 : findRows.length - 1)) % findRows.length; Array.prototype.forEach.call(findList.children, function (li, i) { li.setAttribute('aria-selected', String(i === findSel)); if (i === findSel && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); }); }
      else if (e.key === 'Enter') { e.preventDefault(); if (findRows[findSel]) findGo(findRows[findSel]); }
      else if (e.key === 'Escape') { findShow(false); findBtn.focus(); }
    });
    document.addEventListener('pointerdown', function (e) { if (!findBox.hidden && !(e.target.closest && (e.target.closest('#find') || e.target.closest('#btn-find')))) findShow(false); }, true);
    window.addEventListener('keydown', function (e) { if (e.key === '/' && findBox.hidden && !document.body.classList.contains('arcade') && !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) { e.preventDefault(); findShow(true); } });
  }
  document.addEventListener('pointerdown', function (e) { if (!(e.target.closest && e.target.closest('.tp'))) { hov.hidden = true; hoverAt = null; } }, true);
  function regionInfo(cx, cy) {
    const p = globe.pick(cx, cy); hoverAt = p ? [cx, cy] : null; if (!p) { hov.hidden = true; return; }
    const c = Math.max(0, Math.min(359, Math.floor(p.lon + 180))), r = Math.max(0, Math.min(179, Math.floor(90 - p.lat))), i = (r * 360 + c) * 4, reg = regions.regions[regData[i]];
    const fac = patData[i] / 255 * 4, s = active(), x = S.year - Y0, land = regData[i + 1] > 127, T = lerpArr(s.q50, x);
    const pp = (prData[i] / 255 * regions.precip.scale + regions.precip.offset) * T, ag = prData[i + 1] / 255;
    hov.textContent = ''; hov.appendChild(el('b', null, (reg ? regionName(reg.n) : 'Open ocean') + ' · ' + (land ? 'land' : 'sea')));
    hov.appendChild(el('div', 'big', signed(fac * T, 1) + ' °C in ' + Math.round(S.year)));
    hov.appendChild(el('small', 'rg', 'Range ' + num(fac * lerpArr(s.q5, x), 1) + ' to ' + num(fac * lerpArr(s.q95, x), 1) + ' °C. Warms ' + fac.toFixed(2) + ' times the global mean.'));
    hov.appendChild(el('small', null, ag >= 0.8 ? 'Rainfall ' + signed(pp, 0) + '% (' + Math.round(ag * 100) + '% of models agree on the direction).' : 'Rainfall: models do not agree on the direction here.'));
    placeCard(cx, cy);
  }
  globe.onHover = regionInfo; globe.onClick = regionInfo; globe.onLeave = function () { hov.hidden = true; hoverAt = null; };
  function onResize() {
    const sr = $('stage').getBoundingClientRect(), ar = $('app').getBoundingClientRect(); edgeL = sr.left - ar.left; edgeR = sr.right - ar.left - 4;
    globe.resize(); chT.drawBase(); chE.drawBase(); focusBeside();
  }
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', function () { globe.setPaused(document.hidden); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { chT.drawBase(); chE.drawBase(); measureLabels(); emEls.forEach(function (d, i) { d.style.display = ''; emW[i] = d.offsetWidth; }); });

  measureLabels(); syncLevers(); globe.start(); applyLayers(); onResize(); refreshScenario(); hereCard();
  await breathe();
  for (let w = 0, t0 = performance.now(); w < 150 && performance.now() - t0 < 600; w += 15) { globe.warm(15); await breathe(); }   /* develop the trails before the page appears, unless the device is slow */
  $('loading').hidden = true;
  globe.startOpening();
  fetch(AP + 'data/stars.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && globe.setStars) globe.setStars(j.stars); }).catch(function () {});
  setTimeout(showHint, reduce ? 600 : 5600);
  if (bigScreen && !reduce) setTimeout(function () { globe.loadSky(AP + 'img/sky_4k.jpg'); }, 7000);
  window.__sim = { arcade: arcade, weather: weather, S: S, setYear: function (y) { S.year = y; render(true); }, setScenario: setScenario, stories: STORIES, openStory: openStory, closeStory: closeStory, visit: visit, setLayer: function (k, v) { S.layers[k] = v; if (v && COLOURED.indexOf(k) >= 0) COLOURED.forEach(function (q) { if (q !== k) S.layers[q] = false; }); applyLayers(); }, globe: globe, eng: eng, LM: LM, place: place, placeFacts: pf, ready: true };
  } catch (e) { fail('The page hit a problem while starting (' + (e && e.message ? e.message : e) + '). Reload to try again.'); throw e; }
})();
