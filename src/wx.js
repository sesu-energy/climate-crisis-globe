/* ---- the weather now, the local time and signals of disaster for the place in view ----
   Nothing here forecasts or warns. The page shows what public services publish, names the service beside every figure, and shows
   nothing at all when a service does not answer.
     weather at a place   MET Norway, Locationforecast 2.0: the model's value for the present hour at that point
     the whole globe      NOAA GFS: fields of the latest run for the hour nearest to now, read from NOAA's open archive
     the local time       the time zone of the point (data/tz.js) and the browser's own calendar of time zones
     signals of disaster  GDACS (orange and red alerts), USGS (strong earthquakes) and, in the United States, the National Weather Service
   The pure parts come first and are tested by tests/test_weather.js; createWeather at the end is the part that touches the page. */
const WX_MET = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const WX_GFS = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/';
const WX_GDACS = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH';
const WX_USGS = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/';
const WX_NWS = 'https://api.weather.gov/alerts/active';
const WX_D = Math.PI / 180;

/* ---- time ---- */
const WX_ZONE_OLD = { 'Europe/Kyiv': 'Europe/Kiev', 'America/Nuuk': 'America/Godthab', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Yangon': 'Asia/Rangoon', 'Asia/Kathmandu': 'Asia/Katmandu', 'America/Ciudad_Juarez': 'America/Denver', 'Pacific/Kanton': 'Pacific/Enderbury', 'America/Argentina/Buenos_Aires': 'America/Buenos_Aires' };
function wxZoneOk(z) { try { new Intl.DateTimeFormat('en-GB', { timeZone: z }); return true; } catch (e) { return false; } }
/* the time zone of a point: the name the lookup gives, or an older name for it that this browser knows; null when neither is known */
function wxZone(lat, lon, lookup) {
  let z = null; try { z = lookup ? lookup(Math.max(-90, Math.min(90, lat)), ((lon + 540) % 360) - 180) : null; } catch (e) { z = null; }
  if (!z || typeof z !== 'string') return null;
  if (wxZoneOk(z)) return z;
  return WX_ZONE_OLD[z] && wxZoneOk(WX_ZONE_OLD[z]) ? WX_ZONE_OLD[z] : null;
}
/* minutes a zone is ahead of UTC at an instant, read from the zone's own wall clock */
function wxOffsetMin(ms, zone) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return Math.round((wall - Math.floor(ms / 60000) * 60000) / 60000);
}
function wxOffsetText(min) { const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60; return 'UTC' + (min === 0 ? '' : (min < 0 ? '−' : '+') + h + (m ? ':' + (m < 10 ? '0' : '') + m : '')); }
/* the clock of a zone: { day: 'Fri', date: '25 Dec', time: '10:41', off: 'UTC+9', zone }; without a zone, the clock of UTC */
function wxClock(ms, zone, h12) {
  const z = zone || 'UTC', d = new Date(ms), part = function (o) { o.timeZone = z; return new Intl.DateTimeFormat(h12 ? 'en-US' : 'en-GB', o); };
  const time = part(h12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).replace(/\u202f|\u00a0/g, ' ').toLowerCase().replace(/^24:/, '00:');
  const dp = {}; part({ day: 'numeric', month: 'short' }).formatToParts(d).forEach(function (x) { dp[x.type] = x.value; });
  return { day: part({ weekday: 'short' }).format(d), date: dp.day + ' ' + dp.month, time: time, off: zone ? wxOffsetText(wxOffsetMin(ms, z)) : 'UTC', zone: zone || null };
}

/* ---- words and units ---- */
function wxCompass(deg) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8]; }
function wxMinus(s) { return String(s).replace(/^-/, '−'); }
function wxTemp(c, unit) { if (!(c === c) || c == null) return ''; const v = unit === 'F' ? c * 9 / 5 + 32 : c, r = Math.round(v); return wxMinus(r === 0 ? 0 : r) + ' °' + (unit === 'F' ? 'F' : 'C'); }
function wxSpeed(ms, unit) { if (!(ms === ms) || ms == null) return ''; return unit === 'mph' ? Math.round(ms * 2.23694) + ' mph' : unit === 'kmh' ? Math.round(ms * 3.6) + ' km/h' : (ms < 9.95 ? Math.round(ms * 10) / 10 : Math.round(ms)) + ' m/s'; }
function wxAmount(mm, unit) { if (!(mm === mm) || mm == null) return ''; return unit === 'in' ? (mm / 25.4 < 0.095 ? (mm / 25.4).toFixed(2) : (mm / 25.4).toFixed(1)) + ' in/h' : (mm < 9.95 ? Math.round(mm * 10) / 10 : Math.round(mm)) + ' mm/h'; }
/* MET Norway's name for the sky of an hour, as plain words and as what falls: 'lightrainshowers_day' gives light rain showers, rain */
function wxSky(code) {
  const raw = String(code || ''), night = /_night$/.test(raw), s = raw.replace(/_(day|night|polartwilight)$/, ''), thunder = /andthunder$/.test(s), b = s.replace(/andthunder$/, '');
  const m = /^(lights?|heavy)?(rain|sleet|snow)(showers)?$/.exec(b);
  if (m) { const w = (m[1] ? (m[1] === 'heavy' ? 'heavy ' : 'light ') : '') + m[2] + (m[3] ? ' showers' : ''); return { words: (thunder ? 'thunder, ' : '') + w, falls: m[2], heavy: m[1] === 'heavy', light: !!m[1] && m[1] !== 'heavy', thunder: thunder, night: night, sky: 'cloud' }; }
  const plain = { clearsky: ['clear sky', 'clear'], fair: ['mostly clear', 'fair'], partlycloudy: ['partly cloudy', 'partly'], cloudy: ['cloudy', 'cloud'], fog: ['fog', 'fog'] }[b];
  return plain ? { words: plain[0], falls: null, thunder: false, night: night, sky: plain[1] } : { words: '', falls: null, thunder: false, night: night, sky: null };
}
/* a sky from cloud cover alone, for the figures of the global model */
function wxSkyOf(cloud, rainMm, snow, night) {
  if (rainMm >= 0.1) { const k = snow ? 'snow' : 'rain', w = rainMm >= 7.6 ? 'heavy ' : rainMm < 1 ? 'light ' : ''; return { words: w + k, falls: k, heavy: rainMm >= 7.6, light: rainMm < 1, thunder: false, night: !!night, sky: 'cloud' }; }
  const s = cloud < 12 ? ['clear sky', 'clear'] : cloud < 40 ? ['mostly clear', 'fair'] : cloud < 75 ? ['partly cloudy', 'partly'] : ['cloudy', 'cloud'];
  return { words: s[0], falls: null, thunder: false, night: !!night, sky: s[1] };
}
/* is the sun up at a point: the solar elevation from the date and the hour, good to about a degree */
function wxSunUp(ms, lat, lon) {
  const d = ms / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * WX_D, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * WX_D, e = (23.439 - 0.00000036 * d) * WX_D;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lon) * WX_D - ra, el = Math.asin(Math.sin(lat * WX_D) * Math.sin(dec) + Math.cos(lat * WX_D) * Math.cos(dec) * Math.cos(ha));
  return el > -0.0145;
}

