/* HISPANOS RALLY — progresión: créditos, coches, mejoras, mejor marca del evento y guardado.
   Sin gráficos: se prueba en Node. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, KEY = 'hispanos.partida.v1', GKEY = 'hispanos.fantasma.';
  const SETTINGS = { quality: 'auto', master: 0.8, motor: 0.75, fx: 0.85, music: 0.45, musicOn: true, voice: true, steer: 'botones', autoGas: false, swap: false, abs: true, esp: 0.5, tcs: 0.5, damage: 1, manual: false, cam: 0, shake: true, rot: false, units: 'kmh', notes: true, sombras: 10, mandos: null };
  const blankUp = () => ({ motor: 0, neumaticos: 0, suspension: 0, frenos: 0 });
  const fresh = () => ({ v: 1, rev: 0, at: 0, name: '', num: 7, money: 1000, cars: { grillo: { up: blankUp(), paint: 0 } }, car: 'grillo', diff: 0, ev: {}, best: {}, stats: { runs: 0, races: 0, wins: 0, podiums: 0, km: 0, drift: 0, air: 0, top: 0, time: 0 }, seen: {}, set: { ...SETTINGS } });

  class Career {
    constructor() { this.s = fresh(); }
    /* ---------- Guardado ---------- */
    static valid(o) { return o && typeof o === 'object' && o.v === 1 && o.cars && o.cars.grillo && typeof o.money === 'number' && isFinite(o.money); }
    adopt(o) {
      const f = fresh(), s = this.s = { ...f, ...o, set: { ...f.set, ...(o.set || {}) }, stats: { ...f.stats, ...(o.stats || {}) }, seen: { ...(o.seen || {}) }, ev: { ...(o.ev || {}) }, best: { ...(o.best || {}) } };
      for (const k in s.grab || {}) if (!s.ev[k] || !s.ev[k].ruta) s.ev[k] = { ...s.grab[k], n: (s.ev[k] || {}).n || 1 }; delete s.grab;      // una marca con repetición desbanca a la antigua
      if (s.set.ghost === false && !(o.set && o.set.sombras != null)) s.set.sombras = 0; delete s.set.ghost;
      for (const k in s.cars) if (!RR.CAR[k]) delete s.cars[k]; else s.cars[k] = { up: { ...blankUp(), ...s.cars[k].up }, paint: U.clamp(s.cars[k].paint | 0, 0, RR.PAINTS.length - 1) }; if (!s.cars[s.car]) s.car = 'grillo';
    }
    load() { try { const o = JSON.parse(localStorage.getItem(KEY)); if (Career.valid(o)) { this.adopt(o); return true; } } catch (e) { } return false; }
    save() { this.s.rev++; this.s.at = Date.now(); this.saveLocal(); clearTimeout(this.tm); this.tm = setTimeout(() => this.push(), 1200); }
    saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); this.localOk = true; } catch (e) { this.localOk = false; } }
    /** Otra pestaña del juego ha guardado: se adopta lo más nuevo sin perder la mejor marca de ninguna de las dos. Devuelve si ha cambiado algo. */
    otra(json) {
      try {
        const o = JSON.parse(json), s = this.s; if (!Career.valid(o)) return false; const nueva = o.rev >= s.rev, borrada = nueva && !Object.keys(o.ev || {}).length && !(o.stats && o.stats.runs), E = nueva ? s.ev : o.ev || {}; if (nueva) this.adopt(o); let c = false;
        if (!borrada) for (const k in E) { const a = this.s.ev[k], b = E[k]; if (b && (!a || (!!b.ruta === !!a.ruta ? b.time < a.time : !!b.ruta))) { this.s.ev[k] = b; c = true; } }
        if (c || !nueva) { this.s.rev = Math.max(this.s.rev, o.rev) + (nueva ? 1 : 0); this.saveLocal(); } return nueva || c;
      } catch (e) { return false; }
    }
    /** Copia de la partida en la cuenta de quien juega, si la página la ofrece y puede escribir. */
    async connect(db, uid, onChange) {
      try {
        if (!db || !uid) return; this.doc = db.doc('data/users/' + uid + '/partida'); const snap = await this.doc.get(), d = snap.exists ? snap.data() : null, o = d && d.json ? JSON.parse(d.json) : null;
        if (Career.valid(o) && (o.rev > this.s.rev || (o.rev === this.s.rev && o.at > this.s.at))) { const keep = this.s.rev > 0 ? this.s.set : null; this.adopt(o); if (keep) this.s.set = { ...this.s.set, ...keep }; this.saveLocal(); onChange && onChange(); } else if (this.s.rev > (o ? o.rev : 0)) this.push();
        this.cloud = true;
      } catch (e) { this.doc = null; }
    }
    async push() { if (!this.doc) return; if (this.busy) { this.again = true; return; } this.busy = true; try { await this.doc.set({ json: JSON.stringify(this.s), at: this.s.at, rev: this.s.rev }); this.cloud = true; } catch (e) { this.cloud = false; this.doc = null; } this.busy = false; if (this.again) { this.again = false; this.push(); } }
    reset() { const { set, rev, name, num } = this.s; this.s = { ...fresh(), set, rev, name, num }; try { localStorage.removeItem(GKEY + RR.EVENTO.id); } catch (e) { } this.save(); }

    /* ---------- Fantasma de la mejor marca (solo en este dispositivo) ---------- */
    saveGhost(id, g, car, time) { try { const n = g.d.length, st = Math.max(1, Math.ceil(n / 7 / 2400)), a = []; for (let i = 0; i < n; i += 7 * st) for (let k = 0; k < 7; k++) a.push(k < 3 ? Math.round(g.d[i + k] * 20) : Math.round(g.d[i + k] * 30000)); const f = new Int32Array(a), out = [f[0], f[1], f[2], f[3], f[4], f[5], f[6]]; for (let i = 7; i < f.length; i++) out.push(i % 7 < 3 ? f[i] - f[i - 7] : f[i]); const b = new Int16Array(out.length - 3); for (let i = 3; i < out.length; i++) b[i - 3] = U.clamp(out[i], -32768, 32767); let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); localStorage.setItem(GKEY + id, JSON.stringify({ o: [f[0], f[1], f[2]], dt: g.dt * st, car, time, b: btoa(s) })); return true; } catch (e) { return false; } }
    loadGhost(id) { try { const o = JSON.parse(localStorage.getItem(GKEY + id)); if (!o) return null; const s = atob(o.b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = new Int16Array(u.buffer), n = (b.length + 3) / 7, d = new Float32Array(n * 7), p = o.o.slice(); for (let i = 0; i < n; i++) { for (let k = 0; k < 7; k++) { const v = i === 0 ? (k < 3 ? null : b[k - 3]) : b[i * 7 + k - 3]; if (k < 3) { if (i) p[k] += v; d[i * 7 + k] = p[k] / 20; } else d[i * 7 + k] = v / 30000; } } return { d, dt: o.dt, car: o.car, time: o.time }; } catch (e) { return null; } }

    /* ---------- Consultas y compras ---------- */
    get car() { return RR.CAR[this.s.car]; }
    get mine() { return this.s.cars[this.s.car]; }
    /** Mejor marca en el evento actual: {time, gates, splits, car, at, res, ruta, n} o null. Sin ruta (versión antigua) no cuenta. */
    get marca() { return this.marcaDe(0); }
    /** La del evento (0) o la de un reto del día. */
    marcaDe(d) { return this.s.ev[RR.Ev.id(d)] || null; }
    owns(id) { return !!this.s.cars[id]; }
    up(id) { const c = this.s.cars[id]; return c ? c.up : blankUp(); }
    buyCar(id) { const c = RR.CAR[id]; if (this.owns(id) || this.s.money < c.price) return false; this.s.money -= c.price; this.s.cars[id] = { up: blankUp(), paint: RR.CARS.indexOf(c) % RR.PAINTS.length }; this.s.car = id; this.save(); return true; }
    selectCar(id) { if (!this.owns(id)) return false; this.s.car = id; this.save(); return true; }
    setPaint(id, p) { if (!this.owns(id)) return; this.s.cars[id].paint = p; this.save(); }
    upCost(id, k) { const l = this.up(id)[k]; return l >= RR.UPGRADES[k].max ? 0 : RR.upgradeCost(RR.CAR[id], l); }
    buyUp(id, k) { if (!this.owns(id)) return false; const c = this.upCost(id, k); if (!c || this.s.money < c) return false; this.s.money -= c; this.s.cars[id].up[k]++; this.save(); return true; }
    medal(t) { const m = RR.MEDALLAS.find(q => t <= q.time); return m ? m.id : 0; }

    /* ---------- Fin de prueba ---------- */
    /** r: {mode, diff, pos, time, style, km, top, drift, air, carId, splits, gates, res, ruta}. Devuelve el desglose de créditos. */
    finish(r) {
      const s = this.s, st = s.stats, out = { lines: [], total: 0, medal: 0, record: false }, add = (label, v) => { v = Math.round(v / 10) * 10; if (v > 0) { out.lines.push([label, v]); out.total += v; } };
      st.km += r.km; st.drift += r.drift || 0; st.air = Math.max(st.air, r.air || 0); st.top = Math.max(st.top, r.top || 0); st.time += r.time;
      if (r.mode === 'carrera') { const w = RR.reward(r.diff, r.pos, r.style); st.races++; add(r.pos === 1 ? 'Victoria' : r.pos + '.º puesto', w.race); add('Estilo (' + U.num(r.style) + ' puntos)', w.style); if (r.pos === 1) st.wins++; if (r.pos <= 3) st.podiums++; const b = s.best[r.diff] || (s.best[r.diff] = { pos: 0, time: 0 }); if (!b.pos || r.pos < b.pos) b.pos = r.pos; if (!b.time || r.time < b.time) b.time = r.time; }
      else {
        const d = r.dia || 0; st.runs++; const id = RR.Ev.id(d), q = r.prueba ? null : this.marcaDe(d), was = q && !d ? this.medal(q.time) : 0, m = out.medal = d ? 0 : this.medal(r.time), mn = m ? RR.MEDALLAS.find(x => x.id === m).name.toLowerCase() : ''; out.prev = q ? q.time : 0;
        add(d ? 'Reto del día completado' : 'Tramo completado', d ? 400 : 300); if (m) add('Medalla de ' + mn, [0, 150, 300, 500][m]); if (m > was) add('Primera vez con ' + mn, [0, 600, 1200, 2500][m]); add('Estilo (' + U.num(r.style) + ' puntos)', Math.min(350, r.style * 0.08));
        const v = !!r.ruta, w = !!q && !!q.ruta; if (q && v && !w) { out.vieja = q.time; out.prev = 0; }      // la primera con repetición sustituye a la antigua aunque sea más lenta
        if (r.prueba) out.prueba = true;      // antes de su día se puede probar un reto, pero no deja marca
        else if (!q || (v === w ? r.time < q.time : v)) { out.record = true; if (q && r.time < q.time) add('Mejor marca personal', 250); s.ev[id] = { time: r.time, gates: r.gates, splits: r.splits.map(x => Math.round(x * 100) / 100), car: r.carId, at: Date.now(), res: r.res, ruta: r.ruta || '', n: (q ? q.n : 0) + 1, ...(d ? { dia: d } : {}) }; } else q.n = (q.n || 0) + 1;
      }
      s.money += out.total; this.save(); return out;
    }
  }
  Career.KEY = KEY; RR.Career = Career;
  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
