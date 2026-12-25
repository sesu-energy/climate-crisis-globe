/* Checks the tile arithmetic of the imagery lenses against the GIBS tile matrices: node tests/test_tiles.js */
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(__dirname + '/../src/globe.js', 'utf8') + '\n;({ tileSpan, tileCols, tileRows, tileSource, tileUrl, lensWindow, srcWindow, tileRowOf, wrapIdx, levelFor, baseTileList, gmstDeg, maxImageryLevel });';
const G = vm.runInNewContext(code, { Math: Math });
let bad = 0;
function ok(c, msg) { if (!c) { bad++; console.log('FAIL', msg); } }
/* matrix sizes published by GIBS for the 500m and 31.25m tile matrix sets */
const gibs = [[2, 1], [3, 2], [5, 3], [10, 5], [20, 10], [40, 20], [80, 40], [160, 80], [320, 160], [640, 320], [1280, 640], [2560, 1280]];
gibs.forEach(function (m, z) { ok(G.tileCols(z) === m[0] && G.tileRows(z) === m[1], 'matrix size at level ' + z + ': ' + G.tileCols(z) + 'x' + G.tileRows(z)); });
ok(Math.abs(G.tileSpan(7) - 2.25) < 1e-12 && Math.abs(G.tileSpan(11) - 0.140625) < 1e-12, 'tile spans');
ok(G.baseTileList().length === 15, 'base layer has 15 tiles');
ok(G.tileSource('day', 7).layer === 'BlueMarble_ShadedRelief_Bathymetry' && G.tileSource('day', 8).merc && G.tileSource('day', 13).merc && G.tileSource('plain', 8).sparse && G.tileSource('plain', 12) === null && G.tileSource('night', 8) === null, 'sources by level');
ok(G.maxImageryLevel('day') === 13 && G.maxImageryLevel('plain') === 11 && G.maxImageryLevel('night') === 7, 'deepest levels');
ok(G.tileUrl(G.tileSource('day', 3), 3, 1, 9) === 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/3/1/9.jpeg', 'Blue Marble URL');
ok(G.tileUrl(G.tileSource('plain', 9), 9, 93, 545) === 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/1999-12-01/31.25m/9/93/545.jpeg', 'Landsat URL');
ok(G.tileUrl(G.tileSource('night', 5), 5, 2, 3) === 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_Black_Marble/default/2016-01-01/500m/5/2/3.png', 'Black Marble URL');
ok(G.tileUrl(G.tileSource('day', 2), 2, 0, 0, 'tiles/') === 'tiles/BlueMarble_ShadedRelief_Bathymetry/2/0/0.jpeg', 'local test URL');
/* every window holds distinct tiles in distinct slots, also across the date line, and contains its centre */
[[127, 37.55], [179.9, -9.4], [-179.9, 60], [0, 89.9], [10, -89.9]].forEach(function (p) {
  for (let z = 3; z <= 11; z++) {
    [[8, 4], [4, 4]].forEach(function (sz) {
      const w = G.lensWindow(p[0], p[1], z, sz[0], sz[1]), seen = {}, slots = {};
      ok(w.r0 >= 0 && w.r0 + w.rows <= w.nR, 'rows inside the matrix ' + p + ' z' + z);
      for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) {
        const uc = w.c0 + k, r = w.r0 + j, c = G.wrapIdx(uc, w.nC), key = r + '/' + c, slot = G.wrapIdx(r, sz[1]) * sz[0] + G.wrapIdx(uc, sz[0]);
        ok(!seen[key], 'tile twice ' + key + ' z' + z); seen[key] = 1; ok(!slots[slot], 'slot twice ' + slot + ' z' + z); slots[slot] = 1;
      }
      const s = G.tileSpan(z), cc = G.wrapIdx(Math.floor((p[0] + 180) / s), w.nC), rr = Math.min(w.nR - 1, Math.floor((90 - p[1]) / s));
      ok(seen[rr + '/' + cc], 'centre tile in window ' + p + ' z' + z);
    });
  }
});
/* the mosaic of Sentinel-2 comes as map tiles in Web Mercator: 2^z tiles across the world, named by column and then row */
ok(G.tileUrl(G.tileSource('day', 13), 13, 3172, 6985) === 'https://tiles.mapterhorn.com/imagery/13/6985/3172.webp' && G.tileUrl(G.tileSource('day', 10), 10, 396, 873, 'tiles/') === 'tiles/mapterhorn/imagery/10/873/396.webp', 'map tile URLs');
ok(Math.abs(G.tileRowOf(0) - 0.5) < 1e-12 && Math.abs(G.tileRowOf(85.0511287798) - 0) < 1e-9 && Math.abs(G.tileRowOf(-85.0511287798) - 1) < 1e-9 && G.tileRowOf(89) === G.tileRowOf(85.0511287798) && Math.abs(G.tileRowOf(37.5665) * 1024 - 396.546) < 0.01, 'the row of a latitude on the Web Mercator map');
[[127, 37.55], [179.99, -9.4], [-179.99, 60], [0, 84.9], [10, -84.9], [8.54, 47.38]].forEach(function (p) {
  for (let z = 8; z <= 13; z++) {
    const src = G.tileSource('day', z), w = G.srcWindow(src, p[0], p[1], z, 8, 4), n = Math.pow(2, z), seen = {}, slots = {};
    ok(w.merc && w.nC === n && w.nR === n && Math.abs(w.span - 360 / n) < 1e-12 && w.r0 >= 0 && w.r0 + w.rows <= n, 'a window of map tiles lies inside the map ' + p + ' z' + z);
    for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) { const uc = w.c0 + k, r = w.r0 + j, key = r + '/' + G.wrapIdx(uc, n), slot = G.wrapIdx(r, 4) * 8 + G.wrapIdx(uc, 8); ok(!seen[key] && !slots[slot], 'tile or slot twice ' + key + ' z' + z); seen[key] = 1; slots[slot] = 1; }
    ok(seen[Math.min(n - 1, Math.floor(w.fy)) + '/' + G.wrapIdx(Math.floor(w.fx), n)], 'the tile of the point is in its window ' + p + ' z' + z);
  }
});
const gw = G.srcWindow(G.tileSource('day', 5), 127, 37.55, 5, 8, 4), lw = G.lensWindow(127, 37.55, 5, 8, 4);
ok(!gw.merc && gw.c0 === lw.c0 && gw.r0 === lw.r0 && Math.abs(gw.span - G.tileSpan(5)) < 1e-12 && Math.abs(gw.fx - (127 + 180) / G.tileSpan(5)) < 1e-9, 'a source of GIBS keeps its own layout');
/* finer screens need finer levels; 30 m pixels are reached */
ok(G.levelFor(0.1, 1) < G.levelFor(0.01, 1) && Math.ceil(G.levelFor(0.000256, 1.25)) === 11, 'level choice');
/* sidereal time at the J2000 epoch and one sidereal day later */
ok(Math.abs(G.gmstDeg(Date.UTC(2000, 0, 1, 12)) - 280.46061837) < 1e-6, 'GMST at J2000');
ok(Math.abs(G.gmstDeg(Date.UTC(2000, 0, 2, 12) - 235909) - 280.46) < 0.01, 'one sidereal day');
console.log((bad ? bad + ' problem(s)' : 'tiles ok') + ' | levels 0-13, in two tile layouts | windows checked at 11 points');
process.exit(bad ? 1 : 0);
