/* Checks for the board service (server/worker.js): node tests/test_server.js
   The Worker's own code runs here against a real SQLite database in memory, behind a stand-in for Cloudflare's D1. */
const { DatabaseSync } = require('node:sqlite'), fs = require('fs');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(__dirname + '/../server/schema.sql', 'utf8'));
const DB = { prepare: function (sql) { const st = db.prepare(sql); let args = []; const api = { bind: function () { args = Array.from(arguments); return api; }, first: async function () { const r = st.all.apply(st, args); return r.length ? r[0] : null; }, all: async function () { return { results: st.all.apply(st, args) }; }, run: async function () { const r = st.run.apply(st, args); return { meta: { changes: Number(r.changes) } }; } }; return api; } };
const env = { DB: DB, ADMIN_KEY: 'open-sesame', SALT: 'pepper', BLOCK: 'grumpkin' }, KEY = 'a'.repeat(32), KEY2 = 'b'.repeat(32), SITE = 'https://climate.sesu.ai';
(async function () {
  const W = await import('../server/worker.js'), app = W.default;
  const call = async function (method, path, body, o) {
    o = o || {}; const h = { origin: o.origin === undefined ? SITE : o.origin, 'cf-connecting-ip': o.ip || '203.0.113.7' }; if (o.admin) h['x-admin'] = o.admin; if (body) h['content-type'] = 'text/plain';
    const r = await app.fetch(new Request('https://arcade.example' + path, { method: method, headers: h, body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env, null); let j = null; try { j = await r.json(); } catch (e) { /* no body */ }
    return { status: r.status, j: j, cors: r.headers.get('access-control-allow-origin'), cache: r.headers.get('cache-control') };
  };
  ok(W.ceiling(1) === 8000 && W.ceiling(2) === 18000 && W.ceiling(20) === 540000 && W.STAGES === 20 && W.cleanName('@a b<script>') === 'abscript' && W.cleanName('x'.repeat(40)).length === 30 && W.cleanLine(' a \n b ') === 'a b' && Array.from(W.cleanLine('가'.repeat(99))).length === 60, 'names and lines are cleaned as the page cleans them');
  ok(W.rude('sh1t') && W.rude('F.U.C.K') && W.rude('씨 발') && W.rude('GRUMPKIN', ['grumpkin']) && !W.rude('Seoul stacker 2026') && !W.rude('새끼 고양이') && !W.rude('도시는 쌓는 맛'), 'rude words are caught through digits and dots; plain ones pass');

  { /* the page and the service agree on what a ladder can bring: the most a stage banks, times what each stage is worth, summed up to the stage reached */
    const vm = require('vm'), P = vm.runInContext(fs.readFileSync(__dirname + '/../src/arcade.js', 'utf8').split('function createArcade')[0] + ';({ ARC_CAP, arcLevel, arcStages })', vm.createContext({ Math: Math }));
    let sum = 0, same = true; for (let g = 1; g <= 20; g++) { sum += Math.round(P.ARC_CAP * P.arcLevel(g, 20, 'x').mul); if (sum !== W.ceiling(g)) same = false; }
    let hi = 0; for (let i = 0; i < 500; i++) hi = Math.max(hi, P.arcStages('p' + i));
    ok(same && hi === W.STAGES, 'what the page can bank by a stage is what the service allows at that stage, for every stage up to the ' + W.STAGES + 'th'); }
  let r = await call('GET', '/b/x-us-sphere'); ok(r.status === 200 && r.j.top.length === 0 && r.cors === SITE && /max-age=60/.test(r.cache), 'an empty board is an empty list, readable from the site, kept for a minute');
  r = await call('POST', '/b/x-us-sphere', { n: '@jazzson.park', s: 12340, g: 6, m: '  first!\n ', key: KEY }); ok(r.status === 200 && r.j.ok, 'a line is written');
  r = await call('GET', '/b/x-us-sphere'); ok(r.j.top.length === 1 && r.j.top[0].n === 'jazzson.park' && r.j.top[0].s === 12340 && r.j.top[0].g === 6 && r.j.top[0].m === 'first!' && r.j.top[0].t > 0 && !('own' in r.j.top[0]) && !('key' in r.j.top[0]), 'and read back cleaned, without the key');
  r = await call('POST', '/b/x-us-sphere', { n: 'jazzson.park', s: 9000, g: 5, key: KEY }); ok(r.j.kept, 'a worse run is not written');
  r = await call('POST', '/b/x-us-sphere', { n: 'jazzson.park', s: 9000, g: 5, m: 'new words', key: KEY }); let top = (await call('GET', '/b/x-us-sphere')).j.top; ok(r.j.ok && top[0].s === 12340 && top[0].g === 6 && top[0].m === 'new words', 'new words with a worse run change the words only');
  r = await call('POST', '/b/x-us-sphere', { n: 'jazzson.park', s: 20000, g: 9, key: KEY }); top = (await call('GET', '/b/x-us-sphere')).j.top; ok(r.j.ok && top[0].s === 20000 && top[0].g === 9 && top[0].m === 'new words', 'a better run replaces the score and keeps the words');
  r = await call('POST', '/b/x-us-sphere', { n: 'jazzson.park', s: 99999, g: 12, key: KEY2 }); ok(r.status === 409 && r.j.error === 'taken' && (await call('GET', '/b/x-us-sphere')).j.top[0].s === 20000, 'a name on a board belongs to the browser that wrote it first');
  r = await call('POST', '/b/other-place', { n: 'jazzson.park', s: 500, g: 2, key: KEY2 }); ok(r.j.ok, 'but the same name is free on another board');
  env.SALT = 'changed'; r = await call('POST', '/b/x-us-sphere', { n: 'jazzson.park', s: 20001, g: 9, key: KEY }); env.SALT = 'pepper'; ok(r.status === 200 && r.j.ok && (await call('GET', '/b/x-us-sphere')).j.top[0].s === 20001, 'a name stays with its browser when the keeper changes the salt');
  { const keep = { a: env.ADMIN_KEY, s: env.SALT }; delete env.ADMIN_KEY; delete env.SALT;      /* a service with no secrets set: it works, and nothing can be taken off through it */
    r = await call('POST', '/b/bare', { n: 'nobody.special', s: 700, g: 3, key: KEY }); const d = await call('DELETE', '/b/bare/nobody.special', null, { admin: 'undefined' }), d2 = await call('DELETE', '/b/bare/nobody.special');
    ok(r.status === 200 && r.j.ok && d.status === 403 && d2.status === 403 && (await call('GET', '/b/bare')).j.top.length === 1, 'with no secrets set the service still keeps boards, and refuses every removal');
    env.ADMIN_KEY = keep.a; env.SALT = keep.s; }

  const bads = [[{ n: 'a', s: 8001, g: 1, key: KEY }, 422, 'more than a stage can bring'], [{ n: 'a', s: 100, g: 21, key: KEY }, 422, 'a stage past the twentieth'], [{ n: 'a', s: 18001, g: 2, key: KEY }, 422, 'more than two stages can bring'], [{ n: 'a', s: 1.5, g: 1, key: KEY }, 422, 'half a point'], [{ n: 'a', s: 100, g: 1, key: 'short' }, 422, 'no key'], [{ n: '@@@', s: 100, g: 1, key: KEY }, 422, 'no name'],
    [{ n: 'PLAYER', s: 100, g: 1, key: KEY }, 422, 'the name of nobody'], [{ n: 'sh1thead', s: 100, g: 1, key: KEY }, 422, 'a rude name'], [{ n: 'a', s: 100, g: 1, m: 'you grumpkin', key: KEY }, 422, 'a word the keeper has barred'], ['{"n":', 400, 'broken JSON'], ['x'.repeat(3000), 400, 'too long a body']];
  for (const b of bads) { r = await call('POST', '/b/x-us-sphere', b[0]); ok(r.status === b[1], 'refused: ' + b[2] + ' (' + r.status + ')'); }
  r = await call('POST', '/b/x-us-sphere', { n: 'a', s: 100, g: 1, key: KEY }, { origin: 'https://elsewhere.example' }); ok(r.status === 403 && !r.cors, 'a page elsewhere cannot write');
  r = await call('GET', '/b/Bad Place!'); ok(r.status === 404, 'a place name that is none'); r = await call('GET', '/'); ok(r.status === 404, 'nothing at the root');
  ok((await call('GET', '/b/x-us-sphere')).j.top.length === 1, 'none of the refused lines is on the board');

  /* the fifty best: a fifty-first line pushes the lowest out, and one below the lowest is not written at all */
  for (let i = 0; i < 55; i++) { r = await call('POST', '/b/full', { n: 'p' + i, s: 1000 + i * 10, g: 5, key: KEY }, { ip: '198.51.100.' + (i % 5) }); }
  top = (await call('GET', '/b/full')).j.top; ok(top.length === 50 && top[0].n === 'p54' && top[49].n === 'p5' && db.prepare('SELECT COUNT(*) AS c FROM scores WHERE pid = ?1').get('full').c === 50, 'a board keeps its fifty best: ' + top.length + ' lines, from ' + top[0].s + ' down to ' + top[49].s);
  r = await call('POST', '/b/full', { n: 'late', s: 1050, g: 5, key: KEY }, { ip: '198.51.100.9' }); ok(r.j.below && (await call('GET', '/b/full')).j.top.every(function (e) { return e.n !== 'late'; }), 'a line below the fiftieth is not written');
  top = (await call('GET', '/b/full')).j.top; ok(top.every(function (e, i) { return !i || e.s <= top[i - 1].s; }), 'best first');

  /* so many writes a day from one address, then no more; nothing of the address is kept */
  let last = 0, n = 0; for (; n < 230 && last !== 429; n++) last = (await call('POST', '/b/busy', { n: 'q' + n, s: 100 + n, g: 1, key: KEY }, { ip: '192.0.2.44' })).status;
  ok(last === 429 && n === 201, 'the two hundred and first write of a day from one address is refused (' + n + ')');
  ok(db.prepare('SELECT COUNT(*) AS c FROM quota WHERE who LIKE ?1').get('%192.0.2%').c === 0 && db.prepare('SELECT COUNT(*) AS c FROM quota').get().c >= 3, 'the count is kept under a hash, not under the address');

  r = await call('DELETE', '/b/x-us-sphere/jazzson.park', null, { admin: 'guess' }); ok(r.status === 403, 'a line cannot be taken off without the keeper\'s key');
  r = await call('DELETE', '/b/x-us-sphere/jazzson.park', null, { admin: 'open-sesame' }); ok(r.status === 200 && r.j.removed === 1 && (await call('GET', '/b/x-us-sphere')).j.top.length === 0, 'with it, the line is gone');
  r = await call('OPTIONS', '/b/x-us-sphere'); ok(r.status === 204 && r.cors === SITE, 'a browser may ask first');
  console.log((bad ? bad + ' problem(s)' : 'server ok') + ' | boards of fifty, one line a name, 200 writes a day an address');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('ERROR', e.stack || e); process.exit(1); });
