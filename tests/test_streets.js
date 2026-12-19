/* Checks the street-map code: Web Mercator tile arithmetic, the vector tile reader, the grouping of features and the names: node tests/test_streets.js */
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(__dirname + '/../src/streets.js', 'utf8') + '\n;({ STREETS, mercX, mercY, mercLat, streetLevelFor, streetWindow, streetKit, streetEngine });';
const G = vm.runInNewContext(code, { Math: Math, TextDecoder: TextDecoder, console: console, setTimeout: setTimeout });
let bad = 0;
function ok(c, msg) { if (!c) { bad++; console.log('FAIL', msg); } }

/* ---- tile arithmetic ---- */
ok(Math.abs(G.mercY(0) - 0.5) < 1e-15 && Math.abs(G.mercY(85.0511287798066)) < 1e-12 && Math.abs(G.mercY(-85.0511287798066) - 1) < 1e-12, 'Mercator limits');
[-80, -33.9, 0, 37.5665, 60, 84].forEach(function (la) { ok(Math.abs(G.mercLat(G.mercY(la)) - la) < 1e-10, 'latitude round trip ' + la); });
/* Seoul City Hall is in tile 14/13970/6344 of the public tile scheme */
ok(Math.floor(G.mercX(126.978) * 16384) === 13970 && Math.floor(G.mercY(37.5665) * 16384) === 6344, 'tile of Seoul City Hall');
/* at 0.455 m per pixel in Seoul a 512-pixel map tile of level 17 is about one tile pixel per screen pixel */
ok(Math.abs(G.streetLevelFor(0.455, 37.5665, 1) - 17.06) < 0.02 && G.streetLevelFor(30, 0, 1) < G.streetLevelFor(3, 0, 1), 'level choice');
[[126.978, 37.5665], [179.9995, -9.4], [-179.9995, 60], [0, 84.9], [10, -84.9], [540 + 126.978, 37.5665]].forEach(function (p) {
  for (let z = G.STREETS.minZ; z <= G.STREETS.maxZ; z++) {
    const w = G.streetWindow(p[0], p[1], z, 4, 4), seen = {}, slots = {};
    ok(w.r0 >= 0 && w.r0 + w.rows <= w.n && w.cols === 4 && w.rows === 4, 'rows inside the world ' + p + ' z' + z);
    ok(w.ax - w.c0 > 1.4 && w.ax - w.c0 < 2.6, 'point sits mid-window, east-west ' + p + ' z' + z);
    for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) {
      const uc = w.c0 + k, r = w.r0 + j, c = ((uc % w.n) + w.n) % w.n, key = r + '/' + c, slot = (((r % 4) + 4) % 4) * 4 + (((uc % 4) + 4) % 4);
      ok(!seen[key], 'tile twice ' + key + ' z' + z); seen[key] = 1; ok(!slots[slot], 'slot twice ' + slot + ' z' + z); slots[slot] = 1;
    }
    ok(seen[Math.floor(w.ay) + '/' + (((Math.floor(w.ax) % w.n) + w.n) % w.n)], 'centre tile in window ' + p + ' z' + z);
  }
});

/* ---- the ground patch works out Mercator offsets from the point in view in single precision; this repeats its vertex shader
        step by step with 32-bit numbers and compares with the exact answer: millimetres near the centre, far below a map pixel farther out ---- */
(function () {
  const f = Math.fround, R = 6371008.8;
  function shader(e, n, u, sA, cA) {
    const xr = f(f(f(1 + u) * cA) - f(n * sA)), rho = f(Math.sqrt(f(f(xr * xr) + f(e * e))));
    const t = f(e / Math.max(Math.abs(xr), 1e-9)), t2 = f(t * t);
    const dl = (xr > 0 && Math.abs(t) < 0.05) ? f(t * f(1 - f(t2 * f(0.3333333 - f(t2 * 0.2))))) : f(Math.atan2(e, xr));
    const d = f(f(f(u * sA) + f(n * cA)) / Math.max(f(rho * cA), 1e-9)), d2 = f(d * d);
    const my = Math.abs(d) < 0.05 ? f(d * f(1 - f(d2 * f(0.1666667 - f(d2 * 0.075))))) : f(Math.sign(d) * Math.log(f(Math.abs(d) + f(Math.sqrt(f(d2 + 1))))));
    return [dl, my];
  }
  let worstNear = 0, worstMid = 0, worstFar = 0;
  [-70, -33.9, 0.01, 37.5665, 60, 78].forEach(function (lat0) {
    const p0 = lat0 * Math.PI / 180, sA = f(Math.sin(p0)), cA = f(Math.cos(p0));
    [1, 30, 400, 3000, 20000, 150000, 900000].forEach(function (metres) {
      for (let az = 0; az < 360; az += 23) {
        const s = metres / R, th = az * Math.PI / 180;
        const e = f(Math.sin(s) * Math.sin(th)), n = f(Math.sin(s) * Math.cos(th)), u = f(-2 * Math.pow(Math.sin(s / 2), 2));
        const lat = Math.asin(Math.sin(p0) * Math.cos(s) + Math.cos(p0) * Math.sin(s) * Math.cos(th));
        const dlon = Math.atan2(Math.sin(th) * Math.sin(s) * Math.cos(p0), Math.cos(s) - Math.sin(p0) * Math.sin(lat));
        const dm = Math.asinh(Math.tan(lat)) - Math.asinh(Math.tan(p0)), g = shader(e, n, u, sA, cA);
        const err = Math.hypot(g[0] - dlon, g[1] - dm) * Math.cos(lat) * R;       /* metres on the ground */
        if (metres <= 3000) worstNear = Math.max(worstNear, err); else if (metres <= 20000) worstMid = Math.max(worstMid, err); else worstFar = Math.max(worstFar, err / metres);
      }
    });
  });
  ok(worstNear < 0.002, 'patch Mercator within 3 km of the centre: ' + (worstNear * 1000).toFixed(2) + ' mm');
  ok(worstMid < 0.02, 'patch Mercator to 20 km: ' + (worstMid * 1000).toFixed(1) + ' mm');
  ok(worstFar < 2e-6, 'patch Mercator far out, relative: ' + worstFar.toExponential(1));
  G.patchWorst = (worstNear * 1000).toFixed(2);
})();

