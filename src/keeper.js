/* The keeper's view of the boards of the arcade (opened with ?keeper=1 in the address).

   Names and lines on the boards are written by visitors, so the keeper of the site has to be able to see them all and to take one off. The
   board service takes a line off for whoever sends its ADMIN_KEY (server/README.md). This view reads the board of every place of the arcade,
   as any visitor's page may, lists the lines, newest first, and takes off the ones the keeper chooses. The key is typed by the keeper into
   the box, stays there for as long as the page is open, is stored nowhere, and is sent to the board service alone. Without the right key the
   view can read, and can change nothing.
   The view also names this browser as one of SESU's own, with the same key: the board service writes SESU's name (@sesuai0918) for named browsers alone. */
function kpWhen(t) { if (!(t > 0)) return ''; const d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function kpSort(rows) { return rows.slice().sort(function (a, b) { return b.t - a.t || (a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0) || b.s - a.s; }); }      /* newest first */
function kpMatch(r, q) { q = String(q == null ? '' : q).trim().toLowerCase(); return !q || (r.n + '\n' + r.m + '\n' + r.place + '\n' + r.pid).toLowerCase().indexOf(q) >= 0; }
/* reads the board of every place, a few at a time; resolves with { rows, bad }: the lines, newest first, and the places whose board did not answer */
function kpScan(api, places, fetcher, tick, width) {
  const rows = [], bad = []; let i = 0, done = 0;
  const one = function () {
    if (i >= places.length) return Promise.resolve(); const p = places[i++];
    return Promise.resolve().then(function () { return fetcher(api + '/b/' + encodeURIComponent(p.id)); }).then(function (r) { return r && r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !Array.isArray(j.top)) bad.push(p.id); else j.top.forEach(function (e) { rows.push({ pid: p.id, place: p.name, n: String(e.n), s: Math.round(+e.s) || 0, g: Math.round(+e.g) || 0, m: String(e.m == null ? '' : e.m), t: +e.t || 0 }); });
    }, function () { bad.push(p.id); }).then(function () { done++; if (tick) tick(done, places.length); return one(); });
  };
  const lanes = []; for (let k = 0; k < Math.max(1, Math.min(width || 6, places.length || 1)); k++) lanes.push(one());
  return Promise.all(lanes).then(function () { return { rows: kpSort(rows), bad: bad }; });
}
/* takes a line off a board. Resolves with 'gone', 'none' (no such line was there), 'key' (the key was not accepted) or 'fail' (no answer) */
function kpRemove(api, pid, name, key, fetcher) {
  return Promise.resolve().then(function () { return fetcher(api + '/b/' + encodeURIComponent(pid) + '/' + encodeURIComponent(name), { method: 'DELETE', headers: { 'x-admin': String(key) } }); }).then(function (r) {
    if (r.status === 403) return 'key'; if (!r.ok) return 'fail';
    return r.json().then(function (j) { return j && j.removed === 0 ? 'none' : 'gone'; }, function () { return 'gone'; });
  }, function () { return 'fail'; });
}
/* every line of every board, newest first, for whoever has the key. A game can also be played at a place found on the map (a landmark, a grid
   of streets): the board of such a place is in no list, so only the service can tell all the lines. Resolves with { rows }, with 'key' (the
   key was not accepted), or with null when the service keeps no such list: the view then reads the boards of the listed places, one by one */
function kpAll(api, key, fetcher, names) {
  return Promise.resolve().then(function () { return fetcher(api + '/all', { headers: { 'x-admin': String(key) } }); }).then(function (r) {
    if (r.status === 403) return 'key'; if (!r.ok) return null;
    return r.json().then(function (j) {
      if (!j || !Array.isArray(j.lines)) return null;
      return { rows: kpSort(j.lines.map(function (e) { const pid = String(e.p); return { pid: pid, place: (names && names[pid]) || 'A place found on the map (' + pid + ')', n: String(e.n), s: Math.round(+e.s) || 0, g: Math.round(+e.g) || 0, m: String(e.m == null ? '' : e.m), t: +e.t || 0 }; })) };
    }, function () { return null; });
  }, function () { return null; });
}
/* SESU's own name on the boards (@sesuai0918) is written only for the browsers the keeper has named. This names the browser that has the key `mine`
   (the arcade's own key of this browser), or, with forget, forgets every browser named. Resolves with { n } (so many browsers are named now) or
   { removed }, or with 'key' (the key was not accepted), 'full' (twenty are named already), 'old' (the service does not keep names yet) or 'fail' */
