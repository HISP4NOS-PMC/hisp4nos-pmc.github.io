/* HISPANOS RALLY — objetos del escenario en low-poly: caras planas con color, sin texturas.
   Cada constructor devuelve una malla lista para instanciar. aX = 1 se tiñe con el color
   de la instancia, aX = 2 brilla de noche. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX;
  const { lerp, sat, clamp } = U, { mat, v3, col } = GX, TAU = U.TAU;
  const PR = RR.PROPS = {};
  const A = new T3.Vector3(), B = new T3.Vector3(), C = new T3.Vector3(), N = new T3.Vector3(), E1 = new T3.Vector3(), E2 = new T3.Vector3(), CC = new T3.Color();
  const gray = k => new T3.Color(k, k, k), dim = (c, k) => c.clone().multiplyScalar(k);

  /* ---------- Constructor de caras planas ---------- */
  class LP {
    constructor(seed, vary) { this.p = []; this.n = []; this.c = []; this.x = []; this.r = U.rng(seed || 1); this.k = vary == null ? 0.05 : vary; }
    /** Triángulo; out: punto interior, para orientar la cara hacia fuera. */
    tri(a, b, c, color, x, out) {
      E1.subVectors(b, a); E2.subVectors(c, a); N.crossVectors(E1, E2); const l = N.length(); if (l < 1e-9) return this; N.multiplyScalar(1 / l);
      let q = b, w = c; if (out) { const d = (a.x + b.x + c.x) / 3 * N.x + (a.y + b.y + c.y) / 3 * N.y + (a.z + b.z + c.z) / 3 * N.z - (out.x * N.x + out.y * N.y + out.z * N.z); if (d < 0) { N.negate(); q = c; w = b; } }
      const k = typeof color === 'function' ? color((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3, N.x, N.y, N.z, this.r) : color, v = 1 + (this.r() - 0.5) * 2 * this.k;
      for (const s of [a, q, w]) { this.p.push(s.x, s.y, s.z); this.n.push(N.x, N.y, N.z); this.c.push(k.r * v, k.g * v, k.b * v); this.x.push(x || 0); }
      return this;
    }
    /** Cuadrilátero; con un único tono para las dos mitades. */
    quad(a, b, c, d, color, x, out) { const k = this.k, r = this.r, v = 1 + (r() - 0.5) * 2 * k, f = typeof color === 'function' ? color((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, 0, 0, 0, r) : color; CC.copy(f).multiplyScalar(v); const q = CC.clone(); this.k = 0; this.tri(a, b, c, q, x, out); this.tri(a, c, d, q, x, out); this.k = k; return this; }
    add(g, m, color, x) {
      const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, flip = m && m.determinant() < 0;
      for (let i = 0; i < P.count; i += 3) { const a = new T3.Vector3().fromBufferAttribute(P, i), b = new T3.Vector3().fromBufferAttribute(P, i + 1), c = new T3.Vector3().fromBufferAttribute(P, i + 2); if (m) { a.applyMatrix4(m); b.applyMatrix4(m); c.applyMatrix4(m); } if (flip) this.tri(a, c, b, color, x); else this.tri(a, b, c, color, x); }
      return this;
    }
    box(w, h, d, x, y, z, color, rx, ry, rz, a) { const k = this.k; this.k = 0; this.add(new T3.BoxGeometry(w, h, d), mat(x, y, z, rx, ry, rz), color, a); this.k = k; return this; }
    /** Tronco de cono: r0 abajo, r1 arriba. */
    cone(r0, r1, h, s, x, y, z, color, rx, ry, rz, a, open) { return this.add(new T3.CylinderGeometry(r1, r0, h, s, 1, !!open), mat(x, y, z, rx, ry, rz), color, a); }
    /** Masa irregular de caras planas. */
    blob(x, y, z, rx, ry, rz, det, jit, color, a, seed, floor) {
      const n = U.noise2((seed || 1) * 7 + 3), g = new T3.IcosahedronGeometry(1, det), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getY(i), w = P.getZ(i), k = 1 + jit * n(u * 1.7 + 3.1, v * 1.7 + w * 2.3 + 1.3); let yy = v * k * ry; if (floor != null && yy < floor * ry) yy = floor * ry; P.setXYZ(i, u * k * rx, yy, w * k * rz); }
      return this.add(g, mat(x, y, z), color, a);
    }
    build() {
      const g = new T3.BufferGeometry(), S = (n, a, k) => g.setAttribute(n, new T3.Float32BufferAttribute(a, k)); S('position', this.p, 3); S('normal', this.n, 3); S('color', this.c, 3); S('aX', this.x, 1); g.computeBoundingSphere(); return g;
    }
  }
  PR.LP = LP;
  const make = (f, seed, k) => { const L = new LP(seed || 5, k); f(L); return L.build(); };

  /* ---------- Árboles ---------- */
  const BARK = col('#6b4636'), SNOW = col('#eef4fb');
  /** Abeto por faldones. far: versión sencilla para la distancia. */
  function abeto(seed, o) {
    o = o || {}; const L = new LP(seed, 0.055), r = L.r, T = o.far ? 2 : 3, n0 = o.far ? 5 : 8;
    L.cone(0.36, 0.20, 2.7, o.far ? 4 : 6, 0, 1.15, 0, BARK, 0, 0, 0, 0, true);
    for (let i = 0; i < T; i++) {
      const t = T > 1 ? i / (T - 1) : 0, y = o.far ? lerp(1.8, 5.0, t) : lerp(1.75, 6.35, t), R = o.far ? lerp(2.5, 1.65, t) : lerp(2.62, 1.38, t), h = o.far ? lerp(4.6, 4.9, t) : lerp(4.0, 3.55, t), n = n0 - (i === 2 ? 1 : 0), a0 = r() * 6, P = [], tip = v3(r.range(-0.08, 0.08), y + h, r.range(-0.08, 0.08)), mid = v3(0, y + h * 0.3, 0), base = v3(0, y + 0.42, 0);
      for (let q = 0; q < n; q++) { const a = a0 + q / n * TAU, k = R * r.range(0.90, 1.10); P.push(v3(Math.sin(a) * k, y + r.range(-0.20, 0.14), Math.cos(a) * k)); }
      const lit = gray(lerp(0.84, 1.10, t)), dark = gray(0.46);
      for (let q = 0; q < n; q++) {
        const a = P[q], b = P[(q + 1) % n];
        if (o.snow) { const m1 = a.clone().lerp(tip, 0.40), m2 = b.clone().lerp(tip, 0.40); m1.y += 0.12; m2.y += 0.12; L.quad(a, b, m2, m1, lit, 1, mid); L.tri(m1, m2, tip, SNOW, 0, mid); } else L.tri(a, b, tip, lit, 1, mid);
        L.tri(a, b, base, dark, 1, v3(0, y + h, 0));
      }
    }
    return L.build();
  }
  const copa = (c0, c1, y0, y1) => (x, y, z, nx, ny) => CC.copy(c0).lerp(c1, sat((y - y0) / (y1 - y0) * 0.75 + ny * 0.30));
  const G0 = gray(0.70), G1 = gray(1.12);
  function frondoso(o) {
    const L = new LP(o.seed, 0.045), r = L.r;
    if (o.far) { L.cone(o.tr, o.tr * 0.7, o.th, 4, 0, o.th / 2 - 0.2, 0, o.bark || BARK, 0, 0, 0, 0, true); const b = o.b[0]; L.blob(b[0], b[1], b[2], b[3] * 1.12, b[4] * 1.10, b[5] * 1.12, 0, 0.18, copa(G0, G1, b[1] - b[4], b[1] + b[4]), 1, o.seed); return L.build(); }
    if (o.lean) { const h = o.th * 0.55; L.cone(o.tr, o.tr * 0.8, h, 6, o.lean * 0.10, h / 2 - 0.2, 0, o.bark || BARK, 0, 0, -o.lean * 0.12, 0, true); L.cone(o.tr * 0.8, o.tr * 0.6, o.th - h + 0.5, 6, o.lean * 0.05, h + (o.th - h) / 2 - 0.1, 0, o.bark || BARK, 0, 0, o.lean * 0.10, 0, true); } else L.cone(o.tr, o.tr * 0.66, o.th, 6, 0, o.th / 2 - 0.2, 0, o.bark || BARK, 0, 0, 0, 0, true);
    if (o.arms) for (let i = 0; i < o.arms; i++) { const a = i / o.arms * TAU + r() * 0.8; L.add(new T3.CylinderGeometry(o.tr * 0.25, o.tr * 0.45, 2.0, 4, 1, true), mat(Math.sin(a) * 0.62, o.th * 0.92, Math.cos(a) * 0.62, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7), o.bark || BARK); }
    o.b.forEach((b, i) => L.blob(b[0], b[1], b[2], b[3], b[4], b[5], i ? 0 : 1, 0.26, copa(G0, G1, b[1] - b[4], b[1] + b[4]), 1, o.seed + i));
    return L.build();
  }
  const HAYA = { seed: 21, tr: 0.30, th: 4.0, b: [[0, 5.5, 0, 2.45, 2.15, 2.45], [1.45, 4.5, 0.7, 1.45, 1.15, 1.4], [-1.35, 4.8, -0.8, 1.55, 1.3, 1.5]] };
  const OLIVO = { seed: 22, tr: 0.34, th: 1.9, arms: 3, b: [[0.2, 3.15, 0, 1.95, 1.15, 1.8], [-1.05, 2.75, 0.55, 1.2, 0.85, 1.15], [0.6, 3.5, -0.9, 1.2, 0.85, 1.1]] };
  const PINOM = { seed: 23, tr: 0.32, th: 5.0, lean: 1, arms: 3, b: [[0, 6.0, 0, 3.15, 1.05, 2.85], [0.9, 6.7, 0.5, 1.9, 0.75, 1.7], [-1.5, 5.6, -0.7, 1.7, 0.75, 1.6]] };
  const ABEDUL = { seed: 24, tr: 0.15, th: 5.4, bark: col('#e9e6dd'), b: [[0, 6.0, 0, 1.65, 2.25, 1.65], [0.75, 4.7, 0.3, 1.05, 1.05, 1.0]] };
  function cipres(far) {
    const L = new LP(31, 0.05), n = far ? 5 : 7, R = far ? [[0.5, 0.25], [1.05, 2.6], [0, 9.2]] : [[0.40, 0.45], [0.98, 1.9], [1.02, 3.6], [0.66, 6.6], [0, 9.4]], r = L.r, rows = R.map(([q, y], i) => Array.from({ length: n }, (_, k) => { const a = (k + (i & 1) * 0.5) / n * TAU, j = r.range(0.92, 1.08); return v3(Math.sin(a) * q * j, y, Math.cos(a) * q * j); }));
    L.cone(0.17, 0.14, 0.9, 5, 0, 0.35, 0, BARK, 0, 0, 0, 0, true); const C0 = v3(0, 4, 0);
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const a = rows[i][k], b = rows[i][(k + 1) % n], c = rows[i + 1][k], d = rows[i + 1][(k + 1) % n], cc = gray(lerp(0.80, 1.12, i / (R.length - 2))); L.tri(a, b, c, cc, 1, C0); if (R[i + 1][0]) L.tri(b, d, c, cc, 1, C0); }
    return L.build();
  }
  const mata = (seed, n, h, w) => make(L => { const r = L.r; for (let i = 0; i < n; i++) { const a = i / n * TAU + r.range(-0.4, 0.4), q = r.range(0.05, 0.30) * w, H = h * r.range(0.55, 1.1), l = r.range(0.25, 0.65) * h, b = r() * TAU, x = Math.sin(a) * q, z = Math.cos(a) * q, d = 0.085 * w; L.tri(v3(x - Math.cos(b) * d, -0.04, z + Math.sin(b) * d), v3(x + Math.cos(b) * d, -0.04, z - Math.sin(b) * d), v3(x + Math.sin(a) * l, H, z + Math.cos(a) * l), gray(r.range(0.75, 1.12)), 1); } }, seed, 0);

  /* ---------- Rocas y relieves sueltos ---------- */
  function roca(seed, o) {
    const L = new LP(seed, 0.05), c = o.c.map(col), f = (x, y, z, nx, ny, nz, r) => (o.snow && ny > 0.45 ? SNOW : CC.copy(c[0]).lerp(c[1], sat(0.30 + ny * 0.75 + (r() - 0.5) * 0.24)));
    L.blob(0, 0, 0, 1, o.sq || 0.72, 0.86, o.det || 0, o.j || 0.42, f, 0, seed, -0.30); return L.build();
  }
  const GRIS = ['#666a6c', '#a7aaa6'];
  /* ---------- Construcciones ---------- */
  const DARK = col('#2b444b'), DOOR = col('#5b2f22');
  /** Casa con tejado a dos aguas a lo largo del eje X. */
  function casa(L, w, h, d, o) {
    const x = o.x || 0, z = o.z || 0, W = col('#ffffff'), R = col(o.roof), e = 0.42, rh = o.rh || d * 0.26, ax = o.fixed ? 0 : 1, wc = o.fixed ? col(o.fixed) : W; L.box(w, h + 0.8, d, x, h / 2 - 0.4, z, wc, 0, 0, 0, ax);
    const y = h, a = v3(x - w / 2 - e, y - 0.12, z + d / 2 + e), b = v3(x + w / 2 + e, y - 0.12, z + d / 2 + e), t0 = v3(x - w / 2 - e, y + rh, z), t1 = v3(x + w / 2 + e, y + rh, z), c = v3(x + w / 2 + e, y - 0.12, z - d / 2 - e), q = v3(x - w / 2 - e, y - 0.12, z - d / 2 - e), I = v3(x, y - 2, z);
    L.quad(a, b, t1, t0, R, 0, I); L.quad(c, q, t0, t1, dim(R, 0.92), 0, I); for (const s of [-1, 1]) { const u = x + s * w / 2; L.tri(v3(u, y - 0.05, z + d / 2), v3(u, y - 0.05, z - d / 2), v3(u, y + rh * 0.86, z), wc, ax, v3(x, y, z)); }
    const V = 0.16, dn = v3(0, -V, 0), g = dim(R, 0.62); L.quad(a, b, b.clone().add(dn), a.clone().add(dn), g, 0, I); L.quad(c, q, q.clone().add(dn), c.clone().add(dn), g, 0, I); for (const [m, k, s] of [[a, t0, q], [b, t1, c]]) { L.quad(m, k, k.clone().add(dn), m.clone().add(dn), g, 0, I); L.quad(k, s, s.clone().add(dn), k.clone().add(dn), g, 0, I); }
    const fl = Math.max(1, Math.round(h / 3)), nw = Math.max(2, Math.round(w / 2.6)); for (let f = 0; f < fl; f++) for (const s of [1, -1]) for (let i = 0; i < nw; i++) { const u = x - w / 2 + (i + 0.5) * w / nw, vy = 1.55 + f * 2.9; if (!f && s > 0 && i === (nw >> 1)) { L.box(1.05, 2.1, 0.12, u, 1.0, z + d / 2 + 0.03, DOOR); continue; } L.box(0.92, 1.10, 0.10, u, vy, z + s * (d / 2 + 0.02), DARK, 0, 0, 0, o.lit ? 2 : 0); }
    for (const s of [-1, 1]) for (let f = 0; f < fl; f++) L.box(0.10, 1.05, 0.9, x + s * (w / 2 + 0.02), 1.55 + f * 2.9, z + d * 0.12, DARK);
  }
  const LOG = col('#7d4b30'), CUT = col('#e2b26e'), CUT2 = col('#b57c42');
  const tronco = (L, r, l, x, y, z, ry) => { const m = mat(x, y, z, 0, ry || 0, 0).multiply(mat(0, 0, 0, 0, 0, Math.PI / 2)); L.add(new T3.CylinderGeometry(r, r, l, 8, 1, true), m, LOG); for (const s of [-1, 1]) { const q = mat(x, y, z, 0, ry || 0, 0); L.add(new T3.CircleGeometry(r, 8), q.clone().multiply(mat(s * l / 2, 0, 0, 0, s * Math.PI / 2, 0)), CUT); L.add(new T3.CircleGeometry(r * 0.5, 7), q.clone().multiply(mat(s * (l / 2 + 0.012), 0, 0, 0, s * Math.PI / 2, 0)), CUT2); } };
  const W1 = col('#f4efe2'), RJ = col('#d3262a'), NG = col('#17191d'), ORO = col('#e4b04a');

  PR.build = {
    pinoNevado: () => abeto(12, { snow: 1 }), pino: () => abeto(11), pinoFar: () => abeto(11, { far: 1 }),
    haya: () => frondoso(HAYA), hayaFar: () => frondoso({ ...HAYA, far: 1 }), olivo: () => frondoso(OLIVO), olivoFar: () => frondoso({ ...OLIVO, far: 1 }), pinoMed: () => frondoso(PINOM), pinoMedFar: () => frondoso({ ...PINOM, far: 1 }), abedul: () => frondoso(ABEDUL), abedulFar: () => frondoso({ ...ABEDUL, far: 1 }),
    cipres: () => cipres(0), cipresFar: () => cipres(1),
    arbusto: () => make(L => { L.blob(0, 0.34, 0, 0.78, 0.52, 0.72, 0, 0.35, copa(G0, G1, -0.2, 0.9), 1, 3, -0.6); L.blob(0.62, 0.22, 0.25, 0.46, 0.36, 0.44, 0, 0.35, copa(G0, G1, -0.2, 0.6), 1, 5, -0.6); }, 41),
    hierba: () => mata(44, 6, 0.62, 1.15),
    flor: () => make(L => { const r = L.r, t = col('#6f9a3c'); for (let i = 0; i < 5; i++) { const x = r.range(-0.38, 0.38), z = r.range(-0.38, 0.38), h = r.range(0.20, 0.42); L.tri(v3(x - 0.02, 0, z), v3(x + 0.02, 0, z), v3(x, h, z), t); L.cone(0.05, 0.10, 0.09, 5, x, h + 0.02, z, gray(r.range(0.9, 1.1)), 0, 0, 0, 1); } }, 46, 0),
    junco: () => make(L => { const r = L.r; for (let i = 0; i < 9; i++) { const x = r.range(-0.4, 0.4), z = r.range(-0.4, 0.4), h = r.range(0.9, 1.7), k = r.range(-0.2, 0.2); L.tri(v3(x - 0.04, 0, z), v3(x + 0.04, 0, z), v3(x + k, h, z + k), i & 1 ? col('#7d9a4a') : col('#a3a855')); if (i % 3 === 0) L.box(0.07, 0.26, 0.07, x + k * 0.8, h * 0.86, z + k * 0.8, col('#7a4a2c')); } }, 47, 0),
    molino: () => make(L => { const w = W1, n = 12; L.cone(2.75, 2.25, 7.4, n, 0, 3.4, 0, w, 0, 0, 0, 0, true); L.cone(2.8, 2.72, 0.7, n, 0, 0.3, 0, col('#3f6fa8'), 0, 0, 0, 0, true); L.cone(2.62, 0.12, 2.3, n, 0, 8.2, 0, col('#4a3a34')); L.box(1.0, 1.9, 0.3, 0, 1.0, 2.62, col('#3f6fa8')); for (const a of [0.7, -0.9, 2.4]) L.add(new T3.BoxGeometry(0.5, 0.6, 0.3), mat(Math.sin(a) * 2.32, 5.0, Math.cos(a) * 2.32, 0, a, 0), DARK); L.box(0.34, 0.34, 1.5, 0, 7.1, 2.2, col('#5a4436')); }, 48, 0.02),
    aspas: () => make(L => { const m = col('#5a4436'), t = col('#efe6d0'); for (let i = 0; i < 4; i++) { const R = new T3.Matrix4().makeRotationZ(i * Math.PI / 2), B = (w, h, d, x, y, z, c) => L.add(new T3.BoxGeometry(w, h, d), R.clone().multiply(mat(x, y, z)), c); B(0.16, 6.3, 0.14, 0, 3.2, 0, m); B(0.07, 4.9, 0.07, 1.25, 3.8, 0, m); for (let k = 0; k < 6; k++) B(1.3, 0.07, 0.07, 0.62, 1.4 + k * 0.96, 0, m); B(1.12, 4.7, 0.03, 0.64, 3.8, 0.05, t); } L.cone(0.34, 0.34, 0.4, 8, 0, 0, 0.05, m, Math.PI / 2); }, 49, 0),
    roca: () => roca(51, { c: GRIS }), penasco: () => { const g = roca(54, { c: GRIS, det: 1, sq: 1.15, j: 0.5 }); g.scale(2.4, 2.4, 2.4); return g; },
    tocon: () => make(L => { L.cone(0.40, 0.30, 0.62, 7, 0, 0.24, 0, LOG, 0, 0, 0, 0, true); L.add(new T3.CircleGeometry(0.30, 7), mat(0, 0.55, 0, -Math.PI / 2), CUT); L.add(new T3.CircleGeometry(0.15, 6), mat(0, 0.562, 0, -Math.PI / 2), CUT2); }),
    casa: () => make(L => casa(L, 7.4, 3.1, 5.2, { roof: '#bb4a32', rh: 1.35 }), 71, 0),
    casona: () => make(L => { casa(L, 8.2, 5.9, 6.0, { roof: '#a94330', rh: 1.55 }); casa(L, 4.6, 2.9, 4.6, { x: 6.2, roof: '#bb4a32', rh: 1.2 }); L.box(0.7, 1.5, 0.7, -2.2, 7.2, -0.9, W1); }, 72, 0),
    cabana: () => make(L => { casa(L, 6.6, 3.0, 5.0, { roof: '#3a4148', rh: 1.95, fixed: null, lit: 1 }); L.box(0.7, 1.7, 0.7, -1.8, 4.6, -0.8, col('#8b8f92')); }, 73, 0),
    torre: () => make(L => { L.box(3.0, 9.6, 3.0, 0, 4.4, 0, W1, 0, 0, 0, 1); L.box(3.3, 0.3, 3.3, 0, 9.3, 0, dim(W1, 0.8)); const t = v3(0, 12.2, 0), k = 1.85, P = [[-k, -k], [k, -k], [k, k], [-k, k]].map(q => v3(q[0], 9.4, q[1])); for (let i = 0; i < 4; i++) L.tri(P[i], P[(i + 1) % 4], t, col('#bb4a32'), 0, v3(0, 9, 0)); for (const s of [-1, 1]) { L.box(0.9, 1.6, 0.1, 0, 7.6, s * 1.5, DARK); L.box(0.1, 1.6, 0.9, s * 1.5, 7.6, 0, DARK); } }, 74, 0),
    globo: () => make(L => { const R = [[0.35, -2.9], [1.5, -1.9], [2.65, -0.2], [2.75, 1.0], [2.1, 2.3], [1.0, 3.05], [0, 3.25]], n = 12, r = RJ, w = W1, y = ORO; for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const V = (q, j) => { const a = j / n * TAU; return v3(Math.sin(a) * q[0], q[1], Math.cos(a) * q[0]); }, a = V(R[i], k), b = V(R[i], k + 1), c = V(R[i + 1], k + 1), d = V(R[i + 1], k), cc = i === 2 ? NG : (k % 2 ? w : k % 4 ? y : r); L.tri(a, b, c, cc, 0, v3(0, 0, 0)); L.tri(a, c, d, cc, 0, v3(0, 0, 0)); } L.box(0.62, 0.5, 0.62, 0, -4.1, 0, LOG); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.box(0.03, 1.2, 0.03, a * 0.27, -3.35, b * 0.27, NG); }, 77, 0.02),
    carpa: () => make(L => { const w = W1, c = gray(1), m = col('#8d9194'); for (const x of [-2, 2]) for (const z of [-1.5, 1.5]) L.box(0.08, 2.4, 0.08, x, 1.0, z, m); const P = [v3(-2.2, 2.15, 1.7), v3(2.2, 2.15, 1.7), v3(2.2, 2.15, -1.7), v3(-2.2, 2.15, -1.7)], t = v3(0, 3.2, 0), O = v3(0, 1.5, 0); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], l = v3(0, -0.32, 0); L.tri(a, b, t, c, 1, O); L.quad(a.clone().add(l), b.clone().add(l), b, a, w, 0, O); } L.box(2.2, 0.08, 0.7, 0.4, 0.78, 0.6, LOG); for (const x of [-0.6, 1.4]) L.box(0.07, 0.78, 0.6, x, 0.36, 0.6, m); L.box(0.7, 0.55, 0.5, -1.2, 0.25, -0.9, RJ); }, 78, 0.02),
    camion: () => make(L => { const k = NG, w = col('#e8e9ea'); L.box(2.4, 2.6, 5.2, 0, 2.1, -0.9, w); L.box(2.42, 0.7, 5.22, 0, 1.55, -0.9, ORO); L.box(2.42, 0.18, 5.22, 0, 2.1, -0.9, RJ); L.box(2.3, 1.7, 1.8, 0, 1.5, 2.7, k); L.box(2.2, 0.9, 1.3, 0, 2.5, 2.5, k); L.box(2.0, 0.75, 0.08, 0, 2.5, 3.16, DARK); L.box(2.24, 0.6, 0.9, 0, 2.55, 2.55, DARK); L.box(2.2, 0.3, 6.9, 0, 0.66, 0, k); for (const z of [2.6, -1.9, -2.95]) for (const x of [-1, 1]) { L.cone(0.48, 0.48, 0.34, 10, x, 0.46, z, col('#24262a'), 0, 0, Math.PI / 2); L.cone(0.22, 0.22, 0.36, 8, x, 0.46, z, col('#b9bdc0'), 0, 0, Math.PI / 2); } for (const x of [-0.8, 0.8]) L.box(0.36, 0.22, 0.06, x, 1.0, 3.62, col('#fff0c0'), 0, 0, 0, 2); }, 79, 0),
    lena: () => make(L => { const r = 0.42; for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) tronco(L, r, 4.2, 0, r + k * r * 1.72 - 0.05, (i - (3 - k) / 2) * r * 2.02, 0); }, 81, 0.04),
    alpaca: () => make(L => { const c = col('#e3a63f'), b = col('#a9672a'); L.cone(0.95, 0.95, 1.4, 11, 0, 0.66, 0, c); for (const y of [0.25, 1.07]) L.cone(0.975, 0.975, 0.12, 11, 0, y, 0, b, 0, 0, 0, 0, true); L.add(new T3.CircleGeometry(0.95, 11), mat(0, 1.365, 0, -Math.PI / 2), col('#f0c064')); }, 82, 0.05),
    paca: () => make(L => { L.box(0.78, 0.82, 1.26, 0, 0.40, 0, col('#e3b04c')); for (const z of [-0.32, 0.32]) L.box(0.80, 0.84, 0.07, 0, 0.40, z, RJ); }, 83, 0.03),
    gente: () => make(L => { const sk = col('#c98f68'), tr = col('#23262c'), w = gray(1), hr = col('#4b3022'); for (const s of [-1, 1]) { L.box(0.19, 0.86, 0.22, s * 0.12, 0.42, 0, tr); L.box(0.15, 0.62, 0.17, s * 0.40, 1.60, 0, w, 0, 0, s * -0.42, 1); L.box(0.14, 0.16, 0.15, s * 0.55, 1.95, 0, sk, 0, 0, s * -0.42); } L.box(0.52, 0.66, 0.30, 0, 1.16, 0, w, 0, 0, 0, 1); L.box(0.27, 0.28, 0.27, 0, 1.66, 0, sk); L.box(0.30, 0.14, 0.30, 0, 1.82, -0.01, hr); }, 91, 0),
    mecanico: () => make(L => { const sk = col('#c98f68'), w = gray(1), bt = NG; for (const s of [-1, 1]) { L.box(0.19, 0.80, 0.22, s * 0.12, 0.44, 0, w, 0, 0, 0, 1); L.box(0.20, 0.12, 0.30, s * 0.12, 0.05, 0.03, bt); L.box(0.15, 0.62, 0.17, s * 0.35, 1.12, 0.02, w, s < 0 ? -0.35 : 0, 0, s * 0.10, 1); L.box(0.13, 0.15, 0.13, s * 0.38, 0.76, s < 0 ? 0.12 : 0.02, sk); } L.box(0.52, 0.66, 0.30, 0, 1.16, 0, w, 0, 0, 0, 1); L.box(0.27, 0.28, 0.27, 0, 1.66, 0, sk); L.box(0.31, 0.14, 0.31, 0, 1.82, 0, w, 0, 0, 0, 1); L.box(0.20, 0.04, 0.16, 0, 1.78, 0.20, w, 0, 0, 0, 1); }, 92, 0),
    vallado: () => make(L => { for (const x of [-1.5, 1.5]) L.box(0.13, 1.25, 0.13, x, 0.52, 0, W1); for (const y of [0.98]) { L.box(1.5, 0.17, 0.07, -0.75, y, 0, W1); L.box(1.5, 0.17, 0.07, 0.75, y, 0, RJ); } }, 93, 0),
    posteI: () => make(L => { L.box(0.20, 1.05, 0.13, 0, 0.42, 0, W1); L.box(0.21, 0.24, 0.14, 0, 0.72, 0, NG); }, 95, 0), posteD: () => make(L => { L.box(0.20, 1.05, 0.13, 0, 0.42, 0, W1); L.box(0.21, 0.24, 0.14, 0, 0.72, 0, RJ); }, 96, 0),
    banderola: () => make(L => { L.box(0.09, 5.0, 0.09, 0, 2.4, 0, NG); const W = 1.05, y0 = 1.65, y1 = 4.75; for (const s of [1, -1]) { const z = s * 0.02, Q = (u, v) => v3(u * W + 0.05, lerp(y0, y1, v), z + Math.sin(u * 2.6) * 0.10), b = (v0, v1, sl, c, x) => { for (let i = 0; i < 2; i++) { const a = i / 2, d = (i + 1) / 2, P = [Q(a, v0 + a * sl), Q(d, v0 + d * sl), Q(d, v1 + d * sl), Q(a, v1 + a * sl)]; if (s < 0) P.reverse(); L.quad(P[0], P[1], P[2], P[3], c, x); } }; b(0, 0.14, 0, gray(1), 1); b(0.14, 0.19, 0.05, W1, 0); b(0.19, 0.24, 0.05, gray(1), 1); b(0.24, 0.29, 0.05, W1, 0); b(0.29, 0.95, 0.05, gray(1), 1); } }, 97, 0),
    puerta: () => make(L => { for (let i = 0; i < 6; i++) L.cone(0.125, 0.125, 0.31, 7, 0, 0.12 + i * 0.31, 0, i & 1 ? W1 : RJ, 0, 0, 0, 0, i < 5); L.cone(0.24, 0.20, 0.16, 7, 0, 0.03, 0, NG); L.box(1.16, 1.02, 0.08, 0, 2.42, 0, ORO); L.box(1.02, 0.88, 0.10, 0, 2.42, 0, NG); }, 98, 0),
    troncoCaido: () => { const L = new LP(101, 0.05), n = 8; L.add(new T3.CylinderGeometry(0.28, 0.40, 1, n, 1, true), mat(0, 0.32, 0, Math.PI / 2), LOG); for (const s of [-1, 1]) L.add(new T3.CircleGeometry(s > 0 ? 0.28 : 0.40, n), mat(0, 0.32, s * 0.5, 0, s > 0 ? 0 : Math.PI, 0), CUT); return L.build(); },
    bidon: () => make(L => { for (let i = 0; i < 4; i++) L.cone(0.31, 0.31, 0.23, 10, 0, 0.115 + i * 0.23, 0, i & 1 ? W1 : RJ, 0, 0, 0, 0, i < 3); }, 102, 0.02),
    cono: () => make(L => { const o = col('#ee5a18'); L.box(0.40, 0.05, 0.40, 0, 0.02, 0, o); L.cone(0.16, 0.11, 0.20, 7, 0, 0.14, 0, o, 0, 0, 0, 0, true); L.cone(0.11, 0.075, 0.16, 7, 0, 0.32, 0, W1, 0, 0, 0, 0, true); L.cone(0.075, 0.02, 0.24, 7, 0, 0.52, 0, o); }, 103, 0.02),
    ruedas: () => make(L => { for (let i = 0; i < 3; i++) { L.cone(0.37, 0.37, 0.27, 9, 0, 0.14 + i * 0.285, 0, i === 1 ? gray(1) : gray(1), 0, 0, 0, i === 1 ? 1 : 0); } for (let i = 0; i < L.x.length; i++) if (!L.x[i]) { L.c[i * 3] = L.c[i * 3 + 1] = L.c[i * 3 + 2] = 0.012; } }, 104, 0.02)
  };
  /* Señales con textura del atlas: panel negro con flecha */
  PR.sign = { chevronI: () => board(GX.signUV.izq, 1.35, 1.10, 1.35), chevronD: () => board(GX.signUV.der, 1.35, 1.10, 1.35) };
  function board(uv, w, h, y) {
    const G = new GX.Geo(), W = col('#fff'), g = GX.signUV.negro, k = GX.signUV.blanco, P = (z, s) => [v3(-w / 2 * s, y - h / 2, z), v3(w / 2 * s, y - h / 2, z), v3(w / 2 * s, y + h / 2, z), v3(-w / 2 * s, y + h / 2, z)], q = u => [[u[0], u[1]], [u[0] + 0.004, u[1]], [u[0] + 0.004, u[1] + 0.004], [u[0], u[1] + 0.004]];
    G.quad(...P(0.045, 1), W, [[uv[0], uv[1] + uv[3]], [uv[0] + uv[2], uv[1] + uv[3]], [uv[0] + uv[2], uv[1]], [uv[0], uv[1]]]); G.quad(...P(-0.045, -1), W, q(g)); G.add(new T3.BoxGeometry(w, h, 0.088), mat(0, y, 0), W, { uv: [g[0], g[1], 0.004, 0.004] });
    G.add(new T3.BoxGeometry(0.15, y - h / 2 + 0.3, 0.12), mat(0, (y - h / 2) / 2 - 0.1, 0), W, { uv: [k[0], k[1], 0.004, 0.004] }); return G.build();
  }

  /* ---------- Material común ----------
     fade: deja ver a través con un punteado lo que se interpone entre la cámara y el coche */
  PR.solid = function (o) {
    o = o || {}; const m = new T3.MeshLambertMaterial({ vertexColors: true, side: o.dbl ? T3.DoubleSide : T3.FrontSide });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = GX.uni.uTime; s.uniforms.uCar = GX.uni.uCar; s.uniforms.uNight = PR.night; s.uniforms.uWind = GX.uni.uWind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aX; varying float vGl; uniform float uTime, uWind; uniform vec3 uCar; varying vec3 vWo;')
        .replace('#include <color_vertex>', `
          vColor = color; vGl = aX > 1.5 ? 1.0 : 0.0;
          #ifdef USE_INSTANCING_COLOR
            vColor = mix(color, color * instanceColor, clamp(aX, 0.0, 1.0) * step(aX, 1.5));
          #endif`)
        .replace('#include <project_vertex>', `
          vec4 mvPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            ${o.tree ? 'float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17; mvPosition.xz += vec2(sin(uTime * 1.2 + ph), cos(uTime * 0.9 + ph)) * uWind * 0.0016 * position.y * position.y;' : ''}
            mvPosition = instanceMatrix * mvPosition;
          #endif
          ${o.people ? `
            float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 5.7;
            vec3 bp = instanceMatrix[3].xyz; vec2 dc = bp.xz - uCar.xz; float dd = length(dc), ex = clamp(1.0 - dd / 70.0, 0.0, 1.0);
            mvPosition.y += abs(sin(uTime * (4.5 + fract(ph) * 2.5) + ph)) * 0.26 * ex;
            mvPosition.xz += dc / max(dd, 0.1) * max(0.0, 5.2 - dd);` : ''}
          vWo = mvPosition.xyz;
          mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl; varying vec3 vWo; uniform float uNight; uniform vec3 uCar;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${o.fade ? `vec3 ab = uCar + vec3(0.0, 0.5, 0.0) - cameraPosition, ap = vWo - cameraPosition; float l2 = dot(ab, ab), tt = clamp(dot(ap, ab) / max(l2, 0.01), 0.0, 1.0), dl = length(ap - ab * tt);
          float kp = max(smoothstep(0.8, 2.6, dl), step(0.90, tt)); kp = min(kp, smoothstep(1.2, 5.0, length(ap))); if (l2 > 400.0) kp = 1.0;
          if (kp < 0.98) { float dt = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (dt > kp * 0.86 + 0.12) discard; }` : ''}`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (vGl > 0.5 ? vec3(1.0, 0.78, 0.42) : vec3(0.0)) * vGl * uNight * 1.3;');
    };
    m.customProgramCacheKey = () => 'solido' + (o.people ? 'p' : '') + (o.tree ? 't' : '') + (o.fade ? 'f' : '') + (o.dbl ? 'd' : ''); return m;
  };
  PR.night = { value: 0 };
})();