/* ---- a small vector tile, written here byte by byte, read back by the page's reader ---- */
function vint(n) { const o = []; n = Math.floor(n); do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); return o; }
function key(f, wt) { return vint(f * 8 + wt); }
function bytes(f, b) { return key(f, 2).concat(vint(b.length), b); }
function text(s) { return Array.from(Buffer.from(s, 'utf8')); }
function zz(n) { return n < 0 ? -2 * n - 1 : 2 * n; }
function geom(rings, close) {
  const o = []; let x = 0, y = 0;
  rings.forEach(function (r) {
    o.push(...vint(1 * 8 + 1), ...vint(zz(r[0][0] - x)), ...vint(zz(r[0][1] - y))); x = r[0][0]; y = r[0][1];
    o.push(...vint((r.length - 1) * 8 + 2)); for (let i = 1; i < r.length; i++) { o.push(...vint(zz(r[i][0] - x)), ...vint(zz(r[i][1] - y))); x = r[i][0]; y = r[i][1]; }
    if (close) o.push(...vint(1 * 8 + 7));
  });
  return o;
}
function layer(name, feats) {
  const keys = [], vals = [], vkey = []; let body = bytes(1, text(name));
  feats.forEach(function (F) {
    const tags = [];
    Object.keys(F.p || {}).forEach(function (k) {
      let ki = keys.indexOf(k); if (ki < 0) { ki = keys.length; keys.push(k); }
      const v = F.p[k], id = typeof v + ':' + v; let vi = vkey.indexOf(id);
      if (vi < 0) {
        vi = vals.length; vkey.push(id);
        if (typeof v === 'string') vals.push(bytes(1, text(v)));
        else if (typeof v === 'boolean') vals.push(key(7, 0).concat(vint(v ? 1 : 0)));
        else if (Number.isInteger(v) && v >= 0) vals.push(key(5, 0).concat(vint(v)));
        else if (Number.isInteger(v)) vals.push(key(6, 0).concat(vint(zz(v))));
        else { const b = Buffer.alloc(8); b.writeDoubleLE(v); vals.push(key(3, 1).concat(Array.from(b))); }
      }
      tags.push(...vint(ki), ...vint(vi));
    });
    body = body.concat(bytes(2, bytes(2, tags).concat(key(3, 0), vint(F.t), bytes(4, geom(F.g, F.t === 3)))));
  });
  keys.forEach(function (k) { body = body.concat(bytes(3, text(k))); });
  vals.forEach(function (v) { body = body.concat(bytes(4, v)); });
  return bytes(3, body.concat(key(5, 0), vint(4096), key(15, 0), vint(2)));
}
/* a name in n languages (the two script forms are not languages) */
function famous(p, n) { ['ko', 'ja', 'zh', 'fr', 'de', 'es', 'ru', 'it', 'pt', 'ar', 'nl', 'sv', 'pl', 'tr', 'he', 'el', 'fi', 'da', 'cs', 'hu', 'th', 'vi', 'id', 'uk', 'ro', 'bg', 'hr', 'sr', 'sk', 'sl'].slice(0, n).forEach(function (l) { p['name:' + l] = p.name + ' ' + l; }); p['name:latin'] = p.name; p['name:nonlatin'] = p.name; return p; }
const tile = new Uint8Array([].concat(
  layer('water', [{ t: 3, p: { class: 'river' }, g: [[[0, 3000], [4096, 3000], [4096, 3400], [0, 3400]]] }]),
  layer('landcover', [{ t: 3, p: { class: 'grass' }, g: [[[100, 100], [600, 100], [600, 600], [100, 600]]] }, { t: 3, p: { class: 'farmland' }, g: [[[0, 0], [50, 0], [50, 50]]] }]),
  layer('building', [{ t: 3, p: { render_height: 50.5, render_min_height: 0, colour: '#aa5533' }, g: [[[1000, 1000], [1400, 1000], [1400, 1400], [1000, 1400]], [[1100, 1100], [1100, 1300], [1300, 1300], [1300, 1100]]] },
    { t: 3, p: { render_height: 6 }, g: [[[2000, 2000], [2050, 2000], [2050, 2040], [2000, 2040]]] }, { t: 3, p: { render_height: 240 }, g: [[[2500, 500], [2600, 500], [2600, 600], [2500, 600]]] },
    { t: 3, p: { render_height: 5 }, g: [[[1900, 2000], [1950, 2000], [1950, 2040], [1900, 2040]]] },                                        /* a plain shed */
    { t: 3, p: { render_height: 120, hide_3d: true }, g: [[[3000, 1000], [3200, 1000], [3200, 1200], [3000, 1200]]] },                       /* an outline that its two parts replace */
    { t: 3, p: { render_height: 20 }, g: [[[3000, 1000], [3200, 1000], [3200, 1200], [3000, 1200]], [[3050, 1050], [3050, 1150], [3150, 1150], [3150, 1050]]] },
    { t: 3, p: { render_height: 120, render_min_height: 20, colour: '#ffffff' }, g: [[[3050, 1050], [3150, 1050], [3150, 1150], [3050, 1150]]] },
    { t: 3, p: { render_height: 50 }, g: [[[-60, 100], [-10, 100], [-10, 150], [-60, 150]]] }]),                                             /* belongs to the next tile */
  layer('transportation', [{ t: 2, p: { class: 'primary' }, g: [[[-64, 2048], [1000, 2048], [4160, 2100]]] }, { t: 2, p: { class: 'minor', brunnel: 'tunnel' }, g: [[[10, 10], [200, 300]]] },
    { t: 2, p: { class: 'motorway', ramp: 1 }, g: [[[0, 0], [10, 10]]] }, { t: 2, p: { class: 'rail' }, g: [[[0, 500], [4096, 500]]] }, { t: 2, p: { class: 'minor_construction' }, g: [[[0, 0], [9, 9]]] },
    { t: 3, p: { class: 'path', subclass: 'pedestrian' }, g: [[[3000, 3000], [3100, 3000], [3100, 3100]]] }]),
  layer('transportation_name', [{ t: 2, p: { name: '세종대로', 'name:latin': 'Sejong-daero', 'name:en': 'Sejong-daero', class: 'primary' }, g: [[[0, 2048], [1000, 2048], [4096, 2048]]] },
    { t: 2, p: { name: 'Edge Road', class: 'minor' }, g: [[[4000, 100], [5000, 100]]] }]),
  layer('place', [{ t: 1, p: { name: '정동', 'name:en': 'Jeong-dong', class: 'quarter', rank: 12 }, g: [[[2048, 1024]]] }, { t: 1, p: { name: 'Outside', class: 'quarter', rank: 3 }, g: [[[-20, 10]]] }]),
  layer('poi', [{ t: 1, p: { name: 'City Hall', class: 'town_hall', rank: 2 }, g: [[[2048, 2048]]] }, { t: 1, p: { name: 'Minor shop', class: 'shop', rank: 80 }, g: [[[10, 10]]] },
    { t: 1, p: famous({ name: 'Old Tower', class: 'attraction', subclass: 'attraction', rank: 3 }, 12), g: [[[2550, 550]]] },                 /* in the 240 m tower */
    { t: 1, p: famous({ name: 'Star Cafe', class: 'cafe', subclass: 'cafe', rank: 4 }, 30), g: [[[1050, 1050]]] },                            /* a chain is not a landmark */
    { t: 1, p: famous({ name: 'Tiny Shrine', class: 'place_of_worship', subclass: 'buddhist', rank: 5 }, 10), g: [[[2025, 2020]]] },           /* in the 6 m shed */
    { t: 1, p: famous({ name: 'Small Chapel', class: 'place_of_worship', subclass: 'christian', rank: 70 }, 9), g: [[[1925, 2020]]] },         /* known, but not enough to mark its building */
    { t: 1, p: famous({ name: 'Central', class: 'railway', subclass: 'subway', rank: 7 }, 14), g: [[[500, 3600]]] },                           /* a subway stop marks no building */
    { t: 1, p: famous({ name: 'Grand Museum', class: 'museum', subclass: 'museum', rank: 9 }, 11), g: [[[3010, 1010]]] }]),                    /* over the low part of the two-part building */
  layer('mountain_peak', [{ t: 1, p: { name: 'Namsan', ele: 271, rank: 1 }, g: [[[3000, 3900]]] }]),
  layer('aeroway', [{ t: 2, p: { class: 'runway' }, g: [[[200, 3900], [3800, 3700]]] }, { t: 2, p: { class: 'taxiway' }, g: [[[200, 3950], [900, 3950]]] }])
));
const kit = G.streetKit();
const L = kit.readTile(tile);
ok(Object.keys(L).length === 9 && L.building.feats.length === 8 && L.transportation.extent === 4096, 'layers and features read');
const bp = kit.props(L.building, L.building.feats[0]);
ok(bp.render_height === 50.5 && bp.render_min_height === 0, 'number values');
ok(kit.props(L.place, L.place.feats[0])['name:en'] === 'Jeong-dong' && kit.props(L.place, L.place.feats[0]).name === '정동', 'text values, UTF-8');
const bb = kit.box(tile, L.transportation.feats[0].g);
ok(bb[0] === -64 && bb[2] === 4160 && bb[1] === 2048 && bb[3] === 2100 && bb[4] === 3, 'geometry box, with points outside the tile');
ok(kit.polylines(tile, L.building.feats[0].g).length === 2 && kit.polylines(tile, L.building.feats[0].g)[1][2][0] === 1300, 'polygon with a hole');

