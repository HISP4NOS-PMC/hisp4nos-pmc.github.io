/* HISPANOS RALLY — coches low-poly generados por código: chapa de caras planas, lunas negras,
   faros, tomas de aire, alerones, ruedas, decoración de equipo, suciedad y abolladuras.
   Origen del modelo: suelo, centro de la batalla. X izquierda, Y arriba, Z delante. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX;
  const { clamp, lerp, smooth, sat } = U, { Geo, mat, v3, col } = GX;

  /* Perfil lateral en metros: [z, altura]. nose: borde del capó · cowl: base del parabrisas ·
     rf/rr: techo · rb: base de la luneta · te: fin del maletero · tail: cola
     lp/tl: faros y pilotos {x, y, w, h} · pods: faros de largo alcance · flare: aletas */
  const SPEC = {
    hatch80: { nose: [1.76, 0.74], cowl: [0.82, 0.94], rf: [0.20, 1.42], rr: [-1.24, 1.40], rb: [-1.72, 0.98], te: [-1.78, 0.90], tail: [-1.84, 0.60], belt: [0.80, 0.91], roof: 0.60, tuckF: 0.07, tuckR: 0.05, flare: 0.07, box: 1,
      lights: 'rect', lp: { x: 0.55, y: 0.66, w: 0.30, h: 0.17 }, tl: { x: 0.60, y: 0.76, w: 0.20, h: 0.26 }, grille: [0.66, 0.12, 0.66], rim: { n: 6, w: 0.10, c: '#f4efe2' }, wing: 'techo', pods: 2, bump: '#1b1c1f', exh: [0.45], flaps: '#c8202a', rscoop: 1 },
    hatch00: { nose: [1.86, 0.72], cowl: [0.94, 0.97], rf: [0.14, 1.41], rr: [-1.26, 1.37], rb: [-1.80, 1.00], te: [-1.88, 0.92], tail: [-1.98, 0.62], belt: [0.80, 0.95], roof: 0.62, tuckF: 0.14, tuckR: 0.06, flare: 0.12,
      lights: 'cuna', lp: { x: 0.60, y: 0.70, w: 0.38, h: 0.17 }, tl: { x: 0.70, y: 0.84, w: 0.20, h: 0.28 }, grille: [0.46, 0.08, 0.72], rim: { n: 5, w: 0.12, c: '#f4efe2' }, wing: 'wrc', pods: 0, intake: 1, exh: [-0.48], flaps: '#1a1a1a', paintBump: 1, rscoop: 1, vents: 1 },
    coupe60: { nose: [1.80, 0.56], cowl: [0.64, 0.82], rf: [0.10, 1.18], rr: [-0.46, 1.17], rb: [-1.38, 0.84], te: [-1.76, 0.74], tail: [-1.92, 0.54], belt: [0.64, 0.78], roof: 0.50, tuckF: 0.17, tuckR: 0.10, flare: 0.10,
      lights: 'redondas', lp: { x: 0.52, y: 0.58, w: 0.23, h: 0.23 }, tl: { x: 0.56, y: 0.60, w: 0.18, h: 0.12 }, grille: null, rim: { n: 6, w: 0.10, c: '#d9b45a' }, wing: 'patito', pods: 2, louvers: 1, exh: [-0.16, 0.16], flaps: '#1a1a1a', chromeBump: 1 },
    saloon70: { nose: [1.94, 0.82], cowl: [0.76, 0.97], rf: [0.30, 1.40], rr: [-0.84, 1.40], rb: [-1.26, 1.00], te: [-1.96, 0.96], tail: [-2.02, 0.62], belt: [0.84, 0.94], roof: 0.58, tuckF: 0.05, tuckR: 0.04, flare: 0.12, box: 1,
      lights: 'redondas', lp: { x: 0.54, y: 0.69, w: 0.21, h: 0.21 }, tl: { x: 0.60, y: 0.78, w: 0.28, h: 0.17 }, grille: [1.44, 0.24, 0.69], rim: { n: 5, w: 0.13, c: '#d9b45a' }, wing: 'patito', pods: 4, exh: [-0.5], flaps: '#1a1a1a', chin: 1 },
    sedan90: { nose: [2.04, 0.74], cowl: [0.98, 0.98], rf: [0.32, 1.43], rr: [-0.90, 1.42], rb: [-1.48, 1.04], te: [-2.08, 1.01], tail: [-2.18, 0.64], belt: [0.82, 0.98], roof: 0.60, tuckF: 0.12, tuckR: 0.06, flare: 0.09,
      lights: 'cuna', lp: { x: 0.63, y: 0.70, w: 0.40, h: 0.15 }, tl: { x: 0.66, y: 0.84, w: 0.36, h: 0.16 }, grille: [0.58, 0.10, 0.71], rim: { n: 6, w: 0.10, c: '#e4b04a' }, wing: 'alto', pods: 0, scoop: 1, rscoop: 1, intake: 1, bigfog: 1, exh: [-0.52], flaps: '#c8202a', paintBump: 1 },
    wrc: { nose: [1.94, 0.78], cowl: [1.00, 1.00], rf: [0.20, 1.39], rr: [-1.30, 1.34], rb: [-1.80, 1.02], te: [-1.88, 0.95], tail: [-2.05, 0.64], belt: [0.86, 1.00], roof: 0.62, tuckF: 0.15, tuckR: 0.07, flare: 0.15,
      lights: 'cuna', lp: { x: 0.64, y: 0.75, w: 0.46, h: 0.15 }, tl: { x: 0.72, y: 0.88, w: 0.24, h: 0.22 }, grille: [0.70, 0.11, 0.73], rim: { n: 6, w: 0.09, c: '#f4efe2' }, wing: 'wrc', pods: 0, rscoop: 1, intake: 1, vents: 1, exh: [0.0], flaps: '#1a1a1a', paintBump: 1, diff: 1 },
    grupoB: { nose: [1.90, 0.76], cowl: [0.86, 0.96], rf: [0.32, 1.36], rr: [-0.64, 1.36], rb: [-1.38, 1.08], te: [-1.96, 1.02], tail: [-2.05, 0.64], belt: [0.82, 0.97], roof: 0.58, tuckF: 0.04, tuckR: 0.02, flare: 0.17, box: 1,
      lights: 'rect', lp: { x: 0.60, y: 0.67, w: 0.34, h: 0.16 }, tl: { x: 0.62, y: 0.82, w: 0.44, h: 0.13 }, grille: [0.72, 0.11, 0.67], rim: { n: 5, w: 0.14, c: '#f4efe2' }, wing: 'grupoB', pods: 4, rscoop: 1, side: 1, louvers: 1, exh: [-0.42], flaps: '#1a1a1a', chin: 2, vents: 1 },
    proto: { nose: [2.08, 0.62], cowl: [1.04, 0.88], rf: [0.40, 1.27], rr: [-0.68, 1.26], rb: [-1.42, 0.98], te: [-2.04, 0.88], tail: [-2.22, 0.54], belt: [0.72, 0.88], roof: 0.52, tuckF: 0.08, tuckR: 0.03, flare: 0.17,
      lights: 'cuna', lp: { x: 0.72, y: 0.64, w: 0.38, h: 0.11 }, tl: { x: 0.74, y: 0.74, w: 0.34, h: 0.08 }, grille: null, rim: { n: 8, w: 0.06, c: '#e4b04a' }, wing: 'doble', pods: 0, rscoop: 2, side: 1, intake: 1, vents: 1, exh: [-0.14, 0.14], flaps: null, paintBump: 1, diff: 1, split: 1, fin: 1 }
  };
  const FLAT = [0.004, 0.004], NOUV = { uv: [0.004, 0.004, 0, 0] };

  /* ---------- Carrocería: pocas secciones y caras planas ---------- */
  function loft(car, S) {
    const L2 = car.L / 2, W2 = car.W / 2, r = car.r * 1.06, za = [car.wb / 2, -car.wb / 2], Ra = r + 0.075, sill = car.ride + 0.03, fl = S.flare, box = S.box;
    const bT = S.chromeBump ? 0.44 : S.paintBump ? 0.54 : 0.51, width = z => W2 - fl - (z > 0 ? S.tuckF * Math.pow(sat((z - za[0] * 0.75) / (L2 - za[0] * 0.75)), 1.8) : S.tuckR * Math.pow(sat((-z - 0.9) / (L2 - 0.9)), 1.8));
    const bulge = z => { let b = 0; for (const a of za) { const q = Math.abs(z - a) / (Ra * (box ? 1.20 : 1.62)); if (q < 1) b = Math.max(b, box ? sat((1 - q) * 6) : sat((1 - q) * 2.3)); } return b * fl; };
    const N = 6, arch = (z, a) => { const u = clamp((z - a) / Ra, -1, 1), f = (Math.acos(u) / Math.PI) * N, i = Math.min(N - 1, Math.floor(f)), t0 = i / N * Math.PI, t1 = (i + 1) / N * Math.PI, x0 = Math.cos(t0), x1 = Math.cos(t1), k = (u - x0) / (x1 - x0 || 1); return r + Ra * lerp(Math.sin(t0), Math.sin(t1), k); };
    const bottom = z => { for (const a of za) if (Math.abs(z - a) < Ra) return Math.max(sill, arch(z, a)); return z > za[0] || z < za[1] ? bT - 0.10 : sill; };
    const belt = z => lerp(S.belt[1], S.belt[0], (z + L2) / (2 * L2)), poly = [[S.nose[0] + 0.02, S.nose[1] - 0.06], S.nose, S.cowl, S.rf, S.rr, S.rb, S.te, S.tail];
    const topY = z => { for (let i = 0; i < poly.length - 1; i++) if (z <= poly[i][0] && z >= poly[i + 1][0]) return lerp(poly[i][1], poly[i + 1][1], (poly[i][0] - z) / (poly[i][0] - poly[i + 1][0] || 1)); return z > 0 ? poly[0][1] : poly[7][1]; };
    // Secciones: esquinas de los pasos de rueda, quiebros del perfil y montantes
    const set = new Set(), add = z => set.add(Math.round(z * 1e4) / 1e4), hatch = S.rr[0] < -1, zB = lerp(S.rf[0], S.rr[0], hatch ? 0.50 : 0.80);
    for (const a of za) { for (let k = 0; k <= N; k++) add(a + Ra * Math.cos(k / N * Math.PI)); add(a + Ra + 0.002); add(a - Ra - 0.002); }
    for (const p of poly) add(p[0]); add(zB + 0.045); add(zB - 0.045); if (hatch) add(S.rr[0] + 0.14);
    const Z = [...set].filter(z => z <= S.nose[0] + 0.021 && z >= S.tail[0] - 0.001).sort((a, b) => b - a), cab = z => z <= S.cowl[0] + 0.001 && z >= S.rb[0] - 0.001;
    const st = Z.map(z => {
      const w = width(z), bu = bulge(z), b = bottom(z), yt = topY(z), c = cab(z), yb = Math.min(belt(z), yt - (c ? -9 : 0.03)), y1 = Math.max(b + 0.03, 0.42), y2 = Math.max(y1 + 0.03, yb - 0.13), y3 = Math.max(y2 + 0.02, yb), P = [[w - 0.04 + bu, b], [w + bu, y1], [w - 0.004 + bu * (box ? 1 : 0.80), y2], [w - 0.055, y3]];
      if (c) {
        const wr = S.roof, k = z > S.rf[0] ? (S.cowl[0] - z) / (S.cowl[0] - S.rf[0]) : z < S.rr[0] ? (z - S.rb[0]) / (S.rr[0] - S.rb[0]) : 1, xb = w - 0.085, bow = z >= S.rf[0] - 0.001 ? lerp(0.12, 0.05, k) : z <= S.rr[0] + 0.001 ? -lerp(0.08, 0.03, k) : 0;
        P.push([xb, Math.min(yb + 0.012, lerp(yt - 0.012, yt - 0.075, k))], [lerp(xb - 0.045, wr, k), lerp(yt - 0.012, yt - 0.070, k)], [lerp(xb - 0.15, wr - 0.11, k), yt - 0.006, bow * 0.55], [0, yt, bow]);
      } else { const hw = w - 0.075; P.push([hw - 0.02, lerp(y3, yt, 0.55)], [hw - 0.13, yt - 0.012], [hw * 0.46, yt], [0, yt]); }
      return { z, P, c };
    });
    const paint = new Geo(), glass = new Geo(), dark = new Geo(), W = car.W;
    const UVp = (p, n) => {
      const fx = (L2 - p.z) / (2 * L2);
      if (n.z < -0.5 && n.y < 0.75 && Math.abs(n.x) < 0.5 && p.z < S.rb[0] + 0.02) return [(0.5 - p.x / W) * 0.5, 0.9385 + clamp((S.te[1] - 0.015 - p.y) / 0.30, 0, 1) * 0.0605];
      if (Math.abs(n.z) > 0.66 && n.y < 0.55) return FLAT;
      if (Math.abs(n.x) > 0.55) return n.x > 0 ? [fx, (1.48 - p.y) / 1.38 * 0.28125] : [1 - fx, 0.28125 + (1.48 - p.y) / 1.38 * 0.28125];
      return n.y > 0.35 ? [fx, 0.5625 + (0.5 + p.x / W) * 0.375] : FLAT;
    };
    const white = col('#fff'), blk = col('#17181c');
    const tri = (G, a, b, c, k) => {
      const n = new T3.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)); if (n.lengthSq() < 1e-12) return; n.normalize();
      for (const p of [a, b, c]) { G.p.push(p.x, p.y, p.z); G.n.push(n.x, n.y, n.z); G.c.push(k.r, k.g, k.b); const u = G === paint ? UVp(p, n) : [0, 0]; G.u.push(u[0], u[1]); G.x.push(0); }
    };
    const V = (s, i, sd) => v3(s.P[i][0] * sd, s.P[i][1], s.z + (s.P[i][2] || 0)), M = 7;
    for (let q = 0; q < st.length - 1; q++) {
      const A = st[q], B = st[q + 1], zm = (A.z + B.z) / 2, both = A.c && B.c;
      for (let i = 0; i < M; i++) for (const sd of [1, -1]) {
        let G = paint;
        if (both) { const ws = zm > S.rf[0], rw = zm < S.rr[0]; if (i === 4) G = rw ? paint : Math.abs(zm - zB) < 0.046 ? dark : hatch && zm < S.rr[0] + 0.14 ? paint : glass; if (i >= 6 && (ws || rw)) G = glass; if (i === 5 && (ws || rw)) G = dark; }
        else if (A.c !== B.c && i >= 4) G = dark;
        const a = V(A, i, sd), b = V(B, i, sd), c = V(B, i + 1, sd), d = V(A, i + 1, sd), kk = G === dark ? blk : white;
        if (sd < 0) { tri(G, a, d, c, kk); tri(G, a, c, b, kk); } else { tri(G, a, c, d, kk); tri(G, a, b, c, kk); }
      }
    }
    for (const [s, f] of [[st[0], 1], [st[st.length - 1], -1]]) for (let i = 0; i < M; i++) for (const sd of [1, -1]) {       // tapas delantera y trasera
      const a = V(s, i, sd), b = V(s, i + 1, sd), c = v3(0, a.y, a.z), d = v3(0, b.y, b.z); if (sd * f < 0) { tri(paint, a, c, d, white); tri(paint, a, d, b, white); } else { tri(paint, a, d, c, white); tri(paint, a, b, d, white); }
    }
    /** Media anchura de la chapa a la altura y en la sección z. */
    const ancho = (s, y) => { for (let i = 0; i < 4; i++) { const a = s.P[i], b = s.P[i + 1]; if (y <= b[1] || i === 3) return lerp(a[0], b[0], sat((y - a[1]) / (b[1] - a[1] || 1))); } return s.P[4][0]; };
    const xAt = (z, y) => { for (let i = 0; i < st.length - 1; i++) if (z <= st[i].z && z >= st[i + 1].z) return lerp(ancho(st[i], y), ancho(st[i + 1], y), (st[i].z - z) / (st[i].z - st[i + 1].z || 1)); return ancho(z > 0 ? st[0] : st[st.length - 1], y); };
    return { paint, glass, dark, st, width, bulge, bottom, topY, belt, zB, Ra, r, sill, bT, xAt };
  }

  /* ---------- Montaje completo de un modelo ---------- */
  const cache = new Map();
  RR.carGeometry = function (id) {
    if (cache.has(id)) return cache.get(id);
    const car = RR.CAR[id], S = SPEC[car.model], B = loft(car, S), L2 = car.L / 2, W2 = car.W / 2, r = B.r, trim = B.dark, lights = new Geo(), pf = new Geo(), pr = new Geo(), wing = new Geo(), hood = new Geo();
    const K = { blk: col('#17181c'), dk: col('#0c0d10'), gr: col('#4a4e55'), ch: col('#c9cdd2'), red: col('#c8202a'), wh: col('#f4efe2'), gold: col('#e4b04a') }, white = col('#fff');
    const cil = (G, r0, r1, h, seg, m, c, o) => G.add(new T3.CylinderGeometry(r0, r1, h, seg), m, c, o);
    /* Pasos de rueda y bajos */
    for (const z of [car.wb / 2, -car.wb / 2]) for (const s of [1, -1]) { const g = new T3.CylinderGeometry(B.Ra, B.Ra, 0.36, 12, 1, true, -Math.PI / 2 - 0.35, Math.PI + 0.7); g.scale(-1, 1, 1); trim.add(g, mat(s * (W2 - 0.21), r, z, 0, 0, Math.PI / 2, 1), K.dk); trim.cyl(B.Ra, B.Ra, 0.01, 12, s * (W2 - 0.38), r, z, K.dk, 0, 0, Math.PI / 2); }
    trim.box(car.W * 0.80, 0.03, car.L * 0.90, 0, B.sill - 0.005, 0, K.dk);
    for (const s of [1, -1]) trim.box(0.05, 0.09, car.wb - 2 * B.Ra - 0.02, s * (B.width(0) - 0.01), B.sill + 0.03, 0, K.blk);
    /* Paragolpes desmontables: barrido en planta con pocos tramos */
    const Fq = [FLAT, FLAT, FLAT, FLAT], bumper = (G, f, y0, y1, dep, cr) => {
      const zE = f > 0 ? L2 : -L2, W = B.width(zE * 0.97) + (f > 0 ? 0.05 : 0.065), TT = [-1, -0.80, -0.42, 0.42, 0.80, 1], tk = f > 0 ? S.tuckF : S.tuckR, h = y1 - y0;
      const pt = (t, k) => { const x = W * t, bk = Math.pow(Math.abs(t), 4) * (f > 0 ? 0.09 + tk * 0.5 : 0.06), z = zE - f * bk; return [v3(x * 0.965, y0, z - f * 0.06), v3(x, y0 + h * 0.22, z), v3(x, y0 + h * 0.78, z), v3(x * 0.96, y1, z - f * 0.07), v3(x * 0.94, y1, z - f * dep)][k]; };
      for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const a = TT[i], b = TT[i + 1], q = f > 0 ? [pt(a, k), pt(b, k), pt(b, k + 1), pt(a, k + 1)] : [pt(b, k), pt(a, k), pt(a, k + 1), pt(b, k + 1)]; G.quad(q[0], q[1], q[2], q[3], cr, Fq); }
      for (const s of [1, -1]) { const zi = (f > 0 ? car.wb / 2 + B.Ra : -car.wb / 2 - B.Ra) + f * 0.012, wz = B.width(zi) + B.bulge(zi) + 0.018, a = [0, 1, 2, 3].map(k => pt(s, k)), b = [v3(s * (wz - 0.03), y0 + 0.02, zi), v3(s * wz, y0 + h * 0.22, zi), v3(s * wz, y0 + h * 0.78, zi), v3(s * (wz - 0.02), y1, zi)]; for (let k = 0; k < 3; k++) { const q = s * f > 0 ? [a[k], b[k], b[k + 1], a[k + 1]] : [b[k], a[k], a[k + 1], b[k + 1]]; G.quad(q[0], q[1], q[2], q[3], cr, Fq); } }
    };
    const bT = B.bT, by = B.sill + (S.chromeBump ? 0.10 : -0.01), bc = S.chromeBump ? K.ch : S.paintBump ? white : col(S.bump || '#17181b'), zN = L2 + 0.004;
    bumper(pf, 1, by, bT, 0.14, bc); bumper(pr, -1, by + 0.06, bT + 0.03, 0.14, bc);
    if (S.intake) { trim.box(car.W * 0.50, 0.17, 0.05, 0, 0.36, zN - 0.014, K.dk); trim.box(car.W * 0.50, 0.014, 0.055, 0, 0.36, zN - 0.012, K.gr); if (!S.bigfog) for (const s of [1, -1]) trim.box(car.W * 0.13, 0.14, 0.05, s * car.W * 0.335, 0.37, zN - 0.034, K.dk, 0, s * 0.14); }
    const apron = (w, y0, y1, z0, z1, in0, c) => { const N = 6, f = (t, y, z) => v3(w * t, y, z - Math.pow(Math.abs(t), 4) * 0.12); for (let i = 0; i < N; i++) { const a = i / N * 2 - 1, b = (i + 1) / N * 2 - 1; trim.quad(f(a, y0, z0), f(b, y0, z0), f(b, y1, z1), f(a, y1, z1), c); trim.quad(f(a, y1, z1), f(b, y1, z1), f(b, y1, in0), f(a, y1, in0), c); trim.quad(f(b, y0, z0), f(a, y0, z0), f(a, y0, in0), f(b, y0, in0), c); } };
    if (S.split) { apron(W2 * 1.0, 0.115, 0.145, L2 + 0.22, L2 + 0.22, L2 - 0.35, K.blk); for (const s of [1, -1]) { trim.box(0.03, 0.22, 0.36, s * W2 * 0.985, 0.22, L2 + 0.03, K.blk); trim.box(0.28, 0.025, 0.18, s * W2 * 0.80, 0.38, L2 + 0.08, K.gold, -0.25, 0, s * 0.10); } }
    if (S.chin) { apron(W2 * 0.94, by - 0.09, by + 0.05, L2 + 0.05, L2 + 0.005, L2 - 0.2, K.blk); if (S.chin > 1) apron(W2 * 0.97, by - 0.11, by - 0.085, L2 + 0.14, L2 + 0.14, L2 - 0.2, K.blk); }
    /* Morro: calandra, faros y largo alcance */
    const zAt = x => S.nose[0] + 0.016 - Math.pow(Math.abs(x) / W2, 3) * 0.02, slope = 0.10;
    if (S.grille) { const [gw, gh, gy] = S.grille; trim.box(gw, gh, 0.03, 0, gy, zAt(0) + 0.004, K.dk, -slope); for (let i = 0; i < 2; i++) trim.box(gw * 0.98, 0.014, 0.036, 0, gy - gh * 0.17 + i * gh * 0.34, zAt(0) + 0.008, K.gr, -slope); if (S.box) trim.box(gw + 0.05, gh + 0.04, 0.02, 0, gy, zAt(0) - 0.002, K.ch, -slope); }
    const lens = col('#dfe6ea'), bright = col('#fff6dc'), lampara = (x, y, z, w, h, round, kind, rx) => {
      rx = rx || 0; if (round) { cil(trim, w * 0.60, w * 0.54, 0.08, 10, mat(x, y, z - 0.022, Math.PI / 2 + rx), K.blk); cil(lights, w * 0.50, w * 0.50, 0.05, 10, mat(x, y, z + 0.004, Math.PI / 2 + rx), bright, { x: kind }); }
      else { trim.box(w + 0.04, h + 0.04, 0.045, x, y, z - 0.012, K.blk, rx); lights.box(w, h, 0.05, x, y, z, bright, rx, 0, 0, { x: kind }); trim.box(0.018, h, 0.054, x - Math.sign(x) * w * 0.12, y, z, K.gr, rx); }
    };
    const LP = S.lp, TL = S.tl;
    for (const s of [1, -1]) {
      const z = zAt(LP.x) - 0.004, lx = Math.min(LP.x, B.xAt(S.nose[0], LP.y) - LP.w / 2 - 0.02);
      if (S.lights === 'redondas') lampara(s * lx, LP.y, z, LP.w, LP.h, true, 1, -slope * 0.5); else if (S.lights === 'rect') lampara(s * lx, LP.y, z, LP.w, LP.h, false, 1, -slope);
      else {                                                             // faro en cuña que envuelve la esquina de la chapa
        const zf = S.nose[0] + 0.02, xi = LP.x - LP.w / 2, q = 0.26, yd = [LP.y - LP.h * 0.40, LP.y - LP.h * 0.34, LP.y - LP.h * 0.16], yt = [LP.y + LP.h * 0.26, LP.y + LP.h * 0.44, LP.y + LP.h * 0.56];
        const at = (c, y, e) => (c === 0 ? v3(s * (xi - e), y, zf + 0.012) : c === 1 ? v3(s * (B.xAt(zf, y) + 0.004), y, zf + 0.012) : v3(s * (B.xAt(zf - q, y) + 0.014), y, zf - q - e));
        const pane = (G, e, dz, c, x) => { for (let i = 0; i < 2; i++) { const a = at(i, yd[i] - e, e), b = at(i + 1, yd[i + 1] - e, e), c2 = at(i + 1, yt[i + 1] + e, e), d = at(i, yt[i] + e, e), P = s > 0 ? [a, b, c2, d] : [b, a, d, c2], nx = i ? s * dz : 0, nz = i ? 0 : dz; P.forEach(v => { v.x += nx; v.z += nz; }); G.quad(P[0], P[1], P[2], P[3], c, null, x); } };
        pane(trim, 0.026, 0.002, K.blk, 0); pane(lights, 0, 0.010, bright, 1);
      }
      const zt = S.tail[0] + (S.tail[1] < TL.y ? (S.te[0] - S.tail[0]) * sat((TL.y - S.tail[1]) / (S.te[1] - S.tail[1] || 1)) : 0) - 0.006;
      const tx = Math.min(TL.x, B.xAt(S.tail[0] + 0.02, TL.y) - TL.w / 2 - 0.03); trim.box(TL.w + 0.05, TL.h + 0.05, 0.035, s * tx, TL.y, zt + 0.004, K.blk, 0.10); lights.box(TL.w, TL.h, 0.05, s * tx, TL.y, zt, col('#e02018'), 0.10, 0, 0, { x: 2 }); lights.box(TL.w * 0.34, TL.h * 0.34, 0.056, s * (tx - TL.w * 0.30), TL.y - TL.h * 0.30, zt - 0.001, col('#fff0dc'), 0.10, 0, 0, { x: 3 });
    }
    if (S.pods) { const m = S.pods, R = 0.115, y = S.nose[1] + 0.075; for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * (m > 2 ? 0.29 : 0.42), z = L2 + (m > 2 ? 0.02 : 0.05) - Math.abs(x) * 0.05; cil(trim, R, R * 0.70, 0.13, 10, mat(x, y, z - 0.03, Math.PI / 2), K.blk); cil(lights, R * 0.84, R * 0.84, 0.03, 10, mat(x, y, z + 0.045, Math.PI / 2), col('#ffe9a8'), { x: 4 }); trim.box(0.03, 0.16, 0.03, x, y - 0.14, z - 0.05, K.gr); } trim.box(m > 2 ? 1.04 : 0.64, 0.03, 0.03, 0, y - 0.13, L2 - 0.02, K.gr); }
    if (S.bigfog) for (const s of [1, -1]) { cil(trim, 0.135, 0.12, 0.10, 10, mat(s * car.W * 0.325, 0.37, L2 - 0.03, Math.PI / 2), K.blk); cil(lights, 0.108, 0.108, 0.03, 10, mat(s * car.W * 0.325, 0.37, L2 + 0.024, Math.PI / 2), col('#ffe9a8'), { x: 4 }); }
    /* Retrovisores, escapes, faldillas, antena y tirador de remolque */
    const mz = S.cowl[0] - 0.24, mw = B.width(mz);
    for (const s of [1, -1]) { trim.box(0.10, 0.03, 0.04, s * (mw - 0.03), B.belt(mz) + 0.06, mz, K.blk); hood.box(0.10, 0.13, 0.12, s * (mw + 0.07), B.belt(mz) + 0.10, mz - 0.005, white, 0, s * -0.12, 0, NOUV); }
    for (const x of S.exh) { cil(trim, 0.052, 0.052, 0.16, 8, mat(x, B.sill + 0.055, -L2, Math.PI / 2), K.ch); cil(trim, 0.040, 0.040, 0.02, 8, mat(x, B.sill + 0.055, -L2 - 0.078, Math.PI / 2), K.dk); }
    if (S.flaps) for (const z of [car.wb / 2 - B.Ra - 0.05, -car.wb / 2 - B.Ra - 0.05]) for (const s of [1, -1]) trim.box(0.27, 0.30, 0.016, s * (W2 - 0.16), 0.22, z, col(S.flaps), 0.10);
    trim.box(0.012, 0.46, 0.012, 0.24, S.rr[1] + 0.20, S.rr[0] + 0.25, K.blk, -0.35); trim.box(0.05, 0.10, 0.08, -car.W * 0.22, 0.30, L2 + 0.03, K.red);
    /* Tomas de aire, branquias y rejillas */
    const ty = z => B.topY(z), toma = (w, h, d, z, y, a) => { const g = new T3.BoxGeometry(w, h, d), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) < 0) { P.setX(i, P.getX(i) * 0.82); if (P.getY(i) > 0) P.setY(i, -h * 0.35); } g.computeVertexNormals(); hood.add(g, mat(0, y, z, a), white, NOUV); trim.box(w * 0.86, h * 0.66, 0.02, 0, y + h * 0.02, z + d / 2 + 0.004, K.dk, a); };
    if (S.scoop) { const z = lerp(S.nose[0], S.cowl[0], 0.62); toma(0.56, 0.13, 0.46, z, ty(z) + 0.055, 0.12); }
    if (S.rscoop) toma(S.rscoop > 1 ? 0.38 : 0.32, S.rscoop > 1 ? 0.17 : 0.12, 0.44, S.rf[0] - 0.26, S.rf[1] + (S.rscoop > 1 ? 0.075 : 0.05), 0);
    if (S.vents) for (const s of [1, -1]) { const z = lerp(S.nose[0], S.cowl[0], 0.50); trim.box(0.26, 0.02, 0.24, s * 0.34, ty(z) + 0.004, z, K.dk, 0.20); for (let i = 0; i < 2; i++) trim.box(0.26, 0.03, 0.02, s * 0.34, ty(z) + 0.014, z - 0.045 + i * 0.09, K.gr, 0.2); }
    if (S.louvers) { const z0 = lerp(S.rb[0], S.te[0], 0.16), z1 = S.te[0] + 0.07; for (let i = 0; i < 4; i++) { const z = lerp(z0, z1, i / 3.4); trim.box(0.78, 0.024, 0.055, 0, ty(z) + 0.014, z, K.dk, 0.35); } }
    if (S.side) for (const s of [1, -1]) { const z = -car.wb / 2 + B.Ra + 0.14, w = B.width(z) + B.bulge(z); trim.box(0.06, 0.26, 0.12, s * (w - 0.01), 0.70, z, K.dk); hood.box(0.11, 0.30, 0.22, s * (w + 0.012), 0.70, z - 0.13, white, 0, s * 0.12, 0, NOUV); }
    /* Alerones */
    const foil = (w, c, t, y, z, a, kk) => { const g = new T3.BoxGeometry(w, t, c), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0) P.setY(i, P.getY(i) * 0.4); g.computeVertexNormals(); wing.add(g, mat(0, y, z, a), kk || white, NOUV); }, plate = (h, d, x, y, z, a, t) => { for (const s of [1, -1]) wing.box(t || 0.035, h, d, s * x, y, z, white, a || 0, 0, 0, NOUV); }, post = (h, d, x, y, z, a) => { for (const s of [1, -1]) trim.box(0.045, h, d, s * x, y, z, K.blk, a || 0); };
    if (S.wing === 'techo') { foil(1.22, 0.34, 0.05, S.rr[1] + 0.045, S.rr[0] - 0.13, 0.18); plate(0.14, 0.30, 0.61, S.rr[1] + 0.03, S.rr[0] - 0.13, 0.18); }
    if (S.wing === 'patito') { wing.box(car.W * 0.80, 0.11, 0.16, 0, S.te[1] + 0.05, S.te[0] + 0.06, white, -0.42, 0, 0, NOUV); }
    if (S.wing === 'alto') { const y = S.te[1] + 0.38, z = S.te[0] + 0.08; foil(1.56, 0.36, 0.055, y, z, 0.14); plate(0.36, 0.20, 0.54, S.te[1] + 0.18, z + 0.04, 0.18, 0.06); plate(0.18, 0.42, 0.79, y, z, 0.14); }
    if (S.wing === 'wrc') { const y = S.rr[1] + 0.17, z = S.rr[0] - 0.24, w = car.W * 0.84; foil(w, 0.34, 0.05, y, z, 0.20); foil(w * 0.98, 0.20, 0.036, y - 0.18, z - 0.05, 0.24); plate(0.40, 0.48, w / 2 + 0.01, y - 0.10, z - 0.02, 0.10); post(0.22, 0.18, 0.34, y - 0.12, z + 0.05, 0.1); }
    if (S.wing === 'grupoB') { const y = S.rr[1] + 0.16, z = S.te[0] + 0.14; foil(1.78, 0.48, 0.06, y, z, 0.22); foil(1.78, 0.26, 0.045, y + 0.17, z - 0.24, 0.46); plate(0.56, 0.66, 0.90, y - 0.06, z - 0.03, 0.06, 0.045); post(0.42, 0.20, 0.46, y - 0.22, z + 0.05, 0.2); }
    if (S.wing === 'doble') { const y = 1.52, z = S.te[0] - 0.02; foil(2.0, 0.44, 0.055, y, z, 0.18); foil(2.0, 0.26, 0.04, y + 0.15, z - 0.27, 0.50); foil(1.84, 0.22, 0.036, y - 0.38, z - 0.08, 0.34); plate(0.76, 0.74, 1.0, y - 0.15, z - 0.05, 0.05, 0.04); post(0.66, 0.20, 0.42, y - 0.34, z + 0.07, 0.24); }
    if (S.fin) { const g = new T3.BoxGeometry(0.035, 0.38, 1.2), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0 && P.getY(i) > 0) P.setY(i, -0.12); g.computeVertexNormals(); hood.add(g, mat(0, 1.15, -1.20), white, NOUV); }
    if (S.diff) { for (let i = -2; i <= 2; i++) trim.box(0.025, 0.14, 0.28, i * car.W * 0.13, B.sill + 0.005, -L2 + 0.05, K.blk, 0.25); trim.box(car.W * 0.68, 0.02, 0.36, 0, B.sill + 0.075, -L2 + 0.08, K.dk, 0.30); }
    /* Rótulo del parabrisas y placas de rally, con la textura de la decoración */
    { const k0 = 0.80, k1 = 0.985, P = (k, sd) => { const z = lerp(S.cowl[0], S.rf[0], k), y = lerp(S.cowl[1], S.rf[1], k), x = lerp(B.width(S.cowl[0]) - 0.24, S.roof - 0.13, k), bow = lerp(0.12, 0.05, k); return [v3(sd * x, y + 0.006, z + bow * 0.55 + 0.014), v3(0, y + 0.012, z + bow + 0.014)]; };
      for (const sd of [1, -1]) { const a = P(k0, sd), b = P(k1, sd), u = q => [0.75 - q * 0.25 * -1, 0], x0 = sd > 0 ? 1 : 0.5, UV = [[x0, 1], [0.75, 1], [0.75, 0.9385], [x0, 0.9385]], q = sd > 0 ? [a[1], a[0], b[0], b[1]] : [a[0], a[1], b[1], b[0]], w = sd > 0 ? [UV[1], UV[0], UV[3], UV[2]] : [UV[0], UV[1], UV[2], UV[3]]; hood.quad(q[0], q[1], q[2], q[3], white, w); } }
    trim.box(0.50, 0.13, 0.014, 0, bT, -L2 - 0.010, K.wh); trim.box(0.42, 0.10, 0.014, 0, S.intake ? 0.50 : 0.44, L2 + 0.014, K.wh);

    // Curvatura en planta de morro y cola, común a todas las piezas
    const bowF = S.box ? 0.10 : 0.20, bowR = S.box ? 0.06 : 0.12, zf0 = car.wb / 2 + B.Ra + 0.01, zr0 = -car.wb / 2 - B.Ra - 0.01;
    const warp = G => { for (let i = 0; i < G.p.length; i += 3) { const x = Math.min(1.05, Math.abs(G.p[i]) / W2), z = G.p[i + 2], q = x * x * x; if (z > zf0) G.p[i + 2] -= bowF * q * sat((z - zf0) / (L2 - zf0)); else if (z < zr0 && G !== wing) G.p[i + 2] += bowR * q * sat((zr0 - z) / (L2 + zr0)); } };
    [B.paint, B.glass, trim, lights, pf, pr, hood].forEach(warp);
    const fin = (G, x) => GX.crease(G.build(x), 2);                      // 2 grados: solo se funden las caras coplanarias
    const out = { car, S, dim: B, paint: fin(B.paint), glass: fin(B.glass), trim: fin(trim), lights: fin(lights, true), bf: fin(pf), br: fin(pr), wing: fin(wing), hood: fin(hood), bumpPaint: !!S.paintBump, wheel: wheelGeo(r, clamp(0.20 + (car.W - 1.5) * 0.14, 0.20, 0.28), S.rim), wr: r };
    cache.set(id, out); return out;
  };

  function wheelGeo(r, w, R) {
    const G = new Geo(), rubber = col('#212226'), tread = col('#17181b'), dark = col('#101114'), c = col(R.c), ri = r * 0.63, n = 14, ax = mat(0, 0, 0, 0, 0, Math.PI / 2);
    G.add(new T3.CylinderGeometry(r, r, w * 0.78, n, 1, true), ax, tread); for (const s of [1, -1]) G.add(new T3.CylinderGeometry(s > 0 ? r * 0.93 : r, s > 0 ? r : r * 0.93, w * 0.11, n, 1, true), mat(-s * w * 0.445, 0, 0, 0, 0, Math.PI / 2), rubber);
    const ring = new T3.RingGeometry(ri, r * 0.935, n, 1); for (const s of [1, -1]) G.add(ring, mat(s * w * 0.5, 0, 0, 0, s * Math.PI / 2, 0), rubber);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * U.TAU, s = i & 1 ? 1 : -1; G.add(new T3.BoxGeometry(w * 0.42, 0.028, r * 0.20), new T3.Matrix4().makeRotationX(a).multiply(mat(s * w * 0.20, r * 0.985, 0)), dark); }
    { const g = new T3.CylinderGeometry(ri, ri * 0.92, w * 0.42, n, 1, true); g.scale(-1, 1, 1); G.add(g, mat(w * 0.29, 0, 0, 0, 0, -Math.PI / 2), col('#6b6f75')); } G.add(new T3.CircleGeometry(ri, n), mat(w * 0.08, 0, 0, 0, Math.PI / 2, 0), dark); G.add(new T3.CircleGeometry(ri, n), mat(-w * 0.44, 0, 0, 0, -Math.PI / 2, 0), dark);
    G.add(new T3.RingGeometry(ri * 0.88, ri * 1.02, n, 1), mat(w * 0.505, 0, 0, 0, Math.PI / 2, 0), c);
    for (let i = 0; i < R.n; i++) { const a = i / R.n * U.TAU, g = new T3.BoxGeometry(0.045, ri * 0.92, R.w), P = g.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) > 0) { P.setZ(k, P.getZ(k) * 0.78); P.setX(k, P.getX(k) + w * 0.10); } g.computeVertexNormals(); G.add(g, new T3.Matrix4().makeRotationX(a).multiply(mat(w * 0.33, ri * 0.48, 0)), c); }
    G.add(new T3.CylinderGeometry(ri * 0.20, ri * 0.28, 0.07, 8), mat(w * 0.37, 0, 0, 0, 0, -Math.PI / 2), c); G.add(new T3.CylinderGeometry(ri * 0.10, ri * 0.10, 0.08, 6), mat(w * 0.39, 0, 0, 0, 0, -Math.PI / 2), col('#e4b04a'));
    return GX.crease(G.build(), 2);
  }

  /* ---------- Decoración: un lienzo por coche ----------
     Filas 0-288 y 288-576: costados izquierdo y derecho · 576-960: capó, techo y maletero ·
     960-1024: portón trasero (mitad izquierda) y rótulo del parabrisas (mitad derecha) */
  const luz = h => { const q = parseInt(h.slice(1), 16); return ((q >> 16) * 0.3 + ((q >> 8) & 255) * 0.59 + (q & 255) * 0.11) / 255; }, tinta = h => (luz(h) > 0.5 ? '#15161a' : '#fff6e0');
  function livery(id, paint, num, size) {
    const { car, S, dim } = RR.carGeometry(id), N = size || 1024, k = N / 1024, c = GX.canvas(N, N), g = c.getContext('2d'); g.scale(k, k);
    const L = car.L, L2 = L / 2, X = z => (L2 - z) / L * 1024, Y = y => (1.48 - y) / 1.38 * 288, A = paint.a, B = paint.b, C = paint.c, st = RR.CARS.indexOf(car) % 5, SP = GX.SPONSORS, sp = i => SP[(num + i) % SP.length];
    const T = (t, x, y, h, color, o) => GX.text(g, t, x, y, h, color, o), P = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.fill(); };
    g.fillStyle = A; g.fillRect(0, 0, 1024, 1024);
    const zf = S.cowl[0] - 0.14, zr = dim.zB - 0.02, zc = (zf + zr) / 2 - 0.02, wbR = -car.wb / 2, hi = dim.belt(0);
    const side = (y0, dir) => {
      g.save(); g.beginPath(); g.rect(0, y0, 1024, 288); g.clip(); g.translate(0, y0); if (dir < 0) { g.translate(1024, 0); g.scale(-1, 1); }
      if (st === 0) { P([[-0.10, 0], [0.62, 1.5], [-3, 1.5], [-3, 0]], B); P([[0.06, 0], [0.78, 1.5], [0.66, 1.5], [-0.06, 0]], C); P([[0.30, 0], [1.02, 1.5], [0.94, 1.5], [0.22, 0]], B); }
      if (st === 1) { P([[3, 0], [3, 0.55], [0.7, 0.50], [-0.4, 0.62], [-3, 0.98], [-3, 0]], B); P([[3, 0.55], [3, 0.61], [0.7, 0.56], [-0.4, 0.68], [-3, 1.05], [-3, 0.98], [-0.4, 0.62], [0.7, 0.50]], C); }
      if (st === 2) { for (const [q, f] of [[-0.42, B], [-0.72, C], [-1.02, B]]) P([[q, 0], [q + 0.62, 1.5], [q + 0.40, 1.5], [q - 0.22, 0]], f); P([[3, 0], [3, 0.44], [-3, 0.44], [-3, 0]], B); }
      if (st === 3) { P([[3, hi - 0.30], [3, hi - 0.14], [-3, hi - 0.08], [-3, hi - 0.24]], B); P([[3, hi - 0.37], [3, hi - 0.32], [-3, hi - 0.26], [-3, hi - 0.31]], C); P([[3, 0], [3, 0.40], [-3, 0.40], [-3, 0]], C); }
      if (st === 4) { P([[3, 1.5], [3, 0], [0.55, 0], [1.25, 1.5]], B); P([[0.55, 0], [1.25, 1.5], [1.10, 1.5], [0.40, 0]], C); P([[-0.95, 0], [-3, 0.95], [-3, 0]], B); P([[-0.80, 0], [-3, 1.04], [-3, 0.95], [-0.95, 0]], C); }
      // Juntas de puerta y tiradores
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(zf), Y(dim.belt(zf) + 0.02)); g.lineTo(X(zf + 0.02), Y(0.50)); g.lineTo(X(zf - 0.05), Y(0.28)); g.lineTo(X(zr + 0.06), Y(0.28)); g.lineTo(X(zr), Y(0.55)); g.lineTo(X(zr), Y(dim.belt(zr) + 0.02)); g.stroke(); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(X(zr + 0.24), Y(hi - 0.09), 34, 8); g.restore();
      // Dorsal y marcas, sin espejo
      g.save(); g.beginPath(); g.rect(0, y0, 1024, 288); g.clip(); const sx = z => (dir > 0 ? X(z) : 1024 - X(z)), x0 = sx(zc), yy = y0 + Y(0.60);
      g.fillStyle = '#fffaf0'; g.fillRect(x0 - 70, yy - 56, 140, 106); g.fillStyle = '#15161a'; g.fillRect(x0 - 70, yy - 56, 140, 24); T('HISPANOS', x0, yy - 43, 21, '#e9b850', { max: 124 }); T(String(num), x0, yy + 12, 84, '#15161a', { max: 124 });
      const bg = [B, B, B, A, A][st], q1 = sp(0), q2 = sp(3), yR = y0 + Y(dim.belt(wbR) - 0.095); T(q1.t, sx(wbR - 0.02), yR, 27, tinta(bg), { it: 1, max: 170 }); T(q2.t, x0, y0 + Y(0.355), 24, tinta([A, B, B, C, A][st]), { it: 1, max: 150 });
      GX.drawShield(g, sx(S.rr[0] < -1 ? S.rr[0] + 0.02 : lerp(S.rr[0], S.rb[0], 0.36)), y0 + Y(hi + (S.rr[1] - hi) * 0.42), 66, 1); g.restore();
    };
    side(0, 1); side(288, -1);
    /* Vista superior: el morro queda a la izquierda del lienzo */
    g.save(); g.beginPath(); g.rect(0, 576, 1024, 384); g.clip(); g.translate(0, 768); const R = (x0, y0, x1, y1, f) => { g.fillStyle = f; g.fillRect(Math.min(x0, x1), y0, Math.abs(x1 - x0), y1 - y0); }, Q = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.fill(); }, xc = X(S.cowl[0]), xf = X(S.rf[0]), xr = X(S.rr[0]);
    if (st === 0) { R(0, -62, 1024, 62, B); R(0, -78, 1024, -68, C); R(0, 68, 1024, 78, C); }
    if (st === 1) { Q([[0, -192], [xc, -192], [xc - 70, 0], [xc, 192], [0, 192]], B); Q([[xc, -192], [xc + 26, -192], [xc - 44, 0], [xc + 26, 192], [xc, 192], [xc - 70, 0]], C); R(xr - 30, -192, 1024, 192, B); }
    if (st === 2) { for (const o of [-70, 26]) R(0, o, 1024, o + 44, B); R(0, -8, 1024, 8, C); }
    if (st === 3) { R(0, -46, 1024, 46, B); R(0, -62, 1024, -54, C); R(0, 54, 1024, 62, C); }
    if (st === 4) { Q([[0, -192], [xc + 40, -192], [xc - 60, 192], [0, 192]], B); Q([[xc + 40, -192], [xc + 66, -192], [xc - 34, 192], [xc - 60, 192]], C); Q([[xr, -192], [1024, -192], [1024, 192], [xr - 90, 192]], B); }
    g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = 3; g.strokeRect(X(S.nose[0] - 0.04), -146, xc - X(S.nose[0] - 0.04) - 8, 292); if (S.te[0] < S.rb[0] - 0.3) g.strokeRect(X(S.rb[0] - 0.08), -140, X(S.te[0] + 0.03) - X(S.rb[0] - 0.08), 280);
    const giro = (x, y, front, f) => { g.save(); g.translate(x, y); g.rotate(front ? Math.PI / 2 : -Math.PI / 2); f(); g.restore(); };
    giro(X(lerp(S.nose[0], S.cowl[0], S.scoop || S.vents ? 0.27 : 0.45)), 0, true, () => GX.drawShield(g, 0, 0, S.scoop || S.vents ? 124 : 156, 1));                          // escudo en el capó
    { const m = lerp(xf, xr, S.rr[0] < -1 ? 0.56 : 0.60), h = Math.min(150, (xr - xf) * 0.62); g.fillStyle = '#fffaf0'; g.fillRect(m - h / 2, -86, h, 172); giro(m, 0, false, () => T(String(num), 0, 4, h * 0.98, '#15161a', { max: 156 })); }
    if (S.te[0] < S.rb[0] - 0.3) giro(X((S.rb[0] + S.te[0]) / 2 - 0.02), 0, false, () => T('HISPANOS', 0, 0, 44, tinta(st === 1 || st === 4 ? B : A), { max: 230 }));
    g.restore();
    // Portón trasero y rótulo del parabrisas
    g.fillStyle = st === 1 || st === 4 ? B : A; g.fillRect(0, 960, 512, 64); { const tx = Math.min(S.tl.x, dim.xAt(S.tail[0] + 0.02, S.tl.y) - S.tl.w / 2 - 0.03) - S.tl.w / 2 - 0.06; T('HISPANOS', 256, 988, 50, tinta(st === 1 || st === 4 ? B : A), { max: tx * 2 / car.W * 512 }); }
    g.fillStyle = '#101114'; g.fillRect(512, 960, 512, 64); g.fillStyle = '#e4b04a'; g.fillRect(512, 1019, 512, 5); T('HISPANOS', 768, 990, 58, '#e9b850', { max: 380 });
    g.fillStyle = A; g.fillRect(0, 0, 9, 9);
    return GX.tex(c, { flipY: false, anisotropy: 8 });
  }
  RR.livery = livery;

  /* ---------- Materiales con suciedad ---------- */
  const DIRT = `
    uniform float uDirt; uniform vec3 uDirtC; uniform sampler2D tN; varying vec3 vOP;`;
  function dirty(m, U0, str) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uDirt: U0.dirt, uDirtC: U0.dirtC, tN: { value: GX.noise() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DIRT).replace('#include <color_fragment>', `#include <color_fragment>
        vec2 dq = vec2(vOP.z + vOP.x * 0.8, vOP.y * 1.1 + vOP.x * 0.45); float dn = texture2D(tN, dq * 0.36).g * 0.65 + texture2D(tN, dq * 1.5).r * 0.45;
        float dk = uDirt * ${str.toFixed(2)} * (1.25 - smoothstep(0.15, 1.35, vOP.y) * 0.95 + smoothstep(0.6, -2.0, vOP.z) * 0.28);
        float dm = smoothstep(1.02 - dk, 1.34 - dk * 0.7, dn + 0.32) * smoothstep(0.0, 0.10, uDirt);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirtC * (0.75 + dn * 0.5), dm * 0.92);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.96, dm);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - dm;');
    };
    m.customProgramCacheKey = () => 'dirty' + str;
    return m;
  }

  /* ---------- Instancia de coche ---------- */
  /** Coche entero en una sola malla, solo la forma: para las sombras de otros pilotos. */
  const GHG = {};
  RR.ghostGeo = id => {
    if (GHG[id]) return GHG[id]; const g = RR.carGeometry(id), car = g.car, p = RR.makePhysics(RR.specEvento(id), {}), zc = (p.a - p.b) / 2, out = [];
    const mete = (geo, x, y, z, esp) => { if (!geo) return; const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count; for (let k = 0; k < n; k += 3) for (const e of esp ? [0, 2, 1] : [0, 1, 2]) { const i = I ? I.getX(k + e) : k + e; out.push(P.getX(i) * (esp ? -1 : 1) + x, P.getY(i) + y, P.getZ(i) + z); } };
    for (const k of ['paint', 'glass', 'trim', 'lights', 'bf', 'br', 'wing', 'hood']) mete(g[k], 0, -p.cg, zc); for (let i = 0; i < 4; i++) mete(g.wheel, (i & 1 ? -1 : 1) * (car.track / 2 + 0.03), -p.cg + g.wr, zc + (i < 2 ? car.wb / 2 : -car.wb / 2), i & 1);
    const q = GHG[id] = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(out, 3)); return q;
  };

  class CarMesh {
    /** o: {id, paint (índice), num, env, size} */
    constructor(o) {
      const g = this.g = RR.carGeometry(o.id), car = this.car = g.car; this.o = o; this.id = o.id;
      this.root = new T3.Group(); this.body = new T3.Group(); this.root.add(this.body);
      this.uni = { dirt: { value: 0 }, dirtC: { value: new T3.Color('#8a6a44') } };
      this.li = { value: new T3.Vector4(0.25, 0.25, 0, 0) };
      const env = o.env || null;
      this.tex = livery(o.id, RR.PAINTS[o.paint || 0], o.num || 1, o.size || 1024);
      const M = this.m = {};
      {
        M.paint = dirty(new T3.MeshStandardMaterial({ map: this.tex, roughness: 0.46, metalness: 0.0, envMap: env, envMapIntensity: 0.55 }), this.uni, 1);
        M.glass = dirty(new T3.MeshStandardMaterial({ color: '#0d131b', roughness: 0.16, metalness: 0.25, envMap: env, envMapIntensity: 0.85 }), this.uni, 0.72);
        M.trim = dirty(new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, envMap: env, envMapIntensity: 0.45 }), this.uni, 1.1);
        M.wheel = dirty(new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.70, metalness: 0.0, envMap: env, envMapIntensity: 0.45 }), this.uni, 1.0);
        M.lights = new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.30, metalness: 0.0, envMap: env, envMapIntensity: 0.6 });
        M.lights.onBeforeCompile = s => {
          s.uniforms.uL = this.li;
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aX; varying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = aX;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uL; varying float vX;').replace('#include <emissivemap_fragment>', `
            float lk = vX < 1.5 ? uL.x : vX < 2.5 ? uL.y : vX < 3.5 ? uL.z : vX < 4.5 ? uL.w : max(uL.x, uL.w) * 0.16;
            totalEmissiveRadiance += vColor.rgb * lk;`);
        };
        M.lights.customProgramCacheKey = () => 'luces';
      }
      const mk = (geo, m, nm) => { if (!geo) return null; const q = new T3.Mesh(geo, m); q.castShadow = true; q.receiveShadow = false; q.name = nm; this.body.add(q); return q; };
      this.parts = { paint: mk(g.paint, M.paint, 'paint'), glass: mk(g.glass, M.glass, 'glass'), trim: mk(g.trim, M.trim, 'trim'), lights: mk(g.lights, M.lights, 'lights'), bf: mk(g.bf, g.bumpPaint ? M.paint : M.trim, 'bf'), br: mk(g.br, g.bumpPaint ? M.paint : M.trim, 'br'), wing: mk(g.wing, M.paint, 'wing'), hood: mk(g.hood, M.paint, 'hood') };
      this.wheels = [];
      const tw = car.track, wb = car.wb;
      for (let i = 0; i < 4; i++) { const h = new T3.Group(), w = new T3.Mesh(g.wheel, M.wheel); w.castShadow = true; if (i & 1) w.scale.x = -1; w.rotation.order = 'YXZ'; h.add(w); h.position.set((i & 1 ? -1 : 1) * (tw / 2 + 0.02), car.r, i < 2 ? wb / 2 : -wb / 2); this.root.add(h); this.wheels.push({ h, w }); }
      this.lost = {}; this.dmg = 0; this.own = false;
    }
    /** Coloca el modelo según la física. */
    sync(v, P) {
      const p = v.p, C = this.car, zc = (p.a - p.b) / 2, r = this.g.wr, R = this.root, q = P || v;
      R.position.set(q.x, q.y, q.z); R.quaternion.set(q.qx, q.qy, q.qz, q.qw); this.body.position.set(0, -p.cg, zc);
      for (let i = 0; i < 4; i++) {
        const w = v.w && v.w[i], h = this.wheels[i], front = i < 2, sag = front ? p.sagF : p.sagR, c = w ? (h.c = h.c == null ? w.comp : h.c + (w.comp - h.c) * 0.5) : sag;
        h.h.position.set((i & 1 ? -1 : 1) * (C.track / 2 + 0.03), -p.cg + r + clamp(c, 0, p.travel * 1.08) - sag, zc + (front ? C.wb / 2 : -C.wb / 2)); if (w) { h.h.rotation.y = front ? v.steer : 0; h.w.rotation.x = w.ang; h.h.rotation.z = (i & 1 ? 1 : -1) * (c - sag) * 0.28; }
      }
    }
    /** Estado de reposo para el garaje. */
    rest() { const c = this.car; this.body.position.set(0, 0, 0); this.wheels.forEach(({ h }, i) => { h.position.set((i & 1 ? -1 : 1) * (c.track / 2 + 0.03), this.g.wr, i < 2 ? c.wb / 2 : -c.wb / 2); h.rotation.set(0, 0, 0); }); }
    setLights(head, brake, rev, fog) { this.li.value.set(head, brake, rev, fog); }
    ownGeo() { if (this.own) return; this.own = true; for (const k in this.parts) { const m = this.parts[k]; if (!m) continue; const u = m.geometry.userData; m.geometry = m.geometry.clone(); m.geometry.userData = u; m.geometry.attributes.position = m.geometry.attributes.position.clone(); m.geometry.userData = { ...u, base: m.geometry.attributes.position.array.slice() }; } }
    /** Abolla la chapa cerca de un punto local (lx, lz normalizados) con fuerza k 0-1. */
    dent(lx, lz, k, seed) {
      this.ownGeo(); const c = this.car, r = U.rng(seed || (Math.random() * 1e9) | 0);
      const px = lx * c.W * 0.52, pz = lz * c.L * 0.5, py = r.range(0.42, 0.72), R = 0.55 + k * 0.75, amt = Math.min(0.30, 0.05 + k * 0.42), nz = U.noise2((r() * 1e6) | 0);
      for (const key in this.parts) {
        const m = this.parts[key]; if (!m || this.lost[key]) continue; const P = m.geometry.attributes.position, A = P.array, B = m.geometry.userData.base; let ch = false;
        for (let i = 0; i < A.length; i += 3) {
          const dx = B[i] - px, dy = (B[i + 1] - py) * 0.75, dz = B[i + 2] - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > R) continue;
          const f = Math.pow(1 - d / R, 1.35) * amt * (0.62 + 0.75 * Math.abs(nz(B[i] * 5 + B[i + 1] * 4, B[i + 2] * 5))), jx = nz(B[i + 1] * 9, B[i + 2] * 9) * f * 0.55, jy = nz(B[i] * 9 + 4, B[i + 2] * 8) * f * 0.55;
          const ox = A[i] - B[i] - lx * f + jx, oy = A[i + 1] - B[i + 1] + jy, oz = A[i + 2] - B[i + 2] - lz * f + jx * 0.5, l = Math.hypot(ox, oy, oz), q = l > 0.34 ? 0.34 / l : 1;
          A[i] = B[i] + ox * q; A[i + 1] = B[i + 1] + oy * q; A[i + 2] = B[i + 2] + oz * q; ch = true;
        }
        if (ch) { P.needsUpdate = true; GX.renormal(m.geometry); }
      }
    }
    /** Suelta una pieza; devuelve su malla para lanzarla como resto. */
    detach(k) { const m = this.parts[k]; if (!m || this.lost[k]) return null; this.lost[k] = true; m.visible = false; const q = new T3.Mesh(m.geometry, m.material); q.castShadow = true; m.updateWorldMatrix(true, false); q.applyMatrix4(m.matrixWorld); return q; }
    repair() { for (const k in this.parts) { const m = this.parts[k]; if (!m) continue; m.visible = true; if (this.own) { const P = m.geometry.attributes.position; P.array.set(m.geometry.userData.base); P.needsUpdate = true; GX.renormal(m.geometry); } } this.lost = {}; this.uni.dirt.value = 0; }
    repaint(paint, num) { if (this.tex) this.tex.dispose(); this.tex = livery(this.id, RR.PAINTS[paint], num || this.o.num || 1, this.o.size || 1024); this.m.paint.map = this.tex; this.m.paint.needsUpdate = false; }
    setEnv(e) { for (const k of ['paint', 'glass', 'trim', 'wheel', 'lights']) if (this.m[k].isMeshStandardMaterial) { this.m[k].envMap = e; this.m[k].needsUpdate = true; } }
    dispose() { if (this.tex) this.tex.dispose(); for (const k in this.m) this.m[k].dispose(); if (this.own) for (const k in this.parts) if (this.parts[k]) this.parts[k].geometry.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }
  }
  RR.CarMesh = CarMesh;
})();
