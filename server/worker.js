/* The shared boards of the arcade: a Cloudflare Worker over a D1 database (see server/README.md).

   GET    /b/<place>          the fifty best lines of a place: { top: [{ n, s, g, m, t }] }, kept at the edge for a minute
   POST   /b/<place>          { n, s, g, m, key }: a player's line. It is written only when it is better than the line kept under that
                              name, or carries new words, and only when it would stand among the fifty best
   DELETE /b/<place>/<name>   with the header x-admin: <ADMIN_KEY>: takes a line off a board

   The page reckons a score itself, so a board cannot be made proof against a player who alters the page; the checks here keep
   out what is plainly impossible, what is rude, and what comes too fast. A name belongs to the browser that first wrote it on a
   board (it sends a key that only it has; the service keeps a hash of that key alone, so the keeper may set or change SALT at any
   time); nobody checks that an Instagram name is the player's own. No address of a visitor is kept: the daily count of writes is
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
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, 32); }
function reply(body, status, origin, extra) {
  const h = Object.assign({ 'content-type': 'application/json; charset=utf-8', vary: 'origin' }, extra || {}); if (origin) h['access-control-allow-origin'] = origin;
  return new Response(body == null ? null : typeof body === 'string' ? body : JSON.stringify(body), { status: status || 200, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), from = req.headers.get('origin') || '', allowed = ORIGINS.concat(String(env.ORIGINS || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean)), origin = allowed.indexOf(from) >= 0 ? from : '';
    const m = /^\/b\/([a-z0-9][a-z0-9_-]{1,47})(?:\/([^/]{1,200}))?$/.exec(url.pathname), DB = env.DB, edge = typeof caches !== 'undefined' && caches.default ? caches.default : null;
    if (req.method === 'OPTIONS') return reply(null, 204, origin, { 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-allow-headers': 'content-type, x-admin', 'access-control-max-age': '86400' });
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
      const kh = await sha(key), old = await DB.prepare('SELECT s, g, m, own FROM scores WHERE pid = ?1 AND name = ?2').bind(pid, n).first();
      if (old && old.own !== kh) return reply({ error: 'taken' }, 409, origin);                 /* that name on this board belongs to another browser */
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
