#!/usr/bin/env python3
"""Builds the sky, the bright-star list and the story photographs under docs/ (python3 tools/build_imagery.py [sky] [stars] [stories]).

sky      NASA SVS Deep Star Maps 2020 (https://svs.gsfc.nasa.gov/4851/), file milkyway_2020_8k.exr (the Milky Way with the
         stars taken out by NASA), passed with --exr PATH. A 5-pixel median removes the faint stars left in it, grain is smoothed
         where the sky is faint, the black point is set at the faintest 30 % of the sky, and the map is resampled to 4096 and
         2048 pixels wide, exposed x3.6, gamma 2.2. The page draws the bright stars itself (see stars). Writes docs/img/sky_4k.jpg
         and docs/img/sky_2k.jpg. Credit: NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC.
stars    Yale Bright Star Catalogue, 5th revised edition (Hoffleit & Warren 1991), as converted to JSON by Bretton Wade
         (https://github.com/brettonw/YaleBrightStarCatalog, MIT): stars to magnitude 6.0 with right ascension, declination,
         V magnitude and temperature. Writes docs/data/stars.json.
stories  Photographs from the NASA Image and Video Library (https://images.nasa.gov/), cropped to 16:10 around a chosen centre
         and resized to 1440 x 900. Writes docs/img/stories/<id>.jpg.

The satellite tiles on the globe are not built here: the page streams them from NASA GIBS.
"""
import argparse, io, json, os, re, struct, sys, urllib.request, zlib
import numpy as np

H = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG, DAT = os.path.join(H, 'docs', 'img'), os.path.join(H, 'docs', 'data')
STORIES = {   # id: (NASA image id, crop centre x, y as fractions of the photograph)
    'mongolia': ('iss074e0381391', 0.5, 0.5), 'himalaya': ('iss069e003192', 0.5, 0.5), 'permafrost': ('GSFC_20171208_Archive_e002160', 0.5, 0.46),
    'seaice': ('201007040006HQ', 0.5, 0.55), 'greenland': ('GSFC_20171208_Archive_e000213', 0.5, 0.42), 'amazon': ('sts046-103-053', 0.5, 0.55),
    'antarctica': ('GSFC_20171208_Archive_e001867', 0.5, 0.5), 'reef': ('sts072-727-085', 0.5, 0.3), 'tuvalu': ('iss067e315980', 0.5, 0.5)}


def read_exr(path):
    """Scanline OpenEXR with ZIP or ZIPS compression and HALF channels; returns H x W x C float32 and the channel names."""
    data = open(path, 'rb').read(); assert data[:4] == b'\x76\x2f\x31\x01', 'not an OpenEXR file'
    p, hdr = 8, {}
    while True:
        e = data.index(b'\0', p); name = data[p:e].decode(); p = e + 1
        if not name: break
        e = data.index(b'\0', p); typ = data[p:e].decode(); p = e + 1
        size = struct.unpack('<i', data[p:p + 4])[0]; p += 4; hdr[name] = data[p:p + size]; p += size
    comp = hdr['compression'][0]; assert comp in (2, 3), 'only ZIPS or ZIP compression'
    per = 1 if comp == 2 else 16
    x0, y0, x1, y1 = struct.unpack('<4i', hdr['dataWindow']); W, Hh = x1 - x0 + 1, y1 - y0 + 1
    val, q, chans = hdr['channels'], 0, []
    while val[q] != 0:
        e = val.index(b'\0', q); chans.append((val[q:e].decode(), struct.unpack('<i', val[e + 1:e + 5])[0])); q = e + 17
    assert all(c[1] == 1 for c in chans), 'HALF channels only'
    n = (Hh + per - 1) // per; offs = struct.unpack('<%dQ' % n, data[p:p + 8 * n])
    out = np.zeros((Hh, len(chans), W), np.float16)
    for off in offs:
        y, size = struct.unpack('<ii', data[off:off + 8]); raw = data[off + 8:off + 8 + size]; nl = min(per, y1 - y + 1)
        if size == nl * len(chans) * W * 2: buf = np.frombuffer(raw, np.uint8)
        else:
            b = np.frombuffer(zlib.decompress(raw), np.uint8).astype(np.int64); b[1:] -= 128; d = (np.cumsum(b) % 256).astype(np.uint8)
            h = (len(d) + 1) // 2; buf = np.empty(len(d), np.uint8); buf[0::2] = d[:h]; buf[1::2] = d[h:]
        out[y - y0:y - y0 + nl] = buf.view(np.float16).reshape(nl, len(chans), W)
    return out.transpose(0, 2, 1).astype(np.float32), [c[0] for c in chans]