const T = kit.prepare(tile, 14, 13970, 6344, 'en');
ok(T.water.length === 1 && T.green.length === 1 && T.ped.length === 1, 'water, green and pedestrian areas');
ok(T.bld[0].length === 2 && T.bld[2].length === 2 && T.bld[3].length === 3 && T.bld[1].length === 1, 'buildings by height');
ok(T.road[5].length === 1 && T.tun[2].length === 1 && T.road[6].length === 1 && T.rail.length === 1 && T.road[2].length === 0, 'roads by class, tunnels apart, ramps one step down, building sites left out');
ok(T.labels.place.length === 1 && T.labels.place[0][2] === 'Jeong-dong' && T.labels.place[0][3] === 'quarter', 'place names inside the tile only, in English');
ok(T.labels.poi.length === 7 && T.labels.poi[0][2] === 'Namsan 271 m' && T.labels.poi[1][2] === 'City Hall' && T.labels.poi[6][2] === 'Grand Museum', 'points of interest by rank, peaks with their height');
ok(T.labels.lm.map(function (q) { return q[2] + ' ' + q[3]; }).join(', ') === 'Old Tower 13.2, Grand Museum 12.1, Tiny Shrine 10, Small Chapel 9, Central 8.4', 'landmarks: the names carried in many languages, weighed by their kind, the best known first: ' + T.labels.lm.map(function (q) { return q[2] + ' ' + q[3]; }).join(', '));
ok(T.marks.filter(function (m) { return m.build; }).map(function (m) { return m.name; }).sort().join() === 'Grand Museum,Old Tower,Tiny Shrine', 'three of them may mark their building');
const rl = T.labels.road;
ok(rl.length === 1 && rl[0][0] === 'Sejong-daero' && rl[0][1] === 5, 'road names: the one whose middle lies in the tile');
ok(Math.abs(rl[0][2] - ((13970 + 0.5) / 16384 * 360 - 180)) < 1e-9 && Math.abs(rl[0][3] - G.mercLat((6344 + 0.5) / 16384)) < 1e-9, 'road name sits at the middle of its line');
ok(rl[0][4] < rl[0][2] && rl[0][6] > rl[0][2] && Math.abs(rl[0][8] - 40075016.686 / 16384 * Math.cos(rl[0][3] * Math.PI / 180)) < 0.01, 'road direction points and length in metres');
ok(kit.prepare(tile, 14, 13970, 6344, 'ko').labels.place[0][2] === '정동' && kit.prepare(tile, 14, 13970, 6344, 'ko').labels.road[0][0] === '세종대로', 'local names when the reader\'s language has none');
{ /* English is the language of the map: an English name first, else the name in Latin letters; Cyrillic, Greek and Hangul are spelled out, and a name in any other writing gets no label */
  const names = function (p) { const L = kit.prepare(new Uint8Array(layer('place', [{ t: 1, p: Object.assign({ class: 'quarter', rank: 5 }, p), g: [[[2048, 1024]]] }])), 14, 13970, 6344, 'en').labels.place; return L.length ? L[0][2] : ''; };
  ok(names({ name: '시청', 'name:en': 'City Hall', 'name:latin': 'Sicheong', name_en: '시청' }) === 'City Hall' && names({ name: '시청', 'name:latin': 'Sicheong', name_en: '시청' }) === 'Sicheong' && names({ name: 'Rue de la Paix', 'name:latin': 'Rue de la Paix' }) === 'Rue de la Paix' && names({ name: '시청', name_en: 'City Hall' }) === 'City Hall',
    'names in English: the English name, else Latin letters');
  ok(names({ name: '시청' }) === 'Sicheong' && names({ name: '서울 시립 대학교' }) === 'Seoul Sirip Daehakgyo' && names({ name: 'Сүхбаатарын талбай' }) === 'Sukhbaataryn talbay' && names({ name: 'Школа №5' }) === 'Shkola No.5' && names({ name: 'Πλατεία Συντάγματος' }) === 'Plateia Syntagmatos' && names({ name: 'Phở Hà Nội' }) === 'Phở Hà Nội',
    'names with no Latin letters are spelled out where that can be done: ' + [names({ name: '시청' }), names({ name: '서울 시립 대학교' }), names({ name: 'Сүхбаатарын талбай' }), names({ name: 'Школа №5' }), names({ name: 'Πλατεία Συντάγματος' })].join(' | '));
  ok(names({ name: '国家体育场' }) === '' && names({ name: '渋谷メンタルクリニック' }) === '' && names({ name: 'عيادة كريم سعيد' }) === '' && names({ name: 'ชุมชนโรงคราม' }) === '' && names({ name: '東京 Tower' }) === '' && kit.prepare(new Uint8Array(layer('place', [{ t: 1, p: { name: '国家体育场', class: 'quarter', rank: 5 }, g: [[[2048, 1024]]] }])), 14, 13970, 6344, 'zh').labels.place[0][2] === '国家体育场',
    'a name in any other writing gets no label on the English map, and is shown as it is when another language is asked for');
}
ok(kit.prepare(new Uint8Array([255, 255, 255]), 14, 0, 0, 'en').count === 0, 'a broken tile gives an empty map, not an error');

