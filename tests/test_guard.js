/* Checks for what keeps the site: where the page may start (src/guard.js) and the keeper's view of the boards (src/keeper.js).
   The keeper's reading and taking off run against the board service's own code (server/worker.js) over SQLite, as in test_server.js.
   node tests/test_guard.js */
const { DatabaseSync } = require('node:sqlite'), fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const ctx = vm.createContext({ URL: URL, Promise: Promise, Math: Math, Date: Date, String: String, Array: Array, encodeURIComponent: encodeURIComponent, setTimeout: setTimeout });
const G = vm.runInContext(fs.readFileSync(__dirname + '/../src/guard.js', 'utf8') + ';({ ccgAway, ccgAtHome, ccgKin, CCG_HOME, CCG_MORE })', ctx);
const K = vm.runInContext(fs.readFileSync(__dirname + '/../src/keeper.js', 'utf8').split('function createKeeper')[0] + ';({ kpWhen, kpSort, kpMatch, kpScan, kpRemove, kpAll, kpOwn, kpKey, KP_NOBODY })', ctx);

/* ---- where the page may start ---- */
const L = function (h, p) { return { hostname: h, protocol: p || 'https:' }; }, H = L('climate.sesu.ai');
ok(G.ccgAway(H, false) === '' && G.ccgAway(L('CLIMATE.SESU.AI.'), false) === '' && G.ccgAway(L('sesu-energy.github.io'), false) === '' && G.ccgAway(L('climate-sesu-ai.translate.goog'), false) === '', 'at home: the site, however its name is written, the address GitHub serves it at, and Google\'s translating copy');
ok(G.ccgAway(L('localhost', 'http:'), false) === '' && G.ccgAway(L('127.0.0.1', 'http:'), false) === '' && G.ccgAway(L('[::1]', 'http:'), false) === '' && G.ccgAway(L('', 'file:'), false) === '' && G.ccgAway(L('app.localhost', 'http:'), false) === '', 'a developer\'s own machine is at home');
ok(['climate.sesu.ai.evil.example', 'evil-climate.sesu.ai.example', 'xclimate.sesu.ai', 'sesu.ai', 'www.sesu.ai', 'example.github.io', 'web.archive.org', 'localhost.example', ''].every(function (h) { return G.ccgAway(L(h), false) === 'copy'; }), 'a copy served elsewhere does not start, whatever its address borrows');
ok(G.ccgAway(H, true, ['https://www.sesu.ai']) === '' && G.ccgAway(H, true, ['https://sesu.ai']) === '' && G.ccgAway(H, true, ['https://climate.sesu.ai']) === '' && G.ccgAway(H, true, [], 'https://www.sesu.ai/some/page') === '', 'SESU\'s own pages may show it in a frame');
ok(G.ccgAway(H, true, ['https://games.example']) === 'frame' && G.ccgAway(H, true, ['https://www.sesu.ai', 'https://portal.example']) === 'frame' && G.ccgAway(H, true, [], 'https://notsesu.ai/') === 'frame' && G.ccgAway(H, true, ['https://sesu.ai.example']) === 'frame' && G.ccgAway(H, true, [], '') === 'frame' && G.ccgAway(H, true, ['not an address']) === 'frame', 'a stranger\'s frame does not get it, and neither does a frame that does not say whose it is');
ok(G.ccgAway(L('localhost', 'http:'), true, ['http://localhost:3000']) === '' && G.ccgAway(L('games.example'), true, ['https://www.sesu.ai']) === 'copy', 'a frame on the same machine is the developer\'s own; a copy stays a copy inside any frame');
ok(G.ccgAway(L('expo.example'), false, [], '', ['expo.example']) === '' && G.ccgAway(L('expo.example'), false) === 'copy' && G.CCG_MORE.length === 0 && G.CCG_HOME[0] === 'climate.sesu.ai', 'a build may name more hosts; the source names none');