/* ---- the weather at a point, from MET Norway ---- */
function wxRound(v, step) { return Math.round(v / step) * step; }
/* the point a request is made for: a grid of a twentieth of a degree (about 5 km), so that nearby looks share one answer */
function wxPoint(lon, lat) { const la = Math.max(-90, Math.min(90, wxRound(lat, 0.05))); let lo = wxRound(((lon + 540) % 360) - 180, 0.05); if (lo >= 180) lo -= 360; return { lon: +lo.toFixed(2), lat: +la.toFixed(2), key: la.toFixed(2) + ',' + lo.toFixed(2) }; }
function wxMetUrl(p) { return WX_MET + '?lat=' + p.lat.toFixed(2) + '&lon=' + p.lon.toFixed(2); }
/* the hour of the answer that holds now: the last one that has begun, or the first when all lie ahead */
function wxMetRead(j, nowMs) {
  const ts = j && j.properties && j.properties.timeseries; if (!Array.isArray(ts) || !ts.length) return { ok: false, why: 'no hours in the answer' };
  let pick = null; for (let i = 0; i < ts.length; i++) { const t = Date.parse(ts[i].time); if (!(t === t)) continue; if (t <= nowMs + 60000 || pick == null) pick = { e: ts[i], t: t }; if (t > nowMs) break; }
  if (!pick || !pick.e.data || !pick.e.data.instant) return { ok: false, why: 'no hour for now' };
  if (Math.abs(pick.t - nowMs) > 3 * 3600000) return { ok: false, why: 'the answer is not about now' };
  const d = pick.e.data.instant.details || {}, n1 = pick.e.data.next_1_hours || null, n6 = pick.e.data.next_6_hours || null, num = function (v) { return typeof v === 'number' && v === v ? v : null; };
  const rain = n1 && n1.details ? num(n1.details.precipitation_amount) : n6 && n6.details && num(n6.details.precipitation_amount) != null ? n6.details.precipitation_amount / 6 : null;
  const code = n1 && n1.summary ? n1.summary.symbol_code : n6 && n6.summary ? n6.summary.symbol_code : '';
  if (num(d.air_temperature) == null) return { ok: false, why: 'no temperature' };
  const up = j.properties.meta && Date.parse(j.properties.meta.updated_at);
  return { ok: true, src: 'met', t: pick.t, tempC: d.air_temperature, windMs: num(d.wind_speed), windFrom: num(d.wind_from_direction), cloud: num(d.cloud_area_fraction), rh: num(d.relative_humidity), hPa: num(d.air_pressure_at_sea_level), rainMm: rain, sky: wxSky(code), updated: up === up ? up : null };
}

/* ---- the global model: which files hold the hour nearest to now ----
   A run starts every six hours and is in the archive about four hours later. The candidates are the hour nearest to now of the newest
   run that should be there, then of the runs before it. stepH is the spacing of a product's hours: 3 for the 1 and 0.5 degree files. */
function wxRuns(nowMs, stepH, lagH, n) {
  const H = 3600000, out = [], lag = (lagH == null ? 4.25 : lagH) * H; let run = Math.floor((nowMs - lag) / (6 * H)) * 6 * H;
  for (let k = 0; k < (n || 3); k++, run -= 6 * H) {
    const f = Math.max(0, Math.round((nowMs - run) / (stepH * H)) * stepH), d = new Date(run), p2 = function (v) { return (v < 10 ? '0' : '') + v; };
    out.push({ run: run, f: f, valid: run + f * H, ymd: d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()), hh: p2(d.getUTCHours()) });
  }
  return out;
}
function wxGfsFile(c, res) { const f = c.f < 10 ? '00' + c.f : c.f < 100 ? '0' + c.f : '' + c.f; return WX_GFS + 'gfs.' + c.ymd + '/' + c.hh + '/atmos/gfs.t' + c.hh + 'z.pgrb2.' + res + '.f' + f; }
/* a field as the page keeps it: rows from the North Pole down, columns from 180 degrees west eastward */
function wxGrid(g) {
  if (!g || !g.ok || g.scan !== 0 || Math.abs(g.la1 - 90) > 1e-6 || Math.abs(g.lo1) > 1e-6 || Math.abs(g.di * g.nx - 360) > 1e-3 || Math.abs(g.dj * (g.ny - 1) - 180) > 1e-3) return null;
  const nx = g.nx, ny = g.ny, h = nx >> 1, v = new Float32Array(nx * ny);
  for (let r = 0; r < ny; r++) { const o = r * nx; for (let c = 0; c < nx; c++) v[o + ((c + h) % nx)] = g.values[o + c]; }
  return { nx: nx, ny: ny, d: g.di, values: v, valid: g.valid, ref: g.ref };
}
function wxSample(G, lon, lat) {                           /* between the four grid points around a place; a missing corner is left out */
  const x = (((lon + 180) % 360) + 360) % 360 / G.d, y = Math.max(0, Math.min(G.ny - 1, (90 - lat) / G.d)), x0 = Math.floor(x) % G.nx, y0 = Math.min(G.ny - 2, Math.floor(y)), x1 = (x0 + 1) % G.nx, fx = x - Math.floor(x), fy = y - y0;
  const a = G.values[y0 * G.nx + x0], b = G.values[y0 * G.nx + x1], c = G.values[(y0 + 1) * G.nx + x0], e = G.values[(y0 + 1) * G.nx + x1];
  let s = 0, w = 0; [[a, (1 - fx) * (1 - fy)], [b, fx * (1 - fy)], [c, (1 - fx) * fy], [e, fx * fy]].forEach(function (q) { if (q[0] === q[0]) { s += q[0] * q[1]; w += q[1]; } });
  return w > 1e-6 ? s / w : NaN;
}
/* the weather of a point from the fields of the global model: { t, u, v, rate, snow, cloud } are grids, some may be missing */
function wxFromGrid(F, lon, lat, nowMs) {
  if (!F || !F.t) return { ok: false, why: 'no field' };
  const K = wxSample(F.t, lon, lat); if (!(K === K)) return { ok: false, why: 'no value here' };
  const u = F.u ? wxSample(F.u, lon, lat) : NaN, v = F.v ? wxSample(F.v, lon, lat) : NaN, sp = Math.hypot(u, v), rate = F.rate ? Math.max(0, wxSample(F.rate, lon, lat)) * 3600 : NaN;
  const snow = F.snow ? wxSample(F.snow, lon, lat) >= 0.5 : K < 273.65, cloud = F.cloud ? wxSample(F.cloud, lon, lat) : NaN, t = F.t.valid;
  return { ok: true, src: 'gfs', t: t, tempC: K - 273.15, windMs: sp === sp ? sp : null, windFrom: sp === sp && sp > 0.05 ? (Math.atan2(-u, -v) / WX_D + 360) % 360 : null, cloud: cloud === cloud ? cloud : null, rh: null, hPa: null,
    rainMm: rate === rate ? rate : null, sky: wxSkyOf(cloud === cloud ? cloud : 50, rate === rate ? rate : 0, snow, !wxSunUp(nowMs == null ? t : nowMs, lat, lon)), updated: F.t.ref, grid: F.t.d };
}
/* the three live maps in one picture, a byte a value: red the temperature from -60 to +60 degrees, green the square root of the rain rate
   up to 30 mm an hour, blue the cloud cover, alpha where what falls is snow */
function wxPicture(F) {
  const G = F.t || F.rate || F.cloud; if (!G) return null; const n = G.nx * G.ny, px = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const K = F.t ? F.t.values[i] : NaN, r = F.rate ? F.rate.values[i] * 3600 : 0, c = F.cloud ? F.cloud.values[i] : 0, s = F.snow ? F.snow.values[i] : (K < 273.65 ? 1 : 0);
    px[i * 4] = K === K ? Math.max(0, Math.min(255, Math.round((K - 273.15 + 60) / 120 * 255))) : 128;
    px[i * 4 + 1] = r > 0 ? Math.max(0, Math.min(255, Math.round(Math.sqrt(r / 30) * 255))) : 0;
    px[i * 4 + 2] = c === c ? Math.max(0, Math.min(255, Math.round(c * 2.55))) : 0; px[i * 4 + 3] = s >= 0.5 ? 255 : 0;
  }
  return { px: px, nx: G.nx, ny: G.ny, valid: G.valid, ref: G.ref };
}
/* the wind as the globe's moving streaks read it: one value a degree, 360 by 181 */
function wxWindArrays(U, V) {
  if (!U || !V || U.nx !== V.nx || U.ny !== V.ny) return null; const u = new Float32Array(360 * 181), v = new Float32Array(360 * 181);
  for (let r = 0; r < 181; r++) for (let c = 0; c < 360; c++) { const lon = c - 180, lat = 90 - r, a = wxSample(U, lon, lat), b = wxSample(V, lon, lat); u[r * 360 + c] = a === a ? a : 0; v[r * 360 + c] = b === b ? b : 0; }
  return { u: u, v: v, valid: U.valid, ref: U.ref };
}

