/* HISPANOS RALLY — la hora y el tiempo de los retos del día: noche con faros y fuegos artificiales, lluvia con
   relámpagos, niebla y atardecer. Solo cambia lo que se ve y se oye; el agarre de cada reto está en data.js. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX, { lerp, clamp } = U, R = Math.random, rnd = (a, b) => a + (b - a) * R();

  /* Además de lo de siempre — faros: fuerza de las luces del coche · rain: lluvia · fuegos: fuegos artificiales · haz: conos de luz · ciega: sin montañas al fondo */
  Object.assign(RR.LIGHTS, {
    noche: { az: 146, el: 37, sun: '#8fb0ff', si: 0.62, sky: '#5a76c4', gnd: '#2a3350', hi: 0.40, top: '#060a1c', hor: '#1a2649', fog: [30, 460], cloud: 0.16, cc: '#33406a', exp: 1.12, stars: 1, moon: 1, night: 1, suelo: '#232a3a', faros: 1, haz: 0.5, fuegos: 1 },
    nochevieja: { az: 146, el: 37, sun: '#a4bcff', si: 0.52, sky: '#7c92c4', gnd: '#38435c', hi: 0.50, top: '#10162a', hor: '#3b4763', fog: [2, 43], ciega: 1, cloud: 0.1, cc: '#33406a', exp: 1.14, stars: 1, moon: 1, night: 1, suelo: '#2c3446', faros: 1, haz: 0.8, fuegos: 1, atajos: 1 },
    lluvia: { az: 146, el: 37, sun: '#d3deea', si: 0.70, sky: '#b4c2d0', gnd: '#777a68', hi: 0.86, top: '#66788b', hor: '#9fadb8', fog: [14, 300], cloud: 1, cc: '#8493a1', exp: 0.98, suelo: '#6d7550', faros: 0.6, haz: 0.22, rain: 1 },
    niebla: { az: 146, el: 37, sun: '#fff2dc', si: 0.42, sky: '#e3e8ea', gnd: '#b2b3a4', hi: 1.02, top: '#cfd8db', hor: '#d3dadc', fog: [5, 66], cloud: 1, cc: '#d6dddf', exp: 1.0, suelo: '#a7ab98', faros: 0.75, haz: 0.35, ciega: 1 },
    ocaso: { az: 146, el: 11, sun: '#ff9d52', si: 3.0, sky: '#d7a9b8', gnd: '#86624a', hi: 0.86, top: '#3c5398', hor: '#ffb987', fog: [40, 820], cloud: 0.46, cc: '#ffb69c', exp: 1.0, suelo: '#8a6a44', faros: 0.35 }
  });
  RR.luz = 'evento';

  /* ---------- Lluvia: una caja de gotas que acompaña a la cámara ---------- */
  function lluvia(n) {
    const p = new Float32Array(n * 12), e = new Float32Array(n * 8), ix = []; for (let i = 0; i < n; i++) { const a = R(), b = R(), c = R(); for (let k = 0; k < 4; k++) { p.set([a, b, c], (i * 4 + k) * 3); e[(i * 4 + k) * 2] = k >> 1; e[(i * 4 + k) * 2 + 1] = k & 1 ? 1 : -1; } const v = i * 4; ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('aE', new T3.BufferAttribute(e, 2)); g.setIndex(ix);
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { uD: { value: new T3.Vector3() }, uV: { value: new T3.Vector3() }, uC: { value: new T3.Color('#dce8f4') }, uA: { value: 0.34 }, uR: { value: new T3.Vector2(1, 1) } },
      vertexShader: `attribute vec2 aE; uniform vec3 uD, uV; uniform vec2 uR; varying float vA;
        void main() { vec3 B = vec3(34.0, 15.0, 34.0), q = mod(position * B + uD - cameraPosition, B) - B * 0.5; float d = length(q); vec3 w = q + cameraPosition;
          vec4 a = projectionMatrix * viewMatrix * vec4(w, 1.0), b = projectionMatrix * viewMatrix * vec4(w + uV * 0.020, 1.0); if (a.w < 0.6 || b.w < 0.6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
          vec2 s = (b.xy / b.w - a.xy / a.w) * uR, t = s / max(length(s), 1e-4), n = vec2(-t.y, t.x) * aE.y * clamp(11.0 / d, 0.9, 2.6) / uR; vec4 p = aE.x > 0.5 ? b : a; p.xy += n * p.w; gl_Position = p; vA = smoothstep(1.2, 3.0, d) * (1.0 - smoothstep(11.0, 17.0, d)) * (0.45 + 0.55 * aE.x); }`,
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying float vA; void main() { gl_FragColor = vec4(uC, uA * vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const q = new T3.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 9; return q;
  }

  /* ---------- Fuegos artificiales: cada cohete es un puñado de puntos que estalla ---------- */
  const COHETES = 6, COLORES = ['#ffce4a', '#ff4a4a', '#58d6ff', '#8dff72', '#ff7ae0', '#fff3d0'];
  function fuegos(n) {
    const N = COHETES * n, p = new Float32Array(N * 3), a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const z = rnd(-1, 1), an = R() * U.TAU, r = Math.sqrt(1 - z * z), k = i % 5 ? rnd(0.86, 1) : rnd(0.35, 0.6); p.set([Math.cos(an) * r * k, z * k, Math.sin(an) * r * k], i * 3); a[i * 2] = Math.floor(i / n); a[i * 2 + 1] = R(); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('aI', new T3.BufferAttribute(a, 2));
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { uP: { value: Array.from({ length: COHETES }, () => new T3.Vector4(0, -500, 0, 30)) }, uT: { value: new Float32Array(COHETES).fill(9) }, uC: { value: Array.from({ length: COHETES }, () => new T3.Color()) }, uH: { value: 800 }, uK: { value: 1 }, uB: { value: 1 } },
      vertexShader: `attribute vec2 aI; uniform vec4 uP[${COHETES}]; uniform float uT[${COHETES}], uH, uK; uniform vec3 uC[${COHETES}]; varying vec3 vC; varying float vA;
        void main() { int i = int(aI.x + 0.5); float t = uT[i]; vec4 P = uP[i]; vec3 w; float s = 1.0;
          if (t < 0.0) { w = P.xyz + vec3(sin(aI.y * 40.0) * 0.3, t * 62.0 - aI.y * 7.0, 0.0); vA = aI.y < 0.25 ? 0.8 : 0.0; vC = vec3(1.0, 0.72, 0.4); s = 0.7; }
          else { float e = 1.0 - exp(-2.7 * t); w = P.xyz + position * P.w * e - vec3(0.0, 4.2 * t * t, 0.0); float f = clamp(1.0 - t / (1.7 + aI.y * 0.8), 0.0, 1.0); vA = f * f * (t > 0.9 ? 0.55 + 0.45 * sin(t * 46.0 + aI.y * 90.0) : 1.0); vC = mix(uC[i], vec3(1.0), 0.75 * exp(-7.0 * t)); } vA *= uK;
          vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = vA > 0.004 ? clamp(uH * 2.1 * s / max(-v.z, 1.0), 1.6, 11.0) : 0.0; }`,
      fragmentShader: 'uniform float uB; varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vA < 0.004) discard; gl_FragColor = vec4(vC * (1.6 + 2.2 * smoothstep(0.3, 0.0, d)) * uB, vA * smoothstep(0.5, 0.12, d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const q = new T3.Points(g, m); q.frustumCulled = false; q.renderOrder = -40; return q;
  }

  /* ---------- Conos de luz de los faros ---------- */
  function haz() {
    const p = [], c = [], N = [], n = 14; for (const s of [0.52, -0.52]) for (let i = 0; i < n; i++) { const a = i / n * U.TAU, b = (i + 1) / n * U.TAU, V = (an, r, z) => [s + Math.cos(an) * r + (z ? s * 0.6 : 0), Math.sin(an) * r * 0.55 - (z ? 0.35 : 0), z], A = V(a, 0.10, 0), B = V(b, 0.10, 0), C = V(b, 1.9, 13), D = V(a, 1.9, 13); p.push(...A, ...B, ...C, ...A, ...C, ...D); c.push(1, 1, 0, 1, 0, 0); for (const q of [a, b, b, a, b, a]) N.push(Math.cos(q), Math.sin(q) * 1.6, -0.14); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new T3.Float32BufferAttribute(c, 1)); g.setAttribute('aN', new T3.Float32BufferAttribute(N, 3));
    const m = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { uA: { value: 0.3 }, uE: { value: 0 } }, vertexShader: 'attribute float aK; attribute vec3 aN; varying float vK, vF; void main() { vK = aK; vec4 v = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * aN), normalize(v.xyz))); gl_Position = projectionMatrix * v; }',
      // de lado se difuminan los bordes; desde detrás, como en la cámara de carrera, se ven enteros (uE)
      fragmentShader: 'varying float vK, vF; uniform float uA, uE; void main() { float m = mix(0.6 * smoothstep(0.05, 0.8, vF), 1.0, uE); gl_FragColor = vec4(vec3(1.0, 0.93, 0.74) * uA * vK * vK * 0.34 * m, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const q = new T3.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 6; return q;
  }

  class Clima {
    constructor(w) { this.w = w; this.g = new T3.Group(); w.root.add(this.g); w.fuera.push(this.g); this.L = {}; this.vc = new T3.Vector3(); this.pc = new T3.Vector3(); }
    quita(k) { const o = this[k]; if (!o) return; this[k] = null; if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }
    /** Monta lo que pide la luz L y desmonta lo anterior. */
    pon(L) {
      for (const k of ['agua', 'fue', 'faro', 'haz', 'fT']) this.quita(k); this.L = L; this.nuevo = true; this.rayo = 0; this.rT = 5; const Q = this.w.q.id, alta = Q === 'alta', baja = Q === 'baja';
      if (L.rain) this.g.add(this.agua = lluvia(alta ? 1500 : baja ? 520 : 950));
      if (L.fuegos) { this.g.add(this.fue = fuegos(alta ? 150 : baja ? 64 : 100)); this.coh = Array.from({ length: COHETES }, (_, i) => ({ t: -1.2 - i * 0.55 - R() * 0.5, dur: 2.4, vivo: false })); }
      if (L.faros) { const f = this.faro = new T3.SpotLight('#ffeccb', 0, 120, 0.56, 0.85, 0.9); f.target.position.set(0, 0, 20); this.w.root.add(f, f.target); this.fT = f.target; }
      if (L.haz) { this.w.root.add(this.haz = haz()); this.haz.material.uniforms.uA.value = L.haz; }
    }
    update(dt, cam, race) {
      const L = this.L; if (!L.rain && !L.faros && !L.fuegos) return; const w = this.w, P = race.pose(race.me), v = race.player, C = cam.position, tr = race.tr, vivo = !(tr && tr.f > 4), dentro = !!w.osc;
      if (this.nuevo) { this.pc.copy(C); this.nuevo = false; } if (dt > 0) { this.vc.subVectors(C, this.pc).multiplyScalar(1 / dt); if (this.vc.length() > 95) this.vc.set(0, 0, 0); } this.pc.copy(C);
      const x = P.qx, y = P.qy, z = P.qz, q = P.qw, fx = 2 * (x * z + q * y), fy = 2 * (y * z - q * x), fz = 1 - 2 * (x * x + y * y), h = Math.hypot(fx, fz) || 1;
      if (this.faro) {      // el foco va alto y algo atrás: así baña la pista en vez de rozarla
        const f = this.faro; f.intensity = vivo ? L.faros * (L.night ? 150 : 62) : 0; f.position.set(P.x - fx / h * 3.4, P.y + 6.2, P.z - fz / h * 3.4); f.target.position.set(P.x + fx / h * 21, P.y + fy * 16 - 1.2, P.z + fz / h * 21); f.target.updateMatrixWorld();
      }
      if (this.haz) { const o = this.haz, c = v.p; o.visible = vivo && !dentro; o.position.set(P.x + fx * c.L * 0.46, P.y + fy * c.L * 0.46 + 0.14, P.z + fz * c.L * 0.46); o.quaternion.set(x, y, z, q); const dx = P.x - C.x, dy = P.y - C.y, dz = P.z - C.z; o.material.uniforms.uE.value = clamp(((dx * fx + dy * fy + dz * fz) / (Math.hypot(dx, dy, dz) || 1) - 0.4) / 0.4, 0, 1); }
      if (this.agua) { const u = this.agua.material.uniforms, B = [34, 15, 34], V = [2.6, -17, 1.4], D = u.uD.value; ['x', 'y', 'z'].forEach((k, i) => { D[k] = U.mod(D[k] + V[i] * dt, B[i]); }); u.uV.value.set(V[0], V[1], V[2]).sub(this.vc); w.R.getDrawingBufferSize(u.uR.value).multiplyScalar(0.5); this.truena(dt); }
      if (this.fue) this.cohetes(dt, P, fx / h, fz / h);
    }
    /** Relámpagos: la luz del cielo se dispara un instante y el trueno llega después. */
    truena(dt) {
      const w = this.w; if ((this.rT -= dt) <= 0) { this.rT = rnd(6, 15); this.rayo = 1; this.eco = 2; const A = RR.audio; if (A && A.ok) A.trueno(rnd(0.5, 1.7)); }
      if (this.rayo > 0) { this.rayo = Math.max(0, this.rayo - dt * 3.4); if (this.eco && this.rayo < 0.55) { this.eco--; this.rayo = 0.95; } if (this.eco && this.eco < 2 && this.rayo < 0.5) this.eco = 0; } if (!w.osc) w.hemi.intensity = w.hemiI * (1 + 2.6 * this.rayo * this.rayo);
    }
    cohetes(dt, P, fx, fz) {
      const u = this.fue.material.uniforms, T = u.uT.value, lg = this.w.lug; u.uB.value = this.w.q.post ? 1 : 0.5; u.uK.value = lg && lg.on ? (lg.activo < 0 ? lerp(0.28, 1, lg.fin ? lg.fin.claro : 0) : 1) : 1; u.uH.value = this.w.R.getDrawingBufferSize(V2).y;
      this.coh.forEach((c, i) => {
        const a = c.t; c.t += dt; if (!c.vivo) { c.vivo = true; const an = Math.atan2(fx, fz) + rnd(-0.62, 0.62), d = rnd(250, 380); c.x = Math.sin(an) * d; c.z = Math.cos(an) * d; u.uP.value[i].set(0, P.y + d * rnd(0.17, 0.30), 0, d * rnd(0.10, 0.16)); u.uC.value[i].set(COLORES[Math.floor(R() * COLORES.length)]); c.d = d; }
        u.uP.value[i].x = P.x + c.x; u.uP.value[i].z = P.z + c.z;      // van con el coche: tan lejos no se nota y no se escapan por arriba
        if (a < 0 && c.t >= 0) { const A = RR.audio; if (A && A.ok && !this.w.osc) A.cohete(c.d); } if (c.t > 2.6) { c.t = rnd(-1.5, -0.7); c.vivo = false; T[i] = 9; return; } T[i] = c.t;
      });
    }
  }
  const V2 = new T3.Vector2();
  RR.Clima = Clima;
})();
