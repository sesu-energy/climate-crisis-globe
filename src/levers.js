/* ------------------------------------------------------------------ lever model
   One model of emissions pathways in which the three report pathways are exact points:
   all levers 0 = current trend (S1), all levers 1 = integrated strategy (S3),
   clean power and capture at their ceiling with the rest at 0 = renewables + capture only (S2).
   Anchor values are those of the companion report (scenarios.py). */
function makeLeverModel(cfg) {
  const YN = cfg.meta.y0, NF = cfg.meta.y1 - YN + 1, P1 = cfg.presets.S1, P3 = cfg.presets.S3;
  function pw(an, x) {
    if (x <= an[0][0]) return an[0][1];
    for (let i = 1; i < an.length; i++) if (x <= an[i][0]) return an[i - 1][1] + (an[i][1] - an[i - 1][1]) * (x - an[i - 1][0]) / (an[i][0] - an[i - 1][0]);
    return an[an.length - 1][1];
  }
  /* fossil CO2 from electricity, Gt per year */
  const POW1 = [[2025, 14.0], [2030, 14.0], [2035, 13.2], [2040, 12.2], [2050, 10.5], [2060, 9.0], [2070, 7.8], [2080, 6.8], [2090, 6.0], [2100, 5.5]];
  const POW3 = [[2025, 14.0], [2027, 13.8], [2030, 12.6], [2035, 8.6], [2040, 4.5], [2045, 2.0], [2050, 1.0], [2060, 0.4], [2150, 0.2]];
  const POW2 = [[2025, 14.0], [2027, 13.6], [2030, 11.5], [2035, 8.0], [2040, 4.8], [2045, 2.6], [2050, 1.3], [2060, 0.6], [2100, 0.4]];
  /* capture at source and durable removal at their ceiling, Gt per year */
  const CCSMAX = [[2025, 0.05], [2030, 0.25], [2035, 0.7], [2040, 1.5], [2045, 2.5], [2050, 3.5], [2060, 5.0], [2070, 6.0]];
  const CDR2 = [[2025, 0.002], [2030, 0.01], [2035, 0.06], [2040, 0.3], [2045, 0.8], [2050, 1.5], [2060, 3.0], [2070, 4.0], [2080, 5.0]];
  const FG1 = [[2025, 1.7], [2030, 1.7], [2050, 1.5], [2100, 1.0]], FG3 = [[2025, 1.7], [2030, 1.6], [2035, 1.4], [2040, 1.1], [2050, 0.6], [2100, 0.3]];
  const MAX = { power: 1.2, elec: 1.3, eff: 1.65, ind: 1.9, ccs: 2.0, cdr: 1.9, ch4: 1.3, land: 1.6, other: 1.3, delay: 15 };
  const SHARE = { elec: 0.52, eff: 0.18, ind: 0.20, ccs: 0.10 };
  const CCS_CAP = 0.6, FOSSIL_FLOOR = 0.3, CH4_PER_GT_POWER = 40 / 14;
  const dPow3 = new Float64Array(NF), dPow2 = new Float64Array(NF), dNon = new Float64Array(NF), ccsMax = new Float64Array(NF), cdr2 = new Float64Array(NF);
  const chX = new Float64Array(NF), dFg = new Float64Array(NF);
  for (let k = 0; k < NF; k++) {
    const y = YN + k, p1 = pw(POW1, y), total = P1.fossil[k] - P3.fossil[k];
    dPow3[k] = Math.max(0, Math.min(p1 - pw(POW3, y), total)); dPow2[k] = p1 - pw(POW2, y); dNon[k] = Math.max(0, total - dPow3[k]);
    ccsMax[k] = pw(CCSMAX, y); cdr2[k] = pw(CDR2, y);
    chX[k] = Math.max(0, (P1.ch4[k] - P3.ch4[k]) - CH4_PER_GT_POWER * dPow3[k]);
    dFg[k] = pw(FG1, y) - pw(FG3, y);
  }
  /* reductions delivered by one lever in year index j */
  function powerCut(l, j) { return l <= 1 ? l * dPow3[j] : dPow3[j] + (l - 1) / (MAX.power - 1) * (dPow2[j] - dPow3[j]); }
  function ccsWanted(l, j) { const c3 = SHARE.ccs * dNon[j]; return l <= 1 ? l * c3 : c3 + (l - 1) / (MAX.ccs - 1) * (Math.max(ccsMax[j], c3) - c3); }
  function cdrAt(l, j) {
    const a = P1.cdr[j], b = cdr2[j], c = P3.cdr[j];
    if (l <= 0.8) return a + l / 0.8 * (b - a);
    if (l <= 1) return b + (l - 0.8) / 0.2 * (c - b);
    return c + (l - 1) * (c - a);
  }
  function build(lv) {
    const d = Math.round(lv.delay || 0);
    const p = { fossil: new Float64Array(NF), luc: new Float64Array(NF), cdr: new Float64Array(NF), ch4: new Float64Array(NF), n2o: new Float64Array(NF),
      ccs: new Float64Array(NF), halo: Math.max(0, Math.min(1, lv.other || 0)) };
    for (let k = 0; k < NF; k++) {
      const j = k - d;
      if (j < 0) { p.fossil[k] = P1.fossil[k]; p.luc[k] = P1.luc[k]; p.cdr[k] = P1.cdr[k]; p.ch4[k] = P1.ch4[k]; p.n2o[k] = P1.n2o[k]; continue; }
      const pc = powerCut(lv.power, j);
      const before = Math.max(FOSSIL_FLOOR, P1.fossil[k] - pc - (lv.elec * SHARE.elec + lv.eff * SHARE.eff + lv.ind * SHARE.ind) * dNon[j]);
      const cap = Math.min(ccsWanted(lv.ccs, j), CCS_CAP * before);
      p.ccs[k] = cap; p.fossil[k] = Math.max(FOSSIL_FLOOR, before - cap);
      p.cdr[k] = Math.max(0, P1.cdr[k] + (cdrAt(lv.cdr, j) - P1.cdr[j]));
      p.ch4[k] = Math.max(110, P1.ch4[k] - CH4_PER_GT_POWER * pc - lv.ch4 * chX[j]);
      p.luc[k] = P1.luc[k] - lv.land * (P1.luc[j] - P3.luc[j]);
      p.n2o[k] = Math.max(0.5, P1.n2o[k] - lv.other * (P1.n2o[j] - P3.n2o[j]));
    }
    return p;
  }
  /* what one lever alone removes in a given year, Gt CO2-equivalent (methane, N2O and F-gases at GWP100) */
  function effect(id, lv, year) {
    const j = year - YN - Math.round(lv.delay || 0), l = lv[id]; if (j < 0 || j >= NF) return 0;
    switch (id) {
      case 'power': return powerCut(l, j);
      case 'elec': case 'eff': case 'ind': return l * SHARE[id] * dNon[j];
      case 'ccs': return ccsWanted(l, j);
      case 'cdr': return cdrAt(l, j) - P1.cdr[j];
      case 'ch4': return l * chX[j] * 0.0279;
      case 'land': return l * (P1.luc[j] - P3.luc[j]);
      case 'other': return l * ((P1.n2o[j] - P3.n2o[j]) * 2.6 + dFg[j]);
    }
    return 0;
  }
  const presets = {
    trend: { power: 0, elec: 0, eff: 0, ind: 0, ccs: 0, cdr: 0, ch4: 0, land: 0, other: 0, delay: 0 },
    max: { power: 1.2, elec: 0, eff: 0, ind: 0, ccs: 2.0, cdr: 0.8, ch4: 0, land: 0, other: 0, delay: 0 },
    plan: { power: 1, elec: 1, eff: 1, ind: 1, ccs: 1, cdr: 1, ch4: 1, land: 1, other: 1, delay: 0 }
  };
  return { build: build, effect: effect, presets: presets, MAX: MAX, NF: NF, YN: YN };
}
