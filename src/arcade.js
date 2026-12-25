/* The arcade: small retro games played on the map itself. A game takes a real place (a wide landmark, a street grid, an airport, a launch pad,
   the Sphere in Las Vegas), holds the camera there and draws its own pixels over the map; where it can, it moves the real thing.

   Every place has a ladder of its own: ten to twenty stages, each harder than the one before and worth a quarter more. In every game
   things lie about to be picked up for points, more of them and better ones the higher the stage; every cleared stage brings a souvenir,
   and the last one the prize of the place. The stage reached and the total are kept in the visitor's browser under the name they give,
   shown as @name; a place has a board of its own, and a card of the result can be handed to the phone's share sheet.

   A cleared stage also shows a card that says one thing about the climate of the place, and from there the player can stay for the next
   stage or fly on to the nearest place of the list (a trip). While a stage is played, two lines under what the player steers say where
   this is and what the climate does here.

   createArcade(globe, { canvas, ui, coins, api, facts, tag }) returns { start, stop, openMenu, play, flyTo, cruise, state, games, kit }. The games are in
   games.js, games2.js, games3.js and games4.js. */

/* ---- pure parts, also used by the tests ---- */
const ARC_FONT = (function () {                      /* 5 by 7 dots per sign, rows from the top */
  const src = {
    A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
    D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
    G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
    J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
    M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
    P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
    S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
    V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
    Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
    3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
    9: '01110 10001 10001 01111 00001 00010 01100', ' ': '00000 00000 00000 00000 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
    ',': '00000 00000 00000 00000 01100 00100 01000', ':': '00000 01100 01100 00000 01100 01100 00000', '!': '00100 00100 00100 00100 00100 00000 00100',
    '?': '01110 10001 00001 00010 00100 00000 00100', '-': '00000 00000 00000 11111 00000 00000 00000', '+': '00000 00100 00100 11111 00100 00100 00000',
    '/': '00001 00010 00010 00100 01000 01000 10000', "'": '00100 00100 01000 00000 00000 00000 00000', '(': '00010 00100 01000 01000 01000 00100 00010',
    ')': '01000 00100 00010 00010 00010 00100 01000', '%': '11001 11010 00010 00100 01000 01011 10011', '@': '01110 10001 10111 10101 10111 10000 01110',
    '#': '01010 01010 11111 01010 11111 01010 01010', '<': '00010 00100 01000 10000 01000 00100 00010', '>': '01000 00100 00010 00001 00010 00100 01000',
    '=': '00000 00000 11111 00000 11111 00000 00000', '*': '00000 10101 01110 11111 01110 10101 00000', '_': '00000 00000 00000 00000 00000 00000 11111',
    '°': '01100 10010 10010 01100 00000 00000 00000', '×': '00000 10001 01010 00100 01010 10001 00000', '♥': '00000 01010 11111 11111 01110 00100 00000',
    '▶': '01000 01100 01110 01111 01110 01100 01000', '◀': '00010 00110 01110 11110 01110 00110 00010', '▲': '00000 00100 01110 11111 11111 00000 00000',
    '▼': '00000 00000 11111 11111 01110 00100 00000', '●': '00000 01110 11111 11111 11111 01110 00000'
  }, out = {};
  Object.keys(src).forEach(function (k) { out[k] = src[k].split(' ').map(function (r) { return parseInt(r, 2); }); });
  return out;
})();
function arcPlain(s) { return !/[^\x20-\x7e°×♥▶◀▲▼●]/.test(s); }   /* can the pixel font write it? (names in other scripts use the page's font) */

/* the visitor's name: letters and digits of any script, at most 30 (as long as an Instagram name may be), shown with an @ */
function arcName(s) { const m = String(s || '').normalize('NFC').replace(/^@+/, '').match(/[\p{L}\p{N}_.\-]/gu); return (m ? m.join('') : '').slice(0, 30) || 'PLAYER'; }
/* the Instagram page of a name, when the name could be one there (letters, digits, dots and underscores); nobody checks that it is the player's own */
function arcIg(n) { return n !== 'PLAYER' && /^[A-Za-z0-9._]{1,30}$/.test(n) && !/^\.|\.$|\.\./.test(n) ? 'https://www.instagram.com/' + n.toLowerCase() + '/' : null; }
/* one line a player writes on a board: no control signs, single spaces, sixty signs at most */
function arcLine(s) { return Array.from(String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 60).join(''); }
/* east and north of a point in metres, and back */
function arcEnu(lon0, lat0, lon, lat) { const R = 6371008.8, D = Math.PI / 180; return [(((lon - lon0) % 360 + 540) % 360 - 180) * D * R * Math.cos(lat0 * D), (lat - lat0) * D * R]; }
function arcLL(lon0, lat0, e, n) { const R = 6371008.8, D = Math.PI / 180; return [lon0 + e / (R * Math.cos(lat0 * D)) / D, lat0 + n / R / D]; }
/* which landmark can be a paddle: wider than tall, wide enough to catch a ball, all of it in one piece, and not a place of worship, of remembrance or a royal house */
function arcWide(m) { return !!m && m.grp > 0 && m.whole === 1 && !m.calm && m.len >= 55 && m.len >= 1.2 * m.h && m.len <= 700; }

/* ---- the ladder of a place ---- */
function arcCrc(s) { let c = ~0; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) & 255; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; }
function arcStages(pid) { return 10 + arcCrc('s' + pid) % 11; }                    /* how many stages a place has, when its list does not say: 10 to 20 */
const ARC_CAP = 8000;                                /* the most one stage can bring before its worth is reckoned in; the board service counts on it (server/worker.js) */
function arcRand(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* stage k of n at a place: p runs from 0 at the first to 1 at the last, every fifth and the last are marked, a stage is worth a quarter more
   than the one before it, and rand is a sequence of chances of its own, so that a stage is laid out the same way each time it is tried */
function arcLevel(k, n, pid) {
  k = Math.max(1, Math.min(n, Math.round(k) || 1)); const seed = arcCrc(pid + '#' + k);
  return { k: k, n: n, p: n > 1 ? (k - 1) / (n - 1) : 1, boss: k % 5 === 0 || k === n, last: k === n, seed: seed, mul: 1 + (k - 1) * 0.25, rand: arcRand(seed) };
}
/* ---- what lies about in a game to be picked up: three kinds. The higher the stage, the more of them there are and the more often the better kinds ---- */
const ARC_LOOT = [
  { name: 'SUN', pts: 50, c: '#ffd84d', spr: { rows: ['...y...', '.y.y.y.', '..yyy..', 'yyywyyy', '..yyy..', '.y.y.y.', '...y...'], pal: { y: '#ffd84d', w: '#fff6c9' } } },
  { name: 'LEAF', pts: 150, c: '#7dff9b', spr: { rows: ['....ggg', '..ggggg', '.gggdgg', '.ggdggg', '.gdggg.', 'gdggg..', 'd......'], pal: { g: '#6be675', d: '#1f7a3a' } } },
  { name: 'BATTERY', pts: 400, c: '#7fe0ff', spr: { rows: ['..www..', '.wwwww.', '.wgggw.', '.wgggw.', '.wgggw.', '.wgggw.', '.wwwww.'], pal: { w: '#eef3fa', g: '#7dff9b' } } }
];
function arcLoot(lv, r) { return r < 0.03 + 0.12 * lv.p ? 2 : r < 0.18 + 0.37 * lv.p ? 1 : 0; }      /* which kind a chance r brings at a stage */
function arcLootN(lv, base) { return Math.round(base * (1 + 1.5 * lv.p)) + (lv.boss ? 1 : 0); }      /* how many of them a stage has, from how many the first stage has */
function arcTake(K, st, kind, x, y) {                /* one is picked up: its points go to the stage, and the screen says so */
  const L = ARC_LOOT[kind]; st.score += L.pts; st.loot = (st.loot || 0) + 1; K.float('+' + L.pts + ' ' + L.name, x, y, L.c); K.snd('coin', 1 + kind * 0.25); K.burst(x, y, [L.c, '#fff'], 6 + kind * 4, 150); return L.pts;
}

/* ---- the souvenirs: every cleared stage but the last brings one (the last brings the prize of the place). Each is eleven dots square.
   A place hands them out in an order of its own, and none twice on one ladder ---- */
const ARC_GIFTS = [
  { name: 'SUNSCREEN SPF 5000', rows: ['....www....', '....www....', '...ooooo...', '..ooooooo..', '..ooyyyoo..', '..oyyyyyo..', '..ooyyyoo..', '..ooooooo..', '..owwwwwo..', '..ooooooo..', '...ooooo...'], pal: { w: '#f4f1e6', o: '#ff9f43', y: '#ffe36e' } },
  { name: 'SNOW GLOBE (MELTED)', rows: ['...bbbbb...', '..b.....b..', '.b.......b.', '.b...w...b.', '.b..www..b.', '.b.wwwww.b.', '.bcccccccb.', '..bcccccb..', '.nnnnnnnnn.', '.nnnnnnnnn.', 'ccc.....ccc'], pal: { b: '#bfe9ff', w: '#ffffff', c: '#4dd0ff', n: '#8a5a2b' } },
  { name: 'LEFT RAIN BOOT', rows: ['....yyyy...', '....ywyy...', '....ywyy...', '....yyyy...', '....yyyy...', '....yyyy...', '...yyyyy...', '.yyyyyyy...', 'yyyyyyyy...', 'yyyyyyyy...', 'kkkkkkkk...'], pal: { y: '#ffd84d', w: '#fff6c9', k: '#3a3020' } },
  { name: 'POCKET SOLAR PANEL', rows: ['...........', '.wwwwwwwww.', '.wbbwbwbbw.', '.wbbwbwbbw.', '.wwwwwwwww.', '.wbbwbwbbw.', '.wbbwbwbbw.', '.wwwwwwwww.', '....g.g....', '...g...g...', '..ggg.ggg..'], pal: { w: '#cfd6e4', b: '#2b5fd9', g: '#7f8ba3' } },
  { name: 'CARBON OFFSET (HANDWRITTEN)', rows: ['.wwwwwwww..', '.wwwwwwwww.', '.wkkkwkkww.', '.wwwwwwwww.', '.wkkwkkkww.', '.wwwwwwwww.', '.wkkkkwwgw.', '.wwwwwwgww.', '.wwgwwgwww.', '.wwwggwwww.', '.wwwwwwwww.'], pal: { w: '#f4f1e6', k: '#6b7890', g: '#1f9d55' } },
  { name: 'UMBRELLA FOR HAIL', rows: ['....rrr....', '..rrrrrrr..', '.rr.rrr.rr.', 'rrrrr.rrrrr', 'r.rrrrrrr.r', '.....k.....', '.....k.....', '.....k.....', '.....k.....', '...k.k.....', '...kkk.....'], pal: { r: '#ff5d5d', k: '#cfd6e4' } },
  { name: 'ICE CUBE (LUKEWARM)', rows: ['...........', '..ccccccc..', '..cwwcccc..', '..cwccccc..', '..ccccccc..', '..ccccccc..', '..ccccccc..', '..ccccccc..', '...c...c...', '...........', '.bbbbbbbbb.'], pal: { c: '#bfe9ff', w: '#ffffff', b: '#4dd0ff' } },
  { name: 'ONE-WAY WIND TURBINE', rows: ['.....w.....', '.....w.....', '.....w.....', '.....w.....', '....wkw....', '...w.g.w...', '..w..g..w..', '.w...g...w.', '.....g.....', '.....g.....', '...ggggg...'], pal: { w: '#f4f1e6', k: '#ff5d5d', g: '#9fb0c8' } },
  { name: 'SUNGLASSES FOR A PENGUIN', rows: ['...........', '...........', 'k.........k', 'kkkkkkkkkkk', '.kkkk.kkkk.', '.kwkk.kwkk.', '.kkkk.kkkk.', '..kk...kk..', '...........', '.....o.....', '....ooo....'], pal: { k: '#1c2233', w: '#7fe0ff', o: '#ff9f43' } },
  { name: 'REUSABLE STRAW (BENT)', rows: ['.....ggwwgg', '....gg.....', '....ww.....', '....ww.....', '....gg.....', '....gg.....', '....ww.....', '....ww.....', '....gg.....', '....gg.....', '....ww.....'], pal: { g: '#6be675', w: '#f4f1e6' } },
  { name: 'THERMOMETER (GAVE UP)', rows: ['..r..r..r..', '...r.r.r...', '....www....', '....wrw....', '....wrw....', '....wrw....', '....wrw....', '....wrw....', '...wrrrw...', '...wrrrw...', '....www....'], pal: { w: '#f4f1e6', r: '#ff5d5d' } },
  { name: 'CACTUS IN A LIFE VEST', rows: ['.....g.....', '....ggg....', '.g..ggg....', '.g..ggg..g.', '.gggooo..g.', '....oooggg.', '....ooo....', '....ggg....', '....ggg....', '...nnnnn...', '....nnn....'], pal: { g: '#3fbf5f', o: '#ff9f43', n: '#b06a3b' } },
  { name: 'FAN FOR A POLAR BEAR', rows: ['...........', '...ppppp...', '..ppwpwpp..', '.ppwpwpwpp.', '.pwpwpwpwp.', '..pwpwpwp..', '...pwpwp...', '....ppp....', '.....k.....', '.....k.....', '.....k.....'], pal: { p: '#ff8fa3', w: '#fff0f3', k: '#8a5a2b' } },
  { name: 'BICYCLE BELL, NO BICYCLE', rows: ['...........', '....www....', '..wwwwwww..', '.wwwsswwww.', '.wwswwwwww.', '.wwwwwwwww.', '.wwwwwwwww.', '.kkkkkkkkk.', '....kk...kk', '...kkkk..k.', '...........'], pal: { w: '#cfd6e4', s: '#ffffff', k: '#5d6b85' } },
  { name: 'RAIN GAUGE (OVERFLOWING)', rows: ['..b.....b..', '.bwbbbbbwb.', '..wbbbbbw..', '..wbbbbbw..', '..wbbbbbw..', '..wbbbbbw..', '..wbbbbbw..', '..wbbbbbw..', '..wbbbbbw..', '..wwwwwww..', '.b.......b.'], pal: { w: '#eef3fa', b: '#4d9bff' } },
  { name: 'TREE IN A TEACUP', rows: ['....ggg....', '...ggggg...', '..ggggggg..', '...ggggg...', '.....n.....', '.....n.....', '.wwwwwwww..', '.wwwwwwwwww', '.wwwwwwww.w', '..wwwwwwww.', '...wwwwww..'], pal: { g: '#3fbf5f', n: '#8a5a2b', w: '#f4f1e6' } },
  { name: 'COMPOST MEDAL', rows: ['..bb...bb..', '..bb...bb..', '...bb.bb...', '....bbb....', '...nnnnn...', '..nnngnnn..', '..nngggnn..', '..nnngnnn..', '..nnnnnnn..', '...nnnnn...', '...........'], pal: { b: '#4d9bff', n: '#9a6a3a', g: '#7dff9b' } },
  { name: 'LED CANDLE', rows: ['.....c.....', '....ccc....', '....cwc....', '.....c.....', '...wwwww...', '...wwwww...', '...wwwww...', '...wwwww...', '...wwwkw...', '...wwwww...', '..nnnnnnn..'], pal: { c: '#7fe0ff', w: '#f4f1e6', k: '#ff5d5d', n: '#7f8ba3' } },
  { name: 'HEAT PUMP KEYRING', rows: ['...kkk.....', '..k...k....', '..k...k....', '...kkk.....', '....k......', '.wwwwwwwww.', '.wkkkwwwww.', '.wkwkwsssw.', '.wkkkwwwww.', '.wwwwwsssw.', '.wwwwwwwww.'], pal: { k: '#7f8ba3', w: '#eef3fa', s: '#4d9bff' } },
  { name: 'SECOND-HAND RAINBOW', rows: ['...rrrrr...', '..rooooor..', '.royyyyyor.', '.roygggyor.', 'royg...gyor', 'roy.....yor', 'ro.......or', 'r.........r', '........w..', '.......www.', '........w..'], pal: { r: '#ff5d5d', o: '#ff9f43', y: '#ffd84d', g: '#6be675', w: '#f4f1e6' } }
];
function arcGifts(pid) {                             /* the order in which a place hands its souvenirs out */
  const rnd = arcRand(arcCrc('g' + pid)), o = ARC_GIFTS.map(function (g, i) { return i; }); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; } return o;
}
function arcGift(pid, k) { const o = arcGifts(pid); return o[(Math.max(1, k) - 1) % o.length]; }      /* which souvenir stage k of a place brings */
/* what a place is called in the records: the list's own name for it, or one made from what the map says */
function arcPlace(id, v, key) {
  let pid = v.pid;
  if (!pid) {
    const slug = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28); };
    pid = id === 'duel' ? 'pad-' + slug(v.name) : id === 'sudoku' && key ? 'grid-' + String(key).replace(/[^0-9]+/g, '-').replace(/^-+/, '') : (id === 'pilot' ? 'air-' : 'lm-') + arcCrc((v.name || '') + '|' + v.lon.toFixed(2) + ',' + v.lat.toFixed(2)).toString(36);
  }
  return { id: pid, n: v.n || arcStages(pid), tag: arcTag(pid) };
}
function arcTag(pid) { return 'sesuarcade_' + String(pid).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); }   /* the hashtag of a place */
/* a place's board: one line a name, the best total first; g is the stage reached, m the line the player wrote */
function arcBoard(table, e, keep) {
  const old = (table || []).filter(function (x) { return x.n === e.n; })[0], t = (table || []).filter(function (x) { return x.n !== e.n; });
  const better = !old || e.s > old.s || (e.s === old.s && e.g > old.g), w = better ? e : old;
  t.push({ n: w.n, s: w.s, g: w.g, m: e.m != null ? e.m : (old ? old.m || '' : ''), t: w.t });
  t.sort(function (a, b) { return b.s - a.s || b.g - a.g || a.t - b.t; }); t.length = Math.min(t.length, keep || 50); return t;
}
/* SESU's own account on Instagram. The words that go with a shared card name it, and the page gives it as the way to write to SESU (Methods) */
const ARC_SESU = 'sesuai0918';
/* SESU's name on the boards. The page gives @sesuai0918 as SESU's account, so a line under that name would read as SESU's word. The board service
   writes it, and every name that reads like it or holds it, only for a browser the keeper of the site has named as SESU's own (server/worker.js,
   alike and reserved: arcAlike and arcOwnName here must give the same answers, and a test holds them to it). The page tells a player before a
   line is sent; the answer that counts is the service's. A browser the keeper has named remembers it (own, in what the browser keeps). */
