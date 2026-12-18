/* ------------------------------------------------------------------ street maps below the satellite imagery
   Past the 30 m Landsat mosaic the view goes on with a street map: OpenStreetMap data, served as vector tiles in the
   OpenMapTiles schema by OpenFreeMap, and drawn here in the page's own dark style. The tiles are Web Mercator: 2^z by 2^z
   tiles from 180°W, 85.05°N. A map tile on screen is 512 pixels; levels past 14 enlarge the data tiles of level 14. */
const STREETS = { json: 'https://tiles.openfreemap.org/planet', minZ: 10, maxZ: 17, dataZ: 14, px: 512 };
function mercX(lon) { return (lon + 180) / 360; }                        /* world coordinates 0..1: x eastward from the date line, y southward from 85.05°N */
function mercY(lat) { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
function mercLat(y) { return Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI; }
/* continuous map level at which one tile pixel covers q screen pixels; mPerPx is the ground size of a CSS pixel at this latitude */
function streetLevelFor(mPerPx, lat, q) { return Math.log2(78271.517 * Math.cos(lat * Math.PI / 180) / (mPerPx * q)); }
/* the block of map tiles a lens holds around a point: first column (unwrapped, so it may run past the date line), first row, and where the point sits in it */
function streetWindow(lon, lat, z, cols, rows) {
  const n = Math.pow(2, z), w = Math.min(cols, n), h = Math.min(rows, n);
  const ax = mercX(((lon + 180) % 360 + 360) % 360 - 180) * n, ay = mercY(Math.max(-85, Math.min(85, lat))) * n;
  const c0 = Math.floor(ax - w / 2 + 0.5), r0 = Math.max(0, Math.min(n - h, Math.floor(ay - h / 2 + 0.5)));
  return { z: z, n: n, c0: c0, r0: r0, cols: w, rows: h, ax: ax, ay: ay };
}

/* Everything that reads a vector tile and draws it. The function is self-contained because it also runs inside a worker, from its own source text. */
function streetKit() {
  const td = new TextDecoder(), PI = Math.PI;
  /* ---- reader for Mapbox vector tiles (protocol buffers): layers of features with packed tags and geometry ---- */
  function readTile(u8) {
    let p = 0; const layers = {}, end = u8.length;
    function vi() { let x = 0, s = 1, c; do { c = u8[p++]; x += (c & 127) * s; s *= 128; } while (c & 128); return x; }
    function skip(wt) { if (wt === 0) vi(); else if (wt === 1) p += 8; else if (wt === 2) { const l = vi(); p += l; } else if (wt === 5) p += 4; else throw new Error('vector tile: wire type ' + wt); }
    function str() { const l = vi(), s = td.decode(u8.subarray(p, p + l)); p += l; return s; }
    function value(e) {
      let v = null;
      while (p < e) {
        const k = vi(), f = k >>> 3, wt = k & 7;
        if (f === 1 && wt === 2) v = str();
        else if (f === 2 && wt === 5) { v = new DataView(u8.buffer, u8.byteOffset + p, 4).getFloat32(0, true); p += 4; }
        else if (f === 3 && wt === 1) { v = new DataView(u8.buffer, u8.byteOffset + p, 8).getFloat64(0, true); p += 8; }
        else if ((f === 4 || f === 5) && wt === 0) v = vi();
        else if (f === 6 && wt === 0) { const z = vi(); v = z % 2 ? -(z + 1) / 2 : z / 2; }
        else if (f === 7 && wt === 0) v = !!vi();
        else skip(wt);
      }
      p = e; return v;
    }
    function feature(e) {
      const F = { type: 0, tags: null, g: null };
      while (p < e) {
        const k = vi(), f = k >>> 3, wt = k & 7;
        if (f === 2 && wt === 2) { const l = vi(), ee = p + l, t = []; while (p < ee) t.push(vi()); F.tags = t; }
        else if (f === 3 && wt === 0) F.type = vi();
        else if (f === 4 && wt === 2) { const l = vi(); F.g = [p, p + l]; p += l; }
        else skip(wt);
      }
      p = e; return F;
    }
    function layer(e) {
      const L = { name: '', extent: 4096, keys: [], values: [], feats: [] };
      while (p < e) {
        const k = vi(), f = k >>> 3, wt = k & 7;
        if (f === 1 && wt === 2) L.name = str();
        else if (f === 2 && wt === 2) { const l = vi(); L.feats.push(feature(p + l)); }
        else if (f === 3 && wt === 2) L.keys.push(str());
        else if (f === 4 && wt === 2) { const l = vi(); L.values.push(value(p + l)); }
        else if (f === 5 && wt === 0) L.extent = vi() || 4096;
        else skip(wt);
      }
      p = e; return L;
    }
    while (p < end) { const k = vi(), f = k >>> 3, wt = k & 7; if (f === 3 && wt === 2) { const l = vi(), L = layer(p + l); layers[L.name] = L; } else skip(wt); }
    return layers;
  }
  function props(L, F) { const o = {}, t = F.tags; if (t) for (let i = 0; i + 1 < t.length; i += 2) o[L.keys[t[i]]] = L.values[t[i + 1]]; return o; }
  /* geometry is a run of commands (move, line, close) with zigzag-coded steps; these walk it without building arrays */
  function box(u8, g) {
    let p = g[0], x = 0, y = 0, b, s, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0; const e = g[1];
    while (p < e) {
      let c = 0; s = 0; do { b = u8[p++]; c |= (b & 127) << s; s += 7; } while (b & 128);
      const id = c & 7; let k = c >>> 3; if (id === 7) continue; if (id !== 1 && id !== 2) break;
      while (k-- > 0 && p < e) {
        let v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); x += (v >>> 1) ^ -(v & 1);
        v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); y += (v >>> 1) ^ -(v & 1);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; n++;
      }
    }
    return [x0, y0, x1, y1, n];
  }
  function trace(ctx, u8, g, sc, ox, oy) {
    let p = g[0], x = 0, y = 0, b, s; const e = g[1];
    while (p < e) {
      let c = 0; s = 0; do { b = u8[p++]; c |= (b & 127) << s; s += 7; } while (b & 128);
      const id = c & 7; let k = c >>> 3; if (id === 7) { ctx.closePath(); continue; } if (id !== 1 && id !== 2) break;
      while (k-- > 0 && p < e) {
        let v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); x += (v >>> 1) ^ -(v & 1);
        v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); y += (v >>> 1) ^ -(v & 1);
        if (id === 1) ctx.moveTo(ox + x * sc, oy + y * sc); else ctx.lineTo(ox + x * sc, oy + y * sc);
      }
    }
  }
  function polylines(u8, g) {
    const out = []; let cur = null, p = g[0], x = 0, y = 0, b, s; const e = g[1];
    while (p < e) {
      let c = 0; s = 0; do { b = u8[p++]; c |= (b & 127) << s; s += 7; } while (b & 128);
      const id = c & 7; let k = c >>> 3; if (id === 7) continue; if (id !== 1 && id !== 2) break;
      while (k-- > 0 && p < e) {
        let v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); x += (v >>> 1) ^ -(v & 1);
        v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); y += (v >>> 1) ^ -(v & 1);
        if (id === 1) { cur = [[x, y]]; out.push(cur); } else if (cur) cur.push([x, y]);
      }
    }
    return out;
  }

  /* ---- one pass over a data tile: sort its features into the groups the style draws, and collect its names ---- */
  const ROAD = { motorway: 7, trunk: 6, primary: 5, secondary: 4, tertiary: 3, minor: 2, busway: 2, raceway: 2, service: 1, track: 0, path: 0 };
  const GREEN = { wood: 1, grass: 1, wetland: 1 }, GREENUSE = { cemetery: 1, pitch: 1, playground: 1, zoo: 1 }, INST = { school: 1, university: 1, college: 1, hospital: 1, kindergarten: 1, library: 1 };
  function emptyTile(z, x, y) {
    return { z: z, x: x, y: y, u8: null, park: [], green: [], sand: [], ice: [], inst: [], water: [], ww: [[], []], apron: [], air: [[], []], ped: [], pier: [],
      bld: [[], [], [], []], road: [[], [], [], [], [], [], [], []], tun: [[], [], [], [], [], [], [], []], rail: [], tram: [], ferry: [], count: 0,
      labels: { place: [], road: [], poi: [], water: [] } };
  }
  function prepare(u8, z, x, y, lang) {
    const T = emptyTile(z, x, y); let L;
    try { L = readTile(u8); } catch (e) { return T; }
    T.u8 = u8;
    function put(arr, lay, F) { const b = box(u8, F.g); if (b[4] > 0) { arr.push({ g: F.g, b: b, e: lay.extent }); T.count++; } }
    function each(name, fn) { const lay = L[name]; if (lay) for (let i = 0; i < lay.feats.length; i++) { const F = lay.feats[i]; if (F.g) fn(lay, F, props(lay, F)); } }
    each('landcover', function (lay, F, p) { if (F.type !== 3) return; if (GREEN[p.class]) put(T.green, lay, F); else if (p.class === 'sand') put(T.sand, lay, F); else if (p.class === 'ice') put(T.ice, lay, F); });
    each('park', function (lay, F) { if (F.type === 3) put(T.park, lay, F); });
    each('landuse', function (lay, F, p) { if (F.type !== 3) return; if (GREENUSE[p.class]) put(T.green, lay, F); else if (INST[p.class]) put(T.inst, lay, F); });
    each('water', function (lay, F, p) { if (F.type === 3 && p.brunnel !== 'tunnel') put(T.water, lay, F); });
    each('waterway', function (lay, F, p) { if (F.type === 2 && p.brunnel !== 'tunnel') put(T.ww[p.class === 'river' || p.class === 'canal' ? 1 : 0], lay, F); });
    each('aeroway', function (lay, F, p) { if (F.type === 3) put(T.apron, lay, F); else if (F.type === 2) put(T.air[p.class === 'runway' ? 1 : 0], lay, F); });
    each('building', function (lay, F, p) { if (F.type !== 3) return; const h = +p.render_height || 0; put(T.bld[h < 12 ? 0 : h < 35 ? 1 : h < 90 ? 2 : 3], lay, F); });
    each('transportation', function (lay, F, p) {
      const c = p.class || '';
      if (F.type === 3) { put(c === 'pier' ? T.pier : T.ped, lay, F); return; }
      if (F.type !== 2 || c.indexOf('_construction') > 0) return;
      const tun = p.brunnel === 'tunnel';
      if (c === 'rail') { if (!tun) put(T.rail, lay, F); }
      else if (c === 'transit') { if (!tun) put(T.tram, lay, F); }
      else if (c === 'ferry') put(T.ferry, lay, F);
      else if (c === 'pier') put(T.road[0], lay, F);
      else if (ROAD[c] !== undefined) { const i = p.ramp ? Math.max(Math.min(2, ROAD[c]), ROAD[c] - 1) : ROAD[c]; put((tun ? T.tun : T.road)[i], lay, F); }
    });
    /* names: the reader's language where the data has it, else the local name */
    const n = Math.pow(2, z);
    function lonOf(lay, px) { return (x + px / lay.extent) / n * 360 - 180; }
    function latOf(lay, py) { return Math.atan(Math.sinh(PI * (1 - 2 * (y + py / lay.extent) / n))) * 180 / PI; }
    function name(p) { return String((lang && p['name:' + lang]) || (lang === 'en' ? (p.name_en || p['name:latin']) : '') || p.name || p['name:latin'] || ''); }
    function inside(lay, q) { return q && q[0] >= 0 && q[1] >= 0 && q[0] < lay.extent && q[1] < lay.extent; }
    function first(F) { const q = polylines(u8, F.g); return q.length ? q[0][0] : null; }
    const LB = T.labels;
    each('place', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p); if (s && inside(lay, q)) LB.place.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, String(p.class || ''), +p.rank || 99]); });
    each('aerodrome_label', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p); if (s && inside(lay, q)) LB.place.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, 'airport', 2]); });
    each('poi', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p), r = +p.rank || 99; if (s && r <= 60 && inside(lay, q)) LB.poi.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, String(p.class || ''), r]); });
    each('mountain_peak', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p); if (s && inside(lay, q)) LB.poi.push([lonOf(lay, q[0]), latOf(lay, q[1]), s + (p.ele ? ' ' + Math.round(+p.ele).toLocaleString('en-US') + ' m' : ''), 'peak', Math.min(5, +p.rank || 5)]); });
    each('water_name', function (lay, F, p) {
      const s = name(p); if (!s) return; let q = null;
      if (F.type === 1) q = first(F); else if (F.type === 2) { const ln = polylines(u8, F.g)[0]; if (ln) q = ln[ln.length >> 1]; }
      if (inside(lay, q)) LB.water.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, String(p.class || '')]);
    });
    each('transportation_name', function (lay, F, p) {
      const s = name(p), ci = ROAD[p.class]; if (F.type !== 2 || !s || ci === undefined) return;
      const lines = polylines(u8, F.g);
      for (let li = 0; li < lines.length; li++) {
        const ln = lines[li], seg = []; let len = 0;
        for (let i = 1; i < ln.length; i++) { const d = Math.hypot(ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1]); seg.push(d); len += d; }
        if (len < 24) continue;
        const at = function (dist) {                    /* the point this far along the line */
          let i = 0, d = Math.max(0, Math.min(len, dist)); while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
          const t = seg[i] > 0 ? d / seg[i] : 0; return [ln[i][0] + (ln[i + 1][0] - ln[i][0]) * t, ln[i][1] + (ln[i + 1][1] - ln[i][1]) * t];
        };
        const m = at(len / 2); if (!inside(lay, m)) continue;
        const h = Math.min(len * 0.45, lay.extent * 0.06), a = at(len / 2 - h), b = at(len / 2 + h), la = latOf(lay, m[1]);
        LB.road.push([s, ci, lonOf(lay, m[0]), la, lonOf(lay, a[0]), latOf(lay, a[1]), lonOf(lay, b[0]), latOf(lay, b[1]), len / lay.extent * 40075016.686 / n * Math.cos(la * PI / 180)]);
      }
    });
    LB.place.sort(function (a, b) { return a[4] - b[4]; }); LB.place.length = Math.min(LB.place.length, 70);
    LB.poi.sort(function (a, b) { return a[4] - b[4]; }); LB.poi.length = Math.min(LB.poi.length, 400);
    LB.water.length = Math.min(LB.water.length, 24);
    LB.road.sort(function (a, b) { return b[1] - a[1] || b[8] - a[8]; });
    const seen = {}; LB.road = LB.road.filter(function (r) { seen[r[0]] = (seen[r[0]] || 0) + 1; return seen[r[0]] <= 2; }).slice(0, 150);
    return T;
  }

  /* ---- the style: a dark map with pale blue buildings, warm main roads and cool side streets ----
     Road widths follow the real road once the map is close enough; farther out they are thin bright lines. */
  const BRIGHT = [[53, 102, 106], [74, 93, 130], [127, 149, 184], [182, 203, 234], [219, 232, 250], [255, 226, 172], [255, 208, 133], [255, 193, 95]];
  const SLAB = [[61, 111, 115], [44, 59, 87], [52, 70, 106], [62, 84, 128], [72, 96, 143], [124, 106, 60], [147, 120, 58], [168, 134, 52]];
  const MINW = [0.5, 0.5, 0.85, 1.25, 1.6, 2.0, 2.3, 2.6], REALW = [2.2, 4.5, 7.5, 11, 14, 18, 22, 26];
  function render(ctx, T, zv, x, y) {
    const S = 512, k = Math.pow(2, zv - T.z), ox = -(x - T.x * k) * S, oy = -(y - T.y * k) * S;
    const lat = Math.atan(Math.sinh(PI * (1 - 2 * (y + 0.5) / Math.pow(2, zv)))), mpt = 78271.517 * Math.cos(lat) / Math.pow(2, zv);   /* metres per map pixel */
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash([]);
    if (!T.u8) return;
    function path(arr, m) {
      let c = 0; ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i], sc = S * k / it.e, b = it.b;
        if (b[2] * sc + ox < -m || b[0] * sc + ox > S + m || b[3] * sc + oy < -m || b[1] * sc + oy > S + m) continue;
        trace(ctx, T.u8, it.g, sc, ox, oy); c++;
      }
      return c;
    }
    function fill(arr, style) { if (arr.length && path(arr, 2)) { ctx.fillStyle = style; ctx.fill(); } }
    function stroke(arr, style, w, dash) { if (arr.length && path(arr, w + 2)) { ctx.strokeStyle = style; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash); ctx.stroke(); if (dash) ctx.setLineDash([]); } }
    fill(T.park, 'rgba(46,118,82,0.14)'); fill(T.green, 'rgba(46,118,82,0.30)'); fill(T.sand, 'rgba(214,196,150,0.16)'); fill(T.ice, 'rgba(225,238,255,0.30)'); fill(T.inst, 'rgba(150,140,205,0.07)');
    fill(T.water, 'rgba(13,47,82,0.94)');
    stroke(T.ww[0], 'rgba(23,80,127,0.9)', Math.max(0.6, Math.min(6, 2.5 / mpt))); stroke(T.ww[1], 'rgba(23,80,127,0.95)', Math.max(1.1, Math.min(30, 9 / mpt)));
    fill(T.apron, 'rgba(120,140,185,0.16)'); stroke(T.air[0], 'rgb(74,90,128)', Math.max(0.8, 18 / mpt)); stroke(T.air[1], 'rgb(98,114,152)', Math.max(1.6, 45 / mpt));
    fill(T.ped, 'rgba(150,172,205,0.10)'); fill(T.pier, 'rgba(60,76,108,0.9)');
    if (zv >= 13) for (let h = 0; h < 4; h++) {                          /* taller buildings are drawn lighter */
      if (!T.bld[h].length || !path(T.bld[h], 2)) continue;
      ctx.fillStyle = 'rgba(122,156,212,' + ((zv <= 14 ? 0.15 : 0.19) + h * 0.05).toFixed(3) + ')'; ctx.fill();
      if (zv >= 15) { ctx.strokeStyle = 'rgba(176,208,255,' + (zv === 15 ? 0.30 : zv === 16 ? 0.50 : 0.62) + ')'; ctx.lineWidth = zv === 15 ? 0.5 : zv === 16 ? 0.8 : 1; ctx.stroke(); }
    }
    const W = [], K = [], C = [];
    for (let i = 0; i < 8; i++) {
      const w = Math.max(MINW[i], REALW[i] / mpt * 0.9), t = Math.max(0, Math.min(1, (w - 2.6) / 4)), a = BRIGHT[i], b = SLAB[i];
      W.push(w); K.push(t); C.push(Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t));
    }
    for (let i = 1; i < 8; i++) if (W[i] > 1.2) stroke(T.tun[i], 'rgba(' + C[i] + ',0.28)', W[i], [W[i] * 1.6, W[i] * 1.6]);
    for (let i = 0; i < 8; i++) if (W[i] > 3) stroke(T.road[i], 'rgba(8,14,26,0.9)', W[i] + 2.2);
    for (let i = 3; i < 8; i++) if (K[i] < 0.6) stroke(T.road[i], 'rgba(' + C[i] + ',' + (0.17 * (1 - K[i])).toFixed(3) + ')', W[i] * 3.4);
    for (let i = 0; i < 8; i++) stroke(T.road[i], 'rgb(' + C[i] + ')', W[i], i === 0 && W[i] < 2.5 ? [2, 2.5] : null);
    const rw = Math.max(0.9, Math.min(2.2, 3 / mpt));
    stroke(T.rail, 'rgb(168,149,224)', rw, [rw * 4.5, rw * 3]); stroke(T.tram, 'rgba(168,149,224,0.7)', rw * 0.8, [rw * 3, rw * 2.5]);
    stroke(T.ferry, 'rgba(90,150,210,0.55)', 0.8, [4, 4]);
  }
  return { readTile: readTile, props: props, box: box, polylines: polylines, prepare: prepare, emptyTile: emptyTile, render: render };
}

