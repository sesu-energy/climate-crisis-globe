/* Checks for the weather now, the local time and signals of disaster (src/grib.js, src/wx.js): node tests/test_weather.js
   The GRIB cases in weather_grib.json were written by ecCodes, the reference library for the format, with the values it reads back from each. */
const fs = require('fs'), vm = require('vm');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const src = function (f) { return fs.readFileSync(__dirname + '/../src/' + f, 'utf8'); };
const ctx = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Uint32Array: Uint32Array, Float32Array: Float32Array, Float64Array: Float64Array, DataView: DataView, Map: Map, Date: Date, Intl: Intl, JSON: JSON, RegExp: RegExp });
const W = vm.runInContext(src('grib.js') + '\n' + src('wx.js') + '\n;({ gribRead, gribRange, gribBits, wxZone, wxClock, wxOffsetMin, wxOffsetText, wxCompass, wxTemp, wxSpeed, wxAmount, wxSky, wxSkyOf, wxSunUp, wxPoint, wxMetUrl, wxMetRead, wxRuns, wxGfsFile, wxGrid, wxSample, wxFromGrid, wxPicture, wxWindArrays, wxKm, wxGdacsUrl, wxGdacsRead, wxQuakeRead, wxNwsUrl, wxNwsPoint, wxNwsRead, wxMerge, wxNear, wxAgo, wxTown, wxCoords, WX_KIND })', ctx);
const tz = require(__dirname + '/../docs/data/tz.js'), H = 3600000, NOW = Date.UTC(2026, 11, 25, 1, 41, 0);

/* ---- GRIB2: every packing NOAA's files use, against the reference library ---- */
const G = JSON.parse(fs.readFileSync(__dirname + '/weather_grib.json', 'utf8')); let cases = 0, tmpl = {};
G.cases.forEach(function (c) {
  const r = W.gribRead(new Uint8Array(Buffer.from(c.grib, 'base64'))), want = new Float32Array(new Uint8Array(Buffer.from(c.values, 'base64')).buffer); cases++; tmpl[c.template] = 1;
  ok(r.ok && r.nx === c.nx && r.ny === c.ny && r.tmpl === c.template && r.values.length === want.length, c.name + ': read, with its grid and its packing' + (r.ok ? '' : ' (' + r.why + ')'));
  if (!r.ok) return; let worst = 0, mism = 0;
  for (let i = 0; i < want.length; i++) { const a = r.values[i], b = want[i]; if (b !== b) { if (a === a) mism++; continue; } if (!(a === a)) { mism++; continue; } worst = Math.max(worst, Math.abs(a - b) / Math.max(1, Math.abs(b))); }
  ok(mism === 0 && worst < 2e-6, c.name + ': every value as the reference reads it (worst ' + worst.toExponential(1) + ', ' + mism + ' missing in the wrong place)');
  ok(r.valid === Date.UTC(2026, 11, 25, 0) && r.fcstH === 6 && r.scan === 0 && r.la1 === 90 && r.lo1 === 0, c.name + ': the run, the hour ahead and the layout of the grid');
});
ok(cases >= 8 && tmpl[0] && tmpl[2] && tmpl[3], 'plain packing, grouped packing and packing of differences are all among the cases');
const one = new Uint8Array(Buffer.from(G.cases[4].grib, 'base64'));
ok(!W.gribRead(one.subarray(0, one.length - 40)).ok && !W.gribRead(new Uint8Array(64)).ok && !W.gribRead(new Uint8Array([71, 82, 73, 66, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 40].concat(new Array(24).fill(0)))).ok, 'a message cut short, an empty one and one of the first edition are refused');
const broken = new Uint8Array(one); for (let i = 16; i < broken.length - 4; i++) if (broken[i + 4] === 5 && broken[i] === 0 && broken[i + 9] === 0 && broken[i + 10] === 3) { broken[i + 10] = 40; break; }
ok(!W.gribRead(broken).ok && /template 40/.test(W.gribRead(broken).why), 'a packing the reader does not know (JPEG 2000) is refused and named');
const B = W.gribBits(new Uint8Array([0xb3, 0x55, 0xff, 0x00, 0x12, 0x34, 0x56, 0x78]), 0);
ok(B.get(1) === 1 && B.get(3) === 3 && B.get(4) === 3 && B.get(9) === 171 && B.get(0) === 0 && (B.align(), B.at() === 24) && B.get(32) === 0x123456, 'bits are read across bytes, and to the next whole byte');
const IDX = '1:0:d=2026122418:PRMSL:mean sea level:6 hour fcst:\n581:900:d=2026122418:TMP:2 m above ground:6 hour fcst:\n593:2000:d=2026122418:PRATE:surface:6 hour fcst:\n595:2600:d=2026122418:PRATE:surface:0-6 hour ave fcst:\n596:3100:d=2026122418:APCP:surface:0-6 hour acc fcst:\n';
ok(W.gribRange(IDX, 'TMP', '2 m above ground', 'inst').from === 900 && W.gribRange(IDX, 'TMP', '2 m above ground', 'inst').to === 1999 && W.gribRange(IDX, 'PRATE', 'surface', 'inst').to === 2599 && W.gribRange(IDX, 'PRATE', 'surface', 'ave').from === 2600 && W.gribRange(IDX, 'APCP', 'surface', 'acc').to === null && W.gribRange(IDX, 'GUST', 'surface', 'inst') === null, 'the byte range of a field from the index: the value of the hour, not the average; the last field runs to the end');

