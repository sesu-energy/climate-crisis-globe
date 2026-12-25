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
  r = await call('POST', '/b/x-us-sphere', { n: '@player.one', s: 12340, g: 6, m: '  first!\n ', key: KEY }); ok(r.status === 200 && r.j.ok, 'a line is written');
  r = await call('GET', '/b/x-us-sphere'); ok(r.j.top.length === 1 && r.j.top[0].n === 'player.one' && r.j.top[0].s === 12340 && r.j.top[0].g === 6 && r.j.top[0].m === 'first!' && r.j.top[0].t > 0 && !('own' in r.j.top[0]) && !('key' in r.j.top[0]), 'and read back cleaned, without the key');
  r = await call('POST', '/b/x-us-sphere', { n: 'player.one', s: 9000, g: 5, key: KEY }); ok(r.j.kept, 'a worse run is not written');
  r = await call('POST', '/b/x-us-sphere', { n: 'player.one', s: 9000, g: 5, m: 'new words', key: KEY }); let top = (await call('GET', '/b/x-us-sphere')).j.top; ok(r.j.ok && top[0].s === 12340 && top[0].g === 6 && top[0].m === 'new words', 'new words with a worse run change the words only');
  r = await call('POST', '/b/x-us-sphere', { n: 'player.one', s: 20000, g: 9, key: KEY }); top = (await call('GET', '/b/x-us-sphere')).j.top; ok(r.j.ok && top[0].s === 20000 && top[0].g === 9 && top[0].m === 'new words', 'a better run replaces the score and keeps the words');
  r = await call('POST', '/b/x-us-sphere', { n: 'player.one', s: 99999, g: 12, key: KEY2 }); ok(r.status === 409 && r.j.error === 'taken' && (await call('GET', '/b/x-us-sphere')).j.top[0].s === 20000, 'a name on a board belongs to the browser that wrote it first');
  r = await call('POST', '/b/other-place', { n: 'player.one', s: 500, g: 2, key: KEY2 }); ok(r.j.ok, 'but the same name is free on another board');
  env.SALT = 'changed'; r = await call('POST', '/b/x-us-sphere', { n: 'player.one', s: 20001, g: 9, key: KEY }); env.SALT = 'pepper'; ok(r.status === 200 && r.j.ok && (await call('GET', '/b/x-us-sphere')).j.top[0].s === 20001, 'a name stays with its browser when the keeper changes the salt');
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

  r = await call('DELETE', '/b/x-us-sphere/player.one', null, { admin: 'guess' }); ok(r.status === 403, 'a line cannot be taken off without the keeper\'s key');
  r = await call('DELETE', '/b/x-us-sphere/player.one', null, { admin: 'open-sesame' }); ok(r.status === 200 && r.j.removed === 1 && (await call('GET', '/b/x-us-sphere')).j.top.length === 0, 'with it, the line is gone');
  r = await call('OPTIONS', '/b/x-us-sphere'); ok(r.status === 204 && r.cors === SITE, 'a browser may ask first');

  /* ---- SESU's own name: the page gives @sesuai0918 as SESU's account, so the service writes it, and what reads like it, for SESU's own browsers alone ---- */
  { const KEY3 = 'c'.repeat(32), KEY4 = 'd'.repeat(32), rows = function () { return db.prepare('SELECT COUNT(*) AS c FROM scores').get().c; }, counted = function () { return db.prepare('SELECT COALESCE(SUM(n), 0) AS c FROM quota').get().c; }, line = async function () { return (await call('GET', '/b/x-us-sphere')).j.top.filter(function (e) { return e.n === 'sesuai0918'; })[0]; };
    const KEPT = ['sesuai0918', 'SESUAI0918', '@sesuai0918', 'sesu.ai_0918', 'SESU_AI_09_18', 'sesuaiO9l8', 'sesuaI0918', 'real_sesuai0918', 'sesuai0918.official', '\uff53\uff45\uff53\uff55\uff41\uff49\uff10\uff19\uff11\uff18', '\u0455\u0435\u0455u\u0430\u04560918', '\uc138\uc218sesuai0918'], FREE = ['sesu', 'sesuai', 'sesu.ai', 'sesuai0919', 'sesuai091', 'player.one', '\ud558\ub298', ''];
    ok(KEPT.every(function (n) { return W.reserved(W.cleanName(n)); }) && FREE.every(function (n) { return !W.reserved(W.cleanName(n)); }) && W.alike('S.e_s-U A\u0456 O9l8') === W.alike('sesuai0918'),
      'SESU\'s name is known in capitals, with dots and lines, with look-alike letters of other alphabets, with o for 0 and l for 1, and inside a longer name; sesu, sesuai and sesuai0919 are other names');
    db.exec('DROP TABLE owners');                                                              /* the database as it stands before the keeper has named a browser: the table is not there */
    const r0 = rows(), c0 = counted();
    for (const n of ['sesuai0918', '@SESUAI0918', 'sesu.ai_0918', 'sesuaiO9l8', 'real_sesuai0918']) { r = await call('POST', '/b/x-us-sphere', { n: n, s: 500, g: 2, key: KEY3 }); ok(r.status === 409 && r.j.error === 'reserved', 'refused to a browser that is not SESU\'s: ' + n + ' (' + r.status + ' ' + (r.j && r.j.error) + ')'); }
    ok(rows() === r0 && counted() === c0 && !(await line()), 'and nothing of it is written or counted');
    r = await call('POST', '/b/x-us-sphere', { n: 'sesu', s: 500, g: 2, key: KEY3 }); ok(r.status === 200 && r.j.ok, 'a name that only begins like it is written as any other');
    r = await call('POST', '/own', { key: KEY3 }); const w2 = await call('POST', '/own', { key: KEY3 }, { admin: 'guess' }), w3 = await call('DELETE', '/own'), w4 = await call('GET', '/own', null, { admin: 'open-sesame' });
    ok(r.status === 403 && w2.status === 403 && w3.status === 403 && w4.status === 405, 'without the keeper\'s key no browser is named and none is forgotten');
    { const keep = env.ADMIN_KEY; delete env.ADMIN_KEY; r = await call('POST', '/own', { key: KEY3 }, { admin: 'undefined' }); env.ADMIN_KEY = keep; ok(r.status === 403, 'a service with no key set names nobody'); }
    r = await call('POST', '/own', { key: 'short' }, { admin: 'open-sesame' }); ok(r.status === 400, 'what is no key of a browser is not named');
    r = await call('POST', '/own', { key: KEY3 }, { admin: 'open-sesame', origin: 'https://elsewhere.example' }); ok(r.status === 403 && !r.cors, 'a page elsewhere cannot name a browser, even with the key');
    r = await call('POST', '/own', { key: KEY3 }, { admin: 'open-sesame' }); const again = await call('POST', '/own', { key: KEY3 }, { admin: 'open-sesame' }), kept = db.prepare('SELECT own FROM owners').all();
    ok(r.status === 200 && r.j.ok && r.j.n === 1 && again.j.n === 1 && kept.length === 1 && kept[0].own !== KEY3 && /^[0-9a-f]{32}$/.test(kept[0].own), 'with the key a browser is named, once however often it is asked, and the service keeps a hash of its key alone (it makes the table for it)');
    r = await call('POST', '/b/x-us-sphere', { n: '@sesuai0918', s: 7000, g: 3, m: 'hello from SESU', key: KEY3 }); let own = await line();
    ok(r.status === 200 && r.j.ok && own && own.s === 7000 && own.m === 'hello from SESU', 'the browser the keeper named writes under SESU\'s name');
    r = await call('POST', '/b/x-us-sphere', { n: 'sesuai0918', s: 9999, g: 4, key: KEY4 }); ok(r.status === 409 && r.j.error === 'reserved' && (await line()).s === 7000, 'another browser still cannot, also where the name already stands');
    await call('POST', '/own', { key: KEY4 }, { admin: 'open-sesame' }); r = await call('POST', '/b/x-us-sphere', { n: 'sesuai0918', s: 9999, g: 4, key: KEY4 });
    ok(r.status === 200 && r.j.ok && (await line()).s === 9999 && db.prepare('SELECT COUNT(*) AS c FROM owners').get().c === 2, 'a second browser of SESU\'s, once named, betters the same line: the name belongs to SESU, not to one browser');
    r = await call('POST', '/b/x-us-sphere', { n: 'sesu', s: 9000, g: 4, key: KEY4 }); ok(r.status === 409 && r.j.error === 'taken', 'for any other name a named browser is a browser like the rest');
    for (let i = 0; i < 30; i++) await call('POST', '/own', { key: (i + 16).toString(16).padStart(2, '0').repeat(16) }, { admin: 'open-sesame' });
    r = await call('POST', '/own', { key: 'e'.repeat(32) }, { admin: 'open-sesame' }); ok(r.status === 409 && r.j.error === 'full' && db.prepare('SELECT COUNT(*) AS c FROM owners').get().c === 20, 'twenty browsers at most are named');
    r = await call('DELETE', '/own', null, { admin: 'open-sesame' }); const after = await call('POST', '/b/x-us-sphere', { n: 'sesuai0918', s: 20000, g: 5, key: KEY3 });
    ok(r.status === 200 && r.j.removed === 20 && after.status === 409 && after.j.error === 'reserved' && (await line()).s === 9999, 'the keeper forgets every named browser at once: the lines written stay, and nobody writes under the name until a browser is named again');
    r = await call('DELETE', '/b/x-us-sphere/sesuai0918', null, { admin: 'open-sesame' }); await call('DELETE', '/b/x-us-sphere/sesu', null, { admin: 'open-sesame' }); ok(r.j.removed === 1 && (await call('GET', '/b/x-us-sphere')).j.top.length === 0, 'and a line under the name is taken off like any other'); }

  /* ---- the weather relay: MET Norway's answer for a point of the grid, for the site alone, asked once until it expires ---- */
  { const store = new Map(); globalThis.caches = { default: { match: async function (q) { const v = store.get(q.url); return v ? new Response(v.body, { headers: v.headers }) : undefined; }, put: async function (q, res) { const h = {}; res.headers.forEach(function (v, k) { h[k] = v; }); store.set(q.url, { body: await res.text(), headers: h }); }, delete: async function (q) { return store.delete(q.url); } } };
    let clock = Date.UTC(2026, 11, 25, 5, 20, 0), asked = [], answer = null; const H = 3600000;
    const hours = function (from, n) { const out = []; for (let i = 0; i < n; i++) out.push({ time: new Date(from + i * H).toISOString().replace('.000Z', 'Z'), data: { instant: { details: { air_temperature: i } }, next_1_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 0 } } } }); return out; };
    const met = function () { return new Response(JSON.stringify({ type: 'Feature', geometry: { type: 'Point', coordinates: [127, 37.55, 38] }, properties: { meta: { updated_at: '2026-12-25T04:31:00Z', units: { air_temperature: 'celsius' } }, timeseries: hours(Date.UTC(2026, 11, 25, 5), 90) } }), { status: 200, headers: { 'content-type': 'application/json', expires: new Date(clock + 25 * 60000).toUTCString(), 'last-modified': 'Fri, 25 Dec 2026 04:50:00 GMT' } }); };
    const wenv = { DB: DB, NOW: function () { return clock; }, FETCH: async function (u, o) { asked.push({ url: String(u), ua: o && o.headers && o.headers['user-agent'] }); const a = answer ? answer() : met(); if (a === 'down') throw new Error('unreachable'); return a; } };
    const wx = async function (q, o) { o = o || {}; const h = { 'cf-connecting-ip': o.ip || '203.0.113.9' }; if (o.origin !== null) h.origin = o.origin || SITE; const r = await app.fetch(new Request('https://arcade.example/wx' + q, { method: o.method || 'GET', headers: h }), wenv, null); let j = null; try { j = await r.json(); } catch (e) { /* no body */ } return { status: r.status, j: j, cors: r.headers.get('access-control-allow-origin'), cache: r.headers.get('cache-control'), expires: r.headers.get('expires'), retry: r.headers.get('retry-after') }; };
    ok(JSON.stringify(W.wxPoint('37.5665', '126.978')) === '{"lat":"37.55","lon":"127.00"}' && JSON.stringify(W.wxPoint(-33.449, -70.669)) === '{"lat":"-33.45","lon":"-70.65"}' && W.wxPoint('91', '0') === null && W.wxPoint('abc', '1') === null && W.wxPoint(null, '1') === null && W.wxPoint('', '') === null && JSON.stringify(W.wxPoint(-0.02, 179.99)) === '{"lat":"0.00","lon":"-180.00"}', 'a point is brought to the grid of the page; what is no place is refused');
    { /* the grid is the page's own: the same point for the same place, all over the world */
      const vm = require('vm'), P = vm.runInContext(fs.readFileSync(__dirname + '/../src/wx.js', 'utf8').split('function createWeather')[0] + ';({ wxPoint })', vm.createContext({ Math: Math, Date: Date, Intl: Intl }));
      let same = 0, n = 0; for (let la = -89.97; la < 90; la += 7.613) for (let lo = -179.99; lo < 180; lo += 11.37) { n++; const a = P.wxPoint(lo, la), b = W.wxPoint(la, lo); if (b && a.lat.toFixed(2) === b.lat && a.lon.toFixed(2) === b.lon) same++; }
      ok(same === n && n > 700, 'the relay and the page name the same point of the grid at ' + n + ' places (' + same + ')'); }
    const t = W.wxTrim({ type: 'Feature', geometry: { g: 1 }, properties: { meta: { m: 1 }, timeseries: hours(clock - 5 * H, 40) } }, clock);
    ok(t && t.properties.timeseries.length === 10 && Date.parse(t.properties.timeseries[0].time) >= clock - 2 * H && Date.parse(t.properties.timeseries[9].time) <= clock + 7 * H && t.geometry.g === 1 && t.properties.meta.m === 1 && W.wxTrim({ properties: { timeseries: hours(clock + 9 * H, 5) } }, clock) === null && W.wxTrim({}, clock) === null && W.wxTrim(null, clock) === null, 'only the hours about now are passed on');
    let r = await wx('?lat=37.5665&lon=126.978', { origin: null }); ok(r.status === 403 && !asked.length, 'the relay answers the site alone: no origin, no answer');
    r = await wx('?lat=37.5665&lon=126.978', { origin: 'https://elsewhere.example' }); ok(r.status === 403 && !r.cors && !asked.length, 'nor another site');
    r = await wx('?lat=95&lon=10'); ok(r.status === 400 && !asked.length, 'what is no place is not asked about');
    r = await wx('?lat=37.5665&lon=126.978', { method: 'POST' }); ok(r.status === 405 && !asked.length, 'the relay only reads');
    r = await wx('?lat=37.5665&lon=126.978');
    ok(r.status === 200 && r.cors === SITE && asked.length === 1 && asked[0].url === 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.55&lon=127.00' && /climate\.sesu\.ai/.test(asked[0].ua) && /github\.com\/sesu-energy/.test(asked[0].ua), 'MET Norway is asked for the point of the grid by a service that names itself: ' + JSON.stringify(asked));
    ok(r.j && r.j.properties.timeseries.length === 8 && r.j.properties.timeseries[0].time === '2026-12-25T05:00:00Z' && r.j.properties.meta.updated_at === '2026-12-25T04:31:00Z' && r.j.geometry.coordinates[2] === 38 && r.cache === 'public, max-age=1500' && Date.parse(r.expires) === clock + 25 * 60000, 'the answer carries the hours about now and expires when MET Norway says: ' + r.cache + ' ' + r.expires);
    { /* the page reads the relay's answer as it reads MET Norway's own */
      const vm = require('vm'), P = vm.runInContext(fs.readFileSync(__dirname + '/../src/wx.js', 'utf8').split('function createWeather')[0] + ';({ wxMetRead })', vm.createContext({ Math: Math, Date: Date, Intl: Intl }));
      const w = P.wxMetRead(r.j, clock); ok(w.ok && w.tempC === 0 && w.t === Date.UTC(2026, 11, 25, 5) && w.sky && w.rainMm === 0, 'the page reads the hour of now from the relay\'s answer: ' + JSON.stringify(w)); }
    clock += 10 * 60000; r = await wx('?lat=37.56&lon=126.99', { ip: '198.51.100.3' }); ok(r.status === 200 && asked.length === 1 && r.cache === 'public, max-age=900' && r.j.properties.timeseries.length === 8, 'a second visitor at the same point of the grid gets the kept answer, with the time it has left: ' + r.cache + ' asked ' + asked.length);
    clock += 16 * 60000; r = await wx('?lat=37.5665&lon=126.978'); ok(r.status === 200 && asked.length === 2, 'once it has expired MET Norway is asked again');
    /* MET Norway refuses: the relay rests ten minutes and asks nothing; out of reach: one minute */
    answer = function () { return new Response('slow down', { status: 429 }); }; clock += 5000; r = await wx('?lat=10&lon=10'); ok(r.status === 503 && r.retry === '600' && asked.length === 3, 'told to slow down, the relay says so');
    answer = null; clock += 5 * 60000; r = await wx('?lat=11&lon=10'); ok(r.status === 503 && asked.length === 3 && +r.retry > 290 && +r.retry <= 300, 'and asks nothing while it rests (' + r.retry + ' s left)');
    r = await wx('?lat=37.5665&lon=126.978'); ok(r.status === 200 && asked.length === 3, 'though what it has kept is still given');
    clock += 5 * 60000 + 1000; r = await wx('?lat=11&lon=10'); ok(r.status === 200 && asked.length === 4, 'after ten minutes it asks again');
    answer = function () { return 'down'; }; clock += 2000; r = await wx('?lat=12&lon=10'); ok(r.status === 503 && r.retry === '60', 'out of reach: a minute of rest'); answer = null; clock += 61000;
    answer = function () { return new Response('{}', { status: 422 }); }; r = await wx('?lat=13&lon=10'); ok(r.status === 502, 'a point MET Norway has nothing for is no answer, and no rest'); answer = null;
    answer = function () { return new Response('not json', { status: 200 }); }; clock += 1000; r = await wx('?lat=14&lon=10'); ok(r.status === 502, 'nor is an answer that cannot be read'); answer = null;
    /* never more than four questions a second to MET Norway, and sixty new ones in ten minutes from one address */
    clock += 5000; const got = []; for (let i = 0; i < 6; i++) got.push((await wx('?lat=20&lon=' + (20 + i), { ip: '192.0.2.' + i })).status);
    ok(got.join() === '200,200,200,200,503,503', 'four questions in a second go on to MET Norway, the fifth waits: ' + got.join());
    clock += 2000; let n429 = 0, n200 = 0; for (let i = 0; i < 70; i++) { clock += 400; const st = (await wx('?lat=-30&lon=' + (i - 40), { ip: '192.0.2.77' })).status; if (st === 429) n429++; else if (st === 200) n200++; }
    ok(n200 === 60 && n429 === 10, 'sixty new questions in ten minutes from one address, then no more: ' + n200 + ' answered, ' + n429 + ' refused');
    r = await wx('?lat=-30&lon=-40', { ip: '192.0.2.77' }); ok(r.status === 200, 'what is kept is still given to that address');
    r = await call('GET', '/b/x-us-sphere'); ok(r.status === 200 && Array.isArray(r.j.top), 'and the boards answer as before');
    delete globalThis.caches; }
  console.log((bad ? bad + ' problem(s)' : 'server ok') + ' | boards of fifty, one line a name, 200 writes a day an address | SESU\'s name for SESU\'s browsers alone | the weather relay asks MET Norway once a point until its answer expires');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('ERROR', e.stack || e); process.exit(1); });
