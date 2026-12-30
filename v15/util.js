/* HISPANOS RALLY — utilidades matemáticas, azar con semilla y ruido.
   Sin dependencias: también se ejecuta en Node para las pruebas. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {};

  /* ---------- Matemáticas idénticas en todos los navegadores ----------
     Cada navegador redondea a su manera el seno, la exponencial y compañía. Para que una carrera grabada
     salga clavada en cualquier aparato, la simulación usa estas versiones, hechas solo con sumas,
     productos, divisiones y raíces (que sí son iguales en todos). Coeficientes de fdlibm. */
  const M = root.Math, DM = RR.DM = {};
  for (const k of ['abs', 'min', 'max', 'floor', 'ceil', 'round', 'sqrt', 'sign', 'imul', 'trunc', 'random']) DM[k] = M[k];
  DM.PI = M.PI;
  const HPI = 1.57079632673412561417, HPIt = 6.07710050650619224932e-11, sqrt = M.sqrt, floor = M.floor, abs = M.abs;
  const ks = x => { const z = x * x; return x + x * z * (-1.66666666666666324348e-01 + z * (8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))))); };
  const kc = x => { const z = x * x, r = z * z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))), h = 0.5 * z, w = 1 - h; return w + (((1 - w) - h) + r); };
  DM.sin = x => { if (x > -0.785 && x < 0.785) return ks(x); const n = floor(x * 0.6366197723675814 + 0.5), y = (x - n * HPI) - n * HPIt, q = ((n % 4) + 4) % 4; return q === 0 ? ks(y) : q === 1 ? kc(y) : q === 2 ? -ks(y) : -kc(y); };
  DM.cos = x => { if (x > -0.785 && x < 0.785) return kc(x); const n = floor(x * 0.6366197723675814 + 0.5), y = (x - n * HPI) - n * HPIt, q = ((n % 4) + 4) % 4; return q === 0 ? kc(y) : q === 1 ? -ks(y) : q === 2 ? -kc(y) : ks(y); };
  DM.tan = x => DM.sin(x) / DM.cos(x);
  const AH = [0.463647609000806093515, 0.785398163397448278999, 0.982793723247329054082, 1.57079632679489655800], AL = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  DM.atan = x => {
    const g = x < 0; let a = g ? -x : x, k = -1; if (a !== a) return a; if (a > 1e17) return g ? -AH[3] : AH[3];
    if (a >= 0.4375) { if (a < 1.1875) { if (a < 0.6875) { k = 0; a = (2 * a - 1) / (2 + a); } else { k = 1; a = (a - 1) / (a + 1); } } else if (a < 2.4375) { k = 2; a = (a - 1.5) / (1 + 1.5 * a); } else { k = 3; a = -1 / a; } }
    const z = a * a, w = z * z, s1 = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02))))), s2 = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
    const r = k < 0 ? a - a * (s1 + s2) : AH[k] - ((a * (s1 + s2) - AL[k]) - a); return g ? -r : r;
  };
  DM.atan2 = (y, x) => { if (x > 0) return DM.atan(y / x); if (x < 0) return y >= 0 ? M.PI - DM.atan(y / -x) : -M.PI + DM.atan(y / x); return y > 0 ? M.PI / 2 : y < 0 ? -M.PI / 2 : 0; };
  DM.asin = x => (x >= 1 ? M.PI / 2 : x <= -1 ? -M.PI / 2 : DM.atan(x / sqrt((1 - x) * (1 + x))));
  DM.acos = x => M.PI / 2 - DM.asin(x);
  const P2 = new Float64Array(2200); { let a = 1, b = 1; for (let i = 0; i < 1100; i++) { P2[1100 + i] = a; P2[1100 - i] = b; a *= 2; b *= 0.5; } }
  DM.exp = x => {
    if (x > 709) return Infinity; if (x < -740) return 0; if (x !== x) return x; const k = floor(x * 1.44269504088896338700 + 0.5), hi = x - k * 6.93147180369123816490e-01, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r;
    const c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05 + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08)))); return (1 - ((lo - (r * c) / (2 - c)) - hi)) * P2[1100 + k];
  };
  const FB = new Float64Array(1), IB = new Uint32Array(FB.buffer); FB[0] = 1; const HI = IB[1] ? 1 : 0;
  DM.log = x => {
    if (!(x > 0)) return x === 0 ? -Infinity : NaN; if (x === Infinity) return x; let k = 0; if (x < 1e-300) { x *= 1.8014398509481984e16; k = -54; } FB[0] = x; const h = IB[HI]; k += (h >>> 20) - 1023; IB[HI] = (h & 0xfffff) | 0x3ff00000; let m = FB[0]; if (m > 1.4142135623730951) { m *= 0.5; k++; }
    const f = m - 1, s = f / (2 + f), z = s * s, w = z * z, R = w * (3.999999999940941908e-01 + w * (2.222219843214978396e-01 + w * 1.531383769920937332e-01)) + z * (6.666666666666735130e-01 + w * (2.857142874366239149e-01 + w * (1.818357216161805012e-01 + w * 1.479819860510658591e-01))), q = 0.5 * f * f; return k * 6.93147180369123816490e-01 - ((q - (s * (q + R) + k * 1.90821492927058770002e-10)) - f);
  };
  DM.pow = (x, y) => (y === 0 ? 1 : x === 0 ? 0 : y === 2 ? x * x : y === 3 ? x * x * x : DM.exp(y * DM.log(x)));
  DM.hypot = (a, b, c, d) => { let s = a * a; if (b !== undefined) s += b * b; if (c !== undefined) s += c * c; if (d !== undefined) s += d * d; return sqrt(s); };
  const Math = DM;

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
  U.seg = t => Math.abs(t).toFixed(3).replace('.', ',') + ' s';
  U.delta = t => (t >= 0 ? '+' : '−') + Math.abs(t).toFixed(2).replace('.', ',');
  U.num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  U.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