/* ---- signals of disaster ---- */
function wxKm(lon1, lat1, lon2, lat2) { const h = Math.pow(Math.sin((lat2 - lat1) * WX_D / 2), 2) + Math.cos(lat1 * WX_D) * Math.cos(lat2 * WX_D) * Math.pow(Math.sin((lon2 - lon1) * WX_D / 2), 2); return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
const WX_KIND = { EQ: ['Earthquake', 72, 300], TC: ['Tropical cyclone', 36, 600], FL: ['Flood', 96, 250], VO: ['Volcano', 96, 200], WF: ['Wildfire', 72, 200], DR: ['Drought', 336, 0] };   /* name, hours a signal stays after its last date, how near a place it counts */
function wxGdacsUrl(nowMs) { const d = function (ms) { return new Date(ms).toISOString().slice(0, 10); }; return WX_GDACS + '?eventlist=EQ;TC;FL;VO;DR;WF&fromdate=' + d(nowMs - 30 * 86400000) + '&todate=' + d(nowMs + 86400000) + '&alertlevel=red;orange'; }
function wxUtc(s) { const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(String(s)) ? s : s + 'Z'); return t === t ? t : null; }       /* GDACS writes its times in UTC without saying so */
/* GDACS: the orange and red events whose last date is recent enough for their kind; each with its place, level, words and its page at GDACS */
function wxGdacsRead(j, nowMs) {
  const out = []; if (!j || !Array.isArray(j.features)) return out;
  j.features.forEach(function (f) {
    const p = f && f.properties, g = f && f.geometry; if (!p || !g || g.type !== 'Point' || !Array.isArray(g.coordinates)) return;
    const K = WX_KIND[p.eventtype], lv = String(p.alertlevel || '').toLowerCase(), lon = +g.coordinates[0], lat = +g.coordinates[1], t0 = wxUtc(p.fromdate), t1 = wxUtc(p.todate) || t0;
    if (!K || (lv !== 'orange' && lv !== 'red') || !(lon === lon) || !(lat === lat) || Math.abs(lat) > 90 || t0 == null) return;
    if (nowMs - t1 > K[1] * 3600000 || t0 - nowMs > 86400000) return;
    const sv = p.severitydata && typeof p.severitydata.severitytext === 'string' ? p.severitydata.severitytext : '', page = p.url && typeof p.url.report === 'string' && /^https:\/\/www\.gdacs\.org\//.test(p.url.report) ? p.url.report : 'https://www.gdacs.org/';
    out.push({ id: 'gdacs-' + p.eventtype + '-' + p.eventid, src: 'GDACS', kind: p.eventtype, what: K[0], level: lv, title: String(p.name || K[0]).slice(0, 140), detail: sv.slice(0, 160), where: String(p.country || '').slice(0, 120), lon: lon, lat: lat, t0: t0, t1: t1, near: K[2], url: page });
  });
  return out;
}
/* USGS: earthquakes of magnitude 6 and more in the last three days. The level is the one USGS gives for the likely harm (PAGER), when it gives one */
function wxQuakeRead(j, nowMs, minMag, hours) {
  const out = []; if (!j || !Array.isArray(j.features)) return out;
  j.features.forEach(function (f) {
    const p = f && f.properties, g = f && f.geometry; if (!p || !g || !Array.isArray(g.coordinates)) return;
    const m = +p.mag, t = +p.time, lon = +g.coordinates[0], lat = +g.coordinates[1], dep = +g.coordinates[2];
    if (!(m >= (minMag || 6)) || !(t === t) || nowMs - t > (hours || 72) * 3600000 || t - nowMs > 3600000 || !(lon === lon) || !(lat === lat) || p.type && p.type !== 'earthquake') return;
    const lv = p.alert === 'red' || p.alert === 'orange' ? p.alert : 'note', page = typeof p.url === 'string' && /^https:\/\/earthquake\.usgs\.gov\//.test(p.url) ? p.url : 'https://earthquake.usgs.gov/';
    out.push({ id: 'usgs-' + (f.id || t), src: 'USGS', kind: 'EQ', what: 'Earthquake', level: lv, title: 'M ' + m.toFixed(1) + ', ' + String(p.place || '').slice(0, 100), detail: (dep === dep ? 'Depth ' + Math.round(dep) + ' km. ' : '') + (p.tsunami ? 'A tsunami message was issued for this earthquake.' : ''), where: '', lon: lon, lat: lat, t0: t, t1: t, near: m >= 7 ? 500 : 300, url: page, mag: m, tsunami: !!p.tsunami });
  });
  return out;
}
/* the National Weather Service's warnings in force at a point of the United States: the severe and the extreme ones */
function wxNwsPoint(lon, lat) { const la = Math.max(-90, Math.min(90, lat)).toFixed(2); let lo = +(((lon + 540) % 360 + 360) % 360 - 180).toFixed(2); if (lo >= 180) lo -= 360; return { lon: lo, lat: +la, key: la + ',' + lo.toFixed(2) }; }
function wxNwsUrl(p) { return WX_NWS + '?status=actual&message_type=alert,update&point=' + p.lat.toFixed(2) + ',' + p.lon.toFixed(2); }
function wxUntil(s) { const t = Date.parse(s || ''); return t === t ? t : null; }       /* when the event itself ends, if the service says: not when its message runs out */
function wxNwsRead(j, nowMs, p) {
  const out = []; if (!j || !Array.isArray(j.features)) return out;
  j.features.forEach(function (f) {
    const q = f && f.properties; if (!q || (q.severity !== 'Extreme' && q.severity !== 'Severe') || q.status !== 'Actual') return;
    const t1 = Date.parse(q.ends || q.expires), t0 = Date.parse(q.onset || q.effective || q.sent); if (t1 === t1 && t1 < nowMs) return;
    out.push({ id: 'nws-' + (q.id || f.id), src: 'NWS', kind: 'WX', what: String(q.event || 'Weather warning').slice(0, 60), level: q.severity === 'Extreme' ? 'red' : 'orange', rated: q.severity === 'Extreme' ? 'extreme' : 'severe', title: String(q.headline || q.event || '').slice(0, 200), detail: String(q.areaDesc || '').slice(0, 120), where: '', lon: p.lon, lat: p.lat, t0: t0 === t0 ? t0 : nowMs, t1: t1 === t1 ? t1 : null, until: wxUntil(q.ends), near: 0,
      url: 'https://forecast.weather.gov/MapClick.php?lat=' + p.lat.toFixed(2) + '&lon=' + p.lon.toFixed(2), here: true });           /* the service's own page for the point: the full text of the warning is there */
  });
  return out;
}
/* one list from several: an earthquake that two services report is kept once, with the level of the one that rates the harm */
function wxMerge(lists) {
  const all = [].concat.apply([], lists), out = [];
  all.forEach(function (a) {
    const twin = a.kind === 'EQ' ? out.filter(function (b) { return b.kind === 'EQ' && b.src !== a.src && Math.abs(b.t0 - a.t0) < 120000 && wxKm(a.lon, a.lat, b.lon, b.lat) < 120; })[0] : null;
    if (!twin) { out.push(a); return; }
    const rank = { red: 3, orange: 2, note: 1 }; if (rank[a.level] > rank[twin.level]) twin.level = a.level;
    if (a.src === 'USGS') { twin.title = a.title; twin.mag = a.mag; twin.tsunami = a.tsunami; if (a.detail) twin.detail = a.detail; twin.also = twin.url; twin.url = a.url; twin.src = 'USGS'; twin.with = 'GDACS'; } else { twin.with = a.src; twin.also = a.url; }
  });
  out.sort(function (a, b) { const r = { red: 0, orange: 1, note: 2 }; return r[a.level] - r[b.level] || b.t1 - a.t1; });
  return out;
}
/* the signals that count for a place: those within the reach of their kind */
function wxNear(alerts, lon, lat) { return (alerts || []).filter(function (a) { return a.here || (a.near > 0 && wxKm(a.lon, a.lat, lon, lat) <= a.near); }); }
function wxAgo(ms, nowMs) { const m = Math.max(0, Math.round((nowMs - ms) / 60000)); return m < 60 ? m + ' min ago' : m < 48 * 60 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; }