/* ---- buildings in three dimensions ---- */
(function () {
  /* roofs: the triangles of random outlines, half of them with a hole, must add up to the outline's area exactly */
  function area(d, s, e) { let a = 0; for (let i = s, j = e - 2; i < e; i += 2) { a += (d[j] - d[i]) * (d[i + 1] + d[j + 1]); j = i; } return Math.abs(a / 2); }
  let seed = 12345, off = 0; const rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let t = 0; t < 600; t++) {
    const n = 3 + Math.floor(rnd() * 40), d = [], holes = [], R = 1000 + rnd() * 1500;
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, r = R * (0.45 + 0.55 * rnd()); d.push(Math.round(2048 + r * Math.cos(a)), Math.round(2048 + r * Math.sin(a))); }
    let A = area(d, 0, d.length);
    if (rnd() < 0.5) { const m = 3 + Math.floor(rnd() * 6), hr = R * 0.12, hx = 2048 + (rnd() - 0.5) * R * 0.2, hy = 2048 + (rnd() - 0.5) * R * 0.2, s = d.length; holes.push(s / 2); for (let i = 0; i < m; i++) { const a = 2 * Math.PI * i / m; d.push(Math.round(hx + hr * Math.cos(a)), Math.round(hy + hr * Math.sin(a))); } A -= area(d, s, d.length); }
    const tri = kit.earcut(d, holes); let S = 0;
    for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 2, b = tri[i + 1] * 2, c = tri[i + 2] * 2; S += Math.abs((d[b] - d[a]) * (d[c + 1] - d[a + 1]) - (d[c] - d[a]) * (d[b + 1] - d[a + 1])) / 2; }
    if (Math.abs(S - A) > 1e-9 * A) off++;
  }
  ok(off === 0, 'roof triangles cover the outline exactly, 600 random outlines: ' + off + ' off');
  ok(kit.earcut([0, 0, 10, 0, 10, 10, 10, 10, 0, 10, 5, 5, 5, 5], []).length >= 6 && kit.earcut([0, 0, 5, 5], []).length === 0, 'repeated points and stubs do not break it');
  /* the test tile: a 50.5 m block with a courtyard and a 240 m tower make the skyline, a 6 m shed belongs to its cell */
  const RE = 6371008.8, fp = kit.footprints(T), lmOf = function (h) { return fp.filter(function (p) { return p.h === h; })[0].lm; };
  ok(fp.length === 7 && fp.filter(function (p) { return p.own; }).length === 6 && fp.filter(function (p) { return p.r.length === 2 && p.h === 50.5; }).length === 1, 'footprints: seven buildings, one of them the next tile\'s, one with a courtyard; the replaced outline is left out');
  ok(lmOf(240) === 12 && lmOf(6) === 10 && lmOf(20) === 11 && lmOf(120) === 11 && lmOf(5) === 0 && lmOf(50.5) === 0, 'landmark buildings: the tower, the shrine and both parts of the museum');
  const lmBy = {}; T.labels.lm.forEach(function (q) { lmBy[q[2]] = q; });
  ok(lmBy['Old Tower'][4] === 240 && lmBy['Tiny Shrine'][4] === 6 && lmBy.Central[4] === 0 && lmBy['Small Chapel'][4] === 5 && lmBy.Central[5] === 1 && lmBy['Old Tower'][5] === 0, 'landmark names know their roof, and stations are told apart');
  ok(lmBy['Grand Museum'][4] === 120 && Math.abs(lmBy['Grand Museum'][0] - ((13970 + 3100 / 4096) / 16384 * 360 - 180)) < 1e-9 && Math.abs(lmBy['Grand Museum'][1] - G.mercLat((6344 + 1100 / 4096) / 16384)) < 1e-9, 'a name over a low part moves to the highest part of its building');
  ok(Math.abs(lmBy['Old Tower'][0] - ((13970 + 2550 / 4096) / 16384 * 360 - 180)) < 1e-9, 'a name already on the highest part stays where it is');
  /* each landmark is one body: its number in the tile, its middle, the direction and size of its long side, whether all of it is here, its height */
  const shr = lmBy['Tiny Shrine'], mus = lmBy['Grand Museum'], twr = lmBy['Old Tower'];
  ok(twr[6] === 1 && mus[6] === 2 && shr[6] === 3 && lmBy.Central.length === 6, 'landmark bodies are numbered, the best known first; a name with no building has none');
  ok(shr[9] === 0 && shr[10] === 24 && shr[11] === 19 && shr[12] === 1 && shr[13] === 6 && mus[10] === 95 && mus[11] === 95 && mus[13] === 120 && twr[10] === 47, 'body sizes in metres: shrine ' + shr[10] + ' by ' + shr[11] + ', museum ' + mus[10] + ', tower ' + twr[10]);
  ok(Math.abs(shr[7] - ((13970 + 2025 / 4096) / 16384 * 360 - 180)) < 1e-9 && Math.abs(shr[8] - G.mercLat((6344 + 2020 / 4096) / 16384)) < 1e-9, 'the middle of a body is the middle of its box');
  /* two names in one building: a hall and a theatre stand in two wings that one hidden outline joins, and a third name stands in a wing only.
     All three share one body, the size of both wings together, so that a game moves the whole building */
  (function () {
    const t2 = new Uint8Array([].concat(
      layer('building', [{ t: 3, p: { render_height: 30, hide_3d: true }, g: [[[1000, 1000], [1400, 1000], [1400, 1100], [1000, 1100]]] },
        { t: 3, p: { render_height: 30 }, g: [[[1000, 1000], [1150, 1000], [1150, 1100], [1000, 1100]]] }, { t: 3, p: { render_height: 18 }, g: [[[1250, 1000], [1400, 1000], [1400, 1100], [1250, 1100]]] },
        { t: 3, p: { render_height: 9 }, g: [[[3000, 3000], [3100, 3000], [3100, 3050], [3000, 3050]]] }]),
      layer('poi', [{ t: 1, p: famous({ name: 'Opera Hall', class: 'theatre', subclass: 'theatre', rank: 3 }, 14), g: [[[1200, 1050]]] },       /* on the outline, between the wings */
        { t: 1, p: famous({ name: 'West Theatre', class: 'theatre', subclass: 'theatre', rank: 5 }, 11), g: [[[1050, 1050]]] },                 /* in the west wing */
        { t: 1, p: famous({ name: 'East Museum', class: 'museum', subclass: 'museum', rank: 6 }, 10), g: [[[1300, 1050]]] },                    /* in the east wing */
        { t: 1, p: famous({ name: 'Lone Gallery', class: 'museum', subclass: 'museum', rank: 7 }, 10), g: [[[3050, 3025]]] }])));
    const T2 = kit.prepare(t2, 14, 13970, 6344, 'en'), f2 = kit.footprints(T2), by = {}; T2.labels.lm.forEach(function (q) { by[q[2]] = q; });
    const a = by['Opera Hall'], b = by['West Theatre'], c = by['East Museum'], d = by['Lone Gallery'], wings = f2.filter(function (q) { return q.h === 30 || q.h === 18; });
    ok(a && b && c && d && a[6] === b[6] && b[6] === c[6] && d[6] !== a[6] && d[6] > 0 && wings.length === 2 && wings[0].grp === a[6] && wings[1].grp === a[6], 'names in one building share one body: ' + [a && a[6], b && b[6], c && c[6], d && d[6]].join());
    ok(a[10] === b[10] && a[10] === c[10] && a[11] === b[11] && Math.abs(a[7] - b[7]) < 1e-12 && Math.abs(a[7] - ((13970 + 1200 / 4096) / 16384 * 360 - 180)) < 1e-9 && a[13] === 30, 'the shared body is the whole building: ' + a[10] + ' by ' + a[11] + ' m, middle between the wings');
    ok(wings[0].lm === 14 && wings[1].lm === 14 && a[4] === 30 && c[4] === 30 && d[4] === 9, 'both wings carry the best-known name\'s weight, and each name stands on the highest part of its building: ' + [wings[0].lm, wings[1].lm, a[4], c[4], d[4]].join());
  })();
  ok(T.labels.runways.length === 1 && Math.abs(T.labels.runways[0][0] - ((13970 + 200 / 4096) / 16384 * 360 - 180)) < 1e-9 && T.labels.runways[0][2] > T.labels.runways[0][0], 'runways: two ends each, taxiways left out');
  const poiBy = {}; T.labels.poi.forEach(function (q) { poiBy[q[2]] = q; });
  ok(poiBy['Old Tower'][5] === 240 && poiBy['City Hall'][5] === 0 && poiBy['Star Cafe'][5] === 51 && poiBy['Grand Museum'][5] === 20, 'points of interest know the roof they stand under');
  kit.skyline(T, 45000);
  ok(fp.filter(function (p) { return p.tall; }).length === 5 && !fp.filter(function (p) { return p.h === 5; })[0].tall && !fp.filter(function (p) { return p.h === 50; })[0].tall, 'skyline: the landmarks and the tall block');
  const sky = kit.mesh(T, 'tall', 45000);
  ok(sky && sky.count === 5 && sky.pos.length === 144 * 3 && sky.idx.length === 240 && sky.lin.length === 168 && sky.maxH === 240, 'skyline mesh: ' + (sky ? sky.pos.length / 3 + ' points, ' + sky.idx.length / 3 + ' triangles' : 'none'));
  const kind = {}, body = {}; for (let v = 0; v < sky.pos.length / 3; v++) { kind[sky.top[v]] = sky.col[v * 4 + 3] + ':' + sky.col[v * 4]; body[sky.top[v]] = sky.grp[v]; }
  ok(body[2400] === 1 && body[1200] === 2 && body[200] === 2 && body[60] === 3 && body[505] === 0 && sky.grp.length === sky.pos.length / 3, 'every point knows the landmark body it belongs to');
  ok(kind[2400] === '170:0' && kind[505] === '85:170' && kind[1200] === '255:255' && kind[200] === '170:0' && kind[60] === '170:0', 'colours: mapped 85, landmark 170, both 255');
  const tight = kit.mesh(T, 'tall', 80);                                 /* a budget for the tower and the museum: the landmarks come before the taller block */
  ok(tight && tight.count === 3 && tight.maxH === 240 && kit.mesh(T, 5, 80).count === 3, 'a tight budget keeps the best-known landmarks; the rest stay in their cells');
  let e0 = 1e9, e1 = -1e9, z0 = 1e9, z1 = -1e9, east = 0;
  for (let v = 0; v < sky.pos.length / 3; v++) if (sky.top[v] === 2400) {
    e0 = Math.min(e0, sky.pos[v * 3]); e1 = Math.max(e1, sky.pos[v * 3]); z0 = Math.min(z0, sky.pos[v * 3 + 2]); z1 = Math.max(z1, sky.pos[v * 3 + 2]);
    if (sky.nrm[v * 4] > 100 && Math.abs(sky.pos[v * 3] - e1) < 1e-12) east++;
  }
  const lat = G.mercLat((6344 + 550 / 4096) / 16384), width = 100 / 4096 * 2 * Math.PI * RE / 16384 * Math.cos(lat * Math.PI / 180);   /* on the globe's own sphere */
  ok(Math.abs((e1 - e0) * RE - width) < 0.05, 'tower is ' + ((e1 - e0) * RE).toFixed(2) + ' m wide on the ground, expected ' + width.toFixed(2));
  ok(Math.abs((z1 - z0) * RE - 240) < 0.01, 'tower is 240 m tall');
  let outward = true;
  for (let v = 0; v < sky.pos.length / 3; v++) if (sky.top[v] === 2400 && sky.nrm[v * 4 + 2] === 0) { const mid = (e0 + e1) / 2, nx = sky.nrm[v * 4]; if (nx > 100 && sky.pos[v * 3] < mid) outward = false; if (nx < -100 && sky.pos[v * 3] > mid) outward = false; }
  ok(outward, 'walls face away from the building');
  let wound = 0, under = 0;                                              /* every triangle runs counter-clockwise seen from the side it faces */
  for (let i = 0; i < sky.idx.length; i += 3) {
    const a = sky.idx[i], b = sky.idx[i + 1], c = sky.idx[i + 2];
    const ux = sky.pos[b * 3] - sky.pos[a * 3], uy = sky.pos[b * 3 + 1] - sky.pos[a * 3 + 1], uz = sky.pos[b * 3 + 2] - sky.pos[a * 3 + 2], vx = sky.pos[c * 3] - sky.pos[a * 3], vy = sky.pos[c * 3 + 1] - sky.pos[a * 3 + 1], vz = sky.pos[c * 3 + 2] - sky.pos[a * 3 + 2];
    if ((uy * vz - uz * vy) * sky.nrm[a * 4] + (uz * vx - ux * vz) * sky.nrm[a * 4 + 1] + (ux * vy - uy * vx) * sky.nrm[a * 4 + 2] > 0) wound++;
    if (sky.nrm[a * 4 + 2] < -100) under++;
  }
  ok(wound === sky.idx.length / 3 && under === 2, 'triangles wind towards the side they face (' + wound + ' of ' + sky.idx.length / 3 + '); the part above the ground is closed underneath');
  /* a tile whose rings run the other way round (outline counter-clockwise, hole clockwise) gives the same block, walls facing out */
  const back = new Uint8Array(layer('building', [{ t: 3, p: { render_height: 50.5 }, g: [[[1000, 1400], [1400, 1400], [1400, 1000], [1000, 1000]], [[1300, 1100], [1300, 1300], [1100, 1300], [1100, 1100]]] }]));
  const TB = kit.prepare(back, 14, 13970, 6344, 'en'), mb = kit.mesh(TB, 'tall', 45000); let good = 0, eastOut = 0;
  for (let i = 0; mb && i < mb.idx.length; i += 3) {
    const a = mb.idx[i], b = mb.idx[i + 1], c = mb.idx[i + 2];
    const ux = mb.pos[b * 3] - mb.pos[a * 3], uy = mb.pos[b * 3 + 1] - mb.pos[a * 3 + 1], uz = mb.pos[b * 3 + 2] - mb.pos[a * 3 + 2], vx = mb.pos[c * 3] - mb.pos[a * 3], vy = mb.pos[c * 3 + 1] - mb.pos[a * 3 + 1], vz = mb.pos[c * 3 + 2] - mb.pos[a * 3 + 2];
    if ((uy * vz - uz * vy) * mb.nrm[a * 4] + (uz * vx - ux * vz) * mb.nrm[a * 4 + 1] + (ux * vy - uy * vx) * mb.nrm[a * 4 + 2] > 0) good++;
  }
  let xe = -1e9; for (let v = 0; mb && v < mb.pos.length / 3; v++) xe = Math.max(xe, mb.pos[v * 3]);
  let westIn = 0; for (let v = 0; mb && v < mb.pos.length / 3; v++) if (Math.abs(mb.pos[v * 3] - xe) < 2e-8) { if (mb.nrm[v * 4] > 100) eastOut++; else if (mb.nrm[v * 4] < -100) westIn++; }   /* the east wall: within a decimetre of the eastmost point */
  ok(mb && mb.count === 1 && mb.pos.length === 40 * 3 && good === mb.idx.length / 3 && eastOut === 4 && westIn === 0 && kit.footprints(TB)[0].r.length === 2, 'rings the other way round: the same block, with its courtyard, walls facing out');
  ok(Math.abs(sky.lon0 - ((13970.5) / 16384 * 360 - 180)) < 1e-9 && Math.abs(sky.lat0 - G.mercLat(6344.5 / 16384)) < 1e-9, 'mesh is centred on its tile');
  const cell = kit.mesh(T, 5, 45000);
  ok(cell && cell.count === 1 && cell.pos.length === 20 * 3 && cell.col[3] === 0 && kit.mesh(T, 0, 45000) === null, 'the plain shed is in cell 5, other cells are empty');
  T.fp = null; kit.footprints(T); ok(lmBy['Tiny Shrine'].length === 15 && lmBy['Tiny Shrine'][6] === 3, 'reading the footprints again does not lengthen the names');
  ok(lmBy['Tiny Shrine'][14] === 1 && lmBy['Grand Museum'][14] === 0 && lmBy['Old Tower'][14] === 0, 'a place of worship is marked as one where no game is played; a museum and a tower are not');
})();

