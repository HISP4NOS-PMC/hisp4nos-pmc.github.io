/* HISPANOS RALLY — arranque, bucle principal y paso entre menús, carreras y resultados. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, $ = s => document.querySelector(s), frame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });

  class Game {
    constructor() { this.app = $('#app'); this.career = new RR.Career(); this.career.load(); this.tablas = RR.tablas(); this.tabla = this.tablas[0]; this.dia = 0; this.ghs = {}; this.leidas = Date.now(); this.prueba = +(/[?&]reto=(\d)/.exec(location.search) || [])[1] || 0; this.state = 'arranque'; this.last = 0; this.lvl = 0; this.fk = 0; this.touch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches); }
    async boot(prog) {
      this.view = new RR.View($('#lienzo')); this.input = new RR.Input(this.app); this.hud = new RR.Hud(); this.ui = new RR.UI(this); this.editor = new RR.Editor(this); this.carga = $('#carga'); this.prog = prog;
      for (const [k, i] of [['reinicia', 'reinicia'], ['camara', 'camara'], ['pausa', 'pausa']]) $(`#h-boton [data-h=${k}]`).innerHTML = RR.icon(i); $('#h-der').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) { b.blur(); this.input.fire(b.dataset.h); } });
      const cb = this.input.cb, V = () => this.race && this.race.player; cb.para = () => { if (this.state === 'repeticion') this.para(); else return cb.pausa(); }; cb.pausa = () => { if (this.editor.on) this.editor.cierra(); else if (this.state === 'carrera') this.pause(); else if (this.state === 'pausa') this.resume(); else if (this.state === 'repeticion') this.sal('evento'); else if (this.state === 'menu') this.ui.back(); else return false; };
      cb.recupera = () => { const r = this.race; if (this.state !== 'carrera' || r.state !== 'carrera') return false; r.pide(4); }; cb.reinicia = () => { if (this.state === 'repeticion' && !this.busy) this.repite(this.rep.o); else if ((this.state === 'carrera' || this.state === 'resultado') && !this.busy) { this.ui.close(); this.restart(); } else return false; };
      cb.camara = () => { if (this.state === 'repeticion') { this.view.camMode = (this.view.camMode + 1) % RR.CAMS.length; this.view.cy = null; this.hud.say('Cámara ' + RR.CAMS[this.view.camMode].name.toLowerCase(), '', 900); if (this.rep.p) this.view.raceFrame(0, true); return; } if (this.state !== 'carrera') return false; const s = this.career.s.set; s.cam = (s.cam + 1) % RR.CAMARAS; this.view.camMode = s.cam; this.view.cy = null; this.hud.say('Cámara ' + RR.CAMS[s.cam].name.toLowerCase(), '', 900); this.career.save(); }; cb.musica = () => { const s = this.career.s.set; s.musicOn = !s.musicOn; this.career.save(); this.applySettings(); this.ui.toast(s.musicOn ? 'Música activada' : 'Música desactivada', 1200); };
      cb.sube = () => { if (V() && this.state === 'carrera') this.race.pide(1); }; cb.baja = () => { if (V() && this.state === 'carrera') this.race.pide(2); }; cb['nav-ok'] = () => { const a = document.activeElement; if (a && a !== document.body) a.click(); else this.ui.move(1); }; cb['nav-next'] = () => this.ui.move(1); cb['nav-prev'] = () => this.ui.move(-1); cb['nav-back'] = () => { if (this.editor.on) this.editor.cierra(); else if (this.state === 'repeticion') this.sal('evento'); else this.ui.back(); };
      addEventListener('keydown', e => { if (e.code === 'Space' && this.state === 'repeticion' && this.ui.capa.hidden) { e.preventDefault(); this.para(); } if (e.code === 'Enter' && this.state === 'resultado' && this.ui.capa.hidden && document.activeElement === document.body) { e.preventDefault(); this.restart(); } });
      const wake = () => { RR.audio.lento = this.view.soft; RR.audio.init(); }; for (const e of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(e, wake, { passive: true }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.saltaFinal(), { passive: true });
      addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; this.applySettings(); this.ui.again(); } }, { passive: true, once: true }); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250)); document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 120));
      document.addEventListener('visibilitychange', () => { const h = document.hidden; RR.audio.setHidden(h); if (!h && this.state === 'menu') this.refresca(60000); if (h && this.state === 'carrera') this.pause(); if (h && this.state === 'repeticion' && !this.rep.p) this.para(); if (!h) this.last = 0; }); this.view.onLost = () => { if (this.state === 'carrera') this.pause(); }; this.view.onRestored = () => this.rebuild();
      prog(0.52, 'Trazando el tramo'); await frame(); this.T = RR.buildTrack(RR.TRAMO); this.T.trampa = RR.buildTrampa(this.T); this.resize(); this.applySettings(); this.sb = new RR.Sombras(this.T, (o, r) => { if (!RR.Ruta.bien(o, r)) this.tab(o.dia).anula(o); this.ui.revisada(o); }); this.som = new Map(); await this.world(0.55, 0.96); this.state = 'menu'; this.view.look('jugar'); this.showCar(); this.view.cur = this.view.shot.slice(); this.ui.show('jugar'); this.view.menuFrame(0.016); this.view.warm(); prog(1); await frame(); this.carga.classList.add('fuera'); this.prepara(); for (const d in this.tablas) this.tablas[d].subs.push(() => { this.prepara(); if (this.state === 'menu' && ['jugar', 'evento'].includes(this.ui.name) && !(document.activeElement && document.activeElement.id === 'o-txt')) this.ui.again(); });
      addEventListener('storage', e => { if (e.key === RR.Career.KEY && e.newValue && this.career.otra(e.newValue) && this.state === 'menu' && !this.busy) { this.applySettings(); this.showCar(); if (this.ui.capa.hidden) this.ui.again(); } });      // el juego abierto en dos pestañas
      setInterval(() => { if (this.state === 'menu' && !document.hidden) this.refresca(240000); }, 30000); setTimeout(() => this.pasados(), 900);
      if (this.sinGPU && !this.career.s.seen.gpu) { this.career.s.seen.gpu = 1; this.career.save(); this.ui.dialog('<h2>Puede ir lento</h2><p>Tu navegador no está usando la tarjeta gráfica. Busca «aceleración» en los ajustes del navegador, activa la aceleración por hardware o de gráficos y reinícialo.</p><p class="gris">Mientras tanto, el juego usa la calidad baja.</p><button type="button" class="bt oro" data-a="cerrar"><span>Entendido</span></button>'); }
      this.cloud(); requestAnimationFrame(t => this.loop(t));
    }
    /** Tabla del evento (0) o de un reto. */
    tab(d) { return this.tablas[d || 0]; }
    /** Reto que toca enseñar: el de hoy, el que pida la dirección con ?reto=n o el próximo. on: se puede correr · prueba: antes de su día, con la clave de la organización y sin dejar marca. */
    actual() { const h = Ev.retoHoy(), p = this.prueba && RR.RETO[this.prueba]; if (p && p !== h && Ev.estadoReto(p) === 'antes') return { R: p, on: this.antes(p.n), prueba: this.antes(p.n) }; if (h) return { R: h, on: true }; const x = Ev.retoProximo(); return x ? { R: x, on: false } : null; }
    /** Reto que aún no ha llegado pero está abierto porque se ha puesto la clave. */
    antes(d) { return !!(this.llave && d && Ev.estadoReto(RR.RETO[d]) === 'antes'); }
    /** Comprueba la clave de la organización; vale hasta cerrar la página. */
    clave(t) { t = String(t).trim(); let x = 'hispanos·' + t; for (let i = 0; i < 4000; i++) x = U.hash(x + '·' + i) + '·' + t; return this.llave = U.hash(x) === 3155206627; }
    abierto(d) { return !d || Ev.estadoReto(RR.RETO[d]) === 'hoy' || this.antes(d); }
    /** Vuelve a leer las marcas publicadas sin recargar la página, si hace más de ms que se leyeron. */
    refresca(ms) {
      const t = Date.now(); if (this.leyendo || t - this.leidas < ms) return; this.leyendo = true; const s = document.createElement('script'), fin = ok => { s.remove(); this.leyendo = false; if (!ok) return; this.leidas = Date.now(); let c = false; for (const d in this.tablas) c = this.tablas[d].relee() || c; if (c) this.pasados(); };
      s.src = 'js/marcas.js?t=' + Math.floor(t / 1000); s.onload = () => fin(true); s.onerror = () => { this.leidas = t; fin(false); }; document.body.append(s);
    }
    /** ¿Te ha adelantado alguien desde la última vez que miraste? Avisa en el menú, con el botón para ir a por él. */
    pasados() {
      if (this.state !== 'menu' || this.ui.name !== 'jugar' || !this.ui.capa.hidden || this.busy) return; const C = this.career, S = C.s.seen.tabla || (C.s.seen.tabla = {}), q = this.actual(), k = Ev.clave(C.s.name); let aviso = null, c = false;
      for (const d of [0, q && q.on && !q.prueba ? q.R.n : 0]) {
        const m = C.marcaDe(d); if (aviso || !m || !this.ui.cuenta(d) || (d ? !this.abierto(d) : Ev.estado() === 'cerrado')) continue;
        const A = this.tab(d).validas.filter(o => o.key !== k && o.time < m.time), a = S['t' + d], L = A.map(o => o.key).join(); if (a && a.k === L && a.m === m.time) continue;
        const V = a ? a.k.split(',') : A.filter(o => !(o.at > m.at)).map(o => o.key), N = A.filter(o => !V.includes(o.key));      // la primera vez, solo quien corrió después que tú
        if (N.length) aviso = { d, N, m, primero: N.length === A.length }; S['t' + d] = { k: L, m: m.time }; c = true;
      }
      if (c) C.save(); if (aviso) this.ui.d_pasado(aviso);
    }
    /** Cuenta y base de datos de la página, si las hay: clasificación compartida y copia de la partida. */
    async cloud() { try { if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), org = user ? await user.canEdit().catch(() => false) || await user.isOwner().catch(() => false) : false; this.tabla.conecta(db, org || this.tabla.puede); if (org) for (const d in this.tablas) this.tablas[d].puede = true; if (this.state === 'menu') this.ui.again(); if (db && user) await this.career.connect(db, await user.id(), () => { if (this.state === 'menu') { this.applySettings(); this.showCar(); this.ui.again(); } }); } catch (e) { } }
    async world(a, b) { this.view.setQuality(this.quality()); await this.view.loadWorld(this.T, async (k, m) => { this.prog(U.lerp(a, b, k), m); await frame(); }); }
    async rebuild() { if (this.busy) return; this.busy = true; this.prog(0.05, 'Cambiando la calidad'); this.carga.classList.remove('fuera'); await frame(); this.ui.close(); await this.world(0.05, 0.98); this.race = null; this.cierraRep(); RR.audio.stopRace(true); $('#hud').hidden = true; this.input.on = false; this.state = 'menu'; this.showCar(); const n = this.ui.name; this.ui.show(['jugar', 'evento', 'garaje', 'mejoras', 'ajustes'].includes(n) ? n : 'jugar'); this.view.enterMenu(true); this.view.menuFrame(0.016); this.carga.classList.add('fuera'); this.busy = false; this.last = 0; }

    /* ---------- Pantalla y ajustes ---------- */
    portrait() { return innerHeight > innerWidth * 1.02; }
    canFull() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }
    async fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { const e = document.documentElement; await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen()); } } catch (e) { this.ui.toast('Este dispositivo no permite la pantalla completa'); } }
    resize() {
      const rot = this.career.s.set.rot && this.touch && this.portrait(), W = innerWidth, H = innerHeight, w = rot ? H : W, h = rot ? W : H, a = this.app; if (!w || !h) return; a.dataset.rot = rot ? '1' : '0'; a.style.width = w + 'px'; a.style.height = h + 'px'; const ver = h > w * 1.02, was = a.classList.contains('ver'); a.classList.toggle('ver', ver); a.classList.toggle('hor', !ver); const fs = ver ? U.clamp(Math.min(w / 25, h / 43), 11.5, 22) : U.clamp(Math.min(w / 58, h / 32), 10.5, 22); a.style.fontSize = fs.toFixed(2) + 'px'; a.classList.toggle('bajo', !ver && h / fs < 36); this.input.place(); if (this.editor.on) this.editor.fija();
      this.w = w; this.h = h; this.view.resize(w, h); this.shift(); if (this.state === 'menu' || this.state === 'resultado') { if (was !== ver) this.ui.again(); } else if (this.race) { this.hud.layout(); if (this.state === 'pausa' || (this.state === 'repeticion' && this.rep.p)) { this.view.raceFrame(0, true); this.hud.update(0); } }
    }
    /** Desplaza el encuadre para dejar sitio a los paneles. */
    shift() { const ver = this.h > this.w * 1.02, k = this.state === 'resultado' ? this.fk : 1; if (this.view.mode === 'menu') this.view.setShift(ver ? 0 : 0.21, ver ? -0.185 : 0.03); else if (this.state === 'resultado') this.view.setShift(ver ? 0 : 0.21 * k, ver ? (this.race && this.race.tr ? -0.09 : -0.26) * k : 0); else this.view.setShift(0, 0); }
    shot(n) { this.shift(); if (this.view.mode === 'menu') { const h = { jugar: 'menu', evento: 'menu', ajustes: 'menu', garaje: 'garaje', mejoras: this.view.shotName }[n]; if (h) this.view.look(n === 'mejoras' && ['menu', 'garaje', 'mejoras', 'jugar'].includes(h) ? 'motor' : h); RR.audio.play('parque'); } }
    showCar(id, dir) { const s = this.career.s, c = id || s.car, g = s.cars[c]; this.view.show(c, g ? g.paint : RR.CARS.findIndex(q => q.id === c) % RR.PAINTS.length, s.num, dir); }
    quality() { const s = this.career.s.set; if (s.quality !== 'auto') return s.quality; if (this.auto) return ['alta', 'media', 'baja'][Math.min(2, this.auto.i + this.lvl)]; let i = this.touch ? 1 : 0; try { const g = this.view.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|llvmpipe|software|basic render/i.test(n)) i = 2; else if (/Mali-(4|T)|Adreno \(TM\) [345]\d\d|PowerVR|Intel.*(HD|UHD) Graphics/i.test(n)) i = Math.max(i, this.touch ? 2 : 1); if (navigator.deviceMemory && navigator.deviceMemory <= 3) i = 2; if (this.view.soft) { i = 2; this.sinGPU = true; } } catch (e) { } this.auto = { i }; return this.quality(); }
    applySettings() {
      const s = this.career.s.set, A = RR.audio, V = this.view; A.vol = { master: s.master, motor: s.motor, fx: s.fx, music: s.music }; A.musicOn = s.musicOn; A.voiceOn = s.voice; A.applyVol(); if (this.state !== 'repeticion') V.camMode = Math.min(s.cam, RR.CAMARAS - 1); V.effects = s.shake; this.input.config(s, this.touch); this.app.classList.toggle('tac', this.touch); this.app.classList.toggle('zurdo-app', this.touch && s.swap); if (this.race) this.hud.set = s;
      if (this.state === 'menu' && V.q.id !== this.quality()) this.rebuild();
    }

    /* ---------- Carreras ---------- */
    /** Pone la luz de un reto o la de siempre. Tarda un poco, así que lo tapa con la pantalla de carga. */
    async luz(id, t) { if (this.view.world.L === RR.LIGHTS[id]) return; this.prog(0.3, t); this.carga.classList.remove('fuera'); await frame(); await frame(); this.view.luz(id); this.prog(0.7); await frame(); }
    /** Nochevieja: traza los atajos y construye sus sitios la primera vez. */
    async sitios(on) {
      const T = this.T, w = this.view.world; if (!on) { if (w.lug) w.lug.enciende(false); return null; } if (!T.atajos) T.atajos = RR.buildAtajos(T);
      if (!w.lug) { const L = new RR.Lugares(w); let i = 0; this.carga.classList.remove('fuera'); for (const t of L.monta()) { this.prog(0.35 + 0.6 * Math.min(1, ++i / 10), t); await frame(); } w.lug = L; } w.lug.enciende(true); return T.atajos;
    }
    /** mode: 'evento' (contra el crono, coches igualados) o 'carrera' (cinco rivales, tu coche con sus mejoras). dia: número de reto, o 0 para el evento. */
    async start(mode, dia) {
      if (this.busy) return; const d = this.dia = mode === 'evento' ? +dia || 0 : 0, reto = d ? RR.RETO[d] : null; if (!this.abierto(d)) { if (this.state !== 'menu') this.toMenu(); this.ui.toast(Ev.estadoReto(reto) === 'antes' ? `Este reto se abre el ${reto.fecha}` : 'Este reto ya ha terminado', 3200); this.ui.again(); return; }
      this.busy = true; const C = this.career, s = C.s, set = s.set, id = reto && reto.coche || s.car, T = this.T, prueba = this.antes(d); this.mode = mode; RR.audio.stopRace(true); this.input.on = false; this.ui.show(''); this.ui.close();
      try {
        const ev = mode === 'evento', seed = (Math.random() * 1e9) | 0; await this.luz(reto ? reto.luz : 'evento', reto ? reto.carga : 'Vuelve el sol…'); const ata = await this.sitios(!!(reto && reto.atajos)); if (!ev && !(this.view.race && this.view.race.o.rivals)) { this.prog(0.1, 'Llegan los rivales'); this.carga.classList.remove('fuera'); await frame(); }
        const k = Ev.clave(s.name), riv = ev ? this.rival() : null, board = ev ? this.tab(d).validas.filter(o => o.key !== k).map(o => ({ name: o.name, car: o.car, time: o.time, sp: o.gates })) : null, rivals = ev ? null : this.view.race && this.view.race.o.rivals && this.view.race.o.diff === s.diff && this.view.race.me.carId === id ? this.view.race.o.rivals : RR.makeRivals(id, C.up(id), s.diff, seed, 5);
        const race = new RR.Race({ track: T, mode, car: id, spec: d ? RR.specReto(d, id) : ev ? RR.specEvento(id) : null, up: ev ? {} : C.up(id), paint: (s.cars[id] || s.cars[s.car]).paint, name: s.name || 'Tú', diff: s.diff, rivals, seed, board, graba: ev ? new RR.Ruta.Cinta() : null, opt: ev ? RR.OPT_EVENTO : { ...RR.OPT_EVENTO, damage: 1 }, best: riv ? riv.ref : ev && !prueba ? C.marcaDe(d) : null, trampa: ata ? null : T.trampa, atajos: ata }); race.dia = d; race.prueba = prueba; if (riv) race.contra = riv.o.name; this.reloj = null; this.input.falsas = 0;
        race.cars.forEach((c, i) => { c.num = c.me ? s.num : (s.num + 11 + i * 17) % 98 + 1; }); if (RR.audio.ok) for (const q of new Set(race.cars.map(c => c.v.p.car.snd))) RR.audio.engine(q);
        await this.view.startRace(race, ev ? this.sombras() : [], ev ? null : async q => { this.prog(0.1 + q * 0.85); await frame(); }); this.race = race; this.shown = false; this.fk = 0; this.input.clear(); this.state = 'carrera'; this.app.classList.remove('rep', 'jefe'); this.shift(); $('#hud').hidden = false; this.hud.start(race, set, this.touch); this.hud.update(0.05); this.view.raceFrame(0.016, false); this.input.on = true; RR.audio.startRace(race); RR.audio.play(reto ? reto.musica : 'tierra'); this.carga.classList.add('fuera'); this.last = 0; this.busy = false;
        if (riv && this.contra !== riv.o.code) { this.contra = riv.o.code; this.hud.say(`A por ${riv.o.name}: ${U.time(riv.o.time)}`, '', 3000); } else if (d && this.presentado !== d) { this.presentado = d; this.hud.say(prueba ? 'De prueba: aún no cuenta' : reto.lema, '', 3400); } if (ev && !s.seen.mandos) { s.seen.mandos = 1; C.save(); this.hud.say('Cruza todas las puertas numeradas, en orden', '', 4200); }
      } catch (e) { console.error(e); this.busy = false; this.carga.classList.add('fuera'); this.toMenu(); this.ui.toast('No se ha podido empezar la carrera. Prueba con la calidad baja en Ajustes.', 4200); }
    }
    restart() { return this.start(this.mode, this.dia); }
    /** Rival elegido para esta carrera, con sus tiempos cada 25 metros para comparar sobre la marcha. */
    rival() { const o = this.riv; if (!o || o.falla || (o.dia || 0) !== this.dia || o.con !== 'si') return null; const r = this.sb.ya(o); return r && r.acaba ? { o, ref: { time: o.time, splits: r.splits, gates: r.gates } } : null; }

    /* ---------- Sombras y repeticiones ---------- */
    /** Dos relojes: el del navegador y el del sonido, que no se deja engañar por programas que frenan el juego. */
    horas() { const c = RR.audio.ctx; return [performance.now() / 1000, c && c.state === 'running' ? c.currentTime : null]; }
    /** Ficha de la carrera al cruzar la meta: tiempo real, pausas, fotogramas y pulsaciones que no eran de una persona. */
    apunta(r) { const q = this.reloj, s = this.career.s; if (!q) return {}; const L = this.horas().map((x, i) => (x == null || q.t0[i] == null ? NaN : x - q.t0[i] - q.off[i])), real = Math.max(L[0], L[1] || 0); return { pintura: r.me.paint, dorsal: r.me.num, fps: Math.min(63, q.f / Math.max(1, L[0])), reloj: real * 10, pausas: q.n, parado: q.parado, falsas: this.input.falsas, intento: s.stats.runs + 1, tactil: this.touch ? 1 : 0 }; }
    /** Recorrido listo para guardar, y la última carrera a mano para verla repetida. */
    cintaDe(r) { this.ultima = null; if (!r.graba) return ''; const s = RR.Ruta.guarda(r.graba, this.ficha || {}); if (s) this.ultima = { name: r.me.name, key: Ev.clave(r.me.name) || 'yo', car: r.me.carId, time: Math.round(r.me.time * 1000) / 1000, gates: r.gateT || [], res: Math.round(r.pen / RR.PENALTY), con: 'si', ruta: RR.Ruta.abre(s), code: 'ultima', dia: r.dia || 0 }; return s; }
    /** Quién corre contigo: la gente más cercana a tu tiempo, con el primero siempre dentro. */
    quienes(d) {
      const C = this.career, m = C.marcaDe(d), k = Ev.clave(C.s.name), n0 = +C.s.set.sombras || 0, n = n0 <= 1 ? 0 : this.view.q.id === 'baja' ? Math.min(4, n0) : n0, L = this.tab(d).validas.filter(o => o.key !== k); if (L.length <= n || !n) return L.slice(0, n);
      const i = m ? L.findIndex(o => o.time >= m.time) : 0, a = U.clamp((i < 0 ? L.length : i) - Math.ceil(n * 0.7), 0, L.length - n), R = L.slice(a, a + n); if (a > 0) R[0] = L[0]; return R;
    }
    /** Encarga repetir, por este orden: las sombras de la próxima carrera, tu marca y el resto de la tabla. */
    prepara() { const q = this.actual(), D = q && q.on ? [0, q.R.n] : [0]; for (const d of D) { const o = this.ui.mia(d); this.sb.pide(this.quienes(d)); if (o) this.sb.pide([o]); } for (const d in this.tablas) this.sb.pide(this.tablas[d].validas); }
    /** Trabajo de fondo: prepara sombras y comprobaciones ms milisegundos por fotograma. */
    repasa(ms) { if (!this.sb.libre) this.sb.paso(ms); }
    sombras() {
      const C = this.career, d = this.dia, H = this.ghs, L = [], n = +C.s.set.sombras || 0, yo = this.ui.mia(d); if (n && !d && !H[0]) H[0] = C.loadGhost(E.id); if (n && yo && !(H[d] && Math.abs(H[d].time - yo.time) < 0.0006)) { this.sb.ya(yo); H[d] = this.sb.sombra(yo); } const g = n ? H[d] : null, Q = this.quienes(d), R = this.riv; if (R && !R.falla && (R.dia || 0) === d && !Q.some(o => o.code === R.code) && !(g && g.time === R.time)) Q.unshift(R); if (g) L.push({ ...g, yo: true, name: 'Tu mejor', id: 'yo|' + g.time });
      const lim = performance.now() + 220; for (const o of Q) { if (o.con === 'si' && !this.sb.res(o) && performance.now() < lim) this.sb.ya(o); const id = o.code + (this.sb.res(o) ? '' : '?'); let q = this.som.get(id); if (!q) { q = this.sb.sombra(o); q.id = id; this.som.set(id, q); } L.push(q); } return L;
    }
    /** Pone la repetición de una marca con recorrido. */
    async repite(o) {
      if (this.busy || !o || !o.ruta) return; this.busy = true; const reto = o.dia ? RR.RETO[o.dia] : null; RR.audio.init(); RR.audio.stopRace(true); this.input.on = false; this.ui.show(''); this.ui.close();
      try {
        await this.luz(reto ? reto.luz : 'evento', reto ? reto.carga : 'Vuelve el sol…'); await this.sitios(!!(reto && reto.atajos)); const v = this.rep ? this.view.camMode : RR.CAMARAS, vel = this.rep ? this.rep.v : 1, race = RR.Ruta.carrera(this.T, o, 1.3), q = race.cars[0]; q.num = o.ruta.dorsal || 7; race.rep = o; if (RR.audio.ok) RR.audio.engine(q.v.p.car.snd);
        this.view.camMode = v; await this.view.startRace(race, []); this.race = race; this.rep = { o, v: vel, p: false, fin: false }; this.shown = false; this.input.clear(); this.state = 'repeticion'; this.app.classList.add('rep'); this.shift(); $('#hud').hidden = false; this.hud.start(race, this.career.s.set, this.touch); this.hud.update(0.05); this.view.raceFrame(0.016, false); RR.audio.startRace(race); RR.audio.play(reto ? reto.musica : 'tierra'); this.carga.classList.add('fuera'); this.ui.barraRep(); this.last = 0; this.busy = false;
      } catch (e) { console.error(e); this.busy = false; this.carga.classList.add('fuera'); this.toMenu(); this.ui.toast('No se ha podido abrir la repetición'); }
    }
    cierraRep() { if (!this.rep) return; this.rep = null; this.app.classList.remove('rep'); this.view.camMode = Math.min(this.career.s.set.cam, RR.CAMARAS - 1); }
    para() { const R = this.rep; if (!R || R.fin) return; R.p = !R.p; this.last = 0; RR.audio.pauseRace(R.p); this.ui.barraRep(); }
    velocidad() { const R = this.rep; R.v = { 1: 2, 2: 4, 4: 0.5, 0.5: 1 }[R.v]; this.ui.barraRep(); }
    /** Sale al menú por la pestaña indicada. */
    sal(tab) { if (this.busy) return; const d = this.rep && this.rep.o.dia; this.ui.close(); this.toMenu(); if (tab) this.ui.show(tab, d ? { d } : undefined); }
    pause() { if (this.state !== 'carrera' || this.race.state === 'meta' || (this.race.tr && this.race.tr.f > 4)) return; this.state = 'pausa'; if (this.reloj) this.reloj.p = this.horas(); this.input.on = false; this.input.clear(); RR.audio.pauseRace(true); this.ui.pause(); }
    resume() { if (this.state !== 'pausa') return; const q = this.reloj; if (q && q.p) { const h = this.horas(), d = h.map((x, i) => (x == null || q.p[i] == null ? NaN : x - q.p[i])); q.off = q.off.map((x, i) => x + d[i]); q.n++; q.parado += d[0]; q.p = null; } this.ui.close(); this.state = 'carrera'; this.input.on = true; this.last = 0; RR.audio.pauseRace(false); }
    toMenu() { if (this.busy) return; RR.audio.stopRace(true); this.input.on = false; $('#hud').hidden = true; this.cierraRep(); this.race = null; this.state = 'menu'; this.view.enterMenu(true); this.view.luz('evento'); this.view.look('menu'); this.view.cur = this.view.shot.slice(); this.showCar(); this.ui.gi = null; this.ui.show('jugar'); this.last = 0; if (this.view.q.id !== this.quality()) this.rebuild(); else { this.refresca(120000); setTimeout(() => this.pasados(), 500); } }

    events() {
      const r = this.race, H = this.hud, A = RR.audio;
      for (const e of r.ev) switch (e.t) {
        case 'luz': H.huge(e.n); A.light(false); break; case 'ya': H.huge('¡Ya!', 'ya'); A.light(true); break; case 'sale': A.light(true); if (r.graba) this.reloj = { t0: this.horas(), off: [0, 0], n: 0, parado: 0, f: 0, p: null }; break;
        case 'puntos': if (e.label !== 'Tramo limpio') { H.points(e.p, e.label); A.point(); } break; case 'msg': H.say(e.m); break;
        case 'puerta': if (r.free) H.paso(`Puerta ${e.n} de ${e.of}${e.delta != null ? '  ' + U.delta(e.delta) : ''}`, e.delta == null ? '' : e.delta <= 0 ? 'ok' : 'mal'); A.point(); break;
        case 'dice': H.say(e.m, e.k, 2300); break; case 'trampa': this.enTrampa(e.f); break; case 'atajo': this.enAtajo(e); break; case 'lobo': this.delLobo(e); break; case 'habla': A.habla(RR.TRAMPA.FRASE.join(' ')); break;
        case 'vuelve': H.say(e.m + (e.pen ? '   +3 s' : ''), 'mal', 1800); break;
        case 'meta': if (r.atajos) { H.huge('Meta', 'peq'); $('#hud').classList.add('cine'); A.canon(); this.endT = RR.PAPANOEL.DOCE + 5.9; if (r.graba) this.ficha = this.apunta(r); break; } H.huge(r.free ? 'Meta' : e.pos === 1 ? '¡Victoria!' : e.pos + '.º', r.free || e.pos > 1 ? 'peq' : 'ya peq'); A.finish(r.free || e.pos <= 3); this.endT = 1.7; if (r.graba) this.ficha = this.apunta(r); break;
      }
      r.ev.length = 0;
    }
    /** El atajo trampa, fase a fase: camino, túnel, salida, dragón (que además habla), fuego, destrozo y moraleja. */
    /** Entra en un atajo (f 0) o vuelve al camino (f 1): fogonazo de niebla, nombre del sitio y su sonido. */
    enAtajo(e) {
      const H = this.hud, A = RR.audio, D = RR.ATAJOS[e.k], q = RR.AMBIENTES[D.id]; H.velo(e.f ? '#1a2238' : `color-mix(in srgb, ${q.tono} 45%, #0a0d18)`, e.f ? 0.4 : 0.5); this.view.shake = Math.min(1, this.view.shake + 0.35);
      if (e.f) { A.sitio(null, this.race); return; } H.pt = 0; H.text('d', H.delta, ''); H.cls('dk', H.delta, ''); H.huge(D.name, 'peq'); { const r = this.race; setTimeout(() => { if (this.race === r && r.at && this.state === 'carrera') H.say(D.aviso, '', 2200); }, 1150); } A.sitio(D.id, this.race);
    }
    /** El final de Nochevieja se puede saltar con un toque o una tecla. */
    saltaFinal() { const r = this.race; if (this.state === 'carrera' && r && r.atajos && r.state === 'meta' && !this.shown && this.view.fin > 1.2) this.endT = 0; }
    delLobo(e) { const H = this.hud, A = RR.audio, V = this.view; if (e.q === 'muerde') { V.shake = Math.min(1.3, V.shake + 0.75); V.flash = Math.max(V.flash, 0.8); H.velo('#7a0010', 0.35); A.muerde(e.d); if (!H.mordido) { H.mordido = 1; H.say('¡Te han mordido! Acelera', 'mal', 1500); } if (navigator.vibrate && this.touch) try { navigator.vibrate(60); } catch (x) { } } else A.lobo('salta'); }
    enTrampa(f) {
      const H = this.hud, A = RR.audio, r = this.race, esc = this.view.world.esc; if (esc) esc.fase(f, r, this.view); this.app.classList.toggle('jefe', f > 2);
      if (f === 0) { H.pt = 0; if (r.delta == null) H.text('d', H.delta, ''); H.say('«¡Eso es! ¡Sigue, sigue!»', '', 1500); A.decir('¡Eso es! ¡Sigue, sigue!', 1.7, 1.25); } else if (f === 1) { H.velo('#000', 0.7); A.cueva(true); A.play('cueva'); } else if (f === 2) { H.velo('#fff', 0.55); A.cueva(false); A.play(null); A.explota(0.55); H.say('¡La meta!', 'ok', 1100); }
      else if (f === 3) { A.brota(); setTimeout(() => { if (this.race === r && this.state === 'carrera') { A.rugido(); A.play('cueva'); H.huge('¡Dragón!', 'ya peq'); } }, 950); } else if (f === 4) A.fuego(1.3); else if (f === 5) { A.explota(1); A.play(null); if (navigator.vibrate && this.touch) try { navigator.vibrate([90, 40, 160]); } catch (e) { } setTimeout(() => { if (this.race === r) A.risa(); }, 650); }
      else if (f === 6) { const s = this.career.s; s.seen.dragon = (s.seen.dragon || 0) + 1; this.career.save(); this.state = 'resultado'; this.fk = 0; this.input.on = false; this.input.clear(); $('#hud').hidden = true; A.perdiste(); this.ui.d_dragon(); }
    }
    /** Cierra la prueba: créditos, récord y pantalla de resultado. */
    finish() {
      const r = this.race, C = this.career, me = r.me, t = Math.round(me.time * 1000) / 1000; this.shown = true;
      const d = r.dia || 0, out = C.finish({ mode: this.mode, dia: d, prueba: r.prueba, diff: C.s.diff, pos: me.pos, time: t, style: r.style, km: r.total / 1000, top: r.maxV * 3.6, drift: r.driftBest, air: r.airMax, carId: me.carId, splits: r.splits, gates: r.gateT || [], res: Math.round(r.pen / RR.PENALTY), ruta: this.cintaDe(r) });
      if (r.free && out.record) { const g = r.ghostData(); if (g) { if (!d) C.saveGhost(E.id, g, me.carId, t); this.ghs[d] = { ...g, car: me.carId, time: t }; } this.prepara(); }
      this.input.on = false; this.input.clear(); $('#hud').hidden = true; this.state = 'resultado'; this.fk = 0; this.ui.show('resultado', { mode: this.mode, pos: me.pos, time: t, res: r.results(), out, pen: r.pen, ver: !!this.ultima, dia: d, contra: r.contra ? this.riv : null });
    }

    /* ---------- Bucle ---------- */
    loop(t) {
      requestAnimationFrame(q => this.loop(q)); if (this.busy || this.view.lost) { this.last = t; return; } const ms = this.last ? t - this.last : 16.7;
      if (this.state === 'menu') { this.input.on || this.input.pollPad(); if (ms < 28 && this.touch && this.last) return; if (!this.caldo && ((this.cal = (this.cal || 0) + 1) & 3) === 0) this.caldo = !RR.audio.calienta(); this.repasa(this.tabla.puede && this.ui.name === 'evento' ? 22 : this.touch ? 9 : 5); this.last = t; this.view.menuFrame(Math.min(ms, 60) / 1000); return; } this.last = t; const dt = Math.min(ms, 100) / 1000;
      if (this.state === 'pausa') { this.input.pollPad(); this.repasa(9); return; } if (this.state === 'resultado') this.repasa(4);
      if (this.state === 'repeticion' && this.race) {
        const r = this.race, R = this.rep; this.input.pollPad(); if (R.p) return; const q = dt * (r.state === 'carrera' ? R.v : 1); for (let x = q; x > 1e-6; x -= 0.09) r.update(Math.min(x, 0.09)); this.events(); this.view.raceFrame(q, false); this.hud.update(q); RR.audio.update(dt, this.view.cam); this.view.adapt(ms);
        if (r.state === 'meta' && !R.fin && (this.endT -= dt) <= 0) { R.fin = true; this.ui.finRep(R.o); } else if (r.cinta.agotada && r.state === 'carrera' && !R.fin) { R.fin = true; this.ui.finRep(R.o); } return;
      }
      if ((this.state === 'carrera' || this.state === 'resultado') && this.race) {
        const r = this.race; if (this.state === 'resultado') { this.input.pollPad(); if (this.fk < 1) { this.fk = Math.min(1, this.fk + dt * 1.8); this.shift(); } } else if (r.state !== 'meta') this.input.update(r); if (this.reloj) this.reloj.f++; r.update(dt); this.events(); this.view.raceFrame(dt, false); if (this.state === 'carrera') this.hud.update(dt); RR.audio.update(dt, this.view.cam); this.view.adapt(ms);
        if (r.state === 'meta' && r.atajos && !this.shown && this.view.fin > 2.4) this.hud.cls('sig', this.hud.sig, 'si'); if (r.state === 'meta' && !this.shown && (this.endT -= dt) <= 0) this.finish(); if (this.view.starved && this.career.s.set.quality === 'auto' && this.quality() !== 'baja') { this.view.starved = 0; this.lvl++; }
      }
    }
  }
  const Ev = RR.Ev, E = RR.EVENTO;
  RR.boot = async prog => { const g = RR.game = new Game(); await g.boot(prog); };
})();
