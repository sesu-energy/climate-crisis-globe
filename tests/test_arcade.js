/* Checks for the arcade (src/arcade.js, the four files of games, the lists of places and the trophies): node tests/test_arcade.js
   The pure parts (font, names, ladders, boards, what can be picked up, the souvenirs, the Sudoku maker, the ballistics) are tested directly;
   each of the thirty-three games is then played by a small program at the first, a middle and the last stage of a ladder, against a stand-in for
   the screen and the map, to show that it runs, scores, can be cleared and can be failed, and that a stage asks more the higher it stands.
   Every game is also asked where its player stands (for the two lines about the climate under it) and whether what lies about can be taken. */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } else if (process.env.SAY && new RegExp(process.env.SAY).test(m)) console.log('ok  ', m); }   /* SAY=words prints the checks that passed whose text holds them */
/* the games draw their chances from Math.random: here it is a fixed sequence, so that every run of this file plays the same games (SEED=n plays others) */
let chance = +(process.env.SEED || 20261219);
Math.random = function () { chance = (chance + 0x6D2B79F5) | 0; let t = Math.imul(chance ^ (chance >>> 15), 1 | chance); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const ctx = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Uint32Array: Uint32Array, Set: Set, RegExp: RegExp, Float64Array: Float64Array, Map: Map, TextDecoder: TextDecoder, Array: Array, Object: Object, String: String, Date: Date, parseInt: parseInt, JSON: JSON });
const G = vm.runInContext(['streets.js', 'arcade.js', 'prizes.js', 'prizelist.js', 'campus.js', 'world.js', 'sights.js', 'games4.js', 'games3.js', 'games2.js', 'games.js'].map(function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8'); }).join('\n') + '\n;({ ARC_FONT, arcPlain, arcName, arcIg, arcLine, arcEnu, arcLL, arcWide, arcCrc, arcStages, arcRand, arcLevel, arcPlace, arcTag, arcBoard, arcCaption, ARC_SESU, arcKm, arcNext, arcOrder, arcStore, arcadeGames, ARC_CAP, ARC_LOOT, ARC_GIFTS, arcLoot, arcLootN, arcTake, arcGift, arcGifts, arcMenu, ARC_SYM, ARC_CAMPUS, ARC_CREST, arcCampus, arcWorld, ARC_WORLD, arcSights, ARC_SIGHTS, arcVs, arcPrize, arcPrizeOf, ARC_PRIZE_OF, ARC_PZ, ARC_PZ_BODY, ARC_PZ_FIT, ARC_PZ_MAIN, ARC_PZ_ACC });', ctx);

/* ---- the pixel font: every sign is seven rows of five dots, and the letters differ from one another ---- */
const signs = Object.keys(G.ARC_FONT), seen = {};
ok(signs.length >= 60 && signs.every(function (k) { return G.ARC_FONT[k].length === 7 && G.ARC_FONT[k].every(function (r) { return r >= 0 && r < 32; }); }), 'font: seven rows of five dots for each of ' + signs.length + ' signs');
signs.forEach(function (k) { if (k !== ' ') { const key = G.ARC_FONT[k].join(','); ok(!seen[key], 'font: ' + k + ' looks like ' + seen[key]); seen[key] = k; } });
ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').every(function (c) { return G.ARC_FONT[c]; }) && G.arcPlain('SCORE 000120 @PQ') && !G.arcPlain('서울특별시청'), 'font: letters and digits are all there; other scripts go to the page font');

/* ---- names, lines, ladders and boards ---- */
ok(G.arcName('@하늘_PQ!! ') === '하늘_PQ' && G.arcName('@@@') === 'PLAYER' && G.arcName('a b<script>c') === 'abscriptc' && G.arcName('x'.repeat(40)).length === 30, 'names: letters and digits of any script, no signs, thirty at most');
ok(G.arcIg('player.one') === 'https://www.instagram.com/player.one/' && G.arcIg('PQ_1') === 'https://www.instagram.com/pq_1/' && G.arcIg('하늘') === null && G.arcIg('PLAYER') === null && G.arcIg('a..b') === null && G.arcIg('.ab') === null && G.arcIg('a-b') === null, 'a name opens an Instagram page only when it could be a name there');
ok(G.arcLine('  hello \n\t world\u202e ') === 'hello world' && G.arcLine('가'.repeat(80)).length === 60 && G.arcLine(null) === '', 'a line for the board: one line, no control signs, sixty signs at most');
ok(G.arcCrc('') === 0 && G.arcCrc('123456789') === 0xCBF43926 && G.arcStages('x-us-sphere') === 16 && G.arcStages('x-kr-seoul-city-hall') === 10 && G.arcStages('x-jp-haneda-airport') === 18, 'stages of a place: the checksum is CRC-32, and the numbers are those of the list (Sphere 16, Seoul City Hall 10, Haneda 18)');
let lo = 999, hi = 0; for (let i = 0; i < 400; i++) { const n = G.arcStages('p' + i); lo = Math.min(lo, n); hi = Math.max(hi, n); } ok(lo === 10 && hi === 20, 'every ladder has 10 to 20 stages: ' + lo + ' to ' + hi + ' over 400 names');
const l1 = G.arcLevel(1, 15, 'x'), l8 = G.arcLevel(8, 15, 'x'), l15 = G.arcLevel(15, 15, 'x'), l5 = G.arcLevel(5, 15, 'x'), l14 = G.arcLevel(14, 15, 'x');
ok(l1.p === 0 && l15.p === 1 && l8.p === 0.5 && !l1.boss && !l8.boss && l5.boss && l15.boss && l15.last && !l14.last && !l14.boss && l1.mul === 1 && l5.mul === 2 && l15.mul === 4.5 && G.arcLevel(20, 20, 'x').mul === 5.75 && G.arcLevel(999, 15, 'x').k === 15 && G.arcLevel(0, 15, 'x').k === 1, 'a stage: how hard runs from 0 to 1, every fifth and the last are marked, and a stage is worth a quarter more than the one before');
ok(l8.seed === G.arcLevel(8, 15, 'x').seed && l8.seed !== G.arcLevel(9, 15, 'x').seed && l8.seed !== G.arcLevel(8, 15, 'y').seed && l8.rand() === G.arcLevel(8, 15, 'x').rand(), 'a stage is laid out the same way each time, and differently from its neighbours and from other places');
/* ---- what can be picked up, and the souvenirs ---- */
ok(G.ARC_LOOT.length === 3 && G.ARC_LOOT.every(function (q, i, a) { return q.name && q.c && q.pts > (i ? a[i - 1].pts : 0) && q.spr.rows.length === 7 && q.spr.rows.every(function (r) { return r.length === 7 && r.split('').every(function (c) { return c === '.' || q.spr.pal[c]; }); }); }), 'three things to pick up, each worth more than the one before, each drawn seven dots square');
ok(G.arcLoot(l1, 0.5) === 0 && G.arcLoot(l1, 0.1) === 1 && G.arcLoot(l1, 0.01) === 2 && G.arcLoot(l15, 0.5) === 1 && G.arcLoot(l15, 0.1) === 2 && G.arcLoot(l15, 0.9) === 0, 'the better kinds come more often the higher the stage');
ok(G.arcLootN(l1, 2) === 2 && G.arcLootN(l8, 2) === 4 && G.arcLootN(l15, 2) === 6 && G.arcLootN({ p: 0.3, boss: true }, 2) === G.arcLootN({ p: 0.3, boss: false }, 2) + 1 && G.arcLootN(l1, 1) === 1, 'and there are more of them: two at the first stage become four in the middle and five and one more at the last, since a marked stage has one more');
{ const st = { score: 10 }, said = [], kit = { float: function (t) { said.push(t); }, snd: function () {}, burst: function () {} }; const got = G.arcTake(kit, st, 2, 0, 0); ok(got === 400 && st.score === 410 && st.loot === 1 && said[0] === '+400 BATTERY', 'what is picked up goes to the score of the stage, and the screen says so: ' + said[0]); }
ok(G.ARC_GIFTS.length === 20 && new Set(G.ARC_GIFTS.map(function (g) { return g.name; })).size === 20 && G.ARC_GIFTS.every(function (g) { return G.arcPlain(g.name) && g.name.length <= 28 && g.rows.length === 11 && g.rows.every(function (r) { return r.length === 11 && r.split('').every(function (c) { return c === '.' || g.pal[c]; }); }); }), 'twenty souvenirs, each with a name the pixel font can write and a picture eleven dots square');
{ const o = G.arcGifts('x-us-sphere'), o2 = G.arcGifts('x-kr-seoul-city-hall'); let all = true; for (let k = 1; k <= 19; k++) if (G.arcGift('x-us-sphere', k) !== o[k - 1]) all = false;
  ok(o.slice().sort(function (a, b) { return a - b; }).join() === Array.from({ length: 20 }, function (_, i) { return i; }).join() && o.join() === G.arcGifts('x-us-sphere').join() && o.join() !== o2.join() && all, 'a place hands its souvenirs out in an order of its own, and none twice on a ladder of twenty stages'); }
ok(G.arcPlace('breaker', { pid: 'kr-x', n: 17, lon: 1, lat: 2 }).n === 17 && G.arcPlace('breaker', { pid: 'kr-x', lon: 1, lat: 2 }).n === G.arcStages('kr-x') && G.arcPlace('duel', { name: 'Naro Space Center', lon: 1, lat: 2 }).id === 'pad-naro-space-center' && G.arcPlace('sudoku', { lon: 1, lat: 2 }, 'grid4823/6160').id === 'grid-4823-6160'
  && G.arcPlace('pilot', { name: 'A', lon: 126.44, lat: 37.46 }).id === G.arcPlace('pilot', { name: 'A', lon: 126.441, lat: 37.461 }).id && G.arcPlace('breaker', { name: 'A', lon: 1, lat: 2 }).id !== G.arcPlace('breaker', { name: 'B', lon: 1, lat: 2 }).id, 'a place keeps its name in the records: the list\'s own, or one made from the game, the name and the position');
ok(G.arcTag('x-us-sphere') === 'sesuarcade_x_us_sphere' && /^[a-z0-9_]+$/.test(G.arcTag('Grid 12/3 !')), 'the hashtag of a place is letters, digits and underscores');
let tb = []; [['A', 100, 3], ['B', 300, 9], ['A', 250, 7], ['A', 90, 2], ['C', 300, 12]].forEach(function (e, i) { tb = G.arcBoard(tb, { n: e[0], s: e[1], g: e[2], t: i }); });
ok(tb.map(function (e) { return e.n + e.s + '/' + e.g; }).join() === 'C300/12,B300/9,A250/7', 'board: the best total first, the higher stage first on a tie, one line a name: ' + tb.map(function (e) { return e.n + e.s + '/' + e.g; }).join());
tb = G.arcBoard(tb, { n: 'A', s: 10, g: 1, m: 'hi there', t: 9 }); ok(tb[2].s === 250 && tb[2].m === 'hi there', 'board: a worse run does not replace a better one, but the line written with it is kept');
tb = G.arcBoard(tb, { n: 'A', s: 400, g: 20, t: 10 }); ok(tb[0].n === 'A' && tb[0].s === 400 && tb[0].m === 'hi there', 'board: a better run moves up and keeps the line');
for (let i = 0; i < 70; i++) tb = G.arcBoard(tb, { n: 'P' + i, s: 1000 + i, g: 5, t: 20 + i }); ok(tb.length === 50 && tb[0].s === 1069, 'board keeps the fifty best');
const cap = G.arcCaption({ k: 7, n: 14, game: 'CARBON BREAKER', place: 'Seoul City Hall', s: 15580, name: 'pq', tag: 'sesuarcade_x', url: 'https://climate.sesu.ai/?play=x' });
ok(cap.split('\n').length === 4 && /^STAGE 7\/14 - CARBON BREAKER at Seoul City Hall/.test(cap) && /SCORE 15,580 - @pq/.test(cap) && /#sesuarcade #sesuarcade_x @sesuai0918/.test(cap) && /ALL 14 STAGES CLEAR/.test(G.arcCaption({ done: true, k: 14, n: 14, game: 'G', place: 'P', s: 1, tag: 't', url: 'u' })), 'the words of a shared card name the place, the stage, the score, the hashtags and the account to mention');
ok(G.ARC_SESU === 'sesuai0918' && G.arcIg(G.ARC_SESU) === 'https://www.instagram.com/sesuai0918/' && cap.split('\n')[3] === '#sesuarcade #sesuarcade_x @' + G.ARC_SESU && !/jazzson/i.test(cap), 'the account to mention is SESU\'s own on Instagram, @' + G.ARC_SESU);
{ const c2 = G.arcCaption({ done: true, k: 14, n: 14, game: 'SKY STACK', place: 'N Seoul Tower, Seoul', s: 48210, name: 'pq', rank: 2, prize: 'N SEOUL TOWER IN THE RAIN', tag: 'sesuarcade_c', url: 'https://climate.sesu.ai/?play=c&vs=pq~48210' }).split('\n');
  ok(c2.length === 5 && /^ALL 14 STAGES CLEAR - SKY STACK at N Seoul Tower, Seoul$/.test(c2[0]) && c2[1] === 'SCORE 48,210 - @pq - RANK 2' && c2[2] === 'TROPHY: N SEOUL TOWER IN THE RAIN' && /^Can you beat it\? https:\/\/climate\.sesu\.ai\/\?play=c&vs=pq~48210$/.test(c2[3]) && /^#sesuarcade #sesuarcade_c @sesuai0918$/.test(c2[4]), 'the words of a card: the result, the record with the rank, the trophy once it is won, the link with the total to beat, and the tags');
  const v1 = G.arcVs('player.one~48210'), v2 = G.arcVs('@하늘!!~9');
  ok(v1 && v1.n === 'player.one' && v1.s === 48210 && v2 && v2.n === '하늘' && v2.s === 9 && G.arcVs('pq~0') === null && G.arcVs('pq') === null && G.arcVs('~55') === null && G.arcVs('@@@~5') === null && G.arcVs('a~1e9') === null && G.arcVs(null) === null && G.arcVs('<b>x</b>~77').n === 'bxb', 'a link can carry a challenge, a name and the total to beat; the name is cleaned like any other, and a link without both carries none'); }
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
const A = { cam: null }, ARC = G.arcadeGames(K, A), games = ARC.games, ALL = 'breaker,invaders,sphere,duel,sudoku,pilot,orbit,wall,quad,quadx,stack,arch,hop,rally,metro,grid,form,plus,times,rhythm,nest,fish,sushi,ramen,kick,pond,duck,bike,pool,poker,maple,climb,strip';
ok(Object.keys(games).sort().join() === ALL.split(',').sort().join() && Object.keys(games).every(function (k) { const g = games[k]; return g.title && g.how && g.icon && g.frame && g.start && g.update && g.draw && g.over && g.won && g.score; }), 'thirty-three games, each complete: ' + Object.keys(games).join());
const UNI = ARC.places.filter(function (p) { return /^u-/.test(p.id); }), CAP = ARC.places.filter(function (p) { return /^c-/.test(p.id); }), SIGHT = ARC.places.filter(function (p) { return /^s-/.test(p.id); }), OWN = ARC.places.filter(function (p) { return !/^[ucs]-/.test(p.id); });
/* three halls of the long list carry the word in their names: a house of culture and science, a parliament building and a congress centre */
const HALLS = ['Palace of Culture and Science, Warsaw', 'Palace of the Parliament, Bucharest', 'National Palace of Culture, Sofia'];
/* HELD_IDS: what the owner of the site has not released to the live page yet (a line marked HELD in the sources; build.py leaves it out of the live page).
   Nothing at present: the one place that was held, the headquarters of the Asian Development Bank, went to the live page on 25 December 2026 */
const HELD_IDS = [], OPEN = OWN.filter(function (p) { return HELD_IDS.indexOf(p.id) < 0; });
ok(OPEN.length === 31 && OWN.length === OPEN.length + HELD_IDS.length && CAP.length === 150 && SIGHT.length === 50 && ARC.places.length === OWN.length + UNI.length + CAP.length + SIGHT.length && ARC.places.every(function (p) { return games[p.g] && /^[a-z0-9-]{4,32}$/.test(p.id) && Math.abs(p.lat) < 85 && Math.abs(p.lon) <= 180 && G.arcPlain(p.name.toUpperCase()); }) && new Set(ARC.places.map(function (p) { return p.id; })).size === ARC.places.length && !ARC.places.some(function (p) { return /palace|cathedral|temple|shrine|mosque|memorial|mausoleum/i.test(p.name) && HALLS.indexOf(p.name) < 0; }) && HALLS.every(function (n) { return CAP.some(function (p) { return p.name === n; }); }), 'the list: ' + OPEN.length + ' places of its own and ' + HELD_IDS.length + ' held back, those of the universities (' + UNI.length + '), a landmark in each of ' + CAP.length + ' capitals and ' + SIGHT.length + ' sights outside the capitals, ' + ARC.places.length + ' in all, each with a game and an id of its own, no palace, place of worship or of remembrance among them');
/* the list as the live page has it: the same sources read without their lines marked HELD. With nothing held it is the whole list, place for place, and the trophies with it */
{ const HELD = '/*HELD*/', FILES = ['streets.js', 'arcade.js', 'prizes.js', 'prizelist.js', 'campus.js', 'world.js', 'sights.js', 'games4.js', 'games3.js', 'games2.js', 'games.js'], marked = [];
  const liveSrc = FILES.map(function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8').split('\n').filter(function (l) { if (l.indexOf(HELD) < 0) return true; marked.push(f + ': ' + l.trim().slice(0, 60)); return false; }).join('\n'); }).join('\n');
  const ctx2 = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Uint32Array: Uint32Array, Set: Set, RegExp: RegExp, Float64Array: Float64Array, Map: Map, TextDecoder: TextDecoder, Array: Array, Object: Object, String: String, Date: Date, parseInt: parseInt, JSON: JSON });
  const G2 = vm.runInContext(liveSrc + '\n;({ arcadeGames, ARC_PRIZE_OF, arcPrizeOf });', ctx2), K2 = Object.assign({}, K, { icons: Object.assign({}, K.icons || {}) }), LIVE = G2.arcadeGames(K2, { cam: null }).places, rest = ARC.places.filter(function (p) { return HELD_IDS.indexOf(p.id) < 0; });
  const same = function (a, b) { return a.id === b.id && a.g === b.g && a.name === b.name && a.lon === b.lon && a.lat === b.lat && a.n === b.n && a.aka === b.aka && a.sym === b.sym && a.skin === b.skin && a.len === b.len && a.brg === b.brg; };
  ok(LIVE.length === ARC.places.length - HELD_IDS.length && rest.length === LIVE.length && LIVE.every(function (p, i) { return same(p, rest[i]); }) && Object.keys(G2.ARC_PRIZE_OF).length === LIVE.length && LIVE.every(function (p) { return G2.ARC_PRIZE_OF[p.id] === G.ARC_PRIZE_OF[p.id]; }) && HELD_IDS.every(function (id) { return !G2.ARC_PRIZE_OF[id] && G.ARC_PRIZE_OF[id]; }) && HELD_IDS.every(function (id) { return liveSrc.indexOf(id) < 0; }) && marked.length === 3 * HELD_IDS.length,
    'the live page: without the ' + marked.length + ' lines marked HELD the list is ' + LIVE.length + ' places, each as the sources have it and with its trophy; ' + (HELD_IDS.length ? 'nothing of what is held back is left in the scripts' : 'nothing is held back at present')); }
ok(ARC.places.every(function (p) { const n = G.arcStages(p.id); return n >= 10 && n <= 20; }) && ['nest', 'nest', 'fish', 'sushi', 'kick', 'kick', 'kick'].join() === ARC.places.slice(12, 19).map(function (p) { return p.g; }).join() && ARC.places.slice(12, 19).every(function (p) { return games[p.g].free; }), 'the seven places asked for by name have their games: two for the dolls, one each for the fish and the sushi, three for the penalties');
ok(['pond', 'duck', 'bike', 'pool', 'quadx', 'poker', 'orbit', 'plus', 'times', 'ramen', 'maple'].join() === ARC.places.slice(19, 30).map(function (p) { return p.g; }).join() && ARC.places.slice(19, 30).every(function (p) { return games[p.g].free && /[\uac00-\ud7a3]/.test(p.aka) && /[a-z]/.test(p.aka); })
  && ARC.places.slice(19, 30).map(function (p) { return /University of Seoul/.test(p.name) ? 'S' : /KAIST/.test(p.name) ? 'K' : /UBC/.test(p.name) ? 'U' : '?'; }).join('') === 'SKKKKKKKKUU', 'the eleven places of the three campuses have their games (a pond, eight spots of KAIST, two by UBC), and words in Korean and in English to find them by');
const N = 15, MID = 8, TOP = 15, LV = { first: 1, mid: MID, last: TOP };
/* where a game says its player stands: a point on the screen (or nothing, for a moment in which nothing is steered) */
const stood = {}, lost = {}, took = {}; let most = 0;
function stands(id, g, st) { const f = g.focus ? g.focus(st, K) : undefined; if (f === null) return; if (f && isFinite(f[0]) && isFinite(f[1]) && f[0] > -60 && f[0] < K.W + 60 && f[1] > 0 && f[1] < K.H + 60) stood[id] = (stood[id] || 0) + 1; else lost[id] = (lost[id] || 0) + 1; }
/* one stage played by a program, at sixty frames a second */
function play(id, venue, frames, bot, scale, k) {
  const g = games[id]; K.ref = [venue.lon, venue.lat]; K.scale = scale || 1; K.keys = {}; K.hits = {}; K.ptr = { x: 0, y: 0, down: false, tap: false, moved: false }; K.floats = [];
  A.cam = g.frame(venue, K); const st = g.start(venue, K, G.arcLevel(k || 1, N, 'test-' + id)); let n = 0;
  for (; n < frames && !g.over(st); n++) { K.hits = {}; K.ptr.tap = false; K.ptr.moved = false; bot(st, n); g.update(st, 1 / 60, K); if (n % 7 === 0) { g.draw(st, K); stands(id, g, st); } }
  g.draw(st, K); if (g.end) g.end(st, K); took[id] = (took[id] || 0) + (st.loot || 0); if (g.won(st)) most = Math.max(most, g.score(st));
  return { st: st, n: n, over: g.over(st), score: g.score(st), won: g.won(st), s: (n / 60).toFixed(0) + ' s' };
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
const fresh = function (id, v, k, scale) { K.ref = [v.lon, v.lat]; K.scale = scale || 1; K.keys = {}; K.hits = {}; K.ptr = { x: 0, y: 0, down: false, tap: false, moved: false }; A.cam = games[id].frame(v, K); return games[id].start(v, K, G.arcLevel(k, N, 'test-' + id)); };

/* ---- CARBON BREAKER: a paddle that follows the ball clears the wall; one that stays away loses its three balls ---- */
const brk = function (st, n) { const b = st.balls.filter(function (q) { return !q.stuck; }).sort(function (p, q) { return q.y - p.y; })[0]; K.ptr.x = b ? b.x + Math.sin(n / 9) * st.hw * 0.6 : st.bx; K.ptr.moved = true; if (n % 30 === 0) K.hits.a = true; };
let L = ladder('breaker', hall, brk, 1, [240, 420, 600]);
let s1 = fresh('breaker', hall, 1), s2 = fresh('breaker', hall, MID), s3 = fresh('breaker', hall, TOP);
ok(hits(s1) < hits(s2) && hits(s2) < hits(s3) && s1.shrink === 1 && s3.shrink < 0.75 && s1.bricks.length >= 12, 'breaker: the wall grows with the ladder (' + hits(s1) + ', ' + hits(s2) + ', ' + hits(s3) + ' hits to clear it) and the paddle narrows');
ok(JSON.stringify(fresh('breaker', hall, MID).bricks) === JSON.stringify(s2.bricks), 'breaker: a stage has the same wall each time it is tried');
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
s1 = fresh('invaders', hall, 1); s3 = fresh('invaders', hall, TOP);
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
s1 = fresh('sudoku', grid, 1, 0.6); s2 = fresh('sudoku', grid, MID, 0.6); s3 = fresh('sudoku', grid, TOP, 0.6);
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
/* the same game on a runway the list gives (strip): it needs nothing from the map */
{ const strip = { name: 'A runway of the list', lon: 102.56326, lat: 17.98832, h: 0, len: 3002, brg: 315.4, pid: 'c-test' }, f = games.strip.frame(strip, K), r2 = play('strip', strip, 60 * 200, autopilot, 0.05, 1);
  ok(games.strip.free && !games.strip.ready && games.strip.icon === 'strip' && games.strip.update === games.pilot.update && Math.abs(f.heading - 315.4) < 1e-9 && r2.won, 'strip: the flying game on a runway of the list, cleared by the same program: ' + r2.score + ' points in ' + r2.s); }
const rings = ARC.pilotRings(3600); ok(rings.length === 6 && rings[0][1] === 0 && rings[5][1] === 0 && rings[5][0] < -1800 && rings.every(function (q) { return q[2] >= 60 && q[2] <= 400; }), 'pilot: the circuit starts and ends on the runway line');

/* ================= the games that need nothing from the map ================= */
const campus = { name: 'A campus', lon: 127.0588, lat: 37.5838, h: 30 };
ok(['stack', 'arch', 'hop', 'rally', 'metro', 'grid', 'form', 'rhythm', 'climb'].every(function (k) { const f = games[k].frame(campus, K); return games[k].free && !games[k].ready && f.lon === campus.lon && f.lat === campus.lat && f.range > 0.0001 && f.range < 0.001; }), 'nine games stand over their place and wait for nothing from the map');

/* ---- SKY STACK: floors dropped square on build the tower; floors dropped at any moment miss it ---- */
const stacker = function (st) { const c = st.cur, top = st.floors[st.floors.length - 1]; if (c.fall < 0 && Math.abs(c.x - top.x) < Math.max(0.008, st.speed / 60 * 0.75)) K.hits.a = true; };
L = ladder('stack', campus, stacker, 1, [120, 200, 300]);
ok(L.firstR.st.need === 6 && L.midR.st.need === 10 && L.lastR.st.need === 16 && L.firstR.st.speed < L.lastR.st.speed && L.firstR.st.w0 > L.lastR.st.w0 && L.firstR.st.gust === 0 && L.lastR.st.gust > 0, 'stack: 6 floors at the first stage, 10 in the middle, 16 at the last; the slab is narrower and faster, and gusts shake it');
r = play('stack', campus, 60 * 120, function (st, n) { if (n % 37 === 0) K.hits.a = true; }, 1, TOP);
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
r = play('hop', campus, 60 * 200, function (st, n) { if (n % 20 === 0) K.hits.up = true; }, 1, TOP);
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
r = play('rally', campus, 60 * 200, idle, 1, MID); ok(r.over && !r.won && r.st.foe === 3, 'rally, a player who stands still in the middle of the ladder: lost ' + r.st.me + ' to ' + r.st.foe + ' after ' + r.s);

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
s1 = fresh('grid', campus, 1); s2 = fresh('grid', campus, MID); s3 = fresh('grid', campus, TOP);
const wires = function (st) { let half = 0; for (let i = 0; i < st.sol.length; i++) for (let b = 1; b < 16; b <<= 1) if (st.sol[i] & b) half++; return half / 2; };
ok(s1.cells.length === 9 && s2.cells.length === 25 && s3.cells.length === 49 && [s1, s2, s3].every(function (st) { return wires(st) === st.cells.length - 1 && !st.cleared && st.nlit < st.cells.length; }), 'grid: three by three at the first stage, five by five in the middle, seven by seven at the top; the wires form a tree, and the board starts unsolved');
const sv = Uint8Array.from(s3.cells); s3.cells.set(s3.sol); ok(ARC.gridPower(s3) && ARC.turn(1) === 2 && ARC.turn(8) === 1 && ARC.turn(5) === 10 && ARC.turn(15) === 15, 'grid: the answer lights every piece; a turn moves each arm to the next side'); s3.cells.set(sv);
r = play('grid', campus, 60 * 200, idle, 1, 1); ok(r.over && !r.won && r.st.time <= 0, 'grid, nothing turned: the time runs out after ' + r.s);

/* ---- FORMULA RUSH: right answers clear the page; wrong ones and slow ones cost a heart each ---- */
const reckoner = function (st, n) { if (n % 20 === 0 && st.wait <= 0) K.hits['n' + (st.q.opts.indexOf(st.q.ans) + 1)] = true; };
L = ladder('form', campus, reckoner, 1, [60, 90, 120]);
let sums = 0, fine = 0;
[1, 4, MID, 12, TOP].forEach(function (k) {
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
const mash = play('rhythm', campus, 60 * 60, function (st, n) { if (n % 5 === 0) { K.hits.left = true; K.hits.down = true; K.hits.right = true; } }, 1, MID);
r = play('rhythm', campus, 60 * 60, drummer, 1, MID); ok(mash.over && !mash.won && r.won, 'rhythm: striking everything all the time fails the stage that keeping time clears (after ' + mash.s + ')');

/* ================= the four games asked for by name (games3.js) ================= */
ok(['nest', 'fish', 'sushi', 'kick'].every(function (k) { const f = games[k].frame(campus, K); return games[k].free && !games[k].ready && f.lon === campus.lon && f.lat === campus.lat; }), 'the four games stand over their place and wait for nothing from the map');

/* ---- TOWER CLIMB: a climber who looks for the open way and at what falls reaches the top; one who climbs straight on is stopped by a shutter and caught by the water ---- */
const mason = function (st, n) {
  if (n % 6) return; const open = function (c, r) { return c >= 0 && c < st.C && r >= 0 && (r >= st.H || r === 0 || (st.open[r] >> c & 1) === 1); };
  const risk = function (c, r, ahead) { return st.pots.some(function (q) { return q.col === c && q.y > r - 0.7 && q.y - st.fall * ahead < r + 0.7; }); };
  const seen = {}, q = [[st.col, st.row, null]]; seen[st.col + ',' + st.row] = 1; let first = null;
  while (q.length && !first) { const e = q.shift(); [[0, 1, 'up'], [-1, 0, 'left'], [1, 0, 'right']].forEach(function (m) { const c = e[0] + m[0], r = e[1] + m[1], k = c + ',' + r; if (first || seen[k] || !open(c, r) || Math.abs(r - st.row) > 8) return; seen[k] = 1; const f = e[2] || m; if (r > st.row + 3 || r >= st.H) first = f; else q.push([c, r, f]); }); }
  if (risk(st.col, st.row, 0.45)) { const out = [[-1, 0, 'left'], [1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']].filter(function (m) { return open(st.col + m[0], st.row + m[1]) && !risk(st.col + m[0], st.row + m[1], 0.6); })[0]; if (out) K.hits[out[2]] = true; return; }
  if (first && !risk(st.col + first[0], st.row + first[1], 0.5)) K.hits[first[2]] = true;
};
L = ladder('climb', campus, mason, 1, [120, 200, 300], [3, 3, 5], [3, 2, 1]);
ok(L.firstR.st.H === 16 && L.lastR.st.H === 46 && L.firstR.st.fall < L.lastR.st.fall && L.firstR.st.rate < L.lastR.st.rate && L.firstR.st.rise < L.lastR.st.rise, 'climb: 16 floors at the first stage and 46 at the last, with more falling, faster, and the water rising faster');
{ const count = function (st) { let n = 0; for (let r = 1; r < st.H; r++) for (let c = 0; c < st.C; c++) if (st.open[r] >> c & 1) n++; return n / ((st.H - 1) * st.C); }, a = count(fresh('climb', campus, 1)), b = count(fresh('climb', campus, TOP));
  let way = true; [1, MID, TOP].forEach(function (k) { const st = fresh('climb', campus, k), seen = {}, q = [[2, 0]]; let top = 0; while (q.length) { const e = q.pop(); top = Math.max(top, e[1]); [[0, 1], [-1, 0], [1, 0]].forEach(function (m) { const c = e[0] + m[0], r = e[1] + m[1], key = c + ',' + r; if (c < 0 || c >= st.C || seen[key] || !(r >= st.H || (st.open[r] >> c & 1))) return; seen[key] = 1; if (r < st.H) q.push([c, r]); else top = st.H; }); } if (top < st.H) way = false; });
  ok(a > 0.7 && b < 0.6 && b > 0.3 && way, 'climb: ' + Math.round(a * 100) + '% of the squares are open at the first stage and ' + Math.round(b * 100) + '% at the last, and there is always a way to the top without stepping down'); }
r = play('climb', campus, 60 * 200, function (st, n) { if (n % 9 === 0) K.hits.up = true; }, 1, TOP);
ok(r.over && !r.won && r.st.lives === 0, 'climb, straight up without looking at the last stage: failed after ' + r.s + ' at floor ' + r.st.row);
r = play('climb', campus, 60 * 60, idle, 1, 1); ok(r.over && !r.won && r.st.row === 0, 'climb: a climber who never moves is caught by the water: failed after ' + r.s);
{ const st = fresh('climb', campus, 1), q = st.loots[0]; st.col = q.col; st.row = q.row - 1; st.open[q.row - 1] |= 1 << q.col; K.hits = { up: true }; games.climb.update(st, 1 / 60, K); K.hits = {}; const got = st.loot === 1 && st.row === q.row;
  const s2 = fresh('climb', campus, TOP); let r0 = 1, c0 = -1; for (; r0 < s2.H && c0 < 0; r0++) for (let c = 0; c < s2.C; c++) if (!(s2.open[r0] >> c & 1) && c0 < 0) { c0 = c; break; } r0--; s2.row = r0 - 1; s2.col = c0; K.hits = { up: true }; games.climb.update(s2, 1 / 60, K); K.hits = {};
  ok(got && s2.row === r0 - 1, 'climb: stepping on a square takes what lies there, and a closed shutter cannot be climbed through'); }
/* ---- MATRYOSHKA RUSH: a doll goes into a bigger one or an empty column; the smallest closes the nest; anything else cracks ---- */
const nestPick = function (st, size) { let best = null, v = -1e9; for (let i = 0; i < st.C; i++) { const top = ARC.nestTop(st, i), n = st.cols[i].length; if (size >= top) continue; const w = size === 1 ? n * 10 - (n ? 0 : 5) : n ? 100 - (top - size) : 0; if (w > v) { v = w; best = i; } } return best; };
const sizes = [], nester = function (st) { if (!st.cur || !st.armed) return; if (st.cur !== nester.seen) { nester.seen = st.cur; sizes.push(st.cur.size); } let col = nestPick(st, st.cur.size); if (col == null) col = st.cur.col; K.ptr.x = st.fx + (col + 0.5) * st.fw / st.C; K.ptr.y = st.fy + st.fh / 2; K.ptr.tap = true; };
L = ladder('nest', campus, nester, 1, [120, 200, 300], [3, 3, 8], [3, 3, 2]);
ok(L.firstR.st.need === 10 && L.midR.st.need === 19 && L.lastR.st.need === 32 && L.firstR.st.S === 4 && L.lastR.st.S === 5 && Math.abs(L.firstR.st.T - 1.4) < 1e-9 && Math.abs(L.lastR.st.T - 0.48) < 1e-9, 'nest: ten dolls to nest at the first stage, 32 at the last, of five sizes instead of four, and a doll that was 1.4 s on its way is down in under half a second');
sizes.length = 0; nester.seen = null; r = play('nest', campus, 60 * 120, nester, 1, 1);
ok(sizes.length >= 8 && [0, 4].every(function (o) { return sizes.slice(o, o + 4).sort().join('') === '1234'; }), 'nest: the sizes come like cards from a pack, every size once before any comes again: ' + sizes.slice(0, 8).join(' '));
s1 = fresh('nest', campus, 1); s1.lootLeft = 0; s1.cols[0] = [2]; s1.cur = { size: 3, col: 0, y: 0.999 }; games.nest.update(s1, 1 / 60, K);      /* (nothing to pick up comes by itself in these steps) */
ok(s1.lives === 2 && s1.cols[0].join() === '2' && s1.nested === 0, 'nest: a doll on a smaller one cracks: a heart is lost and the nest stays as it was');
s1.cols[1] = [4, 2]; s1.cur = { size: 1, col: 1, y: 0.999 }; games.nest.update(s1, 1 / 60, K);
ok(s1.cols[1].length === 0 && s1.closed === 1 && s1.nested === 1 && s1.score >= 20 * 9 && s1.lives === 2, 'nest: the smallest doll closes its nest, which is paid by the square of the dolls in it, and frees the column');
s1.cols[2] = [4, 3, 2]; s1.cur = { size: 1, col: 2, y: 0.999 }; games.nest.update(s1, 1 / 60, K); ok(s1.lives === 3 && s1.closed === 2, 'nest: a nest with every size in it gives a heart back');
const waits = s1.lootAt = { col: 3, kind: 2, turns: 3 }; s1.cur = { size: 4, col: 3, y: 0.999 }; const before = s1.score; games.nest.update(s1, 1 / 60, K); ok(s1.loot === 1 && s1.score >= before + 400 && s1.lootAt !== waits, 'nest: a doll that fits takes what waits on its column');
r = play('nest', campus, 60 * 200, idle, 1, MID); ok(r.over && !r.won && r.st.lives === 0, 'nest, dolls that are never steered pile up in one column and crack: failed after ' + r.s);

/* ---- BIG CATCH: the first thing the hook touches is the catch; the deeper, the bigger ---- */
const SEA = ARC.SEA, angler = function (st) {              /* reckons, for every place of the canoe and every wait, what the hook would touch first, and takes the heaviest */
  if (st.mode !== 'up' || st.casts <= 0) { st.plan = null; return; } if (!st.armed) return;
  if (!st.plan) { let best = null; for (let bx = 0.08; bx <= 0.921; bx += 0.06) for (let wait = 0.45; wait <= 2.4; wait += 0.075) { let got = null; for (let y = SEA[0]; y < SEA[1]; y += st.vd / 60) { const i = ARC.fishTouch(st, bx, y, st.t + wait + (y - SEA[0]) / st.vd); if (i >= 0) { got = st.fish[i]; break; } } const v = !got ? 0 : got.loot != null ? 40 : got.kg; if (!best || v > best.v) best = { v: v, bx: bx, at: st.t + wait }; } st.plan = best; }
  K.ptr.x = st.fx + st.plan.bx * st.fw; K.ptr.moved = true; if (st.t >= st.plan.at) { K.hits.a = true; st.plan = null; }
};
L = ladder('fish', campus, angler, 1, [120, 120, 120]);
const school = function (st, tier) { return st.fish.filter(function (f) { return f.tier === tier; }).length; };
ok(L.firstR.st.quota === 15 && L.lastR.st.quota === 210 && L.firstR.st.vd < L.lastR.st.vd && L.firstR.st.casts === 0 && L.firstR.st.kg >= 15, 'fish: six casts for 15 kg at the first stage and for 210 kg at the last, with a quicker hook');
s1 = fresh('fish', campus, 1); s3 = fresh('fish', campus, TOP);
ok(school(s1, 0) === 4 && school(s3, 0) === 9 && school(s1, 5) === 1 && school(s3, 5) === 1 && !s1.fish.some(function (f) { return f.junk; }) && s3.fish.filter(function (f) { return f.junk; }).length === 3 && s3.fish.filter(function (f) { return f.tier === 0; })[0].sp > s1.fish.filter(function (f) { return f.tier === 0; })[0].sp, 'fish: four small fish in the way at the first stage, nine faster ones and three old boots at the last, and one marlin at the bottom of both');
ok(ARC.FISH.every(function (f, i, a) { return !i || (f.kg > a[i - 1].kg && f.d > a[i - 1].d && f.len > a[i - 1].len); }), 'fish: the deeper, the bigger and the heavier');
{ const f = s1.fish[3], p = ARC.fishAt(f, 2.5), i = ARC.fishTouch(s1, p[0], p[1], 2.5), far = ARC.fishTouch(s1, p[0], SEA[0] + 0.01, 2.5); ok(i >= 0 && Math.abs(ARC.fishAt(s1.fish[i], 2.5)[0] - p[0]) < s1.fish[i].len / 2 && far === -1, 'fish: the hook touches a fish where it swims, and nothing just under the canoe');
  s1.t = 2.5; s1.mode = 'down'; s1.bx = s1.hx = p[0]; s1.hy = p[1] - 0.004; games.fish.update(s1, 1 / 60, K); const back = s1.fish[i];
  ok(s1.mode === 'reel' && s1.hold === f && back.from > s1.t + 2 && ARC.fishTouch(s1, p[0], p[1], s1.t) !== i && Math.abs(ARC.fishAt(back, back.from)[0] + back.len) < 1e-6, 'fish: what the hook touches is the catch, and another of its kind comes in from the side a little later');
  for (let k = 0; k < 120 && s1.mode === 'reel'; k++) games.fish.update(s1, 1 / 60, K); ok(s1.mode === 'up' && s1.casts === 5 && s1.kg === f.kg && s1.score === f.kg * 4 && s1.big === f.kg, 'fish: at the canoe the catch is weighed: ' + f.name + ', ' + f.kg + ' kg');
  s1.hold = { junk: true, name: 'OLD BOOT', kg: 0 }; s1.mode = 'reel'; s1.hy = SEA[0] + 0.001; games.fish.update(s1, 1 / 60, K); ok(s1.casts === 4 && s1.kg === f.kg, 'fish: an old boot costs a cast and weighs nothing');
  s1.hold = { loot: 1, name: 'LOOT', kg: 0 }; s1.mode = 'reel'; s1.hy = SEA[0] + 0.001; games.fish.update(s1, 1 / 60, K); ok(s1.loot === 1 && s1.score === f.kg * 4 + 150, 'fish: what drifts between the layers can be hooked for its points'); }
r = play('fish', campus, 60 * 200, function () { K.hits.a = true; }, 1, TOP); ok(r.over && !r.won && r.st.casts === 0 && r.st.kg < r.st.quota, 'fish, a hook dropped at once every time at the last stage brings ' + r.st.kg + ' kg of the ' + r.st.quota + ' asked for: failed');
r = play('fish', campus, 60 * 30, idle, 1, 1); ok(!r.over && r.st.casts === 6, 'fish: the sea waits for a player who does not cast');

/* ---- SUSHI RUSH: the pieces in the order of the ticket; every order is the one before with one more piece ---- */
const tickets = [], chef = function (st, n) { if (st.wait > 0) return; if (st.pos === 0 && (!tickets.length || tickets[tickets.length - 1].length !== st.seq.length)) tickets.push(st.seq.slice()); if (n % 9 === 0) K.hits['n' + (st.seq[st.pos] + 1)] = true; };
L = ladder('sushi', campus, chef, 1, [60, 90, 120]);
ok(L.firstR.st.orders === 3 && L.lastR.st.orders === 7 && L.firstR.st.nb === 4 && L.midR.st.nb === 6 && L.lastR.st.nb === 8 && L.firstR.st.seq.length === 4 && L.lastR.st.seq.length === 10 && !L.firstR.st.memo && L.lastR.st.memo && L.firstR.st.per > 1.8 * L.lastR.st.per, 'sushi: three orders of two to four pieces from four kinds at the first stage; seven orders of four to ten pieces from eight kinds at the last, with half the time for a piece and a ticket that is turned over');
ok(ARC.ING.slice(0, 4).map(function (i) { return i.n; }).join() === 'RICE,SHRIMP,TUNA,WASABI' && ARC.ING.length === 8, 'sushi: rice, shrimp, tuna and wasabi are there from the first stage');
tickets.length = 0; r = play('sushi', campus, 60 * 120, chef, 1, TOP);
ok(r.won && tickets.length === 7 && tickets.every(function (q, i) { return (!i || (q.length === tickets[i - 1].length + 1 && q.slice(0, -1).join() === tickets[i - 1].join())) && q.every(function (p, j) { return !j || p !== q[j - 1]; }); }), 'sushi: every order is the one before with one more piece on top, and no piece comes twice running: ' + tickets[0].join('') + ' ... ' + tickets[6].join(''));
s1 = fresh('sushi', campus, 1); { const due = s1.seq[0]; K.hits = {}; K.hits['n' + (due + 1)] = true; games.sushi.update(s1, 1 / 60, K); K.hits = {}; K.hits['n' + ((s1.seq[1] + 1) % 4 + 1)] = true; games.sushi.update(s1, 1 / 60, K); K.hits = {};
  ok(s1.lives === 2 && s1.pos === 0 && s1.time === s1.time0 && s1.served === 0, 'sushi: a wrong piece costs a heart, and the order starts again with its full time'); }
r = play('sushi', campus, 60 * 60, function (st, n) { if (n % 20 === 0 && st.wait <= 0) K.hits['n' + ((st.seq[st.pos] + 1) % st.nb + 1)] = true; }, 1, 1); ok(r.over && !r.won && r.st.lives === 0 && r.st.served === 0, 'sushi, wrong pieces: three hearts lost, failed after ' + r.s);
r = play('sushi', campus, 60 * 60, idle, 1, 1); ok(r.over && !r.won && r.st.lives === 0, 'sushi, nothing pressed: the orders run out of time, failed after ' + r.s);

/* ---- PENALTY PANIC: what a shot does is settled when it is struck; everything in goal can be beaten somewhere and saves somewhere ---- */
const GOAL = ARC.GOAL, seenKeep = {}, spots = function (st, each) { const gx = ARC.kickGoalX(st, st.t + 0.55); for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) { const ax = gx + (i / 12 - 0.5) * (st.gw - 0.05) - st.wx, ay = GOAL[0] + 0.03 + (GOAL[1] - GOAL[0] - 0.04) * j / 6; each(ax, ay, ARC.kickJudge(st, ax, ay, st.t)); } };
const striker = function (st, n) {
  if (st.mode !== 'aim' || !st.armed || n % 3) return; let best = null; const k = seenKeep[st.kp.n] || (seenKeep[st.kp.n] = { goal: 0, save: 0 });
  spots(st, function (ax, ay, res) { if (res.res === 'save') k.save++; if (res.res !== 'goal') return; k.goal++; let v = 100 + 60 * res.far + (res.corner ? 50 : 0); st.loots.forEach(function (l) { if (Math.abs(res.x - (res.gx + l.x * st.gw)) < 0.05 && Math.abs(res.y - (GOAL[0] + l.y * (GOAL[1] - GOAL[0]))) < 0.06) v += 500; }); if (!best || v > best.v) best = { v: v, ax: ax, ay: ay }; });
  if (!best) { if (st.clock > 1) return; best = { ax: 0.5, ay: 0.3 }; } K.ptr.x = st.fx + best.ax * st.fw; K.ptr.y = st.fy + best.ay * st.fh; K.ptr.moved = true; K.ptr.tap = true;
};
L = ladder('kick', campus, striker, 1, [120, 120, 120]);
ok(L.firstR.st.need === 2 && L.midR.st.need === 3 && L.lastR.st.need === 4 && L.firstR.st.goals === 5 && L.lastR.st.goals >= 4 && L.firstR.st.gw > L.lastR.st.gw * 1.3 && L.firstR.st.marks.length === 5, 'kick: two goals of five shots at the first stage, four at the last, into a goal a quarter narrower; a striker who reads the goal scores ' + L.firstR.st.goals + ' and ' + L.lastR.st.goals);
for (let k = 1; k <= TOP; k++) play('kick', campus, 60 * 120, striker, 1, k);
ok(ARC.KEEP.length === 6 && ARC.KEEP.every(function (q) { const s = seenKeep[q.n]; return s && s.goal > 0 && s.save > 0; }), 'kick: each of the six things that stand in goal leaves room somewhere and covers the rest: ' + ARC.KEEP.map(function (q) { const s = seenKeep[q.n] || { goal: 0, save: 0 }; return q.n.replace(/^AN? /, '') + ' ' + Math.round(100 * s.goal / Math.max(1, s.goal + s.save)) + '%'; }).join(', ') + ' open');
s1 = fresh('kick', campus, 1); { const gx = ARC.kickGoalX(s1, 0.55); let wide = ARC.kickJudge(s1, gx + s1.gw / 2 + 0.05 - s1.wx, 0.4, 0), over = ARC.kickJudge(s1, gx - s1.wx, GOAL[0] - 0.05, 0);
  ok(wide.res === 'wide' && over.res === 'over', 'kick: beside the post is wide, above the bar is over');
  s1.pigeons = [{ x0: 0.2 + (0.5 + gx - s1.wx + s1.wx) / 2, v: 0, y: (0.88 + 0.4) / 2 - 0.05 }]; ok(ARC.kickJudge(s1, gx - s1.wx, 0.4, 0).res === 'pigeon', 'kick: a pigeon in the way of the ball stops it'); }
r = play('kick', campus, 60 * 120, function (st) { if (st.mode === 'aim' && st.armed) { K.ptr.x = st.fx + 0.05 * st.fw; K.ptr.y = st.fy + 0.3 * st.fh; K.ptr.moved = true; K.ptr.tap = true; } }, 1, 1);
ok(r.over && !r.won && r.st.goals === 0 && r.st.left === 1, 'kick, every shot far wide: failed after four of them, since one shot cannot make two goals');
r = play('kick', campus, 60 * 120, idle, 1, 1); ok(r.over && !r.won && r.st.goals === 0, 'kick, a striker who never shoots loses the ball to the clock each time: failed after ' + r.s);

/* ================= the games of the three campuses (games4.js, and the kinds of the other files made for them) ================= */
/* ---- POND ANGLER: strike when the float goes under, then follow the fish; three slips and the angler is in the pond ---- */
const pondBot = function (st) { if (st.mode === 'bite' && st.bt > 0.05) K.hits.a = true; else if (st.mode === 'fight' && st.gap <= 0 && st.pt > 0.14) K.hits[st.dir < 0 ? 'left' : 'right'] = true; };
L = ladder('pond', campus, pondBot, 1, [120, 160, 240]);
ok(L.firstR.st.need === 3 && L.lastR.st.need === 8 && L.firstR.st.win > 1.5 * L.lastR.st.win && L.firstR.st.pw > 1.5 * L.lastR.st.pw && L.lastR.st.slips === 0 && K.floats.some(function (t) { return /DRY SOCKS BONUS/.test(t); }), 'pond: three fish at the first stage, eight at the last, with far less time to strike and to follow; a stage without a slip pays the dry socks bonus');
{ const adv = function (st, until, max) { K.hits = {}; K.ptr.tap = false; for (let i = 0; i < (max || 2000) && !until(st); i++) games.pond.update(st, 1 / 120, K); };
  s1 = fresh('pond', campus, 1); games.pond.update(s1, 1 / 60, K); K.hits = { a: true }; games.pond.update(s1, 1 / 60, K); K.hits = {};
  ok(s1.lives === 2 && s1.slips === 1 && s1.mode === 'rest' && s1.got === 0, 'pond: a strike before the float goes under frightens the fish and costs a foothold');
  s2 = fresh('pond', campus, 1); adv(s2, function (st) { return st.mode === 'bite'; }); const bit = s2.mode === 'bite'; adv(s2, function (st) { return st.mode !== 'bite'; });
  ok(bit && s2.lives === 2 && s2.mode === 'rest', 'pond: a bite that is not struck in time gets away, and that is a slip too');
  s3 = fresh('pond', campus, 1); adv(s3, function (st) { return st.mode === 'bite'; }); K.hits = { a: true }; games.pond.update(s3, 1 / 120, K); const perfect = s3.perfect && s3.mode === 'fight', runs = s3.pn, base = ARC.pondFish[s3.f.c].pts;
  for (let g = 0; g < 20 && s3.mode === 'fight'; g++) { adv(s3, function (st) { return st.gap <= 0; }, 60); K.hits = {}; K.hits[s3.dir < 0 ? 'left' : 'right'] = true; games.pond.update(s3, 1 / 120, K); }
  ok(perfect && s3.got === 1 && s3.lives === 3 && s3.score >= Math.round(base * 1.5) + 5 * runs, 'pond: a strike early in the bite is a perfect one, and a fish followed through its ' + runs + ' run(s) is landed for half as much again');
  const s4 = fresh('pond', campus, 1); adv(s4, function (st) { return st.mode === 'bite'; }); K.hits = { a: true }; games.pond.update(s4, 1 / 120, K); adv(s4, function (st) { return st.gap <= 0; }, 60); K.hits = {}; K.hits[s4.dir < 0 ? 'right' : 'left'] = true; games.pond.update(s4, 1 / 120, K); K.hits = {};
  ok(s4.lives === 2 && s4.got === 0 && /SNAP/.test(s4.msg), 'pond: following a run the wrong way snaps the line'); }
r = play('pond', campus, 60 * 120, idle, 1, 1); ok(r.over && !r.won && r.st.lives === 0 && r.st.got === 0 && /IN THE POND/.test(r.st.msg), 'pond, an angler who never strikes: three fish get away and he is in the pond after ' + r.s);

/* ---- DUCK POND NET: the net is thrown to where a duck will be; a goose under it costs a heart ---- */
const netter = function (st) {
  if (st.net || st.nets <= 0 || !st.armed) return; const ta = st.t + ARC.NETFLY + 1 / 60, k = st.fh / st.fw; let best = null;
  st.birds.forEach(function (b) { if (best || b.goose || !ARC.birdOn(b, ta)) return; const q = ARC.birdAt(b, ta); if (q[0] < 0.05 || q[0] > 0.95 || q[1] < 0.06 || q[1] > 0.72) return;
    if (st.birds.some(function (w) { if (!w.goose || !ARC.birdOn(w, ta)) return false; const z = ARC.birdAt(w, ta); return Math.hypot(z[0] - q[0], (z[1] - q[1]) * k) < st.R + 0.04; })) return; best = q; });
  if (best) { K.ptr.x = st.fx + best[0] * st.fw; K.ptr.y = st.fy + best[1] * st.fh; K.ptr.tap = true; K.ptr.moved = true; }
};
L = ladder('duck', campus, netter, 1, [120, 160, 240]);
ok(L.firstR.st.need === 4 && L.lastR.st.need === 12 && L.firstR.st.R > 1.4 * L.lastR.st.R && L.firstR.st.gapT > 2 * L.lastR.st.gapT && L.lastR.st.lives === 3, 'duck: four ducks at the first stage, twelve at the last, with a smaller net and birds that come twice as often; the careful thrower never nets a goose');
{ const bird = function (goose) { return { goose: goose, t0: 0, x0: 0.2, y0: 0.3, vx: 0.4, vy: 0, amp: 0, w: 1, ph: 0, gone: false }; };
  s1 = fresh('duck', campus, 1); s1.birds = [bird(false)]; const now = ARC.birdAt(s1.birds[0], 1), then = ARC.birdAt(s1.birds[0], 1 + ARC.NETFLY);
  ok(Math.abs(then[0] - now[0] - 0.4 * ARC.NETFLY) < 1e-9 && ARC.duckJudge(s1, then[0], then[1], 1).length === 1 && ARC.duckJudge(s1, now[0], now[1], 1).length === 0 && ARC.duckJudge(s1, then[0], then[1] + 0.3, 1).length === 0, 'duck: a net thrown to where the duck will be catches it; thrown at where the duck is, it comes too late');
  s2 = fresh('duck', campus, 1); games.duck.update(s2, 1 / 60, K); s2.spawn = 99; s2.birds = [bird(true)]; s2.birds[0].t0 = s2.t; const g1 = ARC.birdAt(s2.birds[0], s2.t + 1 / 60 + ARC.NETFLY);
  K.ptr.x = s2.fx + g1[0] * s2.fw; K.ptr.y = s2.fy + g1[1] * s2.fh; K.ptr.tap = true; K.ptr.moved = true; games.duck.update(s2, 1 / 60, K); K.ptr.tap = false; K.ptr.moved = false; const thrown = !!s2.net && s2.nets === 7; for (let i = 0; i < 40 && s2.net; i++) games.duck.update(s2, 1 / 60, K);
  ok(thrown && s2.lives === 2 && s2.got === 0 && /GOOSE/.test(s2.msg) && !s2.birds[0].gone, 'duck: a net over a goose costs a heart, and the goose flies on'); }
r = play('duck', campus, 60 * 120, idle, 1, 1); ok(r.over && !r.won && r.st.got === 0 && r.st.nets === 8 && r.n > 60 * 45, 'duck, nobody throws: dusk ends the stage after ' + r.s);

/* ---- THIRTY OR LESS: in time to class, never long over 30 km/h, and never into the geese ---- */
let fastest = 0;
const rider = function (st) {
  let target = 28.8; const v = st.v; fastest = Math.max(fastest, v);
  for (let i = 0; i < st.geese.length; i++) { const q = st.geese[i]; if (q.done) continue; const d = q.x - 3 - st.x; if (d < -0.5) continue; const busy = q.t0 < 0 ? (d <= 27 ? st.cross : -1) : q.t0 + st.cross - st.t;
    if (busy > 0) target = Math.min(target, d < 1.2 ? 0 : d / (busy + 0.3) * 3.6); else if (q.t0 < 0 && d < 45) target = Math.min(target, 27 / (st.cross + 0.3) * 3.6 + (d - 27) * 0.5); break; }
  K.keys.left = v > target + 0.4; K.keys.right = !K.keys.left && v < target - 0.5;
};
L = ladder('bike', campus, rider, 1, [200, 260, 320]);
ok(L.firstR.st.D === 300 && L.lastR.st.D === 600 && L.firstR.st.geese.length === 1 && L.lastR.st.geese.length === 4 && L.firstR.st.tol > 1.9 * L.lastR.st.tol && L.lastR.st.lives === 3 && fastest < 30.5 && fastest > 27, 'bike: 300 m with one flock of geese at the first stage, 600 m with four at the last and a radar with half the patience; the careful rider gets there without ever passing 30 (fastest ' + fastest.toFixed(1) + ' km/h)');
ok(L.firstR.st.geese.every(function (q) { return q.done; }) && L.firstR.st.t < L.firstR.st.limit && L.lastR.st.t < L.lastR.st.limit, 'bike: every crossing was passed after its geese, and the bell had not rung');
r = play('bike', campus, 60 * 200, function () { K.keys.right = true; }, 1, 1); ok(r.over && !r.won && r.st.lives === 0, 'bike, a rider who only pedals: flashed or honked at three times, failed after ' + r.s);
r = play('bike', campus, 60 * 200, idle, 1, 1); ok(r.over && !r.won && r.st.x < 5 && /BELL/.test(r.st.msg), 'bike, a rider who never pedals: the bell rings, failed after ' + r.s);
{ s1 = fresh('bike', campus, 1); const q = s1.geese[0]; s1.x = q.x - 12; s1.v = 26; q.t0 = 0; K.keys = {}; for (let i = 0; i < 240 && s1.lives === 3; i++) games.bike.update(s1, 1 / 60, K);
  s2 = fresh('bike', campus, 1); const q2 = s2.geese[0]; s2.x = q2.x - 3.6; s2.v = 6; q2.t0 = 0; K.keys = {}; for (let i = 0; i < 60; i++) games.bike.update(s2, 1 / 60, K); const waits = s2.lives === 3 && s2.v === 0 && Math.abs(s2.x - (q2.x - 3)) < 1e-6;
  K.keys = { right: true }; for (let i = 0; i < 60 * 12 && !q2.done; i++) games.bike.update(s2, 1 / 60, K); K.keys = {};
  ok(s1.lives === 2 && q.done && s1.v < 5 && waits && q2.done && s2.lives === 3 && s2.x > q2.x, 'bike: riding into the geese costs a heart; a rider who comes slowly waits at the crossing and rides on when they are across'); }

/* ---- CUE LAB: what a shot does is worked out when it is struck ---- */
{ const sim = function (balls, a, pw) { return ARC.poolSim(balls, a, pw, 0.075, false, null); }, onLine = [{ x: 1.2, y: 0.2, on: true }, { x: 1.85, y: 0.85, on: true }];
  const pot = sim(onLine, Math.PI / 4, 0.6), again = sim(onLine, Math.PI / 4, 0.6), miss = sim(onLine, Math.PI / 4 + 0.2, 0.6), scratch = sim([{ x: 1.5, y: 0.5, on: true }, { x: 0.4, y: 0.3, on: true }], Math.atan2(0.5, 0.5), 0.9);
  ok(pot.pots.join() === '1' && !pot.scratch && pot.first === 1 && !pot.end[1].on && pot.end[0].on && Math.hypot(pot.end[0].x - 1.85, pot.end[0].y - 0.85) < 0.2, 'pool: a ball in line with a pocket goes down, and the cue ball stops near where it struck it');
  ok(JSON.stringify(pot.end) === JSON.stringify(again.end) && miss.pots.length === 0 && miss.end[1].on && scratch.scratch && !scratch.end[0].on && scratch.pots.length === 0, 'pool: the same shot always does the same; a shot a little off leaves the ball on the table; the cue ball sent into a pocket is a scratch');
  const rest = sim([{ x: 1, y: 0.5, on: true }, { x: 1.6, y: 0.5, on: true }], 0, 0.3); ok(rest.end[0].x < rest.end[1].x && rest.end[0].x < 1.6 && rest.end[1].x > 1.6 && Math.abs(rest.end[0].y - 0.5) < 1e-6 && rest.t < 14, 'pool: struck full on, a ball runs on along the line and the cue ball stays behind it; everything comes to rest'); }
const cueist = function (st, n) {
  if (st.mode !== 'aim' || !st.armed) return; if (cueist.wait > 0) { cueist.wait--; return; } if (K.coarse && cueist.aimed) { cueist.aimed = false; K.hits.a = true; cueist.wait = 3; return; }      /* with fingers: a tap to aim, then the button */
  const cue = st.balls[0], cands = []; let best = null;
  st.balls.forEach(function (b, i) { if (!i || !b.on) return; ARC.POCK.forEach(function (P) { const dx = P[0] - b.x, dy = P[1] - b.y, d = Math.hypot(dx, dy), a = Math.atan2(b.y - dy / d * 2 * ARC.RB - cue.y, b.x - dx / d * 2 * ARC.RB - cue.x), cut = Math.abs(Math.atan2(dy, dx) - a); if (Math.min(cut, 6.283 - cut) > 1.35) return; [-0.008, 0, 0.008].forEach(function (o) { [0.5, 0.85].forEach(function (pw) { cands.push([a + o, pw]); }); }); }); });
  cands.forEach(function (c) { const q = ARC.poolSim(st.balls, c[0], c[1], st.PR, false, st.loots), val = (q.scratch ? -5 : 0) + q.pots.length * 10 + q.took.length; if (!best || val > best.val) best = { val: val, c: c }; });
  if (!best || best.val <= 0) { const b = st.balls.filter(function (q, i) { return i && q.on; })[0]; best = { c: [Math.atan2(b.y - cue.y, b.x - cue.x), 0.3] }; }
  const T = ARC.poolBox(st), d = best.c[1] * 0.9, at = ARC.poolPt(T, cue.x + Math.cos(best.c[0]) * d, cue.y + Math.sin(best.c[0]) * d); K.ptr.x = at[0]; K.ptr.y = at[1]; K.ptr.tap = true; K.ptr.moved = true; cueist.wait = 3; cueist.aimed = true;
};
L = ladder('pool', campus, cueist, 1, [120, 200, 300], [2, 2, 3], [2, 2, 2]);
ok(L.firstR.st.need === 2 && L.lastR.st.need === 6 && L.firstR.st.balls.length === 5 && L.lastR.st.balls.length === 9 && L.firstR.st.PR > L.lastR.st.PR && fresh('pool', campus, 1).shots === 6 && fresh('pool', campus, TOP).shots === 9, 'pool: two of four balls in six shots at the first stage; six of eight in nine at the last, into narrower pockets');
r = play('pool', campus, 60 * 200, function (st, n) { if (st.mode !== 'aim' || !st.armed || n % 20) return; const T = ARC.poolBox(st), c = st.balls[0], at = ARC.poolPt(T, c.x - 0.14, c.y); K.ptr.x = at[0]; K.ptr.y = at[1]; K.ptr.tap = true; K.ptr.moved = true; }, 1, 1);
ok(r.over && !r.won && (r.st.shots === 0 || r.st.lives === 0), 'pool, a player who taps the cue ball gently at the cushion: the shots run out, failed after ' + r.s);
{ /* on a narrow screen the table stands on its short side: the same table, turned a quarter, and it still fits the field with its pockets */
  const wide = { W: K.W, H: K.H, u: K.u, top: K.top, coarse: K.coarse }; Object.assign(K, { W: 390, H: 844, u: 2, top: 100, coarse: true });
  const st = fresh('pool', campus, 1), T = ARC.poolBox(st), pr = st.PR * T.s, a = ARC.poolPt(T, 0, 0), b = ARC.poolPt(T, 2, 1), mid = ARC.poolPt(T, 1.3, 0.2), back = ARC.poolAt(T, mid[0], mid[1]);
  ok(st.rot && T.rot && T.h === 2 * T.w && T.x - pr >= st.fx && T.x + T.w + pr <= st.fx + st.fw && T.y - pr >= st.fy && T.y + T.h + pr <= st.fy + st.fh, 'pool on a narrow screen: the table stands, twice as tall as wide (' + T.w + ' by ' + T.h + '), and its pockets are inside the field');
  ok(Math.abs(a[0] - (T.x + T.w)) < 1e-9 && Math.abs(a[1] - T.y) < 1e-9 && Math.abs(b[0] - T.x) < 1e-9 && Math.abs(b[1] - (T.y + T.h)) < 1e-9 && Math.abs(back[0] - 1.3) < 1e-9 && Math.abs(back[1] - 0.2) < 1e-9, 'pool on a narrow screen: a point of the table and its place on the screen go both ways');
  const cue = st.balls[0], to = ARC.poolPt(T, cue.x + 0.3, cue.y + 0.3); K.ptr = { x: to[0], y: to[1], down: false, tap: true, moved: true }; games.pool.update(st, 1 / 60, K);
  ok(Math.abs(st.ang - Math.PI / 4) < 1e-6 && st.mode === 'aim' && st.shots === 6, 'pool with fingers: a tap aims, at where the finger is on the turned table');
  K.ptr = { x: to[0], y: to[1], down: false, tap: false, moved: false }; games.pool.update(st, 1 / 60, K); K.ptr.tap = true; games.pool.update(st, 1 / 60, K);
  ok(st.mode === 'aim' && st.shots === 6 && Math.abs(st.ang - Math.PI / 4) < 1e-6, 'pool with fingers: a second tap on the same spot still only aims');
  const off = ARC.poolPt(T, cue.x, 1.6); K.ptr = { x: off[0], y: off[1], down: false, tap: true, moved: true }; games.pool.update(st, 1 / 60, K);
  ok(Math.abs(st.ang - Math.PI / 4) < 1e-6, 'pool with fingers: a tap beside the table (on the button, say) does not turn the cue');
  K.ptr = { x: off[0], y: off[1], down: false, tap: false, moved: false }; K.hits = { a: true }; games.pool.update(st, 1 / 60, K); K.hits = {};
  ok(st.mode === 'roll' && st.shots === 5, 'pool with fingers: the round button shoots');
  cueist.wait = 0; cueist.aimed = false; const rn = play('pool', campus, 60 * 200, cueist, 1, 1); ok(rn.won, 'pool on a narrow screen: the program clears the first stage on the standing table, ' + rn.st.potted + ' down');
  Object.assign(K, wide);
}

/* ---- PROBABILITY POKER: the hands, what a sensible player keeps, and a target that the cards of the stage can reach ---- */
{ const C = function (t) { return t.split(' ').map(function (c) { return '23456789TJQKA'.indexOf(c[0]) * 4 + 'shdc'.indexOf(c[1]); }); }, R = function (t) { return ARC.pokerRank(C(t)); }, Hd = function (t) { return ARC.pokerHold(C(t)).map(function (h) { return h ? 1 : 0; }).join(''); };
  ok(R('Ts Js Qs Ks As') === 0 && R('5h 6h 7h 8h 9h') === 1 && R('9s 9h 9d 9c 2s') === 2 && R('9s 9h 9d 2c 2s') === 3 && R('2h 9h Kh 5h 7h') === 4 && R('5s 6h 7d 8c 9s') === 5 && R('As 2h 3d 4c 5s') === 5 && R('Qs Kh As 2d 3c') === 9 && R('9s 9h 9d Kc 2s') === 6 && R('9s 9h Kd Kc 2s') === 7 && R('9s 9h Qd Kc 2s') === 8 && R('2s 7h 9d Jc Ks') === 9,
    'poker: every hand is known for what it is, the wheel is a straight and a queen, king, ace, two, three is not');
  ok(ARC.PAY.length === 10 && ARC.PAY.every(function (p, i) { return i === 9 ? p[1] === 0 : p[1] > ARC.PAY[i + 1][1]; }), 'poker: a better hand always wins more');
  ok(Hd('9s 9h Qd Kc 2s') === '11000' && Hd('9s 9h 9d Kc 2s') === '11100' && Hd('9s 9h Kd Kc 2s') === '11110' && Hd('2h 9h Kh 5h 7s') === '11110' && Hd('5s 6h 7d 8c Ks') === '11110' && Hd('2s 7h 9d Jc Ks') === '00011' && Hd('2s 4h 6d 8c 9s') === '00001' && Hd('5s 6h 7d 8c 9s') === '11111',
    'poker: a sensible player keeps what is paired, four to a flush or to a straight open at both ends, a made hand as it is, and otherwise the high cards');
  const deck = [0, 5, 10, 15, 20, 25, 30, 35]; ok(ARC.pokerPlay(deck, [1, 0, 1, 0, 0]).join() === '0,25,10,30,35', 'poker: the cards not kept are replaced from the top of the pack, left to right'); }
const sharp = function (st) { if (st.phase !== 'pick' || !st.armed) return; const want = ARC.pokerHold(st.cards); for (let i = 0; i < 5; i++) if (!!st.hold[i] !== !!want[i]) { K.hits['n' + (i + 1)] = true; return; } K.hits.a = true; };
L = ladder('poker', campus, sharp, 1, [120, 120, 120]);
ok([L.firstR, L.midR, L.lastR].every(function (q) { return q.st.need >= 20 && q.st.need <= q.st.bot && q.st.bot <= q.st.best && q.st.total === q.st.bot && q.st.hand === q.st.H; }) && L.firstR.st.H === 5 && L.lastR.st.H === 6 && L.lastR.st.need === L.lastR.st.bot && L.firstR.st.need < 0.6 * L.firstR.st.bot && L.firstR.st.clock0 > 2 * L.lastR.st.clock0,
  'poker: what a stage asks for is a share of what the sensible player wins with its cards (' + L.firstR.st.need + ' of ' + L.firstR.st.bot + ' at the first stage), and all of it at the last (' + L.lastR.st.need + '), with less than half the time for a hand');
r = play('poker', campus, 60 * 120, function (st) { if (st.phase !== 'pick' || !st.armed) return; let worst = 0, low = 1e9; for (let m = 0; m < 32; m++) { const pay = ARC.PAY[ARC.pokerRank(ARC.pokerPlay(st.deck, [m & 1, m & 2, m & 4, m & 8, m & 16]))][1]; if (pay < low) { low = pay; worst = m; } }
  for (let i = 0; i < 5; i++) if (!!st.hold[i] !== !!(worst & (1 << i))) { K.hits['n' + (i + 1)] = true; return; } K.hits.a = true; }, 1, 1);
ok(r.over && !r.won && r.st.total < r.st.need, 'poker, a player who throws the good cards away: ' + r.st.total + ' won where ' + r.st.need + ' were asked, failed');
{ s1 = fresh('poker', campus, TOP); const t0 = s1.clock0; K.hits = {}; K.ptr.tap = false; for (let i = 0; i < Math.ceil(t0 * 60) + 5 && s1.phase === 'pick'; i++) games.poker.update(s1, 1 / 60, K); ok(s1.phase === 'show' && s1.hand === 0, 'poker: a hand that is not played in time (' + t0.toFixed(0) + ' s at the last stage) is drawn as it stands'); }

/* ---- MAPLE HEIST: a board game; the sap goes home past the rangers, and every board can be finished ---- */
const MW8 = ARC.MAPLE[0], MH6 = ARC.MAPLE[1];
const hiker = function (st, n) { if (st.phase !== 'move' || !st.armed || n % 3) return; const b = ARC.maplePlan(st, false); if (!b || !b.path.length) { K.hits.a = true; return; } const nx = b.path[0], dx = nx % MW8 - st.pos[0], dy = ((nx / MW8) | 0) - st.pos[1]; K.hits[dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'] = true; };
L = ladder('maple', campus, hiker, 1, [240, 360, 480]);
ok(L.firstR.st.need === 4 && L.lastR.st.need === 8 && L.firstR.st.rangers.length === 1 && L.lastR.st.rangers.length === 2 && L.firstR.st.rs === 2 && L.lastR.st.rs === 3 && [L.firstR, L.midR, L.lastR].every(function (q) { return q.st.par < 99 && q.st.par <= q.st.T && q.st.turn <= q.st.T && q.st.lives === 3 && q.st.made === q.st.items; }) && L.firstR.st.T / L.firstR.st.par > L.lastR.st.T / L.lastR.st.par,
  'maple: four buckets past one ranger at the first stage, eight past two quicker ones at the last; every board was tried by a careful player before it was laid (' + L.firstR.st.par + ' turns of ' + L.firstR.st.T + ' allowed, then ' + L.lastR.st.par + ' of ' + L.lastR.st.T + ')');
{ const bare = function (carry, pos, ranger) { const st = fresh('maple', campus, 1); games.maple.update(st, 1 / 60, K); Object.assign(st, { phase: 'move', steps: 3, pos: pos, carry: carry, tree: {}, bush: {}, loots: [], rangers: [{ loop: [ranger], i: 0 }] }); return st; }, go = function (st, key) { K.hits = {}; K.hits[key] = true; games.maple.update(st, 1 / 60, K); K.hits = {}; };
  s1 = bare(0, [3, 3], [7, 0]); s1.tree[3 * MW8 + 4] = { wait: 0 }; s1.tree[3 * MW8 + 5] = { wait: 0 }; s1.tree[3 * MW8 + 6] = { wait: 0 }; go(s1, 'right'); const one = s1.carry === 1 && s1.tree[3 * MW8 + 4].wait === s1.regrow && s1.steps === 2; go(s1, 'right'); go(s1, 'right');
  ok(one && s1.carry === 2 && s1.tree[3 * MW8 + 6].wait === 0 && s1.pos.join() === '6,3' && s1.phase === 'rangers', 'maple: stepping on a maple that runs takes a bucket of sap, two can be carried, and the turn is over when the moves are used up');
  s2 = bare(1, [2, 2], [4, 2]); go(s2, 'right'); s3 = bare(0, [2, 2], [4, 2]); go(s3, 'right'); const s4 = bare(1, [2, 2], [4, 2]); s4.bush[2 * MW8 + 3] = 1; go(s4, 'right');
  ok(s2.lives === 2 && s2.carry === 0 && s2.pos.join() === '0,' + (MH6 - 1) && s2.phase === 'rangers' && s3.lives === 3 && s3.pos.join() === '3,2' && s4.lives === 3 && s4.carry === 1 && s4.pos.join() === '3,2' && ARC.mapleSeen(s4, 3, 1, false) === false && ARC.mapleSeen(s4, 4, 1, false) === true,
    'maple: next to a ranger a player with sap is caught, loses it and a heart, and is sent back to the shack; with empty hands he is only a hiker, and in a bush nobody sees him');
  const s5 = bare(2, [1, MH6 - 1], [7, 0]); s5.got = 0; s5.made = 0; go(s5, 'left'); ok(s5.got === 2 && s5.carry === 0 && s5.made === 1 && s5.score >= 50 + 140 && !s5.cleared, 'maple: at the shack the sap is boiled, and two buckets become the first thing on the list');
  const s6 = bare(2, [1, MH6 - 1], [7, 0]); s6.got = 2; s6.made = 1; go(s6, 'left'); ok(s6.cleared && s6.got === 4 && s6.made === 2, 'maple: when all the sap asked for is home, the stage is cleared'); }
r = play('maple', campus, 60 * 400, function (st) { if (st.phase === 'move' && st.armed) K.hits.a = true; }, 1, 1); ok(r.over && !r.won && r.st.got === 0 && r.st.turn === r.st.T + 1, 'maple, a player who never leaves the shack: the night runs out after ' + r.st.T + ' turns, failed');

/* ---- the kinds made for the campuses from games that were there: two-digit sums and products, ramen, and the two map games at a place of their own ---- */
L = ladder('plus', campus, reckoner, 1, [80, 110, 150]); const LT = ladder('times', campus, reckoner, 1, [120, 170, 230]);
{ let n = 0, fine2 = 0, carry0 = 0, three = 0, n2 = 0, fineT = 0, big = 0;
  [1, 3, MID, 12, TOP].forEach(function (k) {
    let st = fresh('plus', campus, k); for (let i = 0; i < 40 && !st.cleared; i++) { const q = st.q, m = /^(\d\d) \+ (\d\d)(?: \+ (\d\d))? =$/.exec(q.text); n++; if (m && +m[1] + +m[2] + (m[3] ? +m[3] : 0) === q.ans && new Set(q.opts).size === 3 && q.opts.indexOf(q.ans) >= 0) fine2++; if (m && k <= 3 && (+m[1] % 10) + (+m[2] % 10) > 9) carry0++; if (m && m[3]) three++; K.hits = {}; K.hits['n' + (q.opts.indexOf(q.ans) + 1)] = true; games.plus.update(st, 0.001, K); K.hits = {}; }
    st = fresh('times', campus, k); for (let i = 0; i < 40 && !st.cleared; i++) { const q = st.q, m = /^(\d\d) × (\d\d) =$/.exec(q.text); n2++; if (m && +m[1] * +m[2] === q.ans && +m[1] >= 11 && +m[2] >= 11 && new Set(q.opts).size === 3 && q.opts.indexOf(q.ans) >= 0) fineT++; if (m && +m[1] > 19) big++; K.hits = {}; K.hits['n' + (q.opts.indexOf(q.ans) + 1)] = true; games.times.update(st, 0.001, K); K.hits = {}; }
  });
  ok(n > 30 && fine2 === n && carry0 === 0 && three > 0, 'plus: ' + fine2 + ' of ' + n + ' sums are of two-digit numbers and right; nothing is carried on the lowest stages, and near the top a third number joins (' + three + ')');
  ok(n2 > 25 && fineT === n2 && big > 0 && LT.firstR.st.need === 5 && LT.lastR.st.need === 11 && LT.firstR.st.fall > 1.9 * LT.lastR.st.fall && LT.firstR.st.fall > L.firstR.st.fall, 'times: ' + fineT + ' of ' + n2 + ' products are of two-digit numbers and right, from the teens upwards; a product gets more time than a sum'); }
ok(games.plus.title !== games.times.title && games.plus.icon !== games.times.icon && games.plus.update === games.form.update && fresh('form', campus, 1).mode == null, 'plus and times are the game of sums with one kind of sum each; the game of sums itself is as it was');
L = ladder('ramen', campus, chef, 1, [60, 90, 120]);
ok(ARC.RAMEN.slice(0, 4).map(function (i) { return i.n; }).join() === 'NOODLE,CHASHU,SPROUT,EGG' && ARC.RAMEN.length === 8 && L.firstR.st.M.bowl === true && L.firstR.st.M.ing === ARC.RAMEN && fresh('sushi', campus, 1).M.ing === ARC.ING && games.ramen.update === games.sushi.update && L.lastR.st.orders === 7, 'ramen: the sushi game in a ramen shop: noodles, chashu, sprouts and egg from the first stage, eight toppings at the last, into a bowl');
L = ladder('orbit', campus, inv, 1, [150, 240, 300], [3, 3, 3], [3, 1, 0]); const LQ = ladder('quad', campus, solver, 1, [60, 60, 60]);
ok(games.orbit.free && games.quad.free && !games.invaders.free && !games.sudoku.free && games.orbit.icon !== games.invaders.icon && games.quad.icon !== games.sudoku.icon && games.orbit.update === games.invaders.update && games.quad.update === games.sudoku.update && L.firstR.st.body === null && games.orbit.frame({ lon: 127.36, lat: 36.37, h: 30 }, K).heading === 0 && LQ.lastR.st.left === 0,
  'orbit and quad: the invaders and the sudoku at a place of the list that has no wide landmark or street grid: a building of pixels as the paddle, the board square to the north');

/* ================= the universities (campus.js): a Sudoku at each, the hard one at the top of a world ranking, and symbols as landmarks ================= */
{ const crest = {}; G.ARC_CREST.forEach(function (r) { crest[r.split('|')[0]] = 1; });
  const SUD = UNI.filter(function (p) { return /^quad/.test(p.g); }), HARD = SUD.filter(function (p) { return p.g === 'quadx'; }), PLAIN = SUD.filter(function (p) { return p.g === 'quad'; }), CR = UNI.filter(function (p) { return crest[p.id]; }), SEC = UNI.filter(function (p) { return !/^quad/.test(p.g) && !crest[p.id]; }), nameOf = function (p) { return p.name; };
  let nearest = 1e9; for (let i = 0; i < SUD.length; i++) for (let j = i + 1; j < SUD.length; j++) nearest = Math.min(nearest, 1000 * G.arcKm(SUD[i].lon, SUD[i].lat, SUD[j].lon, SUD[j].lat));
  ok(SUD.length === 99 && HARD.length === 27 && PLAIN.length === 72 && HARD.every(function (p) { return p.n === 20; }) && PLAIN.every(function (p) { return p.n == null; }) && OWN.filter(function (p) { return /KAIST/.test(p.name) && p.g === 'quadx' && p.n === 20; }).length === 1 && nearest > 300,
    'universities: a Sudoku at each of 99, and KAIST has its own at its library; 27 of the 99 and KAIST have the hard board with 20 stages; no two boards closer than ' + Math.round(nearest) + ' m');
  ok(SUD.every(function (p) { return /^u-[a-z]{2}-[a-z0-9-]+$/.test(p.id) && /[\uac00-\ud7a3]/.test(p.aka) && /수도쿠/.test(p.aka) && /sudoku/.test(p.aka) && games[p.g].free; }) && new Set(SUD.map(nameOf)).size === 99, 'universities: each with an id, a name of its own and words in Korean and in English to find it by');
  /* the one hard board that is at no university: the headquarters of the Asian Development Bank (in the live page since 25 December 2026). The box is that of the compound as OpenStreetMap draws it (way 27261460, read in December 2026) */
  { const adb = ARC.places.filter(function (p) { return p.id === 'x-ph-adb-headquarters'; })[0], t = adb && G.arcPrizeOf(adb.id), box = [121.05665, 14.58699, 121.05966, 14.58928], others = ARC.places.filter(function (p) { return p !== adb; });
    let near = 1e9, who = ''; others.forEach(function (p) { const d = G.arcKm(adb.lon, adb.lat, p.lon, p.lat); if (d < near) { near = d; who = p.name; } });
    const st = adb && fresh('quadx', { name: adb.name, lon: adb.lon, lat: adb.lat, h: 30, pid: adb.id }, 1);
    ok(adb && adb.g === 'quadx' && adb.n === 20 && G.arcStages(adb.id) >= 10 && games[adb.g].free && adb.lon > box[0] && adb.lon < box[2] && adb.lat > box[1] && adb.lat < box[3] && near > 5 && /[\uac00-\ud7a3]/.test(adb.aka) && /아시아개발은행/.test(adb.aka) && /\badb\b/.test(adb.aka) && /수도쿠/.test(adb.aka) && /sudoku/.test(adb.aka) && G.arcPlain(adb.name.toUpperCase())
      && st && st.hard && !games.quadx.over(st) && t && /^calc\.gardener\.12\.3\.b$/.test(t.spec) && t.name === 'GARDENING CALCULATOR, MANDALUYONG' && !/ADB|BANK|ASIAN/.test(t.name) && G.arcTag(adb.id) === 'sesuarcade_x_ph_adb_headquarters',
      'the hard Sudoku of 20 stages inside the compound of the Asian Development Bank in Mandaluyong, ' + Math.round(near) + ' km from the nearest other place (' + who + '); its trophy is a calculator with a watering can, named for the city and not for the bank'); }
  const hardNames = HARD.map(nameOf); ok(['MIT', 'Harvard University', 'Stanford University', 'University of Oxford', 'University of Cambridge', 'ETH Zurich', 'National University of Singapore', 'Tsinghua University', 'UNSW Sydney', 'Seoul National University', 'Yonsei University', 'Korea University'].every(function (n) { return hardNames.indexOf(n) >= 0; }) && ['University of Tokyo', 'Princeton University', 'University of Seoul', 'POSTECH'].every(function (n) { return hardNames.indexOf(n) < 0 && PLAIN.map(nameOf).indexOf(n) >= 0; }),
    'universities: the hard board is where the ranking puts a university among its first 25, at the three the owner named besides, and nowhere else');
  ok(Object.keys(G.ARC_SYM).length >= 8 && Object.keys(G.ARC_SYM).every(function (k) { const S = G.ARC_SYM[k]; return S.rows.length >= 6 && S.rows.every(function (r) { return r.length === 24 && r.split('').every(function (ch) { return ch === '.' || S.pal[ch]; }); }) && S.deck >= 0 && S.deck < S.rows.length - 2; }),
    'symbols: ' + Object.keys(G.ARC_SYM).join(', ') + ': each drawn 24 squares wide, in the colours it names, with rows under its deck');
  ok(CR.length === G.ARC_CREST.length && CR.length >= 10 && SEC.length === 93 && CR.every(function (p) { const S = G.ARC_SYM[p.sym]; return S && (p.g === 'wall' ? S.deck <= 2 : p.g === 'orbit') && /[\uac00-\ud7a3]/.test(p.aka) && /[a-z]/.test(p.aka) && SUD.some(function (q) { return 1000 * G.arcKm(p.lon, p.lat, q.lon, q.lat) < 900; }); }) && OWN.filter(function (p) { return p.sym; }).map(function (p) { return p.id + ':' + p.sym; }).join() === 'x-kr-kaist-satellite-center:goose',
    'symbols: ' + CR.length + ' games at universities whose landmark is a symbol (a flat one for the brick game, any for the shooting game), each on the grounds of its university; the shooting game of KAIST has a goose');
  /* the brick game with a symbol: no building of the map is lifted, the roof is flat, and a program clears it as it clears the other */
  const tigerV = { name: 'A campus with a tiger', lon: 127.0336, lat: 37.5897, h: 30, sym: 'tiger' }, hawkV = { name: 'A campus with a hawk', lon: 127.0541, lat: 37.5831, h: 30, sym: 'hawk' };
  L = ladder('wall', tigerV, brk, 1, [240, 420, 600], [1, 3, 3], [1, 1, 0]);
  const w1 = fresh('wall', tigerV, 1), o1 = fresh('orbit', hawkV, 1), o0 = fresh('orbit', campus, 1); games.wall.update(w1, 1 / 60, K); games.orbit.update(o1, 1 / 60, K); games.orbit.update(o0, 1 / 60, K);
  ok(games.wall.free && games.wall.icon !== games.breaker.icon && games.wall.update === games.breaker.update && w1.sym === G.ARC_SYM.tiger && w1.body === null && w1.top === 0 && w1.symDeck === 2 && w1.symSc >= 2 && Math.abs(w1.symSc * 24 - 2 * w1.hw) <= w1.symSc * 12 && L.firstR.won,
    'wall: the brick game at a place of the list, here with a tiger for the landmark: drawn ' + w1.symSc * 24 + ' px wide over a line of ' + Math.round(2 * w1.hw) + ' px, nothing standing up from the line');
  ok(o1.sym === G.ARC_SYM.hawk && o1.top === o1.symSc * 10 && o0.sym === null && o0.top === 0, 'orbit with a symbol: the hawk stands ' + o1.top + ' px above the line on its column; without one nothing changes');
  K.keys = { a: true }; o1.cool = 0; o1.shots.length = 0; games.orbit.update(o1, 1 / 600, K); o0.cool = 0; o0.shots.length = 0; games.orbit.update(o0, 1 / 600, K); K.keys = {};
  ok(o1.shots.length === 1 && o0.shots.length === 1 && Math.abs((o0.by - o0.shots[0].y) - (o1.by - o1.shots[0].y) + o1.top) < 3, 'orbit with a symbol: the shot leaves from the top of the symbol');
  const hitAt = function (st, dy) { st.bombs.length = 0; st.safe = 0; st.lives = 3; st.bombs.push({ x: st.bx + st.px, y: st.by - dy, z: 0 }); games.orbit.update(st, 1 / 6000, K); return st.lives; };
  ok(hitAt(o1, o1.top - 2) === 2 && hitAt(o0, o1.top - 2) === 3 && hitAt(o0, 0) === 2, 'orbit with a symbol: what falls on the middle hits the symbol at its top, not only at the line');
  /* the hard board */
  const LX = ladder('quadx', campus, solver, 1, [240, 240, 240]), x1 = fresh('quadx', campus, 1), x8 = fresh('quadx', campus, MID), x15 = fresh('quadx', campus, TOP), q15 = fresh('quad', campus, TOP), one = function (st) { return ARC.sudokuCount(Int8Array.from(st.g.map(function (d, i) { return st.fixed[i] ? d : 0; })), 2) === 1; };
  ok(games.quadx.free && games.quadx.hard && games.quadx.icon !== games.quad.icon && games.quadx.title !== games.quad.title && games.quadx.update === games.sudoku.update && x1.hard && !q15.hard && x1.n0 >= 26 && x1.n0 > q15.n0 - 8 && x15.n0 >= 50 && x15.n0 > x8.n0 && x8.n0 > x1.n0 && x1.lives === 4 && x15.lives === 3 && one(x1) && one(x8) && one(x15) && LX.lastR.st.left === 0,
    'quadx: the hard Sudoku: ' + x1.n0 + ' empty squares at the first stage, ' + x8.n0 + ' in the middle and ' + x15.n0 + ' at the last (the plain board ends with ' + q15.n0 + '), four hearts and then three, one answer each');
  const sA = fresh('quadx', campus, 3), sB = fresh('quad', campus, 3), fill = function (st, secs) { st.time = secs; st.gold = {}; for (let i = 0; i < 81 && !st.won; i++) if (!st.g[i]) { st.cur = i; K.hits = {}; K.hits['n' + st.sol[i]] = true; games.sudoku.update(st, 0, K); } K.hits = {}; return st.score; };
  const pA = fill(sA, 600), pB = fill(sB, 600), nA = sA.n0, nB = sB.n0; ok(pA === nA * 30 + Math.max(0, nA * 45 - 900) + sA.lives * 60 && pB === nB * 30 + Math.max(0, nB * 45 - 1800) + sB.lives * 60 && pA > pB, 'quadx: the bonus for time runs out half as fast as on the plain board (' + pA + ' points against ' + pB + ' after ten minutes)');
  /* the rows of the menu */
  const m = G.arcMenu(ARC.places, {}, 127.0, 37.55, 24), begun = {}; begun['x-au-sydney-opera-house'] = true; begun['u-us-mit'] = true; const m2 = G.arcMenu(ARC.places, begun, 127.0, 37.55, 24);
  ok(m.rows.length === 24 && m.more === ARC.places.length - 24 && m.rows.every(function (r, i) { return !i || r.km >= m.rows[i - 1].km; }) && m.rows[0].km < 5 && m.rows[23].km < 400 && m2.rows[0].mine && m2.rows[1].mine && !m2.rows[2].mine && m2.rows.slice(0, 2).map(function (r) { return r.p.id; }).sort().join() === 'u-us-mit,x-au-sydney-opera-house' && m2.rows[2].p === m.rows[0].p && G.arcMenu(ARC.places.slice(0, 5), {}, 0, 0, 24).more === 0,
    'menu: of ' + ARC.places.length + ' places it shows the ones begun and then the nearest, 24 rows, and counts the rest (' + m.more + ')'); }

/* ================= the sights (sights.js): fifty places outside the capitals that many people travel to see ================= */
{ const kinds = {}, looks = {}; SIGHT.forEach(function (p) { kinds[p.g] = (kinds[p.g] || 0) + 1; if (p.skin) looks[p.g + ':' + p.skin] = (looks[p.g + ':' + p.skin] || 0) + 1; });
  const said = Object.keys(kinds).sort().map(function (k) { return k + ' ' + kinds[k]; }).join(', ');
  ok(G.arcSights().length === 50 && G.ARC_SIGHTS.length === 50 && said === 'arch 9, bike 1, climb 8, fish 4, grid 3, hop 7, metro 7, orbit 1, pond 2, pool 1, ramen 1, rhythm 4, stack 2', 'sights: 50 places with the games the list gives them: ' + said);
  ok(SIGHT.every(function (p) { return /^s-[a-z]{2}-[a-z0-9-]+$/.test(p.id) && games[p.g].free && p.n == null && /[\uac00-\ud7a3]/.test(p.aka) && /[a-z]/.test(p.aka) && (p.g === 'wall' || p.g === 'orbit' ? !!G.ARC_SYM[p.sym] : !p.sym) && (!p.skin || (ARC.skins[p.g] || []).indexOf(p.skin) >= 0) && (p.skin || !ARC.skins[p.g]); }) && new Set(SIGHT.map(function (p) { return p.name; })).size === 50,
    'sights: each has an id that begins with its country, a name of its own, words in Korean and in English to be found by, a game that needs nothing from the map and a look that its game has');
  ok(looks['hop:ice'] === 4 && looks['hop:columns'] === 1 && looks['metro:boat'] === 4 && looks['metro:cable'] === 2, 'sights: four looks were made for them: floes of ice at four places, columns of basalt at one, a boat at four and a cable car at two');
  ok(['hop', 'metro'].every(function (g) { const h = games[g].hows; return h && Object.keys(h).every(function (k) { return ARC.skins[g].indexOf(k) >= 0 && G.arcPlain(h[k]) && h[k].length <= games[g].how.length + 4; }); }) && /BOAT/.test(games.metro.hows.boat) && /CABLE CAR/.test(games.metro.hows.cable) && /ICE/.test(games.hop.hows.ice) && /WAVES/.test(games.hop.hows.columns),
    'sights: each of the four looks says in its own words what is steered or minded (a boat, a cable car, ice, waves), in a line no longer than the game\'s own');
  let started = 0; SIGHT.forEach(function (p) { const v = { name: p.name, lon: p.lon, lat: p.lat, h: 30, pid: p.id, skin: p.skin, sym: p.sym }, st = fresh(p.g, v, 1, 1); if (st && !games[p.g].over(st)) started++; games[p.g].draw(st, K); if (games[p.g].end) games[p.g].end(st, K); });
  ok(started === 50, 'sights: a first stage starts and draws at each of the 50 (' + started + ')');
  let near = 1e9, who = ''; SIGHT.forEach(function (p) { ARC.places.forEach(function (q) { if (q === p) return; const d = G.arcKm(p.lon, p.lat, q.lon, q.lat); if (d < near) { near = d; who = p.name + ' and ' + q.name; } }); });
  ok(near > 0.5 && !SIGHT.some(function (p) { return CAP.some(function (q) { return q.name === p.name; }); }), 'sights: none is a landmark of the capitals\' list a second time; the nearest other place of the list is ' + Math.round(near * 1000) + ' m away (' + who + ')');
  const tro = SIGHT.map(function (p) { return G.arcPrizeOf(p.id); }), NEW = ['tangerine', 'sprout', 'balloon', 'peak', 'icecube', 'hexagon', 'nessie', 'windmill', 'cat', 'iceberg', 'boulder', 'rainbow', 'baobab', 'table', 'alarm', 'cablecar', 'coati', 'tortoise', 'kiwi', 'penguin'];
  ok(tro.every(function (t) { return t && /\.b$/.test(t.spec) && t.name.length <= 56 && G.arcPlain(t.name); }) && NEW.length === 20 && NEW.every(function (b) { return G.ARC_PZ_BODY[b] && tro.some(function (t) { return t.spec.split('.')[0] === b; }); }),
    'sights: each has a trophy on a bronze plinth, with a name the font can write; the twenty bodies drawn for them (' + NEW.join(', ') + ') are all in use');
  ok(SIGHT.every(function (p) { const n = G.arcStages(p.id); return n >= 10 && n <= 20 && G.arcTag(p.id) === 'sesuarcade_' + p.id.replace(/-/g, '_') && G.arcPlain(p.name.toUpperCase()); }), 'sights: a ladder of 10 to 20 stages at each, a tag of its own for a shared card, and a name the font can write');
}
/* ================= the long list (world.js): a landmark in each of 150 capitals, and a second game at each university ================= */
{ const crest = {}; G.ARC_CREST.forEach(function (r) { crest[r.split('|')[0]] = 1; });
  const SUD = UNI.filter(function (p) { return /^quad/.test(p.g); }), SEC = UNI.filter(function (p) { return !/^quad/.test(p.g) && !crest[p.id]; }), kinds = {}, lib = ARC.places.filter(function (p) { return p.id === 'x-kr-kaist-library'; })[0], LONG = CAP.concat(SEC);
  CAP.forEach(function (p) { kinds[p.g] = (kinds[p.g] || 0) + 1; }); const said = Object.keys(kinds).sort().map(function (k) { return k + ' ' + kinds[k]; }).join(', ');
  ok(G.arcWorld().length === 243 && G.ARC_WORLD.length === 243 && said === 'arch 8, climb 19, grid 3, hop 17, metro 11, orbit 7, quad 4, rally 14, rhythm 14, stack 29, strip 12, wall 12', 'capitals: 150 landmarks with the games the list gives them: ' + said);
  ok(LONG.every(function (p) { return games[p.g].free && /[\uac00-\ud7a3]/.test(p.aka) && /[a-z]/.test(p.aka) && (p.g === 'wall' || p.g === 'orbit' ? !!G.ARC_SYM[p.sym] && (p.g !== 'wall' || G.ARC_SYM[p.sym].deck <= 5) : !p.sym) && (!p.skin || (ARC.skins[p.g] || []).indexOf(p.skin) >= 0) && (p.skin || !ARC.skins[p.g]); }),
    'the long list: each game needs nothing from the map, has words in Korean and in English to be found by, and names a look that its game has (a symbol for a landmark game)');
  let started = 0; LONG.forEach(function (p) { const v = p.len ? { name: p.name, lon: p.lon, lat: p.lat, h: 0, len: Math.max(1500, Math.min(4200, p.len)), brg: p.brg, pid: p.id } : { name: p.name, lon: p.lon, lat: p.lat, h: 30, pid: p.id, skin: p.skin, sym: p.sym }, st = fresh(p.g, v, 1, p.len ? 0.05 : 1); if (st && !games[p.g].over(st)) started++; games[p.g].draw(st, K); if (games[p.g].end) games[p.g].end(st, K); });
  ok(started === 243, 'the long list: a first stage starts and draws at each of its 243 places (' + started + ')');
  ok(SEC.length === 93 && SEC.every(function (p) { const s = p.name === 'KAIST' ? lib : SUD.filter(function (q) { return q.name === p.name; })[0]; if (!s) return false; const d = 1000 * G.arcKm(p.lon, p.lat, s.lon, s.lat); return p.g === 'strip' ? d < 4000 : d >= 80 && d <= 400; })
    && ['UC Berkeley', 'UCL', 'University of Waterloo', 'National University of Singapore', 'ENS - PSL', 'University of Barcelona', 'University of Hong Kong'].every(function (n) { return !SEC.some(function (p) { return p.name === n; }) && SUD.some(function (p) { return p.name === n; }); }),
    'second games: 93 universities have one beside their Sudoku, 80 to 400 m from it (Purdue\'s is its airport); six have the Sudoku as the list\'s own game, and the University of Hong Kong the game of its main building');
  const ST = ARC.places.filter(function (p) { return p.g === 'strip'; }); ok(ST.length === 13 && ST.every(function (p) { return p.len >= 1400 && p.len <= 4500 && p.brg >= 0 && p.brg < 360 && p.range === 0.002; }), 'runways: thirteen of the list, each with a length and a bearing: ' + ST.map(function (p) { return p.len; }).join(' '));
  let closest = 1e9, same = 1e9, a1 = '', a2 = ''; const Ls = ARC.places;
  for (let i = 0; i < Ls.length; i++) for (let j = i + 1; j < Ls.length; j++) { if (Math.abs(Ls[i].lat - Ls[j].lat) > 0.05) continue; const d = 1000 * G.arcKm(Ls[i].lon, Ls[i].lat, Ls[j].lon, Ls[j].lat); if (d < closest) { closest = d; a1 = Ls[i].id + ' and ' + Ls[j].id; } if (games[Ls[i].g].icon === games[Ls[j].g].icon && d < same) { same = d; a2 = Ls[i].id + ' and ' + Ls[j].id; } }
  ok(closest >= 60 && same >= 250, 'the list: no two places stand closer than ' + Math.round(closest) + ' m (' + a1 + '), and no two with the same coin closer than ' + Math.round(same) + ' m (' + a2 + ')');
  /* what the map finds at a runway or a landmark that the list has as a game of its own is not offered a second time */
  const near0 = function (v) { return function (lon, lat) { return Math.hypot((((lon - v.lon) % 360 + 540) % 360 - 180) * Math.cos(v.lat * Math.PI / 180), lat - v.lat) * 111195; }; }, wat = ST[0], inc = ARC.places.filter(function (p) { return p.id === 'x-kr-incheon-international-airp'; })[0];
  const way = function (p, len, brg) { const b = brg * Math.PI / 180, a = G.arcLL(p.lon, p.lat, -Math.sin(b) * len / 2, -Math.cos(b) * len / 2), c = G.arcLL(p.lon, p.lat, Math.sin(b) * len / 2, Math.cos(b) * len / 2); return [a[0], a[1], c[0], c[1]]; };
  const labels = globe.labelsAt, marks = globe.landmarks; let v = { lon: wat.lon, lat: wat.lat, range: 0.002 };
  globe.labelsAt = function (z) { return z === 11 ? { runways: [way(wat, 3000, 315)], place: [] } : null; }; let got = ARC.venues(globe, v, near0(v), null);
  const a = got.filter(function (c) { return c.venue.pid === wat.id; }), b = got.filter(function (c) { return games[c.id].icon === 'pilot'; });
  v = { lon: inc.lon, lat: inc.lat, range: 0.002 }; globe.labelsAt = function (z) { return z === 11 ? { runways: [way(inc, 3700, 150)], place: [] } : null; }; got = ARC.venues(globe, v, near0(v), null);
  const c1 = got.filter(function (c) { return c.id === 'pilot'; });
  ok(a.length === 1 && a[0].id === 'strip' && a[0].venue.len === 3002 && a[0].venue.brg === 315.4 && b.length === 0 && c1.length === 1 && c1[0].venue.pid === inc.id, 'a runway of the list is offered once, as the list has it; an airport the list leaves to the map takes the map\'s runway');
  const harpa = CAP.filter(function (p) { return /Harpa/.test(p.name); })[0], hallS = ARC.places.filter(function (p) { return p.id === 'x-kr-seoul-city-hall'; })[0], lm = function (p, de) { const q = G.arcLL(p.lon, p.lat, de, 0); return { name: 'A hall', clon: q[0], clat: q[1], grp: 2, whole: 1, len: 120, wid: 50, h: 40, axis: 0, tx: 1, ty: 2, score: 5 }; };
  globe.labelsAt = function () { return null; }; const seenAt = function (p, de) { const vv = { lon: p.lon, lat: p.lat, range: 0.001 }; globe.landmarks = function () { return [lm(p, de)]; }; return ARC.venues(globe, vv, near0(vv), { G: 1 }); };
  const h0 = seenAt(harpa, 40), h1 = seenAt(harpa, 600), h2 = seenAt(hallS, 40), pad = function (c) { return games[c.id].icon === 'paddle'; };
  ok(h0.filter(pad).length === 0 && h0.filter(function (c) { return c.venue.pid === harpa.id && c.id === 'wall'; }).length === 1 && h1.filter(pad).length === 1 && !h1.filter(pad)[0].venue.pid && h2.filter(pad).length === 1 && h2.filter(pad)[0].venue.pid === hallS.id,
    'a landmark of the map that is a capital\'s own game in the list is offered once; one 600 m away keeps its game, and Seoul City Hall still takes the map\'s building');
  const obs = SIGHT.filter(function (p) { return p.g === 'orbit'; })[0], s0 = seenAt(obs, 40), s1 = seenAt(obs, 600);
  ok(s0.filter(pad).length === 0 && s0.filter(function (c) { return c.venue.pid === obs.id && c.id === 'orbit'; }).length === 1 && s1.filter(pad).length === 1 && !s1.filter(pad)[0].venue.pid,
    'a landmark of the map that is a sight\'s own game in the list (' + obs.name + ') is offered once too; one 600 m away keeps its game');
  globe.labelsAt = labels; globe.landmarks = marks; }

/* ================= the trophies (prizes.js, prizelist.js): one for every place of the list, no two alike ================= */
{ const pics = {}, names = {}; let good = 0; const bodies = {};
  ARC.places.forEach(function (p) {
    const t = G.arcPrizeOf(p.id); if (!t) return; const key = t.rows.join('/') + JSON.stringify(t.pal);
    if (t.rows.length === G.ARC_PZ.H && t.rows.every(function (r) { return r.length === G.ARC_PZ.W && r.split('').every(function (ch) { return ch === '.' || t.pal[ch]; }); }) && G.arcPlain(t.name) && t.name.length <= 56 && !pics[key] && !names[t.name]) good++;
    pics[key] = p.id; names[t.name] = p.id; bodies[t.spec.split('.')[0]] = 1;
  });
  ok(good === ARC.places.length && Object.keys(G.ARC_PRIZE_OF).length === ARC.places.length, 'trophies: one for each of the ' + ARC.places.length + ' places, drawn ' + G.ARC_PZ.W + ' dots by ' + G.ARC_PZ.H + ', each with a picture and a name of its own (' + good + ')');
  ok(Object.keys(G.ARC_PZ_BODY).every(function (k) { const b = G.ARC_PZ_BODY[k], rows = b[2].split('/'); return rows.length === 11 && rows.every(function (r) { return r.length === 13; }) && b[0] >= 0 && b[0] <= 8 && b[1] >= 0 && b[1] <= 7; }) && Object.keys(bodies).length === Object.keys(G.ARC_PZ_BODY).length && Object.keys(G.ARC_PZ_FIT).length >= 30,
    'trophies: ' + Object.keys(G.ARC_PZ_BODY).length + ' bodies of thirteen dots by eleven, all in use, and ' + Object.keys(G.ARC_PZ_FIT).length + ' outfits');
  const t1 = G.arcPrizeOf('c-kr-n-seoul-tower'), t2 = G.arcPrizeOf('u-kr-kaist-gr'), t3 = G.arcPrizeOf('x-es-camp-nou'), plinth = function (t) { return t.pal[t.rows[19][9]]; };
  ok(t1.name === 'N SEOUL TOWER IN THE RAIN' && /^tower1\.rainy\./.test(t1.spec) && t2.name === 'DR. GOOSE IN A LAB COAT' && /^goose\.labcoat\./.test(t2.spec) && /^ball\.champ\./.test(t3.spec) && plinth(t1) !== plinth(t2) && plinth(t2) !== plinth(t3) && G.arcPrizeOf('lm-abc') === null && G.arcPrizeOf('c-kr-n-seoul-tower') === t1,
    'trophies: the tower of Seoul in the rain, the goose of KAIST in a lab coat, a ball with a crown at the Camp Nou; a capital stands on gold, a university on silver, the others on bronze; a place the map found has none of its own');
  const same = G.arcPrize('tower1.rainy.3.1.g', 'A'), other = G.arcPrize('tower1.rainy.4.1.g', 'A'); ok(same.rows.join() === G.arcPrize('tower1.rainy.3.1.g', 'B').rows.join() && same.rows.join() === other.rows.join() && JSON.stringify(same.pal) !== JSON.stringify(other.pal), 'trophies: the same parts give the same picture, and another colour another one'); }

/* ================= in every game: things to pick up, more of them the higher the stage; and a place for the two lines about the climate ================= */
const VEN = { breaker: [hall, 1], invaders: [hall, 1], sphere: [sphereV, 2.2], duel: [naro, 0.3], sudoku: [grid, 0.6], pilot: [port, 0.05], strip: [port, 0.05] };
const lying = { breaker: function (st) { return st.bricks.filter(function (k) { return k.loot != null; }).length; }, invaders: function (st) { return st.inv.filter(function (e) { return e.loot != null; }).length; }, sphere: function (st) { return st.loots.length; }, duel: function (st) { return st.crates.length; },
  sudoku: function (st) { return Object.keys(st.gold).length; }, pilot: function (st) { return st.loots.length; }, stack: function (st) { return Object.keys(st.lootAt).length; }, arch: function (st) { return st.loots.length; }, hop: function (st) { return st.loots.length; }, rally: function (st) { return st.loots.length; },
  metro: function (st) { return st.lootLeft; }, grid: function (st) { return st.loots.length; }, form: function (st) { return Object.keys(st.lootQ).length; }, rhythm: function (st) { return st.notes.filter(function (q) { return q.loot != null; }).length; }, nest: function (st) { return st.lootLeft; },
  fish: function (st) { return st.fish.filter(function (f) { return f.loot != null; }).length; }, sushi: function (st) { return Object.keys(st.gold).length; }, kick: function (st) { return st.loots.length; },
  orbit: function (st) { return st.inv.filter(function (e) { return e.loot != null; }).length; }, wall: function (st) { return st.bricks.filter(function (k) { return k.loot != null; }).length; }, quad: function (st) { return Object.keys(st.gold).length; }, quadx: function (st) { return Object.keys(st.gold).length; }, plus: function (st) { return Object.keys(st.lootQ).length; }, times: function (st) { return Object.keys(st.lootQ).length; }, ramen: function (st) { return Object.keys(st.gold).length; },
  pond: function (st) { return Object.keys(st.lootQ).length; }, duck: function (st) { return st.loots.length; }, bike: function (st) { return st.loots.length; }, pool: function (st) { return st.loots.length; }, poker: function (st) { return Object.keys(st.gold).length; }, maple: function (st) { return st.loots.length; }, climb: function (st) { return st.loots.length; }, strip: function (st) { return st.loots.length; } };
const counts = {}; Object.keys(games).forEach(function (id) { const v = VEN[id] || [campus, 1], a = fresh(id, v[0], 1, v[1]), b = fresh(id, v[0], TOP, v[1]); counts[id] = [lying[id](a), lying[id](b)]; if (games[id].end) { games[id].end(a, K); games[id].end(b, K); } });
ok(Object.keys(lying).length === 33 && Object.keys(counts).every(function (id) { return counts[id][0] >= 1 && counts[id][1] > counts[id][0]; }), 'in each of the thirty-three games something lies about to be picked up, and more of it at the last stage than at the first: ' + Object.keys(counts).map(function (id) { return id + ' ' + counts[id].join('>'); }).join(', '));
/* the games whose programs do not go out of their way: here the thing is put where the player is, and has to be taken */
{ let st = fresh('breaker', hall, 1); st.drops.push({ x: st.bx + st.px, y: st.by, kind: 'L', loot: 2 }); games.breaker.update(st, 1 / 60, K); const a = st.loot === 1 && st.score >= 400; games.breaker.end(st, K);
  st = fresh('invaders', hall, 1); st.loots.push({ x: st.bx + st.px, y: st.by, kind: 1 }); games.invaders.update(st, 1 / 60, K); const b = st.loot === 1 && st.score >= 150; games.invaders.end(st, K);
  ok(a && b, 'breaker and invaders: what falls out of a brick or a shot-down thing is caught by the landmark'); }
{ const st = fresh('sphere', sphereV, 1, 2.2), l = st.loots[0], pts = G.ARC_LOOT[l.kind].pts; st.x = l.x; st.y = l.y; K.keys = {}; games.sphere.update(st, 1 / 60, K); const got = st.loot === 1 && st.extra === pts; st.y = 1; games.sphere.update(st, 1 / 60, K);
  ok(got && st.phase === 'top' && st.score === st.climb + pts, 'sphere: what the climber passes on the face is taken, and stays in the score when the top is reached'); games.sphere.end(st, K); }
{ const st = fresh('duel', naro, 1, 0.3), c = st.crates[0]; st.shot = { e: c.e + 30, n: c.n, u: 0.5, ve: 0, vn: 0, vu: -40, mine: true, trail: [] }; st.turn = 'fly'; games.duel.update(st, 1 / 60, K); const mine = st.loot === 1 && st.crates.length === 0;
  const s2 = fresh('duel', naro, 1, 0.3), c2 = s2.crates[0]; s2.shot = { e: c2.e, n: c2.n, u: 0.5, ve: 0, vn: 0, vu: -40, mine: false, trail: [] }; s2.turn = 'fly'; games.duel.update(s2, 1 / 60, K);
  ok(mine && !s2.loot && s2.crates.length === 1, 'duel: a shell of the player\'s that lands by a crate takes it; a rival\'s shell does not'); }
{ const st = fresh('sudoku', grid, 1, 0.6); games.sudoku.draw(st, K); const cell = +Object.keys(st.gold)[0], other = st.g.findIndex(function (d, k) { return !d && k !== cell && st.gold[k] == null; }), n0 = Object.keys(st.gold).length;
  st.cur = other; K.hits = {}; K.hits['n' + (st.sol[other] % 9 + 1)] = true; games.sudoku.update(st, 1 / 60, K); const dull = Object.keys(st.gold).length === n0 - 1; const left = +Object.keys(st.gold)[0];
  st.cur = left; K.hits = {}; K.hits['n' + st.sol[left]] = true; games.sudoku.update(st, 1 / 60, K); K.hits = {};
  ok(dull && st.loot === 1 && st.gold[left] == null, 'sudoku: the right digit on a golden square takes what lies on it, and a wrong digit anywhere turns a golden square dull'); }
{ const st = fresh('pilot', port, 1, 0.05), l = st.loots[0]; st.air = true; st.a = l.a; st.r = l.r; st.alt = l.h; st.spd = 0; K.keys = {}; games.pilot.update(st, 1 / 60, K); ok(st.loot === 1 && st.loots.length === 1, 'pilot: flying through a thing in the air takes it'); }
{ const st = fresh('arch', campus, 1), l = st.loots[0]; st.going = true; st.safe = 9; st.y = l.y; st.vy = 0; st.gates[l.g].x = 0.22 - l.dx; games.arch.update(st, 1 / 600, K); ok(st.loot === 1, 'arch: the plane takes what it flies through'); }
{ const st = fresh('hop', campus, 1), q = st.loots[0]; st.col = q.col; st.row = q.row - 1; K.hits = { up: true }; games.hop.update(st, 1 / 60, K); K.hits = {}; ok(st.loot === 1 && st.loots.length === 1, 'hop: stepping on a square takes what lies there'); }
{ const st = fresh('rally', campus, 1), l = st.loots[0]; st.ball = { x: l.x, y: l.y + 0.004, vx: 0, vy: -0.3, sp: 0.3 }; st.rally = 0; games.rally.update(st, 1 / 60, K); const served = !st.loot; st.ball = { x: l.x, y: l.y + 0.004, vx: 0, vy: -0.3, sp: 0.3 }; st.rally = 1; games.rally.update(st, 1 / 60, K);
  ok(served && st.loot === 1, 'rally: a ball the player has struck takes what it flies through; a serve does not'); }
{ const st = fresh('metro', campus, 1), h = st.body[0]; st.bonus = { c: h[0] + st.dir[0], r: h[1] + st.dir[1], kind: 0, t: 5, t0: 5 }; st.step = st.per; K.hits = {}; games.metro.update(st, 1 / 60, K); ok(st.loot === 1 && !st.bonus && st.lootLeft === 1 && st.body.length === 3, 'metro: the train takes what waits on a square, and is no longer for it'); }
{ const st = fresh('form', campus, 1); st.q.loot = 1; st.q.t = st.fall * 0.8; K.hits = {}; K.hits['n' + (st.q.opts.indexOf(st.q.ans) + 1)] = true; games.form.update(st, 0.001, K); const slow = !st.loot && st.got === 1; st.q.loot = 1; st.q.t = 0; K.hits = {}; K.hits['n' + (st.q.opts.indexOf(st.q.ans) + 1)] = true; games.form.update(st, 0.001, K); K.hits = {};
  ok(slow && st.loot === 1, 'form: a sum answered in the first half of its fall brings what it carries; a late right answer does not'); }
{ const st = fresh('grid', campus, MID); let fine = st.loots.length >= 1; if (fine) { const l = st.loots[0]; st.cells.set(st.sol); const j = st.sol[0] === 15 ? 1 : 0; st.cells[j] = ARC.turn(ARC.turn(ARC.turn(st.sol[j]))); K.ptr.x = st.bx + (j % st.W + 0.5) * st.cs; K.ptr.y = st.by + (((j / st.W) | 0) + 0.5) * st.cs; K.ptr.tap = true; games.grid.update(st, 1 / 60, K); K.ptr.tap = false; fine = st.cleared && st.loot >= 1 && st.score >= 200 + G.ARC_LOOT[l.kind].pts; }
  const late = fresh('grid', campus, MID), n0 = late.loots.length; late.time = late.time0 * 0.2; games.grid.update(late, 1 / 60, K); ok(fine && n0 >= 1 && late.loots.length === 0, 'grid: a lamp lit in time gives what it holds; after a while it holds nothing'); }
ok(['stack', 'rhythm', 'sudoku', 'form', 'sushi', 'kick', 'nest'].every(function (id) { return took[id] > 0; }), 'and the programs that play carefully pick things up on their way: ' + Object.keys(took).filter(function (id) { return took[id]; }).map(function (id) { return id + ' ' + took[id]; }).join(', '));
ok(most > 1000 && most < G.ARC_CAP, 'the best stage any program played brought ' + most + ' points, under the ' + G.ARC_CAP + ' a stage can bank');
ok(Object.keys(games).every(function (id) { return games[id].focus && stood[id] > 20; }) && Object.keys(lost).length === 0, 'every game says where its player stands, on the screen, all through a stage' + (Object.keys(lost).length ? ' (lost: ' + JSON.stringify(lost) + ')' : ''));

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

  const kept = { name: 'pq', key: 'ab'.repeat(16), trip: false, places: { a: { k: 3, s: 900, hs: 900, hg: 2 } }, boards: { a: [{ n: 'pq', s: 900, g: 2 }] }, facts: { a: 4 } }, back = G.arcStore(JSON.parse(JSON.stringify(kept)), null);
  ok(back.name === 'pq' && back.key === kept.key && back.trip === false && back.places.a.k === 3 && back.boards.a[0].s === 900 && back.facts.a === 4, 'what the browser kept comes back whole, with the key that makes its names on the shared boards its own');
  const junk = G.arcStore({ name: 7, key: 'short', trip: 'yes', places: [1], boards: null, facts: 'x' }, null);
  ok(junk.name === '' && !('key' in junk) && !('trip' in junk) && Object.keys(junk.places).length === 0 && Object.keys(junk.boards).length === 0 && Object.keys(junk.facts).length === 0, 'what has the wrong shape is not taken');
  ok(G.arcStore(null, { name: 'old' }).name === 'old' && G.arcStore(null, null).name === '' && G.arcStore({ name: 'new' }, { name: 'old' }).name === 'new', 'the name of the first arcade is carried over when there is nothing newer');
})();

console.log((bad ? bad + ' problem(s)' : 'arcade ok') + ' | ' + signs.length + ' signs | games played by programs at stages 1, 8 and 15 of 15');
process.exit(bad ? 1 : 0);
