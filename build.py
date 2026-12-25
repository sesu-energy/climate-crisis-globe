#!/usr/bin/env python3
"""Assemble the site: one HTML page with inlined styles and scripts, next to its images and data.

  python3 build.py                      private working build into dist/
  python3 build.py --public --out docs --site-url https://climate.sesu.ai/
  python3 build.py --public --preview --out docs/next     preview page that loads its data and images from the live site's folders
  ... --api https://another.address                       another board service for the arcade than the site's own
  ... --api none                                          no board service: the boards of the arcade stay in each browser
  ... --analytics none                                    a public build that does not count its visits
  ... --hosts expo.example,kiosk.example                  more hosts where the page is at home (src/guard.js names the site's own)
  ... --locate on | off                                   with or without the button that goes to the place of the device
  ... --held on | off                                     with or without what the owner of the site has not released to the live page yet

A public build carries the address of the arcade's board service (BOARDS below; the service in server/), so that the shared boards do
not fall away when the site is rebuilt. A private build has none, and takes one from ?api= in the address bar for trials.
In the same way a public build carries the site tag of Cloudflare Web Analytics (COUNT below) and counts its visits; a private build does not.
The live build also writes robots.txt (src/robots.txt) beside the page.

--copy-assets also copies docs/data and docs/img into the output folder, for a self-contained local build.

--public keeps the blocks marked <!--PUBLIC: ... :PUBLIC--> in src/index.html and drops source lines marked /*PRIVATE*/.
A build with a board service keeps the blocks marked <!--BOARDS: ... :BOARDS-->, one without it those marked <!--LOCAL: ... :LOCAL-->.
The button that goes to the place of the device and what the page says of it are the blocks marked <!--LOCATE: ... :LOCATE-->: every
build keeps them, the live page too since LOCATE_LIVE below is set (--locate off builds a page without them).
What waits for the owner's yes is marked in the sources: a script line that ends with /*HELD*/ and a block <!--HELD: ... :HELD--> of
the page. Private builds and the preview page have them, the live page has not (HELD_LIVE, --held). Nothing is marked at present.
When the site URL is a custom domain it also writes the CNAME file that GitHub Pages reads.
"""
import argparse, os, re, shutil
H = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--public', action='store_true'); ap.add_argument('--out', default='dist'); ap.add_argument('--site-url', default='https://climate.sesu.ai/')
ap.add_argument('--preview', action='store_true'); ap.add_argument('--copy-assets', action='store_true')
ap.add_argument('--api', default=None)            # the address of the arcade's board service, or 'none'; left out, a public build uses BOARDS
ap.add_argument('--analytics', default=None)      # the site tag of Cloudflare Web Analytics, or 'none'; left out, a public build uses COUNT
ap.add_argument('--hosts', default='')            # more hosts where the page is at home, comma-separated
ap.add_argument('--locate', default=None)         # 'on' or 'off': the button that goes to the place of the device; left out, see LOCATE_LIVE below
ap.add_argument('--held', default=None)           # 'on' or 'off': what is marked HELD in the sources; left out, see HELD_LIVE below
args = ap.parse_args()
BOARDS = 'https://ccg-arcade.jazzson.workers.dev'  # the board service of the public site (server/README.md says where it runs)
api = (BOARDS if args.public else '') if args.api is None else ('' if args.api.strip().lower() in ('', 'none', 'off') else args.api.strip())
COUNT = '4c06c49fb60d42d7beb8021ba19e66ff'        # the site tag of Cloudflare Web Analytics for climate.sesu.ai; not a secret, every visitor's page carries it
tag = (COUNT if args.public else '') if args.analytics is None else ('' if args.analytics.strip().lower() in ('', 'none', 'off') else args.analytics.strip())
src = lambda n: open(os.path.join(H, 'src', n), encoding='utf-8').read()
html = src('index.html')
engine, streets, globe, levers, app = src('engine.js'), src('streets.js'), src('relief.js') + '\n' + src('globe.js'), src('levers.js'), src('app.js')      # the relief of the ground belongs to the globe
facts = src('facts.js')                           # the cards about the climate of a place, shown by the arcade
find = src('search.js')                           # finding a place by its name, for the search box
wx = src('grib.js') + '\n' + src('wx.js')        # the weather now, the local hour and signals of disaster: reading NOAA's fields, and the line on the page
guard = src('guard.js')                           # where the page may start: at the site, not as a copy elsewhere or in a stranger's frame
keeper = src('keeper.js')                         # the keeper's view of the boards (?keeper=1): every line, and taking one off with the service's key
more = [h.strip().lower() for h in args.hosts.split(',') if h.strip()]
if more:
    assert all(re.match(r'^[a-z0-9.-]+$', h) for h in more) and guard.count('const CCG_MORE = [];') == 1
    guard = guard.replace('const CCG_MORE = [];', 'const CCG_MORE = [' + ', '.join("'" + h + "'" for h in more) + '];')
