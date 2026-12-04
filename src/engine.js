/* Climate engine: the FaIR v2.2.5 equations for CO2, CH4, N2O, aerosols, ozone and the three-layer
   energy balance, run for every member of the fair-calibrate v1.4.1 ensemble (841 members).
   Halogenated gases, solar and volcanic forcing are prescribed from the FaIR runs themselves.
   Validated member-by-member against FaIR (see the Methods panel). */
(function (root) {
  'use strict';
  var A1 = -2.4785e-07, B1 = 0.00075906, C1 = -0.0021492, D1 = 5.2488;
  var A2 = -0.00034197, B2 = 0.00025455, C2 = -0.00024357, D2 = 0.12173;
  var A3 = -8.9603e-05, B3 = -0.00012462, D3 = 0.045194;
  var CREF = 277.15, MREF = 731.41, NREF = 273.87, CAMAX = CREF - B1 / (2 * A1);
  var SQ_MREF = Math.sqrt(MREF), SQ_NREF = Math.sqrt(NREF);

  function hCO2(C, N) {
    var d = C - CREF;
    var ap = C <= CREF ? D1 : (C <= CAMAX ? D1 + A1 * d * d + B1 * d : D1 - B1 * B1 / (4 * A1));
    return (ap + C1 * Math.sqrt(N)) * Math.log(C / CREF);
  }
  function hCH4(M, N) { var s = Math.sqrt(M); return (A3 * s + B3 * Math.sqrt(N) + D3) * (s - SQ_MREF); }
  function hN2O(C, N, M) { var s = Math.sqrt(N); return (A2 * Math.sqrt(C) + B2 * s + C2 * Math.sqrt(M) + D2) * (s - SQ_NREF); }

  function quantile(sorted, p) {
    var n = sorted.length, h = (n - 1) * p, lo = Math.floor(h), hi = Math.min(lo + 1, n - 1);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
  }

  function create(ens, cfg) {
    var n = ens.length, y0 = cfg.meta.y0, NY = cfg.meta.y1 - y0 + 1, sh = cfg.shared;
    var be = sh.base_e, bc = sh.base_c, cs = sh.ch4sens, cpe = sh.cpe, lev = cfg.lev25, fl = cfg.floors;
    var a = sh.a, tau = sh.tau;
    var D = new Float64Array(n * 16), fv = new Float64Array(n * 4), cc = new Float64Array(n * 5), fs = new Float64Array(n * 6);
    var ari = new Float64Array(n * 8), aci = new Float64Array(n * 4), o3 = new Float64Array(n * 6), st = new Float64Array(n * 12);
    var base = new Float64Array(n), hm = new Float32Array(n * NY), hd = new Float32Array(n * NY);
    var offC = new Float64Array(n), offN = new Float64Array(n), aciBase = new Float64Array(n);
    var ecs = new Float32Array(n), tcr = new Float32Array(n);
    var m, j;
    for (m = 0; m < n; m++) {
      var r = ens[m];
      for (j = 0; j < 16; j++) D[m * 16 + j] = r.D[j];
      for (j = 0; j < 4; j++) { fv[m * 4 + j] = r.fv[j]; aci[m * 4 + j] = r.aci[j]; }
      for (j = 0; j < 5; j++) cc[m * 5 + j] = r.cc[j];
      for (j = 0; j < 6; j++) { fs[m * 6 + j] = r.fs[j]; o3[m * 6 + j] = r.o3[j]; }
      for (j = 0; j < 8; j++) ari[m * 8 + j] = r.ari[j];
      for (j = 0; j < 12; j++) st[m * 12 + j] = r.st[j];
      for (j = 0; j < NY; j++) { hm[m * NY + j] = r.hm[j] * 1e-4; hd[m * NY + j] = (r.hl[j] - r.hm[j]) * 1e-4; }
      base[m] = r.base; ecs[m] = r.ecs; tcr[m] = r.tcr;
      offC[m] = hCO2(r.cc[4], bc.N2O); offN[m] = hN2O(r.cc[4], bc.N2O, bc.CH4);
      aciBase[m] = Math.log(1 + r.aci[0] * be.Sulfur + r.aci[1] * be.BC + r.aci[2] * be.OC);
    }
    var offM = hCH4(bc.CH4, bc.N2O);
    var drN = 1 / (sh.alphaN2O * sh.tauN2O), dfN = Math.exp(-drN);

    /* report-style pathway -> FaIR species (same mapping as the FaIR cross-check runs) */
    function emissions(p) {
      var E = { FFI: new Float64Array(NY), AFOLU: new Float64Array(NY), CH4: new Float64Array(NY), N2O: new Float64Array(NY),
        Sulfur: new Float64Array(NY), BC: new Float64Array(NY), OC: new Float64Array(NY), NOx: new Float64Array(NY),
        VOC: new Float64Array(NY), CO: new Float64Array(NY), NH3: new Float64Array(NY) };
      for (var k = 0; k < NY; k++) {
        var g = Math.max(p.fossil[k], 0) / 38.4 * Math.exp(-0.01 * (y0 + k - 2025));
        E.FFI[k] = p.fossil[k] - p.cdr[k]; E.AFOLU[k] = p.luc[k];
        E.CH4[k] = lev.CH4 * p.ch4[k] / 360; E.N2O[k] = lev.N2O * p.n2o[k];
        E.Sulfur[k] = lev.Sulfur * (fl.Sulfur + (1 - fl.Sulfur) * g); E.BC[k] = lev.BC * (fl.BC + (1 - fl.BC) * g);
        E.OC[k] = lev.OC * (fl.OC + (1 - fl.OC) * g); E.NOx[k] = lev.NOx * (fl.NOx + (1 - fl.NOx) * g);
        E.VOC[k] = lev.VOC * (fl.VOC + (1 - fl.VOC) * g); E.CO[k] = lev.CO * (fl.CO + (1 - fl.CO) * g);
        E.NH3[k] = cfg.nh3[k];
      }
      return E;
    }

    var T = new Float32Array(NY * n), Cc = new Float32Array(NY * n), Mc = new Float32Array(NY * n), Fc = new Float32Array(NY * n), Ac = new Float32Array(NY * n);
    var tmp = new Float32Array(n);

    function run(p, opts) {
      opts = opts || {};
      var E = emissions(p), halo = p.halo || 0;
      var k, i;
      var eesc = new Float64Array(NY + 1);
      for (k = 0; k <= NY; k++) eesc[k] = cfg.eesc_m[k] + halo * (cfg.eesc_l[k] - cfg.eesc_m[k]);
      for (m = 0; m < n; m++) {
        var o = m * 12, c5 = m * 5, f6 = m * 6, a8 = m * 8, a4 = m * 4, o6 = m * 6, d16 = m * 16, v4 = m * 4, hN = m * NY;
        var g0b = st[o], g1b = st[o + 1], g2b = st[o + 2], g3b = st[o + 3], gM = st[o + 4], gN = st[o + 5], cum = st[o + 6], cumA = st[o + 7];
        var x0 = st[o + 8], x1 = st[o + 9], x2 = st[o + 10], x3 = st[o + 11];
        var r0 = cc[c5], rU = cc[c5 + 1], rT = cc[c5 + 2], rA = cc[c5 + 3], c0 = cc[c5 + 4];
        var M = bc.CH4 + cpe.CH4 * gM, N = bc.N2O + cpe.N2O * gN, C;
        var bm = base[m];
        for (k = 0; k < NY; k++) {
          var T1 = x1;
          var air = g0b + g1b + g2b + g3b;
          var iirf = r0 + rU * (cum - air) + rT * T1 + rA * air;
          if (iirf > sh.iirf_max) iirf = sh.iirf_max;
          var al = sh.g0 * Math.exp(iirf / sh.g1);
          var f1 = 1 + (M - bc.CH4) * cs.CH4, f2 = 1 + (N - bc.N2O) * cs.N2O, f3 = 1 + (eesc[k] - bc.EESC) * cs.EESC;
          var f4 = 1 + (E.NOx[k] - be.NOx) * cs.NOx, f5 = 1 + (E.VOC[k] - be.VOC) * cs.VOC;
          if (f1 < 0.01) f1 = 0.01; if (f2 < 0.01) f2 = 0.01; if (f3 < 0.01) f3 = 0.01; if (f4 < 0.01) f4 = 0.01; if (f5 < 0.01) f5 = 0.01;
          var alm = f1 * f2 * f3 * f4 * f5 * (1 + T1 * cs.T);
          var eco2 = E.FFI[k] + E.AFOLU[k];
          var dr = 1 / (al * tau[0]), df = Math.exp(-dr); g0b = a[0] * eco2 / dr * (1 - df) + g0b * df;
          dr = 1 / (al * tau[1]); df = Math.exp(-dr); g1b = a[1] * eco2 / dr * (1 - df) + g1b * df;
          dr = 1 / (al * tau[2]); df = Math.exp(-dr); g2b = a[2] * eco2 / dr * (1 - df) + g2b * df;
          dr = 1 / (al * tau[3]); df = Math.exp(-dr); g3b = a[3] * eco2 / dr * (1 - df) + g3b * df;
          dr = 1 / (alm * sh.tauCH4); df = Math.exp(-dr); gM = (E.CH4[k] - be.CH4) / dr * (1 - df) + gM * df;
          gN = (E.N2O[k] - be.N2O) / drN * (1 - dfN) + gN * dfN;
          cum += eco2; cumA += E.AFOLU[k];
          C = c0 + cpe.CO2 * (g0b + g1b + g2b + g3b); M = bc.CH4 + cpe.CH4 * gM; N = bc.N2O + cpe.N2O * gN;
          var EE = eesc[k + 1];
          var fg = fs[f6] * (hCO2(C, N) - offC[m]) + fs[f6 + 1] * (hCH4(M, N) - offM) + fs[f6 + 2] * (hN2O(C, N, M) - offN[m]);
          var fari = ari[a8] * (E.Sulfur[k] - be.Sulfur) + ari[a8 + 1] * (E.BC[k] - be.BC) + ari[a8 + 2] * (E.OC[k] - be.OC)
            + ari[a8 + 3] * (E.NH3[k] - be.NH3) + ari[a8 + 4] * (E.NOx[k] - be.NOx) + ari[a8 + 5] * (E.VOC[k] - be.VOC)
            + ari[a8 + 6] * (M - bc.CH4) + ari[a8 + 7] * (N - bc.N2O);
          var faci = aci[a4 + 3] * (Math.log(1 + aci[a4] * E.Sulfur[k] + aci[a4 + 1] * E.BC[k] + aci[a4 + 2] * E.OC[k]) - aciBase[m]);
          var fo3 = o3[o6] * (M - bc.CH4) + o3[o6 + 1] * (N - bc.N2O) + o3[o6 + 2] * (EE - bc.EESC)
            + o3[o6 + 3] * (E.NOx[k] - be.NOx) + o3[o6 + 4] * (E.VOC[k] - be.VOC) + o3[o6 + 5] * (E.CO[k] - be.CO) + sh.o3_T * T1;
          var foth = fs[f6 + 3] * (M - bc.CH4) + fs[f6 + 4] * (E.BC[k] - be.BC) + fs[f6 + 5] * cumA + hm[hN + k] + halo * hd[hN + k];
          var F = fg + fari + faci + fo3 + foth;
          var n0 = D[d16] * x0 + D[d16 + 1] * x1 + D[d16 + 2] * x2 + D[d16 + 3] * x3 + fv[v4] * F;
          var n1 = D[d16 + 4] * x0 + D[d16 + 5] * x1 + D[d16 + 6] * x2 + D[d16 + 7] * x3 + fv[v4 + 1] * F;
          var n2 = D[d16 + 8] * x0 + D[d16 + 9] * x1 + D[d16 + 10] * x2 + D[d16 + 11] * x3 + fv[v4 + 2] * F;
          var n3 = D[d16 + 12] * x0 + D[d16 + 13] * x1 + D[d16 + 14] * x2 + D[d16 + 15] * x3 + fv[v4 + 3] * F;
          i = k * n + m;
          T[i] = 0.5 * (T1 + n1) - bm; Cc[i] = C; Mc[i] = M; Fc[i] = F; Ac[i] = fari + faci;
          x0 = n0; x1 = n1; x2 = n2; x3 = n3;
        }
      }
      /* statistics */
      var res = { y0: y0, NY: NY, n: n, q5: new Float32Array(NY), q17: new Float32Array(NY), q50: new Float32Array(NY), q83: new Float32Array(NY), q95: new Float32Array(NY),
        co2: new Float32Array(NY), ch4: new Float32Array(NY), erf: new Float32Array(NY), aer: new Float32Array(NY) };
      function med(arr, kk) { for (var mm = 0; mm < n; mm++) tmp[mm] = arr[kk * n + mm]; tmp.sort(); return quantile(tmp, 0.5); }
      for (k = 0; k < NY; k++) {
        for (m = 0; m < n; m++) tmp[m] = T[k * n + m];
        tmp.sort();
        res.q5[k] = quantile(tmp, 0.05); res.q17[k] = quantile(tmp, 0.17); res.q50[k] = quantile(tmp, 0.5); res.q83[k] = quantile(tmp, 0.83); res.q95[k] = quantile(tmp, 0.95);
        res.co2[k] = med(Cc, k); res.ch4[k] = med(Mc, k); res.erf[k] = med(Fc, k); res.aer[k] = med(Ac, k);
      }
      var peak = new Float32Array(n), t2100 = new Float32Array(n);
      for (m = 0; m < n; m++) { var pk = -9; for (k = 0; k < NY; k++) { var v = T[k * n + m]; if (v > pk) pk = v; } peak[m] = pk; t2100[m] = T[(NY - 1) * n + m]; }
      var pks = Float32Array.from(peak).sort(), t21 = Float32Array.from(t2100).sort();
      function frac(sorted, th) { var c = 0; for (var q = 0; q < sorted.length; q++) if (sorted[q] > th) c++; return c / sorted.length; }
      res.peak = { q5: quantile(pks, 0.05), q17: quantile(pks, 0.17), q50: quantile(pks, 0.5), q83: quantile(pks, 0.83), q95: quantile(pks, 0.95) };
      res.pPeak = { 1.5: frac(pks, 1.5), 1.7: frac(pks, 1.7), 2: frac(pks, 2.0), 2.5: frac(pks, 2.5), 3: frac(pks, 3.0), 4: frac(pks, 4.0) };
      res.p2100 = { 1.5: frac(t21, 1.5), 2: frac(t21, 2.0), 2.5: frac(t21, 2.5), 3: frac(t21, 3.0), 4: frac(t21, 4.0) };
      res.t2100sorted = t21;
      var pky = 0; for (k = 1; k < NY; k++) if (res.q50[k] > res.q50[pky]) pky = k;
      res.peakYear = y0 + pky; res.stillRising = pky >= NY - 2;
      res.cross15 = null; res.cross20 = null;
      for (k = 0; k < NY; k++) { if (res.cross15 === null && res.q50[k] >= 1.5) res.cross15 = y0 + k; if (res.cross20 === null && res.q50[k] >= 2.0) res.cross20 = y0 + k; }
      if (opts.members) res.members = T;
      return res;
    }
    return { n: n, NY: NY, y0: y0, run: run, emissions: emissions, ecs: ecs, tcr: tcr };
  }

  var api = { create: create, quantile: quantile };
  root.FairEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
