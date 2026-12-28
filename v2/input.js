/* HISPANOS RALLY — mandos: teclado, pantalla táctil (botones, volante o deslizar) y mando de consola. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, { clamp } = U;
  const KEYS = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'freno', ArrowDown: 'freno', KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', Space: 'mano', KeyE: 'sube', KeyQ: 'baja' };
  const ONCE = { Escape: 'pausa', KeyP: 'para', KeyR: 'reinicia', KeyF: 'recupera', KeyC: 'camara', KeyM: 'musica' };

  class Input {
    constructor(app) {
      this.app = app; this.k = {}; this.t = { gas: false, freno: false, mano: false, izq: false, der: false, sube: false, baja: false }; this.ptr = new Map(); this.an = 0; this.useAn = false; this.falsas = 0; this.on = false; this.cb = {}; this.wheelA = 0; this.gp = null; this.gpPrev = {}; this.slideO = null;
      addEventListener('keydown', e => {
        if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
        const a = ONCE[e.code]; if (a && !e.repeat) { if (this.fire(a)) e.preventDefault(); }
        const q = KEYS[e.code]; if (q && this.on) { if (!e.isTrusted) this.falsas++; this.k[q] = true; this.touched = false; e.preventDefault(); if (!e.repeat && (q === 'sube' || q === 'baja')) this.fire(q); }
      });
      addEventListener('keyup', e => { const q = KEYS[e.code]; if (q) this.k[q] = false; });
      addEventListener('blur', () => this.clear()); this.buildTouch();
    }
    fire(a) { return this.cb[a] ? this.cb[a]() !== false : false; }
    clear() { this.k = {}; this.ptr.clear(); for (const q in this.t) this.t[q] = false; this.an = 0; this.wheelA = 0; this.slideO = null; this.paintTouch(); }
    /** Coordenadas lógicas del puntero, también con la pantalla girada. */
    pos(e) { if (this.app.dataset.rot === '1') return [e.clientY, innerWidth - e.clientX]; const r = this.app.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    rect(el) { let x = 0, y = 0, q = el; while (q && q !== this.app) { x += q.offsetLeft; y += q.offsetTop; q = q.offsetParent; } return [x, y, el.offsetWidth, el.offsetHeight]; }

    buildTouch() {
      const el = this.el = document.getElementById('tactil');
      el.innerHTML = `<div class="t-dir" id="t-dir"><div class="t-b" data-t="izq">${RR.icon('izq')}</div><div class="t-b" data-t="der">${RR.icon('der')}</div></div>
        <div class="t-rueda" id="t-rueda"><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="48" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="17"/><circle r="48" fill="none" stroke="#fff" stroke-width="11"/><path d="M-48 0H-14M48 0H14M0 48V14" stroke="#fff" stroke-width="10"/><circle r="15" fill="#fff"/><rect x="-6" y="-55" width="12" height="13" fill="#c8202a"/></svg></div>
        <div class="t-desliza" id="t-desliza"><i></i></div>
        <div class="t-ped"><div class="t-b t-mano" data-t="mano"><span>Freno de mano</span></div><div class="t-b t-freno" data-t="freno"><span>Freno</span></div><div class="t-b t-gas" data-t="gas"><span>Gas</span></div></div>
        <div class="t-marcha"><div class="t-b" data-t="baja">−</div><div class="t-b" data-t="sube">+</div></div>`;
      this.btn = [...el.querySelectorAll('[data-t]')]; this.wheel = el.querySelector('#t-rueda'); this.slide = el.querySelector('#t-desliza');
      const down = e => { if (!this.on) return; if (!e.isTrusted) this.falsas++; if (e.target.closest && e.target.closest('button')) return; this.touched = true; const p = this.pos(e); this.ptr.set(e.pointerId, { x: p[0], y: p[1], x0: p[0], y0: p[1], kind: this.kind(p) }); this.evalTouch(true); e.preventDefault(); };
      const move = e => { const q = this.ptr.get(e.pointerId); if (!q) return; const p = this.pos(e); q.x = p[0]; q.y = p[1]; this.evalTouch(); };
      const up = e => { if (this.ptr.delete(e.pointerId)) this.evalTouch(); };
      const hud = document.getElementById('hud'); hud.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      hud.addEventListener('contextmenu', e => e.preventDefault()); hud.addEventListener('touchstart', e => { if (this.on && !(e.target.closest && e.target.closest('button'))) e.preventDefault(); }, { passive: false });
    }
    kind(p) {
      if (this.mode === 'volante') { const r = this.rect(this.wheel), cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2; if (Math.hypot(p[0] - cx, p[1] - cy) < r[2] * 0.85) return 'volante'; }
      if (this.mode === 'deslizar') { const W = this.app.offsetWidth, half = this.swap ? p[0] > W * 0.5 : p[0] < W * 0.5; if (half) return 'deslizar'; }
      return 'boton';
    }
    evalTouch(first) {
      const t = { gas: false, freno: false, mano: false, izq: false, der: false, sube: false, baja: false }; let an = null;
      for (const q of this.ptr.values()) {
        if (q.kind === 'volante') { const r = this.rect(this.wheel), cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, a = Math.atan2(q.x - cx, -(q.y - cy)); if (q.a == null) { q.a = a; q.acc = 0; } q.acc = clamp(q.acc + U.angle(a - q.a), -2.2, 2.2); q.a = a; an = q.acc / 1.55; continue; }
        if (q.kind === 'deslizar') { const D = Math.min(92, this.app.offsetWidth * 0.17); let dx = q.x - q.x0; if (dx > D) { q.x0 = q.x - D; dx = D; } else if (dx < -D) { q.x0 = q.x + D; dx = -D; } an = dx / D; this.slideO = [q.x0, q.y0, dx]; continue; }
        // Botones: el dedo puede resbalar de uno a otro
        let best = null, bd = 1e9; for (const b of this.btn) { if (!b.offsetParent) continue; const r = this.rect(b), m = 16, dx = Math.max(r[0] - q.x, 0, q.x - r[0] - r[2]), dy = Math.max(r[1] - q.y, 0, q.y - r[1] - r[3]), d = Math.hypot(dx, dy); if (d < m && d < bd) { bd = d; best = b; } } if (best) t[best.dataset.t] = true;
      }
      for (const g of ['sube', 'baja']) if (t[g] && !this.t[g]) this.fire(g);
      if (!this.t.mano && t.mano && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { }
      this.t = t; this.useAn = an != null; if (an != null) this.an = clamp(an, -1, 1); else { this.slideO = null; } this.paintTouch();
    }
    paintTouch() { if (!this.btn) return; for (const b of this.btn) { const on = !!this.t[b.dataset.t]; if (b.on !== on) { b.on = on; b.classList.toggle('on', on); } } if (this.slide) { this.slide.style.display = this.slideO ? 'block' : 'none'; if (this.slideO) { this.slide.style.transform = `translate(${this.slideO[0]}px,${this.slideO[1]}px)`; this.slide.firstElementChild.style.transform = `translateX(${this.slideO[2]}px)`; } } }
    config(s, touch) { this.mode = s.steer; this.swap = s.swap; this.autoGas = s.autoGas; this.manual = s.manual; this.el.className = `${touch ? 'si' : 'no'} m-${s.steer} ${s.swap ? 'zurdo' : ''} ${s.autoGas ? 'autogas' : ''} ${s.manual ? 'manual' : ''}`; this.showTouch = touch; }

    pollPad() {
      let g = null; try { const L = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of L) if (p && p.connected && p.buttons.length > 7) { g = p; break; } } catch (e) { return null; } if (!g) return null;
      const b = i => (g.buttons[i] ? g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0) : 0), ax = g.axes[0] || 0, d = Math.abs(ax) < 0.12 ? 0 : (Math.abs(ax) - 0.12) / 0.88 * Math.sign(ax), o = { st: -Math.sign(d) * Math.pow(Math.abs(d), 1.35), gas: b(7), fr: b(6), hb: b(0) || b(1), l: b(14), r: b(15), u: b(12), d: b(13), a: b(0), start: b(9), y: b(3), x: b(2), lb: b(4), rb: b(5) };
      if (o.l) o.st = 1; if (o.r) o.st = -1; const P = this.gpPrev, hit = k => o[k] > 0.5 && !(P[k] > 0.5); if (this.on) { if (hit('start')) this.fire('pausa'); if (hit('y')) this.fire('recupera'); if (hit('x')) this.fire('camara'); if (hit('rb')) this.fire('sube'); if (hit('lb')) this.fire('baja'); } else { if (hit('start') || hit('a')) this.fire('nav-ok'); if (hit('u') || hit('l')) this.fire('nav-prev'); if (hit('d') || hit('r')) this.fire('nav-next'); if (hit('b') || o.hb && !P.hb && !o.a) this.fire('nav-back'); }
      this.gpPrev = o; if (o.gas > 0.1 || o.fr > 0.1 || Math.abs(o.st) > 0.1) this.padUsed = performance.now(); return o;
    }
    /** Valor analógico entero: se mueve solo si cambia de verdad, para no grabar el temblor del dedo. */
    fino(antes, x, tope) { const r = Math.round(x); return r === 0 || Math.abs(r) === tope || Math.abs(x - antes) >= 1 ? r : antes; }
    /** Lee lo que se está pulsando y lo deja en race.raw; la carrera lo suaviza paso a paso y lo graba. */
    update(race) {
      const k = this.k, t = this.t, g = this.pollPad(), v = race.player, R = race.raw || (race.raw = { k: 0, st: 0, gas: 0, fr: 0, hb: 0, man: 0 }), padOn = g && performance.now() - (this.padUsed || -1e9) < 4000, S = RR.QS, Q = RR.QG;
      const dir = (k.izq || t.izq ? 1 : 0) - (k.der || t.der ? 1 : 0), an = R.k;
      if (padOn && !dir && !this.useAn) { R.k = 2; R.st = this.fino(an === 2 ? R.st : 999, g.st * S, S); }
      else if (this.useAn) { R.k = 1; R.st = this.fino(an === 1 ? R.st : 999, -Math.sign(this.an) * Math.pow(Math.abs(this.an), 1.22) * S, S); }
      else { R.k = 0; R.st = dir * S; }
      let gas = k.gas || t.gas ? Q : 0, fr = k.freno || t.freno ? Q : 0, hb = k.mano || t.mano ? 1 : 0; if (padOn) { if (!gas) gas = this.fino(R.gas, g.gas * Q, Q); if (!fr) fr = this.fino(R.fr, g.fr * Q, Q); if (g.hb > 0.3) hb = 1; }
      if (this.autoGas && this.showTouch && !fr && !(hb && v.speed < 1)) gas = Q;
      R.gas = gas; R.fr = fr; R.hb = hb; R.man = this.manual ? 1 : 0;
      if (this.mode === 'volante' && this.showTouch) { const a = -race.mano.s * 88; if (Math.abs(a - this.wheelA) > 0.4) { this.wheelA = a; this.wheel.firstElementChild.style.transform = `rotate(${a.toFixed(1)}deg)`; } }
    }
  }
  RR.Input = Input;

  /* ---------- Iconos propios ---------- */
  const I = {
    izq: '<path d="M15 4 6 12l9 8z"/>', der: '<path d="m9 4 9 8-9 8z"/>', pausa: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>', camara: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4" fill="#000"/>', recoloca: '<path d="M12 4a8 8 0 1 0 7.6 10.5h-2.8A5.4 5.4 0 1 1 12 6.6c1.5 0 2.8.6 3.8 1.6L13 11h8V3l-3.3 3.3A8 8 0 0 0 12 4z"/>',
    ver: '<path d="M6 3.500 20.500 12 6 20.500z"/>', estrella: '<path d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z"/>', reinicia: '<path d="M12 4a8 8 0 1 0 7.6 10.5h-2.8A5.4 5.4 0 1 1 12 6.6c1.500 0 2.800.600 3.800 1.600L13 11h8V3l-3.300 3.300A8 8 0 0 0 12 4z"/>', bandera: '<path d="M4 2h2.600v20H4zM8 3h12l-3 5 3 5H8z"/>', coche: '<path d="M5 11 7 5h10l2 6 2 1.500V19h-3v-2H6v2H3v-6.500zm2.600-.500h8.800L15.500 7.200h-7z"/>', ajustes: '<path d="M3 6h9v2.600H3zM15 4h2.600v6.600H15zM19 6h2v2.600h-2zM3 15.400h3V18H3zM8 13.400h2.600V20H8zM12.500 15.400H21V18h-8.500z"/>', candado: '<path d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2.6 0h4.8V7a2.4 2.4 0 0 0-4.8 0z"/>', moneda: '<circle cx="12" cy="12" r="10"/><path d="M15.6 8.6A4.8 4.8 0 1 0 15.6 15.4" fill="none" stroke="#000" stroke-width="2.4"/>', si: '<path d="m4 12.5 2.8-2.8 3.4 3.4L17.6 5.700l2.800 2.800L10.200 18.700z"/>', completa: '<path d="M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z"/>', girar: '<path d="M4 8h9v13H4zm2.200 2.200v8.600h4.600v-8.600zM14 3a7 7 0 0 1 7 7h-2.400A4.600 4.600 0 0 0 14 5.400V8l-4-3.800L14 .400z"/>', atras: '<path d="M20 10.500H9l4.500-4.700-2.200-2.200L3 12l8.300 8.400 2.200-2.200L9 13.500h11z"/>', copa: '<path d="M6 3h12v2h4c0 4.500-1.800 7-4.800 7.500A6 6 0 0 1 13.500 15v3H17v3H7v-3h3.500v-3a6 6 0 0 1-3.700-2.500C3.800 12 2 9.500 2 5h4zm-1.500 4c.3 1.600.8 2.500 1.700 3A12 12 0 0 1 6 7zm15 0H18a12 12 0 0 1-.2 3c.9-.5 1.400-1.400 1.700-3z"/>', reloj: '<path d="M9 1h6v3H9zM12 5a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zm-1.300 3.500v6h2.600v-6z"/>', llave: '<path d="M21 6.500 17.500 10 14 6.500 17.500 3A6 6 0 0 0 10 10.600L2.500 18.100 5.900 21.500 13.400 14A6 6 0 0 0 21 6.500z"/>'
  };
  RR.icon = (n, c) => `<svg class="ic ${c || ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${I[n] || ''}</svg>`;
})();
