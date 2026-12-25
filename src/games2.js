/* The games that need nothing from the map. Each stands at a place of the list, holds the camera over it and plays on a field of its own,
   drawn over the dimmed map. Nine kinds: SKY STACK, ARCH FLIGHT, STREET HOP, TOWER CLIMB, GREAT RALLY, METRO LINE, POWER GRID, FORMULA RUSH, RHYTHM ROW.
   A kind has skins, so that it can wear what suits its place (a city, a battery, a salmon run, a school's cheer).
   The interface is that of games.js: stage(state, lv) lays stage lv on a state; over, won and score speak of that one stage; focus says
   where the thing the player steers stands (under the field where two lines over it would hide what the player has to see). */
function arcadeGames2(K, A, games, places) {
  const DEG = Math.PI / 180;
  const rnd = function (a, b) { return a + Math.random() * (b - a); }, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  const stand = function (v) { return { lon: v.lon, lat: v.lat, range: 0.00032, tilt: 52, heading: 0 }; };   /* the camera: over the place, looking north */
  const tapped = function () { return K.hit('a') || K.ptr.tap; };
  const LOOTSEED = 0x51f15e, loot = function (kind, x, y, sc) { K.spr(ARC_LOOT[kind].spr, x, y, sc || K.u); };   /* what is to be picked up is laid out from chances of its own */
  function field(st, ratio) {                        /* the playing field: a box under the head lines, of a given width to height when one is asked for; under it there is room for the two lines about the climate */
    const u = K.u, top = K.top + 3 * u, bot = K.H - (K.coarse ? 150 : 54), h = Math.max(140, bot - top), w = Math.min(K.W - 16, ratio ? h * ratio : K.W - 16), hh = ratio ? Math.min(h, w / ratio) : h;
    st.fw = Math.round(w); st.fh = Math.round(hh); st.fx = Math.round((K.W - w) / 2); st.fy = Math.round(top + (h - hh) / 2);
  }
  function ground(st, fill, edge) { const u = K.u; K.dim(0.5); K.rect(st.fx - u, st.fy - u, st.fw + 2 * u, st.fh + 2 * u, edge || '#ffe7b5'); K.rect(st.fx, st.fy, st.fw, st.fh, fill || '#060b16'); }
  function clip(st) { const c = K.ctx; c.save(); c.beginPath(); c.rect(st.fx, st.fy, st.fw, st.fh); c.clip(); return c; }
  const ends = { over: function (st) { return st.dead || st.cleared; }, won: function (st) { return !!st.cleared; }, score: function (st) { return st.score; }, end: function () {} };
  const game = function (o) { return Object.assign({ free: true, frame: stand }, ends, o); };

  /* ================= SKY STACK: floor on floor; what hangs over the edge is cut away ================= */
  const STACK_SKIN = {
    tower: { a: '#cfd6e4', b: '#aab4c8', win: '#22304d', top: '#ff5d5d', sky: '#081226' },
    city: { a: '#e9c46a', b: '#8ecae6', c: '#f4a261', d: '#b5e48c', win: '#1b2a41', top: '#e63946', sky: '#0a1530' },
    cell: { a: '#2a9d8f', b: '#1f6f66', win: '#b5f44a', top: '#e9c46a', sky: '#07131c' }
  };
  function stackNext(st) { const top = st.floors[st.floors.length - 1], odd = st.floors.length % 2; st.cur = { w: top.w, x: odd ? top.w / 2 : 1 - top.w / 2, dir: odd ? 1 : -1, fall: -1 }; }
  games.stack = game({
    title: 'SKY STACK', how: 'DROP EACH FLOOR ON THE ONE BELOW.', icon: 'stack', pads: '',
    stage: function (st, lv) {                         /* more floors, a narrower and faster slab, and gusts in the upper half of the ladder */
      const w0 = 0.42 - 0.1 * lv.p;
      Object.assign(st, { lv: lv, t: 0, need: 6 + Math.round(8 * lv.p) + (lv.boss ? 2 : 0), w0: w0, floors: [{ x: 0.5, w: w0 }], lives: 3, score: 0, combo: 0, dead: false, cleared: false, bits: [], camY: 0, speed: 0.5 + 0.4 * lv.p, gust: lv.p > 0.5 ? 0.05 + 0.1 * lv.p : 0, armed: false, lootAt: {} });
      const lr = arcRand(lv.seed ^ LOOTSEED);          /* on some floors something waits: a floor dropped square on takes it, any other knocks it off */
      for (let i = Math.min(st.need - 1, arcLootN(lv, 2)), guard = 0; i > 0 && guard < 200; guard++) { const f = 2 + Math.floor(lr() * (st.need - 1)); if (st.lootAt[f] == null) { st.lootAt[f] = arcLoot(lv, lr()); i--; } }
      stackNext(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: STACK_SKIN[v.skin] || STACK_SKIN.tower }; field(st, 0.78); games.stack.stage(st, lv); return st; },
    resize: function (st) { field(st, 0.78); },
    update: function (st, dt) {
      st.t += dt; const c = st.cur, top = st.floors[st.floors.length - 1]; if (!K.keys.a && !K.ptr.down) st.armed = true;
      st.camY += (Math.max(0, st.floors.length - 6) - st.camY) * Math.min(1, dt * 4);
      for (let i = st.bits.length - 1; i >= 0; i--) { const b = st.bits[i]; b.vy += 30 * dt; b.y += b.vy * dt; if (b.y > 16) st.bits.splice(i, 1); }
      if (c.fall < 0) {
        c.x += c.dir * st.speed * (1 + st.gust * Math.sin(st.t * 3.1)) * dt;
        if (c.x > 1 - c.w / 2) { c.x = 1 - c.w / 2; c.dir = -1; } else if (c.x < c.w / 2) { c.x = c.w / 2; c.dir = 1; }
        if (st.armed && tapped()) { c.fall = 0; K.snd('whoosh', 1.8); }
        return;
      }
      c.fall += dt * 7; if (c.fall < 1) return;
      const l = Math.max(c.x - c.w / 2, top.x - top.w / 2), r = Math.min(c.x + c.w / 2, top.x + top.w / 2), ov = r - l, lvl = st.floors.length;
      if (ov <= 0.004) {                             /* it missed the tower altogether */
        st.lives--; st.combo = 0; st.bits.push({ x: c.x, w: c.w, y: 0, vy: 0, lvl: lvl }); K.snd('bad'); K.shake(8); if (st.lives <= 0) st.dead = true; else stackNext(st); return;
      }
      if (Math.abs(c.x - top.x) < 0.024 - 0.008 * st.lv.p) {     /* square on: nothing is cut, and every second in a row wins a little width back */
        st.combo++; st.floors.push({ x: top.x, w: Math.min(st.w0, top.w * (st.combo % 2 === 0 ? 1.12 : 1)) }); st.score += 30 + 20 * Math.min(st.combo, 8); K.snd('good', 1 + st.combo * 0.08);
        K.float(st.combo > 1 ? 'PERFECT x' + st.combo : 'PERFECT', st.fx + top.x * st.fw, st.fy + st.fh * 0.4, '#7dff9b');
        if (st.lootAt[lvl] != null) { arcTake(K, st, st.lootAt[lvl], st.fx + top.x * st.fw, st.fy + st.fh * 0.3); delete st.lootAt[lvl]; }
      } else {
        st.combo = 0; st.floors.push({ x: (l + r) / 2, w: ov }); st.score += 10 + Math.round(20 * ov / c.w); K.snd('thud');
        if (st.lootAt[lvl] != null) { delete st.lootAt[lvl]; K.float('KNOCKED OFF', st.fx + top.x * st.fw, st.fy + st.fh * 0.3, '#9fb6d4'); }
        st.bits.push({ x: c.x < top.x ? l - (c.w - ov) / 2 : r + (c.w - ov) / 2, w: c.w - ov, y: 0, vy: 0, lvl: lvl });
      }
      if (st.floors.length - 1 >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; } else stackNext(st);
    },
    draw: function (st) {
      const u = K.u, S = st.skin, fh = clamp(Math.round(st.fh / 13), 12, 34), y0 = st.fy + st.fh - 2 * u, X = function (x) { return st.fx + x * st.fw; }, Y = function (i) { return y0 - (i + 1 - st.camY) * fh; };
      ground(st, S.sky); const cx = clip(st);
      K.rect(st.fx, y0 + st.camY * fh, st.fw, 2 * u + 4, '#2b3a55');
      const slab = function (x, w, i, y) {
        const col = S.c ? [S.a, S.b, S.c, S.d][i % 4] : i % 2 ? S.b : S.a, px = X(x - w / 2), pw = Math.max(2, w * st.fw); K.rect(px, y, pw, fh - 1, col); K.rect(px, y, pw, Math.max(1, u - 1), 'rgba(255,255,255,0.35)');
        for (let wx = px + u * 2; wx < px + pw - u * 3; wx += u * 4) K.rect(wx, y + Math.round(fh * 0.35), u * 2, Math.max(2, Math.round(fh * 0.36)), S.win);
      };
      st.floors.forEach(function (f, i) { const y = Y(i); if (y < st.fy + st.fh && y > st.fy - fh) slab(f.x, f.w, i, y); });
      st.bits.forEach(function (b) { K.rect(X(b.x - b.w / 2), Y(b.lvl) + b.y * fh, Math.max(2, b.w * st.fw), fh - 1, 'rgba(200,210,230,0.5)'); });
      const c = st.cur, n = st.floors.length;
      if (c && !st.cleared && !st.dead && st.lootAt[n] != null) loot(st.lootAt[n], X(st.floors[n - 1].x), Y(n) + fh / 2, clamp(Math.floor(fh / 8), 1, u));   /* what waits where the next floor lands */
      if (c && !st.cleared && !st.dead) { const yy = Y(n) - (c.fall < 0 ? 1.6 : 1.6 * (1 - c.fall)) * fh; K.rect(X(c.x) - 1, st.fy, 2, Math.max(0, yy - st.fy), 'rgba(255,231,181,0.35)'); slab(c.x, c.w, n, yy); }
      if (st.cleared) { const t = st.floors[n - 1]; K.rect(X(t.x) - u, Y(n - 1) - fh, u * 2, fh, S.top); K.rect(X(t.x) - u * 3, Y(n - 1) - u * 2, u * 6, u * 2, S.top); }
      cx.restore();
      if (c && c.fall < 0 && st.t < 3 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP = DROP' : 'SPACE = DROP', K.W / 2, st.fy + st.fh * 0.5, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'FLOORS ' + (n - 1) + '/' + st.need);
    },
    focus: function (st) { return [st.fx + st.floors[st.floors.length - 1].x * st.fw, st.fy + st.fh + K.u + 4, 3]; }      /* under the tower */
  });

  /* ================= ARCH FLIGHT: a paper plane through one arch after another ================= */
  const PLANE = { rows: ['.........ww', '......wwwww', '...wwwwwww.', 'wwwwwwwww..', '...ggwwww..', '.....gww...', '......w....'], pal: { w: '#f4f1e6', g: '#b9c4d6' } };
  const ARCH_SKIN = { stone: ['#cbbf9f', '#8f8468', '#0a1226'], red: ['#c8553d', '#7d2f22', '#0d1020'], steel: ['#9fb6d4', '#5d7396', '#081226'] };
  function archGate(st, g) { return g.y + g.mv * Math.sin(st.t * 1.6 + g.ph); }
  games.arch = game({
    title: 'ARCH FLIGHT', how: 'TAP TO FLAP. FLY THROUGH EVERY ARCH.', icon: 'arch', pads: '',
    stage: function (st, lv) {                         /* more arches, lower openings, closer together and faster; in the upper half some of them move */
      const rand = arcRand(lv.seed), need = 6 + Math.round(12 * lv.p) + (lv.boss ? 3 : 0), gap = 0.38 - 0.13 * lv.p, dist = 0.66 - 0.14 * lv.p, gates = []; let y = 0.5;
      for (let i = 0; i < need; i++) {
        const mv = lv.p > 0.4 && rand() < 0.7 * lv.p ? (rand() < 0.5 ? 1 : -1) * (0.04 + 0.05 * lv.p) : 0, lo = 0.12 + gap / 2 + Math.abs(mv), hi = 0.88 - gap / 2 - Math.abs(mv);
        y = clamp(y + (rand() - 0.5) * (0.45 + 0.25 * lv.p), lo, hi); gates.push({ x: 1.25 + i * dist, y: y, g: gap, mv: mv, ph: rand() * 6.283, done: false });
      }
      const loots = [], used = {};                    /* things in the air between two arches, above or below the straight way from one to the next */
      for (let i = Math.min(need - 1, arcLootN(lv, 3)), guard = 0; i > 0 && guard < 200; guard++) {
        const gi = 1 + Math.floor(rand() * (need - 1)); if (used[gi]) continue; used[gi] = 1; i--;
        loots.push({ g: gi, dx: -dist * (0.4 + 0.2 * rand()), y: clamp((gates[gi - 1].y + gates[gi].y) / 2 + (rand() < 0.5 ? -1 : 1) * (0.1 + 0.08 * rand()), 0.1, 0.88), kind: arcLoot(lv, rand()) });
      }
      Object.assign(st, { lv: lv, t: 0, y: 0.5, vy: 0, gates: gates, loots: loots, sp: 0.3 + 0.2 * lv.p, lives: 3, score: 0, passed: 0, need: need, safe: 0, dead: false, cleared: false, going: false, armed: false });
    },
    start: function (v, k, lv) { const st = { v: v, skin: ARCH_SKIN[v.skin] || ARCH_SKIN.stone }; field(st, 1.5); games.arch.stage(st, lv); return st; },
    resize: function (st) { field(st, 1.5); },
    update: function (st, dt) {
      st.t += dt; st.safe = Math.max(0, st.safe - dt); if (!K.keys.a && !K.ptr.down) st.armed = true; const flap = st.armed && tapped(), PX = 0.22, PW = 0.085;
      if (!st.going) { st.y = 0.5 + 0.02 * Math.sin(st.t * 4); if (flap) { st.going = true; st.vy = -0.6; K.snd('step', 2.4); } return; }
      st.vy += 1.9 * dt; if (flap) { st.vy = -0.6; K.snd('step', 2.4); } st.y += st.vy * dt; if (st.y < 0.03) { st.y = 0.03; st.vy = 0; }
      let hit = st.y > 0.955;
      st.gates.forEach(function (g) {
        g.x -= st.sp * dt; if (g.done) return; const gy = archGate(st, g);
        if (g.x - PW / 2 < PX + 0.02 && g.x + PW / 2 > PX - 0.02) { if (Math.abs(st.y - gy) > g.g / 2 - 0.028) hit = true; }
        else if (g.x + PW / 2 <= PX - 0.02) { g.done = true; st.passed++; st.score += 40 + Math.round(30 * (1 - Math.min(1, Math.abs(st.y - gy) / (g.g / 2)))); K.snd('coin', 1 + st.passed * 0.03); }
      });
      for (let i = st.loots.length - 1; i >= 0; i--) {
        const l = st.loots[i], x = st.gates[l.g].x + l.dx; if (x < -0.1) { st.loots.splice(i, 1); continue; }
        if (Math.abs(x - PX) < 0.035 && Math.abs(l.y - st.y) < 0.065) { arcTake(K, st, l.kind, st.fx + PX * st.fw, st.fy + st.y * st.fh - 22); st.loots.splice(i, 1); }
      }
      if (hit && st.safe <= 0) {
        st.lives--; st.safe = 1.5; K.snd('boom', 1.4); K.shake(10); K.burst(st.fx + PX * st.fw, st.fy + st.y * st.fh, ['#f4f1e6', '#ffd84d'], 14, 200); if (st.lives <= 0) { st.dead = true; return; }
        const nx = st.gates.filter(function (g) { return !g.done; })[0]; st.y = nx ? archGate(st, nx) : 0.5; st.vy = -0.2;   /* back in the air, level with the next arch */
      }
      if (st.y > 0.955) { st.y = 0.955; st.vy = Math.min(st.vy, 0); }
      if (st.passed >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; }
    },
    draw: function (st) {
      const u = K.u, S = st.skin, X = function (x) { return st.fx + x * st.fw; }, Y = function (y) { return st.fy + y * st.fh; }, PW = 0.085 * st.fw, gy0 = Y(0.975);
      ground(st, S[2]); const c = clip(st);
      for (let i = 0; i < 16; i++) K.rect(st.fx + (((i * 97 - st.t * 9 * (1 + i % 3)) % st.fw) + st.fw) % st.fw, st.fy + (i * 53) % Math.round(st.fh * 0.7), u, u, 'rgba(255,255,255,0.3)');   /* far lights drift by */
      K.rect(st.fx, gy0, st.fw, st.fy + st.fh - gy0, S[1]);
      st.gates.forEach(function (g) {
        const x = X(g.x) - PW / 2; if (x > st.fx + st.fw || x + PW < st.fx) return; const gy = archGate(st, g), t = Y(gy - g.g / 2), b = Y(gy + g.g / 2);
        K.rect(x, st.fy, PW, t - st.fy, S[0]); K.rect(x - u, t - u * 3, PW + 2 * u, u * 3, S[1]); K.rect(x, b, PW, gy0 - b, S[0]); K.rect(x - u, b, PW + 2 * u, u * 3, S[1]);
        for (let yy = t - u * 9; yy > st.fy; yy -= u * 7) K.rect(x + PW / 2 - u, yy, u * 2, u * 3, S[1]); for (let yy = b + u * 6; yy < gy0 - u * 3; yy += u * 7) K.rect(x + PW / 2 - u, yy, u * 2, u * 3, S[1]);
      });
      st.loots.forEach(function (l) { const x = X(st.gates[l.g].x + l.dx); if (x > st.fx - 20 && x < st.fx + st.fw + 20) loot(l.kind, x, Y(l.y), u); });
      if (!(st.safe > 0 && Math.floor(st.t * 14) % 2)) { c.save(); c.translate(Math.round(X(0.22)), Math.round(Y(st.y))); c.rotate(clamp(st.vy * 0.9, -0.5, 0.9)); K.spr(PLANE, 0, 0, u); c.restore(); }
      c.restore();
      if (!st.going && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP TO FLY' : 'SPACE TO FLY', K.W / 2, Y(0.3), { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'ARCHES ' + st.passed + '/' + st.need);
    },
    focus: function (st) { return [st.fx + 0.22 * st.fw, st.fy + st.fh + K.u + 4]; }      /* under the plane, below the field */
  });

  /* ================= STREET HOP: across lane after lane of what comes from the side ================= */
  const HOP_SKIN = {
    crossing: { safe: '#2c3550', lane: '#161c2c', line: '#55607d', cars: ['#ff5d5d', '#ffd84d', '#4dd0ff', '#f4f1e6'], glass: '#0a1020', who: { rows: ['..yyy..', '..yyy..', '.ggggg.', 'g.ggg.g', '..ggg..', '..b.b..', '..b.b..'], pal: { y: '#ffd9a8', g: '#7dff9b', b: '#4d7cff' } } },
    salmon: { safe: '#1d4b3a', lane: '#0f3557', line: '#2f6e9c', cars: ['#8a5a2b', '#6b4423', '#9a6a3a', '#7a6f66'], glass: '#3b2a18', who: { rows: ['...p...', '..ppp..', '.pwpwp.', '.ppppp.', '..ppp..', '.pp.pp.', '.p...p.'], pal: { p: '#ff8fa3', w: '#0a1020' } } },
    frog: { safe: '#234a2c', lane: '#161c2c', line: '#4b566e', cars: ['#ff9f43', '#b98cff', '#4dd0ff', '#f4f1e6'], glass: '#0a1020', who: { rows: ['g.....g', 'gg.g.gg', '.ggggg.', '.gwgwg.', '.ggggg.', 'gg...gg', 'g.....g'], pal: { g: '#6be675', w: '#0a1020' } } },
    /* for the sights (sights.js). ice: floes drift across dark water, and a walker in an orange parka crosses between them. columns: the sea runs between rows of dark basalt, and a walker in green crosses between the waves */
    ice: { safe: '#3f6f8f', lane: '#0b2f4d', line: '#1c4f78', cars: ['#f4fbff', '#cfeaf7', '#a9d8ee', '#e3f3fb'], glass: '#7fb9d6', who: { rows: ['..ooo..', '.oyyyo.', '.ooooo.', 'ooooooo', '.ooooo.', '..k.k..', '..k.k..'], pal: { o: '#ff8a3d', y: '#ffd9a8', k: '#1c2233' } } },
    columns: { safe: '#3b4048', lane: '#0d3146', line: '#1f5a78', cars: ['#e8f7ff', '#bfe6f5', '#8fd0ea', '#d7f0fa'], glass: '#5fb2d0', who: { rows: ['..yyy..', '..yyy..', '.eeeee.', 'e.eee.e', '..eee..', '..n.n..', '..n.n..'], pal: { y: '#ffd9a8', e: '#2fbf71', n: '#8a5a2b' } } }
  };
  function hopCars(st, i, t) {                       /* where the things of a lane are at a time: [left edge, length], in squares */
    const L = st.lanes[i], out = []; for (let k = 0; k < L.cars.length; k++) { const c = L.cars[k]; let x = (c.x + L.dir * L.sp * t) % L.span; if (x < 0) x += L.span; out.push([x - c.len - 2, c.len, c.col]); } return out;
  }
  function hopHit(st, row, col, t) { if (row < 1 || row > st.L) return false; const cs = hopCars(st, row - 1, t); for (let k = 0; k < cs.length; k++) if (cs[k][0] < col + 0.8 && cs[k][0] + cs[k][1] > col + 0.2) return true; return false; }
  function hopGeom(st) { field(st, 0); st.cs = Math.floor(Math.min(st.fw / st.C, st.fh / (st.L + 2))); st.bx = Math.round(st.fx + (st.fw - st.C * st.cs) / 2); st.by = Math.round(st.fy + (st.fh - (st.L + 2) * st.cs) / 2); }
  function hopHome(st) { st.row = 0; st.top = 0; st.col = st.C >> 1; st.time = 0; }
  games.hop = game({
    title: 'STREET HOP', how: 'HOP ACROSS. MIND WHAT COMES FROM THE SIDE.', hows: { ice: 'HOP ACROSS. MIND THE ICE THAT DRIFTS BY.', columns: 'HOP ACROSS. MIND THE WAVES.' }, icon: 'hop', pads: 'lrud',
    stage: function (st, lv) {                         /* more lanes, faster and fuller, and more to bring across, the higher the stage */
      const rand = arcRand(lv.seed), L = 3 + Math.round(5 * lv.p) + (lv.boss ? 1 : 0), C = K.W < 700 ? 9 : 13, lanes = [];
      for (let i = 0; i < L; i++) {
        const sp = (1.0 + 1.7 * lv.p) * (0.7 + 0.6 * rand()), gap = Math.max(2.4, 4.6 - 2 * lv.p), cars = []; let x = rand() * 3;
        while (x < C + 5) { const len = 1 + Math.floor(rand() * (lv.p > 0.5 ? 3 : 2)); cars.push({ x: x, len: len, col: Math.floor(rand() * 4) }); x += len + gap + rand() * 3; }
        lanes.push({ dir: (i + (lv.seed & 1)) % 2 ? 1 : -1, sp: sp, cars: cars, span: x + 2 });
      }
      const loots = [];                               /* things lying on the lanes: stepping on a square takes what lies there */
      for (let i = arcLootN(lv, 2), guard = 0; i > 0 && guard < 200; guard++) { const row = 1 + Math.floor(rand() * L), col = Math.floor(rand() * C); if (loots.some(function (q) { return q.row === row && q.col === col; })) continue; loots.push({ row: row, col: col, kind: arcLoot(lv, rand()) }); i--; }
      Object.assign(st, { lv: lv, t: 0, C: C, L: L, lanes: lanes, loots: loots, lives: 3, score: 0, home: 0, need: 1 + (lv.p > 0.33 ? 1 : 0) + (lv.p > 0.66 ? 1 : 0), limit: 22 + L * 4, dead: false, cleared: false, safe: 0, hopT: 0 });
      hopHome(st); hopGeom(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: HOP_SKIN[v.skin] || HOP_SKIN.crossing }; games.hop.stage(st, lv); return st; },
    resize: function (st) { hopGeom(st); },
    update: function (st, dt) {
      st.t += dt; st.time += dt; st.safe = Math.max(0, st.safe - dt); st.hopT = Math.max(0, st.hopT - dt);
      let dc = 0, dr = 0; if (K.hit('up')) dr = 1; else if (K.hit('down')) dr = -1; else if (K.hit('left')) dc = -1; else if (K.hit('right')) dc = 1;
      else if (K.ptr.tap) { const dx = K.ptr.x - (st.bx + (st.col + 0.5) * st.cs), dy = K.ptr.y - (st.by + (st.L + 1.5 - st.row) * st.cs); if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1; else dr = dy < 0 ? 1 : -1; }   /* a tap beside the hopper sends it that way */
      if (dc || dr) { const nc = clamp(st.col + dc, 0, st.C - 1), nr = clamp(st.row + dr, 0, st.L + 1); if (nc !== st.col || nr !== st.row) { st.col = nc; st.row = nr; st.hopT = 0.1; K.snd('step', 1.6 + nr * 0.08); if (nr > st.top) { st.top = nr; st.score += 10; }
        for (let i = st.loots.length - 1; i >= 0; i--) if (st.loots[i].row === nr && st.loots[i].col === nc) { arcTake(K, st, st.loots[i].kind, st.bx + (nc + 0.5) * st.cs, st.by + (st.L + 1 - nr) * st.cs); st.loots.splice(i, 1); } } }
      if (st.row === st.L + 1) {                       /* across */
        st.home++; st.score += 100 + Math.round(Math.max(0, st.limit - st.time) * 3); K.snd('good'); K.burst(st.bx + (st.col + 0.5) * st.cs, st.by + st.cs / 2, ['#7dff9b', '#fff'], 14, 180);
        if (st.home >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; return; } hopHome(st);
      }
      if (st.safe <= 0 && (hopHit(st, st.row, st.col, st.t) || st.time > st.limit)) {
        st.lives--; K.snd('boom', 1.5); K.shake(10); K.burst(st.bx + (st.col + 0.5) * st.cs, st.by + (st.L + 1.5 - st.row) * st.cs, ['#ff6b6b', '#fff'], 16, 220); if (st.lives <= 0) { st.dead = true; return; } hopHome(st); st.safe = 1;
      }
    },
    draw: function (st) {
      const u = K.u, S = st.skin, cs = st.cs, C = st.C, L = st.L, bx = st.bx, by = st.by, RY = function (r) { return by + (L + 1 - r) * cs; };
      K.dim(0.55); K.rect(bx - u, by - u, C * cs + 2 * u, (L + 2) * cs + 2 * u, '#ffe7b5'); K.rect(bx, by, C * cs, (L + 2) * cs, S.lane); K.rect(bx, RY(0), C * cs, cs, S.safe); K.rect(bx, RY(L + 1), C * cs, cs, S.safe);
      for (let i = 0; i < C; i += 2) K.rect(bx + i * cs + cs * 0.3, RY(L + 1) + cs * 0.4, cs * 0.4, Math.max(2, cs * 0.14), '#7dff9b');
      const c = K.ctx; c.save(); c.beginPath(); c.rect(bx, by, C * cs, (L + 2) * cs); c.clip();
      st.loots.forEach(function (q) { loot(q.kind, bx + (q.col + 0.5) * cs, RY(q.row) + cs / 2, Math.max(1, Math.floor(cs / 10))); });
      for (let i = 0; i < L; i++) {
        const y = RY(i + 1), dir = st.lanes[i].dir; if (i) for (let x = 0; x < C; x++) K.rect(bx + x * cs + cs * 0.25, y + cs - 1, cs * 0.5, 2, S.line);
        hopCars(st, i, st.t).forEach(function (k) { const x = bx + k[0] * cs, w = k[1] * cs; if (x > bx + C * cs || x + w < bx) return; K.rect(x + 2, y + cs * 0.16, w - 4, cs * 0.68, S.cars[k[2]]); K.rect(dir > 0 ? x + w - cs * 0.32 : x + cs * 0.12, y + cs * 0.26, cs * 0.2, cs * 0.48, S.glass); K.rect(x + 2, y + cs * 0.16, w - 4, Math.max(1, u - 1), 'rgba(255,255,255,0.4)'); });
      }
      c.restore();
      if (!(st.safe > 0 && Math.floor(st.t * 14) % 2)) K.spr(S.who, bx + (st.col + 0.5) * cs, RY(st.row) + cs / 2 - (st.hopT > 0 ? cs * 0.18 : 0), Math.max(1, Math.floor(cs / 9)));
      const left = clamp(1 - st.time / st.limit, 0, 1); K.rect(bx, by - u * 4, C * cs, u * 2, '#0a1020'); K.rect(bx, by - u * 4, C * cs * left, u * 2, left < 0.25 ? '#ff6b6b' : '#7dff9b');
      K.hud(st.score, st.lives, 'ACROSS ' + st.home + '/' + st.need);
    },
    focus: function (st) { return [st.bx + (st.col + 0.5) * st.cs, st.by + (st.L + 2) * st.cs + K.u + 4, 6]; }      /* below the field, under the hopper's column */
  });

  /* ================= TOWER CLIMB: up the face of a landmark, square by square, past closed shutters, while things come down it and the water comes up ================= */
  const CLIMB_SKIN = {
    tower: { wall: '#27324c', rib: '#35446a', win: '#141c33', lit: '#ffd84d', shut: '#3d4d74', top: '#ff5d5d' },
    stairs: { wall: '#3f3a31', rib: '#5d5547', win: '#2a261f', lit: '#e9c46a', shut: '#6b6252', top: '#7dff9b' },
    dome: { wall: '#1c444b', rib: '#2c6670', win: '#102c35', lit: '#7dfff2', shut: '#33737e', top: '#ffd84d' }
  };
  const CLIMBER = { rows: ['..yyy..', 'r.yyy.r', 'rrbbbrr', '..bbb..', '..bbb..', '.b...b.', 'kk...kk'], pal: { y: '#ffd9a8', r: '#ff5d5d', b: '#4d7cff', k: '#1c2233' } };
  const POT = { rows: ['.g.g.g.', '..ggg..', 'ppppppp', '.ppppp.', '.ppppp.', '..ppp..'], pal: { g: '#6be675', p: '#c8553d' } };
  function climbGeom(st) { field(st, 0.62); st.cs = Math.floor(Math.min(st.fw / st.C, st.fh / st.V)); st.bx = Math.round(st.fx + (st.fw - st.C * st.cs) / 2); st.by = Math.round(st.fy + (st.fh - st.V * st.cs) / 2); }
  function climbOpen(st, col, row) { return col >= 0 && col < st.C && row >= 0 && (row >= st.H || row === 0 || (st.open[row] >> col & 1) === 1); }   /* the ground and the top are open all along; in between, the squares the stage left open */
  function climbStep(st, dc, dr) {                   /* one square sideways, up or down, when that square is open; what lies on it is taken */
    const nc = st.col + dc, nr = Math.min(st.H, st.row + dr); if (!climbOpen(st, nc, nr) || nr < 0 || (nc === st.col && nr === st.row)) { if (dc || dr) K.snd('tick', 0.6); return false; }
    st.col = nc; st.row = nr; st.stepT = 0.09; K.snd('step', 1.4 + (nr % 12) * 0.05); if (nr > st.top) { st.top = nr; st.score += 10; }
    for (let i = st.loots.length - 1; i >= 0; i--) if (st.loots[i].row === nr && st.loots[i].col === nc) { arcTake(K, st, st.loots[i].kind, st.bx + (nc + 0.5) * st.cs, st.by + (st.V - 1 - (nr - st.cam)) * st.cs); st.loots.splice(i, 1); }
    return true;
  }
  games.climb = game({
    title: 'TOWER CLIMB', how: 'CLIMB TO THE TOP AHEAD OF THE WATER. STEP ASIDE FROM WHAT FALLS.', icon: 'climb', pads: 'lrud',
    stage: function (st, lv) {                         /* a taller face with fewer open squares, more things falling faster, and water that rises sooner, the higher the stage */
      const rand = arcRand(lv.seed), C = 5, H = 16 + Math.round(26 * lv.p) + (lv.boss ? 4 : 0), loots = [], open = [31], free = 0.75 - 0.5 * lv.p; let c0 = 2;
      for (let r = 1; r < H; r++) {                      /* a way up is always left: it goes up one column, and now and then a step or two aside on a floor */
        let c1 = c0; if (rand() < 0.35 + 0.35 * lv.p) c1 = clamp(c0 + (rand() < 0.5 ? -1 : 1) * (rand() < 0.3 * lv.p ? 2 : 1), 0, C - 1);
        let m = 0; for (let i = 0; i < C; i++) if ((i >= Math.min(c0, c1) && i <= Math.max(c0, c1)) || rand() < free) m |= 1 << i; open.push(m); c0 = c1;
      }
      for (let i = arcLootN(lv, 3), guard = 0; i > 0 && guard < 400; guard++) { const row = 3 + Math.floor(rand() * (H - 4)), col = Math.floor(rand() * C); if (!(open[row] >> col & 1) || loots.some(function (q) { return q.row === row && q.col === col; })) continue; loots.push({ row: row, col: col, kind: arcLoot(lv, rand()) }); i--; }
      Object.assign(st, { lv: lv, t: 0, time: 0, C: C, H: H, V: 11, open: open, row: 0, col: 2, top: 0, cam: 0, pots: [], next: 1.4, rate: 0.5 + 1.1 * lv.p, fall: 2.6 + 2.4 * lv.p, sea: -3.5, rise: 0.5 + 0.6 * lv.p + (lv.boss ? 0.08 : 0), loots: loots, lives: 3, score: 0, dead: false, cleared: false, safe: 0, stepT: 0, held: 0, limit: 14 + H * 1.1 });
      climbGeom(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: CLIMB_SKIN[v.skin] || CLIMB_SKIN.tower }; games.climb.stage(st, lv); return st; },
    resize: function (st) { climbGeom(st); },
    update: function (st, dt) {
      st.t += dt; st.time += dt; st.safe = Math.max(0, st.safe - dt); st.stepT = Math.max(0, st.stepT - dt); st.held = K.keys.up ? st.held + dt : 0;
      if (K.hit('left')) climbStep(st, -1, 0); else if (K.hit('right')) climbStep(st, 1, 0); else if (K.hit('down')) climbStep(st, 0, -1); else if (K.hit('up') || K.hit('a') || (st.held > 0.28 && st.stepT <= 0)) climbStep(st, 0, 1);
      else if (K.ptr.tap) {                              /* a tap beside the climber steps aside, one below steps down, anywhere else climbs */
        const dx = K.ptr.x - (st.bx + (st.col + 0.5) * st.cs), dy = K.ptr.y - (st.by + (st.V - 0.5 - (st.row - st.cam)) * st.cs);
        if (Math.abs(dx) > st.cs * 0.6 && Math.abs(dx) > Math.abs(dy) * 0.8) climbStep(st, dx > 0 ? 1 : -1, 0); else if (dy > st.cs * 0.8) climbStep(st, 0, -1); else climbStep(st, 0, 1);
      }
      if (st.row >= st.H) { st.cleared = true; st.score += 200 + st.lives * 100 + Math.round(Math.max(0, st.limit - st.time) * 6); K.snd('good'); K.burst(st.bx + (st.col + 0.5) * st.cs, st.by + st.cs, ['#7dff9b', '#fff', '#ffd84d'], 18, 200); return; }
      st.cam += (Math.max(0, Math.min(st.H - st.V + 2, st.row - 3)) - st.cam) * Math.min(1, dt * 8);
      if (st.time > 1.5) st.sea += st.rise * dt;         /* the water comes up from below, steadily; it must not reach the climber */
      const hurt = function (c1, c2) { st.lives--; st.safe = 1.4; K.snd('boom', 1.5); K.shake(10); K.burst(st.bx + (st.col + 0.5) * st.cs, st.by + (st.V - 0.5 - (st.row - st.cam)) * st.cs, [c1, c2], 16, 220); if (st.lives <= 0) st.dead = true; };
      if (st.sea > st.row - 0.15 && st.safe <= 0) { hurt('#4dd0ff', '#fff'); if (st.dead) return; st.sea = st.row - 5; }   /* caught: a life is gone and the water falls back five floors */
      st.next -= dt; if (st.next <= 0) { st.pots.push({ col: Math.floor(Math.random() * st.C), y: st.cam + st.V + 0.5 }); st.next = (0.7 + Math.random() * 0.6) / st.rate; }
      for (let i = st.pots.length - 1; i >= 0; i--) {
        const q = st.pots[i]; q.y -= st.fall * dt;
        if (st.safe <= 0 && q.col === st.col && Math.abs(q.y - st.row) < 0.6) { st.pots.splice(i, 1); hurt('#ff6b6b', '#fff'); if (st.dead) return; }
        else if (q.y < Math.max(st.cam - 1.5, st.sea - 0.5)) st.pots.splice(i, 1);
      }
    },
    draw: function (st) {
      const u = K.u, S = st.skin, cs = st.cs, C = st.C, V = st.V, bx = st.bx, by = st.by, RY = function (r) { return by + (V - 1 - (r - st.cam)) * cs; }, g = Math.max(1, Math.round(cs * 0.06));
      K.dim(0.55); K.rect(bx - u, by - u, C * cs + 2 * u, V * cs + 2 * u, '#ffe7b5'); K.rect(bx, by, C * cs, V * cs, S.wall);
      const c = K.ctx; c.save(); c.beginPath(); c.rect(bx, by, C * cs, V * cs); c.clip();
      for (let r = Math.floor(st.cam) - 1; r <= st.cam + V + 1; r++) {
        if (r < 0) continue; const y = RY(r);
        if (r >= st.H) { K.rect(bx, y, C * cs, cs, S.top); if (r === st.H) K.text('TOP', bx + C * cs / 2, y + cs / 2 - 3.5 * u, { a: 'c', s: u, c: '#0a1020', sh: null }); continue; }
        K.rect(bx, y + cs - Math.max(1, u - 1), C * cs, Math.max(1, u - 1), S.rib);
        for (let i = 0; i < C; i++) {
          if (climbOpen(st, i, r)) K.rect(bx + i * cs + cs * 0.24, y + cs * 0.2, cs * 0.52, cs * 0.5, arcCrc(r + ':' + i + ':' + st.lv.seed) % 5 === 0 ? S.lit : S.win);
          else { K.rect(bx + i * cs + g, y + g, cs - 2 * g, cs - 2 * g - Math.max(1, u - 1), S.shut); K.rect(bx + i * cs + g, y + cs * 0.3, cs - 2 * g, Math.max(1, u - 1), S.wall); K.rect(bx + i * cs + g, y + cs * 0.58, cs - 2 * g, Math.max(1, u - 1), S.wall); }   /* a closed shutter: no way through */
        }
      }
      st.loots.forEach(function (q) { loot(q.kind, bx + (q.col + 0.5) * cs, RY(q.row) + cs / 2, Math.max(1, Math.floor(cs / 10))); });
      st.pots.forEach(function (q) { K.spr(POT, bx + (q.col + 0.5) * cs, RY(q.y) + cs / 2, Math.max(1, Math.floor(cs / 9))); });
      if (!(st.safe > 0 && Math.floor(st.t * 14) % 2)) K.spr(CLIMBER, bx + (st.col + 0.5) * cs, RY(st.row) + cs / 2 - (st.stepT > 0 ? cs * 0.14 : 0), Math.max(1, Math.floor(cs / 9)));
      const wy = RY(st.sea) + cs; if (wy < by + V * cs) { K.rect(bx, wy, C * cs, by + V * cs - wy, 'rgba(46,140,220,0.62)'); for (let x = 0; x < C * cs; x += 4 * u) K.rect(bx + x + (Math.floor(st.t * 3) % 2 ? 2 * u : 0), wy - u, 2 * u, u, '#bfe6ff'); }   /* the water, with a line of foam on it */
      c.restore();
      const up = clamp(st.row / st.H, 0, 1), wet = clamp((st.sea + 1) / st.H, 0, 1); K.rect(bx + C * cs + 2 * u, by, 2 * u, V * cs, '#0a1020'); K.rect(bx + C * cs + 2 * u, by + V * cs * (1 - wet), 2 * u, V * cs * wet, '#2e8cdc'); K.rect(bx + C * cs + 2 * u, by + V * cs * (1 - up) - u, 2 * u, 2 * u, '#7dff9b');   /* how far up the face the climber is, and the water */
      if (st.time > 1.5 && st.time < 4 && st.row < 2 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP ABOVE: CLIMB. TAP BESIDE: STEP' : 'UP  LEFT  RIGHT', K.W / 2, by + V * cs * 0.62, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, st.lives, 'FLOOR ' + st.row + '/' + st.H);
    },
    focus: function (st) { return [st.bx + (st.col + 0.5) * st.cs, st.by + st.V * st.cs + K.u + 4, 6]; }      /* below the field, under the climber's column */
  });

  /* ================= GREAT RALLY: first to three points over the net ================= */
  const RALLY_SKIN = { court: ['#0f3d2e', '#f4f1e6', '#4dd0ff', '#ff5d5d'], blue: ['#0e2a4f', '#f4f1e6', '#4d9bff', '#e0485f'], crimson: ['#3a0f17', '#f4f1e6', '#e0485f', '#4d9bff'] };
  games.rally = game({
    title: 'GREAT RALLY', how: 'KEEP THE BALL IN PLAY. FIRST TO THREE POINTS.', icon: 'rally', pads: 'lr',
    stage: function (st, lv) {                         /* the rival gets faster, surer and wider, the ball quicker, and the player's own bat shorter */
      const lr = arcRand(lv.seed ^ LOOTSEED), loots = [];      /* things that hang over the rival's half: a ball the player has struck takes what it flies through */
      for (let i = Math.min(3, arcLootN(lv, 1)); i > 0; i--) loots.push({ x: 0.14 + 0.72 * lr(), y: (0.16 + 0.24 * lr()) * (st.H || 1.4), kind: arcLoot(lv, lr()) });
      Object.assign(st, { lv: lv, loots: loots, t: 0, me: 0, foe: 0, to: 3, px: 0.5, qx: 0.5, pw: 0.24 - 0.08 * lv.p, qw: 0.16 + 0.04 * lv.p + (lv.boss ? 0.02 : 0), qsp: 0.4 + 0.36 * lv.p, qerr: 0.19 - 0.15 * lv.p, sp0: 0.8 + 0.45 * lv.p, see: 0.5 + 0.1 * lv.p, ball: null, wait: 1, toMe: true, rally: 0, score: 0, off: 0, dead: false, cleared: false });
    },
    start: function (v, k, lv) { const st = { v: v, skin: RALLY_SKIN[v.skin] || RALLY_SKIN.court }; field(st, 0.7); st.H = st.fh / st.fw; games.rally.stage(st, lv); return st; },
    resize: function (st) { field(st, 0.7); st.H = st.fh / st.fw; },
    update: function (st, dt) {
      st.t += dt; const H = st.H, r = 0.014, py = H - 0.07, qy = 0.07, span = 1 - 2 * r;
      if (K.keys.left) st.px -= 1.35 * dt; if (K.keys.right) st.px += 1.35 * dt;
      if (K.ptr.moved || (K.ptr.down && K.coarse)) st.px += ((K.ptr.x - st.fx) / st.fw - st.px) * Math.min(1, dt * 22);
      st.px = clamp(st.px, st.pw / 2, 1 - st.pw / 2);
      if (!st.ball) {
        st.wait -= dt; st.qx += clamp(0.5 - st.qx, -st.qsp * dt, st.qsp * dt);
        if (st.wait <= 0) { const a = rnd(-0.5, 0.5); st.ball = { x: 0.5, y: H / 2, vx: Math.sin(a) * st.sp0, vy: (st.toMe ? 1 : -1) * Math.cos(a) * st.sp0, sp: st.sp0 }; st.rally = 0; st.off = rnd(-1, 1) * st.qerr; K.snd('shot'); }
        return;
      }
      const b = st.ball; let want = 0.5;                /* the rival starts for the ball once it has crossed the net (sooner, higher on the ladder) and goes where it thinks it will come, as fast as it can at this stage */
      if (b.vy < 0 && b.y < H * st.see) { let x = (((b.x + b.vx * (b.y - qy) / -b.vy - r) % (2 * span)) + 2 * span) % (2 * span); want = r + (x > span ? 2 * span - x : x) + st.off; }
      st.qx = clamp(st.qx + clamp(want - st.qx, -st.qsp * dt, st.qsp * dt), st.qw / 2, 1 - st.qw / 2);
      for (let s = 0; s < 3; s++) {
        b.x += b.vx * dt / 3; b.y += b.vy * dt / 3;
        if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); K.snd('wall'); } else if (b.x > 1 - r) { b.x = 1 - r; b.vx = -Math.abs(b.vx); K.snd('wall'); }
        if (b.vy < 0 && st.rally > 0) for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (Math.hypot(b.x - l.x, b.y - l.y) < 0.045) { arcTake(K, st, l.kind, st.fx + l.x * st.fw, st.fy + l.y * st.fw - 18); st.loots.splice(i, 1); } }
        if (b.vy > 0 && b.y + r >= py && b.y - r <= py + 0.03 && Math.abs(b.x - st.px) <= st.pw / 2 + r) {
          const a = clamp((b.x - st.px) / (st.pw / 2), -1, 1) * 55 * DEG; b.sp = Math.min(st.sp0 * 1.8, b.sp * 1.09); b.vx = Math.sin(a) * b.sp; b.vy = -Math.cos(a) * b.sp; b.y = py - r; st.rally++; st.score += 5; st.off = rnd(-1, 1) * st.qerr; K.snd('bounce');
        } else if (b.vy < 0 && b.y - r <= qy && b.y + r >= qy - 0.03 && Math.abs(b.x - st.qx) <= st.qw / 2 + r) {
          const a = clamp((b.x - st.qx) / (st.qw / 2), -1, 1) * 50 * DEG; b.vx = Math.sin(a) * b.sp; b.vy = Math.cos(a) * b.sp; b.y = qy + r; K.snd('bounce', 0.8);
        }
      }
      if (b.y > H + 0.06) { st.foe++; st.ball = null; st.wait = 0.9; st.toMe = true; K.snd('bad'); K.shake(6); if (st.foe >= st.to) st.dead = true; }
      else if (b.y < -0.06) { st.me++; st.score += 100 + Math.min(st.rally, 20) * 5; st.ball = null; st.wait = 0.9; st.toMe = false; K.snd('good'); if (st.me >= st.to) { st.cleared = true; st.score += 200 + (st.to - st.foe) * 100; } }
    },
    draw: function (st) {
      const u = K.u, S = st.skin, w = st.fw, X = function (x) { return st.fx + x * w; }, Y = function (y) { return st.fy + y * w; }, H = st.H;
      ground(st, S[0]); K.frame(st.fx + u * 2, st.fy + u * 2, st.fw - u * 4, st.fh - u * 4, 'rgba(244,241,230,0.5)', u);
      for (let x = st.fx + u * 3; x < st.fx + st.fw - u * 4; x += u * 4) K.rect(x, Y(H / 2) - u / 2, u * 2, u, S[1]);
      K.text(String(st.foe), K.W / 2, Y(H * 0.25) - 3.5 * (u + 5), { a: 'c', s: u + 5, c: 'rgba(244,241,230,0.22)', sh: null }); K.text(String(st.me), K.W / 2, Y(H * 0.75) - 3.5 * (u + 5), { a: 'c', s: u + 5, c: 'rgba(244,241,230,0.22)', sh: null });
      K.rect(X(st.qx - st.qw / 2), Y(0.07) - u * 3, st.qw * w, u * 3, S[3]); K.rect(X(st.px - st.pw / 2), Y(H - 0.07), st.pw * w, u * 3, S[2]);
      st.loots.forEach(function (l) { loot(l.kind, X(l.x), Y(l.y), u); });
      if (st.ball) { const r = Math.max(u * 1.5, 0.014 * w); K.rect(X(st.ball.x) - r, Y(st.ball.y) - r, r * 2, r * 2, '#fff'); K.rect(X(st.ball.x - st.ball.vx * 0.03) - r * 0.6, Y(st.ball.y - st.ball.vy * 0.03) - r * 0.6, r * 1.2, r * 1.2, 'rgba(255,255,255,0.35)'); }
      else if (!st.dead && !st.cleared && Math.floor(st.t * 4) % 2) K.text(st.toMe ? 'READY' : 'YOUR POINT', K.W / 2, Y(H / 2) - u * 12, { a: 'c', s: u, c: '#ffd76a' });
      K.hud(st.score, null, 'POINTS ' + st.me + '-' + st.foe + '  FIRST TO ' + st.to);
    },
    focus: function (st) { return [st.fx + st.px * st.fw, st.fy + (st.H - 0.07) * st.fw + K.u * 3 + 4, 14]; }      /* under the player's bat */
  });

  /* ================= METRO LINE: a train that grows with every rider it picks up ================= */
  const METRO_SKIN = { metro: ['#0b1220', '#ffd84d', '#4dd0ff', '#f4f1e6', '#39465f'], ring: ['#090c1a', '#ffd84d', '#ff4fd8', '#7dfff2', '#2a2f55'], snake: ['#0c1a12', '#ffd84d', '#6be675', '#ff5d5d', '#2c4a35'],
    boat: ['#0b2a45', '#ffd84d', '#f4f1e6', '#ff9f43', '#3e6a86'], cable: ['#12243a', '#ffd84d', '#ff5d5d', '#f4f1e6', '#3a4a63'] };   /* ground, head, body, rider, block. boat: a white boat on dark water picks up riders in orange vests, between shoals; cable: a red car against the evening sky, between rocks (both for the sights) */
  function metroFree(st, c, r) { return c >= 0 && r >= 0 && c < st.C && r < st.R && !st.blocks[c + ',' + r]; }
  function metroFood(st) {                           /* a rider waits on a free square that has more than one way out */
    for (let n = 0; n < 600; n++) {
      const c = Math.floor(Math.random() * st.C), r = Math.floor(Math.random() * st.R); if (!metroFree(st, c, r) || (st.bonus && st.bonus.c === c && st.bonus.r === r) || st.body.some(function (b) { return b[0] === c && b[1] === r; })) continue;
      if (metroFree(st, c + 1, r) + metroFree(st, c - 1, r) + metroFree(st, c, r + 1) + metroFree(st, c, r - 1) >= 2) { st.food = [c, r]; return; }
    }
    st.food = null;
  }
  function metroBonus(st) {                          /* something to pick up waits on a free square for a few seconds; it does not count as a rider and does not lengthen the train */
    for (let n = 0; n < 300; n++) {
      const c = Math.floor(Math.random() * st.C), r = Math.floor(Math.random() * st.R); if (!metroFree(st, c, r) || (st.food && st.food[0] === c && st.food[1] === r) || st.body.some(function (b) { return b[0] === c && b[1] === r; })) continue;
      st.bonus = { c: c, r: r, kind: arcLoot(st.lv, Math.random()), t: 7, t0: 7 }; return;
    }
    st.lootT = 2;
  }
  function metroReset(st) { const cx = st.C >> 1, cy = st.R >> 1; st.body = [[cx, cy], [cx - 1, cy], [cx - 2, cy]]; st.dir = [1, 0]; st.q = []; st.step = -0.8; }
  function metroGeom(st) { field(st, 0); st.cs = Math.floor(Math.min(st.fw / st.C, st.fh / st.R)); st.bx = Math.round(st.fx + (st.fw - st.C * st.cs) / 2); st.by = Math.round(st.fy + (st.fh - st.R * st.cs) / 2); }
  games.metro = game({
    title: 'METRO LINE', how: 'STEER THE TRAIN. PICK UP EVERY RIDER.', hows: { boat: 'STEER THE BOAT. PICK UP EVERY RIDER.', cable: 'STEER THE CABLE CAR. PICK UP EVERY RIDER.' }, icon: 'metro', pads: 'lrud',
    stage: function (st, lv) {                         /* more riders to fetch, a faster train, and more blocks in the way */
      const rand = arcRand(lv.seed), nar = K.W < 700, C = nar ? 13 : 21, R = nar ? 17 : 13, blocks = {}, nb = Math.round(12 * lv.p) + (lv.boss ? 4 : 0);
      for (let i = 0; i < nb; i++) { const c = 1 + Math.floor(rand() * (C - 2)), r = 1 + Math.floor(rand() * (R - 2)); if (Math.abs(r - (R >> 1)) > 1) blocks[c + ',' + r] = 1; }
      Object.assign(st, { lv: lv, t: 0, C: C, R: R, blocks: blocks, need: 5 + Math.round(10 * lv.p) + (lv.boss ? 3 : 0), got: 0, per: 1 / (5 + 6 * lv.p), lives: 3, score: 0, dead: false, cleared: false, safe: 0, bonus: null, lootLeft: arcLootN(lv, 2), lootT: 3 });
      metroReset(st); metroFood(st); metroGeom(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: METRO_SKIN[v.skin] || METRO_SKIN.metro }; games.metro.stage(st, lv); return st; },
    resize: function (st) { metroGeom(st); },
    update: function (st, dt) {
      st.t += dt; st.safe = Math.max(0, st.safe - dt); const last = st.q.length ? st.q[st.q.length - 1] : st.dir; let d = null;
      if (st.bonus) { st.bonus.t -= dt; if (st.bonus.t <= 0) { st.bonus = null; st.lootT = 4; } } else if (st.lootLeft > 0 && (st.lootT -= dt) <= 0) metroBonus(st);
      if (K.hit('left')) d = [-1, 0]; else if (K.hit('right')) d = [1, 0]; else if (K.hit('up')) d = [0, -1]; else if (K.hit('down')) d = [0, 1];
      else if (K.ptr.tap) { const h = st.body[0], dx = K.ptr.x - (st.bx + (h[0] + 0.5) * st.cs), dy = K.ptr.y - (st.by + (h[1] + 0.5) * st.cs); d = Math.abs(dx) > Math.abs(dy) ? [dx > 0 ? 1 : -1, 0] : [0, dy > 0 ? 1 : -1]; }   /* a tap beside the head turns it that way */
      if (d && st.q.length < 2 && d[0] !== -last[0] && d[1] !== -last[1]) st.q.push(d);
      st.step += dt; if (st.step < st.per) return; st.step -= st.per; if (st.q.length) st.dir = st.q.shift();
      const h = st.body[0], nx = h[0] + st.dir[0], ny = h[1] + st.dir[1], eat = !!st.food && nx === st.food[0] && ny === st.food[1];
      if (!metroFree(st, nx, ny) || st.body.some(function (b, i) { return b[0] === nx && b[1] === ny && (eat || i < st.body.length - 1); })) {
        st.lives--; K.snd('boom', 1.3); K.shake(10); if (st.lives <= 0) { st.dead = true; return; } metroReset(st); st.safe = 1; if (!st.food || st.body.some(function (b) { return b[0] === st.food[0] && b[1] === st.food[1]; })) metroFood(st); return;
      }
      st.body.unshift([nx, ny]);
      if (st.bonus && st.bonus.c === nx && st.bonus.r === ny) { arcTake(K, st, st.bonus.kind, st.bx + (nx + 0.5) * st.cs, st.by + ny * st.cs); st.bonus = null; st.lootLeft--; st.lootT = 4; }
      if (eat) { st.got++; st.score += 30 + 2 * st.body.length; K.snd('coin', 1 + st.got * 0.04); if (st.got >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; return; } metroFood(st); } else st.body.pop();
    },
    draw: function (st) {
      const u = K.u, S = st.skin, cs = st.cs, bx = st.bx, by = st.by, g = Math.max(1, Math.round(cs * 0.08));
      K.dim(0.55); K.rect(bx - u, by - u, st.C * cs + 2 * u, st.R * cs + 2 * u, '#ffe7b5'); K.rect(bx, by, st.C * cs, st.R * cs, S[0]);
      for (let r = 0; r < st.R; r++) for (let c = 0; c < st.C; c++) { if (st.blocks[c + ',' + r]) { K.rect(bx + c * cs + g, by + r * cs + g, cs - 2 * g, cs - 2 * g, S[4]); K.rect(bx + c * cs + cs * 0.3, by + r * cs + cs * 0.3, cs * 0.16, cs * 0.16, S[0]); K.rect(bx + c * cs + cs * 0.56, by + r * cs + cs * 0.56, cs * 0.16, cs * 0.16, S[0]); } else K.rect(bx + c * cs + cs / 2, by + r * cs + cs / 2, 1, 1, 'rgba(255,255,255,0.14)'); }
      if (st.bonus) { const q = st.bonus; loot(q.kind, bx + (q.c + 0.5) * cs, by + (q.r + 0.5) * cs - 1, Math.max(1, Math.floor(cs / 10))); K.rect(bx + q.c * cs + 2, by + (q.r + 1) * cs - 3, (cs - 4) * q.t / q.t0, 2, ARC_LOOT[q.kind].c); }
      if (st.food) { const f = st.food, p = Math.floor(st.t * 5) % 2; K.rect(bx + f[0] * cs + cs * 0.25 - p, by + f[1] * cs + cs * 0.25 - p, cs * 0.5 + 2 * p, cs * 0.5 + 2 * p, S[3]); K.rect(bx + f[0] * cs + cs * 0.4, by + f[1] * cs + cs * 0.4, cs * 0.2, cs * 0.2, S[0]); }
      if (!(st.safe > 0 && Math.floor(st.t * 14) % 2)) for (let i = st.body.length - 1; i >= 0; i--) { const b = st.body[i]; K.rect(bx + b[0] * cs + g, by + b[1] * cs + g, cs - 2 * g, cs - 2 * g, i ? S[2] : S[1]); if (i) K.rect(bx + b[0] * cs + cs * 0.3, by + b[1] * cs + cs * 0.3, cs * 0.4, cs * 0.4, 'rgba(255,255,255,0.28)'); else K.rect(bx + (b[0] + 0.5 + st.dir[0] * 0.25) * cs - cs * 0.12, by + (b[1] + 0.5 + st.dir[1] * 0.25) * cs - cs * 0.12, cs * 0.24, cs * 0.24, '#0a1020'); }
      if (st.step < 0 && !st.dead && Math.floor(st.t * 5) % 2) K.text('READY', K.W / 2, by + st.R * cs * 0.3, { a: 'c', s: u, c: '#ffd76a' });
      K.hud(st.score, st.lives, 'RIDERS ' + st.got + '/' + st.need);
    },
    focus: function (st) { return [st.bx + (st.body[0][0] + 0.5) * st.cs, st.by + st.R * st.cs + K.u + 4, 2.5]; }      /* below the field, under the head of the train; it follows slowly, since the train never stands */
  });

  /* ================= POWER GRID: turn the pieces until the current reaches every one of them ================= */
  const GRID_SKIN = { grid: { bg: '#0a101c', tile: '#121a2c', off: '#44526e', on: '#ffd84d', lamp: '#fff3b0', src: '#4dd0ff' }, neuron: { bg: '#0b0a1c', tile: '#15132e', off: '#4a4470', on: '#7dfff2', lamp: '#ff8fd8', src: '#ffd84d' }, fiber: { bg: '#07121a', tile: '#0e1d29', off: '#3d5566', on: '#b98cff', lamp: '#7dff9b', src: '#ff9f43' } };
  const turn = function (m) { return ((m << 1) & 15) | (m >> 3); };   /* a piece is four bits: up 1, right 2, down 4, left 8; a turn moves each to the next */
  function gridPower(st) {                           /* which pieces the current reaches from the source; true when it reaches all */
    const W = st.W, c = st.cells, lit = st.lit, q = [st.src]; lit.fill(0); lit[st.src] = 1; let n = 1;
    while (q.length) {
      const i = q.pop(), x = i % W, y = (i / W) | 0, m = c[i];
      if (m & 1 && y > 0 && c[i - W] & 4 && !lit[i - W]) { lit[i - W] = 1; n++; q.push(i - W); }
      if (m & 2 && x < W - 1 && c[i + 1] & 8 && !lit[i + 1]) { lit[i + 1] = 1; n++; q.push(i + 1); }
      if (m & 4 && y < st.Hn - 1 && c[i + W] & 1 && !lit[i + W]) { lit[i + W] = 1; n++; q.push(i + W); }
      if (m & 8 && x > 0 && c[i - 1] & 2 && !lit[i - 1]) { lit[i - 1] = 1; n++; q.push(i - 1); }
    }
    st.nlit = n; return n === c.length;
  }
  function gridGeom(st) { field(st, 0); st.cs = Math.floor(Math.min(st.fw / st.W, (st.fh - 6 * K.u) / st.Hn, 110)); st.bx = Math.round(st.fx + (st.fw - st.W * st.cs) / 2); st.by = Math.round(st.fy + 6 * K.u + (st.fh - 6 * K.u - st.Hn * st.cs) / 2); }
  games.grid = game({
    title: 'POWER GRID', how: 'TURN THE PIECES. LET THE CURRENT REACH THEM ALL.', icon: 'grid', pads: '',
    stage: function (st, lv) {                         /* a bigger board and less time for each piece, the higher the stage: three by three at first, seven by seven at the top */
      const rand = arcRand(lv.seed), n = 3 + Math.min(4, Math.floor(lv.p * 4.4)) + (lv.boss && lv.p < 0.85 ? 1 : 0), W = Math.min(n, K.W < 700 ? 6 : 8), Hn = n, N = W * Hn, sol = new Uint8Array(N), seen = new Uint8Array(N), src = (Hn >> 1) * W + (W >> 1), edge = [];
      const add = function (i) { const x = i % W, y = (i / W) | 0; if (y > 0) edge.push([i, i - W, 1, 4]); if (x < W - 1) edge.push([i, i + 1, 2, 8]); if (y < Hn - 1) edge.push([i, i + W, 4, 1]); if (x > 0) edge.push([i, i - 1, 8, 2]); };
      seen[src] = 1; add(src);                           /* a tree of wires grown from the source: every piece on it, no loops */
      while (edge.length) { const e = edge.splice(Math.floor(rand() * edge.length), 1)[0]; if (seen[e[1]]) continue; seen[e[1]] = 1; sol[e[0]] |= e[2]; sol[e[1]] |= e[3]; add(e[1]); }
      const cells = Uint8Array.from(sol); for (let i = 0; i < N; i++) { const k = Math.floor(rand() * 4); for (let j = 0; j < k; j++) cells[i] = turn(cells[i]); }
      Object.assign(st, { lv: lv, t: 0, W: W, Hn: Hn, sol: sol, cells: cells, lit: new Uint8Array(N), src: src, cur: src, time: Math.round(N * (4.2 - 1.8 * lv.p) + 10), turns: 0, score: 0, dead: false, cleared: false, spin: -1, spinT: 0 });
      st.time0 = st.time; if (gridPower(st)) { cells[0] = turn(cells[0]); gridPower(st); } gridGeom(st);
      st.loots = []; const ends = [];                  /* some lamps at the ends of the wires hold something, for whoever lights them early enough */
      for (let i = 0; i < N; i++) { const m = sol[i]; if ((m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1) === 1 && i !== src && !st.lit[i]) ends.push(i); }
      for (let i = 0, nl = Math.min(ends.length, arcLootN(lv, 1)); i < nl; i++) st.loots.push({ i: ends.splice(Math.floor(rand() * ends.length), 1)[0], kind: arcLoot(lv, rand()), until: st.time0 * (0.5 - 0.15 * i / nl) });
    },
    start: function (v, k, lv) { const st = { v: v, skin: GRID_SKIN[v.skin] || GRID_SKIN.grid }; games.grid.stage(st, lv); return st; },
    resize: function (st) { gridGeom(st); },
    update: function (st, dt) {
      st.t += dt; st.time -= dt; st.spinT = Math.max(0, st.spinT - dt); const W = st.W, x = st.cur % W, y = (st.cur / W) | 0; let hit = -1;
      if (K.hit('left') && x > 0) st.cur--; else if (K.hit('right') && x < W - 1) st.cur++; else if (K.hit('up') && y > 0) st.cur -= W; else if (K.hit('down') && y < st.Hn - 1) st.cur += W;
      if (K.hit('a')) hit = st.cur;
      if (K.ptr.tap) { const cx = Math.floor((K.ptr.x - st.bx) / st.cs), cy = Math.floor((K.ptr.y - st.by) / st.cs); if (cx >= 0 && cy >= 0 && cx < W && cy < st.Hn) { st.cur = cy * W + cx; hit = st.cur; } }
      if (hit >= 0) {
        const was = st.nlit; st.cells[hit] = turn(st.cells[hit]); st.turns++; st.spin = hit; st.spinT = 0.12; K.snd('tick', 0.8); const done = gridPower(st);
        for (let i = st.loots.length - 1; i >= 0; i--) { const l = st.loots[i]; if (st.lit[l.i]) { arcTake(K, st, l.kind, st.bx + (l.i % W + 0.5) * st.cs, st.by + ((l.i / W) | 0) * st.cs); st.loots.splice(i, 1); } }
        if (done) { st.cleared = true; st.score += 200 + st.cells.length * 12 + Math.round(Math.max(0, st.time) * 8); return; } if (st.nlit > was) K.snd('good', 0.9 + st.nlit * 0.03);
      }
      for (let i = st.loots.length - 1; i >= 0; i--) if (st.time < st.loots[i].until) st.loots.splice(i, 1);      /* too late for that one */
      if (st.time <= 0) st.dead = true;
    },
    draw: function (st) {
      const u = K.u, S = st.skin, cs = st.cs, W = st.W, bx = st.bx, by = st.by, t = Math.max(2, Math.round(cs * 0.16)), g = Math.max(1, Math.round(cs * 0.04));
      K.dim(0.55); K.rect(bx - u * 2, by - u * 8, W * cs + 4 * u, st.Hn * cs + 10 * u, '#ffe7b5'); K.rect(bx - u, by - u * 7, W * cs + 2 * u, st.Hn * cs + 8 * u, S.bg);
      const left = clamp(st.time / st.time0, 0, 1); K.rect(bx, by - u * 5, W * cs, u * 2, '#05080f'); K.rect(bx, by - u * 5, W * cs * left, u * 2, left < 0.2 ? '#ff6b6b' : S.on);
      for (let i = 0; i < st.cells.length; i++) {
        const x = bx + (i % W) * cs, y = by + ((i / W) | 0) * cs, m = st.cells[i], on = st.lit[i], col = on ? S.on : S.off, c = cs / 2, n = (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
        K.rect(x + g, y + g, cs - 2 * g, cs - 2 * g, i === st.cur ? '#26365a' : S.tile);
        if (m & 1) K.rect(x + c - t / 2, y, t, c, col); if (m & 2) K.rect(x + c, y + c - t / 2, c, t, col); if (m & 4) K.rect(x + c - t / 2, y + c, t, c, col); if (m & 8) K.rect(x, y + c - t / 2, c, t, col);
        K.rect(x + c - t / 2, y + c - t / 2, t, t, col);
        if (i === st.src) { K.rect(x + c - t * 1.3, y + c - t * 1.3, t * 2.6, t * 2.6, S.src); K.rect(x + c - t * 0.4, y + c - t * 0.9, t * 0.8, t * 1.8, '#0a1020'); }
        else if (n === 1) { K.rect(x + c - t * 1.1, y + c - t * 1.1, t * 2.2, t * 2.2, on ? S.lamp : '#1b2438'); if (on && Math.floor(st.t * 6 + i) % 3 === 0) K.rect(x + c - t * 0.4, y + c - t * 0.4, t * 0.8, t * 0.8, '#fff'); }
        if (i === st.cur) K.frame(x + g, y + g, cs - 2 * g, cs - 2 * g, '#ffe7b5', Math.max(1, u - 1));
      }
      st.loots.forEach(function (l) { const x = bx + (l.i % W) * cs, y = by + ((l.i / W) | 0) * cs; loot(l.kind, x + cs / 2, y + cs / 2, Math.max(1, Math.floor(cs / 14))); K.rect(x + g + 2, y + cs - g - 4, (cs - 2 * g - 4) * clamp((st.time - l.until) / (st.time0 - l.until), 0, 1), 2, ARC_LOOT[l.kind].c); });
      K.hud(st.score, null, 'TIME ' + Math.max(0, Math.ceil(st.time)) + '  LIVE ' + st.nlit + '/' + st.cells.length);
    },
    focus: function (st) { return [st.bx + (st.cur % st.W + 0.5) * st.cs, st.by + st.Hn * st.cs + 2 * K.u + 4, 6]; }      /* below the board, under the column of the piece in hand */
  });

  /* ================= FORMULA RUSH: a sum comes down the page; pick its answer before it lands ================= */
  const FORM_SKIN = { chalk: ['#0f2a22', '#f4f1e6', '#ffd84d', '#17382e'], exam: ['#efe6cf', '#2a2118', '#b3261e', '#e0d4b4'] };   /* page, ink, mark, button */
  function formNext(st) {
    /* six kinds of sum, opened one after another along the ladder; in its upper half the harder kinds come more often, and the numbers grow all the way */
    const r = st.rand, p = st.lv.p, kinds = 1 + Math.min(5, Math.floor(p * 6 + 0.5)), kind = st.mode ? -1 : Math.floor((p > 0.5 ? Math.max(r(), r()) : r()) * kinds); let a, b, c, text, ans, near = null;
    if (st.mode === 'add2') {                          /* two numbers of two digits: nothing to carry at first, then anything, and near the top sometimes a third number */
      a = 10 + Math.floor(r() * 90); b = 10 + Math.floor(r() * 90); if (p < 0.25) { b = b - b % 10 + Math.floor(r() * (10 - a % 10)); if (a + b > 99) b = 10 + b % 10; }
      if (p > 0.7 && r() < 0.5) { c = 10 + Math.floor(r() * 90); text = a + ' + ' + b + ' + ' + c; ans = a + b + c; } else { text = a + ' + ' + b; ans = a + b; }
      near = [1, -1, 10, -10, 2, -2, 20, -20, 9, 11];
    } else if (st.mode === 'mul2') {                   /* two numbers of two digits multiplied: from the teens up to 99 times 99; in the upper half the wrong answers end in the right digit */
      const top = 19 + Math.round(80 * p); a = 11 + Math.floor(r() * (top - 10)); b = 11 + Math.floor(r() * (19 + Math.round(40 * p) - 10)); text = a + ' × ' + b; ans = a * b;
      near = p > 0.5 ? [10, -10, 20, -20, 100, -100, 30, -30] : [a, -a, b, -b, 10, -10];
    } else if (kind === 0) { a = 2 + Math.floor(r() * (8 + 60 * p)); b = 2 + Math.floor(r() * (8 + 60 * p)); text = a + ' + ' + b; ans = a + b; }
    else if (kind === 1) { a = 6 + Math.floor(r() * (12 + 70 * p)); b = 1 + Math.floor(r() * (a - 1)); text = a + ' - ' + b; ans = a - b; }
    else if (kind === 2) { a = 2 + Math.floor(r() * (8 + 5 * p)); b = 2 + Math.floor(r() * (8 + 5 * p)); text = a + ' × ' + b; ans = a * b; }
    else if (kind === 3) { b = 2 + Math.floor(r() * (8 + 4 * p)); ans = 2 + Math.floor(r() * (9 + 10 * p)); text = b * ans + ' / ' + b; }
    else if (kind === 4) { a = 2 + Math.floor(r() * 8); b = 2 + Math.floor(r() * (8 + 3 * p)); c = 1 + Math.floor(r() * (9 + 40 * p)); text = a + ' × ' + b + ' + ' + c; ans = a * b + c; }
    else { a = 11 + Math.floor(r() * (9 + 10 * p)); b = 2 + Math.floor(r() * 8); text = a + ' × ' + b; ans = a * b; }
    if (!near) near = [1, -1, 2, -2, 10, -10, b || 3, -(b || 3)]; const opts = [ans]; let guard = 0;
    while (opts.length < 3 && guard++ < 60) { const v = ans + near[Math.floor(r() * near.length)]; if (v >= 0 && opts.indexOf(v) < 0) opts.push(v); }
    while (opts.length < 3) opts.push(ans + opts.length * 3);
    for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
    st.q = { text: text + ' =', ans: ans, opts: opts, t: 0, loot: st.lootQ[st.got] }; st.shown = -1;
  }
  games.form = game({
    title: 'FORMULA RUSH', how: 'PICK THE ANSWER BEFORE THE SUM LANDS.', icon: 'form', pads: '',
    stage: function (st, lv) {                         /* more sums, harder kinds of them, and less time for each */
      Object.assign(st, { lv: lv, t: 0, rand: arcRand(lv.seed), need: 6 + Math.round(8 * lv.p) + (lv.boss ? 2 : 0), got: 0, lives: 3, score: 0, combo: 0, fall: 6.5 - 3.5 * lv.p, dead: false, cleared: false, wait: 0, shown: -1, btn: [], lootQ: {} });
      if (st.mode === 'mul2') { st.need = 5 + Math.round(5 * lv.p) + (lv.boss ? 1 : 0); st.fall = 13 - 6.5 * lv.p; } else if (st.mode === 'add2') st.fall = 7.5 - 4 * lv.p;      /* a product of two-digit numbers takes longer than a sum */
      const lr = arcRand(lv.seed ^ LOOTSEED);          /* some sums carry something, for whoever answers them in the first half of their fall */
      for (let i = Math.min(st.need, arcLootN(lv, 1)), guard = 0; i > 0 && guard < 200; guard++) { const q = Math.floor(lr() * st.need); if (st.lootQ[q] == null) { st.lootQ[q] = arcLoot(lv, lr()); i--; } }
      formNext(st);
    },
    start: function (v, k, lv) { const st = { v: v, skin: FORM_SKIN[v.skin] || FORM_SKIN.chalk }; field(st, K.W < 700 ? 0.74 : 1.25); games.form.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.74 : 1.25); },
    update: function (st, dt) {
      st.t += dt; if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0) { if (st.lives <= 0) st.dead = true; else formNext(st); } return; }
      const q = st.q; q.t += dt; let pick = -1, d = K.digit(); if (d >= 1 && d <= 3) pick = d - 1; else if (K.hit('left')) pick = 0; else if (K.hit('down') || K.hit('up')) pick = 1; else if (K.hit('right')) pick = 2;
      if (K.ptr.tap) st.btn.forEach(function (b, i) { if (K.ptr.x >= b[0] && K.ptr.x < b[0] + b[2] && K.ptr.y >= b[1] && K.ptr.y < b[1] + b[3]) pick = i; });
      const late = q.t >= st.fall;
      if (pick >= 0 && q.opts[pick] === q.ans && !late) {
        if (q.loot != null) { if (q.t < st.fall * 0.55) arcTake(K, st, q.loot, K.W / 2, st.fy + st.fh * 0.2); delete st.lootQ[st.got]; }
        st.combo++; st.got++; st.score += 30 + Math.round(40 * (1 - q.t / st.fall)) + 5 * Math.min(st.combo, 10); K.snd('good', 1 + st.combo * 0.05); K.burst(K.W / 2, st.fy + st.fh * 0.3, [st.skin[2], '#fff'], 12, 200);
        if (st.got >= st.need) { st.cleared = true; st.score += 200 + st.lives * 100; return; } formNext(st);
      } else if (pick >= 0 || late) { st.lives--; st.combo = 0; st.shown = q.opts.indexOf(q.ans); st.wait = 0.9; K.snd('bad'); K.shake(8); }   /* a wrong pick or too late: the right answer shows for a moment */
    },
    draw: function (st) {
      const u = K.u, S = st.skin, q = st.q, big = u + (K.W < 700 ? 2 : 4), y0 = st.fy + u * 8, y1 = st.fy + st.fh * 0.6, bw = Math.floor((st.fw - 8 * u) / 3), bh = Math.round(st.fh * 0.2), byy = st.fy + st.fh - bh - 3 * u;
      ground(st, S[0]); for (let y = st.fy + u * 14; y < y1 + u * 12; y += u * 12) K.rect(st.fx + u * 3, y, st.fw - u * 6, 1, S[3]);
      K.rect(st.fx + u * 2, y1 + u * 12, st.fw - u * 4, u, S[2]);
      const yy = y0 + (y1 - y0) * clamp(q.t / st.fall, 0, 1), txt = q.text + (st.shown >= 0 ? ' ' + q.ans : ' ?'); K.text(txt, K.W / 2, yy, { a: 'c', s: big, c: st.shown >= 0 ? S[2] : S[1], sh: null });
      if (q.loot != null && st.shown < 0 && q.t < st.fall * 0.55) { const lx = K.W / 2 - K.width(txt, big) / 2 - 7 * u; loot(q.loot, lx, yy + 3.5 * big, u); K.rect(lx - 4 * u, yy + 3.5 * big + 5 * u, 8 * u * (1 - q.t / (st.fall * 0.55)), 2, ARC_LOOT[q.loot].c); }
      st.btn = []; for (let i = 0; i < 3; i++) {
        const x = st.fx + 2 * u + i * (bw + 2 * u); st.btn.push([x, byy, bw, bh]); K.rect(x, byy, bw, bh, i === st.shown ? S[2] : S[3]); K.frame(x, byy, bw, bh, S[1], u);
        K.text(String(q.opts[i]), x + bw / 2, byy + bh / 2 - 3.5 * (u + 2), { a: 'c', s: u + 2, c: i === st.shown ? S[0] : S[1], sh: null }); if (!K.coarse) K.text(String(i + 1), x + 3 * u, byy + 2 * u, { s: Math.max(2, u - 1), c: S[2], sh: null });
      }
      K.hud(st.score, st.lives, 'SOLVED ' + st.got + '/' + st.need);
    },
    focus: function (st) { const u = K.u, big = u + (K.W < 700 ? 2 : 4), y0 = st.fy + u * 8, y1 = st.fy + st.fh * 0.6; return [K.W / 2, y0 + (y1 - y0) * clamp(st.q.t / st.fall, 0, 1) + 7 * big + 2 * u + 2, 12]; }      /* under the sum as it comes down */
  });

  /* the same game with one kind of sum only, for a campus that asked for it: two-digit numbers added (plus), and multiplied (times) */
  const formKind = function (mode, o) { return Object.assign({}, games.form, o, { start: function (v, k, lv) { const st = { v: v, skin: FORM_SKIN[v.skin] || FORM_SKIN[o.skin], mode: mode }; field(st, K.W < 700 ? 0.74 : 1.25); games.form.stage(st, lv); return st; } }); };
  games.plus = formKind('add2', { title: 'TWO-DIGIT PLUS', how: 'ADD THE TWO-DIGIT NUMBERS. PICK THE SUM BEFORE IT LANDS.', icon: 'plus', skin: 'chalk' });
  games.times = formKind('mul2', { title: 'TWO-DIGIT TIMES', how: 'MULTIPLY THE TWO-DIGIT NUMBERS. PICK THE PRODUCT.', icon: 'times', skin: 'exam' });

  /* ================= RHYTHM ROW: three lanes of beats; strike each as it crosses the line ================= */
  const RHY_SKIN = { row: ['#07182b', '#4dd0ff', '#ffd84d', '#7dff9b'], cheer: ['#2a0d14', '#ff5d7a', '#ffd84d', '#f4f1e6'], drum: ['#160f24', '#b98cff', '#ff9f43', '#7dff9b'] };   /* ground, and the three lanes */
  games.rhythm = game({
    title: 'RHYTHM ROW', how: 'STRIKE EACH BEAT AS IT CROSSES THE LINE.', icon: 'rhythm', pads: '',
    stage: function (st, lv) {                         /* a faster beat, more of them, off-beats from the middle of the ladder and pairs near its top */
      const rand = arcRand(lv.seed), beat = 60 / (84 + 66 * lv.p), M = 16 + Math.round(32 * lv.p) + (lv.boss ? 8 : 0), notes = []; let t = 2.4, last = -1;
      for (let i = 0; i < M; i++) {
        let lane = Math.floor(rand() * 3); if (lane === last && rand() < 0.6) lane = (lane + 1 + Math.floor(rand() * 2)) % 3; last = lane; notes.push({ t: t, lane: lane, hit: 0 });
        if (lv.p > 0.8 && rand() < 0.12) notes.push({ t: t, lane: (lane + 1) % 3, hit: 0 });
        t += beat * (lv.p > 0.35 && rand() < 0.2 + 0.4 * lv.p ? 0.5 : 1);
      }
      for (let i = Math.min(notes.length, arcLootN(lv, 2)), guard = 0; i > 0 && guard < 200; guard++) { const q = notes[Math.floor(rand() * notes.length)]; if (q.loot == null) { q.loot = arcLoot(lv, rand()); i--; } }   /* some beats carry something, for a strike that is good or better */
      Object.assign(st, { lv: lv, t: 0, beat: beat, notes: notes, hitN: 0, missN: 0, allow: Math.max(2, Math.round(notes.length * (0.3 - 0.22 * lv.p))), score: 0, combo: 0, endT: t + 1, lead: 1.7 - 0.5 * lv.p, dead: false, cleared: false, judge: '', judgeT: 0, slip: 0, glow: [0, 0, 0] });
    },
    start: function (v, k, lv) { const st = { v: v, skin: RHY_SKIN[v.skin] || RHY_SKIN.row }; field(st, K.W < 700 ? 0.7 : 0.9); games.rhythm.stage(st, lv); return st; },
    resize: function (st) { field(st, K.W < 700 ? 0.7 : 0.9); },
    update: function (st, dt) {
      const t0 = st.t; st.t += dt; st.judgeT -= dt; for (let i = 0; i < 3; i++) st.glow[i] = Math.max(0, st.glow[i] - dt * 5);
      if (Math.floor(st.t / st.beat) !== Math.floor(t0 / st.beat)) K.snd('tick', 0.5);
      const press = [K.hit('left'), K.hit('down') || K.hit('up'), K.hit('right')];
      if (K.ptr.tap && K.ptr.x >= st.fx && K.ptr.x < st.fx + st.fw) press[clamp(Math.floor((K.ptr.x - st.fx) / (st.fw / 3)), 0, 2)] = true;
      for (let L = 0; L < 3; L++) {
        if (!press[L]) continue; st.glow[L] = 1; let best = null, bd = 0.13;
        st.notes.forEach(function (n) { if (!n.hit && n.lane === L && Math.abs(n.t - st.t) < bd) { bd = Math.abs(n.t - st.t); best = n; } });
        if (!best) { st.combo = 0; st.slip++; if (st.slip % 2 === 0) { st.missN++; st.judge = 'MISS'; st.judgeT = 0.5; } K.snd('wall', 0.7); continue; }   /* a strike at nothing breaks the run, and every second one counts as a beat missed */
        best.hit = 1; st.hitN++; st.combo++; const pts = bd < 0.045 ? 30 : bd < 0.09 ? 20 : 10; st.score += pts + Math.min(st.combo, 10); st.judge = pts === 30 ? 'PERFECT' : pts === 20 ? 'GOOD' : 'OK'; st.judgeT = 0.5; K.snd('coin', [0.75, 1, 1.26][L]);
        if (best.loot != null && pts >= 20) arcTake(K, st, best.loot, st.fx + (L + 0.5) * st.fw / 3, st.fy + st.fh * 0.7);
      }
      st.notes.forEach(function (n) { if (!n.hit && n.t < st.t - 0.13) { n.hit = -1; st.missN++; st.combo = 0; st.judge = 'MISS'; st.judgeT = 0.5; K.snd('bad', 0.8); } });
      if (st.missN > st.allow) { st.dead = true; return; }
      if (st.t >= st.endT) { st.cleared = true; st.score += 200 + (st.allow - st.missN) * 20 + (st.missN ? 0 : 300); }
    },
    draw: function (st) {
      const u = K.u, S = st.skin, lw = st.fw / 3, line = st.fy + st.fh * 0.82, top = st.fy + u * 2, nh = Math.max(u * 3, Math.round(st.fh * 0.035));
      ground(st, S[0]); const c = clip(st);
      for (let L = 0; L < 3; L++) { const x = st.fx + L * lw; K.rect(x + 1, st.fy, lw - 2, st.fh, 'rgba(255,255,255,' + (0.03 + 0.1 * st.glow[L]).toFixed(3) + ')'); K.rect(x + lw * 0.12, line - u, lw * 0.76, u * 2, S[1 + L]); K.text(['◀', '▼', '▶'][L], x + lw / 2, line + u * 5, { a: 'c', s: u + 1, c: S[1 + L], sh: null }); }
      for (let b = Math.ceil(st.t / st.beat); b * st.beat < st.t + st.lead; b++) { const y = line - (b * st.beat - st.t) / st.lead * (line - top); K.rect(st.fx, y, st.fw, 1, 'rgba(255,255,255,0.1)'); }
      st.notes.forEach(function (n) { if (n.hit > 0 || n.t > st.t + st.lead || n.t < st.t - 0.35) return; const y = line - (n.t - st.t) / st.lead * (line - top), x = st.fx + n.lane * lw; K.rect(x + lw * 0.16, y - nh / 2, lw * 0.68, nh, n.hit < 0 ? '#3a4258' : S[1 + n.lane]); K.rect(x + lw * 0.16, y - nh / 2, lw * 0.68, Math.max(1, u - 1), 'rgba(255,255,255,0.5)'); if (n.loot != null && !n.hit) loot(n.loot, x + lw / 2, y, u); });
      c.restore();
      if (st.judgeT > 0) K.text(st.judge + (st.combo > 2 ? ' x' + st.combo : ''), K.W / 2, st.fy + st.fh * 0.3, { a: 'c', s: u + 1, c: st.judge === 'MISS' ? '#ff6b6b' : st.judge === 'PERFECT' ? '#7dff9b' : '#ffd76a' });
      if (st.t < 2.2 && Math.floor(st.t * 2.5) % 2) K.text(K.coarse ? 'TAP THE LANES' : 'LEFT  DOWN  RIGHT', K.W / 2, st.fy + st.fh * 0.5, { a: 'c', s: u, c: '#7fe0ff' });
      K.hud(st.score, null, 'MISS ' + st.missN + '/' + st.allow + '  HIT ' + st.hitN + '/' + st.notes.length);
    },
    focus: function (st) { return [K.W / 2, st.fy + st.fh * 0.82 + K.u * 14]; }      /* under the line the beats are struck on */
  });

  /* ---- the coins of these games, eleven dots square ---- */
  if (K.icons) Object.assign(K.icons, {
    climb: { rows: ['....rrr....', '...wwwww...', '...w.w.w...', '...wwwww...', '...w.wyw...', '...wwwyw...', '...w.wbw...', '...wwwww...', '...w.w.w...', '..wwwwwww..', '.ggggggggg.'], pal: { r: '#ff5d5d', w: '#9fb6d4', y: '#ffd9a8', b: '#4d7cff', g: '#3a4c66' } },
    stack: { rows: ['...........', '....ccc....', '...........', '...bbbbb...', '...b.b.b...', '..aaaaaaa..', '..a.a.a.a..', '.bbbbbbbbb.', '.b.b.b.b.b.', 'aaaaaaaaaaa', 'a.a.a.a.a.a'], pal: { a: '#cfd6e4', b: '#8ecae6', c: '#ffd84d' } },
    arch: { rows: ['ss.......ss', 'ss.......ss', 'ss.......ss', 'sss.....sss', '...........', '.....ww....', '..wwwwww...', '....ww.....', 'sss.....sss', 'ss.......ss', 'ss.......ss'], pal: { s: '#cbbf9f', w: '#f4f1e6' } },
    hop: { rows: ['ggggggggggg', '...........', 'rrr...yyy..', '...........', '..bbbb...ww', '...........', '.....p.....', '....ppp....', '.....p.....', 'ggggggggggg', 'ggggggggggg'], pal: { g: '#2f6e4a', r: '#ff5d5d', y: '#ffd84d', b: '#4dd0ff', w: '#f4f1e6', p: '#ff8fa3' } },
    rally: { rows: ['...........', '...rrrr....', '...........', '...........', 'w.w.w.w.w.w', '......o....', '...........', '...........', '...........', '....bbbb...', '...........'], pal: { r: '#ff5d5d', b: '#4dd0ff', o: '#fff', w: '#9fb6d4' } },
    metro: { rows: ['...........', '.bbbbbb....', '......b....', '......b.r..', '......b....', '..y...b....', '..b...b....', '..b...b....', '..bbbbb....', '...........', '...........'], pal: { b: '#4dd0ff', y: '#ffd84d', r: '#f4f1e6' } },
    grid: { rows: ['...........', '.l...y...l.', '.y...y...y.', '.yyyyyyyyy.', '.....y.....', '..sssss....', '..sssss.yyl', '..sssss.y..', '.....y..y..', '.l.yyyyyy..', '...........'], pal: { y: '#ffd84d', l: '#fff3b0', s: '#4dd0ff' } },
    form: { rows: ['...........', '.w.w...ww..', '.w.w..w..w.', '.www....w..', '...w...w...', '...w..wwww.', '...........', '.yyyyyyyyy.', '...........', '..ggg.ggg..', '..ggg.ggg..'], pal: { w: '#f4f1e6', y: '#ffd84d', g: '#7dff9b' } },
    rhythm: { rows: ['.b...y...g.', '.b...y...g.', '.....y.....', '.b.......g.', '.b...y.....', '.....y...g.', '.b.........', '.....y...g.', 'wwwwwwwwwww', '.b...y...g.', '...........'], pal: { b: '#4dd0ff', y: '#ffd84d', g: '#7dff9b', w: '#f4f1e6' } }
  });

  /* ---- the lab: the list of places for these games is still under review, so where the address asks for it (?lab=1) each of them can be
     tried on a test bench by Seoul City Hall, in one of its skins ---- */
  if (typeof location !== 'undefined' && /[?&]lab=1/.test(location.search)) [['stack', 'city'], ['grid', 'neuron'], ['hop', 'salmon'], ['arch', 'steel'], ['rally', 'blue'], ['rhythm', 'cheer'], ['form', 'exam'], ['metro', 'ring']].forEach(function (g, i) {
    places.push({ id: 'lab-' + g[0], g: g[0], name: 'Test bench ' + (i + 1) + ' (' + g[1] + ')', lon: 126.9779 + ((i % 4) - 1.5) * 0.0022, lat: 37.5663 + (i < 4 ? 0.0028 : -0.0028), skin: g[1] });
  });
  return { hopHit: hopHit, gridPower: gridPower, turn: turn, skins: { stack: Object.keys(STACK_SKIN), arch: Object.keys(ARCH_SKIN), hop: Object.keys(HOP_SKIN), climb: Object.keys(CLIMB_SKIN), rally: Object.keys(RALLY_SKIN), metro: Object.keys(METRO_SKIN), grid: Object.keys(GRID_SKIN), form: Object.keys(FORM_SKIN), rhythm: Object.keys(RHY_SKIN) }, kit: { stand: stand, tapped: tapped, field: field, ground: ground, clip: clip, game: game, loot: loot, seed: LOOTSEED } };
}