const ARC_LOOKS = { '\u0455': 's', '\u0435': 'e', '\u03b5': 'e', '\u0430': 'a', '\u03b1': 'a', '\u0456': 'i', '\u03b9': 'i', '\u0131': 'i', '\u043e': 'o', '\u03bf': 'o', '\u03c5': 'u', '\u057d': 'u' };
function arcAlike(s) { return Array.from(String(s == null ? '' : s).normalize('NFKC').toLowerCase()).map(function (c) { return ARC_LOOKS[c] || c; }).join('').replace(/[^a-z0-9]/g, '').replace(/o/g, '0').replace(/[il]/g, '1'); }
function arcOwnName(n) { return arcAlike(n).indexOf(arcAlike(ARC_SESU)) >= 0; }
/* the words that go with a shared card: the result, the record, the trophy when it is won, where to play (and what to beat), and the tags */
function arcCaption(o) {
  const lines = [(o.done ? 'ALL ' + o.n + ' STAGES CLEAR' : 'STAGE ' + o.k + '/' + o.n) + ' - ' + o.game + ' at ' + o.place,
    'SCORE ' + Math.round(o.s).toLocaleString('en-US') + (o.name ? ' - @' + o.name : '') + (o.rank ? ' - RANK ' + o.rank : '')];
  if (o.prize) lines.push('TROPHY: ' + o.prize);
  lines.push('Can you beat it? ' + o.url, '#sesuarcade #' + o.tag + ' @' + ARC_SESU);
  return lines.join('\n');
}
/* a challenge carried by a link (vs=name~total): whose total to beat. The name is cleaned like any other and is not checked against anything */
function arcVs(q) {
  const m = /^(.{1,40})~(\d{1,9})$/.exec(String(q || '')); if (!m) return null; const n = arcName(m[1]), sc = +m[2]; return n === 'PLAYER' || !(sc > 0) ? null : { n: n, s: sc };
}

