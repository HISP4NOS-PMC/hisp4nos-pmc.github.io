/* HISPANOS RALLY — figuras de Nochevieja: el lobo, Papá Noel y los renos, con cuerpo modelado por secciones. */
(function () {
  'use strict';
  const RR = window.RR, T3 = window.THREE, GX = RR.GX, LP = RR.PROPS.LP, { col } = GX, TAU = RR.U.TAU, V = (x, y, z) => new T3.Vector3(x, y, z);
  const C = {}; for (const [k, v] of Object.entries({ lomo: '#34323a', pelo: '#66636a', claro: '#a8a29f', barriga: '#c9c3ba', oscuro: '#1f1e24', negro: '#111216', hueso: '#f4efe0', lengua: '#b8434a', oreja: '#7d5a58', ojo: '#ffcf3a', rojo: '#c9202b', rojo2: '#98131e', rojo3: '#e23640', bl: '#f7f4ec', bl2: '#dcd8d0', oro: '#e8b64c', oro2: '#b8862e', piel: '#e6ab86', piel2: '#d98a6c', nariz: '#d86a58', azul: '#2f6fb0', cuero: '#1d1a1a', guante: '#1f5a38', pe: '#7d5434', pe2: '#5a3a24', pe3: '#c9a987', cu: '#d2b684', cu2: '#a98a5a', pez: '#231a16' })) C[k] = col(v);
  const mix = (a, b, k) => a.clone().lerp(b, Math.max(0, Math.min(1, k)));

  /** Cuerpo por secciones. S: [x, y, z, ancho, alto] a lo largo de un eje; n: lados; hombro: función opcional (ángulo, sección) → factor. */
  function piel(L, S, n, color, o) {
    o = o || {}; const P = S.map(s => V(s[0], s[1], s[2])), A = [], X = V(1, 0, 0);
    P.forEach((p, i) => { const t = V(0, 0, 0).subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(), up = V(0, 0, 0).crossVectors(t, X).normalize(), r = V(0, 0, 0).crossVectors(up, t).normalize(), R = []; for (let k = 0; k < n; k++) { const a = (k + (o.gira || 0)) / n * TAU, f = o.forma ? o.forma(a, i) : 1; R.push(p.clone().addScaledVector(r, Math.cos(a) * S[i][3] * f).addScaledVector(up, Math.sin(a) * S[i][4] * f)); } A.push(R); });
    for (let i = 0; i < A.length - 1; i++) { const c = P[i].clone().add(P[i + 1]).multiplyScalar(0.5); for (let k = 0; k < n; k++) { const q = (k + 1) % n; L.tri(A[i][k], A[i][q], A[i + 1][k], color, 0, c); L.tri(A[i][q], A[i + 1][q], A[i + 1][k], color, 0, c); } }
    for (const [i, j] of [[0, 1], [A.length - 1, A.length - 2]]) for (let k = 0; k < n; k++) L.tri(P[i], A[i][k], A[i][(k + 1) % n], color, 0, P[j]);
    return L;
  }
  /** Mechón: cuña de pelo de a hacia b. */
  function mechon(L, a, b, w, color) { const d = V(0, 0, 0).subVectors(b, a), s = V(0, 0, 0).crossVectors(d, Math.abs(d.y) > Math.abs(d.x) ? V(1, 0, 0) : V(0, 1, 0)).normalize().multiplyScalar(w), u = V(0, 0, 0).crossVectors(s, d).normalize().multiplyScalar(w * 0.6), m = a.clone().add(b).multiplyScalar(0.5), q = [a.clone().add(s), a.clone().add(u), a.clone().sub(s), a.clone().sub(u)]; for (let i = 0; i < 4; i++) L.tri(q[i], q[(i + 1) % 4], b, color, 0, m); }

  /* ---------- El lobo: mira a +z, el lomo queda a la altura 0 y las patas llegan a −0,86 ---------- */
  function lobo() {
    const B = new LP(21, 0.06), H = new LP(22, 0.05), M = new LP(26, 0.04), D = new LP(23, 0.05), D2 = new LP(27, 0.05), T = new LP(28, 0.05), T2 = new LP(29, 0.05), Z = new LP(24, 0.06), E = new LP(25, 0), r = B.r;
    const manto = (x, y, z, nx, ny) => (ny > 0.55 ? mix(C.lomo, C.oscuro, z > 0.2 ? 0.5 : 0) : ny > -0.05 ? mix(C.pelo, C.lomo, ny * 1.2) : ny > -0.6 ? C.claro : C.barriga);
    piel(B, [[0, 0.09, -0.72, 0.08, 0.10], [0, 0.06, -0.62, 0.17, 0.20], [0, 0.04, -0.44, 0.205, 0.255], [0, 0.05, -0.22, 0.175, 0.205], [0, 0.02, 0.02, 0.20, 0.25], [0, 0.0, 0.24, 0.245, 0.32], [0, 0.04, 0.44, 0.255, 0.345], [0, 0.15, 0.62, 0.225, 0.30], [0, 0.29, 0.78, 0.19, 0.235], [0, 0.40, 0.92, 0.15, 0.175]], 10, manto, { gira: 0.5 });
    // Crin erizada y collar de pelo
    for (let i = 0; i < 11; i++) { const z = 0.80 - i * 0.135, y = z > 0.5 ? 0.33 + (z - 0.5) * 0.75 : 0.30 - (0.5 - z) * 0.11, k = z > 0.1 ? 1 : 0.6; for (const x of [-0.05, 0.05]) mechon(B, V(x, y - 0.05, z), V(x * 1.8, y + 0.17 * k, z - 0.20), 0.055, C.oscuro); }
    for (let i = 0; i < 16; i++) { const a = -0.35 + i / 15 * (Math.PI + 0.7) + Math.PI, x = Math.cos(a), y = Math.sin(a); mechon(B, V(x * 0.19, 0.27 + y * 0.22, 0.76), V(x * 0.33, 0.17 + y * 0.35, 0.52 + r() * 0.08), 0.075, y < -0.5 ? C.barriga : C.pelo); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mechon(B, V(s * 0.15, -0.14, 0.30 - i * 0.17), V(s * 0.12, -0.33 + i * 0.02, 0.20 - i * 0.17), 0.06, C.claro);
    // Cabeza
    const cara = (x, y, z, nx, ny) => (z > 0.30 ? (ny > 0.45 ? C.pelo : C.barriga) : ny > 0.5 ? C.lomo : ny < -0.3 || (Math.abs(x) > 0.10 && y < 0.05) ? C.barriga : C.pelo);
    piel(H, [[0, 0.0, -0.16, 0.11, 0.13], [0, 0.05, -0.04, 0.17, 0.165], [0, 0.075, 0.09, 0.178, 0.158], [0, 0.06, 0.20, 0.148, 0.128], [0, 0.035, 0.285, 0.098, 0.090], [0, 0.022, 0.42, 0.076, 0.064], [0, 0.018, 0.56, 0.062, 0.052], [0, 0.018, 0.625, 0.040, 0.036]], 10, cara, { gira: 0.5 });
    H.blob(0, 0.045, 0.635, 0.044, 0.036, 0.034, 1, 0, C.negro);
    for (const s of [-1, 1]) { const O = [V(s * 0.040, 0.20, 0.0), V(s * 0.190, 0.140, -0.02), V(s * 0.115, 0.170, -0.13)], p = V(s * 0.150, 0.365, -0.05), c = V(s * 0.12, 0.25, -0.03); H.tri(O[0], O[1], p, C.pelo, 0, c); H.tri(O[1], O[2], p, C.lomo, 0, c); H.tri(O[2], O[0], p, C.lomo, 0, c); { const q = [O[0], O[1], p].map(v => v.clone().lerp(V(s * 0.127, 0.235, -0.02), 0.32).add(V(0, 0, 0.012))); H.tri(q[0], q[1], q[2], C.oreja, 0, c); } mechon(H, V(s * 0.15, 0.03, 0.02), V(s * 0.27, -0.07, -0.13), 0.075, C.claro); mechon(H, V(s * 0.13, -0.05, 0.06), V(s * 0.20, -0.20, -0.08), 0.07, C.barriga); mechon(H, V(s * 0.155, 0.10, 0.0), V(s * 0.25, 0.05, -0.16), 0.06, C.pelo);
      H.box(0.105, 0.035, 0.07, s * 0.088, 0.148, 0.225, C.oscuro, 0.35, 0, s * 0.42); H.box(0.012, 0.03, 0.022, s * 0.026, 0.045, 0.655, C.oscuro); H.cone(0.0, 0.016, 0.075, 4, s * 0.044, -0.055, 0.555, C.hueso); for (let i = 0; i < 4; i++) H.cone(0.0, 0.011, 0.034, 4, s * (0.052 + i * 0.004), -0.050, 0.495 - i * 0.05, C.hueso);
      E.box(0.062, 0.036, 0.03, s * 0.092, 0.105, 0.248, C.ojo, 0, s * 0.45, s * 0.38); E.box(0.018, 0.034, 0.012, s * 0.090, 0.106, 0.263, C.negro, 0, s * 0.45, s * 0.38); }
    // Quijada con lengua y colmillos (gira en su bisagra)
    piel(M, [[0, 0.0, -0.02, 0.085, 0.04], [0, -0.012, 0.12, 0.070, 0.034], [0, -0.012, 0.30, 0.052, 0.028], [0, -0.006, 0.40, 0.030, 0.018]], 8, (x, y, z, nx, ny) => (ny > 0.5 ? C.lengua : C.barriga)); M.box(0.062, 0.014, 0.30, 0, 0.032, 0.20, C.lengua); for (const s of [-1, 1]) { M.cone(0.014, 0.0, 0.07, 4, s * 0.034, 0.05, 0.35, C.hueso); for (let i = 0; i < 3; i++) M.cone(0.010, 0.0, 0.03, 4, s * 0.046, 0.036, 0.28 - i * 0.05, C.hueso); }
    // Patas en dos tramos
    const pata = (x, y, z, nx, ny, nz) => (y < -0.24 ? C.claro : nz > 0.3 ? C.pelo : mix(C.pelo, C.lomo, 0.4)), pie = L => { piel(L, [[0, -0.355, -0.05, 0.045, 0.04], [0, -0.365, 0.02, 0.058, 0.045], [0, -0.375, 0.095, 0.052, 0.032]], 7, C.claro); for (const x of [-0.034, 0, 0.034]) L.cone(0.013, 0.0, 0.05, 4, x, -0.385, 0.145, C.negro, Math.PI / 2 + 0.3); };
    piel(D, [[0, 0.14, 0.0, 0.085, 0.13], [0, 0.0, 0.0, 0.092, 0.125], [0, -0.16, -0.015, 0.066, 0.078], [0, -0.35, -0.01, 0.047, 0.052]], 8, pata); piel(D2, [[0, 0.03, 0, 0.047, 0.052], [0, -0.16, 0.005, 0.036, 0.038], [0, -0.33, 0.0, 0.040, 0.042]], 7, C.claro); pie(D2);
    piel(T, [[0, 0.16, 0.0, 0.09, 0.15], [0, 0.02, 0.02, 0.108, 0.185], [0, -0.14, 0.035, 0.082, 0.125], [0, -0.34, -0.05, 0.047, 0.055]], 8, pata); mechon(T, V(0, -0.02, -0.14), V(0, -0.20, -0.20), 0.07, C.claro); piel(T2, [[0, 0.03, 0.01, 0.047, 0.052], [0, -0.10, -0.085, 0.036, 0.042], [0, -0.22, -0.055, 0.034, 0.036], [0, -0.33, -0.01, 0.038, 0.040]], 7, C.claro); pie(T2);
    piel(Z, [[0, 0, 0.04, 0.05, 0.05], [0, 0.0, -0.14, 0.085, 0.09], [0, -0.01, -0.32, 0.115, 0.12], [0, -0.01, -0.50, 0.105, 0.11], [0, 0.0, -0.64, 0.060, 0.065], [0, 0.01, -0.76, 0.012, 0.012]], 8, (x, y, z, nx, ny) => (z < -0.56 ? C.oscuro : ny > 0.4 ? C.lomo : ny < -0.4 ? C.claro : C.pelo)); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; mechon(Z, V(Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.30), V(Math.cos(a) * 0.15, Math.sin(a) * 0.15 - 0.02, -0.56), 0.055, Math.sin(a) > 0.2 ? C.lomo : C.claro); }
    return { cuerpo: B.build(), cabeza: H.build(), boca: M.build(), brazo: [D.build(), D2.build()], muslo: [T.build(), T2.build()], cola: Z.build(), ojos: E.build() };
  }

  /* ---------- Papá Noel: sentado, mira a +z; la cabeza gira en y = 1,12 ---------- */
  function papa() {
    const B = new LP(233, 0.025), H = new LP(234, 0.02), Q = new LP(235, 0.02), rj = (x, y, z, nx, ny) => (ny < -0.35 ? C.rojo2 : ny > 0.35 ? C.rojo3 : C.rojo), lana = (x, y, z, nx, ny) => (ny < -0.2 ? C.bl2 : C.bl);
    // Abrigo con barriga, ribete de lana, cinturón y botones
    piel(B, [[0, -0.02, 0.02, 0.60, 0.58], [0, 0.16, 0.05, 0.655, 0.66], [0, 0.36, 0.07, 0.665, 0.69], [0, 0.56, 0.05, 0.62, 0.62], [0, 0.76, 0.01, 0.545, 0.49], [0, 0.94, -0.02, 0.44, 0.36], [0, 1.06, -0.02, 0.27, 0.25]], 14, rj, { gira: 0.5 });
    const aro = (y, z, a, b, g, n, k) => { for (let i = 0; i < n; i++) { const t = i / n * TAU; B.blob(Math.sin(t) * a, y, z + Math.cos(t) * b, g, g * 0.95, g, 1, 0.16, i & 1 ? C.bl : C.bl2, 0, i + k); } }; aro(0.02, 0.03, 0.64, 0.63, 0.115, 18, 1); aro(1.07, 0.0, 0.29, 0.27, 0.10, 11, 40);
    piel(B, [[0, 0.33, 0.07, 0.682, 0.707], [0, 0.49, 0.06, 0.660, 0.672]], 14, C.cuero, { gira: 0.5 }); for (const [w, h, c, z] of [[0.27, 0.23, C.oro, 0.755], [0.16, 0.12, C.cuero, 0.772]]) B.box(w, h, 0.05, 0, 0.41, z, c, -0.06); B.box(0.035, 0.15, 0.05, 0.02, 0.41, 0.79, C.oro);
    for (let i = 0; i < 6; i++) B.blob(0, 0.55 + i * 0.09, 0.665 - i * 0.062 - (i > 3 ? 0.03 : 0), 0.10, 0.085, 0.075, 1, 0.14, i & 1 ? C.bl : C.bl2, 0, 60 + i); for (const y of [0.17, 0.63, 0.79]) B.blob(0.15, y, y < 0.3 ? 0.71 : 0.665 - (y - 0.55) * 0.62, 0.045, 0.045, 0.03, 1, 0, C.oro);
    // Piernas sentadas: lo demás queda dentro del trineo
    for (const s of [-1, 1]) { piel(B, [[s * 0.28, 0.06, 0.25, 0.22, 0.20], [s * 0.31, 0.06, 0.66, 0.19, 0.18], [s * 0.31, -0.06, 0.80, 0.17, 0.17]], 8, rj); }
    // Cabeza: cara, mofletes, nariz, ojos con brillo, cejas y gorro doblado
    piel(H, [[0, 0.02, 0.0, 0.20, 0.20], [0, 0.12, 0.02, 0.275, 0.265], [0, 0.26, 0.02, 0.30, 0.29], [0, 0.40, 0.01, 0.285, 0.275], [0, 0.52, 0.0, 0.23, 0.23]], 12, C.piel, { gira: 0.5 });
    for (const s of [-1, 1]) { H.blob(s * 0.165, 0.235, 0.235, 0.088, 0.072, 0.062, 1, 0, C.piel2); H.blob(s * 0.315, 0.27, 0.02, 0.045, 0.075, 0.05, 1, 0, C.piel2); H.blob(s * 0.112, 0.345, 0.262, 0.058, 0.050, 0.034, 1, 0, C.bl); H.blob(s * 0.108, 0.343, 0.292, 0.030, 0.033, 0.014, 1, 0, C.azul); H.blob(s * 0.107, 0.343, 0.304, 0.016, 0.018, 0.008, 1, 0, C.negro); H.box(0.012, 0.012, 0.008, s * 0.107 + 0.012, 0.356, 0.312, C.bl); piel(H, [[s * 0.045, 0.415, 0.295, 0.020, 0.016], [s * 0.11, 0.440, 0.290, 0.036, 0.026], [s * 0.185, 0.410, 0.235, 0.014, 0.012]], 6, C.bl); }
    H.blob(0, 0.265, 0.325, 0.066, 0.058, 0.066, 1, 0, C.nariz);
    // Pelo, patillas y barba en capas de mechones
    for (let f = 0; f < 3; f++) for (let i = 0; i < 11; i++) { const a = Math.PI * 0.44 + i / 10 * Math.PI * 1.12, R = 0.265 + f * 0.012; H.blob(Math.sin(a) * R, 0.40 - f * 0.135, Math.cos(a) * R, 0.088, 0.105, 0.088, 1, 0.16, (i + f) & 1 ? C.bl : C.bl2, 0, 140 + i + f * 11); }
    piel(Q, [[0, 0.17, 0.12, 0.285, 0.15], [0, 0.04, 0.20, 0.315, 0.175], [0, -0.12, 0.31, 0.290, 0.170], [0, -0.28, 0.43, 0.225, 0.140], [0, -0.42, 0.53, 0.135, 0.095], [0, -0.52, 0.585, 0.035, 0.03]], 12, lana, { forma: (a, i) => 1 + 0.07 * Math.cos(a * 6 + i * 1.3) });
    for (const [y, z, R, l, n] of [[0.10, 0.21, 0.27, 0.20, 9], [-0.03, 0.315, 0.255, 0.22, 8], [-0.17, 0.43, 0.20, 0.23, 6]]) for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, a = t * 1.35, x = Math.sin(a) * R; mechon(Q, V(x, y, z + Math.cos(a) * 0.10), V(x * 0.80, y - l, z + 0.13 + Math.cos(a) * 0.10), 0.060, (i + n) & 1 ? C.bl : C.bl2); }
    for (const s of [-1, 1]) piel(H, [[s * 0.015, 0.205, 0.330, 0.045, 0.040], [s * 0.10, 0.190, 0.330, 0.058, 0.046], [s * 0.20, 0.175, 0.265, 0.042, 0.034], [s * 0.285, 0.215, 0.185, 0.010, 0.010]], 7, lana);
    H.blob(0, 0.128, 0.292, 0.062, 0.036, 0.03, 1, 0, col('#5a1f22')); const gb = 15; for (let i = 0; i < gb; i++) { const t = i / gb * TAU; H.blob(Math.sin(t) * 0.30, 0.50, Math.cos(t) * 0.295, 0.092, 0.080, 0.092, 1, 0.16, i & 1 ? C.bl : C.bl2, 0, 80 + i); }
    piel(H, [[0, 0.50, 0.0, 0.30, 0.29], [0.02, 0.66, -0.02, 0.265, 0.255], [0.07, 0.82, -0.05, 0.20, 0.19], [0.16, 0.93, -0.08, 0.135, 0.13]], 11, rj); piel(H, [[0.13, 0.925, -0.075, 0.13, 0.12], [0.25, 0.935, -0.10, 0.105, 0.095], [0.35, 0.84, -0.11, 0.075, 0.07], [0.40, 0.70, -0.11, 0.045, 0.045]], 9, rj); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; H.blob(0.415 + Math.cos(a) * 0.045, 0.63 + Math.sin(a) * 0.045, -0.11, 0.075, 0.075, 0.075, 1, 0.18, i & 1 ? C.bl : C.bl2, 0, 100 + i); }
    // Brazos: hombro y antebrazo con manopla
    const A = new LP(238, 0.02), F = new LP(239, 0.02); A.blob(0, 0, 0, 0.185, 0.185, 0.18, 1, 0, C.rojo3); piel(A, [[0, 0.02, 0, 0.175, 0.17], [0, -0.20, 0, 0.160, 0.16], [0, -0.40, 0, 0.140, 0.14]], 9, rj); A.blob(0, -0.41, 0, 0.142, 0.13, 0.142, 1, 0, C.rojo);
    piel(F, [[0, 0.02, 0, 0.138, 0.138], [0, -0.20, 0, 0.150, 0.15], [0, -0.30, 0, 0.160, 0.16]], 9, rj); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; F.blob(Math.sin(t) * 0.125, -0.33, Math.cos(t) * 0.125, 0.082, 0.075, 0.082, 1, 0.16, i & 1 ? C.bl : C.bl2, 0, 120 + i); } piel(F, [[0, -0.36, 0, 0.105, 0.095], [0, -0.48, 0.01, 0.135, 0.095], [0, -0.60, 0.015, 0.120, 0.080], [0, -0.68, 0.015, 0.060, 0.045]], 9, C.guante); piel(F, [[0, -0.45, 0.06, 0.05, 0.05], [0, -0.52, 0.155, 0.050, 0.05], [0, -0.60, 0.185, 0.026, 0.026]], 7, C.guante);
    return { cuerpo: B.build(), cabeza: H.build(), barba: Q.build(), brazo: A.build(), antebrazo: F.build() };
  }

  /* ---------- Reno: mira a +z, cruz en y = 0,2; las patas cuelgan de y = −0,20 y llegan a −1,1 ---------- */
  function reno() {
    const B = new LP(241, 0.045), A = new LP(242, 0.045), A2 = new LP(243, 0.045), pe = (x, y, z, nx, ny) => (ny < -0.5 ? C.pe3 : ny > 0.5 ? C.pe2 : C.pe);
    piel(B, [[0, 0.12, -0.70, 0.10, 0.12], [0, 0.07, -0.58, 0.21, 0.24], [0, 0.03, -0.35, 0.245, 0.285], [0, -0.01, -0.05, 0.235, 0.27], [0, 0.0, 0.25, 0.25, 0.31], [0, 0.06, 0.48, 0.225, 0.30], [0, 0.22, 0.66, 0.175, 0.235], [0, 0.46, 0.80, 0.135, 0.175], [0, 0.68, 0.88, 0.120, 0.145]], 10, pe, { gira: 0.5 });
    piel(B, [[0, 0.80, 0.72, 0.10, 0.11], [0, 0.83, 0.84, 0.145, 0.145], [0, 0.80, 0.98, 0.128, 0.128], [0, 0.745, 1.12, 0.095, 0.098], [0, 0.70, 1.26, 0.088, 0.085], [0, 0.69, 1.33, 0.055, 0.052]], 9, (x, y, z, nx, ny) => (z > 1.18 ? C.pe3 : ny > 0.5 ? C.pe2 : C.pe), { gira: 0.5 }); B.blob(0, 0.725, 1.335, 0.062, 0.05, 0.04, 1, 0, C.pez);
    for (let i = 0; i < 9; i++) { const t = i / 8 * 2 - 1; mechon(B, V(t * 0.15, 0.30 - Math.abs(t) * 0.02, 0.80 - Math.abs(t) * 0.1), V(t * 0.13, -0.06, 0.74 - Math.abs(t) * 0.12), 0.075, i & 1 ? C.pe3 : C.bl2); } mechon(B, V(0, 0.18, -0.68), V(0, 0.30, -0.86), 0.09, C.bl);
    for (const s of [-1, 1]) {
      B.blob(s * 0.118, 0.855, 0.94, 0.032, 0.036, 0.034, 1, 0, C.negro); B.box(0.012, 0.012, 0.012, s * 0.145, 0.872, 0.955, C.bl); piel(B, [[s * 0.12, 0.90, 0.78, 0.030, 0.045], [s * 0.24, 0.935, 0.75, 0.024, 0.066], [s * 0.35, 0.93, 0.72, 0.008, 0.012]], 6, C.pe);
      const cu = (p, r) => { for (let i = 0; i < p.length - 1; i++) { const a = V(...p[i]), b = V(...p[i + 1]), d = b.clone().sub(a), g = new T3.CylinderGeometry(r * (1 - (i + 1) / p.length * 0.75), r * (1 - i / p.length * 0.75), d.length() * 1.06, 6), m = new T3.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T3.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)); B.add(g, m, i ? C.cu : C.cu2); } }, X = (x, y, z) => [s * x, y, z];
      cu([X(0.07, 0.94, 0.80), X(0.18, 1.14, 0.66), X(0.36, 1.36, 0.60), X(0.46, 1.62, 0.70), X(0.44, 1.86, 0.88)], 0.040); cu([X(0.13, 1.05, 0.72), X(0.16, 1.16, 0.90), X(0.13, 1.30, 1.04)], 0.028); cu([X(0.36, 1.36, 0.60), X(0.52, 1.46, 0.46), X(0.58, 1.64, 0.40)], 0.026); cu([X(0.44, 1.56, 0.67), X(0.60, 1.68, 0.70), X(0.64, 1.84, 0.80)], 0.024); cu([X(0.46, 1.70, 0.76), X(0.36, 1.86, 0.70)], 0.020);
    }
    piel(B, [[0, 0.02, 0.24, 0.275, 0.335], [0, 0.04, 0.38, 0.262, 0.33]], 10, C.rojo, { gira: 0.5 }); for (const z of [0.23, 0.39]) piel(B, [[0, 0.02 + (z - 0.24) * 0.14, z - 0.015, 0.282, 0.342], [0, 0.02 + (z - 0.24) * 0.14, z + 0.015, 0.280, 0.342]], 10, C.oro, { gira: 0.5 }); for (let i = 0; i < 7; i++) { const a = Math.PI * (1.12 + i / 6 * 0.76); B.blob(Math.cos(a) * 0.29, 0.03 + Math.sin(a) * 0.35, 0.31, 0.055, 0.055, 0.055, 1, 0, C.oro); }
    piel(A, [[0, 0.10, 0, 0.10, 0.15], [0, -0.06, 0.0, 0.088, 0.115], [0, -0.26, -0.01, 0.056, 0.064], [0, -0.44, 0, 0.046, 0.05]], 8, (x, y) => (y < -0.3 ? C.pe2 : C.pe)); piel(A2, [[0, 0.02, 0, 0.046, 0.05], [0, -0.20, -0.01, 0.034, 0.036], [0, -0.38, 0.0, 0.040, 0.042]], 7, C.pe2); piel(A2, [[0, -0.38, 0.0, 0.048, 0.05], [0, -0.47, 0.03, 0.064, 0.072]], 7, C.pez);
    return { cuerpo: B.build(), pata: [A.build(), A2.build()] };
  }
  RR.FIGURAS = { lobo, papa, reno, piel, mechon };
})();
