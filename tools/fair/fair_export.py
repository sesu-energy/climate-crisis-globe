# -*- coding: utf-8 -*-
"""Export what the in-browser engine needs from FaIR v2.2.5 (calibration v1.4.1):
per-member parameters, model state at the start of 2026, prescribed minor forcings,
and per-member validation targets. Also checks my reading of FaIR's forcing formulas."""
import json
import os
import sys
import numpy as np
import pandas as pd

sys.argv = ['x']
import fair_run as fr

WORK = fr.OUT
OUT_SIM = os.path.join(os.path.dirname(os.path.dirname(fr.HERE)), 'docs', 'data', '')
Y0, Y1 = 2026, 2100                      # emission years simulated in the browser
A1, B1, C1, D1 = -2.4785e-07, 0.00075906, -0.0021492, 5.2488
A2, B2, C2, D2 = -0.00034197, 0.00025455, -0.00024357, 0.12173
A3, B3, D3 = -8.9603e-05, -0.00012462, 0.045194
CREF, MREF, NREF = 277.15, 731.41, 273.87


def h_co2(C, N):
    camax = CREF - B1 / (2 * A1)
    ap = np.where(C <= CREF, D1, np.where(C <= camax, D1 + A1 * (C - CREF) ** 2 + B1 * (C - CREF), D1 - B1 ** 2 / (4 * A1)))
    return (ap + C1 * np.sqrt(N)) * np.log(C / CREF)


def h_ch4(M, N):
    return (A3 * np.sqrt(M) + B3 * np.sqrt(N) + D3) * (np.sqrt(M) - np.sqrt(MREF))


def h_n2o(C, N, M):
    return (A2 * np.sqrt(C) + B2 * np.sqrt(N) + C2 * np.sqrt(M) + D2) * (np.sqrt(N) - np.sqrt(NREF))


def grab(f):
    """Pull arrays (time, config) for the single scenario of a finished run."""
    tb = np.asarray(f.timebounds)
    sp = list(np.asarray(f.species))
    g = {}
    g['tb'] = tb
    g['T'] = f.temperature.values[:, 0, :, 0]
    g['state'] = None
    for s in ('CO2', 'CH4', 'N2O', 'Equivalent effective stratospheric chlorine'):
        g['c_' + s] = f.concentration.sel(specie=s).values[:, 0, :]
    for s in ('CO2', 'CH4', 'N2O', 'Aerosol-radiation interactions', 'Aerosol-cloud interactions', 'Ozone',
              'Light absorbing particles on snow and ice', 'Stratospheric water vapour', 'Land use', 'Solar', 'Volcanic'):
        g['f_' + s] = f.forcing.sel(specie=s).values[:, 0, :]
    g['fsum'] = f.forcing_sum.values[:, 0, :]
    g['zeta'] = f.stochastic_forcing.values[:, 0, :]
    g['T2'] = f.temperature.values[:, 0, :, 1]
    g['T3'] = f.temperature.values[:, 0, :, 2]
    for s in ('CO2 FFI', 'CO2 AFOLU', 'CO2', 'CH4', 'N2O', 'Sulfur', 'BC', 'OC', 'NOx', 'VOC', 'CO', 'NH3'):
        g['e_' + s] = f.emissions.sel(specie=s).values[:, 0, :]
    g['cum_CO2'] = f.cumulative_emissions.sel(specie='CO2').values[:, 0, :]
    g['cum_AFOLU'] = f.cumulative_emissions.sel(specie='CO2 AFOLU').values[:, 0, :]
    g['air_CO2'] = f.airborne_emissions.sel(specie='CO2').values[:, 0, :]
    g['air_CH4'] = f.airborne_emissions.sel(specie='CH4').values[:, 0, :]
    g['air_N2O'] = f.airborne_emissions.sel(specie='N2O').values[:, 0, :]
    return g