/* ---- the trip: from one place of the list to the next, with a card about the climate of each ---- */
function arcKm(lon1, lat1, lon2, lat2) {             /* kilometres along the great circle */
  const D = Math.PI / 180, a = Math.pow(Math.sin((lat2 - lat1) * D / 2), 2) + Math.cos(lat1 * D) * Math.cos(lat2 * D) * Math.pow(Math.sin((lon2 - lon1) * D / 2), 2);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/* the rows of the menu, now that the list is long: the places the visitor has begun come first, then the nearest to where the globe looks;
   more counts the rest, which the search box finds by name */
function arcMenu(places, begun, lon, lat, max) {
  const rows = places.map(function (p) { return { p: p, km: arcKm(lon, lat, p.lon, p.lat), mine: !!(begun && begun[p.id]) }; });
  rows.sort(function (a, b) { return (b.mine - a.mine) || (a.km - b.km); });
  return { rows: rows.slice(0, max), more: Math.max(0, rows.length - max) };
}
/* the next stop: the nearest place of the list that this trip has not been to; when it has been to all, the nearest of the others, and a new round begins (lap) */
function arcNext(places, from, seen) {
  let best = null, any = null; seen = seen || {};
  places.forEach(function (p) {
    if (p.id === from.id) return; const c = { p: p, km: arcKm(from.lon, from.lat, p.lon, p.lat) };
    if (!any || c.km < any.km) any = c; if (!seen[p.id] && (!best || c.km < best.km)) best = c;
  });
  if (best) return best; if (any) any.lap = true; return any;
}
/* the order in which the cards of a place are shown: group 0 (about the place) before group 1 before group 2, each group mixed in a way that belongs to the place */
function arcOrder(pid, facts) {
  const rnd = arcRand(arcCrc('f' + pid)), mix = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const groups = [[], [], []]; facts.forEach(function (f, i) { groups[Math.max(0, Math.min(2, f.g | 0))].push(i); });
  return mix(groups[0]).concat(mix(groups[1]), mix(groups[2]));
}
/* what the browser kept, read back: only what has the right shape is taken. The key is what makes a name on a shared board this browser's own,
   so it has to come back with the rest */
function arcStore(j, old) {
  const s = { name: '', places: {}, boards: {}, facts: {} }, obj = function (v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  if (j && typeof j === 'object') {
    s.name = typeof j.name === 'string' ? j.name : ''; s.places = obj(j.places); s.boards = obj(j.boards); s.facts = obj(j.facts);
    if (typeof j.key === 'string' && /^[0-9a-f]{32}$/.test(j.key)) s.key = j.key;
    if (typeof j.trip === 'boolean') s.trip = j.trip;
    if (j.own === true) s.own = true;                                                    /* the keeper named this browser as one of SESU's own */
  } else if (old && typeof old.name === 'string') s.name = old.name;                     /* the name given before places had ladders */
  return s;
}

function createArcade(globe, O) {
  const cv = O.canvas, ctx = cv.getContext('2d'), ui = O.ui, coinBox = O.coins, RE = 6371008.8, DEG = Math.PI / 180;
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const A = { on: false, id: null, game: null, st: null, phase: 'idle', t: 0, venue: null, cam: null, mute: false, pending: null, tick: 0, shake: 0, dpr: 1, W: 1, H: 1, readyT: 0, best: 0, rank: -1, asked: false, to: null, next: null, fact: null, factOn: false, viaTrip: false, gift: -1, tag: null, cap: null, factTop: null };
  const K = { u: 3, W: 1, H: 1, t: 0, keys: {}, hits: {}, ptr: { x: 0, y: 0, down: false, tap: false, id: -1 }, globe: globe, coarse: coarse };

  /* ---- drawing ---- */
  let pen = ctx;                                     /* what the kit draws on: the screen of the game, or for a moment the card that is shared */
  K.rect = function (x, y, w, h, c) { pen.fillStyle = c; pen.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  K.frame = function (x, y, w, h, c, t) { t = t || K.u; K.rect(x, y, w, t, c); K.rect(x, y + h - t, w, t, c); K.rect(x, y, t, h, c); K.rect(x + w - t, y, t, h, c); };
  K.width = function (s, sc) { sc = sc || K.u; if (arcPlain(s)) return s.length * 6 * sc - sc; pen.font = '700 ' + Math.round(8.5 * sc) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif'; return pen.measureText(s).width; };
  /* text: pixel signs for plain text, the page's font for anything else. o: s size of a dot, c colour, a 'l' | 'c' | 'r', sh shadow colour */
  K.text = function (str, x, y, o) {
    o = o || {}; const sc = o.s || K.u, s = String(str), w = K.width(arcPlain(s.toUpperCase()) ? s.toUpperCase() : s, sc); let px = o.a === 'c' ? x - w / 2 : o.a === 'r' ? x - w : x; px = Math.round(px); y = Math.round(y);
    if (!arcPlain(s.toUpperCase())) {
      pen.textBaseline = 'top'; pen.textAlign = 'left';
      if (o.sh !== null) { pen.fillStyle = o.sh || '#05080f'; pen.fillText(s, px + sc, y + sc - sc); } pen.fillStyle = o.c || '#fff'; pen.fillText(s, px, y - sc); return w;
    }
    const up = s.toUpperCase();
    for (let pass = o.sh === null ? 1 : 0; pass < 2; pass++) {
      pen.fillStyle = pass ? (o.c || '#fff') : (o.sh || '#05080f'); const off = pass ? 0 : sc;
      for (let i = 0; i < up.length; i++) { const g = ARC_FONT[up[i]] || ARC_FONT['?']; for (let r = 0; r < 7; r++) { const row = g[r]; if (!row) continue; for (let b = 0; b < 5; b++) if (row & (16 >> b)) pen.fillRect(px + (i * 6 + b) * sc + off, y + r * sc + off, sc, sc); } }
    }
    return w;
  };
  /* a sprite: rows of signs, each sign a colour of the palette ('.' is empty); drawn once per size, then stamped */
  const sprCache = new Map();
  K.spr = function (def, x, y, sc, flip) {
    sc = sc || K.u; const key = sc + (flip ? 'f' : ''); let m = sprCache.get(def); if (!m) { m = {}; sprCache.set(def, m); } let c = m[key];
    if (!c) {
      const rows = def.rows, w = rows[0].length, h = rows.length; c = document.createElement('canvas'); c.width = w * sc; c.height = h * sc; const x2 = c.getContext('2d');
      for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) { const ch = rows[r][flip ? w - 1 - i : i]; if (ch === '.' || ch === ' ') continue; x2.fillStyle = def.pal[ch] || def.pal['#'] || '#fff'; x2.fillRect(i * sc, r * sc, sc, sc); }
      m[key] = c;
    }
    pen.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2)); return c;
  };
  K.line = function (x0, y0, x1, y1, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w || K.u; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  K.ctx = ctx;
  /* particles: square sparks that fly, fall and fade */
  const parts = [];
  K.burst = function (x, y, c, n, sp) { for (let i = 0; i < (n || 10) && parts.length < 500; i++) { const a = Math.random() * 6.283, v = (sp || 160) * (0.3 + Math.random()); parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (sp || 160) * 0.3, t: 0.5 + Math.random() * 0.5, c: Array.isArray(c) ? c[i % c.length] : c, s: K.u * (Math.random() < 0.3 ? 2 : 1) }); } };
  K.float = function (txt, x, y, c) { parts.push({ x: x, y: y, vx: 0, vy: -46, t: 0.9, c: c || '#fff', txt: txt }); };
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; if (!p.txt) p.vy += 520 * dt;
      ctx.globalAlpha = Math.min(1, p.t * 3); if (p.txt) K.text(p.txt, p.x, p.y, { s: Math.max(2, K.u - 1), c: p.c, a: 'c' }); else K.rect(p.x, p.y, p.s, p.s, p.c);
    }
    ctx.globalAlpha = 1;
  }
  K.shake = function (a) { A.shake = Math.max(A.shake, a); };

  /* ---- sound: square waves and noise, as the old machines had ---- */
  let ac = null, noise = null;
  const SND = { shot: ['square', 900, 240, 0.11, 0.05], hit: ['square', 220, 90, 0.12, 0.07], bounce: ['square', 520, 520, 0.035, 0.05], wall: ['square', 300, 300, 0.03, 0.04], brick: ['square', 700, 980, 0.06, 0.05],
    coin: ['square', 988, 1319, 0.16, 0.06], up: ['triangle', 440, 880, 0.25, 0.08], lose: ['sawtooth', 330, 70, 0.6, 0.07], step: ['square', 110, 100, 0.05, 0.05], tick: ['square', 1200, 1200, 0.02, 0.03],
    bad: ['sawtooth', 160, 110, 0.22, 0.06], good: ['triangle', 660, 990, 0.14, 0.07], boom: ['noise', 0, 0, 0.45, 0.16], thud: ['noise', 0, 0, 0.12, 0.1], whoosh: ['noise', 0, 0, 0.3, 0.05] };
  K.snd = function (name, pitch) {
    if (A.mute) return; const d = SND[name]; if (!d) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(d[4], t); g.gain.exponentialRampToValueAtTime(0.0008, t + d[3]); g.connect(ac.destination);
      if (d[0] === 'noise') {
        if (!noise) { noise = ac.createBuffer(1, 22050, 22050); const ch = noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
        const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = pitch || 1; s.connect(g); s.start(t); s.stop(t + d[3]);
      } else { const o = ac.createOscillator(); o.type = d[0]; o.frequency.setValueAtTime(d[1] * (pitch || 1), t); o.frequency.exponentialRampToValueAtTime(Math.max(30, d[2] * (pitch || 1)), t + d[3]); o.connect(g); o.start(t); o.stop(t + d[3] + 0.02); }
    } catch (e) { /* no sound on this device */ }
  };
  K.tune = function (notes, step) { notes.forEach(function (f, i) { setTimeout(function () { if (A.on) K.snd('coin', f / 988); }, i * (step || 110)); }); };

  /* ---- the map: where a point above the ground is on the screen ---- */
  const at2 = [0, 0];
  K.at = function (lon, lat, h) { return globe.at(lon, lat, h || 0, at2) ? [at2[0], at2[1]] : null; };
  K.enu = arcEnu; K.ll = arcLL;

  /* ---- input: keys, pointer, and buttons on the glass for fingers ---- */
  const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'a', Enter: 'a', z: 'a', x: 'b', Shift: 'b', Escape: 'esc', p: 'pause', m: 'mute' };
  const pads = [];                                   /* buttons for fingers: [key, x, y, r, sign] */
  function setPads() {
    pads.length = 0; if (!coarse || !A.game) return; const want = A.game.pads == null ? 'lra' : A.game.pads, r = Math.max(24, Math.min(36, K.W * 0.07)), cross = want.indexOf('u') >= 0 || want.indexOf('d') >= 0;
    const y = K.H - r - 14 - (cross ? r * 1.25 : 0), x = cross ? r * 2.5 + 10 : r * 2 + 16, gap = cross ? r * 1.3 : r + 4;
    if (want.indexOf('l') >= 0) pads.push(['left', x - gap, y, r, '◀']); if (want.indexOf('r') >= 0) pads.push(['right', x + gap, y, r, '▶']);
    if (want.indexOf('u') >= 0) pads.push(['up', x, y - gap, r, '▲']); if (want.indexOf('d') >= 0) pads.push(['down', x, y + gap, r, '▼']);
    if (want.indexOf('a') >= 0) pads.push(['a', K.W - r - 16, K.H - r - 18, r * 1.2, '●']);
  }
  const fingers = new Map();
  function padAt(x, y) { for (let i = 0; i < pads.length; i++) if (Math.hypot(x - pads[i][1], y - pads[i][2]) < pads[i][3] * 1.25) return pads[i][0]; return null; }
  function press(k) { if (!K.keys[k]) K.hits[k] = true; K.keys[k] = true; }
  function onKey(e, down) {
    if (!A.on) return; if (A.panel) { if (down && e.key === 'Escape') { e.preventDefault(); closePanel(); } return; }   /* a board is open over the game: the keys are its own */
    if (e.target && e.target.tagName === 'INPUT') return;
    const raw = e.key.length === 1 ? e.key.toLowerCase() : e.key, k = KEYMAP[raw];
    if (down && /^[0-9]$/.test(raw)) { K.hits['n' + raw] = true; e.preventDefault(); } else if (down && (raw === 'Backspace' || raw === 'Delete')) { K.hits.n0 = true; e.preventDefault(); }
    if (!k) return; e.preventDefault(); if (down) press(k); else K.keys[k] = false;
  }
  window.addEventListener('keydown', function (e) { onKey(e, true); }); window.addEventListener('keyup', function (e) { onKey(e, false); });
  function rel(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener('pointerdown', function (e) {
    if (!A.on) return; e.preventDefault(); const p = rel(e), k = padAt(p[0], p[1]); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    if (k) { fingers.set(e.pointerId, k); press(k); return; }
    K.ptr.x = p[0]; K.ptr.y = p[1]; K.ptr.down = true; K.ptr.tap = true; K.ptr.id = e.pointerId; K.ptr.moved = true;
  });
  cv.addEventListener('pointermove', function (e) { if (!A.on || fingers.has(e.pointerId)) return; const p = rel(e); if (e.pointerType !== 'mouse' && e.pointerId !== K.ptr.id) return; K.ptr.x = p[0]; K.ptr.y = p[1]; K.ptr.moved = true; });
  function lift(e) { const k = fingers.get(e.pointerId); if (k) { fingers.delete(e.pointerId); K.keys[k] = false; } else if (e.pointerId === K.ptr.id) K.ptr.down = false; }
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  K.hit = function (k) { return !!K.hits[k]; };
  K.digit = function () { for (let d = 0; d <= 9; d++) if (K.hits['n' + d]) return d; return -1; };

  /* ---- the records: kept in this browser. places: the stage that is due (k), the total of the ladder being climbed (s), the best total and
     the stage it reached (hs, hg), how often the ladder was finished (done). boards: the lines of each place. ---- */
  const store = (function () {
    try { const j = JSON.parse(localStorage.getItem('ccg.arcade.v2') || 'null'); return arcStore(j, j ? null : JSON.parse(localStorage.getItem('ccg.arcade.v1') || 'null')); }
    catch (e) { return arcStore(null, null); }      /* no storage: the records last for this visit */
  })();
  function saveStore() { try { localStorage.setItem('ccg.arcade.v2', JSON.stringify(store)); } catch (e) { /* fine */ } }
  K.best = function (pid) { const p = store.places[pid]; return p ? p.hs || 0 : 0; };
  const fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  const far = function (km) { return km >= 1 ? fmt(km) + ' KM' : Math.max(10, Math.round(km * 100) * 10) + ' M'; };      /* how far: a short hop across a campus is said in metres */

  /* ---- the shared boards: O.api is the address of the board service (server/worker.js). Without it a board is this browser's own.
     To keep the service light a board is read at most once a minute, and a line is sent only when a run has ended, when it is better than
     the last one sent, and when it could stand among the fifty best. ---- */
  const API = String(O.api || '').replace(/\/+$/, ''), net = {};
  if (API && !/^[0-9a-f]{32}$/.test(store.key || '')) { const b = new Uint8Array(16); let k = ''; window.crypto.getRandomValues(b); b.forEach(function (v) { k += v.toString(16).padStart(2, '0'); }); store.key = k; }   /* what makes a name on a board this browser's own */
  function boardOf(pid) {                             /* a board as it is shown: everyone's fifty best where they are known, with this browser's own line among them */
    const own = store.boards[pid] || [], c = net[pid]; if (!c) return own; let t = c.rows.slice(); own.forEach(function (e) { t = arcBoard(t, e, 50); }); return t;
  }
  function pull(pid, then) {
    const c = net[pid]; if (!API || (c && Date.now() - c.t < 60000)) return;
    fetch(API + '/b/' + encodeURIComponent(pid)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !Array.isArray(j.top)) return; net[pid] = { t: Date.now(), rows: j.top.slice(0, 50).map(function (e) { return { n: arcName(e.n), s: Math.round(+e.s) || 0, g: Math.round(+e.g) || 0, m: arcLine(e.m), t: +e.t || 0 }; }) }; if (then) then();
    }).catch(function () { /* the board of this browser will do */ });
  }
  function push(pid, msg) {
    const p = store.places[pid], c = net[pid]; if (!API || !p || !(p.hs > 0) || !store.name) return;
    if (msg == null && (p.hs <= (p.sent || 0) || (c && c.rows.length >= 50 && p.hs <= c.rows[c.rows.length - 1].s))) return;
    const body = { n: store.name, s: p.hs, g: p.hg, key: store.key }; if (msg != null) body.m = msg;
    fetch(API + '/b/' + encodeURIComponent(pid), { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return [r.status, j]; }); }).then(function (o) {
      if (o[0] === 200) { p.sent = p.hs; A.taken = ''; A.kept = ''; saveStore(); if (net[pid]) net[pid].t = 0; }
      else if (o[0] === 409 && o[1] && o[1].error === 'reserved') { A.kept = store.name; if (store.own) { delete store.own; saveStore(); } }   /* SESU's own name, and the service does not know this browser as SESU's (any more) */
      else if (o[0] === 409) A.taken = store.name;   /* that name stands on this board from another browser */
    }).catch(function () { /* it stays on the board of this browser */ });
  }

  /* ---- the screen ---- */
  function resize() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); A.dpr = dpr; K.W = A.W = Math.max(1, r.width); K.H = A.H = Math.max(1, r.height);
    cv.width = Math.round(A.W * dpr); cv.height = Math.round(A.H * dpr); K.u = A.W < 620 ? 2 : A.H < 620 ? 2 : A.W >= 1500 && A.H >= 850 ? 4 : 3; ctx.imageSmoothingEnabled = false; sprCache.clear(); setPads();
    K.narrow = A.W < 700; K.top = 10 + (K.narrow ? 45 : 18) * K.u;   /* the head lines end here */
    const lg = document.getElementById('sesu'), lr = lg ? lg.getBoundingClientRect() : null; K.rx = lr && lr.left > r.left + r.width / 2 ? lr.left - r.left - 12 : K.W - 12;   /* the right edge of the head line stays clear of the logo */
    const xb = ui.querySelector('.arc-x'); if (xb && lr) xb.style.top = Math.round(lr.bottom - r.top + 8) + 'px';
    if (A.on && A.game && A.game.resize && A.st) A.game.resize(A.st, K);
  }
  window.addEventListener('resize', function () { if (A.on) { resize(); layout(); } });
  let lines = null;
  function scan() {                                  /* the lines of an old screen */
    if (!lines || lines.h !== cv.height) { lines = document.createElement('canvas'); lines.width = 4; lines.h = lines.height = cv.height; const x = lines.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < cv.height; y += 3 * A.dpr) x.fillRect(0, y, 4, A.dpr); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lines, 0, 0, cv.width, cv.height); ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
  }
  K.dim = function (a) { ctx.fillStyle = 'rgba(4,8,18,' + a + ')'; ctx.fillRect(0, 0, K.W, K.H); };
  K.hud = function (score, lives, mid) {
    const u = K.u, pad = 12, small = Math.max(2, u - 1), lv = A.lv || { k: 1, n: 1, mul: 1 }, gain = A.phase === 'play' ? Math.round(Math.min(ARC_CAP, Math.max(0, score)) * lv.mul) : 0;   /* what this stage would add shows while it is played; once it is cleared it is in the total */
    const sc = 'SCORE ' + String(Math.round(A.prog ? A.prog.s : 0)).padStart(6, '0') + (gain ? ' +' + gain : ''), hi = (K.narrow ? 'ST ' : 'STAGE ') + lv.k + '/' + lv.n;
    let hearts = ''; if (lives != null) for (let i = 0; i < Math.min(lives, 6); i++) hearts += '♥';
    K.text(A.game.title, pad, 10, { c: '#ffe7b5', s: u });
    const fit = function (t, w, sz) { t = String(t); if (K.width(arcPlain(t.toUpperCase()) ? t.toUpperCase() : t, sz) <= w) return t; while (t.length > 3 && K.width((arcPlain(t.toUpperCase()) ? t.toUpperCase() : t) + '..', sz) > w) t = t.slice(0, -1); return t.trim() + '..'; };
    const place = A.place && A.place.name ? A.place.name : A.venue.name || '';
    if (K.narrow) {                                  /* a phone held upright: the title, the place, the score, the stage, and what the game counts, one under the other */
      if (hearts) K.text(hearts, K.rx, 10, { a: 'r', c: '#ff6b6b', s: u });
      K.text(fit(place, K.rx - pad, small), pad, 10 + 9 * u, { c: '#9fb6d4', s: small });
      K.text(sc, pad, 10 + 18 * u, { s: u }); K.text(hi, pad, 10 + 27 * u, { c: '#7fe0ff', s: small });
      if (mid) K.text(fit(mid, K.rx - pad, small), pad, 10 + 36 * u, { c: '#dfe9f7', s: small });
      return;
    }
    K.text(fit(place, K.W / 2 - pad - 16 * u * 6, small), pad, 10 + 9 * u, { c: '#9fb6d4', s: small });
    K.text(sc, K.W / 2, 10, { a: 'c', s: u }); K.text(hi, K.W / 2, 10 + 9 * u, { a: 'c', c: '#7fe0ff', s: small });
    if (hearts) K.text(hearts, K.rx, 10 + 9 * u, { a: 'r', c: '#ff6b6b', s: u });
    if (mid) K.text(mid, K.rx, 10, { a: 'r', c: '#dfe9f7', s: small });
  };

  /* ---- the camera: held where the game wants it ---- */
  function steer(dt, hard) {
    const v = globe.view, c = A.cam; if (!c) return true; v.auto = false; v.idle = 0; v.vlon = v.vlat = 0;
    if (!v.fly) { v.goal.lon = c.lon; v.goal.lat = c.lat; v.goal.range = c.range; if (hard) { v.lon = c.lon; v.lat = c.lat; v.range = c.range; } }
    const k = hard ? 1 : Math.min(1, dt * 3.2), dh = ((c.heading - v.heading) % 360 + 540) % 360 - 180, t0 = v.tiltFix == null ? v.tilt : v.tiltFix;
    v.heading += dh * k; v.tiltFix = t0 + (c.tilt - t0) * k;
    return !v.fly && Math.abs(dh) < 0.4 && Math.abs(c.tilt - v.tiltFix) < 0.4 && Math.abs(v.range / c.range - 1) < 0.02 && Math.hypot((v.lon - c.lon) * Math.cos(c.lat * DEG), v.lat - c.lat) * 111195 < Math.max(6, c.range * RE * 0.01);
  }
  function freeCamera() { const v = globe.view; if (globe.releaseTilt) globe.releaseTilt(); else v.tiltFix = null; v.heading = ((v.heading % 360) + 540) % 360 - 180; }

  /* ---- the run at a place: fly there, wait for the start, then stage after stage. A cleared stage is banked; a failed one waits to be tried again ---- */
  function start(id, venue, key) { if (!ARC.games[id] || A.on) return false; return begin(id, venue, key); }
  function begin(id, venue, key) {                    /* the start of a run; a trip arrives here with the arcade already on */
    const G = ARC.games[id]; A.viaTrip = A.phase === 'trip';
    A.on = true; A.id = id; A.game = G; A.venue = venue; A.phase = 'fly'; A.t = 0; A.st = null; A.readyT = 0; A.asked = false; A.panel = false; ui.classList.remove('paneled'); A.gain = 0; A.card = null; parts.length = 0; K.keys = {}; K.hits = {}; A.pending = null; A.to = null; A.next = null;
    A.place = Object.assign(arcPlace(id, venue, key), { gid: id, game: G.title, name: venue.label || venue.name || '', lon: venue.lon, lat: venue.lat, listed: !!venue.pid });
    A.prog = store.places[A.place.id] || { k: 1, s: 0, hs: 0, hg: 0, done: 0 };
    if ((A.prog.hg || 0) > A.place.n) { A.prog.hs = 0; A.prog.hg = 0; A.prog.done = 0; A.prog.sent = 0; }   /* a record from the time of the long ladders does not stand on a short one */
    if (A.prog.k > A.place.n) { A.prog.k = 1; A.prog.s = 0; }              /* the ladder was finished: it starts again, and the best total stays on the board */
    A.tag = null; A.cap = null; if (O.tag) { try { A.tag = O.tag(A.place); } catch (e) { A.tag = null; } }      /* the two lines under the player */
    A.lv = arcLevel(A.prog.k, A.place.n, A.place.id);
    document.body.classList.add('arcade'); ui.hidden = false; ui.textContent = '';
    const x = document.createElement('button'); x.className = 'arc-x'; x.textContent = '× ESC'; x.setAttribute('aria-label', 'Leave the game'); x.addEventListener('click', stop); ui.appendChild(x);
    resize(); cv.tabIndex = 0; try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ }
    A.cam = G.frame(venue, K); const v = globe.view;
    const far = Math.hypot((v.lon - A.cam.lon) * Math.cos(A.cam.lat * DEG), v.lat - A.cam.lat) * 111195;
    if (far > 4000 || v.range > A.cam.range * 6) globe.flyTo(A.cam.lon, A.cam.lat, A.cam.range, { dur: far > 2e5 ? 4.5 : 2.2 });
    if (A.place.listed) trip.seen[A.place.id] = true; if (A.viaTrip) { trip.miss = 0; if (A.fact) A.fact.id = A.place.id; }   /* the card shown on the way stays for the start */
    showFact(A.place); pull(A.place.id); K.snd('coin'); return true;
  }
  function leave() {                                  /* the game in hand is put away and the map given back */
    if (A.game && A.game.end && A.st) { try { A.game.end(A.st, K); } catch (e) { /* the map is restored below anyway */ } }
    if (A.place) push(A.place.id);
    A.st = null; A.game = null; A.cam = null; A.paused = false; A.panel = false; ui.classList.remove('paneled'); A.asked = false; A.pending = null; A.next = null; A.cap = null; A.factTop = null; pads.length = 0; if (globe.flatten) globe.flatten(1);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); freeCamera();
  }
  function stop() {
    if (!A.on) return; leave();
    A.on = false; A.phase = 'idle'; A.to = null; A.fact = null; A.factOn = false; document.body.classList.remove('arcade'); ui.hidden = true; ui.textContent = '';
    const g = document.getElementById('gl'); if (g) { try { g.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  }

  /* ---- the trip: after a cleared stage the player can stay for the next one or fly on to the nearest place that this trip has not been to.
     At every cleared stage, on the way, and until the game at the next place begins, a card says one thing about the climate of the place
     (O.facts gives the cards): a different one each time, until all have been shown. What was chosen last, staying or flying, is what
     SPACE does the next time; at first that is staying, since a ladder is short and its last stages are worth the most ---- */
  const trip = { n: 0, km: 0, seen: {}, miss: 0, asked: false, said: {} };
  function factOf(pl) {
    if (!O.facts) return null; if (A.fact && A.fact.id === pl.id) return A.fact.f;
    let list = null; try { list = O.facts(pl); } catch (e) { list = null; } if (!list || !list.length) return null;
    if (Object.keys(store.facts).length > 600) store.facts = {};                      /* a list that only grows is cut back */
    const seen = store.facts[pl.id] || 0, order = arcOrder(pl.id, list), said = function (c) { return c.id + '|' + c.t.map(function (x) { return typeof x === 'string' ? x : x[0]; }).join(''); };
    let step = 0; while (step < order.length && trip.said[said(list[order[(seen + step) % order.length]])]) step++;      /* places near one another have the same cards: one that was shown on this visit to the site is passed over */
    if (step === order.length) { step = 0; trip.said = {}; }
    const f = list[order[(seen + step) % order.length]]; trip.said[said(f)] = true;
    store.facts[pl.id] = seen + step + 1; saveStore(); A.fact = { id: pl.id, f: f }; return f;
  }
  function showFact(pl) {
    const old = ui.querySelector('.arc-fact'); if (old) old.remove(); const f = factOf(pl); A.factOn = !!f; if (!f) return;
    const d = el('div', 'arc-fact'), p = el('p'); d.setAttribute('role', 'note'); d.appendChild(el('div', 'k', f.k));
    f.t.forEach(function (x) { p.appendChild(typeof x === 'string' ? document.createTextNode(x) : el('b', null, x[0])); }); d.appendChild(p);
    if (f.s) d.appendChild(el('small', null, f.s)); ui.appendChild(d);
  }
  function nextStop(from) { return arcNext(ARC.places, from, trip.seen); }
  function depart(p, km) {                            /* the game in hand is put away, the globe flies to a place of the list, and the map looks for the game there */
    if (A.on) leave(); else { A.on = true; document.body.classList.add('arcade'); resize(); cv.tabIndex = 0; try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
    const v0 = globe.view; A.phase = 'trip'; A.t = 0; A.to = { p: p, km: km, pl: info(p), west: (((p.lon - v0.lon) % 360) + 540) % 360 - 180 < 0 }; A.fact = null; K.keys = {}; K.hits = {}; K.ptr.tap = false; parts.length = 0;
    ui.hidden = false; ui.textContent = '';
    const x = el('button', 'arc-x', '× ESC'); x.setAttribute('aria-label', 'Leave the trip'); x.addEventListener('click', stop); ui.appendChild(x); resize();
    showFact(A.to.pl); go(p, 45000); K.snd('coin'); return true;
  }
  function flyOn(from, skip) {                        /* on to the next stop: the nearest place this trip has not been to */
    const nx = nextStop(from); if (!nx) return false;
    if (nx.lap) trip.seen = {};
    if (from.id) trip.seen[from.id] = true; trip.seen[nx.p.id] = true; if (!skip) trip.n++; trip.km += nx.km;   /* the stop counts as visited from the moment the trip sets out for it, whatever the map then finds there */
    return depart(nx.p, nx.km);
  }
  /* ---- a flight the visitor asked for by name (the search box of the page): to a place of the list, where its game then starts, or to a town
     without a game, where the flight simply ends over the town ---- */
  function flyTo(id) {
    const p = ARC.places.filter(function (x) { return x.id === id; })[0]; if (!p) return false; const v0 = globe.view, km = arcKm(v0.lon, v0.lat, p.lon, p.lat);
    trip.seen[p.id] = true; trip.n++; trip.km += km; trip.miss = 0; return depart(p, km);
  }
  function cruise(c) {
    if (!c || !isFinite(c.lon) || !isFinite(c.lat)) return false;
    if (A.on) leave(); else { A.on = true; document.body.classList.add('arcade'); resize(); cv.tabIndex = 0; try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
    const v0 = globe.view, km = arcKm(v0.lon, v0.lat, c.lon, c.lat); A.phase = 'cruise'; A.t = 0; A.pending = null; A.to = { p: { name: c.name || '' }, km: km, west: (((c.lon - v0.lon) % 360) + 540) % 360 - 180 < 0, lon: c.lon, lat: c.lat, range: c.range || 0.0045, again: false }; A.fact = null; K.keys = {}; K.hits = {}; K.ptr.tap = false; parts.length = 0;
    ui.hidden = false; ui.textContent = '';
    const x = el('button', 'arc-x', '× ESC'); x.setAttribute('aria-label', 'Leave the flight'); x.addEventListener('click', stop); ui.appendChild(x); resize();
    v0.auto = false; globe.flyTo(c.lon, c.lat, c.range || 0.0045, {}); K.snd('coin'); return true;
  }
  const PLANE = { rows: ['....ww.........', '....www........', 'w...wwww.......', 'ww..wwwwww.....', 'wwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwb', '.wwwwwwwwwwww..', '....wwwww......', '....www........', '....ww.........'], pal: { w: '#eef3fa', b: '#4dd0ff' } };
  function plane() {                                  /* an aeroplane over the middle of the screen while the globe flies, nose the way it goes, with the trail it leaves */
    const u = K.u, sc = u + 1, west = !!(A.to && A.to.west), x = K.W / 2 + Math.sin(A.t * 1.3) * K.W * 0.02, y = K.H * 0.5 + Math.round(Math.sin(A.t * 2.1) * u * 2), d = west ? 1 : -1;
    for (let i = 1; i < 9; i++) K.rect(x + d * (sc * 8 + i * sc * 4) - sc, y + Math.round(Math.sin(A.t * 6 - i) * u * 0.6), sc * 2, sc, 'rgba(238,243,250,' + (0.6 - i * 0.065).toFixed(2) + ')');
    K.spr(PLANE, x, y, sc, west);
  }
  function choice() {                                 /* a stage is cleared: stay for the next one, or fly on */
    const nx = A.next; if (!nx) { bar([['STAGE ' + (A.lv.k + 1), function () { stage(); }, true], ['SHARE', function () { openShare(A.place); }]]); layout(); return; } const away = store.trip === true;
    bar([['STAGE ' + (A.lv.k + 1) + ' HERE', function () { store.trip = false; saveStore(); stage(); }, !away],
      ['FLY ON ✈ ' + nx.p.name + ' · ' + far(nx.km), function () { store.trip = true; saveStore(); flyOn(A.place); }, away], ['SHARE', function () { openShare(A.place); }]]);
    layout();
  }
  function layout() {                                 /* the card about the climate stands above the row of buttons; where its top is decides how much room the souvenir has */
    const f = ui.querySelector('.arc-fact'), b = ui.querySelector('.arc-bar'); A.factTop = null; if (!f) return;
    f.style.bottom = b ? Math.round(b.getBoundingClientRect().height + 28) + 'px' : '';
    A.factTop = f.getBoundingClientRect().top - cv.getBoundingClientRect().top;
  }
  function stage() {                                  /* the stage that is due: laid on the state there is when the game can do that, or on a new one */
    A.lv = arcLevel(A.prog.k, A.place.n, A.place.id);
    if (A.st && A.game.stage) A.game.stage(A.st, A.lv, K);
    else { if (A.st && A.game.end) A.game.end(A.st, K); if (A.game.chase) A.cam = A.game.frame(A.venue, K); A.st = A.game.start(A.venue, K, A.lv); }
    const fc = ui.querySelector('.arc-fact'); if (fc) fc.remove(); A.factOn = false; A.fact = null; A.next = null; A.cap = null; A.factTop = null; A.gift = -1;
    A.phase = 'play'; A.t = 0; A.intro = 1.5; A.gain = 0; bar(null); setPads(); K.snd('up');
  }
  function post(pid, msg) {                           /* the player's line on the board of a place: the best total and the stage it reached */
    const p = store.places[pid]; if (!p || !(p.hs > 0)) return;
    store.boards[pid] = arcBoard(store.boards[pid], { n: store.name || 'PLAYER', s: p.hs, g: p.hg, m: msg, t: Date.now() }); saveStore();
  }
  function finish() {
    const won = !!(A.game.won && A.game.won(A.st)); A.t = 0; A.gain = 0; pads.length = 0;
    if (won) {
      A.gain = Math.round(Math.min(ARC_CAP, Math.max(0, A.game.score(A.st))) * A.lv.mul); A.prog.s += A.gain; A.prog.k = A.lv.k + 1; A.prog.t = Date.now();
      if (A.prog.s >= (A.prog.hs || 0)) { A.prog.hs = A.prog.s; A.prog.hg = A.lv.k; snap(A.place.id, A.prog.s, A.lv.k); }   /* a new best: the screen of this moment is kept for the card */
      if (A.lv.last) A.prog.done = (A.prog.done || 0) + 1;
      store.places[A.place.id] = A.prog; saveStore(); post(A.place.id);
    }
    if (won && !A.lv.last) {
      A.phase = 'clear'; K.tune([988, 1175, 1319, 1568]); A.next = nextStop(A.place); A.gift = arcGift(A.place.id, A.lv.k);
      showFact(A.place);                               /* one more thing about the climate of this place */
      if (!store.name && !trip.asked) { trip.asked = true; askName(function () { A.t = 0.6; choice(); }); } else choice();   /* a name for the boards: asked once at a cleared stage, and whenever a stage fails */
      return;
    }
    A.phase = won ? 'final' : 'over'; if (won) K.tune([784, 988, 1175, 1568, 1976, 2349], 130); else K.snd('lose');
    if (!store.name && (A.prog.hs || 0) > 0) askName(actions); else actions();
  }
  function actions() {                                /* what can be done when a run has ended */
    const again = function () { if (A.phase === 'final') { A.prog.k = 1; A.prog.s = 0; saveStore(); } stage(); };
    const items = [[A.phase === 'final' ? 'PLAY AGAIN' : 'RETRY', again]]; A.next = nextStop(A.place);
    if (A.next) items.push(['FLY ON ✈ ' + A.next.p.name, function () { flyOn(A.place); }, A.phase === 'final']);
    items.push(['BOARD', function () { openBoard(A.place); }], ['SHARE', function () { openShare(A.place); }]); bar(items);
    if ((A.prog.hs || 0) > 0) makeCard(A.place);
    push(A.place.id);
  }
  function bar(items) {                               /* a row of buttons at the foot of the screen */
    const o = ui.querySelector('.arc-bar'); if (o) o.remove(); if (!items) return; const d = el('div', 'arc-bar');
    items.forEach(function (it) { const b = el('button', it[2] ? 'on' : null, it[0]); b.addEventListener('click', function () { K.hits = {}; K.ptr.tap = false; it[1](); }); d.appendChild(b); }); ui.appendChild(d);
  }
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function setName(n) {                               /* a new name: the lines this browser wrote under the old one go with it. False if the name was not taken: SESU's own name is for SESU's own browsers */
    const old = store.name || 'PLAYER'; n = arcName(n); if (arcOwnName(n) && !store.own) { A.kept = n; return false; }
    A.kept = ''; store.name = n === 'PLAYER' ? '' : n; if (n === old) { saveStore(); return true; }
    Object.keys(store.boards).forEach(function (pid) { const t = store.boards[pid], mine = t.filter(function (e) { return e.n === old; })[0]; if (mine && !t.some(function (e) { return e.n === n; })) mine.n = n; });
    saveStore(); return true;
  }
  function nameForm(done) {                           /* '@' and a field for the name; the name is cleaned before it is kept */
    const f = el('form', 'arc-name'); f.append('@'); const i = el('input'); i.maxLength = 30; i.value = store.name || ''; i.setAttribute('aria-label', 'Your name for the boards, as on Instagram'); i.autocomplete = 'off'; i.spellcheck = false; f.appendChild(i);
    const b = el('button', 'arc-x arc-btn', 'OK'); b.style.position = 'static'; b.style.marginTop = '0'; f.appendChild(b); setTimeout(function () { i.focus(); i.select(); }, 30);
    f.addEventListener('submit', function (e) { e.preventDefault(); if (setName(i.value) === false) { i.value = ''; i.placeholder = 'kept for SESU: take another'; i.focus(); return; } f.remove(); done(); });
    return f;
  }
  function askName(then) {
    A.asked = true; ui.appendChild(nameForm(function () { A.asked = false; K.hits = {}; post(A.place.id); then(); try { cv.focus({ preventScroll: true }); } catch (x) { /* fine */ } }));
  }
  function card(rows, y) {                            /* a box of lines in the middle of the screen; a line too wide for it is drawn smaller, and broken in two when that is not enough */
    const u = K.u, room = K.W - 20 * u, wide = function (t, sz) { return K.width(arcPlain(t.toUpperCase()) ? t.toUpperCase() : t, sz); }, lines = [];
    rows.forEach(function (l) {
      let sz = l[2] || u; const t = l[0]; while (sz > 2 && wide(t, sz) > room) sz--;
      if (wide(t, sz) <= room || t.indexOf(' ') < 0) { lines.push([t, l[1], sz]); return; }
      let cut = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (cut < 0 || Math.abs(i - t.length / 2) < Math.abs(cut - t.length / 2))) cut = i;
      lines.push([t.slice(0, cut).trim(), l[1], sz]); lines.push([t.slice(cut + 1).trim(), l[1], sz]);
    });
    let w = 0; lines.forEach(function (l) { w = Math.max(w, wide(l[0], l[2])); });
    let h = 0; lines.forEach(function (l) { h += 7 * l[2] + 4 * u; }); const x0 = K.W / 2 - w / 2 - 6 * u, y0 = (y == null ? K.H * 0.3 : y);
    K.rect(x0 + 2 * u, y0 + 2 * u, w + 12 * u, h + 8 * u, 'rgba(0,0,0,0.55)'); K.rect(x0, y0, w + 12 * u, h + 8 * u, 'rgba(6,10,18,0.9)'); K.frame(x0, y0, w + 12 * u, h + 8 * u, '#ffe7b5', u);
    let yy = y0 + 5 * u; lines.forEach(function (l) { K.text(l[0], K.W / 2, yy, { a: 'c', c: l[1] || '#fff', s: l[2] }); yy += 7 * l[2] + 4 * u; });
    return y0 + h + 8 * u;
  }

  /* ---- the prize of a place: it shows from the ground up as the ladder is climbed, a step with every stage, and is whole at the last ---- */
  const PRIZE = { name: 'MYSTERY PRIZE', rows: ['....yyyyyyy....', '.yy.ywyyyyy.yy.', 'y.y.ywyyyyy.y.y', 'y.y.ywyyyyy.y.y', 'y.y.yyyyyyy.y.y', '.yy.yyyyyyy.yy.', '....yyyyyyy....', '.....yyyyy.....', '......yyy......', '.......y.......', '.......y.......', '......yyy......', '.....yyyyy.....', '....bbbbbbb....', '...bbbbbbbbb...', '...bbbbbbbbb...'], pal: { y: '#ffd84d', w: '#fff6c9', b: '#8a5a2b' } };
  function prizeOf(pl) { return (typeof arcPrizeOf === 'function' && arcPrizeOf(pl.id)) || PRIZE; }   /* the trophy of a place of the list (prizes.js); a place the map found has the plain cup */
  function prizeShare(pl) { const p = store.places[pl.id]; if (!p) return 0; if (p.done) return 1; return Math.min(1, Math.max(0, p.k - 1) / pl.n); }
  function giftsOf(pl) { const p = store.places[pl.id]; return !p ? 0 : p.done ? pl.n - 1 : Math.max(0, Math.min(pl.n - 1, Math.max(p.k - 1, p.hg || 0))); }   /* how many souvenirs of a place the player has */
  function shelf(pl, cx, y, sc, per) {               /* the souvenirs of a place in a row or two: those the player has in colour, the others as shadows */
    const o = arcGifts(pl.id), n = pl.n - 1, have = giftsOf(pl), step = 12 * sc + Math.max(2, sc); per = Math.min(per || n, n);
    for (let i = 0; i < n; i++) { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per); drawPrize(ARC_GIFTS[o[i % o.length]], cx + (i % per - (inRow - 1) / 2) * step, y + row * step + 5.5 * sc, sc, i < have ? 1 : 0); }
    return y + Math.ceil(n / per) * step;
  }
  function drawPrize(def, cx, cy, sc, share) {
    const rows = def.rows, h = rows.length, w = rows[0].length, cut = Math.round(h * (1 - share));
    for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) { const ch = rows[r][i]; if (ch !== '.' && ch !== ' ') K.rect(cx + (i - w / 2) * sc, cy + (r - h / 2) * sc, sc, sc, r >= cut ? (def.pal[ch] || '#fff') : '#1c2740'); }
  }

  /* ---- the two lines under the player: where this is, and the one thing that says most about the climate here (O.tag gives them). They stand
     under what the game says the player steers (focus: a point on the screen, and how fast to follow it), come after it a little late so
     that they can be read, and never leave the screen. They are set in the page's own type, which is smaller and plainer than the pixels ---- */
  function caption(dt) {
    const T = A.tag, g = A.game; if (!T || !g || !g.focus || !A.st) return; let f = null; try { f = g.focus(A.st, K); } catch (e) { f = null; }
    if (!f || !isFinite(f[0]) || !isFinite(f[1])) { A.cap = null; return; }
    const k = A.cap ? Math.min(1, dt * (f[2] || 7)) : 1; if (!A.cap) A.cap = [f[0], f[1]]; A.cap[0] += (f[0] - A.cap[0]) * k; A.cap[1] += (f[1] - A.cap[1]) * k;
    const fs = K.narrow ? 10 : 11, lh = fs + 3; ctx.font = '600 ' + fs + 'px "IBM Plex Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    if (T.fs !== fs) { T.fs = fs; T.wa = ctx.measureText(T.a).width; T.wb = T.b ? ctx.measureText(T.b).width : 0; }
    const w = Math.ceil(Math.max(T.wa, T.wb)) + 14, h = (T.b ? 2 : 1) * lh + 6, x = Math.round(Math.max(4, Math.min(K.W - w - 4, A.cap[0] - w / 2))), y = Math.round(Math.max(K.top, Math.min(K.H - h - 4, A.cap[1])));
    ctx.fillStyle = 'rgba(4,8,18,0.68)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#7dff9b'; ctx.fillRect(x, y, 2, h);
    ctx.fillText(T.a, x + 8, y + 4); if (T.b) { ctx.fillStyle = '#eaf2fb'; ctx.fillText(T.b, x + 8, y + 4 + lh); }
    A.capBox = [x, y, w, h];                           /* where the lines stand, for whoever checks the screen */
  }

  function frame(dt) {
    A.t += dt; K.t += dt; A.tick++;
    if (K.hits.mute) A.mute = !A.mute;
    if (K.hits.esc) { K.hits = {}; stop(); return; }
    ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); ctx.clearRect(0, 0, K.W, K.H);
    if (A.shake > 0.3) { ctx.translate(Math.round((Math.random() - 0.5) * A.shake), Math.round((Math.random() - 0.5) * A.shake)); A.shake *= Math.pow(0.02, dt); } else A.shake = 0;
    const u = K.u, small = Math.max(2, u - 1), blink = Math.floor(A.t * 2.5) % 2, go = !A.panel && !A.asked && (K.hits.a || K.ptr.tap);
    if (A.phase === 'trip') {                          /* on the way to the next stop: the globe flies, and the map looks for the game there */
      if (A.tick % 20 === 0) look();
      if (A.phase === 'trip') {                        /* (look may just have found the game and begun the run) */
        const to = A.to; plane();
        card([['NEXT STOP', '#7dff9b', small], [to.p.name, '#fff', u], [to.pl.game + '   ' + far(to.km), '#9fb6d4', small],
          [(globe.view.fly || A.t < 3 ? 'FLYING' : 'LOOKING FOR THE GAME') + '...'.slice(0, 1 + Math.floor(A.t * 3) % 3), '#7fe0ff', small]], Math.max(K.top + 6, K.H * 0.09));
        if (!A.pending) { trip.miss++; if (trip.miss > 3 || !flyOn(to.pl, true)) { stop(); return; } }   /* no game could be made ready there: on to the place after it */
      }
    } else if (A.phase === 'cruise') {                 /* a flight to a town without a game: it ends when the globe has arrived */
      plane(); card([['FLYING TO', '#7dff9b', small], [A.to.p.name, '#fff', u], [far(A.to.km), '#9fb6d4', small]], Math.max(K.top + 6, K.H * 0.09));
      /* the globe goes no lower than 48 km until the street map has answered: a flight that had to stop there goes on down once it has */
      if (!globe.view.fly && A.t > 1.2 && !A.to.again && globe.view.range > A.to.range * 1.25 && globe.view.minRange <= A.to.range) { A.to.again = true; globe.flyTo(A.to.lon, A.to.lat, A.to.range, {}); }
      else if ((!globe.view.fly && A.t > 1.2) || A.t > 25) { stop(); return; }
    } else if (A.phase === 'fly') {
      const there = steer(dt), ok = there && (!A.game.ready || A.game.ready(A.venue, K)); A.readyT = ok ? A.readyT + dt : 0;
      K.dim(0.38);
      const rows = [[A.game.title, '#ffe7b5', u + 2], [A.place.name, '#9fb6d4', u], [(A.game.hows && A.venue && A.game.hows[A.venue.skin]) || A.game.how, '#dfe9f7', small], ['STAGE ' + A.lv.k + ' OF ' + A.lv.n + (A.prog.s ? '   TOTAL ' + fmt(A.prog.s) : ''), '#ffd76a', small]];
      if (A.vs && A.vs.pid === A.place.id) rows.push(['BEAT @' + A.vs.n + ': ' + fmt(A.vs.s), '#ff9ecb', small]);   /* the link that led here carries a challenge */
      if (trip.n > 0) rows.push(['TRIP: ' + trip.n + (trip.n > 1 ? ' FLIGHTS' : ' FLIGHT') + '   ' + far(trip.km), '#7dff9b', small]);
      rows.push([A.readyT > 0.25 ? (blink ? (coarse ? 'TAP TO START' : 'PRESS SPACE') : ' ') : 'LOADING' + '...'.slice(0, 1 + Math.floor(A.t * 3) % 3), '#7fe0ff', u]);
      card(rows, A.factOn ? Math.max(K.top + 6, K.H * 0.09) : null);                 /* raised when a card about the climate stands below it */
      if (A.readyT > 0.25 && (K.hits.a || K.ptr.tap)) stage();
      else if (A.t > 25 && !ok) { K.float('NOT READY HERE', K.W / 2, K.H * 0.62, '#ff6b6b'); if (A.t > 27) { if (!(A.viaTrip && ++trip.miss <= 3 && flyOn(A.place, true))) stop(); return; } }
    } else if (A.phase === 'play') {
      steer(dt, !!A.game.chase);
      if (K.hits.pause) A.paused = !A.paused;
      if (!A.paused) for (let n = 0; n < (A.fast || 1) && !A.game.over(A.st); n++) A.game.update(A.st, Math.min(dt, 0.05), K);
      A.game.draw(A.st, K); caption(dt);
      if (A.intro > 0 && !A.paused) {                  /* which stage this is, for a moment */
        A.intro -= dt; const y = K.H * 0.24; K.text('STAGE ' + A.lv.k, K.W / 2, y, { a: 'c', s: u + 3, c: A.lv.boss ? '#ffd76a' : '#fff' });
        if (A.lv.boss) K.text(A.lv.last ? 'THE LAST ONE' : 'A HARD ONE', K.W / 2, y + 9 * (u + 3), { a: 'c', s: u, c: '#ffd76a' });
      }
      if (A.paused) card([['PAUSED', '#ffe7b5', u + 1], ['P TO GO ON', '#7fe0ff', u]]);
      if (A.game.over(A.st)) finish();
    } else if (A.phase === 'clear') {                  /* a stage is cleared: what it brought, the souvenir, a card about the climate here, and on to the next */
      steer(dt); A.game.draw(A.st, K); K.dim(0.5);
      const nx = A.lv.k + 1, gift = ARC_GIFTS[A.gift], rows = [['STAGE ' + A.lv.k + ' CLEAR', '#7dff9b', u + 2], ['+' + fmt(A.gain) + (A.lv.mul > 1 ? '  (×' + A.lv.mul.toFixed(2) + ')' : ''), '#fff', u + 1], ['TOTAL ' + fmt(A.prog.s), '#ffd76a', u]];
      if (gift) rows.push(['SOUVENIR ' + A.lv.k + '/' + (A.lv.n - 1) + ': ' + gift.name, '#b98cff', small]);
      const away = !!A.next && store.trip === true;                       /* what SPACE does: stay for the next stage, or fly on */
      rows.push(A.asked ? ['YOUR NAME FOR THE BOARDS?', '#7fe0ff', small] : [blink ? (coarse ? 'TAP: ' : 'SPACE: ') + (away ? 'FLY ON' : 'STAGE ' + nx) : ' ', '#7fe0ff', small]);
      const yb = card(rows, Math.max(K.top - 6 * u, K.H * 0.09));
      if (gift && !A.asked) {                          /* the souvenir itself, as large as the room above the card about the climate allows */
        const room = (A.factTop == null ? K.H - 80 : A.factTop) - yb - 24, ps = Math.min(u * 4, Math.floor(Math.min(room, K.W * 0.45) / 13));
        if (ps >= 2) { const gy = yb + 12 + 6.5 * ps; K.rect(K.W / 2 - 6.5 * ps, gy - 6.5 * ps, 13 * ps, 13 * ps, 'rgba(6,10,18,0.86)'); K.frame(K.W / 2 - 6.5 * ps, gy - 6.5 * ps, 13 * ps, 13 * ps, '#b98cff', Math.max(1, u - 1)); drawPrize(gift, K.W / 2, gy, ps, 1); if (A.tick % 11 === 0) K.burst(K.W / 2 + (Math.random() - 0.5) * 13 * ps, gy + (Math.random() - 0.5) * 11 * ps, ['#b98cff', '#fff', '#ffd84d'], 2, 70); }
      }
      if (!A.asked && !A.panel && ((A.t > 0.5 && go) || A.t > 9)) { if (away) flyOn(A.place); else stage(); }
    } else {                                           /* over: the stage failed and can be tried again. final: the last stage is cleared */
      steer(dt); A.game.draw(A.st, K); K.dim(0.55);
      const fin = A.phase === 'final', t = boardOf(A.place.id), me = store.name || 'PLAYER';
      const rows = fin ? [['ALL ' + A.lv.n + ' STAGES CLEAR', '#ffd76a', u + 2], ['TOTAL ' + fmt(A.prog.s), '#fff', u + 1], ['YOU WON: ' + prizeOf(A.place).name, '#b98cff', u]] : [['STAGE ' + A.lv.k + ' FAILED', '#ff6b6b', u + 2], ['TOTAL ' + fmt(A.prog.s) + '   STAGE ' + A.lv.k + '/' + A.lv.n, '#fff', u]];
      let onward = false;
      if (A.vs && A.vs.pid === A.place.id && !A.asked) rows.push([(A.prog.hs || 0) > A.vs.s ? 'YOU BEAT @' + A.vs.n + ' (' + fmt(A.vs.s) + ')' : '@' + A.vs.n + ' STILL LEADS WITH ' + fmt(A.vs.s), (A.prog.hs || 0) > A.vs.s ? '#7dff9b' : '#ff9ecb', small]);
      if (A.asked) rows.push(['YOUR NAME?', '#7fe0ff', u]);
      else {
        t.slice(0, fin ? 3 : 5).forEach(function (e, i) { rows.push([(i + 1) + '. @' + (K.narrow && e.n.length > 12 ? e.n.slice(0, 11) + '..' : e.n) + '  ' + fmt(e.s) + (K.narrow ? '' : '  ST ' + e.g), e.n === me ? '#ffd76a' : '#cfe0f5', small]); });
        rows.push([blink ? (fin ? (A.next ? (coarse ? 'TAP: FLY ON' : 'SPACE: FLY ON   ESC: LEAVE') : 'ESC: LEAVE') : coarse ? 'TAP: TRY AGAIN' : 'SPACE: TRY AGAIN   ESC: LEAVE') : ' ', '#7fe0ff', small]);
        if (!fin && A.t > 0.8 && go) { stage(); K.hits = {}; K.ptr.tap = false; }
        else if (fin && A.next && A.t > 1.5 && go) onward = true;        /* the ladder is done: on to the next place */
      }
      const yb = A.phase === 'play' ? 0 : card(rows, K.H * (fin ? 0.08 : 0.14));
      if (fin && A.phase === 'final') {                /* the prize of the place, and under it every souvenir of the ladder */
        const def = prizeOf(A.place), ss = Math.max(1, Math.min(u, Math.floor((K.W - 40) / ((A.lv.n - 1) * 13)))), ps = Math.max(u, Math.floor(Math.min(K.H - yb - 100 - 16 * ss, K.W * 0.5) / def.rows.length)), py = yb + 14 + def.rows.length * ps / 2;
        drawPrize(def, K.W / 2, py, ps, 1); if (K.H - yb > 150 + def.rows.length * ps) shelf(A.place, K.W / 2, yb + 24 + def.rows.length * ps, ss);
        if (A.tick % 9 === 0) K.burst(K.W / 2 + (Math.random() - 0.5) * def.rows[0].length * ps, yb + 14 + Math.random() * def.rows.length * ps, ['#ffd84d', '#fff', '#b98cff'], 3, 90);
      }
      if (onward) { flyOn(A.place); return; }
    }
    drawParts(dt);
    if (pads.length) { pads.forEach(function (p) { ctx.globalAlpha = K.keys[p[0]] ? 0.75 : 0.4; ctx.fillStyle = '#0b1322'; ctx.beginPath(); ctx.arc(p[1], p[2], p[3], 0, 6.283); ctx.fill(); ctx.globalAlpha = 0.9; K.text(p[4], p[1], p[2] - 3.5 * (u + 1), { a: 'c', c: '#ffe7b5', s: u + 1, sh: null }); }); ctx.globalAlpha = 1; }
    scan(); K.hits = {}; K.ptr.tap = false; K.ptr.moved = false;
  }

  /* ---- the board of a place: who got how far, each with a line of their own; and the card that can be shared ---- */
  const SITE = O.site || 'https://climate.sesu.ai/';
  function closeBoard() {
    const b = ui.querySelector('.arc-board'); if (b) b.remove(); A.panel = false; ui.classList.remove('paneled'); K.keys = {}; K.hits = {};
    if (A.on) { try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } } else if (A.back) openMenu(); else closeMenu();
  }
  function openBoard(pl) {
    const old = ui.querySelector('.arc-board'); if (old) old.remove(); const menu = ui.querySelector('.arc-list'); if (!A.on) { A.back = !!menu || (!!old && !!A.back); if (menu) menu.remove(); } ui.hidden = false; A.panel = true; ui.classList.add('paneled');
    const box = el('div', 'arc-list arc-board'), h = el('h2', null, 'BOARD'), x = el('button', 'arc-btn', '×'), list = el('ol', 'arc-rows'), me = function () { return store.name || 'PLAYER'; }, p = store.places[pl.id], mine = p && p.hs > 0;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Board of ' + pl.name); x.style.marginTop = '0'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closeBoard); h.appendChild(x); box.appendChild(h);
    box.appendChild(el('p', 'arc-sub', pl.game + ' · ' + pl.name + ' · ' + pl.n + ' stages'));
    const fill = function () {
      list.textContent = ''; const t = boardOf(pl.id);
      if (!t.length) { list.appendChild(el('li', 'none', 'Nobody is on this board yet. Clear a stage to be the first.')); return; }
      t.forEach(function (e, i) {
        const li = el('li', e.n === me() ? 'me' : null), ig = arcIg(e.n), nm = el(ig ? 'a' : 'span', 'nm', '@' + e.n);
        if (ig) { nm.href = ig; nm.target = '_blank'; nm.rel = 'noopener noreferrer'; nm.title = 'Open @' + e.n + ' on Instagram'; }
        li.appendChild(el('span', 'rk', String(i + 1))); li.appendChild(nm); li.appendChild(el('span', 'sc', fmt(e.s))); li.appendChild(el('span', 'sg', e.g >= pl.n ? 'ALL ' + pl.n : 'ST ' + e.g)); if (e.m) li.appendChild(el('span', 'ms', e.m)); list.appendChild(li);
      });
    };
    fill(); box.appendChild(list); pull(pl.id, fill);
    const about = (API ? 'The fifty best of this place, from everyone who plays; your name, total, stage and line are shown to all.' : 'Scores are kept in this browser.') + ' A name that could be an Instagram name opens that page; nobody checks that it is the player\'s own.';
    const kept = function (n) { return 'The name @' + n + ' is kept for SESU: take another name to be listed here.'; };
    const note = el('p', 'arc-note', A.kept && A.kept === me() ? kept(A.kept) : A.taken && A.taken === me() ? 'The name @' + A.taken + ' already stands on this board from another browser: take another name to be listed here.' : about);
    if (mine) {                                      /* the player's own line: the name, and a few words for the board */
      const f = el('form', 'arc-say'), n = el('input', 'n'), m = el('input', 'm'), ok = el('button', 'arc-btn', 'SAVE'), row = (store.boards[pl.id] || []).filter(function (e) { return e.n === me(); })[0];
      n.maxLength = 30; n.value = store.name || ''; n.placeholder = 'name'; n.setAttribute('aria-label', 'Your name, as on Instagram'); n.autocomplete = 'off'; n.spellcheck = false;
      m.maxLength = 60; m.value = row && row.m ? row.m : ''; m.placeholder = 'One line for the board'; m.setAttribute('aria-label', 'One line for the board'); m.autocomplete = 'off';
      f.append('@'); f.appendChild(n); f.appendChild(m); f.appendChild(ok);
      f.addEventListener('submit', function (e) { e.preventDefault(); if (n.value.trim() && setName(n.value) === false) { note.textContent = kept(A.kept); n.value = store.name || ''; return; } note.textContent = about; n.value = store.name || ''; post(pl.id, arcLine(m.value)); push(pl.id, arcLine(m.value)); fill(); makeCard(pl); ok.textContent = 'SAVED'; setTimeout(function () { ok.textContent = 'SAVE'; }, 1200); });
      box.appendChild(f);
    }
    const acts = el('div', 'arc-acts'), sh = el('button', 'arc-btn', 'SHARE CARD'), tg = el('a', 'arc-btn', '#' + pl.tag + ' ↗');
    sh.addEventListener('click', function () { openShare(pl); }); if (!mine) sh.disabled = true;
    tg.href = 'https://www.instagram.com/explore/tags/' + pl.tag + '/'; tg.target = '_blank'; tg.rel = 'noopener noreferrer'; tg.title = 'Posts about this place on Instagram';
    acts.appendChild(sh); acts.appendChild(tg); box.appendChild(acts); box.appendChild(note);
    ui.appendChild(box); if (mine) makeCard(pl); setTimeout(function () { x.focus(); }, 30);
  }
  /* ---- the picture of the best run: taken at the moment a cleared stage sets a new best total at a place, kept small in this browser
     (for the six places played last, 800 dots on its longer side), and set on the card that is shared ---- */
  const SHOTS = 'ccg.arcade.shots.v1', shotImg = {};
  const shots = (function () {
    const o = {}; try { const j = JSON.parse(localStorage.getItem(SHOTS) || 'null'); if (j && typeof j === 'object') Object.keys(j).slice(0, 12).forEach(function (id) { const e = j[id]; if (e && typeof e.d === 'string' && e.d.length < 700000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(e.d)) o[id] = { d: e.d, s: Math.round(+e.s) || 0, k: Math.round(+e.k) || 0, t: +e.t || 0 }; }); } catch (e) { /* none kept */ }
    return o;
  })();
  function saveShots() {
    Object.keys(shots).sort(function (a, b) { return shots[b].t - shots[a].t; }).slice(6).forEach(function (id) { delete shots[id]; });
    for (let n = 0; n < 8; n++) { try { localStorage.setItem(SHOTS, JSON.stringify(shots)); return; } catch (e) { const ids = Object.keys(shots).sort(function (a, b) { return shots[a].t - shots[b].t; }); if (ids.length < 2) return; delete shots[ids[0]]; } }   /* no room in the browser: the oldest picture goes */
  }
  function snap(pid, s, k) {                          /* the globe and the game over it, as they are drawn in this frame */
    try {
      const gl = globe.renderer && globe.renderer.domElement, sc = Math.min(1, 800 / cv.width, 800 / cv.height), w = Math.max(2, Math.round(cv.width * sc)), h = Math.max(2, Math.round(cv.height * sc)), c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#050914'; x.fillRect(0, 0, w, h); if (gl && gl.width) x.drawImage(gl, 0, 0, w, h); x.drawImage(cv, 0, 0, w, h);
      let d = c.toDataURL('image/jpeg', 0.76); if (d.length > 260000) d = c.toDataURL('image/jpeg', 0.55); if (d.length > 330000 || d.indexOf('data:image/jpeg;base64,') !== 0) return false;
      shots[pid] = { d: d, s: s, k: k, t: Date.now() }; delete shotImg[pid]; saveShots(); return true;
    } catch (e) { return false; }
  }
  function shotOf(pid, then) {                        /* the kept picture as something a card can draw */
    const e = shots[pid]; if (!e) { then(null); return; } if (shotImg[pid] && shotImg[pid].t === e.t) { then(shotImg[pid].im); return; }
    const im = new Image(); im.onload = function () { shotImg[pid] = { t: e.t, im: im }; then(im); }; im.onerror = function () { then(null); }; im.src = e.d;
  }
  /* where the player stands on the board of a place, and who is next above */
  function rankOf(pid) { const t = boardOf(pid), me = store.name || 'PLAYER'; for (let i = 0; i < t.length; i++) if (t[i].n === me) return { r: i + 1, of: t.length, up: i > 0 ? t[i - 1] : null }; return null; }
  /* what this browser has won over the whole list: the trophies (newest first), the places under way, and the totals */
  function tally() {
    const won = [], part = []; let played = 0, stages = 0, score = 0, all = 0;
    ARC.places.forEach(function (p) { if (/^lab-/.test(p.id)) return; all++; const q = store.places[p.id]; if (!q) return; if (q.done) won.push(p); else if (q.k > 1) part.push(p); if (q.hs > 0) { played++; score += q.hs; stages += q.done ? (p.n || arcStages(p.id)) : (q.hg || 0); } });
    won.sort(function (a, b) { return (store.places[b.id].t || 0) - (store.places[a.id].t || 0); }); part.sort(function (a, b) { return prizeShare(info(b)) - prizeShare(info(a)); });
    return { won: won, part: part, played: played, stages: stages, score: score, all: all };
  }
  function cardBack(x, W, H, seed) {                 /* the night sky and the frame of a card */
    const rnd = arcRand(seed), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050914'); g.addColorStop(0.6, '#0b1730'); g.addColorStop(1, '#13233f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < Math.round(150 * H / 1350); i++) { const s = rnd() < 0.2 ? 6 : 3; K.rect(60 + Math.floor(rnd() * (W - 120) / 6) * 6, 60 + Math.floor(rnd() * (H - 120) / 6) * 6, s, s, rnd() < 0.3 ? '#7fe0ff' : rnd() < 0.5 ? '#ffe7b5' : '#5d7396'); }
    K.frame(24, 24, W - 48, H - 48, '#ffe7b5', 12); K.frame(48, 48, W - 96, H - 96, '#3a4c66', 6);
  }
  function fitText(t, x, y, max, big, least, col) {  /* a line in the middle, as large as its room allows */
    t = String(t); const up = arcPlain(t.toUpperCase()) ? t.toUpperCase() : t; let s = big; while (s > least && K.width(up, s) > max) s--; K.text(t, x, y, { a: 'c', s: s, c: col }); return s;
  }
  /* A card is 1080 dots wide: 1350 high as Instagram shows a post, or 1920 for a story, where the same card stands in the middle of the
     taller sheet, clear of what the app lays over the top and the foot. On it: the place and the game, the picture of the best run, the
     trophy (as much of it as is won), the record (stage, score, name, rank on the board, who is next above), and where to play. */
  function drawCard(pl, kind, shot) {
    const story = kind === 'story', c = document.createElement('canvas'), W = c.width = 1080, H = c.height = story ? 1920 : 1350, x = c.getContext('2d'), p = store.places[pl.id] || {}, done = !!p.done, def = prizeOf(pl), sh = done ? 1 : prizeShare(pl), rk = rankOf(pl.id), pw = def.rows[0].length, ph = def.rows.length;
    x.imageSmoothingEnabled = false; pen = x;
    try {
      cardBack(x, W, H, arcCrc(pl.id)); x.save(); if (story) x.translate(0, 285);
      K.text('CLIMATE CRISIS GLOBE', W / 2, 74, { a: 'c', s: 4, c: '#9fb6d4' }); K.text('RETRO ARCADE', W / 2, 114, { a: 'c', s: 8, c: '#ffe7b5' });
      const sc = fitText(pl.name || 'SOMEWHERE ON EARTH', W / 2, 196, W - 170, 9, 4, '#fff'); K.text(pl.game, W / 2, 196 + sc * 7 + 18, { a: 'c', s: 5, c: '#7fe0ff' });
      const top = 196 + sc * 7 + 18 + 35 + 24, nameY = 1118, room = nameY - 20 - top;
      const stats = function (cx, y, max, wide) {     /* the record */
        K.text(done ? 'ALL ' + pl.n + ' STAGES CLEAR' : 'STAGE ' + (p.hg || 0) + ' OF ' + pl.n, cx, y, { a: 'c', s: wide ? 6 : 5, c: done ? '#ffd76a' : '#7dff9b' }); y += wide ? 64 : 54;
        const ss = fitText('SCORE ' + fmt(p.hs || 0), cx, y, max, wide ? 10 : 8, 5, '#fff'); y += ss * 7 + 24;
        if (store.name) { const ns = fitText('@' + store.name, cx, y, max, wide ? 7 : 6, 3, '#ffd76a'); y += ns * 7 + 20; }
        if (rk) { K.text('RANK ' + rk.r + ' OF ' + rk.of, cx, y, { a: 'c', s: 5, c: '#7fe0ff' }); y += 52; if (rk.up) { fitText('NEXT TO BEAT: @' + rk.up.n + '  ' + fmt(rk.up.s), cx, y, max, 3, 2, '#9fb6d4'); y += 36; } }
        K.text('SOUVENIRS ' + giftsOf(pl) + '/' + (pl.n - 1) + '   TROPHIES ' + tally().won.length, cx, y, { a: 'c', s: 3, c: '#b98cff' });
      };
      const trophy = function (cx, cy, box) { const ps = Math.max(2, Math.floor(box / Math.max(pw, ph))); drawPrize(def, cx, cy, ps, sh); };
      const pic = function (bx, by, bw, bh) {         /* the picture of the best run, whole, in a frame with a label */
        const k = Math.min(bw / shot.width, bh / shot.height), w = Math.round(shot.width * k), h = Math.round(shot.height * k), px = Math.round(bx + (bw - w) / 2), py = Math.round(by + (bh - h) / 2), e = shots[pl.id];
        K.rect(px - 10, py - 10, w + 20, h + 20, '#ffe7b5'); K.rect(px - 4, py - 4, w + 8, h + 8, '#050914'); x.imageSmoothingEnabled = true; x.drawImage(shot, px, py, w, h); x.imageSmoothingEnabled = false;
        const lab = 'BEST RUN' + (e && e.k ? ' - STAGE ' + e.k : ''); K.rect(px - 10, py - 10, K.width(lab, 3) + 26, 41, '#ffe7b5'); K.text(lab, px + 3, py, { s: 3, c: '#050914', sh: null });
      };
      if (shot && shot.width >= shot.height) {         /* a wide picture: above; the trophy and the record side by side below it */
        const hh = Math.min(430, room - 330); pic(82, top + 10, W - 164, hh - 10); const y2 = top + hh + 34; trophy(232, y2 + 150, 300); stats(W / 2 + 170, y2 + 6, 580, false);
      } else if (shot) {                               /* a tall picture, from a phone: at the left; the trophy and the record at the right */
        pic(82, top + 10, 390, room - 30); trophy(W / 2 + 216, top + 150, 280); stats(W / 2 + 216, top + 318, 520, false);
      } else { trophy(W / 2, top + 205, 400); stats(W / 2, top + 432, W - 180, true); }   /* no picture: the trophy large, the record under it */
      fitText(done ? 'TROPHY: ' + def.name : 'TROPHY ' + Math.round(sh * 100) + '% - CLEAR ALL ' + pl.n + ' STAGES TO WIN IT', W / 2, nameY, W - 150, 4, 2, '#b98cff');
      K.text('PLAY IT: CLIMATE.SESU.AI', W / 2, 1182, { a: 'c', s: 6, c: '#ffe7b5' }); K.text('#SESUARCADE  #' + pl.tag.toUpperCase(), W / 2, 1246, { a: 'c', s: 3, c: '#7f93b3' });
      x.restore();
    } finally { pen = ctx; }
    return c;
  }
  function drawCabinet(kind) {                        /* a card of the trophies this browser has won: the twenty newest, then those under way */
    const story = kind === 'story', c = document.createElement('canvas'), W = c.width = 1080, H = c.height = story ? 1920 : 1350, x = c.getContext('2d'), st = tally(); x.imageSmoothingEnabled = false; pen = x;
    try {
      cardBack(x, W, H, arcCrc('trophies' + (store.name || ''))); x.save(); if (story) x.translate(0, 285);
      K.text('CLIMATE CRISIS GLOBE', W / 2, 74, { a: 'c', s: 4, c: '#9fb6d4' }); K.text('RETRO ARCADE', W / 2, 114, { a: 'c', s: 8, c: '#ffe7b5' });
      fitText(store.name ? '@' + store.name : 'MY TROPHIES', W / 2, 198, W - 180, 8, 4, '#ffd76a');
      K.text('TROPHIES ' + st.won.length + ' OF ' + st.all + '   PLACES ' + st.played + '   STAGES ' + st.stages, W / 2, 274, { a: 'c', s: 3, c: '#7fe0ff' }); fitText('TOTAL ' + fmt(st.score), W / 2, 312, W - 180, 5, 3, '#fff');
      const show = st.won.concat(st.part).slice(0, 20), n = show.length, per = n <= 3 ? Math.max(1, n) : n <= 8 ? 4 : 5, lines = Math.ceil(n / per), named = n <= 3;   /* a few stand large in a row, with their names; many fill a grid */
      const ps = Math.max(4, Math.min(22, Math.floor(Math.min((936 / per - 24) / 19, (770 / Math.max(1, lines) - (named ? 70 : 34)) / 20)))), cw = Math.floor(936 / per), chh = 20 * ps + (named ? 70 : 34), y0 = 372 + Math.max(0, (770 - lines * chh) / 2);
      show.forEach(function (q, i) {
        const pl = info(q), sh = prizeShare(pl), def = prizeOf(pl), row = Math.floor(i / per), inRow = Math.min(per, n - row * per), cx = W / 2 + (i % per - (inRow - 1) / 2) * cw, cy = y0 + row * chh + 10 * ps;
        drawPrize(def, cx, cy, ps, sh); if (named) fitText(sh < 1 ? Math.round(sh * 100) + '% - ' + q.name : def.name, cx, cy + 10 * ps + 16, cw - 20, 3, 2, sh < 1 ? '#9fb6d4' : '#b98cff'); else if (sh < 1) K.text(Math.round(sh * 100) + '%', cx, cy + 10 * ps + 6, { a: 'c', s: 2, c: '#9fb6d4' });
      });
      if (!show.length) { K.text('NO TROPHY YET', W / 2, 640, { a: 'c', s: 7, c: '#9fb6d4' }); K.text('CLEAR THE LAST STAGE OF A PLACE TO WIN ITS TROPHY', W / 2, 720, { a: 'c', s: 3, c: '#7f93b3' }); }
      K.text('PLAY IT: CLIMATE.SESU.AI', W / 2, 1182, { a: 'c', s: 6, c: '#ffe7b5' }); K.text('#SESUARCADE', W / 2, 1246, { a: 'c', s: 3, c: '#7f93b3' });
      x.restore();
    } finally { pen = ctx; }
    return c;
  }
  function linkOf(pl) {                               /* where a card leads: the place, and the total to beat there */
    const p = store.places[pl.id] || {}; return SITE + '?play=' + encodeURIComponent(pl.listed === false ? pl.gid + '@' + pl.lon.toFixed(4) + ',' + pl.lat.toFixed(4) : pl.id) + (store.name && p.hs > 0 ? '&vs=' + encodeURIComponent(store.name) + '~' + Math.round(p.hs) : '');
  }
  function cardKey(pl, kind) { const p = store.places[pl.id] || {}, e = shots[pl.id], rk = rankOf(pl.id); return [pl.id, p.hs || 0, p.hg || 0, p.k || 0, p.done || 0, store.name, kind || 'post', e ? e.t : 0, rk ? rk.r + '/' + rk.of : ''].join('|'); }
  function makeCard(pl, then, kind) {                 /* the card is made ahead of the press on SHARE, so that the share sheet can open at once */
    kind = kind || 'post'; const key = cardKey(pl, kind); if (A.card && A.card.key === key) { if (then) then(A.card); return; }
    const p = store.places[pl.id] || {}, rk = rankOf(pl.id), cap = arcCaption({ done: !!p.done, k: p.hg || 0, n: pl.n, game: pl.game, place: pl.name, s: p.hs || 0, name: store.name, tag: pl.tag, url: linkOf(pl), rank: rk ? rk.r : 0, prize: p.done ? prizeOf(pl).name : '' });
    shotOf(pl.id, function (im) {
      try { drawCard(pl, kind, im).toBlob(function (blob) { if (!blob) { if (then) then(null); return; } A.card = { key: key, blob: blob, cap: cap, name: 'sesuarcade-' + pl.id + (kind === 'story' ? '-story' : '') + '.png', title: pl.game + ' - ' + pl.name, link: linkOf(pl) }; if (then) then(A.card); }, 'image/png'); } catch (e) { if (then) then(null); }
    });
  }
  function makeCabinet(then, kind) {
    const st = tally(), cap = 'MY TROPHIES: ' + st.won.length + ' OF ' + st.all + ' - CLIMATE CRISIS GLOBE ARCADE\nTOTAL ' + fmt(st.score) + ' OVER ' + st.played + (st.played === 1 ? ' PLACE' : ' PLACES') + (store.name ? ' - @' + store.name : '') + '\nCan you win more? ' + SITE + '\n#sesuarcade @' + ARC_SESU;
    try { drawCabinet(kind).toBlob(function (blob) { then(blob ? { key: 'trophies', blob: blob, cap: cap, name: 'sesuarcade-my-trophies' + (kind === 'story' ? '-story' : '') + '.png', title: 'My trophies - Climate Crisis Globe arcade', link: SITE } : null); }, 'image/png'); } catch (e) { then(null); }
  }
  /* ---- sharing: a panel with the picture, the words that go with it, and the ways out. A page cannot post to Instagram by itself: on a
     phone the picture goes to the phone's share sheet, where Instagram is one of the choices; on a computer it is saved, to be posted by
     hand. What is copied goes with the picture: for a post the words, since Instagram takes a picture from the sheet but not its caption;
     for a story the link, since a story has no caption and a link written in a caption is not one that can be tapped, while the Link
     sticker of a story is. COPY LINK copies the link at any time. ---- */
  function closeShare() {
    const b = ui.querySelector('.arc-share'); if (b) { if (b._url) URL.revokeObjectURL(b._url); b.remove(); } A.panel = false; ui.classList.remove('paneled'); K.keys = {}; K.hits = {}; if (A.on && A.phase === 'clear') A.t = Math.min(A.t, 1);   /* back at a cleared stage: time to choose again */
    if (A.on) { try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ } } else if (A.back) openMenu(); else closeMenu();
  }
  function openShare(pl, which) {
    ui.querySelectorAll('.arc-share,.arc-board').forEach(function (o) { o.remove(); }); const menu = ui.querySelector('.arc-list'); if (!A.on) { A.back = A.back || !!menu; if (menu) menu.remove(); } ui.hidden = false; A.panel = true; ui.classList.add('paneled');
    const mine = !!pl && (store.places[pl.id] || {}).hs > 0, S = { which: which === 'trophies' || !mine ? 'trophies' : 'result', kind: 'post', card: null };
    const box = el('div', 'arc-list arc-share'), h = el('h2', null, 'SHARE'), x = el('button', 'arc-btn', '×'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Share on Instagram'); x.style.marginTop = '0'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closeShare); h.appendChild(x); box.appendChild(h);
    const tabs = el('div', 'arc-acts'), tR = el('button', 'arc-btn', 'THIS RESULT'), tT = el('button', 'arc-btn', 'MY TROPHIES'), tP = el('button', 'arc-btn', 'POST 4:5'), tS = el('button', 'arc-btn', 'STORY 9:16');
    const img = el('img', 'arc-shot'), ta = el('textarea', 'arc-cap'), acts = el('div', 'arc-acts'), bS = el('button', 'arc-btn big', 'SHARE ↗ INSTAGRAM'), bD = el('button', 'arc-btn', 'SAVE PICTURE'), bC = el('button', 'arc-btn', 'COPY WORDS'), bL = el('button', 'arc-btn', 'COPY LINK'), ig = el('a', 'arc-btn', 'OPEN INSTAGRAM ↗'), note = el('p', 'arc-note');
    img.alt = 'The picture to post'; ta.rows = 6; ta.spellcheck = false; ta.setAttribute('aria-label', 'The words to post with the picture'); ig.href = 'https://www.instagram.com/'; ig.target = '_blank'; ig.rel = 'noopener noreferrer';
    const file = function (cd) { try { const f = new File([cd.blob], cd.name, { type: 'image/png' }); return navigator.canShare && navigator.canShare({ files: [f] }) ? f : null; } catch (e) { return null; } };
    const put = function (text) { try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(function () { /* fine */ }); return; } } catch (e) { /* the old way below */ } try { const keep = ta.value; ta.value = text; ta.select(); document.execCommand('copy'); ta.value = keep; } catch (e) { /* the words stay in the box, to be copied by hand */ } };
    const story = function () { return S.kind === 'story'; }, copy = function () { put(story() && S.card ? S.card.link : ta.value); };   /* what goes with the picture: the caption of a post, the link for the Link sticker of a story */
    const save = function () { const cd = S.card; if (!cd) return; const a = document.createElement('a'), url = URL.createObjectURL(cd.blob); a.href = url; a.download = cd.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); copy(); note.textContent = story() ? 'The picture is saved and the link is copied. Open Instagram, start a new story with the picture, add a Link sticker and paste the link.' : 'The picture is saved and the words are copied. Open Instagram, start a new post with the picture, and paste the words.'; };
    const give = function () { const cd = S.card, f = cd && file(cd); if (!cd) return; copy(); if (!f) { save(); return; } navigator.share({ files: [f], title: cd.title, text: ta.value }).then(function () { note.textContent = story() ? 'Shared. The link is copied too: in the story, add a Link sticker and paste it.' : 'Shared. The words are copied too: paste them as the caption.'; }, function (e) { if (!e || e.name !== 'AbortError') save(); }); };
    const fresh = function () {
      const tok = S.seq = (S.seq || 0) + 1;           /* a card that comes late, after another was asked for, is not the one to show */
      S.card = null; bS.disabled = bD.disabled = bC.disabled = bL.disabled = true; note.textContent = 'Making the picture...'; tR.classList.toggle('on', S.which === 'result'); tT.classList.toggle('on', S.which === 'trophies'); tP.classList.toggle('on', S.kind === 'post'); tS.classList.toggle('on', S.kind === 'story');
      const got = function (cd) {
        if (!box.isConnected || tok !== S.seq) return; if (!cd) { note.textContent = 'The picture could not be made here.'; return; }
        S.card = cd; if (box._url) URL.revokeObjectURL(box._url); box._url = URL.createObjectURL(cd.blob); img.src = box._url; ta.value = cd.cap; bD.disabled = bC.disabled = bL.disabled = false; const f = file(cd); bS.disabled = !f; bS.hidden = !f;
        note.textContent = f ? (story() ? 'SHARE opens the share sheet of your device: choose Instagram, then Story. The link is copied when you press it: add a Link sticker and paste it, so that friends can tap through to this place. ' : 'SHARE opens the share sheet of your device: choose Instagram. The words are copied when you press it: paste them as the caption. ') + 'Nothing is posted for you, and nothing is sent anywhere before you choose.'
          : (story() ? 'Save the picture, then post it as a story on Instagram yourself; the link is copied with it, for a Link sticker. ' : 'Save the picture, then post it on Instagram yourself; the words are copied with it. ') + 'On a phone a SHARE button opens the share sheet instead. Nothing is posted for you.';
      };
      if (S.which === 'result') makeCard(pl, got, S.kind); else makeCabinet(got, S.kind);
    };
    tR.addEventListener('click', function () { S.which = 'result'; fresh(); }); tT.addEventListener('click', function () { S.which = 'trophies'; fresh(); }); tP.addEventListener('click', function () { S.kind = 'post'; fresh(); }); tS.addEventListener('click', function () { S.kind = 'story'; fresh(); });
    bS.addEventListener('click', give); bD.addEventListener('click', save); bC.addEventListener('click', function () { put(ta.value); bC.textContent = 'COPIED'; setTimeout(function () { bC.textContent = 'COPY WORDS'; }, 1200); });
    bL.addEventListener('click', function () { if (!S.card) return; put(S.card.link); bL.textContent = 'COPIED'; setTimeout(function () { bL.textContent = 'COPY LINK'; }, 1200); note.textContent = 'The link is copied. In a story, add a Link sticker and paste it; in a message, paste it as it is.'; });
    if (mine) tabs.appendChild(tR); tabs.appendChild(tT); tabs.appendChild(tP); tabs.appendChild(tS); box.appendChild(tabs); box.appendChild(img); box.appendChild(ta);
    acts.appendChild(bS); acts.appendChild(bD); acts.appendChild(bC); acts.appendChild(bL); acts.appendChild(ig); box.appendChild(acts); box.appendChild(note);
    ui.appendChild(box); fresh(); setTimeout(function () { (bS.hidden ? bD : bS).focus(); }, 60);
  }
  function share(pl) { openShare(pl); }
  /* ---- the trophies of this browser, as a list: those won, and those under way with how much of them is won ---- */
  function prizeCanvas(def, sc, sh) {
    const rows = def.rows, hh = rows.length, w = rows[0].length, c = document.createElement('canvas'), x = c.getContext('2d'), cut = Math.round(hh * (1 - sh)); c.width = w * sc; c.height = hh * sc;
    for (let r = 0; r < hh; r++) for (let i = 0; i < w; i++) { const ch = rows[r][i]; if (ch !== '.' && ch !== ' ') { x.fillStyle = r >= cut ? (def.pal[ch] || '#fff') : '#1c2740'; x.fillRect(i * sc, r * sc, sc, sc); } }
    return c;
  }
  function openTrophies() {
    ui.querySelectorAll('.arc-share,.arc-board').forEach(function (o) { o.remove(); }); const menu = ui.querySelector('.arc-list'); if (!A.on) { A.back = !!menu; if (menu) menu.remove(); } ui.hidden = false; A.panel = true; ui.classList.add('paneled');
    const st = tally(), box = el('div', 'arc-list arc-board arc-cab'), h = el('h2', null, 'MY TROPHIES'), x = el('button', 'arc-btn', '×'), grid = el('div', 'arc-grid');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'My trophies'); x.style.marginTop = '0'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closeBoard); h.appendChild(x); box.appendChild(h);
    box.appendChild(el('p', 'arc-sub', st.won.length + ' of ' + st.all + ' won · ' + st.played + (st.played === 1 ? ' place' : ' places') + ' played · total ' + fmt(st.score)));
    st.won.concat(st.part).forEach(function (p) {
      const pl = info(p), s = prizeShare(pl), def = prizeOf(pl), b = el('button', 'arc-cell'), cap = el('span', null, s >= 1 ? def.name : Math.round(s * 100) + '% · ' + p.name); b.title = (s >= 1 ? def.name + ' · ' : '') + p.name + ' · ' + pl.game;
      b.appendChild(prizeCanvas(def, 4, s)); b.appendChild(cap); b.addEventListener('click', function () { openBoard(pl); }); grid.appendChild(b);
    });
    if (!st.won.length && !st.part.length) grid.appendChild(el('p', 'arc-note', 'No trophy yet. Every place of the list has one of its own: clear the last stage of a place to win it. It shows from the ground up as you climb the ladder.'));
    box.appendChild(grid); const acts = el('div', 'arc-acts'), sh = el('button', 'arc-btn', 'SHARE MY TROPHIES'); sh.addEventListener('click', function () { openShare(null, 'trophies'); }); acts.appendChild(sh); box.appendChild(acts);
    box.appendChild(el('p', 'arc-note', 'There are ' + st.all + ' places, and no two have the same trophy. A trophy opens the board of its place.'));
    ui.appendChild(box); setTimeout(function () { x.focus(); }, 30);
  }

  /* ---- coins: where a game waits near the point in view ---- */
  const ICON = {
    paddle: { rows: ['...........', '.aaa.bbb.cc', '.aaa.bbb.cc', '...........', '.dd.eee.fff', '.dd.eee.fff', '...........', '.....o.....', '...........', '..wwwwwww..', '..wwwwwww..'], pal: { a: '#ff5d5d', b: '#ffd84d', c: '#6be675', d: '#4dd0ff', e: '#b98cff', f: '#ff9f43', o: '#fff', w: '#ffe7b5' } },
    sphere: { rows: ['....ooo....', '..ooooooo..', '.ooowwwooo.', '.oowwkwwoo.', 'ooowwkwwooo', 'oooowwwoooo', '.ooooooooo.', '.ooooooooo.', '..ooooooo..', '....ooo....', '.ggggggggg.'], pal: { o: '#4d7cff', w: '#fff', k: '#0a1020', g: '#3a4c66' } },
    duel: { rows: ['.....r.....', '....rwr....', '....www....', '....wbw....', '....www....', '...rwwwr...', '...r.y.r...', '.....y.....', '....yyy....', '.ggggggggg.', '.ggggggggg.'], pal: { r: '#ff5d5d', w: '#eef3fa', b: '#4dd0ff', y: '#ffd84d', g: '#3a4c66' } },
    sudoku: { rows: ['wwwwwwwwwww', 'w..w..w..ww', 'w.9w..w.1ww'.replace('9', 'y').replace('1', 'c'), 'wwwwwwwwwww', 'w..w.yw..ww', 'w.cw..w..ww', 'wwwwwwwwwww', 'w..w..w.yww', 'wy.w.cw..ww', 'wwwwwwwwwww', '...........'], pal: { w: '#cfe0f5', y: '#ffd84d', c: '#4dd0ff' } },
    pilot: { rows: ['.....w.....', '.....w.....', '....www....', '....wbw....', '.wwwwwwwww.', 'wwwwwwwwwww', '....www....', '....www....', '...wwwww...', '..ww.w.ww..', '...........'], pal: { w: '#eef3fa', b: '#4dd0ff' } }
  };
  const iconUrl = {};
  function icon(kind) {
    if (iconUrl[kind]) return iconUrl[kind]; const d = ICON[kind] || ICON.paddle, c = document.createElement('canvas'); c.width = c.height = 52; const x = c.getContext('2d');
    x.fillStyle = '#ffd76a'; x.fillRect(4, 0, 44, 52); x.fillRect(0, 4, 52, 44); x.fillStyle = '#0a1020'; x.fillRect(4, 4, 44, 44);
    for (let r = 0; r < 11; r++) for (let i = 0; i < 11; i++) { const ch = d.rows[r][i]; if (ch && ch !== '.') { x.fillStyle = d.pal[ch] || '#fff'; x.fillRect(4 + i * 4, 4 + r * 4, 4, 4); } }
    return (iconUrl[kind] = c.toDataURL());
  }
  const coins = [];                                  /* { key, id, venue, el } */
  function setCoins(list) {
    const keep = {}; list.forEach(function (c) { keep[c.key] = c; });
    for (let i = coins.length - 1; i >= 0; i--) if (!keep[coins[i].key] || keep[coins[i].key].id !== coins[i].id) { coins[i].el.remove(); coins.splice(i, 1); } else { coins[i].venue = keep[coins[i].key].venue; delete keep[coins[i].key]; }
    Object.keys(keep).forEach(function (k) {
      const c = keep[k], b = document.createElement('button'); b.className = 'coin'; b.style.backgroundImage = 'url(' + icon(ARC.games[c.id].icon) + ')';
      b.setAttribute('aria-label', 'Play ' + ARC.games[c.id].title + (c.venue.name ? ' at ' + c.venue.name : '')); b.title = ARC.games[c.id].title;
      b.addEventListener('click', function () { start(c.id, c.venue, c.key); }); coinBox.appendChild(b); c.el = b; coins.push(c);
    });
  }
  function look() {                                  /* which games wait around the point in view */
    const v = globe.view, list = [], b = globe.buildings ? globe.buildings() : null; if (!globe.streets) return;
    const near = function (lon, lat) { return Math.hypot((((lon - v.lon) % 360 + 540) % 360 - 180) * Math.cos(v.lat * DEG), lat - v.lat) * 111195; };
    ARC.venues(globe, v, near, b).forEach(function (c) { list.push(c); });
    list.sort(function (p, q) { return p.d - q.d; });
    const pick = [], per = {}; list.forEach(function (c) { const k = ARC.games[c.id].icon; per[k] = (per[k] || 0) + 1; if (per[k] <= (k === 'paddle' ? 2 : 1) && pick.length < 9) pick.push(c); });   /* the nearest of each kind; two landmarks at most; a campus can have many kinds */
    setCoins(pick);
    if (A.pending) {
      /* a flight from far away ends at the imagery: once the street map has started, go on down to where the game waits */
      if (!v.fly && near(A.pending.lon, A.pending.lat) < 6000 && v.goal.range > A.pending.range * 1.05) v.goal.range = A.pending.range;
      const want = A.pending, kind = function (c) { return c.id === want.id || ARC.games[c.id].icon === want.kind; }, hit = (want.pid ? list.filter(function (c) { return c.venue.pid === want.pid; })[0] : null) || list.filter(kind)[0];
      if (hit && near(want.lon, want.lat) < 3000 && !v.fly) (A.on ? begin : start)(ARC.games[want.id] && hit.id !== want.id && ARC.games[want.id].icon === ARC.games[hit.id].icon ? want.id : hit.id, hit.venue, hit.key);
      else if (performance.now() > want.until) A.pending = null;
    }
  }
  function placeCoins() {
    for (let i = 0; i < coins.length; i++) { const c = coins[i], p = globe.at(c.venue.lon, c.venue.lat, (c.venue.h || 0) + 12, at2); c.el.style.display = p && at2[0] > 20 && at2[0] < A.cw - 20 && at2[1] > 70 && at2[1] < A.ch - 40 ? '' : 'none'; if (p) c.el.style.transform = 'translate(' + at2[0].toFixed(1) + 'px,' + at2[1].toFixed(1) + 'px)'; }
  }
  globe.onGame = function (dt) {
    if (A.on) { frame(dt); return; }
    if (++A.tick % 20 === 0) { const s = globe.size(); A.cw = s[0]; A.ch = s[1]; look(); }
    if (coins.length) placeCoins();
  };

  /* ---- the list of places: fly to one and the game starts when it has loaded ---- */
  function go(p, wait) {
    closeMenu(); const r = p.range || (ARC.games[p.g].icon === 'pilot' ? 0.002 : 0.0006);
    A.pending = { id: p.g, kind: ARC.games[p.g].icon, pid: p.id, lon: p.lon, lat: p.lat, range: r, until: performance.now() + (wait || 60000) };
    globe.view.auto = false; globe.flyTo(p.lon, p.lat, r, {});
  }
  function play(q, vs) {                              /* a link to a place: its name in the list, or a game and a point (pilot@126.44,37.46); vs: whose total to beat there */
    const p = ARC.places.filter(function (x) { return x.id === q; })[0]; if (p) { const c = arcVs(vs); A.vs = c ? { pid: p.id, n: c.n, s: c.s } : null; go(p); return true; }
    const m = /^([a-z0-9]+)@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(q || ''); if (!m || !ARC.games[m[1]] || Math.abs(+m[3]) > 85 || Math.abs(+m[2]) > 180) return false;
    go({ g: m[1], lon: +m[2], lat: +m[3] }); return true;
  }
  function info(p) { return { id: p.id, n: p.n || arcStages(p.id), tag: arcTag(p.id), gid: p.g, game: ARC.games[p.g].title, name: p.name, lon: p.lon, lat: p.lat, listed: true }; }
  function closeMenu() { if (!A.on) { ui.hidden = true; ui.textContent = ''; A.panel = false; ui.classList.remove('paneled'); } }
  function openMenu() {
    if (A.on) return; ui.hidden = false; ui.textContent = ''; A.panel = false; ui.classList.remove('paneled');
    const box = el('div', 'arc-list'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Arcade');
    const h = el('h2', null, 'ARCADE'), x = el('button', 'arc-btn', '×'); x.style.marginTop = '0'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closeMenu); h.appendChild(x); box.appendChild(h);
    const v0 = globe.view, here = { id: null, lon: v0.lon, lat: v0.lat }, nx = nextStop(here);
    if (nx) {                                        /* the trip: from where the globe looks to the nearest game, and on from there */
      const row = el('div', 'arc-row'), t = el('button', 'go trip'); t.appendChild(el('span', null, '✈ TRIP · nearest game: ' + nx.p.name)); t.appendChild(el('b', null, far(nx.km).toLowerCase()));
      t.addEventListener('click', function () { store.trip = true; saveStore(); flyOn(here); }); row.appendChild(t); box.appendChild(row);
    }
    { const st = tally(), row = el('div', 'arc-row'), t = el('button', 'go'); t.appendChild(el('span', null, '🏆 MY TROPHIES')); t.appendChild(el('b', null, st.won.length + ' / ' + st.all)); t.addEventListener('click', openTrophies); row.appendChild(t); box.appendChild(row); }
    const begun = {}; Object.keys(store.places).forEach(function (id) { const pr = store.places[id]; if (pr && (pr.k > 1 || pr.done)) begun[id] = true; });
    const menu = arcMenu(ARC.places, begun, v0.lon, v0.lat, 24);
    menu.rows.forEach(function (r) {                   /* a place: how far it is, the stage that is due there, and its board */
      const p = r.p, pl = info(p), pr = store.places[p.id], row = el('div', 'arc-row'), b = el('button', 'go'), bd = el('button', 'brd', 'BOARD');
      b.appendChild(el('span', null, p.name + ' · ' + pl.game)); b.appendChild(el('i', null, far(r.km).toLowerCase())); b.appendChild(el('b', null, pr && pr.done && pr.k > pl.n ? 'ALL ' + pl.n : pr && pr.k > 1 ? 'ST ' + pr.k + '/' + pl.n : '▶'));
      b.addEventListener('click', function () { go(p); }); bd.setAttribute('aria-label', 'Board of ' + p.name); bd.addEventListener('click', function () { openBoard(pl); }); row.appendChild(b); row.appendChild(bd); box.appendChild(row);
    });
    if (menu.more) box.appendChild(el('p', 'arc-note', 'These are the places you have begun and the nearest to where the globe looks. ' + menu.more + ' more are farther away: the magnifier finds any of them by its name.'));
    const note = el('p', 'arc-note', 'Every place has a ladder of 10 to 20 stages, each harder than the last and worth a quarter more; the stage you reached is kept in this browser. Pick up what lies about in a game, win a souvenir with every cleared stage, and with the last the trophy of the place: every place has one of its own, and SHARE makes a card of your result for Instagram. After a cleared stage a card says something about the climate there, and you can stay for the next stage or fly on to the nearest place. Coins also wait on the map: zoom in on a wide landmark, an airport, a street grid or a launch pad. The magnifier finds a place by its name and flies you there.' + (store.name ? ' You play as @' + store.name + '.' : '')); box.appendChild(note);
    if (store.name) {                                /* another name: the lines already on the boards of this browser go with it */
      const ch = el('button', 'arc-btn', 'Change name'); ch.addEventListener('click', function () { ch.replaceWith(nameForm(openMenu)); }); box.appendChild(ch);
    }
    ui.appendChild(box); const first = box.querySelector('.go') || x; setTimeout(function () { first.focus(); }, 30);
  }
  function closePanel() { if (ui.querySelector('.arc-share')) closeShare(); else closeBoard(); }
  ui.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !A.on) { if (ui.querySelector('.arc-share,.arc-board')) closePanel(); else closeMenu(); } });

  K.icons = ICON;                                    /* games2.js adds the coins of its games */
  const ARC = arcadeGames(K, A);
  return { start: start, stop: stop, openMenu: openMenu, openBoard: openBoard, openShare: openShare, openTrophies: openTrophies, play: play, share: share, snap: snap, shots: shots, prizeOf: prizeOf, drawCabinet: drawCabinet, tally: tally, state: A, games: ARC.games, kit: K, look: look, store: store, places: ARC.places, lib: ARC, drawCard: drawCard, flyOn: flyOn, flyTo: flyTo, cruise: cruise, trip: trip, giftsOf: giftsOf,
    own: function (v) { if (v !== undefined) { if (v) store.own = true; else delete store.own; saveStore(); } return store.own === true; } };   /* whether the keeper named this browser as one of SESU's own (the keeper's view sets it) */
}
