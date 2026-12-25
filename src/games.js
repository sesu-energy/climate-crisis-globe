/* The games of the arcade. Each is an object with a title, one line of how to play, an icon, the buttons it wants for fingers, and:
   frame(venue, K) where the camera stands, ready(venue, K), start(venue, K, lv) -> state, stage(state, lv) which lays another stage on a
   state (optional), update(state, dt, K), draw(state, K), over(state) when the stage has ended, won(state) when it was cleared,
   score(state) for this stage, end(state, K). K is the arcade's kit: drawing, sound, input and the map. lv is the stage (arcLevel): its number k
   of n, how hard it is (p, from 0 to 1), whether it is a fifth one (boss), and a seed, so that a stage is laid out the same way each time.
   focus(state, K) says where on the screen the thing the player steers stands (the arcade writes two lines about the climate under it).
   In every game things lie about to be picked up for points (ARC_LOOT): more of them, and more often the better kinds, the higher the stage. */
function arcadeGames(K, A) {
  const games = {}, globe = K.globe, DEG = Math.PI / 180, RE = 6371008.8, TAN15 = Math.tan(15 * DEG);
  const rnd = function (a, b) { return a + Math.random() * (b - a); }, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  const PAL = ['#ff5d5d', '#ff9f43', '#ffd84d', '#6be675', '#4dd0ff', '#b98cff'];
  const LOOTSEED = 0x51f15e;                         /* what is to be picked up is laid out from chances of its own, so that the rest of a stage stays as it was */
  const loot = function (kind, x, y, sc) { K.spr(ARC_LOOT[kind].spr, x, y, sc || K.u); };

  /* ================= the two paddle games: a wide landmark slides along the bottom of the screen =================
     The camera looks at the landmark's long side from the south, with the landmark low on the screen. The real building is taken
     out of the map and moves with the player; the playing field is the screen above it. */
  function paddleFrame(v) {
    const asp = K.W / K.H, tilt = 62, a1 = (tilt - Math.atan(0.6 * TAN15) / DEG) * DEG, share = clamp(170 / K.W, 0.15, 0.24);
    let b = -v.axis; if (Math.cos(b * DEG) < 0) b += 180; b = ((b % 360) + 540) % 360 - 180;
    let R = v.len * Math.cos(a1) / (2 * share * TAN15 * asp) / Math.cos(tilt * DEG); R = clamp(R, 0.000125 * RE, 0.0006 * RE);
    const Hc = R * Math.cos(tilt * DEG), ahead = Hc * (Math.tan(tilt * DEG) - Math.tan(a1)), t = K.ll(v.clon, v.clat, Math.sin(b * DEG) * ahead, Math.cos(b * DEG) * ahead);
    return { lon: t[0], lat: t[1], range: R / RE, tilt: tilt, heading: b };
  }
  function paddleReady(v) { return v.tx == null || globe.bodyReady(v.tx, v.ty); }
  function paddleMeasure(st) {                       /* where the roof of the landmark is on the screen, and how many pixels a metre sideways is */
    const v = st.v, b = st.cam.heading * DEG, p0 = K.at(v.clon, v.clat, v.h), q = K.ll(v.clon, v.clat, 40 * Math.cos(b), -40 * Math.sin(b)), p1 = K.at(q[0], q[1], v.h), g = K.at(v.clon, v.clat, 0);
    if (!p0 || !p1 || !g) return false;
    st.bx = p0[0]; st.by = clamp(p0[1], K.H * 0.5, K.H * 0.9); st.foot = Math.max(st.by + 20, g[1]); st.ppm = Math.max(0.05, (p1[0] - p0[0]) / 40);
    st.hw0 = clamp(v.len * st.ppm / 2, 38, K.W * 0.16); st.x0 = K.W * 0.07; st.x1 = K.W * 0.93; st.y0 = Math.max(K.top + 4, K.H * 0.11); return true;
  }
  /* A place can name a symbol (sym: a gate, a tower, an animal that stands for a university). Its landmark is then that symbol, drawn of
     pixels, and no building of the map is lifted. deck is the row of the drawing that lies on the line the ball or the bombs meet: what is
     above it stands up from the line (a tower with its gun on top); in the brick game no more than two rows do, so that the ball has a flat roof */
  function symOf(v) { return v && v.sym && typeof ARC_SYM !== 'undefined' && ARC_SYM[v.sym] ? ARC_SYM[v.sym] : null; }
  function symFit(st) { const S = st.sym; if (!S) { st.top = 0; return; } st.symSc = Math.max(2, Math.round(2 * (st.hw || st.hw0 || 40) / S.rows[0].length)); st.symDeck = st.mode === 'breaker' ? Math.min(S.deck, 2) : S.deck; st.top = st.mode === 'breaker' ? 0 : st.symDeck * st.symSc; }
  function paddleBase(v, mode) {
    const S = symOf(v), st = { v: v, mode: mode, cam: A.cam, sym: S, top: 0, body: v.tx == null || S ? null : globe.body(v.tx, v.ty, v.grp, v.clon, v.clat), px: 0, lives: 3, score: 0, dead: false, t: 0, squash: 0, flash: 0, wide: 0 };
    if (st.body) st.body.ang = -A.cam.heading * DEG;
    globe.flatten(0.3); paddleMeasure(st); symFit(st); return st;        /* the city bows down around the player */
  }
  function paddleMove(st, dt) {
    const hw = st.hw0 * (st.shrink || 1) * (st.wide > 0 ? 1.45 : 1), lim = Math.max(0, Math.min(st.x1 - st.bx, st.bx - st.x0) - hw);
    if (K.keys.left) st.px -= K.W * 0.95 * dt; if (K.keys.right) st.px += K.W * 0.95 * dt;
    if (K.ptr.moved || (K.ptr.down && K.coarse)) st.px += (K.ptr.x - st.bx - st.px) * Math.min(1, dt * 22);
    st.px = clamp(st.px, -lim, lim); st.hw = hw; symFit(st); st.squash = Math.max(0, st.squash - dt * 6); st.flash = Math.max(0, st.flash - dt * 4); st.wide = Math.max(0, st.wide - dt);
    const B = st.body; if (B) { const s = st.px / st.ppm, b = st.cam.heading * DEG; B.e = s * Math.cos(b); B.n = -s * Math.sin(b); B.sx = (st.wide > 0 ? 1.45 : 1) * (st.shrink || 1); B.sz = 1 - 0.14 * st.squash; B.tint.set(st.flash * 0.5, st.flash * 0.38, st.flash * 0.15); }
  }
  function paddleDraw(st, label) {                   /* the line the ball meets, drawn over the building so that it is never lost behind another */
    const x = st.bx + st.px, u = K.u;
    if (st.sym) {                                    /* the symbol of the place: its deck on the line, and a thin line where the ball lands */
      const S = st.sym, sc = st.symSc || 2, n = S.rows.length, dk = st.symDeck || 0;
      K.spr(S, x, st.by + (n / 2 - dk) * sc + Math.round(st.squash * sc), sc);
      if (st.mode === 'breaker' || st.flash > 0.1) K.rect(x - st.hw, st.by - 1, st.hw * 2, 2, st.flash > 0.1 ? '#ffffff' : 'rgba(255,231,181,0.85)');
      if (label) K.text(label, x, st.by + (n - dk) * sc + u, { a: 'c', s: Math.max(2, u - 1), c: '#ffe7b5' });
      return;
    }
    if (!st.body) {                                  /* no building of this place in the map: one of pixels stands in */
      const h = u * 9 * (1 - 0.14 * st.squash); K.rect(x - st.hw, st.by, st.hw * 2, h, '#b9a887'); K.rect(x - st.hw, st.by, st.hw * 2, u, '#e9dcc0'); K.rect(x - st.hw * 0.3, st.by - u * 3, st.hw * 0.6, u * 3, '#b9a887');
      for (let wx = x - st.hw + u * 2; wx < x + st.hw - u * 2; wx += u * 4) { K.rect(wx, st.by + u * 2, u * 2, u * 2, '#1c2740'); K.rect(wx, st.by + u * 5, u * 2, u * 2, '#ffd84d'); }
    }
    K.rect(x - st.hw, st.by - u, st.hw * 2, u * 2, st.flash > 0.1 ? '#ffffff' : '#ffe7b5'); K.rect(x - st.hw, st.by - u * 3, u, u * 3, '#ffe7b5'); K.rect(x + st.hw - u, st.by - u * 3, u, u * 3, '#ffe7b5');
    if (label) K.text(label, x, st.by + u * 3, { a: 'c', s: Math.max(2, u - 1), c: '#ffe7b5' });
  }
  function paddleEnd(st) { if (st.body) { st.body.dispose(); st.body = null; } globe.flatten(1); }
  function paddleFocus(st) { return [st.bx + st.px, Math.max(st.foot, st.by + K.u * 9, st.sym ? st.by + (st.sym.rows.length - (st.symDeck || 0)) * (st.symSc || 2) : 0) + 4, 12]; }      /* under the foot of the landmark */
  function backdrop() {                              /* a dusk over the far city, so that the pieces read */
    const c = K.ctx, g = c.createLinearGradient(0, 0, 0, K.H); g.addColorStop(0, 'rgba(4,7,18,0.78)'); g.addColorStop(0.5, 'rgba(4,7,18,0.5)'); g.addColorStop(0.8, 'rgba(4,7,18,0.12)'); g.addColorStop(1, 'rgba(4,7,18,0.3)'); c.fillStyle = g; c.fillRect(0, 0, K.W, K.H);
  }

  /* ---- CARBON BREAKER: knock the carbon bricks out of the sky with the landmark ---- */
  const LAYOUTS = [                                  /* which bricks stand: column c of C, row r of R; 2 is a brick that takes two hits */
    function () { return 1; },
    function (c, r, C) { const d = Math.abs(c - (C - 1) / 2); return r >= d * 0.9 - 0.5 ? (r === Math.round(d * 0.9) ? 2 : 1) : 0; },
    function (c, r) { return (c + r) % 2 === 0 ? (r === 0 ? 2 : 1) : 0; },
    function (c, r) { return c % 3 !== 2 ? (r % 3 === 0 ? 2 : 1) : 0; },
    function (c, r, C, R) { const m = Math.min(c, C - 1 - c); return r < 1 || m < 2 || r === R - 1 ? (m === 0 ? 2 : 1) : 0; },
    function (c, r) { return (c + (r >> 1)) % 4 < 2 ? 1 : 0; },
    function (c, r, C, R) { const d = Math.abs(c - (C - 1) / 2) / (C / 2), e = Math.abs(r - (R - 1) / 2) / (R / 2); return d + e < 1.05 ? (d + e < 0.4 ? 2 : 1) : 0; }
  ];
  function breakerBricks(st) {                       /* the wall of a stage: more columns and rows, and more bricks that take two hits, the higher the stage */
    const lv = st.lv, rand = arcRand(lv.seed), C = (K.W < 700 ? 7 : 9) + Math.round(3 * lv.p), R = Math.min(7, 2 + Math.round(4 * lv.p) + (lv.boss ? 1 : 0)), gap = K.u, bw = (st.x1 - st.x0 - gap * (C - 1)) / C, bh = Math.max(12, Math.round(K.H * 0.026));
    const lay = LAYOUTS[(lv.k - 1) % LAYOUTS.length], hard = 0.45 * lv.p + (lv.boss ? 0.2 : 0); st.bricks = []; st.left = 0;
    const put = function (c, r, hp) { st.bricks.push({ x: st.x0 + c * (bw + gap), y: st.y0 + K.u * 10 + r * (bh + gap), w: bw, h: bh, hp: hp, row: r }); st.left++; };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { let hp = lay(c, r, C, R); if (hp && rand() < hard) hp = 2; if (hp) put(c, r, hp); }
    if (st.left < 1.5 * C) { const have = {}; st.bricks.forEach(function (k) { have[k.row + '/' + Math.round((k.x - st.x0) / (bw + gap))] = 1; }); for (let r = 0; r < 2; r++) for (let c = 0; c < C; c++) if (!have[r + '/' + c]) put(c, r, 1); }   /* a shape that leaves few bricks on a low wall gets its two top rows filled */
    const lr = arcRand(lv.seed ^ LOOTSEED), nl = Math.min(st.bricks.length, arcLootN(lv, 3));               /* some bricks hold something: it falls when the brick breaks, and the landmark can catch it */
    for (let i = 0, guard = 0; i < nl && guard < 300; guard++) { const k = st.bricks[Math.floor(lr() * st.bricks.length)]; if (k.loot == null) { k.loot = arcLoot(lv, lr()); i++; } }
  }
  function breakerBall(st) { st.balls = [{ x: 0, y: 0, vx: 0, vy: 0, stuck: true }]; st.combo = 0; }
  games.breaker = {
    title: 'CARBON BREAKER', how: 'MOVE THE LANDMARK. KEEP THE BALL UP.', icon: 'paddle', pads: 'lra', frame: paddleFrame, ready: paddleReady,
    stage: function (st, lv) { st.lv = lv; st.lives = 3; st.score = 0; st.dead = false; st.cleared = false; st.t = 0; st.drops = []; st.slow = 0; st.dry = 0; st.wide = 0; st.shrink = 1 - 0.28 * lv.p; breakerBricks(st); breakerBall(st); },
    start: function (v, k, lv) { const st = paddleBase(v, 'breaker'); games.breaker.stage(st, lv); return st; },
    resize: function (st) { paddleMeasure(st); breakerBricks(st); },
    update: function (st, dt) {
      st.t += dt; paddleMove(st, dt); st.slow = Math.max(0, st.slow - dt); st.dry += dt;
      const r = K.u * 1.5, sp = K.H * (0.58 + 0.27 * st.lv.p + 0.12 * (1 - st.left / Math.max(1, st.bricks.length))) * (st.slow > 0 ? 0.68 : 1), cx = st.bx + st.px;
      for (let bi = st.balls.length - 1; bi >= 0; bi--) {
        const b = st.balls[bi];
        if (b.stuck) { b.x = cx; b.y = st.by - r - K.u * 2; if (K.hit('a') || K.ptr.tap) { b.stuck = false; const a = rnd(-0.5, 0.5); b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; K.snd('shot'); } continue; }
        const v0 = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / v0; b.vy *= sp / v0;
        for (let step = 0; step < 3; step++) {
          b.x += b.vx * dt / 3; b.y += b.vy * dt / 3;
          if (b.x < st.x0 + r) { b.x = st.x0 + r; b.vx = Math.abs(b.vx); K.snd('wall'); } else if (b.x > st.x1 - r) { b.x = st.x1 - r; b.vx = -Math.abs(b.vx); K.snd('wall'); }
          if (b.y < st.y0 + r) { b.y = st.y0 + r; b.vy = Math.abs(b.vy); K.snd('wall'); }
          for (let i = 0; i < st.bricks.length; i++) {
            const k = st.bricks[i]; if (!k.hp) continue; const dx = b.x - (k.x + k.w / 2), dy = b.y - (k.y + k.h / 2), ox = k.w / 2 + r - Math.abs(dx), oy = k.h / 2 + r - Math.abs(dy); if (ox <= 0 || oy <= 0) continue;
            if (ox < oy) { b.vx = Math.abs(b.vx) * (dx < 0 ? -1 : 1); b.x += (dx < 0 ? -ox : ox); } else { b.vy = Math.abs(b.vy) * (dy < 0 ? -1 : 1); b.y += (dy < 0 ? -oy : oy); }
            k.hp--; st.combo++; st.dry = 0;
            if (!k.hp) {
              const pts = Math.round((60 - k.row * 10) * (1 + Math.min(st.combo, 20) * 0.1)); st.score += pts; st.left--; K.burst(k.x + k.w / 2, k.y + k.h / 2, [PAL[k.row % 6], '#1b2333', '#fff'], 9, 190); K.snd('brick', 1 + Math.min(st.combo, 12) * 0.06);
              if (st.combo > 2) K.float('+' + pts, k.x + k.w / 2, k.y, '#ffd76a');
              if (k.loot != null) st.drops.push({ x: k.x + k.w / 2, y: k.y + k.h, kind: 'L', loot: k.loot });
              else if (Math.random() < 0.2 - 0.1 * st.lv.p && st.drops.length < 3) st.drops.push({ x: k.x + k.w / 2, y: k.y + k.h, kind: 'WMS♥'[Math.random() < 0.08 ? 3 : Math.floor(Math.random() * 3)] });
            } else K.snd('hit', 1.6);
            break;
          }
          if (b.vy > 0 && b.y + r >= st.by && b.y - r <= st.by + K.u * 5 && Math.abs(b.x - cx) <= st.hw + r) {
            const rel = clamp((b.x - cx) / st.hw, -1, 1); let a = rel * 62 * DEG;
            if (st.left <= 4 && st.dry > 5) {       /* the last bricks: after a long spell without a hit the landmark sends the ball at one, so that a stage does not drag */
              let k = null; st.bricks.forEach(function (q) { if (q.hp && (!k || q.y > k.y)) k = q; }); if (k) { a = clamp(Math.atan2(k.x + k.w / 2 - b.x, b.y - (k.y + k.h / 2)), -70 * DEG, 70 * DEG); st.dry = 2; }
            }
            b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; b.y = st.by - r - 1; st.combo = 0; st.squash = 1; st.flash = 1; K.snd('bounce');
          }
        }
        if (b.y > st.foot + K.u * 14) st.balls.splice(bi, 1);
      }
      for (let i = st.drops.length - 1; i >= 0; i--) {
        const d = st.drops[i]; d.y += K.H * 0.2 * dt;
        if (d.y >= st.by - K.u * 2 && d.y <= st.by + K.u * 8 && Math.abs(d.x - cx) <= st.hw + K.u * 4) {
          st.drops.splice(i, 1); if (d.kind === 'L') { arcTake(K, st, d.loot, cx, st.by - 30); continue; } K.snd('good'); st.score += 50;
          if (d.kind === 'W') { st.wide = 12; K.float('WIDE', cx, st.by - 30, '#7dff9b'); } else if (d.kind === 'S') { st.slow = 9; K.float('SLOW', cx, st.by - 30, '#7dff9b'); } else if (d.kind === '♥') { st.lives = Math.min(5, st.lives + 1); K.float('1UP', cx, st.by - 30, '#ff6b6b'); }
          else { const src = st.balls.filter(function (q) { return !q.stuck; })[0]; if (src) for (let n = 0; n < 2; n++) { const a = rnd(-1, 1); st.balls.push({ x: src.x, y: src.y, vx: Math.sin(a) * sp, vy: -Math.abs(Math.cos(a) * sp), stuck: false }); } K.float('MULTI', cx, st.by - 30, '#7dff9b'); }
        } else if (d.y > st.foot + 40) st.drops.splice(i, 1);
      }
      if (!st.balls.length) { st.lives--; K.snd('lose'); K.shake(10); if (st.lives <= 0) st.dead = true; else breakerBall(st); }
      if (!st.left && !st.dead) { st.cleared = true; st.score += 300 + st.lives * 150 + Math.round(Math.max(0, 90 - st.t) * 4); st.balls.length = 0; st.drops.forEach(function (d) { if (d.kind === 'L') arcTake(K, st, d.loot, d.x, d.y); }); st.drops.length = 0; }   /* what is still in the air when the wall is down counts as caught */
    },
    draw: function (st) {
      backdrop(); const u = K.u;
      K.rect(st.x0 - u, st.y0 - u, u, st.foot - st.y0 + u * 14, 'rgba(127,224,255,0.5)'); K.rect(st.x1, st.y0 - u, u, st.foot - st.y0 + u * 14, 'rgba(127,224,255,0.5)'); K.rect(st.x0 - u, st.y0 - u, st.x1 - st.x0 + 2 * u, u, 'rgba(127,224,255,0.5)');
      st.bricks.forEach(function (k) { if (!k.hp) return; const c = k.hp > 1 ? '#8e9bb0' : PAL[k.row % 6]; K.rect(k.x, k.y, k.w, k.h, c); K.rect(k.x, k.y, k.w, u, 'rgba(255,255,255,0.45)'); K.rect(k.x, k.y + k.h - u, k.w, u, 'rgba(0,0,0,0.35)'); if (k.hp > 1) K.rect(k.x + k.w / 2 - u, k.y + k.h / 2 - u, u * 2, u * 2, '#2a3344'); if (k.loot != null) { const ls = k.h >= 16 ? 2 : 1; K.rect(k.x + k.w / 2 - 4.5 * ls, k.y + k.h / 2 - 4.5 * ls, 9 * ls, 9 * ls, 'rgba(10,16,32,0.7)'); loot(k.loot, k.x + k.w / 2, k.y + k.h / 2, ls); } });
      st.drops.forEach(function (d) { if (d.kind === 'L') { loot(d.loot, d.x, d.y, u); return; } K.rect(d.x - u * 4, d.y - u * 4, u * 8, u * 9, '#0a1020'); K.frame(d.x - u * 4, d.y - u * 4, u * 8, u * 9, '#7dff9b', u); K.text(d.kind, d.x, d.y - u * 3 + u, { a: 'c', s: u, c: d.kind === '♥' ? '#ff6b6b' : '#7dff9b', sh: null }); });
      paddleDraw(st, st.wide > 0 ? 'WIDE ' + Math.ceil(st.wide) : null);
      st.balls.forEach(function (b) { K.rect(b.x - u * 1.5, b.y - u * 1.5, u * 3, u * 3, '#ffffff'); K.rect(b.x - u * 0.5, b.y - u * 0.5, u, u, '#ffd76a'); });
      if (st.balls.length === 1 && st.balls[0].stuck && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP' : 'SPACE', st.bx + st.px, st.by - u * 16, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'BRICKS ' + st.left);
    },
    over: function (st) { return st.dead || st.cleared; }, won: function (st) { return !!st.cleared; }, score: function (st) { return st.score; }, end: paddleEnd, focus: paddleFocus
  };

  /* ---- SMOG INVADERS: the landmark shoots down what comes out of the sky ---- */
  const FOE = [
    { rows: ['...#####...', '.#########.', '###.###.###', '###########', '###########', '.#########.', '..#..#..#..', '.#..#..#...'], alt: ['...#####...', '.#########.', '###.###.###', '###########', '###########', '.#########.', '.#..#..#...', '..#..#..#..'], pal: { '#': '#b9c4d6' }, pts: 10 },
    { rows: ['#....#....#', '.#.#####.#.', '..#######..', '####...####', '####.#.####', '..#######..', '.#.#####.#.', '#....#....#'], alt: ['..#..#..#..', '...#####...', '.#########.', '####...####', '####.#.####', '.#########.', '...#####...', '..#..#..#..'], pal: { '#': '#ff9f43' }, pts: 20 },
    { rows: ['..#######..', '..#.....#..', '..#######..', '..#.#.#.#..', '..#######..', '..#.....#..', '..#######..', '.##.....##.'], alt: ['..#######..', '..#.....#..', '..#######..', '..#.#.#.#..', '..#######..', '..#.....#..', '..#######..', '..##...##..'], pal: { '#': '#ff5d5d' }, pts: 30 }
  ];
  FOE.forEach(function (f) { f.b = { rows: f.alt, pal: f.pal }; });
  const TANKER = { rows: ['......ww.......', '.....wwww......', '..rrrrrrrrrr...', 'rrrrrrrrrrrrrrr', '.rrrrrrrrrrrrr.', '..rrrrrrrrrrr..'], pal: { w: '#dfe9f7', r: '#c44d6e' } };
  function invWave(st) {                             /* the fleet of a stage: wider, deeper and lower the higher the stage */
    const lv = st.lv, nar = K.W < 700, C = (nar ? 5 : 6) + Math.round((nar ? 2 : 3) * lv.p), R = Math.min(5, 2 + Math.round(2.2 * lv.p) + (lv.boss ? 1 : 0)), u = K.u; st.cw = Math.max(13 * u, K.W * 0.056); st.chh = 11.5 * u; st.cols = C; st.rows = R; st.inv = []; st.alive = C * R;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) st.inv.push({ c: c, r: r, on: true, type: r === 0 ? 2 : r < R - 1 ? 1 : 0 });
    st.fx = st.x0 + 4; st.fy = st.y0 + u * 10 + Math.round(4 * lv.p) * u * 5; st.dir = 1; st.stepT = 0; st.frameB = false; st.shots = []; st.bombs = []; st.ufo = null; st.ufoT = rnd(9, 16);
    const lr = arcRand(lv.seed ^ LOOTSEED), nl = Math.min(st.inv.length, arcLootN(lv, 2)); st.loots = [];      /* some of the fleet carry something: it falls when they are shot, and the landmark can catch it */
    for (let i = 0, guard = 0; i < nl && guard < 300; guard++) { const e = st.inv[Math.floor(lr() * st.inv.length)]; if (e.loot == null) { e.loot = arcLoot(lv, lr()); i++; } }
  }
  function invShields(st) {                          /* fewer walls to hide behind as the ladder is climbed */
    st.shield = []; const u = K.u, n = Math.max(1, (K.W < 700 ? 3 : 4) - Math.round(2 * st.lv.p) - (st.lv.boss ? 1 : 0)), y = st.by - u * 26;
    for (let s = 0; s < n; s++) { const cx = st.x0 + (st.x1 - st.x0) * (s + 0.5) / n; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) if (!(r === 0 && (c === 0 || c === 7)) && !(r === 3 && c > 2 && c < 5)) st.shield.push({ x: cx + (c - 4) * u * 2, y: y + r * u * 2, on: true }); }
  }
  function shieldHit(st, x, y, w) { for (let i = 0; i < st.shield.length; i++) { const s = st.shield[i]; if (s.on && x + w > s.x && x - w < s.x + K.u * 2 && y > s.y && y < s.y + K.u * 2) { s.on = false; return true; } } return false; }
  games.invaders = {
    title: 'SMOG INVADERS', how: 'MOVE THE LANDMARK. SHOOT THE SMOG DOWN.', icon: 'paddle', pads: 'lra', frame: paddleFrame, ready: paddleReady,
    stage: function (st, lv) { st.lv = lv; st.lives = 3; st.score = 0; st.dead = false; st.cleared = false; st.t = 0; st.cool = 0; st.safe = 0; st.wide = 0; st.shrink = 1; invWave(st); invShields(st); },
    start: function (v, k, lv) { const st = paddleBase(v, 'invaders'); games.invaders.stage(st, lv); return st; },
    resize: function (st) { paddleMeasure(st); invShields(st); },
    update: function (st, dt) {
      st.t += dt; paddleMove(st, dt); st.cool -= dt; st.safe = Math.max(0, st.safe - dt); const u = K.u, cx = st.bx + st.px, total = st.cols * st.rows, P = st.lv.p; st.core = Math.max(u * 5, st.hw * 0.3);
      if ((K.keys.a || K.ptr.down || K.ptr.tap) && st.cool <= 0 && st.shots.length < 2 && st.safe < 0.9) { st.shots.push({ x: cx, y: st.by - st.top - u * 4 }); st.cool = 0.3; K.snd('shot'); st.squash = 0.6; }
      /* the fleet steps sideways, faster as it thins, and comes down a row at each wall */
      st.stepT -= dt;
      if (st.stepT <= 0) {
        st.stepT = 0.03 + (0.32 - 0.17 * P) * st.alive / total; st.frameB = !st.frameB; let lo = 99, hi = -1; st.inv.forEach(function (e) { if (e.on) { if (e.c < lo) lo = e.c; if (e.c > hi) hi = e.c; } });
        const nx = st.fx + st.dir * u * 5;
        if (nx + lo * st.cw < st.x0 + 2 || nx + (hi + 1) * st.cw > st.x1 - 2) { st.dir = -st.dir; st.fy += u * 12; } else st.fx = nx;
        K.snd('step', 1 + (1 - st.alive / total) * 0.8);
      }
      /* what the lowest of a column drops */
      if (Math.random() < dt * (0.45 + 1.9 * P) && st.bombs.length < 3 + Math.round(3 * P)) {
        const c = Math.floor(Math.random() * st.cols); let low = null; st.inv.forEach(function (e) { if (e.on && e.c === c && (!low || e.r > low.r)) low = e; });
        if (low) st.bombs.push({ x: st.fx + (low.c + 0.5) * st.cw, y: st.fy + (low.r + 1) * st.chh, z: Math.random() * 6 });
      }
      st.ufoT -= dt; if (!st.ufo && st.ufoT <= 0) { const d = Math.random() < 0.5 ? 1 : -1; st.ufo = { x: d > 0 ? st.x0 : st.x1, d: d }; st.ufoT = rnd(11, 19); }
      if (st.ufo) { st.ufo.x += st.ufo.d * K.W * 0.16 * dt; if (st.ufo.x < st.x0 - 30 || st.ufo.x > st.x1 + 30) st.ufo = null; }
      for (let i = st.shots.length - 1; i >= 0; i--) {
        const s = st.shots[i]; s.y -= K.H * 0.95 * dt; let gone = s.y < st.y0;
        if (!gone && shieldHit(st, s.x, s.y, u)) gone = true;
        if (!gone && st.ufo && Math.abs(s.x - st.ufo.x) < u * 8 && Math.abs(s.y - (st.y0 + u * 3)) < u * 4) { const p = 100 + 50 * Math.floor(Math.random() * 5); st.score += p; K.float('+' + p, st.ufo.x, st.y0 + u * 8, '#ffd76a'); K.burst(st.ufo.x, st.y0 + u * 3, ['#c44d6e', '#fff'], 16, 220); K.snd('boom', 1.4); st.ufo = null; gone = true; }
        if (!gone) for (let j = 0; j < st.inv.length; j++) {
          const e = st.inv[j]; if (!e.on) continue; const ex = st.fx + (e.c + 0.5) * st.cw, ey = st.fy + (e.r + 0.5) * st.chh;
          if (Math.abs(s.x - ex) < u * 6 && Math.abs(s.y - ey) < u * 5) { e.on = false; st.alive--; if (e.loot != null) st.loots.push({ x: ex, y: ey, kind: e.loot }); st.score += FOE[e.type].pts; K.burst(ex, ey, [FOE[e.type].pal['#'], '#fff'], 10, 170); K.snd('hit', 1.2); gone = true; break; }
        }
        if (gone) st.shots.splice(i, 1);
      }
      for (let i = st.bombs.length - 1; i >= 0; i--) {
        const b = st.bombs[i]; b.y += K.H * (0.28 + 0.2 * P) * dt; b.z += dt * 14; let gone = b.y > st.foot + 20;
        if (!gone && shieldHit(st, b.x, b.y, u)) gone = true;
        if (!gone && b.y >= st.by - u * 2 && b.y <= st.foot && Math.abs(b.x - cx) <= st.hw && Math.abs(b.x - cx) > st.core) { gone = true; K.burst(b.x, st.by, ['#ffd84d'], 4, 90); }   /* the wings of the building shrug it off */
        if (!gone && st.safe <= 0 && b.y >= st.by - st.top - u * 2 && b.y <= st.foot && Math.abs(b.x - cx) <= st.core) { gone = true; st.lives--; st.safe = 1.6; st.flash = 1; K.burst(cx, st.by, ['#ffe7b5', '#ff9f43', '#fff'], 26, 260); K.snd('boom'); K.shake(14); if (st.lives <= 0) st.dead = true; }
        if (gone) st.bombs.splice(i, 1);
      }
      for (let i = st.loots.length - 1; i >= 0; i--) {
        const d = st.loots[i]; d.y += K.H * 0.24 * dt;
        if (d.y >= st.by - u * 2 && d.y <= st.foot && Math.abs(d.x - cx) <= st.hw + u * 3) { st.loots.splice(i, 1); arcTake(K, st, d.kind, cx, st.by - 30); } else if (d.y > st.foot + 20) st.loots.splice(i, 1);
      }
      let lowest = 0; st.inv.forEach(function (e) { if (e.on) lowest = Math.max(lowest, st.fy + (e.r + 1) * st.chh); });
      if (st.alive > 0 && lowest >= st.by - u * 4) { st.dead = true; K.snd('boom'); K.shake(18); }
      if (!st.alive && !st.dead) { st.cleared = true; st.score += 300 + st.lives * 150 + Math.round(Math.max(0, 60 - st.t) * 5); st.bombs.length = 0; st.loots.forEach(function (d) { arcTake(K, st, d.kind, d.x, d.y); }); st.loots.length = 0; }
      if (st.body) st.body.show = st.safe <= 0 || Math.floor(st.t * 14) % 2 === 0;
    },
    draw: function (st) {
      backdrop(); const u = K.u;
      st.inv.forEach(function (e) {
        if (!e.on) return; const x = st.fx + (e.c + 0.5) * st.cw, y = st.fy + (e.r + 0.5) * st.chh; K.spr(st.frameB ? FOE[e.type].b : FOE[e.type], x, y, u);
        if (e.loot != null) { const ls = Math.max(1, u - 1); K.rect(x - 4.5 * ls, y - 4.5 * ls, 9 * ls, 9 * ls, 'rgba(10,16,32,0.8)'); loot(e.loot, x, y, ls); }
      });
      st.loots.forEach(function (d) { loot(d.kind, d.x, d.y, u); });
      if (st.ufo) K.spr(TANKER, st.ufo.x, st.y0 + u * 3, u, st.ufo.d < 0);
      st.shield.forEach(function (s) { if (s.on) K.rect(s.x, s.y, u * 2, u * 2, '#6be675'); });
      st.shots.forEach(function (s) { K.rect(s.x - u / 2, s.y - u * 4, u, u * 5, '#7fe0ff'); });
      st.bombs.forEach(function (b) { const z = Math.floor(b.z) % 2 ? u : -u; K.rect(b.x + z - u / 2, b.y - u * 3, u, u * 2, '#ff9f43'); K.rect(b.x - z - u / 2, b.y - u, u, u * 2, '#ffd84d'); });
      K.rect(st.x0, st.foot + u * 2, st.x1 - st.x0, u, 'rgba(107,230,117,0.6)');
      if (st.safe <= 0 || Math.floor(st.t * 14) % 2 === 0) { paddleDraw(st, null); const x = st.bx + st.px; if (!st.sym) K.rect(x - st.core, st.by - u * 3, st.core * 2, u * 2, '#ff6b6b'); K.rect(x - u, st.by - st.top - u * (st.sym ? 4 : 7), u * 2, u * 4, '#7fe0ff'); }   /* the gun, and under it the part that can be hit */
      K.hud(st.score, st.lives, 'SMOG ' + st.alive);
    },
    over: function (st) { return st.dead || st.cleared; }, won: function (st) { return !!st.cleared; }, score: function (st) { return st.score; }, end: paddleEnd, focus: paddleFocus
  };

  /* ================= SPHERE CLIMB & DIVE: up the face of the great ball, then down its side and into the pool =================
     The camera stands east of the Sphere in Las Vegas and looks west. A dome of pixels is drawn over it. First the climb, seen from the
     front: the ball has an eye, and whoever moves while it is open is thrown back. Then the slide down the side and the dive. */
  const SPHERE = { name: 'Sphere, Las Vegas', lon: -115.16207, lat: 36.12124, h: 0 };
  function sphereBody() { return globe.landmarks().filter(function (m) { return m.h > 60 && Math.hypot((m.clon - SPHERE.lon) * 90000, (m.clat - SPHERE.lat) * 111000) < 400; })[0]; }   /* the real building, which the ball of pixels stands in for */
  const WALKER = { rows: ['..yyy..', '..yyy..', 'r.rrr.r', '.rrrrr.', '..rrr..', '..bbb..', '..b.b..', '.bb.bb.'], pal: { y: '#ffd9a8', r: '#ff5d5d', b: '#3b6cff' } };
  const WALKER2 = { rows: ['..yyy..', 'r.yyy.r', '.rrrrr.', '..rrr..', '..rrr..', '..bbb..', '.bb.b..', '....bb.'], pal: WALKER.pal };
  const DIVER = { rows: ['..y..', '.yyy.', '..y..', '.rrr.', 'r.r.r', '..r..', '.b.b.', '.b.b.', 'b...b'], pal: WALKER.pal };
  const TUCK = { rows: ['.yy..', 'yrry.', 'rrrb.', '.rbb.', '..bb.'], pal: WALKER.pal };
  const BIRD = { rows: ['w...w', '.w.w.', '..w..'], pal: { w: '#eef3fa' } };
  function sphereGeom(st) {
    const p = K.at(st.v.lon, st.v.lat, 0), q = K.ll(st.v.lon, st.v.lat, 0, 78), p2 = K.at(q[0], q[1], 0), m = Math.min(K.W, K.H); if (!p) return false;
    st.cx = clamp(p[0], K.W * 0.18, K.W * 0.5); st.gy = clamp(p[1], K.H * 0.55, K.H * 0.9);
    st.R = clamp(p2 ? Math.abs(p2[0] - p[0]) * 1.2 : m * 0.2, m * 0.15, Math.min(m * 0.27, (K.W - st.cx) / 3.1)); st.cy = st.gy - st.R * 0.82; return true;
  }
  function sphereXY(st, x, y) {                      /* a place on the face: x from -1 to 1 across, y from 0 at the ground to 1 at the top */
    const Y = st.gy - 4 * K.u - y * (st.R * 1.82 - 8 * K.u), hw = Math.sqrt(Math.max(0, st.R * st.R - (Y - st.cy) * (Y - st.cy))) * 0.86; return [st.cx + x * hw, Y];
  }
  function sphereDraw(st, eye) {
    const c = K.ctx, u = K.u, R = st.R, cx = st.cx, cy = st.cy;
    K.rect(cx - R * 0.72, st.gy - u * 2, R * 1.44, u * 5, '#1a2436');
    for (let y = -R; y < R * 0.82; y += u) {            /* the ball, row by row, with its lamps */
      const hw = Math.sqrt(R * R - y * y), sh = 0.55 + 0.45 * Math.max(0, -y / R * 0.6 + 0.4);
      K.rect(cx - hw, cy + y, hw * 2, u, 'rgb(' + Math.round(26 * sh) + ',' + Math.round(48 * sh) + ',' + Math.round(120 * sh) + ')');
      if ((Math.round(y / u) & 3) === 0) for (let x = -hw + u * 2; x < hw - u; x += u * 4) K.rect(cx + x, cy + y, u, u, 'rgba(120,170,255,0.35)');
    }
    c.strokeStyle = '#0a1020'; c.lineWidth = u; c.beginPath(); c.arc(cx, cy, R, Math.PI * 0.805, Math.PI * 0.195); c.stroke();
    if (!eye) return;
    /* the eye: shut, twitching before it opens, open and looking at the climber */
    const ex = cx, ey = cy - R * 0.12, ew = R * 0.46, eh = eye.s === 'open' ? R * 0.3 : eye.s === 'warn' ? R * 0.07 * (1 + Math.floor(eye.t * 12) % 2) : u * 1.5;
    c.fillStyle = eye.s === 'open' ? '#f4f8ff' : '#9fb6d4'; c.beginPath(); c.ellipse(ex, ey, ew, eh, 0, 0, 6.283); c.fill();
    if (eye.s === 'open') { const dx = clamp((eye.lx - ex) / R, -0.6, 0.6) * ew * 0.5, dy = clamp((eye.ly - ey) / R, -0.6, 0.6) * eh * 0.5; c.fillStyle = '#d2263c'; c.beginPath(); c.arc(ex + dx, ey + dy, eh * 0.62, 0, 6.283); c.fill(); c.fillStyle = '#0a1020'; c.beginPath(); c.arc(ex + dx, ey + dy, eh * 0.3, 0, 6.283); c.fill(); }
    c.strokeStyle = '#0a1020'; c.lineWidth = u; c.beginPath(); c.ellipse(ex, ey, ew, Math.max(eh, u), 0, 0, 6.283); c.stroke();
  }
  games.sphere = {
    title: 'SPHERE CLIMB + DIVE', how: 'CLIMB. FREEZE WHEN THE EYE OPENS. THEN DIVE.', icon: 'sphere', pads: 'lruda',
    ready: function () { const m = sphereBody(); return m ? globe.bodyReady(m.tx, m.ty) : A.t > 7; },
    frame: function (v) {
      const asp = K.W / K.H, tilt = 64, a1 = (tilt - Math.atan(0.56 * TAN15) / DEG) * DEG, R = 0.00017 * RE, Hc = R * Math.cos(tilt * DEG), ahead = Hc * (Math.tan(tilt * DEG) - Math.tan(a1));
      const side = asp > 1 ? (Hc / Math.cos(a1)) * TAN15 * asp * 0.36 : 0, t = K.ll(v.lon, v.lat, -ahead, side);   /* looking west: ahead is west, the right of the screen is north */
      return { lon: t[0], lat: t[1], range: R / RE, tilt: tilt, heading: -90 };
    },
    stage: function (st, lv) {                       /* the eye opens sooner and longer, more comes down the face, and the arms tire faster, the higher the stage */
      Object.assign(st, { lv: lv, phase: 'climb', t: 0, x: 0, y: 0, lives: 3, score: 0, hits: 0, time: 0, stam: 1, stun: 0, eye: { s: 'shut', t: rnd(3, 4.5) * (1 - 0.25 * lv.p), lx: 0, ly: 0 }, limit: Math.round(120 - 50 * lv.p), haz: [], spawn: 1.2, step: 0, dead: false, done: false, won: false, climb: 0, dive: 0, msg: '', msgT: 0, loots: [], extra: 0 });
      const lr = arcRand(lv.seed ^ LOOTSEED), nl = arcLootN(lv, 2);      /* things to pick up on the face, a little out of the straight way up */
      for (let i = 0; i < nl; i++) st.loots.push({ x: -0.8 + 1.6 * lr(), y: 0.18 + 0.74 * (i + lr()) / nl, kind: arcLoot(lv, lr()) });
    },
    start: function (v, k, lv) {
      const st = { v: v }; games.sphere.stage(st, lv);
      const m = sphereBody(); if (m) { st.body = globe.body(m.tx, m.ty, m.grp, m.clon, m.clat); if (st.body) { st.body.show = false; st.v = Object.assign({}, v, { lon: m.clon, lat: m.clat }); } }
      st.pool = [1.72, 2.86]; sphereGeom(st); globe.flatten(0.25); return st;
    },
    resize: function (st) { sphereGeom(st); },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; const u = K.u, moving = K.keys.up || K.keys.down || K.keys.left || K.keys.right;
      if (st.phase === 'climb') {
        st.time += dt; st.stun = Math.max(0, st.stun - dt); const e = st.eye, p = sphereXY(st, st.x, st.y), P = st.lv.p; e.t -= dt; e.lx = p[0]; e.ly = p[1];
        if (e.s === 'shut' && e.t <= 0) { e.s = 'warn'; e.t = 0.85 - 0.45 * P; K.snd('tick'); } else if (e.s === 'warn' && e.t <= 0) { e.s = 'open'; e.t = rnd(1.2, 2.1) * (1 + 0.15 * P); e.grace = 0.14 - 0.06 * P; K.snd('bad', 1.5); } else if (e.s === 'open' && e.t <= 0) { e.s = 'shut'; e.t = rnd(2.4, 4.4) * (1 - 0.3 * st.y) * (1 - 0.25 * P); }
        if (e.s === 'warn' && Math.floor(e.t * 9) !== Math.floor((e.t + dt) * 9)) K.snd('tick');
        const frozen = e.s === 'open';
        if (frozen) { e.grace -= dt; if (moving && e.grace <= 0 && st.stun <= 0) { st.lives--; st.y = Math.max(0, st.y - 0.22); st.stun = 1.1; K.snd('boom', 1.6); K.shake(12); K.burst(p[0], p[1], ['#d2263c', '#fff'], 18, 240); st.msg = 'IT SAW YOU'; st.msgT = 1.2; } }
        else if (st.stun <= 0) {
          const climbing = K.keys.up && st.stam > 0.02;
          if (climbing) { st.y += 0.17 * dt; st.stam -= (0.27 + 0.1 * P) * dt; st.step += dt * 9; if (Math.floor(st.step) !== Math.floor(st.step - dt * 9)) K.snd('step', 2 + st.y); } else st.stam = Math.min(1, st.stam + 0.5 * dt);
          if (K.keys.down) st.y = Math.max(0, st.y - 0.25 * dt); if (K.keys.left) st.x = Math.max(-1, st.x - 1.2 * dt); if (K.keys.right) st.x = Math.min(1, st.x + 1.2 * dt);
        }
        if (!frozen) {                               /* things come down the face: lamps that fell out, and birds that cross it */
          st.spawn -= dt; if (st.spawn <= 0) { st.spawn = Math.max(0.5, 1.3 - 0.65 * st.y) * rnd(0.7, 1.3) * (1 - 0.4 * P); const bird = Math.random() < 0.3 + 0.3 * P; st.haz.push({ x: Math.random() < 0.3 ? clamp(st.x + rnd(-0.15, 0.15), -1, 1) : rnd(-0.95, 0.95), y: 1.04, vy: rnd(0.34, 0.6) + 0.2 * st.y + 0.25 * P, vx: bird ? rnd(-0.5, 0.5) : 0, bird: bird }); }
          for (let i = st.haz.length - 1; i >= 0; i--) {
            const h = st.haz[i]; h.y -= h.vy * dt; h.x = clamp(h.x + h.vx * dt, -1, 1); if (h.y < -0.05) { st.haz.splice(i, 1); continue; }
            const q = sphereXY(st, h.x, h.y);
            if (st.stun <= 0 && Math.abs(q[0] - p[0]) < u * 5 && Math.abs(q[1] - p[1]) < u * 6) { st.haz.splice(i, 1); st.hits++; st.y = Math.max(0, st.y - 0.13); st.stun = 0.7; K.snd('thud'); K.shake(8); K.burst(p[0], p[1], ['#ffd84d', '#fff'], 12, 200); }
          }
        }
        for (let i = st.loots.length - 1; i >= 0; i--) { const q = sphereXY(st, st.loots[i].x, st.loots[i].y); if (Math.abs(q[0] - p[0]) < u * 6 && Math.abs(q[1] - (p[1] - u * 4)) < u * 7) { st.extra += arcTake(K, st, st.loots[i].kind, q[0], q[1] - u * 6); st.loots.splice(i, 1); } }
        if (st.lives <= 0 || st.time > st.limit) { st.dead = true; st.score = 0; if (st.lives > 0) K.snd('lose'); return; }
        if (st.y >= 1) { st.phase = 'top'; st.t = 0; st.climb = Math.round(300 + 700 * Math.max(0, 1 - st.time / st.limit) - st.hits * 20 + st.lives * 100); st.score = st.climb + st.extra; K.tune([784, 988, 1175, 1568]); st.msg = 'TOP! +' + st.climb; st.msgT = 2.2; st.haz.length = 0; st.eye.s = 'shut'; }
      } else if (st.phase === 'top') {
        if (st.t > 0.7 && (K.hit('a') || K.ptr.tap)) { st.phase = 'slide'; st.t = 0; st.phi = 0.06; st.om = 0.7; K.snd('whoosh'); }
      } else if (st.phase === 'slide') {               /* down the side: gravity does the work, and every push adds a little */
        st.om += 3.2 * Math.sin(st.phi) * dt; if (K.hit('a') || K.ptr.tap) { st.om = Math.min(3.1, st.om + 0.22); K.snd('step', 3); } st.phi += st.om * dt;
        if (st.phi >= 1.25) { const v = st.om, a = 78 * DEG; st.phase = 'air'; st.t = 0; st.px = Math.sin(1.25); st.py = -0.82 - Math.cos(1.25); st.vx = v * Math.cos(a); st.vy = -v * Math.sin(a); st.rot = 0; st.w = 0; st.turns = 0; K.snd('whoosh', 1.6); }
      } else if (st.phase === 'air') {                 /* in the air, in units of the ball's radius: turn with left and right, tuck with down */
        st.vy += 1.9 * dt; st.px += st.vx * dt; st.py += st.vy * dt;
        const tuck = K.keys.down, top = tuck ? 13 : 8.5; st.tuck = tuck;
        if (K.keys.right) st.w = Math.min(top, st.w + 26 * dt); else if (K.keys.left) st.w = Math.max(-top, st.w - 26 * dt); else st.w *= Math.pow(0.12, dt);
        st.rot += st.w * dt; st.turns += Math.abs(st.w * dt) / 6.283;
        if (st.py >= -0.04) {
          const inPool = st.px > st.pool[0] && st.px < st.pool[1], X = st.cx + st.px * st.R, a = ((st.rot % 6.283) + 6.283) % 6.283, err = Math.abs(a - Math.PI), half = Math.floor(st.turns * 2) / 2;
          st.phase = 'done'; st.t = 0; st.done = true; st.won = inPool;
          if (inPool) {
            const mult = err < 0.3 ? 3 : err < 0.7 ? 2 : err > 2.6 ? 1.5 : 0.6; st.dive = Math.round((150 + half * 120) * mult); st.msg = err < 0.3 ? 'PERFECT DIVE' : err < 0.7 ? 'GOOD DIVE' : err > 2.6 ? 'FEET FIRST' : 'BELLY FLOP';
            K.burst(X, st.gy, ['#7fe0ff', '#fff', '#4d7cff'], err < 0.7 ? 14 : 46, err < 0.7 ? 170 : 330); K.snd(err < 0.7 ? 'good' : 'thud'); const j = err < 0.3 ? 9.5 : err < 0.7 ? 8 : err > 2.6 ? 6.5 : 3;
            [0, 1, 2].forEach(function (i) { K.float((Math.min(10, j + rnd(-0.5, 0.5))).toFixed(1), X - 60 + i * 60, st.gy - 60 - i * 8, '#ffd76a'); });
          } else { st.dive = 30; st.msg = 'MISSED THE POOL'; K.snd('boom'); K.shake(16); K.burst(X, st.gy, ['#9fb6d4', '#fff'], 22, 240); }
          st.msgT = 3; st.score = st.climb + st.dive + st.extra;
        }
      } else if (st.phase === 'done') { if (st.t > 2.4) st.dead = true; }
    },
    draw: function (st) {
      backdrop(); const u = K.u, R = st.R; st.pool = [1.72, 2.86];
      const side = st.phase === 'slide' || st.phase === 'air' || st.phase === 'done';
      /* the pool waits on the right all along */
      const px0 = st.cx + st.pool[0] * R, pw = (st.pool[1] - st.pool[0]) * R; K.rect(px0 - u * 2, st.gy - u, pw + u * 4, u * 6, '#dfe9f7'); K.rect(px0, st.gy, pw, u * 4, '#2b7fff'); for (let i = 0; i < pw; i += u * 6) K.rect(px0 + i + (Math.floor(st.t * 3) % 2) * u * 3, st.gy + u, u * 3, u, '#8fd0ff');
      sphereDraw(st, side ? null : st.eye);
      if (!side) {
        st.loots.forEach(function (l) { const q = sphereXY(st, l.x, l.y); loot(l.kind, q[0], q[1], u); });
        st.haz.forEach(function (h) { const q = sphereXY(st, h.x, h.y); if (h.bird) K.spr(BIRD, q[0], q[1], u, h.vx < 0); else { K.rect(q[0] - u * 2, q[1] - u * 2, u * 4, u * 4, '#ffd84d'); K.rect(q[0] - u, q[1] - u, u * 2, u * 2, '#fff'); } });
        const p = sphereXY(st, st.x, st.y); if (st.stun <= 0 || Math.floor(st.t * 14) % 2) K.spr(Math.floor(st.step) % 2 ? WALKER2 : WALKER, p[0], p[1] - u * 4, u);
        if (st.eye.s === 'warn') K.text('!', st.cx, st.cy - R - u * 12, { a: 'c', s: u + 2, c: '#ffd84d' });
        if (st.eye.s === 'open') K.text('FREEZE', st.cx, st.cy - R - u * 12, { a: 'c', s: u + 1, c: '#ff6b6b' });
        /* strength: it runs out while climbing and comes back at rest */
        K.rect(st.cx - R, st.gy + u * 6, R * 2, u * 3, '#0a1020'); K.rect(st.cx - R + u, st.gy + u * 7, (R * 2 - u * 2) * st.stam, u, st.stam > 0.3 ? '#7dff9b' : '#ff6b6b');
        if (st.phase === 'top' && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP TO SLIDE' : 'SPACE TO SLIDE', st.cx, st.cy - R - u * 12, { a: 'c', s: u, c: '#7fe0ff' });
      } else {
        let X, Y, rot = 0, sp = DIVER;
        if (st.phase === 'slide') { X = st.cx + Math.sin(st.phi) * (R + u * 4); Y = st.cy - Math.cos(st.phi) * (R + u * 4); rot = st.phi; if (Math.floor(st.t * 3) % 2) K.text(K.coarse ? 'TAP = PUSH' : 'SPACE = PUSH', st.cx, st.cy - R - u * 12, { a: 'c', s: u, c: '#7fe0ff' }); }
        else { X = st.cx + st.px * R; Y = st.gy + st.py * R; rot = st.rot; if (st.tuck) sp = TUCK; }
        if (st.phase !== 'done' || !st.won) { const c = K.ctx; c.save(); c.translate(Math.round(X), Math.round(Y)); c.rotate(rot); K.spr(sp, 0, 0, u + 1); c.restore(); }
        if (st.phase === 'air') { K.text('TURNS ' + (Math.floor(st.turns * 2) / 2).toFixed(1), st.cx + st.pool[0] * R + pw / 2, st.gy + u * 8, { a: 'c', s: u, c: '#ffd76a' }); K.text('LEFT RIGHT = FLIP   DOWN = TUCK', K.W / 2, K.H - u * 12, { a: 'c', s: Math.max(2, u - 1), c: '#9fb6d4' }); }
      }
      if (st.msgT > 0) K.text(st.msg, K.W / 2, K.H * 0.2, { a: 'c', s: u + 2, c: '#ffd76a' });
      K.hud(st.score, side ? null : st.lives, side ? 'DIVE' : 'CLIMB ' + Math.round(st.y * 100) + '%  TIME ' + Math.max(0, Math.ceil(st.limit - st.time)));
    },
    over: function (st) { return st.dead; }, won: function (st) { return st.climb > 0; }, score: function (st) { return st.score; }, end: function (st) { if (st.body) { st.body.dispose(); st.body = null; } globe.flatten(1); },   /* the stage is cleared at the top; the dive adds to it */
    focus: function (st) {                           /* under the climber; near the ground, under the bar of strength instead of over it */
      if (st.phase !== 'climb' && st.phase !== 'top') return null; const p = sphereXY(st, st.x, st.y), u = K.u; let y = p[1] + u * 2 + 3; if (y + 36 > st.gy + u * 5) y = st.gy + u * 11;
      return [p[0], y, 9];
    }
  };

  /* ================= LAUNCH DUEL: an artillery duel on a real launch site =================
     Turn by turn: set the direction and the elevation, hold to charge, let go to fire. The shell flies a real arc over the map, the wind
     pushes it, and the last impact stays marked so that the next shot can be corrected. Three rivals answer, more exactly each time. */
  const PADS = [['Naro Space Center', 127.5350, 34.4319], ['Kennedy LC-39A', -80.6041, 28.6083], ['Cape Canaveral SLC-40', -80.5772, 28.5620], ['Starbase', -97.1557, 25.9972], ['Baikonur', 63.3422, 45.9203],
    ['Kourou', -52.7685, 5.2390], ['Tanegashima', 130.9772, 30.4008], ['Jiuquan', 100.2915, 40.9580], ['Wenchang', 110.9510, 19.6145], ['Vandenberg SLC-4', -120.6106, 34.6321], ['Satish Dhawan', 80.2305, 13.7199]];
  const TRUCK = { rows: ['.....w.....', '....www....', '....wcw....', '....www....', '..ccwwwcc..', '.ccccccccc.', 'ccccccccccc', '.kk.....kk.'], pal: { w: '#eef3fa', c: '#4dd0ff', k: '#0a1020' } };
  const RIVAL = { rows: ['...kk......', '..kkkk.....', '...rr......', '...rr..rr..', '.rrrrrrrrr.', 'rrrrrrrrrrr', 'rrrrrrrrrrr', '.kk.....kk.'], pal: { r: '#ff5d5d', k: '#3a2530' } };
  const G_DUEL = 250;                                /* a strong gravity keeps a shot to a few seconds */
  function duelLand(v0, el, az, wind) {              /* where a shot comes down, east and north of the gun: [e, n, seconds] */
    const t = 2 * v0 * Math.sin(el * DEG) / G_DUEL, h = v0 * Math.cos(el * DEG) * t; return [h * Math.sin(az * DEG) + 0.5 * wind * 3 * t * t, h * Math.cos(az * DEG), t];
  }
  function duelAim(de, dn, wind) {                   /* the direction and speed that reach a point at 55 degrees, wind allowed for */
    let te = de, v0 = 400, az = 0; const el = 55;
    for (let i = 0; i < 6; i++) { const d = Math.hypot(te, dn); v0 = Math.sqrt(Math.max(1, d * G_DUEL / Math.sin(2 * el * DEG))); az = Math.atan2(te, dn) / DEG; const t = 2 * v0 * Math.sin(el * DEG) / G_DUEL; te = de - 0.5 * wind * 3 * t * t; }
    return [v0, el, az];
  }
  function duelFire(st, from, v0, el, az, mine) {
    st.shot = { e: from.e, n: from.n, u: 4, ve: v0 * Math.cos(el * DEG) * Math.sin(az * DEG), vn: v0 * Math.cos(el * DEG) * Math.cos(az * DEG), vu: v0 * Math.sin(el * DEG), mine: mine, trail: [] }; st.turn = 'fly'; K.snd('whoosh', 0.8);
  }
  function duelWind(st) { st.wind = Math.round(rnd(-1, 1) * (5 + 9 * st.lv.p)); }
  games.duel = {
    title: 'LAUNCH DUEL', how: 'AIM WITH THE ARROWS. HOLD SPACE TO CHARGE.', icon: 'duel', pads: 'lruda',
    frame: function (v) { const t = K.ll(v.lon, v.lat, 0, 850); return { lon: t[0], lat: t[1], range: 0.00046, tilt: 55, heading: 0 }; },
    stage: function (st, lv) {                       /* one rival at first, then two and three; they stand up to more, aim better and the wind blows harder, the higher the stage */
      const side = Math.min(900, 0.62 * 3000 * TAN15 * (K.W / K.H)), hp = Math.round(60 + 40 * lv.p), spots = lv.p > 0.7 ? [-1, 0, 1] : lv.p > 0.3 ? [-1, 1] : [lv.seed & 1 ? 0.5 : -0.5];
      Object.assign(st, { lv: lv, t: 0, turn: 'aim', me: { e: 0, n: 0, hp: 100 }, foes: [], az: 0, el: 50, pw: 0, charging: false, armed: false, dir: 1, shot: null, booms: [], marks: [], last: null, shots: 0, score: 0, round: 0, dead: false, won: false, wait: 0, msg: '', msgT: 0, conv: 0.72 - 0.14 * lv.p });
      spots.forEach(function (k, i) { st.foes.push({ e: k * side * rnd(0.6, 1) + rnd(-80, 80), n: rnd(950, 1250) + (k === 0 ? 480 : 0) + i * 30, hp: hp, hp0: hp, err: 330 - 130 * lv.p }); });
      st.crates = []; for (let i = arcLootN(lv, 1); i > 0; i--) st.crates.push({ e: rnd(-0.85, 0.85) * side, n: rnd(480, 1300), kind: arcLoot(lv, Math.random()) });   /* crates on the field: a shell of the player's that lands by one takes it */
      duelWind(st);
    },
    start: function (v, k, lv) { const st = { v: v }; games.duel.stage(st, lv); globe.flatten(0.5); return st; },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; st.wait -= dt;
      for (let i = st.booms.length - 1; i >= 0; i--) { st.booms[i].t += dt; if (st.booms[i].t > 0.7) st.booms.splice(i, 1); }
      if (st.turn === 'aim') {
        const sp = K.keys.b ? 0.25 : 1; if (K.keys.left) st.az -= 34 * sp * dt; if (K.keys.right) st.az += 34 * sp * dt; if (K.keys.up) st.el += 26 * sp * dt; if (K.keys.down) st.el -= 26 * sp * dt;
        st.az = clamp(st.az, -85, 85); st.el = clamp(st.el, 20, 80);
        const hold = (K.keys.a || K.ptr.down) && st.armed; if (!K.keys.a && !K.ptr.down) st.armed = true;   /* the press that started the game does not count */
        if (hold) { if (!st.charging) { st.charging = true; st.pw = 0; st.dir = 1; } st.pw += st.dir * 0.62 * dt; if (st.pw >= 1) { st.pw = 1; st.dir = -1; } else if (st.pw <= 0) { st.pw = 0; st.dir = 1; } if (Math.floor(st.t * 14) % 2) K.snd('tick', 0.6 + st.pw); }
        else if (st.charging) { st.charging = false; st.shots++; duelFire(st, st.me, 250 + 650 * st.pw, st.el, st.az, true); }
      } else if (st.turn === 'fly') {
        const s = st.shot; s.vu -= G_DUEL * dt; s.ve += st.wind * 3 * dt; s.e += s.ve * dt; s.n += s.vn * dt; s.u += s.vu * dt; s.trail.push([s.e, s.n, s.u]); if (s.trail.length > 26) s.trail.shift();
        if (s.u <= 0) {
          st.booms.push({ e: s.e, n: s.n, t: 0 }); st.marks.push([s.e, s.n]); if (st.marks.length > 10) st.marks.shift(); if (s.mine) st.last = [s.e, s.n]; K.snd('boom'); K.shake(12);
          const p = K.ll(st.v.lon, st.v.lat, s.e, s.n), q = K.at(p[0], p[1], 0); if (q) K.burst(q[0], q[1], ['#ffd84d', '#ff9f43', '#fff'], 26, 260);
          const hurt = function (o, who) {
            const d = Math.hypot(o.e - s.e, o.n - s.n); if (o.hp <= 0 || d > 130) return; const dmg = Math.round(70 * (1 - d / 130)) + (d < 36 ? 30 : 0); o.hp = Math.max(0, o.hp - dmg);
            if (who && s.mine) { st.score += dmg * 3; if (o.hp <= 0) { st.score += 200; st.msg = 'RIVAL DOWN'; st.msgT = 1.4; K.snd('good'); } }
          };
          st.foes.forEach(function (f) { hurt(f, true); }); hurt(st.me, false);
          if (s.mine) for (let i = st.crates.length - 1; i >= 0; i--) { const c = st.crates[i]; if (Math.hypot(c.e - s.e, c.n - s.n) < 120) { const cp = K.ll(st.v.lon, st.v.lat, c.e, c.n), cq = K.at(cp[0], cp[1], 0) || [K.W / 2, K.H / 2]; arcTake(K, st, c.kind, cq[0], cq[1] - 24); st.crates.splice(i, 1); } }
          const mine = s.mine; st.shot = null; st.turn = 'wait'; st.wait = 0.9; st.next = mine ? 'foe' : 'aim';
          if (st.me.hp <= 0) { st.next = 'end'; st.msg = 'PAD LOST'; st.msgT = 2; }
          else if (!st.foes.some(function (f) { return f.hp > 0; })) { st.next = 'end'; st.won = true; st.score += 400 + st.me.hp * 4 + Math.max(0, 10 - st.shots) * 60; st.msg = 'SITE SECURED'; st.msgT = 2; }
        }
      } else if (st.turn === 'wait' && st.wait <= 0) {
        if (st.next === 'end') { st.dead = true; return; }
        if (st.next === 'foe') {                       /* one rival answers, in turn; each of its shots is closer than its last */
          const alive = st.foes.filter(function (f) { return f.hp > 0; }), f = alive[st.round % alive.length]; st.round++;
          const a = rnd(0, 6.283), aim = duelAim(st.me.e + Math.cos(a) * f.err - f.e, st.me.n + Math.sin(a) * f.err - f.n, st.wind); f.err = Math.max(45, f.err * st.conv); duelFire(st, f, aim[0], aim[1], aim[2], false);
        } else { st.turn = 'aim'; duelWind(st); }
      }
    },
    draw: function (st) {
      K.dim(0.2); const u = K.u, v = st.v, c = K.ctx, at = function (e, n, h) { const p = K.ll(v.lon, v.lat, e, n); return K.at(p[0], p[1], h || 0); };
      const ring = function (e, n, r, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.283, p = at(e + Math.cos(a) * r, n + Math.sin(a) * r); if (!p) return; if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke(); };
      st.marks.forEach(function (m) { ring(m[0], m[1], 60, 'rgba(10,14,24,0.7)', u * 2); });
      st.crates.forEach(function (k) { const p = at(k.e, k.n); if (!p) return; ring(k.e, k.n, 120, 'rgba(125,255,155,0.35)', u); loot(k.kind, p[0], p[1] - (u + 1) * 4, u + 1); });
      if (st.last) { const p = at(st.last[0], st.last[1]); if (p) { K.rect(p[0] - u * 3, p[1] - u / 2, u * 6, u, '#7fe0ff'); K.rect(p[0] - u / 2, p[1] - u * 3, u, u * 6, '#7fe0ff'); } }
      const unit = function (o, spr, col) {
        const p = at(o.e, o.n); if (!p) return; if (o.hp <= 0) { K.rect(p[0] - u * 4, p[1] - u, u * 8, u * 2, '#2a2f3a'); return; }
        K.spr(spr, p[0], p[1] - (u + 1) * 4, u + 1); K.rect(p[0] - u * 7, p[1] - u * 15, u * 14, u * 2, '#0a1020'); K.rect(p[0] - u * 7, p[1] - u * 15, u * 14 * o.hp / (o.hp0 || 100), u * 2, col);
      };
      st.foes.forEach(function (f) { unit(f, RIVAL, '#ff6b6b'); }); unit(st.me, TRUCK, '#7dff9b');
      if (st.turn === 'aim') {                         /* the first part of the arc, as far as the charge so far (or half a charge) would send it */
        const v0 = 250 + 650 * (st.charging ? st.pw : 0.5); c.fillStyle = '#ffe7b5';
        for (let i = 1; i <= 9; i++) { const t = i * 0.11, h = v0 * Math.cos(st.el * DEG) * t, p = at(h * Math.sin(st.az * DEG), h * Math.cos(st.az * DEG), 4 + v0 * Math.sin(st.el * DEG) * t - 0.5 * G_DUEL * t * t); if (p) c.fillRect(Math.round(p[0]), Math.round(p[1]), u, u); }
        const bx = K.W / 2 - u * 30, by = K.H - u * 16; K.rect(bx, by, u * 60, u * 5, '#0a1020'); K.rect(bx + u, by + u, u * 58 * st.pw, u * 3, st.pw > 0.8 ? '#ff6b6b' : '#ffd84d'); K.frame(bx, by, u * 60, u * 5, '#ffe7b5', u);
        const mp = at(st.me.e, st.me.n) || [K.W / 2, by - u * 14];      /* the aim is written beside the pad, so that the lines about the climate have the room under it */
        K.text('AIM ' + (st.az >= 0 ? '+' : '') + Math.round(st.az) + '°', mp[0] - u * 10, mp[1] - u * 8, { a: 'r', s: u }); K.text('UP ' + Math.round(st.el) + '°', mp[0] + u * 10, mp[1] - u * 8, { s: u });
      }
      if (st.shot) {
        const s = st.shot, g = at(s.e, s.n, 0), p = at(s.e, s.n, s.u); st.shot.trail.forEach(function (q, i) { const t = at(q[0], q[1], q[2]); if (t) K.rect(t[0], t[1], u, u, 'rgba(255,231,181,' + (i / 26 * 0.8).toFixed(2) + ')'); });
        if (g) K.rect(g[0] - u, g[1], u * 2, u, 'rgba(0,0,0,0.6)'); if (p) { K.rect(p[0] - u, p[1] - u, u * 3, u * 3, s.mine ? '#7fe0ff' : '#ff6b6b'); K.rect(p[0], p[1], u, u, '#fff'); }
      }
      st.booms.forEach(function (b) { ring(b.e, b.n, 20 + b.t * 170, 'rgba(255,216,77,' + (1 - b.t / 0.7).toFixed(2) + ')', u * 2); });
      const wx = K.W / 2, wy = K.top + 2 * u, n = Math.abs(st.wind); let bar = ''; for (let i = 0; i < Math.ceil(n / 2); i++) bar += st.wind < 0 ? '<' : '>'; K.text('WIND ' + (bar || '-') + ' ' + n, wx, wy, { a: 'c', s: u, c: '#7fe0ff' });
      if (st.msgT > 0) K.text(st.msg, K.W / 2, K.H * 0.3, { a: 'c', s: u + 2, c: '#ffd76a' });
      else if (st.turn === 'fly' && st.shot && !st.shot.mine) K.text('INCOMING', K.W / 2, K.H * 0.3, { a: 'c', s: u + 1, c: '#ff6b6b' });
      K.hud(st.score, null, 'PAD ' + st.me.hp + '%  SHOTS ' + st.shots);
    },
    over: function (st) { return st.dead; }, won: function (st) { return st.won; }, score: function (st) { return st.score; }, end: function () { globe.flatten(1); },
    focus: function (st) { const p = K.ll(st.v.lon, st.v.lat, st.me.e, st.me.n), q = K.at(p[0], p[1], 0); return q ? [q[0], q[1] + 6] : null; }      /* under the player's own pad */
  };

  /* ================= GRID SUDOKU: the nine-by-nine puzzle laid on a street grid =================
     The board lies on the ground, turned the way the streets run. Click a square and type a digit. A wrong digit costs a heart. */
  function sudokuCount(g, limit) {                   /* how many ways the board can be finished, counted up to limit */
    const rows = new Int16Array(9), cols = new Int16Array(9), boxes = new Int16Array(9), free = [];
    for (let i = 0; i < 81; i++) { const d = g[i]; if (d) { const b = 1 << d, r = (i / 9) | 0, c = i % 9, k = ((r / 3) | 0) * 3 + ((c / 3) | 0); if ((rows[r] | cols[c] | boxes[k]) & b) return 0; rows[r] |= b; cols[c] |= b; boxes[k] |= b; } else free.push(i); }
    let found = 0;
    (function go() {
      if (found >= limit) return; let best = -1, bm = 0, bn = 10;
      for (let j = 0; j < free.length; j++) { const i = free[j]; if (g[i]) continue; const r = (i / 9) | 0, c = i % 9, m = ~(rows[r] | cols[c] | boxes[((r / 3) | 0) * 3 + ((c / 3) | 0)]) & 1022; let n = 0; for (let t = m; t; t &= t - 1) n++; if (n < bn) { bn = n; best = i; bm = m; if (!n) return; } }
      if (best < 0) { found++; return; }
      const r = (best / 9) | 0, c = best % 9, k = ((r / 3) | 0) * 3 + ((c / 3) | 0);
      for (let d = 1; d <= 9 && found < limit; d++) if (bm & (1 << d)) { const b = 1 << d; g[best] = d; rows[r] |= b; cols[c] |= b; boxes[k] |= b; go(); g[best] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[k] &= ~b; }
    })();
    return found;
  }
  function sudokuMake(rand, clues) {                 /* a finished board shuffled from a pattern, then emptied in pairs while one answer remains */
    const pick = function (n) { return Math.floor(rand() * n); }, shuffled = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = pick(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const dig = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]), order = function () { const o = []; shuffled([0, 1, 2]).forEach(function (b) { shuffled([0, 1, 2]).forEach(function (r) { o.push(b * 3 + r); }); }); return o; }, ro = order(), co = order(), flip = rand() < 0.5, sol = new Int8Array(81);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { const R = ro[r], C = co[c], v = dig[(R * 3 + ((R / 3) | 0) + C) % 9]; sol[flip ? c * 9 + r : r * 9 + c] = v; }
    const puz = Int8Array.from(sol), cells = shuffled(Array.from({ length: 41 }, function (_, i) { return i; })); let left = 81;
    for (let n = 0; n < cells.length && left > clues; n++) {
      const i = cells[n], j = 80 - i, a = puz[i], b = puz[j]; puz[i] = 0; puz[j] = 0;
      if (sudokuCount(Int8Array.from(puz), 2) === 1) left -= i === j ? 1 : 2; else { puz[i] = a; puz[j] = b; }
    }
    return { sol: sol, puz: puz, left: left };
  }
  /* how many squares a stage leaves empty. The plain game goes from 4 to 28; the hard one, played at the universities at the top of a world
     ranking, starts near where the plain one ends and goes on to boards with fewer than thirty digits given, as far as one answer allows */
  function sudokuBlanks(lv, hard) { return hard ? 26 + Math.round(26 * lv.p) + (lv.boss ? 2 : 0) : 4 + Math.round(24 * lv.p) + (lv.boss ? 4 : 0); }
  function sudokuMid(st, k) { const P = st.pts, j = (k / 9) | 0, i = k % 9, a = P.length === 100 ? P[j * 10 + i] : null, d = a ? P[j * 10 + i + 11] : null; return a && d ? [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2] : [K.W / 2, K.H / 2]; }   /* the middle of a square on the screen */
  function sudokuNode(st, i, j) { const s = st.cell, u = (i - 4.5) * s, w = (4.5 - j) * s, c = Math.cos(st.ang * DEG), sn = Math.sin(st.ang * DEG), p = K.ll(st.v.lon, st.v.lat, u * c - w * sn, u * sn + w * c); return K.at(p[0], p[1], 0); }
  games.sudoku = {
    title: 'GRID SUDOKU', how: 'CLICK A SQUARE. TYPE 1 TO 9.', icon: 'sudoku', pads: '',
    frame: function (v) {
      let a = v.ang || 0; if (a > 45) a -= 90; const B = 540, d = Math.max(2.19 * B, 2.07 * B / (K.W / K.H)) * 1.06;
      return { lon: v.lon, lat: v.lat, range: Math.max(0.000125, d / RE), tilt: 30, heading: -a };
    },
    stage: function (st, lv) {                       /* a few empty squares at first, more with every stage, and fewer hearts in the upper half of the ladder */
      const hard = !!st.hard, blanks = sudokuBlanks(lv, hard), m = sudokuMake(arcRand(lv.seed), 81 - blanks); let first = 40; for (let i = 0; i < 81; i++) if (!m.puz[i]) { first = i; break; }
      Object.assign(st, { lv: lv, sol: m.sol, g: Int8Array.from(m.puz), fixed: Array.from(m.puz, function (d) { return d > 0; }), cur: first, lives: hard ? (lv.boss || lv.p > 0.5 ? 3 : 4) : lv.boss ? 3 : lv.p > 0.5 ? 4 : 5, time: 0, t: 0, bad: -1, badT: 0, badD: 0, dead: false, won: false, score: 0, left: 81 - m.left, n0: 81 - m.left, gold: {} });
      const lr = arcRand(lv.seed ^ LOOTSEED), blank = []; for (let i = 0; i < 81; i++) if (!m.puz[i]) blank.push(i);      /* some empty squares are golden: the right digit there takes what lies on it, and every wrong digit anywhere turns one of them dull */
      for (let i = Math.min(blank.length, arcLootN(lv, 2)); i > 0; i--) st.gold[blank.splice(Math.floor(lr() * blank.length), 1)[0]] = arcLoot(lv, lr());
    },
    start: function (v, k, lv) { let a = v.ang || 0; if (a > 45) a -= 90; const st = { v: v, ang: a, cell: 60, pts: [], hard: !!(this && this.hard) }; games.sudoku.stage(st, lv); globe.flatten(0.04); return st; },
    update: function (st, dt) {
      st.t += dt; if (!st.won) st.time += dt; st.badT -= dt; const r = (st.cur / 9) | 0, c = st.cur % 9;
      if (K.hit('left') && c > 0) st.cur--; if (K.hit('right') && c < 8) st.cur++; if (K.hit('up') && r > 0) st.cur -= 9; if (K.hit('down') && r < 8) st.cur += 9;
      let d = K.digit();
      if (K.ptr.tap) {                               /* a click: a square of the board, or a digit of the row below it */
        const x = K.ptr.x, y = K.ptr.y, P = st.pts; let hit = false;
        if (st.pad) for (let k = 0; k < 10; k++) { const b = st.pad[k]; if (x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[2]) { d = (k + 1) % 10; hit = true; } }
        if (!hit && P.length === 100) for (let j = 0; j < 9 && !hit; j++) for (let i = 0; i < 9; i++) {
          const q = [P[j * 10 + i], P[j * 10 + i + 1], P[j * 10 + i + 11], P[j * 10 + i + 10]]; if (q.some(function (p) { return !p; })) continue; let inside = true;
          for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) { inside = false; break; } }
          if (inside) { st.cur = j * 9 + i; hit = true; K.snd('tick'); break; }
        }
      }
      if (d >= 0 && !st.fixed[st.cur] && !st.won) {
        if (d === 0) st.g[st.cur] = 0;
        else if (d === st.sol[st.cur]) { if (st.g[st.cur] !== d) { st.g[st.cur] = d; st.left--; st.score += 30; K.snd('good', 0.8 + d * 0.06); if (st.gold[st.cur] != null) { const gm = sudokuMid(st, st.cur); arcTake(K, st, st.gold[st.cur], gm[0], gm[1] - 14); delete st.gold[st.cur]; } if (!st.left) { st.won = true; st.score += Math.max(0, st.n0 * 45 - Math.round(st.time * (st.hard ? 1.5 : 3))) + st.lives * 60; st.t = 0; } } }
        else { st.bad = st.cur; st.badD = d; st.badT = 1.1; st.lives--; K.snd('bad'); K.shake(6); if (st.lives <= 0) st.dead = true; const gk = Object.keys(st.gold); if (gk.length) { const gi = gk[Math.floor(Math.random() * gk.length)], gm = sudokuMid(st, +gi); delete st.gold[gi]; K.float('WENT DULL', gm[0], gm[1], '#9fb6d4'); } }
      }
      if (st.won && st.t > 1.2) st.dead = true;
    },
    draw: function (st) {
      K.dim(0.3); const u = K.u, c = K.ctx, P = st.pts; P.length = 0; for (let j = 0; j <= 9; j++) for (let i = 0; i <= 9; i++) P.push(sudokuNode(st, i, j));
      if (P.some(function (p) { return !p; })) return;
      const cr = (st.cur / 9) | 0, cc = st.cur % 9, cd = st.g[st.cur];
      for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
        const a = P[j * 10 + i], b = P[j * 10 + i + 1], d = P[j * 10 + i + 11], e = P[j * 10 + i + 10], k = j * 9 + i, box = (((j / 3) | 0) + ((i / 3) | 0)) & 1, v = st.g[k];
        c.fillStyle = k === st.cur ? 'rgba(255,215,106,0.42)' : st.gold[k] != null ? 'rgba(120,96,20,0.85)' : j === cr || i === cc ? 'rgba(40,70,120,0.78)' : v && v === cd ? 'rgba(30,110,120,0.8)' : box ? 'rgba(10,16,30,0.8)' : 'rgba(22,32,54,0.8)';
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
        const mx = (a[0] + b[0] + d[0] + e[0]) / 4, my = (a[1] + b[1] + d[1] + e[1]) / 4, sz = clamp(Math.floor(Math.min(Math.abs(b[0] - a[0]), Math.abs(e[1] - a[1])) / 11), 2, 7);
        if (k === st.bad && st.badT > 0) K.text(String(st.badD), mx - 2.5 * sz, my - 3.5 * sz, { s: sz, c: '#ff6b6b' }); else if (v) K.text(String(v), mx - 2.5 * sz, my - 3.5 * sz, { s: sz, c: st.fixed[k] ? '#eef3fa' : '#7fe0ff', sh: null }); else if (st.gold[k] != null) loot(st.gold[k], mx, my, clamp(sz - 1, 1, 4));
      }
      for (let n = 0; n <= 9; n++) { const w = n % 3 ? 1 : u, col = n % 3 ? 'rgba(160,190,230,0.55)' : '#ffe7b5'; K.line(P[n][0], P[n][1], P[90 + n][0], P[90 + n][1], col, w); K.line(P[n * 10][0], P[n * 10][1], P[n * 10 + 9][0], P[n * 10 + 9][1], col, w); }
      /* the digits to click, for those without keys */
      const bs = clamp(Math.floor((K.W - 24) / 10.5), 26, 46), x0 = K.W / 2 - bs * 5.25, y0 = K.H - bs - 14; st.pad = [];
      for (let k = 0; k < 10; k++) { const x = x0 + k * bs * 1.05; st.pad.push([x, y0, bs]); K.rect(x, y0, bs, bs, 'rgba(8,12,24,0.88)'); K.frame(x, y0, bs, bs, '#5d7396', 1); K.text(k === 9 ? 'X' : String(k + 1), x + bs / 2, y0 + bs / 2 - 3.5 * u, { a: 'c', s: u, c: k === 9 ? '#ff6b6b' : '#ffe7b5', sh: null }); }
      const mm = Math.floor(st.time / 60), ss = Math.floor(st.time % 60); K.hud(st.score, st.lives, (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss + '  LEFT ' + st.left);
      if (st.won) K.text('SOLVED', K.W / 2, K.H * 0.4, { a: 'c', s: u + 3, c: '#7dff9b' });
    },
    over: function (st) { return st.dead; }, won: function (st) { return st.won; }, score: function (st) { return st.score; }, end: function () { globe.flatten(1); },
    focus: function (st) {                           /* under the board, below the column of the square in hand, and clear of the digits to click */
      const P = st.pts, cc = st.cur % 9; if (P.length !== 100 || !P[90 + cc] || !P[91 + cc]) return null; let y = 0; for (let i = 90; i < 100; i++) if (P[i]) y = Math.max(y, P[i][1]);
      return [(P[90 + cc][0] + P[91 + cc][0]) / 2, Math.min(y + 6, (st.pad && st.pad[0] ? st.pad[0][1] : K.H) - 40), 6];
    }
  };

  /* ================= SKY PILOT: take off, fly the circuit through the rings, and land on the real runway =================
     The camera follows from behind and above. Left and right bank, up climbs, down descends; hold the button to fly slowly for landing. */
  const JET = { rows: ['.......w.......', '.......w.......', '......www......', '......wbw......', '.....wwwww.....', '...wwwwwwwww...', '.wwwwwwwwwwwww.', 'wwwww.www.wwwww', '......www......', '.....wwwww.....', '....ww.w.ww....'], pal: { w: '#eef3fa', b: '#4dd0ff' } };
  const JETL = { rows: ['.......w.......', '.......w.......', '......www......', '......wbw......', '....wwwww......', '..wwwwwwwww....', 'wwwwwwwwwwwww..', '.www..www.wwww.', '......www...www', '.....wwwww.....', '....ww.w.ww....'], pal: JET.pal };
  function pilotRings(L, size) {                     /* the circuit: along the runway (metres from its middle), to the right of it, height; size shrinks it for the low stages */
    const h = L / 2 * (size || 1), k = size || 1; return [[h + 900 * k, 0, 130], [h + 1700 * k, 800, 260], [h * 0.4, 1500, 320], [-h - 900 * k, 1400, 300], [-h - 1900 * k, 500, 210], [-h - 800 * k, 0, 75]];
  }
  games.pilot = {
    title: 'SKY PILOT', how: 'UP TO CLIMB. FLY THE RINGS. LAND ON THE RUNWAY.', icon: 'pilot', pads: 'lruda', chase: true,
    frame: function (v) { const b = v.brg * DEG, s = K.ll(v.lon, v.lat, -Math.sin(b) * (v.len / 2 - 700), -Math.cos(b) * (v.len / 2 - 700)); return { lon: s[0], lat: s[1], range: 0.0003, tilt: 68, heading: v.brg }; },
    start: function (v, k, lv) {                       /* two rings at first and six at the top of the ladder; the rings get tighter, the fuel shorter, the landing gentler, and a wind comes from the side */
      const L = v.len, all = pilotRings(L, 0.55 + 0.45 * lv.p), nr = 2 + Math.round(4 * lv.p), keep = [[0, 4], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]][nr - 2];
      const st = { v: v, lv: lv, t: 0, a: -L / 2 + 60, r: 0, alt: 0, hdg: v.brg, spd: 0, vs: 0, bank: 0, air: false, rings: keep.map(function (i) { return { a: all[i][0], r: all[i][1], h: all[i][2], done: false }; }), next: 0, time: Math.round((100 + L / 50) * (1.25 - 0.3 * lv.p)), score: 0, dead: false, won: false, land: false, msg: 'UP = TAKE OFF', msgT: 4, camH: v.brg, puffs: [],
        tol: 120 - 35 * lv.p, tolH: 75 - 25 * lv.p, hard: 8.5 - 2 * lv.p, xw: lv.p < 0.25 ? 0 : (lv.seed & 1 ? 1 : -1) * Math.round(8 * lv.p), loots: [] };
      const lr = arcRand(lv.seed ^ LOOTSEED), R = st.rings;      /* things in the air between the rings, a little off the straight way from one to the next */
      for (let i = 0, nl = arcLootN(lv, 2); i < nl; i++) {
        const seg = i % R.length, p0 = seg ? R[seg - 1] : { a: -L / 2 + 500, r: 0, h: 50 }, p1 = R[seg], t = 0.3 + 0.4 * lr(), off = (lr() < 0.5 ? -1 : 1) * (90 + 110 * lr());
        st.loots.push({ a: p0.a + (p1.a - p0.a) * t, r: p0.r + (p1.r - p0.r) * t + off, h: Math.max(45, p0.h + (p1.h - p0.h) * t + (lr() - 0.5) * 70), kind: arcLoot(lv, lr()) });
      }
      globe.flatten(1); return st;
    },
    update: function (st, dt) {
      st.t += dt; st.msgT -= dt; const v = st.v, b = v.brg * DEG, slow = K.keys.a;
      if (st.land) { st.spd = Math.max(0, st.spd - 34 * dt); if (st.spd < 3 && !st.dead) { st.dead = true; st.won = true; } }
      else {
        st.time -= dt; const want = st.air ? (slow ? 72 : 140) : 150; st.spd += clamp(want - st.spd, -26 * dt, (st.air ? 22 : 30) * dt);
        if (st.air) {
          const tb = K.keys.left ? -1 : K.keys.right ? 1 : 0; st.bank += (tb - st.bank) * Math.min(1, dt * 3.5); st.hdg += st.bank * 30 * dt;
          const tv = K.keys.up ? 16 : K.keys.down ? -16 : 0; st.vs += (tv - st.vs) * Math.min(1, dt * 2.6); st.alt += st.vs * dt; st.alt = Math.min(st.alt, 560);
        } else if (K.keys.up && st.spd > 62) { st.air = true; st.vs = 9; st.alt = 1; K.snd('whoosh'); st.msg = 'FLY THROUGH THE RINGS'; st.msgT = 3; }
        else if (K.keys.left) st.hdg -= 6 * dt; else if (K.keys.right) st.hdg += 6 * dt;
      }
      /* position in the runway's own frame: along it and to its right */
      const rel = (st.hdg - v.brg) * DEG; st.a += st.spd * Math.cos(rel) * dt; st.r += st.spd * Math.sin(rel) * dt; if (st.air) st.r += st.xw * dt;
      const R = st.rings[st.next];
      if (st.air) for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (Math.hypot(st.a - l.a, st.r - l.r) < 95 && Math.abs(st.alt - l.h) < 55) { arcTake(K, st, l.kind, K.W / 2, K.H * 0.45); st.loots.splice(i, 1); } }
      if (R && st.air && Math.hypot(st.a - R.a, st.r - R.r) < st.tol && Math.abs(st.alt - R.h) < st.tolH) { R.done = true; st.next++; st.score += 150; K.snd('coin'); K.float('+150', K.W / 2, K.H * 0.4, '#ffd76a'); if (st.next === st.rings.length) { st.msg = 'NOW LAND'; st.msgT = 3; } }
      if (st.air && st.alt <= 0) {                     /* the ground: the runway, straight and gently, or not */
        const on = Math.abs(st.r) < 48 && Math.abs(st.a) < v.len / 2, off = Math.abs((((st.hdg - v.brg) % 180) + 270) % 180 - 90);
        if (on && st.vs > -st.hard && off < 15 && st.next === st.rings.length) { st.air = false; st.land = true; st.alt = 0; const soft = Math.round(clamp((st.hard + st.vs) / st.hard, 0, 1) * 300), mid = Math.round(clamp(1 - Math.abs(st.r) / 48, 0, 1) * 150); st.score += 500 + soft + mid + Math.round(Math.max(0, st.time) * 3); st.msg = soft > 220 ? 'SMOOTH LANDING' : 'LANDED'; st.msgT = 3; K.snd('thud'); }
        else if (on && st.vs > -st.hard && off < 15) { st.alt = 0.5; st.vs = 6; st.msg = 'RINGS FIRST'; st.msgT = 2; K.snd('bad'); }   /* a landing before the last ring is a touch and go */
        else { st.dead = true; st.alt = 0; st.msg = on ? 'TOO HARD' : 'CRASHED'; K.snd('boom'); K.shake(20); K.burst(K.W / 2, K.H * 0.6, ['#ff9f43', '#ffd84d', '#fff'], 40, 320); }
      }
      if (!st.air && !st.land && Math.abs(st.r) > 60 && st.spd > 30) { st.dead = true; st.msg = 'OFF THE RUNWAY'; K.snd('boom'); K.shake(14); }
      if (!st.air && !st.land && st.a > v.len / 2 + 40) { st.dead = true; st.msg = 'END OF THE RUNWAY'; K.snd('boom'); K.shake(14); }
      if (st.time <= 0 && !st.land) { st.dead = true; st.msg = 'OUT OF FUEL'; K.snd('lose'); }
      /* the camera stays behind the aircraft and turns with it, a little late */
      st.camH += (((st.hdg - st.camH) % 360 + 540) % 360 - 180) * Math.min(1, dt * 2.2);
      const e = st.a * Math.sin(b) + st.r * Math.cos(b), n = st.a * Math.cos(b) - st.r * Math.sin(b), ch = st.camH * DEG, t = K.ll(v.lon, v.lat, e + Math.sin(ch) * 620, n + Math.cos(ch) * 620);
      st.e = e; st.n = n; A.cam.lon = t[0]; A.cam.lat = t[1]; A.cam.heading = st.camH; A.cam.tilt = 68; A.cam.range = 0.0003;
    },
    draw: function (st) {
      const u = K.u, v = st.v, b = v.brg * DEG, c = K.ctx, at = function (a, r, h) { const p = K.ll(v.lon, v.lat, a * Math.sin(b) + r * Math.cos(b), a * Math.cos(b) - r * Math.sin(b)); return K.at(p[0], p[1], h || 0); };
      [[-v.len / 2, '#7dff9b'], [v.len / 2, '#ff6b6b']].forEach(function (e) { const p = at(e[0], -48), q = at(e[0], 48); if (p && q) K.line(p[0], p[1], q[0], q[1], e[1], u * 2); });
      st.rings.forEach(function (R, i) {
        if (R.done) return; const p = at(R.a, R.r, R.h), q = at(R.a, R.r + 110, R.h), g = at(R.a, R.r, 0); if (!p || !q) return; const rad = Math.max(6, Math.hypot(q[0] - p[0], q[1] - p[1]) * st.tol / 110), now = i === st.next;
        if (g) K.line(g[0], g[1], p[0], p[1], 'rgba(255,231,181,0.25)', 1);
        c.strokeStyle = now ? (Math.floor(st.t * 5) % 2 ? '#ffd76a' : '#fff') : 'rgba(127,224,255,0.45)'; c.lineWidth = now ? u * 2 : u; c.beginPath(); c.ellipse(p[0], p[1], rad, rad * 0.9, 0, 0, 6.283); c.stroke();
        if (now) K.text(String(i + 1), p[0], p[1] - 3.5 * u, { a: 'c', s: u, c: '#ffd76a' });
      });
      st.loots.forEach(function (l) { const lp = at(l.a, l.r, l.h), lg = at(l.a, l.r, 0); if (!lp) return; if (lg) K.line(lg[0], lg[1], lp[0], lp[1], 'rgba(125,255,155,0.3)', 1); loot(l.kind, lp[0], lp[1], u + 1); });
      const g = at(st.a, st.r, 0), p = at(st.a, st.r, st.alt);
      if (g) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(g[0], g[1], u * 6, u * 2.5, 0, 0, 6.283); c.fill(); }
      if (p && g && st.alt > 8) K.line(g[0], g[1], p[0], p[1], 'rgba(255,255,255,0.22)', 1);
      if (p && !(st.dead && !st.won)) { const cv = K.ctx; cv.save(); cv.translate(Math.round(p[0]), Math.round(p[1])); cv.rotate((st.hdg - st.camH) * DEG); K.spr(Math.abs(st.bank) > 0.35 ? JETL : JET, 0, 0, u + 1, st.bank > 0); cv.restore(); if (st.air && Math.floor(st.t * 20) % 2) K.rect(p[0] - u, p[1] + (u + 1) * 6, u * 2, u * 2, '#ffd84d'); }
      const R = st.rings[st.next];                     /* an arrow at the edge of the screen when the next ring is out of sight */
      if (R && st.air) { const q = at(R.a, R.r, R.h); if (!q || q[0] < 20 || q[0] > K.W - 20 || q[1] < 60 || q[1] > K.H - 20) { const ang = Math.atan2(R.r - st.r, R.a - st.a) / DEG + v.brg - st.camH, s = Math.sin(ang * DEG), k = Math.cos(ang * DEG); K.text(s > 0.25 ? '▶' : s < -0.25 ? '◀' : k > 0 ? '▲' : '▼', K.W / 2 + clamp(s * 400, -K.W * 0.4, K.W * 0.4), K.H * 0.26, { a: 'c', s: u + 2, c: '#ffd76a' }); } }
      const bx = 14, by = K.H - 26 * u; K.text('SPD ' + Math.round(st.spd * 3.6), bx, by, { s: u }); K.text('ALT ' + Math.round(st.alt), bx, by + 9 * u, { s: u, c: st.air && st.alt < 60 ? '#ff6b6b' : '#fff' });
      K.text((st.vs > 2 ? '▲' : st.vs < -2 ? '▼' : '-') + ' ' + Math.abs(Math.round(st.vs)), bx, by + 18 * u, { s: u, c: st.vs < -st.hard ? '#ff6b6b' : '#9fb6d4' });
      if (st.xw) K.text('WIND ' + (st.xw > 0 ? '> ' : '< ') + Math.abs(st.xw), bx, by - 9 * u, { s: u, c: '#7fe0ff' });
      if (st.msgT > 0 || st.dead) K.text(st.msg, K.W / 2, K.H * 0.32, { a: 'c', s: u + 1, c: '#ffd76a' });
      K.hud(st.score, null, 'RINGS ' + st.next + '/' + st.rings.length + '  FUEL ' + Math.max(0, Math.ceil(st.time)));
    },
    over: function (st) { return st.dead && (st.msgT < 1.2 || st.won); }, won: function (st) { return st.won; }, score: function (st) { return st.score; }, end: function () {},
    focus: function (st) { const v = st.v, b = v.brg * DEG, p = K.ll(v.lon, v.lat, st.a * Math.sin(b) + st.r * Math.cos(b), st.a * Math.cos(b) - st.r * Math.sin(b)), q = K.at(p[0], p[1], st.alt); return q ? [q[0], q[1] + (K.u + 1) * 7 + 6, 10] : null; }   /* under the aircraft */
  };

  /* ================= where the games wait =================
     Near the point in view: wide landmarks (the two paddle games take turns), and the places the other games bring with them. */
  const finders = [];
  finders.push(function (v, near, b, out) {
    if (v.range > 0.0016 || !b || b.G < 0.6) return;
    const seen = {};                                 /* several names can stand in one building: the best known gives the body its name */
    globe.landmarks().forEach(function (m) {
      if (!arcWide(m) || Math.hypot((m.clon - SPHERE.lon) * 90000, (m.clat - SPHERE.lat) * 111000) < 300) return; const d = near(m.clon, m.clat); if (d > 1800) return;   /* the Sphere has its own game */
      const key = 'p' + m.tx + '/' + m.ty + '/' + m.grp; if (seen[key] && seen[key].score >= m.score) return; let hsh = 0; for (let i = 0; i < m.name.length; i++) hsh = (hsh * 31 + m.name.charCodeAt(i)) | 0;
      seen[key] = { key: key, score: m.score, id: hsh & 1 ? 'invaders' : 'breaker', d: d - m.len, venue: { name: m.name, lon: m.clon, lat: m.clat, h: m.h, clon: m.clon, clat: m.clat, axis: m.axis, len: m.len, wid: m.wid, grp: m.grp, tx: m.tx, ty: m.ty } };
    });
    Object.keys(seen).forEach(function (k) { out.push(seen[k]); });
  });
  finders.push(function (v, near, b, out) { const d = near(SPHERE.lon, SPHERE.lat); if (d < 2500 && v.range < 0.003) out.push({ key: 'sphere', id: 'sphere', d: d - 400, venue: Object.assign({ h: 112 }, SPHERE) }); });
  finders.push(function (v, near, b, out) { if (v.range > 0.004) return; PADS.forEach(function (p) { const d = near(p[1], p[2]); if (d < 4000) out.push({ key: 'pad' + p[0], id: 'duel', d: d - 300, venue: { name: p[0], lon: p[1], lat: p[2], h: 60 } }); }); });
  finders.push(function (v, near, b, out) {              /* a street grid under the point in view */
    if (v.range > 0.0012) return; const n = 16384, x = Math.floor(mercX(((v.lon + 180) % 360 + 360) % 360 - 180) * n), y = Math.floor(mercY(clamp(v.lat, -85, 85)) * n), T = globe.labelsAt(14, x, y); if (!T || !T.grid || T.grid[1] < 0.68 || T.grid[2] < 26000) return;
    const lon = (x + 0.5) / n * 360 - 180, lat = mercLat((y + 0.5) / n), d = near(lon, lat); let nm = 'STREET GRID', bd = 1e9; T.place.forEach(function (q) { const k = near(q[0], q[1]); if (k < bd) { bd = k; nm = q[2]; } });
    out.push({ key: 'grid' + x + '/' + y, id: 'sudoku', d: d, venue: { name: nm, lon: lon, lat: lat, h: 0, ang: T.grid[0] } });
  });
  finders.push(function (v, near, b, out) {              /* an airport: the longest runway near the point in view */
    if (v.range > 0.006) return; const n = 2048, x = Math.floor(mercX(((v.lon + 180) % 360 + 360) % 360 - 180) * n), y = Math.floor(mercY(clamp(v.lat, -85, 85)) * n), T = globe.labelsAt(11, x, y); if (!T || !T.runways) return; let best = null;
    T.runways.forEach(function (r) { const d = K.enu(r[0], r[1], r[2], r[3]), len = Math.hypot(d[0], d[1]), mlon = (r[0] + r[2]) / 2, mlat = (r[1] + r[3]) / 2, far = near(mlon, mlat); if (len >= 1500 && far < 7000 && (!best || len > best.len)) best = { lon: mlon, lat: mlat, len: Math.min(len, 4200), brg: Math.atan2(d[0], d[1]) / DEG, far: far }; });
    if (!best) return; let nm = 'AIRPORT', bd = 9000; T.place.forEach(function (q) { if (q[3] !== 'airport') return; const k = near(q[0], q[1]); if (k < bd) { bd = k; nm = q[2]; } });
    out.push({ key: 'air' + best.lon.toFixed(3) + best.lat.toFixed(3), id: 'pilot', d: best.far - 800, venue: { name: nm, lon: best.lon, lat: best.lat, h: 0, len: best.len, brg: best.brg } });
  });
  finders.push(function (v, near, b, out) {              /* the places of the list whose games need nothing from the map */
    if (v.range > 0.004) return;
    places.forEach(function (p) { const g = games[p.g]; if (!g || !g.free) return; const d = near(p.lon, p.lat); if (d < 5000) out.push({ key: 'pl' + p.id, id: p.g, d: d - 300, venue: p.len ? { name: p.name, label: p.name, lon: p.lon, lat: p.lat, h: 0, pid: p.id, n: p.n, len: clamp(p.len, 1500, 4200), brg: p.brg } : { name: p.name, label: p.name, lon: p.lon, lat: p.lat, h: p.h || 30, pid: p.id, n: p.n, skin: p.skin, sym: p.sym } }); });
  });
  /* The list: places with a name, a ladder and a board of their own. A place the map finds near one of them (a landmark, a grid, a runway)
     takes the list's name for it; without a number of stages (n) a place has the number its name gives (arcStages). */
  const places = [
    { id: 'x-kr-seoul-city-hall', g: 'breaker', name: 'Seoul City Hall', lon: 126.9779, lat: 37.5663, range: 0.0005, aka: '서울시청 서울 시청 seoul korea' },
    { id: 'x-kr-national-museum-of-korea', g: 'invaders', name: 'National Museum of Korea, Seoul', lon: 126.9811, lat: 37.5239, range: 0.0005, aka: '국립중앙박물관 박물관 용산 서울 seoul korea' },
    { id: 'x-au-sydney-opera-house', g: 'invaders', name: 'Sydney Opera House', lon: 151.2150, lat: -33.8570, range: 0.0005, aka: '시드니 오페라하우스 sydney australia 호주' },
    { id: 'x-us-sphere', g: 'sphere', name: 'Sphere, Las Vegas', lon: SPHERE.lon, lat: SPHERE.lat, range: 0.0005, aka: '스피어 라스베이거스 라스베가스 las vegas usa 미국' },
    { id: 'x-kr-naro-space-center', g: 'duel', name: 'Naro Space Center', lon: PADS[0][1], lat: PADS[0][2], range: 0.0008, aka: '나로우주센터 나로호 고흥 goheung korea' },
    { id: 'x-us-kennedy-lc-39a', g: 'duel', name: 'Kennedy LC-39A', lon: PADS[1][1], lat: PADS[1][2], range: 0.0008, aka: '케네디 우주센터 케이프커내버럴 cape canaveral florida nasa usa 미국' },
    { id: 'x-kz-baikonur-cosmodrome', g: 'duel', name: 'Baikonur', lon: PADS[4][1], lat: PADS[4][2], range: 0.0008, aka: '바이코누르 우주기지 cosmodrome kazakhstan 카자흐스탄' },
    { id: 'x-us-midtown-manhattan-grid', g: 'sudoku', name: 'Manhattan, New York', lon: -73.9857, lat: 40.7549, range: 0.0006, aka: '맨해튼 뉴욕 new york usa 미국' },
    { id: 'x-es-eixample-barcelona', g: 'sudoku', name: 'Eixample, Barcelona', lon: 2.1620, lat: 41.3917, range: 0.0006, aka: '에이샴플라 바르셀로나 spain 스페인' },
    { id: 'x-kr-incheon-international-airp', g: 'pilot', name: 'Incheon Airport', lon: 126.4407, lat: 37.4602, range: 0.002, aka: '인천공항 인천국제공항 incheon korea' },
    { id: 'x-kr-gimpo-international-airpor', g: 'pilot', name: 'Gimpo Airport', lon: 126.7906, lat: 37.5583, range: 0.002, aka: '김포공항 김포국제공항 gimpo seoul korea' },
    { id: 'x-jp-haneda-airport', g: 'pilot', name: 'Haneda, Tokyo', lon: 139.7798, lat: 35.5494, range: 0.002, aka: '하네다 공항 도쿄 japan 일본' }
  ];
  const REACH = { paddle: 450, sphere: 600, duel: 2500, sudoku: 900, pilot: 4500 };
  function claim(c) {
    if (c.venue.pid) return; const ic = games[c.id].icon;
    for (let i = 0; i < places.length; i++) { const p = places[i]; if (!games[p.g] || games[p.g].icon !== ic) continue; const d = K.enu(p.lon, p.lat, c.venue.lon, c.venue.lat); if (Math.hypot(d[0], d[1]) > (REACH[ic] || 500)) continue; c.venue.pid = p.id; c.venue.n = p.n; c.venue.label = p.name; c.id = p.g; return; }
  }
  /* Where the list has a runway of its own (strip) or the landmark of a capital or of a sight as a game of its own (wall, orbit), what the map finds at the
     same spot would be the same thing twice: it is left out. */
  let own = null;
  function venues(g, v, near, b) {
    const out = []; finders.forEach(function (f) { f(v, near, b, out); }); out.forEach(claim);
    if (!own || own.n !== places.length) { own = places.filter(function (p) { return p.g === 'strip' || (/^[cs]-/.test(p.id) && (p.g === 'wall' || p.g === 'orbit')); }); own.n = places.length; }
    return out.filter(function (c) {
      if (c.venue.pid) return true; const ic = games[c.id].icon; if (ic !== 'pilot' && ic !== 'paddle') return true;
      return !own.some(function (p) { if ((ic === 'pilot') !== (p.g === 'strip')) return false; const d = K.enu(p.lon, p.lat, c.venue.lon, c.venue.lat); return Math.hypot(d[0], d[1]) < (ic === 'pilot' ? 4500 : 200); });
    });
  }
  /* Two of the games above also stand at a place of the list where the map has no wide landmark and no street grid to offer: the place itself
     is then the venue. A building of pixels stands in for the landmark, or the symbol the place names, and the board lies square to the north.
     They are games of their own in the list (orbit, wall, quad, quadx, strip), so that what the map finds nearby is not taken for them. */
  function paddleSpot(v) { if (v.clon == null) { v.clon = v.lon; v.clat = v.lat; v.axis = 0; v.len = 90; v.wid = 40; if (v.h == null) v.h = 24; } return v; }
  games.orbit = Object.assign({}, games.invaders, { free: true, icon: 'orbit', frame: function (v) { return paddleFrame(paddleSpot(v)); }, ready: function () { return true; },
    start: function (v, k, lv) { const st = paddleBase(paddleSpot(v), 'invaders'); games.invaders.stage(st, lv); return st; } });
  games.wall = Object.assign({}, games.breaker, { free: true, icon: 'wall', frame: function (v) { return paddleFrame(paddleSpot(v)); }, ready: function () { return true; },
    start: function (v, k, lv) { const st = paddleBase(paddleSpot(v), 'breaker'); games.breaker.stage(st, lv); return st; } });
  games.quad = Object.assign({}, games.sudoku, { free: true, icon: 'quad' });
  games.strip = Object.assign({}, games.pilot, { free: true, icon: 'strip' });   /* the flying game on a runway the list gives (its middle, its length and its bearing, taken from the map ahead of time) */
  games.quadx = Object.assign({}, games.sudoku, { free: true, icon: 'quadx', hard: true, title: 'HARD SUDOKU', how: 'CLICK A SQUARE. TYPE 1 TO 9. FEW DIGITS ARE GIVEN.' });   /* the hard board: the time bonus runs out half as fast, and there is a heart less */
  const more = typeof arcadeGames2 === 'function' ? arcadeGames2(K, A, games, places) : {};   /* the games that need nothing from the map (games2.js) */
  if (more.kit && typeof arcadeGames3 === 'function') Object.assign(more, arcadeGames3(K, A, games, places, more.kit));   /* the four that were asked for by name (games3.js) */
  if (more.kit && typeof arcadeGames4 === 'function') Object.assign(more, arcadeGames4(K, A, games, places, more.kit));   /* and the six for three campuses (games4.js) */
  return Object.assign(more, { games: games, venues: venues, places: places, claim: claim, sudokuBlanks: sudokuBlanks, finders: finders, duelLand: duelLand, duelAim: duelAim, sudokuMake: sudokuMake, sudokuCount: sudokuCount, pilotRings: pilotRings });
}
