# -*- coding: utf-8 -*-
"""Runs the pathways in pathways.json through FaIR v2.2.5 with the calibrated, constrained
ensemble (fair-calibrate v1.4.1, 841 members), forced response only.

Needs FaIR (pip install fair==2.2.5) and a checkout of https://github.com/OMS-NetZero/FAIR for the
calibration files: set FAIR_REPO to that checkout. Outputs go to WORK_DIR (default ./work).
"""
import json
import os
import sys
import numpy as np
import pandas as pd

from fair import FAIR, __version__ as FAIR_VERSION
from fair.interface import fill, initialise
from fair.io import read_properties

D = os.path.join(os.environ.get('FAIR_REPO', 'FAIR'), 'examples', 'data', 'calibrated_constrained_ensemble', '')
EMIS = D + 'extensions_1750-2500.csv'
FORC = D + 'volcanic_solar.csv'
PARAMS = D + 'calibrated_constrained_parameters_calibration1.4.1.csv'
SPECIES = D + 'species_configs_properties_calibration1.4.1.csv'
OUT = os.path.join(os.environ.get('WORK_DIR', 'work'), '')
os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
END = 2150
AER_FLOOR = 0.20


def pw(years, anchors):
    xs = sorted(anchors)
    return np.interp(years, xs, [anchors[x] for x in xs])


def build_emissions():
    """Return path of an emissions CSV holding the custom scenarios."""
    res = json.load(open(os.path.join(HERE, 'pathways.json')))
    e = pd.read_csv(EMIS)
    ycols = [c for c in e.columns if c[0].isdigit()]
    yrs = np.array([float(c) - 0.5 for c in ycols])          # 1750 .. 2500 (emission year)
    Y = np.array(res['S1']['years'])                          # 2026 .. 2150
    hist = {'CO2 FFI': {2023: 37.9, 2024: 38.0, 2025: 38.4},  # Global Carbon Budget 2026
            'CO2 AFOLU': {2023: 4.6, 2024: 4.6, 2025: 4.4}}
    n2o_anchor = {'S1': {2025: 1.0, 2050: 1.10, 2150: 1.10},
                  'S3': {2025: 1.0, 2035: 0.97, 2050: 0.82, 2100: 0.72, 2150: 0.70}}
    plan = {  # name: (results key, template for halogenated gases, N2O anchors, shift)
        'S1': ('S1', 'medium-extension', 'S1', 0), 'S1L': ('S1L', 'medium-extension', 'S1', 0),
        'S1H': ('S1H', 'medium-extension', 'S1', 0), 'S2': ('S2', 'medium-extension', 'S1', 0),
        'S3': ('S3', 'low', 'S3', 0), 'S3+5': ('S3+5', 'low', 'S3', 5), 'S3+10': ('S3+10', 'low', 'S3', 10)}
    base = e[e.scenario == 'medium-extension'].set_index('variable')
    vlow = e[e.scenario == 'verylow'].set_index('variable')
    floors = {}
    rows = []
    for name, (key, hal_tpl, n2o_key, shift) in plan.items():
        r = res[key]
        fossil = np.array(r['fossil']); luc = np.array(r['luc']); cdr = np.array(r['cdr']); ch4 = np.array(r['ch4'])
        aidx = AER_FLOOR + (1 - AER_FLOOR) * np.maximum(fossil, 0) / 38.4 * np.exp(-0.01 * (Y - 2025))
        na = {(k + shift if k > 2026 else k): v for k, v in n2o_anchor[n2o_key].items()}
        n2of = pw(Y, na)
        tpl_hal = e[e.scenario == hal_tpl].set_index('variable')
        for var in base.index:
            src = base.loc[var]
            vals = src[ycols].astype(float).values.copy()
            i25 = int(np.where(yrs == 2025)[0][0])
            fut = (yrs >= 2026) & (yrs <= 2150)
            if var == 'CO2 FFI':
                for y, v in hist[var].items():
                    vals[yrs == y] = v
                vals[fut] = fossil - cdr
            elif var == 'CO2 AFOLU':
                for y, v in hist[var].items():
                    vals[yrs == y] = v
                vals[fut] = luc
            elif var == 'CH4':
                vals[fut] = vals[i25] * ch4 / 360.0
            elif var == 'N2O':
                vals[fut] = vals[i25] * n2of
            elif var in ('Sulfur', 'BC', 'OC', 'NOx', 'CO', 'VOC'):
                # share not tied to fossil fuels = level left in FaIR's lowest scenario by 2100
                floor = float(vlow.loc[var][ycols].astype(float).values[yrs == 2100][0]) / vals[i25]
                g = np.maximum(fossil, 0) / 38.4 * np.exp(-0.01 * (Y - 2025))
                vals[fut] = vals[i25] * (floor + (1 - floor) * g)
                floors[var] = round(floor, 3)
            elif var == 'NH3':
                pass
            else:                                   # halogenated gases follow the chosen template
                vals = tpl_hal.loc[var][ycols].astype(float).values.copy()
            vals[yrs > 2150] = vals[yrs == 2150][0]
            rows.append([name, 'World', var, src['unit']] + list(vals))
    out = pd.DataFrame(rows, columns=['scenario', 'region', 'variable', 'unit'] + ycols)
    native = ['verylow', 'low', 'medium-extension']
    out = pd.concat([out, e[e.scenario.isin(native)][['scenario', 'region', 'variable', 'unit'] + ycols]])
    print('non-fossil floors', floors)
    path = OUT + 'custom_emissions.csv'
    out.to_csv(path, index=False)
    # forcing file: copy the medium-extension solar/volcanic series for every custom scenario
    v = pd.read_csv(FORC)
    sc_col = v.columns[0]
    vb = v[v[sc_col] == 'medium-extension']
    vr = []
    for name in plan:
        t = vb.copy(); t[sc_col] = name; vr.append(t)
    vr.append(v[v[sc_col].isin(native)])
    fpath = OUT + 'custom_forcing.csv'
    pd.concat(vr).to_csv(fpath, index=False)
    return path, fpath, list(plan.keys()) + native