function kpOwn(api, key, mine, fetcher, forget) {
  return Promise.resolve().then(function () { return fetcher(api + '/own', forget ? { method: 'DELETE', headers: { 'x-admin': String(key) } } : { method: 'POST', headers: { 'x-admin': String(key) }, body: JSON.stringify({ key: String(mine) }) }); }).then(function (r) {
    if (r.status === 403) return 'key'; if (r.status === 404 || r.status === 405) return 'old'; if (r.status === 409) return 'full'; if (!r.ok) return 'fail';
    return r.json().then(function (j) { return forget ? { removed: Math.round(+(j && j.removed)) || 0 } : { n: Math.round(+(j && j.n)) || 0 }; }, function () { return 'fail'; });
  }, function () { return 'fail'; });
}
function kpKey(v) { const k = String(v == null ? '' : v).trim(); return /^[\x21-\x7e]+$/.test(k) ? k : ''; }   /* the key as a header can carry it: no spaces, no letters beyond ASCII; '' if it cannot */
const KP_NOBODY = 'keeper check!';                        /* a name no line can carry (a space, a mark): asking to take it off tries the key and takes nothing off */
const KP_SHOWN = 300;                                     /* lines drawn at a time; the filter narrows the rest */

function createKeeper(O) {
  const API = String(O.api || '').replace(/\/+$/, ''), places = O.places || [], F = O.fetch || function (u, o) { return fetch(u, o); };
  const E = function (tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const css = E('style'); css.textContent = '.kp{position:fixed;inset:0;z-index:2147483000;background:#04070c;color:#e8eef5;overflow:auto;padding:16px 16px 48px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}.kp h2{margin:0 0 6px;font-size:18px;letter-spacing:.04em;display:flex;justify-content:space-between;gap:12px;align-items:center}.kp p{margin:6px 0;color:#97a6b6;max-width:76ch}.kp-bar{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.kp input{font:inherit;color:inherit;background:#0e1520;border:1px solid #3a4c66;border-radius:4px;padding:8px 10px;min-width:0;flex:1 1 220px}.kp button{font:inherit;font-weight:600;color:#04070c;background:#ffe9a8;border:0;border-radius:4px;padding:8px 12px;cursor:pointer}.kp button[disabled]{opacity:.45;cursor:default}.kp button.kp-x{background:#f18a59}.kp button.kp-q{background:none;color:#97a6b6;border:1px solid #3a4c66;font-weight:400}.kp p.kp-say{color:#e8eef5;min-height:1.45em}.kp-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:10px 0;border-top:1px solid rgba(150,185,220,.17)}.kp-main{flex:1 1 300px;min-width:0}.kp-main small{display:block;color:#97a6b6}.kp-words{display:block;word-break:break-word}.kp-acts{display:flex;flex-wrap:wrap;gap:8px}';
  const box = E('div', 'kp'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Keeper of the boards');
  const h = E('h2', null, 'KEEPER OF THE BOARDS'), x = E('button', 'kp-q', 'CLOSE'); h.appendChild(x);
  const note = E('p', null, 'The lines on the boards of the arcade, newest first. To take a line off, type the key of the board service (ADMIN_KEY). The key stays in this box while the page is open, is stored nowhere, and goes to the board service alone. A line taken off is gone for good; its writer can write another.');
  const bar = E('div', 'kp-bar'), key = E('input'), bCheck = E('button', null, 'CHECK KEY'), bRead = E('button', null, 'READ ALL BOARDS'), find = E('input');
  key.type = 'password'; key.placeholder = 'ADMIN_KEY'; key.autocomplete = 'off'; key.spellcheck = false; key.setAttribute('aria-label', 'The key of the board service');
  find.type = 'search'; find.placeholder = 'Filter: a name, words, a place'; find.setAttribute('aria-label', 'Filter the lines');
  const say = E('p', 'kp-say'); say.setAttribute('aria-live', 'polite'); const list = E('div', 'kp-rows');
  bar.appendChild(key); bar.appendChild(bCheck); bar.appendChild(bRead); bar.appendChild(find);
  box.appendChild(css); box.appendChild(h); box.appendChild(note); box.appendChild(bar); box.appendChild(say); box.appendChild(list);
  const S = { rows: [], busy: false, read: false, whole: false }, names = {}; places.forEach(function (p) { names[p.id] = p.name; });
  const told = { key: 'The key was not accepted. Nothing was taken off.', fail: 'The board service did not answer. Nothing was taken off.' };
  const nokey = function () { return key.value.trim() ? 'This key cannot be sent: a key is made of letters, digits and marks, without spaces.' : 'Type the key first.'; };
  const sure = function (btn, label, act) {                /* a button that asks once more before it acts */
    let armed = 0; btn.addEventListener('click', function () { if (S.busy) return; if (!kpKey(key.value)) { say.textContent = nokey(); key.focus(); return; }
      if (Date.now() - armed < 4000) { armed = 0; btn.textContent = label; act(); return; } armed = Date.now(); btn.textContent = 'SURE?'; setTimeout(function () { if (armed && Date.now() - armed >= 3900) { armed = 0; btn.textContent = label; } }, 4000); });
  };
  const draw = function () {
    const hit = S.rows.filter(function (r) { return kpMatch(r, find.value); }); list.textContent = '';
    hit.slice(0, KP_SHOWN).forEach(function (r) {
      const row = E('div', 'kp-row'), main = E('div', 'kp-main'), top = E('b', null, '@' + r.n + '  ·  ' + r.s.toLocaleString('en-US') + '  ·  stage ' + r.g), sub = E('small', null, r.place + '  ·  ' + kpWhen(r.t)), acts = E('div', 'kp-acts'), one = E('button', 'kp-x', 'TAKE OFF'), all = E('button', 'kp-q', 'ALL OF @' + r.n);
      main.appendChild(top); if (r.m) main.appendChild(E('span', 'kp-words', '“' + r.m + '”')); main.appendChild(sub); acts.appendChild(one); acts.appendChild(all); row.appendChild(main); row.appendChild(acts); list.appendChild(row);
      sure(one, 'TAKE OFF', function () { off([r]); }); sure(all, 'ALL OF @' + r.n, function () { off(S.rows.filter(function (q) { return q.n === r.n; })); });
    });
    if (S.read) say.textContent = S.rows.length + ' line' + (S.rows.length === 1 ? '' : 's') + ' on the boards' + (hit.length !== S.rows.length ? ', ' + hit.length + ' matching' : '') + (hit.length > KP_SHOWN ? '; the first ' + KP_SHOWN + ' are shown' : '') + '.' + (S.whole ? '' : ' These are the boards of the ' + places.length + ' listed places. A board of a place found on the map is not among them.');
  };
  const off = function (rows) {                            /* takes the given lines off, one after another */
    S.busy = true; let gone = 0, stop = ''; const todo = rows.slice();
    const next = function () {
      if (!todo.length || stop) { S.busy = false; draw(); say.textContent = (gone ? gone + ' line' + (gone === 1 ? '' : 's') + ' taken off. ' : '') + (stop ? told[stop] : '') + (gone && !stop ? 'A visitor’s page may show the old board for up to a minute.' : ''); return; }
      const r = todo.shift(); say.textContent = 'Taking off @' + r.n + ' at ' + r.place + '…';
      kpRemove(API, r.pid, r.n, kpKey(key.value), F).then(function (res) { if (res === 'gone' || res === 'none') { if (res === 'gone') gone++; S.rows = S.rows.filter(function (q) { return q !== r; }); } else stop = res; next(); });
    };
    next();
  };
  const read = function () {
    if (S.busy) return Promise.resolve(); S.busy = true; bRead.disabled = true; say.textContent = 'Reading the boards…'; const k = kpKey(key.value);
    return (k ? kpAll(API, k, F, names) : Promise.resolve(null)).then(function (all) {
      if (all && all !== 'key') { S.rows = all.rows; S.read = true; S.whole = true; S.busy = false; bRead.disabled = false; draw(); return all; }      /* the service told every line */
      return kpScan(API, places, function (u) { return F(u, { cache: 'no-store' }); }, function (d, n) { say.textContent = 'Reading the boards: ' + d + ' of ' + n; }, 10).then(function (res) {
        S.rows = res.rows; S.read = true; S.whole = false; S.busy = false; bRead.disabled = false; draw(); if (all === 'key') say.textContent += ' The key was not accepted.';
        if (res.bad.length) say.textContent += ' ' + res.bad.length + ' board' + (res.bad.length === 1 ? '' : 's') + ' did not answer: read again.'; return res; });
    });
  };
  bRead.addEventListener('click', read); find.addEventListener('input', draw);
  bCheck.addEventListener('click', function () {
    if (S.busy) return; if (!kpKey(key.value)) { say.textContent = nokey(); key.focus(); return; } if (!places.length) return; S.busy = true; say.textContent = 'Asking the board service…';
    kpRemove(API, places[0].id, KP_NOBODY, kpKey(key.value), F).then(function (res) { S.busy = false; say.textContent = res === 'none' || res === 'gone' ? 'The key is right. Nothing was taken off.' : res === 'key' ? 'The key was not accepted.' : 'The board service did not answer.'; });
  });
  if (O.own && API) {                                     /* SESU's own name: this browser is named as one of SESU's, or every named browser is forgotten */
    const own = O.own, tell = E('p'), row = E('div', 'kp-bar'), bOwn = E('button', null, 'LET THIS BROWSER WRITE AS @' + own.name), bNone = E('button', 'kp-q', 'FORGET EVERY BROWSER');
    const state = function () { tell.textContent = 'The board service writes the name @' + own.name + ', and any name that reads like it, only for the browsers named here with the key. ' + (own.has() ? 'This browser is named: set @' + own.name + ' as your name in the arcade, and what you play here is written under it.' : 'This browser is not named.'); };
    bOwn.addEventListener('click', function () {
      if (S.busy) return; const k = kpKey(key.value); if (!k) { say.textContent = nokey(); key.focus(); return; } S.busy = true; say.textContent = 'Asking the board service…';
      kpOwn(API, k, own.key(), F, false).then(function (res) { S.busy = false;
        if (res && res.n != null) { own.set(true); say.textContent = 'This browser now writes as @' + own.name + '. ' + res.n + (res.n === 1 ? ' browser is' : ' browsers are') + ' named.'; }
        else say.textContent = res === 'key' ? 'The key was not accepted. No browser was named.' : res === 'full' ? 'Twenty browsers are named already: forget them all, then name the ones in use.' : res === 'old' ? 'The board service does not keep names yet.' : 'The board service did not answer.';
        state(); });
    });
    sure(bNone, 'FORGET EVERY BROWSER', function () {
      S.busy = true; say.textContent = 'Asking the board service…';
      kpOwn(API, kpKey(key.value), '', F, true).then(function (res) { S.busy = false;
        if (res && res.removed != null) { own.set(false); say.textContent = res.removed + (res.removed === 1 ? ' browser' : ' browsers') + ' forgotten. Nobody writes as @' + own.name + ' until a browser is named again.'; }
        else say.textContent = res === 'key' ? 'The key was not accepted. Nothing was changed.' : res === 'old' ? 'The board service does not keep names yet.' : 'The board service did not answer.';
        state(); });
    });
    row.appendChild(bOwn); row.appendChild(bNone); state(); box.insertBefore(tell, say); box.insertBefore(row, say);
  }
  x.addEventListener('click', function () { box.remove(); });
  (O.host || document.body).appendChild(box);
  return { el: box, read: read, state: S };
}