/* ---- local time ---- */
const at = function (la, lo, h12) { const z = W.wxZone(la, lo, tz), c = W.wxClock(NOW, z, h12); return [z, c.day, c.date, c.time, c.off].join(' '); };
ok(at(37.5665, 126.978) === 'Asia/Seoul Fri 25 Dec 10:41 UTC+9' && at(40.71, -74.0) === 'America/New_York Thu 24 Dec 20:41 UTC−5' && at(27.7, 85.32) === 'Asia/Kathmandu Fri 25 Dec 07:26 UTC+5:45', 'Seoul, New York and Kathmandu: the day, the hour and the distance from UTC');
ok(at(-34.93, 138.6) === 'Australia/Adelaide Fri 25 Dec 12:11 UTC+10:30' && at(-43.95, -176.55) === 'Pacific/Chatham Fri 25 Dec 15:26 UTC+13:45' && at(21.3, -157.86) === 'Pacific/Honolulu Thu 24 Dec 15:41 UTC−10', 'summer time in the south, a zone of three quarters of an hour, and a day behind');
ok(at(40.71, -74.0, true) === 'America/New_York Thu 24 Dec 8:41 pm UTC−5' && W.wxClock(Date.UTC(2026, 6, 1, 4, 5), 'America/New_York', false).time === '00:05' && W.wxClock(Date.UTC(2026, 6, 1, 4, 5), 'America/New_York', false).off === 'UTC−4', 'the twelve-hour clock where it is the custom; midnight is 00; summer time in July');
ok(W.wxZone(0, -140, tz) === 'Etc/GMT+9' && W.wxClock(NOW, 'Etc/GMT+9', false).off === 'UTC−9' && W.wxClock(NOW, null, false).off === 'UTC' && W.wxClock(NOW, null, false).time === '01:41', 'at sea, the zone of the ship; without a zone, UTC');
ok(W.wxZone(37.5, 127, null) === null && W.wxZone(37.5, 127, function () { throw new Error('x'); }) === null && W.wxZone(37.5, 127, function () { return 'Mars/Olympus'; }) === null && W.wxZone(50.45, 30.52, function () { return 'Europe/Kyiv'; }) !== null, 'no table, a table that fails or a name the browser does not know gives no zone; Kyiv is known by one of its names');
ok(W.wxOffsetText(0) === 'UTC' && W.wxOffsetText(-210) === 'UTC−3:30' && W.wxOffsetText(540) === 'UTC+9' && W.wxOffsetMin(NOW, 'Asia/Kolkata') === 330, 'the distance from UTC in words');
/* the capitals of the list of places all have a zone whose hour fits their longitude: within three hours of the sun's, as every zone of the world's capitals is but a few */
const CAP = [['Seoul', 37.57, 126.98, 9], ['Tokyo', 35.68, 139.69, 9], ['Beijing', 39.9, 116.4, 8], ['Delhi', 28.61, 77.21, 5.5], ['London', 51.51, -0.13, 0], ['Paris', 48.86, 2.35, 1], ['Madrid', 40.42, -3.7, 1], ['Moscow', 55.75, 37.62, 3], ['Cairo', 30.04, 31.24, 2], ['Nairobi', -1.29, 36.82, 3], ['Lagos', 6.52, 3.38, 1], ['Johannesburg', -26.2, 28.05, 2], ['Washington', 38.9, -77.04, -5], ['Mexico City', 19.43, -99.13, -6], ['Los Angeles', 34.05, -118.24, -8], ['Seattle', 47.61, -122.33, -8], ['Bogota', 4.71, -74.07, -5], ['Lima', -12.05, -77.04, -5], ['Santiago', -33.45, -70.67, -3], ['Buenos Aires', -34.6, -58.38, -3], ['Brasilia', -15.79, -47.88, -3], ['Sydney', -33.87, 151.21, 11], ['Wellington', -41.29, 174.78, 13], ['Jakarta', -6.2, 106.85, 7], ['Bangkok', 13.76, 100.5, 7], ['Singapore', 1.35, 103.82, 8], ['Manila', 14.6, 120.98, 8], ['Hanoi', 21.03, 105.85, 7], ['Tehran', 35.69, 51.39, 3.5], ['Riyadh', 24.71, 46.68, 3], ['Abu Dhabi', 24.45, 54.38, 4], ['Istanbul', 41.01, 28.98, 3], ['Berlin', 52.52, 13.4, 1], ['Rome', 41.9, 12.5, 1], ['Oslo', 59.91, 10.75, 1], ['Reykjavik', 64.15, -21.94, 0], ['Daejeon', 36.37, 127.36, 9], ['Funafuti', -8.52, 179.2, 12], ['Kabul', 34.53, 69.17, 4.5], ['Kathmandu', 27.7, 85.32, 5.75], ['Ulaanbaatar', 47.89, 106.91, 8], ['Tashkent', 41.3, 69.24, 5], ['Bishkek', 42.87, 74.59, 6], ['Honolulu', 21.31, -157.86, -10], ['Anchorage', 61.22, -149.9, -9], ['Ottawa', 45.42, -75.7, -5], ['Havana', 23.11, -82.37, -5], ['Dakar', 14.72, -17.47, 0], ['Addis Ababa', 9.03, 38.74, 3], ['Colombo', 6.93, 79.86, 5.5]];
let capBad = []; CAP.forEach(function (c) { const z = W.wxZone(c[1], c[2], tz); if (!z || W.wxOffsetMin(NOW, z) !== c[3] * 60) capBad.push(c[0] + ' ' + z + ' ' + (z ? W.wxOffsetMin(NOW, z) / 60 : '')); });
ok(capBad.length === 0, 'fifty cities of the world, each with the hour its country keeps in December: ' + capBad.join(', '));
ok(W.wxSunUp(NOW, 37.57, 126.98) && !W.wxSunUp(NOW, 40.71, -74) && !W.wxSunUp(NOW, 78.2, 15.6) && W.wxSunUp(NOW, -77.85, 166.67) && W.wxSunUp(Date.UTC(2026, 5, 21, 12), 51.5, 0) && !W.wxSunUp(Date.UTC(2026, 5, 21, 0), 51.5, 0), 'day in Seoul, night in New York, polar night on Svalbard and midnight sun at McMurdo, on 25 December; London at noon and at midnight in June');

