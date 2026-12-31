/* HISPANOS RALLY — base gráfica: constructor de mallas, ruido, carteles y utilidades comunes.
   Todo se genera en el navegador salvo el escudo de la comunidad (img/escudo.webp). */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE;
  const GX = RR.GX = {};
  const col = GX.col = h => new T3.Color(h);

  /* Curva de tono propia: respeta el color plano del low-poly y solo comprime las luces altas. */
  GX.TONE = `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure * 0.86; vec3 a = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
    float p = max(color.r, max(color.g, color.b)); vec3 n = color; if (p > 0.66) { float q = 1.0 - 0.1156 / (p - 0.32); n *= q / p; n = mix(n, vec3(q), 1.0 - 1.0 / (0.15 * (p - q) + 1.0)); }
    return clamp(mix(n, a, TONEMIX), 0.0, 1.0); }`.replace('TONEMIX', '0.42');
  T3.ShaderChunk.tonemapping_pars_fragment = T3.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GX.TONE);

  /* ---------- Constructor de mallas con color por vértice ---------- */
  const _v = new T3.Vector3(), _n = new T3.Vector3(), _m3 = new T3.Matrix3();
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.x = []; }
    /** Añade una geometría de three transformada y pintada (color fijo o función). */
    add(g, m, color, opt) {
      const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal, UV = q.attributes.uv;
      m = m || new T3.Matrix4(); _m3.getNormalMatrix(m);
      const c0 = typeof color === 'function' ? null : color instanceof T3.Color ? color : col(color || '#fff');
      const flip = m.determinant() < 0;
      for (let k = 0; k < P.count; k++) {
        const i = flip ? k - (k % 3) + [0, 2, 1][k % 3] : k;
        _v.fromBufferAttribute(P, i).applyMatrix4(m); _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
        this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
        const c = c0 || color(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z);
        this.c.push(c.r, c.g, c.b);
        if (opt && opt.uv) { const o = opt.uv; this.u.push(o[0] + UV.getX(i) * o[2], o[1] + UV.getY(i) * o[3]); } else this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0);
        this.x.push(opt && opt.x != null ? opt.x : 0);
      }
      return this;
    }
    box(w, h, d, x, y, z, color, rx, ry, rz, opt) { return this.add(new T3.BoxGeometry(w, h, d, (opt && opt.sx) || 1), mat(x, y, z, rx, ry, rz), color, opt); }
    cyl(r0, r1, h, seg, x, y, z, color, rx, ry, rz, open) { return this.add(new T3.CylinderGeometry(r0, r1, h, seg, 1, !!open), mat(x, y, z, rx, ry, rz), color); }
    quad(a, b, c, d, color, uv, x) {
      _v.subVectors(b, a); _n.subVectors(d, a); const N = new T3.Vector3().crossVectors(_v, _n).normalize(), k = color instanceof T3.Color ? color : col(color);
      const V = [a, b, c, a, c, d], W = uv || [[0, 0], [1, 0], [1, 1], [0, 1]], I = [0, 1, 2, 0, 2, 3];
      V.forEach((p, i) => { this.p.push(p.x, p.y, p.z); this.n.push(N.x, N.y, N.z); this.c.push(k.r, k.g, k.b); this.u.push(W[I[i]][0], W[I[i]][1]); this.x.push(x || 0); });
      return this;
    }
    build(extra) {
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(this.u, 2));
      if (extra) g.setAttribute('aX', new T3.Float32BufferAttribute(this.x, 1));
      g.computeBoundingSphere(); return g;
    }
  }
  function mat(x, y, z, rx, ry, rz, sx, sy, sz) {
    return new T3.Matrix4().compose(new T3.Vector3(x || 0, y || 0, z || 0), new T3.Quaternion().setFromEuler(new T3.Euler(rx || 0, ry || 0, rz || 0)), new T3.Vector3(sx || 1, sy == null ? sx || 1 : sy, sz == null ? sx || 1 : sz));
  }
  GX.Geo = Geo; GX.mat = mat; GX.v3 = (x, y, z) => new T3.Vector3(x, y, z);

  /* ---------- Ruido periódico para texturas repetibles ---------- */
  function tileNoise(seed, period) {
    const r = U.rng(seed), g = []; for (let i = 0; i < period * period; i++) { const a = r() * U.TAU; g.push(Math.cos(a), Math.sin(a)); }
    const f = t => t * t * t * (t * (t * 6 - 15) + 10), P = period;
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = U.mod(xi, P), b = U.mod(yi, P), a1 = (a + 1) % P, b1 = (b + 1) % P;
      const d = (i, j, p, q) => { const k = (j * P + i) * 2; return g[k] * p + g[k + 1] * q; };
      const n0 = d(a, b, u, v), n1 = d(a1, b, u - 1, v), n2 = d(a, b1, u, v - 1), n3 = d(a1, b1, u - 1, v - 1), s = f(u), t = f(v);
      return (n0 + s * (n1 - n0) + t * (n2 + s * (n3 - n2) - n0 - s * (n1 - n0))) * 1.5;
    };
  }
  function tileCells(seed, period) {
    const r = U.rng(seed), p = []; for (let i = 0; i < period * period; i++) p.push(r(), r(), r());
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = (U.mod(yi + j, period) * period + U.mod(xi + i, period)) * 3, dx = xi + i + p[k] - x, dy = yi + j + p[k + 1] - y, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; id = p[k + 2]; } else if (d < d2) d2 = d;
      }
      return [Math.sqrt(d1), Math.sqrt(d2), id];
    };
  }
  /** R: grano fino · G: manchas · B: piedras (celdas). */
  let noiseTex = null;
  GX.noise = function () {
    if (noiseTex) return noiseTex;
    const S = 256, d = new Uint8Array(S * S * 4), a = tileNoise(3, 64), b = tileNoise(7, 8), b2 = tileNoise(8, 16), b3 = tileNoise(9, 32), c = tileCells(5, 22), e = tileNoise(4, 128);
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
      const u = x / S, v = y / S;
      const g = 0.5 + 0.30 * a(u * 64, v * 64) + 0.34 * e(u * 128, v * 128);
      const m = 0.5 + 0.42 * b(u * 8, v * 8) + 0.24 * b2(u * 16, v * 16) + 0.14 * b3(u * 32, v * 32);
      const w = c(u * 22, v * 22), st = U.sat((w[1] - w[0]) * 2.2) * (0.45 + 0.55 * w[2]);
      d[k] = U.sat(g) * 255; d[k + 1] = U.sat(m) * 255; d[k + 2] = st * 255; d[k + 3] = 255;
    }
    const t = noiseTex = new T3.DataTexture(d, S, S, T3.RGBAFormat); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };

  /* ---------- Lienzos ---------- */
  GX.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  GX.tex = (c, o) => { const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o || {}); return t; };

  /* ---------- Escudo de la comunidad ---------- */
  /** Rótulo con un nombre para flotar sobre un coche; userData.k es su proporción. */
  GX.rotulo = (t, color) => {
    const c = GX.canvas(8, 72), g = c.getContext('2d'), F = GX.font(40, 800); g.font = F; const w = Math.ceil(Math.min(420, g.measureText(t).width)) + 34; c.width = w; g.font = F; g.fillStyle = '#101114d0'; g.beginPath(); g.moveTo(12, 8); g.lineTo(w, 8); g.lineTo(w - 12, 58); g.lineTo(0, 58); g.fill(); g.fillStyle = color; g.fillRect(0, 58, w - 12, 5); g.fillStyle = '#fff6e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, 35, 420);
    const q = GX.tex(c); q.userData = { k: w / 72 }; return q;
  };
  GX.shield = null;
  GX.loadShield = () => new Promise(res => { const i = new Image(), t = setTimeout(res, 6000); i.onload = () => { clearTimeout(t); GX.shield = i; res(); }; i.onerror = () => { clearTimeout(t); res(); }; i.src = 'img/escudo.webp'; });
  /** Dibuja el escudo centrado en (x, y) con altura h; borde: lo perfila en crema para fondos difíciles. */
  let perfil = null;
  GX.drawShield = (g, x, y, h, borde) => {
    if (!GX.shield) return; if (!borde) { g.drawImage(GX.shield, x - h / 2, y - h / 2, h, h); return; }
    if (!perfil) { const S = 256, s = GX.canvas(S, S), a = s.getContext('2d'); a.drawImage(GX.shield, 12, 12, S - 24, S - 24); a.globalCompositeOperation = 'source-in'; a.fillStyle = '#fff3d6'; a.fillRect(0, 0, S, S); perfil = GX.canvas(S, S); const p = perfil.getContext('2d'); for (let i = 0; i < 16; i++) p.drawImage(s, Math.cos(i / 8 * Math.PI) * 9, Math.sin(i / 8 * Math.PI) * 9); p.drawImage(GX.shield, 12, 12, S - 24, S - 24); }
    g.drawImage(perfil, x - h / 2, y - h / 2, h, h);
  };

  /* ---------- Marcas ficticias y carteles ---------- */
  GX.SPONSORS = [
    { t: 'TERRAL', s: 'NEUMÁTICOS', bg: '#f4efe2', fg: '#c8202a', i: 'rueda' }, { t: 'PEÑALTA', s: 'ROPA DE MONTE', bg: '#123f86', fg: '#f4efe2', i: 'monte' }, { t: 'GRAVITA', s: 'FRENOS', bg: '#15171b', fg: '#ffcb3d', i: 'disco' },
    { t: 'NORTIA', s: 'ENERGÍA', bg: '#ffcb3d', fg: '#15171b', i: 'rayo' }, { t: 'RUDA', s: 'ACEITES', bg: '#0d5c3e', fg: '#f4efe2', i: 'gota' }, { t: 'CÁLIDA', s: 'NARANJAS', bg: '#ec5a1c', fg: '#fff3dd', i: 'sol' }
  ];
  const FN = 'Archivo, "Arial Narrow", Arial, sans-serif';
  GX.font = (px, w, it, st) => `${it ? 'italic ' : ''}${w || 900} ${st || 'condensed'} ${px}px ${FN}`;
  /** Texto ajustado a un ancho máximo. */
  GX.text = (g, t, x, y, px, color, o) => { o = o || {}; g.save(); g.font = GX.font(px, o.w, o.it, o.st); g.fillStyle = color; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width; g.translate(x, y); if (o.max && w > o.max) g.scale(o.max / w, 1); else if (o.fit) g.scale(o.fit / w, 1); g.fillText(t, 0, 0); g.restore(); };
  const icono = (g, k, x, y, r, c, bg) => {
    g.save(); g.translate(x, y); g.fillStyle = c; g.strokeStyle = c; const P = L => { g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(q[0] * r, q[1] * r) : g.moveTo(q[0] * r, q[1] * r))); g.closePath(); g.fill(); };
    if (k === 'rueda' || k === 'disco') { g.beginPath(); g.arc(0, 0, r, 0, U.TAU); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(0, 0, r * 0.62, 0, U.TAU); g.fill(); g.fillStyle = c; for (let i = 0; i < (k === 'rueda' ? 5 : 8); i++) { const a = i / (k === 'rueda' ? 5 : 8) * U.TAU; g.beginPath(); g.arc(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, r * (k === 'rueda' ? 0.16 : 0.09), 0, U.TAU); g.fill(); } }
    if (k === 'monte') { P([[-1, 0.8], [-0.25, -0.85], [0.18, 0.05], [0.42, -0.35], [1, 0.8]]); }
    if (k === 'rayo') P([[0.25, -1], [-0.7, 0.18], [-0.08, 0.18], [-0.3, 1], [0.7, -0.22], [0.08, -0.22]]);
    if (k === 'gota') { g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.95, r * 0.1, r * 0.62, r * 0.55); g.arc(0, r * 0.32, r * 0.66, 0.35, Math.PI - 0.35); g.quadraticCurveTo(-r * 0.95, r * 0.1, 0, -r); g.fill(); }
    if (k === 'sol') { g.beginPath(); g.arc(0, 0, r * 0.56, 0, U.TAU); g.fill(); for (let i = 0; i < 10; i++) { g.save(); g.rotate(i / 10 * U.TAU); g.fillRect(-r * 0.09, -r, r * 0.18, r * 0.30); g.restore(); } }
    g.restore();
  };
  let signTex = null;
  /** Atlas 1024x1024: 0-7 vallas (512x160) · salida y meta (1024x128) · flechas · ajedrezado · colores lisos */
  GX.signs = function () {
    if (signTex) return signTex;
    const S = 1024, c = GX.canvas(S, S), g = c.getContext('2d'); g.fillStyle = '#15171b'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      const x = (i % 2) * 512, y = Math.floor(i / 2) * 160; g.save(); g.beginPath(); g.rect(x, y, 512, 160); g.clip();
      if (i < 6) { const s = GX.SPONSORS[i]; g.fillStyle = s.bg; g.fillRect(x, y, 512, 160); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + 148, 512, 12); icono(g, s.i, x + 80, y + 78, 50, s.fg, s.bg); GX.text(g, s.t, x + 325, y + 66, 104, s.fg, { it: 1, max: 330 }); GX.text(g, s.s, x + 325, y + 124, 30, s.fg, { w: 800, st: 'normal', max: 320 }); }
      else { g.fillStyle = i === 6 ? '#101114' : '#b3141c'; g.fillRect(x, y, 512, 160); g.fillStyle = '#e4b04a'; g.fillRect(x, y, 512, 8); g.fillRect(x, y + 152, 512, 8); GX.drawShield(g, x + 78, y + 82, 150); GX.text(g, 'HISPANOS', x + 325, y + 70, 100, i === 6 ? '#e9b850' : '#fff3dd', { max: 340 }); GX.text(g, i === 6 ? 'RALLY' : 'COMUNIDAD', x + 325, y + 126, 34, i === 6 ? '#ffffff' : '#ffd98a', { w: 800, it: 1, st: 'normal' }); }
      g.restore();
    }
    const cuad = (x, y, w, h, n) => { const k = h / n; for (let b = 0; b < n; b++) for (let a = 0; a * k < w; a++) { g.fillStyle = (a + b) & 1 ? '#f6f3ea' : '#15171b'; g.fillRect(x + a * k, y + b * k, Math.min(k, w - a * k), k); } };
    const big = (y, t, bg, fin) => {
      g.save(); g.beginPath(); g.rect(0, y, 1024, 128); g.clip(); g.fillStyle = '#101114'; g.fillRect(0, y, 1024, 128); g.fillStyle = '#e4b04a'; g.fillRect(0, y, 1024, 6); g.fillRect(0, y + 122, 1024, 6);
      if (fin) cuad(0, y + 6, 116, 116, 4); else { g.fillStyle = '#c8202a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 34 - 20, y + 122); g.lineTo(i * 34, y + 122); g.lineTo(i * 34 + 40, y + 6); g.lineTo(i * 34 + 20, y + 6); g.fill(); } }
      GX.drawShield(g, 190, y + 65, 134); GX.text(g, 'HISPANOS', 440, y + 68, 112, '#e9b850', { max: 340 }); GX.text(g, 'RALLY', 712, y + 70, 86, '#ffffff', { it: 1, max: 160 });
      g.fillStyle = bg; g.beginPath(); g.moveTo(812, y + 122); g.lineTo(846, y + 6); g.lineTo(1024, y + 6); g.lineTo(1024, y + 122); g.fill(); GX.text(g, t, 926, y + 68, 74, fin ? '#15171b' : '#ffffff', { it: 1, max: 142 }); g.restore();
    };
    big(640, 'SALIDA', '#c8202a', 0); big(768, 'META', '#e4b04a', 1);
    for (const [x, d] of [[0, -1], [160, 1]]) { g.fillStyle = '#15171b'; g.fillRect(x, 896, 156, 128); g.fillStyle = '#f6f3ea'; const o = x + 78, p = [[-28, -46], [6, -46], [40, 0], [6, 46], [-28, 46], [6, 0]]; g.beginPath(); p.forEach((q, k) => (k ? g.lineTo(o + q[0] * d, 960 + q[1]) : g.moveTo(o + q[0] * d, 960 + q[1]))); g.fill(); }
    ['#15171b', '#f4efe2', '#c8202a', '#e4b04a'].forEach((k, i) => { g.fillStyle = k; g.fillRect(320 + i * 80, 896, 80, 60); }); cuad(320, 960, 704, 64, 2);
    signTex = GX.tex(c, { flipY: false }); return signTex;
  };
  /** Rectángulos UV (x, y, ancho, alto) del atlas de carteles, con y hacia abajo. */
  GX.signUV = { m: i => [(i % 2) * 0.5, Math.floor(i / 2) * 0.15625, 0.5, 0.15625], salida: [0, 0.625, 1, 0.125], meta: [0, 0.75, 1, 0.125], izq: [0, 0.875, 0.1523, 0.125], der: [0.15625, 0.875, 0.1523, 0.125], negro: [0.33, 0.89, 0.02, 0.02], blanco: [0.41, 0.89, 0.02, 0.02], rojo: [0.49, 0.89, 0.02, 0.02], oro: [0.57, 0.89, 0.02, 0.02], cuadros: [0.3125, 0.9375, 0.6875, 0.0625] };
  let numTex = null;
  /** Números 1-16 para las puertas (4 x 4 celdas). */
  GX.numbers = function () {
    if (numTex) return numTex; const c = GX.canvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#15171b'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) GX.text(g, String(i + 1), (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 70, 122, '#fff6e0', { max: 112 }); numTex = GX.tex(c, { flipY: false }); return numTex;
  };

  /* ---------- Uniformes compartidos ---------- */
  GX.uni = { uTime: { value: 0 }, uWind: { value: 0.6 }, uCar: { value: new T3.Vector3(0, -99, 0) }, uSkyTop: { value: new T3.Color() }, uSkyHor: { value: new T3.Color() }, uSunDir: { value: new T3.Vector3(0, 1, 0) }, uSunCol: { value: new T3.Color() }, uWet: { value: 0 } };

  /* ---------- Normales con arista: suaviza salvo en ángulos vivos ---------- */
  GX.crease = function (g, deg) {
    const P = g.attributes.position, n = P.count, lim = Math.cos(deg * Math.PI / 180), map = new Map(), fn = new Float32Array(n), a = _v, b = new T3.Vector3(), c = new T3.Vector3(), m = n / 3;
    const FN = new Float32Array(m * 3), AR = new Float32Array(m);
    const face = f => { const i = f * 3; a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); const l = b.length() || 1e-9; FN[i] = b.x / l; FN[i + 1] = b.y / l; FN[i + 2] = b.z / l; AR[f] = l; };
    for (let f = 0; f < m; f++) face(f);
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 1500) + ',' + Math.round(P.getY(i) * 1500) + ',' + Math.round(P.getZ(i) * 1500); let l = map.get(k); if (!l) map.set(k, l = []); l.push(Math.floor(i / 3)); }
    const adj = [], st = new Uint32Array(n + 1);
    for (let i = 0; i < n; i++) {
      const f = Math.floor(i / 3), k = Math.round(P.getX(i) * 1500) + ',' + Math.round(P.getY(i) * 1500) + ',' + Math.round(P.getZ(i) * 1500);
      st[i] = adj.length; for (const q of map.get(k)) if (FN[f * 3] * FN[q * 3] + FN[f * 3 + 1] * FN[q * 3 + 1] + FN[f * 3 + 2] * FN[q * 3 + 2] >= lim) adj.push(q);
    }
    st[n] = adj.length; g.userData.adj = Uint32Array.from(adj); g.userData.st = st;
    GX.renormal(g); return g;
  };
  /** Recalcula normales usando la adyacencia guardada (para abolladuras). */
  GX.renormal = function (g) {
    const P = g.attributes.position.array, n = P.length / 3, m = n / 3, F = new Float32Array(m * 3), { adj, st } = g.userData, N = new Float32Array(n * 3);
    for (let f = 0; f < m; f++) { const i = f * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], bx = P[i + 3] - ax, by = P[i + 4] - ay, bz = P[i + 5] - az, cx = P[i + 6] - ax, cy = P[i + 7] - ay, cz = P[i + 8] - az; F[f * 3] = by * cz - bz * cy; F[f * 3 + 1] = bz * cx - bx * cz; F[f * 3 + 2] = bx * cy - by * cx; }
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = st[i]; k < st[i + 1]; k++) { const q = adj[k] * 3; x += F[q]; y += F[q + 1]; z += F[q + 2]; } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
    g.setAttribute('normal', new T3.BufferAttribute(N, 3));
  };
})();
