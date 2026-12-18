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
const tile = new Uint8Array([].concat(
  layer('water', [{ t: 3, p: { class: 'river' }, g: [[[0, 3000], [4096, 3000], [4096, 3400], [0, 3400]]] }]),
  layer('landcover', [{ t: 3, p: { class: 'grass' }, g: [[[100, 100], [600, 100], [600, 600], [100, 600]]] }, { t: 3, p: { class: 'farmland' }, g: [[[0, 0], [50, 0], [50, 50]]] }]),
  layer('building', [{ t: 3, p: { render_height: 50.5, render_min_height: 0 }, g: [[[1000, 1000], [1400, 1000], [1400, 1400], [1000, 1400]], [[1100, 1100], [1100, 1300], [1300, 1300], [1300, 1100]]] },
    { t: 3, p: { render_height: 6 }, g: [[[2000, 2000], [2050, 2000], [2050, 2040], [2000, 2040]]] }, { t: 3, p: { render_height: 240 }, g: [[[2500, 500], [2600, 500], [2600, 600], [2500, 600]]] }]),
  layer('transportation', [{ t: 2, p: { class: 'primary' }, g: [[[-64, 2048], [1000, 2048], [4160, 2100]]] }, { t: 2, p: { class: 'minor', brunnel: 'tunnel' }, g: [[[10, 10], [200, 300]]] },
    { t: 2, p: { class: 'motorway', ramp: 1 }, g: [[[0, 0], [10, 10]]] }, { t: 2, p: { class: 'rail' }, g: [[[0, 500], [4096, 500]]] }, { t: 2, p: { class: 'minor_construction' }, g: [[[0, 0], [9, 9]]] },
    { t: 3, p: { class: 'path', subclass: 'pedestrian' }, g: [[[3000, 3000], [3100, 3000], [3100, 3100]]] }]),
  layer('transportation_name', [{ t: 2, p: { name: '세종대로', 'name:latin': 'Sejong-daero', 'name:en': 'Sejong-daero', class: 'primary' }, g: [[[0, 2048], [1000, 2048], [4096, 2048]]] },
    { t: 2, p: { name: 'Edge Road', class: 'minor' }, g: [[[4000, 100], [5000, 100]]] }]),
  layer('place', [{ t: 1, p: { name: '정동', 'name:en': 'Jeong-dong', class: 'quarter', rank: 12 }, g: [[[2048, 1024]]] }, { t: 1, p: { name: 'Outside', class: 'quarter', rank: 3 }, g: [[[-20, 10]]] }]),
  layer('poi', [{ t: 1, p: { name: 'City Hall', class: 'town_hall', rank: 2 }, g: [[[2048, 2048]]] }, { t: 1, p: { name: 'Minor shop', class: 'shop', rank: 80 }, g: [[[10, 10]]] }]),
  layer('mountain_peak', [{ t: 1, p: { name: 'Namsan', ele: 271, rank: 1 }, g: [[[3000, 3900]]] }])
));
const kit = G.streetKit();
const L = kit.readTile(tile);
ok(Object.keys(L).length === 8 && L.building.feats.length === 3 && L.transportation.extent === 4096, 'layers and features read');
const bp = kit.props(L.building, L.building.feats[0]);
ok(bp.render_height === 50.5 && bp.render_min_height === 0, 'number values');
ok(kit.props(L.place, L.place.feats[0])['name:en'] === 'Jeong-dong' && kit.props(L.place, L.place.feats[0]).name === '정동', 'text values, UTF-8');
const bb = kit.box(tile, L.transportation.feats[0].g);
ok(bb[0] === -64 && bb[2] === 4160 && bb[1] === 2048 && bb[3] === 2100 && bb[4] === 3, 'geometry box, with points outside the tile');
ok(kit.polylines(tile, L.building.feats[0].g).length === 2 && kit.polylines(tile, L.building.feats[0].g)[1][2][0] === 1300, 'polygon with a hole');

const T = kit.prepare(tile, 14, 13970, 6344, 'en');
ok(T.water.length === 1 && T.green.length === 1 && T.ped.length === 1, 'water, green and pedestrian areas');
ok(T.bld[0].length === 1 && T.bld[2].length === 1 && T.bld[3].length === 1 && T.bld[1].length === 0, 'buildings by height');
ok(T.road[5].length === 1 && T.tun[2].length === 1 && T.road[6].length === 1 && T.rail.length === 1 && T.road[2].length === 0, 'roads by class, tunnels apart, ramps one step down, building sites left out');
ok(T.labels.place.length === 1 && T.labels.place[0][2] === 'Jeong-dong' && T.labels.place[0][3] === 'quarter', 'place names inside the tile only, in the reader\'s language');
ok(T.labels.poi.length === 2 && T.labels.poi[0][2] === 'Namsan 271 m' && T.labels.poi[1][2] === 'City Hall', 'points of interest by rank, peaks with their height');
const rl = T.labels.road;
ok(rl.length === 1 && rl[0][0] === 'Sejong-daero' && rl[0][1] === 5, 'road names: the one whose middle lies in the tile');
ok(Math.abs(rl[0][2] - ((13970 + 0.5) / 16384 * 360 - 180)) < 1e-9 && Math.abs(rl[0][3] - G.mercLat((6344 + 0.5) / 16384)) < 1e-9, 'road name sits at the middle of its line');
ok(rl[0][4] < rl[0][2] && rl[0][6] > rl[0][2] && Math.abs(rl[0][8] - 40075016.686 / 16384 * Math.cos(rl[0][3] * Math.PI / 180)) < 0.01, 'road direction points and length in metres');
ok(kit.prepare(tile, 14, 13970, 6344, 'ko').labels.place[0][2] === '정동' && kit.prepare(tile, 14, 13970, 6344, 'ko').labels.road[0][0] === '세종대로', 'local names when the reader\'s language has none');
ok(kit.prepare(new Uint8Array([255, 255, 255]), 14, 0, 0, 'en').count === 0, 'a broken tile gives an empty map, not an error');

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
setTimeout(function () {
  const by = {}; posted.forEach(function (m) { by[m.t + (m.id || m.key || '')] = m; });
  ok(by.ready && by.ready.ok, 'engine ready');
  ok(by.tile1 && by.tile1.ok && by.tile1.px.byteLength === 512 * 512 * 4 && by.tile1.features === T.count, 'map tile answered with pixels');
  ok(by.tile2 && by.tile2.ok && by.tile2.features === 0, 'a tile with no data is an empty map');
  ok(by.tile3 && !by.tile3.ok, 'a failing tile is reported');
  ok(!by.tile4, 'a cancelled request is not answered');
  ok(by.labelsk && by.labelsk.ok && by.labelsk.labels.road[0][0] === 'Sejong-daero', 'names answered');
  ok(ctx2.urls.indexOf('https://example.test/14/13970/6344.pbf') >= 0 && ctx2.urls.indexOf('https://example.test/14/13970/6346.pbf') >= 0 && ctx2.urls.filter(function (u) { return /13970\/6344/.test(u); }).length === 1, 'data tiles fetched once, columns wrapped at the date line');
  console.log((bad ? bad + ' problem(s)' : 'streets ok') + ' | levels ' + G.STREETS.minZ + '-' + G.STREETS.maxZ + ' | patch Mercator error near the centre ' + G.patchWorst + ' mm | reader, grouping, names, drawing and engine checked');
  process.exit(bad ? 1 : 0);
}, 300);