/* The tile engine: fetches and keeps the data tiles, draws map tiles on request, and hands back their pixels and names.
   It runs in a worker where the browser allows, so the page stays smooth while a dense city is drawn. */
function streetEngine(kit, post, makeCanvas) {
  let tpl = null, lang = 'en', cap = 28, busy = false, cv = null, ctx = null;
  const clock = function () { return typeof performance !== 'undefined' ? performance.now() : Date.now(); };
  const tiles = new Map(), loading = new Map(), jobs = new Map();
  function getData(z, x, y) {
    const key = z + '/' + x + '/' + y;
    if (tiles.has(key)) { const t = tiles.get(key); tiles.delete(key); tiles.set(key, t); return Promise.resolve(t); }
    if (loading.has(key)) return loading.get(key);
    const url = tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    const p = fetch(url).then(function (r) {
      if (r.status === 204 || r.status === 404) return null;              /* no data here: an empty tile, not a failure */
      if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer();
    }).then(function (ab) {
      if (!ab || !ab.byteLength) return null;
      const u8 = new Uint8Array(ab);
      if (u8[0] === 0x1f && u8[1] === 0x8b && typeof DecompressionStream !== 'undefined') return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
      return u8;
    }).then(function (u8) {
      const t = u8 ? kit.prepare(u8, z, x, y, lang) : kit.emptyTile(z, x, y);
      loading.delete(key); tiles.set(key, t); while (tiles.size > cap) tiles.delete(tiles.keys().next().value); return t;
    }, function (e) { loading.delete(key); throw e; });
    loading.set(key, p); return p;
  }
  function dataOf(zv, x, y) { const dz = Math.max(0, zv - 14), n = Math.pow(2, zv - dz), dx = Math.floor(x / Math.pow(2, dz)); return [zv - dz, ((dx % n) + n) % n, Math.floor(y / Math.pow(2, dz))]; }
  function pump() {
    if (busy || !jobs.size || !tpl) return;
    let job = null; jobs.forEach(function (j) { if (!job || j.prio < job.prio) job = j; });
    busy = true; const d = dataOf(job.zv, job.x, job.y);
    /* tiles of the next jobs start downloading while this one is drawn */
    let ahead = 0; jobs.forEach(function (j) { if (j !== job && ahead < 3 && loading.size < 4) { const q = dataOf(j.zv, j.x, j.y); if (!tiles.has(q.join('/'))) { getData(q[0], q[1], q[2]).catch(function () {}); ahead++; } } });
    getData(d[0], d[1], d[2]).then(function (T) {
      if (!jobs.has(job.id)) return;                                      /* cancelled while its data loaded */
      jobs.delete(job.id);
      if (!cv) { cv = makeCanvas(512, 512); ctx = cv.getContext('2d', { willReadFrequently: true }); }
      const n = Math.pow(2, job.zv), xw = ((job.x % n) + n) % n, t0 = clock();
      kit.render(ctx, T, job.zv, xw, job.y);
      const px = ctx.getImageData(0, 0, 512, 512).data;
      post({ t: 'tile', id: job.id, ok: true, px: px.buffer, features: T.count, ms: clock() - t0 }, [px.buffer]);
    }).catch(function () { if (jobs.delete(job.id)) post({ t: 'tile', id: job.id, ok: false }); })
      .then(function () { busy = false; pump(); });
  }
  return function handle(m) {
    if (m.t === 'init') {
      lang = m.lang || 'en'; cap = m.cap || 28;
      if (m.tpl) { tpl = m.tpl; post({ t: 'ready', ok: true }); pump(); return; }
      fetch(m.json).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (j) {
        if (!j || !j.tiles || !j.tiles[0]) throw new Error('no tile address');
        tpl = j.tiles[0]; post({ t: 'ready', ok: true, maxzoom: j.maxzoom }); pump();
      }).catch(function (e) { post({ t: 'ready', ok: false, why: String(e && e.message || e) }); });
    } else if (m.t === 'tile') { jobs.set(m.id, m); pump(); }
    else if (m.t === 'prio') { const j = jobs.get(m.id); if (j) j.prio = m.prio; }
    else if (m.t === 'cancel') jobs.delete(m.id);
    else if (m.t === 'labels') {
      if (!tpl) { post({ t: 'labels', key: m.key, ok: false }); return; }
      getData(m.z, m.x, m.y).then(function (T) { post({ t: 'labels', key: m.key, ok: true, labels: T.labels }); }, function () { post({ t: 'labels', key: m.key, ok: false }); });
    }
  };
}

