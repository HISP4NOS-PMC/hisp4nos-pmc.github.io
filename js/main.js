/* HISPANOS RALLY — arranque, bucle principal y paso entre menús, carreras y resultados. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, $ = s => document.querySelector(s), frame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });

  class Game {
    constructor() { this.app = $('#app'); this.career = new RR.Career(); this.career.load(); this.tabla = new RR.Tabla(); this.state = 'arranque'; this.last = 0; this.lvl = 0; this.fk = 0; this.touch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches); }
    async boot(prog) {
      this.view = new RR.View($('#lienzo')); this.input = new RR.Input(this.app); this.hud = new RR.Hud(); this.ui = new RR.UI(this); this.carga = $('#carga'); this.prog = prog;
      for (const [k, i] of [['reinicia', 'reinicia'], ['camara', 'camara'], ['pausa', 'pausa']]) $(`#h-boton [data-h=${k}]`).innerHTML = RR.icon(i); $('#h-der').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) { b.blur(); this.input.fire(b.dataset.h); } });
      const cb = this.input.cb, V = () => this.race && this.race.player; cb.pausa = () => { if (this.state === 'carrera') this.pause(); else if (this.state === 'pausa') this.resume(); else if (this.state === 'menu') this.ui.back(); else return false; };
      cb.recupera = () => { const r = this.race; if (this.state !== 'carrera' || r.state !== 'carrera') return false; r.recover('Recuperado'); }; cb.reinicia = () => { if ((this.state === 'carrera' || this.state === 'resultado') && !this.busy) { this.ui.close(); this.restart(); } else return false; };
      cb.camara = () => { if (this.state !== 'carrera') return false; const s = this.career.s.set; s.cam = (s.cam + 1) % RR.CAMS.length; this.view.camMode = s.cam; this.view.cy = null; this.hud.say('Cámara ' + RR.CAMS[s.cam].name.toLowerCase(), '', 900); this.career.save(); }; cb.musica = () => { const s = this.career.s.set; s.musicOn = !s.musicOn; this.career.save(); this.applySettings(); this.ui.toast(s.musicOn ? 'Música activada' : 'Música desactivada', 1200); };
      cb.sube = () => { const v = V(); if (v && v.manual && !v.rev) v.shift(v.gear + 1); }; cb.baja = () => { const v = V(); if (v && v.manual) v.shift(v.gear - 1); }; cb['nav-ok'] = () => { const a = document.activeElement; if (a && a !== document.body) a.click(); else this.ui.move(1); }; cb['nav-next'] = () => this.ui.move(1); cb['nav-prev'] = () => this.ui.move(-1); cb['nav-back'] = () => this.ui.back();
      addEventListener('keydown', e => { if (e.code === 'Enter' && this.state === 'resultado' && this.ui.capa.hidden && document.activeElement === document.body) { e.preventDefault(); this.restart(); } });
      const wake = () => RR.audio.init(); for (const e of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(e, wake, { passive: true });
      addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; this.applySettings(); this.ui.again(); } }, { passive: true, once: true }); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250)); document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 120));
      document.addEventListener('visibilitychange', () => { const h = document.hidden; RR.audio.setHidden(h); if (h && this.state === 'carrera') this.pause(); if (!h) this.last = 0; }); this.view.onLost = () => { if (this.state === 'carrera') this.pause(); }; this.view.onRestored = () => this.rebuild();
      prog(0.52, 'Trazando el tramo'); await frame(); this.T = RR.buildTrack(RR.TRAMO); this.resize(); this.applySettings(); await this.world(0.55, 0.96); this.state = 'menu'; this.view.look('jugar'); this.showCar(); this.view.cur = this.view.shot.slice(); this.ui.show('jugar'); this.view.menuFrame(0.016); this.view.warm(); prog(1); await frame(); this.carga.classList.add('fuera'); this.tabla.subs.push(() => { if (this.state === 'menu' && ['jugar', 'evento'].includes(this.ui.name) && !(document.activeElement && document.activeElement.id === 'o-txt')) this.ui.again(); });
      if (this.sinGPU && !this.career.s.seen.gpu) { this.career.s.seen.gpu = 1; this.career.save(); this.ui.dialog('<h2>Puede ir lento</h2><p>Tu navegador no está usando la tarjeta gráfica. Busca «aceleración» en los ajustes del navegador, activa la aceleración por hardware o de gráficos y reinícialo.</p><p class="gris">Mientras tanto, el juego usa la calidad baja.</p><button type="button" class="bt oro" data-a="cerrar"><span>Entendido</span></button>'); }
      this.cloud(); requestAnimationFrame(t => this.loop(t));
    }
    /** Cuenta y base de datos de la página, si las hay: clasificación compartida y copia de la partida. */
    async cloud() { try { if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), org = user ? await user.canEdit().catch(() => false) || await user.isOwner().catch(() => false) : false; this.tabla.conecta(db, org || this.tabla.puede); if (this.state === 'menu') this.ui.again(); if (db && user) await this.career.connect(db, await user.id(), () => { if (this.state === 'menu') { this.applySettings(); this.showCar(); this.ui.again(); } }); } catch (e) { } }
    async world(a, b) { this.view.setQuality(this.quality()); await this.view.loadWorld(this.T, async (k, m) => { this.prog(U.lerp(a, b, k), m); await frame(); }); }
    async rebuild() { if (this.busy) return; this.busy = true; this.prog(0.05, 'Cambiando la calidad'); this.carga.classList.remove('fuera'); await frame(); this.ui.close(); await this.world(0.05, 0.98); this.race = null; RR.audio.stopRace(true); $('#hud').hidden = true; this.input.on = false; this.state = 'menu'; this.showCar(); const n = this.ui.name; this.ui.show(['jugar', 'evento', 'garaje', 'mejoras', 'ajustes'].includes(n) ? n : 'jugar'); this.view.enterMenu(true); this.view.menuFrame(0.016); this.carga.classList.add('fuera'); this.busy = false; this.last = 0; }

    /* ---------- Pantalla y ajustes ---------- */
    portrait() { return innerHeight > innerWidth * 1.02; }
    canFull() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }
    async fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { const e = document.documentElement; await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen()); } } catch (e) { this.ui.toast('Este dispositivo no permite la pantalla completa'); } }
    resize() {
      const rot = this.career.s.set.rot && this.touch && this.portrait(), W = innerWidth, H = innerHeight, w = rot ? H : W, h = rot ? W : H, a = this.app; if (!w || !h) return; a.dataset.rot = rot ? '1' : '0'; a.style.width = w + 'px'; a.style.height = h + 'px'; const ver = h > w * 1.02, was = a.classList.contains('ver'); a.classList.toggle('ver', ver); a.classList.toggle('hor', !ver); const fs = ver ? U.clamp(Math.min(w / 25, h / 43), 11.5, 22) : U.clamp(Math.min(w / 58, h / 32), 10.5, 22); a.style.fontSize = fs.toFixed(2) + 'px'; a.classList.toggle('bajo', !ver && h / fs < 36);
      this.w = w; this.h = h; this.view.resize(w, h); this.shift(); if (this.state === 'menu' || this.state === 'resultado') { if (was !== ver) this.ui.again(); } else if (this.race) { this.hud.layout(); if (this.state === 'pausa') { this.view.raceFrame(0, true); this.hud.update(0); } }
    }
    /** Desplaza el encuadre para dejar sitio a los paneles. */
    shift() { const ver = this.h > this.w * 1.02, k = this.state === 'resultado' ? this.fk : 1; if (this.view.mode === 'menu') this.view.setShift(ver ? 0 : 0.21, ver ? -0.185 : 0.03); else if (this.state === 'resultado') this.view.setShift(ver ? 0 : 0.21 * k, ver ? -0.26 * k : 0); else this.view.setShift(0, 0); }
    shot(n) { this.shift(); if (this.view.mode === 'menu') { const h = { jugar: 'menu', evento: 'menu', ajustes: 'menu', garaje: 'garaje', mejoras: this.view.shotName }[n]; if (h) this.view.look(n === 'mejoras' && ['menu', 'garaje', 'mejoras', 'jugar'].includes(h) ? 'motor' : h); RR.audio.play('parque'); } }
    showCar(id, dir) { const s = this.career.s, c = id || s.car, g = s.cars[c]; this.view.show(c, g ? g.paint : RR.CARS.findIndex(q => q.id === c) % RR.PAINTS.length, s.num, dir); }
    quality() { const s = this.career.s.set; if (s.quality !== 'auto') return s.quality; if (this.auto) return ['alta', 'media', 'baja'][Math.min(2, this.auto.i + this.lvl)]; let i = this.touch ? 1 : 0; try { const g = this.view.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|llvmpipe|software|basic render/i.test(n)) i = 2; else if (/Mali-(4|T)|Adreno \(TM\) [345]\d\d|PowerVR|Intel.*(HD|UHD) Graphics/i.test(n)) i = Math.max(i, this.touch ? 2 : 1); if (navigator.deviceMemory && navigator.deviceMemory <= 3) i = 2; if (!document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })) { i = 2; this.sinGPU = true; } } catch (e) { } this.auto = { i }; return this.quality(); }
    applySettings() {
      const s = this.career.s.set, A = RR.audio, V = this.view; A.vol = { master: s.master, motor: s.motor, fx: s.fx, music: s.music }; A.musicOn = s.musicOn; A.voiceOn = s.voice; A.applyVol(); V.camMode = Math.min(s.cam, RR.CAMS.length - 1); V.effects = s.shake; this.input.config(s, this.touch); this.app.classList.toggle('tac', this.touch); this.app.classList.toggle('zurdo-app', this.touch && s.swap); if (this.race) { this.race.player.manual = s.manual; this.hud.set = s; }
      if (this.state === 'menu' && V.q.id !== this.quality()) this.rebuild();
    }

    /* ---------- Carreras ---------- */
    /** mode: 'evento' (contra el crono, coches igualados) o 'carrera' (cinco rivales, tu coche con sus mejoras). */
    async start(mode) {
      if (this.busy) return; this.busy = true; const C = this.career, s = C.s, set = s.set, id = s.car, T = this.T; this.mode = mode; RR.audio.stopRace(true); this.input.on = false; this.ui.show(''); this.ui.close();
      try {
        const ev = mode === 'evento', seed = (Math.random() * 1e9) | 0; if (!ev && !(this.view.race && this.view.race.o.rivals)) { this.prog(0.1, 'Llegan los rivales'); this.carga.classList.remove('fuera'); await frame(); }
        const k = Ev.clave(s.name), board = ev ? this.tabla.lista.filter(o => o.key !== k).map(o => ({ name: o.name, car: o.car, time: o.time, sp: o.gates })) : null, rivals = ev ? null : this.view.race && this.view.race.o.rivals && this.view.race.o.diff === s.diff && this.view.race.me.carId === id ? this.view.race.o.rivals : RR.makeRivals(id, C.up(id), s.diff, seed, 5);
        const race = new RR.Race({ track: T, mode, car: id, spec: ev ? RR.specEvento(id) : null, up: ev ? {} : C.up(id), paint: s.cars[id].paint, name: s.name || 'Tú', diff: s.diff, rivals, seed, board, opt: { abs: true, tcs: 0.5, esp: 0.5, damage: ev ? 0.5 : 1 }, best: ev ? C.marca : null }); race.player.manual = set.manual;
        race.cars.forEach((c, i) => { c.num = c.me ? s.num : (s.num + 11 + i * 17) % 98 + 1; }); if (RR.audio.ok) for (const q of new Set(race.cars.map(c => c.v.p.car.snd))) RR.audio.engine(q);
        const g = ev && set.ghost ? this.gh || (this.gh = C.loadGhost(E.id)) : null; await this.view.startRace(race, g, ev ? null : async q => { this.prog(0.1 + q * 0.85); await frame(); }); this.race = race; this.shown = false; this.fk = 0; this.input.clear(); this.state = 'carrera'; this.shift(); $('#hud').hidden = false; this.hud.start(race, set, this.touch); this.hud.update(0.05); this.view.raceFrame(0.016, false); this.input.on = true; RR.audio.startRace(race); RR.audio.play('tierra'); this.carga.classList.add('fuera'); this.last = 0; this.busy = false;
        if (ev && !s.seen.mandos) { s.seen.mandos = 1; C.save(); this.hud.say('Cruza todas las puertas numeradas, en orden', '', 4200); }
      } catch (e) { console.error(e); this.busy = false; this.carga.classList.add('fuera'); this.toMenu(); this.ui.toast('No se ha podido empezar la carrera. Prueba con la calidad baja en Ajustes.', 4200); }
    }
    restart() { return this.start(this.mode); }
    pause() { if (this.state !== 'carrera' || this.race.state === 'meta') return; this.state = 'pausa'; this.input.on = false; this.input.clear(); RR.audio.pauseRace(true); this.ui.pause(); }
    resume() { if (this.state !== 'pausa') return; this.ui.close(); this.state = 'carrera'; this.input.on = true; this.last = 0; RR.audio.pauseRace(false); }
    toMenu() { if (this.busy) return; RR.audio.stopRace(true); this.input.on = false; $('#hud').hidden = true; this.race = null; this.state = 'menu'; this.view.enterMenu(true); this.view.look('menu'); this.view.cur = this.view.shot.slice(); this.showCar(); this.ui.gi = null; this.ui.show('jugar'); this.last = 0; if (this.view.q.id !== this.quality()) this.rebuild(); }

    events() {
      const r = this.race, H = this.hud, A = RR.audio;
      for (const e of r.ev) switch (e.t) {
        case 'luz': H.huge(e.n); A.light(false); break; case 'ya': H.huge('¡Ya!', 'ya'); A.light(true); break; case 'sale': A.light(true); break;
        case 'puntos': if (e.label !== 'Tramo limpio') { H.points(e.p, e.label); A.point(); } break; case 'msg': H.say(e.m); break;
        case 'puerta': if (r.free) H.paso(`Puerta ${e.n} de ${e.of}${e.delta != null ? '  ' + U.delta(e.delta) : ''}`, e.delta == null ? '' : e.delta <= 0 ? 'ok' : 'mal'); A.point(); break;
        case 'vuelve': H.say(e.m + (e.pen ? '   +3 s' : ''), 'mal', 1800); break;
        case 'meta': H.huge(r.free ? 'Meta' : e.pos === 1 ? '¡Victoria!' : e.pos + '.º', r.free || e.pos > 1 ? 'peq' : 'ya peq'); A.finish(r.free || e.pos <= 3); this.endT = 1.7; break;
      }
      r.ev.length = 0;
    }
    /** Cierra la prueba: créditos, récord y pantalla de resultado. */
    finish() {
      const r = this.race, C = this.career, me = r.me, t = Math.round(me.time * 1000) / 1000; this.shown = true;
      const out = C.finish({ mode: this.mode, diff: C.s.diff, pos: me.pos, time: t, style: r.style, km: r.total / 1000, top: r.maxV * 3.6, drift: r.driftBest, air: r.airMax, carId: me.carId, splits: r.splits, gates: r.gateT || [], res: Math.round(r.pen / RR.PENALTY) });
      if (r.free && out.record) { const g = r.ghostData(); if (g) { C.saveGhost(E.id, g, me.carId, t); this.gh = { ...g, car: me.carId, time: t }; } }
      this.input.on = false; this.input.clear(); $('#hud').hidden = true; this.state = 'resultado'; this.fk = 0; this.ui.show('resultado', { mode: this.mode, pos: me.pos, time: t, res: r.results(), out, pen: r.pen });
    }

    /* ---------- Bucle ---------- */
    loop(t) {
      requestAnimationFrame(q => this.loop(q)); if (this.busy || this.view.lost) { this.last = t; return; } const ms = this.last ? t - this.last : 16.7;
      if (this.state === 'menu') { this.input.on || this.input.pollPad(); if (ms < 28 && this.touch) return; this.last = t; this.view.menuFrame(Math.min(ms, 60) / 1000); return; } this.last = t; const dt = Math.min(ms, 100) / 1000;
      if (this.state === 'pausa') { this.input.pollPad(); return; }
      if ((this.state === 'carrera' || this.state === 'resultado') && this.race) {
        const r = this.race; if (this.state === 'resultado') { this.input.pollPad(); if (this.fk < 1) { this.fk = Math.min(1, this.fk + dt * 1.8); this.shift(); } } else if (r.state !== 'meta') this.input.update(dt, r.player); r.update(dt); this.events(); this.view.raceFrame(dt, false); if (this.state === 'carrera') this.hud.update(dt); RR.audio.update(dt, this.view.cam); this.view.adapt(ms);
        if (r.state === 'meta' && !this.shown && (this.endT -= dt) <= 0) this.finish(); if (this.view.starved && this.career.s.set.quality === 'auto' && this.quality() !== 'baja') { this.view.starved = 0; this.lvl++; }
      }
    }
  }
  const Ev = RR.Ev, E = RR.EVENTO;
  RR.boot = async prog => { const g = RR.game = new Game(); await g.boot(prog); };
})();
