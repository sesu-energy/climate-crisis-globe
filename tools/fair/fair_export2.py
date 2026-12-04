# -*- coding: utf-8 -*-
"""Stage 2: reference implementation of the browser engine in numpy, validation against FaIR
per member, and the JSON files shipped with the page."""
import json
import os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
W = os.path.join(os.environ.get('WORK_DIR', 'work'), '')
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'docs', 'data', '')
P = dict(np.load(W + 'export_stage1.npz'))
sh = json.load(open(W + 'export_shared.json'))
RUN = {sc: np.load(W + 'run_%s.npz' % sc) for sc in ('S1', 'S2', 'S3')}
tb = RUN['S1']['tb']
ib = lambda y: int(np.where(tb == y)[0][0])
Y0, Y1 = 2026, 2100
NY = Y1 - Y0 + 1
i26 = ib(2026)
A1, B1, C1, D1 = -2.4785e-07, 0.00075906, -0.0021492, 5.2488
A2, B2, C2, D2 = -0.00034197, 0.00025455, -0.00024357, 0.12173
A3, B3, D3 = -8.9603e-05, -0.00012462, 0.045194
CREF, MREF, NREF = 277.15, 731.41, 273.87
CAMAX = CREF - B1 / (2 * A1)


def h_co2(C, N):
    ap = np.where(C <= CREF, D1, np.where(C <= CAMAX, D1 + A1 * (C - CREF) ** 2 + B1 * (C - CREF), D1 - B1 ** 2 / (4 * A1)))
    return (ap + C1 * np.sqrt(N)) * np.log(C / CREF)


def h_ch4(M, N):
    return (A3 * np.sqrt(M) + B3 * np.sqrt(N) + D3) * (np.sqrt(M) - np.sqrt(MREF))


def h_n2o(C, N, M):
    return (A2 * np.sqrt(C) + B2 * np.sqrt(N) + C2 * np.sqrt(M) + D2) * (np.sqrt(N) - np.sqrt(NREF))


R1 = RUN['S1']
STATE = dict(gb=P['gb'], gM=P['gM'], gN=P['gN'], cum=P['cum'], cumA=P['cumA'],
             X=np.stack([R1['zeta'][i26], R1['T'][i26], R1['T2'][i26], R1['T3'][i26]], axis=1))
OFF_CO2 = h_co2(P['c0'], 270.1); OFF_CH4 = h_ch4(729.2, 270.1); OFF_N2O = h_n2o(P['c0'], 270.1, 729.2)


