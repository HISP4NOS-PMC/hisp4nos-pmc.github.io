/* HISPANOS RALLY — los atajos de Nochevieja: con la niebla, el camino principal apenas se ve y a los lados se abren
   desvíos. Son caminos de verdad: salen del tramo, pasan por un sitio distinto cada uno y vuelven a él más adelante.
   A diferencia del atajo del dragón, estos valen: se graban con la carrera y se repiten exactos. Sin gráficos. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM, { clamp, lerp, smooth } = U, DS = 1.5;      // cuentas idénticas en todos los navegadores

  /* Paredes propias, altas para que nadie salte por encima. Se añaden al final: las de siempre conservan su número */
  for (const b of [{ id: 'tronco', e: 0.16, mu: 0.16, h: 7, dmg: 0.55 }, { id: 'helada', e: 0.10, mu: 0.05, h: 7, dmg: 0.08, soft: 1 }, { id: 'tapia', e: 0.16, mu: 0.18, h: 7, dmg: 0.7 }, { id: 'gentio', e: 0.22, mu: 0.10, h: 7, dmg: 0.1 }]) if (!RR.BAR_ID[b.id]) { RR.BAR_ID[b.id] = RR.BAR.length; RR.BAR.push(b); }

  /* boca y sale: metros del tramo donde se abre el desvío y donde vuelve · lado y ls: 1 izquierda, -1 derecha, de la entrada y de la salida
     hw: media anchura · plan: rectas {L} y curvas {R, a, s}; la que lleva auto cierra el giro para que la salida quede en línea con el tramo
     cotas: [metros, altura] sobre la altura de la boca · rasgos: saltos, baches y tablas, en metros desde el principio
     No se cambia nada de esto con el reto en marcha: las marcas ya hechas dejarían de cuadrar. */
  const DEFS = [
    { id: 'lobos', name: 'Bosque de los lobos', aviso: '¡No bajes de 90 o te alcanzan!', boca: 128, lado: -1, sale: 560, ls: -1, hw: 4.5, firme: 'tierra', pared: 'tronco', rough: 0.016, rut: 0.035, lobos: 6,
      plan: [{ L: 6 }, { R: 70, a: 30, s: 1 }, { R: 58, a: 30, s: -1 }, { L: 16 }, { R: 56, auto: 1 }, { L: 6 }],
      cotas: [[58, 0], [90, -3.2], [130, 1.4], [152, 1.8], [186, -2.0], [215, 0.6], [290, 0.6]],
      rasgos: [{ t: 'salto', s: 148, H: 0.95 }, { t: 'baches', s: 176, n: 3, l: 7.5, H: 0.14 }] },
    { id: 'hielo', name: 'Lago helado', aviso: 'Suavidad: aquí no hay agarre', boca: 442, lado: 1, sale: 832, ls: -1, hw: 8.2, firme: 'nieve', medio: ['hielo', 74, 176], pared: 'helada', rough: 0.005, rut: 0,
      plan: [{ L: 12 }, { R: 88, a: 56, s: -1 }, { L: 6 }, { R: 80, auto: 1 }, { L: 6 }],
      cotas: [[52, 0], [76, -3.2], [172, -3.2], [200, 0.4], [280, 0.4]], rasgos: [{ t: 'salto', s: 60, H: 0.45 }] },
    { id: 'ruinas', name: 'Pueblo en ruinas', aviso: 'Aquí no vive nadie… ¿o sí?', boca: 590, lado: 1, sale: 1004, ls: 1, abre: { R: 150, a: 9 }, une: { R: 64, a: 27 }, hw: 4.4, firme: 'asfalto', pared: 'tapia', rough: 0.020, rut: 0,
      plan: [{ L: 8 }, { R: 50, a: 40, s: 1 }, { L: 4 }, { R: 46, a: 60, s: -1 }, { L: 14 }, { R: 50, auto: 1 }, { L: 4 }],
      cotas: [[56, 0], [92, 2.6], [118, 2.8], [136, 3.4], [158, 1.2], [190, -1.4], [260, -1.4]],
      rasgos: [{ t: 'baches', s: 62, n: 2, l: 6, H: 0.12 }, { t: 'salto', s: 138, H: 0.5 }] },
    { id: 'pantano', name: 'Ciénaga de los baches', aviso: 'Agárrate: tablas y baches', boca: 1030, lado: 1, sale: 1325, ls: 1, hw: 4.3, firme: 'barro', pared: 'tronco', rough: 0.018, rut: 0.03,
      plan: [{ L: 10 }, { R: 74, a: 26, s: -1 }, { L: 34 }, { R: 54, auto: 1 }, { L: 8 }],
      cotas: [[52, 0], [74, -1.8], [140, -1.8], [176, 1.0], [240, 1.0]],
      rasgos: [{ t: 'baches', s: 54, n: 4, l: 7.5, H: 0.20 }, { t: 'tablas', s: 92, n: 8, l: 4.5, H: 0.10 }, { t: 'baches', s: 134, n: 4, l: 9, H: 0.26 }] },
    { id: 'cantera', name: 'La cantera', aviso: 'Tres saltos seguidos: no sueltes el gas', boca: 1170, lado: 1, sale: 1376, ls: 1, hw: 5.2, firme: 'grava', pared: 'roca', rough: 0.014, rut: 0.02,
      plan: [{ L: 46 }, { R: 90, a: 16, s: -1 }, { L: 46 }, { R: 76, auto: 1 }, { L: 10 }],
      cotas: [[46, 0], [88, -3], [132, -6.5], [176, -9.5], [210, -10.5], [300, -10.5]],
      rasgos: [{ t: 'rampa', s: 62, H: 1.8, D: 1.4 }, { t: 'rampa', s: 134, H: 2.1, D: 1.7 }, { t: 'salto', s: 204, H: 0.9 }] },
    { id: 'cementerio', name: 'El cementerio', aviso: 'Pasa deprisa y no los despiertes', boca: 1448, lado: 1, sale: 1626, ls: -1, hw: 4.1, firme: 'tierra', pared: 'tapia', rough: 0.012, rut: 0.03,
      plan: [{ L: 8 }, { R: 50, a: 40, s: 1 }, { L: 8 }, { R: 48, auto: 1 }, { L: 4 }],
      cotas: [[52, 0], [80, 3.0], [100, 3.4], [130, 0.8], [200, 0.8]], rasgos: [{ t: 'salto', s: 90, H: 0.6 }] },
    { id: 'fiesta', name: 'La gran fiesta', aviso: '¡Todo el pueblo está aquí!', boca: 1670, lado: 1, sale: 1944, ls: -1, abre: { R: 92, a: 32 }, hw: 5.8, firme: 'asfalto', pared: 'gentio', rough: 0.003, rut: 0,
      plan: [{ L: 4 }, { R: 105, a: 10, s: 1 }, { L: 4 }, { R: 105, auto: 1 }, { L: 4 }],
      cotas: [[50, 0], [80, -1.5], [104, -2.9], [130, -1.1], [230, -1.1]], rasgos: [{ t: 'salto', s: 120, H: 0.55 }] }
  ];
  RR.ATAJOS = DEFS;
  /* El desvío nace pegado al borde del tramo y se abre con una curva; al volver, lo mismo al revés.
     ANTES: metros antes de la boca en que empieza · ABRE: radio y grados de esa curva · UNE: metros en que aún se ve el tramo · CODA: hasta dónde vale el terreno de alrededor */
  const ANTES = 12, ABRE = { R: 64, a: 27 }, UNE = 50, CODA = 64;
  RR.DESVIO = { ANTES, UNE, CODA };

  /** Traza los desvíos: caminos de verdad que salen del tramo y vuelven a él. Lo de en medio puede medir lo que quiera: donde ya no se ve
      el tramo, el coche y el paisaje se corren juntos (dx, dy, dz) y nadie lo nota. A es el camino tal como nace; A.fin2, el mismo ya corrido. */
  RR.buildAtajos = function (T) {
    const OT = {}, SI = RR.SURF_ID;
    return DEFS.map((def, k) => {
      const mk = () => new T.constructor({ env: T.def.env, zonas: T.def.zonas }), A = mk(), s0 = def.boca - ANTES, s1 = def.sale + ANTES, lad = (s, l) => l * (T.hw[T.wrap(Math.round(s / DS))] - 1.2), a = T.point(s0, lad(s0, def.lado)), b = T.point(s1, lad(s1, def.ls)), G = Math.PI / 180;
      const ab = def.abre || ABRE, plan = [{ ...ab, s: def.lado }, ...def.plan, { ...(def.une || ab), s: def.ls }], gira = U.angle(b.psi - a.psi), au = plan.find(q => q.auto), falta = gira - plan.reduce((v, q) => v + (q.R && !q.auto ? q.a * G * q.s : 0), 0); A.auto = falta / G; const P = [[a.x, a.z]], K = []; let x = a.x, z = a.z, psi = a.psi;
      for (const q of plan) { const an = q === au ? Math.abs(falta) : (q.a || 0) * G, sg = q === au ? Math.sign(falta) : q.s, Lt = q.R ? Math.min(q.R * 0.4, 14) : 0.01, L = q.L || an * q.R + Lt, n = Math.round(L / DS); for (let i = 0; i < n; i++) { const u = (i + 0.5) * DS; K.push(q.R ? sg / q.R * Math.min(1, u / Lt, (L - u) / Lt) : 0); } }
      let suma = 0, abs = 0; for (const v of K) { suma += v * DS; abs += Math.abs(v) * DS; } const ajuste = (gira - suma) / abs;                  // el redondeo de las curvas se reparte entre todas
      for (const v of K) { psi += (v + Math.abs(v) * ajuste) * DS; x += Math.sin(psi) * DS; z += Math.cos(psi) * DS; P.push([x, z]); }
      const n = A.n = P.length, F = () => new Float32Array(n), len = A.len = (n - 1) * DS, I = s => Math.round(s / DS); A.k0 = k; A.sitio = def; A.fin = len - 3; A.s0 = s0; A.s1 = s1 - len;
      for (const c of ['x', 'z', 'y', 'tx', 'tz', 'k', 'hw', 'bank', 'rough', 'rut', 'line']) A[c] = F(); A.surf = new Uint8Array(n).fill(SI[def.firme]); A.zona = new Uint8Array(n); A.poolAt = new Uint8Array(n);
      const wa = T.hw[T.wrap(I(s0))], wb = T.hw[T.wrap(I(s1))];
      for (let i = 0; i < n; i++) { const s = i * DS; A.x[i] = P[i][0]; A.z[i] = P[i][1]; A.hw[i] = def.hw; A.rough[i] = def.rough; A.rut[i] = def.rut * smooth(24, 50, s) * smooth(24, 50, len - s); if (def.medio && s > def.medio[1] && s < def.medio[2]) A.surf[i] = SI[def.medio[0]]; }
      for (let i = 0; i < n; i++) { const p = A.wrap(i - 1), q = A.wrap(i + 1), dx = A.x[q] - A.x[p], dz = A.z[q] - A.z[p], l = Math.hypot(dx, dz) || 1; A.tx[i] = dx / l; A.tz[i] = dz / l; }
      for (let i = 1; i < n - 1; i++) A.k[i] = U.angle(Math.atan2(A.tx[i + 1], A.tz[i + 1]) - Math.atan2(A.tx[i - 1], A.tz[i - 1])) / (2 * DS);
      A.lineK = A.k; A.crest = F(); const dx = b.x - P[n - 1][0], dz = b.z - P[n - 1][1];
      // Perfil: en los extremos sigue el terreno; en medio, cotas suavizadas y, encima, saltos, baches y tablas
      const altT = (x, z, h) => T.ground(x, z, T.near(x, z, h), OT).h, tramo = (i0, i1, f) => { const v = []; for (let i = i0; i <= i1; i++) v.push(f(i)); for (let p = 0; p < 6; p++) for (let i = 1; i < v.length - 1; i++) v[i] = (v[i - 1] + 2 * v[i] + v[i + 1]) / 4; return v; }, m = I(CODA);
      const freno = v => { for (let i = I(16); i < v.length; i++) v[i] = v[i - 1] + clamp(v[i] - v[i - 1], -0.09 * DS, 0.09 * DS); return v; };                                      // sin cuestas imposibles al salir del tramo
      const ya = freno(tramo(0, m, i => altT(A.x[i], A.z[i], I(s0) + i))), yb = freno(tramo(0, m, i => altT(A.x[n - 1 - i] + dx, A.z[n - 1 - i] + dz, I(s1) - i)));
      const C = def.cotas, base = s => { let j = 0; while (j < C.length - 2 && s > C[j + 1][0]) j++; const p = C[j], q = C[j + 1], t = clamp((s - p[0]) / (q[0] - p[0]), 0, 1); return lerp(p[1], q[1], t * t * (3 - 2 * t)); };
      const y0 = ya[m], dy = yb[m] - (y0 + base(len)), Y = []; for (let i = 0; i < n; i++) { const e = n - 1 - i, ka = i <= m ? ya[i] - y0 : 0, kb = e <= m ? yb[e] - yb[m] : 0; Y[i] = y0 + base(i * DS) + ka + kb; }
      for (let i = 0; i < n; i++) { let v = 0, w = 0; const r = Math.min(5, i, n - 1 - i); for (let q = -r; q <= r; q++) { const g = 6 - Math.abs(q); v += Y[i + q] * g; w += g; } A.y[i] = v / w; A.bank[i] = def.id === 'hielo' ? 0 : -clamp(A.k[i] * 7, -0.13, 0.13) * smooth(20, 44, i * DS) * smooth(20, 44, len - i * DS); }
      for (const r of def.rasgos) for (let i = 0; i < n; i++) {
        const u = i * DS - r.s; let y = 0;
        if (r.t === 'salto') y = r.H * Math.exp(-(u * u) / (2 * (u < 0 ? 90 : 46)));                                          // loma con el lomo corto
        else if (r.t === 'rampa') { const a = clamp((u + 17) / 17, 0, 1); y = u <= 0 ? r.H * a * a * (2 - a) : (r.H + r.D) * (1 - smooth(0, 4.6, u)) - r.D * (1 - smooth(10, 44, u)); }      // trampolín: sube, se corta y cae a un piso más bajo que se va recuperando
        else if (u > 0 && u < r.n * r.l) y = r.H * 0.5 * (1 - Math.cos(2 * Math.PI * u / r.l));                                // baches y tablas
        A.y[i] += y;
      }
      // Paredes a los lados, abiertas donde el desvío se junta con el tramo
      const id = RR.BAR_ID[def.pared]; A.bar = [new Uint8Array(n), new Uint8Array(n)]; A.barD = [F(), F()]; A.barRuns = [];
      for (let i = 0; i < n; i++) for (const sd of [0, 1]) {
        const s = i * DS, e = Math.min(s, len - s), f = 1 - smooth(16, 40, e), D = A.hw[i] + 0.9 + 3.2 * f, l = sd ? -1 : 1; A.barD[sd][i] = D; let libre = 1e9;
        if (e < 58) { const fin = s > len / 2, px = A.x[i] + A.tz[i] * D * l + (fin ? dx : 0), pz = A.z[i] - A.tx[i] * D * l + (fin ? dz : 0), o = T.locate(px, pz, fin ? I(s1) - (n - 1 - i) : I(s0) + i, OT); libre = Math.abs(o.d) - T.hw[o.i]; } A.bar[sd][i] = e > 9 && libre > 3.4 ? id : 0;
      }
      Object.assign(A, { nb: T.nb, off: SI[def.id === 'hielo' ? 'nieve' : def.firme === 'asfalto' ? 'tierra' : 'hierba'], ditch: 0, water: null, startS: 0, finishS: 1e6, pools: [], cols: [], colMap: new Map(), colCell: 9, notes: [], gates: [], obst: [], feats: [], curves: [], crowds: [], env: 'atajo', T, dx: 0, dy: 0, dz: 0 });
      const B = A.fin2 = Object.assign(mk(), A, { x: A.x.map(v => v + dx), y: A.y.map(v => v + dy), z: A.z.map(v => v + dz), dx, dy, dz }); A.corre = { dx, dy, dz }; A.medio = I(len / 2) * DS;
      for (const Z of [A, B]) {
        Z.nearGlobal = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < n; i++) { const e = Z.x[i] - x, f = Z.z[i] - z, d = e * e + f * f; if (d < b) { b = d; k = i; } } return k; };
        /** Suelo: el firme con su perfil y, a los lados, una ladera que devuelve el coche al centro. Junto al tramo es el suelo del tramo, sin escalón. */
        Z.ground = function (x, z, hint, o) {
          Z.locate(x, z, hint, o); const a = o.i, b = o.j, t = clamp(o.t, 0, 1), d = o.d, w = Z.hw[a], e = Math.max(0, Math.abs(d) - w), sd = d < 0 ? -1 : 1, bk = lerp(Z.bank[a], Z.bank[b], t), dc = clamp(d, -w - 2, w + 2), tx = -o.lz, tz = o.lx, s = o.s;
          const y = Z.axisY(a, t, o), ee = Math.min(e, 14); let h = y + bk * dc + Z.bumps(s, d, a) + ee * 0.10 + ee * ee * 0.016; const hd = (Math.abs(d) < w + 2 ? bk : 0) + (e > 0 && e < 14 ? sd * (0.10 + 0.032 * e) : 0);
          let hx = tx * o.sl + o.lx * hd, hz = tz * o.sl + o.lz * hd; o.w = w; o.surf = e > 0.6 ? Z.off : Z.surf[a]; o.road = e > 0.6 ? 0 : 1;
          const fin = s > len / 2, r = fin ? len - s : s;
          if (r < CODA) {      // cerca del tramo: el suelo de verdad
            const X = x + (fin ? dx - Z.dx : -Z.dx), W = z + (fin ? dz - Z.dz : -Z.dz), hT = fin ? I(s1) - (n - 1 - a) : I(s0) + a, l = T.locate(X, W, hT, OT), q = Math.abs(l.d) - T.hw[l.i], k = Math.max((1 - smooth(0.3, 6, q)) * (1 - smooth(50, CODA, r)), smooth(2.5, 9, e) * (1 - smooth(44, CODA, r)));
            if (k > 0) { T.ground(X, W, l.near, OT); h = lerp(h, OT.h + Z.dy - (fin ? dy : 0), k); hx = lerp(hx, -OT.nx / OT.ny, k); hz = lerp(hz, -OT.nz / OT.ny, k); if (q < 0.4 && r < 52) { o.surf = OT.surf; o.road = OT.road; } }
            if (q < 3.4 && r < 50 && q >= 0.4) { o.surf = Z.surf[a]; o.road = 1; }      // la cuña que queda entre los dos caminos está pisada
          }
          const q = 1 / Math.sqrt(1 + hx * hx + hz * hz); o.h = h; o.nx = -hx * q; o.ny = q; o.nz = -hz * q; return o;
        };
        Z.gridH = (x, z, o) => { if (o) o.gx = o.gz = 0; return Z.heightAt(x, z); };
        /** Distancia al borde del tramo (negativa, dentro) y metro del tramo que queda al lado. Solo vale cerca de los extremos. */
        Z.borde = (x, z, i, o) => { const fin = i * DS > len / 2; T.locate(x + (fin ? dx : 0) - Z.dx, z + (fin ? dz : 0) - Z.dz, fin ? I(s1) - (n - 1 - i) : I(s0) + i, o); o.q = Math.abs(o.d) - T.hw[o.i]; return o; };
      }
      const mm = i => { const o = A.borde(A.x[i], A.z[i], i, {}); return o.s; }; A.m0 = mm(I(UNE)); A.m1 = mm(n - 1 - I(UNE)); return A;
    });
  };
  /** El tramo de ese reto: el de siempre, sin los árboles, postes y barreras que quedan en medio de los desvíos. */
  RR.tramoNoche = function (T, L) {
    if (Object.prototype.hasOwnProperty.call(T, 'noche')) return T.noche; const N = T.noche = Object.create(T), o = {}, m = {}; N.noche = N; N.bar = T.bar.map(b => b.slice());
    const estorba = (x, z, rad, borde) => { for (const A of L) for (const Z of [A, A.fin2]) { const e = Z === A ? 0 : A.n - 1; if ((x - Z.x[e]) ** 2 + (z - Z.z[e]) ** 2 > 12100) continue; const l = Z.locate(x, z, Z.nearGlobal(x, z), o), r = Z === A ? l.s : A.len - l.s; if (r > 2 && r < 98 && Math.abs(l.d) < A.hw[0] + 4.6 + rad) { const q = T.locate(x, z, T.nearGlobal(x, z), m); if (Math.abs(q.d) - T.hw[q.i] > borde) return true; } } return false; };
    N.estorba = estorba; N.cols = T.cols.map(q => { const c = { ...q }; if (q.type !== 'puerta' && estorba(q.x, q.z, Math.min(q.rad, 3), -0.2)) c.off = c.desvio = true; return c; });
    for (let sd = 0; sd < 2; sd++) for (let i = 0; i < T.n; i++) if (N.bar[sd][i]) { const l = sd ? -1 : 1, D = T.barD[sd][i]; if (estorba(T.x[i] + T.tz[i] * D * l, T.z[i] - T.tx[i] * D * l, 1.5, -2)) N.bar[sd][i] = 0; }
    return N;
  };

  const Q = {}, Q2 = {};
  /* Puesto de cada lobo alrededor del coche: metros por detrás (negativo, por delante) y a qué lado. Así se les ve correr y no tapan la cámara */
  const PUESTO = [[-1.2, 2.7], [-3.6, -3.1], [1.6, -2.6], [-6.4, 3.6], [0.4, 3.9], [-8.6, -3.9]];
  /** Cambia el coche de camino sin moverlo: solo cambia qué suelo pisa. Si el camino está corrido, el coche se corre con él. */
  function pasa(R, T, i, m) {
    const v = R.player; R.T = v.track = T; if (m) { v.x += m.dx; v.y += m.dy; v.z += m.dz; R.me.prev = null; } v.hint = T.near(v.x, v.z, i); for (const w of v.w) w.hint = v.hint; R.me.pi = v.hint; R.me.offT = 0; R.me.offD = null; R.me.wrong = 0; R.away = null;
  }

  class Atajo {
    /** ¿Ha dejado el coche la calzada por la parte en que se abre un desvío? */
    static mira(R) {
      const c = R.me, v = R.player, T = R.T, s = c.prog + T.startS; if (v.vf < 2) return;
      for (const A of R.atajos) {
        const D = A.sitio, u = s - A.s0; if (u < 6 || u > 62) continue; const q = c.d * D.lado - T.hw[c.pi]; if (q < 0.5) continue;
        const o = A.locate(v.x, v.z, A.near(v.x, v.z, Math.round(u / DS)), Q); if (Math.abs(o.d) > A.hw[0] + 1.2 || o.s < 8) continue; const dir = v.vx * A.tx[o.near] + v.vz * A.tz[o.near]; if (dir < 1) continue; R.at = new Atajo(R, A, o.near); return;
      }
    }
    constructor(R, A, i) {
      this.R = R; this.A = A; this.T = R.T; this.t = 0; this.s = i * DS; this.muerde = 0; this.mordiscos = 0; this.lobos = null; this.dentro = false; this.corrido = false; this.tope = R.me.prog; pasa(R, A, i);
      if (A.sitio.lobos) { this.lobos = []; for (let i = 0; i < A.sitio.lobos; i++) { const at = i > 1; this.lobos.push({ s: at ? 62 + i * 13 : 26 - i * 7, d: at ? (i & 1 ? 1 : -1) * (A.sitio.hw + 3.4) : (i ? 1.5 : -1.2), v: at ? 0 : 27, e: at ? 0 : 3, k: 1.2 + i * 0.3, f: i * 0.37 }); } }
    }
    /** Avance dentro del desvío, en lugar del de la carrera. */
    progreso(c, h) {
      const R = this.R, A = this.A, T = this.T, v = c.v; let Z = R.T, o = Z.locate(v.x, v.z, Z.near(v.x, v.z, v.hint), Q); this.t += h; this.s = o.s; c.pi = o.near; c.d = o.d; c.offT = 0; R.away = null; const r = A.len - o.s, ext = o.s < UNE || r < UNE ? Z.borde(v.x, v.z, o.near, Q2) : null;
      if (!this.dentro && o.s > 36) { this.dentro = true; R.ev.push({ t: 'atajo', k: A.k0, f: 0 }); }
      let p = o.s < UNE ? Math.min(ext.s, A.m0) : r < UNE ? Math.max(ext.s, A.m1) : lerp(A.m0, A.m1, (o.s - UNE) / (A.len - 2 * UNE)); p -= T.startS; if (p > c.prog) c.prog = p; R.puertasPasadas(); R.parciales(c);
      const dir = v.vx * Z.tx[o.near] + v.vz * Z.tz[o.near]; c.wrong = dir < -4 && v.vf > 3 ? c.wrong + h : 0;
      if (ext && ext.q < -0.3 && (o.s < UNE || r < UNE - 14 || ext.q < -1.5)) return this.sale(ext.near, o.s > UNE);      // vuelve a pisar el tramo: al arrepentirse, o al final
      if (v.flip > 1.2 || Math.abs(o.d) > Z.hw[o.near] + 6.5 || v.y < Z.y[o.near] - 6) { R.recover(v.flip > 1.2 ? 'Volcado' : 'Recuperado'); if (this.lobos) this.aleja(); return; }
      if (!this.corrido && o.s > A.medio) { this.corrido = true; pasa(R, A.fin2, o.near, A.corre); R.ev.push({ t: 'corre', ...A.corre }); }
      if (this.lobos) this.caza(h, o); if (o.s > A.fin) this.sale(ext ? ext.near : 0, true);
    }
    /** De vuelta en el tramo, sin moverse del sitio. */
    sale(i, fin) {
      const R = this.R, c = R.me; pasa(R, this.T, i); c.idx = c.pi; R.at = null; if (this.dentro) R.ev.push({ t: 'atajo', k: this.A.k0, f: fin ? 1 : 2 });
    }

    /* ---------- Lobos ----------
       Corren sobre el camino: s es lo que llevan recorrido y d lo que se apartan del centro. e: 0 acechan, 1 persiguen, 2 rezagado tras morder.
       Van pegados al coche mientras corre; si baja de 90 km/h, muerden y lo frenan. */
    aleja() { let i = 0; for (const w of this.lobos) if (w.e) { w.s = this.s - 12 - 4 * i++; w.v = 12; w.k = 2; } }
    caza(h, o) {
      const R = this.R, v = R.player, A = this.A, sp = v.speed; this.muerde = Math.max(0, this.muerde - h); let i = 0;
      for (const w of this.lobos) {
        w.k = Math.max(0, w.k - h); i++;
        if (w.e === 3) { if (o.s < 40) continue; w.e = 1; w.s = o.s - 13 - i * 4; w.v = v.speed; R.ev.push({ t: 'lobo', q: 'salta' }); }      // los que esperan agazapados junto a la boca
        if (w.e === 0) { if (o.s > w.s - 26) { w.e = 1; w.v = 15; R.ev.push({ t: 'lobo', q: 'salta' }); } else continue; }
        const Z = PUESTO[(i - 1) % 6], ataca = sp < 25 && w.e === 1, atras = o.s - w.s, lejos = atras - (ataca ? 1.4 : Z[0]), meta = w.e === 2 || A.len - o.s < 62 ? sp * 0.62 : clamp(sp * 0.99 + lejos * 1.6, 9, sp < 25 ? 27 : 41); w.v += clamp(meta - w.v, -26 * h, 17 * h); w.s += w.v * h; if (w.e === 2 && w.k <= 0) w.e = 1;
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
