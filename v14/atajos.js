/* HISPANOS RALLY — los atajos de Nochevieja: con la niebla, el camino principal apenas se ve y a los lados se abren
   entradas iluminadas. Cada una lleva a un sitio distinto, aparte del mapa, y devuelve al coche más adelante.
   A diferencia del atajo del dragón, estos valen: se graban con la carrera y se repiten exactos. Sin gráficos. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM, { clamp, lerp, smooth } = U, DS = 1.5;      // cuentas idénticas en todos los navegadores

  /* Paredes propias, altas para que nadie salte por encima. Se añaden al final: las de siempre conservan su número */
  for (const b of [{ id: 'tronco', e: 0.16, mu: 0.16, h: 7, dmg: 0.55 }, { id: 'helada', e: 0.10, mu: 0.05, h: 7, dmg: 0.08, soft: 1 }, { id: 'tapia', e: 0.16, mu: 0.18, h: 7, dmg: 0.7 }, { id: 'gentio', e: 0.22, mu: 0.10, h: 7, dmg: 0.1 }]) if (!RR.BAR_ID[b.id]) { RR.BAR_ID[b.id] = RR.BAR.length; RR.BAR.push(b); }

  /* boca y sale: metros del tramo donde se entra y donde se vuelve · lado: 1 izquierda, -1 derecha · hw: media anchura
     plan: rectas {L} y curvas {R, a, s} · cotas: [metros, altura] · rasgos: saltos, baches y tablas
     No se cambia nada de esto con el reto en marcha: las marcas ya hechas dejarían de cuadrar. */
  const DEFS = [
    { id: 'lobos', name: 'Bosque de los lobos', aviso: '¡No bajes de 90 o te alcanzan!', boca: 128, lado: -1, sale: 545, hw: 4.4, firme: 'tierra', pared: 'tronco', rough: 0.016, rut: 0.035, lobos: 6,
      plan: [{ L: 40 }, { R: 125, a: 24, s: 1 }, { L: 8 }, { R: 110, a: 32, s: -1 }, { L: 8 }, { R: 100, a: 24, s: 1 }, { L: 34 }],
      cotas: [[0, 0], [45, 0.8], [100, -2.0], [150, 1.4], [205, -1.2], [250, 1.0], [320, 1.4]],
      rasgos: [{ t: 'salto', s: 122, H: 0.95 }, { t: 'baches', s: 186, n: 3, l: 7.5, H: 0.15 }] },
    { id: 'hielo', name: 'Lago helado', aviso: 'Suavidad: aquí no hay agarre', boca: 415, lado: 1, sale: 800, hw: 8.6, firme: 'nieve', medio: ['hielo', 44, 196], pared: 'helada', rough: 0.005, rut: 0,
      plan: [{ L: 42 }, { R: 125, a: 34, s: -1 }, { L: 10 }, { R: 115, a: 36, s: 1 }, { L: 28 }],
      cotas: [[0, 2.4], [40, 0], [200, 0], [238, 2.2], [300, 2.6]], rasgos: [] },
    { id: 'ruinas', name: 'Pueblo en ruinas', aviso: 'Aquí no vive nadie… ¿o sí?', boca: 645, lado: -1, sale: 985, hw: 4.3, firme: 'asfalto', pared: 'tapia', rough: 0.020, rut: 0,
      plan: [{ L: 30 }, { R: 48, a: 36, s: -1 }, { L: 18 }, { R: 46, a: 42, s: 1 }, { L: 20 }, { R: 58, a: 22, s: -1 }, { L: 26 }],
      cotas: [[0, 0], [60, 0.8], [110, 2.2], [150, 2.0], [200, 0.4], [260, 0]],
      rasgos: [{ t: 'baches', s: 88, n: 2, l: 6, H: 0.12 }, { t: 'salto', s: 158, H: 0.75 }] },
    { id: 'pantano', name: 'Ciénaga de los baches', aviso: 'Agárrate: tablas y baches', boca: 1030, lado: 1, sale: 1290, hw: 4.2, firme: 'barro', pared: 'tronco', rough: 0.018, rut: 0.03,
      plan: [{ L: 34 }, { R: 95, a: 24, s: 1 }, { L: 28 }, { R: 105, a: 18, s: -1 }, { L: 24 }],
      cotas: [[0, 0], [30, -0.9], [160, -0.9], [195, 0.4], [230, 0.6]],
      rasgos: [{ t: 'baches', s: 34, n: 5, l: 7.5, H: 0.20 }, { t: 'tablas', s: 86, n: 9, l: 4.5, H: 0.10 }, { t: 'baches', s: 136, n: 4, l: 9, H: 0.30 }] },
    { id: 'cantera', name: 'La cantera', aviso: 'Tres saltos seguidos: no sueltes el gas', boca: 1178, lado: -1, sale: 1408, hw: 5.0, firme: 'grava', pared: 'roca', rough: 0.014, rut: 0.02,
      plan: [{ L: 44 }, { R: 130, a: 12, s: 1 }, { L: 48 }, { R: 140, a: 11, s: -1 }, { L: 44 }],
      cotas: [[0, 0], [30, 0], [70, -3], [120, -6.5], [170, -10], [205, -11.4], [250, -11]],
      rasgos: [{ t: 'rampa', s: 40, H: 1.9, D: 1.4 }, { t: 'rampa', s: 98, H: 2.2, D: 1.8 }, { t: 'rampa', s: 158, H: 2.1, D: 1.6 }] },
    { id: 'cementerio', name: 'El cementerio', aviso: 'Pasa deprisa y no los despiertes', boca: 1448, lado: 1, sale: 1640, hw: 4.0, firme: 'tierra', pared: 'tapia', rough: 0.012, rut: 0.03,
      plan: [{ L: 26 }, { R: 66, a: 32, s: 1 }, { L: 12 }, { R: 70, a: 28, s: -1 }, { L: 24 }],
      cotas: [[0, 0], [50, 1.8], [100, 3.0], [150, 1.4], [200, 0.6]], rasgos: [{ t: 'salto', s: 98, H: 0.6 }] },
    { id: 'fiesta', name: 'La gran fiesta', aviso: '¡Todo el pueblo está aquí!', boca: 1700, lado: 1, sale: 1960, hw: 5.6, firme: 'asfalto', pared: 'gentio', rough: 0.003, rut: 0,
      plan: [{ L: 72 }, { R: 180, a: 13, s: -1 }, { L: 56 }],
      cotas: [[0, 0], [190, 0]], rasgos: [{ t: 'salto', s: 120, H: 0.55 }] }
  ];
  RR.ATAJOS = DEFS;
  const BOCA = 1.9, MEDIO = 3.3, ENTRA = 5, COLA = 12;      // la entrada: a cuántos metros del borde va su centro y su media anchura · dónde aparece el coche y cuánto sobra al final
  RR.BOCA = { BOCA, MEDIO };

  /** Traza los atajos con la misma forma que un tramo, para que el coche ruede por ellos. Cada uno vive lejos del mapa y de los demás. */
  RR.buildAtajos = function (T) {
    return DEFS.map((def, k) => {
      const A = new T.constructor({ env: T.def.env, zonas: T.def.zonas }), P = [[4000 + k * 1500, 0]]; let x = P[0][0], z = 0, psi = 0;
      for (const q of def.plan) {
        const a = (q.a || 0) * Math.PI / 180, kk = q.R ? q.s / q.R : 0, Lt = q.R ? Math.min(q.R * 0.5, 20) : 0.01, L = q.L || a * q.R + Lt, n = Math.round(L / DS);
        for (let i = 0; i < n; i++) { const u = (i + 0.5) * DS; psi += kk * Math.min(1, u / Lt, (L - u) / Lt) * DS; x += Math.sin(psi) * DS; z += Math.cos(psi) * DS; P.push([x, z]); }
      }
      const n = A.n = P.length, F = () => new Float32Array(n), len = A.len = (n - 1) * DS, SI = RR.SURF_ID; A.k0 = k; A.sitio = def; A.fin = len - COLA;
      for (const c of ['x', 'z', 'y', 'tx', 'tz', 'k', 'hw', 'bank', 'rough', 'rut', 'line']) A[c] = F(); A.surf = new Uint8Array(n).fill(SI[def.firme]); A.zona = new Uint8Array(n); A.poolAt = new Uint8Array(n);
      for (let i = 0; i < n; i++) { A.x[i] = P[i][0]; A.z[i] = P[i][1]; A.hw[i] = def.hw; A.rough[i] = def.rough; A.rut[i] = def.rut; if (def.medio && i * DS > def.medio[1] && i * DS < def.medio[2]) A.surf[i] = SI[def.medio[0]]; }
      for (let i = 0; i < n; i++) { const a = A.wrap(i - 1), b = A.wrap(i + 1), dx = A.x[b] - A.x[a], dz = A.z[b] - A.z[a], l = Math.hypot(dx, dz) || 1; A.tx[i] = dx / l; A.tz[i] = dz / l; }
      for (let i = 1; i < n - 1; i++) A.k[i] = U.angle(Math.atan2(A.tx[i + 1], A.tz[i + 1]) - Math.atan2(A.tx[i - 1], A.tz[i - 1])) / (2 * DS);
      A.lineK = A.k; A.crest = F();
      // Perfil: cotas suavizadas y, encima, saltos, baches y tablas
      const C = def.cotas, base = s => { let j = 0; while (j < C.length - 2 && s > C[j + 1][0]) j++; const a = C[j], b = C[j + 1], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t * t * (3 - 2 * t)); }, Y = []; for (let i = 0; i < n; i++) Y[i] = base(i * DS);
      for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let q = -5; q <= 5; q++) { const j = clamp(i + q, 0, n - 1), g = 6 - Math.abs(q); v += Y[j] * g; w += g; } A.y[i] = v / w; A.bank[i] = def.id === 'hielo' ? 0 : -clamp(A.k[i] * 6, -0.07, 0.07); }
      for (const r of def.rasgos) for (let i = 0; i < n; i++) {
        const u = i * DS - r.s; let y = 0;
        if (r.t === 'salto') y = r.H * Math.exp(-(u * u) / (2 * (u < 0 ? 90 : 46)));                                          // loma con el lomo corto
        else if (r.t === 'rampa') { const a = clamp((u + 17) / 17, 0, 1); y = u <= 0 ? r.H * a * a * (2 - a) : (r.H + r.D) * (1 - smooth(0, 4.6, u)) - r.D * (1 - smooth(10, 44, u)); }      // trampolín: sube, se corta y cae a un piso más bajo que se va recuperando
        else if (u > 0 && u < r.n * r.l) y = r.H * 0.5 * (1 - Math.cos(2 * Math.PI * u / r.l));                                // baches y tablas
        A.y[i] += y;
      }
      const id = RR.BAR_ID[def.pared]; A.bar = [new Uint8Array(n).fill(id), new Uint8Array(n).fill(id)]; A.barD = [F(), F()]; A.barRuns = []; for (let i = 0; i < n; i++) A.barD[0][i] = A.barD[1][i] = A.hw[i] + 0.9;
      Object.assign(A, { nb: T.nb, off: SI[def.id === 'hielo' ? 'nieve' : def.firme === 'asfalto' ? 'tierra' : 'hierba'], ditch: 0, water: null, startS: 0, finishS: 1e6, pools: [], cols: [], colMap: new Map(), colCell: 9, notes: [], gates: [], obst: [], feats: [], curves: [], crowds: [], env: 'atajo', T });
      A.nearGlobal = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < n; i++) { const e = A.x[i] - x, f = A.z[i] - z, d = e * e + f * f; if (d < b) { b = d; k = i; } } return k; };
      /** Suelo: el firme con su perfil y, a los lados, una ladera suave que devuelve el coche al centro. */
      A.ground = function (x, z, hint, o) {
        A.locate(x, z, hint, o); const a = o.i, b = o.j, t = clamp(o.t, 0, 1), d = o.d, w = A.hw[a], e = Math.max(0, Math.abs(d) - w), sd = d < 0 ? -1 : 1, bk = lerp(A.bank[a], A.bank[b], t), dc = clamp(d, -w - 2, w + 2), tx = -o.lz, tz = o.lx;
        const y = A.axisY(a, t, o), ee = Math.min(e, 14), h = y + bk * dc + A.bumps(o.s, d, a) + ee * 0.10 + ee * ee * 0.016, hd = (Math.abs(d) < w + 2 ? bk : 0) + (e > 0 && e < 14 ? sd * (0.10 + 0.032 * e) : 0);
        const hx = tx * o.sl + o.lx * hd, hz = tz * o.sl + o.lz * hd, q = 1 / Math.sqrt(1 + hx * hx + hz * hz); o.w = w; o.surf = e > 0.6 ? A.off : A.surf[a]; o.road = e > 0.6 ? 0 : 1; o.h = h; o.nx = -hx * q; o.ny = q; o.nz = -hz * q; return o;
      };
      A.gridH = (x, z, o) => { if (o) o.gx = o.gz = 0; return A.heightAt(x, z); };
      return A;
    });
  };

  const Q = {};
  /* Puesto de cada lobo alrededor del coche: metros por detrás (negativo, por delante) y a qué lado. Así se les ve correr y no tapan la cámara */
  const PUESTO = [[-1.2, 2.7], [-3.6, -3.1], [1.6, -2.6], [-6.4, 3.6], [0.4, 3.9], [-8.6, -3.9]];
  /** Cambia el coche de camino conservando velocidad, marcha y volante. */
  function pasa(R, T, s, d, v0) {
    const v = R.player, g = v.gear, st = v.steer, r = v.rpm, b = v.boost, rv = v.rev; R.T = v.track = T; v.place(s, d, v0); v.gear = g; v.steer = st; if (r != null) v.rpm = r; if (b != null) v.boost = b; v.rev = rv && v0 < 2; v.ev.length = 0; R.me.prev = null; R.me.pi = v.hint; R.me.offT = 0; R.me.offD = null; R.me.wrong = 0; R.away = null;
  }

  class Atajo {
    /** ¿Acaba de cruzar el coche una de las entradas? Se mira justo después de calcular su avance. */
    static mira(R) {
      const c = R.me, v = R.player, T = R.T, s = c.prog + T.startS; if (v.vf < 4) return;
      for (const A of R.atajos) {
        const D = A.sitio, u = s - D.boca; if (u < 0 || u > 7) continue; const q = c.d * D.lado - T.hw[c.pi]; if (q < -0.4 || q > BOCA + MEDIO) continue;      // hay que salirse aposta: rozar el borde no basta
        const dir = v.vx * T.tx[c.pi] + v.vz * T.tz[c.pi]; if (dir < v.speed * 0.6) continue; R.at = new Atajo(R, A, q - BOCA); return;
      }
    }
    constructor(R, A, d) {
      this.R = R; this.A = A; this.T = R.T; this.t = 0; this.s = ENTRA; this.p0 = R.me.prog; this.p1 = A.sitio.sale - this.T.startS; this.muerde = 0; this.mordiscos = 0; this.lobos = null;
      const v = R.player; pasa(R, A, ENTRA, clamp(d * A.sitio.lado, -1.8, 1.8), clamp(v.speed, 12, 60));
      if (A.sitio.lobos) { this.lobos = []; for (let i = 0; i < A.sitio.lobos; i++) { const at = i > 1; this.lobos.push({ s: at ? 16 + i * 13 : -9 - i * 5, d: at ? (i & 1 ? 1 : -1) * (A.sitio.hw + 3.4) : (i ? 1.5 : -1.2), v: at ? 0 : 27, e: at ? 0 : 1, k: 1.2 + i * 0.3, f: i * 0.37 }); } }
      R.ev.push({ t: 'atajo', k: A.k0, f: 0 });
    }
    /** Avance dentro del atajo, en lugar del de la carrera. */
    progreso(c, h) {
      const R = this.R, A = this.A, v = c.v, o = A.locate(v.x, v.z, A.near(v.x, v.z, v.hint), Q); this.t += h; this.s = o.s; c.pi = o.near; c.d = o.d; c.offT = 0; R.away = null;
      const p = lerp(this.p0, this.p1, clamp((o.s - ENTRA) / (A.fin - ENTRA), 0, 1)); if (p > c.prog) c.prog = p; R.puertasPasadas(); R.parciales(c);
      const dir = v.vx * A.tx[o.near] + v.vz * A.tz[o.near]; c.wrong = dir < -4 && v.vf > 3 ? c.wrong + h : 0;
      if (v.flip > 1.2 || Math.abs(o.d) > A.hw[o.near] + 5 || v.y < A.y[o.near] - 6) { R.recover(v.flip > 1.2 ? 'Volcado' : 'Recuperado'); if (this.lobos) this.aleja(); return; }
      if (this.lobos) this.caza(h, o); if (o.s > A.fin) this.sale();
    }
    /** Vuelta al tramo, más adelante. */
    sale() {
      const R = this.R, v = R.player, D = this.A.sitio, d = clamp(R.me.d, -2.6, 2.6); pasa(R, this.T, D.sale, d, clamp(v.speed, 8, 60)); R.me.idx = R.me.pi; R.me.prog = Math.max(R.me.prog, D.sale - this.T.startS); R.at = null; R.ev.push({ t: 'atajo', k: this.A.k0, f: 1 });
    }

    /* ---------- Lobos ----------
       Corren sobre el camino: s es lo que llevan recorrido y d lo que se apartan del centro. e: 0 acechan, 1 persiguen, 2 rezagado tras morder.
       Van pegados al coche mientras corre; si baja de 90 km/h, muerden y lo frenan. */
    aleja() { let i = 0; for (const w of this.lobos) if (w.e) { w.s = this.s - 12 - 4 * i++; w.v = 12; w.k = 2; } }
    caza(h, o) {
      const R = this.R, v = R.player, A = this.A, sp = v.speed; this.muerde = Math.max(0, this.muerde - h); let i = 0;
      for (const w of this.lobos) {
        w.k = Math.max(0, w.k - h); i++;
        if (w.e === 0) { if (o.s > w.s - 26) { w.e = 1; w.v = 15; R.ev.push({ t: 'lobo', q: 'salta' }); } else continue; }
        const Z = PUESTO[(i - 1) % 6], ataca = sp < 25 && w.e === 1, atras = o.s - w.s, lejos = atras - (ataca ? 1.4 : Z[0]), meta = w.e === 2 ? sp * 0.62 : clamp(sp * 0.99 + lejos * 1.6, 9, sp < 25 ? 27 : 41); w.v += clamp(meta - w.v, -26 * h, 17 * h); w.s += w.v * h; if (w.e === 2 && w.k <= 0) w.e = 1;
        const dq = clamp(o.d + Z[1] * (ataca ? 0.62 : 1), -A.sitio.hw - 1.6, A.sitio.hw + 1.6); w.d += clamp(dq - w.d, -5.5 * h, 5.5 * h); w.f += w.v * h * 0.26;
        if (w.e === 1 && w.k <= 0 && this.muerde <= 0 && atras > -2.6 && atras < 4.4 && Math.abs(w.d - o.d) < 2.4 && sp < 25) {      // mordisco: frena el coche, nunca hasta pararlo
          const q = sp > 13 ? 0.82 : 0.96; v.vx *= q; v.vz *= q; v.wy += (w.d > o.d ? 1 : -1) * 0.5; w.e = 2; w.k = 1.5; this.muerde = 0.55; this.mordiscos++; R.ev.push({ t: 'lobo', q: 'muerde', d: w.d - o.d });
        }
      }
    }
  }
  RR.Atajo = Atajo;
  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