def mini_run(E, minor, eesc):
    """E: dict of arrays (NY,) for FFI (net of removals), AFOLU, CH4, N2O, Sulfur, BC, OC, NOx, VOC, CO, NH3.
    minor: (NY, n) prescribed forcing at bounds Y0+1..Y1+1. eesc: (NY+1,) at bounds Y0..Y1+1."""
    be, bc, cs, cpe = sh['base_e'], sh['base_c'], sh['ch4sens'], sh['cpe']
    a = np.array(sh['a']); tau = np.array(sh['tau'])
    gb = STATE['gb'].copy(); gM = STATE['gM'].copy(); gN = STATE['gN'].copy()
    cum = STATE['cum'].copy(); cumA = STATE['cumA'].copy(); X = STATE['X'].copy()
    n = gM.size
    C = P['c0'] + cpe['CO2'] * gb.sum(axis=1); M = bc['CH4'] + cpe['CH4'] * gM; N = bc['N2O'] + cpe['N2O'] * gN
    out = dict(T=np.empty((NY, n)), C=np.empty((NY, n)), M=np.empty((NY, n)), F=np.empty((NY, n)), Faer=np.empty((NY, n)))
    for k in range(NY):
        T1 = X[:, 1]
        air = gb.sum(axis=1)
        iirf = np.minimum(P['r0'] + P['rU'] * (cum - air) + P['rT'] * T1 + P['rA'] * air, sh['iirf_max'])
        al = sh['g0'] * np.exp(iirf / sh['g1'])
        fac = lambda x: np.maximum(1 + x, 0.01)
        alm = (fac((M - bc['CH4']) * cs['CH4']) * fac((N - bc['N2O']) * cs['N2O']) * fac((eesc[k] - bc['EESC']) * cs['EESC'])
               * fac((E['NOx'][k] - be['NOx']) * cs['NOx']) * fac((E['VOC'][k] - be['VOC']) * cs['VOC']) * (1 + T1 * cs['T']))
        eco2 = E['FFI'][k] + E['AFOLU'][k]
        dr = 1.0 / (al[:, None] * tau[None, :]); df = np.exp(-dr)
        gb = a[None, :] * eco2 / dr * (1 - df) + gb * df
        dr = 1.0 / (alm * sh['tauCH4']); df = np.exp(-dr)
        gM = (E['CH4'][k] - be['CH4']) / dr * (1 - df) + gM * df
        dr = 1.0 / (sh['alphaN2O'] * sh['tauN2O']); df = np.exp(-dr)
        gN = (E['N2O'][k] - be['N2O']) / dr * (1 - df) + gN * df
        cum = cum + eco2; cumA = cumA + E['AFOLU'][k]
        C = P['c0'] + cpe['CO2'] * gb.sum(axis=1); M = bc['CH4'] + cpe['CH4'] * gM; N = bc['N2O'] + cpe['N2O'] * gN
        EE = eesc[k + 1]
        f_ghg = (P['sCO2'] * (h_co2(C, N) - OFF_CO2) + P['sCH4'] * (h_ch4(M, N) - OFF_CH4) + P['sN2O'] * (h_n2o(C, N, M) - OFF_N2O))
        ari = (P['ari'][:, 0] * (E['Sulfur'][k] - be['Sulfur']) + P['ari'][:, 1] * (E['BC'][k] - be['BC']) + P['ari'][:, 2] * (E['OC'][k] - be['OC'])
               + P['ari'][:, 3] * (E['NH3'][k] - be['NH3']) + P['ari'][:, 4] * (E['NOx'][k] - be['NOx']) + P['ari'][:, 5] * (E['VOC'][k] - be['VOC'])
               + P['ari'][:, 6] * (M - bc['CH4']) + P['ari'][:, 7] * (N - bc['N2O']))
        aci = P['aci'][:, 3] * (np.log(1 + P['aci'][:, 0] * E['Sulfur'][k] + P['aci'][:, 1] * E['BC'][k] + P['aci'][:, 2] * E['OC'][k])
                                - np.log(1 + P['aci'][:, 0] * be['Sulfur'] + P['aci'][:, 1] * be['BC'] + P['aci'][:, 2] * be['OC']))
        o3 = (P['o3'][:, 0] * (M - bc['CH4']) + P['o3'][:, 1] * (N - bc['N2O']) + P['o3'][:, 2] * (EE - bc['EESC'])
              + P['o3'][:, 3] * (E['NOx'][k] - be['NOx']) + P['o3'][:, 4] * (E['VOC'][k] - be['VOC']) + P['o3'][:, 5] * (E['CO'][k] - be['CO'])
              + sh['o3_T'] * T1)
        other = P['kH2O'] * (M - bc['CH4']) + P['kLAPSI'] * (E['BC'][k] - be['BC']) + P['kLU'] * cumA + minor[k]
        F = f_ghg + ari + aci + o3 + other
        Xn = np.einsum('nij,nj->ni', P['D'], X) + P['fv'] * F[:, None]
        out['T'][k] = 0.5 * (T1 + Xn[:, 1]) - P['base']
        out['C'][k] = C; out['M'][k] = M; out['F'][k] = F; out['Faer'][k] = ari + aci
        X = Xn
    return out


def minor_of(R):
    tot = R['fsum'].copy()
    for s in ('CO2', 'CH4', 'N2O', 'Aerosol-radiation interactions', 'Aerosol-cloud interactions', 'Ozone',
              'Light absorbing particles on snow and ice', 'Stratospheric water vapour', 'Land use'):
        tot = tot - R['f_' + s]
    return tot[[ib(y) for y in range(Y0 + 1, Y1 + 2)]]


