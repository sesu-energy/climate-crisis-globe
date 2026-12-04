# -*- coding: utf-8 -*-
"""Builds the image and data assets under docs/ from public datasets (python3 tools/build_data.py [steps]).

Clone these repositories side by side into one folder and point SOURCES_DIR at it (default: ./sources):
  IPCC-WG1/Atlas (as ipcc-wg1/atlas), nvkelso/natural-earth-vector, cambecc/earth, owid/co2-data
Download these three NASA Earth Observatory images into SOURCES_DIR/nasa/ (links in the README):
  world.topo.bathy.200404.3x5400x2700.jpg   Blue Marble: Next Generation with topography and bathymetry, April 2004
  BlackMarble_2016_01deg.jpg                Earth at Night (Black Marble) 2016, colour map
  gebco_08_rev_elev_5400x2700.jpg           Blue Marble topography (land elevation)
The places step also reads the IANA time zone tables zone.tab and tzdata.zi from TZDIR (default /usr/share/zoneinfo).
Steps: img mask flow pattern precip countries vector places (precip needs pattern in the same run; places needs countries)."""
import glob
import json
import os
import re
import sys

import cv2
import numpy as np
import pandas as pd
from matplotlib.path import Path
from PIL import Image, ImageDraw

H = os.path.join(os.environ.get('SOURCES_DIR', 'sources'), '')
DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', '')
IMG = DIST + 'img/'
DAT = DIST + 'data/'
os.makedirs(IMG, exist_ok=True); os.makedirs(DAT, exist_ok=True)
NASA = H + 'nasa/'
ATLAS = H + 'ipcc-wg1/atlas/'
NE = H + 'nvkelso/natural-earth-vector/geojson/'
EARTH = H + 'cambecc/earth/public/data/'
steps = sys.argv[1:] or ['img', 'mask', 'flow', 'pattern', 'countries', 'vector', 'places']


def land_mask(w=720, h=360, ss=4):
    """1 = land (lakes count as land), rasterised from the Natural Earth 1:50m land polygons."""
    def polygons(path):
        for f in json.load(open(path))['features']:
            g = f['geometry']
            for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
                yield poly

    def ring_area(r):
        x = np.array([c[0] for c in r]); y = np.array([c[1] for c in r])
        return abs(float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))) / 2

    W, Hs = w * ss, h * ss
    im = Image.new('L', (W, Hs), 0); d = ImageDraw.Draw(im)
    px = lambda r: [((c[0] + 180) / 360 * W, (90 - c[1]) / 180 * Hs) for c in r]
    for poly in sorted(polygons(NE + 'ne_50m_land.geojson'), key=lambda q: -ring_area(q[0])):   # largest first, so islands inside holes survive
        d.polygon(px(poly[0]), fill=255)
        for hole in poly[1:]:
            d.polygon(px(hole), fill=0)
    a = np.asarray(im.resize((w, h), Image.BOX), dtype=np.float32) / 255.0
    return (a >= 0.5).astype(np.uint8)


