/* HISPANOS RALLY — vista: motor de dibujo, calidad adaptable, cámaras, menú sobre el propio tramo y carrera.
   El mundo se construye una sola vez: repetir la carrera es instantáneo. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX;
  const { clamp, lerp, smooth, sat, damp } = U, col = GX.col, rnd = (a, b) => a + (b - a) * Math.random();

  RR.QUALITY = {
    alta: { id: 'alta', name: 'Alta', far: 1050, near: 260, trees: 620, treeNear: 100, capNear: 380, capFar: 4200, bush: 120, people: 210, shadow: 2048, shR: 50, sky: 1024, fx: 1, msaa: 4, post: 1, bloom: 1, blurN: 8, px: 3.4e6, min: 0.70, livery: 1024 },
    media: { id: 'media', name: 'Media', far: 900, near: 225, trees: 430, treeNear: 62, capNear: 200, capFar: 2400, bush: 75, people: 150, shadow: 1024, shR: 36, sky: 512, fx: 0.6, msaa: 2, post: 1, bloom: 0, blurN: 5, px: 2.1e6, min: 0.68, livery: 1024 },
    baja: { id: 'baja', name: 'Baja', far: 640, near: 180, trees: 290, treeNear: 36, capNear: 90, capFar: 1300, bush: 44, people: 95, shadow: 0, sky: 512, fx: 0.35, msaa: 0, post: 0, bloom: 0, px: 1.25e6, min: 0.66, livery: 512 }
  };
  const CAMS = [{ id: 'lejana', name: 'Lejana', d: 7.3, h: 2.75, la: 6.4, ly: 0.95, fov: 55 }, { id: 'cercana', name: 'Cercana', d: 5.4, h: 2.05, la: 6, ly: 0.85, fov: 60 }, { id: 'capo', name: 'Capó', hood: 1, fov: 68 }, { id: 'aerea', name: 'Aérea', top: 1, d: 15, h: 19, la: 9, ly: 0, fov: 46 }, { id: 'tele', name: 'Televisión', tele: 1, fov: 40 }];
  RR.CAMS = CAMS; RR.CAMARAS = 4;                                          // la de televisión solo está en las repeticiones
  /* Encuadres de los menús: [ángulo respecto al morro, elevación, distancia, x, y, z de interés, fov] */
  const SHOTS = { menu: [0.50, 0.12, 7.4, 0, 0.95, 0, 40], garaje: [0.62, 0.15, 7.3, 0, 0.66, 0, 36], motor: [0.42, 0.34, 4.4, 0, 0.72, 1.15, 34], neumaticos: [1.02, 0.09, 3.6, 0.55, 0.40, 1.15, 34], suspension: [1.32, 0.05, 4.0, 0.4, 0.46, 0, 36], frenos: [1.25, 0.10, 3.0, 0.7, 0.36, 1.2, 32] };

  class View {
    constructor(canvas) {
      /* Sin tarjeta gráfica todo lo dibuja el procesador: se quita el suavizado, que cuesta el doble, y se gasta en nitidez */
      this.soft = false; try { const p = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (p) { const x = p.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } else this.soft = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { }
      this.cv = canvas; const R = this.R = new T3.WebGLRenderer({ canvas, antialias: !this.soft, powerPreference: 'high-performance', stencil: false });
      R.toneMapping = T3.CustomToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.setClearColor('#101114', 1);
      this.scene = new T3.Scene(); this.cam = new T3.PerspectiveCamera(55, 1, 0.15, 2200); this.q = RR.QUALITY.media; this.scale = 1; this.ft = 16.7; this.ad = { t: 0, n: 0, s: 0, bien: 0, espera: 0, salta: 0, techo: 1, prueba: null }; this.w = this.h = 2; this.cars = []; this.ghosts = []; this.shake = this.flash = 0; this.mode = 'nada'; this.camMode = 0; this.shiftX = this.shiftY = 0; this.effects = true; this.focus = new T3.Vector3(); this.lk = new T3.Vector3();
      this.shot = SHOTS.menu.slice(); this.cur = SHOTS.menu.slice(); this.shotName = 'menu'; this.drag = 0; this.slide = 0; this.mt = 0;
      this.canPost = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_half_float') || R.extensions.has('EXT_color_buffer_float'));
      this.lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.onLost && this.onLost(); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.onRestored && this.onRestored(); });
    }
    setQuality(id) { const q = RR.QUALITY[id] || RR.QUALITY.media; if (this.q === q && this.qset) return false; this.q = q; this.qset = true; this.R.shadowMap.enabled = !!q.shadow; if (this.post) { this.post.dispose(); this.post = null; } if (q.post && this.canPost) this.post = new RR.Post(this.R, q); this.scale = this.ad.techo = 1; this.ad.espera = 0; this.ad.prueba = null; this.pintado = false; this.resize(this.w, this.h); return true; }
    resize(w, h) {
      this.w = Math.max(2, w | 0); this.h = Math.max(2, h | 0); this.cam.aspect = this.w / this.h; this.applyShift(); this.talla(); if (this.pintado) this.draw();
    }
    /** Cambia la resolución de dibujo. Eso vacía el lienzo: hay que dibujar en el mismo fotograma o se ve un parpadeo negro. */
    talla() { this.pend = false; const dpr = Math.min(window.devicePixelRatio || 1, 2.5), pr = Math.min(dpr, Math.sqrt((this.soft ? Math.max(this.q.px, 2.1e6) : this.q.px) / (this.w * this.h))) * this.scale; this.R.setPixelRatio(pr); this.R.setSize(this.w, this.h, false); if (this.post) this.post.size(Math.max(8, Math.round(this.w * pr)), Math.max(8, Math.round(this.h * pr))); }
    applyShift() { const c = this.cam; if (this.shiftX || this.shiftY) c.setViewOffset(this.w, this.h, -this.shiftX * this.w, -this.shiftY * this.h, this.w, this.h); else c.clearViewOffset(); c.updateProjectionMatrix(); }
    setShift(x, y) { if (x === this.shiftX && y === this.shiftY) return; this.shiftX = x; this.shiftY = y; this.applyShift(); }
    /** FOV vertical que garantiza un campo horizontal suficiente en vertical (móvil). */
    fov(f) { const a = this.w / this.h, v = f * Math.PI / 180, need = 2 * Math.atan(Math.tan(25 * Math.PI / 180) / a); return Math.min(86, Math.max(v, need) * 180 / Math.PI + (need > v ? (f - 55) * 0.5 : 0)); }
    /** Resolución dinámica, medida en ventanas de poco más de un segundo. Si bajar no hace que vaya más rápido (ahorro de batería, pantallas a 30 Hz, procesador al límite) se vuelve a la nitidez de antes. */
    adapt(ms) {
      if (ms > 250) return; const A = this.ad, q = this.q; this.ft = lerp(this.ft, ms, 0.06); A.t += ms; A.n++; A.espera = Math.max(0, A.espera - ms); if (A.t < 1200) return;
      const m = A.t / A.n; A.t = A.n = 0; if (A.salta) { A.salta--; return; } const min = this.soft ? 0.55 : q.min || 0.66;
      if (A.prueba) { const p = A.prueba; A.prueba = null; if (m > p.m * 0.94) { this.escala(p.e); A.espera = 30000; if (m > 34 && !p.tope) this.starved = (this.starved || 0) + 1; return; } }
      if (m > 25) { A.bien = 0; if (A.espera) return; if (this.scale > min + 0.01) { A.prueba = { e: this.scale, m }; A.techo = Math.max(min, this.scale * 0.95); this.escala(Math.max(min, this.scale * 0.84)); } else if (m > 34) { this.starved = (this.starved || 0) + 1; A.espera = 6000; } }
      else if (m < 19.5 && this.scale < A.techo - 0.01) { if (++A.bien > 4) { A.bien = 0; this.escala(Math.min(A.techo, this.scale * 1.1)); } } else if (++A.bien > 50) { A.bien = 0; A.techo = 1; }
    }
    escala(e) { this.scale = e; this.pend = true; this.ad.salta = 1; }

    /* ---------- Mundo: se carga una vez ---------- */
    async loadWorld(T, tick) {
      this.endRace(); this.dropMenuCar(); if (this.fx) { this.fx.dispose(); this.fx = null; } if (this.world) { this.world.dispose(); this.world = null; } this.scene = new T3.Scene(); this.T = T;
      const w = this.world = new RR.World(this.R, T, this.q); let i = 0; for (const msg of w.build()) await tick(Math.min(1, ++i / 15), msg);
      this.scene.add(w.root); this.scene.fog = w.fog; this.fx = new RR.Effects(w.root, T, this.q); this.fx.light(w.sun, w.hemi, w.fog); w.fx = this.fx; this.shadowBlob(); this.mode = 'menu';
    }
    /** Cambia la luz del mundo ya cargado y con ella los reflejos de los coches. Devuelve si ha cambiado. */
    luz(id) { const w = this.world; if (!w || !w.ponLuz(id)) return false; RR.luz = id; this.fx.light(w.sun, w.hemi, w.fog); this.fx.lluvia = !!w.L.rain; for (const m of [this.menuCar, ...this.cars]) if (m) m.setEnv(w.env); return true; }
    dropMenuCar() { if (this.menuCar) { this.menuCar.dispose(); this.menuCar = null; this.menuKey = ''; } }
    /** Coche de los menús, aparcado ante el pórtico de salida y mirando a la cámara. dir: sentido de entrada. */
    show(id, paint, num, dir) {
      const key = id + '|' + paint + '|' + num; if (this.menuKey === key) return; this.menuKey = key;
      if (this.menuCar && this.menuCar.id === id) { this.menuCar.repaint(paint, num); return; }
      if (this.menuCar) this.menuCar.dispose(); const m = this.menuCar = new RR.CarMesh({ id, paint, num, env: this.world.env, size: this.q.livery }); m.rest(); m.setLights(0.25, 0.25, 0, 0.2); this.scene.add(m.root); this.slide = dir || 0;
      const p = this.T.point(this.T.startS - 3.4, 0); this.mp = [p.x, p.y + 0.02, p.z, p.psi + Math.PI - 0.40];
    }
    look(name) { this.shot = (SHOTS[name] || SHOTS.menu).slice(); this.shotName = name; }
    enterMenu(cut) { this.endRace(); this.mode = 'menu'; this.world.reset(); this.fx.clear(); this.fx.T = this.fx.deb.T = this.T; if (this.menuCar) this.menuCar.root.visible = true; if (cut) this.cur = this.shot.slice(); this.fresh = true; }
    menuFrame(dt) {
      this.mt += dt; const s = this.shot, c = this.cur, k = 1 - Math.exp(-3.6 * dt), m = this.menuCar, V = this.mp; if (!V) return; for (let i = 0; i < 7; i++) c[i] += (s[i] - c[i]) * k; const free = this.shotName === 'garaje' || this.shotName === 'menu'; if (!this.held && !free) this.drag = damp(this.drag, 0, 2.5, dt);
      const y0 = V[3], sn = Math.sin(y0), cs = Math.cos(y0); if (m) { this.slide = damp(this.slide, 0, 6, dt); const e = this.slide * 6; m.root.position.set(V[0] + cs * e, V[1], V[2] - sn * e); m.root.rotation.set(0, y0, 0); for (const w of m.wheels) w.w.rotation.x = this.slide * 12; const st = ['neumaticos', 'frenos', 'suspension'].includes(this.shotName) ? 0.42 : -0.22; this.st = damp(this.st || 0, st, 4, dt); m.wheels[0].h.rotation.y = m.wheels[1].h.rotation.y = this.st; m.body.position.y = this.shotName === 'suspension' ? Math.sin(this.mt * 3.2) * 0.045 : Math.sin(this.mt * 1.7) * 0.002; }
      const pr = this.w < this.h, a = y0 + c[0] + this.drag + (free ? Math.sin(this.mt * 0.16) * 0.07 : 0), d = c[2] * (pr ? 1.12 : 1), lx = V[0] + cs * c[3] + sn * c[5], lz = V[2] - sn * c[3] + cs * c[5], ly = V[1] + c[4], cam = this.cam, x = lx + Math.sin(a) * Math.cos(c[1]) * d, z = lz + Math.cos(a) * Math.cos(c[1]) * d;
      cam.position.set(x, Math.max(this.T.heightAt(x, z) + 0.35, ly + Math.sin(c[1]) * d), z); cam.up.set(0, 1, 0); cam.lookAt(lx, ly, lz); cam.fov = pr ? Math.min(62, 2 * Math.atan(Math.tan(c[6] * Math.PI / 360) * 1.0 / Math.max(this.w / this.h, 0.42)) * 180 / Math.PI) : c[6]; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      this.blob.count = 1; const M = new T3.Matrix4().makeRotationY(y0); if (m) { M.scale(new T3.Vector3(m.car.W * 1.4, 1, m.car.L * 1.22)); M.setPosition(m.root.position.x, V[1] + 0.05, m.root.position.z); } this.blob.setMatrixAt(0, M); this.blob.instanceMatrix.needsUpdate = true;
      this.focus.set(V[0], V[1], V[2]); this.world.update(dt, cam, this.focus, this.fresh); this.fresh = false; this.fx.flush(); if (this.post) { this.post.u.blur.value = 0; this.post.u.flash.value = 0; } this.R.toneMappingExposure = this.world.exp; this.draw();
    }

    /* ---------- Carrera ---------- */
    endRace() { for (const m of this.cars) m.dispose(); this.cars = []; this.setGhosts([]); this.race = null; }
    /** Prepara una carrera sobre el mundo ya cargado. Los coches que no cambian se reutilizan. */
    async startRace(race, sombras, tick) {
      const old = this.cars; this.cars = []; this.world.reset(); this.fx.clear(); let k = 0;
      for (const c of race.cars) {
        const key = c.carId + '|' + c.paint + '|' + c.num, i = old.findIndex(m => m.key === key); let m;
        if (i >= 0) { m = old.splice(i, 1)[0]; m.repair(); m.wheels.forEach(h => { h.c = null; }); } else { m = new RR.CarMesh({ id: c.carId, paint: c.paint, num: c.num, env: this.world.env, size: c.me ? this.q.livery : 512 }); m.key = key; m.uni.dirtC.value.set('#7a5f42'); this.scene.add(m.root); if (tick) await tick(++k / race.cars.length); }
        m.entry = c; c.mesh = m; this.cars.push(m);
      }
      for (const m of old) m.dispose(); if (this.menuCar) this.menuCar.root.visible = false; this.race = race; this.mode = 'carrera'; this.sit = null; this.setGhosts(sombras); this.cy = null; this.tv = null; this.fin = 0; this.shake = this.flash = 0; this.sp0 = null; this.ac = 0; this.roll = 0; this.camY = null; this.camera(0.016, true); this.world.update(0.016, this.cam, this.focus, true);
    }
    /** Coches translúcidos que corren contigo, cada uno con su nombre. L: [{id, car, d, dt, time, name, paint, yo}] */
    setGhosts(L) {
      const key = L.map(g => g.id).join(); if (key === this.ghKey && this.ghosts.length === L.length) return; this.ghKey = key;
      for (const g of this.ghosts) { this.scene.remove(g.m, g.tag); g.m.material.dispose(); g.tag.material.map.dispose(); g.tag.material.dispose(); }
      this.ghosts = L.map(d => {
        const P = RR.PAINTS[d.paint] || RR.PAINTS[0], claro = h => { const c = col(h); return c.r + c.g + c.b > 0.35; }, c = d.yo ? '#ffd877' : claro(P.a) ? P.a : P.b, m = new T3.Mesh(RR.ghostGeo(d.car), new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 5;
        const tag = new T3.Sprite(new T3.SpriteMaterial({ map: GX.rotulo(d.name, c), transparent: true, depthWrite: false, fog: false })); tag.renderOrder = 8; tag.center.set(0.5, 0); this.scene.add(m, tag); m.visible = tag.visible = false; return { d, m, tag, c, p: {} };
      });
    }
    /** Mueve las sombras: se esfuman cuando te acercas para no taparte la carretera. */
    moveGhosts(race, P) {
      const t = race.state === 'parrilla' ? 0 : race.t, cp = this.cam.position, on = race.state === 'carrera' && !race.tr; race.sombras = this.ghosts;
      for (const g of this.ghosts) {
        const q = RR.ghostAt(g.d, t, g.p), ok = !!q && !q.end && on && (!race.atajos || this.cerca(race, q)), d = ok ? Math.hypot(q.x - P.x, q.z - P.z) : 0; g.on = ok; g.m.visible = ok && d > 3.2 && d < 500; g.tag.visible = g.m.visible && d > 5; if (!g.m.visible) continue;
        g.m.position.set(q.x, q.y, q.z); g.m.quaternion.set(q.qx, q.qy, q.qz, q.qw); const k = smooth(3, 14, d); g.m.material.opacity = 0.08 + (g.d.yo ? 0.26 : 0.34) * k;
        const e = Math.hypot(q.x - cp.x, q.y - cp.y, q.z - cp.z), s = clamp(e * 0.036 * this.cam.fov / 55, 0.5, 9) * (this.w < this.h ? 1.15 : 1); g.tag.position.set(q.x, q.y + 1.15 + s * 0.25, q.z); g.tag.scale.set(s * g.tag.material.map.userData.k, s, 1); g.tag.material.opacity = 0.95 * smooth(5, 10, d) * (1 - smooth(260, 420, d));
      }
    }
    /** En Nochevieja cada uno va por su camino: solo se ven las sombras que van por el mismo. */
    cerca(race, q) { const T = race.T, a = race.at, o = T.locate(q.x, q.z, T.nearGlobal(q.x, q.z), G0); return Math.abs(o.d) < T.hw[o.i] + (a && a.s > 40 && a.s < T.len - 40 ? 4 : 26); }
    /** Compila sombreadores y sube texturas antes de empezar para evitar tirones. */
    warm() { const e = this.fx; e.puff(this.focus.x, this.focus.y, this.focus.z, 2, [1, 1, 1], 1, 0.01); e.update(0.001); e.flush(); this.R.compile(this.scene, this.cam); this.draw(); e.clear(); }
    shadowBlob() {
      const c = GX.canvas(64, 64), g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 6, 32, 32, 32); G.addColorStop(0, 'rgba(0,0,0,.9)'); G.addColorStop(0.55, 'rgba(0,0,0,.62)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); const t = new T3.CanvasTexture(c);
      const geo = new T3.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); const im = this.blob = new T3.InstancedMesh(geo, new T3.MeshBasicMaterial({ map: t, color: '#000', transparent: true, depthWrite: false, opacity: this.q.shadow ? 0.55 : 0.72, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), 8); im.frustumCulled = false; im.renderOrder = 7; im.count = 0; this.world.root.add(im); this.world.disp.push(t);
    }


    /** Dibuja un fotograma de carrera. */
    raceFrame(dt, paused) {
      const race = this.race, w = this.world, fx = this.fx, me = race.me, v = race.player, tf = race.tr ? race.tr.f : -1; fx.T = fx.deb.T = race.T; if (!paused) for (const c of race.cars) this.events(c, dt);
{ const a = race.at, co = !!(a && a.corrido); if (this.sit !== a) { this.sit = a; this.corr = false; this.tv = null; } if (co && !this.corr) { const c = a.A.corre, p = this.cam.position; p.set(p.x + c.dx, p.y + c.dy, p.z + c.dz); this.lk.set(this.lk.x + c.dx, this.lk.y + c.dy, this.lk.z + c.dz); if (this.cyy != null) this.cyy += c.dy; if (this.camY != null) this.camY += c.dy; fx.corre(c.dx, c.dy, c.dz); } this.corr = co; }      // el camino, el coche y la cámara se corren juntos: no se nota
      const P = race.pose(me); this.camera(dt); const cp = this.cam.position, M = MM, X = VX, Y = VY, Z = VZ; let bi = 0; if (!paused) fx.update(dt);
      for (const c of race.cars) {
        const m = c.mesh, q = race.pose(c), d = Math.hypot(q.x - cp.x, q.z - cp.z); m.root.visible = !(c.me && (tf > 4 || CAMS[this.camMode].hood && race.state !== 'meta' && tf < 2)) && !(tf === 1 && !c.me) && d < 620; m.sync(c.v, q); if (!m.root.visible && !c.me) continue;
        const br = c.v.input.brk > 0.1 && !c.v.rev && !c.v.hold, f = w.L.faros || 0; m.setLights(0.22 + 2.4 * f, br ? 2.4 + f : 0.22 + 0.7 * f, c.v.rev ? 2 : 0.05, 0.12 + 2 * f);
        if (!paused) { const S = RR.SURF[c.v.w[3].surf].id, r = { barro: 0.030, tierra: 0.0035, grava: 0.003, hierba: 0.006 }[S] || 0; m.uni.dirt.value = clamp(m.uni.dirt.value + r * dt * sat(c.v.speed / 18), 0, 0.42); if (d < 150) { fx.car(c, dt, c.me ? 1 : d < 60 ? 0.5 : 0.25, c.id); if (c.me && w.def.zonas[race.T.zona[c.v.hint]].id === 'hayedo' && c.v.speed > 12 && Math.random() < dt * 9) fx.leaves(q.x, q.y, q.z, c.v.vx, c.v.vz, LEAF); } }
        // Sombra de contacto
        if (d < 130 && bi < 8 && !(c.me && tf > 4)) { const g = race.T.ground(q.x, q.z, c.v.hint, G0), hh = clamp(1 - (q.y - c.v.p.cg - g.h) / 2.4, 0, 1); if (hh > 0.02) { Y.set(g.nx, g.ny, g.nz); Z.set(c.v.R[2], 0, c.v.R[8]); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); M.makeBasis(X.multiplyScalar(m.car.W * 1.42 * (0.7 + 0.3 * hh)), Y, Z.multiplyScalar(m.car.L * 1.24 * (0.7 + 0.3 * hh))); M.setPosition(q.x, g.h + 0.045, q.z); this.blob.setMatrixAt(bi++, M); } }
      }
      this.blob.count = bi; this.blob.instanceMatrix.needsUpdate = true;
      if (this.ghosts.length) this.moveGhosts(race, P); if (w.esc) w.esc.update(paused ? 0 : dt, race, this); if (w.lug) w.lug.update(paused ? 0 : dt, race, this); w.clima.update(paused ? 0 : dt, this.cam, race);
      this.focus.set(P.x, P.y, P.z); w.update(paused ? 0 : dt, this.cam, this.focus); fx.flush();
      if (this.post) { const u = this.post.u, k = this.effects ? smooth(28, 62, v.speed) : 0; u.blur.value = damp(u.blur.value, this.fin ? 0 : k * 0.030 + (v.launch > 0 ? 0.015 : 0), 6, dt || 0.016); this.flash = Math.max(0, this.flash - dt * 2.2); u.flash.value = this.flash * 0.22; }
      this.R.toneMappingExposure = w.exp; this.draw();
    }
    draw() { if (this.lost) return; if (this.pend) this.talla(); this.pintado = true; if (this.post) this.post.render(this.scene, this.cam); else { this.R.setRenderTarget(null); this.R.render(this.scene, this.cam); } }

    /** Traduce los sucesos físicos a efectos visibles y sonoros. */
    events(c, dt) {
      const v = c.v, fx = this.fx, me = c.me, au = RR.audio, cp = this.cam.position, d = me ? 0 : Math.hypot(v.x - cp.x, v.z - cp.z), vol = me ? 1 : sat(1 - d / 70) * 0.6;
      for (const e of v.ev) switch (e.t) {
        case 'choque': { const k = sat((e.v - 1.2) / 14); if (d < 90) { if (['guarda', 'muro', 'roca', 'penasco', 'coche', 'casa', 'casona', 'torre'].includes(e.k)) fx.sparks(e.x, e.y, e.z, 6 + k * 26, v.vx, v.vz); if (['pino', 'haya', 'abedul', 'olivo', 'pinoMed', 'cipres', 'troncoCaido', 'tocon', 'valla', 'lena'].includes(e.k)) fx.chips(e.x, e.y, e.z, 5 + k * 14, v.vx * 0.3, 1, v.vz * 0.3, WOOD); else if (e.k === 'paca') fx.chips(e.x, e.y, e.z, 14, v.vx * 0.3, 1, v.vz * 0.3, STRAW, 1.3); }
          if (me) { this.shake = Math.min(1.4, this.shake + k * 1.5 + 0.12); if (k > 0.25) this.flash = Math.max(this.flash, k); this.hit = { x: e.nx, z: e.nz, k }; } au && au.impact(e.k, e.v, vol, me); break; }
        case 'daño': if (e.k > 0.012 && d < 160) { c.mesh.dent(e.lx, e.lz, sat(e.k * 1.9)); const D = v.dmg, lose = (k, th, val) => { if (val > th && !c.mesh.lost[k] && c.mesh.parts[k]) { const m = c.mesh.detach(k); if (m) { this.scene.add(m); fx.deb.addMesh(m, new T3.Vector3(v.vx * 0.55 + rnd(-2, 2), rnd(2.5, 5), v.vz * 0.55 + rnd(-2, 2))); au && me && au.impact('chapa', 9, 0.7, me); } } }; lose('bf', 0.52, D.f); lose('br', 0.52, D.r); lose('wing', 0.78, D.r); } break;
        case 'rompe': { const b = this.world.breakProp(e.k, e.idx); if (b && d < 120) { if (e.k === 'gente') break; b.tint = null; fx.deb.addProp(b, e.vx * 0.75 + rnd(-2, 2), rnd(2.5, 4) + e.v * 0.10, e.vz * 0.75 + rnd(-2, 2)); const C = { paca: STRAW, alpaca: STRAW, bidon: RED }[e.k]; if (C) fx.chips(e.x, e.y + 0.4, e.z, e.k === 'paca' ? 26 : 9, e.vx * 0.5, 1.5, e.vz * 0.5, C, e.k === 'paca' ? 1.3 : 1); } if (me) this.shake = Math.min(1, this.shake + 0.14 + (e.k === 'paca' || e.k === 'bidon' ? 0.2 : 0)); au && au.impact(e.k, 4 + e.v * 0.15, vol, me); break; }
        case 'roce': if (d < 60) { if (e.k !== 'suelo') fx.sparks(e.x, e.y, e.z, 3, v.vx, v.vz); } au && me && au.scrape(e.k, e.v); break;
        case 'fondo': if (d < 70) { const S = RR.SURF[v.w[2].surf].id; if (S === 'asfalto' || S === 'roca') fx.sparks(e.x, e.y + 0.05, e.z, 8, v.vx, v.vz); else fx.puff(e.x, e.y, e.z, 4, fx.dust(S).c, 1.8, 0.4, v.vx * 0.3, v.vz * 0.3); } if (me) this.shake = Math.min(1.2, this.shake + sat(e.v / 14) * 0.7); au && au.impact('fondo', e.v, vol, me); break;
        case 'aterriza': if (d < 80) { const S = RR.SURF[v.w[2].surf].id, D = fx.dust(S); if (D.k > 0.05) for (const w of v.w) fx.puff(w.gx, w.gy, w.gz, 3, D.c, 2.3, 0.42, v.vx * 0.35, v.vz * 0.35); } if (me) { this.shake = Math.min(1.2, this.shake + sat(e.air) * 0.55); au && au.land(e.air, e.v); } break;
        case 'marcha': if (me) { au && au.shift(e.up); if (e.up && v.p.car.cls !== 'compacto' && v.p.turbo && Math.random() < 0.75) this.backfire(c); } break;
      }
      v.ev.length = 0;
      if (me && v.limiter > 0 && v.p.turbo && Math.random() < dt * 9) this.backfire(c);
    }
    backfire(c) { const v = c.v, S = c.mesh.g.S, L = v.p.L / 2, z0 = (v.p.b - v.p.a) / 2, R = v.R; for (const x of S.exh) { const y = v.p.car.ride + 0.085 - v.p.cg, z = -L - z0 - 0.10; this.fx.flame(v.x + R[0] * x + R[1] * y + R[2] * z, v.y + R[3] * x + R[4] * y + R[5] * z, v.z + R[6] * x + R[7] * y + R[8] * z, v.vx * 0.96, v.vz * 0.96); } RR.audio && RR.audio.pop(); }

    /* ---------- Cámara de televisión: puestos fijos a pie de tramo ---------- */
    puestos() {
      const T = this.T; if (T.tvs) return T.tvs; const L = T.tvs = [], alto = T.cols.filter(q => q.h > 1.5 && q.rad < 12); let lado = 1;
      for (let s = T.startS - 14; s < T.finishS + 40; s += 74) {
        let best = null; for (const ds of [0, 16, -16]) for (const sd of [lado, -lado]) for (const off of [3.2, 6]) {
          const i = T.wrap(Math.round((s + ds) / T.DS)), p = T.point(s + ds, sd * (T.hw[i] + off)), suelo = Math.max(T.heightAt(p.x, p.z), T.y[i] - 0.4), cerca = alto.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 85); if (cerca.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.rad + 1.5) || (T.water != null && suelo < T.water)) continue;
          for (const alt of [2.3, 4.2]) {
            const y = suelo + alt; let c = (sd === lado ? 0 : 0.8) + Math.abs(ds) * 0.02 + (alt > 3 ? 0.6 : 0);
            for (let u = -66; u <= 34; u += 7) {
              const j = T.wrap(Math.round((s + ds + u) / T.DS)), dx = T.x[j] - p.x, dz = T.z[j] - p.z, l = Math.hypot(dx, dz) || 1, yj = T.y[j] + 0.8; let tapa = 0;
              for (const q of cerca) { const a = ((q.x - p.x) * dx + (q.z - p.z) * dz) / l; if (a > 0 && a < l - 1 && Math.abs((q.x - p.x) * dz - (q.z - p.z) * dx) / l < Math.max(q.rad, 0.8)) { tapa = 1; break; } }
              for (let k = 1; k < 9 && !tapa; k++) { const f = k / 9; if (T.heightAt(p.x + dx * f, p.z + dz * f) > y + (yj - y) * f) tapa = 1; } c += tapa;
            }
            if (!best || c < best.c) best = { c, s: s + ds, x: p.x, y, z: p.z };
          }
        }
        if (!best) continue;
        L.push(best); lado = -lado;
      }
      return L;
    }
    /** ¿Se ve el coche desde ese puesto, sin una loma en medio? */
    alcanza(q, P) { for (let k = 1; k < 10; k++) { const f = k / 10; if (this.T.heightAt(q.x + (P.x - q.x) * f, q.z + (P.z - q.z) * f) > q.y + (P.y + 0.5 - q.y) * f) return false; } return true; }
    /** Devuelve false si ningún puesto tiene buena vista: entonces manda la cámara de persecución. */
    tele(P, sp, dt, snap) {
      const L = this.puestos(), s = this.race.me.prog + this.T.startS, cam = this.cam, vale = o => o && s < o.s + 16 && s > o.s - 120; let q = this.tv; this.tvT = (this.tvT || 0) - dt;
      if (!vale(q) || this.tvT <= 0) { this.tvT = 0.25; if (!vale(q) || !this.alcanza(q, P)) q = L.filter(vale).find(o => this.alcanza(o, P)) || null; }
      const corte = snap || q !== this.tv; this.tv = q; if (!q) { if (corte) this.cy = this.camY = null; return false; }
      const d = Math.hypot(P.x - q.x, P.y - q.y, P.z - q.z), pr = this.w < this.h ? 1.7 : 1, f = clamp(2 * Math.atan(3.1 * pr / Math.max(d, 4)) * 180 / Math.PI, 7 * pr, 58), v = this.race.player, ad = clamp(sp * 0.05, 0, 1.6), h = Math.hypot(v.vx, v.vz) || 1;
      V2.set(P.x + v.vx / h * ad, P.y + 0.35, P.z + v.vz / h * ad); if (corte) { this.lk.copy(V2); cam.fov = f; } else { this.lk.lerp(V2, 1 - Math.exp(-14 * dt)); cam.fov = damp(cam.fov, f, 5, dt); } cam.position.set(q.x, q.y, q.z); cam.up.set(0, 1, 0); cam.lookAt(this.lk); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return true;
    }

    /** Ante el dragón, la cámara se abre para que quepan los dos. */
    cine(P, race) {
      const e = this.world.esc, T = race.T, i = race.me.pi, k = smooth(0.4, 1.7, e.tx), b = smooth(0, 1.6, e.boom), pr = this.w < this.h, a = (pr ? 11.5 : 8.8) + 4 * b, l = pr ? 1.1 : 2.5, x = P.x - T.tx[i] * a + T.tz[i] * l, z = P.z - T.tz[i] * a - T.tx[i] * l;
      this.cam.position.lerp(V1.set(x, Math.max(T.heightAt(x, z) + 0.7, P.y + 2.3 + 1.5 * b), z), k); const D = e.draP, u = pr ? 0.5 : 0.62; this.lk.lerp(V2.set(lerp(P.x, D.x, u), lerp(P.y + 0.6, D.y + 5.4, pr ? 0.62 : u), lerp(P.z, D.z, u)), k);
    }

    /* ---------- Cámara de carrera ---------- */
    camera(dt, snap) {
      let C = CAMS[this.camMode]; const race = this.race, v = race.player, P = race.pose(race.me), cam = this.cam, T = race.T; this.focus.set(P.x, P.y, P.z);
      const hd = Math.atan2(2 * (P.qx * P.qz + P.qw * P.qy), 1 - 2 * (P.qx * P.qx + P.qy * P.qy)), sp = v.speed, k = this.shake; this.shake = Math.max(0, k - dt * (1.6 + k * 2.4)); this.sT = (this.sT || 0) + dt;
      const rough = race.state === 'carrera' && v.grounded ? sat(sp / 45) * (RR.SURF[v.w[0].surf].rough > 0.012 ? 0.022 : 0.008) : 0, sh = (f, a) => (Math.sin(this.sT * f) + Math.sin(this.sT * f * 1.73 + a)) * 0.5, q = this.effects ? k * k * 0.45 + rough : k * k * 0.1;
      if (race.state === 'meta' && this.world.lug && this.world.lug.on && this.world.lug.fin && this.world.lug.fin.camara(this, P, dt, snap)) return;
      if (race.state === 'meta') {                                       // llegada: órbita alrededor del coche
        this.fin += dt; const a = hd + 0.62 + this.fin * 0.10, d = 6.8, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d, s = snap ? 1 : 1 - Math.exp(-2.4 * dt); cam.position.lerp(V1.set(x, Math.max(P.y + 1.5, T.heightAt(x, z) + 0.7), z), s); this.lk.lerp(V2.set(P.x, P.y + 0.35, P.z), 1 - Math.exp(-7 * dt)); cam.up.set(0, 1, 0); cam.lookAt(this.lk); cam.fov = damp(cam.fov, this.fov(44), 2, dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return;
      }
      if (C.tele) { if (!race.at && !(race.atajos && race.me.prog + race.o.track.startS > 1950) && this.tele(P, sp, dt, snap)) return; C = CAMS[0]; }
      const tr = race.tr; if (tr && (C.hood && tr.f > 1 || C.top && tr.f > 0)) C = CAMS[0];
      if (C.hood) {
        const x = P.qx, y = P.qy, z = P.qz, w = P.qw, R0 = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], yy = 0.86, zz = 0.30, la = clamp(v.beta, -0.5, 0.5) * 0.35;
        cam.position.set(P.x + R0[1] * yy + R0[2] * zz, P.y + R0[4] * yy + R0[5] * zz, P.z + R0[7] * yy + R0[8] * zz); this.lk.set(cam.position.x + (R0[2] * Math.cos(la) + R0[0] * Math.sin(la)) * 12, cam.position.y + R0[5] * 12 - 0.35, cam.position.z + (R0[8] * Math.cos(la) + R0[6] * Math.sin(la)) * 12); cam.up.set(R0[1] * 0.6, 1, R0[7] * 0.6).normalize(); this.cy = hd;
      } else {
        // El encuadre mira hacia donde va el coche, no solo hacia donde apunta
        const bt = v.vf > 3 ? clamp(v.beta, -0.9, 0.9) : 0, want = hd + bt * 0.55; if (this.cy == null || snap) { this.cy = want; this.cyy = P.y; this.cd = C.d; }
        this.cy += U.angle(want - this.cy) * (1 - Math.exp(-(v.vf < -1 ? 2 : 5.6) * dt)); this.cyy = clamp(damp(this.cyy, P.y, v.grounded ? 13 : 7, dt), P.y - 1.2, P.y + 0.9);
        const acc = clamp((sp - (this.sp0 == null ? sp : this.sp0)) / Math.max(dt, 0.004), -14, 14); this.sp0 = sp; this.ac = damp(this.ac || 0, acc, 3, dt); this.cd = damp(this.cd, C.d + sat(sp / 55) * 1.0 + this.ac * 0.030, 5, dt);
        const pr = this.w < this.h ? 1.08 : 1, d = this.cd * pr, h = C.h * pr, sx = Math.sin(this.cy), sz = Math.cos(this.cy), sl = clamp(v.R[5], -0.35, 0.35), x = P.x - sx * d, z = P.z - sz * d, g = T.heightAt(x, z) + 0.75, y = Math.max(g, this.cyy + h - v.p.cg * 0.4 - (C.top ? 0 : sl * d * 0.62)); this.camY = this.camY == null || snap ? y : Math.max(g, damp(this.camY, y, 16, dt));
        cam.position.set(x, this.camY, z); this.lk.set(P.x + sx * C.la, this.cyy + C.ly + sl * C.la * 0.62, P.z + sz * C.la); const roll = clamp(-v.wy * sp * 0.0009, -0.04, 0.04); this.roll = damp(this.roll || 0, this.effects ? roll : 0, 4, dt); cam.up.set(Math.cos(this.cy) * this.roll, 1, -Math.sin(this.cy) * this.roll).normalize();
      }
      if (tr && tr.f > 2) this.cine(P, race);
      cam.position.x += sh(41, 1) * q; cam.position.y += sh(53, 2) * q * 0.9; cam.position.z += sh(47, 3) * q; cam.lookAt(this.lk);
      const f = C.fov + smooth(12, 58, sp) * (C.top ? 6 : 15) + (v.launch > 0 ? 3 : 0); cam.fov = snap ? this.fov(f) : damp(cam.fov, this.fov(f), 3.2, dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    }
  }
  RR.View = View;
  const G0 = {}, GH = {}, V1 = new T3.Vector3(), V2 = new T3.Vector3(), MM = new T3.Matrix4(), VX = new T3.Vector3(), VY = new T3.Vector3(), VZ = new T3.Vector3(), lin = h => { const c = col(h); return [c.r, c.g, c.b]; }, WOOD = lin('#8a6a48'), STRAW = lin('#e3b04c'), RED = lin('#c8202a'), LEAF = ['#cc6428', '#df8a30', '#b04e2c', '#e6ae3e'].map(lin);
})();