def wrapped(f, a, pad=16):
    """Applies an image filter to an equirectangular map with its left and right edges joined, so 0h of right ascension leaves no seam."""
    return np.ascontiguousarray(f(np.concatenate([a[:, -pad:], a, a[:, :pad]], axis=1))[:, pad:-pad])


def sky(exr):
    import cv2
    im, names = read_exr(exr)
    im = np.ascontiguousarray(im[..., [names.index('R'), names.index('G'), names.index('B')]])
    Hh = im.shape[0]; im[:6] = im[6].mean(axis=0); im[Hh - 6:] = im[Hh - 7].mean(axis=0)      # the pole rows of the map carry smeared values
    im = wrapped(lambda x: cv2.medianBlur(x, 5), im)               # faint stars left in the map, and its fine grain
    a = cv2.resize(im, (4096, 2048), interpolation=cv2.INTER_AREA); del im
    lum = a.mean(axis=2)
    soft = wrapped(lambda x: cv2.GaussianBlur(x, (0, 0), 1.1), a)  # grain is smoothed only where the sky is faint
    k = np.clip((lum - 0.004) / 0.016, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
    a = soft + (a - soft) * k
    a = np.maximum(a - np.percentile(lum, 30), 0)                   # black point at the faintest 30 % of the sky
    for w, name in ((4096, 'sky_4k.jpg'), (2048, 'sky_2k.jpg')):
        b = a if w == 4096 else cv2.resize(a, (w, w // 2), interpolation=cv2.INTER_AREA)
        t = (np.clip(b * 3.6, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)[..., ::-1]
        cv2.imwrite(os.path.join(IMG, name), t, [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        print('wrote', name, os.path.getsize(os.path.join(IMG, name)) // 1024, 'KB')


def stars():
    src = json.load(urllib.request.urlopen('https://raw.githubusercontent.com/brettonw/YaleBrightStarCatalog/master/bsc5-short.json', timeout=60))
    out = []
    for s in src:
        v = float(s['V'])
        if v > 6.0: continue
        m = re.match(r'(\d+)h\s*(\d+)m\s*([\d.]+)s', s['RA']); ra = (int(m[1]) + int(m[2]) / 60 + float(m[3]) / 3600) * 15
        m = re.match(r'([+-])(\d+)°\s*(\d+)′\s*([\d.]+)″', s['Dec']); dec = (int(m[2]) + int(m[3]) / 60 + float(m[4]) / 3600) * (-1 if m[1] == '-' else 1)
        out.append([round(ra, 3), round(dec, 3), round(v, 2), int(round(float(s.get('K') or 6000) / 100))])
    out.sort(key=lambda r: r[2])
    json.dump({'source': 'Yale Bright Star Catalogue, 5th revised ed. (Hoffleit & Warren 1991), JSON by B. Wade (MIT)', 'fields': ['ra_deg', 'dec_deg', 'vmag', 'temp_K/100'], 'stars': out},
              open(os.path.join(DAT, 'stars.json'), 'w'), separators=(',', ':'))
    print('stars', len(out))


def stories():
    from PIL import Image
    os.makedirs(os.path.join(IMG, 'stories'), exist_ok=True)
    for sid, (nid, cx, cy) in STORIES.items():
        assets = json.load(urllib.request.urlopen('https://images-assets.nasa.gov/image/%s/collection.json' % nid, timeout=60))
        url = [a for a in assets if '~orig' in a][0].replace('http://', 'https://').replace(' ', '%20')
        im = Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=120).read())).convert('RGB'); W, Hh = im.size
        cw, ch = (int(Hh * 1.6), Hh) if W / Hh > 1.6 else (W, int(W / 1.6))
        x0 = int(min(max(cx * W - cw / 2, 0), W - cw)); y0 = int(min(max(cy * Hh - ch / 2, 0), Hh - ch))
        c = im.crop((x0, y0, x0 + cw, y0 + ch)); c = c.resize((1440, 900), Image.LANCZOS) if cw > 1440 else c
        c.save(os.path.join(IMG, 'stories', sid + '.jpg'), quality=80, optimize=True, progressive=True); print('story', sid, nid, c.size)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('steps', nargs='*', default=['stars', 'stories']); ap.add_argument('--exr')
    a = ap.parse_args()
    if 'sky' in a.steps:
        if not a.exr: sys.exit('sky needs --exr path/to/milkyway_2020_8k.exr from https://svs.gsfc.nasa.gov/4851/')
        sky(a.exr)
    if 'stars' in a.steps: stars()
    if 'stories' in a.steps: stories()
