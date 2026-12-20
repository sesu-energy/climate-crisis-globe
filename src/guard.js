/* Where this page may run, and inside whose frame.

   The page is published at climate.sesu.ai. A copy of it served from another address does not start, and neither does the page when it is
   shown inside the frame of a site that is not SESU's: each says where the original is. A developer's own machine (localhost, a file) is at
   home, and so are the hosts a build adds (build.py --hosts). This stops the mirror that copies a page whole and the portal that wraps it in
   a frame. It does not stop anyone who changes the code, and is not a lock: what may be done with the code is said in LICENSE. */
const CCG_HOME = ['climate.sesu.ai', 'sesu-energy.github.io', 'climate-sesu-ai.translate.goog'];   /* the site, the address GitHub serves it at, and Google's translating copy of it */
const CCG_KIN = ['sesu.ai'];                              /* whose pages may show this one in a frame: these hosts and the hosts under them */
const CCG_MORE = [];                                      /* more hosts where the page is at home, set by the build */
function ccgHost(h) { return String(h == null ? '' : h).toLowerCase().replace(/\.+$/, ''); }
function ccgLocal(host, proto) { const h = ccgHost(host); return proto === 'file:' || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || /\.localhost$/.test(h); }
function ccgAtHome(host, proto, more) { const h = ccgHost(host); return ccgLocal(h, proto) || CCG_HOME.concat(more || []).indexOf(h) >= 0; }
function ccgKin(host, proto, more) { const h = ccgHost(host); return ccgAtHome(h, proto, more) || CCG_KIN.some(function (k) { return h === k || h.slice(-(k.length + 1)) === '.' + k; }); }
/* '' when the page may start; otherwise why not: 'copy' (it is served from another address) or 'frame' (it is inside a stranger's page).
   parents: the origins of the pages this one is framed in, where the browser tells them; referrer: the page that loaded this one */
function ccgAway(loc, framed, parents, referrer, more) {
  if (!ccgAtHome(loc.hostname, loc.protocol, more)) return 'copy';
  if (!framed) return '';
  const list = Array.prototype.slice.call(parents || []); if (!list.length && referrer) list.push(referrer);
  if (!list.length) return 'frame';                        /* in a frame, and nothing says whose */
  for (let i = 0; i < list.length; i++) { let u = null; try { u = new URL(list[i]); } catch (e) { return 'frame'; } if (!ccgKin(u.hostname, u.protocol, more)) return 'frame'; }
  return '';
}
/* what a page that may not start shows instead: where the original is */
function ccgNotice(why) {
  const box = document.getElementById('loading'), msg = document.getElementById('loadmsg'), bar = document.getElementById('loadbar'); if (!box || !msg) return;
  msg.textContent = (why === 'frame' ? 'Climate Crisis Globe does not run inside another site. ' : 'This is a copy of Climate Crisis Globe, and it does not run here. ') + 'The original, by SESU, is at ';
  const a = document.createElement('a'); a.href = 'https://climate.sesu.ai/'; a.target = '_top'; a.rel = 'noopener'; a.textContent = 'climate.sesu.ai'; a.style.color = 'inherit';
  msg.appendChild(a); msg.appendChild(document.createTextNode('.')); if (bar) bar.hidden = true; box.hidden = false;
}
