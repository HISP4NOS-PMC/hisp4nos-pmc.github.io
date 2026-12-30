/* HISPANOS RALLY — editor de los mandos táctiles: sitio, tamaño, opacidad, forma y color de cada botón. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, { clamp } = U, M = RR.MANDOS;
  const boton = (a, t, c) => `<button type="button" class="bt ${c || ''}" data-e="${a}"><span>${t}</span></button>`;

  class Editor {
    constructor(G) {
      this.G = G; this.on = false; this.hud = document.getElementById('hud');
      this.mar = document.createElement('div'); this.mar.id = 'ed-m'; this.el = document.createElement('div'); this.el.id = 'ed'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Personalizar los botones'); this.mar.hidden = this.el.hidden = true; G.app.append(this.mar, this.el);
      this.el.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b) return; b.blur(); RR.audio.ui('toca'); this.act(b.dataset.e, b.dataset.v); });
      this.hud.addEventListener('pointerdown', e => { if (this.on) { e.preventDefault(); this.coge(e); } });
      addEventListener('pointermove', e => { if (this.arr && e.pointerId === this.arr.id) this.lleva(e); }, { passive: true });
      for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (this.arr && e.pointerId === this.arr.id) this.suelta(); });
    }

    /* ---------- Entrar y salir ---------- */
    /** Trabaja sobre un borrador: hasta que no se guarda, los ajustes no cambian. */
    abre(fin) {
      const G = this.G, I = G.input; if (this.on) return; this.on = true; this.fin = fin; this.sel = null; this.arr = null; this.y = null; this.era = this.hud.hidden;
      I.borrador = RR.limpiaMandos(G.career.s.set.mandos); this.hud.hidden = false; this.mar.hidden = this.el.hidden = false; G.app.classList.add('edi'); this.fija();
    }
    cierra() { if (!this.on) return; const G = this.G; this.on = false; this.arr = null; G.input.borrador = null; G.input.place(); G.app.classList.remove('edi', 'lleva'); this.hud.hidden = this.era; this.mar.hidden = this.el.hidden = true; const f = this.fin; this.fin = null; if (f) f(); }
    guarda() {
      const G = this.G, I = G.input, B = I.borrador, s = G.career.s.set;
      for (const o of ['h', 'v']) { const D = B[o]; if (!D) continue; const igual = id => { const e = D[id], [x, y] = I.serie(id, o); return Math.abs(e.x - x) < 0.06 && Math.abs(e.y - y) < 0.06 && e.k === 1 && e.o === 1 && !e.c && !e.f; }; if (Object.keys(D).every(igual)) delete B[o]; }
      s.mandos = B.h || B.v ? B : null; G.career.save(); G.input.borrador = null; G.applySettings(); this.cierra(); G.ui.toast('Botones guardados');
    }
    /** Anota el sitio de todos los que se ven, para que mover uno no empuje a los demás. También al girar el móvil. */
    fija() { const I = this.G.input; this.suelta(true); I.place(); for (const q of I.geo) this.apunta(q); I.place(); if (this.sel && !this.q()) this.sel = null; this.pinta(); }

    /* ---------- Datos ---------- */
    q(id) { return this.G.input.geo.find(z => z.id === (id || this.sel)); }
    /** A quién afecta lo que se toque en el panel: al elegido o a todos. */
    quien() { const q = this.sel && this.q(); return q ? [q] : this.G.input.geo; }
    /** Pasa un mando al borrador, medido desde el borde más cercano y como si fuera diestro. */
    apunta(q) { const I = this.G.input, D = I.borrador[I.ori] || (I.borrador[I.ori] = {}), n = v => Math.round(v * 1000) / 1000, x = q.cx <= I.W / 2 ? q.cx : q.cx - I.W, y = q.cy <= I.H / 2 ? q.cy : q.cy - I.H; D[q.cid] = { x: n(I.swap ? -x : x), y: n(y), k: q.k, o: q.o, c: q.c, f: q.f }; }
    /** Aplica los cambios y se queda con el sitio que haya quedado dentro de la pantalla. */
    aplica(L) { const I = this.G.input, ids = L.map(q => q.id); for (const q of L) this.apunta(q); I.place(); for (const id of ids) { const q = this.q(id); if (q) this.apunta(q); } }

    act(a, v) {
      const I = this.G.input, L = this.quien();
      if (a === 'cancela') return this.cierra(); if (a === 'guarda') return this.guarda();
      if (a === 'serie') { const D = I.borrador[I.ori]; for (const q of L) delete D[q.cid]; I.place(); return this.fija(); }
      if (a === 'k') {
        for (const q of L) { const k = clamp(Math.round((q.k + +v) * 10) / 10, 0.6, M[q.cid].max || 1.8), r = k / q.k; if (!this.sel) { q.cx = q.cx <= I.W / 2 ? q.cx * r : I.W - (I.W - q.cx) * r; q.cy = q.cy <= I.H / 2 ? q.cy * r : I.H - (I.H - q.cy) * r; } q.k = k; }      // todos a la vez: se separan desde su esquina y no se pisan
      } else if (a === 'o') for (const q of L) q.o = clamp(Math.round((q.o + +v) * 10) / 10, 0.2, 1); else if (a === 'f') for (const q of L) q.f = +v; else if (a === 'c') for (const q of L) q.c = +v; else return;
      this.aplica(L); this.pinta();
    }

    /* ---------- Arrastrar ---------- */
    en(e) { const I = this.G.input, p = I.pos(e); return [p[0] / I.fs, p[1] / I.fs]; }
    coge(e) {
      if (this.arr) return; const [x, y] = this.en(e); let q = null, b = 1e9; for (const z of this.G.input.geo) { const d = Math.hypot(Math.max(Math.abs(x - z.cx) - z.w / 2, 0), Math.max(Math.abs(y - z.cy) - z.h / 2, 0)), c = Math.hypot((x - z.cx) / z.w, (y - z.cy) / z.h) - (z.id === this.sel ? 0.3 : 0); if (d < 0.7 && d * 10 + c < b) { b = d * 10 + c; q = z; } }
      this.sel = q ? q.id : null; this.arr = q ? { id: e.pointerId, m: q.id, dx: q.cx - x, dy: q.cy - y, x, y, ya: false } : null; this.pinta();
    }
    lleva(e) { const a = this.arr, [x, y] = this.en(e), q = this.q(a.m); if (!q) return this.suelta(); if (!a.ya) { if (Math.hypot(x - a.x, y - a.y) < 0.35) return; a.ya = true; this.G.app.classList.add('lleva'); } q.cx = x + a.dx; q.cy = y + a.dy; this.iman(q); this.aplica([q]); this.marcos(); }
    suelta(mudo) { if (!this.arr) return; this.arr = null; this.G.app.classList.remove('lleva'); if (!mudo) this.pinta(); }
    /** Imán: si queda casi alineado con otro, por el centro o por un borde, se alinea. */
    iman(q) { for (const [c, t] of [['cx', 'w'], ['cy', 'h']]) { let b = 0.34, v = null; for (const z of this.G.input.geo) { if (z.id === q.id) continue; const e = (z[t] - q[t]) / 2; for (const p of [z[c], z[c] - e, z[c] + e]) { const d = Math.abs(q[c] - p); if (d < b) { b = d; v = p; } } } if (v != null) q[c] = v; } }

    /* ---------- Dibujo ---------- */
    /** Recuadros: dorado el elegido, rojo los que se pisan y de puntos los que apenas se ven. Van aparte del botón, que se enseña tal cual quedará. */
    marcos() {
      const L = this.G.input.geo, t = q => (q.id === 'rueda' ? 0.86 : 1), P = new Set(); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.abs(a.cx - b.cx) < (a.w * t(a) + b.w * t(b)) / 2 - 0.1 && Math.abs(a.cy - b.cy) < (a.h * t(a) + b.h * t(b)) / 2 - 0.1) { P.add(a.id); P.add(b.id); } }
      this.pisan = P.size; this.mar.innerHTML = L.map(q => { const c = q.id === this.sel ? 'sel' : '', p = P.has(q.id) ? 'pisa' : '', m = c ? 0.32 : p ? 0.1 : 0; return c || p || q.o < 0.55 ? `<i class="${c} ${p} ${q.f || q.id === 'rueda' ? 'red' : ''}" style="left:${(q.cx - q.w / 2 - m).toFixed(2)}em;top:${(q.cy - q.h / 2 - m).toFixed(2)}em;width:${(q.w + 2 * m).toFixed(2)}em;height:${(q.h + 2 * m).toFixed(2)}em"></i>` : ''; }).join('');
    }
    pinta() {
      this.marcos(); const I = this.G.input, L = this.quien(), s = this.sel && this.q(), v = p => (L.every(q => q[p] === L[0][p]) ? L[0][p] : null), pc = x => (x == null ? 'Varios' : Math.round(x * 100) + ' %'), tope = q => M[q.cid].max || 1.8, rueda = s && s.id === 'rueda';
      const paso = (n, p, a, b) => `<div class="e-f"><span>${n}</span><button type="button" data-e="${p}" data-v="-0.1" aria-label="${n}: menos" ${a ? 'disabled' : ''}>−</button><b>${pc(v(p))}</b><button type="button" data-e="${p}" data-v="0.1" aria-label="${n}: más" ${b ? 'disabled' : ''}>+</button></div>`;
      this.el.innerHTML = `<div class="e-t"><b>${s ? M[s.id].n : 'Todos los botones'}</b><small>${I.ori === 'v' ? 'En vertical' : 'En horizontal'}</small></div>
        <div class="e-g">${paso('Tamaño', 'k', L.every(q => q.k <= 0.6), L.every(q => q.k >= tope(q)))}${paso('Opacidad', 'o', L.every(q => q.o <= 0.2), L.every(q => q.o >= 1))}
        <div class="seg" role="group" aria-label="Forma">${['Cuadrados', 'Redondos'].map((n, i) => `<button type="button" class="${!rueda && v('f') === i ? 'on' : ''}" data-e="f" data-v="${i}" ${rueda ? 'disabled' : ''}>${s ? n.slice(0, -1) : n}</button>`).join('')}</div>
        <div class="e-c" role="group" aria-label="Color">${RR.TINTES.map(([n, c], i) => `<button type="button" class="${v('c') === i ? 'on' : ''}" data-e="c" data-v="${i}" aria-label="${n}" style="--x:${c || 'linear-gradient(135deg,#fff6e0 48%,#10111400 48% 52%,#6fd07a 52%)'}"></button>`).join('')}</div></div>
        <p class="${this.pisan ? 'mal' : ''}">${this.pisan ? 'Hay botones que se pisan. Sepáralos para no pulsar el que no es.' : s ? 'Arrástralo a su sitio. Toca fuera para cambiarlos todos a la vez.' : 'Arrastra cada botón a su sitio. Toca uno para cambiar solo ese.'}</p>
        <div class="e-a">${boton('serie', 'Restablecer')}${boton('cancela', 'Cancelar')}${boton('guarda', 'Guardar', 'oro')}</div>`;
      this.sitio();
    }
    /** El panel se pone donde menos mandos tape. */
    sitio() {
      const I = this.G.input, h = this.el.offsetHeight / I.fs, w = this.el.offsetWidth / I.fs, x = (I.W - w) / 2, max = Math.max(0.5, I.H - h - 0.5), ini = clamp(I.ori === 'v' ? 4.6 : 0.8, 0.5, max), tapa = y => I.geo.reduce((s, q) => s + Math.max(0, Math.min(x + w, q.cx + q.w / 2) - Math.max(x, q.cx - q.w / 2)) * Math.max(0, Math.min(y + h, q.cy + q.h / 2) - Math.max(y, q.cy - q.h / 2)), 0);
      let y = this.y == null ? ini : clamp(this.y, 0.5, max), b = tapa(y); if (b > 0.01) for (let t = 0.5; t <= max; t += 0.5) { const c = tapa(t) + Math.abs(t - ini) * 0.002; if (c < b - 1e-6) { b = c; y = t; } } this.y = y; this.el.style.top = y.toFixed(2) + 'em';
    }
  }
  RR.Editor = Editor;
})();
