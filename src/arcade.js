/* The arcade: small retro games played on the map itself. A game takes a real place (a wide landmark, a street grid, an airport, a launch pad,
   the Sphere in Las Vegas), holds the camera there and draws its own pixels over the map; where it can, it moves the real thing. Scores stay
   in the visitor's browser under the name they give, shown as @name.

   createArcade(globe, { canvas, ui, coins }) returns { start, stop, openMenu, state, games, kit }. The games themselves are in games.js. */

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

/* the visitor's name: letters and digits of any script, at most 12, shown with an @ */
function arcName(s) { const m = String(s || '').normalize('NFC').replace(/^@+/, '').match(/[\p{L}\p{N}_.\-]/gu); return (m ? m.join('') : '').slice(0, 12) || 'PLAYER'; }
/* a score table: the eight best of a game, best first; the same name keeps only its best at a place */
function arcAdd(table, entry) {
  const t = (table || []).filter(function (e) { return !(e.n === entry.n && e.v === entry.v && e.s <= entry.s); });
  if (!t.some(function (e) { return e.n === entry.n && e.v === entry.v; })) t.push(entry);
  t.sort(function (a, b) { return b.s - a.s || a.t - b.t; }); t.length = Math.min(t.length, 8); return t;
}
/* east and north of a point in metres, and back */
function arcEnu(lon0, lat0, lon, lat) { const R = 6371008.8, D = Math.PI / 180; return [(((lon - lon0) % 360 + 540) % 360 - 180) * D * R * Math.cos(lat0 * D), (lat - lat0) * D * R]; }
function arcLL(lon0, lat0, e, n) { const R = 6371008.8, D = Math.PI / 180; return [lon0 + e / (R * Math.cos(lat0 * D)) / D, lat0 + n / R / D]; }
/* which landmark can be a paddle: wider than tall, wide enough to catch a ball, and all of it in one piece */
function arcWide(m) { return !!m && m.grp > 0 && m.whole === 1 && m.len >= 55 && m.len >= 1.2 * m.h && m.len <= 700; }