/* ---- the keeper's view: what it works out by itself ---- */
ok(K.kpKey('  abc-DEF_123!  ') === 'abc-DEF_123!' && K.kpKey('two words') === '' && K.kpKey('\uc5f4\uc1e0') === '' && K.kpKey('') === '' && K.kpKey(null) === '', 'a key is sent trimmed, and not at all if a header cannot carry it');
ok(K.kpSort([{ t: 1, pid: 'b', s: 1 }, { t: 3, pid: 'a', s: 1 }, { t: 3, pid: 'a', s: 9 }, { t: 2, pid: 'c', s: 1 }]).map(function (r) { return r.t + r.pid + r.s; }).join() === '3a9,3a1,2c1,1b1', 'lines are listed newest first');
const row = { n: 'Player.One', m: 'Hello Seoul', place: 'N Seoul Tower, Seoul', pid: 'c-kr-n-seoul-tower' };
ok(K.kpMatch(row, '') && K.kpMatch(row, ' PLAY ') && K.kpMatch(row, 'seoul tower') && K.kpMatch(row, 'c-kr') && !K.kpMatch(row, 'busan'), 'the filter looks in the name, the words, the place and its id');
ok(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(K.kpWhen(1797727151880)) && K.kpWhen(0) === '', 'a time is written as a day and a minute');