if 'img' in steps:
    # NASA Earth Observatory originals, resampled to the texture sizes the page uses; nothing else is changed
    Image.open(NASA + 'world.topo.bathy.200404.3x5400x2700.jpg').convert('RGB').resize((4096, 2048), Image.LANCZOS).save(IMG + 'earth_day.jpg', quality=88, optimize=True, progressive=True)
    Image.open(NASA + 'BlackMarble_2016_01deg.jpg').convert('RGB').resize((2048, 1024), Image.LANCZOS).save(IMG + 'earth_night.jpg', quality=82, optimize=True)
    Image.open(NASA + 'gebco_08_rev_elev_5400x2700.jpg').convert('L').resize((2048, 1024), Image.LANCZOS).save(IMG + 'earth_topo.jpg', quality=85, optimize=True)
    for f in ('earth_day.jpg', 'earth_night.jpg', 'earth_topo.jpg'):
        print(f, os.path.getsize(IMG + f) // 1024, 'KB', Image.open(IMG + f).size)

if 'mask' in steps:
    m = land_mask()
    Image.fromarray(m * 255).save(IMG + 'landmask.png', optimize=True)
    lat = (np.arange(360) + 0.5) / 2 - 90
    wgt = np.cos(np.radians(lat[::-1]))[:, None] * np.ones((1, 720))
    print('land fraction (area-weighted): %.3f' % ((m * wgt).sum() / wgt.sum()))

if 'flow' in steps:
    w = json.load(open(EARTH + 'weather/current/current-wind-surface-level-gfs-1.0.json'))
    u = np.array(w[0]['data'], dtype=np.float32).reshape(181, 360)      # lat 90..-90, lon 0..359
    v = np.array(w[1]['data'], dtype=np.float32).reshape(181, 360)
    u = np.roll(u, 180, axis=1); v = np.roll(v, 180, axis=1)            # lon -180..179
    print('wind u range', u.min(), u.max(), 'v', v.min(), v.max(), 'mean speed', float(np.hypot(u, v).mean()))
    enc = np.zeros((181, 360, 3), dtype=np.uint8)
    enc[..., 0] = np.clip(np.round((u + 40) / 80 * 255), 0, 255); enc[..., 1] = np.clip(np.round((v + 40) / 80 * 255), 0, 255); enc[..., 2] = 255
    Image.fromarray(enc).save(IMG + 'wind.png', optimize=True)
    o = json.load(open(EARTH + 'oscar/20140131-surface-currents-oscar-0.33.json'))
    hd = o[0]['header']
    ou = np.array([np.nan if x is None else x for x in o[0]['data']], dtype=np.float32).reshape(hd['ny'], hd['nx'])
    ov = np.array([np.nan if x is None else x for x in o[1]['data']], dtype=np.float32).reshape(hd['ny'], hd['nx'])
    lon_src = (hd['lo1'] + np.arange(hd['nx']) * hd['dx'])                 # 20 .. 379.67
    lat_src = hd['la1'] - np.arange(hd['ny']) * hd['dy']                   # 80 .. -80
    lon_t = (np.arange(720) + 0.5) / 2 - 180; lat_t = 90 - (np.arange(360) + 0.5) / 2
    xi = (((lon_t - hd['lo1']) % 360) / hd['dx']).round().astype(int) % hd['nx']
    yi = ((hd['la1'] - lat_t) / hd['dy']).round().astype(int)
    ok_y = (yi >= 0) & (yi < hd['ny'])
    cu = np.full((360, 720), np.nan, dtype=np.float32); cv = cu.copy()
    cu[ok_y] = ou[yi[ok_y]][:, xi]; cv[ok_y] = ov[yi[ok_y]][:, xi]
    valid = np.isfinite(cu) & np.isfinite(cv)
    print('currents valid frac', valid.mean(), 'max speed', float(np.nanmax(np.hypot(cu, cv))), 'mean', float(np.nanmean(np.hypot(cu, cv))))
    enc = np.zeros((360, 720, 3), dtype=np.uint8)
    enc[..., 0] = np.where(valid, np.clip(np.round((cu + 2) / 4 * 255), 0, 255), 128)
    enc[..., 1] = np.where(valid, np.clip(np.round((cv + 2) / 4 * 255), 0, 255), 128)
    enc[..., 2] = np.where(valid, 255, 0)
    Image.fromarray(enc).save(IMG + 'currents.png', optimize=True)
    json.dump(dict(wind=dict(src='NOAA GFS analysis, 10 m wind, 1 degree', ref=w[0]['header']['refTime'], scale=80, offset=-40, w=360, h=181),
                   currents=dict(src='OSCAR surface currents (NASA/ESR), 1/3 degree resampled to 0.5', ref=hd['refTime'], scale=4, offset=-2, w=720, h=360)),
              open(DAT + 'flow_meta.json', 'w'))

if 'pattern' in steps:
    gj = json.load(open(ATLAS + 'reference-regions/IPCC-WGI-reference-regions-v4.geojson'))
    feats = gj['features']
    print(len(feats), 'regions; props', list(feats[0]['properties'].keys()))
    acr = [f['properties']['Acronym'] for f in feats]
    names = [f['properties']['Name'] for f in feats]
    types = [f['properties'].get('Type', '') for f in feats]
    # raster of region index on a 1-degree grid (row 0 = 89.5N, col 0 = -179.5E)
    lon = np.arange(360) + 0.5 - 180; lat = 90 - (np.arange(180) + 0.5)
    LON, LAT = np.meshgrid(lon, lat)
    pts = np.column_stack([LON.ravel(), LAT.ravel()])
    reg = np.full(LON.size, 255, dtype=np.uint8)
    for i, f in enumerate(feats):
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            ring = np.array(poly[0], dtype=float)[:, :2]
            for shift in (0, -360, 360):
                rr = ring.copy(); rr[:, 0] += shift
                if rr[:, 0].max() < -180 or rr[:, 0].min() > 180:
                    continue
                inside = Path(rr).contains_points(pts)
                reg[inside & (reg == 255)] = i
    reg = reg.reshape(180, 360)
    print('unassigned cells:', int((reg == 255).sum()))
    # fill gaps with nearest assigned neighbour along longitude
    if (reg == 255).any():
        for _ in range(40):
            miss = reg == 255
            if not miss.any():
                break
            for sh in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                cand = np.roll(reg, sh, axis=(0, 1))
                take = miss & (cand != 255)
                reg[take] = cand[take]; miss = reg == 255

    def load(kind, model_run, exp):
        p = ATLAS + 'datasets-aggregated-regionally/data/CMIP6/CMIP6_tas_%s/CMIP6_%s_%s.csv' % (kind, model_run.rsplit('_', 1)[0] + '_' + exp, model_run.rsplit('_', 1)[1])
        if not os.path.exists(p):
            return None
        df = pd.read_csv(p, comment='#')
        df['year'] = df['date'].str.slice(0, 4).astype(int)
        return df.drop(columns=['date']).groupby('year').mean()

    files = sorted(glob.glob(ATLAS + 'datasets-aggregated-regionally/data/CMIP6/CMIP6_tas_landsea/CMIP6_*_historical_*.csv'))
    models = [os.path.basename(f)[len('CMIP6_'):-len('.csv')].replace('_historical_', '_') for f in files]
    slopes = {k: [] for k in ('land', 'sea', 'landsea')}
    used = []
    for mr in models:
        hist_ls = load('landsea', mr, 'historical')
        if hist_ls is None or hist_ls.index.min() > 1850:
            continue
        ok = False
        per_kind = {}
        for kind in ('land', 'sea', 'landsea'):
            hist = load(kind, mr, 'historical')
            if hist is None:
                continue
            sl = []
            for exp in ('ssp126', 'ssp245', 'ssp585'):
                fut = load(kind, mr, exp); fut_ls = load('landsea', mr, exp)
                if fut is None or fut_ls is None:
                    continue
                full = pd.concat([hist, fut]); full_ls = pd.concat([hist_ls, fut_ls])
                base = full.loc[1850:1900].mean(); base_w = full_ls.loc[1850:1900, 'world'].mean()
                d = (full.loc[1950:2100] - base).rolling(21, center=True, min_periods=11).mean()
                gw = (full_ls.loc[1950:2100, 'world'] - base_w).rolling(21, center=True, min_periods=11).mean()
                x = gw.values; msk = np.isfinite(x)
                cols = [c for c in acr if c in d.columns]
                s = {c: float(np.sum(d[c].values[msk] * x[msk]) / np.sum(x[msk] ** 2)) for c in cols}   # regression through the origin
                sl.append(s)
            if sl:
                per_kind[kind] = {c: float(np.nanmean([s.get(c, np.nan) for s in sl])) for c in acr}
                ok = True
        if ok:
            used.append(mr)
            for kind in per_kind:
                slopes[kind].append(per_kind[kind])
    print('models used:', len(used))
    med = {}
    for kind in slopes:
        arr = np.array([[s.get(c, np.nan) for c in acr] for s in slopes[kind]])
        med[kind] = np.nanmedian(arr, axis=0)
        if kind == 'landsea':
            p10 = np.nanpercentile(arr, 10, axis=0); p90 = np.nanpercentile(arr, 90, axis=0)
    for i, c in enumerate(acr):
        if i % 6 == 0:
            print('  ', '  '.join('%s %.2f/%.2f' % (acr[j], med['land'][j] if np.isfinite(med['land'][j]) else -1, med['sea'][j] if np.isfinite(med['sea'][j]) else -1) for j in range(i, min(i + 6, len(acr)))))
    lm = cv2.resize(land_mask(), (360, 180), interpolation=cv2.INTER_AREA) > 0
    land_v = np.where(np.isfinite(med['land']), med['land'], med['landsea']); sea_v = np.where(np.isfinite(med['sea']), med['sea'], med['landsea'])
    pat = np.where(lm, land_v[reg], sea_v[reg]).astype(np.float32)

    def masked_blur(field, mask, sigma):
        f = np.where(mask, field, 0).astype(np.float32); wgt = mask.astype(np.float32)
        pad = 12
        f2 = np.concatenate([f[:, -pad:], f, f[:, :pad]], axis=1); w2 = np.concatenate([wgt[:, -pad:], wgt, wgt[:, :pad]], axis=1)
        fb = cv2.GaussianBlur(f2, (0, 0), sigma)[:, pad:-pad]; wb = cv2.GaussianBlur(w2, (0, 0), sigma)[:, pad:-pad]
        return np.where(wb > 1e-3, fb / np.maximum(wb, 1e-3), field)
    pat_s = np.where(lm, masked_blur(pat, lm, 2.0), masked_blur(pat, ~lm, 2.5))
    wgt = np.cos(np.radians(lat))[:, None] * np.ones((1, 360))
    gm = float((pat_s * wgt).sum() / wgt.sum())
    print('area-weighted global mean of pattern: %.3f (rescaled to 1)' % gm, 'land mean %.2f ocean mean %.2f' % (float((pat_s * wgt)[lm].sum() / wgt[lm].sum()), float((pat_s * wgt)[~lm].sum() / wgt[~lm].sum())),
          'max %.2f min %.2f' % (pat_s.max(), pat_s.min()))
    pat_s = pat_s / gm
    Image.fromarray(np.clip(np.round(pat_s / 4.0 * 255), 0, 255).astype(np.uint8)).save(IMG + 'pattern_tas.png', optimize=True)
    rimg = np.zeros((180, 360, 3), dtype=np.uint8); rimg[..., 0] = reg; rimg[..., 1] = lm * 255; rimg[..., 2] = 255
    Image.fromarray(rimg).save(IMG + 'regions.png', optimize=True)
    json.dump(dict(source='IPCC WGI Atlas regional CMIP6 data (Iturbide et al. 2020/2021), multi-model median of regional warming per degree of global warming',
                   models=len(used), scale=4.0, norm=gm,
                   regions=[dict(a=acr[i], n=names[i], t=types[i], land=None if not np.isfinite(med['land'][i]) else round(float(med['land'][i] / gm), 3),
                                 sea=None if not np.isfinite(med['sea'][i]) else round(float(med['sea'][i] / gm), 3), all=round(float(med['landsea'][i] / gm), 3),
                                 p10=round(float(p10[i] / gm), 3), p90=round(float(p90[i] / gm), 3)) for i in range(len(acr))]),
              open(DAT + 'regions.json', 'w'), separators=(',', ':'))

if 'countries' in steps:
    df = pd.read_csv(H + 'owid/co2-data/owid-co2-data.csv', usecols=['country', 'year', 'iso_code', 'co2', 'cumulative_co2', 'population', 'co2_per_capita'])
    world = df[df.country == 'World'].set_index('year')
    last = int(df[df.iso_code.notna() & df.co2.notna()].year.max())
    print('OWID last year', last, 'world co2 last', float(world.loc[last, 'co2']))
    d = df[df.iso_code.notna() & (df.iso_code.str.len() == 3)]
    lastv = d[d.year == last].set_index('iso_code')
    top = lastv.co2.sort_values(ascending=False).head(70)
    ne = json.load(open(NE + 'ne_110m_admin_0_countries.geojson'))
    cen = {}
    for f in ne['features']:
        p = f['properties']
        iso = p.get('ISO_A3') if p.get('ISO_A3') not in (None, '-99') else p.get('ADM0_A3')
        cen[iso] = (p.get('LABEL_X'), p.get('LABEL_Y'), p.get('NAME'))
    years = list(range(1850, last + 1, 5))
    if years[-1] != last:
        years.append(last)
    # emission sources inside each country: its largest cities, weighted by population (Natural Earth 1:50m populated places)
    cities = {}
    for f in json.load(open(NE + 'ne_50m_populated_places_simple.geojson'))['features']:
        q = f['properties']
        if q.get('pop_max') and q['pop_max'] > 0:
            cities.setdefault(q.get('adm0_a3'), []).append((float(q['longitude']), float(q['latitude']), float(q['pop_max'])))
    def sources(iso, lon0, lat0):
        cs = sorted(cities.get(iso, []), key=lambda t: -t[2])
        v0 = np.array([np.cos(np.radians(lat0)) * np.cos(np.radians(lon0)), np.cos(np.radians(lat0)) * np.sin(np.radians(lon0)), np.sin(np.radians(lat0))])
        keep = []
        for lo, la, pp in cs:                      # drop far-away overseas territories
            v = np.array([np.cos(np.radians(la)) * np.cos(np.radians(lo)), np.cos(np.radians(la)) * np.sin(np.radians(lo)), np.sin(np.radians(la))])
            if np.degrees(np.arccos(np.clip(v @ v0, -1, 1))) < 45:
                keep.append((lo, la, pp, v))
        keep = keep[:24]
        if not keep:
            return [round(lon0, 2), round(lat0, 2), 1.0], lon0, lat0
        tot = sum(k[2] for k in keep)
        c = sum(k[3] * k[2] for k in keep) / tot; c = c / np.linalg.norm(c)
        flat = []
        for lo, la, pp, _ in keep:
            flat += [round(lo, 2), round(la, 2), round(pp / tot, 4)]
        return flat, float(np.degrees(np.arctan2(c[1], c[0]))), float(np.degrees(np.arcsin(c[2])))
    out = []
    covered = 0.0; nsrc = 0
    for iso, val in top.items():
        if iso not in cen or cen[iso][0] is None:
            print('  no centroid for', iso); continue
        s = d[d.iso_code == iso].set_index('year').co2
        ser = [round(float(s.get(y, 0.0)) if pd.notna(s.get(y, np.nan)) else 0.0, 1) for y in years]
        cum = float(lastv.loc[iso, 'cumulative_co2']) if pd.notna(lastv.loc[iso, 'cumulative_co2']) else 0.0
        src, clon, clat = sources(iso, cen[iso][0], cen[iso][1]); nsrc += len(src) // 3
        out.append(dict(iso=iso, name=cen[iso][2], lon=round(clon, 2), lat=round(clat, 2), src=src, e=ser, cum=round(cum, 0),
                        pc=round(float(lastv.loc[iso, 'co2_per_capita']), 2) if pd.notna(lastv.loc[iso, 'co2_per_capita']) else None))
        covered += float(val)
    print('countries', len(out), 'coverage of world fossil CO2 in %d: %.1f%%' % (last, 100 * covered / float(world.loc[last, 'co2'])), '| source points', nsrc)
    print('  ', [(o['name'], o['lon'], o['lat'], len(o['src']) // 3) for o in out[:8]])
    json.dump(dict(source='Our World in Data CO2 dataset (Global Carbon Project), fossil CO2 incl. cement, MtCO2/yr; src = largest cities (Natural Earth) with population shares', years=years, last=last,
                   world=[round(float(world.co2.get(y, np.nan)), 1) for y in years], countries=out), open(DAT + 'countries.json', 'w'), separators=(',', ':'))

if 'vector' in steps:
    def lines_of(path, step=1):
        gj = json.load(open(path)); segs = []
        for f in gj['features']:
            g = f['geometry']
            if g is None:
                continue
            if g['type'] == 'LineString':
                ls = [g['coordinates']]
            elif g['type'] == 'MultiLineString':
                ls = g['coordinates']
            elif g['type'] == 'Polygon':
                ls = g['coordinates']
            elif g['type'] == 'MultiPolygon':
                ls = [r for poly in g['coordinates'] for r in poly]
            else:
                continue
            for l in ls:
                a = np.array(l, dtype=float)[::step, :2]
                if len(a) >= 2:
                    segs.append(np.round(a, 2).ravel().tolist())
        return segs
    coast = lines_of(NE + 'ne_110m_coastline.geojson'); borders = lines_of(NE + 'ne_110m_admin_0_boundary_lines_land.geojson')
    reefs = json.load(open(NE + 'ne_10m_reefs.geojson'))
    rp = []
    for f in reefs['features']:
        g = f['geometry']
        if g is None:
            continue
        ls = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for l in ls:
            a = np.array(l, dtype=float)[:, :2]
            rp.append(a.mean(axis=0))
    rp = np.array(rp)
    key = np.round(rp / 1.5).astype(int)                      # thin to one point per 1.5-degree cell
    _, idx = np.unique(key, axis=0, return_index=True)
    rp = np.round(rp[np.sort(idx)], 2)
    print('coast lines', len(coast), 'points', sum(len(s) // 2 for s in coast), 'borders', len(borders), 'reef points', len(rp))
    json.dump(dict(coast=coast, borders=borders, reefs=rp.ravel().tolist(), source='Natural Earth (public domain) 1:110m coastline and boundaries, 1:10m reefs'),
              open(DAT + 'vector.json', 'w'), separators=(',', ':'))
    print('vector.json', os.path.getsize(DAT + 'vector.json') // 1024, 'KB')
print('done', steps)

if 'precip' in steps:
    # CMIP6 regional precipitation change per degree of global warming (percent of the 1850-1900 mean), with model agreement on the sign.
    assert 'pattern' in steps, 'run together with the pattern step (needs the region raster)'
    def loadv(var, kind, model_run, exp):
        p = ATLAS + 'datasets-aggregated-regionally/data/CMIP6/CMIP6_%s_%s/CMIP6_%s_%s.csv' % (var, kind, model_run.rsplit('_', 1)[0] + '_' + exp, model_run.rsplit('_', 1)[1])
        if not os.path.exists(p):
            return None
        df = pd.read_csv(p, comment='#', index_col=False)
        df['year'] = df['date'].str.slice(0, 4).astype(int)
        return df.drop(columns=['date']).groupby('year').mean()
    pfiles = sorted(glob.glob(ATLAS + 'datasets-aggregated-regionally/data/CMIP6/CMIP6_pr_landsea/CMIP6_*_historical_*.csv'))
    pmodels = [os.path.basename(f)[len('CMIP6_'):-len('.csv')].replace('_historical_', '_') for f in pfiles]
    pslopes = {k: [] for k in ('land', 'sea', 'landsea')}; pused = []; gl = []
    for mr in pmodels:
        t_hist = loadv('tas', 'landsea', mr, 'historical')
        if t_hist is None or t_hist.index.min() > 1850:
            continue
        per_kind = {}
        for kind in ('land', 'sea', 'landsea'):
            hist = loadv('pr', kind, mr, 'historical')
            if hist is None or hist.index.min() > 1850:
                continue
            sl = []
            for exp in ('ssp126', 'ssp245', 'ssp585'):
                fut = loadv('pr', kind, mr, exp); t_fut = loadv('tas', 'landsea', mr, exp)
                if fut is None or t_fut is None:
                    continue
                full = pd.concat([hist, fut]); full_t = pd.concat([t_hist, t_fut])
                base = full.loc[1850:1900].mean(); base_w = full_t.loc[1850:1900, 'world'].mean()
                d = (100.0 * (full.loc[1950:2100] - base) / base).rolling(21, center=True, min_periods=11).mean()
                gw = (full_t.loc[1950:2100, 'world'] - base_w).rolling(21, center=True, min_periods=11).mean()
                idx = d.index.intersection(gw.index); x = gw.loc[idx].values; msk = np.isfinite(x)
                cols = [c for c in list(acr) + ['world'] if c in d.columns]
                s = {}
                for c in cols:
                    yv = d.loc[idx, c].values; m2 = msk & np.isfinite(yv)
                    if m2.sum() > 20:
                        s[c] = float(np.sum(yv[m2] * x[m2]) / np.sum(x[m2] ** 2))
                sl.append(s)
            if sl:
                per_kind[kind] = {c: float(np.nanmean([s.get(c, np.nan) for s in sl])) for c in list(acr) + ['world']}
        if per_kind:
            pused.append(mr)
            for kind in per_kind:
                pslopes[kind].append(per_kind[kind])
            if 'landsea' in per_kind:
                gl.append(per_kind['landsea'].get('world', np.nan))
    print('precip: models used', len(pused), '| global mean precipitation change %.2f %%/degC (median), range %.2f..%.2f' % (np.nanmedian(gl), np.nanmin(gl), np.nanmax(gl)))
    pmed = {}; pagree = {}
    for kind in pslopes:
        arr = np.array([[s.get(c, np.nan) for c in acr] for s in pslopes[kind]])
        pmed[kind] = np.nanmedian(arr, axis=0)
        sign = np.sign(pmed[kind])[None, :]
        nvalid = np.isfinite(arr).sum(axis=0)
        pagree[kind] = np.where(nvalid > 0, (np.sign(arr) == sign).sum(axis=0) / np.maximum(nvalid, 1), np.nan)
    for i in range(0, len(acr), 6):
        print('  ', '  '.join('%s %+.1f(%d%%)/%+.1f(%d%%)' % (acr[j], pmed['land'][j] if np.isfinite(pmed['land'][j]) else 0, 100 * (pagree['land'][j] if np.isfinite(pagree['land'][j]) else 0),
                                                           pmed['sea'][j] if np.isfinite(pmed['sea'][j]) else 0, 100 * (pagree['sea'][j] if np.isfinite(pagree['sea'][j]) else 0)) for j in range(i, min(i + 6, len(acr)))))
    pl = np.where(np.isfinite(pmed['land']), pmed['land'], pmed['landsea']); ps = np.where(np.isfinite(pmed['sea']), pmed['sea'], pmed['landsea'])
    al = np.where(np.isfinite(pmed['land']), pagree['land'], pagree['landsea']); asea = np.where(np.isfinite(pmed['sea']), pagree['sea'], pagree['landsea'])
    pr_pat = np.clip(np.where(lm, pl[reg], ps[reg]), -20, 20).astype(np.float32); ag_pat = np.where(lm, al[reg], asea[reg]).astype(np.float32)
    pr_s = np.where(lm, masked_blur(pr_pat, lm, 2.0), masked_blur(pr_pat, ~lm, 2.5)); ag_s = np.where(lm, masked_blur(ag_pat, lm, 2.0), masked_blur(ag_pat, ~lm, 2.5))
    print('precip pattern range %.1f..%.1f %%/degC; land cells with >=80%% agreement: %.0f%%' % (pr_s.min(), pr_s.max(), 100 * float((ag_s[lm] >= 0.8).mean())))
    pimg = np.zeros((180, 360, 3), dtype=np.uint8)
    pimg[..., 0] = np.clip(np.round((pr_s + 20.0) / 40.0 * 255), 0, 255); pimg[..., 1] = np.clip(np.round(ag_s * 255), 0, 255); pimg[..., 2] = 0
    Image.fromarray(pimg).save(IMG + 'pattern_pr.png', optimize=True)
    rj = json.load(open(DAT + 'regions.json'))
    for i, r in enumerate(rj['regions']):
        r['pr_land'] = None if not np.isfinite(pmed['land'][i]) else round(float(pmed['land'][i]), 2)
        r['pr_sea'] = None if not np.isfinite(pmed['sea'][i]) else round(float(pmed['sea'][i]), 2)
        r['ag_land'] = None if not np.isfinite(pagree['land'][i]) else round(float(pagree['land'][i]), 2)
        r['ag_sea'] = None if not np.isfinite(pagree['sea'][i]) else round(float(pagree['sea'][i]), 2)
    rj['precip'] = dict(source='IPCC WGI Atlas regional CMIP6 data: multi-model median change in annual precipitation per degree of global warming, percent of the 1850-1900 mean',
                        models=len(pused), scale=40, offset=-20, global_pct_per_degC=round(float(np.nanmedian(gl)), 2))
    json.dump(rj, open(DAT + 'regions.json', 'w'), separators=(',', ':'))

if 'places' in steps:
    # where a visitor probably is, from the time zone set on their device: zone -> [lat, lon, ISO 3166 country code]
    TZ = os.path.join(os.environ.get('TZDIR', '/usr/share/zoneinfo'), '')

    def dms(v, d):                                        # +DDMM[SS] or +DDDMM[SS]
        sign = -1 if v[0] == '-' else 1; v = v[1:]
        return sign * (int(v[:d]) + int(v[d:d + 2]) / 60 + (int(v[d + 2:d + 4]) if len(v) > d + 2 else 0) / 3600)

    zones = {}
    for line in open(TZ + 'zone.tab', encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        cc, co, tz = line.rstrip('\n').split('\t')[:3]
        m = re.match(r'([+-]\d{4,6})([+-]\d{5,7})$', co)
        zones[tz] = [round(dms(m.group(1), 2), 2), round(dms(m.group(2), 3), 2), cc]
    version, links = '', {}
    for line in open(TZ + 'tzdata.zi', encoding='utf-8'):
        if line.startswith('# version'):
            version = line.split()[-1]
        elif line.startswith('L '):
            target, name = line.split()[1:3]; links[name] = target
    alias = {}
    for name in links:                                    # older names that browsers still report, such as Asia/Calcutta
        t = name
        for _ in range(5):
            if t in zones or t not in links:
                break
            t = links[t]
        if name not in zones and t in zones:
            alias[name] = t
    a2 = {}
    for f in json.load(open(NE + 'ne_110m_admin_0_countries.geojson'))['features']:
        q = f['properties']
        if len(q.get('ISO_A2_EH') or '') == 2 and q['ISO_A2_EH'] != '-99':
            for k in ('ADM0_A3', 'ISO_A3_EH', 'ISO_A3'):
                if q.get(k) and q[k] != '-99':
                    a2.setdefault(q[k], q['ISO_A2_EH'])
    cs = json.load(open(DAT + 'countries.json'))['countries']
    a3 = {a2[c['iso']]: c['iso'] for c in cs if c['iso'] in a2}
    cap = {}                                              # capital of each country, for links such as ?place=MN
    for f in sorted(json.load(open(NE + 'ne_50m_populated_places_simple.geojson'))['features'], key=lambda f: -(f['properties'].get('pop_max') or 0)):
        q = f['properties']
        if q.get('featurecla') == 'Admin-0 capital' and len(q.get('iso_a2') or '') == 2 and q['iso_a2'] != '-99':
            cap.setdefault(q['iso_a2'], [round(q['latitude'], 2), round(q['longitude'], 2)])
    json.dump(dict(source='IANA Time Zone Database %s (public domain): zone.tab coordinates and country codes, and backward-compatible zone names. Capitals: Natural Earth (public domain)' % version,
                   zones=zones, alias=alias, cap=cap, a3=a3), open(DAT + 'places.json', 'w'), separators=(',', ':'))
    print('places: %d zones, %d older names, %d capitals, %d of %d emitting countries matched (missing: %s), %d KB' % (
        len(zones), len(alias), len(cap), len(a3), len(cs), [c['iso'] for c in cs if c['iso'] not in a2], os.path.getsize(DAT + 'places.json') // 1024))