def run_one(sc, epath, fpath):
    f = FAIR(ch4_method='Thornhill2021')
    f.define_time(1750, END, 1)
    f.define_scenarios([sc])
    df_configs = pd.read_csv(PARAMS, index_col=0)
    f.define_configs(df_configs.index)
    species, properties = read_properties(filename=SPECIES)
    f.define_species(species, properties)
    f.allocate()
    f.fill_from_csv(emissions_file=epath, forcing_file=fpath)
    fill(f.forcing, f.forcing.sel(specie='Volcanic') * df_configs['forcing_scale[Volcanic]'].values.squeeze(), specie='Volcanic')
    fill(f.forcing, f.forcing.sel(specie='Solar') * df_configs['forcing_scale[Solar]'].values.squeeze(), specie='Solar')
    f.fill_species_configs(SPECIES)
    f.override_defaults(PARAMS)
    # forced response only (no internal variability), comparable with human-induced warming
    fill(f.climate_configs['stochastic_run'], False)
    initialise(f.concentration, f.species_configs['baseline_concentration'])
    initialise(f.forcing, 0)
    initialise(f.temperature, 0)
    initialise(f.cumulative_emissions, 0)
    initialise(f.airborne_emissions, 0)
    initialise(f.ocean_heat_content_change, 0)
    f.run(progress=False)
    return f


