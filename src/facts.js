/* What the page can say about the climate of one place, as short cards for the arcade. A card is a kicker, a sentence whose figures are set
   in bold, and a line that says where the figures come from.

   Nothing here is new knowledge: every figure is one the page already works out for its own readouts (the regional pattern of warming and
   rainfall, the pathways of the ensemble, the tipping elements, the emissions of countries, the observed values). The cards about the place
   itself are shown first; then, by the sea and in the north, the two cards about the world that matter most there (sea level, sea ice); then
   the other cards about the world. A card about the whole world says so in its kicker.

   climateFacts(d) takes those figures and returns [{ id, k, t, s, g }]: t is a list of strings and [bold] parts; g is the group of the
   card: 0 about the place, 1 about the world but close to home here, 2 about the world.

   climateTag(d) makes, from the same figures, the two short lines that stand under the player while a stage is played. */
function factNum(v, n) { if (!isFinite(v)) return '–'; const s = Math.abs(v).toFixed(n == null ? 1 : n); return (v < 0 && +s !== 0 ? '−' : '') + s; }
function factSigned(v, n) { const s = factNum(v, n); return v >= 0 || s.charAt(0) !== '−' ? '+' + s : s; }
/* Two lines: where this is and how much it has warmed; and the one thing that says most about the climate of this place. Which thing that is,
   the page has already decided for its own first view (d.focus): the sea for small islands and reef coasts, the sea ice for the far north,
   the rain where the land dries, and everywhere else the heat to come. A line about the whole world or the Arctic says so. */
