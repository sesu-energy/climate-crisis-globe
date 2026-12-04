/* Node check: the lever model reproduces the three report pathways, and the browser engine reproduces FaIR for them. */
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', 'docs', 'data');
const cfg = JSON.parse(fs.readFileSync(path.join(D, 'engine.json'), 'utf8'));
const ens = JSON.parse(fs.readFileSync(path.join(D, 'ensemble.json'), 'utf8'));
const FairEngine = require('../src/engine.js');
const makeLeverModel = new Function(fs.readFileSync(path.join(__dirname, '..', 'src', 'levers.js'), 'utf8') + '; return makeLeverModel;')();
const LM = makeLeverModel(cfg), eng = FairEngine.create(ens, cfg);
const map = { trend: 'S1', max: 'S2', plan: 'S3' };
let worst = 0;
for (const k of Object.keys(map)) {
  const p = LM.build(LM.presets[k]), P = cfg.presets[map[k]];
  let dmax = 0, where = '';
  for (const f of ['fossil', 'luc', 'cdr', 'ch4', 'n2o']) for (let i = 0; i < LM.NF; i++) {
    const d = Math.abs(p[f][i] - P[f][i]); if (d > dmax) { dmax = d; where = f + '@' + (2026 + i) + ' model ' + p[f][i].toFixed(4) + ' preset ' + P[f][i]; }
  }
  const r = eng.run(p), F = cfg.fair[map[k]];
  let dq = 0; for (const q of ['q5', 'q17', 'q50', 'q83', 'q95']) for (let i = 0; i < LM.NF; i++) dq = Math.max(dq, Math.abs(r[q][i] - F[q][176 + i]));
  worst = Math.max(worst, dq);
  const net = Array.from(p.fossil, (v, i) => v + p.luc[i] - p.cdr[i]);
  const nz = net.findIndex(v => v <= 0), pk = p.fossil.indexOf(Math.max(...p.fossil));
  console.log(k, '| max path diff', dmax.toExponential(2), where, '| halo', p.halo, 'vs', P.halo,
    '| max percentile diff vs FaIR', dq.toFixed(4), '| T2100', r.q50[74].toFixed(3), '(' + r.q5[74].toFixed(2) + '-' + r.q95[74].toFixed(2) + ')',
    '| peak', r.peak.q50.toFixed(3), r.peakYear, 'rising', r.stillRising, '| P>1.5/2/3', r.pPeak[1.5].toFixed(3), r.pPeak[2].toFixed(3), r.pPeak[3].toFixed(3),
    '| x15', r.cross15, 'x20', r.cross20, '| net zero', nz < 0 ? null : 2026 + nz, '| fossil peak', 2026 + pk, p.fossil[pk].toFixed(2),
    '| fossil 2050/2100', p.fossil[24].toFixed(2), p.fossil[74].toFixed(2), '| ch4 2050', p.ch4[24].toFixed(1), '| cum', net.reduce((a, b) => a + b, 0).toFixed(0),
    '| ccs 2050/2100', p.ccs[24].toFixed(2), p.ccs[74].toFixed(2));
}
console.log('worst percentile difference vs FaIR:', worst.toFixed(4));
/* monotonicity and ceilings */
const base = Object.assign({}, LM.presets.trend);
for (const id of ['power', 'elec', 'eff', 'ind', 'ccs', 'cdr', 'ch4', 'land', 'other']) {
  const out = [];
  for (const f of [0, 0.5, 1, LM.MAX[id]]) { const lv = Object.assign({}, base); lv[id] = f; const r = eng.run(LM.build(lv)); out.push(f + ': ' + r.q50[74].toFixed(3) + ' [' + LM.effect(id, lv, 2050).toFixed(2) + ' Gt]'); }
  console.log(id.padEnd(6), out.join('  '));
}
const all = {}; for (const id of Object.keys(LM.MAX)) all[id] = LM.MAX[id]; all.delay = 0;
let r = eng.run(LM.build(all)); console.log('all at ceiling: T2100', r.q50[74].toFixed(3), 'peak', r.peak.q50.toFixed(3), r.peakYear, 'P>1.5', r.pPeak[1.5].toFixed(2), 'P>2', r.pPeak[2].toFixed(2));
for (const d of [5, 10, 15]) { const lv = Object.assign({}, LM.presets.plan, { delay: d }); r = eng.run(LM.build(lv)); console.log('plan + delay', d, 'T2100', r.q50[74].toFixed(3), 'peak', r.peak.q50.toFixed(3), r.peakYear, 'P>2', r.pPeak[2].toFixed(3)); }
let t0 = Date.now(); for (let i = 0; i < 10; i++) eng.run(LM.build(all)); console.log('ms per run', (Date.now() - t0) / 10);