def main():
    import gc
    epath, fpath, scenarios_all = build_emissions()
    only = sys.argv[1:] or scenarios_all
    try:
        out = json.load(open(OUT + 'fair_results.json'))
    except Exception:
        out = {'fair_version': FAIR_VERSION, 'calibration': 'fair-calibrate v1.4.1 (841 members)', 'scenarios': {}}
    for sc_name in only:
        f = run_one(sc_name, epath, fpath)
        scenarios = [sc_name]
        tb = np.asarray(f.timebounds)
        w = np.ones(52); w[0] = 0.5; w[-1] = 0.5
        for sc in scenarios:
            T = f.temperature.loc[dict(scenario=sc, layer=0)].values           # (timebounds, config)
            base = np.average(T[(tb >= 1850) & (tb <= 1901)], weights=w, axis=0)
            Ta = T - base[None, :]
            # annual mean of year y = mean of bounds y and y+1
            Tm = 0.5 * (Ta[:-1] + Ta[1:]); ym = tb[:-1]
            sel = (ym >= 1850) & (ym <= END - 1)
            q = np.percentile(Tm[sel], [5, 17, 50, 83, 95], axis=1)
            yy = ym[sel].astype(int)
            fut = yy >= 2026
            f100 = (yy >= 2026) & (yy <= 2100)
            peak = Tm[sel][f100].max(axis=0)
            pk_year = yy[f100][np.argmax(np.median(Tm[sel][f100], axis=1))]
            def at(y):
                return Tm[sel][yy == y][0]
            co2 = f.concentration.loc[dict(scenario=sc, specie='CO2')].values
            ch4 = f.concentration.loc[dict(scenario=sc, specie='CH4')].values
            fs = f.forcing_sum.loc[dict(scenario=sc)].values
            aer = (f.forcing.loc[dict(scenario=sc, specie='Aerosol-radiation interactions')].values
                   + f.forcing.loc[dict(scenario=sc, specie='Aerosol-cloud interactions')].values)
            def bq(arr, y):
                return [float(x) for x in np.percentile(arr[tb == y][0], [5, 50, 95])]
            def cross(th):
                med = np.median(Tm[sel], axis=1)
                idx = np.where((yy >= 2020) & (med >= th))[0]
                return int(yy[idx[0]]) if idx.size else None
            d = dict(years=[int(x) for x in yy], q5=q[0].round(3).tolist(), q17=q[1].round(3).tolist(), q50=q[2].round(3).tolist(),
                     q83=q[3].round(3).tolist(), q95=q[4].round(3).tolist(),
                     t2025=[float(x) for x in np.percentile(at(2025), [5, 17, 50, 83, 95])],
                     t2050=[float(x) for x in np.percentile(at(2050), [5, 17, 50, 83, 95])],
                     t2100=[float(x) for x in np.percentile(at(2100), [5, 17, 50, 83, 95])],
                     dec1625=float(np.median(Tm[sel][(yy >= 2016) & (yy <= 2025)].mean(axis=0))),
                     rate=float(np.median(at(2025) - at(2015))),
                     peak=[float(x) for x in np.percentile(peak, [5, 17, 50, 83, 95])], peak_year=int(pk_year),
                     p_gt={str(th): float((peak > th).mean()) for th in (1.5, 1.6, 1.7, 1.8, 2.0, 2.5, 3.0, 3.5)},
                     p2100_gt={str(th): float((at(2100) > th).mean()) for th in (1.5, 2.0, 2.5, 3.0, 3.5, 4.0)},
                     cross15=cross(1.5), cross20=cross(2.0),
                     co2_2025=bq(co2, 2025), co2_2050=bq(co2, 2050), co2_2100=bq(co2, 2100),
                     ch4_2025=bq(ch4, 2025), ch4_2050=bq(ch4, 2050), ch4_2100=bq(ch4, 2100),
                     erf_2025=bq(fs, 2025), erf_2100=bq(fs, 2100), aer_2025=bq(aer, 2025), aer_2050=bq(aer, 2050), aer_2100=bq(aer, 2100))
            comp = {}
            for spn in ('CO2', 'CH4', 'N2O', 'Ozone', 'Aerosol-radiation interactions', 'Aerosol-cloud interactions', 'Solar', 'Volcanic'):
                arr = f.forcing.loc[dict(scenario=sc, specie=spn)].values
                comp[spn] = {str(y): float(np.median(arr[tb == y][0])) for y in (2025, 2050, 2100)}
            d['forcing_median'] = comp
            d['erf_2050'] = bq(fs, 2050)
            out['scenarios'][sc] = d
            print(sc, 'T2025 %.2f' % d['t2025'][2], 'T2050 %.2f (%.2f-%.2f)' % (d['t2050'][2], d['t2050'][0], d['t2050'][4]),
                  'T2100 %.2f (%.2f-%.2f)' % (d['t2100'][2], d['t2100'][0], d['t2100'][4]),
                  'peak<=2100 %.2f (%.2f-%.2f) @%d' % (d['peak'][2], d['peak'][0], d['peak'][4], d['peak_year']),
                  'P>2.0 %.2f' % d['p_gt']['2.0'], 'x1.5', d['cross15'], 'x2.0', d['cross20'],
                  'CO2_2025 %.1f CO2_2100 %.0f' % (d['co2_2025'][1], d['co2_2100'][1]), 'CH4_2025 %.0f' % d['ch4_2025'][1],
                  'ERF2025 %.2f aer2025 %.2f aer2050 %.2f' % (d['erf_2025'][1], d['aer_2025'][1], d['aer_2050'][1]))
            sys.stdout.flush()
        del f
        gc.collect()
        json.dump(out, open(OUT + 'fair_results.json', 'w'))
    print('saved', OUT + 'fair_results.json')


if __name__ == '__main__':
    main()