/* ---- words and units ---- */
ok(W.wxTemp(-0.7, 'C') === '−1 °C' && W.wxTemp(-0.2, 'C') === '0 °C' && W.wxTemp(30, 'F') === '86 °F' && W.wxTemp(NaN, 'C') === '' && W.wxSpeed(5.46) === '5.5 m/s' && W.wxSpeed(12.4) === '12 m/s' && W.wxSpeed(5.5, 'kmh') === '20 km/h' && W.wxSpeed(5.5, 'mph') === '12 mph', 'temperatures and speeds as they are written');
ok(W.wxAmount(0.34) === '0.3 mm/h' && W.wxAmount(12.6) === '13 mm/h' && W.wxAmount(2.54, 'in') === '0.1 in/h' && W.wxCompass(299) === 'NW' && W.wxCompass(350) === 'N' && W.wxCompass(-45) === 'NW' && W.wxCompass(180) === 'S', 'amounts of rain and the eight winds');
const sk = function (c) { const s = W.wxSky(c); return s.words + '|' + s.falls + '|' + s.thunder + '|' + s.night + '|' + s.sky; };
ok(sk('clearsky_day') === 'clear sky|null|false|false|clear' && sk('lightrainshowers_night') === 'light rain showers|rain|false|true|cloud' && sk('heavysnowandthunder') === 'thunder, heavy snow|snow|true|false|cloud' && sk('lightssleetshowersandthunder_day') === 'thunder, light sleet showers|sleet|true|false|cloud' && sk('fog') === 'fog|null|false|false|fog' && sk('partlycloudy_polartwilight') === 'partly cloudy|null|false|false|partly' && sk('somethingnew') === '|null|false|false|null', 'the names MET Norway gives to the sky of an hour, in plain words; a name not known is left blank');
ok(W.wxSkyOf(5, 0, false, true).words === 'clear sky' && W.wxSkyOf(90, 0, false).words === 'cloudy' && W.wxSkyOf(90, 0.4, false).words === 'light rain' && W.wxSkyOf(90, 9, true).words === 'heavy snow' && W.wxSkyOf(90, 2, true).falls === 'snow', 'a sky from cloud cover and what falls');

