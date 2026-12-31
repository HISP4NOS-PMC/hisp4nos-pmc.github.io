/* HISPANOS RALLY — lógica de carrera: salida libre contra el crono o parrilla con rivales, puertas
   numeradas, progreso, posiciones, vueltas, estilo, recuperación, fantasma y resultado. Sin gráficos. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM;      // cuentas idénticas en todos los navegadores
  const { clamp, lerp, smooth, sat } = U;
  const RUB = [[-0.11, 0.02], [-0.055, 0.035], [-0.02, 0.03], [0, 0.015]];
  const LAUNCH = [0.58, 0.82];
  RR.LAUNCH = LAUNCH; RR.PENALTY = 3;
  const SUAVE = 1 - Math.exp(-20 / 60), QS = 40, QG = 15;          // respuesta del volante analógico y finura de los mandos
  RR.QS = QS; RR.QG = QG;

  class Race {
    /** o: {track, mode, car, up, paint, diff, rivals:[{name, car, up, pace, aggr, paint}], opt, dmg, ghost, best, cinta, graba}
        cinta: mandos grabados que conducen en lugar del jugador · graba: objeto con pon(...) que los va guardando
        trampa: trazado del atajo trampa; solo en las carreras en directo, nunca al repetir una grabada
        atajos: caminos de Nochevieja; valen y se repiten con la carrera */
    constructor(o) {
      if (o.atajos) o.track = RR.tramoNoche(o.track, o.atajos); this.o = o; const T = this.T = o.track; this.mode = o.mode; this.t = 0; this.state = 'parrilla'; this.count = 3.6; this.acc = 0;
      for (const q of T.cols) q.dead = !!q.off;                      // el tramo se reutiliza entre intentos
      this.ev = []; this.total = T.closed ? T.len * T.laps : T.finishS - T.startS; this.laps = T.laps;
      this.free = !o.rivals; this.board = o.board || null; this.pen = 0; this.gate = 0; this.gatesN = T.gates.length * T.laps; this.away = null;
      this.cars = []; const n = 1 + (o.rivals ? o.rivals.length : 0);
      const grid = [...Array(n).keys()];
      const slots = o.gridPos == null ? n - 1 : Math.min(n - 1, o.gridPos);
      let k = 0;
      const order = grid.map(i => (i === slots ? 0 : ++k));        // casilla -> índice de coche (0 = jugador)
      order.forEach((ci, slot) => {
        const pl = ci === 0, d = pl ? { name: o.name || 'Tú', car: o.car, up: o.up, paint: o.paint } : o.rivals[ci - 1];
        const ph = RR.makePhysics((pl ? o.spec : d.spec) || RR.CAR[d.car], d.up);
        const v = new RR.Vehicle(ph, T, pl ? o.opt : { abs: true, tcs: 0.6, esp: 0.5, damage: 1 });
        const row = Math.floor(slot / 2), s = T.startS - 6.2 - row * 8.2, lat = n === 1 ? 0 : (slot & 1 ? -1 : 1) * 2.3;
        v.place(s, lat, 0); v.hold = true;
        const e = { v, name: d.name, carId: d.car, paint: d.paint, me: pl, slot, prog: -(T.startS - s), pi: v.hint, lap: 1, done: false, time: 0, pos: slot + 1, resets: 0, ghostT: 0, lapT: [], lapStart: 0, wrong: 0, offT: 0, id: ci };
        if (!pl) { e.drv = new RR.Driver(v, T, d.pace, { seed: (o.seed || 1) * 31 + ci * 977, aggr: d.aggr, mistakes: d.mistakes == null ? 1 : d.mistakes }); e.pace = d.pace; }
        this.cars[ci] = e;
      });
      this.me = this.cars[0]; this.player = this.me.v;
      if (o.dmg) { this.player.dmg = { ...o.dmg }; this.player.hurt(0, 1, 0.0001, true); this.player.dmgTotal = clamp(o.dmg.f * 0.38 + o.dmg.r * 0.22 + o.dmg.l * 0.2 + o.dmg.d * 0.2, 0, 1); this.player.engineHealth = 1 - sat(o.dmg.f * 0.9 + o.dmg.r * 0.15 - 0.1); }
      // Puntuación
      this.style = 0; this.drift = { p: 0, t: 0, hold: 0 }; this.clean = 0; this.maxV = 0; this.airMax = 0; this.driftBest = 0; this.crashes = 0; this.overtakes = 0;
      // Referencias de tiempo cada 25 m
      this.step25 = 25; this.splits = []; this.nextSplit = 25; this.delta = null;
      this.rec = this.free ? [] : null; this.recT = 0;
      this.auto = null; this.fade = 0; this.trampa = (!o.cinta && o.trampa) || null; this.tr = null; this.atajos = o.atajos || null; this.at = null; this.updatePos();
      /* Mandos: el juego deja en raw lo que se pulsa {k: 0 teclas, 1 táctil, 2 mando · st · gas · fr · hb · man} y cada paso
         lo suaviza por su cuenta. Así la carrera no depende de los fotogramas y se puede repetir exacta. */
      this.raw = null; this.mano = { s: 0, t: 0, b: 0 }; this.q = { k: 0, st: 0, gas: 0, fr: 0, hb: 0, man: 0 }; this.cola = []; this.cinta = o.cinta || null; this.graba = o.graba || null; this.n = 0; this.espera = o.espera == null ? 1.4 : o.espera;
      if (this.free) this.asienta();
    }
    /** Contra el crono el coche sale siempre del mismo estado, posado en la línea, esperes lo que esperes. */
    asienta() { const v = this.player; for (let i = 0; i < 90; i++) { for (let k = 0; k < 4; k++) v.step(RR.DT); v.collide(RR.DT * 4); } v.ev.length = 0; }
    /** Acción suelta: 1 sube marcha, 2 baja marcha, 4 vuelve a la pista. Se aplica en el paso siguiente. */
    pide(a) { this.cola.push(a); }
    /** Aplica los mandos de este paso, vengan del jugador o de una grabación, y los guarda si se está grabando. */
    mandos(h) {
      const v = this.player, m = this.mano, q = this.q, run = this.free && this.state === 'carrera' && !this.tr; let ac = 0;
      if (this.cinta) { if (run) ac = this.cinta.lee(this.n, q); }
      else {
        const r = this.raw, igual = q.k === r.k && r.k > 0 && (this.n & 1); if (!igual) { q.st = r.st; q.gas = r.gas; q.fr = r.fr; } q.k = r.k; q.hb = r.hb; q.man = r.man;      // los mandos analógicos se leen 30 veces por segundo
        if (this.cola.length) { ac = this.cola.shift(); if (ac === 4 && this.state !== 'carrera') ac = 0; } if (run && this.graba) this.graba.pon(q, ac);
      }
      if (run) this.n++;
      v.manual = !!q.man; if (ac === 1) { if (v.manual && !v.rev) v.shift(v.gear + 1); } else if (ac === 2) { if (v.manual) v.shift(v.gear - 1); } else if (ac === 4) { if (this.tr) this.tr.recoloca(); else this.recover('Recuperado'); }
      this.volante(h, q, v.speed); m.t += clamp(q.gas / QG - m.t, -12 * h, 9 * h); m.b += clamp(q.fr / QG - m.b, -14 * h, 10 * h);
      const i = v.input; i.steer = clamp(m.s, -1, 1); i.thr = m.t; i.brk = m.b; i.hb = q.hb;
    }
    volante(h, q, sp) {
      const m = this.mano, x = q.st / QS;
      if (q.k === 1) m.s += (x - m.s) * SUAVE; else if (q.k === 2) m.s += clamp(x - m.s, -9 * h, 9 * h);
      else { const d = Math.sign(x), r = d === 0 ? 9 : d !== Math.sign(m.s) && Math.abs(m.s) > 0.02 ? 13 : lerp(7.5, 6, smooth(8, 45, sp)); m.s += clamp(d - m.s, -r * h, r * h); }
    }
    /** Contra el crono: parado en la línea hasta pisar el gas. Devuelve false mientras espera. */
    linea(h) {
      const v = this.player, c = this.cinta, r = this.raw, m = this.mano; let go;
      if (c) go = (this.espera -= h) <= 0; else if (r) { this.volante(h, r, 0); this.cola.length = 0; go = r.gas > 1; } else go = v.input.thr > 0.12;
      if (!go) { if (r) v.steer += clamp(m.s * 0.52 - v.steer, -8 * h, 8 * h); return false; }
      v.steer = 0; if (c) m.s = c.s0 / 20; else if (r) { m.s = Math.round(m.s * 20) / 20; if (this.graba) this.graba.s0 = Math.round(m.s * 20); } m.t = m.b = 0;
      this.state = 'carrera'; this.t = 0; v.hold = false; this.ev.push({ t: 'sale' }); return true;
    }
    /** Avanza la simulación con el tiempo del fotograma. */
    update(dt) {
      this.acc += Math.min(dt, 0.1); const h = RR.DT * 4;
      while (this.acc >= h) { this.acc -= h; this.tick(h); }
      this.alpha = this.acc / h;
    }
    tick(h) {
      if (this.tr) return this.tr.tick(h);
      const T = this.T, cars = this.cars;
      for (const c of cars) { const v = c.v, p = c.prev || (c.prev = {}); p.x = v.x; p.y = v.y; p.z = v.z; p.qx = v.qx; p.qy = v.qy; p.qz = v.qz; p.qw = v.qw; }
      const sale = this.free && this.state === 'parrilla'; if (sale && !this.linea(h)) return;      // el tiempo arranca al pisar el gas
      if ((this.raw || this.cinta) && this.state !== 'meta') this.mandos(h);
      if (sale) { /* este paso ya cuenta como carrera, con el crono a cero */ } else if (this.state === 'parrilla' || this.state === 'cuenta') {
        const c0 = this.count; this.count -= h; if (this.state === 'parrilla') { this.state = 'cuenta'; }
        for (const n of [3, 2, 1]) if (c0 > n && this.count <= n) this.ev.push({ t: 'luz', n });
        if (this.count <= 0) {
          this.state = 'carrera'; this.ev.push({ t: 'ya' });
          for (const c of cars) c.v.hold = false;
          const x = this.player.rpm / this.player.p.red;
          if (this.player.input.thr > 0.1) { if (x > LAUNCH[0] && x < LAUNCH[1]) { this.player.launch = 1.6; this.addStyle(300, 'Salida perfecta'); } else if (x > 0.93) { this.ev.push({ t: 'msg', m: 'Demasiadas vueltas: patinas' }); this.player.launch = 0; } }
        }
      } else if (this.state === 'carrera' || this.state === 'meta') this.t += h;

      const vs = cars.map(c => c.v), run = this.state === 'carrera' || this.state === 'meta';
      for (const c of cars) if (c.drv) {
        if (run && !c.done) {
          const [a, b] = RUB[this.o.diff || 0] || RUB[1]; c.drv.rubber = 1 + clamp((this.me.prog - c.prog) / 420, a, b) * (this.me.done ? 0 : 1);
        }
        if (run) c.drv.update(h, vs);
        if (c.done) { const i = c.v.input; i.thr = Math.min(i.thr, 0.25); if (c.v.vf > 9) { i.brk = 0.5; i.thr = 0; } }
      }
      if (this.auto) { this.auto.update(h, vs); const i = this.player.input; if (this.player.vf > 13) { i.thr = 0; i.brk = Math.max(i.brk, 0.45); } else i.thr = Math.min(i.thr, 0.3); }
      for (let k = 0; k < 4; k++) for (const c of cars) c.v.step(RR.DT);
      for (const c of cars) c.v.collide(h);
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) RR.carVsCar(cars[i].v, cars[j].v);
      if (run) { for (const c of cars) this.progress(c, h); this.updatePos(); this.scoring(h); }
      if (!isFinite(this.player.x + this.player.y + this.player.vx)) this.respawn(this.me);
      if (this.atajos && this.state === 'carrera' && !this.at) RR.Atajo.mira(this);
      if (this.trampa && this.state === 'carrera' && RR.Trampa.cae(this.trampa, this.player, this.mano.s)) this.tr = new RR.Trampa(this, this.trampa);
    }
    /** Tiempos parciales cada 25 metros, para comparar sobre la marcha. */
    parciales(c) {
      while (c.prog >= this.nextSplit && this.nextSplit < this.total) {
        this.splits.push(this.t); const i = this.splits.length - 1, B = this.o.best && this.o.best.splits;
        if (B && B[i] != null) this.delta = this.t - B[i];
        this.nextSplit += this.step25;
      }
    }
    /** Por un atajo las puertas del tramo se dan por pasadas al dejarlas atrás. */
    puertasPasadas() { const G = this.T.T.gates, s0 = this.T.T.startS; while (this.gate < this.gatesN && this.me.prog >= G[this.gate].s - s0) this.pasaPuerta(); }
    progress(c, h) {
      if (this.at && c.me) return this.at.progreso(c, h);
      const T = this.T, v = c.v, n = T.n;
      const q = T.near(v.x, v.z, c.pi); let di = q - c.pi; if (T.closed) { if (di > n / 2) di -= n; else if (di < -n / 2) di += n; }
      c.pi = q;
      const o = T.locate(v.x, v.z, q, TMP); let base = o.s;
      let p = c.idx == null ? (c.idx = (T.closed && q > n / 2 ? q - n : q)) : (c.idx += di);
      c.prog = p * T.DS + (o.s - q * T.DS > T.len / 2 ? 0 : o.s - q * T.DS) - T.startS; c.d = o.d;
      if (c.done) return;
      // Fuera del trazado o atajando
      const cut = Math.min(Math.abs(v.hint - q), T.closed ? n - Math.abs(v.hint - q) : 1e9) > 60;
      if (c.me) {
        const off = Math.abs(o.d) - T.hw[q], back = c.offD != null && off < c.offD - 1.2 * h; c.offD = off; const out = off > 2.4 || cut;
        c.offT = out ? c.offT + (back && !cut ? 0 : h) : 0; this.away = c.offT > 0.7 ? { left: Math.max(0, 3.7 - c.offT), side: Math.sign(o.d), back } : null;
        if (v.flip > 1.2 || c.offT > (cut ? 1.2 : 3.7) || off > 34) this.recover(v.flip > 1.2 ? 'Volcado' : cut ? 'Atajo no válido' : 'Recuperado');
        const dir = v.vx * T.tx[q] + v.vz * T.tz[q]; c.wrong = dir < -4 && v.vf > 3 ? c.wrong + h : 0;
        this.gates(c, o);
      } else { c.offT = Math.abs(o.d) > T.hw[q] + 24 || cut ? c.offT + h : 0; if (c.drv.wantReset || c.offT > 1.5) { c.drv.wantReset = false; this.respawn(c); } }
      // Vueltas
      if (T.closed) {
        const lap = clamp(Math.floor(c.prog / T.len) + 1, 1, T.laps);
        if (lap > c.lap) { const lt = this.t - c.lapStart; c.lapT.push(lt); c.lapStart = this.t; c.lap = lap; if (c.me) this.ev.push({ t: 'vuelta', lap, lt, last: lap === T.laps }); }
      }
      if (c.me) this.parciales(c);
      if (c.prog >= this.total) {
        c.done = true; const over = (c.prog - this.total) / Math.max(3, v.speed); c.time = Math.max(0.01, this.t - over);
        if (T.closed) c.lapT.push(c.time - c.lapStart);
        if (c.me) this.finish(); 
      }
    }
    /** Puertas: cada una se cruza entre sus postes; si no, vuelves a ella con penalización. */
    gates(c, o) {
      const T = this.T, G = T.gates; if (!G.length || this.gate >= this.gatesN) return;
      const g = G[this.gate % G.length], at = g.s - T.startS + Math.floor(this.gate / G.length) * T.len; if (c.prog < at) return;
      if (c.prog > at + 25 || Math.abs(c.d) > g.w + 0.5) { this.ev.push({ t: 'falla', n: g.n }); this.recover('Puerta ' + g.n + ' fallada', g); return; }
      this.pasaPuerta();
    }
    pasaPuerta() {
      const k = this.gate++, B = this.o.best && this.o.best.gates, d = B && B[k] != null ? this.t - B[k] : null; (this.gateT = this.gateT || [])[k] = Math.round(this.t * 1000) / 1000; this.gateD = d;
      if (this.board) { let p = 1; for (const b of this.board) if (b.sp[k] < this.t) p++; this.me.pos = p; }
      this.ev.push({ t: 'puerta', n: k + 1, of: this.gatesN, time: this.t, delta: d, pos: this.me.pos });
    }
    /** Vuelve a la pista; contra el crono cuesta 3 segundos. */
    recover(why, g) {
      const c = this.me, pen = this.free && this.state === 'carrera'; if (this.state !== 'carrera') return;
      if (g) { const T = this.T; c.idx -= Math.max(0, Math.round((c.prog - (g.s - T.startS + Math.floor(this.gate / T.gates.length) * T.len)) / T.DS)) + 12; c.pi = T.wrap(g.i - 12); }
      if (pen) { this.t += RR.PENALTY; this.pen += RR.PENALTY; } this.respawn(c); if (pen && this.rec) { const v = c.v; for (let k = 0; k < RR.PENALTY * 10; k++) this.rec.push(v.x, v.y, v.z, v.qx, v.qy, v.qz, v.qw); } this.ev.push({ t: 'vuelve', m: why, pen: pen ? RR.PENALTY : 0 });
    }
    finish() {
      this.bankDrift(); this.state = 'meta'; this.updatePos();
      this.auto = new RR.Driver(this.player, this.T, 0.6, { mistakes: 0 }); this.auto.o.mistakes = 0;
      this.ev.push({ t: 'meta', time: this.me.time, pos: this.me.pos });
    }
    updatePos() {
      if (this.free) { if (this.board && this.me.done) { let p = 1; for (const b of this.board) if (b.time < this.me.time) p++; this.me.pos = p; } else if (!this.board) this.me.pos = 1; return; }
      const L = this.cars.slice().sort((a, b) => (a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.prog - a.prog));
      const p0 = this.me.pos; L.forEach((c, i) => { c.pos = i + 1; }); this.order = L;
      if (this.state === 'carrera' && this.t > 4 && this.me.pos !== p0) {
        if (this.me.pos < p0) { if (this.t - (this.lastOv || -9) > 2.5) { this.overtakes++; this.addStyle(200, 'Adelantamiento'); this.lastOv = this.t; } }
        this.ev.push({ t: 'pos', from: p0, to: this.me.pos });
      }
    }
    addStyle(p, label) { p = Math.round(p); if (p <= 0) return; this.style += p; this.ev.push({ t: 'puntos', p, label }); }
    bankDrift() { const D = this.drift; if (D.p > 60) { this.addStyle(D.p, 'Derrape'); this.driftBest = Math.max(this.driftBest, D.p); } D.p = 0; D.t = 0; D.hold = 0; }
    scoring(h) {
      if (this.state !== 'carrera') return;
      const v = this.player, D = this.drift, a = Math.abs(v.beta);
      this.maxV = Math.max(this.maxV, v.vf);
      const on = a > 0.20 && a < 1.5 && v.vf > 8.5 && v.grounded >= 2 && (v.w[2].road || v.w[3].road);
      if (on) { D.t += h; D.hold = 0.55; D.p += v.vf * Math.min(a, 0.8) * h * 17 * (1 + Math.min(D.t, 4) * 0.25); }
      else if (D.p > 0) { D.hold -= h; if (D.hold <= 0) this.bankDrift(); }
      this.clean += v.vf * h;
      for (const e of v.ev) {
        if (e.t === 'choque' && e.v > 2.5) { if (D.p > 60) this.ev.push({ t: 'msg', m: 'Derrape perdido' }); D.p = 0; D.t = 0; this.clean = 0; if (e.v > 4) this.crashes++; }
        if (e.t === 'aterriza' && e.air > 0.42) { this.airMax = Math.max(this.airMax, e.air); this.addStyle(e.air * 260, 'Salto de ' + e.air.toFixed(1).replace('.', ',') + ' s'); }
      }
      if (this.clean > 600) { this.clean = 0; this.addStyle(150, 'Tramo limpio'); }
      if (this.rec) { this.recT -= h; if (this.recT <= 0) { this.recT += 0.1; this.rec.push(v.x, v.y, v.z, v.qx, v.qy, v.qz, v.qw); } }
    }
    respawn(c) {
      const T = this.T, v = c.v, i = c.pi; let s = i * T.DS + 1;
      // Busca un punto despejado de otros coches y de obstáculos
      let d = T.line[i];
      for (const b of this.cars) if (b !== c && Math.hypot(b.v.x - T.x[i], b.v.z - T.z[i]) < 6) d = d > 0 ? d - 2.4 : d + 2.4;
      d = clamp(d, -(T.hw[i] - 1.2), T.hw[i] - 1.2);
      v.place(s, d, this.state === 'carrera' ? 9 : 0); v.ev.length = 0; c.offT = 0; c.resets++; c.wrong = 0; if (c.drv) { c.drv.stuck = 0; c.drv.k = 0; c.drv.revT = 0; }
      if (c.me) { this.drift.p = 0; this.drift.t = 0; this.ev.push({ t: 'recoloca' }); }
    }
    /** Clasificación final; estima el tiempo de quien aún no ha llegado. */
    results() {
      if (this.free) { const L = (this.board || []).map(b => ({ name: b.name, car: b.car, me: false, time: b.time })); L.push({ name: this.me.name, car: this.me.carId, me: true, time: this.me.time }); L.sort((a, b) => a.time - b.time); L.forEach((r, i) => { r.pos = i + 1; r.gap = r.time - L[0].time; }); return L; }
      const L = this.cars.map(c => {
        let time = c.done ? c.time : 0;
        if (!c.done) { const avg = Math.max(9, c.prog / Math.max(1, this.t)); time = this.t + Math.max(0.4, (this.total - c.prog) / avg); }
        return { name: c.name, car: c.carId, me: c.me, time, est: !c.done, best: c.lapT.length ? Math.min(...c.lapT) : 0, id: c.id };
      }).sort((a, b) => a.time - b.time);
      L.forEach((r, i) => { r.pos = i + 1; r.gap = r.time - L[0].time; });
      return L;
    }
    /** Posición interpolada para dibujar entre pasos de simulación. */
    pose(c) {
      const v = c.v, p = c.prev, o = c.pose || (c.pose = {}), a = this.alpha == null ? 1 : this.alpha; if (!p) { Object.assign(o, { x: v.x, y: v.y, z: v.z, qx: v.qx, qy: v.qy, qz: v.qz, qw: v.qw }); return o; }
      const far = Math.abs(v.x - p.x) + Math.abs(v.z - p.z) > 6, k = far ? 1 : a, s = v.qx * p.qx + v.qy * p.qy + v.qz * p.qz + v.qw * p.qw < 0 ? -1 : 1;
      o.x = lerp(p.x, v.x, k); o.y = lerp(p.y, v.y, k); o.z = lerp(p.z, v.z, k);
      const x = lerp(p.qx, v.qx * s, k), y = lerp(p.qy, v.qy * s, k), z = lerp(p.qz, v.qz * s, k), w = lerp(p.qw, v.qw * s, k), l = 1 / (Math.hypot(x, y, z, w) || 1); o.qx = x * l; o.qy = y * l; o.qz = z * l; o.qw = w * l; return o;
    }
    ghostData() { return this.rec ? { d: Float32Array.from(this.rec), dt: 0.1 } : null; }
  }
  const TMP = {};
  RR.Race = Race;

  /** Muestra interpolada del fantasma en el tiempo t. */
  RR.ghostAt = function (g, t, o) {
    const n = g.d.length / 7, f = clamp(t / g.dt, 0, n - 1.001), i = f | 0, u = f - i, d = g.d, a = i * 7, b = a + 7;
    if (n < 2) return null;
    o.x = lerp(d[a], d[b], u); o.y = lerp(d[a + 1], d[b + 1], u); o.z = lerp(d[a + 2], d[b + 2], u);
    let s = 0; for (let k = 3; k < 7; k++) s += d[a + k] * d[b + k]; s = s < 0 ? -1 : 1;
    const x = lerp(d[a + 3], d[b + 3] * s, u), y = lerp(d[a + 4], d[b + 4] * s, u), z = lerp(d[a + 5], d[b + 5] * s, u), w = lerp(d[a + 6], d[b + 6] * s, u), l = Math.hypot(x, y, z, w) || 1;
    o.qx = x / l; o.qy = y / l; o.qz = z / l; o.qw = w / l; o.end = f >= n - 1.01; return o;
  };

  /** Cinco rivales con carrocerías distintas y una mecánica como la tuya de serie: igualan solo parte de tus mejoras, así que mejorar se nota. */
  RR.makeRivals = function (carId, up, diffIdx, seed, count) {
    const r = U.rng(seed), barajar = L => L.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), cars = barajar(RR.CARS.filter(c => c.id !== carId)), u = {}; for (const k of RR.UPG_KEYS) u[k] = Math.round(((up || {})[k] || 0) * 0.4);
    return barajar(RR.RIVALS).slice(0, count || 5).map((q, k) => { const c = cars[k % cars.length]; return { name: q.n, car: c.id, spec: { ...RR.CAR[carId], name: c.name, snd: c.snd }, up: u, pace: RR.DIFFS[diffIdx].ai * (0.5 + 0.5 * q.s) + ([0.020, 0.008, -0.006, -0.018, -0.034][k] || 0), aggr: q.a, mistakes: [1.3, 1, 0.6, 0.35][diffIdx], paint: Math.floor(r() * RR.PAINTS.length) }; });
  };

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
