#!/usr/bin/env python3
"""Assemble the site: one HTML page with inlined styles and scripts, next to its images and data.

  python3 build.py                      private working build into dist/
  python3 build.py --public --out docs --site-url https://climate.sesu.ai/
  python3 build.py --public --preview --out docs/next     preview page that loads its data and images from the live site's folders
  ... --api https://another.address                       another board service for the arcade than the site's own
  ... --api none                                          no board service: the boards of the arcade stay in each browser

A public build carries the address of the arcade's board service (BOARDS below; the service in server/), so that the shared boards do
not fall away when the site is rebuilt. A private build has none, and takes one from ?api= in the address bar for trials.

--copy-assets also copies docs/data and docs/img into the output folder, for a self-contained local build.

--public keeps the blocks marked <!--PUBLIC: ... :PUBLIC--> in src/index.html and drops source lines marked /*PRIVATE*/.
A build with a board service keeps the blocks marked <!--BOARDS: ... :BOARDS-->, one without it those marked <!--LOCAL: ... :LOCAL-->.
When the site URL is a custom domain it also writes the CNAME file that GitHub Pages reads.
"""
import argparse, os, re, shutil
H = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--public', action='store_true'); ap.add_argument('--out', default='dist'); ap.add_argument('--site-url', default='https://climate.sesu.ai/')
ap.add_argument('--preview', action='store_true'); ap.add_argument('--copy-assets', action='store_true')
ap.add_argument('--api', default=None)            # the address of the arcade's board service, or 'none'; left out, a public build uses BOARDS
args = ap.parse_args()
BOARDS = 'https://ccg-arcade.jazzson.workers.dev'  # the board service of the public site (server/README.md says where it runs)
api = (BOARDS if args.public else '') if args.api is None else ('' if args.api.strip().lower() in ('', 'none', 'off') else args.api.strip())
src = lambda n: open(os.path.join(H, 'src', n), encoding='utf-8').read()
html = src('index.html')
engine, streets, globe, levers, app = src('engine.js'), src('streets.js'), src('globe.js'), src('levers.js'), src('app.js')
facts = src('facts.js')                           # the cards about the climate of a place, shown by the arcade
find = src('search.js')                           # finding a place by its name, for the search box
arcade = src('arcade.js') + '\n' + src('prizes.js') + '\n' + src('prizelist.js') + '\n' + src('campus.js') + '\n' + src('world.js') + '\n' + src('games4.js') + '\n' + src('games3.js') + '\n' + src('games2.js') + '\n' + src('games.js')    # the retro games played on the map, their lists of places (campus.js, world.js) and the trophies (prizes.js, prizelist.js)
if args.public:
    html = re.sub(r'<!--PUBLIC:(.*?):PUBLIC-->', lambda m: m.group(1), html, flags=re.S).replace('{{SITE_URL}}', args.site_url.rstrip('/') + '/')
    app = '\n'.join(l for l in app.split('\n') if '/*PRIVATE*/' not in l)
else:
    html = re.sub(r'<!--PUBLIC:.*?:PUBLIC-->\n?', '', html, flags=re.S)
    app = app.replace('/*PRIVATE*/ ', '')
assert 'PUBLIC:' not in html and '{{SITE_URL}}' not in html and '/*PRIVATE*/' not in app
assert app.count("let ARC_API = '';") == 1
if api:
    assert re.match(r'^https://[A-Za-z0-9.-]+$', api), 'the board service is given as https://host, without a path'
    app = app.replace("let ARC_API = '';", "let ARC_API = '" + api + "';")
html = re.sub(r'<!--BOARDS:(.*?):BOARDS-->', (lambda m: m.group(1)) if api else '', html, flags=re.S)      # what the page says about shared boards
html = re.sub(r'<!--LOCAL:(.*?):LOCAL-->', '' if api else (lambda m: m.group(1)), html, flags=re.S)        # and what it says where there are none
assert 'BOARDS:' not in html and 'LOCAL:' not in html
if args.preview:                                  # a page one folder down: noindex, and data and images from the folder above
    assert app.count("const AP = '';") == 1
    app = app.replace("const AP = '';", "const AP = '../';")
    html = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"', 1).replace('src="img/', 'src="../img/').replace('content="{{SITE_URL}}og.png"', 'content="' + args.site_url.rstrip('/') + '/og.png"')
for name, code in (('engine', engine), ('streets', streets), ('globe', globe), ('levers', levers), ('facts', facts), ('search', find), ('arcade', arcade), ('app', app)):
    assert '</script' not in code.lower(), name
scripts = ('<script>\n' + engine + '\n</script>\n<script type="module">\n/* three.js (r187) comes from cdnjs; it is imported inside main() so the page can still show its charts if that fails */\nlet THREE = null;\nconst THREE_URL = \'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js\';\n'
           + streets + '\n' + globe + '\n' + levers + '\n' + facts + '\n' + find + '\n' + arcade + '\n' + app + '\n</script>')
assert '<!--SCRIPTS-->' in html
html = html.replace('<!--SCRIPTS-->', scripts)
D = os.path.join(H, args.out)
os.makedirs(os.path.join(D, 'data'), exist_ok=True); os.makedirs(os.path.join(D, 'img'), exist_ok=True)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
host = re.sub(r'^https?://', '', args.site_url).split('/')[0]
if args.public and not args.preview and not host.endswith('.github.io'):
    open(os.path.join(D, 'CNAME'), 'w', encoding='utf-8').write(host + '\n')   # the custom domain GitHub Pages serves this folder at
for f in ('ensemble.json', 'engine.json'):
    s, d = os.path.join(H, 'data', f), os.path.join(D, 'data', f)
    if os.path.exists(s) and os.path.abspath(s) != os.path.abspath(d):
        shutil.copyfile(s, d)
if not args.preview:
    shutil.copyfile(os.path.join(H, 'brand', 'sesu_logo.png'), os.path.join(D, 'img', 'sesu_logo.png'))   # SESU mark, the owner's own logo file, unmodified
else:
    shutil.rmtree(os.path.join(D, 'data')); shutil.rmtree(os.path.join(D, 'img'))
if args.copy_assets and os.path.abspath(D) != os.path.abspath(os.path.join(H, 'docs')):
    for sub in ('data', 'img'):
        shutil.copytree(os.path.join(H, 'docs', sub), os.path.join(D, sub), dirs_exist_ok=True)
tot = 0
for root, _, files in os.walk(D):
    for f in sorted(files):
        p = os.path.join(root, f); s = os.path.getsize(p); tot += s
        print('%9d  %s' % (s, os.path.relpath(p, D)))
print('%s build: total %.2f MB, index.html %.1f KB, %s' % ('public' if args.public else 'private', tot / 1e6, len(html.encode()) / 1e3, 'boards at ' + api if api else 'boards in the browser only'))