/* ---- the weather at a point, from MET Norway ---- */
ok(W.wxPoint(126.978, 37.5665).key === '37.55,127.00' && W.wxPoint(126.99, 37.56).key === '37.55,127.00' && W.wxPoint(-179.99, 89.99).lat === 90 && W.wxPoint(179.99, -33.333).lon === -180 && W.wxPoint(540 + 12.34, 0).lon === -167.65, 'looks a few kilometres apart ask for one point; the date line and the poles hold');
ok(W.wxMetUrl(W.wxPoint(126.978, 37.5665)) === 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.55&lon=127.00', 'the address asked of MET Norway carries two decimals, well within the four its terms allow');
const hour = function (t, T, code, mm) { return { time: new Date(t).toISOString().replace('.000Z', 'Z'), data: { instant: { details: { air_pressure_at_sea_level: 1020.4, air_temperature: T, cloud_area_fraction: 12, relative_humidity: 61.9, wind_from_direction: 299.2, wind_speed: 5.5 } }, next_1_hours: { summary: { symbol_code: code }, details: { precipitation_amount: mm } } } }; };
const h0 = Date.UTC(2026, 11, 25, 1), MET = { properties: { meta: { updated_at: '2026-12-25T01:15:12Z' }, timeseries: [hour(h0, -0.7, 'clearsky_day', 0), hour(h0 + H, 0.4, 'lightsnow', 0.3), hour(h0 + 2 * H, 1.1, 'cloudy', 0)] } };
let m = W.wxMetRead(MET, NOW);
ok(m.ok && m.src === 'met' && m.t === h0 && m.tempC === -0.7 && m.windMs === 5.5 && m.windFrom === 299.2 && m.rainMm === 0 && m.sky.words === 'clear sky' && m.cloud === 12 && m.rh === 61.9 && m.hPa === 1020.4 && m.updated === Date.UTC(2026, 11, 25, 1, 15, 12), 'the hour that holds now is the one that has begun');
m = W.wxMetRead(MET, h0 + H + 5000); ok(m.ok && m.t === h0 + H && m.tempC === 0.4 && m.rainMm === 0.3 && m.sky.falls === 'snow', 'an hour later, the next one');
ok(W.wxMetRead(MET, h0 - 20 * 60000).t === h0 && !W.wxMetRead(MET, h0 + 9 * H).ok && !W.wxMetRead(MET, h0 - 5 * H).ok && !W.wxMetRead({}, NOW).ok && !W.wxMetRead({ properties: { timeseries: [] } }, NOW).ok && !W.wxMetRead(null, NOW).ok, 'an answer that is not about now, or that is empty, is not shown');
const noT = JSON.parse(JSON.stringify(MET)); delete noT.properties.timeseries[0].data.instant.details.air_temperature; ok(!W.wxMetRead(noT, NOW).ok, 'an hour without a temperature is not shown');

/* ---- the global model ---- */
let rn = W.wxRuns(NOW, 3);
ok(rn.length === 3 && rn[0].ymd === '20261224' && rn[0].hh === '18' && rn[0].f === 9 && rn[0].valid === Date.UTC(2026, 11, 25, 3) && rn[1].hh === '12' && rn[1].f === 15 && rn[2].hh === '06' && rn[2].f === 21 && rn.every(function (c) { return c.valid === rn[0].valid; }), 'at 01:41 UTC the newest run in the archive is that of 18:00, and its hour nearest to now 03:00; older runs give the same hour');
ok(W.wxGfsFile(rn[0], '1p00') === 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261224/18/atmos/gfs.t18z.pgrb2.1p00.f009' && W.wxGfsFile({ ymd: '20270101', hh: '00', f: 120 }, '0p50').slice(-24) === 'gfs.t00z.pgrb2.0p50.f120', 'the file of a run and an hour in NOAA\'s archive');
let always = true; for (let k = 0; k < 96; k++) { const t = NOW + k * 1234567, c = W.wxRuns(t, 3)[0]; if (t - c.run < 4.25 * H || c.f < 3 || c.f % 3 || Math.abs(c.valid - t) > 1.5 * H + 1 || new Date(c.run).getUTCHours() % 6) always = false; }
ok(always, 'at any time of day: a run at least four and a quarter hours old, never its analysis hour, and an hour within ninety minutes of now');
const grid = function (fn, d) { const nx = Math.round(360 / d), ny = Math.round(180 / d) + 1, v = new Float32Array(nx * ny); for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) v[r * nx + c] = fn(c * d, 90 - r * d); return W.wxGrid({ ok: true, scan: 0, la1: 90, lo1: 0, di: d, dj: d, nx: nx, ny: ny, values: v, valid: 5, ref: 1 }); };
const lonGrid = grid(function (lon, lat) { return lon >= 180 ? lon - 360 : lon; }, 1), latGrid = grid(function (lon, lat) { return lat; }, 0.5);
ok(lonGrid.nx === 360 && lonGrid.values[0] === -180 && lonGrid.values[180] === 0 && Math.abs(W.wxSample(lonGrid, 126.978, 37.5) - 126.978) < 1e-3 && Math.abs(W.wxSample(lonGrid, -74.25, 0) + 74.25) < 1e-3 && Math.abs(W.wxSample(latGrid, 10, 37.5665) - 37.5665) < 1e-3 && Math.abs(W.wxSample(latGrid, -190, -89.9) + 89.9) < 1e-3 && W.wxSample(latGrid, 0, 90) === 90 && W.wxSample(latGrid, 0, -90) === -90, 'a field is turned to start at 180 degrees west, and a place between grid points gets the value between them');
ok(W.wxGrid({ ok: true, scan: 64, la1: 90, lo1: 0, di: 1, dj: 1, nx: 360, ny: 181, values: new Float32Array(360 * 181) }) === null && W.wxGrid({ ok: true, scan: 0, la1: -90, lo1: 0, di: 1, dj: 1, nx: 360, ny: 181, values: new Float32Array(360 * 181) }) === null && W.wxGrid({ ok: false }) === null, 'a grid laid out another way is not used');
const holes = grid(function (lon, lat) { return lon === 10 ? NaN : 7; }, 1); ok(W.wxSample(holes, 9.5, 0) === 7 && !(W.wxSample(grid(function () { return NaN; }, 1), 3, 3) === W.wxSample(grid(function () { return NaN; }, 1), 3, 3)), 'a missing corner is left out; nothing but missing values gives none');
const F = { t: grid(function (lon, lat) { return 273.15 + 10 * Math.cos(lat * Math.PI / 180); }, 0.5), u: grid(function () { return 3; }, 0.5), v: grid(function () { return -4; }, 0.5), rate: grid(function (lon, lat) { return lat > 50 ? 0.001 : 0; }, 0.5), snow: grid(function (lon, lat) { return lat > 60 ? 1 : 0; }, 0.5), cloud: grid(function (lon, lat) { return lat > 50 ? 100 : 5; }, 0.5) };
let w = W.wxFromGrid(F, 127, 0, NOW);
ok(w.ok && w.src === 'gfs' && Math.abs(w.tempC - 10) < 1e-3 && Math.abs(w.windMs - 5) < 1e-5 && Math.abs(w.windFrom - 323.13) < 0.01 && w.rainMm === 0 && w.sky.words === 'clear sky' && w.grid === 0.5 && w.t === 5, 'the weather of a point from the fields: three east and four south is a wind of five from the north-west');
w = W.wxFromGrid(F, 10, 70, NOW); ok(Math.abs(w.rainMm - 3.6) < 1e-3 && w.sky.falls === 'snow' && W.wxFromGrid(F, 10, 55, NOW).sky.falls === 'rain' && !W.wxFromGrid({}, 0, 0, NOW).ok && !W.wxFromGrid({ t: grid(function () { return NaN; }, 1) }, 0, 0, NOW).ok, 'a rate of a gram a second on a square metre is 3.6 mm an hour; snow where the model says snow');
const pic = W.wxPicture(F), px = function (lon, lat) { const i = (Math.round((90 - lat) / 0.5) * 720 + Math.round((lon + 180) / 0.5)) * 4; return [pic.px[i], pic.px[i + 1], pic.px[i + 2], pic.px[i + 3]]; };
ok(pic.nx === 720 && pic.ny === 361 && px(0, 0)[0] === Math.round((10 + 60) / 120 * 255) && px(0, 0)[1] === 0 && px(0, 0)[2] === 13 && px(0, 70)[1] === Math.round(Math.sqrt(3.6 / 30) * 255) && px(0, 70)[3] === 255 && px(0, 55)[3] === 0 && px(0, 55)[2] === 255, 'the picture of the live maps: temperature, the root of the rain rate, cloud, and snow');
const wa = W.wxWindArrays(grid(function (lon, lat) { return lat; }, 1), grid(function (lon, lat) { return lon > 180 ? lon - 360 : lon; }, 0.5));
ok(wa === null && W.wxWindArrays(F.u, F.v).u.length === 360 * 181 && W.wxWindArrays(F.u, F.v).v[1000] === -4 && W.wxWindArrays(latGrid, latGrid).u[45 * 360 + 7] === 45, 'the wind as the globe reads it, a value a degree; fields of two sizes are not mixed');

