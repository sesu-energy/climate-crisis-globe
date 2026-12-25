/* Checks for the relief of the ground (src/relief.js): node tests/test_relief.js */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const R = vm.runInNewContext(fs.readFileSync(__dirname + '/../src/relief.js', 'utf8') + '\n;({ RELIEF, reliefLevel, reliefRow, reliefWindow, reliefDecode, reliefAssemble, reliefMips, reliefSample, reliefStep, reliefEdge, reliefMix, RELIEF_GLSL, RELIEF_GLSL_SLOPE })', { Math: Math, Uint16Array: Uint16Array, Float32Array: Float32Array, Uint8Array: Uint8Array });
const P = R.RELIEF.px, K = R.RELIEF.n, W = P * K;
/* ---- which level, and which tiles ---- */
ok(R.reliefLevel(2, 37.5) === 12 && R.reliefLevel(40, 37.5) === 11 && R.reliefLevel(600, 37.5) === 7 && R.reliefLevel(1e6, 0) === 7 && R.reliefLevel(0.01, 0) === 12 && R.reliefLevel(40, 0) >= R.reliefLevel(40, 60), 'the level follows the size of a screen pixel on the ground, between 7 and 12');
ok(Math.abs(R.reliefRow(0) - 0.5) < 1e-12 && R.reliefRow(90) < 1e-9 && Math.abs(R.reliefRow(37.5665) * 1024 - 396.546) < 0.01, 'the row of a latitude on the map');
[[127, 37.55], [179.99, -9.4], [-179.99, 60], [0, 84.9], [10, -84.9], [86.925, 27.988]].forEach(function (p) {
  for (let z = 4; z <= 12; z++) {
    const w = R.reliefWindow(p[0], p[1], z), seen = {};
    ok(w.n === Math.pow(2, z) && w.k === 4 && w.r0 >= 0 && w.r0 + 4 <= w.n && Math.abs(w.ax - (w.c0 + 2)) <= 0.5 + 1e-9, 'a window of four by four tiles, the point within half a tile of its middle column ' + p + ' z' + z);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const k = (w.r0 + j) + '/' + (((w.c0 + i) % w.n) + w.n) % w.n; ok(!seen[k], 'a tile twice ' + k); seen[k] = 1; }
    ok(seen[Math.min(w.n - 1, Math.floor(w.ay)) + '/' + Math.floor(w.ax) % w.n], 'the tile of the point is in its window ' + p + ' z' + z);
  }
});
ok(R.reliefWindow(0, 0, 1).k === 2 && R.reliefWindow(0, 0, 1).r0 === 0, 'at the coarsest levels the whole world is the window');
/* ---- reading a tile: Terrarium colours to heights ---- */
const terr = function (h) { const v = h + 32768, r = Math.floor(v / 256), g = Math.floor(v - r * 256), b = Math.floor((v - r * 256 - g) * 256); return [r, g, b, 255]; };
const mkTile = function (n, fn) { const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set(terr(fn(x, y)), (y * n + x) * 4); return d; };
const t512 = R.reliefDecode(mkTile(512, function (x, y) { return 100 + x * 2 + y * 0.5; }), 512), hOf = function (u) { return u / 4 - 500; };
ok(t512.length === P * P && Math.abs(hOf(t512[0]) - 101.25) < 0.26 && Math.abs(hOf(t512[10 * P + 20]) - (100 + 81 + 10.25)) < 0.26 && Math.abs(hOf(t512[P * P - 1]) - (100 + 1021 + 255.25)) < 0.26, 'a tile of 512 is halved: each height the mean of four');
const t256 = R.reliefDecode(mkTile(256, function (x, y) { return y === 0 ? -430.5 : x === 255 ? 8848.25 : 0; }), 256);
ok(hOf(t256[0]) === -430.5 && hOf(t256[2 * P + 255]) === 8848.25 && hOf(t256[5 * P + 5]) === 0 && hOf(R.reliefDecode(mkTile(256, function () { return -11000; }), 256)[0]) === -500 && hOf(R.reliefDecode(mkTile(256, function () { return 20000; }), 256)[0]) === 15883.75, 'a tile of 256 is kept as it is, to a quarter of a metre; the Dead Sea shore and Everest fit, and what lies beyond the range is held at its end');
/* ---- a window of sixteen tiles as one field, its smaller copies, and a height between its values ---- */
const tiles = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) tiles.push(i === 3 && j === 0 ? null : R.reliefDecode(mkTile(256, function (x, y) { return 1000 + (i * 256 + x) + 2 * (j * 256 + y); }), 256));
const field = R.reliefAssemble(tiles, 1024);
ok(field.length === W * W && field[0] === -24 && field[W * 300 + 700] === 1000 + 700 + 600 - 1024 && field[W * 10 + 900] === -1024 && field[W * 255 + 767] === 1000 + 767 + 510 - 1024 && field[W * 255 + 768] === -1024, 'tiles side by side, each height less the level of the window; a tile that does not exist is sea level');
const mips = R.reliefMips(field, W);
ok(mips.length === 11 && mips[0].data === field && mips[1].width === 512 && mips[10].width === 1 && Math.abs(mips[1].data[150 * 512 + 350] - (field[W * 300 + 700] + 0.5 + 1)) < 1e-3 && Math.abs(mips[10].data[0] - field.reduce(function (a, b) { return a + b; }, 0) / field.length) < 0.5, 'ten smaller copies, each value the mean of four; the last is the mean of all');
ok(Math.abs(R.reliefSample(field, (700 + 0.5) / 256, (300 + 0.5) / 256) - field[W * 300 + 700]) < 1e-6 && Math.abs(R.reliefSample(field, 701 / 256, 300.5 / 256) - (field[W * 300 + 700] + 0.5)) < 1e-4 && Math.abs(R.reliefSample(field, 2.25, 2.75) - (1000 + 575.5 + 2 * 703.5 - 1024)) < 1e-3 && R.reliefSample(field, 0, 0) === field[0] && R.reliefSample(field, 4, 4) === R.reliefSample(field, 3.9999, 3.9999), 'a height between four values; the corners of the window hold');
/* ---- how the two windows are put together ---- */
ok(R.reliefEdge(2, 2, 0, 0.35) === 1 && R.reliefEdge(0, 2, 0, 0.35) === 0 && R.reliefEdge(3.9, 2, 0, 0.35) > 0 && R.reliefEdge(3.9, 2, 0, 0.35) < 0.3 && R.reliefEdge(2, 0.3, 0.02, 0.6) > 0.3 && R.reliefEdge(2, 0.3, 0.02, 0.6) < 0.7, 'all of the relief inside a window, fading to none at its edge');
const flat = function (h, base) { const d = new Float32Array(W * W); d.fill(h - base); return d; };
const fine = { ok: true, data: flat(1500, 1488), base: 1488, fx: 2, fy: 2 }, coarse = { ok: true, data: flat(900, 896), base: 896, fx: 2, fy: 2 };
ok(Math.abs(R.reliefMix(fine, coarse, 1200) - 300) < 1e-3 && Math.abs(R.reliefMix(null, coarse, 1200) + 300) < 1e-3 && R.reliefMix(null, null, 1200) === 0 && R.reliefMix({ ok: false }, { ok: false }, 0) === 0, 'inside the fine window its height counts, measured from the height of the point in view; without it the coarse one; without both the ground is level');
const edge = function (fx) { return R.reliefMix({ ok: true, data: fine.data, base: 1488, fx: fx, fy: 2 }, coarse, 1200); };
ok(Math.abs(edge(0) + 300) < 1e-3 && edge(0.1) > -300 && edge(0.1) < 300 && Math.abs(edge(0.4) - 300) < 1e-3 && edge(0.05) < edge(0.2), 'towards the edge of the fine window its height gives way to the coarse one, without a step');
ok(Math.abs(R.reliefMix(null, { ok: true, data: coarse.data, base: 896, fx: 0.02, fy: 2 }, 1200)) < 1e-9 && Math.abs(R.reliefMix(null, { ok: true, data: coarse.data, base: 896, fx: 0.3, fy: 2 }, 1200)) < 300 && R.reliefMix(null, { ok: true, data: coarse.data, base: 896, fx: -1, fy: 2 }, 1200) === 0, 'at the edge of the coarse window the relief has faded to the level of the point in view, and beyond it there is none');
/* ---- the shader says the same as the code above ---- */
ok(/uniform sampler2D tR0, tR1;/.test(R.RELIEF_GLSL) && /f1\.x > 0\.02/.test(R.RELIEF_GLSL) && /reliefEdge\(f1, 0\.02, 0\.6\)/.test(R.RELIEF_GLSL) && /reliefEdge\(f0, 0\.0, 0\.35\)/.test(R.RELIEF_GLSL) && /\(h - uRb\.z\) \* w/.test(R.RELIEF_GLSL) && /1\.0 \/ 1024\.0/.test(R.RELIEF_GLSL_SLOPE) && W === 1024, 'the fades and the size of the field are the same numbers in the shader');
console.log(bad ? bad + ' FAILED' : 'relief ok | levels 7-12 | windows at 6 points | tiles, fields, copies and the joining of two windows');
process.exit(bad ? 1 : 0);
