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
