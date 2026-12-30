/* HISPANOS RALLY — física de los vehículos.
   Sólido rígido con cuatro ruedas suspendidas (baches, saltos, cabeceo y balanceo) y un modelo
   arcade en el plano del suelo: el volante manda sobre el giro, el agarre de cada firme redirige
   la velocidad hacia el morro y lo que falta es derrape. Colisiones y daños.
   Paso fijo de 1/240 s. Sin dependencias gráficas. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM;      // cuentas idénticas en todos los navegadores
  const { clamp, lerp, smooth, sat } = U;
  const G = 15;                   // más que la real: saltos con peso, sin flotar
  RR.G = G; RR.DT = 1 / 240;

  /** Convierte la ficha de un coche y sus mejoras en parámetros físicos. */
  RR.makePhysics = function (car, up) {
    up = up || {};
    const mo = up.motor || 0, ne = up.neumaticos || 0, su = up.suspension || 0, fr = up.frenos || 0;
    const p = { car, id: car.id };
    p.cv = car.cv * (1 + 0.055 * mo);
    p.m = car.mass * (1 - 0.006 * mo);
    p.vmax = car.vmax / 3.6 * (1 + 0.013 * mo);
    p.gripL = car.gripL * (1 + 0.020 * ne); p.gripT = car.gripT * (1 + 0.020 * ne);
    p.brkK = car.brk * (1 + 0.050 * fr);
    p.stab = clamp(car.stab + 0.035 * su, 0, 1);
    // Empuje arcade: tirón máximo (m/s²) y potencia por kilo (W/kg), a partir de la relación peso/potencia
    const rp = sat((p.cv / p.m - 0.20) / 0.68);
    p.a0 = lerp(11.6, 15.4, Math.pow(rp, 0.8)); p.pw = lerp(214, 440, Math.pow(rp, 0.75)); p.cd = p.pw / Math.pow(p.vmax, 3);
    p.trk = car.drive === 'AWD' ? 1 : car.drive === 'RWD' ? 0.93 : 0.90;                   // cuánto empuje llega al suelo
    p.turn = 1 + (0.62 - car.stab) * 0.14;                                                 // los coches nerviosos giran antes
    p.L = car.L; p.W = car.W; p.H = car.H; p.wb = car.wb; p.tw = car.track; p.r = car.r;
    p.a = car.wb * (1 - car.wf); p.b = car.wb * car.wf;         // ejes respecto al centro de masas
    p.cg = 0.30 + car.H * 0.13;                                   // altura del centro de masas en reposo
    p.Ix = p.m * (p.L * p.L + p.H * p.H) / 12 * 0.95;             // cabeceo
    p.Iy = p.m * (p.L * p.L + p.W * p.W) / 12 * 0.92;             // guiñada
    p.Iz = p.m * (p.W * p.W + p.H * p.H) / 12 * 1.35;             // balanceo
    // Suspensión
    const f = 1.72 + 0.045 * su, wd = U.TAU * f;
    p.travel = 0.25 + 0.012 * su;
    p.mF = p.m * car.wf / 2; p.mR = p.m * (1 - car.wf) / 2;
    p.kF = p.mF * wd * wd; p.kR = p.mR * wd * wd * 1.06;
    p.sagF = p.mF * G / p.kF; p.sagR = p.mR * G / p.kR;
    const zc = 0.36 + 0.028 * su, zr = 0.56 + 0.03 * su;
    p.cFc = 2 * zc * p.mF * wd; p.cFr = 2 * zr * p.mF * wd; p.cRc = 2 * zc * p.mR * wd; p.cRr = 2 * zr * p.mR * wd;
    p.arbF = p.kF * 0.42; p.arbR = p.kR * (car.drive === 'FWD' ? 0.62 : 0.34);
    p.rollK = 0.36 - 0.022 * su;                                   // brazo efectivo de balanceo
    // Transmisión
    p.red = car.red; p.idle = car.cls === 'potencia' ? 1300 : 950; p.curve = car.curve;
    p.wRed = p.red / 60 * U.TAU;
    const N = car.gears, v1 = lerp(14.2, 17.5, sat((car.vmax - 155) / 60)), vN = p.vmax * 1.05;
    p.gr = [0]; for (let i = 0; i < N; i++) { const v = v1 * Math.pow(vN / v1, Math.pow(i / (N - 1), 0.86)); p.gr.push(p.wRed / (v / p.r)); }
    p.N = N; p.drive = car.drive; p.turbo = car.curve !== 'atmo';
    p.steerMax = 0.62;
    return p;
  };

  /** Prestaciones para las fichas, obtenidas integrando el propio modelo en recta. */
  const statCache = new Map();
  RR.carStats = function (car, up) {
    const key = car.id + JSON.stringify(up || {}); if (statCache.has(key)) return statCache.get(key);
    const p = RR.makePhysics(car, up), A = RR.SURF[0], tr = A.acc * p.trk * p.gripT;
    let v = 0, t = 0, t100 = 0, g = 1, sh = 0;
    while (t < 60) {
      if (g < p.N && v / p.r * p.gr[g] > p.wRed * 0.955) { g++; sh = 0.07; }
      const a = Math.min(p.a0, tr, p.pw / Math.max(v, 3)) * (sh > 0 ? 0.45 : 1) - p.cd * v * v; sh -= 0.01;
      v += a * 0.01; t += 0.01; if (!t100 && v >= 100 / 3.6) t100 = t; if (t > 12 && a < 0.03) break;
    }
    const brake = (100 / 3.6) * (100 / 3.6) / (2 * (A.brk * p.brkK + 2.6));
    const o = { vmax: v * 3.6, t100, brake, grip: (p.gripL + p.gripT) / 2, stab: p.stab, mass: p.m, cv: p.cv };
    const n = (x, a, b) => clamp((x - a) / (b - a), 0.05, 1);
    o.bars = { vmax: n(o.vmax, 138, 232), t100: n(-o.t100, -3.5, -1.8), brake: n(-o.brake, -36, -21), grip: n(o.grip, 0.84, 1.34), stab: n(o.stab, 0.2, 1), mass: n(-o.mass, -1400, -650) };
    o.pi = Math.round(100 * (0.20 * o.bars.vmax + 0.32 * o.bars.t100 + 0.12 * o.bars.brake + 0.36 * o.bars.grip));
    statCache.set(key, o); return o;
  };

  /* ---------- Vehículo ---------- */
  /** Velocidad de giro (rad/s) que da el volante a tope según la rapidez. */
  RR.yawMax = (v, hb) => hb ? Math.min(v / 3.6, 2.28) : Math.min(v / 6.0, lerp(1.18, 0.80, smooth(18, 52, v)));

  class Vehicle {
    constructor(phys, track, opt) {
      this.p = phys; this.track = track; this.opt = Object.assign({ abs: true, tcs: 0.5, esp: 0.5, damage: 1 }, opt);
      this.x = this.y = this.z = 0; this.qx = this.qy = this.qz = 0; this.qw = 1;
      this.vx = this.vy = this.vz = 0; this.wx = this.wy = this.wz = 0;
      this.R = new Float64Array(9);
      this.w = []; for (let i = 0; i < 4; i++) this.w.push({ om: 0, ang: 0, comp: 0, st: 0, N: 0, on: false, slip: 0, sv: 0, lat: 0, lon: 0, surf: 0, hint: 0, d: 0, s: 0, water: 0, gx: 0, gy: 0, gz: 0, lock: false, spin: 0 });
      this.input = { steer: 0, thr: 0, brk: 0, hb: 0 };
      this.steer = 0; this.gear = 1; this.rpm = phys.idle; this.shiftT = 0; this.boost = 0; this.clutch = 1; this.rev = false;
      this.air = 0; this.hint = 0; this.speed = 0; this.vf = 0; this.vl = 0; this.beta = 0;
      this.dmg = { f: 0, r: 0, l: 0, d: 0 }; this.dmgTotal = 0; this.engineHealth = 1;
      this.ev = []; this.grounded = 4; this.hold = false; this.launch = 0; this.flip = 0; this.o = {}; this.g = {}; this.wet = 0; this.manual = false; this.limiter = 0;
      this.colCd = 0; this.thrEff = 0; this.scr = 0; this.sleep = 0;
      this.rotm();
    }
    rotm() {
      const { qx: x, qy: y, qz: z, qw: w, R } = this;
      R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
      R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
      R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
    }
    /** Coloca el coche en (s, d) mirando hacia la meta. */
    place(s, d, v) {
      const T = this.track, q = T.point(s, d); this.hint = q.i;
      const sl = Math.atan(q.sl || 0), h = q.psi, a = Math.sin(h / 2), b = Math.cos(h / 2), c = Math.sin(-sl / 2), e = Math.cos(-sl / 2);
      // q = Ry(h) · Rx(-pendiente)
      this.qx = b * c; this.qy = a * e; this.qz = -a * c; this.qw = b * e;
      this.x = q.x; this.z = q.z; this.y = q.y + this.p.cg + 0.02;
      this.vx = Math.sin(h) * v; this.vz = Math.cos(h) * v; this.vy = v * (q.sl || 0); this.wx = this.wy = this.wz = 0;
      for (const w of this.w) { w.om = v / this.p.r; w.hint = q.i; w.comp = this.p.sagF; }
      this.gear = 1; this.air = 0; this.flip = 0; this.steer = 0; this.shiftT = 0; this.rotm(); this.speed = Math.abs(v); this.vf = v; this.vl = 0; this.beta = 0;
    }
    pointVel(rx, ry, rz, o) { o.x = this.vx + this.wy * rz - this.wz * ry; o.y = this.vy + this.wz * rx - this.wx * rz; o.z = this.vz + this.wx * ry - this.wy * rx; return o; }
    /** Impulso J en el brazo r (mundo). */
    impulse(rx, ry, rz, jx, jy, jz) {
      const p = this.p, R = this.R, im = 1 / p.m;
      this.vx += jx * im; this.vy += jy * im; this.vz += jz * im;
      const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx;
      const a = (R[0] * tx + R[3] * ty + R[6] * tz) / p.Ix, b = (R[1] * tx + R[4] * ty + R[7] * tz) / p.Iy, c = (R[2] * tx + R[5] * ty + R[8] * tz) / p.Iz;
      this.wx += R[0] * a + R[1] * b + R[2] * c; this.wy += R[3] * a + R[4] * b + R[5] * c; this.wz += R[6] * a + R[7] * b + R[8] * c;
    }
    invMassAt(rx, ry, rz, nx, ny, nz) {
      const p = this.p, R = this.R, tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx;
      const a = R[0] * tx + R[3] * ty + R[6] * tz, b = R[1] * tx + R[4] * ty + R[7] * tz, c = R[2] * tx + R[5] * ty + R[8] * tz;
      return 1 / p.m + a * a / p.Ix + b * b / p.Iy + c * c / p.Iz;
    }

    step(dt) {
      const p = this.p, T = this.track, R = this.R, inp = this.input, opt = this.opt;
      const Xx = R[0], Xy = R[3], Xz = R[6], Yx = R[1], Yy = R[4], Yz = R[7], Zx = R[2], Zy = R[5], Zz = R[8];
      const vf = this.vf = this.vx * Zx + this.vy * Zy + this.vz * Zz, vl = this.vl = this.vx * Xx + this.vy * Xy + this.vz * Xz;
      const speed = this.speed = Math.hypot(this.vx, this.vy, this.vz), av = Math.abs(vf);
      this.beta = speed > 2 ? Math.atan2(vl, Math.max(av, 0.5)) : 0;

      /* --- Mandos --- */
      let thr = inp.thr, brk = inp.brk, hb = inp.hb;
      if (this.hold) { brk = 1; hb = 1; }
      else if (brk > 0.1 && thr < 0.1 && vf < 0.6 && this.grounded > 1) this.rev = true;
      else if (thr > 0.1 || vf > 1.5) this.rev = false;
      if (this.rev) { const q = brk; brk = thr; thr = vf < -11 ? 0 : q * 0.75; }
      const eh = opt.damage > 1 ? 0.74 + 0.26 * this.engineHealth : 1;

      /* --- Suspensión --- */
      let Fx = 0, Fy = -p.m * G, Fz = 0, Mx = 0, My = 0, Mz = 0, on = 0, wetMax = 0;
      const W = this.w, g = this.g, vp = this.o;
      for (let i = 0; i < 4; i++) {
        const w = W[i], front = i < 2, lx = (i & 1 ? -1 : 1) * p.tw * 0.5, lz = front ? p.a : -p.b;
        const sag = front ? p.sagF : p.sagR, top = p.travel - sag;       // el punto de anclaje queda "travel" sobre la extensión total
        const ly = -p.cg + p.r + top + 0;                                   // centro de rueda totalmente comprimida
        const rx = Xx * lx + Yx * ly + Zx * lz, ry = Xy * lx + Yy * ly + Zy * lz, rz = Xz * lx + Yz * ly + Zz * lz;
        const px = this.x + rx, py = this.y + ry, pz = this.z + rz;
        T.ground(px, pz, w.hint, g); w.hint = g.near;
        w.surf = g.surf; w.d = g.d; w.s = g.s; w.road = g.road;
        const cosn = Yx * g.nx + Yy * g.ny + Yz * g.nz;
        let dist = 9; if (cosn > 0.25) dist = (py - g.h) * g.ny / cosn;     // distancia al suelo por el eje del coche
        const comp = p.travel + p.r - dist;
        w.nx = g.nx; w.ny = g.ny; w.nz = g.nz; w.rx = rx; w.ry = ry; w.rz = rz; w.dist = dist; w.front = front;
        w.water = g.road ? RR.poolDepth(T, g.i, g.s, g.d) : 0; if (w.water > wetMax) wetMax = w.water;
        if (comp > 0) {
          this.pointVel(rx, ry, rz, vp);
          const cv = -(vp.x * g.nx + vp.y * g.ny + vp.z * g.nz) / cosn;
          const k = front ? p.kF : p.kR, c = cv > 0 ? (front ? p.cFc : p.cRc) : (front ? p.cFr : p.cRr);
          let N = k * Math.min(comp, p.travel) + c * clamp(cv, -3.2, 3.2);
          if (comp > p.travel) N += k * 5.5 * (comp - p.travel) + (cv > 0 ? c * 1.6 * Math.min(cv, 5) : 0);
          w.comp = comp; w.cv = cv; w.N = Math.max(0, N); w.on = true; on++;
          if (comp > p.travel * 0.98 && cv > 2.2 && !w.hit) { w.hit = true; this.ev.push({ t: 'tope', v: cv, i }); } else if (comp < p.travel * 0.7) w.hit = false;
        } else { w.comp = Math.max(0, w.comp - 2.5 * dt); w.N = 0; w.on = false; w.hit = false; }
      }
      // Estabilizadoras
      for (let e = 0; e < 4; e += 2) {
        const a = W[e], b = W[e + 1], k = e ? p.arbR : p.arbF, f = k * (a.comp - b.comp);
        if (a.on) a.N = Math.max(0, a.N + f); if (b.on) b.N = Math.max(0, b.N - f);
      }

      /* --- Cambio y régimen --- */
      const i0 = p.drive === 'RWD' ? 2 : 0, i1 = p.drive === 'FWD' ? 2 : 4;
      this.clutch = 1;
      if (!this.rev && !this.manual && !this.hold && this.shiftT <= 0) {
        const vg = Math.max(vf, 0) / p.r / U.TAU * 60, g0 = this.gear, r0 = vg * p.gr[g0], up = lerp(0.72, 0.955, thr);
        if (g0 < p.N && r0 > p.red * up && this.grounded) this.shift(g0 + 1);
        else if (g0 > 1) { const dn = p.red * lerp(0.46, 0.60, Math.max(thr, brk)); if (r0 < dn && vg * p.gr[g0 - 1] < p.red * 0.88) this.shift(g0 - 1); }
      }
      if (this.shiftT > 0) { this.shiftT -= dt; this.clutch = 0; }
      const Gr = this.rev ? p.gr[1] * 1.05 : p.gr[this.gear], wrpm = av / p.r * Gr / U.TAU * 60;
      if (this.limiter > 0) this.limiter -= dt; else if (wrpm > p.red * 1.01) this.limiter = 0.04;
      if (p.turbo) { const tg = thr * sat((this.rpm / p.red - 0.20) / 0.28); this.boost += (tg - this.boost) * dt * (tg > this.boost ? (p.curve === 'grupoB' ? 2.6 : 3.8) : 7); } else this.boost = thr;
      let rt;
      if (this.hold) rt = p.idle + (p.red * 0.98 - p.idle) * inp.thr;
      else { rt = Math.max(p.idle, wrpm); if (av < 13) rt = Math.max(rt, lerp(p.idle, p.red * 0.66, thr)); if (!on || hb > 0.3) rt = Math.max(rt, lerp(p.idle, p.red * 0.92, thr)); }
      rt = Math.min(rt, p.red * 1.03);
      this.rpm += (rt - this.rpm) * Math.min(1, dt * (this.hold ? (rt > this.rpm ? 5 : 3.4) : 24)); this.thrEff = thr;

      /* --- Firme medio bajo las ruedas --- */
      let sN = 0, nx = 0, ny = 0, nz = 0, lat = 0, kv = 0, acc = 0, dec = 0, drg = 0, loose = 0, wat = 0;
      for (const w of W) if (w.on) {
        const S = RR.SURF[w.surf], q = Math.max(w.N, 1), gp = S.loose ? p.gripL : p.gripT, wet = w.surf === 0 && T.def.wet ? 0.84 : 1;
        sN += q; nx += w.nx * q; ny += w.ny * q; nz += w.nz * q; lat += S.lat * gp * wet * q; kv += S.k * gp * wet * q; acc += S.acc * Math.sqrt(gp) * q; dec += S.brk * wet * q; drg += S.drag * q; loose += (S.loose ? 1 : 0) * q; wat += w.water * q;
      }
      const wyl = this.wx * Yx + this.wy * Yy + this.wz * Yz; let slipA = 0, vF = vf, vL = vl;
      if (on) {
        const il = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= il; ny *= il; nz *= il; const iN = 1 / sN; lat *= iN; kv *= iN; acc *= iN; dec *= iN; drg *= iN; loose *= iN; wat *= iN;
        const gd = Math.min(1.15, sN / (p.m * G)) * (on > 2 ? 1 : on > 1 ? 0.8 : 0.45);            // carga útil sobre el suelo
        // Ejes del coche apoyados en el plano del suelo
        const dn = Zx * nx + Zy * ny + Zz * nz; let fx = Zx - nx * dn, fy = Zy - ny * dn, fz = Zz - nz * dn; const fl = 1 / (Math.hypot(fx, fy, fz) || 1); fx *= fl; fy *= fl; fz *= fl;
        const lx = ny * fz - nz * fy, ly = nz * fx - nx * fz, lz = nx * fy - ny * fx;               // izquierda
        vF = this.vx * fx + this.vy * fy + this.vz * fz; vL = this.vx * lx + this.vy * ly + this.vz * lz;
        const sp = Math.hypot(vF, vL), aF = Math.abs(vF), sg = vF < -0.4 ? -1 : 1, be = sp > 1.5 ? Math.atan2(vL, Math.max(aF, 0.3)) : 0, ab = Math.abs(be), slide = Math.sin(Math.min(ab, 1.57));
        const pull = opt.damage > 1 ? (this.dmg.l - this.dmg.d) * 0.10 * smooth(6, 22, av) : 0, st = clamp(inp.steer + pull, -1, 1), hbOn = hb > 0.3 && vF > 2.5;
        lat *= 1 - 0.25 * wat; if (brk > 0.2 && !opt.abs) { lat *= 1 - 0.42 * brk; dec *= 0.93; }
        /* Agarre lateral: gira la velocidad hacia el morro sin robarle rapidez; lo que no llega a girar es derrape */
        const latMax = lat * gd * (hbOn ? 0.60 : 1) * (1 - 0.14 * brk), al = sp > 2.2 ? clamp(kv * (hbOn ? 0.36 : 1) * be * sp, -latMax, latMax) : 0, path = sp > 2.2 ? -al * sg / sp : 0;
        /* Giro: el volante pide una velocidad de guiñada; el derrape máximo depende del coche, el firme y las ayudas */
        const pow = thr * (1 - 0.65 * opt.tcs) * (p.drive === 'RWD' ? 1.25 : p.drive === 'AWD' ? 0.7 : -0.35) * smooth(4, 14, sp);
        let wd = st * RR.yawMax(aF, hbOn) * p.turn * (1 + 0.14 * pow * loose) * sg;
        const lim = hbOn ? 0.92 : lerp(0.165, 0.33, loose) * lerp(1.42, 0.82, p.stab) * lerp(1.42, 0.86, opt.esp) * (1 + 0.32 * Math.max(-0.4, pow));
        if (wd * be * sg < 0) wd = lerp(wd, path, smooth(lim * 0.5, lim * 1.12, ab)); if (!hbOn && ab > lim * 1.12 && sp > 4) wd += Math.sign(be) * sg * Math.min(ab - lim * 1.12, 0.9) * 3.4;
        const tau = lerp(0.085, 0.108, loose) * (Math.abs(wd) < Math.abs(wyl) ? 0.72 : 1), tq = clamp((wd - wyl) / tau, -34, 34) * p.Iy * Math.min(1, gd * 1.1);
        Mx += Yx * tq; My += Yy * tq; Mz += Yz * tq;
        /* Empuje y frenos */
        let ax = 0; if (!this.hold && thr > 0.01) { ax = this.rev ? -Math.min(6.5, acc * 0.7) * thr * (vF < -11 ? 0 : 1) : Math.min(p.a0, acc * p.trk * gd, p.pw / Math.max(av, 3)) * thr * eh * (this.shiftT > 0 ? 0.45 : 1) * (this.limiter > 0 ? 0.2 : 1); if (this.launch > 0) { this.launch -= dt; ax *= 1.16; } if (hbOn) ax *= 0.62; }
        const coast = (1 - thr) * (1.3 + 0.045 * sp) * (sp > 0.4 ? 1 : 0), hbd = hb > 0.3 ? (hbOn ? 1.6 + 5.2 * (1 - Math.min(1, Math.abs(st) * 1.6 + ab)) : 9) : 0;
        let D = brk * dec * p.brkK * gd + coast + hbd + slide * latMax * (hbOn ? 0.20 : 0.24) + drg * Math.pow(sp, 1.65) + wat * 0.30 * sp; D += p.cd * sp * sp; if (this.hold) D = 40;
        D = Math.min(D, sp / dt); const ux = sp > 1e-3 ? (fx * vF + lx * vL) / sp : 0, uy = sp > 1e-3 ? (fy * vF + ly * vL) / sp : 0, uz = sp > 1e-3 ? (fz * vF + lz * vL) / sp : 0;
        let gx = 0, gy = 0, gz = 0; if (sp > 2.2) { const cb = Math.cos(be), sb = Math.sin(be), q = al; gx = q * (fx * sb * sg - lx * cb); gy = q * (fy * sb * sg - ly * cb); gz = q * (fz * sb * sg - lz * cb); } else { const q = -vL * 9; gx = lx * q; gy = ly * q; gz = lz * q; }
        const m = p.m, hx = fx * ax - ux * D, hy = fy * ax - uy * D, hz = fz * ax - uz * D;
        Fx += (gx + hx) * m; Fy += (gy + hy) * m; Fz += (gz + hz) * m;
        // La carrocería se inclina: las fuerzas actúan por debajo del centro de masas
        const kr = -p.rollK * m, kp = -0.24 * m, qx = gx * kr + hx * kp, qy = gy * kr + hy * kp, qz = gz * kr + hz * kp;
        Mx += ny * qz - nz * qy; My += nz * qx - nx * qz; Mz += nx * qy - ny * qx;
        /* Volante visible: acompaña a la mano y contravira solo en el derrape */
        const tgs = clamp(st * lerp(0.52, 0.20, smooth(4, 28, av)) + (vF > 3 ? be * 0.72 : 0), -p.steerMax, p.steerMax); this.steer += clamp(tgs - this.steer, -8 * dt, 8 * dt);
      }
      for (const w of W) { w.N = w.on ? Math.max(w.N, 0) : 0; if (w.on) { const f = w.N, X1 = w.nx * f, Y1 = w.ny * f, Z1 = w.nz * f; Fx += X1; Fy += Y1; Fz += Z1; Mx += w.ry * Z1 - w.rz * Y1; My += w.rz * X1 - w.rx * Z1; Mz += w.rx * Y1 - w.ry * X1; } }

      /* --- Ruedas: giro, bloqueo y deslizamiento para polvo, huellas y sonido --- */
      for (let i = 0; i < 4; i++) {
        const w = W[i], front = i < 2, driven = i >= i0 && i < i1, d = front ? this.steer : 0, cs = Math.cos(d), ss = Math.sin(d), v2 = vL + wyl * (front ? p.a : -p.b), v1 = vF * cs + v2 * ss, vt = v2 * cs - vF * ss;
        let o = v1 / p.r; w.lock = false;
        if (driven && thr > 0.05 && !this.hold) o += (this.rev ? -1 : 1) * thr * (w.on ? lerp(3.2, 7.5, loose) * (1 - 0.82 * smooth(3, 24, av)) * (1 - 0.35 * opt.tcs) : 22) / p.r;
        if (!front && hb > 0.3 || (brk > 0.85 && !opt.abs && av > 2)) { o = 0; w.lock = av > 1.5; }
        w.om += (o - w.om) * Math.min(1, dt * (w.lock ? 60 : 22)); w.om = clamp(w.om, -260, 260); w.ang += w.om * dt;
        w.lat = w.on ? vt * (front ? 0.55 : 1) : 0; w.lon = w.on ? w.om * p.r - v1 : 0; w.v1 = v1; w.sv = Math.hypot(w.lat, w.lon); w.slip = w.on ? Math.min(4, w.sv / (RR.SURF[w.surf].loose ? 2.7 : 3.6)) : 0; w.spin = Math.max(0, w.lon) / 4; w.force = w.sv;
        if (w.on) { w.gx = this.x + w.rx - Yx * w.dist; w.gy = this.y + w.ry - Yy * w.dist; w.gz = this.z + w.rz - Yz * w.dist; slipA = Math.max(slipA, sat(w.slip - 0.9)); }
      }
      // Amortiguación angular y enderezado suave en el aire
      const wpx = this.wx * Xx + this.wy * Xy + this.wz * Xz, wrz = this.wx * Zx + this.wy * Zy + this.wz * Zz;
      if (on === 0) {
        this.air += dt;
        const slope = Math.atan2(this.vy, Math.max(4, Math.hypot(this.vx, this.vz))), pitch = Math.asin(clamp(Zy, -1, 1));
        const want = clamp(slope * 0.55 - 0.015, -0.42, 0.30);
        const tp = ((pitch - want) * 5.0 - wpx * 3.0) * p.Ix, tr = (-Math.asin(clamp(Xy, -1, 1)) * 5.0 - wrz * 2.8) * p.Iz, ty = -wyl * 1.6 * p.Iy;
        Mx += Xx * tp + Zx * tr + Yx * ty; My += Xy * tp + Zy * tr + Yy * ty; Mz += Xz * tp + Zz * tr + Yz * ty;
      } else {
        if (this.air > 0.16) { let hit = 0; for (const w of W) if (w.on) hit = Math.max(hit, w.cv || 0); this.ev.push({ t: 'aterriza', air: this.air, v: hit }); }
        this.air = 0;
        const roll = Math.asin(clamp(Xy, -1, 1)), rs = clamp(-roll * 3.2 - wrz * 1.4, -9, 9) * p.Iz * (Math.abs(roll) > 0.30 ? 3.2 : 0.4);
        Mx += Zx * rs; My += Zy * rs; Mz += Zz * rs; const pd = -wpx * 0.7 * p.Ix; Mx += Xx * pd; My += Xy * pd; Mz += Xz * pd;
      }
      this.grounded = on; this.wet = wetMax; this.scr = slipA;

      /* --- Integración --- */
      const im = dt / p.m; this.vx += Fx * im; this.vy += Fy * im; this.vz += Fz * im;
      const a = (Xx * Mx + Xy * My + Xz * Mz) / p.Ix, b = (Yx * Mx + Yy * My + Yz * Mz) / p.Iy, c = (Zx * Mx + Zy * My + Zz * Mz) / p.Iz;
      this.wx += (Xx * a + Yx * b + Zx * c) * dt; this.wy += (Xy * a + Yy * b + Zy * c) * dt; this.wz += (Xz * a + Yz * b + Zz * c) * dt;
      const wl = Math.hypot(this.wx, this.wy, this.wz); if (wl > 9) { const k = 9 / wl; this.wx *= k; this.wy *= k; this.wz *= k; }
      // Parado y frenado: no se escurre
      if (on >= 3 && speed < 0.45 && thr < 0.05 && (brk > 0 || !this.rev)) { const k = Math.exp(-14 * dt); this.vx *= k; this.vz *= k; this.wy *= k; }
      if (this.hold) { this.vx *= 0.9; this.vz *= 0.9; this.wy *= 0.9; }
      this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
      const hx = this.wx * dt * 0.5, hy = this.wy * dt * 0.5, hz = this.wz * dt * 0.5, { qx, qy, qz, qw } = this;
      this.qx += hx * qw + hy * qz - hz * qy; this.qy += hy * qw + hz * qx - hx * qz; this.qz += hz * qw + hx * qy - hy * qx; this.qw -= hx * qx + hy * qy + hz * qz;
      const ql = 1 / Math.hypot(this.qx, this.qy, this.qz, this.qw); this.qx *= ql; this.qy *= ql; this.qz *= ql; this.qw *= ql;
      this.rotm();
    }

    shift(g) { if (g === this.gear || g < 1 || g > this.p.N) return; this.ev.push({ t: 'marcha', up: g > this.gear, g }); this.gear = g; this.shiftT = this.p.car.cambio || (this.p.car.cls === 'clasico' ? 0.17 : this.p.car.cls === 'compacto' ? 0.15 : 0.085); }

    /** Contactos de carrocería con el suelo, barreras y objetos (una vez cada varios pasos). */
    collide(dt) {
      const p = this.p, T = this.track, R = this.R, vp = this.o, g = this.g;
      this.hint = T.near(this.x, this.z, this.hint);
      T.locate(this.x, this.z, this.hint, g); this.offD = g.d; this.offW = T.hw[g.i];
      // Lejos de la calzada puede haber otro tramo más cerca (horquillas): se busca en todo el mapa
      if (Math.abs(g.d) > T.hw[g.i] + 5 && (this.gl = (this.gl || 0) + 1) % 8 === 0) { const q = T.nearGlobal(this.x, this.z); if (q !== this.hint) { this.hint = q; for (const w of this.w) w.hint = q; } }
      const hl = p.L / 2, hw = p.W / 2, zoff = (p.b - p.a) / 2;                        // la caja va centrada en la batalla
      /* Suelo: esquinas inferiores y techo */
      const yb = -p.cg + p.car.ride + 0.03, yt = p.H - p.cg - 0.12;
      for (let i = 0; i < 8; i++) {
        const top = i > 3, lx = (i & 1 ? -1 : 1) * hw * (top ? 0.66 : 0.92), lz = (i & 2 ? -1 : 1) * hl * (top ? 0.34 : 0.93) - zoff, ly = top ? yt : yb;
        const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
        T.ground(this.x + rx, this.z + rz, this.hint, g);
        const pen = g.h - (this.y + ry); if (pen <= 0) continue;
        this.pointVel(rx, ry, rz, vp); const vn = vp.x * g.nx + vp.y * g.ny + vp.z * g.nz;
        this.y += Math.min(pen, 0.5) * g.ny * 0.22; this.x += g.nx * Math.min(pen, 0.5) * 0.12; this.z += g.nz * Math.min(pen, 0.5) * 0.12;
        if (vn < 0) {
          const j = -vn * (top ? 1.15 : 1.05) / this.invMassAt(rx, ry, rz, g.nx, g.ny, g.nz);
          const tx = vp.x - g.nx * vn, ty = vp.y - g.ny * vn, tz = vp.z - g.nz * vn, tl = Math.hypot(tx, ty, tz) || 1;
          const jt = Math.min(j * (top ? 0.45 : 0.16), tl * p.m * 0.2);
          this.impulse(rx, ry, rz, g.nx * j - tx / tl * jt, g.ny * j - ty / tl * jt, g.nz * j - tz / tl * jt);
          if (vn < -2.4) { this.ev.push({ t: 'fondo', v: -vn, x: this.x + rx, y: g.h, z: this.z + rz, top }); if (vn < -4.5 || top) this.hurt(lx, lz, (-vn - 3) * (top ? 0.7 : 0.25)); }
          else if (tl > 6 && Math.random() < 0.05) this.ev.push({ t: 'roce', v: tl, x: this.x + rx, y: g.h, z: this.z + rz, k: 'suelo' });
        }
      }
      /* Obstáculos: tres círculos a lo largo del coche */
      const rad = hw * 0.98, off = hl - rad;
      for (let c = -1; c <= 1; c++) {
        const lz = c * off - zoff, rx = R[2] * lz, rz = R[8] * lz, cx = this.x + rx, cz = this.z + rz, cy = this.y + R[5] * lz;
        const o = T.locate(cx, cz, this.hint, g), i = o.near;
        // Barreras en coordenadas de calzada
        for (let sd = 0; sd < 2; sd++) {
          const id = T.bar[sd][i]; if (!id) continue;
          const D = T.barD[sd][i], q = sd ? -o.d : o.d, B = RR.BAR[id];
          if (q + rad > D && q < D + (id === 6 ? 40 : 1.2) && cy - p.cg < T.y[i] + B.h + 0.25) {
            const s = sd ? 1 : -1, nx = o.lx * s, nz = o.lz * s;
            this.contact(rx, rz, nx, nz, q + rad - D, rad, B.e, B.mu, B.dmg, B.id, null);
          }
        }
        // Colisionadores puntuales
        const cs = T.colCell, a = Math.floor(cx / cs), b = Math.floor(cz / cs);
        for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) {
          const l = T.colMap.get(u * 4099 + v); if (!l) continue;
          for (const k of l) {
            const q = T.cols[k]; if (q.dead) continue;
            const dx = cx - q.x, dz = cz - q.z, rr = rad + q.rad, d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr || cy - p.cg > q.y + q.h) continue;
            const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d;
            if (q.brk) {
              const vn = this.vx * nx + this.vz * nz; if (vn > -1.2) { if (q.mass > 0.1) { this.x += nx * (rr - d) * 0.5; this.z += nz * (rr - d) * 0.5; } continue; }
              q.dead = true; const k2 = q.mass; this.vx *= 1 - k2; this.vz *= 1 - k2;
              if (q.mass > 0.03) this.hurt(-nx * R[0] - nz * R[6], -nx * R[2] - nz * R[8], this.speed * q.mass * 0.6, true);
              this.ev.push({ t: 'rompe', k: q.type, v: this.speed, x: q.x, y: q.y, z: q.z, idx: q.idx, vx: this.vx, vz: this.vz });
            } else this.contact(rx, rz, nx, nz, rr - d, rad, 0.16, 0.16, 1, q.type, q);
          }
        }
      }
      // Vuelco
      if (R[4] < 0.25 && this.speed < 5) this.flip += dt; else this.flip = 0;
    }
    contact(rx, rz, nx, nz, pen, rad, e, mu, dk, kind, q) {
      const p = this.p, vp = this.o, k = Math.min(pen, 0.6);
      this.x += nx * k * 0.9; this.z += nz * k * 0.9;
      const ax = rx - nx * rad, az = rz - nz * rad;
      this.pointVel(ax, 0, az, vp); const vn = vp.x * nx + vp.z * nz;
      if (vn >= 0) return;
      const j = -vn * (1 + e) / this.invMassAt(ax, 0, az, nx, 0, nz), tx = -nz, tz = nx, vt = vp.x * tx + vp.z * tz;
      const jt = clamp(-vt / this.invMassAt(ax, 0, az, tx, 0, tz), -mu * j, mu * j);
      // Se atenúa el giro para que el golpe no acabe siempre en trompo
      const wy0 = this.wy; this.impulse(ax, 0, az, nx * j + tx * jt, 0, nz * j + tz * jt); this.wy = wy0 + (this.wy - wy0) * 0.62;
      const R = this.R, lx = -nx * R[0] - nz * R[6], lz = -nx * R[2] - nz * R[8];
      if (-vn > 1.4) { this.ev.push({ t: 'choque', k: kind, v: -vn, x: this.x + ax, y: this.y - p.cg + 0.45, z: this.z + az, lx, lz, nx, nz }); this.hurt(lx, lz, (-vn - 1.4) * dk); }
      else if (Math.abs(vt) > 4 && Math.random() < 0.10) this.ev.push({ t: 'roce', k: kind, v: Math.abs(vt), x: this.x + ax, y: this.y - p.cg + 0.5, z: this.z + az });
    }
    /** Reparte el daño por zonas según la dirección local del golpe. */
    hurt(lx, lz, v, quiet) {
      if (v <= 0 || !this.opt.damage) return;
      const l = Math.hypot(lx, lz) || 1, a = lx / l, b = lz / l, k = Math.min(0.55, v * 0.022), D = this.dmg;
      if (b > 0) D.f = Math.min(1, D.f + k * b * b); else D.r = Math.min(1, D.r + k * b * b);
      if (a > 0) D.l = Math.min(1, D.l + k * a * a); else D.d = Math.min(1, D.d + k * a * a);
      this.dmgTotal = clamp(D.f * 0.38 + D.r * 0.22 + D.l * 0.2 + D.d * 0.2, 0, 1);
      this.engineHealth = 1 - sat(D.f * 0.9 + D.r * 0.15 - 0.1);
      if (!quiet) this.ev.push({ t: 'daño', lx: a, lz: b, k });
    }
    repair() { this.dmg = { f: 0, r: 0, l: 0, d: 0 }; this.dmgTotal = 0; this.engineHealth = 1; }
  }
  RR.Vehicle = Vehicle;

  /** Choque entre dos coches: dos círculos por coche. */
  RR.carVsCar = function (A, B) {
    const dx = A.x - B.x, dz = A.z - B.z; if (dx * dx + dz * dz > 36 || Math.abs(A.y - B.y) > 1.5) return 0;
    let hit = 0;
    for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) {
      const ra = A.p.W * 0.52, rb = B.p.W * 0.52, la = (A.p.L / 2 - ra) * i, lb = (B.p.L / 2 - rb) * j;
      const ax = A.R[2] * la, az = A.R[8] * la, bx = B.R[2] * lb, bz = B.R[8] * lb;
      const ex = A.x + ax - B.x - bx, ez = A.z + az - B.z - bz, d2 = ex * ex + ez * ez, rr = ra + rb; if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 0.01, nx = ex / d, nz = ez / d, pen = (rr - d) * 0.5;
      A.x += nx * pen * 0.8; A.z += nz * pen * 0.8; B.x -= nx * pen * 0.8; B.z -= nz * pen * 0.8;
      const pax = ax - nx * ra, paz = az - nz * ra, pbx = bx + nx * rb, pbz = bz + nz * rb;
      const va = A.pointVel(pax, 0, paz, {}), vb = B.pointVel(pbx, 0, pbz, {});
      const vn = (va.x - vb.x) * nx + (va.z - vb.z) * nz; if (vn >= 0) continue;
      const J = -vn * 1.18 / (A.invMassAt(pax, 0, paz, nx, 0, nz) + B.invMassAt(pbx, 0, pbz, nx, 0, nz));
      const wa = A.wy, wb = B.wy;
      A.impulse(pax, 0, paz, nx * J, 0, nz * J); B.impulse(pbx, 0, pbz, -nx * J, 0, -nz * J);
      A.wy = wa + (A.wy - wa) * 0.45; B.wy = wb + (B.wy - wb) * 0.45;
      hit = Math.max(hit, -vn);
      if (-vn > 1.2) {
        const a = { t: 'choque', k: 'coche', v: -vn, x: A.x + pax, y: A.y, z: A.z + paz, lx: -(nx * A.R[0] + nz * A.R[6]), lz: -(nx * A.R[2] + nz * A.R[8]), nx, nz };
        A.ev.push(a); A.hurt(a.lx, a.lz, (-vn - 1.5) * 0.6);
        const b = { ...a, lx: nx * B.R[0] + nz * B.R[6], lz: nx * B.R[2] + nz * B.R[8] }; B.ev.push(b); B.hurt(b.lx, b.lz, (-vn - 1.5) * 0.6);
      }
    }
    return hit;
  };

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
