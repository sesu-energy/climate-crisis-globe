/* The shared boards of the arcade: a Cloudflare Worker over a D1 database (see server/README.md).

   GET    /b/<place>          the fifty best lines of a place: { top: [{ n, s, g, m, t }] }, kept at the edge for a minute
   POST   /b/<place>          { n, s, g, m, key }: a player's line. It is written only when it is better than the line kept under that
                              name, or carries new words, and only when it would stand among the fifty best
   DELETE /b/<place>/<name>   with the header x-admin: <ADMIN_KEY>: takes a line off a board
   POST   /own                with the header x-admin: <ADMIN_KEY> and { key }: names the browser that has this key as one of SESU's own
   DELETE /own                with the header x-admin: <ADMIN_KEY>: forgets every browser named so
   GET    /wx?lat=..&lon=..   the weather of a point for the page: MET Norway's answer for the point of a grid of 0.05 degrees, asked once
                              and kept at the edge until MET Norway says a new one is due (see "The weather relay" below)

   The page reckons a score itself, so a board cannot be made proof against a player who alters the page; the checks here keep
   out what is plainly impossible, what is rude, and what comes too fast. A name belongs to the browser that first wrote it on a
   board (it sends a key that only it has; the service keeps a hash of that key alone, so the keeper may set or change SALT at any
   time); nobody checks that an Instagram name is the player's own. One name is not open to all: the page gives @sesuai0918 as SESU's
   account, so a line under it would read as SESU's word. That name, and every name that reads like it or holds it, is written only
   for a browser the keeper has named with POST /own (see "SESU's own name" below). No address of a visitor is kept: the daily count of writes is
   held under a hash, salted with SALT when the keeper has set one, that is thrown away after two days. Without ADMIN_KEY no line
   can be taken off through the service. */
const KEEP = 50, DAY_WRITES = 200, ORIGINS = ['https://climate.sesu.ai', 'http://127.0.0.1:8765', 'http://localhost:8765'];
const RUDE = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'pussy', 'whore', 'slut', 'bastard', '씨발', '시발', '씨바', '병신', '좆', '개새끼', '지랄', '염병', '닥쳐', 'ㅅㅂ', 'ㅂㅅ'];

export function cleanName(s) { const m = String(s == null ? '' : s).normalize('NFC').replace(/^@+/, '').match(/[\p{L}\p{N}_.\-]/gu); return (m ? m.join('') : '').slice(0, 30); }
export function cleanLine(s) { return Array.from(String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 60).join(''); }
/* the most a ladder can have brought by stage g: the page banks at most 8000 for a stage before its worth is reckoned in (ARC_CAP in
   src/arcade.js), and a stage is worth a quarter more than the one before it. A ladder has ten to twenty stages */