arcade = src('arcade.js') + '\n' + src('prizes.js') + '\n' + src('prizelist.js') + '\n' + src('campus.js') + '\n' + src('world.js') + '\n' + src('sights.js') + '\n' + src('games4.js') + '\n' + src('games3.js') + '\n' + src('games2.js') + '\n' + src('games.js')    # the retro games played on the map, their lists of places (campus.js, world.js, sights.js) and the trophies (prizes.js, prizelist.js)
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
html = re.sub(r'<!--VISITS:(.*?):VISITS-->', (lambda m: m.group(1)) if tag else '', html, flags=re.S)      # what the page says about counting visits
assert 'VISITS:' not in html
# The button that goes to where the visitor is (the position of the device, asked of the browser). It is in every private build and in the
# preview page, and in the live page since the owner of the site said yes on 25 December 2026: LOCATE_LIVE is True. Set to False, a build
# of the live page that is asked for nothing leaves the button and its paragraph out, and no routine rebuild switches it on again.
LOCATE_LIVE = True
locate = (LOCATE_LIVE or args.preview or not args.public) if args.locate is None else args.locate.strip().lower() == 'on'
html = re.sub(r'<!--LOCATE:(.*?):LOCATE-->', (lambda m: m.group(1)) if locate else '', html, flags=re.S)
assert 'LOCATE:' not in html and (('id="btn-locate"' in html) == locate)
# What the owner of the site has not released to the live page yet: in the scripts every line that ends with the mark /*HELD*/, in the
# page every block <!--HELD: ... :HELD-->. Private builds and the preview page have them. A build of the live page that is asked for
# nothing leaves them out, whole lines and whole blocks, so that a routine rebuild cannot publish them: without them the live page is, byte
# for byte, the page it was before they were written. To release one thing, take its marks off in the sources; HELD_LIVE (or --held on
# for one build) releases all that is marked. A marked line must be able to go without the lines around it noticing: a whole statement,
# or a whole entry of a list (tests/test_guard.js reads every script without its marked lines).
HELD_LIVE = False
held = (HELD_LIVE or args.preview or not args.public) if args.held is None else args.held.strip().lower() == 'on'
MARK, waiting = '/*HELD*/', [0, 0]
def release(code):
    out = []
    for l in code.split('\n'):
        if MARK not in l:
            out.append(l); continue
        assert l.count(MARK) == 1 and l.rstrip().endswith(MARK), 'the mark ' + MARK + ' stands once, at the end of its line: ' + l.strip()[:90]
        waiting[0] += 1
        if held:
            out.append(l.rstrip()[:-len(MARK)].rstrip())
    return '\n'.join(out)
engine, streets, globe, levers, app, facts, find, wx, guard, keeper, arcade = [release(c) for c in (engine, streets, globe, levers, app, facts, find, wx, guard, keeper, arcade)]
waiting[1] = len(re.findall(r'<!--HELD:', html))
html = re.sub(r'<!--HELD:(.*?):HELD-->', (lambda m: m.group(1)) if held else '', html, flags=re.S)
assert '<!--HELD:' not in html and ':HELD-->' not in html and all(MARK not in c for c in (engine, streets, globe, levers, app, facts, find, wx, guard, keeper, arcade))
if args.preview:                                  # a page one folder down: noindex, and data and images from the folder above
    assert app.count("const AP = '';") == 1
    app = app.replace("const AP = '';", "const AP = '../';")
    html = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"', 1).replace('src="img/', 'src="../img/').replace('content="{{SITE_URL}}og.png"', 'content="' + args.site_url.rstrip('/') + '/og.png"')
for name, code in (('engine', engine), ('streets', streets), ('globe', globe), ('levers', levers), ('facts', facts), ('search', find), ('weather', wx), ('arcade', arcade), ('keeper', keeper), ('guard', guard), ('app', app)):
    assert '</script' not in code.lower(), name
names = {}                                        # the scripts of the page share one scope: a name declared twice at the top of two files would stop the page
for name, code in (('streets', streets), ('globe', globe), ('levers', levers), ('facts', facts), ('search', find), ('weather', wx), ('arcade', arcade), ('keeper', keeper), ('guard', guard), ('app', app)):
    for m in re.finditer(r'^(?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)', code, flags=re.M):
        assert m.group(1) not in names or names[m.group(1)] == name, 'declared twice: ' + m.group(1) + ' in ' + names[m.group(1)] + ' and ' + name
        names[m.group(1)] = name
scripts = ('<script>\n' + engine + '\n</script>\n<script type="module">\n/* three.js (r187) comes from cdnjs; it is imported inside main() so the page can still show its charts if that fails */\nlet THREE = null;\nconst THREE_URL = \'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js\';\n'
           + streets + '\n' + globe + '\n' + levers + '\n' + facts + '\n' + find + '\n' + wx + '\n' + arcade + '\n' + keeper + '\n' + guard + '\n' + app + '\n</script>')
if tag:                                           # the line Cloudflare gives for the site, as it gives it, before the end of the body
    assert re.match(r'^[0-9a-f]{32}$', tag), 'the site tag of Cloudflare Web Analytics is 32 hex digits'
    scripts += "\n<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{\"token\": \"" + tag + "\"}'></script><!-- End Cloudflare Web Analytics -->"
assert '<!--SCRIPTS-->' in html
html = html.replace('<!--SCRIPTS-->', scripts)
D = os.path.join(H, args.out)
os.makedirs(os.path.join(D, 'data'), exist_ok=True); os.makedirs(os.path.join(D, 'img'), exist_ok=True)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(html)
host = re.sub(r'^https?://', '', args.site_url).split('/')[0]
if args.public and not args.preview and not host.endswith('.github.io'):
    open(os.path.join(D, 'CNAME'), 'w', encoding='utf-8').write(host + '\n')   # the custom domain GitHub Pages serves this folder at
if args.public and not args.preview:
    shutil.copyfile(os.path.join(H, 'src', 'robots.txt'), os.path.join(D, 'robots.txt'))   # what crawlers are asked: search yes, training of AI models no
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
print('%s build: total %.2f MB, index.html %.1f KB, %s' % ('public' if args.public else 'private', tot / 1e6, len(html.encode()) / 1e3, ('boards at ' + api if api else 'boards in the browser only') + (', visits counted' if tag else ', visits not counted') + (', with the button for the place of the device' if locate else ', without the button for the place of the device') + ((', %s what is held back (%d lines, %d blocks)' % ('with' if held else 'without', waiting[0], waiting[1])) if waiting[0] or waiting[1] else '')))
