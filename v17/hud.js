/* HISPANOS RALLY — marcador: crono, notas con velocidad de paso, mapa de lo que viene, velocidad, daños y avisos. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, { clamp, lerp, sat } = U, $ = s => document.querySelector(s);

  /* ---------- Señales de las notas ---------- */
  function arrow(n) {                                                     // flecha que gira según la dureza de la curva
    const deg = n.t === 'horquilla' ? 178 : [0, 138, 108, 82, 58, 38, 20][n.sev], a = deg * Math.PI / 180, R = lerp(26, 11, deg / 180), s = n.dir > 0 ? -1 : 1, y1 = 56 + deg * 0.02, cx = 50 + s * R, ex = cx - s * R * Math.cos(a), ey = y1 - R * Math.sin(a), dx = s * Math.sin(a), dy = -Math.cos(a), L = Math.max(5, 34 - deg * 0.16), tx = ex + dx * L, ty = ey + dy * L, off = clamp((tx + 50) / 2 - 50, -14, 14), h = 13;
    return `<g transform="translate(${-off} ${n.t === 'horquilla' ? 4 : 0})"><path d="M50 80V${y1}A${R} ${R} 0 0 ${s > 0 ? 1 : 0} ${ex.toFixed(1)} ${ey.toFixed(1)}L${(tx - dx * 2).toFixed(1)} ${(ty - dy * 2).toFixed(1)}" fill="none" stroke="currentColor" stroke-width="12"/><path d="M${(tx + dx * h).toFixed(1)} ${(ty + dy * h).toFixed(1)}L${(tx - dy * h).toFixed(1)} ${(ty + dx * h).toFixed(1)}L${(tx + dy * h).toFixed(1)} ${(ty - dx * h).toFixed(1)}Z" fill="currentColor"/></g>`;
  }
  const OTHER = { salto: '<path d="M12 74h26l20-24v24h30" fill="none" stroke="currentColor" stroke-width="10"/><path d="M44 34c14-14 26-12 38-2l5-7 3 24-23-4 7-6c-9-6-16-7-24 1z" fill="currentColor"/>', rasante: '<path d="M8 72c22 0 24-34 42-34s20 34 42 34" fill="none" stroke="currentColor" stroke-width="11"/>', vado: '<path d="M10 40c9 0 9 8 20 8s11-8 20-8 9 8 20 8 11-8 20-8M10 62c9 0 9 8 20 8s11-8 20-8 9 8 20 8 11-8 20-8" fill="none" stroke="currentColor" stroke-width="10"/>', baches: '<path d="M6 66c8 0 8-22 16-22s8 22 16 22 8-22 16-22 8 22 16 22 8-22 16-22 5 10 8 14" fill="none" stroke="currentColor" stroke-width="10"/>', cuidado: '<path d="M43 18h14l-3 40h-8zM43 66h14v14H43z" fill="currentColor"/>' };
  const NUM = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'], lado = d => (d > 0 ? 'izquierda' : 'derecha');
  const label = n => (n.t === 'curva' ? n.sev + (n.long ? ' larga' : '') : n.t === 'horquilla' ? 'Horquilla' : n.t === 'salto' ? 'Salto' : n.t === 'rasante' ? 'Rasante' : n.t === 'vado' ? 'Vado' : n.t === 'baches' ? 'Baches' : 'Cuidado ' + lado(n.dir));
  const spoken = n => (n.t === 'curva' ? `${lado(n.dir)} ${NUM[n.sev]}${n.long ? ' larga' : ''}` : n.t === 'horquilla' ? 'horquilla ' + lado(n.dir) : n.t === 'firme' ? 'cambia a ' + RR.SURF[n.surf].name.toLowerCase() : label(n).toLowerCase());
  const sign = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${n.t === 'curva' || n.t === 'horquilla' ? arrow(n) : OTHER[n.t] || ''}</svg>`;
  /** Silueta del tramo para los menús. */
  RR.routeSVG = function (T, w, h, pad) { const P = T.minimap; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, -p[0]); x1 = Math.max(x1, -p[0]); z0 = Math.min(z0, -p[1]); z1 = Math.max(z1, -p[1]); } const k = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (z1 - z0)), f = p => [(w - (x1 - x0) * k) / 2 + (-p[0] - x0) * k, (h - (z1 - z0) * k) / 2 + (-p[1] - z0) * k], d = P.map((p, i) => { const q = f(p); return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(''); return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>`; };

  class Hud {
    constructor() { for (const [k, id] of [['el', 'hud'], ['prog', 'h-prog'], ['tag', 'h-tag'], ['time', 'h-time'], ['delta', 'h-delta'], ['nota', 'h-nota'], ['map', 'h-mapa'], ['vel', 'h-vel'], ['msg', 'h-aviso'], ['big', 'h-grande'], ['pts', 'h-puntos'], ['dr', 'h-derrape'], ['dan', 'h-dan'], ['sal', 'h-salir'], ['dic', 'h-dice'], ['uv', 'h-uvas'], ['sig', 'h-salta']]) this[k] = $('#' + id); this.prog = this.prog.firstElementChild; this.mar = this.vel.querySelector('.mar'); this.num = this.vel.querySelector('.num'); this.uni = this.vel.querySelector('span i'); this.rpm = this.vel.querySelector('u i'); this.dan = this.dan.firstElementChild; this.c = {}; this.mx = this.map.getContext('2d'); }
    text(k, el, v) { if (this.c[k] !== v) { this.c[k] = v; el.textContent = v; } }
    cls(k, el, v) { if (this.c[k] !== v) { this.c[k] = v; el.className = v; } }
    start(race, set, touch) {
      this.race = race; this.set = set; this.T = race.T; this.c = {}; this.shown = ''; this.acc = 0; this.pt = 0; this.hist = new Set(); this.touch = touch; this.pts.innerHTML = ''; this.nota.innerHTML = ''; this.dn = -1; this.mordido = 0; this.boc = null; this.uv.className = this.sig.className = ''; for (const e of [this.msg, this.big, this.dr, this.delta, this.dic]) { e.className = ''; } this.delta.textContent = ''; this.perfil = RR.perfil(race.T, race.player.p, 0.97); this.uni.textContent = set.units === 'mph' ? 'mph' : 'km/h';
      this.tag.firstElementChild.textContent = race.rep ? 'Repetición' : race.free ? (race.dia ? RR.RETO[race.dia].name : 'Evento') : RR.DIFFS[race.o.diff].name; this.el.classList.remove('cine'); this.el.classList.toggle('claro', !!race.dia && RR.RETO[race.dia].luz === 'niebla'); this.sal.textContent = touch && !set.autoGas ? 'Pisa el gas para salir' : touch ? 'Toca para salir' : 'Pulsa W para salir'; this.layout();
    }
    layout() { this.ver = this.el.parentElement.classList.contains('ver'); const dpr = Math.min(window.devicePixelRatio || 1, 2), c = this.map; this.mw = c.clientWidth || 120; c.width = c.height = Math.round(this.mw * dpr); this.dpr = dpr; this.acc = 1; }
    update(dt) {
      const r = this.race, v = r && r.player, me = r && r.me; if (!r) return; const p = clamp(me.prog / r.total, 0, 1); this.text('t', this.time, U.time(me.done ? me.time : r.state === 'parrilla' || r.state === 'cuenta' ? 0 : r.t)); this.prog.style.transform = `scaleX(${p.toFixed(4)})`;
      const falta = Math.max(0, Math.round((r.total - me.prog) / 10) * 10), pos = r.rep ? r.rep.name : r.free ? (r.board && r.board.length && me.pos && r.gate ? `Puesto ${me.pos}` : '') : `Puesto ${me.pos} de ${r.cars.length}`; this.text('tg', this.tag.lastElementChild, pos && this.ver ? pos : (pos ? pos + ', ' : '') + (me.done ? 'meta' : `${pos ? 'faltan' : 'Faltan'} ${U.num(falta)} m`));
      if ((this.pt = (this.pt || 0) - dt) > 0) { /* aviso de puerta en pantalla */ } else if (r.free) { if (r.delta != null && !me.done) { this.text('d', this.delta, U.delta(r.delta) + (r.contra ? '  ' + r.contra : '')); this.cls('dk', this.delta, r.delta <= 0 ? 'ok' : 'mal'); } }
      else if ((this.gapT = (this.gapT || 0) - dt) < 0 && r.order) { this.gapT = 0.4; const i = r.order.indexOf(me), a = i > 0 ? r.order[i - 1] : r.order[1]; if (a) { const g = Math.abs(a.prog - me.prog) / Math.max(6, (i > 0 ? me : a).v.speed); this.text('d', this.delta, r.t > 2 ? `${i > 0 ? '−' : '+'}${Math.min(99, g).toFixed(1).replace('.', ',')} s  ${a.name}` : ''); } }
      if ((this.acc += dt) > 0.045) { this.acc = 0; this.drawMap(); if (!r.tr && !r.at) this.pace(r, v); else if (this.shown) { this.nota.innerHTML = ''; this.shown = ''; } const mph = this.set.units === 'mph', k = sat(v.rpm / (v.p.red * 1.02)); this.text('n', this.num, Math.round(Math.abs(v.vf) * (mph ? 2.237 : 3.6))); this.text('g', this.mar, v.rev ? 'R' : v.hold ? 'N' : v.gear); this.rpm.style.transform = `scaleX(${k.toFixed(3)})`; this.cls('rk', this.rpm, k > 0.92 ? 'rojo' : ''); const d = clamp(1 - v.dmgTotal, 0, 1); if (Math.abs(d - (this.c.dm == null ? 9 : this.c.dm)) > 0.01) { this.c.dm = d; this.dan.style.transform = `scaleY(${d.toFixed(2)})`; this.dan.style.background = d > 0.65 ? '' : d > 0.35 ? '#ffb02e' : '#ff4b3e'; } }
      const tr = r.tr; if (this.boc) this.boc.t += dt; const q = this.boc ? (this.boc.t < 5 ? this.boc.t : -1) : tr && tr.f === 3 ? tr.tf - RR.TRAMPA.RUGE : -1; if (q >= 0 || this.dn >= 0) this.dragon(q);
      const D = r.drift, on = D.p > 90; if (on) this.text('dr', this.dr.firstElementChild, U.num(D.p)); this.cls('don', this.dr, on ? 'si' : ''); this.cls('sal', this.sal, r.state === 'parrilla' && r.free && !r.rep ? 'si' : '');
      const aw = r.away, w = r.state !== 'carrera' ? '' : aw && !aw.back ? `Fuera de pista. Vuelves en ${aw.left.toFixed(1).replace('.', ',')} s${r.free ? ' (+3 s)' : ''}` : me.wrong > 1.2 ? 'Dirección contraria' : ''; if (w || this.c.w) { this.c.w = w; if (w) { clearTimeout(this.mt); this.text('msg', this.msg, w); this.msg.className = 'si mal'; } else this.msg.className = ''; }
    }
    /** Las uvas de Nochevieja: n comidas (0 las saca enteras, −1 las quita). */
    uvas(n) {
      const e = this.uv; if (n < 0) { e.className = ''; return; } if (!n) { e.lastElementChild.innerHTML = '<i></i>'.repeat(12); e.className = 'si'; return; }
      const L = e.querySelectorAll('i'); for (let i = 0; i < n && i < L.length; i++) if (!L[i].className) L[i].className = 'ya';
    }
    /** Bocadillo de otro personaje: L son sus dos líneas. */
    bocadillo(L, clase) { this.boc = { L, t: 0, c: clase || '' }; this.dn = -1; }
    escribe(L, clase) { const e = this.dic, w = t => t.split(' ').map(p => `<s>${[...p].map(c => `<i>${U.esc(c)}</i>`).join('')}</s>`).join(' '); e.innerHTML = `<span>${w(L[0])}</span><b>${w(L[1])}</b>`; e.setAttribute('aria-label', L.join(' ')); e.className = 'si ' + (clase || ''); this.dl = e.querySelectorAll('i'); this.dn = 0; }
    /** Bocadillo del dragón: las letras van saliendo una a una. q: segundos que lleva hablando; negativo, callado. */
    dragon(q) {
      const e = this.dic; if (q < 0) { this.dn = -1; e.className = ''; return; }
      if (this.dn < 0) this.escribe(this.boc ? this.boc.L : RR.TRAMPA.FRASE, this.boc && this.boc.c);
      const n = Math.min(this.dl.length, Math.floor(q * 19)); while (this.dn < n) this.dl[this.dn++].className = 'v';
    }
    /** Mapa: solo la carretera que viene, girada con el coche. */
    drawMap() {
      const x = this.mx, r = this.race, T = r.T, v = r.player, W = this.mw, i0 = v.hint, hd = Math.atan2(v.R[2], v.R[8]); this.hd = this.hd == null ? hd : this.hd + U.angle(hd - this.hd) * 0.35; const c = Math.cos(this.hd), s = Math.sin(this.hd), K = W / 190, X = (a, b) => { const dx = a - v.x, dz = b - v.z; return [W / 2 - (dx * c - dz * s) * K, W * 0.86 - (dx * s + dz * c) * K]; };
      x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); x.clearRect(0, 0, W, W); x.lineJoin = x.lineCap = 'round'; const line = (w, st) => { x.beginPath(); for (let q = -10; q <= 118; q += 2) { const i = T.wrap(i0 + q), p = X(T.x[i], T.z[i]); q > -10 ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.lineWidth = w; x.strokeStyle = st; x.stroke(); }; const rama = (w, st) => { if (r.atajos && !r.at) for (const A of r.atajos) for (const Z of [A, A.fin2]) { const e = Z === A ? 0 : A.n - 1, u = (Z === A ? A.s0 : A.sitio.sale) / T.DS - i0; if (u < -30 || u > 118) continue; x.beginPath(); for (let k = 0; k <= 34; k += 2) { const i = Z === A ? k : e - k, p = X(Z.x[i], Z.z[i]); k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.lineWidth = w; x.strokeStyle = Z === A ? st || RR.AMBIENTES[A.sitio.id].tono : st || '#fff6e066'; x.stroke(); } }; rama(7, '#101114b0'); line(8, '#101114b0'); rama(3.4); line(4, '#fff6e0');
      for (const g of T.gates) { const q = g.i - i0; if (q < 0 || q > 118) continue; const p = X(T.x[g.i], T.z[g.i]); x.beginPath(); x.arc(p[0], p[1], 4, 0, 7); x.fillStyle = '#e4b04a'; x.fill(); } { const f = Math.round(T.finishS / T.DS) - i0; if (f >= 0 && f < 118) { const i = i0 + f, p = X(T.x[i], T.z[i]); x.fillStyle = '#fff6e0'; x.fillRect(p[0] - 5, p[1] - 5, 10, 10); x.fillStyle = '#101114'; x.fillRect(p[0] - 5, p[1] - 5, 5, 5); x.fillRect(p[0], p[1], 5, 5); } }
      for (const g of r.sombras || []) if (g.on) { const p = X(g.p.x, g.p.z); if (p[1] < W && p[1] > 0) { x.beginPath(); x.arc(p[0], p[1], 3, 0, 7); x.fillStyle = g.c; x.fill(); x.lineWidth = 1; x.strokeStyle = '#101114'; x.stroke(); } }
      for (const o of r.cars) if (!o.me) { const p = X(o.v.x, o.v.z); if (p[1] < W && p[1] > 0) { x.beginPath(); x.arc(p[0], p[1], 3.4, 0, 7); x.fillStyle = '#7fb7ff'; x.fill(); } } x.fillStyle = '#ff3b3b'; x.beginPath(); x.moveTo(W / 2, W * 0.86 - 9); x.lineTo(W / 2 + 6.5, W * 0.86 + 7); x.lineTo(W / 2, W * 0.86 + 3); x.lineTo(W / 2 - 6.5, W * 0.86 + 7); x.fill();
    }
    /** Nota en curso: curva, velocidad de paso, distancia y aviso de frenada. */
    pace(r, v) {
      if (!this.set.notes) { if (this.shown) { this.nota.innerHTML = ''; this.shown = ''; } return; }
      const T = r.T, s = r.me.prog + T.startS, look = clamp(v.speed * 4.4, 100, 240), o = []; if (r.state !== 'meta') for (const n of T.notes) { if (n.t === 'firme' || n.e < s) continue; if (n.s - s > look) break; o.push(n); if (o.length > 1) break; }
      const n = o[0], m = o[1], key = n ? n.s + '|' + (m ? m.s : '') : ''; if (key !== this.shown) { this.shown = key; this.nota.innerHTML = n ? `${sign(n)}<span>${U.esc(label(n))}</span><span class="vt"></span><span class="me"></span>${m ? `<span class="sig">${sign(m)}</span>` : ''}` : ''; this.vt = this.nota.querySelector('.vt'); this.me = this.nota.querySelector('.me'); this.c.vt = this.c.me = null; if (n) { let k = 1e9; const a = Math.round(n.s / T.DS), b = Math.min(T.n - 1, Math.round(n.e / T.DS)); for (let i = a; i <= b; i++) k = Math.min(k, this.perfil.paso[i]); this.vk = k; } }
      if (n) { const mph = this.set.units === 'mph', lim = this.perfil.v[clamp(v.hint + 2, 0, T.n - 1)], fr = v.vf > lim * 1.07 && v.vf > this.vk * 1.05, vv = Math.round(this.vk * (mph ? 2.237 : 3.6) / 5) * 5, d = Math.round((n.s - s) / 5) * 5; this.text('vt', this.vt, this.vk > v.p.vmax * 0.93 ? 'A fondo' : `${fr ? 'Frena a ' : ''}${vv} ${mph ? 'mph' : 'km/h'}`); this.text('me', this.me, d > 0 ? d + ' m' : 'ya'); this.cls('nf', this.nota, fr ? 'fr' : ''); }
      if (r.state === 'carrera' && RR.audio.voiceOn && !r.rep) { const lead = clamp(v.speed * 3.0, 55, 150), q = T.notes.find(z => z.s - s > 4 && z.s - s < lead && !this.hist.has(z)); if (q) { this.hist.add(q); let t = spoken(q); const nx = T.notes[T.notes.indexOf(q) + 1]; if (nx && nx.s - q.e < 22 && !this.hist.has(nx)) { t += ' y ' + spoken(nx); this.hist.add(nx); } RR.audio.speak(t); } }
    }
    say(t, k, ms) { clearTimeout(this.mt); this.c.msg = t; this.c.w = ''; this.msg.textContent = t; this.msg.className = 'si ' + (k || ''); this.mt = setTimeout(() => { this.msg.className = ''; }, ms || 1700); }
    /** Paso por puerta: ocupa la línea de la diferencia un momento. */
    paso(t, k) { this.pt = 2.2; this.c.d = this.c.dk = null; this.delta.textContent = t; this.delta.className = k; }
    /** Tapa la pantalla de golpe con un color y la destapa poco a poco. */
    velo(c, s) { const v = this.vl || (this.vl = $('#h-velo')); v.style.background = c; v.style.transition = 'none'; v.style.opacity = 1; void v.offsetWidth; v.style.transition = `opacity ${s}s ease-in`; v.style.opacity = 0; }
    huge(t, k) { const b = this.big; b.className = ''; b.textContent = t; void b.offsetWidth; b.className = 'si ' + (k || ''); }
    points(p, l) { const d = document.createElement('div'); d.innerHTML = `<b>+${U.num(p)}</b> ${U.esc(l)}`; this.pts.prepend(d); while (this.pts.children.length > 3) this.pts.lastChild.remove(); setTimeout(() => d.remove(), 2200); }
  }
  RR.Hud = Hud;
})();