/* ---- signals of disaster ---- */
ok(Math.abs(W.wxKm(126.978, 37.5665, 151.215, -33.857) - 8325) < 25 && W.wxKm(10, 10, 10, 10) === 0, 'distances along the great circle');
ok(W.wxGdacsUrl(NOW) === 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;DR;WF&fromdate=2026-11-25&todate=2026-12-26&alertlevel=red;orange', 'GDACS is asked for the orange and red events of the last thirty days');
const ev = function (type, id, lv, from, to, lon, lat, o) { return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: Object.assign({ eventtype: type, eventid: id, name: type + ' ' + id, alertlevel: lv, country: 'Somewhere', fromdate: new Date(from).toISOString().slice(0, 19), todate: new Date(to).toISOString().slice(0, 19), severitydata: { severitytext: 'text of ' + id }, url: { report: 'https://www.gdacs.org/report.aspx?eventid=' + id } }, o || {}) }; };
const GD = { features: [ev('TC', 1, 'Red', NOW - 96 * H, NOW - 3 * H, 131, 21), ev('TC', 2, 'Orange', NOW - 200 * H, NOW - 40 * H, 100, 10), ev('FL', 3, 'Orange', NOW - 150 * H, NOW - 20 * H, 90.4, 23.8), ev('DR', 4, 'Orange', NOW - 6000 * H, NOW - 72 * H, 108, 13.7), ev('DR', 5, 'Orange', NOW - 6000 * H, NOW - 400 * H, 20, 5),
  ev('EQ', 6, 'Orange', NOW - 5 * H, NOW - 5 * H, 147.61, 44.03), ev('EQ', 7, 'Red', NOW - 140 * H, NOW - 140 * H, 43.7, 38.9), ev('WF', 8, 'Green', NOW - H, NOW - H, 146, -36), ev('XX', 9, 'Red', NOW - H, NOW - H, 0, 0), ev('VO', 10, 'Red', NOW - H, NOW - H, 0, 95), ev('FL', 11, 'Red', NOW - H, NOW - H, 12, 12, { url: { report: 'https://evil.example/x' } }), { type: 'Feature', geometry: null, properties: null }] };
