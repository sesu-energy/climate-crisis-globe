/* Finding a place by typing its name: the places of the arcade (a city, a landmark, a stadium, a campus, in English or in Korean) and the larger
   towns of the world (data/cities.json, read when the box is first opened). These are the pure parts; the box itself is in app.js.
     findNorm(text)                    the text as it is compared: lower case, without accents, signs as spaces
     findPlaces(q, places, cities, n)  up to n rows, best first: { kind: 'game' | 'city', name, sub, lon, lat, id }
   places: [{ id, name, g, lon, lat, aka }] with title(g) for the name of the game; cities: [[name, country code, lat, lon, Korean name]], the largest first. */
const FIND_PLAIN = { 'ł': 'l', 'ø': 'o', 'đ': 'd', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ı': 'i', 'þ': 'th', 'ð': 'd' };      /* letters that do not come apart into a letter and an accent */
function findNorm(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/(^|[^a-z])st\.?\s+(?=[a-z])/g, '$1saint ').replace(/[\u00c0-\u024f\u1e00-\u1eff]/g, function (c) { return FIND_PLAIN[c] || c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }).replace(/[^a-z0-9\u3131-\u318e\uac00-\ud7a3\u3040-\u30ff\u4e00-\u9fff]+/g, ' ').trim();
}
function findScore(q, toks, name, more) {              /* how well a name (and the other words for it) answers what was typed; 0 when it does not */
  if (!q) return 0; const words = name.split(' '), all = (name + ' ' + more).trim(), aw = all.split(' ');
  for (let i = 0; i < toks.length; i++) { const t = toks[i]; if (!aw.some(function (w) { return w.indexOf(t) === 0; }) && all.indexOf(t) < 0) return 0; }   /* every word typed has to be found */
  if (name === q) return 100; if (name.indexOf(q) === 0) return 85; if (words.some(function (w) { return w.indexOf(q) === 0; })) return 70;
  if (toks.every(function (t) { return words.some(function (w) { return w.indexOf(t) === 0; }); })) return 62;
  if (more.split(' ').some(function (w) { return w === q; })) return 58; if (toks.every(function (t) { return aw.some(function (w) { return w.indexOf(t) === 0; }); })) return 50;
  return name.indexOf(q) >= 0 ? 40 : 28;
}
function findKm(a, b, c, d) { const D = Math.PI / 180, h = Math.pow(Math.sin((d - b) * D / 2), 2) + Math.cos(b * D) * Math.cos(d * D) * Math.pow(Math.sin((c - a) * D / 2), 2); return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
function findPlaces(q, places, cities, n, title) {
  const nq = findNorm(q), toks = nq.split(' ').filter(Boolean), out = []; n = n || 8; if (!nq) return out;
  (places || []).forEach(function (p) { const s = findScore(nq, toks, findNorm(p.name), findNorm(p.aka)); if (s) out.push({ kind: 'game', name: p.name, sub: title ? title(p.g) : '', lon: p.lon, lat: p.lat, id: p.id, g: p.g, s: s + 15 }); });
  let town = null;
  (cities || []).forEach(function (c, i) { const nn = findNorm(c[0]), ko = findNorm(c[4]), s = findScore(nq, toks, nn, ko); if (!s) return; const named = nn === nq || ko.split(' ').indexOf(nq) >= 0, row = { kind: 'city', name: c[0], sub: c[1], lon: c[3], lat: c[2], s: (named ? 130 : s) - Math.min(9, i / 400) };      /* a town named in full comes before everything in it; of two towns of one name, the larger */ out.push(row); if (!town || row.s > town.s) town = row; });
  if (town && town.s >= 58) (places || []).forEach(function (p) {      /* a town that was named brings the games in and around it */
    const km = findKm(town.lon, town.lat, p.lon, p.lat), own = out.filter(function (r) { return r.id === p.id; })[0]; if (km > 45) return;
    if (own) { own.s = Math.max(own.s, town.s - 0.5 - km / 1000); return; }      /* a place that answers by its own name as well stands before the others of its town */
    out.push({ kind: 'game', name: p.name, sub: title ? title(p.g) : '', lon: p.lon, lat: p.lat, id: p.id, g: p.g, s: town.s - 1 - findKm(town.lon, town.lat, p.lon, p.lat) / 100 });
  });
  const first = function (r) { return /^(quad|sudoku)/.test(r.g || '') ? 0 : 1; };      /* two games of one name, at a university: its Sudoku comes first */
  out.sort(function (a, b) { return b.s - a.s || (a.name < b.name ? -1 : a.name > b.name ? 1 : first(a) - first(b) || ((a.id || '') < (b.id || '') ? -1 : 1)); });
  if (out.length && out[0].s >= 58) return out.filter(function (r) { return r.s >= 45; }).slice(0, n);      /* where something answers well, what only holds the letters somewhere inside a word is left out */
  return out.slice(0, n);
}

/* ---- any other place of the world, by a search of OpenStreetMap ----
   The lists above are the page's own. A name they do not hold can be put to Photon, the open search service of komoot over OpenStreetMap data.
   That happens only when the visitor asks for it, and what is sent is the text that was typed: no position and nothing else.
     findWorldUrl(q)             the address the question is put to
     findWorld(answer, q, n)     up to n rows from its answer, best first: { kind: 'map', name, sub, lon, lat, w, h, type }
                                 w and h are how many kilometres the place is across and from north to south, where the answer says so
     findRange(row, aspect)      how close a flight to such a row should end, as the globe counts height (in radii of the Earth) */
const FIND_WORLD = 'https://photon.komoot.io/api/';
function findWorldUrl(q) { return FIND_WORLD + '?q=' + encodeURIComponent(String(q == null ? '' : q).trim().slice(0, 120)) + '&limit=10&lang=en'; }
/* The order of the answer is the service's own judgement of what was meant, in any language, and it is kept. It is only nudged: what a
   traveller types a name for (a town, a mountain, a landmark) may pass a street, a shop or a cafe that carries the name and stands a place
   or two before it. The name on a row is the English one where there is one, so a name typed in another script cannot be compared with it:
   no row is taken for the one that was meant, and the visitor chooses */
const FIND_KEY = { place: 1.5, natural: 1.5, tourism: 1.5, man_made: 1.5, historic: 1.5, boundary: 1, waterway: 1, leisure: 1, aeroway: 1, railway: 0.5, amenity: 0.5, building: 0.5, highway: -1, shop: -1.5, office: -1.5, craft: -1.5 };
const FIND_DULL = /^(restaurant|cafe|fast_food|food_court|bar|pub|bank|atm|pharmacy|parking|parking_entrance|fuel|charging_station|bus_stop|bus_station|taxi|toilets|hotel|hostel|guest_house|motel|apartment|information|clinic|dentist|doctors|car_rental|bicycle_rental|post_box|bench)$/;
function findWorld(j, q, n) {
  const fs = j && Array.isArray(j.features) ? j.features : [], nq = findNorm(q), out = [];
  fs.forEach(function (f, i) {
    const p = f && f.properties, g = f && f.geometry, c = g && g.type === 'Point' && Array.isArray(g.coordinates) ? g.coordinates : null;
    if (!p || !c || typeof p.name !== 'string' || !p.name.trim() || !isFinite(c[0]) || !isFinite(c[1]) || Math.abs(c[1]) > 90 || Math.abs(c[0]) > 180) return;
    const key = String(p.osm_key || ''), val = String(p.osm_value || ''), name = p.name.trim().slice(0, 80), nn = findNorm(name);
    const s = -i + (FIND_KEY[key] || 0) + (FIND_DULL.test(val) ? -2 : 0) + (nn === nq ? 0.5 : 0);
    const what = (val && val !== 'yes' ? val : key).replace(/_/g, ' '), where = [];
    [p.city || p.district || p.county, p.state, p.country].forEach(function (x) { if (typeof x === 'string' && x.trim() && x.trim() !== name && where.indexOf(x.trim()) < 0) where.push(x.trim()); });
    const row = { kind: 'map', name: name, sub: (what ? what + (where.length ? ' · ' : '') : '') + where.join(', '), lon: +c[0], lat: +c[1], type: String(p.type || ''), s: s };
    const e = Array.isArray(p.extent) && p.extent.length === 4 && p.extent.every(function (v) { return typeof v === 'number' && isFinite(v); }) ? p.extent : null;      /* west, north, east, south */
    if (e) { const mid = (e[1] + e[3]) / 2, dl = ((e[2] - e[0]) % 360 + 360) % 360; row.w = 111.32 * Math.cos(mid * Math.PI / 180) * dl; row.h = 111.32 * Math.abs(e[1] - e[3]); }
    if (out.some(function (r) { return findNorm(r.name) === nn && findKm(r.lon, r.lat, row.lon, row.lat) < 1.5; })) return;      /* one place, mapped twice */
    out.push(row);
  });
  out.sort(function (a, b) { return b.s - a.s; });
  return out.slice(0, n || 6);
}
/* a flight to a row of the world ends where the place fits the screen (the globe sees 3,415 km of ground from north to south at a height of
   one radius, and as much across as the screen is wide for its height); a single building or a point is looked at from about 8 km */
function findRange(row, aspect) {
  const a = aspect > 0 ? aspect : 1;
  if (row && row.w >= 0 && row.h >= 0 && (row.w > 0 || row.h > 0)) return Math.max(0.0012, Math.min(0.9, Math.max(row.w / a, row.h) * 1.2 / 3415));
  return { country: 0.4, state: 0.12, county: 0.03, city: 0.0078, district: 0.0045, locality: 0.0045 }[row && row.type] || 0.0012;
}
