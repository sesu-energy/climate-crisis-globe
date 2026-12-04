/* Node check: the browser engine against FaIR v2.2.5, member by member (2050 and 2100) and percentile by percentile (every year). */
const path = require('path');
const fs = require('fs');
const Engine = require('../src/engine.js');
const ens = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data', 'ensemble.json')));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data', 'engine.json')));
const val = JSON.parse(fs.readFileSync(path.join(__dirname, 'fair_validation.json')));
const eng = Engine.create(ens, cfg);
for (const sc of ['S1', 'S2', 'S3']) {
  const t0 = Date.now();
  const r = eng.run(cfg.presets[sc], { members: true });
  const ms = Date.now() - t0;
  let maxq = 0;
  const names = ['q5', 'q17', 'q50', 'q83', 'q95'];
  names.forEach((q, qi) => { for (let k = 0; k < r.NY; k++) maxq = Math.max(maxq, Math.abs(r[q][k] - val[sc].q[qi][k])); });
  let maxm = 0;
  for (let m = 0; m < r.n; m++) {
    maxm = Math.max(maxm, Math.abs(r.members[(2050 - 2026) * r.n + m] - val[sc].T2050[m]), Math.abs(r.members[(2100 - 2026) * r.n + m] - val[sc].T2100[m]));
  }
  console.log(sc, 'run ms', ms, '| max |percentile - FaIR|', maxq.toFixed(4), '| max per-member |T - FaIR| (2050, 2100)', maxm.toFixed(4),
    '| T2100', r.q50[74].toFixed(2), '(' + r.q5[74].toFixed(2) + '-' + r.q95[74].toFixed(2) + ')', 'peak', r.peak.q50.toFixed(2), '@', r.peakYear, 'P(peak>2)', r.pPeak[2].toFixed(2),
    'CO2', r.co2[74].toFixed(0), 'CH4', r.ch4[74].toFixed(0), 'x1.5', r.cross15, 'x2', r.cross20);
}