let gd = W.wxGdacsRead(GD, NOW), ids = gd.map(function (a) { return a.id; }).join(' ');
ok(ids === 'gdacs-TC-1 gdacs-FL-3 gdacs-DR-4 gdacs-EQ-6 gdacs-FL-11', 'kept: the cyclone updated three hours ago, the flood, the drought updated three days ago, today\'s earthquake. Left out: a cyclone not updated for forty hours, a drought not updated for two weeks, last week\'s earthquake, a green alert, a kind not known, a place off the globe (' + ids + ')');
ok(gd[0].level === 'red' && gd[0].what === 'Tropical cyclone' && gd[0].near === 600 && gd[0].t0 === NOW - 96 * H && gd[0].url === 'https://www.gdacs.org/report.aspx?eventid=1' && gd[0].detail === 'text of 1' && gd[4].url === 'https://www.gdacs.org/', 'a signal carries its level, its kind, its times and its page at GDACS; a link that leads elsewhere is not kept');
ok(W.wxGdacsRead(null, NOW).length === 0 && W.wxGdacsRead({ features: 'x' }, NOW).length === 0, 'an answer of another shape gives no signals');
const qk = function (id, mag, t, lon, lat, o) { return { type: 'Feature', id: id, properties: Object.assign({ mag: mag, place: 'place of ' + id, time: t, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/' + id, alert: null, tsunami: 0, type: 'earthquake' }, o || {}), geometry: { type: 'Point', coordinates: [lon, lat, 79.7] } }; };
const US = { features: [qk('a', 7.1, NOW - 5 * H + 20000, 147.6085, 44.0264, { alert: 'yellow', tsunami: 1 }), qk('b', 6.2, NOW - 30 * H, -72.3, -33), qk('c', 5.9, NOW - H, 10, 10), qk('d', 6.6, NOW - 80 * H, 20, 20), qk('e', 6.4, NOW - H, 30, 30, { type: 'explosion' }), qk('f', 6.8, NOW - 2 * H, 40, 40, { alert: 'red', url: 'http://elsewhere.example/' })] };
let us = W.wxQuakeRead(US, NOW, 6, 72);
ok(us.map(function (a) { return a.id + ':' + a.level; }).join(' ') === 'usgs-a:note usgs-b:note usgs-f:red' && us[0].title === 'M 7.1, place of a' && us[0].tsunami && /tsunami message/.test(us[0].detail) && /Depth 80 km/.test(us[0].detail) && us[0].near === 500 && us[1].near === 300 && us[2].url === 'https://earthquake.usgs.gov/', 'earthquakes of magnitude 6 and more of the last three days; the level is the one USGS gives for the harm, the tsunami message is passed on');
const all = W.wxMerge([us, gd]), eq = all.filter(function (a) { return a.kind === 'EQ' && a.mag === 7.1; });
ok(all.length === 7 && eq.length === 1 && eq[0].src === 'USGS' && eq[0].with === 'GDACS' && eq[0].level === 'orange' && eq[0].url.indexOf('usgs.gov') > 0 && eq[0].also.indexOf('gdacs.org') > 0 && all[0].level === 'red' && all[all.length - 1].level === 'note', 'an earthquake that both report is kept once, with the level of the service that rates the harm; red comes first');
ok(W.wxNear(all, 126.98, 37.57).length === 0 && W.wxNear(all, 129, 24).map(function (a) { return a.id; }).join() === 'gdacs-TC-1' && W.wxNear(all, 90.0, 23.0).length === 1 && W.wxNear(all, 108, 13.7).length === 0 && W.wxNear(all, 144.5, 43.0).length === 1, 'Seoul has none of them near; a place 400 km from the cyclone has it; a drought, which covers countries, is on the map but belongs to no one place');
const NW = { features: [{ id: '1', properties: { id: '1', status: 'Actual', severity: 'Severe', event: 'Winter Storm Warning', headline: 'Warning until tomorrow', areaDesc: 'A County', effective: new Date(NOW - H).toISOString(), expires: new Date(NOW + 12 * H).toISOString() } }, { properties: { id: '2', status: 'Actual', severity: 'Minor', event: 'Advisory' } }, { properties: { id: '3', status: 'Actual', severity: 'Extreme', event: 'Old', expires: new Date(NOW - H).toISOString() } }, { properties: { id: '4', status: 'Test', severity: 'Extreme', event: 'Test' } }, { properties: { id: '5', status: 'Actual', severity: 'Extreme', event: 'Tornado Warning', headline: 'Take shelter', ends: new Date(NOW + H).toISOString() } }] };
const nw = W.wxNwsRead(NW, NOW, W.wxPoint(-74, 40.7));
ok(nw.length === 2 && nw[0].what === 'Winter Storm Warning' && nw[0].level === 'orange' && nw[0].here && nw[1].level === 'red' && W.wxNear(nw, 0, 0).length === 2 && W.wxNwsUrl(W.wxPoint(-74.006, 40.7128)) === 'https://api.weather.gov/alerts/active?status=actual&message_type=alert,update&point=40.70,-74.00', 'the warnings in force at a point of the United States: the severe and the extreme ones, not the minor, the ended or the tests');
/* a warning is given in the service's own terms: its rating, the end of the event when the service states one (not the end of its message), and the service's page for the point */
ok(nw[0].rated === 'severe' && nw[1].rated === 'extreme' && nw[0].until === null && nw[1].until === NOW + H && nw[0].t1 === NOW + 12 * H && nw[0].url === 'https://forecast.weather.gov/MapClick.php?lat=40.70&lon=-74.00' && nw[0].src === 'NWS',
  'a warning keeps the rating and the end the service gives: ' + JSON.stringify([nw[0].rated, nw[1].rated, nw[0].until, nw[1].until, nw[0].url]));
/* the point asked about warnings is the one in view to a hundredth of a degree, not the coarser point of the weather: a warning can cover a few kilometres */
{ const q = W.wxNwsPoint(-124.1423, 40.8671), w = W.wxPoint(-124.1423, 40.8671);
  ok(q.lat === 40.87 && q.lon === -124.14 && q.key === '40.87,-124.14' && w.key === '40.85,-124.15', 'the point asked about warnings: ' + JSON.stringify([q, w]));
  ok(W.wxNwsUrl(q) === 'https://api.weather.gov/alerts/active?status=actual&message_type=alert,update&point=40.87,-124.14', 'the address asked: ' + W.wxNwsUrl(q));
  { const e = W.wxNwsPoint(179.996, 95), f = W.wxNwsPoint(-180.004, -12.344), g = W.wxNwsPoint(540.25, 0);
    ok(e.lon === -180 && e.lat === 90 && f.lon === -180 && f.lat === -12.34 && f.key === '-12.34,-180.00' && g.lon === -179.75, 'the point asked wraps at the date line: ' + JSON.stringify([e, f, g])); }
  ok(W.wxNwsPoint(-74.0061, 40.7128).key === '40.71,-74.01' && W.wxKm(-124.14, 40.87, -124.15, 40.85) < 5 && W.wxKm(-124.14, 40.87, -124.14, 40.93) > 5, 'five kilometres about the point'); }
ok(W.wxAgo(NOW - 5 * 60000, NOW) === '5 min ago' && W.wxAgo(NOW - 3 * H, NOW) === '3 h ago' && W.wxAgo(NOW - 72 * H, NOW) === '3 days ago', 'how long ago, in words');

/* ---- the name of a place ---- */
const towns = JSON.parse(fs.readFileSync(__dirname + '/../docs/data/cities.json', 'utf8')).towns;
const tn = function (lon, lat) { const t = W.wxTown(towns, lon, lat); return t ? (t.at ? '' : 'near ') + t.name : null; };
ok(tn(126.978, 37.5665) === 'Seoul' && tn(127.36, 36.37) === 'Daejeon' && tn(-74.0, 40.71) === 'New York City' && tn(139.69, 35.68) === 'Tokyo' && tn(-140, 0) === null && /^near /.test(tn(128.2, 36.6) || '') && W.wxTown(null, 0, 0) === null, 'the largest town close by names a place, the nearest one within reach otherwise, and the open sea has none');
ok(W.wxCoords(-140.02, -0.04) === '0.0°S 140.0°W' && W.wxCoords(126.978, 37.5665) === '37.6°N 127.0°E', 'a place without a town is named by where it is');
/* every place of the arcade has a zone the browser knows */
const A = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Int8Array: Int8Array, Int16Array: Int16Array, Uint32Array: Uint32Array, Set: Set, RegExp: RegExp, Float64Array: Float64Array, Float32Array: Float32Array, Map: Map, TextDecoder: TextDecoder, Date: Date, JSON: JSON });
let places = []; try { places = vm.runInContext(['campus.js', 'world.js', 'sights.js'].map(src).join('\n') + '\n;(typeof arcWorld === "function" ? arcWorld() : []).concat(typeof arcSights === "function" ? arcSights() : []).concat(typeof arcCampus === "function" ? arcCampus() : [])', A); } catch (e) { places = []; }
let noZone = 0; places.forEach(function (p) { if (typeof p.lat === 'number' && !W.wxZone(p.lat, p.lon, tz)) noZone++; });
ok(noZone === 0, 'every place of the lists has a time zone (' + places.length + ' checked)');
/* ---- the surface shader reads no more pictures than the commonest graphics cards allow ---- */
const gsrc = src('globe.js'), sh = gsrc.slice(gsrc.indexOf('function surfaceShader(patch)'), gsrc.indexOf('const globeMat = '));
const rsrc = src('relief.js'), rsam = /'uniform sampler2D ([^;]+);/.exec(rsrc.slice(rsrc.indexOf('const RELIEF_GLSL = ')))[1].split(',').length;      /* the pictures the relief reads, where the surface shader takes the relief in */
const samplers = function (patch) { const names = {}; let extra = 0; sh.split('\n').forEach(function (l) { if (/^\s*P\(RELIEF_GLSL\)/.test(l) && patch) extra = rsam; const m = /^\s*(G|P)?\(?'uniform sampler2D ([^;]+);/.exec(l); if (!m || (m[1] === 'G' && patch) || (m[1] === 'P' && !patch)) return; m[2].split(',').forEach(function (n) { names[n.trim()] = 1; }); }); return Object.keys(names).length + extra; };
ok(samplers(false) === 15 && samplers(true) === 15 && rsam === 2, 'the globe is drawn from ' + samplers(false) + ' pictures and the ground near the camera from ' + samplers(true) + ': 16 is what a graphics card commonly allows');
/* ---- the part on the page: who is asked about which point. The visitor's own place is asked of nobody ----
   createWeather runs here against a stand-in page and stand-in services that note every address asked. The fields of the global model
   are the small cases above, served under NOAA's index; the weather of a point comes through a relay, as on the public site. */
async function pagePart() {
  const noop = function () {}, T0 = Date.UTC(2026, 11, 25, 6, 10, 0), byName = function (n) { return Buffer.from(G.cases.filter(function (c) { return c.name === n; })[0].grib, 'base64'); };
  const FIELD = { 0: byName('simple temp, 12 bits'), 10000: byName('differences of order 1, wind'), 20000: byName('differences of order 1, wind'), 30000: byName('differences of order 2, rain'), 40000: byName('differences of order 2, flags'), 50000: byName('simple const') };
  const IDX2 = ['TMP:2 m above ground', 'UGRD:10 m above ground', 'VGRD:10 m above ground', 'PRATE:surface', 'CSNOW:surface', 'TCDC:entire atmosphere', 'END:none'].map(function (f, i) { return (i + 1) + ':' + i * 10000 + ':d=2026122500:' + f + ':6 hour fcst:'; }).join('\n');
  const elem = function () { return { children: [], style: {}, hidden: false, textContent: '', className: '', id: '', offsetWidth: 0, offsetHeight: 0, setAttribute: noop, appendChild: function (c) { this.children.push(c); return c; }, append: noop, addEventListener: noop, remove: noop, getBoundingClientRect: function () { return { left: 0, top: 0, width: 0, height: 0 }; } }; };
  const make = function (hold) {                         /* a page, its services and a weather line; hold keeps the relay's answers back until they are let go */
    const calls = [], held = []; let t = T0; const view = { lon: 126.98, lat: 37.57, fly: null };
    const answer = function (status, body, head) { return { ok: status >= 200 && status < 300, status: status, headers: { get: function (k) { return (head || {})[k.toLowerCase()] || null; } }, json: function () { return Promise.resolve(body); }, text: function () { return Promise.resolve(body); }, arrayBuffer: function () { return Promise.resolve(body); } }; };
    const met = function (lat, lon) { const h0 = Math.floor(t / H) * H; return { type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat, 30] }, properties: { meta: { updated_at: new Date(t - 20 * 60000).toISOString() }, timeseries: [-1, 0, 1, 2].map(function (k) { return { time: new Date(h0 + k * H).toISOString().replace('.000Z', 'Z'), data: { instant: { details: { air_temperature: 3.5, wind_speed: 4, wind_from_direction: 300, cloud_area_fraction: 10, relative_humidity: 50, air_pressure_at_sea_level: 1020 } }, next_1_hours: { summary: { symbol_code: 'clearsky_day' }, details: { precipitation_amount: 0 } } } }; }) } }; };
    const fetch2 = function (url, opt) {
      calls.push(url); let m;
      if ((m = /^https:\/\/relay\.example\/wx\?lat=(-?[\d.]+)&lon=(-?[\d.]+)$/.exec(url))) { const a = answer(200, met(+m[1], +m[2]), { expires: new Date(t + 30 * 60000).toUTCString() }); if (!hold) return Promise.resolve(a); return new Promise(function (res) { held.push(function () { res(a); }); }); }
      if (/noaa-gfs-bdp-pds/.test(url)) { if (/\.idx$/.test(url)) return Promise.resolve(answer(200, IDX2)); const from = +/bytes=(\d+)-/.exec(opt.headers.Range)[1], b = FIELD[from]; return Promise.resolve(answer(206, b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); }
      if (/gdacs\.org|earthquake\.usgs\.gov|api\.weather\.gov/.test(url)) return Promise.resolve(answer(200, { type: 'FeatureCollection', features: [] }));
      return Promise.resolve(answer(404, ''));
    };
    const c2 = vm.createContext({ Math: Math, console: console, Promise: Promise, Uint8Array: Uint8Array, Uint32Array: Uint32Array, Float32Array: Float32Array, Float64Array: Float64Array, DataView: DataView, Map: Map, Array: Array, Date: Date, Intl: Intl, JSON: JSON, RegExp: RegExp, isFinite: isFinite, setTimeout: setTimeout, clearTimeout: clearTimeout, AbortController: AbortController, fetch: fetch2,
      document: { createElement: elem, createElementNS: elem, getElementById: function () { return null; }, head: elem(), addEventListener: noop, hidden: false }, navigator: { language: 'en-GB' }, localStorage: { getItem: function () { return null; }, setItem: noop }, window: {} });
    const api = vm.runInContext(src('grib.js') + '\n' + src('wx.js') + '\n;createWeather', c2)({ box: elem(), markers: elem(), base: '', met: 'https://relay.example/wx', lookup: tz, now: function () { return t; }, nameOf: function () { return null; },
      globe: { view: view, altitudeKm: function () { return 20; }, project: function (lon, lat, o) { o.x = 100; o.y = 100; o.visible = true; } } });
    const run = async function (n) { for (let i = 0; i < n; i++) { t += 200; api.frame(); await new Promise(function (r) { setImmediate(r); }); } };
    const asked = function (re) { return calls.filter(function (u) { return re.test(u); }); };
    return { api: api, view: view, run: run, calls: calls, held: held, relay: function () { return asked(/relay\.example/); }, nws: function () { return asked(/api\.weather\.gov/); }, gfs: function () { return asked(/noaa-gfs/); }, go: function (lon, lat) { view.lon = lon; view.lat = lat; } };
  };
  const HOME = { lon: 127.07, lat: 37.316, km: 15 };

  /* a visitor looks at Seoul, then gives the page the position of the device, 27 km away */
  let P = make(false); await P.run(30);
  ok(P.relay().length === 1 && P.relay()[0] === 'https://relay.example/wx?lat=37.55&lon=127.00' && P.api.state().wx && P.api.state().wx.src === 'met' && Math.abs(P.api.state().wx.tempC - 3.5) < 1e-9, 'a place in view is asked of MET Norway through the relay, once: ' + P.relay().join(' '));
  ok(P.api.own(HOME).km === 15 && P.api.own(null) === null && P.api.own({ lon: 'x', lat: 1 }) === null && P.api.own({ lon: 127.07, lat: 37.316 }).km === 15, 'the own place is taken as given, 15 km around it where no distance is given, and can be taken back');
  P.api.own(HOME); P.go(HOME.lon, HOME.lat); await P.run(40);
  let st = P.api.state();
  ok(P.relay().length === 1 && P.nws().length === 0 && st.wx && st.wx.src === 'gfs' && st.wx.own === true && P.gfs().length >= 7, 'over the own place nothing is asked about the point: the weather is looked up in the fields of the global model (' + P.gfs().length + ' requests for whole fields, none with a place in it)');
  ok(P.calls.every(function (u) { return !/37\.3|127\.0[5-9]|127\.1/.test(u); }), 'no address that was asked holds the coordinates of the own place');
  P.go(127.0, 37.26); await P.run(30); st = P.api.state();
  ok(P.relay().length === 1 && st.wx && st.wx.own === true && st.key === '37.25,127.00', 'eight kilometres from it, still nothing is asked');
  P.go(127.38, 36.35); await P.run(30); st = P.api.state();
  ok(P.relay().length === 2 && P.relay()[1] === 'https://relay.example/wx?lat=36.35&lon=127.40' && st.wx && st.wx.src === 'met' && !st.wx.own, 'a town 110 km away is asked as any place is');
  P.go(HOME.lon + 0.02, HOME.lat - 0.01); await P.run(30);
  ok(P.relay().length === 2 && P.api.state().wx.own === true, 'and back near the own place nothing is asked again');
  let o = await P.api.ownWeather();
  ok(o && o.w.src === 'gfs' && o.w.own === true && isFinite(o.w.tempC) && o.unit && o.unit.t === 'C' && o.clock.zone === 'Asia/Seoul' && o.clock.off === 'UTC+9' && typeof o.hour.time === 'string', 'the weather for the card of the own place: from the fields, with the clock of the place');
  P.api.own(null); ok((await P.api.ownWeather()) === null, 'without an own place there is no such weather');

  /* what a service said about the spot before it became the own place is put away */
  P = make(false); P.go(HOME.lon, HOME.lat); await P.run(30);
  ok(P.relay().length === 1 && P.api.state().wx.src === 'met', 'before the button is pressed the spot is a place like any other');
  P.api.own(HOME); await P.run(30);
  ok(P.relay().length === 1 && P.api.state().wx.src === 'gfs' && P.api.state().wx.own === true, 'afterwards the answer about it is put away and the fields are read instead');
  /* and an answer that was still on its way when the place became the own one is dropped when it arrives */
  P = make(true); P.go(HOME.lon, HOME.lat); await P.run(15);
  ok(P.relay().length === 1 && P.held.length === 1 && P.api.state().pending === true, 'an answer on its way');
  P.api.own(HOME); P.held[0](); await P.run(40);
  ok(P.relay().length === 1 && P.api.state().wx && P.api.state().wx.src === 'gfs' && P.api.state().wx.own === true, 'is dropped when it arrives after the place became the own one');

  /* in the United States the warnings at a point are asked of the National Weather Service: not at the own place */
  const NY = { lon: -74.0, lat: 40.71, km: 15 };
  P = make(false); P.go(NY.lon, NY.lat); await P.run(40);
  ok(P.nws().length === 1 && /point=40\.71,-74\.00$/.test(P.nws()[0]), 'the warnings at a point in the United States are asked for: ' + P.nws().join(' '));
  P = make(false); P.api.own(NY); P.go(NY.lon, NY.lat); await P.run(40);
  ok(P.nws().length === 0 && P.relay().length === 0 && P.api.state().wx.own === true, 'not at the own place');
  P.go(-75.16, 39.95); await P.run(40);
  ok(P.nws().length === 1 && /point=39\.95,-75\.16$/.test(P.nws()[0]) && P.relay().length === 1, 'and 130 km from it, as anywhere');
}
pagePart().then(function () {
  console.log(bad ? bad + ' FAILED' : 'weather ok | ' + cases + ' GRIB cases against the reference library | time zones of ' + CAP.length + ' cities and ' + places.length + ' places | signals from three services | the own place is asked of nobody');
  process.exit(bad ? 1 : 0);
}, function (e) { console.log('FAILED: the page part stopped', e && e.stack ? e.stack : e); process.exit(1); });