export const STAGES = 20;
export function ceiling(g) { return Math.round(8000 * (g + 0.125 * g * (g - 1))); }
export function rude(s, more) {
  const flat = String(s).toLowerCase().replace(/[0134578@$!]/g, function (c) { return { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' }[c]; }).replace(/[\s._\-*~^'"`,|/\\]+/g, '');
  return RUDE.concat(more || []).some(function (w) { return w && flat.indexOf(w) >= 0; });
}
/* ---- SESU's own name ----
   OWN_NAMES are the names kept for SESU. alike() is how a name reads at a glance: in small letters, without dots, lines and other
   marks, with the letters of other alphabets that look like the Latin ones of the name turned into those, o read as 0, and i and l
   read as 1. A name is kept when what it reads as holds what one of OWN_NAMES reads as (so sesuai0918, SESUAI0918, sesu.ai_0918,
   sesuaiO9l8 and real_sesuai0918 are all kept; sesu, sesuai and sesuai0919 are not). The page has the same two functions (arcAlike
   and arcOwnName in src/arcade.js) and tells a player before a line is sent; the answer that counts is given here.
   The keeper names a browser as SESU's own by sending its key with the ADMIN_KEY (the keeper's view of the page does it). The
   service keeps the hash of that key in the table owners, which it makes when the first browser is named, and nothing else. */
const OWN_NAMES = ['sesuai0918'], OWN_MOST = 20;
const LOOKS = { '\u0455': 's', '\u0435': 'e', '\u03b5': 'e', '\u0430': 'a', '\u03b1': 'a', '\u0456': 'i', '\u03b9': 'i', '\u0131': 'i', '\u043e': 'o', '\u03bf': 'o', '\u03c5': 'u', '\u057d': 'u' };
const OWNERS = 'CREATE TABLE IF NOT EXISTS owners (own TEXT PRIMARY KEY, t INTEGER NOT NULL)';
export function alike(s) { return Array.from(String(s == null ? '' : s).normalize('NFKC').toLowerCase()).map(function (c) { return LOOKS[c] || c; }).join('').replace(/[^a-z0-9]/g, '').replace(/o/g, '0').replace(/[il]/g, '1'); }
export function reserved(n) { const a = alike(n); return OWN_NAMES.some(function (w) { return a.indexOf(alike(w)) >= 0; }); }
async function owns(DB, kh) { try { return !!(await DB.prepare('SELECT own FROM owners WHERE own = ?1').bind(kh).first()); } catch (e) { return false; } }   /* no such table yet: no browser has been named */
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, 32); }
/* ---- The weather relay ----
   MET Norway lets a site with few visitors ask from the browser and asks a busier one to pass its requests through a server of its own
   that names itself and keeps the answers (https://api.met.no/doc/TermsOfService). This is that server. It answers the site alone, asks
   MET Norway for a point of the grid at most once until the answer expires, sends on only the hours about now, rests when MET Norway
   says so, and keeps nothing of a visitor: MET Norway sees this service, not the visitor's address. */
const MET = 'https://api.met.no/weatherapi/locationforecast/2.0/compact', WX_AGENT = 'climate.sesu.ai github.com/sesu-energy/climate-crisis-globe';
const WX_SECOND = 4, WX_MINUTE = 120, WX_EACH = 60;      /* requests to MET Norway a second and a minute from one instance of the service; requests that need one, in ten minutes, from one address */
const wxNow = { rest: 0, sent: [], who: new Map(), salt: Math.random().toString(36).slice(2) };
export function wxPoint(lat, lon) {                      /* the point of the grid the page asks about (wxPoint in src/wx.js), as the two numbers of the address; null for what is no place */
  if (lat == null || lon == null || String(lat).trim() === '' || String(lon).trim() === '') return null;
  lat = +lat; lon = +lon; if (!(lat >= -90 && lat <= 90) || !(lon >= -360 && lon <= 360)) return null;
  const la = Math.round(lat / 0.05) * 0.05; let lo = Math.round((((lon + 540) % 360) - 180) / 0.05) * 0.05; if (lo >= 180) lo -= 360;
  return { lat: la.toFixed(2), lon: lo.toFixed(2) };
}
export function wxTrim(j, now) {                         /* the answer with the hours about now alone: two hours back, seven on (a copy is kept an hour at most) */
  const p = j && j.properties, ts = p && p.timeseries; if (!Array.isArray(ts)) return null;
  const keep = ts.filter(function (e) { const t = Date.parse(e && e.time); return t === t && t >= now - 2 * 3600000 && t <= now + 7 * 3600000; });
  return keep.length ? { type: j.type, geometry: j.geometry, properties: { meta: p.meta, timeseries: keep } } : null;
}
function wxMark(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
async function weather(url, req, env, ctx, origin, edge) {
  if (req.method !== 'GET') return reply({ error: 'not allowed' }, 405, origin);
  if (!origin) return reply({ error: 'not from the site' }, 403, '');
  const p = wxPoint(url.searchParams.get('lat'), url.searchParams.get('lon')); if (!p) return reply({ error: 'no such point' }, 400, origin);
  const now = env && env.NOW ? env.NOW() : Date.now(), send = (env && env.FETCH) || fetch, at = new Request(url.origin + '/wx/' + p.lat + ',' + p.lon);
  const hit = edge ? await edge.match(at) : null;
  if (hit) { const until = Date.parse(hit.headers.get('expires') || ''), left = until === until ? Math.round((until - now) / 1000) : 0; if (left > 0) return reply(await hit.text(), 200, origin, { 'cache-control': 'public, max-age=' + left, expires: hit.headers.get('expires') }); }
  if (now < wxNow.rest) return reply({ error: 'resting' }, 503, origin, { 'retry-after': String(Math.ceil((wxNow.rest - now) / 1000)) });
  /* so many new questions in ten minutes from one address (the page itself asks far fewer); the address is held for those minutes only, under a mark */
  const who = wxMark((req.headers.get('cf-connecting-ip') || 'local') + wxNow.salt), mine = (wxNow.who.get(who) || []).filter(function (t) { return now - t < 600000; });
  if (mine.length >= WX_EACH) return reply({ error: 'too many' }, 429, origin, { 'retry-after': '120' });
  wxNow.sent = wxNow.sent.filter(function (t) { return now - t < 60000; });
  if (wxNow.sent.length >= WX_MINUTE || wxNow.sent.filter(function (t) { return now - t < 1000; }).length >= WX_SECOND) return reply({ error: 'busy' }, 503, origin, { 'retry-after': '5' });
  wxNow.sent.push(now); mine.push(now); if (wxNow.who.size > 4000) wxNow.who.clear(); wxNow.who.set(who, mine);
  let r = null; try { r = await send(MET + '?lat=' + p.lat + '&lon=' + p.lon, { headers: { 'user-agent': WX_AGENT, accept: 'application/json' } }); } catch (e) { r = null; }
  if (!r || r.status === 429 || r.status === 403 || r.status >= 500) {      /* told to slow down, or no answer: the service rests, ten minutes when MET Norway refuses and one when it is out of reach */
    const rest = r && (r.status === 429 || r.status === 403) ? 600 : 60; wxNow.rest = now + rest * 1000; return reply({ error: 'no answer' }, 503, origin, { 'retry-after': String(rest) });
  }
  if (!r.ok) return reply({ error: 'no weather for this point' }, 502, origin);
  let j = null; try { j = wxTrim(await r.json(), now); } catch (e) { j = null; } if (!j) return reply({ error: 'no hours about now' }, 502, origin);
  const due = Date.parse(r.headers.get('expires') || ''), age = Math.max(60, Math.min(3600, Math.round(((due === due ? due : now + 1800000) - now) / 1000)));
  const head = { 'cache-control': 'public, max-age=' + age, expires: new Date(now + age * 1000).toUTCString() }, body = JSON.stringify(j);
  if (edge) { const keep = edge.put(at, new Response(body, { headers: Object.assign({ 'content-type': 'application/json' }, head) })); if (ctx && ctx.waitUntil) ctx.waitUntil(keep); else await keep; }
  return reply(body, 200, origin, head);
}

function reply(body, status, origin, extra) {
  const h = Object.assign({ 'content-type': 'application/json; charset=utf-8', vary: 'origin' }, extra || {}); if (origin) h['access-control-allow-origin'] = origin;
  return new Response(body == null ? null : typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), from = req.headers.get('origin') || '', allowed = ORIGINS.concat(String(env.ORIGINS || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)), origin = allowed.indexOf(from) >= 0 ? from : '';
    const m = /^\/b\/([a-z0-9][a-z0-9_-]{1,47})(?:\/([^/]{1,200}))?$/.exec(url.pathname), DB = env.DB, edge = typeof caches !== 'undefined' && caches.default ? caches.default : null;
    if (req.method === 'OPTIONS') return reply(null, 204, origin, { 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-allow-headers': 'content-type, x-admin', 'access-control-max-age': '86400' });
    if (url.pathname === '/wx') return weather(url, req, env, ctx, origin, edge);
    if (url.pathname === '/own') {                                                             /* the browsers that write under SESU's own name: named and forgotten by the keeper alone */
      if (req.method !== 'POST' && req.method !== 'DELETE') return reply({ error: 'not allowed' }, 405, origin);
      if (!env.ADMIN_KEY || req.headers.get('x-admin') !== env.ADMIN_KEY) return reply({ error: 'not allowed' }, 403, origin);
      if (req.method === 'DELETE') { let gone = 0; try { const r = await DB.prepare('DELETE FROM owners').run(); gone = r && r.meta ? r.meta.changes : 0; } catch (e) { /* no such table: nobody was named */ } return reply({ ok: true, removed: gone }, 200, origin); }
      if (from && !origin) return reply({ error: 'not from the arcade' }, 403, '');
      let j = null; try { const text = await req.text(); if (text.length <= 2000) j = JSON.parse(text); } catch (e) { /* not JSON */ }
      const key = j && typeof j === 'object' && typeof j.key === 'string' && /^[0-9a-f]{32}$/.test(j.key) ? j.key : '';
      if (!key) return reply({ error: 'bad request' }, 400, origin);
      await DB.prepare(OWNERS).run();
      const kh = await sha(key), count = function () { return DB.prepare('SELECT COUNT(*) AS n FROM owners').first(); }, had = await owns(DB, kh), n0 = await count();
      if (!had && n0 && n0.n >= OWN_MOST) return reply({ error: 'full' }, 409, origin);
      if (!had) await DB.prepare('INSERT OR IGNORE INTO owners (own, t) VALUES (?1, ?2)').bind(kh, Date.now()).run();
      const n1 = await count(); return reply({ ok: true, n: n1 ? n1.n : 1 }, 200, origin);
    }
    if (!m) return reply({ error: 'no such board' }, 404, origin);
    const pid = m[1], at = new Request(url.origin + '/b/' + pid);

    if (req.method === 'GET' && !m[2]) {
      const hit = edge ? await edge.match(at) : null; if (hit) return reply(await hit.text(), 200, origin, { 'cache-control': 'public, max-age=60' });
      const q = await DB.prepare('SELECT name AS n, s, g, m, t FROM scores WHERE pid = ?1 ORDER BY s DESC, g DESC, t ASC LIMIT ?2').bind(pid, KEEP).all(), body = JSON.stringify({ top: q.results || [] });
      if (edge) { const keep = edge.put(at, new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' } })); if (ctx && ctx.waitUntil) ctx.waitUntil(keep); else await keep; }
      return reply(body, 200, origin, { 'cache-control': 'public, max-age=60' });
    }

    if (req.method === 'POST' && !m[2]) {
      if (from && !origin) return reply({ error: 'not from the arcade' }, 403, '');
      let j = null; try { const text = await req.text(); if (text.length <= 2000) j = JSON.parse(text); } catch (e) { /* not JSON */ }
      if (!j || typeof j !== 'object') return reply({ error: 'bad request' }, 400, origin);
      const n = cleanName(j.n), s = j.s, g = j.g, words = j.m == null ? null : cleanLine(j.m), key = typeof j.key === 'string' && /^[0-9a-f]{32}$/.test(j.key) ? j.key : '';
      if (!n || n === 'PLAYER' || !key || !Number.isInteger(s) || !Number.isInteger(g) || g < 1 || g > STAGES || s < 1 || s > ceiling(g)) return reply({ error: 'not a score' }, 422, origin);
      const more = String(env.BLOCK || '').toLowerCase().split(',').map(function (w) { return w.trim(); }).filter(Boolean);
      if (rude(n, more) || (words && rude(words, more))) return reply({ error: 'words' }, 422, origin);
      const kh = await sha(key), sesu = reserved(n) && await owns(DB, kh);
      if (reserved(n) && !sesu) return reply({ error: 'reserved' }, 409, origin);               /* SESU's own name, or one that reads like it, from a browser the keeper has not named: nothing is written or counted */
      const old = await DB.prepare('SELECT s, g, m, own FROM scores WHERE pid = ?1 AND name = ?2').bind(pid, n).first();
      if (old && old.own !== kh && !sesu) return reply({ error: 'taken' }, 409, origin);        /* that name on this board belongs to another browser (SESU's own name belongs to each browser named as SESU's) */
      const better = !old || s > old.s || (s === old.s && g > old.g), said = words != null && (!old || words !== old.m);
      if (!better && !said) return reply({ ok: true, kept: true }, 200, origin);
      if (!old) { const low = await DB.prepare('SELECT s FROM scores WHERE pid = ?1 ORDER BY s DESC, g DESC, t ASC LIMIT 1 OFFSET ?2').bind(pid, KEEP - 1).first(); if (low && s <= low.s) return reply({ ok: true, below: true }, 200, origin); }
      /* at most so many writes a day from one address; the address itself is not kept */
      const day = new Date().toISOString().slice(0, 10), who = await sha((req.headers.get('cf-connecting-ip') || 'local') + '|' + day + '|' + (env.SALT || ''));
      const used = await DB.prepare('INSERT INTO quota (who, day, n) VALUES (?1, ?2, 1) ON CONFLICT (who, day) DO UPDATE SET n = n + 1 RETURNING n').bind(who, day).first();
      if (used && used.n > DAY_WRITES) return reply({ error: 'too many' }, 429, origin);
      const now = Date.now(), ns = better ? s : old.s, ng = better ? g : old.g, nm = words != null ? words : old ? old.m : '';
      await DB.prepare('INSERT INTO scores (pid, name, s, g, m, t, own) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (pid, name) DO UPDATE SET s = excluded.s, g = excluded.g, m = excluded.m, t = excluded.t').bind(pid, n, ns, ng, nm, better ? now : old.t || now, kh).run();
      if (!old) {                                                                              /* a new line: the board keeps its fifty best, and old counts are thrown away */
        await DB.prepare('DELETE FROM scores WHERE pid = ?1 AND name IN (SELECT name FROM scores WHERE pid = ?1 ORDER BY s DESC, g DESC, t ASC LIMIT -1 OFFSET ?2)').bind(pid, KEEP).run();
        if (used && used.n === 1) await DB.prepare('DELETE FROM quota WHERE day < ?1').bind(new Date(now - 2 * 864e5).toISOString().slice(0, 10)).run();
      }
      if (edge) await edge.delete(at);
      return reply({ ok: true }, 200, origin);
    }

    if (req.method === 'DELETE' && m[2]) {
      if (!env.ADMIN_KEY || req.headers.get('x-admin') !== env.ADMIN_KEY) return reply({ error: 'not allowed' }, 403, origin);
      const r = await DB.prepare('DELETE FROM scores WHERE pid = ?1 AND name = ?2').bind(pid, decodeURIComponent(m[2])).run(); if (edge) await edge.delete(at);
      return reply({ ok: true, removed: r && r.meta ? r.meta.changes : undefined }, 200, origin);
    }
    return reply({ error: 'not allowed' }, 405, origin);
  }
};
