/* ---- reading one GRIB2 message, as NOAA publishes its GFS fields ----
   A message holds one field on a regular latitude and longitude grid. NOAA packs the numbers as whole numbers in groups of
   varying bit width, after taking differences between neighbours (data template 5.3); the plain packing (5.0) and the grouped
   packing without differences (5.2) are read too. Other packings are refused, and the caller then shows nothing. */
function gribBits(u8, pos) {                                /* reads whole numbers of any width up to 32 bits from a bit position */
  let p = pos;
  return {
    at: function () { return p; }, seek: function (q) { p = q; }, align: function () { p = (p + 7) & ~7; },
    get: function (n) {
      if (n === 0) return 0;
      let v = 0, left = n;
      while (left > 0) {
        const byte = u8[p >> 3], off = p & 7, take = Math.min(8 - off, left);
        v = v * (1 << take) + ((byte >> (8 - off - take)) & ((1 << take) - 1));
        p += take; left -= take;
      }
      return v;
    }
  };
}
function gribU(u8, o, n) { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + u8[o + i]; return v; }
function gribS(u8, o, n) { const neg = u8[o] & 128; let v = u8[o] & 127; for (let i = 1; i < n; i++) v = v * 256 + u8[o + i]; return neg ? -v : v; }   /* sign and magnitude, as GRIB writes negatives */
function gribF(u8, o) { return new DataView(u8.buffer, u8.byteOffset + o, 4).getFloat32(0, false); }
function gribRead(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), n = u8.length;
  if (n < 40 || u8[0] !== 71 || u8[1] !== 82 || u8[2] !== 73 || u8[3] !== 66) return { ok: false, why: 'not a GRIB message' };
  if (u8[7] !== 2) return { ok: false, why: 'GRIB edition ' + u8[7] };
  const total = gribU(u8, 8, 8); if (total > n) return { ok: false, why: 'message cut short' };
  const out = { ok: false, discipline: u8[6] }; let o = 16, s5 = null, s6 = null, s7 = null;
  while (o + 5 <= total - 4) {
    const len = gribU(u8, o, 4), sec = u8[o + 4]; if (len < 5 || o + len > total) return { ok: false, why: 'bad section length' };
    if (sec === 1) out.ref = Date.UTC(gribU(u8, o + 12, 2), u8[o + 14] - 1, u8[o + 15], u8[o + 16], u8[o + 17], u8[o + 18]);
    else if (sec === 3) {
      if (gribU(u8, o + 12, 2) !== 0) return { ok: false, why: 'grid template ' + gribU(u8, o + 12, 2) };
      out.nx = gribU(u8, o + 30, 4); out.ny = gribU(u8, o + 34, 4);
      out.la1 = gribS(u8, o + 46, 4) / 1e6; out.lo1 = gribS(u8, o + 50, 4) / 1e6; out.la2 = gribS(u8, o + 55, 4) / 1e6; out.lo2 = gribS(u8, o + 59, 4) / 1e6;
      out.di = gribU(u8, o + 63, 4) / 1e6; out.dj = gribU(u8, o + 67, 4) / 1e6; out.scan = u8[o + 71];
    } else if (sec === 4) {
      out.pdt = gribU(u8, o + 7, 2); out.cat = u8[o + 9]; out.num = u8[o + 10];
      const unit = u8[o + 17], t = gribU(u8, o + 18, 4); out.fcstH = unit === 1 ? t : unit === 0 ? t / 60 : unit === 2 ? t * 24 : unit === 10 ? t * 3 : unit === 11 ? t * 6 : unit === 12 ? t * 12 : NaN;
      out.level = u8[o + 22];
    } else if (sec === 5) s5 = o; else if (sec === 6) s6 = o; else if (sec === 7) s7 = o;
    o += len;
  }
  if (s5 == null || s7 == null || !out.nx || !out.ny) return { ok: false, why: 'a section is missing' };
  const tmpl = gribU(u8, s5 + 9, 2), npts = out.nx * out.ny; out.tmpl = tmpl;
  if (tmpl !== 0 && tmpl !== 2 && tmpl !== 3) return { ok: false, why: 'data template ' + tmpl };
  const R = gribF(u8, s5 + 11), E = gribS(u8, s5 + 15, 2), D = gribS(u8, s5 + 17, 2), nb = u8[s5 + 19], bs = Math.pow(2, E), ds = Math.pow(10, -D);
  let map = null, have = npts;                              /* a bitmap marks the grid points that carry a value */
  if (s6 != null && u8[s6 + 5] === 0) { map = u8.subarray(s6 + 6, s6 + 6 + Math.ceil(npts / 8)); have = 0; for (let i = 0; i < npts; i++) if (map[i >> 3] & (128 >> (i & 7))) have++; }
  else if (s6 != null && u8[s6 + 5] !== 255) return { ok: false, why: 'a bitmap kept elsewhere' };
  const packed = gribU(u8, s5 + 5, 4); if (packed !== have) return { ok: false, why: 'value count ' + packed + ' against ' + have };
  const iv = new Float64Array(have); let miss = null;
  const B = gribBits(u8, (s7 + 5) * 8);
  if (tmpl === 0) { for (let i = 0; i < have; i++) iv[i] = B.get(nb); }
  else {
    const mm = u8[s5 + 22], NG = gribU(u8, s5 + 31, 4), wRef = u8[s5 + 35], wBits = u8[s5 + 36], lRef = gribU(u8, s5 + 37, 4), lInc = u8[s5 + 41], lLast = gribU(u8, s5 + 42, 4), lBits = u8[s5 + 46];
    const order = tmpl === 3 ? u8[s5 + 47] : 0, extra = tmpl === 3 ? u8[s5 + 48] : 0;
    if (order > 2 || (order && !extra && NG) || NG < 1 || NG > have) return { ok: false, why: 'grouping not understood' };
    let v1 = 0, v2 = 0, vmin = 0;
    if (order && extra) {
      const rd = function () { const s = B.get(1), m = B.get(extra * 8 - 1); return s ? -m : m; };
      v1 = rd(); if (order === 2) v2 = rd(); vmin = rd();
    }
    const gref = new Float64Array(NG), gw = new Uint8Array(NG), gl = new Uint32Array(NG);
    if (nb) for (let j = 0; j < NG; j++) gref[j] = B.get(nb); B.align();
    if (wBits) for (let j = 0; j < NG; j++) gw[j] = B.get(wBits); B.align();
    for (let j = 0; j < NG; j++) { gw[j] += wRef; if (gw[j] > 32) return { ok: false, why: 'a group too wide' }; }
    if (lBits) for (let j = 0; j < NG; j++) gl[j] = B.get(lBits); B.align();
    let sum = 0; for (let j = 0; j < NG; j++) { gl[j] = j === NG - 1 ? lLast : gl[j] * lInc + lRef; sum += gl[j]; }
    if (sum !== have) return { ok: false, why: 'group lengths add to ' + sum + ' against ' + have };
    let bits = 0; for (let j = 0; j < NG; j++) bits += gw[j] * gl[j];
    if ((B.at() + bits + 7 >> 3) > s7 + gribU(u8, s7, 4)) return { ok: false, why: 'data section too short' };
    if (mm) miss = new Uint8Array(have);
    const refMiss1 = Math.pow(2, nb) - 1, refMiss2 = refMiss1 - 1;
    let k = 0;
    for (let j = 0; j < NG; j++) {
      const w = gw[j], len = gl[j], r = gref[j];
      if (w === 0) {
        if (mm && (r === refMiss1 || (mm === 2 && r === refMiss2))) { for (let q = 0; q < len; q++) miss[k++] = 1; }
        else for (let q = 0; q < len; q++) iv[k++] = r;
      } else {
        const m1 = Math.pow(2, w) - 1, m2 = m1 - 1;
        for (let q = 0; q < len; q++) { const x = B.get(w); if (mm && (x === m1 || (mm === 2 && x === m2))) miss[k++] = 1; else iv[k++] = x + r; }
      }
    }
    if (order) {                                            /* undo the differences, over the values that are present */
      let a = 0, b = 0, seen = 0;
      for (let i = 0; i < have; i++) {
        if (miss && miss[i]) continue;
        if (seen === 0) iv[i] = v1; else if (seen === 1 && order === 2) iv[i] = v2;
        else iv[i] = order === 1 ? iv[i] + vmin + a : iv[i] + vmin + 2 * a - b;
        b = a; a = iv[i]; seen++;
      }
    }
  }
  const vals = new Float32Array(npts); let k = 0;
  for (let i = 0; i < npts; i++) {
    if (map && !(map[i >> 3] & (128 >> (i & 7)))) { vals[i] = NaN; continue; }
    vals[i] = miss && miss[k] ? NaN : (R + iv[k] * bs) * ds; k++;
  }
  out.values = vals; out.ok = true; out.valid = out.ref + (out.fcstH || 0) * 3600000;
  return out;
}
/* the byte range of one field in a GRIB file, from the lines of its index; the last field runs to the end of the file */
function gribRange(idx, name, level, kind) {
  const L = String(idx || '').split('\n');
  for (let i = 0; i < L.length; i++) {
    const a = L[i].split(':'); if (a.length < 6 || a[3] !== name || a[4] !== level) continue;
    if (kind === 'inst' ? /ave|acc|max|min/.test(a[5]) : kind && a[5].indexOf(kind) < 0) continue;
    const from = +a[1], nx = L[i + 1] ? +L[i + 1].split(':')[1] : NaN; if (!(from >= 0)) return null;
    return { from: from, to: nx > from ? nx - 1 : null, what: a[5] };
  }
  return null;
}