/* ---- a street grid is recognised by its directions ---- */
(function () {
  const lines = [], c = Math.cos(30 * Math.PI / 180), s = Math.sin(30 * Math.PI / 180);
  for (let i = -6; i <= 6; i++) {                                         /* streets 300 units apart, turned 30 degrees from east (north is up: y runs down) */
    const ox = 2048 - s * i * 300, oy = 2048 - c * i * 300, px = 2048 + c * i * 300, py = 2048 - s * i * 300;
    lines.push({ t: 2, p: { class: 'minor' }, g: [[[Math.round(ox - c * 1800), Math.round(oy + s * 1800)], [Math.round(ox + c * 1800), Math.round(oy - s * 1800)]]] });
    lines.push({ t: 2, p: { class: 'tertiary' }, g: [[[Math.round(px + s * 1800), Math.round(py + c * 1800)], [Math.round(px - s * 1800), Math.round(py - c * 1800)]]] });
  }
  const g = kit.prepare(new Uint8Array(layer('transportation', lines)), 14, 13970, 6344, 'en').labels.grid;
  ok(g && Math.abs(g[0] - 30) <= 1.3 && g[1] > 0.95, 'a street grid turned 30 degrees is found: direction ' + (g && g[0]) + ', share ' + (g && g[1]));
  ok(T.labels.grid && T.labels.grid[1] <= 1 && kit.prepare(tile, 13, 6985, 3172, 'en').labels.grid === null, 'the share is reported for every level-14 tile, and only there');
})();