/* ---- the name of a place: the largest town close by, or the nearest one within reach ---- */
function wxTown(towns, lon, lat) {
  if (!Array.isArray(towns)) return null; let near = null, nd = 1e9;
  for (let i = 0; i < towns.length; i++) { const t = towns[i]; if (Math.abs(t[2] - lat) > 0.8) continue; const km = wxKm(lon, lat, t[3], t[2]); if (km <= 12) return { name: t[0], cc: t[1], km: km, at: true }; if (km < nd) { nd = km; near = t; } }
  return near && nd <= 70 ? { name: near[0], cc: near[1], km: nd, at: false } : null;
}
function wxCoords(lon, lat) { return Math.abs(lat).toFixed(1) + '°' + (lat < 0 ? 'S' : 'N') + ' ' + Math.abs(lon).toFixed(1) + '°' + (lon < 0 ? 'W' : 'E'); }

/* ---- the part on the page ----
   o: { box, markers, globe, base, nameOf(lon, lat), busy(), onWind(w), onPicture(p, why), lookup, met, quiet, now }
   box is where the line with the place, its hour and its weather goes; markers is the layer the globe's other markers live in;
   lookup stands in for the time-zone table in trials; met is another address for the weather of a point (a relay of the site's own). */
const WX_CSS = '#wx{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:6;max-width:calc(100% - 20px);pointer-events:auto;font:12.5px/1.35 var(--f-sans);color:var(--text)}' +
  '#wx[hidden]{display:none}' +
  '#wx-pill{display:flex;align-items:center;gap:9px;max-width:100%;border:1px solid var(--rule);background:rgba(6,10,16,.86);color:inherit;border-radius:999px;padding:5px 13px 5px 9px;font:inherit;cursor:pointer;white-space:nowrap;box-shadow:0 4px 18px rgba(0,0,0,.4);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}' +
  '#wx-pill:hover{border-color:rgba(111,211,255,.5)} #wx-pill:focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
  '#wx-pill svg{flex:none;width:20px;height:20px;color:#cfe6ff} #wx-pill .w-pl{font-weight:600;overflow:hidden;text-overflow:ellipsis;max-width:16ch}' +
  '#wx-pill .w-tm{font-family:var(--f-mono);color:#cdd9e6} #wx-pill .w-tm small{color:var(--muted);font-size:11px;margin-left:5px} #wx-pill .w-tp{font:600 14px var(--f-mono)}' +
  '#wx-pill .w-wd{display:inline-flex;align-items:center;gap:4px;color:#cdd9e6} #wx-pill .w-wd svg{width:13px;height:13px;color:#9edbff} #wx-pill .w-sk{color:var(--muted)} #wx-pill .w-sk.wet{color:#9edbff}' +
  '#btn-wx svg{display:block} #btn-wx[aria-pressed="true"]{color:#fff;border-color:rgba(111,211,255,.6);background:rgba(28,52,72,.85)}' +
  '#wx-pill .w-sep{width:1px;align-self:stretch;background:var(--rule);margin:1px 0} #wx-pill .w-wait{color:var(--muted)}' +
  '#wx-pill .w-al{display:inline-flex;align-items:center;gap:4px;font:600 11px var(--f-cond);letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:2px 8px 2px 6px;background:rgba(241,138,89,.18);color:#ffb38f;border:1px solid rgba(241,138,89,.55)}' +
  '#wx-pill .w-al.red{background:rgba(220,60,61,.22);color:#ff9c9c;border-color:rgba(220,60,61,.7)} #wx-pill .w-al svg{width:12px;height:12px;color:inherit}' +
  '#wx-more{margin:6px auto 0;width:min(336px,100%);max-height:calc(100vh - 190px);overflow-y:auto;overscroll-behavior:contain;background:rgba(6,10,16,.93);border:1px solid var(--rule);border-radius:12px;padding:10px 12px 9px;box-shadow:0 8px 28px rgba(0,0,0,.5);white-space:normal}' +
  '#wx-more[hidden]{display:none} #wx-more h4{margin:0 0 2px;font:600 15px var(--f-sans)} #wx-more .big{font:500 26px/1.1 var(--f-mono)} #wx-more .big small{font:12.5px var(--f-sans);color:var(--muted);margin-left:8px}' +
  '#wx-more dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:8px 0 6px} #wx-more dt{color:var(--muted)} #wx-more dd{margin:0;font-family:var(--f-mono);font-size:12px}' +
  '#wx-more .src,#wx-more .fine{color:var(--muted);font-size:11px;margin:5px 0 0} #wx-more a,#wx-pop a{color:#bfe3ff;text-underline-offset:2px}' +
  '#wx-more .un{display:flex;gap:6px;margin-top:8px} #wx-more .un button{border:1px solid var(--rule);background:rgba(20,28,39,.9);color:var(--muted);border-radius:999px;padding:2px 10px;font:11.5px var(--f-sans);cursor:pointer} #wx-more .un button[aria-pressed="true"]{color:var(--text);border-color:rgba(111,211,255,.55)}' +
  '#wx-more ul{list-style:none;margin:8px 0 0;padding:7px 0 0;border-top:1px solid var(--rule)} #wx-more li{margin:0 0 6px;padding-left:9px;border-left:3px solid var(--serious)} #wx-more li.red{border-left-color:var(--crit)} #wx-more li.note{border-left-color:#c9b27a} #wx-more li b{display:block;font-weight:600} #wx-more li small{color:var(--muted)}' +
  '.wxa{position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;margin:0;padding:3px 0;border:0;background:none;color:#ffd0b8;font:600 11px/1.15 var(--f-cond);letter-spacing:.05em;text-transform:uppercase;white-space:nowrap;will-change:transform;pointer-events:auto;cursor:pointer}' +
  '.wxa i{position:relative;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--serious);box-shadow:0 0 0 2px rgba(4,7,12,.7);flex:none}' +
  '.wxa i::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:2px solid var(--serious);animation:wxa 2.2s ease-out infinite}' +
  '.wxa.red{color:#ffb3b3} .wxa.red i{background:var(--crit)} .wxa.red i::after{border-color:var(--crit)} .wxa.note{color:#f0dfb4} .wxa.note i{background:#c9b27a} .wxa.note i::after{border-color:#c9b27a}' +
  '.wxa span{background:rgba(4,7,12,.72);border-radius:4px;padding:1px 5px} .wxa:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}' +
  '@keyframes wxa{0%{transform:scale(.6);opacity:.95}80%,100%{transform:scale(2.5);opacity:0}}' +
  '#wx-pop{position:absolute;z-index:8;width:min(292px,calc(100% - 16px));background:rgba(6,10,16,.95);border:1px solid var(--rule);border-radius:12px;padding:10px 12px;font:12.5px/1.4 var(--f-sans);color:var(--text);box-shadow:0 8px 28px rgba(0,0,0,.55);pointer-events:auto}' +
  '#wx-pop[hidden]{display:none} #wx-pop .k{font:600 10.5px var(--f-cond);letter-spacing:.09em;text-transform:uppercase;color:#ffb38f} #wx-pop.red .k{color:#ff9c9c} #wx-pop.note .k{color:#e6d3a0} #wx-pop b{display:block;font-size:14px;line-height:1.25;margin:1px 0 3px} #wx-pop p{margin:4px 0 0} #wx-pop .fine{color:var(--muted);font-size:11px}' +
  'body.arcade #wx,body.arcade #wx-pop{display:none!important}' +
  '@media (max-width:640px){.wxa span{display:none} .wxa i{width:14px;height:14px;margin-left:-7px} .wxa i::before{content:"";position:absolute;inset:-13px}}' +      /* a small screen: the mark without its word, with room for a finger around it */
  '@media (max-width:720px){#wx{top:58px} #wx-pill{gap:7px;padding:5px 10px 5px 8px} #wx-pill .w-sk:not(.wet),#wx-pill .w-tm small,#wx-pill .w-sep{display:none} #wx-pill .w-pl{max-width:11ch}}';
