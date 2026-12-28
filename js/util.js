/* HISPANOS RALLY — utilidades matemáticas, azar con semilla y ruido.
   Sin dependencias: también se ejecuta en Node para las pruebas. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {};

  const U = RR.U = {};
  U.TAU = Math.PI * 2;
  U.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  U.sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.inv = (a, b, x) => U.sat((x - a) / (b - a));
  U.smooth = (a, b, x) => { const t = U.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  /** Aproximación exponencial independiente de los fotogramas por segundo. */
  U.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
  U.angle = a => { a = (a + Math.PI) % U.TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
  U.mod = (a, n) => ((a % n) + n) % n;

  /** Generador pseudoaleatorio mulberry32. */
  U.rng = function (seed) {
    let s = seed >>> 0;
    const f = () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.sign = () => (f() < 0.5 ? -1 : 1);
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.chance = p => f() < p;
    /** Elige una clave según pesos {clave: peso}. */
    f.weighted = o => {
      let tot = 0; for (const k in o) tot += o[k];
      let r = f() * tot;
      for (const k in o) { r -= o[k]; if (r <= 0) return k; }
      return Object.keys(o)[0];
    };
    return f;
  };

  U.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  U.hash2 = (x, y, s) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  /** Ruido de gradiente 2D con semilla, en [-1, 1] aprox. */
  U.noise2 = function (seed) {
    const p = new Uint8Array(512), r = U.rng(seed);
    const perm = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const gx = new Float32Array(256), gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const a = r() * U.TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const a = p[X] + Y, b = p[X + 1] + Y;
      const g00 = p[a], g10 = p[b], g01 = p[a + 1], g11 = p[b + 1];
      const n00 = gx[g00] * xf + gy[g00] * yf;
      const n10 = gx[g10] * (xf - 1) + gy[g10] * yf;
      const n01 = gx[g01] * xf + gy[g01] * (yf - 1);
      const n11 = gx[g11] * (xf - 1) + gy[g11] * (yf - 1);
      const x1 = n00 + u * (n10 - n00), x2 = n01 + u * (n11 - n01);
      return (x1 + v * (x2 - x1)) * 1.45;
    };
  };
  U.fbm = function (n, x, y, oct, gain, lac) {
    let a = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) { s += n(x, y) * a; t += a; a *= gain || 0.5; x = x * (lac || 2.03) + 17.3; y = y * (lac || 2.03) - 9.1; }
    return s / t;
  };
  /** Ruido en crestas: sierras y dunas. */
  U.ridged = function (n, x, y, oct) {
    let a = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(n(x, y)); s += v * v * a; t += a; a *= 0.5; x = x * 2.07 + 5.2; y = y * 2.07 + 1.3; }
    return s / t;
  };

  /* Formatos */
  /** 65.3321 -> 1:05,332 */
  U.time = function (t) { if (t == null || !isFinite(t)) return '–:––,–––'; const c = Math.round(Math.abs(t) * 1000), z = (n, k) => String(n).padStart(k, '0'); return (t < 0 ? '−' : '') + Math.floor(c / 60000) + ':' + z(Math.floor(c / 1000) % 60, 2) + ',' + z(c % 1000, 3); };
  U.delta = t => (t >= 0 ? '+' : '−') + Math.abs(t).toFixed(2).replace('.', ',');
  U.num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  U.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