def emis_of(R):
    sel = slice(i26, i26 + NY)
    E = {k: R['e_' + k][sel, 0] for k in ('CH4', 'N2O', 'Sulfur', 'BC', 'OC', 'NOx', 'VOC', 'CO', 'NH3')}
    E['FFI'] = R['e_CO2 FFI'][sel, 0]; E['AFOLU'] = R['e_CO2 AFOLU'][sel, 0]
    return E


def eesc_of(R):
    return R['c_Equivalent effective stratospheric chlorine'][[ib(y) for y in range(Y0, Y1 + 2)], 0]


def fair_T(R):
    T = R['T']; ann = 0.5 * (T[:-1] + T[1:])
    return ann[i26:i26 + NY] - P['base'][None, :]


val = {}
for sc in ('S1', 'S2', 'S3'):
    R = RUN[sc]
    o = mini_run(emis_of(R), minor_of(R), eesc_of(R))
    ref = fair_T(R)
    print(sc, 'max |T - FaIR| over members and years: %.2e' % np.max(np.abs(o['T'] - ref)),
          ' CO2 2101: %.2e ppm' % np.max(np.abs(o['C'][-1] - R['c_CO2'][ib(2101)])), ' CH4: %.2e ppb' % np.max(np.abs(o['M'][-1] - R['c_CH4'][ib(2101)])),
          '| median T2100 %.3f' % np.median(o['T'][-1]))
    val[sc] = dict(T2050=np.round(ref[2050 - Y0], 4).tolist(), T2100=np.round(ref[2100 - Y0], 4).tolist(),
                   q=np.round(np.percentile(ref, [5, 17, 50, 83, 95], axis=1), 4).tolist())
json.dump(val, open(W + 'validation.json', 'w'))

# ---------------- shipping files --------------------------------------------------------------
def r6(x):
    return float('%.7g' % x)

hm = minor_of(RUN['S1']); hl = minor_of(RUN['S3'])
n = P['r0'].size
lines = []
for m in range(n):
    rec = dict(
        D=[r6(x) for x in P['D'][m].ravel()], fv=[r6(x) for x in P['fv'][m]],
        cc=[r6(P[k][m]) for k in ('r0', 'rU', 'rT', 'rA', 'c0')],
        fs=[r6(P[k][m]) for k in ('sCO2', 'sCH4', 'sN2O', 'kH2O', 'kLAPSI', 'kLU')],
        ari=[r6(x) for x in P['ari'][m, :8]], aci=[r6(x) for x in P['aci'][m]], o3=[r6(x) for x in P['o3'][m]],
        st=[r6(x) for x in list(STATE['gb'][m]) + [STATE['gM'][m], STATE['gN'][m], STATE['cum'][m], STATE['cumA'][m]] + list(STATE['X'][m])],
        base=r6(P['base'][m]), ecs=round(float(P['ecs'][m]), 3), tcr=round(float(P['tcr'][m]), 3),
        hm=[int(round(x * 1e4)) for x in hm[:, m]], hl=[int(round(x * 1e4)) for x in hl[:, m]])
    lines.append(json.dumps(rec, separators=(',', ':')))
open(OUT + 'ensemble.json', 'w').write('[\n' + ',\n'.join(lines) + '\n]\n')

res = json.load(open(os.path.join(HERE, 'pathways.json')))
fr = json.load(open(W + 'fair_results.json'))
Yr = np.array(res['S1']['years'])
sel = (Yr >= Y0) & (Yr <= Y1)
i25 = ib(2025)
lev25 = {k: float(R1['e_' + k][i25, 0]) for k in ('CH4', 'N2O', 'Sulfur', 'BC', 'OC', 'NOx', 'VOC', 'CO', 'NH3')}
n2o_anchor = {'S1': {2025: 1.0, 2050: 1.10, 2150: 1.10}, 'S3': {2025: 1.0, 2035: 0.97, 2050: 0.82, 2100: 0.72, 2150: 0.70}}
def pw(years, anchors):
    xs = sorted(anchors); return np.interp(years, xs, [anchors[x] for x in xs])
