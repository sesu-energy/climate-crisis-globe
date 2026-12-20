/* Checks for finding a place by its name (src/search.js), with the places of the arcade and the list of towns: node tests/test_search.js */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const noop = function () {}, src = function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8'); };
const ctx = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Uint32Array: Uint32Array, Set: Set, RegExp: RegExp, Float64Array: Float64Array, Map: Map, TextDecoder: TextDecoder, Array: Array, Object: Object, String: String, Date: Date, parseInt: parseInt, JSON: JSON });
const G = vm.runInContext(['streets.js', 'arcade.js', 'campus.js', 'games4.js', 'games3.js', 'games2.js', 'games.js', 'search.js'].map(src).join('\n') + '\n;({ arcadeGames, arcEnu, arcLL, findNorm, findPlaces, findScore, findKm });', ctx);
const K = { u: 3, W: 1280, H: 800, top: 64, keys: {}, hits: {}, ptr: {}, globe: { landmarks: function () { return []; }, labelsAt: function () { return null; }, flatten: noop, view: {} }, icons: {}, enu: G.arcEnu, ll: G.arcLL }, ARC = G.arcadeGames(K, {}), places = ARC.places, title = function (g) { return ARC.games[g].title; };
const T = JSON.parse(fs.readFileSync(__dirname + '/../docs/data/cities.json', 'utf8')), towns = T.towns;
const find = function (q, n) { return G.findPlaces(q, places, towns, n || 8, title); }, ids = function (q, n) { return find(q, n).map(function (r) { return r.id || r.kind + ':' + r.name; }); };

/* ---- the text as it is compared ---- */
ok(G.findNorm('  São Paulo ') === 'sao paulo' && G.findNorm('Zürich') === 'zurich' && G.findNorm('KAIST,  Duck-Pond') === 'kaist duck pond' && G.findNorm('서울시립대 하늘못') === '서울시립대 하늘못' && G.findNorm('Łódź') === 'lodz' && G.findNorm(null) === '' && G.findNorm('St. John’s') === 'saint john s', 'what is typed is compared in lower case, without accents, with signs as spaces; Korean stays as it is');
ok(Math.abs(G.findKm(126.978, 37.5665, 151.215, -33.857) - 8325) < 25, 'distances are along the great circle');
ok(G.findNorm('St. Petersburg') === 'saint petersburg' && G.findNorm('st') === 'st' && G.findNorm('East St Louis') === 'east saint louis' && G.findNorm('Stockholm') === 'stockholm', 'St. before a name is read as Saint; the two letters alone are left as they are, for whoever is still typing');

/* ---- the list of towns ---- */
ok(/GeoNames/.test(T.source) && /CC BY 4\.0/.test(T.source) && towns.length > 2500 && towns.length < 4000 && towns.every(function (c) { return c.length === 5 && typeof c[0] === 'string' && c[0] && /^[A-Z]{2}$/.test(c[1]) && Math.abs(c[2]) <= 90 && Math.abs(c[3]) <= 180 && typeof c[4] === 'string'; }), 'the towns: ' + towns.length + ' of them, each with a name, a country, a position and its Korean name where there is one; the source is named');
const town = function (n, cc) { return towns.filter(function (c) { return c[0] === n && (!cc || c[1] === cc); })[0]; };
ok(town('Seoul') && /서울/.test(town('Seoul')[4]) && Math.abs(town('Seoul')[2] - 37.57) < 0.05 && /도쿄/.test(town('Tokyo')[4]) && town('Funafuti', 'TV') && town('Busan') && town('Vancouver', 'CA') && town('Daejeon') && towns.indexOf(town('Tokyo')) < towns.indexOf(town('Daejeon')), 'the towns: capitals and the larger towns are there, the largest first, with their Korean names');
ok(new Set(towns.map(function (c) { return c[0] + '|' + c[1]; })).size === towns.length, 'no town is in the list twice');

/* ---- the places of the arcade, by what a visitor may type ---- */
ok(places.every(function (p) { return typeof p.aka === 'string' && /[\uac00-\ud7a3]/.test(p.aka); }), 'every place of the list has other words to find it by, some of them Korean');
let r = find('kaist'); ok(r.length === 8 && r.every(function (x) { return x.kind === 'game' && /KAIST/.test(x.name) && x.sub; }), 'KAIST finds its eight games: ' + r.map(function (x) { return x.sub; }).join(', '));
ok(ids('카이스트').slice().sort().join() === ids('kaist').slice().sort().join() && ids('KAIST duck')[0] === 'x-kr-kaist-duck-pond' && ids('오리연못')[0] === 'x-kr-kaist-duck-pond' && ids('kaist 당구')[0] === 'x-kr-kaist-sports-complex', 'in Korean too, and a second word narrows it down');
ok(ids('서울시립대').indexOf('x-kr-uos-haneul-pond') >= 0 && ids('서울시립대').indexOf('u-kr-university-of-seoul') >= 0 && ids('서울시립대').every(function (i) { return /uos|university-of-seoul/.test(i); }) && ids('하늘못')[0] === 'x-kr-uos-haneul-pond' && ids('university of seoul')[0] === 'u-kr-university-of-seoul' && ids('university of seoul').indexOf('x-kr-uos-haneul-pond') >= 0 && ids('haneul')[0] === 'x-kr-uos-haneul-pond',
  'the University of Seoul is found by its name, with its pond and its Sudoku, and the pond by its own name');