function climateTag(d) {
  if (!d || !isFinite(d.fac) || !isFinite(d.T)) return null;
  const a = (d.region || 'Open ocean') + ': ' + factSigned(d.fac * d.T, 1) + ' °C since 1850–1900'; let b;
  if (d.focus === 'coast' && d.sl) b = 'Global sea level +' + factNum(d.sl.now, 0) + ' cm; by 2100 +' + factNum(d.sl.lo, 0) + ' to +' + factNum(d.sl.hi, 0) + ' cm';
  else if (d.focus === 'north' && d.ice) b = d.ice.y22 ? 'Ice-free Arctic Septembers from ' + d.ice.y22 + ' on the trend' : 'Arctic sea ice in September: ' + factNum(d.ice.now, 1) + ' M km² now';
  else if (d.focus === 'dry' && isFinite(d.pr) && isFinite(d.T2100t)) b = 'Rainfall by 2100 on the current trend: ' + factSigned(d.pr * d.T2100t, 0) + '%';
  else b = isFinite(d.T2100t) ? 'By 2100 on the current trend: ' + factSigned(d.fac * d.T2100t, 1) + ' °C' : '';
  return { a: a, b: b };
}
function climateFacts(d) {
  const num = factNum, signed = factSigned;
  const out = [], HERE = 'CLIMATE HERE · ' + (d.region ? String(d.region).toUpperCase() : 'OPEN OCEAN'), WORLD = 'CLIMATE · THE WHOLE WORLD';
  const add = function (id, k, t, s, g) { out.push({ id: id, k: k, t: t, s: s, g: g | 0 }); };
  const MODEL = 'CMIP6 regional pattern (IPCC WGI Atlas) × this site’s FaIR ensemble', T = d.T;

  /* ---- about the place ---- */
  if (isFinite(d.fac) && isFinite(T)) {
    const rel = Math.abs(d.fac - 1) < 0.05 ? 'about as fast as the world as a whole' : d.fac.toFixed(2) + ' times the world average';
    add('warm', HERE, ['Local warming here: ', [signed(d.fac * T, 1) + ' °C'], ' since 1850–1900, ' + rel + '. By 2100: ', [signed(d.fac * d.T2100t, 1) + ' °C'], ' on the current trend, ',
      [signed(d.fac * d.T2100p, 1) + ' °C'], ' with the integrated strategy.'], MODEL);
  }
  if (d.tip) {
    const t = d.tip, at = T >= t.b ? 'past the central estimate' : T >= t.lo ? 'inside that range' : 'below that range';
    add('tip', HERE, ['Nearest tipping element: ', [t.n], '. Threshold ' + num(t.b) + ' °C (' + num(t.lo) + '–' + num(t.hi) + '). The world, at ' + signed(T, 2) + ' °C, is ' + at + '.'],
      /coral/i.test(t.n) ? 'Global Tipping Points Report 2025' : 'Armstrong McKay et al. 2022');
  }
  if (isFinite(d.pr) && isFinite(d.ag)) {
    const v = d.pr * d.T2100t;
    if (d.ag >= 0.8) add('rain', HERE, ['Rainfall here: ', [Math.abs(v) < 0.5 ? 'little change' : signed(v, 0) + '%'], ' a year by 2100 on the current trend, against 1850–1900. ' + Math.round(d.ag * 100) + '% of the climate models agree on the direction.'], 'CMIP6 models, IPCC WGI Atlas');
    else add('rain', HERE, ['Rainfall here: only ', [Math.round(d.ag * 100) + '%'], ' of the climate models agree on whether it rises or falls as the world warms. That is too few to say which.'], 'CMIP6 models, IPCC WGI Atlas');
  }
  if (d.country && d.country.mt > 0) {
    const c = d.country, sh = 100 * c.share, amount = c.mt >= 95 ? num(c.mt / 1000, 1) + ' Gt' : num(c.mt, c.mt >= 10 ? 0 : 1) + ' Mt';
    add('emit', HERE, [c.name + ' emitted ', [amount], ' of fossil CO₂ in ' + c.year + ', ' + (sh >= 10 ? String(Math.round(sh)) : sh >= 1 ? sh.toFixed(1) : sh >= 0.01 ? sh.toFixed(2) : 'under 0.01') + '% of the world total.'],
      'Global Carbon Project, by way of Our World in Data');
  }
  if (d.reef && isFinite(d.reefKm) && d.reefKm < 500 && Math.abs(d.lat) < 32) {
    const r = d.reef, near = d.reefKm < 30 ? 'Warm-water coral reefs lie close to this place.' : 'Warm-water coral reefs lie about ' + Math.round(d.reefKm / 10) * 10 + ' km from here.';
    add('reef', HERE, [near + ' Their tipping point is near ', [num(r.b) + ' °C'], ' (' + num(r.lo) + '–' + num(r.hi) + '), ' + (T >= r.b ? 'already passed' : 'not yet reached') + ' at ' + signed(T, 2) + ' °C.'], 'Global Tipping Points Report 2025');
  }

  /* ---- about the whole world: by the sea and in the north two of them come before the others ---- */
  if (d.sl) add('sea', WORLD, ['Sea level, global mean: ', ['+' + num(d.sl.now, 0) + ' cm'], ' since 1900. By 2100: ', ['+' + num(d.sl.lo, 0) + ' to +' + num(d.sl.hi, 0) + ' cm'], ' across the pathways.'],
    'Observed rise; the projection is fitted to the IPCC AR6 medians, without ice-sheet instability', d.landShare < 0.85 ? 1 : 2);
  if (d.ice) add('ice', 'CLIMATE · THE ARCTIC', ['Arctic sea ice, September: ', [num(d.ice.now, 1) + ' M km²'], ' now. Ice-free Septembers are expected above about 2.2 °C: ' + (d.ice.y22 ? 'from ' + d.ice.y22 + ' on the current trend' : 'not before 2100 on the current trend') + (d.ice.spared ? ', not with the integrated strategy.' : '.')],
    'NSIDC observations; ice-free threshold after Poltronieri et al. 2024', d.lat >= 45 ? 1 : 2);
  if (d.heat) add('heat', WORLD, ['Heat extremes: a once-a-decade hot extreme of 1850–1900 now comes ', [num(d.heat.now, 1) + ' times'], ' a decade, ', [num(d.heat.end, 1) + ' times'], ' by 2100 on the current trend.'], 'IPCC AR6 WGI, Figure SPM.6', 2);
  if (d.x15 && d.x15.year) add('x15', WORLD, ['The world passes 1.5 °C of warming in ', [String(d.x15.year)], ' on the current trend (' + d.x15.src + ': ' + d.x15.obs + ').'], 'This site’s FaIR ensemble', 2);
  if (d.co2) add('co2', WORLD, ['CO₂ in the air: ', [num(d.co2.obs, 1) + ' ppm'], ' in ' + d.co2.label + '. Before industry it was 278 ppm.'], d.co2.src, 2);
  if (d.budget && d.budget.rate > 0) {
    const y = d.budget.left / d.budget.rate;
    add('budget', WORLD, ['For an even chance of holding warming to 1.5 °C the world can emit about ', [d.budget.left + ' Gt'], ' more CO₂ from ' + d.budget.from + ': about ' + (y < 1.5 ? 'one year' : Math.round(y) + ' years') + ' at today’s rate.'], 'Indicators of Global Climate Change 2025', 2);
  }
  return out;
}