presets = {}
for key, (nk, halo, shift) in {'S1': ('S1', 0, 0), 'S1L': ('S1', 0, 0), 'S1H': ('S1', 0, 0), 'S2': ('S1', 0, 0), 'S3': ('S3', 1, 0), 'S3+5': ('S3', 1, 5), 'S3+10': ('S3', 1, 10)}.items():
    r = res[key]
    na = {(k + shift if k > 2026 else k): v for k, v in n2o_anchor[nk].items()}
    presets[key] = dict(fossil=np.round(np.array(r['fossil'])[sel], 3).tolist(), luc=np.round(np.array(r['luc'])[sel], 3).tolist(),
                        cdr=np.round(np.array(r['cdr'])[sel], 4).tolist(), ch4=np.round(np.array(r['ch4'])[sel], 2).tolist(),
                        n2o=np.round(pw(np.arange(Y0, Y1 + 1), na), 4).tolist(), halo=halo)
fairq = {}
for key in fr['scenarios']:
    d = fr['scenarios'][key]
    yy = np.array(d['years']); s2 = (yy >= 1850) & (yy <= 2100)
    fairq[key] = {q: np.round(np.array(d[q])[s2], 3).tolist() for q in ('q5', 'q17', 'q50', 'q83', 'q95')}
    fairq[key]['peak'] = [round(x, 3) for x in d['peak']]; fairq[key]['p_gt'] = d['p_gt']; fairq[key]['peak_year'] = d['peak_year']
hist_sel = slice(ib(1850), ib(2026))
engine = dict(
    meta=dict(model='FaIR v2.2.5 equations', calibration='fair-calibrate v1.4.1, 841-member AR6-consistent ensemble', y0=Y0, y1=Y1, members=n),
    shared=sh, lev25=lev25,
    floors=dict(Sulfur=0.123, BC=0.314, OC=0.496, NOx=0.325, CO=0.464, VOC=0.32),
    nh3=np.round(RUN['S1']['e_NH3'][i26:i26 + NY, 0], 3).tolist(),
    eesc_m=np.round(eesc_of(RUN['S1']), 2).tolist(), eesc_l=np.round(eesc_of(RUN['S3']), 2).tolist(),
    presets=presets, fair=fairq,
    hist=dict(years=list(range(1850, 2026)),
              co2ppm=np.round(np.median(R1['c_CO2'][hist_sel], axis=1), 2).tolist(),
              ch4ppb=np.round(np.median(R1['c_CH4'][hist_sel], axis=1), 1).tolist(),
              ffi=np.round(R1['e_CO2 FFI'][hist_sel, 0], 3).tolist(), afolu=np.round(R1['e_CO2 AFOLU'][hist_sel, 0], 3).tolist(),
              ch4e=np.round(R1['e_CH4'][hist_sel, 0], 1).tolist(),
              erf=np.round(np.median(R1['fsum'][hist_sel], axis=1), 3).tolist(),
              aer=np.round(np.median((R1['f_Aerosol-radiation interactions'] + R1['f_Aerosol-cloud interactions'])[hist_sel], axis=1), 3).tolist()))
json.dump(engine, open(OUT + 'engine.json', 'w'), separators=(',', ':'))
import os
print('ensemble.json %.0f KB, engine.json %.0f KB' % (os.path.getsize(OUT + 'ensemble.json') / 1024, os.path.getsize(OUT + 'engine.json') / 1024))
print('lev25', {k: round(v, 2) for k, v in lev25.items()})
print('ECS 5/50/95', np.percentile(P['ecs'], [5, 50, 95]).round(2), 'TCR', np.percentile(P['tcr'], [5, 50, 95]).round(2))
