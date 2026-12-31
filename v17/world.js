/* HISPANOS RALLY — construcción visual de cada etapa en low-poly: cielo, luz, relieve suave,
   calzada, agua, barreras, sierras facetadas, vegetación, público, pórticos y meteorología. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX, PR = RR.PROPS;
  const { clamp, lerp, smooth, sat } = U, { Geo, mat, v3, col } = GX;

  /* ---------- Luz del evento ----------
     az/el: acimut y elevación del sol, que queda a la espalda para que el low-poly luzca · fog: [inicio, fin] */
  const LIGHTS = RR.LIGHTS = { evento: { az: 146, el: 37, sun: '#ffe9c4', si: 3.15, sky: '#b9d4ee', gnd: '#8f8a62', hi: 1.12, top: '#2f7ab8', hor: '#d3e4e8', fog: [40, 900], cloud: 0.42, cc: '#fff4ea', exp: 1.0 } };

  /* ---------- Paletas por zona del tramo ----------
     a, b, c: manchas del prado · edge: franja junto a la calzada · rock: laderas */
  const PAL = {
    bosque: { a: '#83984a', b: '#a3a85a', c: '#5c8444', edge: '#a8835a', rock: '#8a8d88' },
    pradera: { a: '#9ba850', b: '#c0b65e', c: '#7c9c49', edge: '#b08a5c', rock: '#9a968a' },
    hayedo: { a: '#a19446', b: '#bd994c', c: '#7a8340', edge: '#a47a52', rock: '#8a8780' },
    ribera: { a: '#7f9d52', b: '#a0b064', c: '#5a8c4e', edge: '#b39c76', rock: '#94968e' },
    barro: { a: '#788a4b', b: '#919658', c: '#5c7644', edge: '#7f5f40', rock: '#8a857a' },
    monte: { a: '#86975a', b: '#a3a56c', c: '#6a8850', edge: '#a8987a', rock: '#8e8b84' },
    pueblo: { a: '#b2ab5e', b: '#cbbb70', c: '#8f9f56', edge: '#c8a878', rock: '#b8a98e' },
    dorado: { a: '#cbb05a', b: '#dec474', c: '#a7a858', edge: '#c0905a', rock: '#b8a98e' }
  };
  /* Tonos de cada planta según la zona en la que crece */
  const TINT = {
    pino: { _: ['#2f664c', '#36774c', '#5f8240', '#2c5d50'], monte: ['#356a50', '#45764c', '#6b8448'], dorado: ['#4f7a40', '#66863e'] },
    haya: { _: ['#6f9a3c', '#88a844', '#5f8f3e'], hayedo: ['#df8a30', '#cc6428', '#e6ae3e', '#b04e2c', '#d9992f'], ribera: ['#7fa544', '#c9a83c', '#6f9a3c'] },
    abedul: { _: ['#a8b848', '#8fa844', '#c6bc4c', '#dcae3c'] }, olivo: { _: ['#7d934a', '#8fa055', '#6b8742'] }, cipres: { _: ['#2b6045', '#336b4b'] }, pinoMed: { _: ['#5f8a3c', '#73963f', '#4f7c3c'] },
    arbusto: { _: ['#5d8a3a', '#7d9a40', '#4f7f3c'], hayedo: ['#b9772e', '#8f8a3a'], dorado: ['#8f9a44', '#a89a40'] },
    hierba: { _: ['#7a9430', '#a8b040', '#5f8a34'], hayedo: ['#a89a3a', '#c8963c', '#8a8a34'], pueblo: ['#b59a3a', '#8f9a3c'], dorado: ['#c9a23c', '#dcb24a', '#a89a3a'], pradera: ['#9fae3c', '#c2b444', '#7a9430'] },
    flor: { _: ['#f4efe2', '#f0c53a', '#d9383a'], pradera: ['#e0413a', '#f4efe2', '#f0c53a', '#e0413a', '#8f6fc0'], dorado: ['#d9383a', '#d9383a', '#f4efe2', '#7f68b8'] }
  };
  const lin = h => { const c = col(h); return [c.r, c.g, c.b]; };
  const mix3 = (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };

  function groundPainter(T) {
    const def = T.def, s = def.seed >>> 0, n = T.n, n1 = U.noise2(s + 201), n2 = U.noise2(s + 202), n3 = U.noise2(s + 203), K = ['a', 'b', 'c', 'edge', 'rock'], Z = def.zonas.map(z => K.map(k => lin(PAL[z.id][k]))), C = K.map(() => new Float32Array(n * 3)), R = Math.round(26 / T.DS), sand = lin('#dcc794'), o = [0, 0, 0];
    // Cada muestra del tramo guarda su paleta ya mezclada con las zonas vecinas
    for (let i = 0; i < n; i++) { const w = []; let m = 0; for (let q = -R; q <= R; q += 2) { const z = T.zona[T.wrap(i + q)]; w[z] = (w[z] || 0) + 1; m++; } for (let k = 0; k < 5; k++) for (let e = 0; e < 3; e++) { let v = 0; w.forEach((c, z) => { v += Z[z][k][e] * c; }); C[k][i * 3 + e] = v / m; } }
    const m3 = (a, i, t) => { for (let e = 0; e < 3; e++) o[e] += (a[i * 3 + e] - o[e]) * t; };
    /** Color lineal del suelo. ny: componente vertical de la normal; e: distancia al borde de la calzada; i: muestra más cercana. */
    return (x, z, h, ny, e, i) => {
      i = clamp(i, 0, n - 1); const a = n1(x / 34, z / 34), b = n2(x / 13, z / 13), q = n3(x / 110, z / 110); o[0] = C[0][i * 3]; o[1] = C[0][i * 3 + 1]; o[2] = C[0][i * 3 + 2];
      m3(C[1], i, smooth(-0.35, 0.55, a + 0.25 * b)); m3(C[2], i, smooth(0.02, 0.55, q * 1.2 - a * 0.35 + b * 0.15) * 0.85); let r = 0; const st = smooth(0.84, 0.66, ny); if (st > 0) { m3(C[4], i, st); r = st; }
      if (T.water != null && h < T.water + 1.5) { const w = smooth(T.water + 1.5, T.water + 0.35, h); mix3(o, o, sand, w); r *= 1 - w; }
      const E = smooth(2.9, 0.0, e + b * 1.0); if (E > 0) { m3(C[3], i, E * 0.92); r *= 1 - E; }
      const d = 1 - 0.18 * smooth(0.05, 0.6, n3(x / 75 + 9, z / 75)); o[0] *= d; o[1] *= d; o[2] *= d; o.r = r; return o;       // sombras de nube
    };
  }

  /* ---------- Sombreadores ---------- */
  /* En calidad baja, una lectura de textura en vez de tres: en equipos sin tarjeta gráfica el suelo se llevaba la mitad del tiempo */
  const DETAIL = `
    uniform sampler2D tN; varying vec3 vW; varying float vRock;
    vec3 groundDetail(vec3 base) {
      #ifdef BARATO
      float kb = 1.0 + (texture2D(tN, vW.xz * 0.07).g - 0.5) * 0.52; return base * mix(kb, 1.0 + (kb - 1.0) * 0.35, vRock * 0.6);
      #else
      float a = texture2D(tN, vW.xz * 0.013).g, b = texture2D(tN, vW.xz * 0.095).g, c = texture2D(tN, vW.xz * vec2(0.42, 0.30)).g, k = 1.0 + (a - 0.5) * 0.30 + (b - 0.5) * 0.26 + (c - 0.5) * 0.24;
      return base * mix(k, 1.0 + (k - 1.0) * 0.35, vRock * 0.6);
      #endif
    }`;
  let BARATO = false; const barato = m => { if (BARATO) m.defines = { ...(m.defines || {}), BARATO: 1 }; return m; };
  const uniT = () => ({ tN: { value: GX.noise() } });
  const FACET = `#include <normal_fragment_begin>
    if (vRock > 0.35) { vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fN, smoothstep(0.35, 0.6, vRock))); }`;

  function terrainMat() {
    const m = new T3.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniT());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRock; varying vec3 vW; varying float vRock;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vRock = aRock;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DETAIL).replace('#include <color_fragment>', 'diffuseColor.rgb = groundDetail(vColor);').replace('#include <normal_fragment_begin>', FACET);
    };
    m.customProgramCacheKey = () => 'suelo'; return barato(m);
  }

  /* Aspecto de cada firme: c0 claro, c1 oscuro · wet: brillo de charcos */
  const LOOK = { asfalto: { c0: '#5e5e61', c1: '#4d4e52' }, tierra: { c0: '#9c7850', c1: '#80603f' }, grava: { c0: '#a5947a', c1: '#887860' }, barro: { c0: '#6b4a31', c1: '#4c3323', wet: 1 }, tierra_dorado: { c0: '#b98a56', c1: '#9c7144' } };
  function roadMat(id, zona) {
    const asph = id === 'asfalto', L = LOOK[id + '_' + zona] || LOOK[id];
    const m = new T3.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniT(), { uC0: { value: col(L.c0) }, uC1: { value: col(L.c1) }, uWet: { value: L.wet || 0 }, uAgua: GX.uni.uWet, uSkyTop: GX.uni.uSkyTop, uSkyHor: GX.uni.uSkyHor, uSunDir: GX.uni.uSunDir, uSunCol: GX.uni.uSunCol });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRock; attribute vec4 aR; varying vec3 vW; varying float vRock; varying vec4 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vRock = aRock; vR = aR;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${DETAIL}
        varying vec4 vR; uniform vec3 uC0, uC1, uSkyTop, uSkyHor, uSunDir, uSunCol; uniform float uWet, uAgua; float gWet;`)
        .replace('#include <color_fragment>', `
          float d = vR.x, sL = vR.y, w = vR.z, ad = abs(d);
          float nA = texture2D(tN, vW.xz * 0.10).g, nB = texture2D(tN, vW.xz * 0.027 + 0.31).g, nC = texture2D(tN, vec2(d * 0.21, sL * 0.022)).g;
          #ifdef BARATO
          float nD = 0.5;
          #else
          float nD = texture2D(tN, vec2(d * 0.55, sL * 0.20)).r;
          #endif
          float edge = ${asph ? 'smoothstep(-0.10, 0.12, w - ad + (nA - 0.5) * 0.35)' : 'smoothstep(-1.05, 0.75, w - ad + (nA - 0.5) * 2.4 + (nB - 0.5) * 1.2)'};
          vec3 rc = mix(uC1, uC0, smoothstep(0.16, 0.84, nB * 0.50 + nC * 0.50)) * (0.95 + 0.10 * nA) * (0.96 + 0.08 * nD);
          rc *= 1.0 - ${asph ? '0.05' : '0.085'} * exp(-pow((ad - 1.05) / 0.62, 2.0)); gWet = 0.0;
          ${asph ? 'float fw = fwidth(d) * 0.75 + 0.008, ln = 1.0 - smoothstep(0.085 - fw, 0.085 + fw, abs(ad - (w - 0.42))); rc = mix(rc, vec3(0.80, 0.77, 0.66), ln * (0.80 + 0.20 * nA)); gWet = uWet * smoothstep(0.44, 0.62, nB) * 0.75;' : ''}
          ${id === 'barro' ? 'float pd = texture2D(tN, vec2(d * 0.115 + 0.2, sL * 0.0105)).g * 0.62 + texture2D(tN, vec2(d * 0.33, sL * 0.037)).g * 0.38; float ch = smoothstep(0.565, 0.595, pd) * smoothstep(0.2, 1.3, w - ad); rc = mix(rc, uC1 * 0.62, ch); gWet = ch * 0.92;' : ''}
          if (uAgua > 0.0) { float ag = smoothstep(0.50, 0.60, nB * 0.62 + nC * 0.38) * uAgua; rc *= 1.0 - uAgua * (0.30 + 0.16 * ag); gWet = max(gWet, uAgua * 0.16 + ag * 0.70); }      // lluvia
          float pool = smoothstep(0.30, 0.38, vR.w + (nA - 0.5) * 0.22); rc = mix(rc, uC1 * 0.55, pool); gWet = max(gWet, pool * 0.95);
          diffuseColor.rgb = edge > 0.995 ? rc : mix(groundDetail(vColor), rc, edge); gWet *= smoothstep(0.75, 1.0, edge);`)
        .replace('#include <opaque_fragment>', `
          if (gWet > 0.01) { vec3 V = normalize(vW - cameraPosition), Rf = reflect(V, vec3(0.0, 1.0, 0.0)); float fr = 0.22 + 0.72 * pow(1.0 - max(-V.y, 0.0), 3.0); vec3 sk = mix(uSkyHor, uSkyTop, clamp(Rf.y * 1.6, 0.0, 1.0)) * 0.92 + uSunCol * pow(max(dot(Rf, uSunDir), 0.0), 60.0) * 0.4; outgoingLight = mix(outgoingLight, sk, clamp(fr * gWet, 0.0, 0.92)); }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'via' + (asph ? 'a' : id === 'barro' ? 'b' : 't'); return barato(m);
  }

  function waterMat(ice) {
    return new T3.ShaderMaterial({
      fog: true, uniforms: T3.UniformsUtils.merge([T3.UniformsLib.fog, { tN: { value: null }, uDeep: { value: col(ice ? '#7fa9c4' : '#0f7f9c') } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>\n }'.replace('; #include', ';\n#include'),
      fragmentShader: `#include <common>
        #include <fog_pars_fragment>
        varying vec3 vW; uniform sampler2D tN; uniform vec3 uDeep, uSkyTop, uSkyHor, uSunDir, uSunCol; uniform float uTime;
        void main() {
          vec3 V = normalize(vW - cameraPosition); float dist = length(vW - cameraPosition);
          ${ice ? `
          vec3 a = texture2D(tN, vW.xz * 0.012).rgb, b = texture2D(tN, vW.xz * 0.05).rgb; float cr = smoothstep(0.06, 0.0, a.b) + 0.6 * smoothstep(0.05, 0.0, b.b);
          vec3 base = mix(uDeep, vec3(0.74, 0.84, 0.91), smoothstep(0.42, 0.66, a.g)); base = mix(base, vec3(0.88, 0.94, 0.97), clamp(cr, 0.0, 1.0) * 0.6); base *= 0.30 + 0.70 * clamp(uSunCol.g * 0.35 + uSkyHor.g * 0.9, 0.0, 1.0);
          vec3 N = vec3(0.0, 1.0, 0.0);` : `
          vec2 q = vW.xz; float k = 1.0 / (1.0 + dist * 0.004);
          vec2 n1 = texture2D(tN, q * 0.021 + vec2(uTime * 0.010, uTime * 0.006)).rg - 0.5, n2 = texture2D(tN, q * 0.083 - vec2(uTime * 0.021, -uTime * 0.013)).gr - 0.5;
          vec3 N = normalize(vec3((n1.y * 0.6 + n2.x * 0.5) * 0.42 * k, 1.0, (n1.x * 0.4 + n2.y * 0.5 + n1.y * 0.3) * 0.42 * k));
          vec3 base = uDeep * (0.40 + 0.95 * clamp(uSunCol.g * 0.36, 0.0, 1.0));`}
          vec3 R = reflect(V, N); R.y = abs(R.y); float fr = ${ice ? '0.10' : '0.03'} + ${ice ? '0.94' : '0.62'} * pow(1.0 - max(dot(-V, N), 0.0), ${ice ? '4.0' : '5.0'});
          vec3 sk = mix(uSkyHor, uSkyTop, clamp(R.y * 1.7, 0.0, 1.0)); vec3 c = mix(base, sk, clamp(fr, 0.0, 1.0));
          c += uSunCol * pow(max(dot(R, uSunDir), 0.0), ${ice ? '160.0' : '240.0'}) * ${ice ? '0.5' : '1.6'};
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`
    });
  }

  /* ---------- Cielo ---------- */
  const QUADV = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const fsq = (() => { let s, c, q; return (R, m, rt) => { if (!s) { s = new T3.Scene(); c = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1); q = new T3.Mesh(new T3.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); } q.material = m; const o = R.getRenderTarget(), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.render(s, c); R.setRenderTarget(o); R.shadowMap.autoUpdate = sh; }; })();
  GX.fsq = fsq; GX.QUADV = QUADV;
  function skyTexture(R, L, size) {
    const rt = new T3.WebGLRenderTarget(size * 2, size, { type: T3.HalfFloatType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: false, generateMipmaps: false }); rt.texture.wrapS = T3.RepeatWrapping;
    const sd = sunDir(L.az, L.el);
    const m = new T3.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: QUADV, uniforms: { tN: { value: GX.noise() }, top: { value: col(L.top) }, hor: { value: col(L.hor) }, cc: { value: col(L.cc) }, sd: { value: sd }, sc: { value: col(L.sun) }, k: { value: new T3.Vector4(L.cloud, L.stars || 0, L.aurora || 0, L.night || 0) } },
      fragmentShader: `varying vec2 vUv; uniform sampler2D tN; uniform vec3 top, hor, cc, sd, sc; uniform vec4 k;
        float n(vec2 p) { return texture2D(tN, p).g; }
        float fbm(vec2 p) { return n(p) * 0.52 + n(p * 2.13 + 0.17) * 0.27 + n(p * 4.41 + 0.43) * 0.14 + n(p * 9.1 + 0.71) * 0.09; }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float ph = vUv.x * 6.2831853, th = (1.0 - vUv.y) * 3.14159265; vec3 d = vec3(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
          float y = max(d.y, 0.0); vec3 c = mix(hor, top, 1.0 - pow(1.0 - y, 2.6));
          float sdt = max(dot(d, sd), 0.0); c += sc * (pow(sdt, 6.0) * 0.16 + pow(sdt, 40.0) * 0.22) * (1.0 - k.x * 0.8) * (1.0 - k.w * 0.85);
          if (k.y > 0.0 && d.y > 0.0) { vec2 g = vec2(ph * 90.0 * sin(th), th * 90.0), id = floor(g); float r = h2(id); vec2 o = fract(g) - 0.5 - (vec2(h2(id + 3.1), h2(id + 7.7)) - 0.5) * 0.6; float st = step(0.935, r) * smoothstep(0.13, 0.02, length(o)) * (0.4 + 2.2 * h2(id + 1.7)); float mw = pow(max(0.0, 1.0 - abs(dot(d, normalize(vec3(0.6, 0.25, -0.5)))) * 2.6), 2.0) * (0.35 + fbm(d.xz * 0.9)); c += (vec3(0.8, 0.88, 1.0) * st + vec3(0.10, 0.12, 0.20) * mw * 0.55) * smoothstep(0.02, 0.25, d.y) * k.y; }
          if (d.y > 0.012 && k.x > 0.01) {
            vec2 p = d.xz / (d.y + 0.16) * vec2(0.052, 0.125); float cv = k.x; float f = fbm(p + 0.2), f2 = fbm(p + sd.xz * 0.018 + 0.2);
            float lo = mix(0.66, 0.30, cv), a = smoothstep(lo, lo + mix(0.17, 0.30, cv), f) * smoothstep(0.03, 0.22, d.y);
            float lit = clamp(0.62 + (f - f2) * 5.0 + pow(sdt, 8.0) * 0.5, 0.30, 1.35); vec3 cl = mix(cc * 0.66 * mix(vec3(0.86, 0.90, 1.0), vec3(1.0), cv), cc, lit) * mix(1.0, 1.12, pow(sdt, 4.0));
            cl = mix(cl, cl * mix(0.72, 1.0, n(p * 1.7 + 0.5) + 0.25), cv * 0.6); c = mix(c, cl, a * 0.94);
          }
          if (k.z > 0.0 && d.y > 0.0) { for (int i = 0; i < 3; i++) { float fi = float(i); float az = atan(d.x, d.z); float w = n(vec2(az * 0.16 + fi * 0.31, 0.13 * fi)) * 0.55 + 0.10 + fi * 0.10; float rays = 0.45 + 0.75 * n(vec2(az * 2.1 + fi, 0.4)); float yy = d.y - w; float b = smoothstep(-0.03, 0.02, yy) * exp(-max(yy, 0.0) * (5.0 + 3.0 * fi)) * rays; b *= smoothstep(0.25, 0.7, n(vec2(az * 0.22 + fi * 0.4, 0.7))) * smoothstep(3.2, 2.2, abs(az)); c += mix(vec3(0.05, 0.85, 0.42), vec3(0.45, 0.16, 0.85), smoothstep(0.0, 0.30, yy)) * b * 0.55 * k.z; } }
          c = mix(c, hor, smoothstep(0.075, 0.0, d.y)); if (d.y < 0.0) c = hor * mix(1.0, 0.55, smoothstep(0.0, -0.5, d.y));
          gl_FragColor = vec4(c, 1.0);
        }` });
    fsq(R, m, rt); m.dispose(); return rt;
  }
  function sunDir(az, el) { const a = az * Math.PI / 180, e = Math.max(el, 0.5) * Math.PI / 180; return new T3.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); }
  RR.sunDir = sunDir;

  class Sky {
    constructor(R, L, size) {
      this.rt = skyTexture(R, L, size); this.L = L;
      this.mat = new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { t: { value: this.rt.texture }, tint: { value: new T3.Color(1, 1, 1) }, sd: { value: sunDir(L.az, L.el) }, sc: { value: col(L.sun) }, hor: { value: col(L.hor) }, hb: { value: 0 }, moon: { value: L.moon || 0 }, disc: { value: L.cloud > 0.8 ? 0 : 1 } },
        vertexShader: 'varying vec2 vUv; varying vec3 vD; void main() { vUv = uv; vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: `varying vec2 vUv; varying vec3 vD; uniform sampler2D t; uniform vec3 tint, sd, sc, hor; uniform float hb, moon, disc;
          void main() { vec3 d = normalize(vD); vec3 c = texture2D(t, vUv).rgb * tint; float a = max(dot(d, sd), 0.0);
            if (moon > 0.5) { float m = smoothstep(0.99945, 0.99958, a); float sh = smoothstep(0.99935, 0.99990, max(dot(d, normalize(sd + vec3(0.006, 0.004, 0.0))), 0.0)); c = mix(c, vec3(1.7, 1.75, 1.65) * (0.70 + 0.35 * sh), m); c += vec3(0.30, 0.38, 0.55) * pow(a, 260.0) * 0.55; }
            else { c += sc * (smoothstep(0.99955, 0.99985, a) * 14.0 + pow(a, 900.0) * 2.2 + pow(a, 60.0) * 0.20) * disc; }
            c = mix(c, hor, smoothstep(0.10, 0.0, d.y) * hb);
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      this.mesh = new T3.Mesh(new T3.SphereGeometry(10, 48, 24), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -100;
    }
    env(R, gnd) {
      const s = new T3.Scene(), m = this.mat.clone(); m.uniforms.t.value = this.rt.texture; m.depthTest = false; const q = new T3.Mesh(this.mesh.geometry, m); q.frustumCulled = false; s.add(q);
      const g = new T3.Mesh(new T3.CircleGeometry(60, 24), new T3.MeshBasicMaterial({ color: gnd, side: T3.DoubleSide })); g.rotation.x = -Math.PI / 2; g.position.y = -2.2; s.add(g);
      const p = new T3.PMREMGenerator(R), rt = p.fromScene(s, 0.02, 0.1, 100); p.dispose(); m.dispose(); g.material.dispose(); g.geometry.dispose(); return rt;
    }
    dispose() { this.rt.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); }
  }
  RR.Sky = Sky;

  /* ---------- Horizonte: lomas, sierras, mesetas o islas de caras planas ---------- */
  const SIERRA = [{ r: 1330, n: 26, h: [260, 470], w: [170, 290], c: ['#7f8f95', '#aab7ba'], cap: '#e4eaea', hz: 0.44 }, { r: 930, n: 22, h: [120, 250], w: [130, 230], c: ['#6b8084', '#8fa0a0'], hz: 0.28 }, { r: 660, n: 15, h: [46, 118], w: [130, 230], c: ['#2f6650', '#3f7a56'], hz: 0.15 }];
  function backdrop(def, L) {
    const r = U.rng((def.seed >>> 0) + 301), nz = U.noise2((def.seed >>> 0) + 302), fog = lin(L.hor), day = 0.26 + 0.74 * sat(L.si / 2.6), sd = sunDir(L.az, Math.max(L.el, 14)), p = [], c = [], A = new T3.Vector3(), B = new T3.Vector3(), N = new T3.Vector3(), q = [0, 0, 0];
    const face = (a, b, d, k, hz, H) => {
      A.subVectors(b, a); B.subVectors(d, a); N.crossVectors(A, B).normalize(); const cx = (a.x + b.x + d.x) / 3, cz = (a.z + b.z + d.z) / 3; let P3 = [a, b, d]; if (N.x * cx + N.z * cz > 0 && N.y < 0.35) { N.negate(); P3 = [a, d, b]; } if (N.y < 0) { N.negate(); P3 = [P3[0], P3[2], P3[1]]; }
      const li = (0.56 + 0.62 * Math.max(0, N.dot(sd)) + 0.10 * N.y) * (0.95 + 0.10 * r()) * day; for (const v of P3) { p.push(v.x, v.y, v.z); const h = clamp(hz + (1 - hz) * 0.62 * Math.exp(-Math.max(0, v.y + 8) / (H * 0.30)), 0, 1); for (let e = 0; e < 3; e++) c.push(lerp(k[e] * li, fog[e], h)); }
    };
    for (const l of SIERRA) for (let i = 0; i < l.n; i++) {
      const an = (i + r.range(-0.35, 0.35)) / l.n * U.TAU, R = l.r * r.range(0.92, 1.10);
      const H = r.range(l.h[0], l.h[1]), W = r.range(l.w[0], l.w[1]), ox = Math.sin(an) * R, oz = Math.cos(an) * R, m = 7, k0 = lin(l.c[0]), k1 = lin(l.c[1]), cap = l.cap ? lin(l.cap) : null, a0 = r() * 6, J = Array.from({ length: m }, () => r.range(0.78, 1.24));
      const ring = (rad, y, jy) => J.map((j, e) => { const a = a0 + e / m * U.TAU; return v3(ox + Math.sin(a) * rad * j * W, y + r.range(-1, 1) * (jy || 0), oz + Math.cos(a) * rad * j * W); }), kc = t => mix3(q, k0, k1, sat(t + r.range(-0.25, 0.25))).slice();
      const strip = (a, b, t, kk) => { for (let e = 0; e < m; e++) { const f = (e + 1) % m, k = kk || kc(t); face(a[e], a[f], b[f], k, l.hz, H); face(a[e], b[f], b[e], k, l.hz, H); } };
      { const x0 = ring(1, -30), x1 = ring(0.60, H * 0.40, H * 0.09), x2 = ring(0.28, H * 0.74, H * 0.08), t = v3(ox + r.range(-0.1, 0.1) * W, H, oz + r.range(-0.1, 0.1) * W); strip(x0, x1, 0.2); strip(x1, x2, 0.6, null); for (let e = 0; e < m; e++) face(x2[e], x2[(e + 1) % m], t, cap ? mix3(q, kc(0.9), cap, 0.75).slice() : kc(1), l.hz, H); }
    }
    // Lomas continuas que tapan el final del terreno
    const M = 84, lo = ['#648d49', '#86a350'].map(lin), V = (i, a, y) => { const an = i / M * U.TAU; return v3(Math.sin(an) * a, y, Math.cos(an) * a); }, hh = Array.from({ length: M }, (_, i) => { const an = i / M * U.TAU, x = Math.sin(an), z = Math.cos(an); return 14 + 34 * sat(0.5 + 0.7 * nz(x * 2.4, z * 2.4)) + 8 * nz(x * 9, z * 9); });
    for (let i = 0; i < M; i++) { const j = (i + 1) % M, a = V(i, 430, -95), b = V(i + 1, 430, -95), x = V(i, 490, hh[i] * 0.42 - 6), y = V(i + 1, 490, hh[j] * 0.42 - 6), u = V(i, 590, hh[i]), w = V(i + 1, 590, hh[j]); const k = mix3(q, lo[0], lo[1], sat(0.5 + nz(i * 0.7, 3))).slice(); face(a, b, y, k, 0.12, 60); face(a, y, x, k, 0.12, 60); face(x, y, w, k, 0.12, 60); face(x, w, u, k, 0.12, 60); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3));
    const o = new T3.Group(), me = new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, fog: false, side: T3.DoubleSide })); me.frustumCulled = false; me.renderOrder = -50; o.add(me); return o;
  }

  /* ---------- Conjunto de instancias por zonas ---------- */
  const CELL = 40;
  class Scatter {
    constructor(list, o) {
      this.L = list; this.o = o; const n = list.length; this.M = new Float32Array(n * 16); this.map = new Map(); this.dead = new Uint8Array(n);
      const m = new T3.Matrix4(), q = new T3.Quaternion(), e = new T3.Euler(), P = new T3.Vector3(), S = new T3.Vector3();
      this.C = o.tint ? new Float32Array(n * 3) : null; const c = new T3.Color();
      list.forEach((p, i) => {
        e.set(p.rx || 0, p.r || 0, p.rz || 0, 'YXZ'); q.setFromEuler(e); P.set(p.x, p.y, p.z); S.set(p.s * (p.sx || 1), p.s * (p.sy || 1), p.s * (p.sz || 1)); m.compose(P, q, S); m.toArray(this.M, i * 16);
        const k = Math.floor(p.x / CELL) * 5003 + Math.floor(p.z / CELL); let l = this.map.get(k); if (!l) this.map.set(k, l = []); l.push(i);
        if (p.gone) this.dead[i] = 1;
        if (this.C) { o.tint(p, c); this.C[i * 3] = c.r; this.C[i * 3 + 1] = c.g; this.C[i * 3 + 2] = c.b; }
      });
      this.lods = o.lods.map(d => {
        const cap = Math.min(n, d.cap || n), im = new T3.InstancedMesh(d.geo, d.mat, Math.max(1, cap)); im.count = 0; im.frustumCulled = false; im.castShadow = !!d.shadow; im.receiveShadow = !!d.recv; if (d.depth) im.customDepthMaterial = d.depth; if (d.order) im.renderOrder = d.order;
        im.instanceMatrix.setUsage(T3.DynamicDrawUsage); if (this.C) { im.instanceColor = new T3.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(T3.DynamicDrawUsage); }
        return { im, r0: d.r0 || 0, r1: d.r1, cap };
      });
      this.px = 1e9; this.pz = 0; this.pa = 0;
    }
    update(cx, cz, fx, fz, force) {
      const a = Math.atan2(fx, fz), st = this.o.step || 10;
      if (!force && Math.hypot(cx - this.px, cz - this.pz) < st && Math.abs(U.angle(a - this.pa)) < 0.30) return false;
      this.px = cx; this.pz = cz; this.pa = a; const R = this.lods[this.lods.length - 1].r1, n = Math.ceil(R / CELL), ci = Math.floor(cx / CELL), cj = Math.floor(cz / CELL), L = this.L, M = this.M;
      for (const l of this.lods) l.n = 0;
      for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
        const l = this.map.get(i * 5003 + j); if (!l) continue;
        const mx = (i + 0.5) * CELL - cx, mz = (j + 0.5) * CELL - cz, f = mx * fx + mz * fz, d2 = mx * mx + mz * mz; if (d2 > (R + 30) * (R + 30) || (f < -CELL * 1.2 && d2 > 5200)) continue;
        for (const k of l) {
          if (this.dead[k]) continue; const p = L[k], dx = p.x - cx, dz = p.z - cz, d = Math.sqrt(dx * dx + dz * dz);
          for (const q of this.lods) if (d >= q.r0 && d < q.r1 && q.n < q.cap) { q.im.instanceMatrix.array.set(M.subarray(k * 16, k * 16 + 16), q.n * 16); if (this.C) q.im.instanceColor.array.set(this.C.subarray(k * 3, k * 3 + 3), q.n * 3); q.n++; break; }
        }
      }
      for (const q of this.lods) { q.im.count = q.n; q.im.visible = q.n > 0; q.im.instanceMatrix.needsUpdate = true; if (this.C) q.im.instanceColor.needsUpdate = true; }
      return true;
    }
    kill(i) { this.dead[i] = 1; this.px = 1e9; }
    reset() { for (let i = 0; i < this.L.length; i++) this.dead[i] = this.L[i].gone ? 1 : 0; this.px = 1e9; }
    dispose() { for (const q of this.lods) q.im.dispose(); }
  }


  /* ---------- Mundo ---------- */
  class World {
    /** q: calidad {id, far, trees, shadow, sky…} */
    constructor(R, T, q) {
      BARATO = q.id === 'baja'; const tn = GX.noise(), an = BARATO ? 1 : 4; if (tn.anisotropy !== an) { tn.anisotropy = an; tn.minFilter = BARATO ? T3.LinearMipmapNearestFilter : T3.LinearMipmapLinearFilter; tn.needsUpdate = true; }
      this.R = R; this.T = T; this.q = q; const def = this.def = T.def; this.L = LIGHTS[def.light]; this.root = new T3.Group(); this.disp = []; this.scat = {};
      this.paint = groundPainter(T); this.time = 0;
    }
    /** Construcción por pasos para poder mostrar el progreso. */
    *build() {
      const L = this.L, R = this.R, q = this.q, def = this.def;
      this.sky = new Sky(R, L, q.sky); this.root.add(this.sky.mesh); this.disp.push(this.sky);
      this.envRT = this.sky.env(R, col('#8f9a55').multiplyScalar(0.7)); this.env = this.envRT.texture; this.disp.push(this.envRT);
      yield 'Midiendo la luz';
      this.back = backdrop(def, L); this.root.add(this.back);
      this.lights(); yield 'Tallando el relieve';
      this.terrain(); yield 'Compactando el firme';
      this.road(); this.water(); yield 'Montando barreras';
      this.barriers(); this.porticos(); yield 'Plantando el paisaje';
      for (const _ of this.vegetation()) yield 'Plantando el paisaje';
      this.landmarks(); this.fuera = this.root.children.filter(o => !o.isLight && o !== this.sun.target); this.clima = new RR.Clima(this); if (this.T.trampa) this.esc = new RR.Escena(this);
      yield 'Abriendo el tramo';
    }
    lights() {
      const L = this.L, q = this.q;
      this.sun = new T3.DirectionalLight(col(L.sun), 1); this.hemi = new T3.HemisphereLight(col(L.sky), col(L.gnd), 1);
      if (q.shadow) { this.sun.castShadow = true; this.sun.shadow.mapSize.set(q.shadow, q.shadow); const c = this.sun.shadow.camera, s = this.shR = q.shR || 46; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 260; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06; }
      this.root.add(this.sun, this.sun.target, this.hemi);
      this.fog = new T3.Fog(col(L.hor), L.fog[0], Math.min(L.fog[1], q.far)); this.fogBase = [L.fog[0], Math.min(L.fog[1], q.far)]; this.ajusta();
    }
    /** Coloca sol, cielo y niebla según la luz actual. */
    ajusta() {
      const L = this.L, F = this.fog; this.night = L.night || 0; PR.night.value = this.night; GX.uni.uWet.value = L.rain || 0; F.near = L.fog[0]; F.far = Math.min(L.fog[1], this.q.far);
      const d = this.sunD = sunDir(L.az, L.el), c = col(L.sun), h = col(L.hor); this.sun.color.copy(c); this.sun.intensity = 1.12 * L.si; this.hemi.intensity = this.hemiI = 2.15 * L.hi; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.gnd); F.color.copy(h);
      const u = this.sky.mat.uniforms; u.sd.value.copy(d); u.sc.value.copy(c); u.hor.value.copy(h); u.hb.value = 0;
      GX.uni.uSunDir.value.copy(d); GX.uni.uSunCol.value.copy(c).multiplyScalar(this.sun.intensity * 0.32); GX.uni.uSkyTop.value.copy(col(L.top)); GX.uni.uSkyHor.value.copy(h); this.exp = L.exp; if (this.blobM) this.blobM.opacity = L.el === LIGHTS.evento.el ? 0.42 * sat(L.si / 2.6) : 0;
    }
    /** Cambia la hora y el tiempo con el mundo ya hecho: solo se rehacen el cielo, el horizonte y los reflejos. */
    ponLuz(id) {
      const L = LIGHTS[id] || LIGHTS.evento; if (this.L === L) return false; if (this.osc) this.oscuro(false); if (this.lug) this.lug.enciende(false); this.L = L; const R = this.R, viejo = [this.sky.mesh, this.back], muda = (a, b) => { const i = this.fuera.indexOf(a); if (i >= 0) this.fuera[i] = b; this.root.remove(a); this.root.add(b); };
      this.disp = this.disp.filter(d => d !== this.sky && d !== this.envRT); this.sky.dispose(); this.envRT.dispose(); this.back.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
      this.sky = new Sky(R, L, this.q.sky); this.envRT = this.sky.env(R, col(L.suelo || '#8f9a55').multiplyScalar(0.7)); this.env = this.envRT.texture; this.disp.push(this.sky, this.envRT); this.back = backdrop(this.def, L); this.back.visible = !L.ciega; muda(viejo[0], this.sky.mesh); muda(viejo[1], this.back);
      this.ajusta(); this.clima.pon(L); return true;
    }

    terrain() {
      const T = this.T, g = T.grid, q = this.q, N = 32, far = q.near, m = terrainMat(); this.disp.push(m); const paint = this.paint, H = g.h, nx = g.nx, nz = g.nz, c = g.c;
      this.terr = new T3.Group();
      for (let cj = 0; cj < nz - 1; cj += N) for (let ci = 0; ci < nx - 1; ci += N) {
        const i1 = Math.min(nx - 1, ci + N), j1 = Math.min(nz - 1, cj + N); let near = false;
        for (let j = cj; j <= j1 && !near; j += 2) for (let i = ci; i <= i1; i += 2) if (g.dist[j * nx + i] < far) { near = true; break; }
        if (!near) continue;
        const w = i1 - ci + 1, h = j1 - cj + 1, p = new Float32Array(w * h * 3), n = new Float32Array(w * h * 3), cl = new Float32Array(w * h * 3), rk = new Float32Array(w * h), ix = [];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const a = ci + i, b = cj + j, k = b * nx + a, v = j * w + i, x = g.x0 + a * c, z = g.z0 + b * c; let y = H[k];
          const hx = (H[b * nx + Math.min(nx - 1, a + 1)] - H[b * nx + Math.max(0, a - 1)]) / (2 * c), hz = (H[Math.min(nz - 1, b + 1) * nx + a] - H[Math.max(0, b - 1) * nx + a]) / (2 * c), q2 = 1 / Math.sqrt(1 + hx * hx + hz * hz);
          p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z; n[v * 3] = -hx * q2; n[v * 3 + 1] = q2; n[v * 3 + 2] = -hz * q2;
          const e = g.dist[k] - (g.idx[k] >= 0 ? T.hw[g.idx[k]] : 0), o = paint(x, z, y, q2, e, g.idx[k]); cl[v * 3] = o[0]; cl[v * 3 + 1] = o[1]; cl[v * 3 + 2] = o[2]; rk[v] = o.r;
          if (o.r > 0.3 && e > 5) { const j1 = smooth(5, 11, e) * smooth(0.3, 0.8, o.r); p[v * 3 + 1] += (U.hash2(a, b) - 0.5) * 3.0 * j1; p[v * 3] += (U.hash2(a + 77, b) - 0.5) * 2.0 * j1; p[v * 3 + 2] += (U.hash2(a, b + 77) - 0.5) * 2.0 * j1; }
        }
        const hid = (a, b) => { const k = (cj + b) * nx + ci + a; return g.dist[k] < T.hw[Math.max(0, g.idx[k])] - 1.2; };
        for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, d = a + w, e = d + 1, A = hid(i, j), B = hid(i + 1, j), D = hid(i, j + 1), E = hid(i + 1, j + 1); if (!(A && B && D)) ix.push(a, d, b); if (!(B && D && E)) ix.push(b, d, e); }
        if (!ix.length) continue;
        const G = new T3.BufferGeometry(); G.setAttribute('position', new T3.BufferAttribute(p, 3)); G.setAttribute('normal', new T3.BufferAttribute(n, 3)); G.setAttribute('color', new T3.BufferAttribute(cl, 3)); G.setAttribute('aRock', new T3.BufferAttribute(rk, 1)); G.setIndex(ix); G.computeBoundingSphere();
        const M = new T3.Mesh(G, m); M.receiveShadow = !!q.shadow; M.renderOrder = 2; this.terr.add(M);
      }
      this.root.add(this.terr);
    }

    road() {
      const T = this.T, n = T.n, q = this.q, D = T.DS, SH = T.SH, g = {}, paint = this.paint, mats = {}; this.roadG = new T3.Group();
      const cols = w => [-(w + SH), -(w + SH * 0.62), -(w + SH * 0.28), -w, -w * 0.62, -w * 0.3, 0, w * 0.3, w * 0.62, w, w + SH * 0.28, w + SH * 0.62, w + SH], K = 13, CH = 56, end = n - 1, clave = i => { const id = RR.SURF[T.surf[i]].id, z = this.def.zonas[T.zona[i]].id; return LOOK[id + '_' + z] ? id + '_' + z : id; };
      // Tramos por firme, partidos en trozos para poder descartar los que no se ven
      const runs = []; for (let i = 0; i < end;) { let j = i; while (j < end && clave(j) === clave(i) && j - i < CH) j++; runs.push([i, j]); i = j; }
      for (const [a, b] of runs) {
        const id = clave(a), m = mats[id] = mats[id] || roadMat(...id.split('_')), R = b - a + 1, p = new Float32Array(R * K * 3), nn = new Float32Array(R * K * 3), cl = new Float32Array(R * K * 3), ar = new Float32Array(R * K * 4), rk = new Float32Array(R * K), ix = [];
        for (let r = 0; r < R; r++) {
          const i = T.wrap(a + r), W = T.hw[i], C = cols(W), lx = T.tz[i], lz = -T.tx[i], s = (a + r) * D;
          for (let k = 0; k < K; k++) {
            const d = C[k], x = T.x[i] + lx * d, z = T.z[i] + lz * d, v = r * K + k; let h; const edge = k === 0 || k === K - 1;
            T.ground(x, z, i, g); h = g.h; if (edge) h = T.gridH(x, z) - 0.02;
            if (Math.abs(g.d) < Math.abs(d) - 0.7) h = Math.min(h, T.gridH(x, z)) - 0.05;                       // interior de horquilla
            p[v * 3] = x; p[v * 3 + 1] = h; p[v * 3 + 2] = z; nn[v * 3] = g.nx; nn[v * 3 + 1] = g.ny; nn[v * 3 + 2] = g.nz;
            const o = paint(x, z, h, Math.max(g.ny, 0.86), Math.abs(d) - W, i); cl[v * 3] = o[0]; cl[v * 3 + 1] = o[1]; cl[v * 3 + 2] = o[2]; rk[v] = 0;
            ar[v * 4] = d; ar[v * 4 + 1] = s; ar[v * 4 + 2] = W; ar[v * 4 + 3] = Math.abs(d) <= W + 0.4 ? RR.poolDepth(T, i, i * D, d) : 0;
          }
          if (r) for (let k = 0; k < K - 1; k++) { const u = (r - 1) * K + k, w = r * K + k; ix.push(u, w, u + 1, u + 1, w, w + 1); }
        }
        const G = new T3.BufferGeometry(); G.setAttribute('position', new T3.BufferAttribute(p, 3)); G.setAttribute('normal', new T3.BufferAttribute(nn, 3)); G.setAttribute('color', new T3.BufferAttribute(cl, 3)); G.setAttribute('aR', new T3.BufferAttribute(ar, 4)); G.setAttribute('aRock', new T3.BufferAttribute(rk, 1)); G.setIndex(ix); G.computeBoundingSphere();
        const M = new T3.Mesh(G, m); M.receiveShadow = !!q.shadow; M.renderOrder = 1; this.roadG.add(M);
      }
      Object.values(mats).forEach(m => this.disp.push(m)); this.root.add(this.roadG);
    }
    /** La laguna: un plano que solo asoma donde el terreno baja de su nivel. */
    water() {
      const T = this.T; if (T.water == null) return; const m = waterMat(); m.uniforms.tN.value = GX.noise(); for (const k of ['uSkyTop', 'uSkyHor', 'uSunDir', 'uSunCol', 'uTime']) m.uniforms[k] = GX.uni[k];
      const L = T.lagos, x0 = Math.min(...L.map(l => l.x - l.r * 1.3)), x1 = Math.max(...L.map(l => l.x + l.r * 1.3)), z0 = Math.min(...L.map(l => l.z - l.r * 1.3)), z1 = Math.max(...L.map(l => l.z + l.r * 1.3)), g = new T3.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
      this.sea = new T3.Mesh(g, m); this.sea.position.set((x0 + x1) / 2, T.water, (z0 + z1) / 2); this.sea.renderOrder = 3; this.root.add(this.sea); this.disp.push(m);
    }

    /* Barreras extruidas a lo largo de la calzada */
    barriers() {
      const T = this.T, D = T.DS, ID = RR.BAR_ID, solid = this.solid = PR.solid(), stone = solid; this.disp.push(solid); const G = this.barG = new T3.Group(), stacks = [], bales = [];
      const at = (i, side) => { const q = T.wrap(i), d = (side ? -1 : 1) * T.barD[side][q]; return { x: T.x[q] + T.tz[q] * d, z: T.z[q] - T.tx[q] * d, lx: T.tz[q] * (side ? -1 : 1), lz: -T.tx[q] * (side ? -1 : 1), q, d, y: 0 }; };
      const yAt = (x, z, q) => T.ground(x, z, q, TMP).h;
      for (const r of T.barRuns) {
        const B = new Geo(), n = r.b - r.a; if (n < 2) continue; const P = []; for (let i = r.a; i <= r.b; i++) { const o = at(i, r.side); o.y = yAt(o.x, o.z, o.q); P.push(o); }
        const S = (o, off, h) => v3(o.x + o.lx * off, o.y + h, o.z + o.lz * off), strip = (prof, c, st, uvf) => { for (let i = 0; i < P.length - 1; i += st) { const a = P[i], b = P[Math.min(P.length - 1, i + st)]; for (let k = 0; k < prof.length - 1; k++) { const p0 = S(a, prof[k][0], prof[k][1]), p1 = S(b, prof[k][0], prof[k][1]), p2 = S(b, prof[k + 1][0], prof[k + 1][1]), p3 = S(a, prof[k + 1][0], prof[k + 1][1]), cc = typeof c === 'function' ? c(i, k) : c; if (r.side) B.quad(p1, p0, p3, p2, cc); else B.quad(p0, p1, p2, p3, cc); } } };
        if (r.id === ID.guarda) {
          strip([[0.02, 0.42], [-0.05, 0.50], [0.0, 0.57], [-0.05, 0.64], [0.02, 0.74], [0.05, 0.74], [0.04, 0.42]], (i, k) => col(k === 1 || k === 3 ? '#b9bec2' : '#8f959a'), 2);
          for (let i = 0; i < P.length; i += 3) { const o = P[i]; B.box(0.09, 0.95, 0.12, o.x + o.lx * 0.12, o.y + 0.28, o.z + o.lz * 0.12, col('#7d8388'), 0, Math.atan2(o.lx, o.lz), 0); if (i % 6 === 0) B.box(0.10, 0.09, 0.03, o.x - o.lx * 0.02, o.y + 0.80, o.z - o.lz * 0.02, i % 12 ? col('#f2c21a') : col('#c8191e'), 0, Math.atan2(o.lx, o.lz), 0); }
        } else if (r.id === ID.muro) {
          const nn = U.noise2(r.a + 7), h = i => 0.80 + 0.10 * nn(i * 0.55, r.a), base = '#d9bf96', c0 = col(base), c1 = col(base).multiplyScalar(0.84);
          for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ha = h(i), hb = h(i + 1), k = c0.clone().lerp(c1, sat(0.5 + nn(i * 1.7, 4))); const q = [[S(a, 0, -0.5), S(b, 0, -0.5), S(b, 0.03, hb), S(a, 0.03, ha)], [S(a, 0.03, ha), S(b, 0.03, hb), S(b, 0.42, hb - 0.03), S(a, 0.42, ha - 0.03)], [S(a, 0.42, ha - 0.03), S(b, 0.42, hb - 0.03), S(b, 0.46, -0.8), S(a, 0.46, -0.8)]]; q.forEach((f, j) => { const cc = j === 1 ? k.clone().multiplyScalar(1.12) : k; if (r.side) B.quad(f[1], f[0], f[3], f[2], cc); else B.quad(f[0], f[1], f[2], f[3], cc); }); }
          for (const [o, s] of [[P[0], 0], [P[P.length - 1], 1]]) { const f = [S(o, 0, -0.5), S(o, 0.03, 0.8), S(o, 0.42, 0.78), S(o, 0.46, -0.8)]; if ((s ^ r.side) & 1) f.reverse(); B.quad(f[0], f[1], f[2], f[3], c0); }
        } else if (r.id === ID.valla) {
          const w = col('#8a6a48'), w2 = col('#735537'); for (const y of [0.42, 0.82]) strip([[-0.02, y], [-0.02, y + 0.13], [0.03, y + 0.13], [0.03, y]], w, 2);
          for (let i = 0; i < P.length; i += 2) { const o = P[i]; B.box(0.10, 1.25, 0.10, o.x + o.lx * 0.08, o.y + 0.45, o.z + o.lz * 0.08, w2, 0, Math.atan2(o.lx, o.lz), 0); }
        } else if (r.id === ID.ruedas) { let last = null; for (let i = 0, k = 0; i < P.length; i++) { const o = P[i]; for (const u of [0, 0.5]) { const b = P[Math.min(P.length - 1, i + 1)], x = lerp(o.x, b.x, u) + o.lx * 0.36, z = lerp(o.z, b.z, u) + o.lz * 0.36; if (last && Math.hypot(x - last[0], z - last[1]) < 0.72) continue; last = [x, z]; stacks.push({ x, y: yAt(x, z, o.q), z, r: k * 1.3, s: 1, v: k++ % 2 }); } } continue; }
        else if (r.id === ID.paca) { for (let i = 0; i < P.length; i++) { const o = P[i]; if (i % 1 === 0) bales.push({ x: o.x + o.lx * 0.4, y: yAt(o.x + o.lx * 0.4, o.z + o.lz * 0.4, o.q), z: o.z + o.lz * 0.4, r: Math.atan2(T.tx[o.q], T.tz[o.q]), s: 1.08 }); } continue; }
        else continue;
        const geo = B.build(true), M = new T3.Mesh(geo, r.id === ID.muro ? stone : solid); M.castShadow = true; M.receiveShadow = !!this.q.shadow; M.renderOrder = 0; G.add(M);
      }
      this.root.add(G); this.extra = { ruedas: stacks, pacaB: bales };
    }

    /** Pórticos de salida y meta, parrilla pintada y ajedrezado. */
    porticos() {
      const T = this.T, solid = this.solid, sg = this.signMat = new T3.MeshLambertMaterial({ map: GX.signs(), side: T3.DoubleSide }), sh = !!this.q.shadow; this.disp.push(sg); const W = col('#ffffff');
      const LP = PR.LP, NG = col('#1b1d22'), RJ = col('#cf2430'), BL = col('#f4efe2'), OR = col('#e4b04a');
      const portico = (s, kind) => {
        const p = T.point(s, 0), w = T.hw[p.i] + 2.0, L = new LP(5, 0), B = new Geo(), uv = GX.signUV[kind], y0 = 5.35, hh = Math.min(1.0, w * 0.125);
        for (const e of [-1, 1]) { const x = e * w; L.box(1.0, 2.1, 1.0, x, 0.85, 0, RJ); for (const y of [0.95, 1.32]) L.box(1.03, 0.16, 1.03, x, y, 0, BL); L.box(1.12, 0.14, 1.12, x, 1.94, 0, OR); for (const a of [-0.26, 0.26]) for (const b of [-0.26, 0.26]) L.box(0.13, 4.7, 0.13, x + a, 4.2, b, NG); for (let i = 0; i < 4; i++) { L.box(0.62, 0.09, 0.09, x, 2.5 + i * 1.0, 0.26, NG, 0, 0, i & 1 ? 0.6 : -0.6); L.box(0.62, 0.09, 0.09, x, 2.5 + i * 1.0, -0.26, NG, 0, 0, i & 1 ? -0.6 : 0.6); } }
        L.box(2 * w + 0.9, hh * 2 + 0.22, 0.74, 0, y0, 0, NG); L.box(2 * w + 1.0, 0.13, 0.84, 0, y0 + hh + 0.15, 0, OR); L.box(2 * w + 1.0, 0.13, 0.84, 0, y0 - hh - 0.15, 0, OR);
        const q = (z, f) => { const k = w + 0.36, a = v3(-k * f, y0 - hh, z), b = v3(k * f, y0 - hh, z), d = v3(k * f, y0 + hh, z), e = v3(-k * f, y0 + hh, z); B.quad(a, b, d, e, W, [[uv[0], uv[1] + uv[3]], [uv[0] + uv[2], uv[1] + uv[3]], [uv[0] + uv[2], uv[1]], [uv[0], uv[1]]]); }; q(0.385, 1); q(-0.385, -1);
        const g = new T3.Group(), a = new T3.Mesh(L.build(), solid), b = new T3.Mesh(B.build(), sg); a.castShadow = sh; g.add(a, b); g.position.set(p.x, p.y - 0.1, p.z); g.rotation.y = p.psi; this.root.add(g); return g;
      };
      this.archS = portico(T.startS + 14, 'salida'); this.archF = portico(T.finishS, 'meta');
      // Pintura sobre la calzada: ajedrezado en la línea y cajón de salida
      const P = new Geo(), Q = (s, d) => { const q = T.point(s, d); return v3(q.x, T.ground(q.x, q.z, q.i, TMP).h + 0.03, q.z); }, uc = GX.signUV.cuadros, ub = GX.signUV.blanco, solidUV = [[ub[0], ub[1]], [ub[0] + 0.004, ub[1]], [ub[0] + 0.004, ub[1] + 0.004], [ub[0], ub[1] + 0.004]];
      const line = s => { const w = T.hw[T.point(s, 0).i], n = 8; for (let i = 0; i < n; i++) { const a = lerp(-w, w, i / n), b = lerp(-w, w, (i + 1) / n), u0 = uc[0] + uc[2] * i / n * 0.72, u1 = uc[0] + uc[2] * (i + 1) / n * 0.72; P.quad(Q(s - 0.75, b), Q(s - 0.75, a), Q(s + 0.75, a), Q(s + 0.75, b), W, [[u1, uc[1] + uc[3]], [u0, uc[1] + uc[3]], [u0, uc[1]], [u1, uc[1]]]); } };
      const band = (s0, s1, d0, d1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(s1 - s0), Math.abs(d1 - d0)) / 2)); for (let i = 0; i < n; i++) { const L = Math.abs(s1 - s0) > Math.abs(d1 - d0), a = i / n, b = (i + 1) / n, A = L ? [lerp(s0, s1, a), lerp(s0, s1, b), d0, d1] : [s0, s1, lerp(d0, d1, a), lerp(d0, d1, b)]; P.quad(Q(A[0], A[3]), Q(A[0], A[2]), Q(A[1], A[2]), Q(A[1], A[3]), W, solidUV); } };
      line(T.startS + 0.6); line(T.finishS); { const s = T.startS - 0.35, w = 1.55, l = 8.4; band(s - l, s, w - 0.14, w); band(s - l, s, -w, -w + 0.14); band(s - l, s - l + 0.16, -w, w); }
      const pm = new T3.Mesh(P.build(), sg.clone()); pm.material.polygonOffset = true; pm.material.polygonOffsetFactor = -2; pm.material.polygonOffsetUnits = -2; this.disp.push(pm.material); pm.receiveShadow = true; pm.renderOrder = 4; this.root.add(pm);
    }

    *vegetation() {
      const T = this.T, q = this.q, Z = this.def.zonas.map(z => z.id), P = { ...T.props }, solid = this.solid, sh = !!q.shadow, B = PR.build;
      const tr = PR.solid({ tree: 1 }), trf = PR.solid({ tree: 1, fade: 1 }), sf = PR.solid({ fade: 1 }), people = PR.solid({ people: 1 }), dbl = PR.solid({ tree: 1, dbl: 1 }); this.disp.push(tr, trf, sf, people, dbl);
      const vis = Math.min(q.trees, this.fogBase[1] * 0.98), nr = q.treeNear, vary = (p, c) => c.multiplyScalar(0.92 + 0.16 * ((p.v * 7.3) % 1)), pick = l => { const L = l.map(col), k = L.length; return (p, c) => vary(p, c.copy(L[Math.floor(p.v * k) % k])); };
      /** Tono de una planta según la zona donde crece. */
      const porZona = t => { const M = {}; for (const k in TINT[t]) M[k] = TINT[t][k].map(col); return (p, c) => { const L = M[Z[p.zi]] || M._; return vary(p, c.copy(L[Math.floor(p.v * L.length) % L.length])); }; };
      const W = { pino: 3.6, haya: 4.2, olivo: 3.4, abedul: 2.8, pinoMed: 4.6, cipres: 1.5 }, HT = { olivo: 4 }, shadowList = [];
      for (const t in W) if (P[t]) {
        const g = B[t](), gf = B[t + 'Far'](); for (const p of P[t]) { if (p.sy == null) p.sy = 0.90 + 0.28 * ((p.v * 3.7) % 1); if (!p.gone) shadowList.push({ x: p.x, z: p.z, y: p.y, s: p.s * W[t], h: p.s * (HT[t] || 9) }); }
        this.add(t, P[t], { step: 12, tint: porZona(t), lods: [{ geo: g, mat: trf, r1: 30, cap: 90, shadow: sh }, { geo: g, mat: tr, r0: 30, r1: nr, cap: q.capNear, shadow: sh }, { geo: gf, mat: tr, r0: nr, r1: vis, cap: q.capFar }] }); yield 0;
      }
      const FL = ['#1b1d22', '#cf2430', '#e4b04a'].map(col), PEOPLE = ['#d3262a', '#e9a93a', '#2b5c86', '#f4efe2', '#2f7f6a', '#ef6a2a', '#23262c', '#c8202a'].map(col);
      const S = {
        arbusto: [q.bush, tr, porZona('arbusto')], hierba: [q.bush * 0.85, dbl, porZona('hierba'), 1], flor: [q.bush * 0.85, dbl, porZona('flor'), 1], junco: [q.bush * 1.6, dbl, null, 1], roca: [190, sf], penasco: [420, sf], tocon: [90, solid],
        casa: [620, sf, pick(['#f4e6c8', '#ecc890', '#e6a878', '#f6eedc', '#e0946a'])], casona: [620, sf, pick(['#f6eedc', '#eec48a', '#e6a070'])], cabana: [560, sf, pick(['#c08a62', '#a86a48'])], torre: [700, sf, (p, c) => c.set('#ffffff')], carpa: [300, solid, (p, c) => c.copy(p.v < 0.5 ? FL[1] : FL[2])], camion: [320, solid], lena: [260, sf], alpaca: [240, solid],
        troncoCaido: [260, solid], paca: [200, solid], bidon: [150, solid], cono: [110, solid], vallado: [190, solid], posteI: [170, solid, null, 1], posteD: [170, solid, null, 1], puerta: [420, solid], banderola: [360, solid, (p, c) => c.copy(FL[p.tono])]
      };
      if (P.troncoCaido) P.troncoCaido.forEach(p => { if (p.sz == null) { p.sz = p.s; p.s = 1; } });
      for (const t in S) if (P[t]) this.add(t, P[t], { step: 14, tint: S[t][2], lods: [{ geo: B[t](), mat: S[t][1], r1: Math.min(S[t][0], this.fogBase[1]), cap: 1400, shadow: sh && !S[t][3], recv: sh && !['hierba', 'flor', 'junco'].includes(t) }] });
      yield 0;
      this.add('gente', P.gente, { step: 12, tint: (p, c) => c.copy(PEOPLE[Math.floor(p.v * 8)]), lods: [{ geo: B.gente(), mat: people, r1: q.people, cap: 400, shadow: q.shadow > 1024 }] });
      { const nm = this.numMat(), G = new Geo(), wh = col('#fff'); for (const s of [1, -1]) { const z = s * 0.058, a = 0.50 * s; G.quad(v3(-a, 1.98, z), v3(a, 1.98, z), v3(a, 2.86, z), v3(-a, 2.86, z), wh, [[0, 1], [1, 1], [1, 0], [0, 0]]); } this.add('puertaN', P.puerta.map(p => ({ ...p })), { step: 14, tint: (p, c) => { const k = (p.n - 1) % 16; c.setRGB((k % 4) * 0.25, Math.floor(k / 4) * 0.25, 0); }, lods: [{ geo: G.build(), mat: nm, r1: 300, cap: 60 }] }); }
      { const I = P.chevron.filter(p => p.flip > 0), D = P.chevron.filter(p => p.flip < 0); this.chev = P.chevron.map(p => (p.flip > 0 ? ['chevronI', I.indexOf(p)] : ['chevronD', D.indexOf(p)])); for (const [n, l] of [['chevronI', I], ['chevronD', D]]) this.add(n, l, { step: 14, lods: [{ geo: PR.sign[n](), mat: this.signMat, r1: 300, cap: 200, shadow: sh }] }); }
      this.add('ruedasB', this.extra.ruedas, { step: 14, tint: (p, c) => c.copy(p.v ? FL[1] : PEOPLE[3]), lods: [{ geo: B.ruedas(), mat: solid, r1: 260, cap: 700, shadow: sh }] });
      this.add('pacaB', this.extra.pacaB, { step: 14, lods: [{ geo: B.paca(), mat: solid, r1: 260, cap: 500, shadow: sh }] });
      this.blobs(shadowList); yield 0;
    }
    add(t, list, o) { if (!list || !list.length) return; const s = this.scat[t] = new Scatter(list, o); for (const l of s.lods) this.root.add(l.im); return s; }
    /** Números de las puertas: el color de instancia elige la celda del atlas. */
    numMat() { const m = new T3.MeshLambertMaterial({ map: GX.numbers() }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * 0.25 + instanceColor.xy;').replace('#include <color_vertex>', 'vColor = vec3(1.0);'); }; m.customProgramCacheKey = () => 'numeros'; this.disp.push(m); return m; }

    /** Vallas publicitarias, carteles de distancia, guirnaldas, globos y molinos. */
    landmarks() {
      const T = this.T, sg = this.signMat, solid = this.solid, sh = !!this.q.shadow, L = new PR.LP(9, 0), S = new Geo(), W = col('#fff'), NG = col('#1b1d22'), WD = col('#6b4636'), M = new T3.Matrix4(), P = (m, x, y, z) => v3(x, y, z).applyMatrix4(m), OR = col('#e4b04a'), PN = ['#cf2430', '#f4efe2', '#e4b04a', '#1b1d22'].map(col); this.floats = []; this.spin = [];
      for (const l of T.land) {
        if (l.t === 'valla') {
          M.makeRotationY(l.r).setPosition(l.x, l.y, l.z); const u = GX.signUV.m(l.k), w = 2.55, y0 = 0.95, y1 = 2.55; for (const x of [-1.5, 1.5]) L.add(new T3.BoxGeometry(0.17, 1.9, 0.17), M.clone().multiply(mat(x, 0.35, -0.07)), WD); L.add(new T3.BoxGeometry(w * 2 + 0.16, y1 - y0 + 0.16, 0.12), M.clone().multiply(mat(0, (y0 + y1) / 2, 0)), NG);
          S.quad(P(M, -w, y0, 0.07), P(M, w, y0, 0.07), P(M, w, y1, 0.07), P(M, -w, y1, 0.07), W, [[u[0], u[1] + u[3]], [u[0] + u[2], u[1] + u[3]], [u[0] + u[2], u[1]], [u[0], u[1]]]);
        } else if (l.t === 'guirnalda') {                              // banderines de fiesta de lado a lado de la calle
          M.makeRotationY(l.r).setPosition(l.x, 0, l.z); for (const [x, y] of [[l.w, l.yi], [-l.w, l.yd]]) L.add(new T3.BoxGeometry(0.14, 6.4, 0.14), M.clone().multiply(mat(x, y + 2.4, 0)), WD);
          const yi = l.yi + 5.4, yd = l.yd + 5.4, n = 22, at = t => v3(lerp(-l.w, l.w, t), lerp(yd, yi, t) - Math.sin(t * Math.PI) * 0.75, 0).applyMatrix4(M); for (let k = 0; k < n; k++) { const a = at(k / n), b = at((k + 1) / n), c = at((k + 0.5) / n); c.y -= 0.52; a.lerp(b, 0.10); L.tri(a, c, b, PN[k % 4]); L.tri(a, b, c, PN[k % 4]); const u = at(k / n), e = at((k + 1) / n), up = v3(0, 0.03, 0); L.tri(u, e, e.clone().add(up), NG); L.tri(u, e.clone().add(up), e, NG); }
        } else if (l.t === 'globo') { const g = new T3.Mesh(PR.build.globo(), solid); g.position.set(l.x, l.y, l.z); g.rotation.y = l.r; g.scale.setScalar(l.s); this.root.add(g); this.floats.push([g, l.y, l.r]); }
        else if (l.t === 'molino') { const g = new T3.Group(), a = new T3.Mesh(PR.build.molino(), solid), b = new T3.Mesh(PR.build.aspas(), solid); b.position.set(0, 7.1, 2.75); b.rotation.z = l.x; a.castShadow = b.castShadow = sh; g.add(a, b); g.position.set(l.x, l.y, l.z); g.rotation.y = l.r; g.scale.setScalar(l.s); this.root.add(g); this.spin.push(b); }
      }
      const kms = T.land.filter(l => l.t === 'km'); if (kms.length) { const c = GX.canvas(512, 128), g = c.getContext('2d'); g.fillStyle = '#e4b04a'; g.fillRect(0, 0, 512, 128); kms.slice(0, 4).forEach((l, i) => { GX.text(g, l.n >= 1000 ? (l.n / 1000).toString().replace('.', ',') : String(l.n), i * 128 + 64, 52, 78, '#15171b', { max: 112 }); GX.text(g, l.n >= 1000 ? 'KM' : 'M', i * 128 + 64, 104, 32, '#15171b'); }); const t = GX.tex(c, { flipY: false }), m = new T3.MeshLambertMaterial({ map: t }), G = new Geo(); this.disp.push(t, m); kms.slice(0, 4).forEach((l, i) => { M.makeRotationY(l.r).setPosition(l.x, l.y, l.z); L.add(new T3.BoxGeometry(0.13, 1.6, 0.13), M.clone().multiply(mat(0, 0.6, -0.06)), NG); L.add(new T3.BoxGeometry(1.42, 1.42, 0.1), M.clone().multiply(mat(0, 2.0, 0)), NG); G.quad(P(M, -0.62, 1.38, 0.06), P(M, 0.62, 1.38, 0.06), P(M, 0.62, 2.62, 0.06), P(M, -0.62, 2.62, 0.06), W, [[i / 4, 1], [(i + 1) / 4, 1], [(i + 1) / 4, 0], [i / 4, 0]]); }); this.root.add(new T3.Mesh(G.build(), m)); }
      this.hitos = []; if (L.p.length) { const a = new T3.Mesh(L.build(), solid); a.castShadow = sh; a.frustumCulled = false; this.root.add(a); this.hitos.push(a); } if (S.p.length) { const b = new T3.Mesh(S.build(), sg); b.frustumCulled = false; this.root.add(b); this.hitos.push(b); }
    }

    /** Sombras blandas proyectadas de los árboles: baratas y visibles a distancia. */
    blobs(list) {
      const c = GX.canvas(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 3, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.80)'); r.addColorStop(0.55, 'rgba(0,0,0,.46)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      const t = new T3.CanvasTexture(c), d = this.sunD, l = Math.hypot(d.x, d.z) || 1, k = Math.min(2.4, l / Math.max(0.12, d.y)), ang = Math.atan2(d.x, d.z), T = this.T, sh = this.q.shadow ? this.shR * 0.8 : 0;
      const m = this.blobM = new T3.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#000', opacity: 0.42 * sat(this.L.si / 2.6), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      m.onBeforeCompile = s => { s.uniforms.uSh = { value: sh }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vA; uniform float uSh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat dd = distance(instanceMatrix[3].xyz, cameraPosition); vA = uSh > 0.0 ? smoothstep(uSh * 0.8, uSh * 1.25, dd) : 1.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vA;'); };
      const G = new T3.PlaneGeometry(1, 1, 1, 3); G.rotateX(-Math.PI / 2); this.disp.push(m, t);
      const near = list.filter(p => { const g = T.grid, i = clamp(Math.round((p.x - g.x0) / g.c), 0, g.nx - 1), j = clamp(Math.round((p.z - g.z0) / g.c), 0, g.nz - 1); return g.dist[j * g.nx + i] < 75 && !p.gone; });
      const L = near.map(p => { const len = Math.min(p.h * k * 0.62, 12), x = p.x - d.x / l * len * 0.5, z = p.z - d.z / l * len * 0.5; T.ground(x, z, T.nearGlobal(x, z), TMP); return { x, z, y: TMP.h + 0.07, r: ang, s: 1, sx: p.s, sz: p.s + len, rx: 0, n: [TMP.nx, TMP.ny, TMP.nz] }; });
      const s = this.add('sombras', L, { step: 14, lods: [{ geo: G, mat: m, r1: Math.min(150, this.fogBase[1]), cap: 1200, order: 5 }] }); if (!s) return;
      // Inclina cada sombra según la normal del terreno
      const M = new T3.Matrix4(), X = new T3.Vector3(), Y = new T3.Vector3(), Z = new T3.Vector3(); L.forEach((p, i) => { Y.set(p.n[0], p.n[1], p.n[2]); Z.set(Math.sin(p.r), 0, Math.cos(p.r)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); M.makeBasis(X.multiplyScalar(p.sx), Y, Z.multiplyScalar(p.sz)); M.setPosition(p.x, p.y, p.z); M.toArray(s.M, i * 16); });
    }

    /** Bajo tierra no se ve nada de fuera: se esconde el paisaje y se apaga la luz del día. */
    oscuro(on) {
      if (!!on === !!this.osc) return; this.osc = !!on; const S = this.sun, H = this.hemi, F = this.fog;
      if (on) { this.dia = { s: S.intensity, h: H.intensity, c: H.color.clone(), g: H.groundColor.clone(), f: F.color.clone(), n: F.near, l: F.far, v: this.fuera.map(o => o.visible) }; for (const o of this.fuera) o.visible = false; S.intensity *= 0.10; H.intensity = 1.25; H.color.set('#d9b8ff'); H.groundColor.set('#7a4a52'); F.color.set('#0c0714'); F.near = 14; F.far = 105; }
      else { const d = this.dia; S.intensity = d.s; H.intensity = d.h; H.color.copy(d.c); H.groundColor.copy(d.g); F.color.copy(d.f); F.near = d.n; F.far = d.l; this.fuera.forEach((o, i) => { o.visible = d.v[i]; }); this.fz = true; }
      if (this.fx) this.fx.light(S, H, F);
    }
    /* Nochevieja: la luz y la niebla pasan poco a poco del tramo a cada sitio, y el paisaje se esconde cuando ya no se ve */
    luzDe() { const S = this.sun, H = this.hemi, F = this.fog; return { s: S.intensity, h: H.intensity, c: H.color.clone(), g: H.groundColor.clone(), f: F.color.clone(), n: F.near, l: F.far }; }
    poneLuz(d) { const S = this.sun, H = this.hemi, F = this.fog; S.intensity = d.s; H.intensity = this.hemiI = d.h; H.color.copy(d.c); H.groundColor.copy(d.g); F.color.copy(d.f); F.near = d.n; F.far = d.l; this.sky.mat.uniforms.hor.value.copy(d.f); if (this.fx) this.fx.light(S, H, F); }
    /** k: 0 la luz que hay, 1 la del sitio q · b: espesor del banco de niebla. */
    mezcla(k, q, b) {
      const S = this.sun, H = this.hemi, F = this.fog, c = this.cm || (this.cm = new T3.Color()); F.color.lerp(c.set(q.nie[0]), k); F.near = lerp(lerp(F.near, q.nie[1], k), 1, b); F.far = lerp(lerp(F.far, q.nie[2], k), 25, b); H.color.lerp(c.set(q.cielo[0]), k); H.groundColor.lerp(c.set(q.cielo[1]), k); H.intensity = this.hemiI = lerp(H.intensity, 2.15 * q.cielo[2], k); S.intensity = lerp(S.intensity, 1.12 * q.luna, k); this.sky.mat.uniforms.hor.value.copy(F.color); if (this.fx) this.fx.light(S, H, F);
    }
    oculta(on) {
      if (!!on === !!this.apa) return; if (on) { this.apa = this.fuera.map(o => o.visible); for (const o of this.fuera) if (o !== this.sky.mesh && o !== this.clima.g) o.visible = false; } else { this.fuera.forEach((o, i) => { o.visible = this.apa[i]; }); this.apa = null; this.fz = true; }
    }
    /** cam: cámara · focus: punto que siguen las sombras */
    update(dt, cam, focus, force) {
      this.time += dt; GX.uni.uTime.value = this.time; if (focus) GX.uni.uCar.value.copy(focus);
      const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, cx = e[12], cz = e[14];
      if (this.osc || this.apa) { this.sun.position.copy(focus || cam.position).addScaledVector(this.sunD, 120); this.sun.target.position.copy(focus || cam.position); this.sun.target.updateMatrixWorld(); return; } if (this.fz) { this.fz = false; force = true; }
      if (this.back) this.back.position.set(cx, (focus ? focus.y : e[13]) * 0.86, cz);
      for (const f of this.floats || []) { f[0].position.y = f[1] + Math.sin(this.time * 0.35 + f[2]) * 1.6; f[0].rotation.y = f[2] + this.time * 0.03; } for (const b of this.spin || []) b.rotation.z += dt * 0.55;
      // Reparte las actualizaciones entre fotogramas
      const K = this.keys || (this.keys = Object.keys(this.scat)); if (force || !K.length) for (const k of K) this.scat[k].update(cx, cz, fx / l, fz / l, true); else for (let i = 0; i < 5; i++) { this.ki = ((this.ki || 0) + 1) % K.length; this.scat[K[this.ki]].update(cx, cz, fx / l, fz / l); }
      const f = focus || cam.position; if (this.q.shadow) { const s = this.shR, tx = this.sun.target.position, a = f.x + fx / l * s * 0.55, b = f.z + fz / l * s * 0.55, tex = 2 * s / this.q.shadow * 4; tx.set(Math.round(a / tex) * tex, f.y, Math.round(b / tex) * tex); this.sun.position.copy(tx).addScaledVector(this.sunD, 120); this.sun.target.updateMatrixWorld(); } else { this.sun.position.copy(f).addScaledVector(this.sunD, 120); this.sun.target.position.copy(f); this.sun.target.updateMatrixWorld(); }
    }
    /** Elimina un objeto roto; devuelve su matriz para lanzar el resto. */
    breakProp(type, idx) {
      let t = type, i = idx; if (type === 'chevron') { const c = this.chev && this.chev[idx]; if (!c) return null; t = c[0]; i = c[1]; } const s = this.scat[t]; if (!s || i < 0) return null; s.kill(i); if (t === 'puerta' && this.scat.puertaN) this.scat.puertaN.kill(i);
      const l = s.lods[0].im, c = s.C ? new T3.Color(s.C[i * 3], s.C[i * 3 + 1], s.C[i * 3 + 2]) : null; return { geo: l.geometry, mat: l.material, m: new T3.Matrix4().fromArray(s.M, i * 16), type: t, tint: c };
    }
    reset() { for (const k in this.scat) this.scat[k].reset(); if (this.esc) this.esc.reset(); if (this.lug) this.lug.reset(); }
    dispose() {
      if (this.lug) { this.lug.dispose(); this.lug = null; }
      this.clima.pon({}); GX.uni.uWet.value = 0;
      const geos = new Set(); this.root.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.isInstancedMesh) o.dispose(); if (o.material && o.material.isMeshBasicMaterial) o.material.dispose(); }); geos.forEach(g => g.dispose()); for (const d of this.disp) if (d && d.dispose) d.dispose();
      if (this.sun && this.sun.shadow.map) this.sun.shadow.map.dispose(); if (this.root.parent) this.root.parent.remove(this.root);
    }
  }
  const TMP = {};
  RR.World = World;
})();