const WX_NS = 'http://www.w3.org/2000/svg';
function wxSvg(paths, fill) {
  const s = document.createElementNS(WX_NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.6'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  paths.forEach(function (d) { const p = document.createElementNS(WX_NS, 'path'); p.setAttribute('d', d); if (fill) { p.setAttribute('fill', 'currentColor'); p.setAttribute('stroke', 'none'); } s.appendChild(p); });
  return s;
}
/* a small drawing of the sky: sun or moon, cloud, and what falls from it */
function wxIcon(sky) {
  const SUN = ['M12 8.2a3.8 3.8 0 1 0 0 7.6a3.8 3.8 0 0 0 0-7.6z', 'M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M5.4 18.6l1.4-1.4M17.2 6.8l1.4-1.4'], MOON = ['M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z'];
  const CLOUD = 'M7 17.5h9.6a3.6 3.6 0 0 0 .5-7.2a5.2 5.2 0 0 0-10-1.3A4.3 4.3 0 0 0 7 17.5z', LOW = 'M6.6 14.4h9.9a3.4 3.4 0 0 0 .5-6.8a5 5 0 0 0-9.7-1.2a4 4 0 0 0-.7 8z';
  const SMALLSUN = ['M7.2 4.6a3 3 0 0 0-2.3 4.9', 'M7.2 1.4v1.2M2.6 6.2l.9.9M1.4 10.8h1.2M11.8 6.2l-.9.9'], SMALLMOON = ['M9.6 3.4a3.6 3.6 0 0 0-4.6 4.5a3.6 3.6 0 0 1 4.6-4.5z'];
  const k = sky || {};
  if (k.falls) {
    const d = [LOW]; if (k.thunder) d.push('M12.6 14.6l-2 3.2h2.6l-1.8 3.4');
    if (k.falls === 'snow') d.push(k.thunder ? 'M7.6 18.6v.01M16.6 18.6v.01' : 'M8 17.8v.01M12 19.6v.01M16 17.8v.01M10 21.4v.01M14 21.4v.01');
    else if (k.falls === 'sleet') d.push(k.thunder ? 'M8 17l-.9 2.4M16.6 18.6v.01' : 'M8.4 17l-.9 2.4M12 19.4v.01M15.6 17l-.9 2.4');
    else d.push(k.thunder ? 'M8 17l-.9 2.4M17 17l-.9 2.4' : k.heavy ? 'M7.6 17l-1.2 3.4M11 17l-1.2 3.4M14.4 17l-1.2 3.4M17.8 17l-1.2 3.4' : k.light ? 'M9.4 17l-.8 2.2M14.4 17l-.8 2.2' : 'M8.4 17l-1 2.8M12.2 17l-1 2.8M16 17l-1 2.8');
    return wxSvg(d);
  }
  if (k.sky === 'clear') return wxSvg(k.night ? MOON : SUN);
  if (k.sky === 'fair' || k.sky === 'partly') return wxSvg((k.night ? SMALLMOON : SMALLSUN).concat(['M8.6 19.4h8.2a3.1 3.1 0 0 0 .4-6.2a4.5 4.5 0 0 0-8.6-1.1a3.7 3.7 0 0 0 0 7.3z']));
  if (k.sky === 'fog') return wxSvg(['M4 9h16M6 13h12M4 17h16']);
  return wxSvg([CLOUD]);
}
function createWeather(o) {
  const G = o.globe, now = o.now || function () { return Date.now(); }, ALT = 2000, pr = { x: 0, y: 0, visible: false }, pn = { x: 0, y: 0, visible: false };
  const st = { key: null, p: null, name: null, named: false, since: 0, show: false, open: false, wx: null, state: 'off', zone: undefined, tzAsked: false, tick: 0, clockAt: 0, north: 0,
    cache: new Map(), metLog: [], metDown: 0, metLast: 0, asking: null, alerts: [], here: [], nwsKey: null, nwsWait: null, nwsSince: 0, nwsLast: 0, nwsLog: [], nwsAt: null, nws: [], own: null, alertAt: 0, alertFail: [], alertTimer: 0, pop: null,
    runs: {}, wind: null, pic: null, picWant: false, born: now(), tickAt: 0, unit: { t: 'C', w: 'ms' }, stopped: false, sig: '' };
  try { const us = /^en-US$/i.test(navigator.language || ''); if (us) st.unit = { t: 'F', w: 'mph' }; const sv = JSON.parse(localStorage.getItem('ccg.wx.units') || 'null'); if (sv && /^[CF]$/.test(sv.t) && /^(ms|kmh|mph)$/.test(sv.w)) st.unit = { t: sv.t, w: sv.w }; } catch (e) { /* the units stay as they are */ }
  let h12 = false; try { h12 = !!new Intl.DateTimeFormat(navigator.language || 'en-GB', { hour: 'numeric' }).resolvedOptions().hour12; } catch (e) { h12 = false; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(text, href) { const a = el('a', null, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; }
  if (!document.getElementById('wx-style')) { const s = el('style'); s.id = 'wx-style'; s.textContent = WX_CSS; document.head.appendChild(s); }
  const root = el('div'); root.id = 'wx'; root.hidden = true;
  const pill = el('button'); pill.id = 'wx-pill'; pill.type = 'button'; pill.setAttribute('aria-expanded', 'false'); pill.setAttribute('aria-controls', 'wx-more'); pill.setAttribute('aria-label', 'Weather and local time at the place in view');
  const more = el('div'); more.id = 'wx-more'; more.hidden = true; root.appendChild(pill); root.appendChild(more); o.box.appendChild(root);
  const pop = el('div'); pop.id = 'wx-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Signal of a disaster'); o.box.appendChild(pop);
  pill.addEventListener('click', function () { st.open = !st.open; pill.setAttribute('aria-expanded', String(st.open)); more.hidden = !st.open; if (st.open) { paintMore(); loadAlerts(false); } });
  document.addEventListener('pointerdown', function (e) { const t = e.target; if (!pop.hidden && !(t.closest && (t.closest('#wx-pop') || t.closest('.wxa')))) { pop.hidden = true; st.pop = null; } if (st.open && !(t.closest && t.closest('#wx'))) { st.open = false; more.hidden = true; pill.setAttribute('aria-expanded', 'false'); } }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!pop.hidden) { pop.hidden = true; st.pop = null; } if (st.open) { st.open = false; more.hidden = true; pill.setAttribute('aria-expanded', 'false'); } } });

  /* asking a service: a time limit, and never an answer that is not what was asked for */
  function get(url, kind, range, ms) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, ms || 15000), opt = { signal: ac ? ac.signal : undefined };
    if (range) opt.headers = { Range: 'bytes=' + range.from + '-' + (range.to == null ? '' : range.to) };
    return fetch(url, opt).then(function (r) { if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } const exp = Date.parse(r.headers.get('expires') || ''); return (kind === 'json' ? r.json() : kind === 'text' ? r.text() : r.arrayBuffer()).then(function (b) { return { body: b, expires: exp === exp ? exp : null }; }); })
      .then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
  }

  /* ---- the time-zone table, read when a place is first looked at ---- */
  function askTz() {
    if (st.tzAsked) return; st.tzAsked = true; if (o.lookup) return;
    const s = document.createElement('script'); s.src = (o.base || '') + 'data/tz.js'; s.async = true; s.onload = function () { st.zone = undefined; st.sig = ''; }; s.onerror = function () { /* without the table the clock shows UTC */ }; document.head.appendChild(s);
  }
  function lookup() { return o.lookup || (typeof window.tzlookup === 'function' ? window.tzlookup : null); }

  /* ---- the global model ---- */
  function loadRun(res, fields) {                           /* fields: [[name in NOAA's index, its level, the key here]]; the newest run that answers */
    const cands = wxRuns(now(), 3), tryOne = function (i) {
      if (i >= cands.length) return Promise.reject(new Error('no run answers'));
      const file = wxGfsFile(cands[i], res);
      return get(file + '.idx', 'text', null, 12000).then(function (ix) {
        return Promise.all(fields.map(function (f) { const r = gribRange(ix.body, f[0], f[1], 'inst'); if (!r) throw new Error('no ' + f[0]); return get(file, 'buf', r, 25000).then(function (b) { const g = wxGrid(gribRead(b.body)); if (!g) throw new Error('unreadable ' + f[0]); return g; }); }));
      }).then(function (gs) { const F = {}; fields.forEach(function (f, k) { F[f[2]] = gs[k]; }); return F; }, function () { return tryOne(i + 1); });
    };
    return tryOne(0);
  }
  function loadWind() {                                     /* the wind of the hour nearest to now, a value a degree: what the globe's streaks follow */
    if (st.runs.wind) return st.runs.wind;
    st.runs.wind = loadRun('1p00', [['UGRD', '10 m above ground', 'u'], ['VGRD', '10 m above ground', 'v']]).then(function (F) { const w = wxWindArrays(F.u, F.v); if (!w) throw new Error('no wind'); st.wind = w; if (o.onWind) o.onWind(w); return w; });
    st.runs.wind.catch(function () { setTimeout(function () { st.runs.wind = null; }, 120000); });
    return st.runs.wind;
  }
  function loadFields() {                                   /* temperature, wind, rain, snow and cloud at half a degree: the three live maps, and the weather of a place when MET Norway does not answer */
    if (st.runs.half) return st.runs.half;
    st.runs.half = loadRun('0p50', [['TMP', '2 m above ground', 't'], ['UGRD', '10 m above ground', 'u'], ['VGRD', '10 m above ground', 'v'], ['PRATE', 'surface', 'rate'], ['CSNOW', 'surface', 'snow'], ['TCDC', 'entire atmosphere', 'cloud']])
      .then(function (F) { st.fields = F; st.pic = wxPicture(F); if (o.onPicture && st.pic) o.onPicture(st.pic); st.sig = ''; return F; });
    st.runs.half.catch(function () { setTimeout(function () { st.runs.half = null; }, 120000); });
    return st.runs.half;
  }

  /* ---- the weather of the place in view ---- */
  function metAllowed(t) { st.metLog = st.metLog.filter(function (x) { return t - x < 600000; }); return t >= st.metDown && st.metLog.length < 24 && t - st.metLast >= 2000; }
  /* the visitor's own place, when the page has been given it (o.own, or own() below): within so many kilometres of it no service is asked
     about the point in view. The weather there is read from the global model's fields, which are fetched whole and looked up in the
     browser, so the place itself goes nowhere */
  function ownAt(lon, lat) { return !!(st.own && wxKm(st.own.lon, st.own.lat, lon, lat) <= st.own.km); }
  function ask(p) {
    const t = now(), c = st.cache.get(p.key);
    if (c && (c.until > t || c.pending)) return;
    if (st.asking) return;
    const mine = ownAt(p.lon, p.lat);
    const fall = function () { return loadFields().then(function (F) { const w = wxFromGrid(F, p.lon, p.lat, now()); if (!w.ok) throw new Error(w.why); if (mine) w.own = true; return { w: w, until: now() + 30 * 60000 }; }); };
    let job;
    if (mine) job = fall();
    else if (metAllowed(t)) {
      st.metLog.push(t); st.metLast = t;
      job = get(o.met ? o.met + '?lat=' + p.lat.toFixed(2) + '&lon=' + p.lon.toFixed(2) : wxMetUrl(p), 'json', null, 12000).then(function (r) { const w = wxMetRead(r.body, now()); if (!w.ok) throw new Error(w.why); return { w: w, until: Math.max(now() + 10 * 60000, Math.min(r.expires || 0, now() + 60 * 60000)) }; })
        .catch(function (e) {      /* refused, out of reach, or (the site's relay) not there or resting: the global model for ten minutes. A point the service has nothing for falls back alone */
          const q = e && e.status; if (!q || q === 429 || q === 403 || (o.met ? q === 404 || q === 500 || q >= 503 : q >= 500)) st.metDown = now() + 10 * 60000; return fall(); });
    } else if (t < st.metDown || st.metLog.length >= 24) job = fall(); else return;      /* too soon after the last request: the next look asks */
    st.cache.set(p.key, { pending: true, until: 0, w: c ? c.w : null }); st.asking = p.key;
    job.then(function (v) { if (!mine && ownAt(p.lon, p.lat)) st.cache.delete(p.key); else st.cache.set(p.key, { pending: false, until: v.until, w: v.w }); },      /* an answer about what has become the visitor's own place meanwhile is dropped */
      function () { st.cache.set(p.key, { pending: false, until: now() + 3 * 60000, w: null, failed: true }); })
      .then(function () { st.asking = null; st.sig = ''; if (st.cache.size > 60) st.cache.delete(st.cache.keys().next().value); paint(); });
  }

  /* ---- signals of disaster ---- */
  function loadAlerts(force) {
    const t = now(); if (!force && t - st.alertAt < 15 * 60000) return; st.alertAt = t; const fail = [];
    const part = function (name, p) { return p.catch(function () { fail.push(name); return null; }); };
    Promise.all([part('GDACS', get(wxGdacsUrl(t), 'json', null, 20000).then(function (r) { return wxGdacsRead(r.body, now()); })),
      part('USGS', Promise.all([get(WX_USGS + 'significant_week.geojson', 'json', null, 15000), get(WX_USGS + '4.5_day.geojson', 'json', null, 15000)]).then(function (rs) { const seen = {}, out = []; rs.forEach(function (r) { wxQuakeRead(r.body, now(), 6, 72).forEach(function (a) { if (!seen[a.id]) { seen[a.id] = 1; out.push(a); } }); }); return out; }))])
      .then(function (ls) { st.alertFail = fail; if (ls[0] || ls[1]) { st.alerts = wxMerge([ls[1] || st.alerts.filter(function (a) { return a.src === 'USGS'; }), ls[0] || st.alerts.filter(function (a) { return a.src === 'GDACS'; })]); markAlerts(); } st.sig = ''; });
  }
  const US_ZONE = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Yakutat|Metlakatla|Adak|Menominee|Indiana\/|Kentucky\/|North_Dakota\/|Puerto_Rico)|Pacific\/(Honolulu|Guam|Pago_Pago))/;
  /* the United States only: the warnings in force at the very point in view. A warning can cover a few kilometres, so the point asked is the one in view to a
     hundredth of a degree and not the coarser point of the weather; it is asked once the view has rested there, never more often than every two and a half
     seconds, and a list is dropped as soon as the view is five kilometres from the point it was given for */
  function askNws(lon, lat) {
    if (!st.zone || !US_ZONE.test(st.zone) || ownAt(lon, lat)) { if (st.nws.length) { st.nws = []; st.sig = ''; } st.nwsKey = st.nwsWait = null; return; }
    const q = wxNwsPoint(lon, lat), t = now();
    if (st.nws.length && st.nwsAt && wxKm(st.nwsAt.lon, st.nwsAt.lat, q.lon, q.lat) > 5) { st.nws = []; st.sig = ''; }
    if (q.key === st.nwsKey) return;
    if (q.key !== st.nwsWait) { st.nwsWait = q.key; st.nwsSince = t; return; }
    st.nwsLog = st.nwsLog.filter(function (x) { return t - x < 600000; });
    if (t - st.nwsSince < 700 || t - st.nwsLast < 2500 || st.nwsLog.length >= 40) return;
    st.nwsKey = q.key; st.nwsLast = t; st.nwsLog.push(t);
    get(wxNwsUrl(q), 'json', null, 12000).then(function (r) { if (st.nwsKey === q.key) { st.nws = wxNwsRead(r.body, now(), q); st.nwsAt = q; st.sig = ''; } },
      function () { if (st.nwsKey === q.key && st.nws.length) { st.nws = []; st.sig = ''; } /* no answer: no warning is shown, and none is made up */ });
  }
  const marks = new Map();
  function markAlerts() {
    const keep = {}; st.alerts.forEach(function (a) {
      keep[a.id] = 1; if (marks.has(a.id)) { marks.get(a.id).a = a; return; }
      const b = el('button', 'wxa ' + a.level); b.type = 'button'; b.appendChild(el('i')); b.appendChild(el('span', null, a.kind === 'EQ' && a.mag ? 'M ' + a.mag.toFixed(1) : a.what)); b.setAttribute('aria-label', a.what + ': ' + a.title);
      b.addEventListener('click', function (e) { e.stopPropagation(); showPop(marks.get(a.id).a, b); }); o.markers.appendChild(b); marks.set(a.id, { a: a, el: b });
    });
    marks.forEach(function (m, id) { if (!keep[id]) { m.el.remove(); marks.delete(id); } });
  }
  function alertBody(a, into) {
    /* the level is given in the service's own terms: GDACS and the USGS speak of orange and red alerts, the National Weather Service rates a warning severe or extreme */
    into.appendChild(el('div', 'k', a.what + ' · ' + (a.src === 'NWS' ? 'rated ' + (a.rated || 'severe') : a.level === 'red' ? 'red alert' : a.level === 'orange' ? 'orange alert' : 'strong earthquake')));
    into.appendChild(el('b', null, a.title)); if (a.detail) into.appendChild(el('p', null, a.detail));
    const z = wxZone(a.lat, a.lon, lookup()), c = wxClock(a.t0, z, h12), p = el('p', 'fine');
    if (a.src === 'NWS') { const u = a.until ? wxClock(a.until, z, h12) : null; p.append((a.t0 > now() ? 'Begins ' : 'In force since ') + c.day + ' ' + c.date + ', ' + c.time + (u ? ' · until ' + u.day + ' ' + u.date + ', ' + u.time : '') + ' ' + c.off); }
    else p.append((a.kind === 'DR' || a.kind === 'FL' || a.kind === 'TC' ? 'Since ' : '') + c.day + ' ' + c.date + ', ' + c.time + ' ' + c.off + (a.t1 && a.kind !== 'EQ' && a.src === 'GDACS' ? ' · last update ' + wxAgo(a.t1, now()) : a.kind === 'EQ' ? ' · ' + wxAgo(a.t0, now()) : ''));
    into.appendChild(p);
    const s = el('p', 'fine'); s.append('Source: ', link(a.src === 'USGS' ? 'U.S. Geological Survey' : a.src === 'NWS' ? 'U.S. National Weather Service' : 'GDACS (United Nations and European Commission)', a.url)); if (a.with && a.also) s.append(' and ', link(a.with, a.also)); else if (a.with) s.append(' and ' + a.with); s.append(a.src === 'NWS' ? '. This repeats the heading of an official warning: its full text and its area are at the service. Follow your local authorities.' : '. An automatic notice, not a warning for the public: follow your national authorities.'); into.appendChild(s);
  }
  function showPop(a, at) {
    askTz(); pop.textContent = ''; pop.className = a.level; alertBody(a, pop); pop.hidden = false; st.pop = a.id;
    const br = o.box.getBoundingClientRect(), r = at.getBoundingClientRect(), w = pop.offsetWidth, hh = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(br.width - w - 8, r.left - br.left + 14)) + 'px'; pop.style.top = Math.max(8, Math.min(br.height - hh - 8, r.top - br.top + 22)) + 'px';
  }

  /* ---- drawing ---- */
  function arrow(deg) { const s = wxSvg(['M12 3l5.2 16.2L12 15.6l-5.2 3.6z'], true); s.style.transform = 'rotate(' + deg.toFixed(0) + 'deg)'; return s; }
  function warnIcon() { return wxSvg(['M12 4.2l8.6 15H3.4z', 'M12 10v4.4M12 17v.01']); }
  function hereAlerts() { return st.p ? wxNear(st.alerts, st.p.lon, st.p.lat).concat(st.nws) : []; }
  function paint() {
    const t = now(), c = st.p ? st.cache.get(st.p.key) : null, w = c && c.w, clock = wxClock(t, st.zone || null, h12), al = hereAlerts();
    const sig = [st.show, st.name, clock.time, clock.off, w ? w.src + w.t + Math.round(w.tempC * 10) : c && c.failed ? 'x' : '?', st.unit.t, st.unit.w, al.map(function (a) { return a.id; }).join(), Math.round(st.north / 4), st.open].join('|');
    if (sig === st.sig) return; st.sig = sig; root.hidden = !st.show; if (!st.show) return;
    pill.textContent = ''; pill.appendChild(wxIcon(w ? w.sky : { sky: null })); pill.appendChild(el('span', 'w-pl', st.name || wxCoords(st.p.lon, st.p.lat)));
    const tm = el('span', 'w-tm', clock.day + ' ' + clock.time); tm.appendChild(el('small', null, clock.off)); pill.appendChild(tm);
    if (w) {
      pill.appendChild(el('span', 'w-sep')); pill.appendChild(el('span', 'w-tp', wxTemp(w.tempC, st.unit.t)));
      if (w.windMs != null) { const wd = el('span', 'w-wd'); if (w.windFrom != null && w.windMs >= 0.3) wd.appendChild(arrow(w.windFrom + 180 + st.north)); wd.append(wxSpeed(w.windMs, st.unit.w)); pill.appendChild(wd); }
      const wet = w.rainMm != null && w.rainMm >= 0.05; pill.appendChild(el('span', 'w-sk' + (wet ? ' wet' : ''), wet ? (w.sky.falls || 'rain') + ' ' + wxAmount(w.rainMm, st.unit.t === 'F' ? 'in' : 'mm') : w.sky.words || ''));
    } else pill.appendChild(el('span', 'w-wait', c && c.failed ? 'weather not available' : 'reading the weather'));
    if (al.length) { const top = al[0], tag = el('span', 'w-al' + (top.level === 'red' ? ' red' : '')); tag.appendChild(warnIcon()); tag.append(top.what + (al.length > 1 ? ' +' + (al.length - 1) : '')); pill.appendChild(tag); }
    if (st.open) paintMore();
  }
  function paintMore() {
    const t = now(), c = st.p ? st.cache.get(st.p.key) : null, w = c && c.w, clock = wxClock(t, st.zone || null, h12), al = hereAlerts(); more.textContent = '';
    more.appendChild(el('h4', null, st.name || (st.p ? wxCoords(st.p.lon, st.p.lat) : '')));
    if (w) {
      const big = el('div', 'big', wxTemp(w.tempC, st.unit.t)); big.appendChild(el('small', null, w.sky.words)); more.appendChild(big);
      const dl = el('dl'), row = function (k, v) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); };
      if (w.windMs != null) row('Wind', (w.windFrom != null && w.windMs >= 0.3 ? 'from ' + wxCompass(w.windFrom) + ', ' : '') + wxSpeed(w.windMs, st.unit.w));
      if (w.rainMm != null) row(w.sky.falls === 'snow' ? 'Snow' : 'Rain', w.rainMm < 0.05 ? 'none' : wxAmount(w.rainMm, st.unit.t === 'F' ? 'in' : 'mm').replace('/h', '') + (w.src === 'met' ? ' in the hour ahead' : ' an hour') + (w.sky.falls === 'snow' ? ', as water' : ''));
      if (w.cloud != null) row('Cloud', Math.round(w.cloud) + '%'); if (w.rh != null) row('Humidity', Math.round(w.rh) + '%'); if (w.hPa != null) row('Pressure', Math.round(w.hPa) + ' hPa');
      row('Local time', clock.day + ' ' + clock.date + ', ' + clock.time + ' · ' + clock.off); more.appendChild(dl);
      const hour = wxClock(w.t, st.zone || null, h12), s = el('p', 'src');
      if (w.src === 'met') s.append('The model’s value for ' + hour.time + ' at this point, from ', link('MET Norway', 'https://www.met.no/en'), ' (', link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ').');
      else if (w.own) s.append('This is your own place, so the page asks no weather service about it: the value for ' + hour.time + ' is looked up in your browser in the global model ', link('NOAA GFS', 'https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast'), ', on a grid of about ' + Math.round((w.grid || 0.5) * 111) + ' km. Rough in mountains and on coasts.');
      else s.append('The global model’s value for ' + hour.time + ' on a grid of about ' + Math.round((w.grid || 0.5) * 111) + ' km, from ', link('NOAA GFS', 'https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast'), '. Rough in mountains and on coasts.');
      more.appendChild(s);
    } else {
      const dl = el('dl'); dl.appendChild(el('dt', null, 'Local time')); dl.appendChild(el('dd', null, clock.day + ' ' + clock.date + ', ' + clock.time + ' · ' + clock.off)); more.appendChild(dl);
      more.appendChild(el('p', 'src', c && c.failed ? 'The weather services did not answer for this place. Nothing is shown rather than an old figure.' : 'Reading the weather for this place.'));
    }
    if (al.length) { const ul = el('ul'); al.forEach(function (a) { const li = el('li', a.level); alertBody(a, li); ul.appendChild(li); }); more.appendChild(ul); }
    if (st.alertFail.length) more.appendChild(el('p', 'fine', 'Signals of disaster: ' + st.alertFail.join(' and ') + ' did not answer just now, so the map may be missing some.'));
    const un = el('div', 'un'), ub = function (label, on, set) { const b = el('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', function (e) { e.stopPropagation(); set(); try { localStorage.setItem('ccg.wx.units', JSON.stringify(st.unit)); } catch (x) { /* kept for this visit only */ } st.sig = ''; paint(); }); un.appendChild(b); };
    ub('°C', st.unit.t === 'C', function () { st.unit.t = 'C'; }); ub('°F', st.unit.t === 'F', function () { st.unit.t = 'F'; }); ub('m/s', st.unit.w === 'ms', function () { st.unit.w = 'ms'; }); ub('km/h', st.unit.w === 'kmh', function () { st.unit.w = 'kmh'; }); ub('mph', st.unit.w === 'mph', function () { st.unit.w = 'mph'; }); more.appendChild(un);
    more.appendChild(el('p', 'fine', 'Figures of a weather model for this hour, not a measurement, a forecast or a warning. For decisions, use your national weather service.'));
  }
  function placeMarks() {
    marks.forEach(function (m) {
      G.project(m.a.lon, m.a.lat, pr);
      if (!pr.visible) { if (m.on !== false) { m.el.style.display = 'none'; m.on = false; } if (st.pop === m.a.id) { pop.hidden = true; st.pop = null; } return; }
      if (m.on !== true) { m.el.style.display = ''; m.on = true; } m.el.style.transform = 'translate(' + pr.x.toFixed(1) + 'px,' + (pr.y - 9).toFixed(1) + 'px)';
    });
  }

  const api = {
    /* every frame: the markers follow the globe; a few times a second, the place in view is read and the line kept true */
    frame: function () {
      if (st.stopped) return; placeMarks(); const t = now(); if (t - st.tickAt < 180) return; st.tickAt = t; st.tick++;
      const v = G.view, alt = G.altitudeKm(), busy = !!(o.busy && o.busy()) || !!v.fly;
      if (!st.alertTimer && t - st.born > 2500) { st.alertTimer = 1; loadAlerts(true); loadWind().catch(function () { /* the streaks keep the sample they had */ }); }
      if (st.alertTimer && t - st.alertAt > 15 * 60000 && !document.hidden) loadAlerts(false);
      if (st.picWant && !st.pic) loadFields().catch(function () { /* the map stays as it was */ });
      if (st.tick % 300 === 0 && !document.hidden) {         /* about once a minute: fields more than two hours from now are read again */
        if (st.wind && Math.abs(t - st.wind.valid) > 2.2 * 3600000) { st.runs.wind = null; loadWind().catch(function () { /* the streaks keep what they had */ }); }
        if (st.pic && Math.abs(t - st.pic.valid) > 2.2 * 3600000) { st.runs.half = null; if (st.picWant) loadFields().catch(function () { /* the map stays as it was */ }); }
      }
      const show = !busy && alt <= ALT; if (show !== st.show) { st.show = show; st.sig = ''; if (!show) { st.open = false; more.hidden = true; pill.setAttribute('aria-expanded', 'false'); } }
      if (!show) { paint(); return; }
      const p = wxPoint(v.lon, v.lat);
      if (p.key !== st.key) { st.key = p.key; st.p = p; st.since = t; st.name = null; st.named = false; st.zone = undefined; st.sig = ''; askTz(); }
      if (st.zone === undefined) { const lk = lookup(); if (lk) st.zone = wxZone(p.lat, p.lon, lk); }
      if (!st.named && o.nameOf) { const n = o.nameOf(p.lon, p.lat); if (n !== undefined) { st.name = n; st.named = true; st.sig = ''; } }
      if (t - st.since >= 700) ask(p);
      if (st.zone) askNws(v.lon, v.lat);
      G.project(p.lon, p.lat, pr); G.project(p.lon, Math.min(89.9, p.lat + 0.02), pn); if (pr.visible && pn.visible) st.north = Math.atan2(pn.x - pr.x, -(pn.y - pr.y)) / WX_D;
      paint();
    },
    /* the visitor's own place ({ lon, lat, km }), or null: see ownAt above. What the services said before about points inside it is put away */
    own: function (p) {
      st.own = p && isFinite(p.lon) && isFinite(p.lat) ? { lon: +p.lon, lat: +p.lat, km: p.km > 0 ? +p.km : 15 } : null;
      if (st.own) { Array.from(st.cache.keys()).forEach(function (k) { const q = k.split(','); if (ownAt(+q[1], +q[0])) st.cache.delete(k); }); if (st.nwsAt && ownAt(st.nwsAt.lon, st.nwsAt.lat)) st.nws = []; }
      st.nwsKey = st.nwsWait = null; st.sig = ''; return st.own;
    },
    /* the weather at the visitor's own place, looked up in the fields of the global model, which are fetched whole, so the place itself goes
       nowhere: a promise of { w, unit, clock, hour }, or of null when the fields cannot be read or hold nothing there. The clock is the one
       of the time zone at the place, or the device's own when the table of zones is not there */
    ownWeather: function () {
      const p = st.own; if (!p) return Promise.resolve(null); askTz();
      return loadFields().then(function (F) {
        const w = wxFromGrid(F, p.lon, p.lat, now()); if (!w.ok) return null; w.own = true;
        let z = wxZone(p.lat, p.lon, lookup()); if (!z) { try { const d = new Intl.DateTimeFormat().resolvedOptions().timeZone; z = d && wxZoneOk(d) ? d : null; } catch (e) { z = null; } }
        return { w: w, unit: st.unit, clock: wxClock(now(), z, h12), hour: wxClock(w.t, z, h12) };
      }, function () { return null; });
    },
    wantPicture: function (on) { st.picWant = !!on; if (on) loadFields().catch(function () { /* the map stays as it was */ }); return st.pic; },
    picture: function () { return st.pic; }, wind: function () { return st.wind; }, alerts: function () { return st.alerts.slice(); },
    refresh: function () { loadAlerts(true); }, stop: function () { st.stopped = true; root.hidden = true; marks.forEach(function (m) { m.el.remove(); }); marks.clear(); },
    state: function () { const c = st.p ? st.cache.get(st.p.key) : null; return { show: st.show, key: st.key, name: st.name, zone: st.zone, wx: c ? c.w : null, failed: !!(c && c.failed), pending: !!(c && c.pending), alerts: st.alerts.length, here: hereAlerts().length, alertFail: st.alertFail.slice(), wind: st.wind ? st.wind.valid : null, picture: st.pic ? st.pic.valid : null, metAsked: st.metLog.length, text: pill.textContent }; }
  };
  return api;
}
