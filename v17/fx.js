/* HISPANOS RALLY — efectos: polvo, barro, nieve, agua, chispas, humo, destellos de faros,
   huellas de neumático, restos que saltan, y pasada final de imagen. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, T3 = window.THREE, GX = RR.GX;
  const { clamp, lerp, smooth, sat } = U, R = Math.random, rnd = (a, b) => a + (b - a) * R();

  /* ---------- Sprites ---------- */
  let sprTex = null;
  function sprites() {
    if (sprTex) return sprTex; const S = 128, c = GX.canvas(S * 4, S), g = c.getContext('2d'), n = U.noise2(5), im = g.createImageData(S * 4, S), D = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S * 4; x++) {
      const i = Math.floor(x / S), u = (x % S) / S * 2 - 1, v = y / S * 2 - 1, r = Math.hypot(u, v); let a = 0, l = 1;
      if (i === 0) { const f = U.fbm(n, u * 1.9 + 7, v * 1.9, 4); a = sat(1 - r) * smooth(-0.55, 0.45, f + 0.55 - r * 0.9); a *= 1 - smooth(0.72, 1, r); l = 0.80 + 0.26 * f - v * 0.10; }
      if (i === 1) { const q = 0.62 + 0.24 * n(Math.atan2(v, u) * 1.4 + 3, 0.5) + 0.1 * n(Math.atan2(v, u) * 3 + 9, 2); a = 1 - smooth(q - 0.08, q, r); l = 0.72 + 0.42 * sat(-u * 0.5 - v * 0.7 + 0.4); }
      if (i === 2) { a = Math.pow(sat(1 - r), 1.6); l = 1; }
      if (i === 3) { const q = Math.abs(u) + 0.0, w = sat(1 - Math.abs(v) * 1.02); a = Math.pow(sat(1 - q / (0.16 + 0.24 * w)), 1.2) * w; l = 1; }
      const k = (y * S * 4 + x) * 4; D[k] = D[k + 1] = D[k + 2] = sat(l) * 255; D[k + 3] = sat(a) * 255;
    }
    g.putImageData(im, 0, 0); sprTex = new T3.CanvasTexture(c); sprTex.flipY = false; sprTex.premultiplyAlpha = false; sprTex.colorSpace = T3.NoColorSpace; return sprTex;
  }

  class Particles {
    constructor(max) {
      this.max = max; this.n = 0; this.f = new Float32Array(max * 16);   // x y z vx vy vz vida vidaMax s0 s1 alfa giro vgiro grav arrastre tipo
      this.col = new Float32Array(max * 3); const g = this.g = new T3.InstancedBufferGeometry();
      g.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      this.aP = new T3.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aQ = new T3.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aC = new T3.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      for (const [n, a] of [['iP', this.aP], ['iQ', this.aQ], ['iC', this.aC]]) { a.setUsage(T3.DynamicDrawUsage); g.setAttribute(n, a); }
      this.mat = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, blendEquation: T3.AddEquation,
        uniforms: { t: { value: sprites() }, uL: { value: new T3.Color(1, 1, 1) }, uF: { value: new T3.Color() }, uFr: { value: new T3.Vector2(50, 500) } },
        vertexShader: `attribute vec4 iP, iQ; attribute vec3 iC; varying vec2 vU; varying vec4 vC; varying float vK, vD;
          void main() { vec4 m = viewMatrix * vec4(iP.xyz, 1.0); float s = sin(iQ.x), c = cos(iQ.x); vec2 q = position.xy * vec2(1.0, iQ.w); m.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iP.w; gl_Position = projectionMatrix * m; vD = -m.z;
            float cell = floor(iQ.z); vU = vec2((position.x * 0.5 + 0.5 + mod(cell, 4.0)) * 0.25, position.y * 0.5 + 0.5); vK = step(3.5, cell); vC = vec4(iC, iQ.y * smoothstep(0.25, 1.4, vD)); }`,
        fragmentShader: `uniform sampler2D t; uniform vec3 uL, uF; uniform vec2 uFr; varying vec2 vU; varying vec4 vC; varying float vK, vD;
          void main() { vec4 s = texture2D(t, vU); float a = s.a * vC.a; if (a < 0.004) discard; vec3 c = vC.rgb * s.rgb * mix(uL, vec3(1.0), vK); float f = clamp((vD - uFr.x) / (uFr.y - uFr.x), 0.0, 1.0); c = mix(c, uF * (1.0 - vK), f); gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vK)); }` });
      this.mesh = new T3.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; this.head = 0;
    }
    add(x, y, z, vx, vy, vz, life, s0, s1, a, c, type, grav, drag) {
      let i; if (this.n < this.max) i = this.n++; else { i = this.head = (this.head + 1) % this.max; }
      const f = this.f, k = i * 16; f[k] = x; f[k + 1] = y; f[k + 2] = z; f[k + 3] = vx; f[k + 4] = vy; f[k + 5] = vz; f[k + 6] = f[k + 7] = life; f[k + 8] = s0; f[k + 9] = s1; f[k + 10] = a; f[k + 11] = R() * 6.28; f[k + 12] = rnd(-1, 1); f[k + 13] = grav || 0; f[k + 14] = drag || 0; f[k + 15] = type || 0;
      this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    }
    update(dt, T) {
      const f = this.f, P = this.aP.array, Q = this.aQ.array, C = this.aC.array, col = this.col;
      for (let i = 0; i < this.n; i++) {
        const k = i * 16; f[k + 6] -= dt;
        if (f[k + 6] <= 0) { const l = --this.n; if (l !== i) { f.copyWithin(k, l * 16, l * 16 + 16); col.copyWithin(i * 3, l * 3, l * 3 + 3); } i--; continue; }
        const d = Math.exp(-f[k + 14] * dt); f[k + 3] *= d; f[k + 5] *= d; f[k + 4] = f[k + 4] * d - f[k + 13] * dt; f[k] += f[k + 3] * dt; f[k + 1] += f[k + 4] * dt; f[k + 2] += f[k + 5] * dt; f[k + 11] += f[k + 12] * dt * (f[k + 13] > 1 ? 6 : 1);
        const t = 1 - f[k + 6] / f[k + 7], ty = f[k + 15], soft = ty === 0 || ty === 2;
        P[i * 4] = f[k]; P[i * 4 + 1] = f[k + 1]; P[i * 4 + 2] = f[k + 2]; P[i * 4 + 3] = lerp(f[k + 8], f[k + 9], soft ? 1 - (1 - t) * (1 - t) : t);
        Q[i * 4] = f[k + 11]; Q[i * 4 + 1] = f[k + 10] * (soft ? Math.min(1, t * 9) * (1 - t) * (1 - t * 0.3) : 1 - smooth(0.7, 1, t)); Q[i * 4 + 2] = ty; Q[i * 4 + 3] = 1;
        C[i * 3] = col[i * 3]; C[i * 3 + 1] = col[i * 3 + 1]; C[i * 3 + 2] = col[i * 3 + 2];
      }
      this.base = this.n;
    }
    /** Destellos de un solo fotograma, detrás de las partículas vivas. */
    flare(x, y, z, s, a, c, cell) { const i = this.base; if (i >= this.max) return; this.base++; const P = this.aP.array, Q = this.aQ.array, C = this.aC.array; P[i * 4] = x; P[i * 4 + 1] = y; P[i * 4 + 2] = z; P[i * 4 + 3] = s; Q[i * 4] = 0; Q[i * 4 + 1] = a; Q[i * 4 + 2] = cell == null ? 6 : cell; Q[i * 4 + 3] = 1; C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; }
    flush() { this.g.instanceCount = this.base; this.mesh.visible = this.base > 0; this.aP.needsUpdate = this.aQ.needsUpdate = this.aC.needsUpdate = true; }
    clear() { this.n = 0; this.base = 0; }
    dispose() { this.g.dispose(); this.mat.dispose(); }
  }

  /* ---------- Huellas de neumático ---------- */
  class Tracks {
    constructor(max) {
      this.max = max; const g = this.g = new T3.BufferGeometry(); this.P = new Float32Array(max * 12); this.A = new Float32Array(max * 16); this.i = 0; this.last = new Map();
      const ix = new Uint32Array(max * 6); for (let q = 0; q < max; q++) { const a = q * 4, k = q * 6; ix[k] = a; ix[k + 1] = a + 1; ix[k + 2] = a + 2; ix[k + 3] = a + 1; ix[k + 4] = a + 3; ix[k + 5] = a + 2; }
      this.aP = new T3.BufferAttribute(this.P, 3); this.aA = new T3.BufferAttribute(this.A, 4); this.aP.setUsage(T3.DynamicDrawUsage); this.aA.setUsage(T3.DynamicDrawUsage); g.setAttribute('position', this.aP); g.setAttribute('aA', this.aA); g.setIndex(new T3.BufferAttribute(ix, 1));
      this.mat = new T3.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: T3.CustomBlending, blendSrc: T3.ZeroFactor, blendDst: T3.SrcColorFactor, blendEquation: T3.AddEquation, side: T3.DoubleSide,
        vertexShader: 'attribute vec4 aA; varying vec4 vA; varying float vD; void main() { vA = aA; vec4 m = modelViewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
        fragmentShader: 'varying vec4 vA; varying float vD; void main() { float a = vA.a * smoothstep(110.0, 50.0, vD); if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(1.0), vA.rgb, a), 1.0); }' });
      this.mesh = new T3.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.dirty = false;
    }
    /** Punto de huella de la rueda key en (x,y,z) con dirección lateral (sx,sz). */
    add(key, x, y, z, sx, sz, w, c, a) {
      let l = this.last.get(key); if (a < 0.02) { if (l) l.on = false; return; }
      const p = { x, y: y + 0.03, z, sx: sx * w, sz: sz * w, a, on: true, c };
      if (l && l.on) { const d = Math.hypot(x - l.x, z - l.z); if (d < 0.34) return; if (d < 3.2) this.quad(l, p); }
      this.last.set(key, p);
    }
    quad(a, b) { const q = this.i % this.max, P = this.P, A = this.A, k = q * 12, m = q * 16; this.i++; P[k] = a.x - a.sx; P[k + 1] = a.y; P[k + 2] = a.z - a.sz; P[k + 3] = a.x + a.sx; P[k + 4] = a.y; P[k + 5] = a.z + a.sz; P[k + 6] = b.x - b.sx; P[k + 7] = b.y; P[k + 8] = b.z - b.sz; P[k + 9] = b.x + b.sx; P[k + 10] = b.y; P[k + 11] = b.z + b.sz; for (let e = 0; e < 4; e++) { const c = b.c; A[m + e * 4] = c[0]; A[m + e * 4 + 1] = c[1]; A[m + e * 4 + 2] = c[2]; A[m + e * 4 + 3] = e < 2 ? a.a : b.a; } this.dirty = true; }
    flush() { if (!this.dirty) return; this.dirty = false; this.aP.needsUpdate = this.aA.needsUpdate = true; this.g.setDrawRange(0, Math.min(this.i, this.max) * 6); }
    clear() { this.i = 0; this.last.clear(); this.g.setDrawRange(0, 0); }
    dispose() { this.g.dispose(); this.mat.dispose(); }
  }

  /* ---------- Restos ---------- */
  class Debris {
    constructor(root, T) { this.root = root; this.T = T; this.L = []; }
    addProp(b, vx, vy, vz) { const m = new T3.InstancedMesh(b.geo, b.mat, 1); m.frustumCulled = false; m.castShadow = true; const p = new T3.Vector3(), q = new T3.Quaternion(), s = new T3.Vector3(); b.m.decompose(p, q, s); if (b.mat.isMeshLambertMaterial && b.tint) { m.setColorAt(0, b.tint); } this.push({ m, inst: true, p, q, s, v: new T3.Vector3(vx, vy, vz), w: new T3.Vector3(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)), t: 3.6, r: 0.25 }); }
    addMesh(m, v) { const p = new T3.Vector3(), q = new T3.Quaternion(), s = new T3.Vector3(); m.updateMatrixWorld(true); m.matrixWorld.decompose(p, q, s); this.push({ m, p, q, s, v, w: new T3.Vector3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)), t: 5, r: 0.12, cx: 0 }); }
    push(d) { if (this.L.length > 14) { const o = this.L.shift(); this.kill(o); } this.root.add(d.m); this.L.push(d); }
    kill(o) { this.root.remove(o.m); if (o.inst) o.m.dispose(); }
    update(dt) {
      const M = new T3.Matrix4(), dq = new T3.Quaternion(), e = new T3.Euler();
      for (let i = this.L.length - 1; i >= 0; i--) {
        const d = this.L[i]; d.t -= dt; if (d.t <= 0) { this.kill(d); this.L.splice(i, 1); continue; }
        d.v.y -= 12 * dt; d.p.addScaledVector(d.v, dt); const h = this.T.heightAt(d.p.x, d.p.z) + d.r; if (d.p.y < h) { d.p.y = h; if (d.v.y < 0) d.v.y *= -0.36; d.v.x *= 0.72; d.v.z *= 0.72; d.w.multiplyScalar(0.62); }
        e.set(d.w.x * dt, d.w.y * dt, d.w.z * dt); d.q.premultiply(dq.setFromEuler(e)); const k = Math.min(1, d.t * 1.6); M.compose(d.p, d.q, d.s.clone().multiplyScalar(k)); if (d.inst) { d.m.setMatrixAt(0, M); d.m.instanceMatrix.needsUpdate = true; } else { d.m.matrixAutoUpdate = false; d.m.matrix.copy(M); }
      }
    }
    clear() { this.L.forEach(o => this.kill(o)); this.L.length = 0; }
  }

  /* ---------- Emisores por firme ---------- */
  const L = h => { const c = new T3.Color(h); return [c.r, c.g, c.b]; };
  const DUST = {
    tierra: { c: L('#b59a78'), k: 1.0, clod: L('#5a4530'), ck: 0.35, mark: [0.70, 0.66, 0.62], ma: 0.34 },
    grava: { c: L('#bdb3a2'), k: 0.95, clod: L('#7a7164'), ck: 0.9, mark: [0.74, 0.72, 0.70], ma: 0.32 },
    arena: { c: L('#dcb887'), k: 1.35, clod: L('#c2945c'), ck: 0.4, mark: [0.80, 0.74, 0.66], ma: 0.40 },
    barro: { c: L('#75604a'), k: 0.22, clod: L('#3c2a1c'), ck: 2.0, mark: [0.52, 0.47, 0.43], ma: 0.55 },
    nieve: { c: L('#f4f8fc'), k: 1.05, clod: L('#e8f0f8'), ck: 0.9, mark: [0.72, 0.80, 0.90], ma: 0.45 },
    hielo: { c: L('#eef6fc'), k: 0.22, clod: L('#f4faff'), ck: 0.8, mark: [0.90, 0.94, 0.97], ma: 0.35 },
    asfalto: { c: L('#c9ccd0'), k: 0, clod: L('#333333'), ck: 0, mark: [0.30, 0.30, 0.31], ma: 0.0 },
    hierba: { c: L('#94855c'), k: 0.42, clod: L('#4d5a26'), ck: 1.3, mark: [0.66, 0.62, 0.50], ma: 0.42 },
    nieveHonda: { c: L('#f7fafd'), k: 1.6, clod: L('#eef4fa'), ck: 1.4, mark: [0.70, 0.78, 0.88], ma: 0.55 },
    duna: { c: L('#dfbd8c'), k: 1.7, clod: L('#c99c64'), ck: 0.6, mark: [0.78, 0.72, 0.62], ma: 0.5 },
    roca: { c: L('#aaa294'), k: 0.5, clod: L('#7d766a'), ck: 0.8, mark: [0.8, 0.79, 0.77], ma: 0.2 }
  };
  const WATER = L('#c4ced4');

  class Effects {
    /** q: calidad · T: etapa · root: grupo de escena */
    constructor(root, T, q) {
      this.T = T; this.q = q; this.root = root; this.P = new Particles(q.id === 'alta' ? 1100 : q.id === 'media' ? 620 : 300); this.K = q.fx; this.trk = new Tracks(q.id === 'alta' ? 2600 : q.id === 'media' ? 1400 : 700); this.deb = new Debris(root, T); root.add(this.P.mesh, this.trk.mesh); this.acc = new Map();
    }
    dust(id) { return (this.tint && this.tint[id]) || DUST[id] || DUST.tierra; }
    /** Emisión continua de un coche. lod: 1 jugador, menos para rivales lejanos. */
    car(e, dt, lod, id) {
      const v = e.v, P = this.P, K = this.K * lod, sp = v.speed; if (sp < 1 && v.input.thr < 0.2) return;
      let A = this.acc.get(id); if (!A) this.acc.set(id, A = [0, 0, 0, 0, 0, 0, 0, 0]);
      const lx = v.R[0], lz = v.R[6];
      for (let i = 0; i < 4; i++) {
        const w = v.w[i]; if (!w.on) { this.trk.add(id * 4 + i, 0, 0, 0, 0, 0, 0, null, 0); continue; } if (lod < 0.6 && i < 2) continue;
        const S = RR.SURF[w.surf], D = this.dust(S.id), slip = Math.min(w.sv, 14), wetA = !!this.lluvia;
        const x = w.gx, y = w.gy + 0.04, z = w.gz, hot = sat((w.slip - 0.8) * 0.9), mv = 0.14;
        // Polvo o humo
        let rate = D.k * (sat((sp - 5) / 26) * 17 + slip * 3.0) * (i > 1 ? 1 : 0.42); let c = D.c, big = 1;
        if (w.surf === 0) { rate = slip > 3.2 && w.slip > 1 ? (slip - 2.6) * 4.2 : 0; big = 0.75; if (wetA) { rate = sat((sp - 6) / 24) * 15 * (i > 1 ? 1 : 0.3); c = WATER; big = 0.85; } }
        else if (wetA) { rate = sat((sp - 6) / 24) * 11 * (i > 1 ? 1 : 0.3); c = WATER; big = 0.8; }      // con lluvia no hay polvo: las ruedas levantan agua
        A[i] += rate * dt * K;
        while (A[i] >= 1) { A[i]--; const q = rnd(0.7, 1.3); P.add(x + rnd(-0.2, 0.2), y + 0.12, z + rnd(-0.2, 0.2), v.vx * mv + rnd(-0.9, 0.9), rnd(0.35, 1.5), v.vz * mv + rnd(-0.9, 0.9), rnd(1.0, 2.5) * (big > 0.9 ? 1 : 0.6), 0.36 * q, (1.9 + sp * 0.065) * q * big, (wetA ? 0.20 : 0.42) * (0.7 + 0.4 * sat(sp / 25)), c, 0, -0.25, 0.9); }
        // Piedras, barro y nieve
        const cl = D.ck * (slip * 1.5 + sat((sp - 6) / 25) * 3.5) * (i > 1 ? 1 : 0.35); A[i + 4] += cl * dt * K;
        while (A[i + 4] >= 1) { A[i + 4]--; const b = -Math.sign(w.lon || 1) * Math.min(5, Math.abs(w.lon) * 0.5 + 1.2), sn = S.id === 'nieve' || S.id === 'nieveHonda'; P.add(x, y + 0.05, z, v.vx * 0.35 + v.R[2] * b + rnd(-1.6, 1.6), rnd(1.4, 4.4), v.vz * 0.35 + v.R[8] * b + rnd(-1.6, 1.6), rnd(0.45, 0.95), rnd(0.022, 0.055) * (S.id === 'barro' ? 1.6 : sn ? 1.5 : 1), rnd(0.02, 0.05), 1, D.clod, 1, 11, 0.2); }
        // Agua
        if (w.water > 0.08 && sp > 3) { const n = Math.min(4, sp * 0.14 * K * w.water + R()); for (let q = 0; q < n; q++) { const o = (i & 1 ? -1 : 1) * rnd(0.6, 2.6); P.add(x, y + 0.05, z, v.vx * 0.45 + lx * o + rnd(-0.6, 0.6), rnd(1.6, 2.6 + sp * 0.10), v.vz * 0.45 + lz * o + rnd(-0.6, 0.6), rnd(0.45, 0.9), rnd(0.03, 0.08), 0.05, 0.75, S.id === 'barro' ? L2 : WATER, 1, 11, 0.4); } if (R() < 0.6 * K) P.add(x, y + 0.2, z, v.vx * 0.3 + lx * (i & 1 ? -1.4 : 1.4), rnd(1, 2.4), v.vz * 0.3 + lz * (i & 1 ? -1.4 : 1.4), rnd(0.4, 0.8), 0.4, 1.7 + sp * 0.03, 0.42, this.T.def.env === 'barro' ? L3 : WATER, 0, 3.5, 0.8); }
        // Huella
        const ma = w.surf === 0 ? (wetA ? 0 : sat((w.slip - 1.05) * 0.8) * sat(slip / 3.5) * 0.85) : D.ma * (0.55 + 0.75 * hot) * sat(w.N / 1800); this.trk.add(id * 4 + i, x, w.gy, z, lx, lz, 0.105 + 0.05 * hot, D.mark, lod > 0.35 ? ma : 0);
      }
      // Humo de motor dañado
      if (e.me && v.engineHealth < 0.62 && R() < dt * 16 * (1 - v.engineHealth)) { const g = lerp(0.10, 0.45, v.engineHealth); P.add(v.x + v.R[2] * 1.4 + rnd(-0.3, 0.3), v.y + 0.45, v.z + v.R[8] * 1.4 + rnd(-0.3, 0.3), v.vx * 0.72, rnd(0.8, 1.6), v.vz * 0.72, rnd(0.7, 1.3), 0.25, 1.5, 0.45, [g, g, g], 0, -0.5, 0.5); }
    }
    sparks(x, y, z, n, vx, vz, hot) { for (let i = 0; i < n * this.K; i++) this.P.add(x, y, z, vx * rnd(0.3, 0.8) + rnd(-3, 3), rnd(0.5, 4.5), vz * rnd(0.3, 0.8) + rnd(-3, 3), rnd(0.18, 0.5), rnd(0.022, 0.05), 0.006, 1, hot || [3.2, 1.7, 0.5], 6, 9, 0.6); }
    chips(x, y, z, n, vx, vy, vz, c, s) { for (let i = 0; i < n * Math.max(0.5, this.K); i++) this.P.add(x + rnd(-0.3, 0.3), y + rnd(0, 0.6), z + rnd(-0.3, 0.3), vx + rnd(-2.6, 2.6), vy + rnd(0.6, 3.6), vz + rnd(-2.6, 2.6), rnd(0.6, 1.4), rnd(0.03, 0.09) * (s || 1), 0.03, 1, c, 1, 11, 0.3); }
    puff(x, y, z, n, c, s, a, vx, vz) { for (let i = 0; i < n * Math.max(0.5, this.K); i++) this.P.add(x + rnd(-0.6, 0.6), y + rnd(0, 0.3), z + rnd(-0.6, 0.6), (vx || 0) + rnd(-2.2, 2.2), rnd(0.4, 1.8), (vz || 0) + rnd(-2.2, 2.2), rnd(0.8, 1.7), 0.4, s * rnd(0.7, 1.2), a, c, 0, -0.1, 1.4); }
    flame(x, y, z, vx, vz) { for (let i = 0; i < 4; i++) this.P.add(x, y, z, vx + rnd(-0.4, 0.4), rnd(0, 0.4), vz + rnd(-0.4, 0.4), rnd(0.05, 0.12), rnd(0.10, 0.18), 0.04, 0.9, i < 2 ? [2.6, 1.3, 0.35] : [1.1, 1.3, 3.0], 6, 0, 0); }
    leaves(x, y, z, vx, vz, C) { for (let i = 0; i < 2; i++) this.P.add(x + rnd(-1, 1), y, z + rnd(-1, 1), vx * 0.25 + rnd(-2, 2), rnd(1, 3.2), vz * 0.25 + rnd(-2, 2), rnd(1.2, 2.4), rnd(0.05, 0.09), 0.05, 1, C[Math.floor(R() * C.length)], 1, 2.6, 1.3); }
    update(dt) { this.P.update(dt, this.T); this.deb.update(dt); }
    flush() { this.P.flush(); this.trk.flush(); }
    light(sun, hemi, fog) { const u = this.P.mat.uniforms, c = u.uL.value; c.copy(sun.color).multiplyScalar(sun.intensity * 0.21); const h = hemi.color.clone().multiplyScalar(hemi.intensity * 0.26); c.add(h); u.uF.value.copy(fog.color); u.uFr.value.set(fog.near, fog.far); }
    /** Corre de sitio todo lo que está en el aire o en el suelo. */
    corre(dx, dy, dz) { const P = this.P, T = this.trk; for (let i = 0; i < P.n; i++) { P.f[i * 16] += dx; P.f[i * 16 + 1] += dy; P.f[i * 16 + 2] += dz; } for (let i = 0; i < Math.min(T.i, T.max) * 12; i += 3) { T.P[i] += dx; T.P[i + 1] += dy; T.P[i + 2] += dz; } for (const l of T.last.values()) { l.x += dx; l.y += dy; l.z += dz; } T.dirty = true; for (const d of this.deb.L) d.p.set(d.p.x + dx, d.p.y + dy, d.p.z + dz); }
    clear() { this.P.clear(); this.trk.clear(); this.deb.clear(); this.acc.clear(); }
    dispose() { this.clear(); this.P.dispose(); this.trk.dispose(); }
  }
  const L2 = L('#6e5740'), L3 = L('#8d7a66');
  RR.Effects = Effects;

  /* ---------- Pasada final: desenfoque de velocidad, resplandor, viñeta y etalonaje ---------- */
  class Post {
    constructor(R, q) {
      this.R = R; this.q = q; const o = { type: T3.HalfFloatType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: true, samples: q.msaa || 0 };
      this.rt = new T3.WebGLRenderTarget(4, 4, o); const s = { type: T3.HalfFloatType, depthBuffer: false, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter };
      if (q.bloom) { this.b1 = new T3.WebGLRenderTarget(4, 4, s); this.b2 = new T3.WebGLRenderTarget(4, 4, s); }
      const base = { depthTest: false, depthWrite: false, vertexShader: GX.QUADV };
      this.mB = new T3.ShaderMaterial({ ...base, toneMapped: false, uniforms: { t: { value: null }, px: { value: new T3.Vector2() }, k: { value: 1 } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) c += min(texture2D(t, vUv + vec2(float(x), float(y)) * px).rgb, vec3(12.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.35, 3.2, l * k), 1.0); }` });
      this.mG = new T3.ShaderMaterial({ ...base, toneMapped: false, uniforms: { t: { value: null }, d: { value: new T3.Vector2() } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }' });
      this.u = { t: { value: null }, b: { value: null }, blur: { value: 0 }, asp: { value: 1 }, vig: { value: 0.32 }, flash: { value: 0 }, cen: { value: new T3.Vector2(0.5, 0.52) }, sat: { value: 1.08 } };
      const N = q.blurN || 6;
      this.mF = new T3.ShaderMaterial({ ...base, uniforms: this.u, fragmentShader: `varying vec2 vUv; uniform sampler2D t, b; uniform float blur, asp, vig, flash, sat; uniform vec2 cen;
        void main() {
          vec2 q = vUv - cen; float r = length(q * vec2(min(asp, 1.6), 1.0)); float k = blur * smoothstep(0.20, 0.75, r);
          vec3 c = vec3(0.0); float dt = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          for (int i = 0; i < ${N}; i++) { float f = (float(i) + dt) / ${N}.0; c += texture2D(t, vUv - q * k * f).rgb; } c /= ${N}.0;
          ${q.bloom ? 'c += texture2D(b, vUv).rgb * 0.42;' : ''}
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
          c *= 1.0 - vig * smoothstep(0.35, 1.05, r); c += vec3(0.8, 0.05, 0.02) * flash * smoothstep(0.35, 0.95, r);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += (dt - 0.5) / 255.0;
        }` });
    }
    size(w, h) { this.rt.setSize(w, h); if (this.b1) { this.b1.setSize(w >> 2, h >> 2); this.b2.setSize(w >> 2, h >> 2); } this.w = w; this.h = h; this.u.asp.value = w / h; }
    render(scene, cam) {
      const R = this.R; R.setRenderTarget(this.rt); R.render(scene, cam);
      if (this.b1) { this.mB.uniforms.t.value = this.rt.texture; this.mB.uniforms.px.value.set(1 / this.w, 1 / this.h); this.mB.uniforms.k.value = R.toneMappingExposure; GX.fsq(R, this.mB, this.b1); for (const s of [1, 2.2]) { this.mG.uniforms.t.value = this.b1.texture; this.mG.uniforms.d.value.set(s * 4 / this.w, 0); GX.fsq(R, this.mG, this.b2); this.mG.uniforms.t.value = this.b2.texture; this.mG.uniforms.d.value.set(0, s * 4 / this.h); GX.fsq(R, this.mG, this.b1); } this.u.b.value = this.b1.texture; }
      this.u.t.value = this.rt.texture; GX.fsq(R, this.mF, null);
    }
    dispose() { this.rt.dispose(); if (this.b1) { this.b1.dispose(); this.b2.dispose(); } this.mB.dispose(); this.mG.dispose(); this.mF.dispose(); }
  }
  RR.Post = Post;
})();