ok(ids('ubc').length >= 3 && ids('ubc').every(function (i) { return /^(x|u)-ca-/.test(i); }) && ids('ubc').indexOf('u-ca-ubc') >= 0 && ids('라멘')[0] === 'x-ca-ubc-university-boulevard' && ids('maple')[0] === 'x-ca-pacific-spirit-park', 'UBC finds its games, and each is found by what is played there');
ok(ids('하버드')[0] === 'u-us-harvard-university' && ids('mit')[0] === 'u-us-mit' && ids('서울대')[0] === 'u-kr-seoul-national-university' && ids('서울대').length === 1 && ids('도쿄대')[0] === 'u-jp-university-of-tokyo' && ids('eth')[0] === 'u-ch-eth-zurich' && ids('칭화대')[0] === 'u-cn-tsinghua-university' && ids('nus')[0] === 'u-sg-nus' && ids('고려대 호랑이')[0] === 'u-kr-korea-tiger-statue' && ids('연세대').length >= 2,
  'universities are found by their names in Korean and in English, and a symbol by its animal: ' + ids('연세대').join(', '));
r = find('수도쿠', 8); ok(r.length === 8 && r.every(function (x) { return /SUDOKU/.test(x.sub); }) && find('boston', 12)[0].kind === 'city' && ['u-us-mit', 'u-us-harvard-university'].every(function (i) { return ids('boston', 12).indexOf(i) >= 0; }) && find('oxford')[0].id === 'u-gb-university-of-oxford' && find('oxford')[0].sub === 'HARD SUDOKU' && ids('stanford')[0] === 'u-us-stanford-university', 'the word for the game lists boards, a town brings the boards of the universities around it, and a row says when the board is the hard one');
ok(ids('camp nou')[0] === 'x-es-camp-nou' && ids('stade de france')[0] === 'x-fr-stade-de-france' && ids('monumental')[0] === 'x-ar-estadio-monumental' && ids('stadium').length === 3 && ids('sydney opera')[0] === 'x-au-sydney-opera-house' && ids('sphere')[0] === 'x-us-sphere' && ids('tsukiji')[0] === 'x-jp-tsukiji-outer-market' && ids('투발루')[0] === 'x-tv-funafuti-lagoon', 'stadiums and landmarks are found by their names');

/* ---- a town brings the games in and around it ---- */
r = find('tokyo'); ok(r.some(function (x) { return x.kind === 'city' && x.name === 'Tokyo'; }) && r.some(function (x) { return x.id === 'x-jp-tsukiji-outer-market'; }) && r.some(function (x) { return x.id === 'x-jp-haneda-airport'; }), 'Tokyo: the town, and the games at Tsukiji and Haneda');
ok(ids('도쿄').indexOf('x-jp-tsukiji-outer-market') >= 0 && ids('도쿄').indexOf('city:Tokyo') >= 0, 'and so in Korean');
r = find('daejeon', 12); ok(r.some(function (x) { return x.kind === 'city' && x.name === 'Daejeon'; }) && r.filter(function (x) { return /KAIST/.test(x.name); }).length === 8, 'Daejeon: the town and the eight games of KAIST');
r = find('vancouver'); ok(r[0].kind === 'city' && r[0].sub === 'CA' && r.filter(function (x) { return /^x-ca-/.test(x.id || ''); }).length === 2, 'Vancouver: the town in Canada first, then the two games by UBC');
r = find('busan'); ok(r.length >= 1 && r[0].kind === 'city' && r[0].name === 'Busan' && Math.abs(r[0].lat - 35.1) < 0.1 && Math.abs(r[0].lon - 129.03) < 0.1 && r.every(function (x) { return x.kind === 'city'; }), 'Busan: a town without a game is found as a town, with where it is');
ok(ids('서울')[0] === 'city:Seoul' && ids('seoul')[0] === 'city:Seoul' && ids('seoul city')[0] === 'x-kr-seoul-city-hall' && ids('도쿄')[0] === 'city:Tokyo' && ids('대전')[0] === 'city:Daejeon', 'a town named in full comes first, before the games in it; more words narrow it down to a place');
ok(ids('부산')[0] === 'city:Busan' && ids('moscow').indexOf('x-ru-arbat-street') >= 0 && ids('paris').indexOf('x-fr-stade-de-france') >= 0 && ids('paris')[0] === 'city:Paris' && ids('seoul').indexOf('x-kr-seoul-city-hall') >= 0 && ids('seoul').indexOf('x-kr-uos-haneul-pond') >= 0, 'a town typed in Korean is found; Moscow, Paris and Seoul bring their games');
r = find('st petersburg'); ok(r[0].kind === 'city' && r[0].sub === 'RU' && r.some(function (x) { return x.id === 'x-ru-nevsky-prospekt'; }), 'St Petersburg: the town in Russia first, and the game on Nevsky Prospekt');
ok(ids('라멘').join() === 'x-ca-ubc-university-boulevard' && ids('stad').length === 3 && ids('stad').every(function (i) { return /^x-/.test(i); }) && find('cramen').length >= 1 && find('cramen')[0].name === 'Sacramento', 'letters found only inside a word of another name are left out where something answers well, and still found where nothing else does');
ok(find('xyzzy qq').length === 0 && find('').length === 0 && find('   ').length === 0 && find('a').length <= 8 && find('kaist', 3).length === 3, 'nothing typed finds nothing, nonsense finds nothing, and never more rows than asked for');
r = find('san'); ok(r.length === 8 && r.every(function (x, i) { return !i || r[i - 1].s >= x.s; }), 'the rows come best first');

console.log((bad ? bad + ' problem(s)' : 'search ok') + ' | ' + places.length + ' places of the arcade and ' + towns.length + ' towns');
process.exit(bad ? 1 : 0);
