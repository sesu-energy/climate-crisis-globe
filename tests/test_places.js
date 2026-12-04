/* Checks the table that turns a device's time zone into a place: node tests/test_places.js */
const P = require('../docs/data/places.json');
let bad = 0;
function ok(c, msg) { if (!c) { bad++; console.log('FAIL', msg); } }
const zones = Object.keys(P.zones);
ok(zones.length >= 400, 'at least 400 zones');
zones.forEach(function (z) {
  const v = P.zones[z];
  ok(Array.isArray(v) && v.length === 3 && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 && /^[A-Z]{2}$/.test(v[2]), 'zone entry ' + z);
});
Object.keys(P.alias).forEach(function (a) { ok(P.zones[P.alias[a]] && !P.zones[a], 'older name ' + a); });
Object.keys(P.cap).forEach(function (c) { const v = P.cap[c]; ok(/^[A-Z]{2}$/.test(c) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180, 'capital ' + c); });
function find(tz) { return P.zones[tz] || P.zones[P.alias[tz]] || null; }
[['Asia/Ulaanbaatar', 'MN'], ['Pacific/Funafuti', 'TV'], ['Asia/Seoul', 'KR'], ['Asia/Calcutta', 'IN'], ['America/Buenos_Aires', 'AR'], ['Europe/Kiev', 'UA'], ['US/Eastern', 'US']].forEach(function (t) {
  const z = find(t[0]); ok(z && z[2] === t[1], t[0] + ' should be ' + t[1]);
});
['UTC', 'Etc/GMT+5', 'GMT'].forEach(function (t) { ok(find(t) === null, t + ' should not map to a place'); });
ok(P.a3.KR === 'KOR' && P.a3.MN === 'MNG' && Object.keys(P.a3).length >= 60, 'country codes for the emitters');
console.log((bad ? bad + ' problem(s)' : 'places ok') + ' | zones ' + zones.length + ' | older names ' + Object.keys(P.alias).length + ' | capitals ' + Object.keys(P.cap).length);
process.exit(bad ? 1 : 0);
