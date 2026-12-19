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
  /* Landmarks: a point of interest whose name the map carries in many languages is a place the world knows. These kinds may be named
     as landmarks; the second list may also lend their fame to the building they stand in, which is then drawn in a warmer colour. */
  const LMARK = { attraction: 1.1, castle: 1.3, monument: 1, museum: 1.1, town_hall: 0.9, stadium: 1.2, zoo: 1, theme_park: 1.1, park: 0.9, place_of_worship: 1, theatre: 0.8, art_gallery: 0.8, college: 0.7, library: 0.9,
    railway: 0.6, aerialway: 0.8, harbor: 0.8, cemetery: 0.6, cinema: 0.6, garden: 0.7, aquarium: 1, lodging: 0.5, hospital: 0.8 };   /* how much each kind counts when the best known are chosen */
  /* letters outside the Latin ones (and their marks, signs and punctuation) */
  const OTHER = /[^\u0000-\u024F\u0300-\u036F\u1E00-\u1EFF\u2000-\u206F\u2100-\u214F]/;
  const SPELL = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
    'ө': 'o', 'ү': 'u', 'і': 'i', 'ї': 'yi', 'є': 'ye', 'ґ': 'g', 'қ': 'q', 'ғ': 'gh', 'ң': 'ng', 'ұ': 'u', 'һ': 'h', 'ә': 'a', 'ј': 'j', 'љ': 'lj', 'њ': 'nj', 'ћ': 'c', 'ђ': 'dj', 'џ': 'dz', 'ў': 'w', '№': 'No.',
    'α': 'a', 'β': 'v', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o', 'ά': 'a', 'έ': 'e', 'ή': 'i', 'ί': 'i', 'ό': 'o', 'ύ': 'y', 'ώ': 'o', 'ϊ': 'i', 'ϋ': 'y', 'ΐ': 'i', 'ΰ': 'y' };
  const HAN_I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'], HAN_V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'],
    HAN_F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];   /* Hangul: the first, middle and last sound of a syllable */
  const LBUILD = { attraction: 1, castle: 1, monument: 1, museum: 1, town_hall: 1, stadium: 1, place_of_worship: 1, theatre: 1, art_gallery: 1, library: 1, cinema: 1, aquarium: 1, lodging: 1, railway: 1 };
  /* places of worship, of burial and remembrance, and royal houses: named and built like other landmarks, but the arcade plays no game on them */
  const QUIET = { place_of_worship: 1, cemetery: 1, grave_yard: 1, monument: 1, memorial: 1, tomb: 1, mausoleum: 1, castle: 1, palace: 1, shrine: 1, wayside_shrine: 1, monastery: 1, battlefield: 1 };
  function emptyTile(z, x, y) {
    return { z: z, x: x, y: y, u8: null, park: [], green: [], sand: [], ice: [], inst: [], water: [], ww: [[], []], apron: [], air: [[], []], ped: [], pier: [],
      bld: [[], [], [], []], road: [[], [], [], [], [], [], [], []], tun: [[], [], [], [], [], [], [], []], rail: [], tram: [], ferry: [], count: 0,
      marks: [], labels: { place: [], road: [], poi: [], water: [], lm: [], runways: [], grid: null } };
  }
  function prepare(u8, z, x, y, lang) {
    const T = emptyTile(z, x, y); let L;
    try { L = readTile(u8); } catch (e) { return T; }
    T.u8 = u8;
    function put(arr, lay, F) { const b = box(u8, F.g); if (b[4] > 0) { const it = { g: F.g, b: b, e: lay.extent }; arr.push(it); T.count++; return it; } return null; }
    function each(name, fn) { const lay = L[name]; if (lay) for (let i = 0; i < lay.feats.length; i++) { const F = lay.feats[i]; if (F.g) fn(lay, F, props(lay, F)); } }
    each('landcover', function (lay, F, p) { if (F.type !== 3) return; if (GREEN[p.class]) put(T.green, lay, F); else if (p.class === 'sand') put(T.sand, lay, F); else if (p.class === 'ice') put(T.ice, lay, F); });
    each('park', function (lay, F) { if (F.type === 3) put(T.park, lay, F); });
    each('landuse', function (lay, F, p) { if (F.type !== 3) return; if (GREENUSE[p.class]) put(T.green, lay, F); else if (INST[p.class]) put(T.inst, lay, F); });
    each('water', function (lay, F, p) { if (F.type === 3 && p.brunnel !== 'tunnel') put(T.water, lay, F); });
    each('waterway', function (lay, F, p) { if (F.type === 2 && p.brunnel !== 'tunnel') put(T.ww[p.class === 'river' || p.class === 'canal' ? 1 : 0], lay, F); });
    each('aeroway', function (lay, F, p) { if (F.type === 3) put(T.apron, lay, F); else if (F.type === 2) put(T.air[p.class === 'runway' ? 1 : 0], lay, F); });
    each('building', function (lay, F, p) {
      if (F.type !== 3) return; const h = +p.render_height || 0, it = put(T.bld[h < 12 ? 0 : h < 35 ? 1 : h < 90 ? 2 : 3], lay, F);
      if (it) { it.h = h; it.mh = +p.render_min_height || 0; it.hide = !!p.hide_3d; it.col = typeof p.colour === 'string' ? p.colour : null; }
    });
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
    /* A name that the data gives in no Latin letters: Cyrillic, Greek and Hangul are spelled out letter by letter (roughly: no rules of sound are applied);
       a name in any other writing comes back empty, and a thing without a name gets no label. So the English map shows no writing a reader of English cannot read. */
    function latin(s) {
      if (!OTHER.test(s)) return s; let out = '', first = true;
      for (const ch of s) {
        const c = ch.codePointAt(0), lo = ch.toLowerCase(); let t = null;
        if (c >= 0xAC00 && c <= 0xD7A3) { const k = c - 0xAC00; t = HAN_I[(k / 588) | 0] + HAN_V[((k % 588) / 28) | 0] + HAN_F[k % 28]; if (first) t = t.charAt(0).toUpperCase() + t.slice(1); }
        else if (SPELL[lo] != null) { t = SPELL[lo]; if (ch !== lo) t = t.charAt(0).toUpperCase() + t.slice(1); }
        if (t == null) { out += ch; first = !/[A-Za-z0-9]/.test(ch); } else { out += t; first = false; }
      }
      return OTHER.test(out) ? '' : out.replace(/\s+/g, ' ').trim();
    }
    /* names: in English where the data has an English name, else the name in Latin letters (the local name, or the data's own spelling-out of it), else the local name.
       Another language can be asked for (?lang=ko): then that language where the data has it, else the local name */
    const n = Math.pow(2, z);
    function lonOf(lay, px) { return (x + px / lay.extent) / n * 360 - 180; }
    function latOf(lay, py) { return Math.atan(Math.sinh(PI * (1 - 2 * (y + py / lay.extent) / n))) * 180 / PI; }
    function name(p) { const s = String((lang && p['name:' + lang]) || (lang === 'en' ? (p['name:latin'] || p.name_en) : '') || p.name || p['name:latin'] || ''); return lang === 'en' ? latin(s) : s; }
    function inside(lay, q) { return q && q[0] >= 0 && q[1] >= 0 && q[0] < lay.extent && q[1] < lay.extent; }
    function first(F) { const q = polylines(u8, F.g); return q.length ? q[0][0] : null; }
    const LB = T.labels;
    each('place', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p); if (s && inside(lay, q)) LB.place.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, String(p.class || ''), +p.rank || 99]); });
    each('aerodrome_label', function (lay, F, p) { const q = F.type === 1 ? first(F) : null, s = name(p); if (s && inside(lay, q)) LB.place.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, 'airport', 2]); });
    each('poi', function (lay, F, p) {
      const q = F.type === 1 ? first(F) : null, s = name(p); if (!s || !q) return;
      const r = +p.rank || 99, c = String(p.class || ''), sub = String(p.subclass || ''), own = inside(lay, q), fx = q[0] / lay.extent, fy = q[1] / lay.extent;
      if (own && r <= 60) LB.poi.push([lonOf(lay, q[0]), latOf(lay, q[1]), s, c, r, 0, fx, fy]);   /* [5]: the height of the roof it stands under, known once the footprints are */
      let fame = 0; for (const k in p) if (k.charCodeAt(4) === 58 && k.slice(0, 5) === 'name:' && k !== 'name:latin' && k !== 'name:nonlatin') fame++;
      const w = c === 'grocery' ? (sub === 'marketplace' ? 0.8 : 0) : c === 'railway' && sub === 'station' ? 1 : c === 'art_gallery' && sub === 'artwork' ? 0.5 : LMARK[c] || 0;
      if (fame * w >= (c === 'railway' ? 3 : 5) && fx > -0.02 && fy > -0.02 && fx < 1.02 && fy < 1.02)   /* a name in two or three languages is the rule, not fame */
        T.marks.push({ x: fx, y: fy, own: own, name: s, fame: fame, score: Math.round(fame * w * 10) / 10, rail: c === 'railway' ? 1 : 0, lon: lonOf(lay, q[0]), lat: latOf(lay, q[1]), label: null, calm: QUIET[c] || QUIET[sub] ? 1 : 0,
          build: fame >= 10 && !!LBUILD[c] && !(c === 'railway' && sub !== 'station') && !(c === 'art_gallery' && sub === 'artwork') });
    });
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
    /* the tile's landmarks, the best known first: [lon, lat, name, score, height of the roof to stand on, 1 for a railway or subway station] */
    const known = {}; T.marks.sort(function (a, b) { return b.score - a.score; });
    T.marks.forEach(function (m) { if (m.own && !known[m.name] && LB.lm.length < 40) { known[m.name] = 1; m.label = [m.lon, m.lat, m.name, m.score, 0, m.rail]; LB.lm.push(m.label); } });
    /* for the arcade: the runways of the tile (two ends each), and whether its streets form a grid */
    each('aeroway', function (lay, F, p) {
      if (F.type !== 2 || p.class !== 'runway') return; const ln = polylines(u8, F.g)[0]; if (!ln || ln.length < 2) return;
      const a = ln[0], b = ln[ln.length - 1]; LB.runways.push([lonOf(lay, a[0]), latOf(lay, a[1]), lonOf(lay, b[0]), latOf(lay, b[1])]);
    });
    if (z === 14) {                                 /* a grid: most of the road length runs along two directions at right angles */
      const bins = new Float64Array(36), turn = new Float64Array(36); let total = 0, best = 0, at = 0;
      each('transportation', function (lay, F, p) {
        if (F.type !== 2 || !(ROAD[p.class] >= 2) || p.brunnel === 'tunnel') return; const L = polylines(u8, F.g);
        for (let a = 0; a < L.length; a++) for (let b = 1; b < L[a].length; b++) {
          const dx = L[a][b][0] - L[a][b - 1][0], dy = L[a][b][1] - L[a][b - 1][1], len = Math.hypot(dx, dy); if (len < 8) continue;
          let ang = Math.atan2(-dy, dx) * 180 / PI % 90; if (ang < 0) ang += 90; const bi = Math.min(35, Math.floor(ang / 2.5)); bins[bi] += len; turn[bi] += ang * len; total += len;
        }
      });
      for (let i = 0; i < 36; i++) { const w = bins[(i + 34) % 36] + bins[(i + 35) % 36] + bins[i] + bins[(i + 1) % 36] + bins[(i + 2) % 36]; if (w > best) { best = w; at = i; } }
      if (total > 0) {                             /* direction (degrees from east, 0 to 90: the mean within the best window), share of the length, length in tile units */
        let sa = 0; for (let j = at - 2; j <= at + 2; j++) { const jj = (j + 36) % 36; sa += turn[jj] + (j < 0 ? -90 : j > 35 ? 90 : 0) * bins[jj]; }
        LB.grid = [Math.round(((sa / best) % 90 + 90) % 90 * 10) / 10, Math.round(best / total * 100) / 100, Math.round(total)];
      }
    }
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

  /* ---- buildings in three dimensions: each footprint lifted to its height, as triangles ----
     Roofs are cut into triangles by ear clipping, after Mapbox's earcut (https://github.com/mapbox/earcut): holes are first joined
     to the outline by a bridge, then ears are cut off one by one; three fallbacks deal with untidy outlines.

     earcut: ISC License. Copyright (c) 2016, Mapbox.
     Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided
     that the above copyright notice and this permission notice appear in all copies.
     THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED
     WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR
     CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT,
     NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE. */
  function ecNode(i, x, y, last) { const p = { i: i, x: x, y: y, prev: null, next: null, st: false }; if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; } return p; }
  function ecDrop(p) { p.next.prev = p.prev; p.prev.next = p.next; }
  function ecRingArea(d, s, e) { let sum = 0; for (let i = s, j = e - 2; i < e; i += 2) { sum += (d[j] - d[i]) * (d[i + 1] + d[j + 1]); j = i; } return sum; }
  function ecArea(p, q, r) { return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); }
  function ecSame(a, b) { return a.x === b.x && a.y === b.y; }
  function ecList(d, s, e, cw) {
    let last = null;
    if (cw === (ecRingArea(d, s, e) > 0)) for (let i = s; i < e; i += 2) last = ecNode(i >> 1, d[i], d[i + 1], last);
    else for (let i = e - 2; i >= s; i -= 2) last = ecNode(i >> 1, d[i], d[i + 1], last);
    if (last && ecSame(last, last.next)) { ecDrop(last); last = last.next; }
    return last;
  }
  function ecFilter(start, end) {
    if (!start) return start; if (!end) end = start;
    let p = start, again;
    do { again = false; if (!p.st && (ecSame(p, p.next) || ecArea(p.prev, p, p.next) === 0)) { ecDrop(p); p = end = p.prev; if (p === p.next) break; again = true; } else p = p.next; } while (again || p !== end);
    return end;
  }
  function ecInTri(ax, ay, bx, by, cx, cy, px, py) { return (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py); }
  function ecIsEar(ear) {
    const a = ear.prev, b = ear, c = ear.next; if (ecArea(a, b, c) >= 0) return false;
    const ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y, x0 = Math.min(ax, bx, cx), y0 = Math.min(ay, by, cy), x1 = Math.max(ax, bx, cx), y1 = Math.max(ay, by, cy);
    let p = c.next;
    while (p !== a) { if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && ecInTri(ax, ay, bx, by, cx, cy, p.x, p.y) && ecArea(p.prev, p, p.next) >= 0) return false; p = p.next; }
    return true;
  }
  function ecSign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function ecOnSeg(p, q, r) { return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y); }
  function ecCross(p1, q1, p2, q2) {
    const o1 = ecSign(ecArea(p1, q1, p2)), o2 = ecSign(ecArea(p1, q1, q2)), o3 = ecSign(ecArea(p2, q2, p1)), o4 = ecSign(ecArea(p2, q2, q1));
    if (o1 !== o2 && o3 !== o4) return true;
    return (o1 === 0 && ecOnSeg(p1, p2, q1)) || (o2 === 0 && ecOnSeg(p1, q2, q1)) || (o3 === 0 && ecOnSeg(p2, p1, q2)) || (o4 === 0 && ecOnSeg(p2, q1, q2));
  }
  function ecLocal(a, b) { return ecArea(a.prev, a, a.next) < 0 ? ecArea(a, b, a.next) >= 0 && ecArea(a, a.prev, b) >= 0 : ecArea(a, b, a.prev) < 0 || ecArea(a, a.next, b) < 0; }
  function ecMiddle(a, b) {
    let p = a, inside = false; const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
    do { if (((p.y > py) !== (p.next.y > py)) && p.next.y !== p.y && (px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x)) inside = !inside; p = p.next; } while (p !== a);
    return inside;
  }
  function ecHitsRing(a, b) { let p = a; do { if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && ecCross(p, p.next, a, b)) return true; p = p.next; } while (p !== a); return false; }
  function ecDiagonal(a, b) {
    return a.next.i !== b.i && a.prev.i !== b.i && !ecHitsRing(a, b) &&
      ((ecLocal(a, b) && ecLocal(b, a) && ecMiddle(a, b) && (ecArea(a.prev, a, b.prev) || ecArea(a, b.prev, b))) || (ecSame(a, b) && ecArea(a.prev, a, a.next) > 0 && ecArea(b.prev, b, b.next) > 0));
  }
  function ecSplit(a, b) {
    const a2 = ecNode(a.i, a.x, a.y, null), b2 = ecNode(b.i, b.x, b.y, null), an = a.next, bp = b.prev;
    a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp;
    return b2;
  }
  function ecCure(start, tri) {
    let p = start;
    do {
      const a = p.prev, b = p.next.next;
      if (!ecSame(a, b) && ecCross(a, p, p.next, b) && ecLocal(a, b) && ecLocal(b, a)) { tri.push(a.i, p.i, b.i); ecDrop(p); ecDrop(p.next); p = start = b; }
      p = p.next;
    } while (p !== start);
    return ecFilter(p);
  }
  function ecCut(ear, tri, pass, lim) {
    if (!ear) return; let stop = ear;
    while (ear.prev !== ear.next) {
      if (lim.n-- < 0) return;                                             /* a hopeless outline: give up on what is left of this roof */
      const prev = ear.prev, next = ear.next;
      if (ecIsEar(ear)) { tri.push(prev.i, ear.i, next.i); ecDrop(ear); ear = next.next; stop = next.next; continue; }
      ear = next;
      if (ear === stop) {
        if (!pass) ecCut(ecFilter(ear), tri, 1, lim);
        else if (pass === 1) { ear = ecCure(ecFilter(ear), tri); ecCut(ear, tri, 2, lim); }
        else if (pass === 2) {
          let a = ear;
          do { let b = a.next.next; while (b !== a.prev) { if (a.i !== b.i && ecDiagonal(a, b)) { let c = ecSplit(a, b); a = ecFilter(a, a.next); c = ecFilter(c, c.next); ecCut(a, tri, 0, lim); ecCut(c, tri, 0, lim); return; } b = b.next; } a = a.next; } while (a !== ear);
        }
        break;
      }
    }
  }
  function ecBridge(hole, outer) {
    let p = outer, qx = -Infinity, m = null; const hx = hole.x, hy = hole.y;
    do {
      if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
        const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
        if (x <= hx && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === hx) return m; }
      }
      p = p.next;
    } while (p !== outer);
    if (!m) return null;
    const stop = m, mx = m.x, my = m.y; let tanMin = Infinity; p = m;
    do {
      if (hx >= p.x && p.x >= mx && hx !== p.x && ecInTri(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
        const tan = Math.abs(hy - p.y) / (hx - p.x);
        if (ecLocal(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && ecArea(m.prev, m, p.prev) < 0 && ecArea(p.next, m, m.next) < 0))))) { m = p; tanMin = tan; }
      }
      p = p.next;
    } while (p !== stop);
    return m;
  }
  /* d: flat x, y of the outline followed by its holes; holes: index of the first point of each hole. Returns point indices, three per triangle. */
  function earcut(d, holes) {
    const tri = [], nh = holes ? holes.length : 0; let outer = ecList(d, 0, nh ? holes[0] * 2 : d.length, true);
    if (!outer || outer.next === outer.prev) return tri;
    if (nh) {
      const queue = [];
      for (let i = 0; i < nh; i++) {
        const list = ecList(d, holes[i] * 2, i < nh - 1 ? holes[i + 1] * 2 : d.length, false); if (!list) continue;
        if (list === list.next) list.st = true;
        let p = list, left = list; do { if (p.x < left.x || (p.x === left.x && p.y < left.y)) left = p; p = p.next; } while (p !== list);
        queue.push(left);
      }
      queue.sort(function (a, b) { return a.x - b.x; });
      for (let i = 0; i < queue.length; i++) { const bridge = ecBridge(queue[i], outer); if (bridge) { const rev = ecSplit(bridge, queue[i]); ecFilter(rev, rev.next); outer = ecFilter(bridge, bridge.next); } }
    }
    ecCut(outer, tri, 0, { n: 40 * d.length + 2000 });
    return tri;
  }

  function ringsOf(u8, g) {                         /* the rings of a polygon geometry as flat arrays of x, y */
    const out = []; let cur = null, p = g[0], x = 0, y = 0, b, s; const e = g[1];
    while (p < e) {
      let c = 0; s = 0; do { b = u8[p++]; c |= (b & 127) << s; s += 7; } while (b & 128);
      const id = c & 7; let k = c >>> 3; if (id === 7) continue; if (id !== 1 && id !== 2) break;
      while (k-- > 0 && p < e) {
        let v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); x += (v >>> 1) ^ -(v & 1);
        v = 0; s = 0; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); y += (v >>> 1) ^ -(v & 1);
        if (id === 1) { cur = [x, y]; out.push(cur); } else if (cur) cur.push(x, y);
      }
    }
    return out;
  }
  function inRing(R, x, y) {                        /* is the point inside the ring (flat x, y) */
    let c = false;
    for (let i = 0, n = R.length, j = n - 2; i < n; j = i, i += 2) { const yi = R[i + 1], yj = R[j + 1]; if ((yi > y) !== (yj > y) && x < (R[j] - R[i]) * (y - yi) / (yj - yi) + R[i]) c = !c; }
    return c;
  }
  function inOuter(p, x, y) { return x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && inRing(p.r[0], x, y); }
  function inPoly(p, x, y) { if (!inOuter(p, x, y)) return false; for (let k = 1; k < p.r.length; k++) if (inRing(p.r[k], x, y)) return false; return true; }
  /* The building footprints of a data tile as polygons with holes, each with its heights. A building on the edge of two tiles
     belongs to the one that holds its centre (own). The buildings that hold a landmark are marked, with all their parts, and the
     tile's names learn the height of the roof they stand under. */
  function footprints(T) {
    if (T.fp) return T.fp;
    const out = [], hid = []; let e = 4096; T.skyBudget = 0;
    if (T.u8) for (let h = 0; h < 4; h++) for (let i = 0; i < T.bld[h].length; i++) {
      const it = T.bld[h][i]; if (!it.hide && (!(it.h > it.mh) || it.h < 2)) continue;
      const rings = ringsOf(T.u8, it.g); let cur = null, s0 = 0; e = it.e;
      for (let r = 0; r < rings.length; r++) {
        const R = rings[r]; let n = R.length; if (n >= 4 && R[0] === R[n - 2] && R[1] === R[n - 1]) { R.length = n - 2; n -= 2; }
        if (n < 6) continue;
        let a = ecRingArea(R, 0, n); if (a === 0) continue;
        if (!s0) s0 = a > 0 ? 1 : -1;
        /* outlines run clockwise on the map and holes the other way; a tile that has it the other way round is turned, so that walls face out */
        if (s0 < 0) { for (let i = 0, j = n - 2; i < j; i += 2, j -= 2) { const tx = R[i], ty = R[i + 1]; R[i] = R[j]; R[i + 1] = R[j + 1]; R[j] = tx; R[j + 1] = ty; } a = -a; }
        if (a > 0) {
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < n; k += 2) { if (R[k] < x0) x0 = R[k]; if (R[k] > x1) x1 = R[k]; if (R[k + 1] < y0) y0 = R[k + 1]; if (R[k + 1] > y1) y1 = R[k + 1]; }
          const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
          if (Math.abs(a) < 12) { cur = null; continue; }
          cur = { r: [R], n: n / 2, h: it.h, mh: Math.max(0, it.mh), col: it.col, e: it.e, x0: x0, y0: y0, x1: x1, y1: y1, cx: cx, cy: cy, lm: 0, grp: 0, tall: false,
            own: cx >= 0 && cy >= 0 && cx < it.e && cy < it.e, cell: Math.max(0, Math.min(3, Math.floor(cy / it.e * 4))) * 4 + Math.max(0, Math.min(3, Math.floor(cx / it.e * 4))) };
          (it.hide ? hid : out).push(cur);                               /* an outline that its parts replace is kept only to know which parts belong together */
        } else if (cur) { cur.r.push(R); cur.n += n / 2; }
      }
    }
    const n = Math.pow(2, T.z); let groups = 0;
    /* landmarks: the building the point stands in, and every part of it. Named points that stand in the same building share it:
       their parts are one body, with one number, so that the whole building moves when a game takes it up. */
    const found = [], sets = [];
    for (let i = 0; i < T.marks.length; i++) {
      const m = T.marks[i]; found.push(null); if (!m.build) continue; const x = m.x * e, y = m.y * e, mine = [];
      for (let k = 0; k < out.length; k++) if (inOuter(out[k], x, y)) mine.push(out[k]);
      for (let k = 0; k < hid.length; k++) {
        const o = hid[k]; if (!inOuter(o, x, y)) continue;
        for (let j = 0; j < out.length; j++) if (inOuter(o, out[j].cx, out[j].cy) && mine.indexOf(out[j]) < 0) mine.push(out[j]);
      }
      if (!mine.length) continue; found[i] = mine;
      let S = null;
      for (let k = 0; k < mine.length; k++) { const q = mine[k].set; if (!q || q === S) continue; if (!S) S = q; else { for (let j = 0; j < q.parts.length; j++) { q.parts[j].set = S; S.parts.push(q.parts[j]); } for (let j = 0; j < q.marks.length; j++) S.marks.push(q.marks[j]); if (q.fame > S.fame) S.fame = q.fame; q.parts = []; q.marks = []; } }
      if (!S) { S = { parts: [], marks: [], fame: 0 }; sets.push(S); }
      for (let k = 0; k < mine.length; k++) if (mine[k].set !== S) { mine[k].set = S; S.parts.push(mine[k]); }
      S.marks.push(i); if (m.fame > S.fame) S.fame = m.fame;
    }
    for (let si = 0; si < sets.length; si++) {                           /* each building as one body: its number in this tile, its middle, the direction and size of its long side */
      const S = sets[si], mine = S.parts; if (!mine.length) continue;
      for (let k = 0; k < mine.length; k++) { if (mine[k].lm < S.fame) mine[k].lm = S.fame; mine[k].set = null; }
      if (groups >= 250) continue; groups++;
      let sx = 0, sy = 0, cnt = 0, whole = 1, top = 0;
      for (let k = 0; k < mine.length; k++) { mine[k].grp = groups; const R = mine[k].r[0]; for (let j = 0; j < R.length; j += 2) { sx += R[j]; sy += R[j + 1]; cnt++; } if (!mine[k].own) whole = 0; if (mine[k].h > top) top = mine[k].h; }
      const mx = sx / cnt, my = sy / cnt, lat0 = Math.atan(Math.sinh(PI * (1 - 2 * (T.y + my / e) / n))), mpu = 40075016.686 * Math.cos(lat0) / (n * e);
      let cxx = 0, cyy = 0, cxy = 0;
      for (let k = 0; k < mine.length; k++) { const R = mine[k].r[0]; for (let j = 0; j < R.length; j += 2) { const dx = R[j] - mx, dy = my - R[j + 1]; cxx += dx * dx; cyy += dy * dy; cxy += dx * dy; } }
      const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy), ux = Math.cos(th), uy = Math.sin(th); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (let k = 0; k < mine.length; k++) { const R = mine[k].r[0]; for (let j = 0; j < R.length; j += 2) { const dx = R[j] - mx, dy = my - R[j + 1], u = dx * ux + dy * uy, v = dy * ux - dx * uy; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } }
      const gx = mx + (u0 + u1) / 2 * ux - (v0 + v1) / 2 * uy, gy = my - ((u0 + u1) / 2 * uy + (v0 + v1) / 2 * ux);
      let calm = 0; for (let k = 0; k < S.marks.length; k++) if (T.marks[S.marks[k]].calm) calm = 1;   /* one name of worship or remembrance on a building makes the whole of it a place where no game is played */
      for (let k = 0; k < S.marks.length; k++) {
        const m = T.marks[S.marks[k]]; if (!m.label) continue; m.label.length = 6;
        m.label.push(groups, (T.x + gx / e) / n * 360 - 180, Math.atan(Math.sinh(PI * (1 - 2 * (T.y + gy / e) / n))) * 180 / PI, Math.round(th * 1800 / PI) / 10, Math.round((u1 - u0) * mpu), Math.round((v1 - v0) * mpu), whole, Math.round(top), calm);
      }
    }
    for (let i = 0; i < T.marks.length; i++) {
      const m = T.marks[i], mine = found[i]; if (!mine) continue; const x = m.x * e, y = m.y * e; let best = null;
      for (let k = 0; k < mine.length; k++) if (!best || mine[k].h > best.h) best = mine[k];
      if (best && m.label) {                                             /* its name stands on the highest part */
        m.label[4] = Math.round(best.h); m.roofed = true;
        if (!inPoly(best, x, y)) { m.label[0] = (T.x + best.cx / e) / n * 360 - 180; m.label[1] = Math.atan(Math.sinh(PI * (1 - 2 * (T.y + best.cy / e) / n))) * 180 / PI; }
      }
    }
    const roof = function (fx, fy) { const x = fx * e, y = fy * e; let h = 0; for (let k = 0; k < out.length; k++) { const p = out[k]; if (p.h > h && inPoly(p, x, y)) h = p.h; } return Math.round(h); };
    T.labels.poi.forEach(function (q) { if (q.length > 7) q[5] = roof(q[6], q[7]); });
    T.marks.forEach(function (m) { if (m.label && !m.roofed) m.label[4] = roof(m.x, m.y); });
    T.fp = out; return out;
  }
  /* The tile's skyline: its landmarks, then its tallest buildings, within a budget of points. */
  function skyline(T, budget) {
    const fp = footprints(T); if (T.skyBudget === budget) return fp;
    const tall = []; for (let i = 0; i < fp.length; i++) { const p = fp[i]; p.tall = false; if (p.own && (p.lm || p.h >= 35)) tall.push(p); }
    tall.sort(function (a, b) { return (b.lm ? 1e5 + b.lm : b.h) - (a.lm ? 1e5 + a.lm : a.h); });
    let used = 0; for (let i = 0; i < tall.length; i++) { used += tall[i].n * 5; if (used > budget) break; tall[i].tall = true; }
    T.skyBudget = budget; return fp;
  }
  /* The triangles of one part of a tile: its skyline ('tall'), or every other building of one of its sixteen cells (0 to 15).
     Positions are east, north and up from the tile's centre, in Earth radii, so they stay exact in single precision. */
  function mesh(T, kind, budget) {
    const list = skyline(T, budget).filter(function (p) { return p.own && (kind === 'tall' ? p.tall : (!p.tall && p.cell === kind)); });
    let P = 0, H = 0; for (let i = 0; i < list.length; i++) { P += list[i].n; H += list[i].r.length - 1; }
    if (!P) return null;
    const RE = 6371008.8, n = Math.pow(2, T.z), lon0 = (T.x + 0.5) / n * 360 - 180, lat0 = Math.atan(Math.sinh(PI * (1 - 2 * (T.y + 0.5) / n)));
    const s0 = Math.sin(lat0), c0 = Math.cos(lat0);
    const pos = new Float32Array(P * 18), nrm = new Int8Array(P * 24), top = new Uint16Array(P * 6), col = new Uint8Array(P * 24), grp = new Uint8Array(P * 6), idx = new Uint32Array(P * 6 + (P + 2 * H) * 6), lin = new Float32Array(P * 6);
    let v = 0, q = 0, lq = 0, maxH = 0;
    for (let li = 0; li < list.length; li++) {
      const p = list[li], np = p.n, flat = new Float64Array(np * 2), enu = new Float64Array(np * 3), holes = []; let k = 0;
      for (let r = 0; r < p.r.length; r++) { if (r) holes.push(k); const R = p.r[r]; for (let j = 0; j < R.length; j += 2) { flat[k * 2] = R[j]; flat[k * 2 + 1] = R[j + 1]; k++; } }
      for (let j = 0; j < np; j++) {
        const la = Math.atan(Math.sinh(PI * (1 - 2 * (T.y + flat[j * 2 + 1] / p.e) / n))), dl = ((T.x + flat[j * 2] / p.e) / n * 360 - 180 - lon0) * PI / 180, sl = Math.sin(la), cl = Math.cos(la), cd = Math.cos(dl);
        enu[j * 3] = cl * Math.sin(dl); enu[j * 3 + 1] = c0 * sl - s0 * cl * cd; enu[j * 3 + 2] = s0 * sl + c0 * cl * cd - 1;
      }
      const zt = p.h / RE, zb = p.mh / RE, dm = Math.min(65535, Math.round(p.h * 10)); if (p.h > maxH) maxH = p.h;
      let cr = 0, cg = 0, cb = 0, ca = 0;
      if (p.col && /^#[0-9a-fA-F]{6}$/.test(p.col)) { cr = parseInt(p.col.slice(1, 3), 16); cg = parseInt(p.col.slice(3, 5), 16); cb = parseInt(p.col.slice(5, 7), 16); ca = 85; }
      if (p.lm) ca += 170;                                               /* the fourth value says what the colour is: 85 a mapped colour, 170 a landmark, 255 both */
      const vert = function (j, z, nx, ny, nz, t) { pos[v * 3] = enu[j * 3]; pos[v * 3 + 1] = enu[j * 3 + 1]; pos[v * 3 + 2] = enu[j * 3 + 2] + z; nrm[v * 4] = nx; nrm[v * 4 + 1] = ny; nrm[v * 4 + 2] = nz; nrm[v * 4 + 3] = t; top[v] = dm; col[v * 4] = cr; col[v * 4 + 1] = cg; col[v * 4 + 2] = cb; col[v * 4 + 3] = ca; grp[v] = p.grp; return v++; };
      let start = 0;
      for (let r = 0; r < p.r.length; r++) {                             /* walls: one rectangle per edge, facing away from the building */
        const cnt = p.r[r].length / 2;
        for (let j = 0; j < cnt; j++) {
          const a = start + j, b = start + (j + 1) % cnt, dx = flat[b * 2] - flat[a * 2], dy = flat[b * 2 + 1] - flat[a * 2 + 1], len = Math.hypot(dx, dy); if (!len) continue;
          const nx = Math.round(dy / len * 127), ny = Math.round(dx / len * 127);
          const v0 = vert(a, zb, nx, ny, 0, 0), v1 = vert(b, zb, nx, ny, 0, 0), v2 = vert(b, zt, nx, ny, 0, 127), v3 = vert(a, zt, nx, ny, 0, 127);
          idx[q++] = v0; idx[q++] = v2; idx[q++] = v1; idx[q++] = v0; idx[q++] = v3; idx[q++] = v2;   /* counter-clockwise seen from outside: only that side is drawn */
          lin[lq++] = enu[a * 3]; lin[lq++] = enu[a * 3 + 1]; lin[lq++] = enu[a * 3 + 2] + zt; lin[lq++] = enu[b * 3]; lin[lq++] = enu[b * 3 + 1]; lin[lq++] = enu[b * 3 + 2] + zt;
        }
        start += cnt;
      }
      const tri = earcut(flat, holes), r0 = v;                           /* the roof */
      for (let j = 0; j < np; j++) vert(j, zt, 0, 0, 127, 127);
      for (let j = 0; j + 2 < tri.length; j += 3) { idx[q++] = r0 + tri[j]; idx[q++] = r0 + tri[j + 2]; idx[q++] = r0 + tri[j + 1]; }
      if (p.mh > 0) {                                                    /* a part that starts above the ground is closed underneath */
        const b0 = v; for (let j = 0; j < np; j++) vert(j, zb, 0, 0, -127, 0);
        for (let j = 0; j + 2 < tri.length; j += 3) { idx[q++] = b0 + tri[j]; idx[q++] = b0 + tri[j + 1]; idx[q++] = b0 + tri[j + 2]; }
      }
    }
    return { pos: pos.slice(0, v * 3), nrm: nrm.slice(0, v * 4), top: top.slice(0, v), col: col.slice(0, v * 4), grp: grp.slice(0, v), idx: idx.slice(0, q), lin: lin.slice(0, lq), count: list.length, maxH: maxH, lon0: lon0, lat0: lat0 * 180 / PI };
  }
  return { readTile: readTile, props: props, box: box, polylines: polylines, prepare: prepare, emptyTile: emptyTile, render: render, earcut: earcut, footprints: footprints, skyline: skyline, mesh: mesh };
}