function createArcade(globe, O) {
  const cv = O.canvas, ctx = cv.getContext('2d'), ui = O.ui, coinBox = O.coins, RE = 6371008.8, DEG = Math.PI / 180;
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const A = { on: false, id: null, game: null, st: null, phase: 'idle', t: 0, venue: null, cam: null, mute: false, pending: null, tick: 0, shake: 0, dpr: 1, W: 1, H: 1, readyT: 0, best: 0, rank: -1, asked: false };
  const K = { u: 3, W: 1, H: 1, t: 0, keys: {}, hits: {}, ptr: { x: 0, y: 0, down: false, tap: false, id: -1 }, globe: globe, coarse: coarse };

  /* ---- drawing ---- */
  K.rect = function (x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  K.frame = function (x, y, w, h, c, t) { t = t || K.u; K.rect(x, y, w, t, c); K.rect(x, y + h - t, w, t, c); K.rect(x, y, t, h, c); K.rect(x + w - t, y, t, h, c); };
  K.width = function (s, sc) { sc = sc || K.u; if (arcPlain(s)) return s.length * 6 * sc - sc; ctx.font = '700 ' + Math.round(8.5 * sc) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif'; return ctx.measureText(s).width; };
  /* text: pixel signs for plain text, the page's font for anything else. o: s size of a dot, c colour, a 'l' | 'c' | 'r', sh shadow colour */
  K.text = function (str, x, y, o) {
    o = o || {}; const sc = o.s || K.u, s = String(str), w = K.width(arcPlain(s.toUpperCase()) ? s.toUpperCase() : s, sc); let px = o.a === 'c' ? x - w / 2 : o.a === 'r' ? x - w : x; px = Math.round(px); y = Math.round(y);
    if (!arcPlain(s.toUpperCase())) {
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      if (o.sh !== null) { ctx.fillStyle = o.sh || '#05080f'; ctx.fillText(s, px + sc, y + sc - sc); } ctx.fillStyle = o.c || '#fff'; ctx.fillText(s, px, y - sc); return w;
    }
    const up = s.toUpperCase();
    for (let pass = o.sh === null ? 1 : 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? (o.c || '#fff') : (o.sh || '#05080f'); const off = pass ? 0 : sc;
      for (let i = 0; i < up.length; i++) { const g = ARC_FONT[up[i]] || ARC_FONT['?']; for (let r = 0; r < 7; r++) { const row = g[r]; if (!row) continue; for (let b = 0; b < 5; b++) if (row & (16 >> b)) ctx.fillRect(px + (i * 6 + b) * sc + off, y + r * sc + off, sc, sc); } }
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
    ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2)); return c;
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
    if (!A.on) return; if (e.target && e.target.tagName === 'INPUT') return;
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

  /* ---- scores: kept in this browser ---- */
  const store = { name: '', tables: {} };
  try { const j = JSON.parse(localStorage.getItem('ccg.arcade.v1') || 'null'); if (j && typeof j === 'object') { store.name = typeof j.name === 'string' ? j.name : ''; store.tables = j.tables && typeof j.tables === 'object' ? j.tables : {}; } } catch (e) { /* no storage: scores last for this visit */ }
  function saveStore() { try { localStorage.setItem('ccg.arcade.v1', JSON.stringify(store)); } catch (e) { /* fine */ } }
  K.best = function (id) { const t = store.tables[id]; return t && t.length ? t[0].s : 0; };

  /* ---- the screen ---- */
  function resize() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); A.dpr = dpr; K.W = A.W = Math.max(1, r.width); K.H = A.H = Math.max(1, r.height);
    cv.width = Math.round(A.W * dpr); cv.height = Math.round(A.H * dpr); K.u = A.W < 620 ? 2 : A.H < 620 ? 2 : A.W >= 1500 && A.H >= 850 ? 4 : 3; ctx.imageSmoothingEnabled = false; sprCache.clear(); setPads();
    K.narrow = A.W < 700; K.top = 10 + (K.narrow ? 36 : 18) * K.u;   /* the head lines end here */
    const lg = document.getElementById('sesu'), lr = lg ? lg.getBoundingClientRect() : null; K.rx = lr && lr.left > r.left + r.width / 2 ? lr.left - r.left - 12 : K.W - 12;   /* the right edge of the head line stays clear of the logo */
    const xb = ui.querySelector('.arc-x'); if (xb && lr) xb.style.top = Math.round(lr.bottom - r.top + 8) + 'px';
    if (A.on && A.game && A.game.resize && A.st) A.game.resize(A.st, K);
  }
  window.addEventListener('resize', function () { if (A.on) resize(); });
  let lines = null;
  function scan() {                                  /* the lines of an old screen */
    if (!lines || lines.h !== cv.height) { lines = document.createElement('canvas'); lines.width = 4; lines.h = lines.height = cv.height; const x = lines.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < cv.height; y += 3 * A.dpr) x.fillRect(0, y, 4, A.dpr); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lines, 0, 0, cv.width, cv.height); ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
  }
  K.dim = function (a) { ctx.fillStyle = 'rgba(4,8,18,' + a + ')'; ctx.fillRect(0, 0, K.W, K.H); };
  K.hud = function (score, lives, mid) {
    const u = K.u, pad = 12, small = Math.max(2, u - 1), sc = 'SCORE ' + String(Math.max(0, Math.round(score))).padStart(6, '0'), hi = 'HI ' + String(Math.max(A.best, Math.round(score))).padStart(6, '0');
    let hearts = ''; if (lives != null) for (let i = 0; i < Math.min(lives, 6); i++) hearts += '♥';
    K.text(A.game.title, pad, 10, { c: '#ffe7b5', s: u });
    if (K.narrow) {                                  /* a phone held upright: the title, the place, the score, and what the game counts, one under the other */
      if (hearts) K.text(hearts, K.rx, 10, { a: 'r', c: '#ff6b6b', s: u });
      K.text(A.venue.name || '', pad, 10 + 9 * u, { c: '#9fb6d4', s: small });
      K.text(sc, pad, 10 + 18 * u, { s: u }); K.text(hi, K.rx, 10 + 18 * u, { a: 'r', c: '#7fe0ff', s: small });
      if (mid) K.text(mid, pad, 10 + 27 * u, { c: '#dfe9f7', s: small });
      return;
    }
    K.text(A.venue.name || '', pad, 10 + 9 * u, { c: '#9fb6d4', s: small });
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

  /* ---- the run of a game: fly there, wait for the start, play, the end and the table ---- */
  function start(id, venue) {
    const G = ARC.games[id]; if (!G || A.on) return false;
    A.on = true; A.id = id; A.game = G; A.venue = venue; A.phase = 'fly'; A.t = 0; A.st = null; A.readyT = 0; A.best = K.best(id); A.rank = -1; A.asked = false; parts.length = 0; K.keys = {}; K.hits = {}; A.pending = null;
    document.body.classList.add('arcade'); ui.hidden = false; ui.textContent = '';
    const x = document.createElement('button'); x.className = 'arc-x'; x.textContent = '× ESC'; x.setAttribute('aria-label', 'Leave the game'); x.addEventListener('click', stop); ui.appendChild(x);
    resize(); cv.tabIndex = 0; try { cv.focus({ preventScroll: true }); } catch (e) { /* fine */ }
    A.cam = G.frame(venue, K); const v = globe.view;
    const far = Math.hypot((v.lon - A.cam.lon) * Math.cos(A.cam.lat * DEG), v.lat - A.cam.lat) * 111195;
    if (far > 4000 || v.range > A.cam.range * 6) globe.flyTo(A.cam.lon, A.cam.lat, A.cam.range, { dur: far > 2e5 ? 4.5 : 2.2 });
    K.snd('coin'); return true;
  }
  function stop() {
    if (!A.on) return; if (A.game && A.game.end && A.st) { try { A.game.end(A.st, K); } catch (e) { /* the map is restored below anyway */ } }
    A.on = false; A.phase = 'idle'; A.st = null; A.game = null; A.cam = null; A.paused = false; if (globe.flatten) globe.flatten(1); document.body.classList.remove('arcade'); ui.hidden = true; ui.textContent = '';
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); freeCamera(); const g = document.getElementById('gl'); if (g) { try { g.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  }
  function begin() { A.st = A.game.start(A.venue, K); A.phase = 'play'; A.t = 0; setPads(); K.snd('up'); }
  function finish() {
    A.phase = 'over'; A.t = 0; const s = Math.max(0, Math.round(A.game.score(A.st)));
    A.final = s; K.snd(A.game.won && A.game.won(A.st) ? 'up' : 'lose');
    if (s > 0 && !store.name) askName(); else record();
  }
  function record() {
    const s = A.final; if (s > 0) { const e = { n: store.name || 'PLAYER', s: s, v: A.venue.name || '', t: Date.now() }; store.tables[A.id] = arcAdd(store.tables[A.id], e); A.rank = store.tables[A.id].indexOf(e); saveStore(); }
  }
  function nameForm(done) {                           /* '@' and a field for the name; the name is cleaned before it is kept */
    const f = document.createElement('form'); f.className = 'arc-name'; f.append('@'); const i = document.createElement('input'); i.maxLength = 12; i.value = store.name || ''; i.setAttribute('aria-label', 'Your name for the score table'); i.autocomplete = 'off'; i.spellcheck = false; f.appendChild(i);
    const b = document.createElement('button'); b.className = 'arc-x arc-btn'; b.style.position = 'static'; b.style.marginTop = '0'; b.textContent = 'OK'; f.appendChild(b); setTimeout(function () { i.focus(); i.select(); }, 30);
    f.addEventListener('submit', function (e) { e.preventDefault(); store.name = arcName(i.value); saveStore(); f.remove(); done(); });
    return f;
  }
  function askName() {
    A.asked = true; ui.appendChild(nameForm(function () { A.asked = false; record(); try { cv.focus({ preventScroll: true }); } catch (x) { /* fine */ } }));
  }
  function card(lines, y) {                           /* a box of lines in the middle of the screen */
    const u = K.u; let w = 0; lines.forEach(function (l) { w = Math.max(w, K.width(arcPlain(l[0].toUpperCase()) ? l[0].toUpperCase() : l[0], l[2] || u)); });
    let h = 0; lines.forEach(function (l) { h += 7 * (l[2] || u) + 4 * u; }); const x0 = K.W / 2 - w / 2 - 6 * u, y0 = (y == null ? K.H * 0.3 : y);
    K.rect(x0 + 2 * u, y0 + 2 * u, w + 12 * u, h + 8 * u, 'rgba(0,0,0,0.55)'); K.rect(x0, y0, w + 12 * u, h + 8 * u, 'rgba(6,10,18,0.9)'); K.frame(x0, y0, w + 12 * u, h + 8 * u, '#ffe7b5', u);
    let yy = y0 + 5 * u; lines.forEach(function (l) { K.text(l[0], K.W / 2, yy, { a: 'c', c: l[1] || '#fff', s: l[2] || u }); yy += 7 * (l[2] || u) + 4 * u; });
  }
  function frame(dt) {
    A.t += dt; K.t += dt; A.tick++;
    if (K.hits.mute) A.mute = !A.mute;
    if (K.hits.esc) { K.hits = {}; stop(); return; }
    ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); ctx.clearRect(0, 0, K.W, K.H);
    if (A.shake > 0.3) { ctx.translate(Math.round((Math.random() - 0.5) * A.shake), Math.round((Math.random() - 0.5) * A.shake)); A.shake *= Math.pow(0.02, dt); } else A.shake = 0;
    const u = K.u;
    if (A.phase === 'fly') {
      const there = steer(dt), ok = there && (!A.game.ready || A.game.ready(A.venue, K)); A.readyT = ok ? A.readyT + dt : 0;
      K.dim(0.38);
      card([[A.game.title, '#ffe7b5', u + 2], [A.venue.name || '', '#9fb6d4', u], [A.game.how, '#dfe9f7', Math.max(2, u - 1)], [A.readyT > 0.25 ? (Math.floor(A.t * 2.5) % 2 ? (coarse ? 'TAP TO START' : 'PRESS SPACE') : ' ') : 'LOADING' + '...'.slice(0, 1 + Math.floor(A.t * 3) % 3), '#7fe0ff', u]]);
      if (A.readyT > 0.25 && (K.hits.a || K.ptr.tap)) begin(); else if (A.t > 25 && !ok) { K.float('NOT READY HERE', K.W / 2, K.H * 0.62, '#ff6b6b'); if (A.t > 27) { stop(); return; } }
    } else if (A.phase === 'play') {
      steer(dt, !!A.game.chase);
      if (K.hits.pause) A.paused = !A.paused;
      if (!A.paused) for (let n = 0; n < (A.fast || 1) && !A.game.over(A.st); n++) A.game.update(A.st, Math.min(dt, 0.05), K);
      A.game.draw(A.st, K);
      if (A.paused) card([['PAUSED', '#ffe7b5', u + 1], ['P TO GO ON', '#7fe0ff', u]]);
      if (A.game.over(A.st)) finish();
    } else if (A.phase === 'over') {
      steer(dt); if (A.game.draw) A.game.draw(A.st, K); K.dim(0.5);
      const won = A.game.won && A.game.won(A.st), t = store.tables[A.id] || [], rows = [[won ? 'WELL DONE' : 'GAME OVER', won ? '#7dff9b' : '#ff6b6b', u + 2], ['SCORE ' + A.final, '#fff', u + 1]];
      if (!A.asked) {
        t.slice(0, 6).forEach(function (e, i) { rows.push([(i + 1) + '. @' + e.n + '  ' + e.s, i === A.rank ? '#ffd76a' : '#cfe0f5', Math.max(2, u - 1)]); });
        rows.push([Math.floor(A.t * 2.5) % 2 ? (coarse ? 'TAP: AGAIN' : 'SPACE: AGAIN   ESC: LEAVE') : ' ', '#7fe0ff', Math.max(2, u - 1)]);
        if (A.t > 0.8 && (K.hits.a || K.ptr.tap)) { if (A.game.end) A.game.end(A.st, K); A.best = K.best(A.id); A.rank = -1; begin(); }
      } else rows.push(['YOUR NAME?', '#7fe0ff', u]);
      card(rows, K.H * 0.16);
    }
    drawParts(dt);
    if (pads.length) { pads.forEach(function (p) { ctx.globalAlpha = K.keys[p[0]] ? 0.75 : 0.4; ctx.fillStyle = '#0b1322'; ctx.beginPath(); ctx.arc(p[1], p[2], p[3], 0, 6.283); ctx.fill(); ctx.globalAlpha = 0.9; K.text(p[4], p[1], p[2] - 3.5 * (u + 1), { a: 'c', c: '#ffe7b5', s: u + 1, sh: null }); }); ctx.globalAlpha = 1; }
    scan(); K.hits = {}; K.ptr.tap = false; K.ptr.moved = false;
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
    for (let i = coins.length - 1; i >= 0; i--) if (!keep[coins[i].key]) { coins[i].el.remove(); coins.splice(i, 1); } else { coins[i].venue = keep[coins[i].key].venue; delete keep[coins[i].key]; }
    Object.keys(keep).forEach(function (k) {
      const c = keep[k], b = document.createElement('button'); b.className = 'coin'; b.style.backgroundImage = 'url(' + icon(ARC.games[c.id].icon) + ')';
      b.setAttribute('aria-label', 'Play ' + ARC.games[c.id].title + (c.venue.name ? ' at ' + c.venue.name : '')); b.title = ARC.games[c.id].title;
      b.addEventListener('click', function () { start(c.id, c.venue); }); coinBox.appendChild(b); c.el = b; coins.push(c);
    });
  }
  function look() {                                  /* which games wait around the point in view */
    const v = globe.view, list = [], b = globe.buildings ? globe.buildings() : null; if (!globe.streets) return;
    const near = function (lon, lat) { return Math.hypot((((lon - v.lon) % 360 + 540) % 360 - 180) * Math.cos(v.lat * DEG), lat - v.lat) * 111195; };
    ARC.venues(globe, v, near, b).forEach(function (c) { list.push(c); });
    list.sort(function (p, q) { return p.d - q.d; });
    const pick = [], per = {}; list.forEach(function (c) { const k = ARC.games[c.id].icon; per[k] = (per[k] || 0) + 1; if (per[k] <= (k === 'paddle' ? 2 : 1) && pick.length < 5) pick.push(c); });   /* the nearest of each kind; two landmarks at most */
    setCoins(pick); list.length = 0; pick.forEach(function (c) { list.push(c); });
    if (A.pending) {
      /* a flight from far away ends at the imagery: once the street map has started, go on down to where the game waits */
      if (!v.fly && near(A.pending.lon, A.pending.lat) < 6000 && v.goal.range > A.pending.range * 1.05) v.goal.range = A.pending.range;
      const want = A.pending, hit = list.filter(function (c) { return c.id === want.id || (want.kind && ARC.games[c.id].icon === want.kind); })[0];
      if (hit && near(want.lon, want.lat) < 3000 && !v.fly) start(want.id && ARC.games[want.id] && hit.id !== want.id && ARC.games[want.id].icon === ARC.games[hit.id].icon ? want.id : hit.id, hit.venue);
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
  function go(f) {
    closeMenu(); A.pending = { id: f[0], kind: ARC.games[f[0]].icon, lon: f[2], lat: f[3], range: f[4] || 0.0006, until: performance.now() + 60000 };
    globe.view.auto = false; globe.flyTo(f[2], f[3], f[4] || 0.0006, {});
  }
  function closeMenu() { if (!A.on) { ui.hidden = true; ui.textContent = ''; } }
  function openMenu() {
    if (A.on) return; ui.hidden = false; ui.textContent = '';
    const box = document.createElement('div'); box.className = 'arc-list'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Arcade');
    const h = document.createElement('h2'); h.append('ARCADE'); const x = document.createElement('button'); x.className = 'arc-btn'; x.style.marginTop = '0'; x.textContent = '×'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closeMenu); h.appendChild(x); box.appendChild(h);
    const shown = {};                                /* the best score of a game stands on its first line */
    ARC.featured.forEach(function (f) {
      const b = document.createElement('button'), g = ARC.games[f[0]], t = store.tables[f[0]], n = document.createElement('span'), s = document.createElement('b');
      n.textContent = g.title + ' · ' + f[1]; s.textContent = t && t.length && !shown[f[0]] ? '@' + t[0].n + ' ' + t[0].s : '▶'; shown[f[0]] = true; b.appendChild(n); b.appendChild(s); b.addEventListener('click', function () { go(f); }); box.appendChild(b);
    });
    const note = document.createElement('p'); note.style.cssText = 'margin:10px 0 0;font:500 11px var(--f-sans);color:#9fb6d4'; note.textContent = 'Coins also wait on the map: zoom in on a wide landmark, an airport, a street grid or a launch pad. Scores stay in this browser.' + (store.name ? ' You play as @' + store.name + '.' : ''); box.appendChild(note);
    if (store.name) {                                /* a way to play under another name: scores already made keep the name they were made under */
      const ch = document.createElement('button'); ch.className = 'arc-btn'; ch.textContent = 'Change name';
      ch.addEventListener('click', function () { ch.replaceWith(nameForm(openMenu)); }); box.appendChild(ch);
    }
    ui.appendChild(box); const first = box.querySelector('h2 + button') || x; setTimeout(function () { first.focus(); }, 30);
  }
  ui.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !A.on) closeMenu(); });

  const ARC = arcadeGames(K, A);
  return { start: start, stop: stop, openMenu: openMenu, state: A, games: ARC.games, kit: K, look: look, store: store, featured: ARC.featured };
}
