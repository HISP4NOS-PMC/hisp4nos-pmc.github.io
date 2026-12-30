/* HISPANOS RALLY — construcción del tramo.
   El trazado, el perfil, las zonas y los obstáculos vienen dibujados a mano en data.js
   (RR.TRAMO); aquí se convierten en calzada, relieve, puertas, barreras y decoración.
   Sin dependencias gráficas: también se ejecuta en Node para las pruebas.

   Convenios: Y arriba, rumbo ψ con avance = (sen ψ, 0, cos ψ),
   d > 0 es el lado izquierdo de la calzada y κ > 0 una curva a izquierdas. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM;      // cuentas idénticas en todos los navegadores
  const DS = 1.5;        // separación entre muestras del eje (m)
  const SH = 3.0;        // arcén modelado a cada lado (m)
  const { clamp, lerp, smooth, sat } = U;

  /* ---------- Firmes ----------
     lat: agarre lateral (m/s²) · k: rapidez con la que la velocidad sigue al morro (1/s)
     acc y brk: empuje y frenada que admite (m/s²) · drag: freno del terreno blando · rough: irregularidad (m) */
  RR.SURF = [
    { id: 'asfalto', name: 'Asfalto', lat: 25, k: 10, acc: 14.5, brk: 10.8, drag: 0, rough: 0.003, loose: 0 },
    { id: 'tierra', name: 'Tierra', lat: 20.5, k: 6.2, acc: 13.4, brk: 9.8, drag: 0, rough: 0.014, loose: 1 },
    { id: 'grava', name: 'Grava', lat: 19, k: 5.6, acc: 12.8, brk: 9.2, drag: 0, rough: 0.018, loose: 1 },
    { id: 'arena', name: 'Arena', lat: 17.8, k: 5.1, acc: 12, brk: 8.8, drag: 0.004, rough: 0.010, loose: 1 },
    { id: 'barro', name: 'Barro', lat: 16.4, k: 4.7, acc: 11.4, brk: 8.3, drag: 0.007, rough: 0.016, loose: 1 },
    { id: 'nieve', name: 'Nieve', lat: 14, k: 3.9, acc: 10, brk: 6.8, drag: 0, rough: 0.008, loose: 1 },
    { id: 'hielo', name: 'Hielo', lat: 8, k: 2.3, acc: 6, brk: 3.8, drag: 0, rough: 0.003, loose: 1 },
    { id: 'hierba', name: 'Hierba', lat: 14, k: 4.6, acc: 9, brk: 8, drag: 0.132, rough: 0.030, loose: 1 },
    { id: 'nieveHonda', name: 'Nieve honda', lat: 10.5, k: 3.8, acc: 8, brk: 7, drag: 0.165, rough: 0.024, loose: 1 },
    { id: 'duna', name: 'Arena suelta', lat: 13, k: 4.4, acc: 9, brk: 9, drag: 0.142, rough: 0.020, loose: 1 },
    { id: 'roca', name: 'Roca', lat: 16, k: 5.4, acc: 10.5, brk: 11, drag: 0.105, rough: 0.036, loose: 0 }
  ];
  RR.SURF_ID = {}; RR.SURF.forEach((s, i) => { RR.SURF_ID[s.id] = i; });

  /* ---------- Relieve: sigue la altitud del tramo y le añade lomas suaves ---------- */
  function naturalFn(T, def, seed) {
    const n1 = U.noise2(seed + 11), n2 = U.noise2(seed + 23), n3 = U.noise2(seed + 37), P = [], n = T.n;
    for (let i = 0; i < n; i += 18) P.push([T.x[i], T.z[i], T.y0[i]]);
    return (x, z) => {
      let w = 0, h = 0; for (const p of P) { const dx = x - p[0], dz = z - p[1], d = dx * dx + dz * dz + 700, q = 1 / (d * d); w += q; h += q * p[2]; }
      return h / w + 9 * U.fbm(n1, x / 260, z / 260, 2) + 3.4 * n2(x / 82, z / 82) + 0.8 * n3(x / 22, z / 22);
    };
  }

  /* ---------- Trazado en planta ----------
     Cada pieza es una recta {L} o una curva {R, a (grados), s: 1 izquierda, -1 derecha}.
     Las que llevan id dejan una marca con su distancia: sirve para situar zonas y objetos. */
  function planHand(def, marks) {
    const pts = [[0, 0]]; let x = 0, z = 0, psi = def.rumbo || 0;
    const emit = (f, L) => { const n = Math.max(1, Math.round(L / DS)); for (let i = 0; i < n; i++) { psi += f((i + 0.5) * DS) * DS; x += Math.sin(psi) * DS; z += Math.cos(psi) * DS; pts.push([x, z]); } };
    for (const p of def.plan) {
      if (p.id) marks[p.id] = (pts.length - 1) * DS;
      if (p.L) { emit(() => 0, p.L); continue; }
      const a = p.a * Math.PI / 180, k = p.s / p.R, Lt = Math.min(p.R * 0.55, 20, a * p.R * 0.5), T = a * p.R + Lt; emit(u => k * Math.min(1, u / Lt, (T - u) / Lt), T);
    }
    marks.fin = (pts.length - 1) * DS; return pts;
  }
  function curv(a, b, c) {
    const ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1];
    const la = Math.hypot(ax, az) || 1e-6, lb = Math.hypot(bx, bz) || 1e-6;
    return U.angle(Math.atan2(bx, bz) - Math.atan2(ax, az)) / ((la + lb) / 2);
  }
  function gauss(arr, sigma, closed) {
    const n = arr.length, r = Math.ceil(sigma * 2.6), k = []; let s = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sigma * sigma)); k.push(v); s += v; }
    const o = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let j = -r; j <= r; j++) { let q = i + j; q = closed ? (q % n + n) % n : q < 0 ? 0 : q >= n ? n - 1 : q; v += arr[q] * k[j + r]; }
      o[i] = v / s;
    }
    return o;
  }

  /* ---------- Etapa ---------- */
  class Track {
    constructor(def) {
      this.def = def; this.closed = !!def.closed; this.laps = def.closed ? def.laps || 3 : 1;
      this.env = def.env; this.DS = DS; this.SH = SH;
    }
    wrap(i) { const n = this.n; return this.closed ? ((i % n) + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i; }

    /** Índice más cercano por búsqueda local a partir de una pista. */
    near(x, z, h) {
      const X = this.x, Z = this.z, n = this.n, c = this.closed;
      let i = h | 0; if (i < 0) i = 0; if (i >= n) i = n - 1;
      let e = X[i] - x, f = Z[i] - z, best = e * e + f * f;
      for (let dir = -1; dir <= 1; dir += 2) {
        let j = i, miss = 0;
        for (let k = 0; k < 40; k++) {
          j += dir; if (c) { if (j < 0) j += n; else if (j >= n) j -= n; } else if (j < 0 || j >= n) break;
          e = X[j] - x; f = Z[j] - z; const d = e * e + f * f;
          if (d < best) { best = d; i = j; miss = 0; } else if (++miss > 3) break;
        }
      }
      return i;
    }
    /** Índice más cercano global (campo de distancias). */
    nearGlobal(x, z) {
      const g = this.grid, i = clamp(Math.round((x - g.x0) / g.c), 0, g.nx - 1), j = clamp(Math.round((z - g.z0) / g.c), 0, g.nz - 1);
      return this.near(x, z, Math.max(0, g.idx[j * g.nx + i]));
    }
    /** Coordenadas de calzada: o.i, o.t, o.s (m) y o.d (m, + izquierda). */
    locate(x, z, hint, o) {
      const i = this.near(x, z, hint), n = this.n;
      const tx = this.tx[i], tz = this.tz[i];
      let u = (x - this.x[i]) * tx + (z - this.z[i]) * tz;
      let a = i;
      if (u < 0) { a = this.closed ? (i + n - 1) % n : Math.max(0, i - 1); }
      const b = this.closed ? (a + 1) % n : Math.min(n - 1, a + 1);
      const ex = this.x[b] - this.x[a], ez = this.z[b] - this.z[a], L2 = ex * ex + ez * ez;
      let t = L2 > 1e-6 ? ((x - this.x[a]) * ex + (z - this.z[a]) * ez) / L2 : 0;
      if (this.closed || (a > 0 && b < n - 1)) t = clamp(t, 0, 1);
      const px = this.x[a] + ex * t, pz = this.z[a] + ez * t;
      let lx = lerp(this.tz[a], this.tz[b], t), lz = -lerp(this.tx[a], this.tx[b], t);
      const ll = Math.hypot(lx, lz) || 1; lx /= ll; lz /= ll;
      o.i = a; o.j = b; o.t = t; o.near = i; o.s = (a + t) * DS;
      o.d = (x - px) * lx + (z - pz) * lz; o.lx = lx; o.lz = lz;
      return o;
    }
    /** Altura del eje con interpolación cúbica, y su pendiente en o.sl. */
    axisY(a, t, o) {
      const y = this.y, p0 = y[this.wrap(a - 1)], p1 = y[a], p2 = y[this.wrap(a + 1)], p3 = y[this.wrap(a + 2)];
      const t2 = t * t, c1 = p2 - p0, c2 = 2 * p0 - 5 * p1 + 4 * p2 - p3, c3 = 3 * p1 - p0 - 3 * p2 + p3;
      if (o) o.sl = 0.5 * (c1 + 2 * c2 * t + 3 * c3 * t2) / DS;
      return 0.5 * (2 * p1 + c1 * t + c2 * t2 + c3 * t2 * t);
    }
    /** Relieve de la malla (interpolación por triángulos, igual que la malla dibujada). */
    gridH(x, z, o) {
      const g = this.grid; let fx = (x - g.x0) / g.c, fz = (z - g.z0) / g.c;
      fx = clamp(fx, 0, g.nx - 1.001); fz = clamp(fz, 0, g.nz - 1.001);
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * g.nx + i, H = g.h;
      const a = H[k], b = H[k + 1], c = H[k + g.nx], d = H[k + g.nx + 1];
      let dx, dz, h;
      if (u + v <= 1) { dx = b - a; dz = c - a; h = a + dx * u + dz * v; }
      else { dx = d - c; dz = d - b; h = d - dx * (1 - u) - dz * (1 - v); }
      if (o) { o.gx = dx / g.c; o.gz = dz / g.c; }
      return h;
    }
    bumps(s, d, a) {
      const r = this.rough[a], n = this.nb;
      let h = r * (n(s * 0.42, d * 0.55) + 0.55 * n(s * 1.05 + 31, d * 0.9));
      const e = Math.abs(Math.abs(d) - 0.86); if (e < 0.42) h -= this.rut[a] * (1 - e / 0.42);
      return h;
    }
    /** Muestra completa del suelo: altura, normal, firme y coordenadas de calzada. */
    ground(x, z, hint, o) {
      this.locate(x, z, hint, o);
      const a = o.i, b = o.j, t = o.t, d = o.d, ad = Math.abs(d);
      const w = lerp(this.hw[a], this.hw[b], t);
      o.w = w;
      if (ad < w + SH && (this.closed || (o.t > -3 && o.t < 4))) {
        const y = this.axisY(a, clamp(t, 0, 1), o), bk = lerp(this.bank[a], this.bank[b], t);
        const sd = d < 0 ? -1 : 1;
        let hx, hz, h;
        const tx = -o.lz, tz = o.lx;
        if (ad <= w) {
          h = y + bk * d + this.bumps(o.s, d, a);
          hx = tx * o.sl + o.lx * bk; hz = tz * o.sl + o.lz * bk;
          o.surf = this.surf[a]; o.road = 1;
        } else {
          const k = (ad - w) / SH, m = k * k * (3 - 2 * k), he = y + bk * sd * w - this.ditch * Math.sin(Math.PI * Math.min(1, k * 1.25)) * (k < 0.8 ? 1 : 0);
          const gh = this.gridH(x, z, o), rx = tx * o.sl + o.lx * bk, rz = tz * o.sl + o.lz * bk;
          h = lerp(he, gh, m) + this.bumps(o.s, d, a) * (1 - m);
          const dm = 6 * k * (1 - k) / SH * (gh - he) * sd;
          hx = lerp(rx, o.gx, m) + o.lx * dm; hz = lerp(rz, o.gz, m) + o.lz * dm;
          o.surf = k < 0.28 ? this.surf[a] : this.off; o.road = k < 0.28 ? 1 : 0;
        }
        const q = 1 / Math.sqrt(1 + hx * hx + hz * hz);
        o.h = h; o.nx = -hx * q; o.ny = q; o.nz = -hz * q;
      } else {
        const h = this.gridH(x, z, o), q = 1 / Math.sqrt(1 + o.gx * o.gx + o.gz * o.gz);
        o.h = h; o.nx = -o.gx * q; o.ny = q; o.nz = -o.gz * q; o.surf = this.off; o.road = 0; o.sl = 0;
        if (this.water != null && h < this.water) { o.surf = this.lakeIce ? RR.SURF_ID.hielo : this.off; if (this.lakeIce) { o.h = this.water; o.nx = 0; o.ny = 1; o.nz = 0; } }
      }
      return o;
    }
    heightAt(x, z) { return this.ground(x, z, this.nearGlobal(x, z), TMP).h; }
    /** Punto del mundo en (s, d). */
    point(s, d, o) {
      o = o || {};
      let f = s / DS; const n = this.n;
      if (this.closed) f = U.mod(f, n); else f = clamp(f, 0, n - 1.001);
      const a = f | 0, b = this.wrap(a + 1), t = f - a;
      const tx = lerp(this.tx[a], this.tx[b], t), tz = lerp(this.tz[a], this.tz[b], t), l = Math.hypot(tx, tz) || 1;
      o.i = a; o.t = t; o.tx = tx / l; o.tz = tz / l;
      o.x = lerp(this.x[a], this.x[b], t) + o.tz * d; o.z = lerp(this.z[a], this.z[b], t) - o.tx * d;
      o.psi = Math.atan2(o.tx, o.tz);
      o.y = this.axisY(a, t, o) + lerp(this.bank[a], this.bank[b], t) * d;
      return o;
    }
  }
  const TMP = {};

  RR.buildTrack = function (def) {
    const T = new Track(def), seed = def.seed >>> 0, r = U.rng(seed), M = T.marks = {}, pts = planHand(def, M), n = T.n = pts.length; T.len = (n - 1) * DS;
    /** Posición en metros a partir de una marca: 'salto', ['salto', 40] o un número. */
    const at = T.at = q => (typeof q === 'number' ? q : typeof q === 'string' ? M[q] : M[q[0]] + q[1]), I = q => clamp(Math.round(at(q) / DS), 0, n - 1);
    const F = () => new Float32Array(n);
    T.x = F(); T.z = F(); T.y = F(); T.tx = F(); T.tz = F(); T.k = F(); T.hw = F(); T.bank = F(); T.rough = F(); T.rut = F(); T.surf = new Uint8Array(n); T.zona = new Uint8Array(n);
    for (let i = 0; i < n; i++) { T.x[i] = pts[i][0]; T.z[i] = pts[i][1]; }
    for (let i = 0; i < n; i++) { const a = T.wrap(i - 1), b = T.wrap(i + 1), dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz) || 1; T.tx[i] = dx / l; T.tz[i] = dz / l; }
    for (let i = 1; i < n - 1; i++) T.k[i] = U.angle(Math.atan2(T.tx[i + 1], T.tz[i + 1]) - Math.atan2(T.tx[i - 1], T.tz[i - 1])) / (2 * DS);
    T.k.set(gauss(T.k, 1.6, false)); T.startS = 58; T.finishS = T.len - 78;
    const E = RR.ENV_PHYS[def.env]; T.nb = U.noise2(seed + 91); T.off = RR.SURF_ID[E.off]; T.ditch = E.ditch;
    def.zonas.forEach((z, k) => { const a = I(z.at); for (let i = a; i < n; i++) T.zona[i] = k; });

    /* --- Perfil longitudinal: cotas dibujadas a mano más una ondulación suave --- */
    const A = def.alt.map(q => [at(q[0]), q[1]]), nu = U.noise2(seed + 17); let y = new Float64Array(n);
    for (let i = 0, k = 0; i < n; i++) { const s = i * DS; while (k < A.length - 2 && s > A[k + 1][0]) k++; const a = A[k], b = A[k + 1], t = sat((s - a[0]) / (b[0] - a[0])); y[i] = lerp(a[1], b[1], t * t * (3 - 2 * t) * 0.6 + t * 0.4); }
    y = gauss(y, 11, false); T.y0 = Float32Array.from(y); const calm = s => smooth(T.startS + 20, T.startS + 60, s) * (1 - smooth(T.finishS - 60, T.finishS - 20, s));
    for (let i = 0; i < n; i++) { const s = i * DS; y[i] += (0.55 * nu(s / 58, 1.3) + 0.26 * nu(s / 23, 7.7)) * calm(s); }

    /* --- Saltos, rasantes, baches y vados --- */
    T.feats = []; T.pools = [];
    const addY = (i, L, f) => { const m = Math.ceil(L / DS); for (let q = -m; q <= m; q++) { const j = i + q; if (j >= 0 && j < n) y[j] += f(q * DS); } };
    for (const f of def.rasgos) {
      const i = I(f.at), H = f.H || 1;
      if (f.t === 'salto') addY(i, 60, u => H * Math.exp(-(u * u) / (2 * (u < 0 ? 110 : 80))) - (f.cae || 0.8) * smooth(0, 34, u) * (1 - smooth(34, 60, u)));
      if (f.t === 'rasante') addY(i, 50, u => H * Math.exp(-(u * u) / 380));
      if (f.t === 'baches') { const L = 7.4, c = f.n || 5, a = f.H || 0.16; addY(i, L * c, u => (u < 0 || u > L * c ? 0 : a * (1 - Math.cos(u / L * U.TAU)))); f.L = L * c; }
      if (f.t === 'vado') { addY(i, 30, u => -0.5 * Math.exp(-(u * u) / 98)); T.pools.push({ i, s: i * DS, d: 0, a: 7.4, b: 99, ford: true }); }
      T.feats.push({ t: f.t, i, s: i * DS, H, L: f.L });
    }
    for (let i = 0; i < n; i++) T.y[i] = y[i];

    /* --- Anchura, peralte, firme e irregularidad --- */
    const nw = U.noise2(seed + 71), ks = gauss(T.k, 6, false), W = new Float64Array(n).fill(def.width / 2);
    for (const [a, b, w] of def.anchos || []) for (let i = I(a); i <= I(b); i++) W[i] = w / 2;
    const Ws = gauss(W, 8, false);
    def.firme.forEach(([a, id]) => { const k = RR.SURF_ID[id]; for (let i = I(a); i < n; i++) T.surf[i] = k; });
    for (let i = 0; i < n; i++) {
      T.hw[i] = Ws[i] * (1 + 0.06 * nw(i * DS / 60, 0.5)) + smooth(1 / 34, 1 / 13, Math.abs(ks[i])) * 0.9; T.bank[i] = -clamp(ks[i] * E.bank, -0.105, 0.105);
      const S = RR.SURF[T.surf[i]]; T.rough[i] = S.rough; T.rut[i] = S.id === 'barro' ? 0.045 : S.id === 'tierra' || S.id === 'grava' ? 0.022 : 0;
    }
    T.rough.set(gauss(T.rough, 5, false)); T.rut.set(gauss(T.rut, 5, false));

    /* --- Lagunas: varios círculos que se funden --- */
    T.lagos = (def.lagos || []).map(q => { const p = T.point(at(q.at), q.d); return { x: p.x, z: p.z, r: q.r }; });
    T.water = T.lagos.length ? Math.min(...def.lagos.map(q => T.y0[I(q.at)])) - 1.5 : null;

    buildGrid(T, def, E); racingLine(T); buildBarriers(T, def);
    for (const [q, d, a, b] of def.charcos || []) { const i = I(q); T.pools.push({ i, s: i * DS, d: d * T.hw[i], a, b, ford: false }); }
    T.poolAt = new Uint8Array(n); T.pools.forEach((p, k) => { const m = Math.ceil(p.a / DS) + 1; for (let q = -m; q <= m; q++) { const j = p.i + q; if (j >= 0 && j < n) T.poolAt[j] = k + 1; } });
    buildProps(T, def, r, seed); buildNotes(T);
    return T;
  };

  /* ---------- Puertas numeradas: hay que pasar por todas, en orden ---------- */
  function buildGates(T) {
    const L = T.finishS - T.startS, m = Math.max(3, Math.round(L / 150)), G = T.gates = [];
    for (let k = 1; k < m; k++) {
      const s = T.startS + L * k / m; let best = s, bv = 1e9;
      for (let u = -30; u <= 30; u += 4) {                    // huye de saltos, obstáculos y horquillas
        const i = T.wrap(Math.round((s + u) / DS)); let c = Math.abs(u) * 0.05 + Math.abs(T.k[i]) * 60;
        for (const f of T.feats) { const e = (i - f.i) * DS; if (e > -12 && e < (f.t === 'salto' ? 58 : 20)) c += 6; } for (const o of T.obst) if (Math.abs(o.i - i) * DS < 16) c += 8; for (const q of T.pools) if (Math.abs(q.i - i) * DS < 9) c += 3;
        if (c < bv) { bv = c; best = s + u; }
      }
      const i = T.wrap(Math.round(best / DS)); G.push({ s: i * DS, i, n: k, w: T.hw[i] + 1.15 });
    }
  }

  /* ---------- Malla de relieve tallada por la calzada ---------- */
  function buildGrid(T, def, E) {
    const n = T.n, M = 230, nat = naturalFn(T, def, def.seed >>> 0), nc = U.noise2((def.seed >>> 0) + 5);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
    x0 -= M; x1 += M; z0 -= M; z1 += M;
    let c = 4; while (((x1 - x0) / c) * ((z1 - z0) / c) > 420000) c += 0.5;
    const nx = Math.ceil((x1 - x0) / c) + 1, nz = Math.ceil((z1 - z0) / c) + 1, N = nx * nz, g = T.grid = { x0, z0, c, nx, nz, h: new Float32Array(N), dist: new Float32Array(N).fill(1e6), idx: new Int32Array(N).fill(-1) };
    const ws = new Float32Array(N), ys = new Float32Array(N), R = 60, R2 = R * R;
    for (let i = 0; i < n; i++) {
      const px = T.x[i], pz = T.z[i], py = T.y[i], a0 = Math.max(0, Math.ceil((px - R - x0) / c)), a1 = Math.min(nx - 1, Math.floor((px + R - x0) / c)), b0 = Math.max(0, Math.ceil((pz - R - z0) / c)), b1 = Math.min(nz - 1, Math.floor((pz + R - z0) / c));
      for (let b = b0; b <= b1; b++) { const dz = z0 + b * c - pz, dz2 = dz * dz; let k = b * nx + a0; for (let a = a0; a <= a1; a++, k++) { const dx = x0 + a * c - px, d2 = dx * dx + dz2; if (d2 > R2) continue; if (d2 < g.dist[k]) { g.dist[k] = d2; g.idx[k] = i; } const f = 1 - d2 / R2, w = f * f / ((d2 + 9) * (d2 + 9)); ws[k] += w; ys[k] += w * py; } }
    }
    // Pasada amplia y gruesa para saber qué queda cerca de la calzada
    const RB = 290;
    for (let i = 0; i < n; i += 10) {
      const px = T.x[i], pz = T.z[i], a0 = Math.max(0, Math.ceil((px - RB - x0) / c)), a1 = Math.min(nx - 1, Math.floor((px + RB - x0) / c)), b0 = Math.max(0, Math.ceil((pz - RB - z0) / c)), b1 = Math.min(nz - 1, Math.floor((pz + RB - z0) / c));
      for (let b = b0; b <= b1; b++) { const dz = z0 + b * c - pz, dz2 = dz * dz; let k = b * nx + a0; for (let a = a0; a <= a1; a++, k++) { const dx = x0 + a * c - px, d2 = dx * dx + dz2; if (d2 > R2 && d2 < g.dist[k]) { g.dist[k] = d2; g.idx[k] = i; } } }
    }
    const cuts = (def.taludes || []).map(q => ({ ...q, a: T.at(q.a), b: T.at(q.b) })), W = T.water;
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const wx = x0 + i * c, wz = z0 + j * c, D = g.dist[k] = Math.sqrt(g.dist[k]), id = g.idx[k]; if (D > 300 || id < 0) { g.h[k] = T.y0[0] - 20; continue; }
      let h = nat(wx, wz); const w = T.hw[id], dx = wx - T.x[id], dz = wz - T.z[id], d = dx * T.tz[id] - dz * T.tx[id], s = id * DS;
      // Paredes de roca, caídas y lomas dibujadas junto a la calzada
      for (const q of cuts) { if (q.lado && Math.sign(d) !== q.lado) continue; const f = smooth(q.a - 14, q.a + 14, s) * (1 - smooth(q.b - 14, q.b + 14, s)); if (f <= 0) continue; const e = D - w - q.off - 3.5 * nc(wx / 30, wz / 30); h += q.h * f * (0.58 * smooth(0, q.w, e) + 0.42 * smooth(q.w * 1.3, q.w * 2.5, e)) * (0.82 + 0.36 * nc(wx / 70 + 7, wz / 70)); }
      if (W != null) { let m = 9; for (const l of T.lagos) m = Math.min(m, Math.hypot(wx - l.x, wz - l.z) / l.r * (1 + 0.16 * nc(wx / 26 + 3, wz / 26))); h = m < 1.22 ? lerp(W - 3.4, Math.max(h, W + 1.2), smooth(0.84, 1.22, m)) : Math.max(h, W + 1.2); }
      if (D < R) {
        // Coordenada lateral exacta respecto a la muestra más cercana
        const along = dx * T.tx[id] + dz * T.tz[id], i2 = T.wrap(id + Math.sign(along)), u = Math.min(1, Math.abs(along) / DS), yr = lerp(T.y[id], T.y[i2], u) + T.bank[id] * clamp(d, -w, w), flat = w + 1.1, idw = ws[k] > 0 ? ys[k] / ws[k] : yr;
        const lvl = lerp(yr, idw, smooth(flat, flat + 9, D)), t = smooth(flat + 1.8, flat + (def.blend || E.blend), D), under = lerp(-0.42, -0.06, smooth(flat, flat + 2.6, D)); h = lerp(lvl + under, h, t);
      }
      g.h[k] = h;
    }
  }

  /* ---------- Trazada ideal: mínima curvatura dentro de la calzada ---------- */
  function racingLine(T) {
    const n = T.n, st = 4, m = Math.floor(n / st), c = T.closed;
    const o = new Float64Array(m), cx = [], cz = [], nx = [], nz = [], lim = [];
    for (let i = 0; i < m; i++) { const q = i * st; cx.push(T.x[q]); cz.push(T.z[q]); nx.push(T.tz[q]); nz.push(-T.tx[q]); lim.push(Math.max(0.4, T.hw[q] - 1.45)); }
    const X = i => cx[i] + nx[i] * o[i], Z = i => cz[i] + nz[i] * o[i];
    const W = i => (c ? (i % m + m) % m : clamp(i, 0, m - 1));
    for (let it = 0; it < 420; it++) for (let q = 0; q < m; q++) {
      const i = it & 1 ? m - 1 - q : q, a = W(i - 1), b = W(i + 1), aa = W(i - 2), bb = W(i + 2);
      const px = (4 * (X(a) + X(b)) - X(aa) - X(bb)) / 6, pz = (4 * (Z(a) + Z(b)) - Z(aa) - Z(bb)) / 6;
      const mx = (X(a) + X(b)) / 2, mz = (Z(a) + Z(b)) / 2, w = 0.10;   // algo de "camino corto"
      const v = ((px * (1 - w) + mx * w) - cx[i]) * nx[i] + ((pz * (1 - w) + mz * w) - cz[i]) * nz[i];
      o[i] = clamp(o[i] + (v - o[i]) * 1.25, -lim[i], lim[i]);
    }
    let L = new Float64Array(n);
    for (let i = 0; i < n; i++) { const f = i / st, a = W(Math.floor(f)), b = W(Math.floor(f) + 1); L[i] = lerp(o[a], o[b], f - Math.floor(f)); }
    L = gauss(L, 3, c);
    if (!c) for (let i = 0; i < n; i++) L[i] *= smooth(20, 90, i * DS);
    T.line = Float32Array.from(L);
    const lk = new Float64Array(n), px = i => T.x[i] + T.tz[i] * L[i], pz = i => T.z[i] - T.tx[i] * L[i];
    for (let i = 0; i < n; i++) { const a = T.wrap(i - 4), b = T.wrap(i + 4); lk[i] = a === i || b === i ? 0 : curv([px(a), pz(a)], [px(i), pz(i)], [px(b), pz(b)]); }
    T.lineK = Float32Array.from(gauss(lk, 3, c));
    // Límite por cambios de rasante: radio vertical suavizado.
    const vy = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = T.wrap(i - 3), b = T.wrap(i + 3); vy[i] = a === i || b === i ? 0 : (T.y[a] - 2 * T.y[i] + T.y[b]) / (9 * DS * DS); }
    T.crest = Float32Array.from(gauss(vy, 2, c));
  }

  /* ---------- Barreras laterales (guardarraíl, muro, talud de nieve…) ---------- */
  RR.BAR = [
    null,
    { id: 'guarda', e: 0.22, mu: 0.10, h: 0.85, dmg: 0.7 },
    { id: 'muro', e: 0.18, mu: 0.20, h: 0.85, dmg: 1.0 },
    { id: 'nieve', e: 0.05, mu: 0.10, h: 0.95, dmg: 0.12, soft: 1 },
    { id: 'ruedas', e: 0.35, mu: 0.18, h: 0.95, dmg: 0.35 },
    { id: 'valla', e: 0.10, mu: 0.12, h: 1.0, dmg: 0.35 },
    { id: 'roca', e: 0.12, mu: 0.22, h: 6, dmg: 1.0 },
    { id: 'paca', e: 0.12, mu: 0.25, h: 0.9, dmg: 0.25 }
  ];
  const BAR_ID = {}; RR.BAR.forEach((b, i) => { if (b) BAR_ID[b.id] = i; });
  RR.BAR_ID = BAR_ID;

  function buildBarriers(T, def) {
    const n = T.n; T.bar = [new Uint8Array(n), new Uint8Array(n)]; T.barD = [new Float32Array(n), new Float32Array(n)]; T.barRuns = [];     // [izquierda, derecha]
    for (const [lado, a0, b0, id, off] of def.barreras || []) { const sd = lado > 0 ? 0 : 1, a = Math.round(T.at(a0) / DS), b = Math.round(T.at(b0) / DS); for (let i = a; i <= b; i++) { T.bar[sd][i] = BAR_ID[id]; T.barD[sd][i] = T.hw[i] + (off || 0.8); } T.barRuns.push({ side: sd, a, b, id: BAR_ID[id] }); }
    const C = T.curves = []; let i = 0;
    while (i < n) { if (Math.abs(T.k[i]) > 1 / 130) { const s = Math.sign(T.k[i]); let j = i, mk = 0; while (j < n && Math.sign(T.k[j]) === s && Math.abs(T.k[j]) > 1 / 170) { mk = Math.max(mk, Math.abs(T.k[j])); j++; } C.push({ a: i, b: j, s, mk }); i = j; } i++; }
  }

  /** Profundidad de agua en (s, d): 0 seco, 1 pleno. */
  RR.poolDepth = function (T, i, s, d) {
    const k = T.poolAt[i]; if (!k) return 0;
    const p = T.pools[k - 1], u = (s - p.s) / p.a, v = p.ford ? 0 : (d - p.d) / p.b, q = u * u + v * v;
    return q < 1 ? 1 - q * q : 0;
  };

  /* ---------- Vegetación, obstáculos y público ---------- */
  function buildProps(T, def, r, seed) {
    const n = T.n, P = T.props = {}, C = T.cols = [], nd = U.noise2(seed + 131), at = T.at, LL = T.land = [], len = T.len;
    const add = (type, x, z, o) => {
      const y = o && o.y != null ? o.y : T.ground(x, z, o && o.i != null ? o.i : T.nearGlobal(x, z), TMP).h, p = { x, y, z, r: r() * U.TAU, s: 1, v: r(), ...o }; p.y = y; (P[type] = P[type] || []).push(p);
      if (o && o.col) { C.push({ x, z, y, rad: o.col, h: o.colH || 3, brk: o.brk || 0, mass: o.mass || 0, type, idx: P[type].length - 1, dead: false }); p.c = C.length - 1; }
      return p;
    };
    const cell = (x, z) => { const g = T.grid, i = clamp(Math.round((x - g.x0) / g.c), 0, g.nx - 1), j = clamp(Math.round((z - g.z0) / g.c), 0, g.nz - 1); return j * g.nx + i; };
    const exact = (x, z) => { const o = T.locate(x, z, T.nearGlobal(x, z), {}); return Math.abs(o.d) - T.hw[o.i]; }, slopeAt = (x, z) => { T.gridH(x, z, TMP); return Math.hypot(TMP.gx, TMP.gz); };
    const wall = (x, z, y, rad, h, type) => C.push({ x, z, y, rad, h, brk: 0, type, idx: -1 }), idx = s => T.wrap(Math.round(s / DS)), barAt = (i, sd) => T.bar[sd > 0 ? 0 : 1][T.wrap(i)], barD = (i, sd) => T.barD[sd > 0 ? 0 : 1][T.wrap(i)], gy = (a, i) => T.ground(a.x, a.z, T.wrap(i), TMP).h, wet = (x, z, m) => T.water != null && T.gridH(x, z) < T.water + m;

    /* Obstáculos sobre la calzada: estrechan el paso, pero siempre dejan sitio */
    T.obst = [];
    for (const { k: kind, at: q0, lado: sd } of def.obstaculos || []) {
      const s = at(q0), i = idx(s), w = T.hw[i], pt = (ds, d) => T.point(s + ds, d);
      if (kind === 'tronco') {
        const d0 = sd * (w + 2.6), d1 = sd * w * 0.34, a = pt(0, d0), b = pt(1.2, d1);
        add('troncoCaido', (a.x + b.x) / 2, (a.z + b.z) / 2, { i, y: T.y[i] + T.bank[i] * (d0 + d1) / 2 + 0.05, r: Math.atan2(b.x - a.x, b.z - a.z), s: Math.hypot(b.x - a.x, b.z - a.z) });
        for (let q = 0; q <= 6; q++) wall(lerp(a.x, b.x, q / 6), lerp(a.z, b.z, q / 6), T.y[i], 0.42, 0.9, 'troncoCaido'); T.obst.push({ i, a: d0, b: d1 });
        for (let q = 0; q < 4; q++) { const c = pt(-16 + q * 4.6, sd * (w - 0.6 - q * 0.75)); add('cono', c.x, c.z, { i, col: 0.22, colH: 0.6, brk: 1, mass: 0.01 }); }
      } else if (kind === 'rocas') {
        let inner = w; [[-2.5, 0.96, 0.8], [1.4, 0.74, 0.66], [4.2, 1.06, 0.9]].forEach(([e, d, k]) => { const a = pt(e, sd * w * d); add('roca', a.x, a.z, { i, s: k, col: k * 0.82, colH: k * 1.2 }); inner = Math.min(inner, w * d - k); }); T.obst.push({ i, a: sd * (w + 2), b: sd * inner });
      } else if (kind === 'pacas') {
        for (let m = 0; m < 3; m++) for (let e = 0; e < 2; e++) { const a = pt(e * 0.95 - 0.5, sd * (w - 0.35 - m * 1.25)); add('paca', a.x, a.z, { i, r: a.psi, col: 0.62, colH: 1, brk: 1, mass: 0.14 }); } T.obst.push({ i, a: sd * (w + 2), b: sd * (w - 3.6) });
      } else if (kind === 'bidones') { for (let q = 0; q < 4; q++) { const a = pt(q * 2.4, sd * (w * 0.80 - (q % 2) * 0.7)); add('bidon', a.x, a.z, { i, col: 0.32, colH: 1, brk: 1, mass: 0.05 }); } T.obst.push({ i, a: sd * (w + 2), b: sd * (w * 0.80 - 1.2) }); }
    }
    if (T.obst.length) {                                              // la trazada los evita
      const ln = Float64Array.from(T.line);
      for (const o of T.obst) for (let q = -26; q <= 26; q++) { const j = o.i + q; if (j < 0 || j >= n) continue; const k = 1 - smooth(9, 26, Math.abs(q)), lim = o.b > 0 ? Math.min(ln[j], o.b - 1.5) : Math.max(ln[j], o.b + 1.5); ln[j] = lerp(ln[j], clamp(lim, -(T.hw[j] - 1.1), T.hw[j] - 1.1), k); }
      T.line = Float32Array.from(gauss(ln, 2, false));
    }
    buildGates(T);

    /* Pueblo: casas alineadas a los dos lados de la calle */
    const houses = [], casa = (k, x, z, rot, s) => { houses.push([x, z]); add(k, x, z, { y: T.gridH(x, z) - 0.05, r: rot, s, col: k === 'torre' ? 2.4 : 3.6, colH: 7 }); if (k !== 'torre') for (const e of [-3.0, 3.0]) wall(x + Math.cos(rot) * e * s, z - Math.sin(rot) * e * s, T.gridH(x, z), 2.5 * s, 7, k); };
    for (const [a, b, sd, off, step] of def.calles || []) for (let s = at(a), q = 0; s < at(b); s += step + r.range(-0.8, 0.8), q++) { const i = idx(s), p = T.point(s, sd * (T.hw[i] + off + r.range(0, 1.2))); if (exact(p.x, p.z) < off - 1.4 || houses.some(h => Math.hypot(h[0] - p.x, h[1] - p.z) < 10.2)) continue; casa(q % 3 === 1 ? 'casona' : 'casa', p.x, p.z, p.psi + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + r.range(-0.06, 0.06), r.range(0.92, 1.04)); }
    for (const [q, d, k, rot] of def.casas || []) { const p = T.point(at(q), d); casa(k, p.x, p.z, p.psi + (rot == null ? (d > 0 ? -Math.PI / 2 : Math.PI / 2) : rot), 1); }

    /* Vegetación en rejilla con desorden; cada zona tiene su propia mezcla */
    const g = T.grid, x1 = g.x0 + g.c * (g.nx - 1), z1 = g.z0 + g.c * (g.nz - 1);
    for (const v of def.veg) {
      const pm = Math.max(...v.p); for (let z = g.z0 + 6; z < z1 - 6; z += v.cell) for (let x = g.x0 + 6; x < x1 - 6; x += v.cell) {
        const px = x + r() * v.cell, pz = z + r() * v.cell, q = r(), sz = r(), k = cell(px, pz), D = g.dist[k]; if (q > pm * 1.5 || D > (v.far || 125) || g.idx[k] < 0) continue;
        const zi = T.zona[g.idx[k]]; let p = v.p[zi] * (v.nk ? sat(0.62 + nd(px / (v.ns || 60) + (v.no || 0), pz / (v.ns || 60)) * v.nk) : 1); if (v.edge) p *= 1 + v.edge * Math.exp(-Math.max(0, D - 6) / 12); if (q > p) continue;
        const e = D < 20 ? exact(px, pz) : D - 5; if (e < (v.clear || 2.6) || wet(px, pz, 0.5)) continue; const sl = slopeAt(px, pz); if (sl > (v.maxSlope || 0.9) || houses.some(h => Math.abs(h[0] - px) < 7 && Math.abs(h[1] - pz) < 7)) continue;
        const s = v.s[0] + (v.s[1] - v.s[0]) * sz, o = { s, zi, y: T.gridH(px, pz) - (v.sink || 0) * s - Math.min(0.6, sl * (v.col || 0.2) * s) }; if (v.col && e < 26) { o.col = v.col * s; o.colH = v.colH || 4; } add(v.t, px, pz, o);
      }
    }
    /* Junco en las orillas */
    if (T.water != null) for (const l of T.lagos) for (let q = 0; q < l.r * 1.6; q++) { const a = r() * U.TAU, d = l.r * r.range(0.9, 1.2), x = l.x + Math.sin(a) * d, z = l.z + Math.cos(a) * d, h = T.gridH(x, z); if (h < T.water - 0.35 || h > T.water + 0.9 || exact(x, z) < 1.6) continue; add('junco', x, z, { y: h - 0.1, s: r.range(0.8, 1.5) }); }

    /* ---- Puertas, señales, público y todo lo que rodea a una prueba ---- */
    const G = T.gates, nearGate = i => G.some(q => Math.abs(q.i - i) < 5);
    for (const q of G) for (const sd of [1, -1]) { const a = T.point(q.s, sd * (q.w + 0.35)); add('puerta', a.x, a.z, { i: q.i, r: a.psi + Math.PI, n: q.n, col: 0.16, colH: 2.8, brk: 1, mass: 0.02 }); }
    for (const c of T.curves) {                                       // paneles de flecha por fuera de las curvas cerradas
      if (c.mk < 1 / 62 || c.b - c.a < 8) continue; const out = c.s > 0 ? -1 : 1, m = clamp(Math.round((c.b - c.a) * DS / 8), 3, 7);
      for (let q = 0; q < m; q++) { const i = T.wrap(Math.round(lerp(c.a + 2, c.b - 2, q / (m - 1)))); if (nearGate(i)) continue; const a = T.point(i * DS, out * (barAt(i, out) ? barD(i, out) + 0.9 : T.hw[i] + 2.3)); if (houses.some(h => Math.hypot(h[0] - a.x, h[1] - a.z) < 4.6)) continue; add('chevron', a.x, a.z, { i, r: a.psi + Math.PI + out * 0.35, flip: c.s > 0 ? 1 : -1, col: 0.16, colH: 1.6, brk: 1, mass: 0.02 }); }
    }
    const sharp = i => T.curves.some(c => c.mk > 1 / 62 && i >= c.a - 3 && i <= c.b + 3);
    for (let s = T.startS + 24; s < len - 92; s += 31) for (const sd of [1, -1]) { const i = idx(s); if (barAt(i, sd) || nearGate(i) || sharp(i)) continue; const a = T.point(s, sd * (T.hw[i] + 1.0)); add(sd > 0 ? 'posteI' : 'posteD', a.x, a.z, { i, r: a.psi, col: 0.10, colH: 1, brk: 1, mass: 0.004 }); }
    T.crowds = [];
    /** Grupo de público tras una valla roja y blanca. */
    const crowd = (s, sd, m, off) => {
      const i = idx(s), base = Math.max(barAt(i, sd) ? barD(i, sd) + 2.2 : 0, T.hw[i] + (off || 4.0)), k = Math.max(1, Math.round(m / 4)); let got = 0;
      for (let q = 0; q < k; q++) { const a = T.point(s + (q - (k - 1) / 2) * 3.1, sd * base); if (exact(a.x, a.z) < 2.4) continue; add('vallado', a.x, a.z, { i, y: gy(a, i), r: a.psi + Math.PI / 2, col: 0.55, colH: 1.1, brk: 1, mass: 0.02 }); }
      for (let q = 0; q < m; q++) { const a = T.point(s + (q - (m - 1) / 2) * 0.74 + r.range(-0.12, 0.12), sd * (base + 0.75 + (q % 2) * 0.75 + r.range(0, 0.2))); if (exact(a.x, a.z) < 2.8 || houses.some(h => Math.hypot(h[0] - a.x, h[1] - a.z) < 4.2)) continue; add('gente', a.x, a.z, { i, y: gy(a, i), r: Math.atan2(T.x[i] - a.x, T.z[i] - a.z) + r.range(-0.5, 0.5), s: r.range(0.94, 1.08) }); got++; }
      if (got) T.crowds.push({ i, s, d: sd * base, m: got });
    };
    for (const [q, sd, m, off] of def.publico) crowd(at(q), sd, m, off);
    for (const [q, sd, k, off] of def.vallas) { const s = at(q), i = idx(s), a = T.point(s, sd * Math.max(T.hw[i] + (off || 5.2), barAt(i, sd) ? barD(i, sd) + 3.4 : 0)); LL.push({ t: 'valla', x: a.x, y: gy(a, i), z: a.z, r: a.psi + Math.PI - sd * 0.38, k }); for (const e of [-1.5, 1.5]) wall(a.x + Math.cos(a.psi) * e, a.z - Math.sin(a.psi) * e, gy(a, i), 0.3, 2.4, 'valla'); }
    for (const [q, c] of def.banderas) for (const sd of [1, -1]) { const s = at(q), i = idx(s), a = T.point(s, sd * (T.hw[i] + 2.7)); if (!barAt(i, sd)) add('banderola', a.x, a.z, { i, r: a.psi + (sd > 0 ? 0 : Math.PI) + Math.PI, tono: c, col: 0.09, colH: 4, brk: 1, mass: 0.006 }); }
    for (let s = 500; s < T.finishS - T.startS - 160; s += 500) { const i = idx(T.startS + s), a = T.point(T.startS + s, -(T.hw[i] + 3)); LL.push({ t: 'km', x: a.x, y: gy(a, i), z: a.z, r: a.psi + Math.PI, n: s }); }
    for (const [q, sd, t, m, off] of def.bultos) { const s = at(q), i = idx(s); for (let e = 0; e < m; e++) { const a = T.point(s + e * (t === 'lena' ? 5 : 2.3), sd * (T.hw[i] + (off || 5.5) + (e % 2) * 1.2)); if (exact(a.x, a.z) < 3.4) continue; add(t, a.x, a.z, { i, y: T.gridH(a.x, a.z) - 0.04, r: t === 'lena' ? a.psi + Math.PI / 2 : t === 'camion' || t === 'carpa' ? a.psi + Math.PI : r() * 6, s: 1, col: { lena: 1.7, carpa: 2.4, camion: 2.4 }[t] || 0.95, colH: 1.8, ...(t === 'alpaca' ? { brk: 1, mass: 0.12, colH: 1.3 } : {}) }); } }
    for (const q of def.guirnaldas) { const s = at(q), i = idx(s), a = T.point(s, 0), w = T.hw[i] + 2.4; LL.push({ t: 'guirnalda', x: a.x, y: a.y, z: a.z, r: a.psi, w, yi: gy(T.point(s, w), i), yd: gy(T.point(s, -w), i) }); for (const sd of [1, -1]) { const b = T.point(s, sd * w); wall(b.x, b.z, gy(b, i), 0.14, 5, 'valla'); } }
    for (const [q, d, h, sc] of def.globos) { const a = T.point(at(q), d); LL.push({ t: 'globo', x: a.x, y: T.y[idx(at(q))] + h, z: a.z, r: r() * 6, s: sc }); }
    for (const [q, d] of def.molinos || []) { const a = T.point(at(q), d); LL.push({ t: 'molino', x: a.x, y: T.gridH(a.x, a.z) - 0.4, z: a.z, r: a.psi + (d > 0 ? -0.62 : 0.62) * Math.PI, s: 1.3 }); wall(a.x, a.z, T.gridH(a.x, a.z), 4, 16, 'casa'); }
    // Nada de vegetación encima de carteles, público o puertas
    const libres = [...LL.filter(l => l.t === 'valla' || l.t === 'km').map(l => [l.x, l.z, 3.2]), ...T.crowds.map(c => { const p = T.point(c.s, c.d); return [p.x, p.z, 5]; }), ...['camion', 'carpa', 'lena'].flatMap(t => (P[t] || []).map(p => [p.x, p.z, 4.5]))];
    for (const v of def.veg) for (const p of P[v.t] || []) if (p.zi != null && libres.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < q[2] + (v.col ? 1 : 0))) { p.gone = 1; if (p.c != null) C[p.c].dead = C[p.c].off = true; }

    // Índice espacial de colisionadores
    const cs = 9, cm = T.colMap = new Map(); T.colCell = cs; C.forEach((c, k) => { const a = Math.floor(c.x / cs), b = Math.floor(c.z / cs), q = a * 4099 + b; let l = cm.get(q); if (!l) cm.set(q, l = []); l.push(k); });
  }

  /* ---------- Notas del copiloto ---------- */
  function buildNotes(T) {
    const n = T.n, N = [];
    for (const c of T.curves) {
      let ang = 0; for (let i = c.a; i < c.b; i++) ang += Math.abs(T.k[i]) * DS;
      const R = 1 / c.mk; if (ang < 0.22) continue;
      const sev = R < 17 ? 1 : R < 26 ? 2 : R < 40 ? 3 : R < 64 ? 4 : R < 105 ? 5 : 6;
      N.push({ t: ang > 2.1 && R < 19 ? 'horquilla' : 'curva', dir: c.s, sev, long: ang > 1.35 && sev > 1, i: c.a, s: c.a * DS, e: c.b * DS, ang });
    }
    // Une curvas seguidas del mismo lado.
    for (let i = N.length - 1; i > 0; i--) { const a = N[i - 1], b = N[i]; if (a.dir === b.dir && b.s - a.e < 9 && a.t === 'curva' && b.t === 'curva') { a.closes = b.sev < a.sev; a.opens = b.sev > a.sev; a.sev = Math.min(a.sev, b.sev); a.e = b.e; a.ang += b.ang; a.long = a.ang > 1.35; N.splice(i, 1); } }
    for (const f of T.feats) if (f.t !== 'baches' || f.L > 20) N.push({ t: f.t, i: f.i, s: Math.max(0, f.s - (f.t === 'salto' || f.t === 'mesa' ? 12 : 4)), e: f.s + 10 });
    for (const o of T.obst) if (!N.some(q => q.t === 'cuidado' && Math.abs(q.s - o.i * DS) < 30)) N.push({ t: 'cuidado', dir: Math.sign(o.a), i: o.i, s: Math.max(0, o.i * DS - 6), e: o.i * DS + 4 });
    for (let i = 1; i < n; i++) if (T.surf[i] !== T.surf[i - 1]) N.push({ t: 'firme', surf: T.surf[i], i, s: i * DS, e: i * DS + 4 });
    N.sort((a, b) => a.s - b.s);
    T.notes = N;
  }

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
