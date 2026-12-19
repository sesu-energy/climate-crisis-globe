/* Checks for the cards about the climate of a place (src/facts.js): node tests/test_facts.js
   The cards are written from figures the page already has; here the same function is given figures by hand. */
const fs = require('fs');
let bad = 0; function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
const F = new Function(fs.readFileSync(__dirname + '/../src/facts.js', 'utf8') + '; return { climateFacts: climateFacts, climateTag: climateTag };')(), climateFacts = F.climateFacts, climateTag = F.climateTag;
const text = function (f) { return f.t.map(function (p) { return typeof p === 'string' ? p : p[0]; }).join(''); }, bold = function (f) { return f.t.filter(function (p) { return typeof p !== 'string'; }).map(function (p) { return p[0]; }); };
const by = function (list, id) { return list.filter(function (f) { return f.id === id; })[0]; }, ids = function (list, g) { return list.filter(function (f) { return f.g === g; }).map(function (f) { return f.id; }).join(' '); };
const base = { region: 'East Asia', fac: 1.21, T: 1.41, T2100t: 2.72, T2100p: 1.58, pr: 2.9, ag: 0.91, landShare: 0.95, reefKm: 1900, lat: 37.57, tip: { n: 'Mountain glaciers', b: 2.0, lo: 1.5, hi: 3.0 }, reef: { b: 1.2, lo: 1.0, hi: 1.5 },
  sl: { now: 23.4, lo: 44.6, hi: 57.2 }, ice: { now: 4.6, y22: 2071, spared: true }, x15: { year: 2029, obs: 'around 2030', src: 'IGCC 2025' }, co2: { obs: 427.7, label: '2026', src: 'Global Carbon Budget 2026' },
  heat: { now: 3.9, end: 7.2 }, budget: { left: 130, rate: 41.2, from: 2026 }, country: { name: 'South Korea', mt: 590, share: 0.0155, year: 2024 } };
const with_ = function (o) { return Object.assign({}, base, o); };

/* ---- a place inland, in a country, far from reefs and from the Arctic ---- */
let L = climateFacts(base);
ok(ids(L, 0) === 'warm tip rain emit' && ids(L, 1) === '' && ids(L, 2) === 'sea ice heat x15 co2 budget', 'inland: the cards about the place come first (' + ids(L, 0) + ' | ' + ids(L, 2) + ')');
ok(L.every(function (f) { return f.k && f.s && f.t.length && text(f).length > 30 && text(f).length <= 260 && !/NaN|undefined|null|–\s|Infinity/.test(text(f) + f.k + f.s); }), 'every card has a kicker, a sentence of a line or two and a source, and no hole in it');
ok(L.every(function (f) { return bold(f).length >= 1 && bold(f).every(function (b) { return b.length <= 24; }); }), 'every card sets at least one figure in bold');
ok(by(L, 'warm').k === 'CLIMATE HERE · EAST ASIA' && bold(by(L, 'warm')).join('|') === '+1.7 °C|+3.3 °C|+1.9 °C' && /1\.21 times the world average/.test(text(by(L, 'warm'))), 'warming: the regional factor times the global mean, now and by 2100 on two pathways: ' + text(by(L, 'warm')));
ok(/Mountain glaciers\. Threshold 2\.0 °C \(1\.5–3\.0\)\. The world, at \+1\.41 °C, is below that range\./.test(text(by(L, 'tip'))) && by(L, 'tip').s === 'Armstrong McKay et al. 2022', 'tipping element: its threshold and where the world stands');
ok(bold(by(L, 'rain'))[0] === '+8%' && /91% of the climate models agree/.test(text(by(L, 'rain'))), 'rainfall: the change by 2100 and how many models agree');
ok(/^Yearly rainfall here: \+8% by 2100 on the current trend/.test(text(by(L, 'rain'))), 'rainfall: a change of the yearly total by 2100, worded so that it cannot be read as a rate a year: ' + text(by(L, 'rain')));
ok(/^South Korea emitted 0\.6 Gt of fossil CO₂ in 2024, 1\.6% of the world total\.$/.test(text(by(L, 'emit'))), 'emissions of the country: ' + text(by(L, 'emit')));
ok(L.every(function (f) { return (f.g === 0) === /^CLIMATE HERE/.test(f.k); }) && by(L, 'sea').k === 'CLIMATE · THE WHOLE WORLD' && by(L, 'ice').k === 'CLIMATE · THE ARCTIC', 'a card about the world does not claim to be about the place');
ok(/\+23 cm since 1900\. By 2100: \+45 to \+57 cm/.test(text(by(L, 'sea'))) && /from 2071 on the current trend, not with the integrated strategy\./.test(text(by(L, 'ice'))) && /3\.9 times a decade, 7\.2 times by 2100/.test(text(by(L, 'heat'))), 'sea level, sea ice and heat extremes as the page states them');
ok(/in 2029 on the current trend \(IGCC 2025: around 2030\)/.test(text(by(L, 'x15'))) && /427\.7 ppm in 2026\. Before industry it was 278 ppm/.test(text(by(L, 'co2'))) && /about 130 Gt more CO₂ from 2026: about 3 years at today’s rate/.test(text(by(L, 'budget'))), 'the 1.5 °C year, CO₂ and the budget');

