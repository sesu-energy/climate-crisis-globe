/* Six more games that were asked for by name, for three campuses. Like those of games2.js and games3.js they need nothing from the map: a game
   stands over its place, holds the camera there and plays on a field of its own (kit: the field, the ground and the other helpers of games2.js).
     POND ANGLER       Haneul Pond, University of Seoul: strike when the float goes under, then follow the fish; three slips and you are in the pond
     DUCK POND NET     Duck Pond, KAIST: throw a net where a duck will be; the geese of the campus are not to be touched
     THIRTY OR LESS    Main Gate, KAIST: ride to class in time without ever staying over 30 km/h, and stop for the geese that cross
     CUE LAB           Sports Complex, KAIST: pocket billiards; what a shot does is worked out when it is struck (poolSim)
     PROBABILITY POKER Tae Wul Gwan, KAIST: five-card draw against what a sensible player would win with the same cards
     MAPLE HEIST       Pacific Spirit Park, by UBC: a board game; tap the maples, carry the sap past the rangers, boil it into things
   Each has programs that play it in tests/test_arcade.js; the parts those programs need are returned at the end. */
function arcadeGames4(K, A, games, places, kit) {
  const field = kit.field, ground = kit.ground, clip = kit.clip, game = kit.game, tapped = kit.tapped, loot = kit.loot, LOOTSEED = kit.seed;
  const clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, inBox = function (b, x, y) { return x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]; };
  function pic(def, x, y, w, h, flip) {              /* a picture drawn into a box */
    const rows = def.rows, n = rows[0].length, cw = w / n, ch = h / rows.length;
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < n; i++) { const s = rows[r][flip ? n - 1 - i : i]; if (s !== '.') K.rect(x + i * cw, y + r * ch, Math.ceil(cw), Math.ceil(ch), def.pal[s] || '#fff'); }
  }
  function disc(x, y, r, col) { K.rect(x - r, y - r * 0.5, 2 * r, r, col); K.rect(x - r * 0.5, y - r, r, 2 * r, col); K.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, col); }   /* a round thing of pixels */
  const GOOSE = { rows: ['........ww.', '.......wwkw', '.......wwoo', '.......ww..', '.wwwwwwww..', 'wwwwwwwww..', 'wwwwwwwww..', '.wwwwwww...', '...o..o....'], pal: { w: '#f4f1e6', k: '#2a2118', o: '#ff9f43' } };

  /* ================= POND ANGLER: the float twitches when a fish only nibbles and goes under when it bites =================
     Strike while the float is under: early in that moment is a perfect strike. Then the fish runs left and right, and the rod has to follow
     each run. A strike at a nibble, a bite that is missed and a run that is not followed each cost a foothold; at the third the angler is in
     the pond. Fish landed one after another without a slip are worth more each, and a stage cleared with dry socks pays a bonus. */
  const POND_FISH = [{ n: 'BITTERLING', pts: 40, len: 0.05, c: '#9fb6d4' }, { n: 'CRUCIAN CARP', pts: 80, len: 0.075, c: '#c9b27a' }, { n: 'CARP', pts: 140, len: 0.105, c: '#ff9f43' }, { n: 'CATFISH', pts: 220, len: 0.135, c: '#7a8aa0' }];
  const FLOAT = [0.5, 0.4];
  function pondNext(st) {                             /* the next fish: how big it is, how often it only nibbles, and when it bites */
    const r = st.rand, p = st.lv.p, c = Math.min(3, Math.floor(r() * (2 + 2.2 * p))), fakes = Math.floor(r() * (1.6 + 2.6 * p)), ev = []; let t = 0.9 + 1.3 * r();
    for (let i = 0; i < fakes; i++) { ev.push({ t: t, fake: true }); t += 0.55 + 0.7 * r(); }
    ev.push({ t: t, fake: false });
    st.f = { c: c, ev: ev, i: 0, loot: st.lootQ[st.idx], from: r() < 0.5 ? -1 : 1 }; st.idx++; st.mode = 'wait'; st.ft = 0; st.twitch = 0; st.bt = 0;
  }
  function pondPull(st) { st.dir = st.rand() < 0.5 ? -1 : 1; st.pt = 0; st.gap = 0.12; }
  function pondMiss(st, why) {
    st.lives--; st.streak = 0; st.slips++; st.msg = why; st.msgT = 1; st.good = false; st.wob = 0.6; K.snd('bad'); K.shake(8);
    if (st.lives <= 0) { st.mode = 'fall'; st.rt = 1.6; st.msg = 'SPLASH! YOU ARE IN THE POND'; st.msgT = 1.6; K.snd('lose'); } else { st.mode = 'rest'; st.rt = 0.9; }
  }
  function pondLand(st) {
    const F = POND_FISH[st.f.c], X = st.fx + FLOAT[0] * st.fw, Y = st.fy + FLOAT[1] * st.fh; st.streak++;
    const pts = Math.round(F.pts * (st.perfect ? 1.5 : 1)) + 10 * Math.min(st.streak - 1, 8); st.score += pts; st.got++;
    st.msg = (st.perfect ? 'PERFECT! ' : '') + F.n + ' +' + pts; st.msgT = 0.9; st.good = true; K.snd('good', 1 + st.streak * 0.06); K.burst(X, Y, [F.c, '#fff'], 14, 200);
    if (st.f.loot != null) arcTake(K, st, st.f.loot, X, Y - 40);
    if (st.got >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100 + (st.slips ? 0 : 300); if (!st.slips) K.float('DRY SOCKS BONUS +300', X, Y - 70, '#ffd76a'); return; }
    st.mode = 'rest'; st.rt = 0.8;
  }
  games.pond = game({
    title: 'POND ANGLER', how: 'STRIKE WHEN THE FLOAT GOES UNDER. THEN FOLLOW THE FISH.', icon: 'pond', pads: 'lra',
    stage: function (st, lv) {                         /* more fish to land, bigger ones that run more often, more nibbles before a bite, and less time to strike and to follow */
      const p = lv.p, need = 3 + Math.round(4 * p) + (lv.boss ? 1 : 0), lr = arcRand(lv.seed ^ LOOTSEED), lootQ = {};
      for (let i = Math.min(need, arcLootN(lv, 1)), guard = 0; i > 0 && guard < 99; guard++) { const q = Math.floor(lr() * need); if (lootQ[q] == null) { lootQ[q] = arcLoot(lv, lr()); i--; } }   /* some fish have something in their mouth */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), need: need, got: 0, lives: 3, slips: 0, score: 0, streak: 0, win: 0.75 - 0.3 * p, pw: 0.95 - 0.35 * p, idx: 0, lootQ: lootQ, msg: '', msgT: 0, good: false, wob: 0, dir: 0, pulls: 0, pn: 0, gap: 0, pt: 0, perfect: false, armed: false, dead: false, cleared: false });
      pondNext(st);
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.8 : 1.3); games.pond.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.8 : 1.3); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; st.wob = Math.max(0, st.wob - dt); if (!K.keys.a && !K.ptr.down) st.armed = true;
      const strike = st.armed && tapped();
      if (st.mode === 'wait') {
        st.ft += dt; st.twitch = Math.max(0, st.twitch - dt); const e = st.f.ev[st.f.i];
        if (strike) { pondMiss(st, 'TOO SOON. IT FLED.'); return; }
        if (st.ft >= e.t) { if (e.fake) { st.twitch = 0.3; st.f.i++; K.snd('tick'); } else { st.mode = 'bite'; st.bt = 0; K.snd('step', 2); } }
      } else if (st.mode === 'bite') {
        st.bt += dt;
        if (strike) { st.perfect = st.bt < st.win * 0.4; st.mode = 'fight'; st.pulls = st.pn = 1 + st.f.c + Math.round(1.5 * st.lv.p); pondPull(st); K.snd('good', 1.4); }
        else if (st.bt > st.win) pondMiss(st, 'TOO LATE. IT GOT AWAY.');
      } else if (st.mode === 'fight') {
        st.pt += dt; if (st.gap > 0) { st.gap -= dt; return; }
        const d = K.hit('left') ? -1 : K.hit('right') ? 1 : K.ptr.tap ? (K.ptr.x < st.fx + st.fw / 2 ? -1 : 1) : 0;
        if (d && d === st.dir) { st.pulls--; st.score += 5; K.snd('step', 1.2 + (st.pn - st.pulls) * 0.1); if (st.pulls <= 0) pondLand(st); else pondPull(st); }
        else if (d || st.pt > st.pw) pondMiss(st, d ? 'WRONG WAY. SNAP!' : 'TOO SLOW. SNAP!');
      } else { st.rt -= dt; if (st.rt <= 0) { if (st.mode === 'fall') st.dead = true; else pondNext(st); } }
    },
    draw: function (st) {
      const U = K.u, u = Math.max(U, Math.round(st.fw / 140)), small = Math.max(2, U - 1), X = function (x) { return st.fx + x * st.fw; }, Y = function (y) { return st.fy + y * st.fh; }, F = POND_FISH[st.f.c], fx = X(FLOAT[0]), fy0 = Y(FLOAT[1]);
      ground(st, '#1c6b63', '#b5e48c'); const c = clip(st);
      for (let i = 0; i < 6; i++) K.rect(st.fx, Y(0.13 * i), st.fw, st.fh * 0.13 + 1, i % 2 ? '#1f7469' : '#1c6b63');                          /* the pond */
      [[0.12, 0.2], [0.2, 0.55], [0.83, 0.3], [0.74, 0.62], [0.3, 0.69], [0.9, 0.52]].forEach(function (q, i) { const s = u * (5 + i % 3); K.rect(X(q[0]) - s, Y(q[1]) - s * 0.5, s * 2, s, '#4caf50'); K.rect(X(q[0]) - s * 0.5, Y(q[1]) - s * 0.8, s, s * 1.6, '#4caf50'); if (i % 2) K.rect(X(q[0]), Y(q[1]) - s * 0.5, u * 2, u * 2, '#ffb3c7'); });   /* lily pads */
      K.rect(st.fx, Y(0.8), st.fw, st.fh * 0.2, '#3f8f4f'); K.rect(st.fx, Y(0.8), st.fw, u, '#7bc67b'); for (let x = 0.03; x < 1; x += 0.09) { K.rect(X(x), Y(0.8) - u * 5, u, u * 5, '#5aa469'); K.rect(X(x) + u * 2, Y(0.8) - u * 7, u, u * 7, '#5aa469'); }   /* the bank and its reeds */
      K.rect(X(0.44), Y(0.74), st.fw * 0.12, st.fh * 0.1, '#8a5a2b'); K.rect(X(0.44), Y(0.74), st.fw * 0.12, u, '#b98a55');                    /* a small pier */
      /* the fish: a shadow that circles the float, hangs on it, or runs to one side */
      let sx = FLOAT[0], sy = FLOAT[1] + 0.05, show = st.mode === 'wait' || st.mode === 'bite' || st.mode === 'fight';
      if (st.mode === 'wait') { const e = st.f.ev[st.f.ev.length - 1].t, near = clamp(st.ft / e, 0, 1), a = st.ft * 1.4 * st.f.from; sx += Math.cos(a) * 0.2 * (1 - 0.75 * near); sy += Math.sin(a) * 0.12 * (1 - 0.75 * near); }
      else if (st.mode === 'fight') sx += st.dir * 0.22 * clamp(st.pt / 0.15, 0, 1);
      if (show) { const L = F.len * st.fw, H = Math.max(6, L * 0.34), fl = st.mode === 'fight' ? st.dir < 0 : Math.sin(st.ft * 1.4) > 0; K.rect(X(sx) - L / 2, Y(sy) - H / 2, L, H, 'rgba(6,24,30,0.55)'); K.rect(X(sx) + (fl ? L / 2 : -L / 2 - H * 0.6), Y(sy) - H * 0.7, H * 0.6, H * 1.4, 'rgba(6,24,30,0.55)'); }
      /* the float: it rides the water, jerks at a nibble and is gone under at a bite */
      const under = st.mode === 'bite' || st.mode === 'fight', jerk = st.twitch > 0 ? Math.round(Math.sin(st.t * 60) * u) : 0, bob = Math.round(Math.sin(st.t * 2.2) * u * 0.6), ffx = fx + (st.mode === 'fight' ? st.dir * st.fw * 0.2 * clamp(st.pt / 0.15, 0, 1) : 0);
      if (st.mode !== 'fall' && st.mode !== 'rest') {
        for (let k = 0; k < (under ? 3 : st.twitch > 0 ? 2 : 1); k++) K.frame(ffx - u * (5 + k * 4), fy0 - u * (1 + k), u * (10 + k * 8), u * (2 + k * 2), 'rgba(223,243,255,' + (0.5 - k * 0.14) + ')', 1);
        if (!under) { K.rect(ffx - u, fy0 - u * 6 + bob + jerk, u * 2, u * 4, '#ff5d5d'); K.rect(ffx - u, fy0 - u * 2 + bob + jerk, u * 2, u * 2, '#f4f1e6'); K.rect(ffx - 1, fy0 - u * 9 + bob + jerk, 2, u * 3, '#f4f1e6'); }
        if (st.f.loot != null) loot(st.f.loot, ffx + u * 7 + U * 5, fy0 - u * 4, U);
      }
      /* the angler on the pier, the rod and the line; at the third slip he goes in head first */
      const fall = st.mode === 'fall' ? clamp(1 - (st.rt - 0.5) / 1.1, 0, 1) : 0, wob = st.wob > 0 ? Math.round(Math.sin(st.t * 40) * u * 2) : 0, ax = X(0.5) + wob, ay = Y(0.78) - fall * st.fh * 0.2, lean = st.mode === 'fight' ? st.dir * st.fw * 0.07 : 0, tipx = X(0.5) + lean, tipy = Y(0.58);
      if (fall < 1) {
        K.rect(ax - u * 3, ay - u * 9, u * 6, u * 9, '#3b6cff'); K.rect(ax - u * 2, ay - u * 13, u * 4, u * 4, '#ffd9a8'); K.rect(ax - u * 4, ay - u * 14, u * 8, u * 2, '#e9c46a'); K.rect(ax - u * 3, ay, u * 2, u * 3, '#2a2118'); K.rect(ax + u, ay, u * 2, u * 3, '#2a2118');
        if (st.mode !== 'fall') { c.strokeStyle = '#d9c9a3'; c.lineWidth = Math.max(2, u); c.beginPath(); c.moveTo(ax + u * 3, ay - u * 6); c.lineTo(tipx, tipy); c.stroke(); if (st.mode !== 'rest') { c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1; c.beginPath(); c.moveTo(tipx, tipy); c.lineTo(ffx, fy0 - (under ? 0 : u * 6)); c.stroke(); } }
      } else { K.rect(X(0.5) - u * 4, Y(0.6), u * 8, u * 2, '#e9c46a'); for (let k = 0; k < 3; k++) K.frame(X(0.5) - u * (8 + k * 6), Y(0.6) - u * (1 + k * 2), u * (16 + k * 12), u * (4 + k * 4), 'rgba(223,243,255,' + (0.6 - k * 0.15) + ')', 1); }   /* only the hat is left on the water */
      c.restore();
      if (st.mode === 'bite') { K.text('!', fx, fy0 - u * 4 - U * 12, { a: 'c', s: U + 4, c: '#ffd76a' }); if (Math.floor(st.t * 8) % 2) K.text(K.coarse ? 'TAP!' : 'SPACE!', fx, fy0 + u * 8, { a: 'c', s: U + 1, c: '#fff' }); }
      else if (st.mode === 'fight') {
        const bx = st.dir < 0 ? X(0.14) : X(0.86), by = Y(0.4); K.rect(bx - U * 11, by - U * 11, U * 22, U * 22, 'rgba(4,8,18,0.6)'); K.frame(bx - U * 11, by - U * 11, U * 22, U * 22, '#ffd76a', U); K.text(st.dir < 0 ? '◀' : '▶', bx, by - 3.5 * (U + 3), { a: 'c', s: U + 3, c: '#ffd76a' });
        for (let i = 0; i < st.pn; i++) K.rect(X(0.5) - (st.pn * U * 4) / 2 + i * U * 4, Y(0.12), U * 3, U * 3, i < st.pn - st.pulls ? '#7dff9b' : 'rgba(255,255,255,0.3)');
        const left = clamp(1 - st.pt / st.pw, 0, 1); K.rect(X(0.3), Y(0.17), st.fw * 0.4, U * 2, '#0a1a1a'); K.rect(X(0.3), Y(0.17), st.fw * 0.4 * left, U * 2, left < 0.3 ? '#ff6b6b' : '#7dff9b');
      }
      if (st.msgT > 0) K.text(st.msg, K.W / 2, Y(0.26), { a: 'c', s: K.width(st.msg, U + 1) > st.fw - 4 * U ? small : U + 1, c: st.good ? '#7dff9b' : '#ff6b6b' });
      else if (st.mode === 'wait' && st.idx === 1 && Math.floor(st.t * 2.5) % 2) K.text('WAIT FOR THE FLOAT TO GO UNDER', K.W / 2, Y(0.26), { a: 'c', s: small, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'FISH ' + st.got + '/' + st.need);
    },
    focus: function (st) { return [st.fx + 0.5 * st.fw, st.fy + st.fh + K.u + 4, 6]; }      /* below the field, under the angler */
  });

  /* ================= DUCK POND NET: ducks rise from the pond and cross the sky; throw a net to where one will be =================
     The net takes a moment to arrive, so it is thrown ahead of the bird; what it catches is settled when it is thrown (duckJudge). A caught
     duck is ringed and let go. The white geese own this campus: a net over a goose costs a heart. Dusk ends the stage. */
  const NETFLY = 0.38, DUCK = { rows: ['...........', '.....gg....', '....gggy...', '.bbbbgg....', 'bbbbbbbb...', '.bbwwbbb...', '..bbbbb....'], pal: { g: '#38c172', y: '#ffd84d', b: '#d9a86c', w: '#fff6e0' } },
    DUCK2 = { rows: ['.bb........', '.bbb.gg....', '..bbgggy...', '.bbbbgg....', 'bbbbbbbb...', '..bbbbbb...', '...........'], pal: DUCK.pal };
  function birdAt(b, t) { const s = t - b.t0; return [b.x0 + b.vx * s, b.y0 + b.vy * s + b.amp * Math.sin(b.w * s + b.ph)]; }
  function birdOn(b, t) { if (b.gone || t < b.t0) return false; const q = birdAt(b, t); return q[0] > -0.08 && q[0] < 1.08 && q[1] > 0.02 && q[1] < 0.8; }
  function duckSpawn(st) {
    const r = st.rand, p = st.lv.p, goose = r() < 0.12 + 0.26 * p, dir = r() < 0.5 ? 1 : -1, sp = (0.2 + 0.32 * p) * (0.8 + 0.4 * r()) * (goose ? 0.75 : 1), rise = r() < 0.35;
    st.birds.push({ goose: goose, t0: st.t, x0: rise ? (dir > 0 ? 0.08 + 0.3 * r() : 0.92 - 0.3 * r()) : dir > 0 ? -0.06 : 1.06, y0: rise ? 0.76 : 0.12 + 0.46 * r(), vx: dir * sp, vy: rise ? -(0.1 + 0.12 * r()) : (r() - 0.5) * 0.06, amp: 0.012 + 0.05 * p * r(), w: 3 + 4 * r(), ph: r() * 6.283, gone: false });
  }
  /* which birds a net thrown at a spot at time t catches: those within its reach when it arrives */
  function duckJudge(st, ax, ay, t) { const ta = t + NETFLY, k = st.fh / st.fw, hit = []; st.birds.forEach(function (b) { if (!birdOn(b, ta)) return; const q = birdAt(b, ta); if (Math.hypot(q[0] - ax, (q[1] - ay) * k) < st.R + (b.goose ? 0.015 : 0)) hit.push(b); }); return hit; }
  function duckLand(st) {
    const n = st.net, X = st.fx + n.x * st.fw, Y = st.fy + n.y * st.fh, k = st.fh / st.fw; let ducks = 0, geese = 0; st.net = null;
    n.hit.forEach(function (b) { if (b.gone) return; if (b.goose) { geese++; b.angry = true; } else { b.gone = true; ducks++; } });
    for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (Math.hypot(l.x - n.x, (l.y - n.y) * k) < st.R) { arcTake(K, st, l.kind, X, Y - 30); st.loots.splice(i, 1); } }
    if (geese) { st.lives--; st.combo = 0; st.msg = 'THAT WAS A GOOSE. THE GEESE RUN THIS CAMPUS.'; st.msgT = 1.6; K.snd('bad'); K.shake(10); if (st.lives <= 0) { st.dead = true; return; } }
    if (ducks) { const pts = ducks * 60 + (ducks - 1) * 80 + 15 * Math.min(st.combo, 8); st.got += ducks; st.combo++; st.score += pts; K.snd('good', 1 + st.combo * 0.05); K.burst(X, Y, ['#ffd84d', '#fff', '#2f9e55'], 12 + ducks * 6, 220); K.float((ducks > 1 ? 'DOUBLE! ' : '') + 'RINGED AND FREE +' + pts, X, Y - 20, '#7dff9b'); }
    else if (!geese) { st.combo = 0; K.snd('wall'); K.float('MISSED', X, Y - 10, '#9fb6d4'); }
    if (st.got >= st.need) { st.cleared = true; st.score += 200 + st.nets * 40 + st.lives * 100; } else if (st.nets <= 0) { st.dead = true; K.snd('lose'); }
  }
  games.duck = game({
    title: 'DUCK POND NET', how: 'THROW THE NET AHEAD OF A DUCK. NEVER AT A GOOSE.', icon: 'duck', pads: '',
    stage: function (st, lv) {                         /* more ducks to ring, faster and on wavier ways, more geese among them, a smaller net and fewer to spare */
      const p = lv.p, need = 4 + Math.round(6 * p) + (lv.boss ? 2 : 0), lr = arcRand(lv.seed ^ LOOTSEED), loots = [];
      for (let i = Math.min(5, arcLootN(lv, 1)); i > 0; i--) loots.push({ x: 0.12 + 0.76 * lr(), y: 0.12 + 0.5 * lr(), kind: arcLoot(lv, lr()) });   /* things hang in the sky: a net thrown over one takes it */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), need: need, got: 0, nets: need + 4 - Math.round(2 * p), lives: 3, score: 0, combo: 0, R: 0.075 - 0.027 * p, gapT: 1.25 - 0.65 * p, spawn: 0.3, time: 30 + 5 * need, birds: [], loots: loots, net: null, ax: 0.5, ay: 0.4, msg: '', msgT: 0, armed: false, dead: false, cleared: false });
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.85 : 1.35); games.duck.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.85 : 1.35); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; st.time -= dt; if (!K.keys.a && !K.ptr.down) st.armed = true;
      st.spawn -= dt; if (st.spawn <= 0) { duckSpawn(st); st.spawn = st.gapT * (0.7 + 0.6 * st.rand()); }
      if (st.birds.length > 40) st.birds = st.birds.filter(function (b) { return !b.gone && st.t - b.t0 < 14; });
      if (K.keys.left) st.ax -= 0.7 * dt; if (K.keys.right) st.ax += 0.7 * dt; if (K.keys.up) st.ay -= 0.6 * dt; if (K.keys.down) st.ay += 0.6 * dt;
      if (K.ptr.moved || K.ptr.tap) { st.ax = (K.ptr.x - st.fx) / st.fw; st.ay = (K.ptr.y - st.fy) / st.fh; }
      st.ax = clamp(st.ax, 0.03, 0.97); st.ay = clamp(st.ay, 0.04, 0.74);
      if (st.net) { if (st.t >= st.net.t0 + NETFLY) duckLand(st); }
      else if (st.armed && tapped() && st.nets > 0) { st.net = { t0: st.t, x: st.ax, y: st.ay, hit: duckJudge(st, st.ax, st.ay, st.t) }; st.nets--; K.snd('whoosh', 1.4); }
      if (st.time <= 0 && !st.cleared && !st.dead) { st.dead = true; st.msg = 'DUSK. THE DUCKS GO HOME.'; K.snd('lose'); }
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), X = function (x) { return st.fx + x * st.fw; }, Y = function (y) { return st.fy + y * st.fh; }, sc = Math.max(2, Math.round(st.fw / (st.fw < 560 ? 125 : 230)));
      ground(st, '#16233d', '#ffe7b5'); const c = clip(st);
      ['#16233d', '#22335a', '#3a4a7a', '#6a5a8a', '#c98a6b'].forEach(function (col, i) { K.rect(st.fx, Y(0.16 * i), st.fw, st.fh * 0.16 + 1, col); });   /* dusk */
      K.rect(X(0.84), Y(0.1), u * 6, u * 6, '#fff3b0');
      [[0.04, 0.1, 0.16], [0.17, 0.07, 0.1], [0.27, 0.16, 0.2], [0.47, 0.09, 0.13], [0.6, 0.2, 0.17], [0.84, 0.12, 0.22]].forEach(function (b, i) { K.rect(X(b[0]), Y(0.8 - b[2]), st.fw * b[1], st.fh * b[2], '#0d1526'); for (let y = 0.8 - b[2] + 0.03; y < 0.78; y += 0.05) for (let x = b[0] + 0.015; x < b[0] + b[1] - 0.01; x += 0.03) if ((Math.floor(x * 97 + y * 53) + i) % 3) K.rect(X(x), Y(y), u * 2, u * 2, '#ffd84d'); });   /* the campus, its windows lit */
      K.rect(st.fx, Y(0.8), st.fw, st.fh * 0.2, '#0f4c5c'); for (let x = 0; x < st.fw; x += u * 9) K.rect(st.fx + x + Math.round(Math.sin(st.t * 1.6 + x * 0.05) * u), Y(0.83 + ((x / u) % 3) * 0.045), u * 5, u, '#3aa3b8');   /* the pond */
      for (let x = 0.02; x < 1; x += 0.07) { K.rect(X(x), Y(0.8) - u * 6, u, u * 8, '#5aa469'); K.rect(X(x) - u, Y(0.8) - u * 8, u * 3, u * 3, '#8a5a2b'); }
      st.loots.forEach(function (l) { loot(l.kind, X(l.x), Y(l.y), u); });
      st.birds.forEach(function (b, i) { if (!birdOn(b, st.t)) return; const q = birdAt(b, st.t), flap = Math.floor(st.t * 7 + i) % 2;
        if (b.goose) { pic(GOOSE, X(q[0]) - sc * 8, Y(q[1]) - sc * 6 + (flap ? sc : 0), sc * 16, sc * 12, b.vx < 0); if (b.angry) K.text('HONK', X(q[0]), Y(q[1]) - sc * 12, { a: 'c', s: small, c: '#ff6b6b' }); }
        else K.spr(flap ? DUCK2 : DUCK, X(q[0]), Y(q[1]), sc, b.vx < 0); });
      /* the net: where it is aimed, and on its way */
      const R = st.R * st.fw, ax = X(st.ax), ay = Y(st.ay), bl = Math.floor(st.t * 4) % 2 ? '#ffd76a' : '#ffffff';
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { K.rect(ax + q[0] * R - (q[0] > 0 ? u * 3 : 0), ay + q[1] * R - (q[1] > 0 ? u : 0), u * 3, u, bl); K.rect(ax + q[0] * R - (q[0] > 0 ? u : 0), ay + q[1] * R - (q[1] > 0 ? u * 3 : 0), u, u * 3, bl); }); K.rect(ax - u / 2, ay - u / 2, u, u, bl);
      if (st.net) { const f = clamp((st.t - st.net.t0) / NETFLY, 0, 1), nx = X(0.5) + (X(st.net.x) - X(0.5)) * f, ny = Y(0.97) + (Y(st.net.y) - Y(0.97)) * f, s = R * (0.25 + 0.75 * f); K.frame(nx - s, ny - s, 2 * s, 2 * s, '#f4f1e6', Math.max(1, u - 1)); for (let k = 1; k < 4; k++) { K.rect(nx - s + 2 * s * k / 4, ny - s, 1, 2 * s, 'rgba(244,241,230,0.7)'); K.rect(nx - s, ny - s + 2 * s * k / 4, 2 * s, 1, 'rgba(244,241,230,0.7)'); } }
      c.restore();
      const left = clamp(st.time / (30 + 5 * st.need), 0, 1); K.rect(st.fx + u * 2, st.fy + u * 2, st.fw - u * 4, u * 2, '#0a0f1c'); K.rect(st.fx + u * 2, st.fy + u * 2, (st.fw - u * 4) * left, u * 2, left < 0.2 ? '#ff6b6b' : '#ffd76a');
      for (let i = 0; i < st.nets; i++) K.frame(st.fx + u * 3 + i * u * 5, Y(0.94), u * 4, u * 4, '#f4f1e6', 1);
      if (st.msgT > 0) K.text(st.msg, K.W / 2, Y(0.3), { a: 'c', s: K.width(st.msg, u) > st.fw - 4 * u ? small : u, c: '#ff6b6b' });
      else if (st.t < 3.5 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP WHERE THE DUCK WILL BE' : 'AIM AHEAD OF THE DUCK, THEN CLICK OR SPACE', K.W / 2, Y(0.3), { a: 'c', s: small, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'DUCKS ' + st.got + '/' + st.need + '  NETS ' + st.nets);
    },
    focus: function (st) { return [st.fx + st.ax * st.fw, st.fy + st.fh + K.u + 4, 9]; }      /* below the field, under where the net is aimed */
  });

  /* ================= THIRTY OR LESS: ride to class before the bell, and never stay over 30 km/h =================
     The road goes up and down: downhill the bicycle runs away and has to be braked, uphill it has to be pedalled. A radar watches: a moment
     over 30 is forgiven, a longer one is a ticket. Where geese cross, the rider waits (or comes slowly enough to arrive when they are
     across); riding into them at more than a walking pace costs a heart. Points come from riding close under the limit. */
  const BIKE_Y = 0.72;                                /* how far down the field the wheels stand */
  function bikeSeg(st, x) { return st.segs[Math.min(st.segs.length - 1, Math.max(0, Math.floor(x / st.segL)))]; }
  function bikeH(st, x) { const i = Math.min(st.segs.length - 1, Math.max(0, Math.floor(x / st.segL))), s = st.segs[i]; return s.h0 + (x - i * st.segL) * s.g; }   /* the height of the road at a distance along it */
  function bikeBusy(st, q) { return !q.done && q.t0 >= 0 && st.t < q.t0 + st.cross; }      /* are the geese of a crossing on the road */
  games.bike = game({
    title: 'THIRTY OR LESS', how: 'RIDE TO CLASS IN TIME. NEVER OVER 30 KM/H. WAIT FOR GEESE.', icon: 'bike', pads: 'lr',
    stage: function (st, lv) {                         /* a longer way with steeper hills, more geese that take longer to cross, a radar with less patience, and a bell that rings sooner */
      const p = lv.p, r = arcRand(lv.seed), D = 300 + Math.round(6 * p) * 50, segL = 50, n = Math.ceil((D + 250) / segL), segs = [], G = 0.03 + 0.035 * p; let h = 0;
      for (let i = 0; i < n; i++) { const g = i === 0 ? 0 : Math.round((r() - 0.5) * 2 * G * 1000) / 1000; segs.push({ g: g, h0: h }); h += g * segL; }
      const ng = 1 + Math.round(2 * p) + (lv.boss ? 1 : 0), geese = []; for (let i = 0; i < ng; i++) geese.push({ x: Math.round(D * (i + 0.55 + 0.3 * r()) / (ng + 0.3)), t0: -1, done: false });
      const lr = arcRand(lv.seed ^ LOOTSEED), loots = []; for (let i = arcLootN(lv, 2); i > 0; i--) loots.push({ x: 60 + (D - 100) * lr(), kind: arcLoot(lv, lr()) });      /* things lie on the road: ridden over at 30 or less, they are picked up */
      Object.assign(st, { lv: lv, t: 0, D: D, segL: segL, segs: segs, geese: geese, loots: loots, cross: 4.5 + p, tol: 0.9 - 0.45 * p, limit: Math.ceil(D / ((19 + 4 * p) / 3.6) + 1.8 * ng), x: 0, v: 0, over: 0, lives: 3, score: 0, msg: '', msgT: 0, flash: 0, pedal: false, brake: false, dead: false, cleared: false });
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.85 : 1.5); games.bike.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.85 : 1.5); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; st.flash = Math.max(0, st.flash - dt);
      const half = st.fx + st.fw / 2, brake = !!(K.keys.left || K.keys.down || K.keys.b || (K.ptr.down && K.ptr.x < half)), pedal = !brake && !!(K.keys.right || K.keys.up || K.keys.a || (K.ptr.down && K.ptr.x >= half));
      let acc = -(0.9 + 0.035 * st.v) - 70 * bikeSeg(st, st.x).g; if (pedal) acc += 10 * (1 - st.v / 44); if (brake) acc -= 30;
      st.pedal = pedal; st.brake = brake; st.v = clamp(st.v + acc * dt, 0, 55); const x0 = st.x; st.x += st.v / 3.6 * dt;
      st.score += dt * (st.v > 30 ? 0 : st.v >= 24 ? 14 : st.v > 10 ? 5 : 0);
      if (st.v > 30) { st.over += dt; if (st.over > st.tol) { st.over = 0; st.lives--; st.v = 12; st.flash = 0.5; st.msg = 'FLASH! 30 MEANS 30.'; st.msgT = 1.4; K.snd('bad'); K.shake(8); if (st.lives <= 0) { st.dead = true; return; } } } else st.over = Math.max(0, st.over - 2 * dt);
      for (let i = 0; i < st.geese.length; i++) {
        const q = st.geese[i]; if (q.done) continue; if (q.t0 < 0 && q.x - st.x < 30) { q.t0 = st.t; K.snd('tick'); }
        if (bikeBusy(st, q)) {
          if (st.x >= q.x - 3) {
            if (st.v > 8) { q.done = true; st.lives--; st.v = 0; st.x = q.x - 3; st.msg = 'HONK! THE GEESE WERE CROSSING.'; st.msgT = 1.5; K.snd('boom', 1.5); K.shake(10); if (st.lives <= 0) { st.dead = true; return; } }
            else { st.x = q.x - 3; st.v = 0; }           /* slow enough: the rider simply waits at the crossing */
          }
        } else if (q.t0 >= 0 && st.x > q.x + 3) q.done = true;
      }
      for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (st.x >= l.x && x0 < l.x) { if (st.v <= 30) arcTake(K, st, l.kind, st.fx + st.fw * 0.3, st.fy + st.fh * 0.5); else K.float('TOO FAST TO GRAB', st.fx + st.fw * 0.3, st.fy + st.fh * 0.5, '#9fb6d4'); st.loots.splice(i, 1); } }
      if (st.x >= st.D) { st.cleared = true; st.score += 200 + Math.round(Math.max(0, st.limit - st.t) * 12) + st.lives * 100; }
      else if (st.t > st.limit) { st.dead = true; st.msg = 'THE BELL RANG. LATE FOR CLASS.'; K.snd('lose'); }
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), slim = st.fw < 560, q = Math.max(u, Math.round(st.fw / (slim ? 125 : 200))), ppm = st.fw / 90, ahead = Math.max(0, q * 21 - 3 * ppm), bx = st.fx + st.fw * 0.3, base = st.fy + st.fh * BIKE_Y, h0 = bikeH(st, st.x), EX = 3, bot = st.fy + st.fh;
      const sx = function (wx) { return bx + (wx - st.x) * ppm; }, sy = function (wx) { return base - (bikeH(st, wx) - h0) * ppm * EX; };
      ground(st, '#8fd3ff', '#ffe7b5'); const c = clip(st);
      for (let i = 0; i < 9; i++) { const fxp = ((((i * 0.19 - st.x * 0.003) % 1.6) + 1.6) % 1.6 - 0.2) * st.fw; K.rect(st.fx + fxp, base - st.fh * (0.26 + 0.07 * (i % 4)), st.fw * 0.13, st.fh * 0.6, i % 2 ? '#b9c7dd' : '#a9b8d1'); for (let k = 0; k < 3; k++) K.rect(st.fx + fxp + st.fw * (0.02 + 0.04 * k), base - st.fh * (0.22 + 0.07 * (i % 4)), u * 2, u * 2, '#eaf2fb'); }   /* the campus goes by */
      const step = Math.max(3, u * 2); for (let x = st.fx; x < st.fx + st.fw; x += step) { const wx = st.x + (x - bx) / ppm, y = sy(wx); K.rect(x, y, step, bot - y, '#3f8f4f'); K.rect(x, y, step, q * 2, wx >= st.D ? '#ffd84d' : '#5d6b85'); K.rect(x, y + q * 2, step, q, '#347a44'); }   /* the road */
      for (let m = Math.ceil((st.x - 30) / 4) * 4; m < st.x + 66; m += 4) { if (m >= st.D) break; K.rect(sx(m), sy(m + 0.8) + Math.round(q * 0.75), ppm * 1.6, Math.max(1, Math.round(q * 0.5)), '#cfd6e4'); }   /* its dashes, by which the speed can be seen */
      for (let m = Math.ceil((st.x - 30) / 7) * 7; m < st.x + 66; m += 7) { const y0 = sy(m) + q * 6, y = y0 + (((m * 37) % 11 + 11) % 11) / 11 * Math.max(0, bot - y0 - q * 6), x = sx(m + ((m * 13) % 5)); K.rect(x, y, q, q * 2, '#58a866'); K.rect(x + q, y - q, q, q * 3, '#58a866'); K.rect(x + q * 2, y, q, q * 2, '#58a866'); }   /* and tufts of grass */
      for (let m = Math.ceil((st.x - 30) / 100) * 100; m < st.x + 65; m += 100) { if (m <= 0 || m >= st.D) continue; const x = sx(m), y = sy(m); K.rect(x - 1, y - q * 12, 2, q * 12, '#cfd6e4'); disc(x, y - q * 15, q * 4, '#ff5d5d'); disc(x, y - q * 15, q * 3, '#ffffff'); K.text('30', x, y - q * 15 - 3.5 * Math.max(1, q - 3), { a: 'c', s: Math.max(1, q - 3), c: '#111', sh: null }); }   /* the sign, every hundred metres */
      { const x = sx(st.D), y = sy(st.D); if (x < st.fx + st.fw + 40) { K.rect(x, y - q * 22, q, q * 22, '#cfd6e4'); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) K.rect(x + q + k * q * 2, y - q * 22 + r * q * 2, q * 2, q * 2, (r + k) % 2 ? '#111' : '#fff'); } }   /* the lecture hall is where the flag is */
      st.loots.forEach(function (l) { const x = sx(l.x); if (x > st.fx - 20 && x < st.fx + st.fw + 20) loot(l.kind, x, sy(l.x) - q * 7, Math.max(u, q - 1)); });
      st.geese.forEach(function (g) {
        const x = sx(g.x) + ahead, y = sy(g.x + ahead / ppm), xs = sx(g.x - 60), busy = bikeBusy(st, g);      /* drawn where the front wheel stops: the rider waits three metres before the crossing, and the picture of the bicycle is longer than that */ if (xs > st.fx - 60 && xs < st.fx + st.fw + 60) { const ys = sy(g.x - 60); K.rect(xs - 1, ys - q * 12, 2, q * 12, '#cfd6e4'); K.rect(xs - q * 5, ys - q * 21, q * 10, q * 9, '#ffd84d'); pic(GOOSE, xs - q * 4, ys - q * 20, q * 8, q * 7); }   /* a warning sign sixty metres before */
        if (x < st.fx - 80 - ahead || x > st.fx + st.fw + 80) return; for (let k = -2; k <= 2; k++) K.rect(x + k * q * 3 - q, y, q * 2, q * 2, '#f4f1e6');
        if (g.done && !busy && g.t0 < 0) return; const f = g.t0 < 0 ? 0 : clamp((st.t - g.t0) / st.cross, 0, 1);
        for (let k = 0; k < 3; k++) { const gx = x - q * 6 + k * q * 6, gy = busy ? y - q * 9 + Math.round(Math.sin(st.t * 10 + k * 2) * q) : f >= 1 || g.done ? y + q * 5 : y - q * 22; pic(GOOSE, gx - q * 4, gy, q * 9, q * 8, k % 2 === 1); }   /* three geese: waiting above the road, on it, and gone below */
        if (busy) K.rect(x - q * 12, y - q * 16, q * 24 * (1 - f), q, '#ffd84d');
      });
      /* the bicycle and its rider */
      const wy = base - q * 4, spin = Math.floor(st.x * 2) % 2, leg = st.pedal && Math.floor(st.t * 8) % 2 ? q : 0;
      disc(bx - q * 6, wy, q * 4, '#1c2233'); disc(bx + q * 6, wy, q * 4, '#1c2233'); disc(bx - q * 6, wy, q * 2, '#cfd6e4'); disc(bx + q * 6, wy, q * 2, '#cfd6e4'); K.rect(bx - q * 6 - (spin ? q : 0), wy - (spin ? 0 : q), spin ? q * 2 : 1, spin ? 1 : q * 2, '#1c2233'); K.rect(bx + q * 6 - (spin ? 0 : q), wy - (spin ? q : 0), spin ? 1 : q * 2, spin ? q * 2 : 1, '#1c2233');
      K.rect(bx - q * 6, wy - q * 5, q * 12, q, '#ff5d5d'); K.rect(bx - q, wy - q * 5, q, q * 5, '#ff5d5d'); K.rect(bx + q * 5, wy - q * 8, q, q * 8, '#ff5d5d'); K.rect(bx + q * 3, wy - q * 9, q * 4, q, '#2a2118'); K.rect(bx - q * 3, wy - q * 6, q * 4, q, '#2a2118');
      K.rect(bx - q * 3, wy - q * 13, q * 5, q * 7, st.brake ? '#ff9f43' : '#3b6cff'); K.rect(bx - q * 2, wy - q * 17, q * 4, q * 4, '#ffd9a8'); K.rect(bx - q * 3, wy - q * 18, q * 6, q * 2, '#ffd84d'); K.rect(bx, wy - q * 6, q * 2, q * 5 + leg, '#2a2118'); K.rect(bx + q * 2, wy - q * 12, q * 4, q, '#ffd9a8');
      if (st.flash > 0) K.rect(st.fx, st.fy, st.fw, st.fh, 'rgba(255,255,255,' + (st.flash * 1.4).toFixed(2) + ')');
      c.restore();
      /* how fast, how long the radar has watched, and how far it still is */
      const col = st.v > 30 ? '#ff5d5d' : st.v >= 24 ? '#1f9d55' : '#22304d', big = slim ? u + 2 : u + 4, kw = K.width('KM/H', small), bw = K.width('88', big) + kw + 7 * u, bh = 7 * big + 9 * u, rx = st.fx + st.fw - 3 * u, by = st.fy + 3 * u;
      K.rect(rx - bw, by, bw, bh, 'rgba(255,255,255,0.88)'); K.frame(rx - bw, by, bw, bh, col, u);
      K.text('KM/H', rx - 2 * u, by + 2 * u + 7 * big - 7 * small, { a: 'r', s: small, c: col, sh: null }); K.text(String(Math.round(st.v)), rx - 4 * u - kw, by + 2 * u, { a: 'r', s: big, c: col, sh: null });
      K.rect(rx - bw + 2 * u, by + 4 * u + 7 * big, bw - 4 * u, u * 2, '#cfd6e4'); K.rect(rx - bw + 2 * u, by + 4 * u + 7 * big, (bw - 4 * u) * clamp(st.over / st.tol, 0, 1), u * 2, '#ff5d5d');
      const px0 = st.fx + u * 4, pw = st.fw - bw - u * 12, py = st.fy + u * 6; K.rect(px0, py, pw, u, '#22304d'); st.geese.forEach(function (g) { K.rect(px0 + pw * g.x / st.D - u, py - u * 2, u * 2, u * 2, g.done ? '#9fb0c8' : '#ffffff'); }); K.rect(px0 + pw - u, py - u * 3, u * 2, u * 4, '#ffd84d'); K.rect(px0 + pw * clamp(st.x / st.D, 0, 1) - u, py - u, u * 2, u * 3, '#ff5d5d');
      const want = st.D / st.limit * 3.6, pace = st.t > 2 ? st.x / st.t * 3.6 : want; K.text('PACE ' + pace.toFixed(0) + '  NEED ' + Math.ceil(want), px0, py + u * 4, { s: small, c: pace + 0.5 < want ? '#b3261e' : '#22304d', sh: null });
      if (st.msgT > 0) K.text(st.msg, K.W / 2, st.fy + st.fh * 0.3, { a: 'c', s: K.width(st.msg, u + 1) > st.fw - 4 * u ? small : u + 1, c: '#b3261e' });
      else if (st.t < 4 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'HOLD ▶ TO PEDAL, ◀ TO BRAKE' : 'RIGHT OR SPACE = PEDAL   LEFT = BRAKE', K.W / 2, st.fy + st.fh * 0.3, { a: 'c', s: small, c: '#22304d', sh: null });
      K.hud(st.score, st.lives, Math.round(st.x) + '/' + st.D + ' M  BELL ' + Math.max(0, Math.ceil(st.limit - st.t)));
    },
    focus: function (st) { return [st.fx + st.fw * 0.3, st.fy + st.fh * BIKE_Y + 4, 9]; }      /* under the wheels of the bicycle */
  });

  /* ================= CUE LAB: pocket billiards; aim, choose how hard, and shoot =================
     The table is two units wide and one deep. What a shot does is worked out when it is struck, by stepping every ball until all lie still
     (poolSim); the screen then only shows it. A stage asks for so many balls in so many shots. The cue ball in a pocket costs a heart. On
     a line shows where the cue ball meets its first ball and where that ball will go: a long line on the lower stages, a short one at the top. */
  const TW = 2, RB = 0.03, POCK = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], BALLC = ['#ffffff', '#ffd84d', '#4d9bff', '#ff5d5d', '#b98cff', '#ff9f43', '#2f9e55', '#8a5a2b', '#1c2233', '#ff8fa3'];
  function poolSim(balls, ang, pow, PR, rec, loots) {
    const B = balls.map(function (b) { return { x: b.x, y: b.y, vx: 0, vy: 0, on: b.on }; }), n = B.length, h = 1 / 240, MU = 0.7, pots = [], took = [], frames = rec ? [] : null; let t = 0, scratch = false, first = -1, moving = true, step = 0;
    B[0].vx = Math.cos(ang) * pow * 3.2; B[0].vy = Math.sin(ang) * pow * 3.2;
    while (moving && t < 14) {
      moving = false;
      for (let i = 0; i < n; i++) {
        const b = B[i]; if (!b.on) continue; const s = Math.hypot(b.vx, b.vy); if (s <= 0) continue; const d = MU * h; if (s <= d) { b.vx = b.vy = 0; continue; }
        b.vx *= (s - d) / s; b.vy *= (s - d) / s; b.x += b.vx * h; b.y += b.vy * h; moving = true;
        let down = false; for (let k = 0; k < 6; k++) if (Math.hypot(b.x - POCK[k][0], b.y - POCK[k][1]) < (k === 1 || k === 4 ? PR * 0.9 : PR)) { down = true; break; }
        if (down) { b.on = false; b.vx = b.vy = 0; if (i === 0) scratch = true; else pots.push(i); continue; }
        if (b.x < RB) { b.x = RB; b.vx = -b.vx * 0.82; } else if (b.x > TW - RB) { b.x = TW - RB; b.vx = -b.vx * 0.82; }
        if (b.y < RB) { b.y = RB; b.vy = -b.vy * 0.82; } else if (b.y > 1 - RB) { b.y = 1 - RB; b.vy = -b.vy * 0.82; }
      }
      for (let i = 0; i < n; i++) {
        const a = B[i]; if (!a.on) continue;
        for (let j = i + 1; j < n; j++) {
          const b = B[j]; if (!b.on) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * RB || d === 0) continue;
          const nx = dx / d, ny = dy / d, rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, push = (2 * RB - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
          if (rv < 0) { const jv = 0.98 * rv; a.vx += nx * jv; a.vy += ny * jv; b.vx -= nx * jv; b.vy -= ny * jv; if (first < 0 && i === 0) first = j; }
        }
      }
      if (loots && B[0].on) for (let k = 0; k < loots.length; k++) if (took.indexOf(k) < 0 && Math.hypot(B[0].x - loots[k].x, B[0].y - loots[k].y) < RB * 1.8) took.push(k);
      t += h; if (rec && step++ % 4 === 0) frames.push(B.map(function (b) { return b.on ? [b.x, b.y] : null; }));
    }
    return { end: B.map(function (b) { return { x: b.x, y: b.y, on: b.on }; }), pots: pots, scratch: scratch, first: first, took: took, t: t, frames: frames };
  }
  function poolBox(st) {                              /* where the cloth lies on the screen, with room around it for the pockets of the corners: lying on a wide screen, standing on a narrow one */
    const u = K.u; if (st.rot) { const w = Math.floor(Math.min((st.fw - 6 * u) / 1.18, (st.fh - 46 * u) / 2.18)), h = w * 2; return { x: Math.round(K.W / 2 - w / 2), y: Math.round(st.fy + (st.fh - h) / 2 + 6 * u), w: w, h: h, s: w, rot: true }; }
    const w = Math.floor(Math.min((st.fw - 6 * u) / 1.09, (st.fh - 30 * u) * 2 / 1.18)), h = w / 2; return { x: Math.round(K.W / 2 - w / 2), y: Math.round(st.fy + (st.fh - h) / 2 + 4 * u), w: w, h: h, s: h, rot: false };
  }
  function poolPt(T, x, y) { return T.rot ? [T.x + (1 - y) * T.w, T.y + x / TW * T.h] : [T.x + x / TW * T.w, T.y + y * T.h]; }      /* a point of the table on the screen (the standing table is the lying one turned a quarter) */
  function poolAt(T, px, py) { return T.rot ? [(py - T.y) / T.h * TW, 1 - (px - T.x) / T.w] : [(px - T.x) / T.w * TW, (py - T.y) / T.h]; }      /* and a point of the screen on the table */
  function poolRay(st) {                              /* where the cue ball, sent the way it is aimed, first meets a ball or a cushion */
    const c = st.balls[0], dx = Math.cos(st.ang), dy = Math.sin(st.ang); let x = c.x, y = c.y;
    for (let s = 0; s < 500; s++) { x += dx * 0.008; y += dy * 0.008; if (x < RB || x > TW - RB || y < RB || y > 1 - RB) return { x: x, y: y, hit: -1 }; for (let i = 1; i < st.balls.length; i++) { const b = st.balls[i]; if (b.on && Math.hypot(b.x - x, b.y - y) < 2 * RB) return { x: x, y: y, hit: i }; } }
    return { x: x, y: y, hit: -1 };
  }
  function poolAfter(st) {                            /* the balls lie still: what the shot brought */
    const s = st.shot, n = s.pots.length, T = poolBox(st), cx = T.x + T.w / 2, cy = T.y + T.h / 2; st.mode = 'aim'; st.shot = null; st.aim = null;
    st.balls.forEach(function (b, i) { b.x = s.end[i].x; b.y = s.end[i].y; b.on = s.end[i].on; });
    s.took.slice().sort(function (a, b) { return b - a; }).forEach(function (k) { const l = st.loots[k], q = poolPt(T, l.x, l.y); arcTake(K, st, l.kind, q[0], q[1]); st.loots.splice(k, 1); });
    if (n) { let pts = 0; for (let k = 0; k < n; k++) pts += 100 + 60 * k; st.potted += n; st.score += pts; st.msg = (n > 1 ? n + ' IN ONE SHOT! +' : 'DOWN IT GOES +') + pts; st.good = true; K.snd('good', 1 + n * 0.1); K.burst(cx, cy, ['#ffd84d', '#fff', '#7dff9b'], 10 + n * 8, 220); }
    if (s.scratch) {
      const c = st.balls[0]; c.on = true; c.x = 0.5; c.y = 0.5; for (let g = 0; g < 60 && st.balls.some(function (b, i) { return i && b.on && Math.hypot(b.x - c.x, b.y - c.y) < 2.4 * RB; }); g++) c.x += 0.05;
      st.lives--; st.msg = 'SCRATCH. THE CUE BALL WENT DOWN.'; st.good = false; K.snd('bad'); K.shake(8);
    } else if (!n) { st.msg = 'NOTHING DROPPED'; st.good = false; K.snd('wall'); }
    st.msgT = 1.3;
    if (st.potted >= st.need) { st.cleared = true; st.score += 200 + st.shots * 80 + st.lives * 100; }
    else if (st.lives <= 0 || st.shots <= 0) { st.dead = true; K.snd('lose'); }
  }
  games.pool = game({
    title: 'CUE LAB', how: 'AIM, CHOOSE HOW HARD, SHOOT. POCKET THE BALLS ASKED FOR.', icon: 'pool', pads: 'a',
    stage: function (st, lv) {                         /* more balls to pocket, lying farther from the pockets, narrower pockets, fewer shots to spare, and a guide line that grows short */
      const p = lv.p, r = arcRand(lv.seed), need = 2 + Math.round(3 * p) + (lv.boss ? 1 : 0), nb = need + 2, balls = [{ x: 0.5, y: 0.5, on: true }], lr = arcRand(lv.seed ^ LOOTSEED), loots = []; let guard = 0;
      while (balls.length < nb + 1 && guard++ < 4000) {
        let x, y; if (r() < 1 - 0.6 * p) { const P = POCK[Math.floor(r() * 6)], d = 0.16 + (0.14 + 0.36 * p) * r(), a = r() * 6.283; x = P[0] + Math.cos(a) * d; y = P[1] + Math.sin(a) * d; } else { x = 0.15 + 1.7 * r(); y = 0.15 + 0.7 * r(); }
        if (x < 0.1 || x > 1.9 || y < 0.1 || y > 0.9 || balls.some(function (b, i) { return Math.hypot(b.x - x, b.y - y) < (i ? 0.09 : 0.25); })) continue; balls.push({ x: x, y: y, on: true });
      }
      for (let i = Math.min(5, arcLootN(lv, 1)), g = 0; i > 0 && g < 200; g++) { const x = 0.2 + 1.6 * lr(), y = 0.2 + 0.6 * lr(); if (balls.some(function (b) { return Math.hypot(b.x - x, b.y - y) < 0.1; })) continue; loots.push({ x: x, y: y, kind: arcLoot(lv, lr()) }); i--; }   /* things lie on the cloth: the cue ball takes what it rolls over */
      Object.assign(st, { lv: lv, t: 0, balls: balls, need: need, shots: need + 4 - Math.round(p), potted: 0, lives: 3, score: 0, PR: 0.085 - 0.02 * p, ang: Math.atan2(balls[1].y - 0.5, balls[1].x - 0.5), pow: 0.6, mode: 'aim', shot: null, ft: 0, aim: null, loots: loots, msg: '', msgT: 0, good: false, armed: false, dead: false, cleared: false });
    },
    start: function (v, k, lv) { const st = { v: v }; games.pool.resize(st); games.pool.stage(st, lv); return st; },
    resize: function (st) { st.rot = K.W < 700; field(st, st.rot ? 0.62 : 1.55); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; if (!K.keys.a && !K.ptr.down) st.armed = true;
      if (st.mode === 'roll') { st.ft += dt; if (st.ft * 60 >= st.shot.frames.length + 10) poolAfter(st); return; }
      const cue = st.balls[0], fine = K.keys.b ? 0.2 : 1.1; let shoot = st.armed && K.hit('a');
      if (K.keys.left) st.ang -= fine * dt; if (K.keys.right) st.ang += fine * dt; if (K.keys.up) st.pow = clamp(st.pow + 0.6 * dt, 0.15, 1); if (K.keys.down) st.pow = clamp(st.pow - 0.6 * dt, 0.15, 1);
      if (K.ptr.moved || K.ptr.tap) {                  /* the mouse aims as it moves and shoots with a click; a finger aims with every tap on the table and shoots with the round button */
        const T = poolBox(st), q = poolAt(T, K.ptr.x, K.ptr.y), d = Math.hypot(q[0] - cue.x, q[1] - cue.y);
        if (K.ptr.tap && st.armed && !K.coarse) shoot = true;
        if (d > 0.04 && (!K.coarse || (q[0] > -0.1 && q[0] < TW + 0.1 && q[1] > -0.1 && q[1] < 1.1))) { st.ang = Math.atan2(q[1] - cue.y, q[0] - cue.x); st.pow = clamp(d / 0.9, 0.15, 1); st.aim = q; }
      }
      if (shoot && st.shots > 0) { st.shot = poolSim(st.balls, st.ang, st.pow, st.PR, true, st.loots); st.mode = 'roll'; st.ft = 0; st.shots--; K.snd('shot', 0.8 + st.pow * 0.5); }
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), T = poolBox(st), P = function (x, y) { return poolPt(T, x, y); }, r = Math.max(4, RB * T.s), p = st.lv.p, pr = st.PR * T.s;
      const dot = function (x, y, col) { const q = P(x, y); K.rect(q[0] - 1, q[1] - 1, 2, 2, col); };
      ground(st, '#101a2c', '#ffe7b5'); const pen = clip(st); K.rect(T.x - u * 5, T.y - u * 5, T.w + u * 10, T.h + u * 10, '#6b4423'); K.rect(T.x - u * 2, T.y - u * 2, T.w + u * 4, T.h + u * 4, '#8a5a2b'); K.rect(T.x, T.y, T.w, T.h, '#1f7a4a');
      for (let i = 1; i < 8; i++) { const q = P(i * 0.25, 0); if (T.rot) K.rect(T.x + T.w + u * 3, q[1] - 1, u, 2, '#ffe7b5'); else K.rect(q[0] - 1, T.y - u * 4, 2, u, '#ffe7b5'); }
      POCK.forEach(function (H, k) { const q = P(H[0], H[1]); disc(q[0], q[1], (k === 1 || k === 4 ? 0.9 : 1) * pr, '#05080f'); });
      st.loots.forEach(function (l) { const q = P(l.x, l.y); loot(l.kind, q[0], q[1], Math.max(1, u - 1)); });
      const fr = st.mode === 'roll' ? st.shot.frames[Math.min(st.shot.frames.length - 1, Math.floor(st.ft * 60))] : null;
      if (st.mode === 'aim') {                         /* the line of the shot, the first thing the cue ball meets, and the cue behind it */
        const c = st.balls[0], hit = poolRay(st), dx = Math.cos(st.ang), dy = Math.sin(st.ang), len = Math.hypot(hit.x - c.x, hit.y - c.y), g = P(hit.x, hit.y);
        for (let s = 0.05; s < len; s += 0.05) dot(c.x + dx * s, c.y + dy * s, 'rgba(255,255,255,0.75)');
        pen.strokeStyle = 'rgba(255,255,255,0.85)'; pen.lineWidth = Math.max(1, u - 1); pen.beginPath(); pen.arc(g[0], g[1], r, 0, 6.2832); pen.stroke();      /* where the cue ball will be when it meets something */
        if (hit.hit > 0) { const b = st.balls[hit.hit], nx = (b.x - hit.x) / (2 * RB), ny = (b.y - hit.y) / (2 * RB), L = 0.36 * (1 - 0.75 * p) + 0.04; for (let s = 0.05; s < L; s += 0.04) dot(b.x + nx * s, b.y + ny * s, '#ffd84d'); }
        const back = 0.06 + st.pow * 0.16, c0 = P(c.x - dx * back, c.y - dy * back), c1 = P(c.x - dx * (back + 0.55), c.y - dy * (back + 0.55)), c2 = P(c.x - dx * (back + 0.05), c.y - dy * (back + 0.05)); K.line(c0[0], c0[1], c1[0], c1[1], '#e9c46a', Math.max(2, u)); K.line(c0[0], c0[1], c2[0], c2[1], '#4d9bff', Math.max(2, u));
      }
      st.balls.forEach(function (b, i) { const w = fr ? fr[i] : b.on ? [b.x, b.y] : null; if (!w) return; const q = P(w[0], w[1]); disc(q[0] + 2, q[1] + 2, r, 'rgba(0,0,0,0.3)'); disc(q[0], q[1], r, BALLC[i % BALLC.length]); if (i) K.rect(q[0] - r * 0.3, q[1] - r * 0.3, r * 0.6, r * 0.6, '#ffffff'); });
      pen.restore();
      /* how hard, and the shots that are left: under the table, clear of its pockets */
      const hx0 = T.rot ? st.fx + u * 4 : T.x, hx1 = T.rot ? st.fx + st.fw - u * 4 : T.x + T.w, by = Math.round(T.y + T.h + Math.max(u * 8, pr + u * 3)), pw0 = K.width('POWER', small) + u * 3, bar = (hx1 - hx0) * 0.3;
      K.text('POWER', hx0, by, { s: small, c: '#9fb6d4' }); K.rect(hx0 + pw0, by, bar, u * 5, '#05080f'); K.rect(hx0 + pw0, by, bar * st.pow, u * 5, st.pow > 0.8 ? '#ff6b6b' : '#7dff9b');
      for (let i = 0; i < st.shots; i++) K.rect(hx1 - u * 3 - i * u * 4, by, u * 3, u * 5, '#4d9bff'); K.text('SHOTS', hx1 - u * 4 - st.shots * u * 4, by, { a: 'r', s: small, c: '#9fb6d4' });
      const ty = Math.round(T.y - Math.max(u * 16, pr + u * 2 + 7 * (u + 1)));      /* what is said stands above the table, clear of its pockets */
      if (st.msgT > 0) K.text(st.msg, K.W / 2, ty, { a: 'c', s: K.width(st.msg, u + 1) > st.fw - 4 * u ? small : u + 1, c: st.good ? '#7dff9b' : '#ff6b6b' });
      else if (st.mode === 'aim' && st.t < 5 && Math.floor(st.t * 2.5) % 2) (K.coarse ? ['TAP THE TABLE TO AIM.', 'PRESS ● TO SHOOT.'] : K.width('MOVE THE MOUSE TO AIM, CLICK TO SHOOT. OR ARROWS + SPACE', small) > st.fw - 4 * u ? ['MOVE THE MOUSE TO AIM,', 'CLICK TO SHOOT.'] : ['MOVE THE MOUSE TO AIM, CLICK TO SHOOT. OR ARROWS + SPACE']).forEach(function (t, i, all) { K.text(t, K.W / 2, ty - (all.length - 1 - i) * 9 * small, { a: 'c', s: small, c: '#7fe0ff' }); });
      K.hud(st.score, st.lives, 'POCKETED ' + st.potted + '/' + st.need + '  SHOTS ' + st.shots);
    },
    focus: function (st) { const T = poolBox(st), c = st.balls[0]; return [poolPt(T, c.x, c.y)[0], st.fy + st.fh + K.u + 4, 6]; }      /* below the field, under the cue ball */
  });

  /* ================= PROBABILITY POKER: five-card draw, measured against a sensible player =================
     Five cards are dealt; keep any of them and draw once. A stage is a handful of hands, and what they have to win together is set from
     what a player who keeps the sensible cards (pokerHold) wins with the very same deals: a share of it on the lower stages, all of it at
     the top. So a stage can always be cleared by playing well, whatever the cards. A hand that is not played in time is drawn as it stands. */
  const PAY = [['ROYAL FLUSH', 1500], ['STRAIGHT FLUSH', 800], ['FOUR OF A KIND', 400], ['FULL HOUSE', 180], ['FLUSH', 120], ['STRAIGHT', 100], ['THREE OF A KIND', 60], ['TWO PAIR', 40], ['PAIR', 20], ['NOTHING', 0]];
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const SUIT = [
    { rows: ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk', 'kkkkkkk', '.k.k.k.', '..kkk..'], pal: { k: '#1c2233' } },          /* spades */
    { rows: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], pal: { r: '#d2263c' } },          /* hearts */
    { rows: ['...r...', '..rrr..', '.rrrrr.', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], pal: { r: '#d2263c' } },          /* diamonds */
    { rows: ['..kkk..', '..kkk..', 'kk.k.kk', 'kkkkkkk', 'kk.k.kk', '...k...', '..kkk..'], pal: { k: '#1c2233' } }           /* clubs */
  ];
  /* a card is rank * 4 + suit, the rank from 0 (a two) to 12 (an ace). What five cards are: the row of PAY they earn */
  function pokerRank(h) {
    const r = h.map(function (c) { return c >> 2; }).sort(function (a, b) { return a - b; }), flush = h.every(function (c) { return (c & 3) === (h[0] & 3); }), cnt = {}; r.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; });
    const g = Object.keys(cnt).map(function (k) { return cnt[k]; }).sort(function (a, b) { return b - a; }), wheel = r.join() === '0,1,2,3,12', straight = g.length === 5 && (r[4] - r[0] === 4 || wheel);
    if (straight && flush) return r[0] === 8 ? 0 : 1; if (g[0] === 4) return 2; if (g[0] === 3 && g[1] === 2) return 3; if (flush) return 4; if (straight) return 5; if (g[0] === 3) return 6; if (g[0] === 2 && g[1] === 2) return 7; return g[0] === 2 ? 8 : 9;
  }
  function pokerHold(h) {                             /* what a sensible player keeps: a made hand, what is paired, four to a flush, four in a row open at both ends, else the high cards */
    const rk = pokerRank(h), r = h.map(function (c) { return c >> 2; }), s = h.map(function (c) { return c & 3; }), cnt = {}; r.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; });
    if (rk <= 5 && rk !== 2) return [true, true, true, true, true];
    if (rk <= 8) return r.map(function (x) { return cnt[x] >= 2; });
    for (let k = 0; k < 4; k++) if (s.filter(function (x) { return x === k; }).length === 4) return s.map(function (x) { return x === k; });
    const uq = r.slice().sort(function (a, b) { return a - b; }); for (let i = 0; i < 2; i++) if (uq[i + 3] - uq[i] === 3 && uq[i] > 0 && uq[i + 3] < 12) return r.map(function (x) { return x >= uq[i] && x <= uq[i + 3]; });
    const top = r.map(function (x, i) { return i; }).sort(function (a, b) { return r[b] - r[a]; }), keep = [false, false, false, false, false]; keep[top[0]] = true; if (r[top[1]] >= 8) keep[top[1]] = true; return keep;
  }
  function pokerDeck(seed) { const r = arcRand(seed), d = []; for (let i = 0; i < 52; i++) d.push(i); for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; } return d; }
  function pokerPlay(deck, hold) { let k = 5; return deck.slice(0, 5).map(function (c, i) { return hold[i] ? c : deck[k++]; }); }      /* the hand after the draw: what is not kept is replaced from the top of the pack, left to right */
  function pokerDeal(st) { st.deck = st.decks[st.hand]; st.cards = st.deck.slice(0, 5); st.hold = [false, false, false, false, false]; st.cur = 0; st.phase = 'pick'; st.clock = st.clock0; st.won = 0; st.rank = 9; }
  function pokerDraw(st) {
    const before = st.cards; st.cards = pokerPlay(st.deck, st.hold); st.fresh = st.cards.map(function (c, i) { return c !== before[i]; }); st.rank = pokerRank(st.cards); st.won = PAY[st.rank][1]; st.total += st.won; st.phase = 'show'; st.wait = st.won ? 1.7 : 1.1;
    const g = st.gold[st.hand]; if (g && st.won && st.hold[g.i]) arcTake(K, st, g.kind, K.W / 2, st.fy + st.fh * 0.2);
    if (st.won) { st.score += st.won * 4 + Math.round(Math.max(0, st.clock) * 3); K.snd('good', 1 + (9 - st.rank) * 0.08); K.burst(K.W / 2, st.fy + st.fh * 0.4, ['#ffd84d', '#fff'], 8 + (9 - st.rank) * 5, 220); } else K.snd('wall');
  }
  games.poker = game({
    title: 'PROBABILITY POKER', how: 'KEEP THE CARDS WORTH KEEPING. DRAW ONCE. WIN WHAT IS ASKED.', icon: 'poker', pads: '',
    stage: function (st, lv) {                         /* a larger share of what a sensible player wins has to be won, and less time to think about each hand */
      const p = lv.p, H = 5 + (lv.boss ? 1 : 0), lr = arcRand(lv.seed ^ LOOTSEED), gold = {}; let decks = [], bot = 0, best = 0;
      for (let tries = 0; tries < 30; tries++) {       /* the deals of the stage: always the same ones, and such that they can win something */
        decks = []; bot = 0; best = 0;
        for (let h = 0; h < H; h++) { const d = pokerDeck((lv.seed + h * 7919 + tries * 104729) >>> 0); decks.push(d); bot += PAY[pokerRank(pokerPlay(d, pokerHold(d.slice(0, 5))))][1]; let top = 0; for (let m = 0; m < 32; m++) top = Math.max(top, PAY[pokerRank(pokerPlay(d, [m & 1, m & 2, m & 4, m & 8, m & 16]))][1]); best += top; }
        if (bot >= 60) break;
      }
      for (let i = Math.min(H, arcLootN(lv, 1)), guard = 0; i > 0 && guard < 99; guard++) { const h = Math.floor(lr() * H); if (gold[h] == null) { gold[h] = { i: Math.floor(lr() * 5), kind: arcLoot(lv, lr()) }; i--; } }   /* a golden card: kept in a hand that wins, it brings what it carries */
      Object.assign(st, { lv: lv, t: 0, H: H, decks: decks, hand: 0, total: 0, bot: bot, best: best, need: clamp(Math.round(bot * (0.4 + 0.6 * p) / 20) * 20, 20, best), clock0: 16 - 9 * p, gold: gold, score: 0, btn: [], fresh: [], armed: false, dead: false, cleared: false });
      pokerDeal(st);
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.8 : 1.45); games.poker.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.8 : 1.45); },
    update: function (st, dt) {
      st.t += dt; if (!K.keys.a && !K.ptr.down) st.armed = true;
      if (st.phase === 'show') {
        st.wait -= dt; if (st.wait > 0) return; st.hand++;
        if (st.hand >= st.H) { if (st.total >= st.need) { st.cleared = true; st.score += 200 + (st.total - st.need) * 2; } else { st.dead = true; K.snd('lose'); } return; }
        pokerDeal(st); return;
      }
      st.clock -= dt; const d = K.digit(); let go = st.armed && K.hit('a'), flip = d >= 1 && d <= 5 ? d - 1 : -1;
      if (K.hit('left')) st.cur = (st.cur + 4) % 5; if (K.hit('right')) st.cur = (st.cur + 1) % 5; if (K.hit('up') || K.hit('down')) flip = st.cur;
      if (K.ptr.tap && st.armed) st.btn.forEach(function (b, i) { if (inBox(b, K.ptr.x, K.ptr.y)) { if (i < 5) flip = i; else go = true; } });
      if (flip >= 0) { st.hold[flip] = !st.hold[flip]; st.cur = flip; K.snd('tick', st.hold[flip] ? 1.3 : 0.9); }
      if (go || st.clock <= 0) pokerDraw(st);
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), narrow = st.fw < 560, cw = Math.floor(Math.min(st.fw * (narrow ? 0.18 : 0.125), st.fh * (narrow ? 0.2 : 0.24))), ch = Math.round(cw * 1.42), gap = Math.round(cw * 0.12), row = 5 * cw + 4 * gap, cx0 = narrow ? K.W / 2 - row / 2 : st.fx + u * 6, cy = Math.round(st.fy + (narrow ? st.fh * 0.14 : (st.fh - ch - u * 32) / 2 + u * 6));
      ground(st, '#0e3b2a', '#e9c46a'); st.btn = [];
      const live = st.phase === 'show' ? st.rank : pokerRank(st.cards), g = st.gold[st.hand];
      for (let i = 0; i < 5; i++) {
        const x = cx0 + i * (cw + gap), c = st.cards[i], rk = c >> 2, su = c & 3, red = su === 1 || su === 2, held = st.hold[i], lift = held && st.phase === 'pick' ? u * 3 : 0, y = cy - lift, ts = Math.max(2, Math.floor(cw / 22)); st.btn.push([x, cy - u * 3, cw, ch + u * 14]);
        K.rect(x + 2, y + 2, cw, ch, 'rgba(0,0,0,0.35)'); K.rect(x, y, cw, ch, st.phase === 'show' && st.fresh[i] ? '#fff6c9' : '#f8f6ee'); K.frame(x, y, cw, ch, g && g.i === i && st.phase === 'pick' ? '#ffb300' : '#22304d', g && g.i === i && st.phase === 'pick' ? Math.max(2, u) : 1);
        K.text(RANKS[rk], x + ts * 2, y + ts * 2, { s: ts, c: red ? '#d2263c' : '#1c2233', sh: null }); const ps = Math.max(1, Math.floor(cw / 14)); K.spr(SUIT[su], x + cw / 2, y + ch * 0.6, ps); K.spr(SUIT[su], x + cw - ps * 5, y + ps * 5, Math.max(1, Math.floor(ps / 2)));
        if (g && g.i === i && st.phase === 'pick') loot(g.kind, x + cw / 2, y - u * 5, u);
        if (held) K.text('KEEP', x + cw / 2, cy + ch + u * 2, { a: 'c', s: small, c: '#7dff9b' }); else if (!K.coarse && st.phase === 'pick') K.text(String(i + 1), x + cw / 2, cy + ch + u * 2, { a: 'c', s: small, c: 'rgba(255,255,255,0.4)' });
        if (i === st.cur && st.phase === 'pick' && !K.coarse) K.rect(x, cy + ch + u * 10, cw, u, '#ffd76a');
      }
      /* the button that draws, and the table of what hands win */
      const all = st.hold.every(function (h) { return h; }), bw = Math.min(row, u * 60), bh = u * 13, bx = narrow ? K.W / 2 - bw / 2 : cx0 + row / 2 - bw / 2, by = cy + ch + u * 15; st.btn.push([bx, by, bw, bh]);
      if (st.phase === 'pick') { K.rect(bx, by, bw, bh, '#e9c46a'); K.frame(bx, by, bw, bh, '#fff6e0', u); K.text(all ? 'STAND' : 'DRAW', bx + bw / 2, by + bh / 2 - 3.5 * u, { a: 'c', s: u, c: '#1c2233', sh: null }); const left = clamp(st.clock / st.clock0, 0, 1); K.rect(bx, by + bh + u * 2, bw, u * 2, '#06150f'); K.rect(bx, by + bh + u * 2, bw * left, u * 2, left < 0.25 ? '#ff6b6b' : '#7dff9b'); }
      else K.text(PAY[st.rank][0] + (st.won ? ' +' + st.won : ''), bx + bw / 2, by + bh / 2 - 3.5 * u, { a: 'c', s: u, c: st.won ? '#ffd76a' : '#9fb6d4' });
      const tx = narrow ? st.fx + u * 4 : cx0 + row + u * 8, ty = narrow ? by + bh + u * 8 : cy, lh = Math.max(8 * small, Math.min(10 * small, (st.fy + st.fh - ty - u * 2) / 9)), tw = st.fx + st.fw - tx - u * 4;
      for (let i = 0; i < 9; i++) { const on = i === live; if (on) K.rect(tx - u, ty + i * lh - u, tw + 2 * u, lh, 'rgba(233,196,106,0.25)'); K.text(PAY[i][0], tx, ty + i * lh, { s: small, c: on ? '#ffd76a' : '#cfe3d6', sh: null }); K.text(String(PAY[i][1]), tx + tw, ty + i * lh, { a: 'r', s: small, c: on ? '#ffd76a' : '#cfe3d6', sh: null }); }
      K.text('WON ' + st.total + ' OF ' + st.need, narrow ? K.W / 2 : cx0 + row / 2, st.fy + u * 4, { a: 'c', s: u, c: st.total >= st.need ? '#7dff9b' : '#fff' });
      K.hud(st.score, null, 'HAND ' + Math.min(st.hand + 1, st.H) + '/' + st.H + '  WON ' + st.total + '/' + st.need);
    },
    focus: function (st) { const b = st.btn[st.cur]; return [b ? b[0] + b[2] / 2 : K.W / 2, st.fy + st.fh + K.u + 4, 9]; }      /* below the field, under the card in hand */
  });

  /* ================= MAPLE HEIST: a board game. Tap the maples, carry the sap home past the rangers, boil it into things =================
     A turn: the die gives two to four moves. Stepping on a maple that runs takes a bucket of sap (two can be carried); stepping on the shack
     boils what is carried, and every two buckets become the next thing on the list. Then the rangers walk their rounds. A ranger next to a
     player who carries sap takes it, and a heart; in a bush nobody is seen, and with empty hands one is only a hiker. The board, the rounds
     and the throws of the die are the same every time a stage is tried, so a stage can be planned. */
  const MW = 8, MH = 6, MITEMS = ['MAPLE SYRUP', 'MAPLE TAFFY', 'MAPLE COOKIES', 'PANCAKE STACK', 'MAPLE BUTTER', 'MAPLE FUDGE'], MDIE = [2, 2, 3, 3, 4, 4];
  function mapleLoop(x0, y0, x1, y1) { const L = []; for (let x = x0; x < x1; x++) L.push([x, y0]); for (let y = y0; y < y1; y++) L.push([x1, y]); for (let x = x1; x > x0; x--) L.push([x, y1]); for (let y = y1; y > y0; y--) L.push([x0, y]); return L; }
  function mapleSeen(st, x, y, ahead) {                /* would a player carrying sap be caught at a square: a ranger on it or next to it, now (ahead 0) or at any step of its next round */
    if (st.bush[y * MW + x]) return false;
    for (let i = 0; i < st.rangers.length; i++) { const R = st.rangers[i]; for (let k = 0; k <= (ahead ? st.rs : 0); k++) { const q = R.loop[(R.i + k) % R.loop.length]; if (Math.abs(q[0] - x) + Math.abs(q[1] - y) <= 1) return true; } }
    return false;
  }
  function mapleCaught(st) {
    st.lives--; st.carry = 0; st.pos = [0, MH - 1]; st.steps = 0; if (st.lives <= 0) st.dead = true; if (st.dry) return;
    const B = mapleBox(st); st.msg = 'CAUGHT WITH THE SAP. BACK TO THE SHACK.'; st.msgT = 1.5; st.good = false; K.snd('bad'); K.shake(10); K.burst(B.x + B.cs / 2, B.y + (MH - 0.5) * B.cs, ['#ff6b6b', '#fff'], 16, 220);
  }
  function mapleStep(st, x, y) {                      /* one move of the player onto a neighbouring square */
    if (x < 0 || y < 0 || x >= MW || y >= MH || st.steps <= 0) return false; const k = y * MW + x, B = st.dry ? null : mapleBox(st), X = B ? B.x + (x + 0.5) * B.cs : 0, Y = B ? B.y + (y + 0.5) * B.cs : 0, cs = B ? B.cs : 0;
    st.pos = [x, y]; st.steps--; if (B) K.snd('step', 1.2);
    const T = st.tree[k]; if (T && T.wait === 0 && st.carry < 2) { st.carry++; T.wait = st.regrow; st.score += 15; if (B) { K.float('+1 SAP', X, Y - cs * 0.5, '#ffd76a'); K.snd('coin', 0.9); } }
    if (B) for (let i = st.loots.length - 1; i >= 0; i--) if (st.loots[i].k === k) { arcTake(K, st, st.loots[i].kind, X, Y - cs * 0.6); st.loots.splice(i, 1); }
    if (x === 0 && y === MH - 1 && st.carry) {
      st.got += st.carry; st.score += 25 * st.carry; st.carry = 0;
      while (st.made < st.items && st.got >= Math.min(st.need, 2 * (st.made + 1))) { st.made++; st.score += 100 + 40 * st.made; if (B) { K.float(MITEMS[(st.made - 1) % MITEMS.length] + '!', X + cs, Y - cs * (0.4 + 0.5 * (st.made % 2)), '#7dff9b'); K.snd('good', 0.9 + st.made * 0.08); K.burst(X, Y, ['#e63946', '#ff9f43', '#fff'], 16, 220); } }
      if (st.got >= st.need) { st.cleared = true; st.score += 200 + Math.max(0, st.T - st.turn) * 25 + st.lives * 100; return true; }
    }
    if (st.carry && mapleSeen(st, x, y, false)) { mapleCaught(st); if (!st.dead) { st.phase = 'rangers'; st.rk = 0; st.rt = 0.7; } return true; }
    if (st.steps <= 0) { st.phase = 'rangers'; st.rk = 0; st.rt = 0.25; }
    return true;
  }
  function mapleWalk(st) { st.rangers.forEach(function (R) { R.i = (R.i + 1) % R.loop.length; }); if (st.carry && mapleSeen(st, st.pos[0], st.pos[1], false)) mapleCaught(st); }      /* the rangers go one square on */
  function mapleNight(st) {                           /* a turn is over: the maples run on, and the night is one turn shorter */
    st.turn++; Object.keys(st.tree).forEach(function (k) { if (st.tree[k].wait > 0) st.tree[k].wait--; });
    if (st.turn > st.T) { st.dead = true; if (!st.dry) { st.msg = 'SUNRISE. THE WOODS ARE FULL OF RANGERS.'; K.snd('lose'); } return; }
    st.phase = 'roll'; st.rt = 0.45;
  }
  function mapleRoll(st) { st.die = MDIE[Math.floor(st.dice() * 6)]; st.steps = st.die; st.phase = 'move'; }
  /* where a careful player would go with the moves of this turn: the way to the square from which the next delivery is nearest, never onto
     or past a square where a ranger would see the sap. It is how the turns a stage allows are measured, and it plays the game in the tests */
  function maplePlan(st, careless) {
    const R = mapleReach(st), shack = (MH - 1) * MW, man = function (a, b) { return Math.abs(a % MW - b % MW) + Math.abs(((a / MW) | 0) - ((b / MW) | 0)); }; let best = null;
    Object.keys(R.dist).forEach(function (ks) {
      const k = +ks, path = []; let c = k; while (R.from[c] >= 0) { path.unshift(c); c = R.from[c]; }
      let carry = st.carry, got = 0; const taken = {};
      for (let i = 0; i < path.length; i++) { const sq = path[i], T = st.tree[sq]; if (T && T.wait === 0 && !taken[sq] && carry < 2) { carry++; taken[sq] = 1; } if (sq === shack) { got += carry; carry = 0; } if (carry && !careless && mapleSeen(st, sq % MW, (sq / MW) | 0, false)) return; }
      if (carry && !careless && mapleSeen(st, k % MW, (k / MW) | 0, true)) return;
      const trees = Object.keys(st.tree).map(Number).filter(function (t) { return !taken[t]; }), cost = function (t) { return st.tree[t].wait * 2.5; };
      let f; if (st.got + got >= st.need) f = 0; else if (carry >= 2) f = man(k, shack); else if (carry === 1) { f = man(k, shack) + 4; trees.forEach(function (t) { f = Math.min(f, man(k, t) + cost(t) + man(t, shack)); }); }
      else { f = 99; trees.forEach(function (t) { let g = man(t, shack) + 4; trees.forEach(function (t2) { if (t2 !== t) g = Math.min(g, man(t, t2) + cost(t2) + man(t2, shack)); }); f = Math.min(f, man(k, t) + cost(t) + g); }); }
      const val = got * 100 - f - path.length * 0.01; if (!best || val > best.val) best = { val: val, path: path };
    });
    return best;
  }
  function mapleDry(S) {                              /* the turns the careful player needs for a board (99 when it does not get there) */
    const st = Object.assign({}, S, { dry: true, T: 99, tree: {}, rangers: S.rangers.map(function (R) { return { loop: R.loop, i: R.i }; }), pos: S.pos.slice(), dice: arcRand(S.seed) }); Object.keys(S.tree).forEach(function (k) { st.tree[k] = { wait: 0 }; });
    for (let guard = 0; guard < 400 && !st.cleared && !st.dead; guard++) {
      mapleRoll(st);
      for (let m = 0; m < 5 && st.phase === 'move' && !st.cleared && !st.dead; m++) { const b = maplePlan(st, false); if (!b || !b.path.length) break; mapleStep(st, b.path[0] % MW, (b.path[0] / MW) | 0); }
      if (st.cleared || st.dead) break; st.steps = 0; for (let k = 0; k < st.rs && !st.dead; k++) mapleWalk(st); if (!st.dead) mapleNight(st);
    }
    return st.cleared && st.lives === 3 ? st.turn : 99;
  }
  function mapleReach(st) {                           /* the squares the moves of this turn reach, and for each the square before it */
    const from = {}, dist = {}, q = [st.pos], k0 = st.pos[1] * MW + st.pos[0]; dist[k0] = 0; from[k0] = -1;
    while (q.length) { const c = q.shift(), kc = c[1] * MW + c[0]; if (dist[kc] >= st.steps) continue; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const x = c[0] + d[0], y = c[1] + d[1], k = y * MW + x; if (x < 0 || y < 0 || x >= MW || y >= MH || dist[k] != null) return; dist[k] = dist[kc] + 1; from[k] = kc; q.push([x, y]); }); }
    return { dist: dist, from: from };
  }
  function mapleBox(st) {                             /* where the board lies: with the die and the list beside it on a wide screen, under it on a narrow one */
    const u = K.u; if (st.fw < 560) { const cs = Math.floor(Math.min((st.fw - 6 * u) / MW, (st.fh - 34 * u) / (MH + 1.3))); return { cs: cs, x: Math.round(st.fx + (st.fw - cs * MW) / 2), y: Math.round(st.fy + 16 * u + Math.max(0, st.fh - 34 * u - cs * (MH + 1.3)) / 2), side: false }; }
    const cs = Math.floor(Math.min((st.fw - 6 * u) / (MW + 2.2), (st.fh - 22 * u) / MH)), w = cs * MW; return { cs: cs, x: Math.round(st.fx + (st.fw - w - cs * 2.2) / 2), y: Math.round(st.fy + 16 * u + (st.fh - 22 * u - cs * MH) / 2), side: true };
  }
  games.maple = game({
    title: 'MAPLE HEIST', how: 'TAP THE MAPLES. CARRY THE SAP TO THE SHACK. MIND THE RANGERS.', icon: 'maple', pads: '',
    stage: function (st, lv) {                         /* more sap to bring home in fewer turns, maples that take longer to run again, fewer bushes to hide in, a second ranger and quicker rounds */
      const p = lv.p, need = 4 + Math.round(3 * p) + (lv.boss ? 1 : 0), far = function (x, y) { return x + (MH - 1 - y); }; let S = null, turns = 99;
      for (let salt = 0; salt < 12 && turns >= 99; salt++) {      /* a board is kept when a careful player can bring the sap home on it */
        const r = arcRand((lv.seed + salt * 7919) >>> 0), lr = arcRand((lv.seed ^ LOOTSEED) + salt), tree = {}, bush = {}, loots = [], used = {};
        const put = function (min, rr) { for (let g = 0; g < 400; g++) { const x = Math.floor(rr() * MW), y = Math.floor(rr() * MH), k = y * MW + x; if (!used[k] && far(x, y) >= min) { used[k] = 1; return k; } } return -1; };
        used[(MH - 1) * MW] = 1;
        for (let i = 5 + Math.round(2 * p); i > 0; i--) { const k = put(3, r); if (k >= 0) tree[k] = { wait: 0 }; }
        for (let i = 5 - Math.round(2 * p); i > 0; i--) { const k = put(2, r); if (k >= 0) bush[k] = 1; }
        for (let i = arcLootN(lv, 1); i > 0; i--) { const k = put(2, lr); if (k >= 0) loots.push({ k: k, kind: arcLoot(lv, lr()) }); }      /* things lie in the woods: stepping on one takes it */
        const x0 = 2 + Math.floor(r() * 2), y0 = Math.floor(r() * 2), rangers = [{ loop: mapleLoop(x0, y0, x0 + 3 + Math.floor(r() * 2), y0 + 2 + Math.floor(r() * 2)), i: 0 }];
        if (p > 0.4) rangers.push({ loop: mapleLoop(3 + Math.floor(r() * 2), 3, 7, 5), i: 0 });
        rangers.forEach(function (R) { R.i = Math.floor(r() * R.loop.length); });
        S = { lv: lv, seed: (lv.seed ^ 0xd1ce) + salt, tree: tree, bush: bush, loots: loots, rangers: rangers, rs: 2 + (p > 0.7 ? 1 : 0), regrow: 3 + Math.round(2 * p), need: need, items: Math.ceil(need / 2), made: 0, got: 0, carry: 0, pos: [0, MH - 1], lives: 3, score: 0, turn: 1, die: 0, steps: 0, phase: 'roll', dead: false, cleared: false };
        turns = mapleDry(S);
      }
      Object.assign(st, S, { t: 0, T: turns >= 99 ? 40 : Math.ceil(turns * (1.6 - 0.5 * p)) + 1, par: turns, dice: arcRand(S.seed), rt: 0.6, rk: 0, msg: '', msgT: 0, good: false, armed: false });
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.9 : 1.5); games.maple.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.9 : 1.5); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; if (!K.keys.a && !K.ptr.down) st.armed = true;
      if (st.phase === 'roll') { st.rt -= dt; if (st.rt <= 0) { mapleRoll(st); K.snd('tick', 1.4); } return; }
      if (st.phase === 'rangers') {                    /* the rangers walk their rounds, a square at a time */
        st.rt -= dt; if (st.rt > 0) return;
        if (st.rk < st.rs) { st.rk++; st.rt = 0.16; mapleWalk(st); return; }
        mapleNight(st); return;
      }
      const x = st.pos[0], y = st.pos[1];
      if (K.hit('left')) mapleStep(st, x - 1, y); else if (K.hit('right')) mapleStep(st, x + 1, y); else if (K.hit('up')) mapleStep(st, x, y - 1); else if (K.hit('down')) mapleStep(st, x, y + 1);
      else if (st.armed && K.hit('a')) { st.steps = 0; st.phase = 'rangers'; st.rk = 0; st.rt = 0.2; }      /* the rest of the moves is given up: the player stays where he is */
      else if (K.ptr.tap && st.armed) {                /* a tap on a square in reach walks there; a tap on the square the player stands on ends the turn */
        const B = mapleBox(st), tx = Math.floor((K.ptr.x - B.x) / B.cs), ty = Math.floor((K.ptr.y - B.y) / B.cs); if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return;
        if (tx === x && ty === y) { st.steps = 0; st.phase = 'rangers'; st.rk = 0; st.rt = 0.2; return; }
        const R = mapleReach(st), path = []; let k = ty * MW + tx; if (R.dist[k] == null) return; while (R.from[k] >= 0) { path.unshift(k); k = R.from[k]; }
        for (let i = 0; i < path.length && st.phase === 'move' && !st.dead && !st.cleared; i++) { const before = st.lives; mapleStep(st, path[i] % MW, (path[i] / MW) | 0); if (st.lives < before) break; }
      }
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), B = mapleBox(st), cs = B.cs, bw = cs * MW, bh = cs * MH, C = function (k) { return [B.x + (k % MW) * cs, B.y + ((k / MW) | 0) * cs]; }, reach = st.phase === 'move' ? mapleReach(st) : null;
      ground(st, '#2a1d16', '#e9c46a'); K.rect(B.x - u * 3, B.y - u * 3, bw + u * 6, bh + u * 6, '#8a5a2b'); K.rect(B.x - u, B.y - u, bw + u * 2, bh + u * 2, '#5d4037');
      for (let k = 0; k < MW * MH; k++) {
        const q = C(k), x = k % MW, y = (k / MW) | 0; K.rect(q[0], q[1], cs - 1, cs - 1, (x + y) % 2 ? '#3f8f4f' : '#3a8549');
        if (st.carry && st.phase === 'move' && mapleSeen(st, x, y, true)) K.rect(q[0], q[1], cs - 1, cs - 1, 'rgba(255,80,80,0.28)');
        if (reach && reach.dist[k] > 0) K.frame(q[0] + 2, q[1] + 2, cs - 5, cs - 5, 'rgba(255,255,255,0.45)', 1);
      }
      st.rangers.forEach(function (R) { R.loop.forEach(function (q) { K.rect(B.x + (q[0] + 0.5) * cs - u / 2, B.y + (q[1] + 0.5) * cs - u / 2, u, u, 'rgba(255,255,255,0.35)'); }); });   /* the rounds of the rangers */
      Object.keys(st.bush).forEach(function (k) { const q = C(+k); disc(q[0] + cs * 0.5, q[1] + cs * 0.55, cs * 0.38, '#1f5c2e'); disc(q[0] + cs * 0.36, q[1] + cs * 0.45, cs * 0.16, '#2f7d3f'); disc(q[0] + cs * 0.64, q[1] + cs * 0.6, cs * 0.14, '#2f7d3f'); });
      Object.keys(st.tree).forEach(function (k) { const q = C(+k), T = st.tree[k], run = T.wait === 0; K.rect(q[0] + cs * 0.43, q[1] + cs * 0.5, cs * 0.14, cs * 0.42, '#6b4423'); disc(q[0] + cs * 0.5, q[1] + cs * 0.36, cs * 0.3, run ? '#e63946' : '#8a5a4a'); disc(q[0] + cs * 0.33, q[1] + cs * 0.42, cs * 0.17, run ? '#ff9f43' : '#9a6a5a'); disc(q[0] + cs * 0.68, q[1] + cs * 0.4, cs * 0.16, run ? '#ffd84d' : '#9a6a5a');
        if (run) { K.rect(q[0] + cs * 0.56, q[1] + cs * 0.66, cs * 0.2, cs * 0.2, '#cfd6e4'); K.rect(q[0] + cs * 0.56, q[1] + cs * 0.66, cs * 0.2, Math.max(1, cs * 0.06), '#4d9bff'); } else K.text(String(T.wait), q[0] + cs * 0.74, q[1] + cs * 0.62, { s: Math.max(1, small - 1), c: '#fff', sh: null }); });
      { const q = C((MH - 1) * MW); K.rect(q[0] + cs * 0.12, q[1] + cs * 0.42, cs * 0.76, cs * 0.5, '#b3261e'); K.rect(q[0] + cs * 0.06, q[1] + cs * 0.3, cs * 0.88, cs * 0.16, '#5d4037'); K.rect(q[0] + cs * 0.42, q[1] + cs * 0.62, cs * 0.18, cs * 0.3, '#2a2118'); K.rect(q[0] + cs * 0.66, q[1] + cs * 0.12, cs * 0.12, cs * 0.2, '#5d4037'); if (st.got) for (let i = 0; i < 3; i++) K.rect(q[0] + cs * (0.68 + 0.05 * i), q[1] + cs * (0.04 - 0.09 * i) - Math.round((st.t * 14) % (cs * 0.1)), u * 2, u * 2, 'rgba(255,255,255,' + (0.7 - i * 0.2) + ')'); }   /* the sugar shack; it smokes once something boils */
      st.loots.forEach(function (l) { const q = C(l.k); loot(l.kind, q[0] + cs / 2, q[1] + cs / 2, Math.max(1, Math.floor(cs / 14))); });
      st.rangers.forEach(function (R) { const q = R.loop[R.i], nx = R.loop[(R.i + st.rs) % R.loop.length], x = B.x + (q[0] + 0.5) * cs, y = B.y + (q[1] + 0.5) * cs;
        if (st.phase === 'move') K.frame(B.x + nx[0] * cs + 3, B.y + nx[1] * cs + 3, cs - 7, cs - 7, 'rgba(255,107,107,0.8)', Math.max(1, u - 1));      /* where the ranger will stand after its round */
        disc(x, y + cs * 0.12, cs * 0.3, '#6b7d3a'); disc(x, y - cs * 0.12, cs * 0.18, '#ffd9a8'); K.rect(x - cs * 0.3, y - cs * 0.26, cs * 0.6, cs * 0.08, '#8a5a2b'); K.rect(x - cs * 0.16, y - cs * 0.4, cs * 0.32, cs * 0.16, '#8a5a2b'); });
      { const x = B.x + (st.pos[0] + 0.5) * cs, y = B.y + (st.pos[1] + 0.5) * cs, hid = st.bush[st.pos[1] * MW + st.pos[0]]; disc(x, y + cs * 0.12, cs * 0.28, hid ? '#9fb0c8' : '#f4f1e6'); disc(x, y - cs * 0.12, cs * 0.17, '#ffd9a8'); K.rect(x - cs * 0.19, y - cs * 0.36, cs * 0.38, cs * 0.16, '#e63946'); K.rect(x - cs * 0.05, y - cs * 0.44, cs * 0.1, cs * 0.1, '#f4f1e6');
        for (let i = 0; i < st.carry; i++) { K.rect(x - cs * 0.3 + i * cs * 0.34, y + cs * 0.16, cs * 0.24, cs * 0.22, '#cfd6e4'); K.rect(x - cs * 0.3 + i * cs * 0.34, y + cs * 0.16, cs * 0.24, Math.max(1, cs * 0.07), '#ffb300'); } }
      /* the die, the moves left, and the things to make */
      const ds = Math.round(cs * (B.side ? 1.2 : 1.05)), dx = B.side ? Math.round(B.x + bw + cs * 0.3) : B.x, dy = B.side ? B.y : B.y + bh + u * 5, room = st.fx + st.fw - dx - u * 2, named = B.side && K.width('PANCAKE STACK', small) + u * 8 <= room,
        face = st.phase === 'roll' ? MDIE[Math.floor(st.t * 14) % 6] : st.die, pip = Math.max(2, Math.round(ds / 9)), what = st.phase === 'move' ? 'MOVES ' + st.steps : st.phase === 'roll' ? 'ROLL' : 'RANGERS';
      K.rect(dx, dy, ds, ds, '#f8f6ee'); K.frame(dx, dy, ds, ds, '#22304d', Math.max(1, u - 1)); ({ 2: [[0.28, 0.28], [0.72, 0.72]], 3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]] })[face || 2].forEach(function (q) { K.rect(dx + ds * q[0] - pip, dy + ds * q[1] - pip, pip * 2, pip * 2, '#e63946'); });
      if (B.side) K.text(what, dx + ds / 2, dy + ds + u * 3, { a: 'c', s: small, c: '#ffe7b5' }); else K.text(what, dx + ds + u * 4, dy + u, { s: small, c: '#ffe7b5' });
      for (let i = 0; i < st.items; i++) {             /* the things to make: a list beside the board, or a row of boxes under it */
        const xx = B.side ? dx : dx + ds + u * 4 + i * u * 8, yy = B.side ? dy + ds + u * 14 + i * u * 9 : dy + ds - u * 6, done = i < st.made; K.rect(xx, yy, u * 6, u * 6, done ? '#7dff9b' : '#3a2a20'); K.frame(xx, yy, u * 6, u * 6, '#e9c46a', 1); if (done) K.rect(xx + u * 2, yy + u * 2, u * 2, u * 2, '#0e3b2a');
        if (named) K.text(MITEMS[i % MITEMS.length], xx + u * 8, yy + u * 3 - 3.5 * small, { s: small, c: done ? '#7dff9b' : i === st.made ? '#ffe7b5' : '#8f7a63', sh: null });
      }
      if (named) ['2 SAP = 1 TREAT', 'A BUSH HIDES YOU', 'NO SAP, NO FINE'].forEach(function (t, i) { const yy = B.y + bh - (3 - i) * 9 * small; if (yy > dy + ds + u * 14 + st.items * u * 9 + u * 2) K.text(t, dx, yy, { s: small, c: '#b9a58a', sh: null }); });      /* the rules, where there is room for them */
      const nxt = st.made < st.items ? MITEMS[st.made % MITEMS.length] + ': ' + Math.max(0, Math.min(st.need, 2 * (st.made + 1)) - st.got) + ' MORE SAP' : 'ALL MADE';
      K.text(st.msgT > 0 ? st.msg : 'NEXT ' + nxt, K.W / 2, st.fy + u * 4, { a: 'c', s: K.width(st.msgT > 0 ? st.msg : 'NEXT ' + nxt, u) > st.fw - 4 * u ? small : u, c: st.msgT > 0 ? (st.good ? '#7dff9b' : '#ff6b6b') : '#ffe7b5' });
      if (st.turn === 1 && st.phase === 'move' && Math.floor(st.t * 2.5) % 2) {      /* how to move: in the column beside the board, or under the die on a narrow screen */
        if (B.side) (K.coarse ? ['TAP A SQUARE', 'TO WALK THERE.', 'TAP YOURSELF', 'TO STAY.'] : ['ARROWS MOVE.', 'SPACE ENDS TURN', 'OR CLICK A TILE']).forEach(function (t, i) { K.text(t, dx, dy + ds + u * 14 + st.items * u * 9 + u * 6 + i * 9 * small, { s: small, c: '#7fe0ff' }); });
        else (K.coarse ? ['TAP A SQUARE TO WALK THERE.', 'TAP YOURSELF TO STAY.'] : ['ARROWS MOVE. SPACE ENDS THE TURN.', 'OR CLICK A SQUARE.']).forEach(function (t, i) { K.text(t, K.W / 2, dy + ds + u * 3 + i * 9 * small, { a: 'c', s: small, c: '#7fe0ff' }); });
      }
      K.hud(st.score, st.lives, 'TURN ' + Math.min(st.turn, st.T) + '/' + st.T + '  SAP ' + st.got + '/' + st.need);
    },
    focus: function (st) { const B = mapleBox(st); return [B.x + (st.pos[0] + 0.5) * B.cs, st.fy + st.fh + K.u + 4, 9]; }      /* below the field, under the column of the player's piece */
  });

  /* ---- the coins of these games ---- */
  if (K.icons) Object.assign(K.icons, {
    pond: { rows: ['.........n.', '........n..', '.......n...', '......n....', '.....w.....', '.....r.....', 'bbbbbrbbbbb', 'bbbbbbbbbbb', 'bb.oooo.bbb', 'bbboooobbbb', 'bbbbbbbbbbb'], pal: { n: '#d9c9a3', w: '#f4f1e6', r: '#ff5d5d', b: '#1f7469', o: '#ff9f43' } },
    duck: { rows: ['w.w.w.w.w..', '.w.w.w.w...', 'w.w.w.w.w..', '.w.w.w.w...', '....gg.....', '...gggy....', 'bbbbgg.....', 'bbbbbbb....', '.bbwwbb....', '..bbbb.....', '...........'], pal: { w: '#cfd6e4', g: '#2f9e55', y: '#ffd84d', b: '#b08a5a' } },
    bike: { rows: ['...........', '...rrr.....', '..rwwwr....', '..rwwwr....', '...rrr.....', '.......kk..', '..rrrrrr...', '.k.r..r..k.', 'kwk.rr..kwk', '.k......k..', '...........'], pal: { r: '#ff5d5d', w: '#ffffff', k: '#cfd6e4' } },
    pool: { rows: ['kggggkggggk', 'ggggggggggg', 'ggyggggggbg', 'ggggggggggg', 'gggggwggggg', 'ggggggggggg', 'ggrgggggggg', 'ggggggggpgg', 'kggggkggggk', '...........', 'nnnnnnnnnnn'], pal: { k: '#05080f', g: '#1f7a4a', y: '#ffd84d', b: '#4d9bff', w: '#ffffff', r: '#ff5d5d', p: '#b98cff', n: '#8a5a2b' } },
    poker: { rows: ['.wwwww.....', '.wrwww.....', '.wwwww.wwww', '.wwrww.wkww', '.wwwww.wwww', '.wwwrw.wwkw', '.wwwww.wwww', '.......wwwk', '.......wwww', '...........', '...........'], pal: { w: '#f8f6ee', r: '#d2263c', k: '#1c2233' } },
    maple: { rows: ['.....r.....', '.r..rrr..r.', '.rr.rrr.rr.', 'rrrrrrrrrrr', '.rrrrrrrrr.', '..rrrrrrr..', '.rrrrrrrrr.', '...r.n.r...', '.....n.....', '.....n.....', '...........'], pal: { r: '#e63946', n: '#8a5a2b' } },
    ramen: { rows: ['...........', '..n.....n..', '..n.....n..', '.yyyyyyyyy.', 'ryypypyyegr', 'rrrrrrrrrrr', '.rrrrrrrrr.', '.rrrrrrrrr.', '..rrrrrrr..', '...rrrrr...', '...........'], pal: { n: '#d9c9a3', y: '#f6e3a1', p: '#c98a6b', e: '#ffb300', g: '#3fbf5f', r: '#d2263c' } },
    plus: { rows: ['...........', '.ww.ww.....', '..w..w.....', '.ww.ww..y..', '.......yyy.', '.ww.ww..y..', '..w..w.....', '.ww.ww.....', '...........', '.ggggggggg.', '...........'], pal: { w: '#f4f1e6', y: '#ffd84d', g: '#7dff9b' } },
    times: { rows: ['...........', '.ww.ww.....', '..w..w.....', '.ww.ww.y.y.', '........y..', '.ww.ww.y.y.', '..w..w.....', '.ww.ww.....', '...........', '.ggggggggg.', '...........'], pal: { w: '#2a2118', y: '#b3261e', g: '#b3261e' } },
    orbit: { rows: ['.w.......w.', '...........', '..aa.bb.cc.', '..aa.bb.cc.', '...........', '.....o.....', '...........', '....www....', '..wwwwwww..', '....www....', '.....w.....'], pal: { a: '#ff5d5d', b: '#ffd84d', c: '#6be675', o: '#fff', w: '#cfd6e4' } }
  });
  if (K.icons && K.icons.sudoku) { K.icons.quad = K.icons.sudoku; K.icons.quadx = { rows: K.icons.sudoku.rows, pal: { w: '#ffd84d', y: '#ff5d5d', c: '#ffffff' } }; }
  if (K.icons && K.icons.paddle) K.icons.wall = K.icons.paddle; if (K.icons && K.icons.pilot) K.icons.strip = K.icons.pilot;   /* the hard board has a golden sign */

  /* ---- their places. The owner of the site named the campuses and the games: a pond of the University of Seoul, eight spots of KAIST in
     Daejeon (its duck pond, main gate and buildings; the positions are those of the map), and two by the University of British Columbia
     (the street of restaurants on its campus, and the woods beside it). Like the rest of the list, none is a place of worship, of
     remembrance or a palace. aka: other words a visitor may type to find a place ---- */
  places.push(
    { id: 'x-kr-uos-haneul-pond', g: 'pond', name: 'Haneul Pond, University of Seoul', lon: 127.0616, lat: 37.5839, aka: 'uos seoul sirip 서울시립대 서울시립대학교 시립대 하늘못 연못 낚시 서울 korea' },
    { id: 'x-kr-kaist-duck-pond', g: 'duck', name: 'Duck Pond, KAIST', lon: 127.3628, lat: 36.3683, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 오리연못 오리 거위 korea' },
    { id: 'x-kr-kaist-main-gate', g: 'bike', name: 'Main Gate, KAIST', lon: 127.3638, lat: 36.3661, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 정문 자전거 bicycle bike korea' },
    { id: 'x-kr-kaist-sports-complex', g: 'pool', name: 'Sports Complex, KAIST', lon: 127.3616, lat: 36.3725, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 스포츠컴플렉스 당구 billiards pool korea' },
    { id: 'x-kr-kaist-library', g: 'quadx', n: 20, name: 'Library, KAIST', lon: 127.3625, lat: 36.3696, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 도서관 학술문화관 수도쿠 스도쿠 sudoku korea' },
    { id: 'x-kr-kaist-tae-wul-gwan', g: 'poker', name: 'Tae Wul Gwan, KAIST', lon: 127.3599, lat: 36.3732, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 태울관 포커 poker cards korea' },
    { id: 'x-kr-kaist-satellite-center', g: 'orbit', sym: 'goose', name: 'Satellite Research Center, KAIST', lon: 127.3663, lat: 36.3726, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 인공위성연구소 인베이더 invaders satrec 거위 goose korea' },
    { id: 'x-kr-kaist-creative-learning', g: 'plus', name: 'Creative Learning Building, KAIST', lon: 127.3625, lat: 36.3703, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 창의학습관 덧셈 더하기 addition korea' },
    { id: 'x-kr-kaist-natural-science', g: 'times', name: 'Natural Science Building, KAIST', lon: 127.3646, lat: 36.3699, aka: 'kaist daejeon 카이스트 한국과학기술원 대전 자연과학동 곱셈 곱하기 multiplication korea' },
    { id: 'x-ca-ubc-university-boulevard', g: 'ramen', name: 'University Boulevard, UBC', lon: -123.2483, lat: 49.2661, aka: 'ubc vancouver university of british columbia 밴쿠버 브리티시컬럼비아 라멘 ramen canada 캐나다' },
    { id: 'x-ca-pacific-spirit-park', g: 'maple', name: 'Pacific Spirit Park, by UBC', lon: -123.2300, lat: 49.2625, aka: 'ubc vancouver university of british columbia 밴쿠버 메이플 단풍 maple syrup canada 캐나다' }
  );
  /* ---- the headquarters of the Asian Development Bank in Mandaluyong, Metro Manila: a place the owner named, with the hard Sudoku of 20 stages (in the
     live page since 25 December 2026). The point is the middle of the compound as OpenStreetMap draws it (way 27261460), looked up there in December 2026;
     the nearest place of worship that the map shows stands 400 m from it. The bank has no part in this site, and nothing of its emblem is drawn ---- */
  places.push({ id: 'x-ph-adb-headquarters', g: 'quadx', n: 20, name: 'Asian Development Bank HQ, Mandaluyong', lon: 121.0583, lat: 14.5881, aka: 'adb 아시아개발은행 아시아 개발 은행 본부 만달루용 마닐라 메트로마닐라 오르티가스 필리핀 수도쿠 스도쿠 sudoku asian development bank headquarters hq manila mandaluyong ortigas philippines' });
  /* ---- the universities (campus.js): a Sudoku at each, the hard one at those at the top of a world ranking, and at some a second game whose
     landmark is the symbol of the university ---- */
  if (typeof arcCampus === 'function') arcCampus().forEach(function (p) { places.push(p); });
  /* ---- the long list (world.js): a landmark in each of 150 capitals, and a second game at each university ---- */
  if (typeof arcWorld === 'function') arcWorld().forEach(function (p) { places.push(p); });
  /* ---- the sights (sights.js): fifty places outside the capitals that many people travel to see ---- */
  if (typeof arcSights === 'function') arcSights().forEach(function (p) { places.push(p); });
  if (typeof location !== 'undefined' && /[?&]lab=1/.test(location.search)) {      /* the lab: a test bench for each by Seoul City Hall (?lab=1); ?sym=tiger gives the two benches of the landmark games that symbol */
    const sy = (/[?&]sym=([a-z]+)/.exec(location.search) || [])[1];
    ['pond', 'duck', 'bike', 'pool', 'poker', 'maple', 'ramen', 'plus', 'times', 'orbit', 'quad', 'quadx', 'wall', 'climb'].forEach(function (g, i) {
      const p = { id: 'lab-' + g, g: g, name: 'Test bench ' + (13 + i) + ' (' + g + ')', lon: 126.9779 + ((i % 6) - 2.5) * 0.0022, lat: 37.5663 - 0.0084 - Math.floor(i / 6) * 0.0028 };
      if (sy && (g === 'orbit' || g === 'wall')) p.sym = sy; places.push(p);
    });
    places.push({ id: 'lab-strip', g: 'strip', name: 'Test bench 27 (strip)', lon: 126.9779 - 0.011, lat: 37.5663 - 0.0084, len: 2400, brg: 60, range: 0.002 });
  }
  return { maplePlan: maplePlan, pondFish: POND_FISH, birdAt: birdAt, birdOn: birdOn, duckJudge: duckJudge, NETFLY: NETFLY, bikeBusy: bikeBusy, bikeSeg: bikeSeg, poolSim: poolSim, poolBox: poolBox, poolPt: poolPt, poolAt: poolAt, POCK: POCK, RB: RB, pokerRank: pokerRank, pokerHold: pokerHold, pokerPlay: pokerPlay, PAY: PAY, mapleSeen: mapleSeen, mapleReach: mapleReach, mapleBox: mapleBox, MAPLE: [MW, MH] };
}