/* ---- the keeper's view against the board service ---- */
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(__dirname + '/../server/schema.sql', 'utf8'));
const DB = { prepare: function (sql) { const st = db.prepare(sql); let args = []; const api = { bind: function () { args = Array.from(arguments); return api; }, first: async function () { const r = st.all.apply(st, args); return r.length ? r[0] : null; }, all: async function () { return { results: st.all.apply(st, args) }; }, run: async function () { const r = st.run.apply(st, args); return { meta: { changes: Number(r.changes) } }; } }; return api; } };
const env = { DB: DB, ADMIN_KEY: 'open-sesame', SALT: 'pepper' }, SITE = 'https://climate.sesu.ai', API = 'https://arcade.example';
(async function () {
  const W = await import('../server/worker.js'), app = W.default;
  /* the page's fetch, as a browser at the site sends it */
  const F = function (u, o) { o = o || {}; const h = Object.assign({ origin: SITE, 'cf-connecting-ip': '203.0.113.9' }, o.headers || {}); if (o.body) h['content-type'] = 'text/plain'; return app.fetch(new Request(u, { method: o.method || 'GET', headers: h, body: o.body }), env, null); };
  const post = function (pid, n, s, g, m, key) { return F(API + '/b/' + pid, { method: 'POST', body: JSON.stringify({ n: n, s: s, g: g, m: m, key: key }) }); };
  await post('x-us-sphere', 'ada', 5000, 3, 'first', 'a'.repeat(32)); await post('x-kr-kaist-library', 'ada', 700, 1, 'again', 'a'.repeat(32)); await post('x-kr-kaist-library', 'bob', 900, 2, 'words nobody wants here', 'b'.repeat(32)); await post('c-fr-eiffel-tower', 'cy', 100, 1, '', 'c'.repeat(32));
  const places = [{ id: 'x-us-sphere', name: 'Sphere, Las Vegas' }, { id: 'x-kr-kaist-library', name: 'KAIST Library' }, { id: 'c-fr-eiffel-tower', name: 'Eiffel Tower, Paris' }, { id: 'u-empty', name: 'An empty board' }, { id: 'Bad Place!', name: 'A place the service does not know' }];
  let ticks = 0, res = await K.kpScan(API, places, F, function () { ticks++; }, 2);
  ok(res.rows.length === 4 && ticks === 5 && res.bad.join() === 'Bad Place!' && res.rows.every(function (r, i) { return !i || r.t <= res.rows[i - 1].t; }) && res.rows.filter(function (r) { return r.n === 'ada'; }).length === 2 && res.rows.filter(function (r) { return r.pid === 'x-kr-kaist-library' && r.place === 'KAIST Library'; }).length === 2 && res.rows.some(function (r) { return r.n === 'bob' && r.s === 900 && r.g === 2 && r.m === 'words nobody wants here' && r.t > 0; }),
    'every board is read: ' + res.rows.length + ' lines from ' + places.length + ' places, newest first, and the board that did not answer is named');
  ok(await K.kpRemove(API, 'x-kr-kaist-library', 'bob', 'a-guess', F) === 'key' && (await K.kpScan(API, places, F)).rows.length === 4, 'a wrong key takes nothing off');
  ok(await K.kpRemove(API, places[0].id, K.KP_NOBODY, 'open-sesame', F) === 'none' && await K.kpRemove(API, places[0].id, K.KP_NOBODY, 'a-guess', F) === 'key' && W.cleanName(K.KP_NOBODY) !== K.KP_NOBODY && (await K.kpScan(API, places, F)).rows.length === 4, 'the key can be tried on a name no line can carry: right is told from wrong, and nothing is taken off');
  ok(await K.kpRemove(API, 'x-kr-kaist-library', 'bob', 'open-sesame', F) === 'gone' && await K.kpRemove(API, 'x-kr-kaist-library', 'bob', 'open-sesame', F) === 'none', 'the right key takes the line off, once');
  res = await K.kpScan(API, places, F); ok(res.rows.length === 3 && res.rows.every(function (r) { return r.n !== 'bob'; }), 'and the next reading no longer has it');
  for (const r of res.rows.filter(function (q) { return q.n === 'ada'; })) ok(await K.kpRemove(API, r.pid, r.n, 'open-sesame', F) === 'gone', 'the lines of one name go from every board they stand on');
  res = await K.kpScan(API, places, F); ok(res.rows.length === 1 && res.rows[0].n === 'cy', 'what is left is what was not chosen');
  ok(await K.kpRemove(API, 'x-us-sphere', 'cy', 'open-sesame', function () { return Promise.reject(new Error('offline')); }) === 'fail' && await K.kpRemove(API, 'x-us-sphere', 'cy', 'open-sesame', function () { throw new Error('a header that cannot be sent'); }) === 'fail' && (await K.kpScan(API, places.slice(0, 2), function () { return Promise.reject(new Error('offline')); })).bad.length === 2, 'no answer is told as no answer');
  { const keep = env.ADMIN_KEY; delete env.ADMIN_KEY; ok(await K.kpRemove(API, 'c-fr-eiffel-tower', 'cy', 'undefined', F) === 'key' && await K.kpRemove(API, 'c-fr-eiffel-tower', 'cy', '', F) === 'key', 'a service with no key set refuses every key'); env.ADMIN_KEY = keep; }
  /* every line of every board: the service as it runs keeps no such list, so the view is told so and reads the listed boards; a service that keeps one is believed */
  ok(await K.kpAll(API, 'open-sesame', F, {}) === null, 'the board service keeps no list of all lines yet: the view reads the boards of the listed places');
  { const lines = [{ p: 'grid-13960-6338', n: 'eve', s: 300, g: 2, m: 'on a board of the map', t: 5 }, { p: 'x-us-sphere', n: 'ada', s: 5000, g: 3, m: '', t: 9 }];
    const newer = function (u, o) { const k = o && o.headers && o.headers['x-admin']; return Promise.resolve(/\/all$/.test(u) ? (k === 'open-sesame' ? new Response(JSON.stringify({ lines: lines }), { status: 200 }) : new Response('{}', { status: 403 })) : new Response('{}', { status: 404 })); };
    const all = await K.kpAll(API, 'open-sesame', newer, { 'x-us-sphere': 'Sphere, Las Vegas' });
    ok(all && all.rows.length === 2 && all.rows[0].n === 'ada' && all.rows[0].place === 'Sphere, Las Vegas' && all.rows[1].pid === 'grid-13960-6338' && /found on the map \(grid-13960-6338\)/.test(all.rows[1].place) && await K.kpAll(API, 'a-guess', newer, {}) === 'key' && await K.kpAll(API, 'open-sesame', function () { return Promise.reject(new Error('offline')); }, {}) === null,
      'a service that tells every line is read at once: a line on a board of the map is listed with its board, and a wrong key is told'); }
  /* what a browser is allowed to ask */
  const pre = await app.fetch(new Request(API + '/b/x-us-sphere/cy', { method: 'OPTIONS', headers: { origin: SITE, 'access-control-request-method': 'DELETE', 'access-control-request-headers': 'x-admin' } }), env, null);
  const pre2 = await app.fetch(new Request(API + '/b/x-us-sphere/cy', { method: 'OPTIONS', headers: { origin: 'https://elsewhere.example', 'access-control-request-method': 'DELETE' } }), env, null);
  ok(pre.status === 204 && pre.headers.get('access-control-allow-origin') === SITE && /DELETE/.test(pre.headers.get('access-control-allow-methods')) && /x-admin/.test(pre.headers.get('access-control-allow-headers')) && !pre2.headers.get('access-control-allow-origin'), 'a browser at the site is let through to ask for a removal; a browser on another site is not');
  /* ---- SESU's own name on the boards: the page and the service know it alike, and the keeper's view names a browser as SESU's with the key ---- */
  { const P = vm.runInContext(fs.readFileSync(__dirname + '/../src/arcade.js', 'utf8').split('function createArcade')[0] + ';({ ARC_SESU, arcAlike, arcOwnName, arcName, arcStore })', vm.createContext({ Math: Math }));
    const names = ['sesuai0918', 'SESUAI0918', '@sesuai0918', 'sesu.ai_0918', 'sesuaiO9l8', 'sesuaI0918', 'real_sesuai0918', 'sesuai0918.official', '\uff53\uff45\uff53\uff55\uff41\uff49\uff10\uff19\uff11\uff18', '\u0455\u0435\u0455u\u0430\u04560918', '\uc138\uc218sesuai0918', 'sesu', 'sesuai', 'sesu.ai', 'sesuai0919', 'player.one', '\ud558\ub298', 'Oil.Lil_10', '', null];
    const kept = names.filter(function (n) { return W.reserved(W.cleanName(n)); });
    ok(names.every(function (n) { return P.arcAlike(n) === W.alike(n) && P.arcOwnName(P.arcName(n)) === W.reserved(W.cleanName(n)); }) && kept.length === 11 && P.arcOwnName(P.ARC_SESU) && W.reserved(P.ARC_SESU),
      'the page and the board service read ' + names.length + ' names alike, and both keep the ' + kept.length + ' of them that read as @' + P.ARC_SESU);
    const mine = 'f'.repeat(32), other = 'a'.repeat(32), told = async function (r) { return r.status + ' ' + ((await r.json()).error || 'ok'); };
    ok(await K.kpOwn(API, 'a-guess', mine, F, false) === 'key' && await K.kpOwn(API, 'a-guess', '', F, true) === 'key' && await told(await post('x-us-sphere', P.ARC_SESU, 800, 2, '', mine)) === '409 reserved', 'a wrong key names no browser, and the browser stays shut out of SESU\'s name');
    let o = await K.kpOwn(API, 'open-sesame', mine, F, false); const w1 = await told(await post('x-us-sphere', P.ARC_SESU, 800, 2, 'from SESU', mine)), w2 = await told(await post('x-us-sphere', P.ARC_SESU, 900, 2, '', other));
    ok(o && o.n === 1 && w1 === '200 ok' && w2 === '409 reserved' && (await K.kpScan(API, places.slice(0, 1), F)).rows.some(function (q) { return q.n === P.ARC_SESU && q.m === 'from SESU'; }), 'with the right key the view names this browser: it writes under @' + P.ARC_SESU + ', and another browser does not');
    o = await K.kpOwn(API, 'open-sesame', '', F, true); ok(o && o.removed === 1 && await told(await post('x-us-sphere', P.ARC_SESU, 9000, 3, '', mine)) === '409 reserved', 'the view forgets every named browser, and the name is shut to this one again');
    ok(await K.kpOwn(API, 'open-sesame', mine, function () { return Promise.resolve(new Response('{"error":"no such board"}', { status: 404 })); }, false) === 'old' && await K.kpOwn(API, 'open-sesame', mine, function () { return Promise.resolve(new Response('{"error":"full"}', { status: 409 })); }, false) === 'full' && await K.kpOwn(API, 'open-sesame', mine, function () { return Promise.reject(new Error('offline')); }, false) === 'fail',
      'a board service of before, a full list and no answer are each told apart');
    ok(P.arcStore({ name: 'a', own: true }).own === true && !('own' in P.arcStore({ name: 'a', own: 'yes' })) && !('own' in P.arcStore({ name: 'a' })), 'a browser remembers that the keeper named it, and takes nothing else for it');
    const page = fs.readFileSync(__dirname + '/../src/index.html', 'utf8'), arc = fs.readFileSync(__dirname + '/../src/arcade.js', 'utf8'), kp = fs.readFileSync(__dirname + '/../src/keeper.js', 'utf8');
    ok(/One name is kept: @sesuai0918 is SESU’s/.test(page) && /if \(arcOwnName\(n\) && !store\.own\) \{ A\.kept = n; return false; \}/.test(arc) && /error === 'reserved'/.test(arc) && /kpOwn\(API, k, own\.key\(\), F, false\)/.test(kp) && !/localStorage|sessionStorage|document\.cookie/.test(kp),
      'the page says that the name is kept; the arcade does not take it from a browser that is not SESU\'s and knows the service\'s refusal; the keeper\'s view sends the key to the board service and stores it nowhere');
    await K.kpRemove(API, 'x-us-sphere', P.ARC_SESU, 'open-sesame', F); }

  /* ---- the place of the device: asked for at one spot of the code, kept nowhere, and in blocks the build can leave out of the live page (its owner said yes on 25 December 2026, so it does not) ---- */
  const S = function (f) { return fs.readFileSync(__dirname + '/../' + f, 'utf8'); }, pageSrc = S('src/index.html'), appSrc = S('src/app.js'), buildSrc = S('build.py');
  const all = fs.readdirSync(__dirname + '/../src').filter(function (f) { return /\.js$/.test(f); }).map(function (f) { return S('src/' + f); }).join('\n');
  ok((all.match(/getCurrentPosition/g) || []).length === 1 && !/watchPosition/.test(all) && /navigator\.geolocation\.getCurrentPosition\(/.test(appSrc) && /enableHighAccuracy: false/.test(appSrc), 'the position of the device is asked for at one spot, once a press, and never watched');
  const loc = appSrc.slice(appSrc.indexOf('function setPlace(p)'), appSrc.indexOf('if (locBtn) {'));
  ok(loc.length > 400 && !/localStorage|sessionStorage|document\.cookie|history\.(push|replace)State|location\.(href|hash|search)\s*=|fetch\(|sendBeacon|XMLHttpRequest/.test(loc) && /weather\.own\(\{ lon: p\.lon, lat: p\.lat, km: 15 \}\)/.test(loc), 'what is done with it stores nothing, writes no address and asks no service; the weather is told to keep 15 km around it to itself');
  const blocks = pageSrc.match(/<!--LOCATE:[\s\S]*?:LOCATE-->/g) || [], outside = pageSrc.replace(/<!--LOCATE:[\s\S]*?:LOCATE-->/g, '');
  ok(blocks.length === 2 && /id="btn-locate"/.test(blocks[0]) && !/id="btn-locate"/.test(outside) && /not sent to SESU/.test(blocks[1]) && /no weather service learns it/.test(blocks[1]) && !/cross-hair/.test(outside), 'the button and what the page says of it stand in blocks the build can leave out');
  const live = /^LOCATE_LIVE = (True|False)$/m.exec(buildSrc);
  ok(live && /locate = \(LOCATE_LIVE or args\.preview or not args\.public\) if args\.locate is None else/.test(buildSrc) && /re\.sub\(r'<!--LOCATE:\(\.\*\?\):LOCATE-->'/.test(buildSrc), 'the live page has the button only when LOCATE_LIVE says so (it says ' + (live && live[1]) + '), the preview and private builds always');
  /* ---- who the page names: SESU's own account on Instagram, one name in the scripts and the same one in the page; no person's handle or name stands in the sources of the page ---- */
  const acct = (/^const ARC_SESU = '([a-z0-9._]+)';$/m.exec(S('src/arcade.js')) || [])[1], igLinks = pageSrc.match(/https:\/\/www\.instagram\.com\/[A-Za-z0-9._]+\//g) || [];
  ok(acct === 'sesuai0918' && igLinks.length === 2 && igLinks.every(function (l) { return l === 'https://www.instagram.com/' + acct + '/'; }) && (pageSrc.match(/>@sesuai0918<\/a>/g) || []).length === 2 && /take a line off a board on request: write to <a [^>]*>@sesuai0918<\/a> on Instagram\./.test(pageSrc) && /To write to SESU about this page, use its account on Instagram, <a [^>]*>@sesuai0918<\/a>\./.test(pageSrc) && !/jazzson|mailto:/i.test(all + pageSrc),
    'the page gives one way to write to SESU, its account @' + acct + ' on Instagram, in the two places where it speaks of writing, and names no person');
  /* ---- what the owner of the site has not released yet: lines of the scripts that end with the mark HELD, and blocks of the page. The live
     page is built without them, so each script must still read as a script when its marked lines are gone, and name nothing of them.
     HELD_NOW says what is held at present: the files of the marked lines, the number of blocks, and words that may stand in held lines only.
     Nothing is: the one place that was held, the headquarters of the Asian Development Bank, went to the live page on 25 December 2026 ---- */
  const MARK = '/*HELD*/', heldLines = [], wrong = [], HELD_NOW = { lines: '', blocks: 0, words: null };
  fs.readdirSync(__dirname + '/../src').filter(function (f) { return /\.js$/.test(f); }).forEach(function (f) {
    const rest = S('src/' + f).split('\n').filter(function (l) { if (l.indexOf(MARK) < 0) return true; heldLines.push(f); if (!/\/\*HELD\*\/\s*$/.test(l) || l.split(MARK).length !== 2) wrong.push(f + ': the mark does not stand once, at the end of its line'); return false; }).join('\n');
    try { new vm.Script(rest, { filename: f }); } catch (e) { wrong.push(f + ' does not read without its held lines: ' + e.message); }
    if (HELD_NOW.words && HELD_NOW.words.test(rest)) wrong.push(f + ' names what is held back outside a held line');
  });
  const heldBlocks = pageSrc.match(/<!--HELD:[\s\S]*?:HELD-->/g) || [], pageLive = pageSrc.replace(/<!--HELD:[\s\S]*?:HELD-->/g, ''), hl = /^HELD_LIVE = (True|False)$/m.exec(buildSrc);
  ok(!wrong.length && heldLines.join() === HELD_NOW.lines && heldBlocks.length === HELD_NOW.blocks && !/HELD/.test(pageLive) && !(HELD_NOW.words && HELD_NOW.words.test(pageLive)),
    'what is held back stands in ' + heldLines.length + ' marked lines and ' + heldBlocks.length + ' blocks that the build can leave out, and nowhere else' + (wrong.length ? ': ' + wrong.join('; ') : ''));
  /* a place that carries the name of an institution: where the page lists it, it says in the same breath that the institution has no part in the site */
  ok(/id: 'x-ph-adb-headquarters'/.test(all) && (pageSrc.match(/Asian Development Bank/g) || []).length === 1 && /the headquarters of the Asian Development Bank in Mandaluyong, Metro Manila, a place the owner of this site named\. The bank has no part in this site and has not sponsored, approved or endorsed it\./.test(pageSrc),
    'the page names the Asian Development Bank once, as the place of a game, and says there that the bank has no part in the site and has not sponsored, approved or endorsed it');
  ok(hl && /held = \(HELD_LIVE or args\.preview or not args\.public\) if args\.held is None else/.test(buildSrc) && /re\.sub\(r'<!--HELD:\(\.\*\?\):HELD-->'/.test(buildSrc) && /MARK, waiting = '\/\*HELD\*\/'/.test(buildSrc), 'the live page gets what is held back only when HELD_LIVE says so (it says ' + (hl && hl[1]) + '), the preview and private builds always');
  console.log((bad ? bad + ' problem(s)' : 'guard ok') + ' | the page starts at home and in SESU\'s frames only; the keeper reads every board and takes lines off with the key; the place of the device is kept in the browser; what is held back stays out of the live page');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('ERROR', e.stack || e); process.exit(1); });