/* The tile engine: fetches and keeps the data tiles, draws map tiles on request, and hands back their pixels and names.
   It runs in a worker where the browser allows, so the page stays smooth while a dense city is drawn. */
function streetEngine(kit, post, makeCanvas) {
  let tpl = null, lang = 'en', cap = 28, busy = false, cv = null, ctx = null;
  const clock = function () { return typeof performance !== 'undefined' ? performance.now() : Date.now(); };
  const tiles = new Map(), loading = new Map(), jobs = new Map(), shaped = [];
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
  function keep(T) {                                /* decoded footprints are large: only the latest tiles keep theirs */
    const at = shaped.indexOf(T); if (at >= 0) shaped.splice(at, 1); shaped.push(T);
    while (shaped.length > (cap > 20 ? 12 : 6)) shaped.shift().fp = null;
  }
  function dataOf(zv, x, y) { const dz = Math.max(0, zv - 14), n = Math.pow(2, zv - dz), dx = Math.floor(x / Math.pow(2, dz)); return [zv - dz, ((dx % n) + n) % n, Math.floor(y / Math.pow(2, dz))]; }
  function need(j) { return j.t === 'mesh' ? [14, ((j.x % 16384) + 16384) % 16384, j.y] : dataOf(j.zv, j.x, j.y); }
  function pump() {
    if (busy || !jobs.size || !tpl) return;
    let job = null; jobs.forEach(function (j) { if (!job || j.prio < job.prio) job = j; });
    busy = true; const d = need(job);
    /* tiles of the next jobs start downloading while this one is drawn */
    let ahead = 0; jobs.forEach(function (j) { if (j !== job && ahead < 3 && loading.size < 4) { const q = need(j); if (!tiles.has(q.join('/'))) { getData(q[0], q[1], q[2]).catch(function () {}); ahead++; } } });
    getData(d[0], d[1], d[2]).then(function (T) {
      if (!jobs.has(job.id)) return;                                      /* cancelled while its data loaded */
      jobs.delete(job.id);
      const t0 = clock();
      if (job.t === 'mesh') {                                             /* buildings in three dimensions */
        const g = kit.mesh(T, job.kind, job.budget); keep(T);
        if (!g) post({ t: 'mesh', id: job.id, ok: true, empty: true });
        else post({ t: 'mesh', id: job.id, ok: true, pos: g.pos.buffer, nrm: g.nrm.buffer, top: g.top.buffer, col: g.col.buffer, grp: g.grp.buffer, idx: g.idx.buffer, lin: g.lin.buffer, count: g.count, maxH: g.maxH, lon0: g.lon0, lat0: g.lat0, ms: clock() - t0 },
          [g.pos.buffer, g.nrm.buffer, g.top.buffer, g.col.buffer, g.grp.buffer, g.idx.buffer, g.lin.buffer]);
        return;
      }
      if (!cv) { cv = makeCanvas(512, 512); ctx = cv.getContext('2d', { willReadFrequently: true }); }
      const n = Math.pow(2, job.zv), xw = ((job.x % n) + n) % n;
      kit.render(ctx, T, job.zv, xw, job.y);
      const px = ctx.getImageData(0, 0, 512, 512).data;
      post({ t: 'tile', id: job.id, ok: true, px: px.buffer, features: T.count, ms: clock() - t0 }, [px.buffer]);
    }).catch(function () { if (jobs.delete(job.id)) post({ t: job.t === 'mesh' ? 'mesh' : 'tile', id: job.id, ok: false }); })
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
    } else if (m.t === 'tile' || m.t === 'mesh') { jobs.set(m.id, m); pump(); }
    else if (m.t === 'prio') { const j = jobs.get(m.id); if (j) j.prio = m.prio; }
    else if (m.t === 'cancel') jobs.delete(m.id);
    else if (m.t === 'labels') {
      if (!tpl) { post({ t: 'labels', key: m.key, ok: false }); return; }
      getData(m.z, m.x, m.y).then(function (T) {
        if (T.z === 14 && T.u8) { try { kit.footprints(T); keep(T); } catch (e) {} }   /* names that stand on a roof need the buildings first */
        post({ t: 'labels', key: m.key, ok: true, labels: T.labels });
      }, function () { post({ t: 'labels', key: m.key, ok: false }); });
    }
  };
}