/* ---- drawing: a recording canvas shows that the map tile at level 16 takes the right quarter of the data and scales it ---- */
function recorder() {
  const log = [], c = { log: log };
  ['setTransform', 'clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'fill', 'stroke', 'setLineDash'].forEach(function (f) { c[f] = function () { log.push([f].concat(Array.from(arguments))); }; });
  return c;
}
const r14 = recorder(); kit.render(r14, T, 14, 13970, 6344);
const m14 = r14.log.filter(function (e) { return e[0] === 'moveTo'; });
ok(m14.some(function (e) { return Math.abs(e[1] - 1000 / 8) < 1e-9 && Math.abs(e[2] - 1000 / 8) < 1e-9; }), 'level 14: 4096 units on 512 pixels');
const r16 = recorder(); kit.render(r16, T, 16, 13970 * 4 + 1, 6344 * 4 + 1);
const m16 = r16.log.filter(function (e) { return e[0] === 'moveTo'; });
ok(m16.some(function (e) { return Math.abs(e[1] - (2000 / 2 - 512)) < 1e-9 && Math.abs(e[2] - (2000 / 2 - 512)) < 1e-9; }), 'level 16: the second quarter, four times larger');
ok(!m16.some(function (e) { return Math.abs(e[1] - (100 / 2 - 512)) < 1e-9; }), 'level 16: features outside the map tile are skipped');
ok(r16.log.filter(function (e) { return e[0] === 'stroke'; }).length >= 2 && r16.log.filter(function (e) { return e[0] === 'fill'; }).length >= 2, 'fills and strokes drawn');

/* ---- the engine: answers a tile request with pixels, and a names request with the names ---- */
const posted = [];
const fakeCanvas = function () { const c = recorder(); c.getImageData = function () { return { data: new Uint8ClampedArray(512 * 512 * 4) }; }; return { getContext: function () { return c; } }; };
const ctx2 = vm.createContext({ Math: Math, TextDecoder: TextDecoder, console: console, Promise: Promise, Uint8Array: Uint8Array, Map: Map,
  fetch: function (url) { ctx2.urls.push(url); return Promise.resolve(/\/14\/13970\/6344\.pbf$/.test(url) ? { ok: true, status: 200, arrayBuffer: function () { return Promise.resolve(tile.buffer.slice(tile.byteOffset, tile.byteOffset + tile.byteLength)); } } : { ok: false, status: /6345/.test(url) ? 404 : 500 }); }, urls: [] });
const E = vm.runInContext(fs.readFileSync(__dirname + '/../src/streets.js', 'utf8') + '\n;({ streetKit, streetEngine });', ctx2);
const handle = E.streetEngine(E.streetKit(), function (m) { posted.push(m); }, fakeCanvas);
handle({ t: 'init', tpl: 'https://example.test/{z}/{x}/{y}.pbf', lang: 'en' });
handle({ t: 'tile', id: 1, zv: 16, x: 13970 * 4 + 1, y: 6344 * 4 + 1, prio: 1 });
handle({ t: 'tile', id: 2, zv: 14, x: 13970, y: 6345, prio: 2 });          /* no data: an empty tile */
handle({ t: 'tile', id: 3, zv: 14, x: 13970 + 16384, y: 6346, prio: 3 });  /* a failing server, asked for past the date line */
handle({ t: 'tile', id: 4, zv: 14, x: 13970, y: 6344, prio: 9 }); handle({ t: 'cancel', id: 4 });
handle({ t: 'labels', key: 'k', z: 14, x: 13970, y: 6344 });
handle({ t: 'mesh', id: 5, x: 13970, y: 6344, kind: 'tall', budget: 45000, prio: 5 });
setTimeout(function () {
  const by = {}; posted.forEach(function (m) { by[m.t + (m.id || m.key || '')] = m; });
  ok(by.ready && by.ready.ok, 'engine ready');
  ok(by.tile1 && by.tile1.ok && by.tile1.px.byteLength === 512 * 512 * 4 && by.tile1.features === T.count, 'map tile answered with pixels');
  ok(by.tile2 && by.tile2.ok && by.tile2.features === 0, 'a tile with no data is an empty map');
  ok(by.tile3 && !by.tile3.ok, 'a failing tile is reported');
  ok(!by.tile4, 'a cancelled request is not answered');
  ok(by.labelsk && by.labelsk.ok && by.labelsk.labels.road[0][0] === 'Sejong-daero', 'names answered');
  ok(by.mesh5 && by.mesh5.ok && by.mesh5.count === 5 && by.mesh5.pos.byteLength === 144 * 12 && by.mesh5.idx.byteLength === 240 * 4, 'building mesh answered');
  ok(by.labelsk.labels.lm.filter(function (q) { return q[2] === 'Old Tower'; })[0][4] === 240, 'names answered with their roofs');
  ok(ctx2.urls.indexOf('https://example.test/14/13970/6344.pbf') >= 0 && ctx2.urls.indexOf('https://example.test/14/13970/6346.pbf') >= 0 && ctx2.urls.filter(function (u) { return /13970\/6344/.test(u); }).length === 1, 'data tiles fetched once, columns wrapped at the date line');
  console.log((bad ? bad + ' problem(s)' : 'streets ok') + ' | levels ' + G.STREETS.minZ + '-' + G.STREETS.maxZ + ' | patch Mercator error near the centre ' + G.patchWorst + ' mm | reader, grouping, names, landmarks, drawing, roofs, building meshes and engine checked');
  process.exit(bad ? 1 : 0);
}, 300);
