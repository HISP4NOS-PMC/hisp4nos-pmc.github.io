/* HISPANOS RALLY — el atajo trampa: un desconocido te invita a salirte por un caminito, el camino se mete bajo
   tierra y, a un paso de la meta, espera un dragón. Moraleja: no te fíes de extraños.
   Solo existe mientras se corre en directo. Quien entra pierde la carrera: no se graba ni se puede acabar, así que
   no da ninguna marca, y al repetir carreras grabadas (sombras y comprobación) el camino no existe. Sin gráficos. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM, { clamp, lerp, smooth } = U, DS = 1.5;
  /* Metros desde el principio del camino: PISA, donde ya no hay vuelta atrás; BOCA, la entrada de la mina; NEGRO, donde se
     pasa a la oscuridad; LUZ, el final del túnel. Y desde la meta hacia atrás: por dónde sale el coche, dónde se para y dónde aparece el dragón. */
  const PISA = 38, BOCA = 53.5, NEGRO = 56, SALE = 75, PARA = 26, DRAGON = 8;
  /* Ante el dragón, en segundos desde que asoma: cuándo acaba de rugir y cuánto habla antes de coger aire. */
  const RUGE = 2.2, HABLA = 2.8, FRASE = ['¡Me ha enviado', 'el director Adam Supremo!'];
  const PLAN = [{ R: 60, a: 45, s: 1, seco: 1 }, { L: 27 }, { R: 105, a: 36, s: -1 }, { L: 18 }, { R: 92, a: 46, s: 1 }, { L: 26 }, { R: 110, a: 30, s: -1 }, { L: 92 }];
  const COTAS = [[NEGRO, 0], [72, -1.6], [128, -8.6], [176, -11], [188, -10.1], [200, -11.6], [258, -14], [308, -12.4], [343, -6.5], [428, 9]];

  /** Lo que se oye y se lee dentro: [segundos en el túnel, texto, tono]. */
  const AVISOS = [[0.9, 'Te ahorras 1.500 metros', 'ok'], [3.6, '«Tú confía en mí»', ''], [7.2, '«¡Ya casi estás!»', '']];
  RR.TRAMPA = { PISA, BOCA, NEGRO, SALE, PARA, DRAGON, RUGE, HABLA, FRASE };
  /** Trazado del camino y del túnel, con la misma forma que un tramo para que el coche ruede por él. */
  RR.buildTrampa = function (T) {
    const A = new T.constructor({ env: T.def.env, zonas: T.def.zonas }), p0 = T.point(518, -0.5), P = [[p0.x, p0.z]]; let x = p0.x, z = p0.z, psi = p0.psi;
    for (const q of PLAN) {
      const a = (q.a || 0) * Math.PI / 180, k = q.R ? q.s / q.R : 0, Lt = q.R && !q.seco ? Math.min(q.R * 0.5, 20) : 0.01, L = q.L || a * q.R + (q.seco ? 0 : Lt), n = Math.round(L / DS);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) * DS; psi += k * Math.min(1, u / Lt, (L - u) / Lt) * DS; x += Math.sin(psi) * DS; z += Math.cos(psi) * DS; P.push([x, z]); }
    }
    const n = A.n = P.length, F = () => new Float32Array(n), len = A.len = (n - 1) * DS; A.LUZ = len - 58;
    for (const k of ['x', 'z', 'y', 'tx', 'tz', 'k', 'hw', 'bank', 'rough', 'rut', 'line']) A[k] = F(); A.surf = new Uint8Array(n).fill(RR.SURF_ID.tierra); A.zona = new Uint8Array(n); A.poolAt = new Uint8Array(n);
    for (let i = 0; i < n; i++) { A.x[i] = P[i][0]; A.z[i] = P[i][1]; }
    for (let i = 0; i < n; i++) { const a = A.wrap(i - 1), b = A.wrap(i + 1), dx = A.x[b] - A.x[a], dz = A.z[b] - A.z[a], l = Math.hypot(dx, dz) || 1; A.tx[i] = dx / l; A.tz[i] = dz / l; }
    for (let i = 1; i < n - 1; i++) A.k[i] = U.angle(Math.atan2(A.tx[i + 1], A.tz[i + 1]) - Math.atan2(A.tx[i - 1], A.tz[i - 1])) / (2 * DS);
    const iN = Math.round(NEGRO / DS), y0 = T.heightAt(A.x[iN], A.z[iN]), Y = [];
    for (let i = 0; i < n; i++) { const s = i * DS; if (s <= NEGRO) { Y[i] = T.heightAt(A.x[i], A.z[i]); continue; } let k = 0; while (k < COTAS.length - 2 && s > COTAS[k + 1][0]) k++; const a = COTAS[k], b = COTAS[k + 1], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); Y[i] = y0 + lerp(a[1], b[1], lerp(t, t * t * (3 - 2 * t), 0.45)); }
    for (let i = 0; i < n; i++) { let v = 0, w = 0; if (i * DS < NEGRO) { A.y[i] = Y[i]; } else { for (let q = -6; q <= 6; q++) { const j = clamp(i + q, iN, n - 1), g = 7 - Math.abs(q); v += Y[j] * g; w += g; } A.y[i] = v / w; } const s = i * DS; A.hw[i] = lerp(3.1, 4.7, smooth(BOCA - 1, BOCA + 8, s)); A.bank[i] = s < NEGRO ? 0 : -clamp(A.k[i] * 7, -0.09, 0.09); A.rough[i] = 0.010; }
    const R = RR.BAR_ID; A.bar = [new Uint8Array(n), new Uint8Array(n)]; A.barD = [F(), F()]; A.barRuns = []; for (let i = 0; i < n; i++) for (const sd of [0, 1]) { A.bar[sd][i] = i * DS < PISA + 4 ? 0 : R.roca; A.barD[sd][i] = A.hw[i] + 0.75; }
    Object.assign(A, { nb: T.nb, off: T.off, ditch: 0, water: null, startS: 0, finishS: 1e6, pools: [], cols: [], colMap: new Map(), colCell: 9, notes: [], gates: [], obst: [], feats: [], curves: [], crowds: [], env: 'cueva', T });
    const G = {};
    A.nearGlobal = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < n; i++) { const e = A.x[i] - x, f = A.z[i] - z, d = e * e + f * f; if (d < b) { b = d; k = i; } } return k; };
    /** Al aire libre, el suelo de siempre con el firme del camino; bajo tierra, el del túnel. */
    A.ground = function (x, z, hint, o) {
      A.locate(x, z, hint, o); const a = o.i, b = o.j, t = clamp(o.t, 0, 1), d = o.d, w = lerp(A.hw[a], A.hw[b], t), f = smooth(NEGRO - 2, NEGRO + 1.5, o.s); o.w = w; o.surf = RR.SURF_ID.tierra; o.road = 1;
      const y = A.axisY(a, t, o), bk = lerp(A.bank[a], A.bank[b], t), tx = -o.lz, tz = o.lx, e = Math.max(0, Math.abs(d) - w); let h = y + bk * d + A.bumps(o.s, d, a) + e * 0.12, hx = tx * o.sl + o.lx * bk, hz = tz * o.sl + o.lz * bk;
      if (f < 1) { T.ground(x, z, T.nearGlobal(x, z), G); const g = 1 / Math.max(0.2, G.ny); h = lerp(G.h, h, f); hx = lerp(-G.nx * g, hx, f); hz = lerp(-G.nz * g, hz, f); if (e > 0.6) { o.surf = G.surf; o.road = G.road; } }
      const q = 1 / Math.sqrt(1 + hx * hx + hz * hz); o.h = h; o.nx = -hx * q; o.ny = q; o.nz = -hz * q; return o;
    };
    A.gridH = (x, z, o) => { if (o) o.gx = o.gz = 0; return A.heightAt(x, z); };
    // Fuera las hierbas del firme y los árboles que quedarían dentro de las peñas. Solo la vista: los choques no cambian
    for (const t in T.props) if (!['puerta', 'chevron', 'gente'].includes(t)) for (const p of T.props[t]) { if (Math.hypot(p.x - A.x[iN], p.z - A.z[iN]) > 48) continue; const o = A.locate(p.x, p.z, A.nearGlobal(p.x, p.z), G), d = Math.abs(o.d); if (p.c == null ? o.s > 14 && o.s < 64 && d < (o.s < BOCA - 2 ? 3.6 : 8.6) : o.s > BOCA - 1 && o.s < 60 && d < 8) p.gone = 1; }
    // Caja que envuelve el trozo donde se cae en la trampa: fuera de ella no hay nada que mirar
    A.caja = [1e9, -1e9, 1e9, -1e9]; for (let i = Math.floor(PISA / DS); i <= BOCA / DS; i++) { const c = A.caja; c[0] = Math.min(c[0], A.x[i] - 9); c[1] = Math.max(c[1], A.x[i] + 9); c[2] = Math.min(c[2], A.z[i] - 9); c[3] = Math.max(c[3], A.z[i] + 9); }
    return A;
  };

  const Q = {};
  class Trampa {
    /** ¿Va el coche por el caminito, ya lejos de la calzada, encarado a la mina y sin intentar volver? giro: volante, positivo a la izquierda. */
    static cae(A, v, giro) {
      const c = A.caja; if (v.x < c[0] || v.x > c[1] || v.z < c[2] || v.z > c[3] || v.vf < 2) return false;
      const o = A.locate(v.x, v.z, Math.round((PISA + BOCA) / 2 / DS), Q), k = (v.vx * A.tx[o.i] + v.vz * A.tz[o.i]) / Math.max(v.speed, 0.1), e = Math.abs(o.d); if (o.s < PISA || o.s > NEGRO + 1) return false;
      // Quien se pasa de frenada en la curva llega cruzado y girando hacia la calzada: ese no cae. Quien viene encarado pero corto de giro, sí
      return o.s > BOCA - 4 ? e < 4.2 && k > 0.6 : giro > -0.15 && v.beta < 0.2 && (e < 3.6 ? k > 0.87 : o.d > -10 && o.d < 0 && o.s < BOCA - 6 && k > 0.9);
    }
    /* Fases: 0 camino · 1 túnel · 2 sale disparado · 3 aparece el dragón · 4 fuego · 5 coche destruido · 6 fin */
    constructor(R, A) {
      this.R = R; this.A = A; this.T = R.T; this.f = 0; this.t = this.tf = 0; this.s = 0; this.d = 0; this.lento = this.av = 0; this.p0 = R.me.prog; this.pasa(A); R.graba = null; R.cola.length = 0; R.bankDrift(); R.away = null; R.me.wrong = 0; R.ev.push({ t: 'trampa', f: 0 });
    }
    pasa(T) { const R = this.R, v = R.player; R.T = v.track = T; v.hint = T.nearGlobal(v.x, v.z); for (const w of v.w) w.hint = v.hint; }
    fase(f) { this.f = f; this.tf = 0; this.R.ev.push({ t: 'trampa', f }); }
    /** Un paso de simulación, en lugar del de la carrera. */
    tick(h) {
      const R = this.R, v = R.player, c = R.me, p = c.prev || (c.prev = {}), T = R.T; p.x = v.x; p.y = v.y; p.z = v.z; p.qx = v.qx; p.qy = v.qy; p.qz = v.qz; p.qw = v.qw; this.t += h; this.tf += h;
      if (this.f < 5) R.t += h; if (this.f < 2) R.mandos(h); const o = T.locate(v.x, v.z, T.near(v.x, v.z, v.hint), Q); this.s = o.s; this.d = o.d; c.pi = o.near; c.d = o.d;
      if (this.f < 2) this.camino(h, o); else this.guion(h, o);
      if (this.f < 5) { for (let k = 0; k < 4; k++) v.step(RR.DT); v.collide(h); if (this.f > 1) this.frena(); }
      if (!isFinite(v.x + v.y + v.vx)) this.recoloca();
    }
    /** Lleva el volante hacia el centro del camino. */
    apunta(o, T) { const v = this.R.player, i = Math.min(T.n - 1, o.i + 4), h = Math.atan2(v.R[2], v.R[8]); v.input.steer = clamp(U.angle(Math.atan2(T.tx[i], T.tz[i]) - h) * 2.4 - o.d * 0.12, -1, 1); }
    camino(h, o) {
      const R = this.R, v = R.player, A = this.A, i = v.input, sp = v.speed, s = o.s;
      const tira = (a, b) => { this.apunta(o, A); i.thr = 1; i.brk = 0; i.hb = 0; const k = 1 - Math.exp(-5 * h), q = clamp(sp, a, b), c = clamp(o.d * 0.18, -0.8, 0.8), n = 1 / Math.hypot(1, c), x = (A.tx[o.i] - o.lx * c) * n, z = (A.tz[o.i] - o.lz * c) * n; v.vx += (x * q - v.vx) * k; v.vz += (z * q - v.vz) * k; };
      if (this.f === 0) { tira(15, 27); if (s > NEGRO) { v.vy = Math.min(v.vy, 0); this.fase(1); } }      // el camino tira de ti hasta la boca de la mina
      else {                                                           // en el túnel conduces tú, con viento a favor; si te entretienes, te arrastra
        const tx = A.tx[o.i], tz = A.tz[o.i], va = v.vx * tx + v.vz * tz; this.lento = va < 5 ? this.lento + h : 0; if (this.lento > 1.6 || v.flip > 0.8) this.recoloca(); else if (this.tf > 16) tira(30, 40); else if (va < 41 && v.grounded > 1 && i.brk < 0.3) { const a = (i.thr > 0.2 ? 9 : 2.5) * h; v.vx += tx * a; v.vz += tz * a; }
        R.me.prog = lerp(this.p0, this.T.finishS - this.T.startS - SALE, Math.pow(clamp((s - NEGRO) / (A.LUZ - NEGRO), 0, 1), 0.8)); const B = R.o.best && R.o.best.splits, k = Math.floor(R.me.prog / 25) - 1; if (B && B[k] != null) R.delta = R.t - B[k];
        while (this.av < AVISOS.length && this.tf > AVISOS[this.av][0]) { const q = AVISOS[this.av++]; R.ev.push({ t: 'dice', m: q[1], k: q[2] }); } if (s > A.LUZ) this.sale();
      }
    }
    recoloca() { if (this.f > 1) return; const v = this.R.player; this.lento = 0; v.place(clamp(this.s, PISA, this.A.LUZ - 6) + 1, 0, 14); v.ev.length = 0; this.R.ev.push({ t: 'recoloca' }); }
    /** Sale disparado por un agujero en plena recta de meta. */
    sale() { const R = this.R, v = R.player, T = this.T; this.pasa(T); v.place(T.finishS - SALE, 0, 19); v.y += 0.9; v.vy = 7; v.wx = v.wy = v.wz = 0; const i = v.input; i.steer = i.thr = i.brk = i.hb = 0; R.me.prev = null; this.fase(2); }
    guion(h, o) {
      const R = this.R, v = R.player, i = v.input, T = this.T; R.me.prog = o.s - T.startS; i.thr = 0; i.hb = 0; i.brk = this.clava ? 0.7 : 0; if (this.f < 5) this.apunta(o, T); if (this.f > 2 && v.speed < 1.2 && v.grounded > 2) v.hold = true;
      if (this.f === 3 && !this.dijo && this.tf > RUGE) { this.dijo = true; R.ev.push({ t: 'habla' }); }
      if (this.f === 2 && this.tf > 1.15) this.fase(3); else if (this.f === 3 && this.tf > 3.0 + HABLA) this.fase(4); else if (this.f === 4 && this.tf > 0.95) { this.fase(5); v.hold = true; v.vx = v.vy = v.vz = v.wx = v.wy = v.wz = 0; } else if (this.f === 5 && this.tf > 2.6) this.fase(6);
    }
    /** Se clava antes de llegar al dragón, vaya como vaya. */
    frena() { const v = this.R.player, T = this.T, L = T.finishS - PARA - (this.R.me.prog + T.startS), q = Math.hypot(v.vx, v.vz), m = Math.sqrt(Math.max(0, 2 * 11 * L)); this.clava = v.grounded > 1 && q > m * 0.9; if (v.grounded > 1 && q > m) { const k = m / q; v.vx *= k; v.vz *= k; } }
  }
  RR.Trampa = Trampa;
  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
