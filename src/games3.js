/* Four games that were asked for by name, each for a place of its own. Like those of games2.js they need nothing from the map: a game stands
   over its place, holds the camera there and plays on a field of its own (kit: the field, the ground and the other helpers of games2.js).
     MATRYOSHKA RUSH   Moscow and Saint Petersburg: nesting dolls fall, fast; steer each into a column where a bigger one waits
     BIG CATCH         Funafuti, Tuvalu: a hook sinks from a canoe; the deeper, the bigger the fish; the first thing it touches is the catch
     SUSHI RUSH        Tokyo: press the ingredients in the order on the ticket; every order is the one before with one more piece on top
     PENALTY PANIC     three football grounds: five penalties against whatever stands in goal today; nothing here is normal
   Each has programs that play it in tests/test_arcade.js; the parts those programs need are returned at the end. */
function arcadeGames3(K, A, games, places, kit) {
  const field = kit.field, ground = kit.ground, clip = kit.clip, game = kit.game, tapped = kit.tapped, loot = kit.loot, LOOTSEED = kit.seed;
  const clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, inBox = function (b, x, y) { return x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]; };

  /* ================= MATRYOSHKA RUSH: nesting dolls fall one after another; steer each into a column where it fits =================
     A doll fits into any bigger doll, or into an empty column. On a doll of its own size or a smaller one it cracks, and that costs a heart.
     The smallest doll closes its nest: the nest is carried off, the more dolls in it the better, and the column is free again.
     It is the fastest game of the arcade from its first stage on; at the top of the ladder a doll is down in under half a second. */
  const NEST_COL = ['#4d9bff', '#2a9d8f', '#e9c46a', '#f4a261', '#e63946'];
  const NEST_SKIN = { red: ['#1a0a10', '#3a1420', '#e9c46a'], blue: ['#08101f', '#12233f', '#bfe9ff'] };   /* ground, columns, trim */
  function nestTop(st, c) { const col = st.cols[c]; return col.length ? col[col.length - 1] : 99; }      /* the size a doll has to be smaller than to fit into a column */
  function nestNext(st) {                             /* the sizes come like cards from a pack: every size once before any comes again */
    if (!st.bag.length) { for (let i = 1; i <= st.S; i++) st.bag.push(i); for (let i = st.S - 1; i > 0; i--) { const j = Math.floor(st.rand() * (i + 1)), t = st.bag[i]; st.bag[i] = st.bag[j]; st.bag[j] = t; } }
    return st.bag.pop();
  }
  function nestSpawn(st) { st.cur = { size: st.next, col: st.C >> 1, y: 0 }; st.next = nestNext(st); }
  function nestLand(st) {
    const c = st.cur, col = st.cols[c.col], X = st.fx + (c.col + 0.5) * st.fw / st.C, Y = st.fy + st.fh * 0.8; st.cur = null; st.gap = 0.14; st.turn++;
    if (c.size >= nestTop(st, c.col)) {                /* it does not fit: it cracks */
      st.lives--; st.combo = 0; st.crack = { col: c.col, t: 0.5 }; K.snd('boom', 1.7); K.shake(10); K.burst(X, Y, [NEST_COL[c.size - 1], '#fff'], 16, 240); K.float('TOO BIG', X, Y - 30, '#ff6b6b'); if (st.lives <= 0) st.dead = true;
    } else {
      col.push(c.size); st.nested++; st.combo++; st.score += 10 + 2 * c.size + 2 * Math.min(st.combo, 15); K.snd('step', 1.1 + c.size * 0.14);
      if (st.lootAt && st.lootAt.col === c.col) { arcTake(K, st, st.lootAt.kind, X, Y - 60); st.lootAt = null; }
      if (c.size === 1) {                              /* the smallest closes the nest */
        const n = col.length, full = n === st.S; st.score += 20 * n * n + (full ? 100 : 0); st.closed++; st.cols[c.col] = []; K.snd('good', 0.8 + n * 0.1); K.burst(X, Y, [NEST_COL[4], NEST_COL[2], '#fff'], 8 + n * 4, 220);
        K.float(full ? 'A FULL SET!' : 'NEST OF ' + n, X, Y - 40, '#7dff9b'); if (full && st.lives < 3) st.lives++;
      }
      if (st.nested >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; return; }
    }
    if (st.lootAt && --st.lootAt.turns <= 0) st.lootAt = null;
    if (!st.lootAt && st.lootLeft > 0 && Math.random() < 0.4) { st.lootLeft--; st.lootAt = { col: Math.floor(Math.random() * st.C), kind: arcLoot(st.lv, Math.random()), turns: 3 }; }   /* something waits on a column for three dolls: a doll that fits there takes it */
  }
  function nestHalf(cx, by, w, size, num) {          /* the lower half of a doll, open at the top */
    const h = w * 0.62, col = NEST_COL[size - 1], ts = Math.max(1, Math.floor(h * 0.5 / 7));
    K.rect(cx - w / 2, by - h, w, h * 0.86, col); K.rect(cx - w * 0.42, by - h * 0.14, w * 0.84, h * 0.14, col); K.rect(cx - w / 2, by - h, w, Math.max(2, Math.round(h * 0.09)), '#fff6e0');
    if (num) { K.rect(cx - w * 0.2, by - h * 0.74, w * 0.4, h * 0.58, '#fff6e0'); K.text(String(size), cx, by - h * 0.74 + (h * 0.58 - 7 * ts) / 2, { a: 'c', s: ts, c: '#2a2118', sh: null }); }
  }
  function nestDoll(cx, by, w, size) {               /* a whole doll standing on by: head, shoulders, a round body, a face, and its size on the apron */
    const h = w * 1.5, col = NEST_COL[size - 1], d = Math.max(1, Math.round(w / 14)), ts = Math.max(1, Math.floor(h * 0.26 / 7));
    K.rect(cx - w * 0.24, by - h, w * 0.48, h * 0.1, col); K.rect(cx - w * 0.34, by - h * 0.92, w * 0.68, h * 0.34, col); K.rect(cx - w * 0.42, by - h * 0.6, w * 0.84, h * 0.12, col);
    K.rect(cx - w * 0.5, by - h * 0.5, w, h * 0.42, col); K.rect(cx - w * 0.42, by - h * 0.08, w * 0.84, h * 0.08, col);
    K.rect(cx - w * 0.22, by - h * 0.86, w * 0.44, h * 0.24, '#ffe3c4'); K.rect(cx - w * 0.13, by - h * 0.78, d, d, '#2a2118'); K.rect(cx + w * 0.13 - d, by - h * 0.78, d, d, '#2a2118'); K.rect(cx - w * 0.07, by - h * 0.69, w * 0.14, d, '#d2263c');
    K.rect(cx - w * 0.42, by - h * 0.6, w * 0.84, d, 'rgba(0,0,0,0.25)'); K.rect(cx - w * 0.27, by - h * 0.46, w * 0.54, h * 0.34, '#fff6e0');
    K.text(String(size), cx, by - h * 0.46 + (h * 0.34 - 7 * ts) / 2, { a: 'c', s: ts, c: '#2a2118', sh: null });
  }
  games.nest = game({
    title: 'MATRYOSHKA RUSH', how: 'DROP EACH DOLL INTO A BIGGER ONE. 1 CLOSES A NEST.', icon: 'nest', pads: 'lra',
    stage: function (st, lv) {                         /* more dolls to nest, more sizes to keep apart, and above all dolls that fall faster and faster */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), C: 4, S: lv.p < 0.3 ? 4 : 5, need: 10 + Math.round(18 * lv.p) + (lv.boss ? 4 : 0), T: 1.4 - 0.92 * lv.p, cols: [[], [], [], []], bag: [], cur: null, next: 0, gap: 0.5, turn: 0,
        nested: 0, closed: 0, lives: 3, score: 0, combo: 0, lootLeft: arcLootN(lv, 2), lootAt: null, crack: null, armed: false, dead: false, cleared: false });
      st.next = nestNext(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: NEST_SKIN[v.skin] || NEST_SKIN.red }; field(st, K.W < 700 ? 0.8 : 0.95); games.nest.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.8 : 0.95); },
    update: function (st, dt) {
      st.t += dt; if (st.crack && (st.crack.t -= dt) <= 0) st.crack = null; if (!K.keys.a && !K.keys.down && !K.ptr.down) st.armed = true;
      if (!st.cur) { st.gap -= dt; if (st.gap <= 0) nestSpawn(st); return; }
      const c = st.cur; let drop = st.armed && (K.hit('a') || K.hit('down'));
      if (K.hit('left') && c.col > 0) { c.col--; K.snd('tick'); } else if (K.hit('right') && c.col < st.C - 1) { c.col++; K.snd('tick'); }
      if (K.ptr.tap && st.armed && K.ptr.y > st.fy) { const col = Math.floor((K.ptr.x - st.fx) / (st.fw / st.C)); if (col >= 0 && col < st.C) { c.col = col; drop = true; } }   /* a tap on a column sends the doll straight down it */
      const d = K.digit(); if (st.armed && d >= 1 && d <= st.C) { c.col = d - 1; drop = true; }                              /* and so does the number of the column */
      c.y += dt / st.T; if (drop && c.y < 1) { st.score += Math.round((1 - c.y) * 20); c.y = 1; K.snd('whoosh', 2); }
      if (c.y >= 1) nestLand(st);
    },
    draw: function (st) {
      const u = K.u, S = st.skin, cw = st.fw / st.C, base = st.fy + st.fh - 3 * u, top0 = st.fy + st.fh * 0.16, wOf = function (s) { return cw * (0.36 + 0.085 * s); }, c = st.cur;
      ground(st, S[0], S[2]); const cx = clip(st);
      for (let i = 0; i < st.C; i++) {
        const x = st.fx + i * cw, fits = c ? c.size < nestTop(st, i) : true, mine = c && c.col === i;
        K.rect(x, st.fy, cw, st.fh, i % 2 ? S[1] : S[0]); if (mine) K.rect(x, st.fy, cw, st.fh, fits ? 'rgba(125,255,155,0.13)' : 'rgba(255,107,107,0.2)');
        if (st.crack && st.crack.col === i && Math.floor(st.t * 20) % 2) K.rect(x, st.fy, cw, st.fh, 'rgba(255,107,107,0.3)');
        const col = st.cols[i]; col.forEach(function (s, k) { nestHalf(x + cw / 2, base, wOf(s), s, k === col.length - 1); });      /* the nest: every doll in it shows its rim, the innermost its number */
        if (!col.length) K.rect(x + cw * 0.2, base - u, cw * 0.6, u, 'rgba(255,255,255,0.18)');
        if (st.lootAt && st.lootAt.col === i) { const ly = base - cw * 0.75 - 6 * u; loot(st.lootAt.kind, x + cw / 2, ly, u); for (let k = 0; k < st.lootAt.turns; k++) K.rect(x + cw / 2 - 5 * u + k * 4 * u, ly + 5 * u, 2 * u, u, ARC_LOOT[st.lootAt.kind].c); }
        if (!K.coarse) K.text(String(i + 1), x + 2 * u, st.fy + 2 * u, { s: Math.max(2, u - 1), c: 'rgba(255,255,255,0.3)', sh: null });
      }
      if (c) { const w = wOf(c.size), land = base - (st.cols[c.col].length ? wOf(nestTop(st, c.col)) * 0.3 : 0); nestDoll(st.fx + (c.col + 0.5) * cw, top0 + w * 1.5 + (land - top0 - w * 1.5) * Math.min(1, c.y), w, c.size); }
      cx.restore();
      /* what comes next, above the field on the right */
      const nw = Math.min(cw * 0.36, 9 * u); K.text('NEXT', st.fx + st.fw - nw - 2 * u, st.fy - 9 * u - nw * 0.4, { a: 'r', s: Math.max(2, u - 1), c: '#9fb6d4' }); if (st.next) nestDoll(st.fx + st.fw - nw / 2, st.fy - 2 * u, nw, st.next);
      if (st.t < 3.2 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP A COLUMN' : 'ARROWS + SPACE, OR 1 TO ' + st.C, K.W / 2, st.fy + st.fh * 0.42, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'NESTED ' + st.nested + '/' + st.need);
    },
    focus: function (st) { const col = st.cur ? st.cur.col : st.C >> 1; return [st.fx + (col + 0.5) * st.fw / st.C, st.fy + st.fh + K.u + 4, 9]; }      /* below the field, under the column of the falling doll */
  });

  /* ================= BIG CATCH: a hook sinks from a canoe; the first thing it touches is the catch =================
     The sea is in layers: small fish near the top, the big ones far down, each layer swimming its own way. Steer the canoe while the hook
     sinks to slip it past the small ones. Six casts; the stage is cleared when the catch weighs what the stage asks for. */
  const FISH = [
    { name: 'SPRAT', kg: 1, len: 0.05, sp: 0.15, d: 0.24, c: '#cfe0f5' }, { name: 'TREVALLY', kg: 5, len: 0.075, sp: 0.13, d: 0.38, c: '#9fb6d4' }, { name: 'SKIPJACK', kg: 9, len: 0.095, sp: 0.2, d: 0.52, c: '#5aa9ff' },
    { name: 'MAHI-MAHI', kg: 16, len: 0.12, sp: 0.16, d: 0.66, c: '#6be675' }, { name: 'YELLOWFIN', kg: 45, len: 0.16, sp: 0.24, d: 0.79, c: '#ffd84d' }, { name: 'MARLIN', kg: 120, len: 0.24, sp: 0.31, d: 0.91, c: '#b98cff' }
  ];
  const SEA_TOP = 0.13, SEA_BOT = 0.965, BETWEEN = [0.31, 0.45, 0.59, 0.725, 0.85];
  function fishAt(f, t) { const R = 1 + 2 * f.len; let x = (f.x0 + f.dir * f.sp * t) % R; if (x < 0) x += R; return [x - f.len, f.d + 0.012 * Math.sin(t * 2 + f.ph)]; }   /* where a fish is at a time: it swims off one side and comes in at the other */
  function fishTouch(st, hx, hy, t) {                /* what a hook at a point touches at a time: its number in st.fish, or -1 */
    for (let i = 0; i < st.fish.length; i++) { const f = st.fish[i]; if (f.from > t) continue; const p = fishAt(f, t); if (Math.abs(hx - p[0]) < f.len / 2 && Math.abs(hy - p[1]) < f.th) return i; }
    return -1;
  }
  function fishLand(st) {                             /* the hook is back at the canoe: what hangs on it is weighed */
    const c = st.hold, X = st.fx + st.hx * st.fw, Y = st.fy + SEA_TOP * st.fh + 26; st.hold = null; st.casts--;
    if (!c) { K.float('NOTHING', X, Y, '#9fb6d4'); K.snd('wall'); }
    else if (c.loot != null) arcTake(K, st, c.loot, X, Y);
    else if (c.junk) { K.float('AN OLD BOOT. 0 KG', X, Y, '#9fb6d4'); K.snd('bad', 1.3); }
    else {
      st.kg += c.kg; st.n++; st.score += c.kg * 4; const best = c.kg > st.big; if (best) { st.big = c.kg; st.bigName = c.name; }
      K.float(c.name + ' ' + c.kg + ' KG', X, Y, best ? '#ffd76a' : '#7dff9b'); K.snd(c.kg >= 45 ? 'good' : 'coin'); if (c.kg >= 45) { K.burst(X, Y, [c.c, '#fff'], 20, 220); K.shake(6); }
    }
    if (st.casts > 0) return;
    if (st.kg >= st.quota) { st.cleared = true; st.score += 200 + st.big * 3; } else { st.dead = true; K.snd('lose'); }
  }
  function fishDraw(st, f, px, py, dir) {            /* a fish, its head the way it swims */
    const L = f.len * st.fw, H = Math.max(5, f.th * 2 * st.fh), u = Math.max(1, Math.round(H / 7)), R = function (a, w, y, h, col) { K.rect(dir > 0 ? px + a * L : px - (a + w) * L, py + y * H, w * L, h * H, col); };
    if (f.junk) { K.rect(px - L * 0.2, py - H * 0.5, L * 0.4, H * 0.7, '#8a5a2b'); K.rect(px - L * 0.2, py + H * 0.1, L * 0.7, H * 0.4, '#8a5a2b'); K.rect(px - L * 0.2, py + H * 0.4, L * 0.7, Math.max(1, u), '#3a2a18'); return; }
    R(-0.3, 0.62, -0.5, 1, f.c); R(0.32, 0.18, -0.32, 0.64, f.c); R(-0.5, 0.2, -0.75, 0.6, f.c); R(-0.5, 0.2, 0.15, 0.6, f.c); R(-0.3, 0.62, 0.18, 0.32, 'rgba(255,255,255,0.28)');
    K.rect(dir > 0 ? px + 0.3 * L : px - 0.3 * L - u, py - H * 0.2, u, u, '#0a1020');
    if (f.tier === 5) { R(0.5, 0.28, -0.1, 0.16, '#eef3fa'); R(-0.12, 0.3, -1, 0.5, '#7a5bd0'); }       /* the bill and the sail of the marlin */
    else if (f.tier === 4) { R(-0.02, 0.1, -0.95, 0.45, '#ffb300'); R(-0.02, 0.1, 0.5, 0.45, '#ffb300'); }
    else if (f.tier === 3) R(-0.2, 0.5, -0.7, 0.2, '#2f9e55');
  }
  games.fish = game({
    title: 'BIG CATCH', how: 'DROP THE HOOK. THE DEEPER, THE BIGGER.', icon: 'fish', pads: 'lra',
    stage: function (st, lv) {                         /* more small fish in the way, all of them faster, old boots drifting about, a quicker hook, and more to bring home */
      const rand = arcRand(lv.seed), p = lv.p, fast = 1 + 0.7 * p, fish = [], n = [4 + Math.round(5 * p), 3 + Math.round(3 * p), 3 + Math.round(2 * p), 2 + Math.round(2 * p), 1 + Math.round(p), 1];
      n.forEach(function (count, tier) {
        const F = FISH[tier], dir = (tier + (lv.seed & 1)) % 2 ? 1 : -1, sp = F.sp * fast * (0.9 + 0.2 * rand()), R = 1 + 2 * F.len;
        for (let i = 0; i < count; i++) fish.push({ tier: tier, name: F.name, kg: F.kg, len: F.len, th: Math.max(0.022, F.len * 0.2), c: F.c, sp: sp, dir: dir, x0: (i + 0.15 + 0.5 * rand()) / count * R, d: F.d + (rand() - 0.5) * 0.02, ph: rand() * 6.283, from: 0 });
      });
      const gaps = BETWEEN.slice(), drift = function (o) { const j = Math.floor(rand() * gaps.length); return Object.assign({ tier: -1, kg: 0, len: 0.05, th: 0.028, sp: 0.04 + 0.05 * rand(), dir: rand() < 0.5 ? 1 : -1, x0: rand() * 1.1, d: gaps[j] + (rand() - 0.5) * 0.02, ph: rand() * 6.283, from: 0 }, o); };
      for (let i = Math.round(3 * p); i > 0; i--) fish.push(drift({ junk: true, name: 'OLD BOOT', c: '#8a5a2b' }));
      const lr = arcRand(lv.seed ^ LOOTSEED); for (let i = arcLootN(lv, 1); i > 0; i--) fish.push(drift({ loot: arcLoot(lv, lr()), name: 'LOOT', c: '#fff' }));
      Object.assign(st, { lv: lv, t: 0, fish: fish, casts: 6, quota: Math.round(15 + 185 * Math.pow(p, 1.3)) + (lv.boss ? 10 : 0), kg: 0, n: 0, big: 0, bigName: '', vd: 0.42 + 0.18 * p, bx: 0.5, hx: 0.5, hy: SEA_TOP, mode: 'up', hold: null, armed: false, score: 0, dead: false, cleared: false });
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.78 : 1.2); games.fish.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.78 : 1.2); },
    update: function (st, dt) {
      st.t += dt;
      if (st.mode !== 'reel') {                        /* the canoe goes where it is steered, and the hook hangs under it, a little behind when it is deep */
        if (K.keys.left) st.bx -= 0.6 * dt; if (K.keys.right) st.bx += 0.6 * dt;
        if (K.ptr.moved || (K.ptr.down && K.coarse)) st.bx += ((K.ptr.x - st.fx) / st.fw - st.bx) * Math.min(1, dt * 10);
        st.bx = clamp(st.bx, 0.06, 0.94);
      }
      st.hx += (st.bx - st.hx) * Math.min(1, dt * (st.mode === 'up' ? 30 : 7));
      if (st.mode === 'up') {
        if (!K.keys.a && !K.ptr.down) st.armed = true;   /* the press that started the stage does not drop the hook */
        if (st.armed && st.casts > 0 && tapped()) { st.mode = 'down'; st.hy = SEA_TOP; K.snd('whoosh', 1.5); }
      } else if (st.mode === 'down') {
        st.hy += st.vd * dt; const i = fishTouch(st, st.hx, st.hy, st.t);
        if (i >= 0) {
          const f = st.fish[i], R = 1 + 2 * f.len, from = st.t + 2.5; st.hold = f; st.mode = 'reel'; K.snd('step', 2);
          st.fish[i] = Object.assign({}, f, { from: from, x0: (((-f.dir * f.sp * from) % R) + R) % R, ph: f.ph + 1 });      /* another of its kind comes in from the side after a while */
          if (f.loot != null || f.junk) st.fish.splice(i, 1);
        } else if (st.hy >= SEA_BOT) { st.mode = 'reel'; K.snd('thud'); }
      } else { st.hy -= 1.15 * dt; if (st.hy <= SEA_TOP) { st.hy = SEA_TOP; st.mode = 'up'; fishLand(st); } }
    },
    draw: function (st) {
      const u = K.u, X = function (x) { return st.fx + x * st.fw; }, Y = function (y) { return st.fy + y * st.fh; }, ys = Y(SEA_TOP);
      ground(st, '#04162e'); const c = clip(st);
      K.rect(st.fx, st.fy, st.fw, ys - st.fy, '#8fd3ff'); K.rect(X(0.8), st.fy + u * 3, u * 6, u * 6, '#fff3b0');                               /* the sky and the sun */
      K.rect(X(0.05), ys - u * 2, st.fw * 0.16, u * 2, '#f1e0a6'); [0.09, 0.16].forEach(function (x, i) { K.rect(X(x), ys - u * (9 + i * 2), u, u * (7 + i * 2), '#8a5a2b'); K.rect(X(x) - u * 3, ys - u * (10 + i * 2), u * 7, u, '#2f9e55'); K.rect(X(x) - u * 2, ys - u * (11 + i * 2), u * 5, u, '#2f9e55'); });   /* a low islet with two palms */
      ['#0f6fa8', '#0c5d94', '#0a4c80', '#083b6a', '#062b54', '#051f40'].forEach(function (col, i) { K.rect(st.fx, ys + (st.fy + st.fh - ys) * i / 6, st.fw, (st.fy + st.fh - ys) / 6 + 1, col); });
      for (let x = 0; x < st.fw; x += u * 8) K.rect(st.fx + x + Math.round(Math.sin(st.t * 2 + x * 0.05) * u), ys, u * 4, u, '#dff3ff');
      K.rect(st.fx, Y(0.985), st.fw, st.fy + st.fh - Y(0.985), '#c9b27a');
      st.fish.forEach(function (f) { if (f.from > st.t) return; const p = fishAt(f, st.t); if (f.loot != null) loot(f.loot, X(p[0]), Y(p[1]), u); else fishDraw(st, f, X(p[0]), Y(p[1]), f.dir); });
      /* the canoe with its outrigger, the line and the hook */
      const bx = X(st.bx), hx = X(st.hx), hy = Y(st.hy), bw = Math.max(40, st.fw * 0.13);
      K.rect(bx - bw / 2, ys - u * 2, bw, u * 2, '#8a5a2b'); K.rect(bx - bw / 2 - u * 2, ys - u * 3, u * 3, u, '#8a5a2b'); K.rect(bx + bw / 2 - u, ys - u * 3, u * 3, u, '#8a5a2b'); K.rect(bx - bw * 0.3, ys + u, bw * 0.6, u, '#6b4423');
      K.rect(bx - u, ys - u * 7, u * 2, u * 5, '#ffd9a8'); K.rect(bx - u * 2, ys - u * 8, u * 4, u, '#e9c46a'); K.rect(bx + u, ys - u * 6, u * 5, u, '#3a2a18');
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx + u * 6, ys - u * 6); c.lineTo(hx, hy); c.stroke();
      K.rect(hx - u / 2, hy, u, u * 2, '#eef3fa'); K.rect(hx - u * 1.5, hy + u * 2, u * 2, u, '#eef3fa'); K.rect(hx - u * 1.5, hy + u, u, u, '#eef3fa');
      if (st.hold) { if (st.hold.loot != null) loot(st.hold.loot, hx, hy + u * 5, u); else fishDraw(st, st.hold, hx, hy + Math.max(6, st.hold.th * st.fh) + u * 2, st.hold.dir); }
      c.restore();
      K.text('BIGGEST ' + (st.big ? st.big + ' KG ' + st.bigName : '-'), st.fx + u * 3, st.fy + u * 3, { s: Math.max(2, u - 1), c: '#0a2540', sh: null });
      if (st.mode === 'up' && st.casts === 6 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP = DROP   DRAG = STEER' : 'SPACE = DROP   ARROWS = STEER', K.W / 2, Y(0.5), { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, null, 'CASTS ' + st.casts + '  ' + st.kg + '/' + st.quota + ' KG');
    },
    focus: function (st) { return [st.fx + st.bx * st.fw, st.fy + st.fh + K.u + 4, 6]; }      /* below the field, under the canoe and its line */
  });

  /* ================= SUSHI RUSH: press the ingredients in the order on the ticket, fast and without a slip =================
     Every order is the one before it with one more piece on top, so the pile on the plate grows through the stage. From the middle of the
     ladder the ticket is turned over after a look, and the order has to be kept in mind. */
  const ING = [
    { n: 'RICE', c: '#f4f1e6', d: '#c4ccd9' }, { n: 'SHRIMP', c: '#ff9f7a', d: '#fff0e6' }, { n: 'TUNA', c: '#d2263c', d: '#f27a88' }, { n: 'WASABI', c: '#7bd23a', d: '#c4f58a' },
    { n: 'SALMON', c: '#ff8a3c', d: '#ffd9b8' }, { n: 'EGG', c: '#ffd84d', d: '#1f3b2c' }, { n: 'NORI', c: '#1f3b2c', d: '#4d7d62' }, { n: 'ROE', c: '#2a3344', d: '#ff7a3c' }
  ];
  function ingDraw(i, x, y, w, h) {                  /* one piece in a box: a slab with the marks of its kind */
    const I = ING[i], d = Math.max(1, Math.round(h / 7));
    if (i === 3) { K.rect(x + w * 0.3, y + h * 0.3, w * 0.4, h * 0.7, I.c); K.rect(x + w * 0.38, y + h * 0.05, w * 0.24, h * 0.3, I.c); K.rect(x + w * 0.36, y + h * 0.42, w * 0.1, d, I.d); return; }   /* wasabi: a small mound */
    K.rect(x, y + h * 0.14, w, h * 0.72, I.c); K.rect(x + w * 0.05, y, w * 0.9, h, I.c);
    if (i === 0) [0.2, 0.45, 0.7].forEach(function (k, j) { K.rect(x + w * k, y + h * (0.3 + 0.2 * (j % 2)), d * 2, d, I.d); });
    else if (i === 1) { [0.2, 0.42, 0.64].forEach(function (k) { K.rect(x + w * k, y, d, h, I.d); }); K.rect(x + w * 0.88, y - h * 0.15, w * 0.14, h * 0.6, '#ff5d3a'); }
    else if (i === 2) [0.18, 0.42, 0.66].forEach(function (k) { K.rect(x + w * k, y + h * 0.2, w * 0.14, d, I.d); });
    else if (i === 4) [0.2, 0.4, 0.6, 0.8].forEach(function (k) { K.rect(x + w * k, y + h * 0.1, d, h * 0.8, I.d); });
    else if (i === 5) K.rect(x + w * 0.42, y, w * 0.16, h, I.d);
    else if (i === 6) K.rect(x + w * 0.1, y + h * 0.45, w * 0.8, d, I.d);
    else for (let k = 0; k < 6; k++) K.rect(x + w * (0.12 + 0.14 * k), y + h * (k % 2 ? 0.12 : 0.34), d * 2, d * 2, I.d);
  }
  /* the same game in a ramen shop: the toppings go into the bowl in the order of the ticket */
  const RAMEN = [
    { n: 'NOODLE', c: '#f6e3a1', d: '#d9b85a' }, { n: 'CHASHU', c: '#c98a6b', d: '#f3d2c1' }, { n: 'SPROUT', c: '#f4f1e6', d: '#b7d67a' }, { n: 'EGG', c: '#fff6e0', d: '#ffb300' },
    { n: 'NORI', c: '#1f3b2c', d: '#4d7d62' }, { n: 'ONION', c: '#3fbf5f', d: '#c4f58a' }, { n: 'CORN', c: '#ffd84d', d: '#fff6c9' }, { n: 'NARUTO', c: '#ffffff', d: '#ff6fa3' }
  ];
  function ramenDraw(i, x, y, w, h) {                /* one topping in a box */
    const I = RAMEN[i], d = Math.max(1, Math.round(h / 7));
    if (i === 0) { for (let k = 0; k < 4; k++) { K.rect(x + w * 0.04, y + h * (0.08 + 0.24 * k), w * 0.92, Math.max(d, h * 0.14), I.c); K.rect(x + w * (0.1 + 0.2 * k), y + h * (0.08 + 0.24 * k), w * 0.12, Math.max(d, h * 0.14), I.d); } return; }   /* noodles: wavy strands */
    if (i === 2) { for (let k = 0; k < 5; k++) { K.rect(x + w * (0.06 + 0.18 * k), y + h * (k % 2 ? 0.1 : 0.3), Math.max(d, w * 0.06), h * 0.6, I.c); K.rect(x + w * (0.04 + 0.18 * k), y + h * (k % 2 ? 0.02 : 0.22), Math.max(d * 2, w * 0.1), h * 0.16, I.d); } return; }   /* bean sprouts: thin stalks with a head */
    if (i === 5) { for (let k = 0; k < 6; k++) K.rect(x + w * (0.05 + 0.16 * k), y + h * (k % 2 ? 0.15 : 0.5), w * 0.11, h * 0.34, k % 3 ? I.c : I.d); return; }      /* scallion rings */
    if (i === 6) { for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) K.rect(x + w * (0.05 + 0.16 * k), y + h * (0.06 + 0.32 * r), w * 0.12, h * 0.24, (r + k) % 4 ? I.c : I.d); return; }   /* corn */
    K.rect(x, y + h * 0.14, w, h * 0.72, I.c); K.rect(x + w * 0.05, y, w * 0.9, h, I.c);
    if (i === 1) { K.rect(x + w * 0.12, y + h * 0.25, w * 0.76, d, I.d); K.rect(x + w * 0.2, y + h * 0.6, w * 0.6, d, I.d); K.rect(x, y + h * 0.14, w, d, '#8a5a3a'); }      /* chashu: a slice of pork with its fat */
    else if (i === 3) { K.rect(x + w * 0.3, y + h * 0.2, w * 0.4, h * 0.6, I.d); K.rect(x + w * 0.38, y + h * 0.32, w * 0.24, h * 0.36, '#ff8a00'); }      /* half an egg */
    else if (i === 4) { K.rect(x + w * 0.1, y + h * 0.3, w * 0.8, d, I.d); K.rect(x + w * 0.1, y + h * 0.62, w * 0.8, d, I.d); }
    else { K.rect(x + w * 0.3, y + h * 0.25, w * 0.4, d, I.d); K.rect(x + w * 0.3, y + h * 0.25, d, h * 0.5, I.d); K.rect(x + w * 0.3, y + h * 0.7, w * 0.3, d, I.d); K.rect(x + w * 0.58, y + h * 0.45, d, h * 0.3, I.d); K.rect(x + w * 0.44, y + h * 0.45, w * 0.16, d, I.d); }   /* naruto: a swirl */
  }
  const BOWL_Y = 0.555; function bowlH(st) { return Math.max(8 * K.u, Math.round(st.fh * 0.075)); }      /* where the rim of the bowl is on the field, and how deep the bowl is */
  const KITCHEN = { sushi: { ing: ING, draw: ingDraw, bg: ['#1c1410', '#e9c46a', '#2a1d16'], bowl: false }, ramen: { ing: RAMEN, draw: ramenDraw, bg: ['#1a1210', '#ff9f43', '#2b1a14'], bowl: true } };
  function sushiOrder(st) {                           /* the next order: the one before with one more piece (never two of a kind running) */
    let i = Math.floor(st.rand() * st.nb); if (st.seq.length && i === st.seq[st.seq.length - 1]) i = (i + 1 + Math.floor(st.rand() * (st.nb - 1))) % st.nb;
    st.seq.push(i); st.pos = 0; st.shown = 0; st.mist = false; st.time0 = st.time = st.seq.length * st.per + 1.6; st.peek = st.memo ? 1.1 + 0.32 * st.seq.length : 1e9;
  }
  function sushiFail(st, why) {
    st.lives--; st.combo = 0; st.mist = true; K.snd('bad'); K.shake(8); st.msg = why; st.msgT = 0.9;
    if (st.lives <= 0) { st.dead = true; return; } st.pos = 0; st.shown = 0; st.time = st.time0;       /* the order starts again, and the ticket is shown once more */
  }
  games.sushi = game({
    title: 'SUSHI RUSH', how: 'PRESS THE INGREDIENTS IN THE ORDER SHOWN.', icon: 'sushi', pads: '',
    stage: function (st, lv) {                         /* more orders, longer ones, more kinds to choose from, less time for each piece, and from the middle of the ladder a ticket that is turned over */
      const p = lv.p, orders = 3 + Math.round(3 * p) + (lv.boss ? 1 : 0), first = 2 + Math.round(2 * p), lr = arcRand(lv.seed ^ LOOTSEED), gold = {};
      for (let i = Math.min(orders, arcLootN(lv, 1)), guard = 0; i > 0 && guard < 99; guard++) { const o = Math.floor(lr() * orders); if (gold[o] == null) { gold[o] = arcLoot(lv, lr()); i--; } }   /* some orders come on a golden plate: served without a slip and in good time, they bring what lies on it */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), nb: 4 + Math.min(4, Math.round(4 * p)), orders: orders, served: 0, seq: [], pos: 0, per: 1.25 - 0.6 * p, memo: p > 0.45, lives: 3, score: 0, combo: 0, wait: 0, msg: '', msgT: 0, gold: gold, btn: [], dead: false, cleared: false });
      for (let i = 1; i < first; i++) { let k = Math.floor(st.rand() * st.nb); if (st.seq.length && k === st.seq[st.seq.length - 1]) k = (k + 1) % st.nb; st.seq.push(k); }
      sushiOrder(st);
    },
    start: function (v, k, lv) { const st = { v: v, M: KITCHEN.sushi }; field(st, K.W < 700 ? 0.74 : 1.25); games.sushi.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.74 : 1.25); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt;
      if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0) sushiOrder(st); return; }
      st.time -= dt; st.shown += dt; let pick = -1; const d = K.digit(); if (d >= 1 && d <= st.nb) pick = d - 1;
      if (K.ptr.tap) st.btn.forEach(function (b, i) { if (inBox(b, K.ptr.x, K.ptr.y)) pick = i; });
      if (pick >= 0 && pick !== st.seq[st.pos]) { sushiFail(st, 'WRONG ONE'); return; }
      if (pick < 0) { if (st.time <= 0) sushiFail(st, 'TOO SLOW'); return; }
      st.pos++; st.score += 10; K.snd('step', 1.3 + st.pos * 0.09); if (st.pos < st.seq.length) return;
      st.score += 40 + Math.round(Math.max(0, st.time) * 12) + 10 * Math.min(st.combo, 8);                 /* served */
      if (st.gold[st.served] != null && !st.mist && st.time > st.time0 * 0.35) arcTake(K, st, st.gold[st.served], K.W / 2, st.fy + st.fh * 0.36);
      if (!st.mist) st.combo++; st.served++; K.snd('good', 1 + st.combo * 0.06); K.burst(K.W / 2, st.fy + st.fh * 0.55, ['#ffd84d', '#fff'], 12, 200);
      if (st.served >= st.orders) { st.cleared = true; st.score += 200 + st.lives * 100; return; } st.wait = 0.7; st.msg = 'SERVED'; st.msgT = 0.7;
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), n = st.seq.length, hide = st.shown > st.peek, gold = st.gold[st.served] != null && !st.mist, M = st.M || KITCHEN.sushi, ingDraw = M.draw, ING = M.ing;
      ground(st, M.bg[0], M.bg[1]); K.rect(st.fx, st.fy + st.fh * 0.7, st.fw, st.fh * 0.3, M.bg[2]);
      /* the ticket: the order from left to right; what is pressed is ticked, and the piece that is due is framed */
      const tw = Math.min(st.fw - 4 * u, Math.max(n, 5) * Math.min(st.fh * 0.13, (st.fw - 8 * u) / Math.max(n, 5))), cw = tw / Math.max(n, 5), ih = cw * 0.52, tx = K.W / 2 - cw * n / 2, ty = st.fy + 3 * u;
      K.rect(tx - 2 * u, ty, cw * n + 4 * u, ih + 6 * u, '#fff6e0'); K.rect(tx - 2 * u, ty + ih + 6 * u, cw * n + 4 * u, u, '#c9b27a');
      for (let i = 0; i < n; i++) {
        const x = tx + i * cw + cw * 0.1, y = ty + 3 * u;
        if (i < st.pos || !hide) ingDraw(st.seq[i], x, y, cw * 0.8, ih); else { K.rect(x, y, cw * 0.8, ih, '#d9ccb0'); K.text('?', x + cw * 0.4, y + ih / 2 - 3.5 * small, { a: 'c', s: small, c: '#8a7a5a', sh: null }); }
        if (i < st.pos) K.rect(x, y, cw * 0.8, ih, 'rgba(255,246,224,0.6)'); else if (i === st.pos && st.wait <= 0) K.frame(x - u, y - u, cw * 0.8 + 2 * u, ih + 2 * u, '#d2263c', Math.max(1, u - 1));
      }
      const left = clamp(st.time / st.time0, 0, 1), by0 = ty + ih + 9 * u; K.rect(st.fx + 2 * u, by0, st.fw - 4 * u, u * 2, '#0a0806'); K.rect(st.fx + 2 * u, by0, (st.fw - 4 * u) * left, u * 2, left < 0.25 ? '#ff6b6b' : '#7dff9b');
      /* the plate, and on it what has been pressed, one piece on the other */
      const py = Math.round(st.fy + st.fh * (M.bowl ? BOWL_Y : 0.62)), pw = st.fw * 0.4, room = py - by0 - 6 * u, ph = Math.max(4, Math.min(st.fh * 0.05, room / Math.max(n, 4))), sw = st.fw * 0.2;
      if (M.bowl) {                                    /* a bowl of broth, seen from the side: a lip, a body that narrows with a band of marks around it, and a foot */
        const bc = gold ? '#ffd84d' : '#d2263c', bd = gold ? '#c9a227' : '#8f1a2a', bh0 = bowlH(st), hb = Math.max(2, Math.floor((bh0 - 4 * u) / 5)), cx = K.W / 2;
        K.rect(cx - pw * 0.47, py - u, pw * 0.94, u, '#e8b96a'); K.rect(cx - pw / 2, py, pw, u * 2, bc);
        for (let k = 0; k < 5; k++) { const w = pw * (0.95 - 0.1 * k); K.rect(cx - w / 2, py + u * 2 + k * hb, w, hb + 1, k === 1 ? '#fff6e0' : bc); if (k === 1) for (let x = cx - w / 2 + hb; x < cx + w / 2 - hb; x += hb * 2) K.rect(x, py + u * 2 + hb, hb, hb + 1, bd); }
        K.rect(cx - pw * 0.19, py + u * 2 + 5 * hb, pw * 0.38, u * 2, bd);
      }
      else { K.rect(K.W / 2 - pw / 2, py, pw, u * 2, gold ? '#ffd84d' : '#eef3fa'); K.rect(K.W / 2 - pw * 0.36, py + u * 2, pw * 0.72, u * 2, gold ? '#c9a227' : '#b9c4d6'); }
      if (gold) loot(st.gold[st.served], K.W / 2 + pw / 2 + 5 * u, py - u, u);
      for (let i = 0; i < (st.wait > 0 ? n : st.pos); i++) ingDraw(st.seq[i], K.W / 2 - sw / 2, py - (i + 1) * ph, sw, ph - 1);
      /* the ingredients to press: one row, or two on a narrow screen */
      const rows = st.nb > 4 && st.fw < 520 ? 2 : 1, per = Math.ceil(st.nb / rows), bw = (st.fw - (per + 1) * 2 * u) / per, y0 = st.fy + st.fh * 0.73, bh = (st.fy + st.fh - y0 - (rows + 1) * 2 * u) / rows, ls = ING.slice(0, st.nb).some(function (I) { return K.width(I.n, small) > bw - 2 * u; }) ? Math.max(1, small - 1) : small; st.btn = [];      /* the names under the pieces: all of one size, the largest that fits every one */
      for (let i = 0; i < st.nb; i++) {
        const x = st.fx + 2 * u + (i % per) * (bw + 2 * u), y = y0 + 2 * u + Math.floor(i / per) * (bh + 2 * u); st.btn.push([x, y, bw, bh]);
        K.rect(x, y, bw, bh, '#3a2a20'); K.frame(x, y, bw, bh, '#e9c46a', Math.max(1, u - 1)); const iw = Math.min(bw * 0.7, bh * 1.1), ihh = iw * 0.5; ingDraw(i, x + bw / 2 - iw / 2, y + bh * 0.42 - ihh / 2, iw, ihh);
        if (bh > 13 * small + ihh) K.text(ING[i].n, x + bw / 2, y + bh - 7 * ls - 2 * u, { a: 'c', s: ls, c: '#fff6e0', sh: null });
        if (!K.coarse) K.text(String(i + 1), x + 2 * u, y + 2 * u, { s: small, c: '#e9c46a', sh: null });
      }
      if (st.msgT > 0) K.text(st.msg, K.W / 2, st.fy + st.fh * 0.34, { a: 'c', s: u + 1, c: st.msg === 'SERVED' ? '#7dff9b' : '#ff6b6b' });
      else if (hide && st.pos === 0 && Math.floor(st.t * 2.5) % 2) K.text('FROM MEMORY', K.W / 2, st.fy + st.fh * 0.34, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'ORDERS ' + st.served + '/' + st.orders);
    },
    focus: function (st) { const M = st.M || KITCHEN.sushi; return [K.W / 2, M.bowl ? Math.round(st.fy + st.fh * BOWL_Y) + bowlH(st) + 2 : st.fy + st.fh * 0.62 + K.u * 5 + 2]; }      /* under the plate, or under the bowl */
  });

  games.ramen = Object.assign({}, games.sushi, { title: 'RAMEN RUSH', how: 'ADD THE TOPPINGS IN THE ORDER SHOWN.', icon: 'ramen',
    start: function (v, k, lv) { const st = { v: v, M: KITCHEN.ramen }; field(st, K.W < 700 ? 0.74 : 1.25); games.sushi.stage(st, lv); return st; } });

  /* ================= PENALTY PANIC: five penalties against whatever stands in goal today =================
     Pick a spot and shoot: with the mouse or a finger where the ball should go, or with the arrows and SPACE. What is in goal moves in its own
     way and covers its own part of the goal; the goal may wander off, the wind may carry the ball, and pigeons cross the pitch. What a shot
     will do is settled the moment it is struck (kickJudge), from where everything will be when the ball arrives. */
  const GT = 0.2, GB = 0.56, FLY = 0.55, SPOT = [0.5, 0.88];
  const KEEP = [
    { n: 'A SLEEPY CAT', tip: 'IT WILL NOT MOVE. MUCH.', kw: 0.3, kh: 0.42, amp: 0, w: 0, kd: 9, vd: 0, cat: 1, spr: { rows: ['.............', '..o.o........', '..ooo.....o..', '.ooooo....oo.', '.okoko.....o.', '.ooooooooooo.', '..oooooooooo.', '..oooooooooo.', '...o.o...o.o.'], pal: { o: '#ff9f43', k: '#2a2118' } } },
    { n: 'A WALL OF GNOMES', tip: 'THEY ARE SHORT.', kw: 1, kh: 0.38, amp: 0, w: 0, kd: 9, vd: 0, row: 5, spr: { rows: ['...r...', '..rrr..', '..rrr..', '.rrrrr.', '.fkfkf.', '.wwwww.', '.wwwww.', '..www..', '.bbbbb.', '.bbbbb.', '.k...k.'], pal: { r: '#e63946', f: '#ffe3c4', k: '#2a2118', w: '#f4f1e6', b: '#3b6cff' } } },
    { n: 'A GOOSE', tip: 'IT FLIES. IT IS ANGRY.', kw: 0.3, kh: 0.46, amp: 0.3, w: 2.6, kd: 0.16, vd: 0.5, top: 1, spr: { rows: ['w.........w', 'ww.......ww', '.ww.www.ww.', '..wwwwwww..', '...wkwww...', '...wwwyy...', '....www....', '....y.y....'], pal: { w: '#f4f1e6', k: '#2a2118', y: '#ff9f43' } } },
    { n: 'AN OCTOPUS', tip: 'EIGHT ARMS. TRY THE SIDES.', kw: 0.5, kh: 0.86, amp: 0.08, w: 1.2, kd: 0.3, vd: 0.18, spr: { rows: ['....ppppp....', '...ppppppp...', '..ppwkpwkpp..', '..ppppppppp..', '...ppppppp...', '.p.p.ppp.p.p.', 'p.p.p.p.p.p.p', 'p.p.p...p.p.p', '.p...p.p...p.'], pal: { p: '#b98cff', w: '#ffffff', k: '#2a2118' } } },
    { n: 'A DOG', tip: 'IT WANTS THE BALL. AIM HIGH.', kw: 0.2, kh: 0.32, amp: 0.3, w: 3.6, kd: 0.03, vd: 2.4, spr: { rows: ['.........n.n.', '.........nnn.', 'n........nkn.', 'nn.......nnnk', '.nnnnnnnnnn..', '.nnnnnnnnnn..', '.nnnnnnnnn...', '.n.n....n.n..', '.n.n....n.n..'], pal: { n: '#b06a3b', k: '#2a2118' } } },
    { n: 'A KEEPER ON A UNICYCLE', tip: 'SHOOT WHERE THE WHEEL IS NOT.', kw: 0.2, kh: 0.8, amp: 0.34, w: 3.3, kd: 0.17, vd: 0.8, spr: { rows: ['...sss...', '...sss...', 'y.ggggg.y', '.ggggggg.', '...ggg...', '...bbb...', '...b.b...', '...kkk...', '..k...k..', '..k...k..', '...kkk...'], pal: { s: '#ffd9a8', y: '#ffd84d', g: '#7dff9b', b: '#3b6cff', k: '#cfd6e4' } } }
  ];
  const PIGEON = { rows: ['..gg....', '.gggg.gg', 'ggggggg.', '.ggggg..', '..o.o...'], pal: { g: '#9fb0c8', o: '#ff9f43' } };
  const tri = function (x) { x = ((x % 4) + 4) % 4; return x < 1 ? x : x < 3 ? 2 - x : x - 4; };       /* a wave that runs evenly between -1 and 1 */
  function kickGoalX(st, t) { return st.gv ? 0.5 + st.gamp * tri(t * st.gv / st.gamp + st.gph) : 0.5; }      /* where the middle of the goal is at a time */
  function kickKeepX(st, t) { const k = st.kp, lim = st.gw * (1 - k.kw) / 2; return clamp(k.amp * st.gw * Math.sin(k.w * t + st.kph), -lim, lim); }   /* the keeper, from the middle of the goal */
  function kickKeepH(st, t) { return st.kp.cat && Math.sin(t * 2.2 + st.kph) > 0.72 ? 0.84 : st.kp.kh; }      /* the cat stretches now and then */
  function stretch(def, x, y, w, h, flip) {            /* a picture drawn into a box, so that what is seen is exactly what stops the ball */
    const rows = def.rows, n = rows[0].length, cw = w / n, ch = h / rows.length;
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < n; i++) { const s = rows[r][flip ? n - 1 - i : i]; if (s !== '.') K.rect(x + i * cw, y + r * ch, Math.ceil(cw), Math.ceil(ch), def.pal[s] || '#fff'); }
  }
  function kickPigeonX(q, t) { const x = (q.x0 + q.v * t) % 1.4; return (x < 0 ? x + 1.4 : x) - 0.2; }
  /* what a shot at a spot does when it is struck at time t: { res: 'goal' | 'save' | 'wide' | 'over' | 'pigeon', x, y where the ball ends, kx where the keeper ends } */
  function kickJudge(st, ax, ay, t) {
    const ta = t + FLY, gx = kickGoalX(st, ta), tx = ax + st.wx, ty = Math.min(ay, GB), r = 0.012, gh = GB - GT, k = st.kp, tm = t + FLY * 0.5, mx = (SPOT[0] + tx) / 2, my = (SPOT[1] + ty) / 2 - 0.05;
    for (let i = 0; i < st.pigeons.length; i++) { const q = st.pigeons[i]; if (Math.abs(kickPigeonX(q, tm) - mx) < 0.04 && Math.abs(q.y - my) < 0.04) return { res: 'pigeon', x: mx, y: my, kx: gx + kickKeepX(st, ta), bird: i }; }
    let kx = gx + kickKeepX(st, Math.min(ta, t + k.kd)); if (k.vd > 0 && FLY > k.kd) { const reach = k.vd * st.gw * (FLY - k.kd), lim = st.gw * (1 - k.kw) / 2; kx = clamp(kx + clamp(tx - kx, -reach, reach), gx - lim, gx + lim); }
    if (Math.abs(tx - gx) > st.gw / 2 - r) return { res: 'wide', x: tx, y: ty, kx: kx }; if (ty < GT + r) return { res: 'over', x: tx, y: ty, kx: kx };
    const kh = kickKeepH(st, ta) * gh, covered = Math.abs(tx - kx) < k.kw * st.gw / 2 + r && (k.top ? ty < GT + kh : ty > GB - kh);
    if (covered) return { res: 'save', x: tx, y: ty, kx: kx };
    return { res: 'goal', x: tx, y: ty, kx: kx, gx: gx, far: Math.min(1, Math.abs(tx - kx) / (st.gw * 0.5)), corner: ty < GT + 0.09 && Math.abs(tx - gx) > st.gw / 2 - 0.09 };
  }
  function kickSetup(st) {                            /* the next penalty: who is in goal, and what else is wrong with the world */
    const r = st.rand, p = st.lv.p, pool = p < 0.15 ? [0, 1, 2] : p < 0.45 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 5, 5]; let ki = pool[Math.floor(r() * pool.length)]; for (let guard = 0; ki === st.ki && guard < 12; guard++) ki = pool[Math.floor(r() * pool.length)]; st.ki = ki;
    const K0 = KEEP[ki]; st.kp = Object.assign({}, K0, { kd: K0.kd * (1 - 0.3 * p), vd: K0.vd * (1 + 0.5 * p), w: K0.w * (1 + 0.5 * p) }); st.kph = r() * 6.283;
    st.gw = (0.56 - 0.1 * p) * (st.lv.boss ? 0.86 : 1); st.gv = r() < 0.12 + 0.6 * p ? 0.08 + 0.14 * p : 0; st.gamp = 0.5 - st.gw / 2 - 0.04; st.gph = r() * 4;
    st.wx = r() < 0.1 + 0.5 * p ? (r() < 0.5 ? -1 : 1) * (0.04 + 0.08 * p) * (0.5 + 0.5 * r()) : 0;
    st.pigeons = []; for (let i = Math.round(3 * p) + (r() < 0.3 ? 1 : 0); i > 0; i--) st.pigeons.push({ x0: r() * 1.4, v: (r() < 0.5 ? -1 : 1) * (0.12 + 0.2 * r()), y: 0.6 + 0.1 * r() });
    st.say = ['IN GOAL: ' + K0.n, K0.tip]; if (st.gv) st.say.push('THE GOAL IS LEAVING'); if (st.wx) st.say.push('WIND ' + (st.wx > 0 ? '>> ' : '<< ') + Math.round(Math.abs(st.wx) * 100)); if (st.lv.boss) st.say.push('SOMEONE SHRANK THE GOAL');
    st.mode = 'aim'; st.clock = 8; st.shot = null; st.sayT = 0;
  }
  function kickEnd(st) {                               /* the ball has arrived */
    const s = st.shot.res, X = st.fx + s.x * st.fw, Y = st.fy + s.y * st.fh; st.left--; st.mode = 'show'; st.showT = 1.5;
    if (s.res === 'goal') {
      const pts = 100 + Math.round(60 * s.far) + (s.corner ? 50 : 0); st.goals++; st.score += pts; st.marks.push(1); st.msg = s.corner ? 'TOP CORNER!' : ['GOAL!', 'GOAL?! GOAL.', 'IN IT GOES'][st.goals % 3]; K.snd('good'); K.tune([784, 988, 1319], 90); K.burst(X, Y, ['#fff', '#ffd84d', '#7dff9b'], 26, 260); K.float('+' + pts, X, Y - 20, '#ffd76a');
      for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (Math.abs(s.x - (s.gx + l.x * st.gw)) < 0.05 && Math.abs(s.y - (GT + l.y * (GB - GT))) < 0.06) { arcTake(K, st, l.kind, X, Y - 44); st.loots.splice(i, 1); } }
    } else {
      st.marks.push(0);
      if (s.res === 'pigeon') { st.score += 1; st.msg = 'A PIGEON. REALLY.'; K.snd('thud'); K.burst(X, Y, ['#9fb0c8', '#fff'], 14, 200); K.float('+1', X, Y - 20, '#9fb6d4'); }
      else if (s.res === 'save') { st.msg = 'SAVED BY ' + st.kp.n; K.snd('bad'); K.shake(8); }
      else { st.msg = s.res === 'over' ? 'OVER. FAR OVER.' : 'WIDE. VERY WIDE.'; K.snd('wall'); }
    }
  }
  games.kick = game({
    title: 'PENALTY PANIC', how: 'PICK A SPOT AND SHOOT. NOTHING HERE IS NORMAL.', icon: 'kick', pads: '',
    stage: function (st, lv) {                         /* more goals asked of five shots; quicker things in goal, a smaller goal that wanders, more wind and more pigeons */
      const lr = arcRand(lv.seed ^ LOOTSEED), loots = []; for (let i = Math.min(4, arcLootN(lv, 1)); i > 0; i--) loots.push({ x: -0.42 + 0.84 * lr(), y: 0.12 + 0.76 * lr(), kind: arcLoot(lv, lr()) });   /* things hang in the goal: a goal scored through one takes it */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), left: 5, goals: 0, need: 2 + Math.round(2 * lv.p), marks: [], loots: loots, ax: 0.5, ay: 0.4, ki: -1, score: 0, msg: '', armed: false, dead: false, cleared: false });
      kickSetup(st);
    },
    start: function (v, k, lv) { const st = { v: v }; field(st, K.W < 700 ? 0.85 : 1.3); games.kick.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.85 : 1.3); },
    update: function (st, dt) {
      st.t += dt; st.sayT += dt;
      if (st.mode === 'aim') {
        st.clock -= dt; if (!K.keys.a && !K.ptr.down) st.armed = true;
        if (K.keys.left) st.ax -= 0.7 * dt; if (K.keys.right) st.ax += 0.7 * dt; if (K.keys.up) st.ay -= 0.5 * dt; if (K.keys.down) st.ay += 0.5 * dt;
        if (K.ptr.moved || K.ptr.tap) { st.ax = (K.ptr.x - st.fx) / st.fw; st.ay = (K.ptr.y - st.fy) / st.fh; }
        st.ax = clamp(st.ax, 0.04, 0.96); st.ay = clamp(st.ay, GT - 0.1, GB);
        if (st.armed && tapped()) { st.shot = { t0: st.t, ax: st.ax, ay: st.ay, res: kickJudge(st, st.ax, st.ay, st.t) }; st.mode = 'fly'; K.snd('shot', 0.7); }
        else if (st.clock <= 0) { st.shot = { t0: st.t, ax: 0.5, ay: 0.7, res: { res: 'pigeon', x: 0.5, y: 0.8, kx: 0.5 } }; kickEnd(st); st.msg = 'TOO SLOW. A PIGEON TOOK THE BALL.'; }
      } else if (st.mode === 'fly') { if (st.t >= st.shot.t0 + FLY) kickEnd(st); }
      else {
        st.showT -= dt; if (st.showT > 0) return;
        if (st.left <= 0 || st.goals + st.left < st.need) { if (st.goals >= st.need) { st.cleared = true; st.score += 200 + (st.goals - st.need) * 80; } else { st.dead = true; K.snd('lose'); } return; }   /* the shots are used up, or too few are left to make it */
        kickSetup(st);
      }
    },
    draw: function (st) {
      const u = K.u, small = Math.max(2, u - 1), X = function (x) { return st.fx + x * st.fw; }, Y = function (y) { return st.fy + y * st.fh; }, s = st.shot, fly = s ? clamp((st.t - s.t0) / FLY, 0, 1) : 0, tg = s && st.mode !== 'aim' ? s.t0 + FLY * fly : st.t;
      ground(st, '#1f7a3a'); const c = clip(st);
      K.rect(st.fx, st.fy, st.fw, Y(0.17) - st.fy, '#16233d');                                                    /* the stand, and a crowd that does the wave */
      for (let r = 0; r < 4; r++) for (let i = 0; i < 44; i++) { const wave = Math.sin(st.t * 3 - i * 0.35) > 0.8 ? u : 0; K.rect(st.fx + (i + (r % 2) * 0.5) * st.fw / 44, Y(0.03 + r * 0.035) - wave, Math.max(2, u), Math.max(2, u), ['#ff5d5d', '#ffd84d', '#4dd0ff', '#f4f1e6', '#b98cff'][(i * 7 + r * 3) % 5]); }
      for (let i = 0; i < 7; i++) if (i % 2) K.rect(st.fx, Y(GB + (1 - GB) * i / 7), st.fw, st.fh * (1 - GB) / 7 + 1, '#1b6c33');
      K.rect(st.fx, Y(0.17), st.fw, Y(GB) - Y(0.17), '#247f3f');
      const gx = kickGoalX(st, tg), gl = X(gx - st.gw / 2), gr = X(gx + st.gw / 2), gt = Y(GT), gb = Y(GB), post = Math.max(2, u);
      K.rect(gl, gt, gr - gl, gb - gt, 'rgba(10,20,40,0.55)'); for (let x = gl; x < gr; x += u * 5) K.rect(x, gt, 1, gb - gt, 'rgba(255,255,255,0.22)'); for (let y = gt; y < gb; y += u * 5) K.rect(gl, y, gr - gl, 1, 'rgba(255,255,255,0.22)');
      K.rect(gl - post, gt - post, post, gb - gt + post, '#fff'); K.rect(gr, gt - post, post, gb - gt + post, '#fff'); K.rect(gl - post, gt - post, gr - gl + 2 * post, post, '#fff');
      if (st.gv) { K.rect(gl - post, gb, u * 3, u * 2, '#3a3a3a'); K.rect(gr - u * 2, gb, u * 3, u * 2, '#3a3a3a'); }   /* a goal that wanders has wheels */
      st.loots.forEach(function (l) { loot(l.kind, X(gx + l.x * st.gw), Y(GT + l.y * (GB - GT)), u); });
      /* what is in goal: drawn exactly as large as the part of the goal it covers */
      const k = st.kp, kxn = st.mode === 'aim' ? gx + kickKeepX(st, st.t) : (function () { const from = kickGoalX(st, s.t0) + kickKeepX(st, s.t0); return from + (s.res.kx - from) * fly; })();
      const khp = kickKeepH(st, tg) * (GB - GT) * st.fh, kwp = k.kw * st.gw * st.fw, ky = k.top ? gt + (Math.sin(st.t * 9) > 0 ? 0 : u) : gb - khp;
      if (k.row) for (let i = 0; i < k.row; i++) stretch(k.spr, gl + i * kwp / k.row + kwp / k.row * 0.08, ky, kwp / k.row * 0.84, khp);
      else stretch(k.spr, X(kxn) - kwp / 2, ky, kwp, khp, Math.cos(k.w * st.t + st.kph) < 0);
      st.pigeons.forEach(function (q, i) { if (s && st.mode !== 'aim' && s.res.bird === i && fly >= 0.5) return; K.spr(PIGEON, X(kickPigeonX(q, tg)), Y(q.y) + (Math.floor(st.t * 6 + i) % 2) * u, Math.max(1, u - 1), q.v < 0); });
      /* the ball: on its spot, or on its way (it ends where the shot was judged to end) */
      let bx = X(SPOT[0]), by = Y(SPOT[1]), br = Math.max(7, u * 4);
      if (s && st.mode !== 'aim') { const end = s.res.res === 'pigeon' ? 0.5 : 1, f = Math.min(fly, end) / end; bx = X(SPOT[0] + (s.res.x - SPOT[0]) * f); by = Y(SPOT[1] + (s.res.y - SPOT[1]) * f) - Math.sin(f * Math.PI) * st.fh * 0.05 * end; br *= 1 - 0.5 * f; }
      K.rect(bx - br, by - br * 0.6, br * 2, br * 1.2, '#ffffff'); K.rect(bx - br * 0.6, by - br, br * 1.2, br * 2, '#ffffff'); K.rect(bx - br * 0.3, by - br * 0.3, br * 0.6, br * 0.6, '#1c2233'); K.rect(bx - br * 0.9, by - br * 0.15, br * 0.3, br * 0.3, '#1c2233'); K.rect(bx + br * 0.6, by - br * 0.15, br * 0.3, br * 0.3, '#1c2233'); K.rect(bx - br * 0.15, by - br * 0.9, br * 0.3, br * 0.3, '#1c2233'); K.rect(bx - br * 0.15, by + br * 0.6, br * 0.3, br * 0.3, '#1c2233');
      if (st.mode === 'aim') {                         /* the spot that is aimed at, and where the wind will take the ball from it */
        const ax = X(st.ax), ay = Y(st.ay), bl = Math.floor(st.t * 4) % 2 ? '#ffd76a' : '#ffffff'; K.rect(ax - u * 4, ay - u / 2, u * 3, u, bl); K.rect(ax + u, ay - u / 2, u * 3, u, bl); K.rect(ax - u / 2, ay - u * 4, u, u * 3, bl); K.rect(ax - u / 2, ay + u, u, u * 3, bl);
        if (st.wx) K.frame(X(st.ax + st.wx) - u * 2, ay - u * 2, u * 4, u * 4, 'rgba(127,224,255,0.9)', 1);
      }
      c.restore();
      if (st.mode === 'aim') st.say.forEach(function (t, i) { if (i === 0 || st.sayT < 3.5 || /WIND|LEAVING/.test(t)) K.text(t, K.W / 2, Y(0.6) + (i ? 10 * u + (i - 1) * 9 * small : 0), { a: 'c', s: i ? small : u, c: i ? '#dfe9f7' : '#ffe7b5' }); });   /* who is in goal, and for a moment what else is wrong */
      else if (st.mode === 'show') K.text(st.msg, K.W / 2, Y(0.64), { a: 'c', s: u + 1, c: s.res.res === 'goal' ? '#7dff9b' : '#ffd76a' });
      for (let i = 0; i < 5; i++) K.rect(st.fx + u * 3 + i * u * 4, Y(0.95), u * 3, u * 3, i < st.marks.length ? (st.marks[i] ? '#7dff9b' : '#ff6b6b') : 'rgba(255,255,255,0.3)');
      if (st.mode === 'aim') K.text(String(Math.max(0, Math.ceil(st.clock))), st.fx + st.fw - u * 3, Y(0.94), { a: 'r', s: u, c: st.clock < 3 ? '#ff6b6b' : '#dfe9f7' });
      K.hud(st.score, null, 'GOALS ' + st.goals + '/' + st.need + '  SHOTS ' + st.left);
    },
    focus: function (st) { return [st.fx + SPOT[0] * st.fw, st.fy + SPOT[1] * st.fh + Math.max(7, K.u * 4) + 5]; }      /* under the ball on its spot */
  });

  /* ---- the coins of these games ---- */
  if (K.icons) Object.assign(K.icons, {
    nest: { rows: ['....rrr....', '...rrrrr...', '...rfffr...', '...rfkfr...', '..rrrrrrr..', '.rrrwwwrrr.', '.rrwwwwwrr.', '.rrwwywwrr.', '.rrwwwwwrr.', '..rrrrrrr..', '...........'], pal: { r: '#e63946', f: '#ffe3c4', k: '#2a2118', w: '#fff6e0', y: '#e9c46a' } },
    fish: { rows: ['.....w.....', '.....w.....', '.....w.....', '....ww.....', '...........', 'y...yyyy...', 'yy.yyyyyy..', 'yyyyyyykyy.', 'yy.yyyyyy..', 'y...yyyy...', '...........'], pal: { w: '#eef3fa', y: '#ffd84d', k: '#0a1020' } },
    sushi: { rows: ['...........', '...........', '.oooooooo..', 'owowowowoor', 'oooooooooor', '.wwwwwwwww.', 'wwwwwwwwwww', 'wwwwwwwwwww', '.wwwwwwwww.', '...........', 'ggggggggggg'], pal: { o: '#ff9f7a', w: '#f4f1e6', r: '#ff5d3a', g: '#5d6b85' } },
    kick: { rows: ['wwwwwwwwwww', 'w.g.g.g.g.w', 'wg.g.g.g.gw', 'w.g.g.g.g.w', 'wg.g.g.g.gw', 'w.........w', '...........', '....ooo....', '...ookoo...', '....ooo....', '...........'], pal: { w: '#ffffff', g: '#5d7396', o: '#ffffff', k: '#1c2233' } }
  });

  /* ---- their places. The owner of the site named the cities and the games; the spots are streets, a lagoon, a market and football grounds,
     like the rest of the list none of them a place of worship, of remembrance or a palace. The three grounds are the largest in the
     countries that won the last three men's World Cups (Spain 2026, Argentina 2022, France 2018); no team, player or emblem appears ---- */
  places.push(
    { id: 'x-ru-arbat-street', g: 'nest', name: 'Arbat Street, Moscow', lon: 37.592, lat: 55.7497, skin: 'red', aka: '아르바트 거리 모스크바 russia 러시아 마트료시카' },
    { id: 'x-ru-nevsky-prospekt', g: 'nest', name: 'Nevsky Prospekt, Saint Petersburg', lon: 30.3347, lat: 59.9343, skin: 'blue', aka: '넵스키 대로 상트페테르부르크 russia 러시아 마트료시카' },
    { id: 'x-tv-funafuti-lagoon', g: 'fish', name: 'Funafuti Lagoon, Tuvalu', lon: 179.185, lat: -8.52, aka: '푸나푸티 투발루 낚시 fishing' },
    { id: 'x-jp-tsukiji-outer-market', g: 'sushi', name: 'Tsukiji Outer Market, Tokyo', lon: 139.7707, lat: 35.6654, aka: '쓰키지 츠키지 시장 도쿄 japan 일본 스시 초밥 sushi' },
    { id: 'x-es-camp-nou', g: 'kick', name: 'Camp Nou, Barcelona', lon: 2.1228, lat: 41.3809, aka: '캄 노우 캄프 누 바르셀로나 spain 스페인 축구 football soccer stadium' },
    { id: 'x-ar-estadio-monumental', g: 'kick', name: 'Estadio Monumental, Buenos Aires', lon: -58.4498, lat: -34.5453, aka: '모누멘탈 부에노스아이레스 river plate argentina 아르헨티나 축구 football soccer stadium' },
    { id: 'x-fr-stade-de-france', g: 'kick', name: 'Stade de France, Saint-Denis', lon: 2.3602, lat: 48.9245, aka: '스타드 드 프랑스 생드니 파리 paris france 프랑스 축구 football soccer stadium' }
  );
  if (typeof location !== 'undefined' && /[?&]lab=1/.test(location.search)) ['nest', 'fish', 'sushi', 'kick'].forEach(function (g, i) {      /* the lab: a test bench for each by Seoul City Hall (?lab=1) */
    places.push({ id: 'lab-' + g, g: g, name: 'Test bench ' + (9 + i) + ' (' + g + ')', lon: 126.9779 + (i - 1.5) * 0.0022, lat: 37.5663 - 0.0056, skin: i % 2 ? 'blue' : 'red' });
  });
  return { nestTop: nestTop, fishAt: fishAt, fishTouch: fishTouch, SEA: [SEA_TOP, SEA_BOT], kickJudge: kickJudge, kickGoalX: kickGoalX, GOAL: [GT, GB], ING: ING, RAMEN: RAMEN, KEEP: KEEP, FISH: FISH };
}