/* ---- by the sea, near reefs; in the north; in the open ocean; where models disagree; small emitters ---- */
L = climateFacts(with_({ region: 'N.Australia', landShare: 0.4, reefKm: 84, lat: -16.9, tip: { n: 'Warm-water coral reefs', b: 1.2, lo: 1.0, hi: 1.5 }, country: null }));
ok(ids(L, 0) === 'warm tip rain reef' && ids(L, 1) === 'sea' && !by(L, 'emit'), 'reef coast: reefs belong to the place, sea level comes next, and there is no card about a country that is not known (' + ids(L, 0) + ' | ' + ids(L, 1) + ')');
ok(/lie about 80 km from here\. Their tipping point is near 1\.2 °C \(1\.0–1\.5\), already passed at \+1\.41 °C\./.test(text(by(L, 'reef'))) && by(L, 'tip').s === 'Global Tipping Points Report 2025' && /is past the central estimate/.test(text(by(L, 'tip'))) && by(L, 'sea').k === 'CLIMATE · THE WHOLE WORLD', 'reefs: the distance, the tipping point and its source; sea level stays a figure for the world');
ok(/lie close to this place/.test(text(by(climateFacts(with_({ landShare: 0.3, reefKm: 12, lat: 20 })), 'reef'))) && !by(climateFacts(with_({ reefKm: 100, lat: 40 })), 'reef'), 'reefs: close by, and none outside the warm seas');
L = climateFacts(with_({ region: 'N.Europe', lat: 64.1, fac: 1.0, ice: { now: 4.6, y22: null, spared: false } }));
ok(ids(L, 1).split(' ').indexOf('ice') >= 0 && /not before 2100 on the current trend\.$/.test(text(by(L, 'ice'))) && /about as fast as the world as a whole/.test(text(by(L, 'warm'))), 'the north: sea ice comes early; a factor near one is said in words');
L = climateFacts(with_({ region: null, country: null, tip: null, ag: 0.55 }));
ok(by(L, 'warm').k === 'CLIMATE HERE · OPEN OCEAN' && !by(L, 'tip') && /only 55% of the climate models agree on whether it rises or falls/.test(text(by(L, 'rain'))) && bold(by(L, 'rain'))[0] === '55%', 'open ocean, and rainfall where the models disagree');
ok(bold(by(climateFacts(with_({ pr: 0.1 })), 'rain'))[0] === 'little change' && bold(by(climateFacts(with_({ pr: -4.2 })), 'rain'))[0] === '−11%', 'rainfall: little change is said in words, a fall with a true minus sign');
ok(/emitted 12 Mt of fossil CO₂ in 2024, 0\.03% of the world total/.test(text(by(climateFacts(with_({ country: { name: 'Iceland', mt: 12.4, share: 0.00033, year: 2024 } })), 'emit'))) && /emitted 3\.1 Mt .* under 0\.01% of/.test(text(by(climateFacts(with_({ country: { name: 'Tuvalu', mt: 3.1, share: 0.00004, year: 2024 } })), 'emit'))) && /emitted 12\.3 Gt .*, 32% of the world total/.test(text(by(climateFacts(with_({ country: { name: 'China', mt: 12289, share: 0.318, year: 2024 } })), 'emit'))), 'emissions: megatonnes for small emitters, gigatonnes for large ones');
ok(!by(climateFacts(with_({ x15: { year: null, obs: 'around 2030', src: 'IGCC 2025' }, budget: { left: 130, rate: 0, from: 2026 } })), 'x15') && !by(climateFacts(with_({ budget: { left: 130, rate: 0, from: 2026 } })), 'budget'), 'a card whose figure is missing is left out');

/* ---- the two lines under the player: the place and its warming, and the one thing the page opens on there ---- */
let T = climateTag(with_({ focus: 'heat' }));
ok(T.a === 'East Asia: +1.7 °C since 1850–1900' && T.b === 'By 2100 on the current trend: +3.3 °C', 'inland: the warming here now, and by 2100 on the trend: ' + T.a + ' | ' + T.b);
T = climateTag(with_({ region: 'S.Pacific', focus: 'coast', fac: 0.8 }));
ok(T.a === 'S.Pacific: +1.1 °C since 1850–1900' && T.b === 'Global sea level +23 cm; by 2100 +45 to +57 cm' && /^Global/.test(T.b), 'small islands and reef coasts: sea level, said to be the world\'s: ' + T.b);
T = climateTag(with_({ focus: 'north' })); ok(T.b === 'Ice-free Arctic Septembers from 2071 on the trend', 'the far north: when the Arctic is ice-free in September: ' + T.b);
ok(climateTag(with_({ focus: 'north', ice: { now: 4.6, y22: null, spared: false } })).b === 'Arctic sea ice in September: 4.6 M km² now', 'or, when that is not before 2100, how much ice there is now');
T = climateTag(with_({ focus: 'dry', pr: -4.2 })); ok(T.b === 'Rainfall by 2100 on the current trend: −11%', 'where the land dries: the rain, with a true minus sign: ' + T.b);
ok(climateTag(with_({ region: null, focus: 'heat' })).a === 'Open ocean: +1.7 °C since 1850–1900' && climateTag(with_({ fac: NaN })) === null && climateTag(null) === null && climateTag(with_({ focus: 'coast', sl: null })).b === 'By 2100 on the current trend: +3.3 °C', 'the open ocean has a name too; without figures there are no lines; a missing figure falls back on the heat to come');
ok(['heat', 'coast', 'north', 'dry'].every(function (f) { const t = climateTag(with_({ focus: f, pr: -4.2 })); return t.a.length <= 48 && t.b.length <= 52 && !/NaN|undefined|null|Infinity/.test(t.a + t.b); }), 'both lines are short enough to stand under a player');

console.log((bad ? bad + ' problem(s)' : 'facts ok') + ' | ' + climateFacts(base).length + ' cards for an inland place, and two lines for under the player');
process.exit(bad ? 1 : 0);
