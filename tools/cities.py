#!/usr/bin/env python3
"""Write docs/data/cities.json: the larger towns of the world for the search box of the page.

  pip install geonamescache        (the list of towns of GeoNames, geonames.org, CC BY 4.0)
  python3 tools/cities.py

Every town of 200,000 people or more and every capital: [name, country code, latitude, longitude, Korean name or ""], the largest first.
"""
import json, os, re, geonamescache
gc = geonamescache.GeonamesCache()
cities, countries = gc.get_cities(), gc.get_countries()
caps = {(c['iso'], c['capital']) for c in countries.values() if c.get('capital')}
rows, seen = [], set()
for c in sorted(cities.values(), key=lambda c: -c['population']):
    cap = (c['countrycode'], c['name']) in caps
    if c['population'] < 200000 and not cap:
        continue
    key = (c['name'], c['countrycode'])
    if key in seen:
        continue
    seen.add(key)
    ko = [a for a in c.get('alternatenames', []) if re.fullmatch(r'[\uac00-\ud7a3]+( [\uac00-\ud7a3]+)*', a)]
    ko = sorted(ko, key=len)[:2]                    # the short forms: 서울 before 서울특별시
    rows.append([c['name'], c['countrycode'], round(c['latitude'], 3), round(c['longitude'], 3), ' '.join(ko)])
out = {'source': 'GeoNames (geonames.org), CC BY 4.0, by way of geonamescache %s' % getattr(geonamescache, '__version__', ''), 'towns': rows}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'data', 'cities.json')
json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'towns,', os.path.getsize(p), 'bytes')
