/* ------------------------------------------------------------------ globe renderer (three.js) */
const DEG = Math.PI / 180;
function ll2v(lon, lat, r, out) {
  const cl = Math.cos(lat * DEG); out = out || new THREE.Vector3();
  return out.set(r * cl * Math.cos(lon * DEG), r * Math.sin(lat * DEG), -r * cl * Math.sin(lon * DEG));
}
function makeTex(img, o) {
  o = o || {};
  const t = new THREE.Texture(img);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = o.mip !== false;
  t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = o.aniso || 1; t.needsUpdate = true;
  return t;
}
/* local warming colour scale, domain -2 .. +8 degC: blue arm, neutral zero, warm arm with falling lightness */
const TEMP_STOPS = [[-2, '#257de0'], [-1, '#6aabf1'], [-0.4, '#b6d5f8'], [0, '#e9e4dc'], [0.5, '#f8dfae'], [1, '#f6bf7b'], [1.5, '#f09f5a'],
  [2, '#e87a40'], [3, '#d8492c'], [4, '#b72024'], [5, '#8f102b'], [6, '#6a0b33'], [8, '#3e0734']];
function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
/* rainfall change colour scale, domain -40 .. +40 percent: brown = drier, teal = wetter, same neutral midpoint */
const RAIN_STOPS = [[-40, '#6b3d07'], [-25, '#a5651a'], [-12, '#d4a45a'], [-4, '#eed9ae'], [0, '#e9e4dc'], [4, '#bfe3dc'], [12, '#6cc0b5'], [25, '#1f8f86'], [40, '#00564f']];
function stopColor(s, v) {
  if (v <= s[0][0]) return hex2rgb(s[0][1]); if (v >= s[s.length - 1][0]) return hex2rgb(s[s.length - 1][1]);
  for (let i = 1; i < s.length; i++) if (v <= s[i][0]) {
    const a = hex2rgb(s[i - 1][1]), b = hex2rgb(s[i][1]), f = (v - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
}
function tempColor(v) { return stopColor(TEMP_STOPS, v); }
/* the air temperature now, in degrees Celsius: blues below freezing, a pale neutral at 0, warm colours above */
const NOW_T_STOPS = [[-50, '#2a1c6e'], [-35, '#3742ae'], [-20, '#3c7fd6'], [-10, '#74b3ec'], [-3, '#c3def6'], [0, '#f0f1ec'], [5, '#f7e9b6'], [12, '#f8d27e'], [20, '#f4a650'], [28, '#e86e36'], [35, '#d13d2b'], [42, '#a0202f'], [50, '#60112e']];
/* rain and snow now, by the square root of the rate from 0 to 30 mm an hour: one blue, dim where it is light and bright where it pours */
const NOW_R_STOPS = [[0, '#1d4f8f'], [0.18, '#2f7fd0'], [0.37, '#45a9ee'], [0.58, '#7fd0fb'], [0.8, '#c4ecff'], [1, '#ffffff']];
function nowTColor(v) { return stopColor(NOW_T_STOPS, v); }
function nowRColor(v) { return stopColor(NOW_R_STOPS, v); }
function rainColor(v) { return stopColor(RAIN_STOPS, v); }

/* ---- satellite imagery: NASA GIBS tiles in geographic (EPSG:4326) tile matrices ----
   Every matrix starts at 180°W, 90°N, with tiles of 512 pixels that span 288 / 2^z degrees. Levels up to 7 come from the
   500 m Blue Marble (at night, the 2016 Black Marble).
   Levels 8 to 13 come from the cloud-free mosaic of Copernicus Sentinel-2 at 10 m that Mapterhorn serves as map tiles in Web Mercator
   (512 pixels, 2^z across the world): a lens can hold tiles of either layout. Should those tiles not answer, the page goes back to
   what it showed before them: the 30 m Landsat Global WELD mosaic of about 2000 from GIBS, levels 8 to 11, which covers land only. */
const GIBS_URL = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/';
const MAPTERHORN = 'https://tiles.mapterhorn.com/';
const IMAGERY = {
  day: [{ from: 0, to: 7, layer: 'BlueMarble_ShadedRelief_Bathymetry', tms: '500m', ext: 'jpeg', label: 'NASA Blue Marble', res: '500 m' },
    { from: 8, to: 13, merc: true, url: MAPTERHORN + 'imagery/', dir: 'mapterhorn/imagery/', ext: 'webp', label: 'Copernicus Sentinel-2', res: '10 m', under: true }],
  plain: [{ from: 0, to: 7, layer: 'BlueMarble_ShadedRelief_Bathymetry', tms: '500m', ext: 'jpeg', label: 'NASA Blue Marble', res: '500 m' },
    { from: 8, to: 11, layer: 'Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual', time: '1999-12-01', tms: '31.25m', ext: 'jpeg', label: 'Landsat, Global WELD', res: '30 m', sparse: true, under: true }],
  night: [{ from: 0, to: 7, layer: 'VIIRS_Black_Marble', time: '2016-01-01', tms: '500m', ext: 'png', label: 'NASA Black Marble 2016', res: '500 m' }]
};
const TILE = 512, BASE_Z = 2;
function tileSpan(z) { return 288 / Math.pow(2, z); }
function tileCols(z) { return Math.ceil(360 / tileSpan(z) - 1e-9); }
function tileRows(z) { return Math.ceil(180 / tileSpan(z) - 1e-9); }
function tileSource(mode, z) { const l = IMAGERY[mode]; for (let i = 0; i < l.length; i++) if (z >= l[i].from && z <= l[i].to) return l[i]; return null; }
function maxImageryLevel(mode) { const l = IMAGERY[mode]; return l[l.length - 1].to; }
function tileUrl(src, z, row, col, local) {
  if (src.merc) return (local ? local + src.dir : src.url) + z + '/' + col + '/' + row + '.' + src.ext;      /* map tiles are named by column, then row */
  if (local) return local + src.layer + '/' + z + '/' + row + '/' + col + '.' + src.ext;
  return GIBS_URL + src.layer + '/default/' + (src.time ? src.time + '/' : '') + src.tms + '/' + z + '/' + row + '/' + col + '.' + src.ext;
}
/* the block of tiles a lens holds around a point: first column (unwrapped, so it may run past the date line), first row, size */
function lensWindow(lon, lat, z, cols, rows) {
  const s = tileSpan(z), nC = tileCols(z), nR = tileRows(z), w = Math.min(cols, nC), h = Math.min(rows, nR);
  const c0 = Math.floor((lon + 180) / s - w / 2 + 0.5), r0 = Math.max(0, Math.min(nR - h, Math.floor((90 - lat) / s - h / 2 + 0.5)));
  return { z: z, c0: c0, r0: r0, cols: w, rows: h, nC: nC, nR: nR };
}
function wrapIdx(c, n) { return ((c % n) + n) % n; }
/* how far down the Web Mercator map a latitude lies: 0 at its top edge (85.05°N), 1 at its bottom */
function tileRowOf(lat) { const s = Math.sin(Math.max(-85.0511287798, Math.min(85.0511287798, lat)) * DEG); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
/* the window of a source at a level, in its own layout, with the place of the point in tiles (fx, fy) and the width of a tile in degrees of longitude */
function srcWindow(src, lon, lat, z, cols, rows) {
  if (!src || !src.merc) { const w = lensWindow(lon, lat, z, cols, rows), s = tileSpan(z); w.fx = (lon + 180) / s; w.fy = (90 - lat) / s; w.span = s; w.merc = false; return w; }
  const n = Math.pow(2, z), w = Math.min(cols, n), h = Math.min(rows, n), fx = (lon + 180) / 360 * n, fy = tileRowOf(lat) * n;
  return { z: z, c0: Math.floor(fx - w / 2 + 0.5), r0: Math.max(0, Math.min(n - h, Math.floor(fy - h / 2 + 0.5))), cols: w, rows: h, nC: n, nR: n, fx: fx, fy: fy, span: 360 / n, merc: true };
}
/* continuous level at which one tile pixel covers q screen pixels; degPerPx is the ground size of one CSS pixel in degrees */
function levelFor(degPerPx, q) { return Math.log2(288 / (TILE * degPerPx * q)); }
/* the tiles of the coarse base layer, fetched as soon as the page starts */
function baseTileList() { const out = []; for (let r = 0; r < tileRows(BASE_Z); r++) for (let c = 0; c < tileCols(BASE_Z); c++) out.push([BASE_Z, r, c]); return out; }
/* colour of a star from its temperature (an approximation of the black-body colour), toned toward white as the eye sees it */
function kelvinRGB(K) {
  const t = K / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.70 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = function (v) { return Math.max(0, Math.min(255, v)) / 255; };
  return [0.45 + 0.55 * c(r), 0.45 + 0.55 * c(g), 0.45 + 0.55 * c(b)];
}
/* Greenwich mean sidereal time in degrees: the right ascension overhead at longitude 0 */
function gmstDeg(ms) { const d = ms / 86400000 + 2440587.5 - 2451545.0; return ((280.46061837 + 360.98564736629 * d) % 360 + 360) % 360; }

const GLSL_NOISE = [
  'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
  'float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }',
  'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }',
  'float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), u.x), mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),',
  '             mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), u.x), mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), u.x), u.y), u.z); }',
  'float imod(float x, float y){ return x - y * floor(x / y + 1e-4); }',
  /* arctangent to about 1e-7 radians on every graphics chip: built-in asin and atan can be off by a kilometre on the ground */
  'float atanU(float a){ float o = 0.0; if (a > 0.2679492) { o = 0.5235988; a = (a * 1.7320508 - 1.0) / (1.7320508 + a); } float s = a * a; return o + a * (1.0 - s * (0.3333333 - s * (0.2 - s * (0.1428571 - s * 0.1111111)))); }',
  'float atan2A(float y, float x){ float ax = abs(x), ay = abs(y), mx = max(ax, ay), r = mx > 0.0 ? atanU(min(ax, ay) / mx) : 0.0; if (ay > ax) r = 1.5707963 - r; if (x < 0.0) r = 3.1415927 - r; return y < 0.0 ? -r : r; }'
].join('\n');

function createGlobe(canvas, A, stageEl) {
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x010205, 1);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const QUALITY = (Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4) ? 0.55 : 1;
  const SMALL = QUALITY < 1;
  const LC = SMALL ? 4 : 8, LR = 4;                                   /* tiles per lens: 4096 x 2048 pixels, or 2048 x 2048 on small screens */
  const tex = {
    night: makeTex(A.img.night, { aniso: Math.min(4, maxAniso) }), topo: makeTex(A.img.topo),
    pattern: makeTex(A.img.pattern, { mip: false }), precip: makeTex(A.img.precip, { mip: false }), mask: makeTex(A.img.mask, { mip: false })
  };
  /* the colour scales, four rows of one picture: local warming, change in rainfall, the temperature now (-60 to +60 degrees) and rain now.
     They share a picture because a graphics card commonly allows a fragment shader no more than 16, and the surface reads 15 already. */
  const lut = new Uint8Array(256 * 4 * 4);
  for (let i = 0; i < 256; i++) { [tempColor(-2 + 10 * i / 255), rainColor(-40 + 80 * i / 255), nowTColor(-60 + 120 * i / 255), nowRColor(i / 255)].forEach(function (c, r) { lut.set([c[0], c[1], c[2], 255], (r * 256 + i) * 4); }); }
  const cmap = new THREE.DataTexture(lut, 256, 4, THREE.RGBAFormat); cmap.minFilter = cmap.magFilter = THREE.LinearFilter; cmap.needsUpdate = true;
  const liveTex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); liveTex.needsUpdate = true; let liveOn = false;

  /* ---- particle trails are drawn into an equirectangular texture that the globe samples ---- */
  const TW = 2048, TH = 1024;
  const rtOpts = { depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false };
  let rtA = new THREE.WebGLRenderTarget(TW, TH, rtOpts), rtB = new THREE.WebGLRenderTarget(TW, TH, rtOpts);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fadeMat = new THREE.ShaderMaterial({
    uniforms: { tPrev: { value: null }, uFade: { value: 0.962 }, uFadeA: { value: 0.978 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tPrev; uniform float uFade, uFadeA; varying vec2 vUv; void main(){ vec4 c = texture2D(tPrev, vUv); gl_FragColor = max(vec4(c.rgb * uFade - 0.004, c.a * uFadeA - 0.003), vec4(0.0)); }'
  });
  const fadeScene = new THREE.Scene(); const fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat); fq.frustumCulled = false; fadeScene.add(fq);
  const lineScene = new THREE.Scene();
  const lineMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 aCol; varying vec4 vC; void main(){ vC = aCol; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor = vC; }'
  });

  function makeFlow(n, sample, o) {
    const lon = new Float32Array(n), lat = new Float32Array(n), age = new Float32Array(n), life = new Float32Array(n);
    const pos = new Float32Array(n * 6), col = new Float32Array(n * 8), uv = [0, 0];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
    const mesh = new THREE.LineSegments(geo, lineMat); mesh.frustumCulled = false; mesh.visible = false; lineScene.add(mesh);
    function spawn(i) {
      if (o.spawn) o.spawn(i, lon, lat); else { lon[i] = Math.random() * 360 - 180; lat[i] = Math.asin(2 * Math.random() - 1) / DEG; }
      age[i] = 0; life[i] = o.lifeMin + Math.random() * (o.lifeMax - o.lifeMin);
    }
    function hide(j) { pos[j] = pos[j + 3] = 3; pos[j + 1] = pos[j + 4] = 3; }
    for (let i = 0; i < n; i++) { spawn(i); age[i] = Math.random() * life[i]; }
    function step(active, gain) {
      const k = o.k, c = o.color, jit = o.jit || 0;
      for (let i = 0; i < n; i++) {
        const j = i * 6, q = i * 8;
        if (i >= active) { hide(j); continue; }
        const lo = lon[i], la = lat[i];
        const ok = sample(lo, la, uv), sp = Math.hypot(uv[0], uv[1]);
        if (!ok || age[i] > life[i] || sp < o.minSpeed) { spawn(i); hide(j); continue; }
        const f = o.gamma ? Math.pow(sp, o.gamma - 1) : 1;
        const cl = Math.max(Math.cos(la * DEG), 0.12);
        let nlo = lo + (uv[0] * f * k + (jit ? (Math.random() - 0.5) * jit : 0)) / cl;
        const nla = la + uv[1] * f * k + (jit ? (Math.random() - 0.5) * jit : 0);
        if (nla > 87 || nla < -87) { spawn(i); hide(j); continue; }
        let wrapped = false;
        if (nlo > 180) { nlo -= 360; wrapped = true; } else if (nlo < -180) { nlo += 360; wrapped = true; }
        if (wrapped) hide(j); else {
          const a = age[i] / life[i], env = Math.min(1, a * 6) * Math.min(1, (1 - a) * 4), g = o.intensity(sp) * env * gain;
          pos[j] = lo / 180; pos[j + 1] = la / 90; pos[j + 3] = nlo / 180; pos[j + 4] = nla / 90;
          if (o.density) { col[q] = col[q + 1] = col[q + 2] = col[q + 4] = col[q + 5] = col[q + 6] = 0; col[q + 3] = col[q + 7] = g; }
          else { col[q] = col[q + 4] = c[0] * g; col[q + 1] = col[q + 5] = c[1] * g; col[q + 2] = col[q + 6] = c[2] * g; col[q + 3] = col[q + 7] = 0; }
        }
        lon[i] = nlo; lat[i] = nla; age[i]++;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aCol.needsUpdate = true;
    }
    return { mesh: mesh, step: step, n: n };
  }

  const W = A.wind, Cu = A.cur;
  function sampleWind(lon, lat, out) {
    let x = lon + 180; if (x >= 360) x -= 360; if (x < 0) x += 360;
    const y = 90 - lat, x0 = Math.floor(x), y0 = Math.max(0, Math.min(179, Math.floor(y))), x1 = (x0 + 1) % 360, fx = x - x0, fy = y - y0;
    const i00 = y0 * 360 + x0, i01 = y0 * 360 + x1, i10 = i00 + 360, i11 = i01 + 360;
    out[0] = (W.u[i00] * (1 - fx) + W.u[i01] * fx) * (1 - fy) + (W.u[i10] * (1 - fx) + W.u[i11] * fx) * fy;
    out[1] = (W.v[i00] * (1 - fx) + W.v[i01] * fx) * (1 - fy) + (W.v[i10] * (1 - fx) + W.v[i11] * fx) * fy;
    return true;
  }
  function sampleCur(lon, lat, out) {
    let c = Math.floor((lon + 180) * 2); if (c >= 720) c -= 720; if (c < 0) c += 720;
    const r = Math.floor((90 - lat) * 2); if (r < 0 || r >= 360) return false;
    const i = r * 720 + c; if (!Cu.ok[i]) return false;
    out[0] = Cu.u[i]; out[1] = Cu.v[i]; return true;
  }
  const tmpUV = [0, 0];
  const wind = makeFlow(Math.round(11000 * QUALITY), sampleWind, { k: 0.011, lifeMin: 60, lifeMax: 170, minSpeed: 0.15, color: [0.66, 0.88, 1.0], intensity: function (s) { return 0.20 + 0.50 * Math.min(1, s / 14); } });
  const ocean = makeFlow(Math.round(11000 * QUALITY), sampleCur, {
    k: 0.24, gamma: 0.6, lifeMin: 110, lifeMax: 320, minSpeed: 0.012, color: [0.25, 1.0, 0.82], intensity: function (s) { return 0.14 + 0.70 * Math.min(1, s / 0.55); },
    spawn: function (i, lon, lat) { for (let t = 0; t < 24; t++) { lon[i] = Math.random() * 360 - 180; lat[i] = Math.asin(2 * Math.random() - 1) / DEG; if (sampleCur(lon[i], lat[i], tmpUV)) return; } }
  });
  /* CO2 plume sources: the largest cities of each country, sharing the national total by population */
  const srcLon = [], srcLat = [], srcShare = [], srcCountry = [];
  A.countries.countries.forEach(function (c, ci) { for (let q = 0; q + 2 < c.src.length; q += 3) { srcLon.push(c.src[q]); srcLat.push(c.src[q + 1]); srcShare.push(c.src[q + 2]); srcCountry.push(ci); } });
  const srcCdf = new Float32Array(srcLon.length); let srcOn = false;
  const plume = makeFlow(Math.round(10000 * QUALITY), sampleWind, {
    k: 0.012, jit: 0.2, lifeMin: 200, lifeMax: 520, minSpeed: 0.0, density: true, color: [1, 1, 1], intensity: function () { return 0.17 / Math.sqrt(QUALITY); },
    spawn: function (i, lon, lat) {
      if (!srcOn) { lon[i] = 0; lat[i] = 0; return; }
      const r = Math.random(); let lo = 0, hi = srcCdf.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (srcCdf[mid] < r) lo = mid + 1; else hi = mid; }
      const g1 = (Math.random() + Math.random() + Math.random() - 1.5) * 1.5, g2 = (Math.random() + Math.random() + Math.random() - 1.5) * 1.5;
      lat[i] = Math.max(-80, Math.min(80, srcLat[lo] + g1)); lon[i] = srcLon[lo] + g2 / Math.max(0.3, Math.cos(lat[i] * DEG));
      if (lon[i] > 180) lon[i] -= 360; if (lon[i] < -180) lon[i] += 360;
    }
  });

  /* ---- imagery: a coarse base for the whole globe, and three lenses of finer tiles around the point in view ----
     A lens holds a block of tiles of one level in a ring buffer: a tile always sits in slot (column mod LC, row mod LR),
     so the block can follow the view one column or row at a time. A small table per lens says which tile each slot holds
     and how far its reveal has run; the globe shader reads it to find the finest imagery at every pixel. */
  const blitMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vec2(vUv.x, 1.0 - vUv.y)).rgb, 1.0); }'
  });
  const blitScene = new THREE.Scene(), blitQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat); blitQuad.frustumCulled = false; blitScene.add(blitQuad);
  function blit(img, rt, x, y, w, h) {             /* draws an image (top row first) into a pixel rectangle of a render target, origin bottom left */
    const tx = new THREE.Texture(img); tx.flipY = false; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    blitMat.uniforms.t.value = tx;
    const ac = renderer.autoClear; renderer.autoClear = false;
    rt.viewport.set(x, y, w, h); renderer.setRenderTarget(rt); renderer.render(blitScene, ortho); renderer.setRenderTarget(null);
    rt.viewport.set(0, 0, rt.width, rt.height); renderer.autoClear = ac; tx.dispose();
  }
  const BW = tileCols(BASE_Z) * TILE, BH = Math.round(180 / tileSpan(BASE_Z) * TILE);
  const baseRT = new THREE.WebGLRenderTarget(BW, BH, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: Math.min(8, maxAniso) });
  (function () { const cc = new THREE.Color(); renderer.getClearColor(cc); renderer.setRenderTarget(baseRT); renderer.setClearColor(0x0d2446, 1); renderer.clear(); renderer.setRenderTarget(null); renderer.setClearColor(cc, 1); })();
  const img = { base: 0, baseFail: 0, baseReady: false, fallback: false, offline: false, ok: 0, fail: 0, mode: 'day', day: A.imagery === 'plain' ? 'plain' : 'day', list: A.imagery === 'plain' ? 'plain' : 'day', mercOk: 0, mercFail: 0, t0: performance.now() };      /* list: which sources are in use, 'plain' once the map tiles of the mosaic have not answered */
  const baseKeep = [];
  function drawBaseTile(bm, row, col) { blit(bm, baseRT, col * TILE, BH - (row + 1) * TILE, TILE, TILE); }
  function useFallback() {
    if (img.fallback) return; img.fallback = true;
    const im = new Image(); im.onload = function () {
      blit(im, baseRT, 0, 0, BW, BH); baseKeep.forEach(function (k) { drawBaseTile(k[0], k[1], k[2]); }); img.baseReady = true;
    }; im.onerror = function () { img.baseReady = true; }; im.src = A.fallbackDay || 'img/earth_day.jpg';
  }
  (A.baseTiles || []).forEach(function (t) {
    t.blob.then(function (b) { return createImageBitmap(b); }).then(function (bm) {
      drawBaseTile(bm, t.row, t.col); baseKeep.push([bm, t.row, t.col]); img.base++; img.ok++;
      if (img.base === A.baseTiles.length) { img.baseReady = true; baseKeep.forEach(function (k) { if (!img.fallback && k[0].close) k[0].close(); }); }
    }).catch(function () { img.baseFail++; img.fail++; if (img.baseFail === A.baseTiles.length) img.offline = true; useFallback(); });
  });
  if (!A.baseTiles || !A.baseTiles.length) useFallback();

  function makeLens() {
    const rt = new THREE.WebGLRenderTarget(LC * TILE, LR * TILE, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const data = new Float32Array(LC * LR * 4); data.fill(-1);
    const info = new THREE.DataTexture(data, LC, LR, THREE.RGBAFormat, THREE.FloatType); info.minFilter = info.magFilter = THREE.NearestFilter; info.needsUpdate = true;
    const slots = []; for (let i = 0; i < LC * LR; i++) slots.push({ key: null, url: null, col: 0, row: 0, state: 0, reveal: 0, prio: 0, ctrl: null });
    return { rt: rt, info: info, data: data, slots: slots, level: -1, src: null, win: null, u: new THREE.Vector4(0, 0, 0, 0), shown: 0 };
  }
  const lenses = [makeLens(), makeLens(), makeLens()];
  const blobs = new Map(); const BLOB_MAX = 400; let inFlight = 0; const MAXF = 6;
  function clearSlot(L, i) {
    const s = L.slots[i]; if (s.ctrl) { s.ctrl.abort(); s.ctrl = null; inFlight--; }
    s.key = null; s.url = null; s.state = 0; s.reveal = 0; L.data[i * 4] = L.data[i * 4 + 1] = L.data[i * 4 + 2] = -1; L.info.needsUpdate = true;
  }
  function assignLens(L, z) {
    for (let i = 0; i < L.slots.length; i++) clearSlot(L, i);
    L.level = z; L.src = z >= 0 ? tileSource(img.list, z) : null; L.win = null; L.shown = 0; L.u.set(0, 0, 0, 0);
  }
  function showTile(L, i, bm) {
    const s = L.slots[i], sc = i % LC, sr = Math.floor(i / LC);
    blit(bm, L.rt, sc * TILE, (LR - 1 - sr) * TILE, TILE, TILE); if (bm.close) bm.close();
    s.state = 3; s.reveal = 0.001; L.data[i * 4] = s.col; L.data[i * 4 + 1] = s.row; L.data[i * 4 + 2] = s.reveal; L.info.needsUpdate = true;
  }
  function isEmptyTile(bm) {                       /* the Landsat mosaic answers outside its coverage with a black tile */
    const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); return m < 12;
  }
  function loadSlot(L, i) {
    const s = L.slots[i], url = s.url, key = s.key, sparse = L.src && L.src.sparse;
    s.state = 2;
    function done(b) {
      if (s.key !== key) return;
      createImageBitmap(b).then(function (bm) {
        if (s.key !== key) { if (bm.close) bm.close(); return; }
        if (sparse && b.size < 9000 && isEmptyTile(bm)) { s.state = 4; if (bm.close) bm.close(); return; }
        showTile(L, i, bm);
      }).catch(function () { if (s.key === key) s.state = 4; });
    }
    if (blobs.has(url)) { const b = blobs.get(url); blobs.delete(url); blobs.set(url, b); done(b); return; }
    if (warming.has(url)) { warming.get(url).then(function (b) { if (b) done(b); else if (s.key === key) s.state = 1; }); return; }
    const ctrl = new AbortController(), merc = !!(L.src && L.src.merc); s.ctrl = ctrl; inFlight++;
    fetch(url, { signal: ctrl.signal, mode: 'cors' }).then(function (r) { if (!r.ok) { const e = new Error(String(r.status)); e.status = r.status; throw e; } return r.blob(); }).then(function (b) {
      if (s.ctrl === ctrl) { s.ctrl = null; inFlight--; }
      img.ok++; img.fail = 0; if (merc) { img.mercOk++; img.mercFail = 0; } blobs.set(url, b); if (blobs.size > BLOB_MAX) blobs.delete(blobs.keys().next().value);
      done(b);
    }).catch(function (e) {
      if (s.ctrl === ctrl) { s.ctrl = null; inFlight--; }
      if (e && e.name === 'AbortError') return;
      if (merc && e && e.status === 404) { if (s.key === key) { s.state = 4; s.retry = 0; } return; }      /* the mosaic has no tile here (open sea at a fine level): the coarser picture under it stays */
      if (s.key === key) { s.state = 4; s.retry = performance.now() + 15000; }
      if (merc) { if (++img.mercFail >= 6 && img.day === 'day') { img.day = 'plain'; if (img.mode === 'day') img.list = 'plain'; lensLevel = Math.min(lensLevel, maxImageryLevel('plain')); lenses.forEach(function (q) { if (q.src && q.src.merc) assignLens(q, -1); }); } return; }   /* the map tiles do not answer: back to the pictures of GIBS */
      img.fail++; if (img.fail > 10 && img.ok === 0) img.offline = true;
    });
  }
  /* before a flight lands, the tiles of its destination are fetched ahead, so the place comes in sharp on arrival */
  const warming = new Map(), warmQ = [];
  function warm(url) {
    inFlight++;
    const p = fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then(function (b) { img.ok++; blobs.set(url, b); if (blobs.size > BLOB_MAX) blobs.delete(blobs.keys().next().value); return b; })
      .catch(function () { return null; }).then(function (b) { inFlight--; warming.delete(url); return b; });
    warming.set(url, p);
  }
  function lensLevels(fine) {                     /* three levels around the need; under the land-only Landsat levels, the finest Blue Marble for the sea */
    const want = [], bm = tileSource(img.list, fine).under ? 7 : -1;
    if (bm > 0 && fine >= 9) want.push(bm, fine - 1, fine); else for (let z = Math.max(BASE_Z + 1, fine - 2); z <= fine; z++) want.push(z);
    return want;
  }
  function warmView(lon, lat, range) {
    warmQ.length = 0; if (img.offline) return;
    const dpp = range * 2 * Math.tan(camera.fov * DEG / 2) / height / DEG, top = maxImageryLevel(img.list);
    const fine = Math.max(BASE_Z, Math.min(top, Math.ceil(levelFor(dpp, SMALL ? 1.0 : 1.25) - 0.1)));
    if (fine <= BASE_Z) return;
    lensLevels(fine).forEach(function (z) {
      const src = tileSource(img.list, z), w = srcWindow(src, lon, lat, z, LC, LR), fx = w.fx, fy = w.fy, list = [];
      for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) { const uc = w.c0 + k, r = w.r0 + j; list.push([Math.hypot(uc + 0.5 - fx, (r + 0.5 - fy) * 1.3), tileUrl(src, z, r, wrapIdx(uc, w.nC), A.tileBase)]); }
      list.sort(function (a, b) { return a[0] - b[0]; }).slice(0, SMALL ? 8 : 18).forEach(function (t) { warmQ.push(t[1]); });
    });
  }
  let lensLevel = BASE_Z, lensCenter = [0, 0];
  function updateLenses(dt, lon, lat, degPerPx) {
    if (img.offline) { lenses.forEach(function (L) { if (L.level >= 0) assignLens(L, -1); }); return; }
    const top = maxImageryLevel(img.list), lc = levelFor(degPerPx, SMALL ? 1.0 : 1.25);
    const need = Math.ceil(lc - 0.1);
    if (need > lensLevel || lc < lensLevel - 1.25) lensLevel = need;                                  /* finer at once, coarser only past a margin */
    const fine = Math.max(BASE_Z, Math.min(top, lensLevel));
    /* three levels around the need; once the land-only Landsat levels are in use, one lens keeps the finest Blue Marble under them for the sea */
    const want = lensLevels(fine), free = [];
    lenses.forEach(function (L) { if (want.indexOf(L.level) < 0) free.push(L); });
    want.forEach(function (z) { if (!lenses.some(function (L) { return L.level === z; })) { const L = free.shift(); if (L) assignLens(L, z); } });
    free.forEach(function (L) { if (L.level >= 0) assignLens(L, -1); });
    lensCenter[0] = lon; lensCenter[1] = lat;
    const now = performance.now(); let queued = [];
    lenses.forEach(function (L) {
      if (L.level < 0 || !L.src) { L.u.set(0, 0, 0, 0); return; }
      const w = srcWindow(L.src, lon, lat, L.level, LC, LR), fx = w.fx, fy = w.fy;
      L.win = w; L.u.set(w.span, w.c0, w.nC, w.merc ? 2 : 1);                                          /* the fourth value tells the shader the layout: 1 degrees, 2 Web Mercator */
      let shown = 0;
      for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) {
        const uc = w.c0 + k, r = w.r0 + j, col = wrapIdx(uc, w.nC), i = wrapIdx(r, LR) * LC + wrapIdx(uc, LC), sl = L.slots[i];
        const key = L.level + '/' + r + '/' + col;
        if (sl.key !== key) { clearSlot(L, i); sl.key = key; sl.col = col; sl.row = r; sl.url = tileUrl(L.src, L.level, r, col, A.tileBase); sl.state = 1; }
        if (sl.state === 4 && sl.retry && now > sl.retry) { sl.retry = 0; sl.state = 1; }
        if (sl.state === 1) { sl.prio = Math.hypot(uc + 0.5 - fx, (r + 0.5 - fy) * 1.3) + (L.level - (fine - 2)) * 0.9; queued.push([L, i]); }
        if (sl.state === 3) {
          shown++;
          if (sl.reveal < 1) { sl.reveal = Math.min(1, sl.reveal + dt / (A.reduceMotion ? 0.15 : 0.9)); L.data[i * 4 + 2] = sl.reveal; L.info.needsUpdate = true; }
        }
      }
      L.shown = shown / (w.rows * w.cols);
    });
    while (inFlight < MAXF && warmQ.length) { const u = warmQ.shift(); if (!blobs.has(u) && !warming.has(u)) warm(u); }
    if (view.fly && view.fly.t < 0.82) return;     /* mid-flight the ground races past: wait, and let the destination load */
    if (inFlight < MAXF && queued.length) {
      queued.sort(function (a, b) { return a[0].slots[a[1]].prio - b[0].slots[b[1]].prio; });
      for (let q = 0; q < queued.length && inFlight < MAXF; q++) loadSlot(queued[q][0], queued[q][1]);
    }
  }

  /* ---- street map: three lenses of map tiles in Web Mercator, drawn by the street engine and laid over the imagery near the ground ----
     They work like the imagery lenses (ring buffers with a table of what each slot holds), but hold colour with transparency. */
  const SC = 4, SR = 4, STREET_MIN = 0.00012, STREET_ON = 0.0085, PATCH_ON = A.noPatch ? 0 : 0.028;
  const street = { svc: null, level: 0, want: false, down: 0, jobs: 0, cache: new Map(), vis: 0, shown: 0 };
  function makeStreetLens() {
    const rt = new THREE.WebGLRenderTarget(SC * STREETS.px, SR * STREETS.px, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const data = new Float32Array(SC * SR * 4); data.fill(-1);
    const info = new THREE.DataTexture(data, SC, SR, THREE.RGBAFormat, THREE.FloatType); info.minFilter = info.magFilter = THREE.NearestFilter; info.needsUpdate = true;
    const slots = []; for (let i = 0; i < SC * SR; i++) slots.push({ key: null, ck: null, col: 0, row: 0, state: 0, reveal: 0, prio: 0, job: 0, retry: 0 });
    return { rt: rt, info: info, data: data, slots: slots, level: -1, u: new THREE.Vector4(0, 0, 0, 0), o: new THREE.Vector2(0, 0), shown: 0 };
  }
  const sLenses = [makeStreetLens(), makeStreetLens(), makeStreetLens()];
  const blitPxMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vec2(vUv.x, 1.0 - vUv.y)); gl_FragColor = vec4(c.rgb * c.a, c.a); }'
  });
  function clearStreetSlot(L, i) {
    const s = L.slots[i]; if (s.job) { street.svc.cancel(s.job); s.job = 0; street.jobs--; }
    s.key = null; s.state = 0; s.reveal = 0; L.data[i * 4] = L.data[i * 4 + 1] = L.data[i * 4 + 2] = -1; L.info.needsUpdate = true;
  }
  function assignStreetLens(L, z) { for (let i = 0; i < L.slots.length; i++) clearStreetSlot(L, i); L.level = z; L.shown = 0; L.u.set(0, 0, 0, 0); }
  function showStreetTile(L, i, px, quick) {       /* pixels as the engine drew them, top row first, colour not yet multiplied by its transparency */
    const s = L.slots[i], sc = i % SC, sr = Math.floor(i / SC), T = STREETS.px;
    const tx = new THREE.DataTexture(px, T, T, THREE.RGBAFormat, THREE.UnsignedByteType); tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true;
    blitPxMat.uniforms.t.value = tx; blitQuad.material = blitPxMat;
    const ac = renderer.autoClear; renderer.autoClear = false;
    L.rt.viewport.set(sc * T, (SR - 1 - sr) * T, T, T); renderer.setRenderTarget(L.rt); renderer.render(blitScene, ortho); renderer.setRenderTarget(null);
    L.rt.viewport.set(0, 0, L.rt.width, L.rt.height); renderer.autoClear = ac; blitQuad.material = blitMat; tx.dispose();
    s.state = 3; s.reveal = quick ? 0.7 : 0.001; L.data[i * 4] = s.col; L.data[i * 4 + 1] = s.row; L.data[i * 4 + 2] = s.reveal; L.info.needsUpdate = true;
  }
  function loadStreetSlot(L, i) {
    const s = L.slots[i], key = s.key;
    if (street.cache.has(s.ck)) { const px = street.cache.get(s.ck); street.cache.delete(s.ck); street.cache.set(s.ck, px); showStreetTile(L, i, px, true); return; }
    s.state = 2; street.jobs++;
    s.job = street.svc.request(L.level, s.col, s.row, s.prio, function (px) {
      if (s.key !== key) return;                    /* the slot moved on; its job was cancelled and counted then */
      s.job = 0; street.jobs--;
      if (!px) { s.state = 4; s.retry = performance.now() + 8000; return; }
      street.cache.set(s.ck, px); if (street.cache.size > (SMALL ? 20 : 40)) street.cache.delete(street.cache.keys().next().value);
      showStreetTile(L, i, px, false);
    });
  }
  function updateStreets(dt, lon, lat, mPerPx) {
    const svc = street.svc, now = performance.now();
    if (svc && svc.errors >= 6 && !street.down) street.down = now + 60000;      /* the map server is not answering: stay with the imagery, try again in a minute */
    if (street.down && now > street.down) { street.down = 0; svc.errors = 0; }
    if (svc && svc.failed && view.range < 0.06 && now > (street.retryAt || 0)) { if (street.retryAt) svc.retry(); street.retryAt = now + 30000; }
    const usable = !!svc && svc.ok && !street.down && !img.offline && img.mode === 'day';
    if (!usable) street.want = false; else if (view.range < STREET_ON) street.want = true; else if (view.range > STREET_ON * 1.3) street.want = false;
    const want = [];
    if (street.want) {
      const lc = streetLevelFor(mPerPx, lat, SMALL ? 1.15 : 0.9), need = Math.ceil(lc - 0.1);
      if (need > street.level || lc < street.level - 1.25) street.level = need;
      const fine = Math.max(STREETS.minZ, Math.min(STREETS.maxZ, street.level));
      for (let z = Math.max(STREETS.minZ, fine - 2); z <= fine; z++) want.push(z);
    }
    const free = []; sLenses.forEach(function (L) { if (want.indexOf(L.level) < 0) free.push(L); });
    want.forEach(function (z) { if (!sLenses.some(function (L) { return L.level === z; })) { const L = free.shift(); if (L) assignStreetLens(L, z); } });
    free.forEach(function (L) { if (L.level >= 0) assignStreetLens(L, -1); });
    const queued = []; let best = 0;
    sLenses.forEach(function (L) {
      if (L.level < 0) { L.u.set(0, 0, 0, 0); return; }
      const w = streetWindow(lon, lat, L.level, SC, SR);
      L.u.set(w.n / (2 * Math.PI), w.c0, w.r0, 1); L.o.set(w.ax - w.c0, w.ay - w.r0);
      let shown = 0;
      for (let j = 0; j < w.rows; j++) for (let k = 0; k < w.cols; k++) {
        const uc = w.c0 + k, r = w.r0 + j, i = wrapIdx(r, SR) * SC + wrapIdx(uc, SC), sl = L.slots[i], key = L.level + '/' + uc + '/' + r;
        if (sl.key !== key) { clearStreetSlot(L, i); sl.key = key; sl.ck = L.level + '/' + wrapIdx(uc, w.n) + '/' + r; sl.col = uc; sl.row = r; sl.state = 1; }
        if (sl.state === 4 && now > sl.retry) sl.state = 1;
        if (sl.state === 1) { sl.prio = Math.hypot(uc + 0.5 - w.ax, r + 0.5 - w.ay) + (L.level - want[0]) * 0.9; queued.push([L, i]); }
        if (sl.state === 3) {
          shown++;
          if (sl.reveal < 1) { sl.reveal = Math.min(1, sl.reveal + dt / (A.reduceMotion ? 0.15 : 0.8)); L.data[i * 4 + 2] = sl.reveal; L.info.needsUpdate = true; }
        }
      }
      L.shown = shown / (w.rows * w.cols); if (L.shown > 0.3) best = Math.max(best, L.level);
    });
    street.shown = best;
    if (view.fly && view.fly.t < 0.82) return;
    if (queued.length && street.jobs < 5) {
      queued.sort(function (a, b) { return a[0].slots[a[1]].prio - b[0].slots[b[1]].prio; });
      for (let q = 0; q < queued.length && street.jobs < 5; q++) loadStreetSlot(queued[q][0], queued[q][1]);
    }
  }

  /* ---- the relief of the ground (src/relief.js): two lenses of heights around the point in view, for the ground patch and the buildings ---- */
  const relief = createRelief({ THREE: THREE, base: A.tileBase || '', small: SMALL, off: !!A.noRelief });
  let relHold = 1, relK = 0;                        /* how much relief is drawn now: 0 none, 1 true to scale, more when it is exaggerated from high up */
  function lift(lon, lat) { return relK > 0 ? relief.at(lon, lat) * relK / RELIEF.earth : 0; }      /* how far the ground at a place is drawn above the level of the point in view, in Earth radii */

  /* ---- globe surface ---- */
  const U = {
    tBase: { value: baseRT.texture }, tNight: { value: tex.night }, tTopo: { value: tex.topo }, tPattern: { value: tex.pattern }, tPrecip: { value: tex.precip }, tMask: { value: tex.mask },
    tCmap: { value: cmap }, tLive: { value: liveTex }, uLiveN: { value: new THREE.Vector2(1, 1) }, uMode: { value: 1 }, tTrail: { value: rtA.texture }, uSun: { value: new THREE.Vector3(1, 0.4, 0.6).normalize() }, uCam: { value: new THREE.Vector3() },
    uT: { value: 1.4 }, uNight: { value: 0 }, uTrailOn: { value: 1 }, uIceOn: { value: 1 }, uIceR: { value: 0.2 },
    uIceC: { value: ll2v(-75, 84.5, 1) }, uPlume: { value: new THREE.Vector3(0.80, 0.52, 1.0) },
    tL0: { value: lenses[0].rt.texture }, tL1: { value: lenses[1].rt.texture }, tL2: { value: lenses[2].rt.texture },
    tI0: { value: lenses[0].info }, tI1: { value: lenses[1].info }, tI2: { value: lenses[2].info },
    uL0: { value: new THREE.Vector4() }, uL1: { value: new THREE.Vector4() }, uL2: { value: new THREE.Vector4() }, uLs: { value: new THREE.Vector3() },
    uOpen: { value: 0 }, uOpenAx: { value: new THREE.Vector3(1, 0, 0) }, uData: { value: 0 }, uBump: { value: 1.3 }, uAtmH: { value: 0.0095 }, uHazeK: { value: 5.5 },
    tS0: { value: sLenses[0].rt.texture }, tS1: { value: sLenses[1].rt.texture }, tS2: { value: sLenses[2].rt.texture },
    tJ0: { value: sLenses[0].info }, tJ1: { value: sLenses[1].info }, tJ2: { value: sLenses[2].info },
    uS0: { value: new THREE.Vector4() }, uS1: { value: new THREE.Vector4() }, uS2: { value: new THREE.Vector4() },
    uO0: { value: new THREE.Vector2() }, uO1: { value: new THREE.Vector2() }, uO2: { value: new THREE.Vector2() },
    uStreet: { value: 0 }, uStreetBg: { value: 0 }, uFog: { value: 0 }, uA: { value: new THREE.Vector4(0, 1, 0, 0) },
    tR0: { value: relief.lens[0].tex }, tR1: { value: relief.lens[1].tex }, uR0: { value: relief.lens[0].u }, uR1: { value: relief.lens[1].u }, uRo0: { value: relief.lens[0].o }, uRo1: { value: relief.lens[1].o },
    uRb: { value: new THREE.Vector4(0, 0, 0, 0) }, uRm: { value: new THREE.Vector2(1, 1) }, uRs: { value: new THREE.Vector2(1, 0) }
  };
  /* The surface shader comes in two builds. The globe build draws the whole Earth with its data layers. The patch build draws the
     ground near the camera once it is close: there the data layers have lifted, and the street map takes their place. */
  function surfaceShader(patch) {
    const G = function (s) { return patch ? null : s; }, P = function (s) { return patch ? s : null; };
    return [
      '#define LC ' + LC.toFixed(1), '#define LR ' + LR.toFixed(1), '#define SC ' + SC.toFixed(1), '#define SR ' + SR.toFixed(1),
      'uniform sampler2D tBase, tL0, tL1, tL2, tI0, tI1, tI2;',
      G('uniform sampler2D tNight, tTopo, tPattern, tPrecip, tMask, tCmap, tLive, tTrail; uniform vec2 uLiveN;'),
      P('uniform sampler2D tS0, tS1, tS2, tJ0, tJ1, tJ2; uniform vec4 uS0, uS1, uS2; uniform vec2 uO0, uO1, uO2; uniform float uStreet, uStreetBg, uFog; varying vec2 vM; varying vec3 vV;'),
      'uniform vec4 uL0, uL1, uL2; uniform vec3 uLs, uSun, uCam, uIceC, uPlume, uOpenAx;',
      'uniform float uT, uMode, uNight, uTrailOn, uIceOn, uIceR, uOpen, uData, uBump, uAtmH, uHazeK; varying vec2 vUv; varying vec3 vW;',
      GLSL_NOISE,
      P(RELIEF_GLSL), P(RELIEF_GLSL_SLOPE), P('uniform vec2 uRs;'),
      /* one lens: the tile under this point, if the lens holds it, faded where it would be minified, revealed by its dissolve */
      'vec4 lensAt(sampler2D atlas, sampler2D info, vec4 L, float sparse, vec2 ll, float dpp, inout float glow){',
      '  if (L.w < 0.5) return vec4(0.0);',
      '  float fx = (ll.x + 180.0) / L.x, fy = L.w > 1.5 ? (0.5 - log(tan(0.78539816 + radians(clamp(ll.y, -85.0, 85.0)) * 0.5)) / 6.28318531) * (360.0 / L.x) : (90.0 - ll.y) / L.x;',
      '  float c = imod(floor(fx), L.z), r = floor(fy), d = imod(c - L.y, L.z);',
      '  if (d > LC - 0.5) return vec4(0.0);',
      '  ivec2 s = ivec2(int(imod(L.y + d, LC) + 0.5), int(imod(r, LR) + 0.5));',
      '  vec4 inf = texelFetch(info, s, 0);',
      '  if (inf.z <= 0.0 || abs(inf.x - c) > 0.5 || abs(inf.y - r) > 0.5) return vec4(0.0);',
      '  vec2 f = clamp(vec2(fx - floor(fx), fy - r), vec2(0.5 / 512.0), vec2(1.0 - 0.5 / 512.0));',
      '  vec3 col = textureLod(atlas, vec2((float(s.x) + f.x) / LC, 1.0 - (float(s.y) + f.y) / LR), 0.0).rgb;',
      '  float a = 1.0 - smoothstep(1.35, 2.7, dpp * 512.0 / L.x);',
      '  if (sparse > 0.5) a *= smoothstep(0.012, 0.035, max(col.r, max(col.g, col.b)));',
      '  if (inf.z < 0.999) {',
      '    float th = 0.52 * length(f - 0.5) * 1.414 + 0.48 * vnoise(vec2(fx, fy) * 7.0);',
      '    float k = inf.z * 1.3 - 0.15;',
      '    float vis = smoothstep(th - 0.035, th + 0.035, k);',
      '    glow += a * exp(-pow((k - th) / 0.045, 2.0)) * (1.0 - inf.z);',
      '    a *= vis;',
      '  }',
      '  return vec4(col, a);',
      '}',
      /* one street lens: m is the Mercator offset of this point from the point in view, exact to millimetres; a finer lens replaces a coarser one */
      P('void streetAt(sampler2D atlas, sampler2D info, vec4 S, vec2 O, vec2 m, inout vec4 st, inout float cov, inout float glow){'),
      P('  if (S.w < 0.5) return;'),
      P('  vec2 f = vec2(m.x, -m.y) * S.x + O, t = floor(f);'),
      P('  if (t.x < 0.0 || t.y < 0.0 || t.x > SC - 0.5 || t.y > SR - 0.5) return;'),
      P('  float c = S.y + t.x, r = S.z + t.y;'),
      P('  ivec2 s = ivec2(int(imod(c, SC) + 0.5), int(imod(r, SR) + 0.5));'),
      P('  vec4 inf = texelFetch(info, s, 0);'),
      P('  if (inf.z <= 0.0 || abs(inf.x - c) > 0.5 || abs(inf.y - r) > 0.5) return;'),
      P('  vec2 q = clamp(f - t, vec2(0.5 / 512.0), vec2(1.0 - 0.5 / 512.0));'),
      P('  vec4 tx = textureLod(atlas, vec2((float(s.x) + q.x) / SC, 1.0 - (float(s.y) + q.y) / SR), 0.0);'),
      P('  float a = 1.0 - smoothstep(1.7, 3.3, max(length(dFdx(f)), length(dFdy(f))) * 512.0);'),
      P('  if (inf.z < 0.999) {'),
      P('    float th = 0.52 * length(q - 0.5) * 1.414 + 0.48 * vnoise((vec2(s) + q) * 7.0);'),
      P('    float k = inf.z * 1.3 - 0.15;'),
      P('    glow += a * exp(-pow((k - th) / 0.045, 2.0)) * (1.0 - inf.z);'),
      P('    a *= smoothstep(th - 0.035, th + 0.035, k);'),
      P('  }'),
      P('  st = mix(st, tx, a); cov = mix(cov, 1.0, a);'),
      P('}'),
      'void main(){',
      '  vec3 P = normalize(vW);',
      P('  if (dot(P, uCam) < 0.9999995) discard;'),
      '  float lat = degrees(atan2A(P.y, length(P.xz))), lon = degrees(atan2A(-P.z, P.x)); vec2 ll = vec2(lon, lat);',
      '  vec2 uvP = vec2((lon + 180.0) / 360.0, (lat + 90.0) / 180.0), gx = dFdx(vUv), gy = dFdy(vUv);',
      P('  gx = clamp(gx, vec2(-0.01), vec2(0.01)); gy = clamp(gy, vec2(-0.01), vec2(0.01));'),
      '  float dpp = length(fwidth(vW)) * 57.2958;',
      G('  vec3 dayB = textureGrad(tBase, uvP, gx, gy).rgb, nightB = (uNight > 0.5 || uOpen < 0.999) ? textureGrad(tNight, uvP, gx, gy).rgb : vec3(0.0);'),
      G('  float glow = 0.0; vec3 im = uNight > 0.5 ? nightB : dayB; vec4 l;'),
      P('  vec3 dayB = textureGrad(tBase, uvP, gx, gy).rgb; float glow = 0.0; vec3 im = dayB; vec4 l;'),
      '  l = lensAt(tL0, tI0, uL0, uLs.x, ll, dpp, glow); im = mix(im, l.rgb, l.a);',
      '  l = lensAt(tL1, tI1, uL1, uLs.y, ll, dpp, glow); im = mix(im, l.rgb, l.a);',
      '  l = lensAt(tL2, tI2, uL2, uLs.z, ll, dpp, glow); im = mix(im, l.rgb, l.a);',
      G('  float e = 1.0 / 2048.0;'),
      G('  float hx = texture2D(tTopo, vUv + vec2(e, 0.0)).r - texture2D(tTopo, vUv - vec2(e, 0.0)).r;'),
      G('  float hy = texture2D(tTopo, vUv + vec2(0.0, e)).r - texture2D(tTopo, vUv - vec2(0.0, e)).r;'),
      G('  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), P) + vec3(1e-5, 0.0, 0.0)); vec3 north = cross(P, east);'),
      G('  vec3 nb = normalize(P - uBump * (hx * east + hy * north));'),
      P('  vec3 nb = P;'),
      '  float diff = clamp(dot(nb, uSun), 0.0, 1.0); float lit = 0.58 + 0.60 * diff;',
      G('  vec3 col = uNight > 0.5 ? im * 1.25 + dayB * 0.03 : im * lit;'),
      P('  vec3 col = im * lit;'),
      /* the data veil: overlays thin out in an organic pattern as the camera comes close, and return as it pulls away */
      G('  float dv = uData;'),
      G('  if (uData > 0.001 && uData < 0.999) { float dn = vnoise3(P * 9.0) * 0.62 + vnoise3(P * 33.0) * 0.38; dv = smoothstep(dn - 0.1, dn + 0.1, uData * 1.22 - 0.11); }'),
      G('  float lum = dot(col, vec3(0.299, 0.587, 0.114)); vec3 tc = vec3(0.0); float a = 0.0;'),
      G('  float keep = 0.0;'),
      G('  if (uMode > 2.5) {'),                              /* the weather now: a value at every grid point of the model, the first row at the North Pole */
      G('    vec4 lv = texture2D(tLive, vec2(vUv.x + 0.5 / uLiveN.x, ((1.0 - vUv.y) * (uLiveN.y - 1.0) + 0.5) / uLiveN.y));'),
      G('    if (uMode > 3.5) {'),                            /* cloud as a white veil, and over it what falls: rain in blue, snow in rose (#ff9fb8: told from every blue of the rain, from the white of the cloud and from the purple of the plumes, also by eyes that confuse red and green) */
      G('      float cl = smoothstep(0.10, 0.92, lv.b) * 0.80, ra = smoothstep(0.04, 0.15, lv.g) * 0.94;'),
      G('      tc = mix(vec3(0.95, 0.97, 1.0), mix(texture2D(tCmap, vec2(lv.g, 0.875)).rgb, vec3(1.0, 0.624, 0.722), lv.a * 0.92), ra); a = cl + ra * (1.0 - cl); keep = 1.0;'),
      G('    } else { tc = texture2D(tCmap, vec2(lv.r, 0.625)).rgb; a = 0.82; }'),
      G('  } else if (uMode > 1.5) {'),
      G('    vec4 pp = texture2D(tPrecip, vUv); float dP = (pp.r * 40.0 - 20.0) * uT;'),
      G('    tc = texture2D(tCmap, vec2(clamp((dP + 40.0) / 80.0, 0.0, 1.0), 0.375)).rgb;'),
      G('    a = smoothstep(1.5, 9.0, abs(dP)) * 0.86 * mix(0.28, 1.0, smoothstep(0.66, 0.80, pp.g));'),
      G('  } else if (uMode > 0.5) {'),
      G('    float dT = texture2D(tPattern, vUv).r * 4.0 * uT;'),
      G('    tc = texture2D(tCmap, vec2(clamp((dT + 2.0) / 10.0, 0.0, 1.0), 0.125)).rgb;'),
      G('    a = smoothstep(0.15, 2.3, abs(dT)) * 0.84;'),
      G('  }'),
      G('  col = mix(col, tc * mix(0.50 + 0.85 * lum, 0.92, keep) * (0.80 + 0.35 * diff), a * dv);'),
      G('  float land = texture2D(tMask, vUv).r; float ang = acos(clamp(dot(P, uIceC), -1.0, 1.0));'),
      G('  float ice = (1.0 - smoothstep(uIceR - 0.035, uIceR + 0.02, ang)) * (1.0 - smoothstep(0.35, 0.65, land)) * uIceOn * step(0.001, uIceR);'),
      G('  col = mix(col, vec3(0.88, 0.94, 1.0) * (0.70 + 0.36 * diff), ice * 0.88 * dv);'),
      G('  vec2 px = vec2(1.0 / 2048.0, 1.0 / 1024.0);'),
      G('  vec4 tr = texture2D(tTrail, vUv) * 0.52 + (texture2D(tTrail, vUv + vec2(px.x, 0.0)) + texture2D(tTrail, vUv - vec2(px.x, 0.0)) + texture2D(tTrail, vUv + vec2(0.0, px.y)) + texture2D(tTrail, vUv - vec2(0.0, px.y))) * 0.24;'),
      G('  tr *= uTrailOn * dv * dv; float pl = 1.0 - exp(-2.8 * tr.a);'),
      G('  col = mix(col, uPlume * (0.74 + 0.36 * diff), pl * 0.76);'),
      G('  col = 1.0 - (1.0 - col) * (1.0 - clamp(tr.rgb * 1.5, 0.0, 1.0));'),
      /* the opening: day breaks over the night side, a warm terminator sweeping from east to west */
      G('  if (uOpen < 0.999) {'),
      G('    float sw = dot(P, uOpenAx) + (vnoise3(P * 4.0) - 0.5) * 0.22, edge = mix(1.3, -1.3, uOpen);'),
      G('    col = mix(nightB * 1.25, col, smoothstep(edge - 0.1, edge + 0.1, sw));'),
      G('    col += vec3(1.0, 0.55, 0.22) * exp(-pow((sw - edge) / 0.075, 2.0)) * 0.6 * (1.0 - uOpen * 0.5);'),
      G('  }'),
      '  col += glow * vec3(0.55, 0.86, 1.0) * 0.6;',
      /* the street map: the photograph darkens into the map's ground, and roads, water and buildings are laid over it */
      P('  if (uStreet > 0.002) {'),
      P('    vec4 st = vec4(0.0); float cov = 0.0, sg = 0.0;'),
      P('    streetAt(tS0, tJ0, uS0, uO0, vM, st, cov, sg); streetAt(tS1, tJ1, uS1, uO1, vM, st, cov, sg); streetAt(tS2, tJ2, uS2, uO2, vM, st, cov, sg);'),
      P('    col = mix(col, vec3(0.039, 0.071, 0.125) + col * 0.10, cov * uStreetBg * uStreet);'),
      P('    col = col * (1.0 - st.a * uStreet) + st.rgb * uStreet;'),
      P('    col += sg * vec3(0.55, 0.86, 1.0) * 0.5 * uStreet;'),
      P('  }'),
      /* the relief is lit from the north-west, as maps are: slopes that face the light are brighter, those that face away darker */
      P('  if (uRb.w > 0.0 && uRs.y > 0.001) { vec2 sl = reliefSlope(vM) * uRs.x; float sh = dot(normalize(vec3(-sl, 1.0)), vec3(-0.5, 0.5, 0.7071)) / 0.7071; col *= clamp(mix(1.0, sh, uRs.y), 0.40, 1.6); }'),
      /* air between the camera and the ground: an exponential atmosphere, thicker along slant paths and toward the limb */
      '  vec3 tc2 = uCam - vW; vec3 vd = normalize(tc2); float mu = max(dot(P, vd), 0.0);',
      '  float camH = max(length(uCam) - 1.0, 0.0);',
      '  float od = uAtmH * (1.0 - exp(-camH / uAtmH)) / (mu + 0.03);',
      '  float haze = 1.0 - exp(-od * uHazeK);',
      '  vec3 hz = vec3(0.30, 0.54, 1.0) * (0.32 + 0.8 * clamp(dot(P, uSun) * 0.6 + 0.45, 0.0, 1.0)) * (uNight > 0.5 ? 0.28 : 1.0);',
      '  col = mix(col, hz, clamp(haze, 0.0, 0.92));',
      /* close to the ground the far distance fades into the air, as it does from a low-flying aircraft */
      P('  if (uFog > 0.002) { float fd = length(vV) / max(camH, 1e-6); col = mix(col, hz * 0.55, uFog * (1.0 - exp(-pow(fd / 7.0, 2.0)))); }'),
      '  gl_FragColor = vec4(col, 1.0);',
      '}'].filter(function (l) { return l !== null; }).join('\n');
  }
  const globeMat = new THREE.ShaderMaterial({
    uniforms: U, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: surfaceShader(false)
  });
  /* a light mesh for the whole globe, a dense one when the horizon is close enough for its facets to show */
  const globeGeoFar = new THREE.SphereGeometry(1, 160, 100), globeGeoNear = new THREE.SphereGeometry(1, SMALL ? 224 : 320, SMALL ? 140 : 200);
  const globe = new THREE.Mesh(globeGeoFar, globeMat); scene.add(globe);

  /* ---- the ground patch: the exact sphere around the point in view, for close range ----
     Near the ground a globe of single-precision numbers is too coarse: its vertices and its longitudes come in steps of about half a
     metre. The patch is a fan of rings around the point in view, stored relative to that point (east, north, up, in Earth radii), so
     positions near the centre are exact to millimetres. Its vertex shader also works out, from those small numbers alone, how far
     each vertex lies from the centre in Web Mercator, which is what places the street map. */
  const PATCH_M = SMALL ? 64 : 160, PATCH_G = SMALL ? 1.11 : 1.07;       /* points to a ring, and how fast the rings widen: fine enough for hills to keep their shape */
  const patchGeo = (function () {
    const M = PATCH_M, g = PATCH_G, s0 = 4e-7, sMax = 0.30, rings = Math.ceil(Math.log(sMax / s0) / Math.log(g)) + 1;
    const pos = new Float32Array((1 + rings * M) * 3), idx = new Uint16Array((M + (rings - 1) * M * 2) * 3); let q = 0;
    for (let i = 0; i < rings; i++) {
      const s = Math.min(sMax, s0 * Math.pow(g, i)), sn = Math.sin(s), up = -2 * Math.pow(Math.sin(s / 2), 2);
      for (let j = 0; j < M; j++) { const th = 2 * Math.PI * j / M, k = (1 + i * M + j) * 3; pos[k] = sn * Math.sin(th); pos[k + 1] = sn * Math.cos(th); pos[k + 2] = up; }
    }
    for (let j = 0; j < M; j++) { idx[q++] = 0; idx[q++] = 1 + (j + 1) % M; idx[q++] = 1 + j; }
    for (let i = 0; i + 1 < rings; i++) for (let j = 0; j < M; j++) {
      const a = 1 + i * M + j, b = 1 + i * M + (j + 1) % M, c = a + M, d = b + M;
      idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); return geo;
  })();
  const patchMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: [
      'uniform vec4 uA; varying vec2 vUv; varying vec3 vW; varying vec2 vM; varying vec3 vV;',
      RELIEF_GLSL,
      'void main(){',
      '  vec3 p = position;',
      /* uA: sine and cosine of the latitude in view, then its longitude and latitude in radians */
      '  float xr = (1.0 + p.z) * uA.y - p.y * uA.x, rho = sqrt(xr * xr + p.x * p.x);',
      '  float t = p.x / max(abs(xr), 1e-9), dl = (xr > 0.0 && abs(t) < 0.05) ? t * (1.0 - t * t * (0.3333333 - t * t * 0.2)) : atan(p.x, xr);',
      '  float d = (p.z * uA.x + p.y * uA.y) / max(rho * uA.y, 1e-9);',
      '  float my = abs(d) < 0.05 ? d * (1.0 - d * d * (0.1666667 - d * d * 0.075)) : sign(d) * log(abs(d) + sqrt(d * d + 1.0));',
      '  vM = vec2(dl, clamp(my, -8.0, 8.0));',
      /* the ground rises along the line from the Earth's centre, by the height read from a copy of the heights as coarse as the mesh is here */
      '  vec4 w = modelMatrix * vec4(p, 1.0);',
      '  float rel = reliefM(vM, log2(max(1.0, length(p.xy) * ' + (RELIEF.earth * Math.max(PATCH_G - 1, 2 * Math.PI / PATCH_M) * 0.8).toFixed(1) + ' / uRm.x))) * uRb.w;',
      '  w.xyz += normalize(w.xyz) * rel; vW = w.xyz;',
      '  vec4 mv = viewMatrix * w; vV = mv.xyz; gl_Position = projectionMatrix * mv;',
      '  float la = asin(clamp((1.0 + p.z) * uA.x + p.y * uA.y, -1.0, 1.0));',
      '  vUv = vec2((uA.z + dl) / 6.2831853 + 0.5, la / 3.1415927 + 0.5);',
      '}'].join('\n'),
    fragmentShader: surfaceShader(true)
  });
  const patch = new THREE.Mesh(patchGeo, patchMat); patch.frustumCulled = false; patch.matrixAutoUpdate = false; patch.renderOrder = -1; patch.visible = false; scene.add(patch);

  /* ---- atmosphere: single scattering through an exponential shell, drawn where it is seen against space ---- */
  const ATM_R = 1.075;
  const atmMat = new THREE.ShaderMaterial({
    uniforms: { uCam: U.uCam, uSun: U.uSun, uH: U.uAtmH, uK: { value: 34 }, uGain: { value: 1.25 }, uNight: U.uNight, uOpen: U.uOpen },
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: [
      'uniform vec3 uCam, uSun; uniform float uH, uK, uGain, uNight, uOpen; varying vec3 vW;',
      'vec2 rs(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c; if (h < 0.0) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b - h, -b + h); }',
      'void main(){',
      '  vec3 d = normalize(vW - uCam);',
      '  vec2 ta = rs(uCam, d, ' + ATM_R.toFixed(3) + '); float t0 = max(ta.x, 0.0), t1 = ta.y;',
      '  vec2 tp = rs(uCam, d, 1.0); if (tp.x > 0.0) t1 = min(t1, tp.x);',
      '  if (t1 <= t0) discard;',
      '  float ds = (t1 - t0) / 9.0, od = 0.0, sum = 0.0;',
      '  for (int i = 0; i < 9; i++) {',
      '    vec3 p = uCam + d * (t0 + ds * (float(i) + 0.5));',
      '    float rho = exp(-(length(p) - 1.0) / uH) * ds;',
      '    od += rho;',
      '    float lit = smoothstep(-0.28, 0.42, dot(normalize(p), uSun));',
      '    sum += rho * lit * exp(-od * uK * 0.55);',
      '  }',
      '  vec3 c = 1.0 - exp(-vec3(0.26, 0.52, 1.0) * sum * uK * uGain);',
      '  c *= mix(0.3, 1.0, uOpen) * (uNight > 0.5 ? 0.3 : 1.0);',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'].join('\n')
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(ATM_R, 128, 80), atmMat); atmo.renderOrder = 2; scene.add(atmo);

  /* ---- the sky: NASA's Deep Star Maps 2020, turned to the real sidereal time ---- */
  const GMST0 = gmstDeg(Date.now()), skyU = { tSky: { value: null }, uGMST: { value: GMST0 * DEG }, uGain: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: [
      'uniform sampler2D tSky; uniform float uGMST, uGain; varying vec3 vD;',
      'void main(){',
      '  vec3 d = normalize(vD); float dec = asin(clamp(d.y, -1.0, 1.0)), lonE = atan(-d.z, d.x);',
      '  float u = 0.5 - (lonE + uGMST) / 6.2831853, v = 0.5 + dec / 3.1415927;',
      '  vec2 uv = vec2(fract(u), v), g = vec2(fract(u + 0.5) - 0.5, v);',
      '  vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(g), dy2 = dFdy(g);',
      '  if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) { dx = dx2; dy = dy2; }',
      '  gl_FragColor = vec4(textureGrad(tSky, uv, dx, dy).rgb * uGain * 0.55, 1.0);',
      '}'].join('\n')
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; sky.visible = false; scene.add(sky);
  function loadSky(url) {
    const im = new Image(); im.decoding = 'async';
    im.onload = function () { const t = makeTex(im, { aniso: Math.min(4, maxAniso) }); t.wrapS = THREE.RepeatWrapping; const old = skyU.tSky.value; skyU.tSky.value = t; sky.visible = true; if (old) old.dispose(); };
    im.src = url;
  }
  if (A.sky) loadSky(A.sky[0]);
  /* stars brighter than magnitude 6 from the Yale Bright Star Catalogue, drawn as sharp points over the Milky Way */
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uDpr: { value: 1 }, uGain: skyU.uGain }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aSize; attribute vec3 aCol; uniform float uDpr; varying vec3 vC; void main(){ vC = aCol; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.9998; gl_PointSize = aSize * uDpr; }',
    fragmentShader: 'uniform float uGain; varying vec3 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float a = exp(-dot(p, p) * 16.0); if (a < 0.02) discard; gl_FragColor = vec4(vC * a * min(uGain * 2.2, 1.6), 1.0); }'
  });
  let starPts = null;
  function setStars(list) {
    const n = list.length, pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const st = list[i]; ll2v(st[0] - GMST0, st[1], 1, v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      const f = Math.pow(10, -0.4 * st[2]), b = Math.min(1.7, 0.14 + 1.25 * Math.sqrt(f)), c = kelvinRGB(st[3] * 100);
      size[i] = 1.3 + 2.7 * Math.pow(f, 0.33); col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    if (starPts) { scene.remove(starPts); starPts.geometry.dispose(); }
    starPts = new THREE.Points(g, starMat); starPts.renderOrder = -9; starPts.frustumCulled = false; scene.add(starPts);
  }

  /* ---- coastlines and borders ---- */
  function linesFrom(list, r) {
    const pts = []; const v = new THREE.Vector3(), w = new THREE.Vector3();
    list.forEach(function (s) { for (let i = 0; i + 3 < s.length; i += 2) { ll2v(s[i], s[i + 1], r, v); ll2v(s[i + 2], s[i + 3], r, w); pts.push(v.x, v.y, v.z, w.x, w.y, w.z); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); return g;
  }
  const coastMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false });
  const borderMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false });
  const coast = new THREE.LineSegments(linesFrom(A.vector.coast, 1.0012), coastMat), borders = new THREE.LineSegments(linesFrom(A.vector.borders, 1.0012), borderMat);
  coast.renderOrder = borders.renderOrder = 1; scene.add(coast); scene.add(borders);

  /* ---- point layers: emitters and coral reefs ---- */
  const C = A.countries.countries, nC = C.length;
  const ePos = new Float32Array(nC * 3), eSize = new Float32Array(nC), tv = new THREE.Vector3();
  C.forEach(function (c, i) { ll2v(c.lon, c.lat, 1.006, tv); ePos[i * 3] = tv.x; ePos[i * 3 + 1] = tv.y; ePos[i * 3 + 2] = tv.z; });
  const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3)); eGeo.setAttribute('aSize', new THREE.BufferAttribute(eSize, 1));
  const eMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uA: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aSize; uniform float uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(aSize * uPx, 0.0); }',
    fragmentShader: 'uniform float uA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float ring = smoothstep(0.80, 0.90, r) * (1.0 - smoothstep(0.94, 1.0, r)); gl_FragColor = vec4(0.90, 0.74, 1.0, (0.10 * (1.0 - smoothstep(0.9, 1.0, r)) + 0.9 * ring) * uA); }'
  });
  const emitters = new THREE.Points(eGeo, eMat); emitters.frustumCulled = false; emitters.renderOrder = 3; scene.add(emitters);
  const reefs = A.vector.reefs, nR = reefs.length / 2, rPos = new Float32Array(nR * 3), rThr = new Float32Array(nR);
  for (let i = 0; i < nR; i++) {
    ll2v(reefs[i * 2], reefs[i * 2 + 1], 1.004, tv); rPos[i * 3] = tv.x; rPos[i * 3 + 1] = tv.y; rPos[i * 3 + 2] = tv.z;
    const q = (i * 0.61803398875) % 1;                                   /* each reef marker gets a fixed bleaching threshold; see Methods */
    rThr[i] = q < 0.8 ? 1.0 + 0.5 * Math.pow(q / 0.8, 1.4) : 1.5 + 0.5 * (q - 0.8) / 0.19;
  }
  const rGeo = new THREE.BufferGeometry(); rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rGeo.setAttribute('aThr', new THREE.BufferAttribute(rThr, 1));
  const rMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uT: { value: 1.4 }, uA: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aThr; uniform float uPx, uT; varying float vB; void main(){ vB = smoothstep(aThr - 0.04, aThr + 0.04, uT); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 7.0 * uPx; }',
    fragmentShader: 'uniform float uA; varying float vB; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 alive = vec3(0.10, 0.95, 0.80); vec3 dead = vec3(0.93, 0.93, 0.90); vec3 c = mix(alive, dead, vB); float a = mix(0.95, 0.75, vB) * (1.0 - smoothstep(0.75, 1.0, r)); gl_FragColor = vec4(c, a * uA); }'
  });
  const reefPts = new THREE.Points(rGeo, rMat); reefPts.frustumCulled = false; reefPts.renderOrder = 3; scene.add(reefPts);

  /* ---- Arctic sea-ice cap: radius around the last-ice area that encloses a given ocean area ---- */
  const iceC = ll2v(-75, 84.5, 1), NB = 240, areaBins = new Float64Array(NB), md = A.maskData;
  for (let r = 0; r < 110; r++) {                                     /* rows down to 35N on the 0.5 degree mask */
    const la = 89.75 - r * 0.5, cellA = Math.pow(6371 * 0.5 * DEG, 2) * Math.cos(la * DEG) / 1e6;
    for (let c = 0; c < 720; c++) {
      if (md[(r * 720 + c) * 4] > 127) continue;
      ll2v(-179.75 + c * 0.5, la, 1, tv); const ang = Math.acos(Math.max(-1, Math.min(1, tv.dot(iceC)))) / DEG;
      const b = Math.floor(ang / 0.25); if (b < NB) areaBins[b] += cellA;
    }
  }
  for (let b = 1; b < NB; b++) areaBins[b] += areaBins[b - 1];
  function iceRadius(areaMkm2) {
    if (areaMkm2 <= 0.02) return 0; let b = 0; while (b < NB - 1 && areaBins[b] < areaMkm2) b++;
    return (b + 1) * 0.25 * DEG;
  }

  /* ---- camera: a point on the ground (lon, lat), the distance to it, a tilt toward the horizon and a heading ---- */
  const view = { lon: 104, lat: 27, range: 3.5, goal: { lon: 104, lat: 27, range: 3.5 }, tilt: 0, tiltUser: 0, heading: 0, zoom: 1, vlon: 0, vlat: 0, auto: true, idle: 0, baseDist: 4.5, fly: null, minRange: 0.0075 };
  const layers = { temp: true, rain: false, nowT: false, nowC: false, wind: true, ocean: false, co2: true, ice: true, reefs: false, night: false, borders: true, emitters: true };
  let width = 1, height = 1, dpr = 1, dprCap = 2, paused = false, sized = false;
  const focus = { cx: 0, cy: 0, x: 0, y: 0, tx: null, ty: null, ox: -1, oy: -1 };   /* where on screen the point in view sits: the stage centre, or a spot beside a story */
  function defaultRange() { return view.baseDist - 1; }
  function maxRange() { return view.baseDist / 0.55 - 1; }
  function clampRange(r) { return Math.max(view.minRange, Math.min(maxRange(), r)); }
  function resize() {
    const r = canvas.getBoundingClientRect(); width = Math.max(1, r.width); height = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
    if (lab.cv) { const k = Math.min(2, window.devicePixelRatio || 1); if (k !== lab.k) lab.sprites.clear(); lab.k = k; lab.cv.width = Math.round(width * k); lab.cv.height = Math.round(height * k); }
    camera.aspect = width / height;
    const s = stageEl.getBoundingClientRect();
    const freeW = Math.max(160, s.width), freeH = Math.max(160, s.height);
    const Rpx = Math.max(90, Math.min(freeW, freeH) * (freeW < 520 ? 0.47 : 0.43));
    const oldDef = defaultRange();
    view.baseDist = (height / 2) / (Math.tan(camera.fov * DEG / 2) * Rpx);
    if (!sized) { view.range = view.goal.range = defaultRange(); sized = true; }
    else if (view.goal.range > 1.2) { const k = defaultRange() / oldDef; view.range = clampRange(view.range * k); view.goal.range = clampRange(view.goal.range * k); }
    focus.cx = s.left - r.left + s.width / 2; focus.cy = s.top - r.top + s.height / 2;
    if (focus.ox < 0) { focus.x = focus.cx; focus.y = focus.cy; }
    applyFocus(true);
  }
  function applyFocus(force) {
    if (!force && Math.abs(focus.x - focus.ox) < 0.05 && Math.abs(focus.y - focus.oy) < 0.05) return;
    focus.ox = focus.x; focus.oy = focus.y;
    camera.setViewOffset(width, height, width / 2 - focus.x, height / 2 - focus.y, width, height); camera.updateProjectionMatrix();
  }
  /* the view leans toward the horizon as it comes down, and straightens a little again over the street map, where a map reads best */
  function autoTilt(r) { const k = 1 - smooth(0.012, 0.42, r); return 52 * Math.pow(k, 1.3) * (1 - 0.15 * smooth(0.006, 0.0008, r)); }
  function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function groundDegPerPx() { return view.range * 2 * Math.tan(camera.fov * DEG / 2) / height / DEG; }

  function userInput() { view.idle = 0; if (view.fly) view.fly.done(false); if (api.onUser) api.onUser(); }
  const drag = { on: false, x: 0, y: 0, moved: 0, tiltMode: false }, pointers = new Map(); let pinch0 = 0, range0 = 1;
  function panBy(dx, dy) {
    const k = groundDegPerPx() * (1 + 1.2 * smooth(0.3, 3.5, view.range)), hd = view.heading * DEG;
    const de = -(dx * Math.cos(hd) + dy * Math.sin(hd)) * k, dn = (dy * Math.cos(hd) - dx * Math.sin(hd)) * k;
    view.vlon = de / Math.max(0.2, Math.cos(view.lat * DEG)); view.vlat = dn;
    view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); view.goal.lon = view.lon; view.goal.lat = view.lat;
  }
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointerdown', function (e) {
    pointers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; drag.tiltMode = e.button === 2 || e.shiftKey; view.vlon = view.vlat = 0; }
    if (pointers.size === 2) { const p = Array.from(pointers.values()); pinch0 = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); range0 = view.range; drag.on = false; }
    userInput();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const p = Array.from(pointers.values()); const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch0 > 0) view.range = view.goal.range = clampRange(range0 * pinch0 / Math.max(d, 1)); return; }
    if (drag.on) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.tiltMode) { view.tiltUser = Math.max(-autoTilt(view.range), Math.min(72 - autoTilt(view.range), view.tiltUser - dy * 0.25)); view.heading -= dx * 0.25; }
      else panBy(dx, dy);
      view.idle = 0;
    } else if (api.onHover) { view.idle = Math.min(view.idle, 1.2); api.onHover(e.clientX, e.clientY); }
  });
  function up(e) {
    pointers.delete(e.pointerId);
    if (drag.on && pointers.size === 0) { drag.on = false; if (drag.moved < 5 && api.onClick) api.onClick(e.clientX, e.clientY); }
    if (pointers.size < 2) pinch0 = 0;
  }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', function () { if (api.onLeave) api.onLeave(); });
  canvas.addEventListener('keydown', function (e) {
    const k = e.key; let used = true; const step = 140 * groundDegPerPx();
    if (k === 'ArrowLeft') view.goal.lon -= step / Math.max(0.2, Math.cos(view.lat * DEG)); else if (k === 'ArrowRight') view.goal.lon += step / Math.max(0.2, Math.cos(view.lat * DEG));
    else if (k === 'ArrowUp') view.goal.lat = Math.min(85, view.goal.lat + step); else if (k === 'ArrowDown') view.goal.lat = Math.max(-85, view.goal.lat - step);
    else if (k === '+' || k === '=') view.goal.range = clampRange(view.goal.range / 1.45); else if (k === '-' || k === '_') view.goal.range = clampRange(view.goal.range * 1.45); else used = false;
    if (used) { e.preventDefault(); userInput(); view.vlon = view.vlat = 0; }
  });
  const gq = new THREE.Vector3(), gt = new THREE.Vector3();
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault(); userInput();
    zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-300, Math.min(300, e.deltaY)) * (e.deltaMode === 1 ? 0.06 : 0.0024)));
  }, { passive: false });
  canvas.addEventListener('dblclick', function (e) { e.preventDefault(); userInput(); zoomAt(e.clientX, e.clientY, e.shiftKey ? 2.8 : 0.36); });
  function zoomAt(cx, cy, f) {                      /* zooming in moves toward the point under the cursor */
    const r1 = clampRange(view.goal.range * f);
    if (r1 < view.goal.range) {
      const p = pick(cx, cy);
      if (p) {
        const k = (1 - r1 / view.goal.range) * 0.9; ll2v(view.goal.lon, view.goal.lat, 1, gt); ll2v(p.lon, p.lat, 1, gq);
        gt.lerp(gq, k).normalize(); view.goal.lon = Math.atan2(-gt.z, gt.x) / DEG; view.goal.lat = Math.max(-85, Math.min(85, Math.asin(gt.y) / DEG));
        view.goal.lon = view.lon + (((view.goal.lon - view.lon) % 360) + 540) % 360 - 180;
      }
    }
    view.goal.range = r1;
  }

  const camV = new THREE.Vector3(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  const pk3 = new THREE.Vector3(), pkq = { lon: 0, lat: 0 };
  /* the place on the ground under a point of the screen, or null where the line of sight meets no ground */
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(); const nx = ((cx - r.left) / r.width) * 2 - 1, ny = -((cy - r.top) / r.height) * 2 + 1;
    o3.copy(camera.position); d3.set(nx, ny, 0.5).unproject(camera).sub(o3).normalize();
    const b = o3.dot(d3), oo = o3.dot(o3);
    const near = function (R) { const disc = b * b - (oo - R * R); return disc < 0 ? NaN : -b - Math.sqrt(disc); };            /* how far along the line a sphere about the Earth's centre is first met */
    const at = function (t) { pk3.copy(o3).addScaledVector(d3, t); const rr = pk3.length(); pkq.lon = Math.atan2(-pk3.z, pk3.x) / DEG; pkq.lat = Math.asin(Math.max(-1, Math.min(1, pk3.y / rr))) / DEG; return rr; };
    if (!(relK > 0)) { const t = near(1); if (!(t >= 0)) return null; at(t); return { lon: pkq.lon, lat: pkq.lat }; }
    /* where the relief is drawn, the place is where the line first meets the raised ground. The ground lies in a shell between its lowest and its highest point:
       the line is walked through that shell in short steps, and the step in which it goes under the ground is halved down to the crossing */
    const sp = relief.span(), up = Math.max(0, sp[1]) * relK / RELIEF.earth + 2e-7, dn = Math.min(0, sp[0]) * relK / RELIEF.earth - 2e-7;
    let t0 = near(1 + up); if (!(t0 >= 0)) { if (oo < (1 + up) * (1 + up)) t0 = 0; else return null; }
    let t1 = near(1 + dn); if (!(t1 >= 0)) { const disc = b * b - (oo - (1 + up) * (1 + up)); t1 = disc < 0 ? NaN : -b + Math.sqrt(disc); } if (!(t1 > t0)) return null;
    const over = function (t) { return at(t) - 1 - lift(pkq.lon, pkq.lat); };                     /* how far above the ground the line is, in Earth radii */
    if (over(t0) <= 0) return { lon: pkq.lon, lat: pkq.lat };
    let ta = t0; const N = 96;
    for (let i = 1; i <= N; i++) {
      const tb = t0 + (t1 - t0) * i / N;
      if (over(tb) <= 0) { let lo = ta, hi = tb; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (over(m) <= 0) hi = m; else lo = m; } at(hi); return { lon: pkq.lon, lat: pkq.lat }; }
      ta = tb;
    }
    return null;
  }
  const pv = new THREE.Vector3();
  function project(lon, lat, out) {
    /* a marker floats a little above the globe from far away; from about 130 km in it stands on the ground itself, relief included, so that it marks the right spot when the view is tilted */
    const up = 1 + 0.012 * Math.max(0.04, Math.min(1, view.range / 3)) * smooth(0.02, 0.15, view.range) + lift(lon, lat);
    ll2v(lon, lat, up, pv); const cl = camera.position.length(), pc = pv.dot(camera.position), pp = up * up;
    const vis = pc > pp + 0.22 * (up * cl - pp);
    pv.project(camera); out.x = (pv.x * 0.5 + 0.5) * width; out.y = (-pv.y * 0.5 + 0.5) * height; out.visible = vis && pv.z < 1; return out;
  }

  /* ---- names on the street map: places, roads and points of interest, drawn upright on a canvas over the globe ----
     The street engine hands over the names of each data tile; every frame the ones that fit the zoom are projected to the screen,
     the more important placed first, and the rest fade. Road names follow the road's direction on screen. */
  const lab = { cv: A.labelCanvas || null, ctx: null, k: 1, tiles: new Map(), asked: new Set(), shown: new Map(), sprites: new Map(), cand: [], candKey: '', dirty: false, max: SMALL ? 22 : 46 };
  if (lab.cv) lab.ctx = lab.cv.getContext('2d');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lab.sprites.clear(); });   /* names drawn before the page's font arrived are drawn again */
  const LFONT = '"IBM Plex Sans","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
  const LSTYLE = { place1: ['600 15px ', '#f6f9ff'], place2: ['600 13px ', '#edf3ff'], road1: ['500 12px ', '#e3ecfa'], road2: ['500 11px ', '#b9c8de'], poi: ['500 11px ', '#a9c4e6'], water: ['italic 500 12px ', '#86b9ea'], lm: ['700 12.5px ', '#ffe7b5'], st: ['600 11.5px ', '#dce9ff'] };
  const PLACE_Z = { city: [0, 13], town: [0, 14], suburb: [11, 15], quarter: [13, 16], neighbourhood: [15, 17], village: [12, 16], hamlet: [13, 16], isolated_dwelling: [14, 17], airport: [11, 15], island: [10, 15], islet: [13, 17] };
  const ROAD_Z = [17, 17, 15, 14, 13, 12, 12, 12];
  function labelSprite(text, style, dot) {         /* a name is drawn once, with a dark halo, and then stamped. dot 1: a point above the name; dot 2: a landmark's pin below it; dot 3: a station's */
    const key = style + '|' + text; let sp = lab.sprites.get(key); if (sp) return sp;
    const st = LSTYLE[style], c = document.createElement('canvas'), x = c.getContext('2d'), k = lab.k, pin = dot >= 2;
    x.font = st[0] + LFONT; const w = Math.ceil(x.measureText(text).width) + 10, h = pin ? 34 : dot ? 31 : 22, ty = pin ? 11 : dot ? 20 : 11;
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); x.scale(k, k); x.font = st[0] + LFONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (pin) {
      x.lineCap = 'round'; x.beginPath(); x.moveTo(w / 2, 21); x.lineTo(w / 2, 26.5); x.lineWidth = 3.4; x.strokeStyle = 'rgba(6,11,20,0.85)'; x.stroke(); x.lineWidth = 1.4; x.strokeStyle = dot === 3 ? '#9cc4f5' : '#ffd98f'; x.stroke();
      x.beginPath(); x.arc(w / 2, 29.5, dot === 3 ? 3.4 : 3.8, 0, 6.2832); x.fillStyle = 'rgba(6,11,20,0.9)'; x.fill();
      x.beginPath(); x.arc(w / 2, 29.5, dot === 3 ? 2.1 : 2.8, 0, 6.2832); x.fillStyle = dot === 3 ? '#f4f8ff' : '#ffcf70'; x.fill(); if (dot === 3) { x.lineWidth = 1.5; x.strokeStyle = '#5b9ee8'; x.stroke(); }
    } else if (dot) { x.beginPath(); x.arc(w / 2, 4.5, 2.4, 0, 6.2832); x.fillStyle = '#7fe0ff'; x.fill(); x.lineWidth = 1; x.strokeStyle = 'rgba(6,11,20,0.9)'; x.stroke(); }
    x.lineWidth = 3.2; x.strokeStyle = 'rgba(6,11,20,0.9)'; x.strokeText(text, w / 2, ty); x.fillStyle = st[1]; x.fillText(text, w / 2, ty);
    sp = { c: c, w: w, h: h, ay: pin ? 29.5 : dot ? 4.5 : 11 }; lab.sprites.set(key, sp); if (lab.sprites.size > 500) lab.sprites.delete(lab.sprites.keys().next().value); return sp;
  }
  function labelTile(z, x, y) {                    /* the names of a data tile, asked for once */
    const k = z + '/' + x + '/' + y, T = lab.tiles.get(k); if (T) return T;
    if (!lab.asked.has(k)) {
      lab.asked.add(k);
      street.svc.labels(z, x, y, function (L) {
        if (!L) { setTimeout(function () { lab.asked.delete(k); }, 30000); return; }             /* no answer: ask again in a while, not every frame */
        lab.asked.delete(k); lab.tiles.set(k, L); if (lab.tiles.size > 60) lab.tiles.delete(lab.tiles.keys().next().value);
      });
    }
    return null;
  }
  function labelCandidates(fine) {                 /* the names of the data tiles around the point in view that belong to this zoom, most important first */
    const zd = Math.min(STREETS.dataZ, fine), n = Math.pow(2, zd), wl = ((view.lon + 180) % 360 + 360) % 360 - 180, wy = mercY(Math.max(-85, Math.min(85, view.lat)));
    const cx = Math.floor(mercX(wl) * n), cy = Math.floor(wy * n), have = [], slim = width < 520; let key = fine + (slim ? 'n:' : ':');      /* a narrow screen (a phone held upright) carries fewer names: roads are named one step later */
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = wrapIdx(cx + dx, n), y = cy + dy; if (y < 0 || y >= n) continue;
      const T = labelTile(zd, x, y); if (T) { have.push(T); key += zd + '/' + x + '/' + y + ' '; }
    }
    /* landmarks come from the tiles the buildings come from, as soon as these stand: few from afar, more close by */
    const marks = [], nL = fine <= 14 ? 12 : fine === 15 ? 20 : fine === 16 ? 30 : 40;
    if (fine >= 13 && view.range < B3_ON && !A.noBuildings) {
      /* chosen again whenever the view has moved a few hundred metres or the distance has changed: near ones count for more */
      const m = 16384, mx = Math.floor(mercX(wl) * m), my = Math.floor(wy * m); key += '|' + nL + ':' + Math.floor(mercX(wl) * m * 8) + ',' + Math.floor(wy * m * 8) + ':' + Math.round(Math.log(view.range) * 3) + ':';
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = wrapIdx(mx + dx, m), y = my + dy; if (y < 0 || y >= m) continue;
        const T = labelTile(14, x, y); if (T && T.lm) { marks.push(T); key += x + '/' + y + ' '; }
      }
    }
    if (key === lab.candKey) return;
    lab.candKey = key; const out = [], named = {}, reach = Math.max(700, view.range * 6371008.8 * 0.45), cl = Math.cos(view.lat * DEG);
    marks.forEach(function (T) {
      for (let i = 0; i < T.lm.length && i < nL; i++) {
        const q = T.lm[i], d = Math.hypot((((q[0] - view.lon) % 360 + 540) % 360 - 180) * cl, q[1] - view.lat) * 111195, near = q[3] / (1 + (d / reach) * (d / reach)); named[q[2]] = 1;
        out.push({ id: 'L' + q[2] + q[0].toFixed(4), text: q[2], name: q[2], style: q[5] ? 'st' : 'lm', dot: q[5] ? 3 : 2, lm: !q[5], st: !!q[5], lon: q[0], lat: q[1], h: q[4], tall: true, prio: -1 - near * 0.001 });
      }
    });
    have.forEach(function (T) {
      T.place.forEach(function (q) { const zr = PLACE_Z[q[3]]; if (zr && fine >= zr[0] && fine <= zr[1]) out.push({ id: 'p' + q[2] + q[0].toFixed(4), text: q[2], style: q[3] === 'quarter' || q[3] === 'neighbourhood' || q[3] === 'hamlet' ? 'place2' : 'place1', lon: q[0], lat: q[1], prio: q[4] * 0.01 }); });
      T.water.forEach(function (q) { out.push({ id: 'w' + q[2] + q[0].toFixed(4), text: q[2], style: 'water', lon: q[0], lat: q[1], prio: 1.5 }); });
      T.road.forEach(function (q) {
        if (fine < ROAD_Z[q[1]] + (slim ? 1 : 0)) return;
        const ab = Math.hypot((q[6] - q[4]) * Math.cos(q[3] * DEG), q[7] - q[5]) * 111195;
        out.push({ id: 'r' + q[0] + q[2].toFixed(4), text: q[0], style: q[1] >= 4 ? 'road1' : 'road2', lon: q[2], lat: q[3], prio: 1 + (7 - q[1]) * 0.1 - Math.min(0.09, q[8] / 1e5), road: [q[4], q[5], q[6], q[7], ab > 0 ? q[8] / ab : 1] });
      });
      T.poi.forEach(function (q) {
        const pk = q[3] === 'peak'; if (named[q[2]] || !(pk ? fine >= 12 : (fine >= 15 && q[4] <= (fine === 15 ? 3 : fine === 16 ? 8 : 60)))) return;
        out.push({ id: 'i' + q[2] + q[0].toFixed(4), text: q[2], name: q[2], style: 'poi', dot: 1, lon: q[0], lat: q[1], h: q[5] || 0, tall: q[5] >= 35, prio: 2 + q[4] * 0.01 });
      });
    });
    out.sort(function (a, b) { return a.prio - b.prio; }); lab.cand = out;
  }
  const lv = new THREE.Vector3(), lq = [0, 0];
  function labelPoint(lon, lat, out, r) {           /* screen position of a point on the ground (or, with r, above it), false when it is over the horizon or off the canvas */
    ll2v(lon, lat, (r || 1) + lift(lon, lat), lv); if (lv.dot(camera.position) < 1) return false;
    lv.project(camera); if (lv.z > 1 || lv.z < -1) return false;
    out[0] = (lv.x * 0.5 + 0.5) * width; out[1] = (-lv.y * 0.5 + 0.5) * height; return true;
  }
  function updateLabels(dt) {
    if (!lab.ctx) return;
    const fine = street.shown, on = !!street.svc && street.vis > 0.02 && fine >= STREETS.minZ && !(view.fly && view.fly.t < 0.9);
    if (!on && !lab.shown.size) { if (lab.dirty) { lab.ctx.setTransform(1, 0, 0, 1, 0, 0); lab.ctx.clearRect(0, 0, lab.cv.width, lab.cv.height); lab.dirty = false; } return; }
    lab.shown.forEach(function (e) { e.on = false; });
    if (on) {
      labelCandidates(fine);
      const boxes = [], roadAt = {}, nameAt = {}; let count = 0, marks = 0, stops = 0;
      const few = SMALL || width < 520 ? 0.6 : 1, cap = Math.max(8, Math.min(lab.max, Math.round(width * height / 21000))), lmMax = Math.round((fine <= 13 ? 6 : fine === 14 ? 9 : fine === 15 ? 12 : 14) * few), stMax = Math.round((fine <= 13 ? 3 : fine === 14 ? 5 : 7) * few);   /* landmarks and stations at a time */
      const place = function (c) {
        if (count >= cap || (c.lm && marks >= lmMax) || (c.st && stops >= stMax)) return;      /* so many names for the size of the screen: about one to a patch of 145 pixels square */
        /* a name that belongs to a building stands on its roof, and rises with it */
        const rise = c.h ? c.h / 6371008.8 * roofRise(c.lon, c.lat, c.tall) : 0, top = c.dot >= 2 ? 96 : 70;
        let seen = labelPoint(c.lon, c.lat, lq, 1 + rise), x = lq[0], y = lq[1];
        if (rise > 0 && (!seen || y < top)) {                             /* a roof above the top of the screen: the name comes down the building to where it can be read */
          const xr = x, yr = y, roof = seen; seen = labelPoint(c.lon, c.lat, lq);
          if (seen && lq[1] > top) { x = roof ? xr + (lq[0] - xr) * (top - yr) / (lq[1] - yr) : lq[0]; y = top; } else if (seen && !roof) { x = lq[0]; y = lq[1]; } else { x = xr; y = yr; seen = roof; }
        }
        if (!seen || x < -40 || y < -20 || x > width + 40 || y > height + 20) return;
        const sp = labelSprite(c.text, c.style, c.dot); let ang = 0, hw = sp.w / 2, hh = 11;
        if (c.road) {
          if (!labelPoint(c.road[0], c.road[1], lq)) return; const xa = lq[0], ya = lq[1];
          if (!labelPoint(c.road[2], c.road[3], lq)) return;
          if (Math.hypot(lq[0] - xa, lq[1] - ya) * c.road[4] < sp.w * 1.15) return;               /* the road is shorter on screen than its name */
          ang = Math.atan2(lq[1] - ya, lq[0] - xa); if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
          const ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang)); hw = ca * sp.w / 2 + sa * 11; hh = sa * sp.w / 2 + ca * 11;
          const prev = roadAt[c.text]; if (prev) for (let i = 0; i < prev.length; i += 2) if (Math.hypot(prev[i] - x, prev[i + 1] - y) < 260) return;
        }
        if (c.name) { const prev = nameAt[c.name]; if (prev) for (let i = 0; i < prev.length; i += 2) if (Math.hypot(prev[i] - x, prev[i + 1] - y) < 320) return; }   /* one station, several lines: named once */
        const y0 = c.dot >= 2 ? y - 32 : c.dot ? y - 6 : y - hh, y1 = c.dot >= 2 ? y + 4 : c.dot ? y + 27 : y + hh;
        for (let i = 0; i < boxes.length; i += 4) if (x - hw < boxes[i + 2] && x + hw > boxes[i] && y0 < boxes[i + 3] && y1 > boxes[i + 1]) return;
        boxes.push(x - hw - 3, y0 - 2, x + hw + 3, y1 + 2); count++;
        if (c.road) (roadAt[c.text] = roadAt[c.text] || []).push(x, y);
        if (c.name) (nameAt[c.name] = nameAt[c.name] || []).push(x, y); if (c.lm) marks++; else if (c.st) stops++;
        let e = lab.shown.get(c.id); if (!e) { e = { a: 0 }; lab.shown.set(c.id, e); }
        e.on = true; e.x = x; e.y = y; e.ang = ang; e.sp = sp;
      };
      /* names already on screen keep their place; new ones take what room is left */
      for (let i = 0; i < lab.cand.length; i++) if (lab.shown.has(lab.cand[i].id)) place(lab.cand[i]);
      for (let i = 0; i < lab.cand.length; i++) if (!lab.shown.has(lab.cand[i].id)) place(lab.cand[i]);
    }
    const ctx = lab.ctx, k = lab.k, step = dt / (A.reduceMotion ? 0.05 : 0.22);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, lab.cv.width, lab.cv.height); lab.dirty = false;
    lab.shown.forEach(function (e, id) {
      e.a = Math.max(0, Math.min(1, e.a + (e.on ? step : -step * 1.6)));
      if (e.a <= 0 && !e.on) { lab.shown.delete(id); return; }
      const c = Math.cos(e.ang) * k, sn = Math.sin(e.ang) * k;
      ctx.globalAlpha = e.a * Math.min(1, street.vis * 1.5); ctx.setTransform(c, sn, -sn, c, e.x * k, e.y * k);
      ctx.drawImage(e.sp.c, -e.sp.w / 2, -e.sp.ay, e.sp.w, e.sp.h); lab.dirty = true;
    });
    ctx.globalAlpha = 1;
  }

  /* ---- buildings in three dimensions ----
     Below about 12 km the buildings of the street map stand up. The street engine turns the footprints of a data tile into
     triangles: the tile's skyline (its tallest buildings) for the tiles around the point in view, and, close to the ground, every
     other building of the cells near that point. A mesh is stored relative to the centre of its tile, like the ground patch, so
     it holds to millimetres; it rises from the map when it arrives and sinks back when the view pulls away. */
  const B3_ON = 0.0021, B3_FULL = 0.0013, B3_NEAR = 0.00065, B3_JOBS = SMALL ? 2 : 4, B3_BUDGET = SMALL ? 16000 : 45000, B3_POINTS = SMALL ? 260000 : 1500000;
  const b3 = { items: new Map(), G: 0, tick: 0, pass: 0, jobs: 0, verts: 0, shown: 0, queue: [], cellAvg: 9000, cells: 0, flat: 1, flatTo: 1 };
  const b3U = { tR0: U.tR0, tR1: U.tR1, uR0: U.uR0, uR1: U.uR1, uRo0: U.uRo0, uRo1: U.uRo1, uRb: U.uRb, uRm: U.uRm, uBm: { value: new THREE.Vector3(0, 0, 1) },      /* uBm: where a mesh's centre lies from the point in view on the Web Mercator map, and one over the cosine of its latitude */
    uL: { value: new THREE.Vector3(-0.48, -0.60, 0.64).normalize() }, uFog: U.uFog, uCamH: { value: 1 }, uFogCol: { value: new THREE.Vector3() }, uGone: { value: 0 }, uOnly: { value: 0 }, uTint: { value: new THREE.Vector3() } };
  const b3Mat = new THREE.ShaderMaterial({
    uniforms: b3U, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,   /* outer faces only: a building the camera stands in does not block the view */
    vertexShader: [
      /* aN: the face normal (east, north, up) and 0 at the foot of a wall, 1 at its top; aTop: the building's height in decimetres;
         aCol: its mapped colour, and in the fourth value what it is: a third for a mapped colour, two thirds for a landmark, one for both */
      'attribute vec4 aN; attribute float aTop; attribute vec4 aCol; attribute float aG; uniform vec3 uL, uTint, uBm; uniform float uGone, uOnly; varying vec3 vC; varying float vD;',
      RELIEF_GLSL,
      'void main(){',
      /* aG: the landmark body a point belongs to. The arcade can leave one body out of its tile (uGone) and draw it by itself (uOnly), so that it can move */
      '  if ((uGone > 0.5 && abs(aG - uGone) < 0.5) || (uOnly > 0.5 && abs(aG - uOnly) > 0.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec3(0.0); vD = 0.0; return; }',
      /* a building stands on the relief: every point of it is lifted by the height of the ground under it */
      '  vec4 wp = modelMatrix * vec4(position, 1.0); wp.xyz += normalize(wp.xyz) * (reliefM(uBm.xy + position.xy * uBm.z, 0.0) * uRb.w);',
      '  vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv; vD = length(mv.xyz);',
      '  float top = aTop * 0.1, roof = step(0.5, aN.z), kind = aCol.a * 3.0, lm = step(1.5, kind), mapped = step(0.5, kind) * (1.0 - step(1.5, kind)) + step(2.5, kind);',
      '  vec3 base = mix(vec3(0.150, 0.215, 0.335), vec3(0.47, 0.63, 0.90), smoothstep(6.0, 170.0, top));',
      '  base = mix(base, aCol.rgb * 0.8 + 0.06, 0.5 * mapped);',
      '  base = mix(base, vec3(1.0, 0.79, 0.50), 0.66 * lm) * (1.0 + 0.10 * lm);                     /* landmarks stand out in a warm light */',
      '  float up = position.z * 6371008.8;                                                          /* metres above the ground: walls darken towards the street, upper parts do not */',
      '  float lit = mix(0.50 + 0.46 * max(dot(aN.xyz, uL), 0.0), 1.12, roof) * mix(mix(0.58, 1.0, smoothstep(0.0, clamp(top * 0.6, 5.0, 48.0), up)), 1.0, roof);',
      '  vC = base * lit + uTint;',
      '}'].join('\n'),
    fragmentShader: ['uniform float uFog, uCamH; uniform vec3 uFogCol; varying vec3 vC; varying float vD;',
      'void main(){ vec3 c = vC; if (uFog > 0.002) { float fd = vD / max(uCamH, 1e-6); c = mix(c, uFogCol, uFog * (1.0 - exp(-pow(fd / 7.0, 2.0)))); } gl_FragColor = vec4(c, 1.0); }'].join('\n')
  });
  const b3LineMat = new THREE.ShaderMaterial({
    uniforms: b3U, transparent: true, depthWrite: false,
    vertexShader: 'uniform vec3 uBm; varying float vD;\n' + RELIEF_GLSL + '\nvoid main(){ vec4 wp = modelMatrix * vec4(position, 1.0); wp.xyz += normalize(wp.xyz) * (reliefM(uBm.xy + position.xy * uBm.z, 0.0) * uRb.w); vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv; vD = length(mv.xyz); }',
    fragmentShader: 'uniform float uFog, uCamH; uniform vec3 uFogCol; varying float vD; void main(){ float fd = vD / max(uCamH, 1e-6), f = uFog * (1.0 - exp(-pow(fd / 7.0, 2.0))); gl_FragColor = vec4(mix(vec3(0.72, 0.84, 1.0), uFogCol, f), 0.5 * (1.0 - f)); }'
  });
  function addBuilding(it, m) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.pos), 3));
    g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(m.nrm), 4, true));
    g.setAttribute('aTop', new THREE.BufferAttribute(new Uint16Array(m.top), 1, false));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(m.col), 4, true));
    g.setAttribute('aG', new THREE.BufferAttribute(new Uint8Array(m.grp), 1, false));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.idx), 1)); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, b3Mat); mesh.matrixAutoUpdate = false; mesh.renderOrder = 0.5; mesh.visible = false; scene.add(mesh);
    it.bm = new THREE.Vector3(0, 0, 1 / Math.max(0.01, Math.cos(m.lat0 * DEG))); it.my0 = Math.log(Math.tan(Math.PI / 4 + m.lat0 * DEG / 2)); it.lon0 = m.lon0;
    const own = function (r, sc, cam, geo, mat) { mat.uniforms.uBm.value.copy(it.bm); mat.uniformsNeedUpdate = true; };      /* each mesh tells the shader where it stands, for the relief under it */
    mesh.onBeforeRender = own;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.lin), 3)); lg.computeBoundingSphere();
    const line = new THREE.LineSegments(lg, b3LineMat); line.matrixAutoUpdate = false; line.renderOrder = 1.5; line.visible = false; scene.add(line); line.onBeforeRender = own;
    const lo = m.lon0 * DEG, la = m.lat0 * DEG;                           /* axes east, north and up at the centre of the mesh's tile */
    it.C = ll2v(m.lon0, m.lat0, 1, new THREE.Vector3()); it.E = new THREE.Vector3(-Math.sin(lo), 0, -Math.cos(lo)); it.N = new THREE.Vector3(-Math.sin(la) * Math.cos(lo), Math.cos(la), Math.sin(la) * Math.sin(lo));
    it.mesh = mesh; it.line = line; it.verts = m.pos.byteLength / 12; it.maxH = m.maxH; b3.verts += it.verts; it.state = 2; it.grow = A.reduceMotion ? 1 : 0;
    if (it.kind !== 'tall') { b3.cells++; b3.cellAvg += (it.verts - b3.cellAvg) / Math.min(b3.cells, 30); }
  }
  function dropBuilding(it) {
    if (it.body) it.body.dispose();
    if (it.job) { street.svc.cancel(it.job); it.job = 0; b3.jobs--; }
    if (it.mesh) { scene.remove(it.mesh); scene.remove(it.line); it.mesh.geometry.dispose(); it.line.geometry.dispose(); b3.verts -= it.verts; it.mesh = it.line = null; }
    it.g = 0;
  }
  function requestBuilding(it) {
    it.state = 1; b3.jobs++;
    it.job = street.svc.mesh(it.x, it.y, it.kind, B3_BUDGET, it.prio, function (m) {
      it.job = 0; b3.jobs--;
      if (b3.items.get(it.key) === it) {                                   /* else: forgotten while it was built */
        if (!m) { it.fails = (it.fails || 0) + 1; it.state = 0; it.retry = performance.now() + Math.min(60000, 8000 * it.fails); }   /* no answer: asked again, more and more slowly */
        else if (m.empty) it.state = 3;                                    /* no buildings here */
        else addBuilding(it, m);
      }
      pumpBuildings();
    });
  }
  function pumpBuildings() {                        /* the nearest waiting part next, a few at a time */
    const now = performance.now();
    while (b3.jobs < B3_JOBS && b3.queue.length) { const it = b3.queue.shift(); if (it.state === 0 && now > it.retry && b3.items.get(it.key) === it) requestBuilding(it); }
  }
  const b3u = new THREE.Vector3();
  function updateBuildings(dt, now) {
    const svc = street.svc, on = !!svc && svc.ok && street.want && !street.down && !A.noBuildings;
    const goal = on ? smooth(B3_ON, B3_FULL, view.range) : 0; b3.tick++;
    b3.G = A.reduceMotion ? goal : b3.G + (goal - b3.G) * Math.min(1, dt * 7); if (Math.abs(goal - b3.G) < 0.002) b3.G = goal;   /* follows the distance; eases when the map is switched off or on */
    if (on && goal > 0 && b3.tick % 6 === 0 && !(view.fly && view.fly.t < 0.82)) {
      const n = 16384, ax = mercX(((view.lon + 180) % 360 + 360) % 360 - 180) * n, ay = mercY(Math.max(-85, Math.min(85, view.lat))) * n, tx = Math.floor(ax), ty = Math.floor(ay), want = [];
      /* skylines: the nine data tiles around the point in view (the four nearest on small screens) */
      const x0 = SMALL ? (ax - tx < 0.5 ? -1 : 0) : -1, x1 = SMALL ? x0 + 1 : 1, y0 = SMALL ? (ay - ty < 0.5 ? -1 : 0) : -1, y1 = SMALL ? y0 + 1 : 1;
      for (let dy = y0; dy <= y1; dy++) for (let dx = x0; dx <= x1; dx++) { const y = ty + dy; if (y >= 0 && y < n) want.push([wrapIdx(tx + dx, n), y, 'tall', 2 + Math.hypot(tx + dx + 0.5 - ax, y + 0.5 - ay)]); }
      /* close to the ground: every other building, cell by cell (a quarter of a tile across) outwards from the point in view,
         as far as the reach and a budget of points allow; the reach stays inside the tiles of the skylines */
      if (view.range < B3_NEAR) {
        /* the ground the eye sees begins between it and the point in view: the count starts a quarter of the way back towards the eye */
        const eye = camera.position, el = eye.length() || 1, ex = mercX(Math.atan2(-eye.z, eye.x) / DEG) * n, ey = mercY(Math.max(-85, Math.min(85, Math.asin(Math.max(-1, Math.min(1, eye.y / el))) / DEG))) * n;
        let bx = ex - ax, by = ey - ay; if (bx > n / 2) bx -= n; else if (bx < -n / 2) bx += n; const back = Math.hypot(bx, by), pull = back > 1e-9 ? Math.min(0.25, 0.6 / back) : 0;
        const cellM = 2 * Math.PI * 6371008.8 * Math.cos(view.lat * DEG) / 65536, cx = (ax + bx * pull) * 4, cy = (ay + by * pull) * 4, cells = [];
        const rad = SMALL ? Math.min(1.6, Math.max(300, Math.min(700, view.range * 6371008.8 * 1.5)) / cellM) : Math.min(4, Math.max(500, Math.min(2600, view.range * 6371008.8 * 2.4)) / cellM);
        for (let j = Math.floor(cy - rad); j <= Math.floor(cy + rad); j++) for (let i = Math.floor(cx - rad); i <= Math.floor(cx + rad); i++) {
          const d = Math.hypot(Math.max(i - cx, 0, cx - i - 1), Math.max(j - cy, 0, cy - j - 1)); if (j < 0 || j >= n * 4 || d > rad) continue;
          cells.push([wrapIdx(i >> 2, n), j >> 2, (j & 3) * 4 + (wrapIdx(i, n * 4) & 3), 2.6 + d]);
        }
        cells.sort(function (a, b) { return a[3] - b[3]; });
        let sum = 0; const room = B3_POINTS * (0.45 + 0.55 * load);
        for (let i = 0; i < cells.length; i++) {
          const it = b3.items.get(cells[i][0] + '/' + cells[i][1] + '/' + cells[i][2]);
          sum += it && it.mesh ? it.verts : it && it.state === 3 ? 0 : b3.cellAvg;                 /* a cell not built yet counts as an average one */
          if (sum > room && i > 3) break; want.push(cells[i]);
        }
      }
      want.sort(function (a, b) { return a[3] - b[3]; }); b3.queue.length = 0; b3.pass++;
      for (let i = 0; i < want.length; i++) {
        const w = want[i], key = w[0] + '/' + w[1] + '/' + w[2]; let it = b3.items.get(key);
        if (!it) { it = { key: key, x: w[0], y: w[1], kind: w[2], state: 0, grow: 0, g: 0, last: now, pass: 0, prio: w[3], mesh: null, line: null, verts: 0, job: 0, retry: 0 }; b3.items.set(key, it); }
        it.last = now; it.pass = b3.pass; it.prio = w[3];
        if (it.state === 0) b3.queue.push(it);
      }
      pumpBuildings();
    }
    if (b3.tick % 30 === 0) {                        /* forget what has not been wanted for a while, sooner when much is held */
      const keep = (b3.items.size > 110 || b3.verts > B3_POINTS * 1.6) ? 6000 : 40000;
      b3.items.forEach(function (it, key) { if (now - it.last > keep) { dropBuilding(it); b3.items.delete(key); } });
    }
    let shown = 0; b3.flat += (b3.flatTo - b3.flat) * Math.min(1, dt * 4);                          /* a game may press the city flat around its landmark */
    b3.items.forEach(function (it) {
      if (!it.mesh) return;
      it.grow = Math.max(0, Math.min(1, it.grow + (it.pass === b3.pass ? dt / 1.1 : -dt / 0.7)));   /* wanted at the last count: rise; else sink */
      const g0 = b3.G * (1 - Math.pow(1 - it.grow, 3)), g = g0 * b3.flat, vis = g > 0.004; it.g = g; it.g0 = g0;
      if (it.mesh.visible !== vis) it.mesh.visible = vis; const lv = vis && !it.body; if (it.line.visible !== lv) it.line.visible = lv;
      if (!vis) { if (it.body) it.body.place(); return; } shown++;
      it.mesh.matrix.makeBasis(it.E, it.N, b3u.copy(it.C).multiplyScalar(g)).setPosition(it.C); it.mesh.matrixWorldNeedsUpdate = true;
      if (it.bm) { let dl = it.lon0 - view.lon; dl -= Math.round(dl / 360) * 360; it.bm.x = dl * DEG; it.bm.y = it.my0 - Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, view.lat)) * DEG / 2)); }
      it.line.matrix.copy(it.mesh.matrix); it.line.matrixWorldNeedsUpdate = true; if (it.body) it.body.place();
    });
    b3.shown = shown;
    b3U.uCamH.value = Math.max(camera.position.length() - 1, 1e-7);
    const k = (0.32 + 0.8 * Math.max(0, Math.min(1, T0.dot(U.uSun.value) * 0.6 + 0.45))) * 0.55; b3U.uFogCol.value.set(0.30 * k, 0.54 * k, k);
  }
  /* The arcade can take one landmark out of its tile and move it: the tile's mesh is drawn without that body, and the same triangles are
     drawn once more with only that body, under a matrix of their own (a shift east, north and up in metres, a stretch, a turn). */
  const bm1 = new THREE.Matrix4(), bm2 = new THREE.Matrix4(), bv = new THREE.Vector3();
  function landmarkBody(tx, ty, grp, lon, lat) {
    const it = b3.items.get(tx + '/' + ty + '/tall'); if (!it || !it.mesh || it.body || !(grp > 0)) return null;
    const vary = function (gone, only) { return new THREE.ShaderMaterial({ uniforms: Object.assign({}, b3U, { uGone: { value: gone }, uOnly: { value: only }, uTint: { value: new THREE.Vector3() } }), vertexShader: b3Mat.vertexShader, fragmentShader: b3Mat.fragmentShader, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); };
    const rest = vary(grp, 0), only = vary(0, grp), solo = new THREE.Mesh(it.mesh.geometry, only);
    solo.matrixAutoUpdate = false; solo.frustumCulled = false; solo.renderOrder = 0.6; scene.add(solo); it.mesh.material = rest;
    ll2v(lon, lat, 1, bv).sub(it.C);
    const B = { e: 0, n: 0, u: 0, sx: 1, sy: 1, sz: 1, ang: 0, spin: 0, show: true, tint: only.uniforms.uTint.value, cx: bv.dot(it.E), cy: bv.dot(it.N), alive: true };
    B.place = function () {
      const R = 6371008.8, m = solo.matrix.makeBasis(it.E, it.N, bv.copy(it.C).multiplyScalar(it.g0 || 0)).setPosition(it.C).multiply(bm1.makeTranslation(B.cx + B.e / R, B.cy + B.n / R, B.u / R));   /* its own height, whatever the city around it does */
      if (B.sx !== 1 || B.sy !== 1 || B.sz !== 1 || B.spin) m.multiply(bm1.makeRotationZ(B.ang + B.spin)).multiply(bm2.makeScale(B.sx, B.sy, B.sz)).multiply(bm1.makeRotationZ(-B.ang));
      m.multiply(bm1.makeTranslation(-B.cx, -B.cy, 0)); solo.matrixWorldNeedsUpdate = true; solo.visible = B.show && it.mesh.visible;
    };
    B.dispose = function () { if (!B.alive) return; B.alive = false; scene.remove(solo); if (it.mesh) it.mesh.material = b3Mat; rest.dispose(); only.dispose(); it.body = null; };
    it.body = B; B.place(); return B;
  }
  /* how far the building under a name has risen: 0 on the flat map, 1 when it stands; tall ones and landmarks are in the tile's skyline */
  function roofRise(lon, lat, tall) {
    const n = 16384, ax = mercX(((lon + 180) % 360 + 360) % 360 - 180) * n, ay = mercY(Math.max(-85, Math.min(85, lat))) * n, tx = Math.floor(ax), ty = Math.floor(ay);
    let it = b3.items.get(tx + '/' + ty + '/tall'), g = tall && it ? it.g || 0 : 0;
    if (g < 1) { it = b3.items.get(tx + '/' + ty + '/' + ((Math.floor(ay * 4) & 3) * 4 + (Math.floor(ax * 4) & 3))); if (it && it.g > g) g = it.g; }
    return g;
  }

  /* ---- flights: along the great circle, rising when the hop is long, settling at the new distance ---- */
  const fa = new THREE.Vector3(), fb = new THREE.Vector3(), fp = new THREE.Vector3();
  function flyTo(lon, lat, range, o) {
    o = o || {};
    return new Promise(function (resolve) {
      if (view.fly) view.fly.done(false);
      if (!street.svc && A.streets && range < 0.06 && !img.offline) street.svc = streetService({ json: A.streets.json, tpl: A.streets.tpl, lang: A.streets.lang, small: SMALL, noWorker: A.streets.noWorker });      /* a flight that ends low asks for the street map as it leaves, not as it arrives */
      const a = ll2v(view.lon, view.lat, 1, new THREE.Vector3()), b = ll2v(lon, lat, 1, new THREE.Vector3());
      const ang = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))), r0 = view.range, r1 = clampRange(range);
      const L0 = Math.log(r0), L1 = Math.log(r1), top = Math.log(Math.max(r0, r1, Math.min(maxRange(), 0.25 + ang * 1.35)));
      const hop = Math.max(0, top - Math.max(L0, L1));
      const dur = A.reduceMotion ? 0.01 : (o.duration || Math.min(7.5, 1.8 + ang * 1.4 + Math.abs(L1 - L0) * 0.2 + hop * 0.7));
      if (!o.keepAuto) view.auto = false; view.vlon = view.vlat = 0;
      view.fly = { a: a, b: b, ang: ang, L0: L0, L1: L1, hop: hop, t: 0, dur: dur, h0: view.heading, tu0: view.tiltUser, done: function (ok) { view.fly = null; resolve(ok); } };
      warmView(lon, lat, r1);
    });
  }
  function stepFly(dt) {
    const f = view.fly; f.t = Math.min(1, f.t + dt / f.dur);
    const t = f.t, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    if (f.ang > 1e-4) { const s = Math.sin(f.ang); fp.copy(f.a).multiplyScalar(Math.sin((1 - e) * f.ang) / s).addScaledVector(f.b, Math.sin(e * f.ang) / s); } else fp.copy(f.b);
    view.lon = Math.atan2(-fp.z, fp.x) / DEG; view.lat = Math.asin(Math.max(-1, Math.min(1, fp.y / fp.length()))) / DEG;
    const ez = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    view.range = Math.exp(f.L0 + (f.L1 - f.L0) * ez + f.hop * 4 * t * (1 - t));
    view.heading = f.h0 * (1 - e); view.tiltUser = f.tu0 * (1 - e);
    view.goal.lon = view.lon; view.goal.lat = view.lat; view.goal.range = view.range;
    if (f.t >= 1) f.done(true);
  }
  const T0 = new THREE.Vector3(), Nn = new THREE.Vector3(), Ee = new THREE.Vector3();
  function placeCamera() {
    const lo = view.lon * DEG, la = view.lat * DEG, t = view.tilt * DEG, hd = view.heading * DEG;
    ll2v(view.lon, view.lat, 1, T0);
    Nn.set(-Math.sin(la) * Math.cos(lo), Math.cos(la), Math.sin(la) * Math.sin(lo)); Ee.set(-Math.sin(lo), 0, -Math.cos(lo));
    const hx = Nn.x * Math.cos(hd) + Ee.x * Math.sin(hd), hy = Nn.y * Math.cos(hd) + Ee.y * Math.sin(hd), hz = Nn.z * Math.cos(hd) + Ee.z * Math.sin(hd);
    camera.position.set(T0.x * (1 + view.range * Math.cos(t)) - hx * view.range * Math.sin(t), T0.y * (1 + view.range * Math.cos(t)) - hy * view.range * Math.sin(t), T0.z * (1 + view.range * Math.cos(t)) - hz * view.range * Math.sin(t));
    if (relK > 0) {                                 /* over rising ground the camera keeps clear of it */
      const cl = camera.position.length(), need = 1 + lift(Math.atan2(-camera.position.z, camera.position.x) / DEG, Math.asin(Math.max(-1, Math.min(1, camera.position.y / cl))) / DEG) + Math.max(4e-6, view.range * 0.04);
      if (cl < need) camera.position.multiplyScalar(need / cl);
    }
    camera.up.set(hx, hy, hz); camera.lookAt(T0);
    const alt = camera.position.length() - 1;
    camera.near = Math.max(2e-6, alt * (view.range < 0.0025 ? 0.06 : 0.3)); camera.far = camera.position.length() + 1.2; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    /* the ground patch sits at the point in view, with its axes east, north and up */
    patch.matrix.makeBasis(Ee, Nn, T0).setPosition(T0); patch.matrixWorldNeedsUpdate = true;
    U.uA.value.set(Math.sin(la), Math.cos(la), (((view.lon + 180) % 360 + 360) % 360 - 180) * DEG, la);
    view.zoom = view.baseDist / camera.position.length();
  }

  /* ---- the opening: the night side first, then day breaking over it, then the data ---- */
  const open = { started: false, t: 0, sweep: A.reduceMotion ? 1 : 0, data: A.reduceMotion ? 1 : 0, sweepAt: -1 };
  function startOpening() {
    open.started = true; open.t = 0;
    const lon1 = view.lon, lat1 = view.lat, r1 = view.range;
    view.goal.lon = lon1; view.goal.lat = lat1; view.goal.range = r1;
    if (A.reduceMotion) return;
    view.lon -= 28; view.range = clampRange(r1 * 2.3); view.goal.lon = view.lon; view.goal.lat = view.lat; view.goal.range = view.range;
    U.uOpenAx.value.copy(Ee.set(-Math.sin(lon1 * DEG), 0, -Math.cos(lon1 * DEG)));
    flyTo(lon1, lat1, r1, { duration: 4.6, keepAuto: true });
  }

  let last = performance.now(), frameCb = null, activePlume = 0, plumeGain = 1, flowClock = 0, load = 1, govT = 0, govN = 0;
  const FLOW_DT = 1 / 60;
  function flowStep() {
    wind.mesh.visible = layers.wind; ocean.mesh.visible = layers.ocean; plume.mesh.visible = layers.co2;
    if (layers.wind) wind.step(Math.round(wind.n * load), 1); if (layers.ocean) ocean.step(Math.round(ocean.n * load), 1); if (layers.co2) plume.step(Math.round(activePlume * load), plumeGain);
    fadeMat.uniforms.tPrev.value = rtA.texture; fadeMat.uniforms.uFade.value = layers.wind ? 0.962 : 0.976;
    renderer.autoClear = false; renderer.setRenderTarget(rtB); renderer.render(fadeScene, ortho); renderer.render(lineScene, ortho);
    renderer.setRenderTarget(null); renderer.autoClear = true;
    const t = rtA; rtA = rtB; rtB = t; U.tTrail.value = rtA.texture;
  }
  let dataVis = 0, dataHold = false, dataHoldK = 1;                     /* the tour holds the data back so the places speak */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    if (!paused && dt < 0.1) { govT += dt; govN++; if (govN >= 90) { const avg = govT / govN; if (avg > 0.030) { if (load <= 0.31 && dprCap > 1 && avg > 0.036) { dprCap = 1; resize(); } load = Math.max(0.3, load * 0.75); } else if (avg < 0.019 && load < 1) load = Math.min(1, load * 1.12); govT = 0; govN = 0; } }
    /* imagery limits how close the camera may come */
    view.minRange = img.offline ? 0.25 : img.mode === 'night' ? 0.03 : (street.svc && street.svc.ok && !street.down ? STREET_MIN : 0.0075);
    if (!street.svc && A.streets && view.range < 0.06) street.svc = streetService({ json: A.streets.json, tpl: A.streets.tpl, lang: A.streets.lang, small: SMALL, noWorker: A.streets.noWorker });
    if (view.fly) stepFly(dt);
    else if (!drag.on) {
      if (Math.abs(view.vlon) + Math.abs(view.vlat) > 1e-6) {
        view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); view.vlon *= 0.93; view.vlat *= 0.93; view.goal.lon = view.lon; view.goal.lat = view.lat;
      }
      const k = 1 - Math.exp(-dt * 7);
      view.lon += (view.goal.lon - view.lon) * k; view.lat += (view.goal.lat - view.lat) * k;
      view.goal.range = clampRange(view.goal.range); view.range = Math.exp(Math.log(view.range) + (Math.log(view.goal.range) - Math.log(view.range)) * k);
      view.idle += dt; if (view.auto && view.idle > 2.5 && !paused) { const d = dt * 1.6 * Math.min(1, view.range / 2); view.lon += d; view.goal.lon += d; }
      if (Math.abs(view.heading) > 0.01 && view.idle > 0.6 && !drag.on) view.heading *= Math.exp(-dt * 1.5);
    }
    if (view.lon > 540 || view.lon < -540) { const w = Math.round(view.lon / 360) * 360; view.lon -= w; view.goal.lon -= w; }
    view.tilt = view.tiltFix != null ? Math.max(0, Math.min(76, view.tiltFix)) : Math.max(0, Math.min(72, autoTilt(view.range) + view.tiltUser));   /* a game may hold the tilt */
    const fk = 1 - Math.exp(-dt * 3.2), fx = focus.tx === null ? focus.cx : focus.tx, fy = focus.ty === null ? focus.cy : focus.ty;
    focus.x += (fx - focus.x) * fk; focus.y += (fy - focus.y) * fk; applyFocus(false);
    placeCamera();
    const near = view.range < 0.45; if ((globe.geometry === globeGeoNear) !== near) globe.geometry = near ? globeGeoNear : globeGeoFar;
    const patchOn = view.range < PATCH_ON && !layers.night && open.sweep >= 1;
    if (patch.visible !== patchOn) { patch.visible = patchOn; globe.visible = !patchOn; }
    sky.position.copy(camera.position); if (starPts) starPts.position.copy(camera.position); starMat.uniforms.uDpr.value = dpr;
    U.uCam.value.copy(camera.position);
    camV.copy(camera.position).normalize();
    const right = d3.set(0, 1, 0).cross(camV).normalize(), upv = o3.copy(camV).cross(right);
    U.uSun.value.copy(camV).multiplyScalar(0.72).addScaledVector(right, -0.52).addScaledVector(upv, 0.46).normalize();
    /* opening clock */
    if (open.started && !A.reduceMotion) {
      open.t += dt;
      if (open.sweepAt < 0) { if (open.t > 3.2 && !img.baseReady) useFallback(); if (img.baseReady || open.t > 7) open.sweepAt = open.t; }
      if (open.sweepAt >= 0) open.sweep = Math.min(1, (open.t - open.sweepAt) / 2.7);
      if (open.sweep > 0.62) open.data = Math.min(1, open.data + dt / 1.8);
    } else if (A.reduceMotion && !img.baseReady && open.started && performance.now() - img.t0 > 4000) useFallback();
    U.uOpen.value = open.sweep;
    skyU.uGain.value = (0.5 + 0.5 * (1 - open.sweep)) * (1 - 0.5 * smooth(0.6, 0.02, view.range));
    /* the data veil lifts between about 4,000 km and 700 km from the ground */
    dataHoldK += ((dataHold ? 0 : 1) - dataHoldK) * (1 - Math.exp(-dt * 2.5));
    dataVis = open.data * smooth(0.11, 0.62, view.range) * dataHoldK;
    U.uData.value = dataVis;
    const lineVis = open.data * smooth(0.06, 0.3, view.range) * dataHoldK;
    coastMat.opacity = 0.34 * lineVis; borderMat.opacity = 0.16 * lineVis; coast.visible = layers.borders && lineVis > 0.01; borders.visible = coast.visible;
    eMat.uniforms.uA.value = dataVis; rMat.uniforms.uA.value = open.data * smooth(0.03, 0.2, view.range);
    U.uBump.value = 1.3 * smooth(0.25, 1.2, view.range);
    /* imagery */
    img.mode = layers.night ? 'night' : 'day'; img.list = img.mode === 'night' ? 'night' : img.day;
    if (lenses.some(function (L) { return L.level >= 0 && L.src && L.src !== tileSource(img.list, L.level); })) lenses.forEach(function (L) { assignLens(L, -1); });
    updateLenses(dt, view.lon, view.lat, groundDegPerPx());
    const order = lenses.slice().sort(function (a, b) { return a.level - b.level; });
    U.tL0.value = order[0].rt.texture; U.tI0.value = order[0].info; U.uL0.value.copy(order[0].u);
    U.tL1.value = order[1].rt.texture; U.tI1.value = order[1].info; U.uL1.value.copy(order[1].u);
    U.tL2.value = order[2].rt.texture; U.tI2.value = order[2].info; U.uL2.value.copy(order[2].u);
    U.uLs.value.set(order[0].src && order[0].src.sparse ? 1 : 0, order[1].src && order[1].src.sparse ? 1 : 0, order[2].src && order[2].src.sparse ? 1 : 0);
    /* street map: below the old limit of the imagery the roads come in over the photograph, and closer still the photograph gives way to the map */
    updateStreets(dt, view.lon, view.lat, view.range * 6371008.8 * 2 * Math.tan(camera.fov * DEG / 2) / height);
    const so = sLenses.slice().sort(function (a, b) { return a.level - b.level; });
    U.tS0.value = so[0].rt.texture; U.tJ0.value = so[0].info; U.uS0.value.copy(so[0].u); U.uO0.value.copy(so[0].o);
    U.tS1.value = so[1].rt.texture; U.tJ1.value = so[1].info; U.uS1.value.copy(so[1].u); U.uO1.value.copy(so[1].o);
    U.tS2.value = so[2].rt.texture; U.tJ2.value = so[2].info; U.uS2.value.copy(so[2].u); U.uO2.value.copy(so[2].o);
    street.vis = street.want ? smooth(0.0075, 0.0056, view.range) : 0;
    U.uStreet.value = street.vis; U.uStreetBg.value = 0.9 * smooth(0.0052, 0.002, view.range); U.uFog.value = 0.9 * smooth(0.0052, 0.002, view.range);
    /* relief: on while the ground patch is, true to scale near the ground and exaggerated from higher up, and flat while a game holds the buildings down */
    const rk = relief.update(dt, view.lon, view.lat, view.range * RELIEF.earth * 2 * Math.tan(camera.fov * DEG / 2) / height, patchOn && img.mode === 'day'), rf = rk * smooth(0.026, 0.014, view.range) * smooth(0.5, 0.98, b3.flat) * (relHold += ((view.tiltFix != null ? 0 : 1) - relHold) * (1 - Math.exp(-dt * 3))), rx = 1 + 0.8 * smooth(0.0012, 0.008, view.range);      /* a game holds the camera (tiltFix): its field is the level ground it was drawn for */
    relK = rf * rx; U.uRb.value.set(relief.lens[0].base, relief.lens[1].base, relief.h0(), relK / RELIEF.earth); U.uRm.value.set(relief.lens[0].mpt, relief.lens[1].mpt); U.uRs.value.set(1.5 * rx, 0.85 * rf);
    updateBuildings(dt, now);
    /* flows only run while the data can be seen */
    const anyFlow = (layers.wind || layers.ocean || layers.co2) && dataVis > 0.01;
    if (anyFlow && !paused) { flowClock += dt; let nst = 0; while (flowClock >= FLOW_DT && nst < 3) { flowStep(); flowClock -= FLOW_DT; nst++; } if (flowClock > FLOW_DT) flowClock = 0; }
    U.uTrailOn.value = (layers.wind || layers.ocean || layers.co2) ? 1 : 0;
    const px = dpr * Math.pow(view.zoom, 0.6) * (height / 900 + 0.35);
    eMat.uniforms.uPx.value = px; rMat.uniforms.uPx.value = px;
    renderer.render(scene, camera);
    updateLabels(dt);
    if (frameCb) frameCb(dt);
    if (api.onGame) api.onGame(dt);
  }

  const api = {
    view: view, layers: layers, pick: pick, project: project, resize: resize, renderer: renderer,
    setLayers: function () {
      U.uMode.value = liveOn && layers.nowT ? 3 : liveOn && layers.nowC ? 4 : layers.temp ? 1 : layers.rain ? 2 : 0; U.uNight.value = layers.night ? 1 : 0; U.uIceOn.value = layers.ice ? 1 : 0;
      coast.visible = layers.borders; borders.visible = layers.borders; reefPts.visible = layers.reefs; emitters.visible = layers.co2 && layers.emitters;
    },
    /* the wind the streaks follow, a value a degree (360 by 181, the first row at the North Pole, the first column at 180 degrees west) */
    setWind: function (u, v) { if (u && v && u.length === 360 * 181 && v.length === u.length) { W.u = u; W.v = v; return true; } return false; },
    /* the picture of the weather now (src/wx.js: wxPicture): four bytes a grid point */
    setLive: function (px, nx, ny) {
      if (!px || px.length !== nx * ny * 4) return false;
      const t = new THREE.DataTexture(px, nx, ny, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      const old = U.tLive.value; U.tLive.value = t; U.uLiveN.value.set(nx, ny); if (old && old !== t) old.dispose(); liveOn = true; api.setLayers(); return true;
    },
    liveReady: function () { return liveOn; },
    setClimate: function (T, iceArea) { U.uT.value = T; rMat.uniforms.uT.value = T; U.uIceR.value = iceRadius(iceArea); },
    setEmitters: function (mt, totalGt) {            /* mt: per-country fossil CO2 in Mt for the current year */
      let sum = 0;
      for (let i = 0; i < nC; i++) eSize[i] = api.emitterSize(Math.max(0, mt[i]));
      for (let q = 0; q < srcCdf.length; q++) { sum += Math.max(0, mt[srcCountry[q]]) * srcShare[q]; srcCdf[q] = sum; }
      srcOn = sum > 0; if (srcOn) for (let q = 0; q < srcCdf.length; q++) srcCdf[q] /= sum;
      eGeo.attributes.aSize.needsUpdate = true;
      activePlume = Math.round(plume.n * Math.max(0, Math.min(1, totalGt / 40))); plumeGain = 1;
    },
    onFrame: function (cb) { frameCb = cb; }, setPaused: function (p) { paused = p; },
    warm: function (n) { for (let i = 0; i < n; i++) flowStep(); },
    pointScale: function () { return eMat.uniforms.uPx.value / dpr; }, emitterSize: function (mt) { return mt > 20 ? 4 + Math.sqrt(mt) * 0.42 : 0; },
    flyTo: flyTo, cancelFly: function () { if (view.fly) view.fly.done(false); }, startOpening: startOpening, loadSky: loadSky, setStars: setStars,
    defaultRange: defaultRange, dataVisible: function () { return dataVis; },
    holdData: function (h) { dataHold = !!h; },
    setFocus: function (x, y) { focus.tx = x == null ? null : x; focus.ty = y == null ? null : y; },
    altitudeKm: function () { return (camera.position.length() - 1) * 6371; },
    imagery: function () {
      let best = null; lenses.forEach(function (L) { if (L.level >= 0 && L.shown > 0.35 && (!best || L.level > best.level)) best = L; });
      return { mode: img.mode, level: best ? best.level : BASE_Z, src: best ? best.src : tileSource(img.list, BASE_Z), plain: img.day === 'plain', offline: img.offline, fallback: img.fallback, baseReady: img.baseReady, loading: inFlight + street.jobs };
    },
    streetKit: streetKit,                           /* the map reader itself, for checks */
    relief: function () { const r = relief.state(); r.drawn = +relK.toFixed(3); return r; }, ground: function (lon, lat) { return lift(lon, lat) * RELIEF.earth; },      /* the state of the relief, and how many metres the ground at a place is drawn above the level of the point in view */
    /* for the arcade: a point above the ground on the screen, the names and shapes of a data tile, the landmark bodies near the view, and a body to move */
    at: function (lon, lat, h, out) { return labelPoint(lon, lat, out, h ? 1 + h / 6371008.8 : 1); },
    size: function () { return [width, height]; },
    labelsAt: function (z, x, y) { return street.svc && street.svc.ok ? labelTile(z, x, y) : null; },
    landmarks: function () {
      const out = []; lab.tiles.forEach(function (T, k) {
        if (k.slice(0, 3) !== '14/' || !T.lm) return; const p = k.split('/');
        T.lm.forEach(function (q) { if (q[6]) out.push({ name: q[2], lon: q[0], lat: q[1], score: q[3], grp: q[6], clon: q[7], clat: q[8], axis: q[9], len: q[10], wid: q[11], whole: q[12], h: q[13], calm: q[14] || 0, tx: +p[1], ty: +p[2] }); });
      }); return out;
    },
    body: landmarkBody, flatten: function (k) { b3.flatTo = k == null ? 1 : k; },
    bodyReady: function (tx, ty) { const it = b3.items.get(tx + '/' + ty + '/tall'); return !!(it && it.mesh && !it.body && it.grow >= 1 && b3.G >= 0.99); },
    releaseTilt: function () { if (view.tiltFix != null) { const a = autoTilt(view.range); view.tiltUser = Math.max(-a, Math.min(72 - a, view.tiltFix - a)); view.tiltFix = null; } },
    buildings: function () { let ready = 0, tallest = 0; b3.items.forEach(function (it) { if (it.mesh) { ready++; tallest = Math.max(tallest, it.maxH || 0); } }); const v = street.svc; return { G: +b3.G.toFixed(3), items: b3.items.size, ready: ready, shown: b3.shown, points: b3.verts, jobs: b3.jobs, waiting: b3.queue.length, tallest: tallest, names: lab.shown.size, built: v ? v.meshes : 0, errors: v ? v.meshErrors : 0, ms: v ? +v.meshMs.toFixed(1) : 0, msMax: v ? +v.meshMsMax.toFixed(1) : 0 }; },
    streets: function () { const v = street.svc; return { ok: !!(v && v.ok), on: street.vis > 0.02 && street.shown > 0, vis: street.vis, level: street.shown, want: street.level, worker: v ? v.worker : null, done: v ? v.done : 0, errors: v ? v.errors : 0, ms: v ? +v.ms.toFixed(1) : 0, msMax: v ? +v.msMax.toFixed(1) : 0, features: v ? v.features : 0, jobs: street.jobs, down: !!street.down, patch: patch.visible }; },
    start: function () { resize(); api.setLayers(); placeCamera(); last = performance.now(); requestAnimationFrame(frame); }
  };
  window.addEventListener('resize', resize);
  return api;
}