/* The page's side of the engine: starts it (in a worker if possible), and matches answers to requests. */
function streetService(o) {
  const S = { ok: false, failed: false, worker: false, pending: new Map(), labelCb: new Map(), next: 1, done: 0, errors: 0, features: 0, ms: 0, msMax: 0 };
  let send = null;
  function onMsg(m) {
    if (m.t === 'ready') { S.ok = !!m.ok; S.failed = !m.ok; if (o.onReady) o.onReady(S.ok); }
    else if (m.t === 'tile') {
      const cb = S.pending.get(m.id); S.pending.delete(m.id);
      if (m.ok) { S.done++; S.errors = 0; S.features = m.features || 0; S.ms += ((m.ms || 0) - S.ms) * 0.2; S.msMax = Math.max(S.msMax, m.ms || 0); } else S.errors++;
      if (cb) cb(m.ok ? new Uint8Array(m.px) : null);
    } else if (m.t === 'labels') { const cb = S.labelCb.get(m.key); S.labelCb.delete(m.key); if (cb) cb(m.ok ? m.labels : null); }
  }
  function inline() {
    const handle = streetEngine(streetKit(), function (m) { setTimeout(function () { onMsg(m); }, 0); }, function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
    send = function (m) { handle(m); }; S.worker = false;
  }
  try {
    if (o.noWorker || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') throw new Error('no worker');
    const src = 'const kit = (' + streetKit.toString() + ')();\nconst handle = (' + streetEngine.toString() + ')(kit, function (m, tr) { self.postMessage(m, tr || []); }, function (w, h) { return new OffscreenCanvas(w, h); });\nself.onmessage = function (e) { handle(e.data); };';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = function (e) { onMsg(e.data); };
    w.onerror = function () { if (!S.ok && !S.failed) { inline(); init(); } };   /* a worker that cannot start: draw on the page instead */
    send = function (m) { w.postMessage(m); }; S.worker = true;
  } catch (e) { inline(); }
  function init() { send({ t: 'init', json: o.json, tpl: o.tpl || null, lang: o.lang || 'en', cap: o.small ? 16 : 28 }); }
  init();
  S.retry = function () { if (S.failed) { S.failed = false; init(); } };       /* the map server did not answer the first time: ask again */
  S.request = function (zv, x, y, prio, cb) { const id = S.next++; S.pending.set(id, cb); send({ t: 'tile', id: id, zv: zv, x: x, y: y, prio: prio }); return id; };
  S.prio = function (id, prio) { if (S.pending.has(id)) send({ t: 'prio', id: id, prio: prio }); };
  S.cancel = function (id) { if (S.pending.delete(id)) send({ t: 'cancel', id: id }); };
  S.labels = function (z, x, y, cb) { const key = z + '/' + x + '/' + y; if (S.labelCb.has(key)) return; S.labelCb.set(key, cb); send({ t: 'labels', key: key, z: z, x: x, y: y }); };
  return S;
}
