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
function rainColor(v) { return stopColor(RAIN_STOPS, v); }

function createGlobe(canvas, A, stageEl) {
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x04070c, 1);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  const tex = {
    day: makeTex(A.img.day, { aniso: Math.min(8, maxAniso) }), night: makeTex(A.img.night, { aniso: Math.min(4, maxAniso) }),
    topo: makeTex(A.img.topo), pattern: makeTex(A.img.pattern, { mip: false }), precip: makeTex(A.img.precip, { mip: false }), mask: makeTex(A.img.mask, { mip: false })
  };
  const lut = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) { const c = tempColor(-2 + 10 * i / 255); lut[i * 4] = c[0]; lut[i * 4 + 1] = c[1]; lut[i * 4 + 2] = c[2]; lut[i * 4 + 3] = 255; }
  const cmap = new THREE.DataTexture(lut, 256, 1, THREE.RGBAFormat); cmap.minFilter = cmap.magFilter = THREE.LinearFilter; cmap.needsUpdate = true;
  const lutP = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) { const c = rainColor(-40 + 80 * i / 255); lutP[i * 4] = c[0]; lutP[i * 4 + 1] = c[1]; lutP[i * 4 + 2] = c[2]; lutP[i * 4 + 3] = 255; }
  const cmapP = new THREE.DataTexture(lutP, 256, 1, THREE.RGBAFormat); cmapP.minFilter = cmapP.magFilter = THREE.LinearFilter; cmapP.needsUpdate = true;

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
  const QUALITY = (Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4) ? 0.55 : 1;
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

  /* ---- globe surface ---- */
  const U = {
    tDay: { value: tex.day }, tNight: { value: tex.night }, tTopo: { value: tex.topo }, tPattern: { value: tex.pattern }, tPrecip: { value: tex.precip }, tMask: { value: tex.mask },
    tCmap: { value: cmap }, tCmapP: { value: cmapP }, uMode: { value: 1 }, tTrail: { value: rtA.texture }, uSun: { value: new THREE.Vector3(1, 0.4, 0.6).normalize() }, uCam: { value: new THREE.Vector3() },
    uT: { value: 1.4 }, uNight: { value: 0 }, uTrailOn: { value: 1 }, uIceOn: { value: 1 }, uIceR: { value: 0.2 },
    uIceC: { value: ll2v(-75, 84.5, 1) }, uPlume: { value: new THREE.Vector3(0.80, 0.52, 1.0) }
  };
  const globeMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: [
      'uniform sampler2D tDay, tNight, tTopo, tPattern, tPrecip, tMask, tCmap, tCmapP, tTrail; uniform vec3 uSun, uCam, uIceC, uPlume;',
      'uniform float uT, uMode, uNight, uTrailOn, uIceOn, uIceR; varying vec2 vUv; varying vec3 vN; varying vec3 vW;',
      'void main(){',
      '  vec3 n = normalize(vN); vec3 day = texture2D(tDay, vUv).rgb; float e = 1.0 / 2048.0;',
      '  float hx = texture2D(tTopo, vUv + vec2(e, 0.0)).r - texture2D(tTopo, vUv - vec2(e, 0.0)).r;',
      '  float hy = texture2D(tTopo, vUv + vec2(0.0, e)).r - texture2D(tTopo, vUv - vec2(0.0, e)).r;',
      '  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0)); vec3 north = cross(n, east);',
      '  vec3 nb = normalize(n - 2.2 * (hx * east + hy * north));',
      '  float diff = clamp(dot(nb, uSun), 0.0, 1.0); float lit = 0.58 + 0.60 * diff;',
      '  vec3 col = day * lit;',
      '  vec3 night = texture2D(tNight, vUv).rgb; col = mix(col, night * 1.25 + day * 0.04, uNight);',
      '  float lum = dot(col, vec3(0.299, 0.587, 0.114)); vec3 tc = vec3(0.0); float a = 0.0;',
      '  if (uMode > 1.5) {',
      '    vec4 pp = texture2D(tPrecip, vUv); float dP = (pp.r * 40.0 - 20.0) * uT;',
      '    tc = texture2D(tCmapP, vec2(clamp((dP + 40.0) / 80.0, 0.0, 1.0), 0.5)).rgb;',
      '    a = smoothstep(1.5, 9.0, abs(dP)) * 0.86 * mix(0.28, 1.0, smoothstep(0.66, 0.80, pp.g));',
      '  } else if (uMode > 0.5) {',
      '    float dT = texture2D(tPattern, vUv).r * 4.0 * uT;',
      '    tc = texture2D(tCmap, vec2(clamp((dT + 2.0) / 10.0, 0.0, 1.0), 0.5)).rgb;',
      '    a = smoothstep(0.15, 2.3, abs(dT)) * 0.84;',
      '  }',
      '  col = mix(col, tc * (0.50 + 0.85 * lum) * (0.80 + 0.35 * diff), a);',
      '  float land = texture2D(tMask, vUv).r; float ang = acos(clamp(dot(n, uIceC), -1.0, 1.0));',
      '  float ice = (1.0 - smoothstep(uIceR - 0.035, uIceR + 0.02, ang)) * (1.0 - smoothstep(0.35, 0.65, land)) * uIceOn * step(0.001, uIceR);',
      '  col = mix(col, vec3(0.88, 0.94, 1.0) * (0.70 + 0.36 * diff), ice * 0.88);',
      '  vec2 px = vec2(1.0 / 2048.0, 1.0 / 1024.0);',
      '  vec4 tr = texture2D(tTrail, vUv) * 0.52 + (texture2D(tTrail, vUv + vec2(px.x, 0.0)) + texture2D(tTrail, vUv - vec2(px.x, 0.0)) + texture2D(tTrail, vUv + vec2(0.0, px.y)) + texture2D(tTrail, vUv - vec2(0.0, px.y))) * 0.24;',
      '  tr *= uTrailOn; float pl = 1.0 - exp(-2.8 * tr.a);',
      '  col = mix(col, uPlume * (0.74 + 0.36 * diff), pl * 0.76);',
      '  col = 1.0 - (1.0 - col) * (1.0 - clamp(tr.rgb * 1.5, 0.0, 1.0));',
      '  vec3 v = normalize(uCam - vW); float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6);',
      '  col += vec3(0.22, 0.48, 1.0) * rim * 0.62;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'].join('\n')
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), globeMat); scene.add(globe);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.0, 96, 64), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vN; void main(){ float f = pow(clamp(0.78 - dot(normalize(vN), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.6); gl_FragColor = vec4(0.30, 0.58, 1.0, 1.0) * f * 0.95; }'
  }));
  atmo.scale.setScalar(1.085); scene.add(atmo);
  /* star field: fixed-seed points far behind the globe */
  const NS = 2600, sPos = new Float32Array(NS * 3), sMag = new Float32Array(NS); let seed = 20261204;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (let i = 0; i < NS; i++) {
    const z = 2 * rnd() - 1, a = 2 * Math.PI * rnd(), r = Math.sqrt(1 - z * z);
    sPos[i * 3] = 170 * r * Math.cos(a); sPos[i * 3 + 1] = 170 * z; sPos[i * 3 + 2] = 170 * r * Math.sin(a); sMag[i] = Math.pow(rnd(), 3.2);
  }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('aMag', new THREE.BufferAttribute(sMag, 1));
  const sMat = new THREE.ShaderMaterial({
    uniforms: { uDpr: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'attribute float aMag; uniform float uDpr; varying float vM; void main(){ vM = aMag; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = (1.0 + 1.9 * aMag) * uDpr; }',
    fragmentShader: 'varying float vM; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(mix(vec3(0.72, 0.80, 1.0), vec3(1.0, 0.96, 0.90), vM), (0.22 + 0.72 * vM) * (1.0 - r * r)); }'
  });
  const sky = new THREE.Points(sGeo, sMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  /* ---- coastlines and borders ---- */
  function linesFrom(list, r) {
    const pts = []; const v = new THREE.Vector3(), w = new THREE.Vector3();
    list.forEach(function (s) { for (let i = 0; i + 3 < s.length; i += 2) { ll2v(s[i], s[i + 1], r, v); ll2v(s[i + 2], s[i + 3], r, w); pts.push(v.x, v.y, v.z, w.x, w.y, w.z); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); return g;
  }
  const coast = new THREE.LineSegments(linesFrom(A.vector.coast, 1.0012), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false }));
  const borders = new THREE.LineSegments(linesFrom(A.vector.borders, 1.0012), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }));
  scene.add(coast); scene.add(borders);

  /* ---- point layers: emitters and coral reefs ---- */
  const C = A.countries.countries, nC = C.length;
  const ePos = new Float32Array(nC * 3), eSize = new Float32Array(nC), tv = new THREE.Vector3();
  C.forEach(function (c, i) { ll2v(c.lon, c.lat, 1.006, tv); ePos[i * 3] = tv.x; ePos[i * 3 + 1] = tv.y; ePos[i * 3 + 2] = tv.z; });
  const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3)); eGeo.setAttribute('aSize', new THREE.BufferAttribute(eSize, 1));
  const eMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aSize; uniform float uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(aSize * uPx, 0.0); }',
    fragmentShader: 'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float ring = smoothstep(0.80, 0.90, r) * (1.0 - smoothstep(0.94, 1.0, r)); gl_FragColor = vec4(0.90, 0.74, 1.0, 0.10 * (1.0 - smoothstep(0.9, 1.0, r)) + 0.9 * ring); }'
  });
  const emitters = new THREE.Points(eGeo, eMat); emitters.frustumCulled = false; scene.add(emitters);
  const reefs = A.vector.reefs, nR = reefs.length / 2, rPos = new Float32Array(nR * 3), rThr = new Float32Array(nR);
  for (let i = 0; i < nR; i++) {
    ll2v(reefs[i * 2], reefs[i * 2 + 1], 1.004, tv); rPos[i * 3] = tv.x; rPos[i * 3 + 1] = tv.y; rPos[i * 3 + 2] = tv.z;
    const q = (i * 0.61803398875) % 1;                                   /* each reef marker gets a fixed bleaching threshold; see Methods */
    rThr[i] = q < 0.8 ? 1.0 + 0.5 * Math.pow(q / 0.8, 1.4) : 1.5 + 0.5 * (q - 0.8) / 0.19;
  }
  const rGeo = new THREE.BufferGeometry(); rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rGeo.setAttribute('aThr', new THREE.BufferAttribute(rThr, 1));
  const rMat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uT: { value: 1.4 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aThr; uniform float uPx, uT; varying float vB; void main(){ vB = smoothstep(aThr - 0.04, aThr + 0.04, uT); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 7.0 * uPx; }',
    fragmentShader: 'varying float vB; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; vec3 alive = vec3(0.10, 0.95, 0.80); vec3 dead = vec3(0.93, 0.93, 0.90); vec3 c = mix(alive, dead, vB); float a = mix(0.95, 0.75, vB) * (1.0 - smoothstep(0.75, 1.0, r)); gl_FragColor = vec4(c, a); }'
  });
  const reefPts = new THREE.Points(rGeo, rMat); reefPts.frustumCulled = false; scene.add(reefPts);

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

  /* ---- camera, interaction ---- */
  const view = { lon: 104, lat: 27, zoom: 1, vlon: 0, vlat: 0, auto: true, idle: 0, baseDist: 4 };
  const layers = { temp: true, rain: false, wind: true, ocean: false, co2: true, ice: true, reefs: false, night: false, borders: true, emitters: true };
  let width = 1, height = 1, dpr = 1, dprCap = 2, paused = false;
  function resize() {
    const r = canvas.getBoundingClientRect(); width = Math.max(1, r.width); height = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const s = stageEl.getBoundingClientRect();
    const freeW = Math.max(160, s.width), freeH = Math.max(160, s.height);
    const Rpx = Math.max(90, Math.min(freeW, freeH) * (freeW < 520 ? 0.47 : 0.43));
    view.baseDist = (height / 2) / (Math.tan(camera.fov * DEG / 2) * Rpx);
    const cx = s.left - r.left + s.width / 2, cy = s.top - r.top + s.height / 2;
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
    camera.updateProjectionMatrix();
  }
  const drag = { on: false, x: 0, y: 0, moved: 0, id: -1 }, pointers = new Map(); let pinch0 = 0, zoom0 = 1;
  canvas.addEventListener('pointerdown', function (e) {
    pointers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; view.vlon = view.vlat = 0; }
    if (pointers.size === 2) { const p = Array.from(pointers.values()); pinch0 = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); zoom0 = view.zoom; drag.on = false; }
    view.idle = 0;
  });
  canvas.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const p = Array.from(pointers.values()); const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch0 > 0) view.zoom = Math.max(0.55, Math.min(3.2, zoom0 * d / pinch0)); return; }
    if (drag.on) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.26 / view.zoom; view.vlon = -dx * k; view.vlat = dy * k; view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); view.idle = 0;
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
    const k = e.key; let used = true;
    if (k === 'ArrowLeft') view.lon -= 12 / view.zoom; else if (k === 'ArrowRight') view.lon += 12 / view.zoom;
    else if (k === 'ArrowUp') view.lat = Math.min(85, view.lat + 8 / view.zoom); else if (k === 'ArrowDown') view.lat = Math.max(-85, view.lat - 8 / view.zoom);
    else if (k === '+' || k === '=') view.zoom = Math.min(3.2, view.zoom * 1.2); else if (k === '-' || k === '_') view.zoom = Math.max(0.55, view.zoom / 1.2); else used = false;
    if (used) { e.preventDefault(); view.idle = 0; view.vlon = view.vlat = 0; }
  });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); view.zoom = Math.max(0.55, Math.min(3.2, view.zoom * Math.exp(-e.deltaY * 0.0012))); view.idle = 0; }, { passive: false });

  const camV = new THREE.Vector3(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect(); const nx = ((cx - r.left) / r.width) * 2 - 1, ny = -((cy - r.top) / r.height) * 2 + 1;
    o3.copy(camera.position); d3.set(nx, ny, 0.5).unproject(camera).sub(o3).normalize();
    const b = o3.dot(d3), c = o3.dot(o3) - 1, disc = b * b - c; if (disc < 0) return null;
    const t = -b - Math.sqrt(disc); if (t < 0) return null;
    const p = o3.clone().addScaledVector(d3, t);
    return { lon: Math.atan2(-p.z, p.x) / DEG, lat: Math.asin(Math.max(-1, Math.min(1, p.y))) / DEG };
  }
  const pv = new THREE.Vector3();
  function project(lon, lat, out) {
    ll2v(lon, lat, 1.012, pv); const vis = pv.dot(camera.position) > 1.0 + 0.22 * camera.position.length();
    pv.project(camera); out.x = (pv.x * 0.5 + 0.5) * width; out.y = (-pv.y * 0.5 + 0.5) * height; out.visible = vis; return out;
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
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    if (!paused && dt < 0.1) { govT += dt; govN++; if (govN >= 90) { const avg = govT / govN; if (avg > 0.030) { if (load <= 0.31 && dprCap > 1 && avg > 0.036) { dprCap = 1; resize(); } load = Math.max(0.3, load * 0.75); } else if (avg < 0.019 && load < 1) load = Math.min(1, load * 1.12); govT = 0; govN = 0; } }
    if (!drag.on) {
      view.lon += view.vlon; view.lat = Math.max(-85, Math.min(85, view.lat + view.vlat)); view.vlon *= 0.93; view.vlat *= 0.93;
      view.idle += dt; if (view.auto && view.idle > 2.5 && !paused) view.lon += dt * 1.6;
    }
    const dist = view.baseDist / view.zoom;
    ll2v(view.lon, view.lat, dist, camera.position); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    U.uCam.value.copy(camera.position);
    camV.copy(camera.position).normalize();
    const right = d3.set(0, 1, 0).cross(camV).normalize(), upv = o3.copy(camV).cross(right);
    U.uSun.value.copy(camV).multiplyScalar(0.72).addScaledVector(right, -0.52).addScaledVector(upv, 0.46).normalize();
    const anyFlow = layers.wind || layers.ocean || layers.co2;
    if (anyFlow && !paused) { flowClock += dt; let nst = 0; while (flowClock >= FLOW_DT && nst < 3) { flowStep(); flowClock -= FLOW_DT; nst++; } if (flowClock > FLOW_DT) flowClock = 0; }
    U.uTrailOn.value = anyFlow ? 1 : 0;
    const px = dpr * Math.pow(view.zoom, 0.6) * (height / 900 + 0.35);
    eMat.uniforms.uPx.value = px; rMat.uniforms.uPx.value = px; sMat.uniforms.uDpr.value = dpr;
    renderer.render(scene, camera);
    if (frameCb) frameCb(dt);
  }

  const api = {
    view: view, layers: layers, pick: pick, project: project, resize: resize, renderer: renderer,
    setLayers: function () {
      U.uMode.value = layers.temp ? 1 : layers.rain ? 2 : 0; U.uNight.value = layers.night ? 1 : 0; U.uIceOn.value = layers.ice ? 1 : 0;
      coast.visible = layers.borders; borders.visible = layers.borders; reefPts.visible = layers.reefs; emitters.visible = layers.co2 && layers.emitters;
    },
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
    start: function () { resize(); api.setLayers(); last = performance.now(); requestAnimationFrame(frame); }
  };
  window.addEventListener('resize', resize);
  return api;
}