def main():
    import os
    os.makedirs(OUT_SIM, exist_ok=True)
    epath, fpath, names = fr.build_emissions()
    runs = {}
    extra = {}
    for sc in ('S1', 'S3', 'S2'):
        f = fr.run_one(sc, epath, fpath)
        runs[sc] = grab(f)
        if sc == 'S1':
            scfg = f.species_configs
            sp = list(np.asarray(f.species))
            ncfg = f.ebms['eb_matrix_d'].shape[0]
            def col(name, s):
                v = np.asarray(scfg[name].sel(specie=s).values, dtype=float)
                return np.broadcast_to(np.atleast_1d(v), (ncfg,)).copy() if v.ndim <= 1 and v.size in (1, ncfg) else v
            P = {}
            P['D'] = f.ebms['eb_matrix_d'].values                     # (841,4,4)
            P['fv'] = f.ebms['forcing_vector_d'].values               # (841,4)
            P['ecs'] = f.ebms['ecs'].values; P['tcr'] = f.ebms['tcr'].values
            for k, nm in (('r0', 'iirf_0'), ('rU', 'iirf_uptake'), ('rT', 'iirf_temperature'), ('rA', 'iirf_airborne'), ('c0', 'baseline_concentration')):
                P[k] = col(nm, 'CO2')
            P['ari'] = np.stack([col('erfari_radiative_efficiency', s) for s in ('Sulfur', 'BC', 'OC', 'NH3', 'NOx', 'VOC', 'CH4', 'N2O', 'Equivalent effective stratospheric chlorine')], axis=1)
            P['aci'] = np.stack([col('aci_shape', 'Sulfur'), col('aci_shape', 'BC'), col('aci_shape', 'OC'), np.broadcast_to(np.ravel(scfg['aci_scale'].values), (ncfg,))], axis=1)
            P['o3'] = np.stack([col('ozone_radiative_efficiency', s) for s in ('CH4', 'N2O', 'Equivalent effective stratospheric chlorine', 'NOx', 'VOC', 'CO')], axis=1)
            shared = dict(
                g0=float(col('g0', 'CO2')[0]), g1=float(col('g1', 'CO2')[0]),
                a=[0.2173, 0.2240, 0.2824, 0.2763], tau=[1e9, 394.4, 36.54, 4.304],
                cpe=dict(CO2=float(col('concentration_per_emission', 'CO2')[0]), CH4=float(col('concentration_per_emission', 'CH4')[0]), N2O=float(col('concentration_per_emission', 'N2O')[0])),
                tauCH4=float(np.ravel(scfg['unperturbed_lifetime'].sel(specie='CH4').values)[0]), tauN2O=109.0,
                alphaN2O=float(col('g0', 'N2O')[0] * np.exp(col('iirf_0', 'N2O')[0] / col('g1', 'N2O')[0])),
                ch4sens=dict(CH4=float(col('ch4_lifetime_chemical_sensitivity', 'CH4')[0]), N2O=float(col('ch4_lifetime_chemical_sensitivity', 'N2O')[0]),
                             NOx=float(col('ch4_lifetime_chemical_sensitivity', 'NOx')[0]), VOC=float(col('ch4_lifetime_chemical_sensitivity', 'VOC')[0]),
                             EESC=float(col('ch4_lifetime_chemical_sensitivity', 'Equivalent effective stratospheric chlorine')[0]), T=-0.0463),
                base_e=dict(Sulfur=2.293964929, BC=2.096765609, OC=15.44571911, NOx=19.4168329, VOC=60.62284009, CO=348.4549732, NH3=6.656462698, CH4=38.246272, N2O=1.00046404),
                base_c=dict(CH4=729.2, N2O=270.1, EESC=float(col('baseline_concentration', 'Equivalent effective stratospheric chlorine')[0])),
                o3_T=-0.037, ref=dict(CO2=CREF, CH4=MREF, N2O=NREF), iirf_max=100.0)
            extra['P'] = P; extra['shared'] = shared
        del f

    R = runs['S1']
    tb = R['tb']
    ib = lambda y: int(np.where(tb == y)[0][0])          # index of a time bound
    it = lambda y: int(np.where(tb == y)[0][0])          # timepoint y+0.5 has the same index as bound y
    P = extra['P']; sh = extra['shared']
    i26 = ib(2026)
    # ---- effective forcing scales from the run itself (start of 2026) -------------------------
    C, M, N = R['c_CO2'][i26], R['c_CH4'][i26], R['c_N2O'][i26]
    P['sCO2'] = R['f_CO2'][i26] / (h_co2(C, N) - h_co2(P['c0'], np.full_like(C, 270.1)))
    P['sCH4'] = R['f_CH4'][i26] / (h_ch4(M, N) - h_ch4(729.2, 270.1))
    P['sN2O'] = R['f_N2O'][i26] / (h_n2o(C, N, M) - h_n2o(P['c0'], 270.1, 729.2))
    P['kH2O'] = R['f_Stratospheric water vapour'][i26] / (M - 729.2)
    P['kLAPSI'] = R['f_Light absorbing particles on snow and ice'][i26] / (R['e_BC'][i26 - 1] - sh['base_e']['BC'])
    P['kLU'] = R['f_Land use'][i26] / R['cum_AFOLU'][i26]
    w = np.ones(52); w[0] = 0.5; w[-1] = 0.5
    P['base'] = np.average(R['T'][(tb >= 1850) & (tb <= 1901)], weights=w, axis=0)

    # ---- check my reading of the forcing formulas against FaIR (all members, three years) ------
    def check(Rr, label):
        worst = {}
        for y in (2026, 2050, 2100):
            i = ib(y); e = i - 1                                   # forcing at bound y uses emissions of year y-1
            C, M, N, EE = Rr['c_CO2'][i], Rr['c_CH4'][i], Rr['c_N2O'][i], Rr['c_Equivalent effective stratospheric chlorine'][i]
            be, bc = sh['base_e'], sh['base_c']
            f_co2 = P['sCO2'] * (h_co2(C, N) - h_co2(P['c0'], 270.1))
            f_ch4 = P['sCH4'] * (h_ch4(M, N) - h_ch4(729.2, 270.1))
            f_n2o = P['sN2O'] * (h_n2o(C, N, M) - h_n2o(P['c0'], 270.1, 729.2))
            ari = (P['ari'][:, 0] * (Rr['e_Sulfur'][e] - be['Sulfur']) + P['ari'][:, 1] * (Rr['e_BC'][e] - be['BC']) + P['ari'][:, 2] * (Rr['e_OC'][e] - be['OC'])
                   + P['ari'][:, 3] * (Rr['e_NH3'][e] - be['NH3']) + P['ari'][:, 4] * (Rr['e_NOx'][e] - be['NOx']) + P['ari'][:, 5] * (Rr['e_VOC'][e] - be['VOC'])
                   + P['ari'][:, 6] * (M - bc['CH4']) + P['ari'][:, 7] * (N - bc['N2O']))   # EESC is not yet set when FaIR computes ERFari
            aci = P['aci'][:, 3] * (np.log(1 + P['aci'][:, 0] * Rr['e_Sulfur'][e] + P['aci'][:, 1] * Rr['e_BC'][e] + P['aci'][:, 2] * Rr['e_OC'][e])
                                    - np.log(1 + P['aci'][:, 0] * be['Sulfur'] + P['aci'][:, 1] * be['BC'] + P['aci'][:, 2] * be['OC']))
            o3 = (P['o3'][:, 0] * (M - bc['CH4']) + P['o3'][:, 1] * (N - bc['N2O']) + P['o3'][:, 2] * (EE - bc['EESC'])
                  + P['o3'][:, 3] * (Rr['e_NOx'][e] - be['NOx']) + P['o3'][:, 4] * (Rr['e_VOC'][e] - be['VOC']) + P['o3'][:, 5] * (Rr['e_CO'][e] - be['CO'])
                  + sh['o3_T'] * Rr['T'][i - 1])
            h2o = P['kH2O'] * (M - 729.2); lap = P['kLAPSI'] * (Rr['e_BC'][e] - be['BC']); lu = P['kLU'] * Rr['cum_AFOLU'][i]
            for nm, mine, ref in (('CO2', f_co2, Rr['f_CO2'][i]), ('CH4', f_ch4, Rr['f_CH4'][i]), ('N2O', f_n2o, Rr['f_N2O'][i]),
                                  ('ARI', ari, Rr['f_Aerosol-radiation interactions'][i]), ('ACI', aci, Rr['f_Aerosol-cloud interactions'][i]),
                                  ('O3', o3, Rr['f_Ozone'][i]), ('H2O', h2o, Rr['f_Stratospheric water vapour'][i]),
                                  ('LAPSI', lap, Rr['f_Light absorbing particles on snow and ice'][i]), ('LU', lu, Rr['f_Land use'][i])):
                worst[nm] = max(worst.get(nm, 0.0), float(np.max(np.abs(mine - ref))))
        print(label, 'max |mine - FaIR| W/m2:', {k: round(v, 5) for k, v in worst.items()})
    for sc in ('S1', 'S3', 'S2'):
        check(runs[sc], sc)

    # ---- prescribed minor forcing (halogenated gases + solar + volcanic) per member ------------
    def minor(Rr):
        tot = Rr['fsum'].copy()
        for s in ('CO2', 'CH4', 'N2O', 'Aerosol-radiation interactions', 'Aerosol-cloud interactions', 'Ozone',
                  'Light absorbing particles on snow and ice', 'Stratospheric water vapour', 'Land use'):
            tot = tot - Rr['f_' + s]
        return tot
    bsel = [ib(y) for y in range(Y0 + 1, Y1 + 2)]                 # bounds 2027..2101
    hm = minor(runs['S1'])[bsel]; hl = minor(runs['S3'])[bsel]    # (75, 841)
    ee_m = runs['S1']['c_Equivalent effective stratospheric chlorine'][[ib(y) for y in range(Y0, Y1 + 2)], 0]
    ee_l = runs['S3']['c_Equivalent effective stratospheric chlorine'][[ib(y) for y in range(Y0, Y1 + 2)], 0]

    # ---- state at the start of 2026 ------------------------------------------------------------
    # gas boxes are not kept per time step by FaIR; rebuild CO2 boxes by replaying 1750-2025 with FaIR's alpha
    n = P['r0'].size
    boxes = np.zeros((n, 4)); cum = np.zeros(n)
    a = np.array(sh['a']); tau = np.array(sh['tau'])
    eco2 = R['e_CO2']; T = R['T']
    for i in range(i26):
        air = boxes.sum(axis=1)
        iirf = P['r0'] + P['rU'] * (cum - air) + P['rT'] * T[i] + P['rA'] * air
        iirf = np.minimum(iirf, 100.0)
        alpha = sh['g0'] * np.exp(iirf / sh['g1'])
        dr = 1.0 / (alpha[:, None] * tau[None, :]); df = np.exp(-dr)
        boxes = a[None, :] * eco2[i][:, None] / dr * (1 - df) + boxes * df
        cum = cum + eco2[i]
    conc = P['c0'] + sh['cpe']['CO2'] * boxes.sum(axis=1)
    print('CO2 replay check: max |conc - FaIR| ppm at 2026 =', float(np.max(np.abs(conc - R['c_CO2'][i26]))),
          ' cum diff', float(np.max(np.abs(cum - R['cum_CO2'][i26]))))
    P['gb'] = boxes; P['cum'] = cum; P['cumA'] = R['cum_AFOLU'][i26]
    P['gM'] = R['air_CH4'][i26]; P['gN'] = R['air_N2O'][i26]
    # EBM state (4): stochastic forcing state + three layers; FaIR exposes layers and the forcing state
    # state[0] is the filtered forcing; rebuild it from the recursion using stored temperatures
    # T(i+1) = D[1,:] @ state(i) + fv[1] * F(i+1)  ->  solve for state0(i) at i = 2025
    D = P['D']; fv = P['fv']
    Tl = None
    P['_need_state'] = True
    extra['runs'] = runs
    return P, sh, runs, tb, hm, hl, ee_m, ee_l, i26


if __name__ == '__main__':
    P, sh, runs, tb, hm, hl, ee_m, ee_l, i26 = main()
    np.savez(WORK + 'export_stage1.npz', **{k: v for k, v in P.items() if isinstance(v, np.ndarray)}, hm=hm, hl=hl, ee_m=ee_m, ee_l=ee_l)
    json.dump(sh, open(WORK + 'export_shared.json', 'w'))
    for sc, Rr in runs.items():
        np.savez(WORK + 'run_%s.npz' % sc, **{k: v for k, v in Rr.items() if isinstance(v, np.ndarray)})
    print('stage 1 saved')
