/* HISPANOS RALLY — pilotos controlados por el ordenador.
   Siguen la trazada ideal con la misma física que el jugador: calculan la velocidad
   de paso por curva, frenan con antelación, adelantan y cometen errores. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM;      // cuentas idénticas en todos los navegadores
  const { clamp, lerp, smooth, sat } = U;

  RR.AI_KD = 0.10; RR.AI_LA = 0.62;
  class Driver {
    /** pace: 0,8 (tranquilo) a 1,02 (al límite). */
    constructor(car, track, pace, opt) {
      this.car = car; this.T = track; this.pace = pace;
      this.o = Object.assign({ seed: 1, aggr: 0.5, mistakes: 1 }, opt);
      this.r = U.rng(this.o.seed); this.lane = this.r.range(-0.55, 0.55); this.off = 0; this.t = 0; this.err = 0; this.errT = this.r.range(8, 25); this.react = this.r.range(0.08, 0.35);
      this.stuck = 0; this.revT = 0; this.vt = 20; this.q = {}; this.rubber = 1; this.i = 0; this.wantReset = false; this.k = 0;
    }
    update(dt, cars) {
      const c = this.car, T = this.T, p = c.p, n = T.n, DS = T.DS, inp = c.input, r = this.r;
      this.t += dt;
      const o = T.locate(c.x, c.z, c.hint, this.q), i0 = o.near; this.i = i0;
      const v = Math.max(0, c.vf), S = RR.SURF[T.surf[i0]];

      /* Velocidad objetivo con previsión de frenada */
      const pace = this.pace * this.rubber * (this.err > 0 ? 1.09 : 1);
      const horizon = clamp(v * v / 15 + 30, 36, 190), m = Math.ceil(horizon / DS);
      let vt = 99;
      for (let q = 0; q < m; q += 2) {
        let j = i0 + q; if (j >= n) { if (T.closed) j -= n; else break; }
        const F = RR.SURF[T.surf[j]], gp = F.loose ? p.gripL : p.gripT, wet = T.def.wet && !F.loose ? 0.84 : 1;
        const k = Math.max(Math.abs(T.lineK[j]), Math.abs(T.k[j]) * 0.80, 1e-4);
        let vc = Math.min(Math.sqrt(F.lat * gp * wet * 0.90 / k), 0.86 / k);
        // Saltos: levanta si el aterrizaje cae en curva
        if (T.crest[j] < -0.012) { const kc = Math.max(Math.abs(T.k[Math.min(n - 1, T.wrap(j + 14))]), Math.abs(T.k[T.wrap(j + 26)])); const lim = Math.sqrt(RR.G / -T.crest[j]) * lerp(2.6, 1.3, sat(kc * 60)); vc = Math.min(vc, Math.max(18, lim)); }
        vc *= pace;
        const ab = (F.brk * wet * p.brkK + 2.4) * 0.84 * pace, d = Math.max(0, q * DS - v * 0.10);
        vt = Math.min(vt, Math.sqrt(vc * vc + 2 * ab * d));
      }
      this.vt = vt;

      /* Errores ocasionales: frena tarde o se abre */
      if (this.o.mistakes) { if (this.err > 0) this.err -= dt; else if ((this.errT -= dt) < 0) { this.err = r.range(0.7, 1.5) * this.o.mistakes; this.errT = r.range(14, 40) / this.o.mistakes; } }

      /* Tráfico: busca hueco para adelantar */
      let want = this.lane, slow = 99;
      const w = T.hw[i0] - 1.15, line0 = T.line[i0];
      if (cars) for (const b of cars) {
        if (b === c) continue; const dx = b.x - c.x, dz = b.z - c.z, fx = c.R[2], fz = c.R[8], ah = dx * fx + dz * fz, si = dx * fz - dz * fx;
        if (ah > -3.5 && ah < 8 + v * 0.55 && Math.abs(si) < 2.6 && Math.abs(b.y - c.y) < 3) {
          const od = T.locate(b.x, b.z, i0, {}).d, dv = v - b.vf;
          if (ah > 2 && dv > -1) {
            const L = w - od, Rr = od + w, side = Math.abs(L - Rr) < 1.2 ? (this.pass || (si > 0 ? -1 : 1)) : L > Rr ? 1 : -1; this.pass = side;
            want = clamp(od + side * 2.3, -w, w) - line0;
            if (ah < 7 + Math.max(0, dv) * 0.8 && Math.abs(si) < 1.75) slow = Math.min(slow, b.vf + (ah - 5.0) * 1.1);
          } else if (Math.abs(ah) <= 4) want += -Math.sign(si || 1) * 0.9;
        }
      }
      this.off += clamp(want - this.off, -2.6 * dt, 2.6 * dt);

      /* Dirección: persecución de un punto adelantado sobre la trazada */
      const Ld = clamp(4.5 + v * (S.loose ? RR.AI_LA : 0.56), 7, 36), j = Math.round(Ld / DS);
      let q = i0 + j; if (q >= n) q = T.closed ? q - n : n - 1;
      let dl = clamp(T.line[q] + this.off, -(T.hw[q] - 1.1), T.hw[q] - 1.1);
      for (const ob of T.obst) { const e = (ob.i - i0) * DS; if (e > -4 && e < Ld + 12) dl = ob.b > 0 ? Math.min(dl, ob.b - 1.35) : Math.max(dl, ob.b + 1.35); }
      let tx = T.x[q] + T.tz[q] * dl, tz = T.z[q] - T.tx[q] * dl; if (!T.closed && i0 + j >= n) { tx += T.tx[n - 1] * 20; tz += T.tz[n - 1] * 20; }
      const ex = tx - c.x, ez = tz - c.z, L = Math.hypot(ex, ez) || 1;
      const hd = Math.atan2(c.R[2], c.R[8]), vd = v > 5 ? Math.atan2(c.vx, c.vz) : hd, dir = Math.atan2(ex, ez);
      const al = U.angle(dir - vd), kap = 2 * Math.sin(clamp(al, -1.4, 1.4)) / L, ry = kap * Math.max(v, 4), ym = RR.yawMax(Math.max(v, 1)) * p.turn;
      let st = ry / Math.max(ym, 0.05) * 1.06;
      if (v > 6) st += clamp((ry - c.wy) * RR.AI_KD, -0.5, 0.5);      // amortigua los coletazos
      if (v < 6) st = clamp(U.angle(dir - hd) * 2.2, -1, 1);
      // Contravolante si se cruza de más
      if (Math.abs(c.beta) > 0.42 && v > 6) st += c.beta * 1.0 * sat((Math.abs(c.beta) - 0.42) * 3);
      this.raw = clamp(st, -1, 1); inp.steer += clamp(this.raw - inp.steer, -9 * dt, 9 * dt);

      /* Gas y freno */
      const goal = Math.min(vt, Math.max(slow, 4)), e = goal - v;
      let th = clamp(0.35 + e * 0.45, 0, 1), br = e < -1.0 ? clamp(-e * 0.22, 0, 1) : 0; if (br > 0) th = 0;
      const drift = Math.abs(c.beta); if (drift > 0.34 && v > 7) th *= 1 - 0.6 * sat((drift - 0.34) * 2.4);
            th = Math.min(th, this.o.full ? 1 : clamp(0.62 + (this.pace * this.rubber - 0.70) * 1.55, 0.62, 1));   // los menos rápidos tampoco apuran el gas
      inp.thr += clamp(th - inp.thr, -10 * dt, 6 * dt); inp.brk += clamp(br - inp.brk, -12 * dt, 9 * dt);
      // Horquillas: toque de freno de mano para rotar
      const kn = Math.abs(T.k[T.wrap(i0 + 4)]);
      inp.hb = kn > 1 / 17 && v > 11 && v < 21 && Math.abs(al) > 0.42 && drift < 0.36 && this.pace > 0.84 ? 0.8 : 0;

      /* Atascos: marcha atrás y, si no basta, recolocación */
      if (!c.hold) {
        if (Math.abs(c.vf) < 1.6 && this.revT <= 0) this.stuck += dt; else if (Math.abs(c.vf) > 3) this.stuck = Math.max(0, this.stuck - dt * 2);
        if (this.revT > 0) { this.revT -= dt; inp.thr = 0; inp.brk = 1; inp.steer = -clamp(U.angle(dir - hd) * 2, -1, 1); inp.hb = 0; if (this.revT <= 0) { this.stuck = 0; this.k++; } }
        else if (this.stuck > 1.5) this.revT = 1.3;
        if (this.k >= 2 || c.flip > 1.2 || Math.abs(o.d) > T.hw[i0] + 14) { this.wantReset = true; this.k = 0; this.stuck = 0; this.revT = 0; }
      }
    }
  }
  RR.Driver = Driver;

  /** Tiempo de referencia de una etapa para un coche: vuelta simulada punto a punto. */
  RR.parTime = function (T, phys, pace, prof) {
    const n = T.n, DS = T.DS, laps = T.laps, v = new Float32Array(n), p = phys;
    const Q = (i, k) => { const S = RR.SURF[T.surf[i]]; return S[k] * (S.loose ? p.gripL : p.gripT) * (T.def.wet && !S.loose ? 0.84 : 1); };
    for (let i = 0; i < n; i++) { const k = Math.max(Math.abs(T.lineK[i]), Math.abs(T.k[i]) * 0.8, 1e-4); v[i] = Math.min(p.vmax, Math.sqrt(Q(i, 'lat') * 0.90 / k), 0.86 / k) * pace; if (T.crest[i] < -0.012) v[i] = Math.min(v[i], Math.max(18, Math.sqrt(RR.G / -T.crest[i]) * 2.6) * pace); }
    for (let r = 0; r < 2; r++) for (let i = n - 2 + (T.closed ? 1 : 0); i >= 0; i--) { const j = T.wrap(i + 1); v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * (RR.SURF[T.surf[i]].brk * p.brkK + 2.4) * 0.82 * pace * DS)); }
    let t = 0; const i0 = Math.round(T.startS / DS); let u = 0; const tot = T.closed ? n * laps : Math.round((T.finishS - T.startS) / DS);
    for (let q = 0; q < tot; q++) {
      const i = T.wrap(i0 + q), S = RR.SURF[T.surf[i]];
      const a = Math.min(p.a0, S.acc * p.trk, p.pw / Math.max(u, 5)) - p.cd * u * u - S.drag * Math.pow(u, 1.65) - (T.y[T.wrap(i + 1)] - T.y[i]) / DS * RR.G;
      const u2 = Math.min(Math.sqrt(Math.max(4, u * u + 2 * a * DS)), v[i]); t += DS / Math.max(1, (u + u2) / 2); u = u2; if (prof) prof.push(t);
    }
    return t;
  };

  /** Velocidad que pide el trazado en cada muestra: curva (paso) y v (con la frenada ya descontada). */
  RR.perfil = function (T, p, pace) {
    const n = T.n, paso = new Float32Array(n), v = new Float32Array(n);
    for (let i = 0; i < n; i++) { const S = RR.SURF[T.surf[i]], k = Math.max(Math.abs(T.lineK[i]), Math.abs(T.k[i]) * 0.8, 1e-4); v[i] = paso[i] = Math.min(p.vmax, Math.sqrt(S.lat * (S.loose ? p.gripL : p.gripT) * 0.90 / k), 0.86 / k) * pace; }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * (RR.SURF[T.surf[i]].brk * p.brkK + 2.4) * 0.80 * T.DS)); return { paso, v };
  };

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
