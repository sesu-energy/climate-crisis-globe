/* Checks for the arcade (src/arcade.js, src/games.js): node tests/test_arcade.js
   The pure parts (font, names, score tables, the Sudoku maker, the ballistics) are tested directly; each game is then played by a small
   program for thousands of frames against a stand-in for the screen and the map, to show that it runs, scores, can be won and can be lost. */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
/* the games draw their chances from Math.random: here it is a fixed sequence, so that every run of this file plays the same games (SEED=n plays others) */
let chance = +(process.env.SEED || 20261219);
Math.random = function () { chance = (chance + 0x6D2B79F5) | 0; let t = Math.imul(chance ^ (chance >>> 15), 1 | chance); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const ctx = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Float64Array: Float64Array, Map: Map, TextDecoder: TextDecoder, Array: Array, Object: Object, String: String, Date: Date, parseInt: parseInt, JSON: JSON });
const G = vm.runInContext(['streets.js', 'arcade.js', 'games.js'].map(function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8'); }).join('\n') + '\n;({ ARC_FONT, arcPlain, arcName, arcAdd, arcEnu, arcLL, arcWide, arcadeGames });', ctx);

/* ---- the pixel font: every sign is seven rows of five dots, and the letters differ from one another ---- */
const signs = Object.keys(G.ARC_FONT), seen = {};
ok(signs.length >= 60 && signs.every(function (k) { return G.ARC_FONT[k].length === 7 && G.ARC_FONT[k].every(function (r) { return r >= 0 && r < 32; }); }), 'font: seven rows of five dots for each of ' + signs.length + ' signs');
signs.forEach(function (k) { if (k !== ' ') { const key = G.ARC_FONT[k].join(','); ok(!seen[key], 'font: ' + k + ' looks like ' + seen[key]); seen[key] = k; } });
ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').every(function (c) { return G.ARC_FONT[c]; }) && G.arcPlain('SCORE 000120 @JZ') && !G.arcPlain('서울특별시청'), 'font: letters and digits are all there; other scripts go to the page font');

/* ---- names and score tables ---- */
ok(G.arcName('@재준_JZ!! ') === '재준_JZ' && G.arcName('@@@') === 'PLAYER' && G.arcName('a b<script>c') === 'abscriptc' && G.arcName('x'.repeat(40)).length === 12, 'names: letters and digits of any script, no signs, twelve at most');
let tb = []; [['A', 100], ['B', 300], ['A', 250], ['A', 90], ['C', 300]].forEach(function (e, i) { tb = G.arcAdd(tb, { n: e[0], s: e[1], v: 'X', t: i }); });
ok(tb.map(function (e) { return e.n + e.s; }).join() === 'B300,C300,A250', 'score table: best first, earlier first on a tie, one line a name and place: ' + tb.map(function (e) { return e.n + e.s; }).join());
for (let i = 0; i < 20; i++) tb = G.arcAdd(tb, { n: 'P' + i, s: 1000 + i, v: 'X', t: 10 + i }); ok(tb.length === 8 && tb[0].s === 1019, 'score table keeps the eight best');
const en = G.arcEnu(126.978, 37.5665, 126.988, 37.5765), back = G.arcLL(126.978, 37.5665, en[0], en[1]);
ok(Math.abs(en[0] - 881.4) < 1 && Math.abs(en[1] - 1111.9) < 1 && Math.abs(back[0] - 126.988) < 1e-9 && Math.abs(back[1] - 37.5765) < 1e-9, 'metres east and north of a point, and back: ' + en[0].toFixed(1) + ', ' + en[1].toFixed(1));
ok(G.arcWide({ grp: 2, whole: 1, len: 120, h: 40 }) && !G.arcWide({ grp: 2, whole: 1, len: 64, h: 320 }) && !G.arcWide({ grp: 0, whole: 1, len: 120, h: 20 }) && !G.arcWide({ grp: 1, whole: 0, len: 120, h: 20 }) && !G.arcWide({ grp: 1, whole: 1, len: 40, h: 10 }), 'a paddle is a landmark wider than tall, in one piece');

/* ---- a stand-in for the screen and the map ---- */
const noop = function () {}, c2d = new Proxy({}, { get: function (t, k) { return k === 'createLinearGradient' ? function () { return { addColorStop: noop }; } : k === 'measureText' ? function () { return { width: 40 }; } : noop; }, set: function () { return true; } });
const body = function () { return { e: 0, n: 0, u: 0, sx: 1, sy: 1, sz: 1, ang: 0, spin: 0, show: true, tint: { set: noop }, dispose: noop }; };
const globe = { body: body, bodyReady: function () { return true; }, flatten: noop, landmarks: function () { return []; }, labelsAt: function () { return null; }, view: { lon: 0, lat: 0, range: 0.0005 } };
const K = { u: 3, W: 1280, H: 800, top: 64, narrow: false, t: 0, keys: {}, hits: {}, ptr: { x: 0, y: 0, down: false, tap: false, moved: false }, globe: globe, coarse: false, ctx: c2d, rx: 1100, ref: [0, 0], scale: 1, floats: [],
  rect: noop, frame: noop, text: noop, spr: noop, line: noop, burst: noop, snd: noop, tune: noop, shake: noop, hud: noop, dim: noop, width: function (s) { return s.length * 18; },
  float: function (t) { K.floats.push(t); }, hit: function (k) { return !!K.hits[k]; }, digit: function () { for (let d = 0; d <= 9; d++) if (K.hits['n' + d]) return d; return -1; }, enu: G.arcEnu, ll: G.arcLL };
/* the map as a flat sheet seen from the south: east to the right, north and height up the screen */
K.at = function (lon, lat, h) { const p = G.arcEnu(K.ref[0], K.ref[1], lon, lat); return [K.W / 2 + p[0] * K.scale, K.H * 0.82 - p[1] * K.scale * 0.5 - (h || 0) * K.scale]; };
const A = { cam: null }, ARC = G.arcadeGames(K, A), games = ARC.games;
ok(Object.keys(games).join() === 'breaker,invaders,sphere,duel,sudoku,pilot' && Object.keys(games).every(function (k) { const g = games[k]; return g.title && g.how && g.icon && g.frame && g.start && g.update && g.draw && g.over && g.score; }), 'six games, each complete: ' + Object.keys(games).join());
function play(id, venue, frames, bot, scale) {
  const g = games[id]; K.ref = [venue.lon, venue.lat]; K.scale = scale || 1; K.keys = {}; K.hits = {}; K.ptr = { x: 0, y: 0, down: false, tap: false, moved: false }; K.floats = [];
  A.cam = g.frame(venue, K); const st = g.start(venue, K); let n = 0;
  for (; n < frames && !g.over(st); n++) { K.hits = {}; K.ptr.tap = false; K.ptr.moved = false; bot(st, n); g.update(st, 1 / 60, K); if (n % 7 === 0) g.draw(st, K); }
  g.draw(st, K); if (g.end) g.end(st, K); return { st: st, n: n, over: g.over(st), score: g.score(st), won: g.won ? g.won(st) : false };
}
const hall = { name: 'City Hall', lon: 126.978, lat: 37.5665, clon: 126.978, clat: 37.5665, h: 40, axis: 20, len: 110, wid: 50, grp: 1, tx: 13970, ty: 6344 };
const cam = games.breaker.frame(hall, K);
ok(Math.abs(cam.heading + 20) < 1e-9 && cam.tilt === 62 && cam.range >= 0.000125 && cam.range <= 0.0006 && cam.lat > hall.lat, 'paddle games: the camera looks at the long side from the south, the landmark low on the screen: heading ' + cam.heading + ', range ' + (cam.range * 6371).toFixed(2) + ' km');

/* ---- CARBON BREAKER: a paddle that follows the ball clears bricks; one that stays away loses its three balls ---- */
let r = play('breaker', hall, 60 * 240, function (st, n) { const b = st.balls.filter(function (q) { return !q.stuck; }).sort(function (p, q) { return q.y - p.y; })[0]; K.ptr.x = b ? b.x + Math.sin(n / 9) * st.hw0 * 0.7 : st.bx; K.ptr.moved = true; if (n % 30 === 0) K.hits.a = true; });
ok(!r.over && r.st.lives >= 2 && r.score > 1500 && r.st.level >= 2, 'breaker, good player: ' + r.score + ' points, stage ' + r.st.level + ', lives ' + r.st.lives);
ok(r.st.bricks.every(function (k) { return k.x >= r.st.x0 - 1 && k.x + k.w <= r.st.x1 + 1; }) && r.st.balls.every(function (b) { return b.x >= r.st.x0 && b.x <= r.st.x1 && b.y >= r.st.y0; }), 'breaker: bricks and balls stay inside the field');
r = play('breaker', hall, 60 * 120, function (st, n) { K.ptr.x = st.x0 + 10; K.ptr.moved = true; if (n % 20 === 0) K.hits.a = true; });
ok(r.over && r.st.lives === 0 && r.n < 60 * 110, 'breaker, absent player: over after ' + (r.n / 60).toFixed(0) + ' s with ' + r.score + ' points');

/* ---- SMOG INVADERS: a player who aims clears waves; one who stands still is beaten ---- */
r = play('invaders', hall, 60 * 150, function (st) { const t = st.inv.filter(function (e) { return e.on; }).sort(function (p, q) { return q.r - p.r || Math.abs(st.fx + (p.c + 0.5) * st.cw - st.bx - st.px) - Math.abs(st.fx + (q.c + 0.5) * st.cw - st.bx - st.px); })[0]; let x = t ? st.fx + (t.c + 0.5) * st.cw + st.dir * 14 : st.bx; const cx = st.bx + st.px; st.bombs.forEach(function (b) { if (Math.abs(b.x - cx) < st.hw + 14 && b.y > st.by - 220) x = cx + (b.x < cx ? 1 : -1) * (st.hw + 30); }); K.ptr.x = x; K.ptr.moved = true; K.keys.a = true; });
ok(r.score > 600 && r.st.wave >= 2, 'invaders, good player: ' + r.score + ' points, wave ' + r.st.wave + ', lives ' + r.st.lives + (r.over ? ' (over)' : ''));
r = play('invaders', hall, 60 * 300, function () {});
ok(r.over && r.n < 60 * 200, 'invaders, absent player: over after ' + (r.n / 60).toFixed(0) + ' s');

/* ---- SPHERE: climb while the eye is shut, slide, turn in the air, land in the pool ---- */
const sphereV = { name: 'Sphere', lon: -115.1622, lat: 36.1208, h: 0 };
function climber(st) {
  K.keys = {}; if (st.phase === 'climb') {
    if (st.eye.s !== 'shut') return; const me = st.y, near = st.haz.filter(function (h) { return h.y > me - 0.02 && h.y < me + 0.28 && Math.abs(h.x - st.x) < 0.3; })[0];
    if (near) { if (near.x >= st.x && st.x > -0.9) K.keys.left = true; else K.keys.right = true; } else if (st.stam > 0.2 && st.eye.t > 0.3) K.keys.up = true;
  } else if (st.phase === 'top') K.hits.a = true; else if (st.phase === 'air') { const tgt = Math.PI, a = ((st.rot % 6.283) + 6.283) % 6.283; if (st.turns < 1.2 || Math.abs(a - tgt) > 0.5) K.keys.right = st.vy < 1.1 || Math.abs(a - tgt) > 0.5; }
}
let wins = 0, tops = 0, sum = 0; for (let i = 0; i < 12; i++) { r = play('sphere', sphereV, 60 * 240, climber, 2.2); if (r.st.climb) tops++; if (r.won) wins++; sum += r.score; }
ok(tops >= 9 && wins >= 6, 'sphere, careful player: reached the top ' + tops + ' times of 12, landed in the pool ' + wins + ' times, ' + Math.round(sum / 12) + ' points on average');
r = play('sphere', sphereV, 60 * 240, function () { K.keys.up = true; }, 2.2);
ok(r.over && !r.won && r.st.lives === 0, 'sphere, a climber who never stops is caught by the eye: over after ' + (r.n / 60).toFixed(0) + ' s');
r = play('sphere', sphereV, 60 * 60, function (st) { if (st.phase === 'climb') { st.y = 1; } else climber(st); }, 2.2);
ok(r.over && r.st.phase === 'done' && r.st.px > 1 && r.st.px < 3.6, 'sphere: an unpushed slide lands ' + r.st.px.toFixed(2) + ' radii out (the pool is from 1.72 to 2.86)');

/* ---- LAUNCH DUEL: the ballistics, then a gunner who computes each shot wins, and the rivals close in on one who misses ---- */
const aim = ARC.duelAim(700, 1100, -8), hit = ARC.duelLand(aim[0], aim[1], aim[2], -8);
ok(Math.hypot(hit[0] - 700, hit[1] - 1100) < 3 && hit[2] > 2 && hit[2] < 6, 'duel: an aimed shot lands on its target, wind allowed for: miss ' + Math.hypot(hit[0] - 700, hit[1] - 1100).toFixed(2) + ' m after ' + hit[2].toFixed(1) + ' s');
const naro = { name: 'Naro', lon: 127.535, lat: 34.4319, h: 60 };
r = play('duel', naro, 60 * 400, function (st) {
  K.keys = {}; if (st.turn !== 'aim') return; const f = st.foes.filter(function (q) { return q.hp > 0; })[0]; if (!f) return; const a = ARC.duelAim(f.e, f.n, st.wind), pw = (a[0] - 250) / 650;
  st.az = a[2]; st.el = a[1]; if (!st.armed) return; if (!st.charging || (st.dir > 0 && st.pw < pw - 0.006)) K.keys.a = true;
}, 0.3);
ok(r.over && r.won && r.score > 2500 && r.st.shots <= 9, 'duel, exact gunner: won with ' + r.st.shots + ' shots, pad at ' + r.st.me.hp + '%, ' + r.score + ' points');
r = play('duel', naro, 60 * 600, function (st, n) { K.keys = {}; if (st.turn === 'aim') { st.az = -80; if (st.armed && n % 40 < 20) K.keys.a = true; } }, 0.3);
ok(r.over && !r.won && r.st.me.hp === 0, 'duel, a gunner who never hits loses the pad after ' + r.st.shots + ' shots');

/* ---- GRID SUDOKU: puzzles with one answer; right digits win, wrong ones lose ---- */
let seed = 7; const rand = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
let good = 0, clues = 0;
for (let i = 0; i < 12; i++) {
  const m = ARC.sudokuMake(rand, 36); let valid = true;
  for (let k = 0; k < 9; k++) { const row = {}, col = {}, box = {}; for (let j = 0; j < 9; j++) { row[m.sol[k * 9 + j]] = 1; col[m.sol[j * 9 + k]] = 1; box[m.sol[(((k / 3) | 0) * 3 + ((j / 3) | 0)) * 9 + (k % 3) * 3 + j % 3]] = 1; } if (Object.keys(row).length !== 9 || Object.keys(col).length !== 9 || Object.keys(box).length !== 9) valid = false; }
  if (valid && ARC.sudokuCount(Int8Array.from(m.puz), 2) === 1 && m.puz.every(function (d, k) { return !d || d === m.sol[k]; })) good++; clues += m.left;
}
ok(good === 12 && clues / 12 <= 40 && clues / 12 >= 24, 'sudoku: 12 of 12 puzzles are valid with one answer, ' + (clues / 12).toFixed(1) + ' given digits on average');
ok(ARC.sudokuCount(new Int8Array(81), 2) === 2 && ARC.sudokuCount(Int8Array.from({ length: 81 }, function (_, i) { return i < 2 ? 5 : 0; }), 2) === 0, 'sudoku: an empty board has many answers, a board with a clash has none');
const grid = { name: 'Grid', lon: -73.9857, lat: 40.7549, h: 0, ang: 61 };
ok(Math.abs(games.sudoku.frame(grid, K).heading - 29) < 1e-9 && games.sudoku.frame({ lon: 0, lat: 0, ang: 12 }, K).heading === -12, 'sudoku: the board is turned the way the streets run, the nearer way to north');
r = play('sudoku', grid, 60 * 60, function (st, n) { if (n % 6) return; const k = st.g.findIndex(function (d) { return !d; }); if (k >= 0) { st.cur = k; K.hits['n' + st.sol[k]] = true; } }, 0.6);
ok(r.over && r.won && r.score >= 500 && r.st.lives === 5, 'sudoku, right digits: solved, ' + r.score + ' points');
r = play('sudoku', grid, 60 * 60, function (st, n) { if (n % 10) return; const k = st.g.findIndex(function (d) { return !d; }); st.cur = k; K.hits['n' + (st.sol[k] % 9 + 1)] = true; }, 0.6);
ok(r.over && !r.won && r.st.lives === 0 && r.st.g.every(function (d, k) { return !d || d === r.st.sol[k]; }), 'sudoku, wrong digits: five hearts lost, and no wrong digit stays on the board');
r = play('sudoku', grid, 30, function (st, n) { if (n === 3) { const P = st.pts, a = P[4 * 10 + 6], d = P[5 * 10 + 7]; K.ptr.x = (a[0] + d[0]) / 2; K.ptr.y = (a[1] + d[1]) / 2; K.ptr.tap = true; } }, 0.6);
ok(r.st.cur === 4 * 9 + 6, 'sudoku: a click picks the square under it (row 5, column 7): ' + r.st.cur);

/* ---- SKY PILOT: an autopilot flies the circuit and lands; a dive into the ground and a hard landing are crashes ---- */
const port = { name: 'Airport', lon: 126.44, lat: 37.46, h: 0, len: 3600, brg: 150 };
function autopilot(st) {
  K.keys = {}; if (!st.air) { if (!st.land) K.keys.up = st.spd > 64; return; }
  const R = st.rings[st.next], L = st.v.len; let ta, tr, th;
  if (R) { ta = R.a; tr = R.r; th = R.h; } else { ta = st.a < -L / 2 ? -L / 2 + 500 : st.a + 400; tr = 0; th = st.a < -L / 2 ? Math.max(0, (-L / 2 - st.a) * 0.085) : 0; K.keys.a = true; }
  const want = Math.atan2(tr - st.r, ta - st.a) * 180 / Math.PI + st.v.brg, err = ((want - st.hdg) % 360 + 540) % 360 - 180; if (err > 2) K.keys.right = true; else if (err < -2) K.keys.left = true;
  if (!R && st.a > -L / 2) { if (st.vs < -4) K.keys.up = true; else if (st.vs > -2.5) K.keys.down = true; } else if (st.alt < th - 6) K.keys.up = true; else if (st.alt > th + 6) K.keys.down = true;
}
r = play('pilot', port, 60 * 170, autopilot, 0.05);
ok(r.st.next === 6, 'pilot, autopilot: all six rings flown (' + r.st.next + ')');
ok(r.over && r.won && r.score > 3000, 'pilot, autopilot: landed with ' + r.score + ' points, ' + Math.ceil(r.st.time) + ' s of fuel left, last message ' + r.st.msg);
r = play('pilot', port, 60 * 60, function (st) { K.keys = {}; if (!st.air) K.keys.up = st.spd > 64; else K.keys.down = st.t > 12; }, 0.05);
ok(r.over && !r.won && /CRASHED|TOO HARD/.test(r.st.msg), 'pilot: flying into the ground is a crash (' + r.st.msg + ')');
r = play('pilot', port, 60 * 40, function () { K.keys = {}; }, 0.05);
ok(r.over && !r.won && r.st.msg === 'END OF THE RUNWAY', 'pilot: never lifting off runs out of runway');
const rings = ARC.pilotRings(3600); ok(rings.length === 6 && rings[0][1] === 0 && rings[5][1] === 0 && rings[5][0] < -1800 && rings.every(function (q) { return q[2] >= 60 && q[2] <= 400; }), 'pilot: the circuit starts and ends on the runway line');

console.log((bad ? bad + ' problem(s)' : 'arcade ok') + ' | ' + signs.length + ' signs | six games played by programs: breaker, invaders, sphere, duel, sudoku, pilot');
process.exit(bad ? 1 : 0);
