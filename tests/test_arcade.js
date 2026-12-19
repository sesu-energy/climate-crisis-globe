/* Checks for the arcade (src/arcade.js, src/games.js, src/games2.js): node tests/test_arcade.js
   The pure parts (font, names, ladders, boards, the Sudoku maker, the ballistics) are tested directly; each of the fourteen games is then played
   by a small program at the first, a middle and the last stage of a ladder, against a stand-in for the screen and the map, to show that it
   runs, scores, can be cleared and can be failed, and that a stage asks more the higher it stands. */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
/* the games draw their chances from Math.random: here it is a fixed sequence, so that every run of this file plays the same games (SEED=n plays others) */
let chance = +(process.env.SEED || 20261219);
Math.random = function () { chance = (chance + 0x6D2B79F5) | 0; let t = Math.imul(chance ^ (chance >>> 15), 1 | chance); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const ctx = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Uint32Array: Uint32Array, Set: Set, RegExp: RegExp, Float64Array: Float64Array, Map: Map, TextDecoder: TextDecoder, Array: Array, Object: Object, String: String, Date: Date, parseInt: parseInt, JSON: JSON });
const G = vm.runInContext(['streets.js', 'arcade.js', 'games2.js', 'games.js'].map(function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8'); }).join('\n') + '\n;({ ARC_FONT, arcPlain, arcName, arcIg, arcLine, arcEnu, arcLL, arcWide, arcCrc, arcStages, arcRand, arcLevel, arcPlace, arcTag, arcBoard, arcCaption, arcKm, arcNext, arcOrder, arcStore, arcadeGames });', ctx);

/* ---- the pixel font: every sign is seven rows of five dots, and the letters differ from one another ---- */
const signs = Object.keys(G.ARC_FONT), seen = {};
ok(signs.length >= 60 && signs.every(function (k) { return G.ARC_FONT[k].length === 7 && G.ARC_FONT[k].every(function (r) { return r >= 0 && r < 32; }); }), 'font: seven rows of five dots for each of ' + signs.length + ' signs');
signs.forEach(function (k) { if (k !== ' ') { const key = G.ARC_FONT[k].join(','); ok(!seen[key], 'font: ' + k + ' looks like ' + seen[key]); seen[key] = k; } });
ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').every(function (c) { return G.ARC_FONT[c]; }) && G.arcPlain('SCORE 000120 @JZ') && !G.arcPlain('서울특별시청'), 'font: letters and digits are all there; other scripts go to the page font');

/* ---- names, lines, ladders and boards ---- */
ok(G.arcName('@재준_JZ!! ') === '재준_JZ' && G.arcName('@@@') === 'PLAYER' && G.arcName('a b<script>c') === 'abscriptc' && G.arcName('x'.repeat(40)).length === 30, 'names: letters and digits of any script, no signs, thirty at most');
ok(G.arcIg('jazzson.park') === 'https://www.instagram.com/jazzson.park/' && G.arcIg('JZ_1') === 'https://www.instagram.com/jz_1/' && G.arcIg('재준') === null && G.arcIg('PLAYER') === null && G.arcIg('a..b') === null && G.arcIg('.ab') === null && G.arcIg('a-b') === null, 'a name opens an Instagram page only when it could be a name there');
ok(G.arcLine('  hello \n\t world\u202e ') === 'hello world' && G.arcLine('가'.repeat(80)).length === 60 && G.arcLine(null) === '', 'a line for the board: one line, no control signs, sixty signs at most');
ok(G.arcCrc('') === 0 && G.arcCrc('123456789') === 0xCBF43926 && G.arcStages('x-us-sphere') === 123 && G.arcStages('x-kr-seoul-city-hall') === 120 && G.arcStages('x-jp-haneda-airport') === 190, 'stages of a place: the checksum is CRC-32, and the numbers are those of the list (Sphere 123, Seoul City Hall 120, Haneda 190)');
let lo = 999, hi = 0; for (let i = 0; i < 400; i++) { const n = G.arcStages('p' + i); lo = Math.min(lo, n); hi = Math.max(hi, n); } ok(lo >= 100 && hi <= 200 && lo < 106 && hi > 194, 'every ladder has 100 to 200 stages: ' + lo + ' to ' + hi + ' over 400 names');
const l1 = G.arcLevel(1, 150, 'x'), l75 = G.arcLevel(75, 150, 'x'), l150 = G.arcLevel(150, 150, 'x'), l10 = G.arcLevel(10, 150, 'x');
ok(l1.p === 0 && l150.p === 1 && Math.abs(l75.p - 74 / 149) < 1e-12 && !l1.boss && l10.boss && l150.boss && l150.last && !l75.last && l1.mul === 1 && l150.mul === 5.47 && G.arcLevel(999, 150, 'x').k === 150 && G.arcLevel(0, 150, 'x').k === 1, 'a stage: how hard runs from 0 to 1, every tenth and the last are marked, and a higher stage is worth more');
ok(l75.seed === G.arcLevel(75, 150, 'x').seed && l75.seed !== G.arcLevel(76, 150, 'x').seed && l75.seed !== G.arcLevel(75, 150, 'y').seed && l75.rand() === G.arcLevel(75, 150, 'x').rand(), 'a stage is laid out the same way each time, and differently from its neighbours and from other places');
ok(G.arcPlace('breaker', { pid: 'kr-x', n: 171, lon: 1, lat: 2 }).n === 171 && G.arcPlace('breaker', { pid: 'kr-x', lon: 1, lat: 2 }).n === G.arcStages('kr-x') && G.arcPlace('duel', { name: 'Naro Space Center', lon: 1, lat: 2 }).id === 'pad-naro-space-center' && G.arcPlace('sudoku', { lon: 1, lat: 2 }, 'grid4823/6160').id === 'grid-4823-6160'
  && G.arcPlace('pilot', { name: 'A', lon: 126.44, lat: 37.46 }).id === G.arcPlace('pilot', { name: 'A', lon: 126.441, lat: 37.461 }).id && G.arcPlace('breaker', { name: 'A', lon: 1, lat: 2 }).id !== G.arcPlace('breaker', { name: 'B', lon: 1, lat: 2 }).id, 'a place keeps its name in the records: the list\'s own, or one made from the game, the name and the position');
ok(G.arcTag('x-us-sphere') === 'sesuarcade_x_us_sphere' && /^[a-z0-9_]+$/.test(G.arcTag('Grid 12/3 !')), 'the hashtag of a place is letters, digits and underscores');
let tb = []; [['A', 100, 3], ['B', 300, 9], ['A', 250, 7], ['A', 90, 2], ['C', 300, 12]].forEach(function (e, i) { tb = G.arcBoard(tb, { n: e[0], s: e[1], g: e[2], t: i }); });
ok(tb.map(function (e) { return e.n + e.s + '/' + e.g; }).join() === 'C300/12,B300/9,A250/7', 'board: the best total first, the higher stage first on a tie, one line a name: ' + tb.map(function (e) { return e.n + e.s + '/' + e.g; }).join());
tb = G.arcBoard(tb, { n: 'A', s: 10, g: 1, m: 'hi there', t: 9 }); ok(tb[2].s === 250 && tb[2].m === 'hi there', 'board: a worse run does not replace a better one, but the line written with it is kept');
tb = G.arcBoard(tb, { n: 'A', s: 400, g: 20, t: 10 }); ok(tb[0].n === 'A' && tb[0].s === 400 && tb[0].m === 'hi there', 'board: a better run moves up and keeps the line');
for (let i = 0; i < 70; i++) tb = G.arcBoard(tb, { n: 'P' + i, s: 1000 + i, g: 5, t: 20 + i }); ok(tb.length === 50 && tb[0].s === 1069, 'board keeps the fifty best');
const cap = G.arcCaption({ k: 37, n: 148, game: 'CARBON BREAKER', place: 'Seoul City Hall', s: 15580, name: 'jz', tag: 'sesuarcade_x', url: 'https://climate.sesu.ai/?play=x' });
ok(cap.split('\n').length === 4 && /^STAGE 37\/148 - CARBON BREAKER at Seoul City Hall/.test(cap) && /SCORE 15,580 - @jz/.test(cap) && /#sesuarcade #sesuarcade_x @jazzson\.park/.test(cap) && /ALL 148 STAGES CLEAR/.test(G.arcCaption({ done: true, k: 148, n: 148, game: 'G', place: 'P', s: 1, tag: 't', url: 'u' })), 'the words of a shared card name the place, the stage, the score, the hashtags and the account to mention');
const en = G.arcEnu(126.978, 37.5665, 126.988, 37.5765), back = G.arcLL(126.978, 37.5665, en[0], en[1]);
ok(Math.abs(en[0] - 881.4) < 1 && Math.abs(en[1] - 1111.9) < 1 && Math.abs(back[0] - 126.988) < 1e-9 && Math.abs(back[1] - 37.5765) < 1e-9, 'metres east and north of a point, and back: ' + en[0].toFixed(1) + ', ' + en[1].toFixed(1));
ok(G.arcWide({ grp: 2, whole: 1, len: 120, h: 40 }) && !G.arcWide({ grp: 2, whole: 1, len: 64, h: 320 }) && !G.arcWide({ grp: 0, whole: 1, len: 120, h: 20 }) && !G.arcWide({ grp: 1, whole: 0, len: 120, h: 20 }) && !G.arcWide({ grp: 1, whole: 1, len: 40, h: 10 }) && !G.arcWide({ grp: 2, whole: 1, len: 120, h: 40, calm: 1 }), 'a paddle is a landmark wider than tall, in one piece, and not a place of worship or remembrance');

/* ---- a stand-in for the screen and the map ---- */
const noop = function () {}, c2d = new Proxy({}, { get: function (t, k) { return k === 'createLinearGradient' ? function () { return { addColorStop: noop }; } : k === 'measureText' ? function () { return { width: 40 }; } : noop; }, set: function () { return true; } });
const body = function () { return { e: 0, n: 0, u: 0, sx: 1, sy: 1, sz: 1, ang: 0, spin: 0, show: true, tint: { set: noop }, dispose: noop }; };
const globe = { body: body, bodyReady: function () { return true; }, flatten: noop, landmarks: function () { return []; }, labelsAt: function () { return null; }, view: { lon: 0, lat: 0, range: 0.0005 } };
const K = { u: 3, W: 1280, H: 800, top: 64, narrow: false, t: 0, keys: {}, hits: {}, ptr: { x: 0, y: 0, down: false, tap: false, moved: false }, globe: globe, coarse: false, ctx: c2d, rx: 1100, ref: [0, 0], scale: 1, floats: [],
  rect: noop, frame: noop, text: noop, spr: noop, line: noop, burst: noop, snd: noop, tune: noop, shake: noop, hud: noop, dim: noop, width: function (s) { return s.length * 18; },
  float: function (t) { K.floats.push(t); }, hit: function (k) { return !!K.hits[k]; }, digit: function () { for (let d = 0; d <= 9; d++) if (K.hits['n' + d]) return d; return -1; }, enu: G.arcEnu, ll: G.arcLL };
/* the map as a flat sheet seen from the south: east to the right, north and height up the screen */
K.at = function (lon, lat, h) { const p = G.arcEnu(K.ref[0], K.ref[1], lon, lat); return [K.W / 2 + p[0] * K.scale, K.H * 0.82 - p[1] * K.scale * 0.5 - (h || 0) * K.scale]; };
const A = { cam: null }, ARC = G.arcadeGames(K, A), games = ARC.games, ALL = 'breaker,invaders,sphere,duel,sudoku,pilot,stack,arch,hop,rally,metro,grid,form,rhythm';
ok(Object.keys(games).sort().join() === ALL.split(',').sort().join() && Object.keys(games).every(function (k) { const g = games[k]; return g.title && g.how && g.icon && g.frame && g.start && g.update && g.draw && g.over && g.won && g.score; }), 'fourteen games, each complete: ' + Object.keys(games).join());
ok(ARC.places.length === 12 && ARC.places.every(function (p) { return games[p.g] && /^[a-z0-9-]+$/.test(p.id) && Math.abs(p.lat) < 85; }) && new Set(ARC.places.map(function (p) { return p.id; })).size === 12 && !ARC.places.some(function (p) { return /palace/i.test(p.name); }), 'the list: twelve places, each with a game and a name of its own, no palace among them');
const N = 150, LV = { first: 1, mid: 75, last: 150 };
/* one stage played by a program, at sixty frames a second */
function play(id, venue, frames, bot, scale, k) {
  const g = games[id]; K.ref = [venue.lon, venue.lat]; K.scale = scale || 1; K.keys = {}; K.hits = {}; K.ptr = { x: 0, y: 0, down: false, tap: false, moved: false }; K.floats = [];
  A.cam = g.frame(venue, K); const st = g.start(venue, K, G.arcLevel(k || 1, N, 'test-' + id)); let n = 0;
  for (; n < frames && !g.over(st); n++) { K.hits = {}; K.ptr.tap = false; K.ptr.moved = false; bot(st, n); g.update(st, 1 / 60, K); if (n % 7 === 0) g.draw(st, K); }
  g.draw(st, K); if (g.end) g.end(st, K); return { st: st, n: n, over: g.over(st), score: g.score(st), won: g.won(st), s: (n / 60).toFixed(0) + ' s' };
}
/* a game through its ladder: the program plays the first, a middle and the last stage; tries says how often, need how many of them must be cleared */
function ladder(id, venue, bot, scale, secs, tries, need) {
  const out = {}; Object.keys(LV).forEach(function (w, wi) {
    let won = 0, sum = 0, time = 0; const T = tries ? tries[wi] : 1; for (let i = 0; i < T; i++) { const r = play(id, venue, 60 * secs[wi], bot, scale, LV[w]); if (r.won) { won++; sum += r.score; time += r.n / 60; } out[w + 'R'] = r; }
    out[w] = { won: won, of: T, score: won ? Math.round(sum / won) : 0, time: won ? Math.round(time / won) : 0 };
    ok(won >= (need ? need[wi] : T), id + ', ' + w + ' stage (' + LV[w] + ' of ' + N + '): cleared ' + won + ' of ' + T + (won ? ', ' + out[w].score + ' points in ' + out[w].time + ' s' : ''));
    if (process.env.SHOW) console.log('  ' + id + ' ' + w + ': cleared ' + won + '/' + T + ', ' + out[w].score + ' points, ' + out[w].time + ' s');
  });
  return out;
}
const hall = { name: 'City Hall', lon: 126.978, lat: 37.5665, clon: 126.978, clat: 37.5665, h: 40, axis: 20, len: 110, wid: 50, grp: 1, tx: 13970, ty: 6344 };
const cam = games.breaker.frame(hall, K);
ok(Math.abs(cam.heading + 20) < 1e-9 && cam.tilt === 62 && cam.range >= 0.000125 && cam.range <= 0.0006 && cam.lat > hall.lat, 'paddle games: the camera looks at the long side from the south, the landmark low on the screen: heading ' + cam.heading + ', range ' + (cam.range * 6371).toFixed(2) + ' km');
const idle = function () {}, hits = function (st) { return st.bricks.reduce(function (a, b) { return a + b.hp; }, 0); };
const fresh = function (id, v, k, scale) { K.ref = [v.lon, v.lat]; K.scale = scale || 1; A.cam = games[id].frame(v, K); return games[id].start(v, K, G.arcLevel(k, N, 'test-' + id)); };

/* ---- CARBON BREAKER: a paddle that follows the ball clears the wall; one that stays away loses its three balls ---- */
const brk = function (st, n) { const b = st.balls.filter(function (q) { return !q.stuck; }).sort(function (p, q) { return q.y - p.y; })[0]; K.ptr.x = b ? b.x + Math.sin(n / 9) * st.hw * 0.6 : st.bx; K.ptr.moved = true; if (n % 30 === 0) K.hits.a = true; };
let L = ladder('breaker', hall, brk, 1, [240, 420, 600]);
let s1 = fresh('breaker', hall, 1), s2 = fresh('breaker', hall, 75), s3 = fresh('breaker', hall, 150);
ok(hits(s1) < hits(s2) && hits(s2) < hits(s3) && s1.shrink === 1 && s3.shrink < 0.75 && s1.bricks.length >= 12, 'breaker: the wall grows with the ladder (' + hits(s1) + ', ' + hits(s2) + ', ' + hits(s3) + ' hits to clear it) and the paddle narrows');
ok(JSON.stringify(fresh('breaker', hall, 75).bricks) === JSON.stringify(s2.bricks), 'breaker: a stage has the same wall each time it is tried');
ok(L.lastR.st.bricks.every(function (k) { return k.x >= L.lastR.st.x0 - 1 && k.x + k.w <= L.lastR.st.x1 + 1; }), 'breaker: bricks stay inside the field');
let r = play('breaker', hall, 60 * 120, function (st, n) { K.ptr.x = st.x0 + 10; K.ptr.moved = true; if (n % 20 === 0) K.hits.a = true; });
ok(r.over && !r.won && r.st.lives === 0 && r.n < 60 * 110, 'breaker, absent player: the stage fails after ' + r.s);
const noBody = { name: 'A place without a building in the map', lon: 10, lat: 20, clon: 10, clat: 20, h: 30, axis: 0, len: 120 };
r = play('breaker', noBody, 60 * 240, brk, 1, 1); ok(r.won && !r.st.body && games.breaker.ready(noBody), 'breaker: a place the map has no building for plays with a paddle of pixels');

/* ---- SMOG INVADERS: a player who aims clears the sky; one who stands still is beaten ---- */
const inv = function (st) {
  const t = st.inv.filter(function (e) { return e.on; }).sort(function (p, q) { return q.r - p.r || Math.abs(st.fx + (p.c + 0.5) * st.cw - st.bx - st.px) - Math.abs(st.fx + (q.c + 0.5) * st.cw - st.bx - st.px); })[0]; let x = t ? st.fx + (t.c + 0.5) * st.cw + st.dir * 14 : st.bx;
  const danger = st.bombs.filter(function (b) { return b.y > st.by - 160 && Math.abs(b.x - (st.bx + st.px)) < st.core + 14; })[0]; if (danger) x = danger.x + (danger.x > st.bx + st.px ? -1 : 1) * (st.core + 30); K.ptr.x = x; K.ptr.moved = true; K.keys.a = true;
};
L = ladder('invaders', hall, inv, 1, [150, 240, 300], [3, 3, 3], [3, 1, 0]);
s1 = fresh('invaders', hall, 1); s3 = fresh('invaders', hall, 150);
ok(s1.alive < s3.alive && s1.fy < s3.fy && s1.shield.length > s3.shield.length, 'invaders: a bigger, lower fleet and fewer walls at the top of the ladder (' + s1.alive + ' to ' + s3.alive + ' of them)');
r = play('invaders', hall, 60 * 300, idle);
ok(r.over && !r.won && r.n < 60 * 260, 'invaders, absent player: the stage fails after ' + r.s);

/* ---- SPHERE: climb while the eye is shut, slide, turn in the air, land in the pool ---- */
const sphereV = { name: 'Sphere', lon: -115.1622, lat: 36.1208, h: 0 };
function climber(st) {
  K.keys = {}; if (st.phase === 'climb') {
    if (st.eye.s !== 'shut') return; const me = st.y, near = st.haz.filter(function (h) { return h.y > me - 0.02 && h.y < me + 0.28 && Math.abs(h.x - st.x) < 0.3; })[0];
    if (near) { if (near.x >= st.x && st.x > -0.9) K.keys.left = true; else K.keys.right = true; } else if (st.stam > 0.2 && st.eye.t > 0.3) K.keys.up = true;
  } else if (st.phase === 'top') K.hits.a = true; else if (st.phase === 'air') { const tgt = Math.PI, a = ((st.rot % 6.283) + 6.283) % 6.283; if (st.turns < 1.2 || Math.abs(a - tgt) > 0.5) K.keys.right = st.vy < 1.1 || Math.abs(a - tgt) > 0.5; }
}
L = ladder('sphere', sphereV, climber, 2.2, [240, 300, 400], [8, 8, 8], [6, 3, 0]);
ok(L.first.won >= L.last.won, 'sphere: the careful climber clears the first stage at least as often as the last (' + L.first.won + ' and ' + L.last.won + ' of 8)');
r = play('sphere', sphereV, 60 * 240, function () { K.keys.up = true; }, 2.2);
ok(r.over && !r.won && r.st.lives === 0, 'sphere, a climber who never stops is caught by the eye: failed after ' + r.s);
r = play('sphere', sphereV, 60 * 60, function (st) { if (st.phase === 'climb') { st.y = 1; } else climber(st); }, 2.2);
ok(r.over && r.won && r.st.phase === 'done' && r.st.px > 1 && r.st.px < 3.6, 'sphere: the top clears the stage, and an unpushed slide lands ' + r.st.px.toFixed(2) + ' radii out (the pool is from 1.72 to 2.86)');

/* ---- LAUNCH DUEL: the ballistics, then a gunner who computes each shot wins, and the rivals close in on one who misses ---- */
const aim = ARC.duelAim(700, 1100, -8), hit = ARC.duelLand(aim[0], aim[1], aim[2], -8);
ok(Math.hypot(hit[0] - 700, hit[1] - 1100) < 3 && hit[2] > 2 && hit[2] < 6, 'duel: an aimed shot lands on its target, wind allowed for: miss ' + Math.hypot(hit[0] - 700, hit[1] - 1100).toFixed(2) + ' m after ' + hit[2].toFixed(1) + ' s');
const naro = { name: 'Naro', lon: 127.535, lat: 34.4319, h: 60 };
const gunner = function (st) {
  K.keys = {}; if (st.turn !== 'aim') return; const f = st.foes.filter(function (q) { return q.hp > 0; })[0]; if (!f) return; const a = ARC.duelAim(f.e, f.n, st.wind), pw = (a[0] - 250) / 650;
  st.az = a[2]; st.el = a[1]; if (!st.armed) return; if (!st.charging || (st.dir > 0 && st.pw < pw - 0.006)) K.keys.a = true;
};
L = ladder('duel', naro, gunner, 0.3, [200, 400, 600]);
ok(L.firstR.st.foes.length === 1 && L.midR.st.foes.length === 2 && L.lastR.st.foes.length === 3 && L.firstR.st.foes[0].hp0 < L.lastR.st.foes[0].hp0, 'duel: one rival at the first stage, two in the middle, three at the last, and tougher ones');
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
const solver = function (st, n) { if (n % 6) return; const k = st.g.findIndex(function (d) { return !d; }); if (k >= 0) { st.cur = k; K.hits['n' + st.sol[k]] = true; } };
L = ladder('sudoku', grid, solver, 0.6, [60, 60, 60]);
s1 = fresh('sudoku', grid, 1, 0.6); s2 = fresh('sudoku', grid, 75, 0.6); s3 = fresh('sudoku', grid, 150, 0.6);
ok(s1.left === 4 && s2.left > 12 && s3.left >= 30 && s3.left <= 34 && s1.lives === 5 && s3.lives === 3 && ARC.sudokuCount(Int8Array.from(s3.g), 2) === 1 && !s1.fixed[s1.cur], 'sudoku: ' + s1.left + ' empty squares at the first stage, ' + s2.left + ' in the middle, ' + s3.left + ' at the last, still with one answer; the cursor starts on an empty square');
r = play('sudoku', grid, 60 * 60, function (st, n) { if (n % 10) return; const k = st.g.findIndex(function (d) { return !d; }); st.cur = k; K.hits['n' + (st.sol[k] % 9 + 1)] = true; }, 0.6);
ok(r.over && !r.won && r.st.lives === 0 && r.st.g.every(function (d, k) { return !d || d === r.st.sol[k]; }), 'sudoku, wrong digits: the hearts are lost, and no wrong digit stays on the board');
r = play('sudoku', grid, 30, function (st, n) { if (n === 3) { const P = st.pts, a = P[4 * 10 + 6], d = P[5 * 10 + 7]; K.ptr.x = (a[0] + d[0]) / 2; K.ptr.y = (a[1] + d[1]) / 2; K.ptr.tap = true; } }, 0.6);
ok(r.st.cur === 4 * 9 + 6, 'sudoku: a click picks the square under it (row 5, column 7): ' + r.st.cur);

/* ---- SKY PILOT: an autopilot flies the rings and lands; a dive into the ground and a hard landing are crashes ---- */
const port = { name: 'Airport', lon: 126.44, lat: 37.46, h: 0, len: 3600, brg: 150 };
function autopilot(st) {
  K.keys = {}; if (!st.air) { if (!st.land) K.keys.up = st.spd > 64; return; }
  const R = st.rings[st.next], Lr = st.v.len; let ta, tr, th;
  if (R) { ta = R.a; tr = R.r; th = R.h; } else { ta = st.a < -Lr / 2 ? -Lr / 2 + 500 : st.a + 400; tr = 0; th = st.a < -Lr / 2 ? Math.max(0, (-Lr / 2 - st.a) * 0.085) : 0; K.keys.a = true; }
  const want = Math.atan2(tr - st.r - st.xw * 6, ta - st.a) * 180 / Math.PI + st.v.brg, err = ((want - st.hdg) % 360 + 540) % 360 - 180; if (err > 2) K.keys.right = true; else if (err < -2) K.keys.left = true;
  if (!R && st.a > -Lr / 2) { if (st.vs < -4) K.keys.up = true; else if (st.vs > -2.5) K.keys.down = true; } else if (st.alt < th - 6) K.keys.up = true; else if (st.alt > th + 6) K.keys.down = true;
}
L = ladder('pilot', port, autopilot, 0.05, [200, 200, 200]);
ok(L.firstR.st.rings.length === 2 && L.midR.st.rings.length === 4 && L.lastR.st.rings.length === 6 && L.firstR.st.xw === 0 && Math.abs(L.lastR.st.xw) === 8 && L.firstR.st.tol > L.lastR.st.tol && L.firstR.st.hard > L.lastR.st.hard, 'pilot: two rings at the first stage, four in the middle, six at the last, tighter ones, with a wind from the side and a gentler landing asked');
r = play('pilot', port, 60 * 60, function (st) { K.keys = {}; if (!st.air) K.keys.up = st.spd > 64; else K.keys.down = st.t > 12; }, 0.05);
ok(r.over && !r.won && /CRASHED|TOO HARD/.test(r.st.msg), 'pilot: flying into the ground is a crash (' + r.st.msg + ')');
r = play('pilot', port, 60 * 40, function () { K.keys = {}; }, 0.05);
ok(r.over && !r.won && r.st.msg === 'END OF THE RUNWAY', 'pilot: never lifting off runs out of runway');
const rings = ARC.pilotRings(3600); ok(rings.length === 6 && rings[0][1] === 0 && rings[5][1] === 0 && rings[5][0] < -1800 && rings.every(function (q) { return q[2] >= 60 && q[2] <= 400; }), 'pilot: the circuit starts and ends on the runway line');

/* ================= the games that need nothing from the map ================= */
const campus = { name: 'A campus', lon: 127.0588, lat: 37.5838, h: 30 };
ok(['stack', 'arch', 'hop', 'rally', 'metro', 'grid', 'form', 'rhythm'].every(function (k) { const f = games[k].frame(campus, K); return games[k].free && !games[k].ready && f.lon === campus.lon && f.lat === campus.lat && f.range > 0.0001 && f.range < 0.001; }), 'eight games stand over their place and wait for nothing from the map');

/* ---- SKY STACK: floors dropped square on build the tower; floors dropped at any moment miss it ---- */
const stacker = function (st) { const c = st.cur, top = st.floors[st.floors.length - 1]; if (c.fall < 0 && Math.abs(c.x - top.x) < Math.max(0.008, st.speed / 60 * 0.75)) K.hits.a = true; };
L = ladder('stack', campus, stacker, 1, [120, 200, 300]);
ok(L.firstR.st.need === 6 && L.midR.st.need === 10 && L.lastR.st.need === 16 && L.firstR.st.speed < L.lastR.st.speed && L.firstR.st.w0 > L.lastR.st.w0 && L.firstR.st.gust === 0 && L.lastR.st.gust > 0, 'stack: 6 floors at the first stage, 10 in the middle, 16 at the last; the slab is narrower and faster, and gusts shake it');
r = play('stack', campus, 60 * 120, function (st, n) { if (n % 37 === 0) K.hits.a = true; }, 1, 150);
ok(r.over && !r.won && r.st.lives === 0, 'stack, drops at any moment at the last stage: failed after ' + r.s + ' with ' + (r.st.floors.length - 1) + ' floors');
r = play('stack', campus, 600, idle, 1, 1); ok(!r.over && r.st.floors.length === 1 && r.st.cur.x >= r.st.cur.w / 2 - 1e-9 && r.st.cur.x <= 1 - r.st.cur.w / 2 + 1e-9, 'stack: the slab swings inside the field until it is dropped');

/* ---- ARCH FLIGHT: a pilot who holds the height of the next arch gets through; one who lets go falls ---- */
const flyer = function (st) { const g = st.gates.filter(function (q) { return !q.done; })[0], want = g ? g.y + g.mv * Math.sin((st.t + 0.1) * 1.6 + g.ph) : 0.5; if (!st.going || (st.y > want + 0.02 && (st.vy > -0.1 || st.y > want + 0.09))) K.hits.a = true; };
L = ladder('arch', campus, flyer, 1, [120, 200, 300], [3, 3, 6], [3, 2, 1]);
ok(L.firstR.st.need === 6 && L.lastR.st.need === 21 && L.firstR.st.gates[0].g > L.lastR.st.gates[0].g && L.firstR.st.sp < L.lastR.st.sp && !L.firstR.st.gates.some(function (g) { return g.mv; }) && L.lastR.st.gates.some(function (g) { return g.mv; }), 'arch: 6 arches at the first stage, 21 at the last, lower and faster, and some of them move');
r = play('arch', campus, 60 * 60, function (st, n) { if (n === 5) K.hits.a = true; }, 1, 1);
ok(r.over && !r.won && r.st.lives === 0, 'arch, a pilot who flaps once and lets go: failed after ' + r.s);

/* ---- STREET HOP: a hopper who looks both ways gets across; one who walks straight on is run over ---- */
const hopper = function (st, n) {
  if (n % 6) return; const clear = function (row, col, ahead) { for (let d = 0; d <= ahead; d += 0.04) if (ARC.hopHit(st, row, col, st.t + d)) return false; return true; };
  if (clear(st.row + 1, st.col, 0.45)) K.hits.up = true; else if (!clear(st.row, st.col, 0.3)) { if (st.col > 0 && clear(st.row, st.col - 1, 0.3)) K.hits.left = true; else if (st.col < st.C - 1 && clear(st.row, st.col + 1, 0.3)) K.hits.right = true; else if (clear(st.row - 1, st.col, 0.3)) K.hits.down = true; }
};
L = ladder('hop', campus, hopper, 1, [150, 240, 300], [3, 3, 3], [3, 2, 0]);
ok(L.firstR.st.L === 3 && L.lastR.st.L === 9 && L.firstR.st.need === 1 && L.midR.st.need === 2 && L.lastR.st.need === 3, 'hop: 3 lanes and one to bring across at the first stage; 9 lanes and three at the last');
r = play('hop', campus, 60 * 200, function (st, n) { if (n % 20 === 0) K.hits.up = true; }, 1, 150);
ok(r.over && !r.won && r.st.lives === 0, 'hop, straight on without looking at the last stage: failed after ' + r.s);
r = play('hop', campus, 60 * 200, idle, 1, 1); ok(r.over && !r.won, 'hop, a hopper who never moves runs out of time: failed after ' + r.s);

/* ---- GREAT RALLY: a player who gets behind the ball wins the points; one who stands still loses them ---- */
const batter = function (st) {
  const b = st.ball; if (!b) return; let x = b.x;
  if (b.vy > 0) { const span = 1 - 0.028; x = (((b.x + b.vx * (st.H - 0.07 - b.y) / b.vy - 0.014) % (2 * span)) + 2 * span) % (2 * span); x = 0.014 + (x > span ? 2 * span - x : x) - (st.qx < 0.5 ? 1 : -1) * st.pw * 0.3; }
  K.ptr.x = st.fx + x * st.fw; K.ptr.moved = true;
};
L = ladder('rally', campus, batter, 1, [200, 300, 400], [3, 3, 3], [3, 2, 0]);
ok(L.firstR.st.qsp < L.lastR.st.qsp && L.firstR.st.pw > L.lastR.st.pw && L.firstR.st.sp0 < L.lastR.st.sp0 && L.firstR.st.qerr > L.lastR.st.qerr, 'rally: the rival is faster and surer, the ball quicker and the bat shorter at the top of the ladder');
r = play('rally', campus, 60 * 200, idle, 1, 75); ok(r.over && !r.won && r.st.foe === 3, 'rally, a player who stands still in the middle of the ladder: lost ' + r.st.me + ' to ' + r.st.foe + ' after ' + r.s);

/* ---- METRO LINE: a driver who finds a way to each rider fetches them all; one who goes straight on hits the wall ---- */
const driver = function (st) {
  if (!st.food || st.q.length) return; const h = st.body[0], C = st.C, R = st.R, taken = {}, D = [[1, 0], [-1, 0], [0, 1], [0, -1]], now = st.dir; st.body.forEach(function (b, i) { if (i < st.body.length - 1) taken[b[0] + ',' + b[1]] = 1; });
  const free = function (c, y) { return c >= 0 && y >= 0 && c < C && y < R && !st.blocks[c + ',' + y] && !taken[c + ',' + y]; }, back = function (d) { return d[0] === -now[0] && d[1] === -now[1]; };
  const from = {}, q = [[h[0], h[1]]]; from[h[0] + ',' + h[1]] = h; let found = null;
  while (q.length && !found) {
    const p = q.shift(), first = p[0] === h[0] && p[1] === h[1];
    for (let i = 0; i < 4 && !found; i++) { const c = p[0] + D[i][0], y = p[1] + D[i][1]; if ((first && back(D[i])) || !free(c, y) || from[c + ',' + y]) continue; from[c + ',' + y] = p; if (c === st.food[0] && y === st.food[1]) found = [c, y]; else q.push([c, y]); }
  }
  let step = null;
  if (found) { let p = found; for (;;) { const par = from[p[0] + ',' + p[1]]; if (par[0] === h[0] && par[1] === h[1]) break; p = par; } step = [p[0] - h[0], p[1] - h[1]]; }
  else { let best = -1; D.forEach(function (d) { if (back(d)) return; const c = h[0] + d[0], y = h[1] + d[1]; if (!free(c, y)) return; let room = 0; D.forEach(function (e) { if (free(c + e[0], y + e[1])) room++; }); if (room > best) { best = room; step = d; } }); }
  if (step && !(step[0] === now[0] && step[1] === now[1])) K.hits[step[0] > 0 ? 'right' : step[0] < 0 ? 'left' : step[1] > 0 ? 'down' : 'up'] = true;
};
L = ladder('metro', campus, driver, 1, [120, 200, 300], [3, 3, 3], [3, 2, 1]);
ok(L.firstR.st.need === 5 && L.lastR.st.need === 18 && L.firstR.st.per > L.lastR.st.per && Object.keys(L.firstR.st.blocks).length === 0 && Object.keys(L.lastR.st.blocks).length > 6, 'metro: 5 riders at the first stage, 18 at the last, a faster train and blocks in the way');
r = play('metro', campus, 60 * 60, idle, 1, 1); ok(r.over && !r.won && r.st.lives === 0, 'metro, a train that is never steered: failed after ' + r.s);

/* ---- POWER GRID: turning each piece the right way lights the board; doing nothing runs out of time ---- */
const fitter = function (st, n) { if (n % 4) return; for (let i = 0; i < st.cells.length; i++) if (st.cells[i] !== st.sol[i]) { K.ptr.x = st.bx + (i % st.W + 0.5) * st.cs; K.ptr.y = st.by + (((i / st.W) | 0) + 0.5) * st.cs; K.ptr.tap = true; return; } };
L = ladder('grid', campus, fitter, 1, [60, 120, 200]);
s1 = fresh('grid', campus, 1); s2 = fresh('grid', campus, 75); s3 = fresh('grid', campus, 149);
const wires = function (st) { let half = 0; for (let i = 0; i < st.sol.length; i++) for (let b = 1; b < 16; b <<= 1) if (st.sol[i] & b) half++; return half / 2; };
ok(s1.cells.length === 9 && s2.cells.length === 25 && s3.cells.length === 49 && [s1, s2, s3].every(function (st) { return wires(st) === st.cells.length - 1 && !st.cleared && st.nlit < st.cells.length; }), 'grid: three by three at the first stage, five by five in the middle, seven by seven at the top; the wires form a tree, and the board starts unsolved');
const sv = Uint8Array.from(s3.cells); s3.cells.set(s3.sol); ok(ARC.gridPower(s3) && ARC.turn(1) === 2 && ARC.turn(8) === 1 && ARC.turn(5) === 10 && ARC.turn(15) === 15, 'grid: the answer lights every piece; a turn moves each arm to the next side'); s3.cells.set(sv);
r = play('grid', campus, 60 * 200, idle, 1, 1); ok(r.over && !r.won && r.st.time <= 0, 'grid, nothing turned: the time runs out after ' + r.s);

/* ---- FORMULA RUSH: right answers clear the page; wrong ones and slow ones cost a heart each ---- */
const reckoner = function (st, n) { if (n % 20 === 0 && st.wait <= 0) K.hits['n' + (st.q.opts.indexOf(st.q.ans) + 1)] = true; };
L = ladder('form', campus, reckoner, 1, [60, 90, 120]);
let sums = 0, fine = 0;
[1, 40, 75, 110, 150].forEach(function (k) {
  const st = fresh('form', campus, k);
  for (let i = 0; i < 60 && !st.cleared; i++) {
    const q = st.q, m = /^(\d+) ([-+×/]) (\d+)(?: \+ (\d+))? =$/.exec(q.text); sums++;
    if (m) { const a = +m[1], b = +m[3], v = (m[2] === '+' ? a + b : m[2] === '-' ? a - b : m[2] === '×' ? a * b : a / b) + (m[4] ? +m[4] : 0); if (v === q.ans && q.opts.length === 3 && new Set(q.opts).size === 3 && q.opts.indexOf(q.ans) >= 0 && q.opts.every(function (o) { return o >= 0 && o === Math.round(o); })) fine++; }
    K.hits = {}; K.ptr.tap = false; K.hits['n' + (q.opts.indexOf(q.ans) + 1)] = true; games.form.update(st, 0.001, K); K.hits = {};
  }
});
ok(sums > 40 && fine === sums, 'form: ' + fine + ' of ' + sums + ' sums across the ladder are right, with three different whole answers to pick from');
ok(L.firstR.st.need === 6 && L.lastR.st.need === 16 && L.firstR.st.fall > L.lastR.st.fall * 2, 'form: 6 sums at the first stage, 16 at the last, with less than half the time for each');
r = play('form', campus, 60 * 60, function (st, n) { if (n % 20 === 0 && st.wait <= 0) K.hits['n' + ((st.q.opts.indexOf(st.q.ans) + 1) % 3 + 1)] = true; }, 1, 1); ok(r.over && !r.won && r.st.lives === 0 && r.st.got === 0, 'form, wrong answers: three hearts lost, failed after ' + r.s);
r = play('form', campus, 60 * 60, idle, 1, 1); ok(r.over && !r.won && r.st.lives === 0, 'form, no answers: the sums land, failed after ' + r.s);

/* ---- RHYTHM ROW: striking each beat on time clears the song; silence fails it ---- */
const drummer = function (st) { st.notes.forEach(function (q) { if (!q.hit && st.t >= q.t - 0.009) K.hits[['left', 'down', 'right'][q.lane]] = true; }); };
L = ladder('rhythm', campus, drummer, 1, [60, 60, 60]);
ok(L.firstR.st.missN === 0 && L.lastR.st.missN === 0 && L.firstR.st.notes.length === 16 && L.lastR.st.notes.length >= 56 && L.firstR.st.beat > L.lastR.st.beat && L.firstR.st.allow / L.firstR.st.notes.length > L.lastR.st.allow / L.lastR.st.notes.length, 'rhythm: 16 beats at the first stage, ' + L.lastR.st.notes.length + ' at the last, faster, with fewer misses allowed; the program misses none');
ok(L.lastR.st.notes.every(function (q, i, a) { return !i || q.t >= a[i - 1].t; }) && L.lastR.st.notes.some(function (q, i, a) { return i && q.t === a[i - 1].t && q.lane !== a[i - 1].lane; }), 'rhythm: the beats come in order, and near the top two can fall together on different lanes');
r = play('rhythm', campus, 60 * 60, idle, 1, 1); ok(r.over && !r.won && r.st.missN > r.st.allow, 'rhythm, silence: failed after ' + r.s + ' with ' + r.st.missN + ' beats missed');
const mash = play('rhythm', campus, 60 * 60, function (st, n) { if (n % 5 === 0) { K.hits.left = true; K.hits.down = true; K.hits.right = true; } }, 1, 75);
r = play('rhythm', campus, 60 * 60, drummer, 1, 75); ok(mash.over && !mash.won && r.won, 'rhythm: striking everything all the time fails the stage that keeping time clears (after ' + mash.s + ')');

/* ---- the trip: distances, the next stop, the order of the cards, and what the browser keeps ---- */
(function () {
  const seoul = { id: 'a', lon: 126.978, lat: 37.5665 }, museum = { id: 'b', lon: 126.98, lat: 37.524 }, sydney = { id: 'c', lon: 151.215, lat: -33.857 }, vegas = { id: 'd', lon: -115.162, lat: 36.121 }, all = [seoul, museum, sydney, vegas];
  const km = G.arcKm(seoul.lon, seoul.lat, sydney.lon, sydney.lat);
  ok(Math.abs(km - 8325) < 25 && G.arcKm(10, 20, 10, 20) === 0 && Math.abs(G.arcKm(0, 0, 180, 0) - 20015) < 2 && Math.abs(G.arcKm(179.5, 0, -179.5, 0) - 111.2) < 0.2, 'distance along the great circle: Seoul to Sydney ' + Math.round(km) + ' km, half the equator, and across the date line');
  let n = G.arcNext(all, seoul, {}); ok(n.p === museum && n.km < 6 && !n.lap, 'the next stop is the nearest other place');
  n = G.arcNext(all, museum, { a: true }); ok(n.p === sydney && !n.lap, 'a place the trip has been to is passed over');
  n = G.arcNext(all, sydney, { a: true, b: true }); ok(n.p === vegas, 'and so to the last one');
  n = G.arcNext(all, vegas, { a: true, b: true, c: true }); ok(n.lap === true && n.p === seoul, 'when the trip has been everywhere a new round begins at the nearest place');
  ok(G.arcNext([seoul], seoul, {}) === null && G.arcNext(all, { id: null, lon: 151, lat: -34 }, {}).p === sydney, 'a list of one has no next stop; a point that is no place of the list goes to its nearest');
  const stops = [], count = {}; let at = seoul; const seen = {}; for (let i = 0; i < 12; i++) { const x = G.arcNext(all, at, seen); if (x.lap) Object.keys(seen).forEach(function (k) { delete seen[k]; }); seen[at.id] = true; at = x.p; stops.push(at.id); count[at.id] = (count[at.id] || 0) + 1; }
  ok(stops.slice(0, 3).join('') === 'bcd' && all.every(function (p) { return count[p.id] >= 2; }) && stops.every(function (id, i) { return !i || id !== stops[i - 1]; }), 'a trip goes to every place before it comes back to one, round after round: ' + stops.join(' '));

  const facts = [{ g: 0 }, { g: 0 }, { g: 2 }, { g: 0 }, { g: 1 }, { g: 2 }, { g: 2 }], o1 = G.arcOrder('x-kr-seoul-city-hall', facts), o2 = G.arcOrder('x-kr-seoul-city-hall', facts);
  ok(o1.length === 7 && o1.slice().sort().join('') === '0123456' && o1.join() === o2.join(), 'the order of the cards names each card once and is the same every time for one place');
  ok(o1.slice(0, 3).every(function (i) { return facts[i].g === 0; }) && o1[3] === 4 && o1.slice(4).every(function (i) { return facts[i].g === 2; }), 'the cards about the place come first, then the one that is close to home, then those about the world: ' + o1.join(' '));
  const orders = {}; ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12'].forEach(function (id) { orders[G.arcOrder(id, facts).join('')] = 1; }); ok(Object.keys(orders).length >= 8, 'places differ in the order of their cards (' + Object.keys(orders).length + ' orders among 12 places)');

  const kept = { name: 'jz', key: 'ab'.repeat(16), trip: false, places: { a: { k: 3, s: 900, hs: 900, hg: 2 } }, boards: { a: [{ n: 'jz', s: 900, g: 2 }] }, facts: { a: 4 } }, back = G.arcStore(JSON.parse(JSON.stringify(kept)), null);
  ok(back.name === 'jz' && back.key === kept.key && back.trip === false && back.places.a.k === 3 && back.boards.a[0].s === 900 && back.facts.a === 4, 'what the browser kept comes back whole, with the key that makes its names on the shared boards its own');
  const junk = G.arcStore({ name: 7, key: 'short', trip: 'yes', places: [1], boards: null, facts: 'x' }, null);
  ok(junk.name === '' && !('key' in junk) && !('trip' in junk) && Object.keys(junk.places).length === 0 && Object.keys(junk.boards).length === 0 && Object.keys(junk.facts).length === 0, 'what has the wrong shape is not taken');
  ok(G.arcStore(null, { name: 'old' }).name === 'old' && G.arcStore(null, null).name === '' && G.arcStore({ name: 'new' }, { name: 'old' }).name === 'new', 'the name of the first arcade is carried over when there is nothing newer');
})();

console.log((bad ? bad + ' problem(s)' : 'arcade ok') + ' | ' + signs.length + ' signs | fourteen games played by programs at stages 1, 75 and 150 of 150');
process.exit(bad ? 1 : 0);