/* The page's side of the engine: starts it (in a worker if possible), and matches answers to requests. */
function streetService(o) {
  const S = { ok: false, failed: false, worker: false, pending: new Map(), labelCb: new Map(), next: 1, done: 0, errors: 0, features: 0, ms: 0, msMax: 0, meshes: 0, meshErrors: 0, meshMs: 0, meshMsMax: 0 };
  let send = null;
  function onMsg(m) {
    if (m.t === 'ready') { S.ok = !!m.ok; S.failed = !m.ok; if (o.onReady) o.onReady(S.ok); }
    else if (m.t === 'tile') {
      const cb = S.pending.get(m.id); S.pending.delete(m.id);
      if (m.ok) { S.done++; S.errors = 0; S.features = m.features || 0; S.ms += ((m.ms || 0) - S.ms) * 0.2; S.msMax = Math.max(S.msMax, m.ms || 0); } else S.errors++;
      if (cb) cb(m.ok ? new Uint8Array(m.px) : null);
    } else if (m.t === 'mesh') {                                         /* a mesh that fails never counts against the map itself */
      const cb = S.pending.get(m.id); S.pending.delete(m.id);
      if (m.ok) { S.meshes++; if (m.ms) { S.meshMs += (m.ms - S.meshMs) * 0.2; S.meshMsMax = Math.max(S.meshMsMax, m.ms); } } else S.meshErrors++;
      if (cb) cb(m.ok ? m : null);
    }
    else if (m.t === 'labels') { const cb = S.labelCb.get(m.key); S.labelCb.delete(m.key); if (cb) cb(m.ok ? m.labels : null); }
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
  S.mesh = function (x, y, kind, budget, prio, cb) { const id = S.next++; S.pending.set(id, cb); send({ t: 'mesh', id: id, x: x, y: y, kind: kind, budget: budget, prio: prio }); return id; };
  S.prio = function (id, prio) { if (S.pending.has(id)) send({ t: 'prio', id: id, prio: prio }); };
  S.cancel = function (id) { if (S.pending.delete(id)) send({ t: 'cancel', id: id }); };
  S.labels = function (z, x, y, cb) { const key = z + '/' + x + '/' + y; if (S.labelCb.has(key)) return; S.labelCb.set(key, cb); send({ t: 'labels', key: key, z: z, x: x, y: y }); };
  return S;
}
