/* ---- the relief of the ground: heights from terrain tiles, for the land near the camera ----
   Mapterhorn serves the heights of the land as map tiles in Web Mercator (Terrarium coding: red, green and blue of a pixel are its
   height in metres above -32768, to 1/256 m), from Copernicus GLO-30 over the whole world and finer surveys where a country has
   opened one. Two lenses of 4 by 4 tiles follow the point in view: a fine one, and one three levels coarser for the country around
   it. Each is kept as one picture of heights with its smaller copies, so that far ground is read from a smoothed copy and does not
   shimmer. The ground rises relative to the height of the point in view, which itself stays where the map, the buildings and the
   games have it; towards the edge of what the lenses hold the relief fades to that same level.
   The pure parts are tested by tests/test_relief.js; createRelief is the part that fetches and keeps the lenses. */
const RELIEF = { url: 'https://tiles.mapterhorn.com/', dir: 'mapterhorn/', ext: 'webp', minZ: 4, maxZ: 12, n: 4, px: 256, earth: 6371008.8 };
/* the level whose pixels, at 256 to a tile, are about two screen pixels at the point in view */
function reliefLevel(mPerPx, lat) { return Math.max(RELIEF.minZ + 3, Math.min(RELIEF.maxZ, Math.round(Math.log2(40075016.7 * Math.cos(lat * Math.PI / 180) / (RELIEF.px * 2 * mPerPx))))); }
function reliefRow(lat) { const s = Math.sin(Math.max(-85.0511287798, Math.min(85.0511287798, lat)) * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
/* the 4 by 4 tiles around a point at a level: first column (it may run past the date line), first row, and the place of the point in tiles */
function reliefWindow(lon, lat, z) {
  const n = Math.pow(2, z), k = Math.min(RELIEF.n, n), ax = ((((lon + 180) % 360) + 360) % 360) / 360 * n, ay = reliefRow(lat) * n;
  return { z: z, n: n, k: k, c0: Math.round(ax) - (k >> 1), r0: Math.max(0, Math.min(n - k, Math.round(ay) - (k >> 1))), ax: ax, ay: ay };
}
/* a terrain tile as the page keeps it: 256 by 256 heights in quarters of a metre above -500 m. A tile of 512 is halved, each height the mean of four */
function reliefDecode(rgba, size) {
  const P = RELIEF.px, out = new Uint16Array(P * P), step = size / P, h = function (i) { return rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256 - 32768; };
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
    let v;
    if (step === 2) { const i = ((y * 2) * size + x * 2) * 4; v = (h(i) + h(i + 4) + h(i + size * 4) + h(i + size * 4 + 4)) / 4; } else v = h((Math.floor(y * step) * size + Math.floor(x * step)) * 4);
    out[y * P + x] = Math.max(0, Math.min(65535, Math.round((v + 500) * 4)));
  }
  return out;
}
/* the 16 tiles of a window as one field of heights, less the level they are measured from; a tile that does not exist (open sea) is sea level */
function reliefAssemble(tiles, base, into) {
  const P = RELIEF.px, K = RELIEF.n, W = P * K, out = into || new Float32Array(W * W), sea = 0 - base;
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
    const t = tiles[j * K + i];
    for (let y = 0; y < P; y++) { const o = (j * P + y) * W + i * P; if (!t) out.fill(sea, o, o + P); else { const q = y * P; for (let x = 0; x < P; x++) out[o + x] = t[q + x] / 4 - 500 - base; } }
  }
  return out;
}
/* the smaller copies of a square field, each the mean of four values of the one before */
function reliefMips(data, n) {
  const out = [{ data: data, width: n, height: n }]; let src = data, w = n;
  while (w > 1) { const h = w >> 1, d = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const i = (y * 2) * w + x * 2; d[y * h + x] = (src[i] + src[i + 1] + src[i + w] + src[i + w + 1]) / 4; } out.push({ data: d, width: h, height: h }); src = d; w = h; }
  return out;
}
/* the height at a place in a window, between the four values around it; fx and fy count tiles from the window's corner */
function reliefSample(data, fx, fy) {
  const W = RELIEF.px * RELIEF.n, x = Math.max(0, Math.min(W - 1.001, fx * RELIEF.px - 0.5)), y = Math.max(0, Math.min(W - 1.001, fy * RELIEF.px - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, i = y0 * W + x0;
  return (data[i] * (1 - a) + data[i + 1] * a) * (1 - b) + (data[i + W] * (1 - a) + data[i + W + 1] * a) * b;
}
function reliefStep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
/* how much of the relief shows at a place: all of it inside a window, fading to none at its edge. f counts tiles from the corner; in is the width of the fade */
function reliefEdge(fx, fy, lo, hi) { const e = Math.min(fx, RELIEF.n - fx, fy, RELIEF.n - fy); return reliefStep(lo, hi, e); }
/* the relief at a point, in metres above the height of the point in view, as the shaders compute it: the coarse window gives the height and
   its fade, the fine window replaces it where it reaches. L0 and L1: { ok, data, base, fx, fy } with the point's place in each window */
function reliefMix(L0, L1, h0) {
  let h = h0, w = 0;
  if (L1 && L1.ok && L1.fx > 0.02 && L1.fy > 0.02 && L1.fx < RELIEF.n - 0.02 && L1.fy < RELIEF.n - 0.02) { h = reliefSample(L1.data, L1.fx, L1.fy) + L1.base; w = reliefEdge(L1.fx, L1.fy, 0.02, 0.6); }
  if (L0 && L0.ok && L0.fx > 0 && L0.fy > 0 && L0.fx < RELIEF.n && L0.fy < RELIEF.n) { const b = reliefEdge(L0.fx, L0.fy, 0, 0.35); h = h + (reliefSample(L0.data, L0.fx, L0.fy) + L0.base - h) * b; w = Math.max(w, b); }
  return (h - h0) * w;
}
/* the same in the language of the graphics card. m is the place of a point from the point in view, in Web Mercator (radians east, radians north);
   uR0 and uR1 hold a window's scale (tiles to a radian), first column, first row and whether it is ready; uRo its corner from the point in view;
   uRb the levels the two windows are measured from, the height of the point in view, and Earth radii to a metre of relief (0: no relief) */
const RELIEF_GLSL = [
  'uniform sampler2D tR0, tR1; uniform vec4 uR0, uR1, uRb; uniform vec2 uRo0, uRo1, uRm;',
  'float reliefEdge(vec2 f, float lo, float hi){ vec2 e = min(f, 4.0 - f); return smoothstep(lo, hi, min(e.x, e.y)); }',
  'float reliefM(vec2 m, float lod){',
  '  if (uRb.w <= 0.0) return 0.0;',
  '  float h = uRb.z, w = 0.0; vec2 q = vec2(m.x, -m.y), f1 = q * uR1.x + uRo1, f0 = q * uR0.x + uRo0;',
  '  if (uR1.w > 0.5 && f1.x > 0.02 && f1.y > 0.02 && f1.x < 3.98 && f1.y < 3.98) { h = textureLod(tR1, f1 * 0.25, max(lod - 3.0, 0.0)).r + uRb.y; w = reliefEdge(f1, 0.02, 0.6); }',
  '  if (uR0.w > 0.5 && f0.x > 0.0 && f0.y > 0.0 && f0.x < 4.0 && f0.y < 4.0) { float b = reliefEdge(f0, 0.0, 0.35); h = mix(h, textureLod(tR0, f0 * 0.25, lod).r + uRb.x, b); w = max(w, b); }',
  '  return (h - uRb.z) * w;',
  '}'].join('\n');
/* for the lighting of slopes: how the ground rises towards the east and towards the north, in metres to a metre, read from copies as coarse as a screen pixel */
const RELIEF_GLSL_SLOPE = [
  'vec2 reliefSlope(vec2 m){',
  '  if (uRb.w <= 0.0) return vec2(0.0);',
  '  vec2 q = vec2(m.x, -m.y), f0 = q * uR0.x + uRo0, f1 = q * uR1.x + uRo1; const float T = 1.0 / 1024.0;',
  '  if (uR0.w > 0.5 && f0.x > 0.01 && f0.y > 0.01 && f0.x < 3.99 && f0.y < 3.99) {',
  '    vec2 u = f0 * 0.25; float k = reliefEdge(f0, 0.0, 0.35) / (2.0 * uRm.x);',
  '    return vec2(texture2D(tR0, u + vec2(T, 0.0)).r - texture2D(tR0, u - vec2(T, 0.0)).r, texture2D(tR0, u - vec2(0.0, T)).r - texture2D(tR0, u + vec2(0.0, T)).r) * k;',
  '  }',
  '  if (uR1.w > 0.5 && f1.x > 0.03 && f1.y > 0.03 && f1.x < 3.97 && f1.y < 3.97) {',
  '    vec2 u = f1 * 0.25; float k = reliefEdge(f1, 0.02, 0.6) / (2.0 * uRm.y);',
  '    return vec2(texture2D(tR1, u + vec2(T, 0.0)).r - texture2D(tR1, u - vec2(T, 0.0)).r, texture2D(tR1, u - vec2(0.0, T)).r - texture2D(tR1, u + vec2(0.0, T)).r) * k;',
  '  }',
  '  return vec2(0.0);',
  '}'].join('\n');

/* o: { THREE, base (a local folder of tiles for trials, or ''), small, off } */
function createRelief(o) {
  const T3 = o.THREE, P = RELIEF.px, K = RELIEF.n, W = P * K, cache = new Map(), asking = new Map(), retry = new Map();
  const st = { on: !o.off, down: false, fail: 0, ok: 0, jobs: 0, k: 0, h0: 0, h0set: false, level: -1, built: 0, ms: 0 };
  function mk() {
    const data = new Float32Array(W * W), tex = new T3.DataTexture(data, W, W, T3.RedFormat, T3.FloatType);
    tex.internalFormat = 'R16F'; tex.minFilter = T3.LinearMipmapLinearFilter; tex.magFilter = T3.LinearFilter; tex.wrapS = tex.wrapT = T3.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.mipmaps = reliefMips(data, W); tex.needsUpdate = true;
    return { tex: tex, data: data, z: -1, n: 1, c0: 0, r0: 0, base: 0, lo: 0, hi: 0, ok: false, want: null, u: new T3.Vector4(1, 0, 0, 0), o: new T3.Vector2(0, 0), mpt: 1, fx: 0, fy: 0 };
  }
  const lens = [mk(), mk()];
  let cv = null, cx = null;
  function key(z, x, y) { return z + '/' + x + '/' + y; }
  function ask(z, x, y) {
    const k = key(z, x, y); if (cache.has(k) || asking.has(k) || st.jobs >= 4) return; const t = performance.now(); if (retry.has(k) && retry.get(k) > t) return;
    st.jobs++; asking.set(k, 1);
    fetch((o.base ? o.base + RELIEF.dir : RELIEF.url) + k + '.' + RELIEF.ext, { mode: 'cors' }).then(function (r) {
      if (r.status === 404) return null; if (!r.ok) throw new Error(String(r.status));
      return r.blob().then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }).then(function (bm) {
        if (!cv) { cv = document.createElement('canvas'); cx = cv.getContext('2d', { willReadFrequently: true }); } if (cv.width !== bm.width) { cv.width = bm.width; cv.height = bm.height; }
        cx.globalCompositeOperation = 'copy'; cx.drawImage(bm, 0, 0); const d = cx.getImageData(0, 0, bm.width, bm.height).data, sz = bm.width; if (bm.close) bm.close();
        if (sz !== 256 && sz !== 512) throw new Error('tile size ' + sz); return reliefDecode(d, sz);
      });
    }).then(function (u16) { st.ok++; st.fail = 0; cache.set(k, u16); if (cache.size > 120) cache.delete(cache.keys().next().value); },
      function () { retry.set(k, performance.now() + 20000); if (++st.fail >= 8 && st.ok === 0) st.down = true; })
      .then(function () { st.jobs--; asking.delete(k); });
  }
  function tilesOf(Wn) { const out = []; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const c = ((Wn.c0 + i) % Wn.n + Wn.n) % Wn.n, r = Wn.r0 + j; out.push(i < Wn.k && j < Wn.k ? [Wn.z, c, r] : null); } return out; }
  function build(L, Wn) {
    const t0 = performance.now(), ts = tilesOf(Wn).map(function (q) { if (!q) return null; const k = key(q[0], q[1], q[2]), v = cache.get(k); cache.delete(k); cache.set(k, v); return v; });      /* tiles in use go to the back of the queue for forgetting */
    let base = 0; const mid = ts[(K >> 1) * K + (K >> 1)] || ts[0]; if (mid) base = Math.round((mid[(P >> 1) * P + (P >> 1)] / 4 - 500) / 16) * 16;
    reliefAssemble(ts, base, L.data); L.tex.mipmaps = reliefMips(L.data, W); L.tex.needsUpdate = true;
    let lo = Infinity, hi = -Infinity; const d = L.data; for (let i = 0; i < d.length; i++) { const v = d[i]; if (v < lo) lo = v; if (v > hi) hi = v; }      /* the lowest and the highest ground of the window, for finding where a line of sight meets the ground */
    L.lo = lo + base; L.hi = hi + base;
    L.z = Wn.z; L.n = Wn.n; L.c0 = Wn.c0; L.r0 = Wn.r0; L.base = base; L.ok = true; st.built++; st.ms = performance.now() - t0;
  }
  function place(L, lon, lat) {                               /* where the point in view lies in a lens's window, now */
    if (L.z < 0) return; const ax = ((((lon + 180) % 360) + 360) % 360) / 360 * L.n, ay = reliefRow(lat) * L.n; let dx = ax - L.c0; if (dx > L.n / 2) dx -= L.n; else if (dx < -L.n / 2) dx += L.n;
    L.fx = dx; L.fy = ay - L.r0; L.u.set(L.n / (2 * Math.PI), L.c0, L.r0, L.ok ? 1 : 0); L.o.set(L.fx, L.fy); L.mpt = 40075016.7 * Math.cos(lat * Math.PI / 180) / (L.n * P);
  }
  function heightHere() { const a = lens[0], b = lens[1]; if (a.ok && a.fx > 0.3 && a.fy > 0.3 && a.fx < K - 0.3 && a.fy < K - 0.3) return reliefSample(a.data, a.fx, a.fy) + a.base; if (b.ok && b.fx > 0.05 && b.fy > 0.05 && b.fx < K - 0.05 && b.fy < K - 0.05) return reliefSample(b.data, b.fx, b.fy) + b.base; return null; }
  const api = {
    lens: lens,
    /* every frame: want says whether the ground near the camera is on screen; the lenses follow the point in view, one window built in a frame at most */
    update: function (dt, lon, lat, mPerPx, want) {
      const live = st.on && !st.down && want; let built = false;
      if (live) {
        const zF = reliefLevel(mPerPx, lat) - (o.small ? 1 : 0), zs = [zF, Math.max(RELIEF.minZ, zF - 3)]; st.level = zF;
        lens.forEach(function (L, i) {
          const Wn = reliefWindow(lon, lat, zs[i]), w0 = L.want;
          /* a window moves on only when the point in view has left its middle four tiles, so that standing on a tile edge does not make it flap */
          if (!w0 || w0.z !== Wn.z || Math.abs(Wn.ax - (w0.c0 + 2) + (Wn.ax - w0.c0 > Wn.n / 2 ? -Wn.n : Wn.ax - w0.c0 < -Wn.n / 2 ? Wn.n : 0)) > 0.8 || Math.abs(Wn.ay - (w0.r0 + 2)) > 0.8) L.want = Wn;
          const wn = L.want; if (L.ok && L.z === wn.z && L.c0 === wn.c0 && L.r0 === wn.r0) return;
          const ts = tilesOf(wn); let all = true, list = [];
          ts.forEach(function (q, s) { if (!q) return; if (!cache.has(key(q[0], q[1], q[2]))) { all = false; list.push([Math.hypot((s % K) + 0.5 - (wn.ax - wn.c0), Math.floor(s / K) + 0.5 - (wn.ay - wn.r0)), q]); } });
          if (all) { if (!built) { build(L, wn); built = true; } } else { list.sort(function (a, b) { return a[0] - b[0]; }); list.forEach(function (q) { ask(q[1][0], q[1][1], q[1][2]); }); }
        });
      }
      lens.forEach(function (L) { place(L, lon, lat); });
      const h = heightHere(), any = live && h != null;
      if (h != null) { if (!st.h0set) { st.h0 = h; st.h0set = true; } else st.h0 += (h - st.h0) * (1 - Math.exp(-dt * 5)); }
      st.k += ((any ? 1 : 0) - st.k) * (1 - Math.exp(-dt * (any ? 1.6 : 4))); if (st.k < 0.002 && !any) { st.k = 0; if (!live) st.h0set = false; }
      return st.k;
    },
    /* metres above the height of the point in view at a place, as the ground is drawn there (before any exaggeration) */
    at: function (lon, lat) {
      if (st.k <= 0) return 0; const q = function (L) { if (!L.ok) return null; const ax = ((((lon + 180) % 360) + 360) % 360) / 360 * L.n; let dx = ax - L.c0; if (dx > L.n / 2) dx -= L.n; else if (dx < -L.n / 2) dx += L.n; return { ok: true, data: L.data, base: L.base, fx: dx, fy: reliefRow(lat) * L.n - L.r0 }; };
      return reliefMix(q(lens[0]), q(lens[1]), st.h0);
    },
    state: function () { return { on: st.on && !st.down && st.k > 0.02, k: +st.k.toFixed(3), h0: Math.round(st.h0), level: st.level, fine: lens[0].ok ? lens[0].z : -1, coarse: lens[1].ok ? lens[1].z : -1, tiles: cache.size, jobs: st.jobs, built: st.built, ms: +st.ms.toFixed(1), down: st.down, fail: st.fail }; },
    /* between how many metres below and above the height of the point in view the drawn ground lies (ground outside the windows is drawn at that height itself) */
    span: function () { let lo = 0, hi = 0; if (st.k > 0) lens.forEach(function (L) { if (L.ok) { lo = Math.min(lo, L.lo - st.h0); hi = Math.max(hi, L.hi - st.h0); } }); return [lo, hi]; },
    h0: function () { return st.h0; }, k: function () { return st.k; }
  };
  return api;
}
