/* HISPANOS RALLY — sonido sintetizado en el navegador: motor por capas de revoluciones, turbo,
   transmisión, firme, derrapes, frenos, golpes, ambiente, público, copiloto y música. */
(function () {
  'use strict';
  const RR = window.RR, U = RR.U, { clamp, lerp, smooth, sat } = U, R = Math.random, SR = 32000;

  /* Motores: cyl cilindros · ord reparto de encendidos en el ciclo · f resonancias · dr saturación · ns ruido */
  const ENG = {
    i4: { ord: [0, 0.25, 0.5, 0.75], am: [1, 0.86, 0.95, 0.80], f: [118, 310, 1150], dr: 1.7, ns: 0.10, br: 0.55, whine: 0 },
    i4r: { ord: [0, 0.25, 0.5, 0.75], am: [1, 0.78, 0.94, 0.72], f: [150, 460, 1700], dr: 2.4, ns: 0.16, br: 0.85, whine: 0.35 },
    i4c: { ord: [0, 0.25, 0.5, 0.75], am: [1, 0.66, 0.90, 0.60], f: [132, 390, 1480], dr: 3.0, ns: 0.22, br: 0.9, whine: 0 },
    b4: { ord: [0, 0.205, 0.5, 0.705], am: [1, 0.55, 0.88, 0.48], f: [96, 262, 980], dr: 2.4, ns: 0.13, br: 0.6, whine: 0.45, turbo: 1 },
    i4t: { ord: [0, 0.25, 0.5, 0.75], am: [1, 0.70, 0.93, 0.66], f: [122, 355, 1350], dr: 2.8, ns: 0.18, br: 0.75, whine: 0.9, turbo: 1.1 },
    i5t: { ord: [0, 0.2, 0.4, 0.6, 0.8], am: [1, 0.72, 0.92, 0.62, 0.84], f: [112, 335, 1260], dr: 3.0, ns: 0.16, br: 0.8, whine: 0.7, turbo: 1.5 },
    v6t: { ord: [0, 0.14, 0.333, 0.474, 0.667, 0.807], am: [1, 0.74, 0.95, 0.70, 0.90, 0.66], f: [105, 300, 1500], dr: 3.2, ns: 0.18, br: 0.9, whine: 1.2, turbo: 1.4 }
  };
  const RPM = [1300, 2300, 3500, 4900, 6500, 8200];
  /* Qué grabación usa cada motor */
  const REAL = { i4: 'i4', i4r: 'i4', i4c: 'i4c', b4: 'b4', i4t: 'i4t', i5t: 'i5t', v6t: 'v6t' };
  const NIVEL = 1.25;          // volumen de las canciones grabadas frente a los efectos

  function biquad(x, type, f, q, g) {
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = Math.pow(10, (g || 0) / 40); let b0, b1, b2, a0, a1, a2;
    if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; } else { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; const n = x.length, y = new Float32Array(n); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; if (p) y[i] = v; }
    return y;
  }
  const norm = (x, k) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= k / m; return x; };

  /** Bucle de motor a un régimen fijo: suma de pulsos de escape sobre resonancias fijas. */
  function engineLoop(E, rpm, r) {
    const cyc = 120 / rpm, k = Math.max(6, Math.round(0.62 / cyc)), n = Math.round(k * cyc * SR), x = new Float32Array(n), ns = new Float32Array(n), hi = sat((rpm - 2500) / 5500);
    const pl = Math.min(n, Math.round(SR * 0.030)), nc = E.ord.length;
    for (let c = 0; c < k; c++) for (let j = 0; j < nc; j++) {
      const t = (c + E.ord[j] + (r() - 0.5) * 0.007) * cyc * SR, a = E.am[j] * (0.92 + 0.16 * r()), i0 = Math.floor(t);
      for (let i = 0; i < pl; i++) { const s = i / SR, q = ((i0 + i) % n + n) % n; const v = Math.exp(-s * (150 + 130 * hi)) * Math.sin(2 * Math.PI * E.f[0] * s) * 1.0 + Math.exp(-s * 290) * Math.sin(2 * Math.PI * E.f[1] * s + 0.4) * (0.62 + 0.3 * hi) + Math.exp(-s * 720) * Math.sin(2 * Math.PI * E.f[2] * s + 1.0) * E.br * (0.35 + 0.6 * hi); x[q] += v * a; ns[q] += Math.exp(-s * 340) * a; }
    }
    for (let i = 0; i < n; i++) x[i] += (r() * 2 - 1) * Math.min(1.6, ns[i]) * E.ns * (0.5 + hi); norm(x, 1);
    for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * E.dr); let y = biquad(x, 'hp', 42, 0.7); y = biquad(y, 'pk', E.f[1] * 1.1, 1.1, 4); y = biquad(y, 'lp', 3600 + 4200 * E.br * hi + 800, 0.7); return norm(y, 0.8);
  }
  function noise(sec, r) { const n = Math.round(sec * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
  function grains(sec, rate, dec, r, lo, hi) { const n = Math.round(sec * SR), x = new Float32Array(n), m = Math.round(rate * sec); for (let k = 0; k < m; k++) { const i0 = Math.floor(r() * n), a = Math.pow(r(), 2.2) * (r() < 0.5 ? -1 : 1), d = dec * (0.5 + r()), L = Math.min(n, Math.round(SR * d * 5)), f = lerp(lo, hi, r()); for (let i = 0; i < L; i++) { const s = i / SR; x[(i0 + i) % n] += a * Math.exp(-s / d) * Math.sin(2 * Math.PI * f * s + k); } } return x; }

  const BUF = {
    grava: r => { const a = biquad(grains(1.9, 2600, 0.0016, r, 900, 5200), 'hp', 500, 0.7), b = biquad(noise(1.9, r), 'bp', 420, 0.6), o = new Float32Array(a.length); norm(a, 0.8); norm(b, 0.45); for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] || 0); return norm(o, 0.85); },
    rodar: r => norm(biquad(biquad(noise(1.7, r), 'lp', 520, 0.7), 'hp', 60, 0.7), 0.8),
    nieve: r => { const a = biquad(grains(1.8, 5200, 0.0011, r, 1800, 7000), 'hp', 1400, 0.7), b = biquad(noise(1.8, r), 'bp', 900, 0.5), o = new Float32Array(a.length); norm(a, 0.7); norm(b, 0.4); for (let i = 0; i < o.length; i++) o[i] = a[i] + b[i]; return norm(o, 0.8); },
    agua: r => norm(biquad(biquad(noise(1.6, r), 'bp', 1500, 0.45), 'lp', 5200, 0.7), 0.8),
    viento: r => norm(biquad(biquad(noise(3.1, r), 'lp', 900, 0.6), 'hp', 120, 0.6), 0.8),
    chirrido: r => { const n = Math.round(1.5 * SR), x = new Float32Array(n), F = [690, 742, 905, 1130, 1395], ph = F.map(() => r() * 6), m = F.map(f => Math.round(f * 1.5) / 1.5); for (let i = 0; i < n; i++) { const t = i / SR; let v = 0; for (let k = 0; k < 5; k++) { const w = Math.sin(2 * Math.PI * (k + 2) / 1.5 * t + k) * 1.4 + Math.sin(2 * Math.PI * (k * 3 + 7) / 1.5 * t) * 0.7; v += Math.sin(2 * Math.PI * m[k] * t + ph[k] + w) * [1, 0.8, 0.55, 0.4, 0.22][k]; } x[i] = v; } const q = biquad(noise(1.5, r), 'bp', 1500, 0.8); norm(x, 0.7); norm(q, 0.35); for (let i = 0; i < n; i++) x[i] = Math.tanh((x[i] + q[i]) * 1.5); return norm(x, 0.8); },
    publico: r => { const n = Math.round(3.2 * SR), x = biquad(noise(3.2, r), 'bp', 900, 0.7), y = biquad(noise(3.2, r), 'bp', 1900, 1.2), o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; o[i] = x[i] * (0.8 + 0.3 * Math.sin(t * 3)) + y[i] * (0.4 + 0.35 * Math.sin(t * 5 + 1)); } for (let k = 0; k < 26; k++) { const i0 = Math.floor(r() * n), f = 420 + r() * 700, L = Math.round(SR * (0.12 + r() * 0.3)), a = 0.05 + r() * 0.09; for (let i = 0; i < L; i++) { const s = i / SR; o[(i0 + i) % n] += a * Math.sin(Math.PI * i / L) * Math.sin(2 * Math.PI * (f + 80 * Math.sin(s * 9)) * s) * 0.6; } } return norm(o, 0.7); },
    lluvia: r => { const a = biquad(noise(2.6, r), 'hp', 1900, 0.6), b = grains(2.6, 700, 0.002, r, 1500, 5000); norm(a, 0.45); norm(b, 0.5); for (let i = 0; i < a.length; i++) a[i] += b[i]; return norm(a, 0.6); },
    chapa: r => { const n = Math.round(0.75 * SR), x = new Float32Array(n), F = [182, 291, 437, 612, 893, 1340, 1960, 2870].map(f => f * (0.94 + r() * 0.12)); for (let i = 0; i < n; i++) { const t = i / SR; let v = (r() * 2 - 1) * Math.exp(-t * 26) * 1.6 + (r() * 2 - 1) * Math.exp(-t * 7) * 0.22 * (r() < 0.25 ? 2 : 0.4); F.forEach((f, k) => { v += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (7 + k * 4)) * (0.55 / (1 + k * 0.35)); }); v += Math.sin(2 * Math.PI * (92 - 60 * t) * t) * Math.exp(-t * 13) * 1.5; x[i] = Math.tanh(v * 1.2); } return norm(x, 0.95); },
    golpe: r => { const n = Math.round(0.4 * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; x[i] = Math.tanh((Math.sin(2 * Math.PI * (74 * Math.exp(-t * 7) + 38) * t) * Math.exp(-t * 11) * 2.2 + (r() * 2 - 1) * Math.exp(-t * 46) * 0.7)); } return norm(biquad(x, 'lp', 1500, 0.7), 0.95); },
    madera: r => { const n = Math.round(0.42 * SR), x = new Float32Array(n); for (const [d, a] of [[0, 1], [0.028, 0.6], [0.067, 0.45], [0.12, 0.25]]) { const i0 = Math.round(d * SR), f = 340 + r() * 500; for (let i = i0; i < n; i++) { const t = (i - i0) / SR; x[i] += a * ((r() * 2 - 1) * Math.exp(-t * 90) + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 42) + Math.sin(2 * Math.PI * f * 2.3 * t) * Math.exp(-t * 60) * 0.5); } } return norm(x, 0.95); },
    plastico: r => { const n = Math.round(0.24 * SR), x = new Float32Array(n), f = 520 + r() * 300; for (let i = 0; i < n; i++) { const t = i / SR; x[i] = (r() * 2 - 1) * Math.exp(-t * 60) * 0.8 + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 30) * 0.7; } return norm(x, 0.8); },
    chof: r => { const n = Math.round(0.7 * SR), x = noise(0.7, r); for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= Math.min(1, t * 60) * Math.exp(-t * 6.5); } return norm(biquad(biquad(x, 'bp', 1200, 0.5), 'lp', 4200, 0.7), 0.95); },
    petardo: r => { const n = Math.round(0.16 * SR), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / SR; x[i] = Math.tanh(((r() * 2 - 1) * Math.exp(-t * 55) * 1.8 + Math.sin(2 * Math.PI * 150 * Math.exp(-t * 10) * t) * Math.exp(-t * 26) * 1.6) * 1.6); } return norm(x, 0.95); },
    bombo: r => { const n = Math.round(0.34 * SR), x = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += 2 * Math.PI * (48 + 128 * Math.exp(-t * 34)) / SR; x[i] = Math.tanh(Math.sin(p) * Math.exp(-t * 9.5) * 1.9 + (r() * 2 - 1) * Math.exp(-t * 320) * 0.4); } return norm(x, 0.95); },
    caja: r => { const n = Math.round(0.26 * SR), a = new Float32Array(n), b = biquad(noise(0.26, r), 'hp', 1300, 0.7); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = Math.sin(2 * Math.PI * (178 + 70 * Math.exp(-t * 50)) * t) * Math.exp(-t * 23) * 0.8 + b[i] * Math.exp(-t * 17) * 0.75; } return norm(a, 0.95); },
    plato: r => { const n = Math.round(0.07 * SR), x = biquad(noise(0.07, r), 'hp', 6800, 0.7); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / SR * 62); return norm(x, 0.8); },
    platoAb: r => { const n = Math.round(0.34 * SR), x = biquad(noise(0.34, r), 'hp', 6000, 0.7); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / SR * 10); return norm(x, 0.8); }
  };
  const KIND = { pino: 'madera', haya: 'madera', abedul: 'madera', olivo: 'madera', pinoMed: 'madera', cipres: 'madera', pinoNevado: 'madera', palmera: 'madera', troncoCaido: 'madera', tocon: 'madera', valla: 'madera', estaca: 'plastico', chevron: 'plastico', cono: 'plastico', bidon: 'plastico', hito: 'plastico', bandera: 'plastico', paca: 'chof', nieve: 'chof', ruedas: 'golpe', chumbera: 'chof' };

  /* ---------- Música ---------- */
  const N = (n, o) => 440 * Math.pow(2, (n + (o || 0) * 12) / 12);
  const SONGS = {
    parque: { bpm: 98, ch: [[-17, 'm'], [-17, 'm'], [-21, 'M'], [-14, 'M'], [-17, 'm'], [-12, 'm'], [-21, 'M'], [-19, 'M']], bass: 'x..x..x...x.x...', kick: 'x.....x.x.......', snare: '....x.......x..x', hat: '..x...x...x...x.', arp: [0, 7, 12, 15, 19, 15, 12, 7], arpS: 'x.x.x.x.x.x.x.x.', lead: null, pad: 1, g: 0.85 },
    tierra: { bpm: 138, ch: [[-17, 'm'], [-17, 'm'], [-21, 'M'], [-19, 'M'], [-17, 'm'], [-14, 'M'], [-12, 'm'], [-10, 'M']], bass: 'x.xxx.xxx.xxx.xx', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', arp: [0, 12, 7, 12, 15, 12, 7, 12], arpS: 'xxxxxxxxxxxxxxxx', lead: [[0, 12, 3], [4, 15, 2], [6, 14, 2], [8, 12, 4], [12, 10, 4], [16, 7, 3], [20, 10, 2], [22, 12, 2], [24, 14, 6], [32, 15, 3], [36, 19, 2], [38, 17, 2], [40, 15, 4], [44, 14, 4], [48, 12, 6], [56, 10, 4], [60, 11, 4]], pad: 0, g: 1 },
    cueva: { bpm: 152, ch: [[-17, 'm'], [-17, 'm'], [-16, 'M'], [-17, 'm'], [-17, 'm'], [-14, 'M'], [-16, 'M'], [-18, 'M']], bass: 'xxx.xxx.xxx.xx.x', kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.', arp: [0, 1, 0, 6, 0, 1, 7, 6], arpS: 'xxxxxxxxxxxxxxxx', lead: null, pad: 0, g: 1 },
    noche: { bpm: 126, ch: [[-12, 'm'], [-12, 'm'], [-16, 'M'], [-14, 'M'], [-19, 'M'], [-19, 'M'], [-17, 'm'], [-14, 'M']], bass: 'x..x..x.x..x..x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', arp: [0, 7, 15, 12, 19, 15, 12, 7], arpS: 'x.xxx.xxx.xxx.xx', lead: [[0, 19, 6], [8, 17, 4], [12, 15, 4], [16, 12, 8], [28, 14, 4], [32, 15, 6], [40, 12, 4], [44, 10, 4], [48, 12, 12]], pad: 1, g: 1 }
  };

  Object.assign(SONGS, {
    /* Pasos, latidos y un acorde que no termina de resolverse */
    tenebrosa: { bpm: 88, ch: [[-24, 'm'], [-24, 'm'], [-23, 'M'], [-24, 'm'], [-19, 'm'], [-20, 'M'], [-23, 'M'], [-18, 'M']], bass: 'x.......x..x....', kick: 'x..x............', snare: '................', hat: '........x.......', arp: [0, 3, 7, 12, 11, 7, 3, 1], arpS: 'x...x.x...x.x...', lead: null, pad: 1, g: 0.9 },
    /* Persecución */
    caza: { bpm: 158, ch: [[-24, 'm'], [-24, 'm'], [-23, 'M'], [-24, 'm'], [-24, 'm'], [-21, 'M'], [-23, 'M'], [-25, 'M']], bass: 'xxxxxx.xxxxxxx.x', kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', arp: [0, 12, 1, 12, 3, 12, 1, 12], arpS: 'x.xxx.xxx.xxx.x.', lead: null, pad: 0, g: 0.95 },
    /* Fiesta con la melodía tradicional de fin de año, «Auld Lang Syne» */
    fiesta: { bpm: 134, ya: 1, ln: 128, ch: [[-21, 'M'], [-26, 'M'], [-21, 'M'], [-28, 'M'], [-21, 'M'], [-26, 'M'], [-28, 'M'], [-21, 'M']], bass: 'x..x..x.x..x..x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', arp: [0, 4, 7, 12, 16, 12, 7, 4], arpS: 'x.xxx.xxx.xxx.xx', lead: [[0, 12, 6], [6, 12, 2], [8, 12, 4], [12, 16, 4], [16, 14, 6], [22, 12, 2], [24, 14, 4], [28, 16, 4], [32, 12, 6], [38, 12, 2], [40, 16, 4], [44, 19, 4], [48, 21, 12], [60, 21, 4], [64, 19, 6], [70, 16, 2], [72, 16, 4], [76, 12, 4], [80, 14, 6], [86, 12, 2], [88, 14, 4], [92, 16, 4], [96, 12, 6], [102, 9, 2], [104, 9, 4], [108, 7, 4], [112, 12, 12], [124, 7, 4]], pad: 1, g: 1 }
  });

  class AudioSys {
    constructor() { this.ok = false; this.vol = { master: 0.8, motor: 0.8, fx: 0.85, music: 0.45 }; this.musicOn = true; this.voiceOn = true; this.B = {}; this.cd = {}; this.song = null; this.say = []; }
    /** Debe llamarse desde un gesto del usuario. */
    init() {
      if (this.ok) { if (this.ctx.state !== 'running' && !this.hidden) this.ctx.resume().catch(() => { }); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.ctx = new AC({ latencyHint: this.lento ? 0.12 : 0.05 }); } catch (e) { try { this.ctx = new AC(); } catch (e2) { return; } }      // con colchón: si el equipo va justo, el sonido no se corta
      const c = this.ctx; this.master = c.createGain(); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -11; this.comp.knee.value = 14; this.comp.ratio.value = 3.4; this.comp.attack.value = 0.006; this.comp.release.value = 0.26; const tope = this.tope = c.createDynamicsCompressor(); tope.threshold.value = -5; tope.knee.value = 3; tope.ratio.value = 20; tope.attack.value = 0.002; tope.release.value = 0.12; const baja = c.createGain(); baja.gain.value = 1.0; this.master.connect(this.comp); this.comp.connect(baja); baja.connect(tope); this.sal = c.createGain(); this.sal.gain.value = 0.90; tope.connect(this.sal); this.sal.connect(c.destination);
      this.bus = {}; for (const k of ['motor', 'fx', 'music']) { this.bus[k] = c.createGain(); this.bus[k].connect(this.master); }
      this.ok = true; this.applyVol(); this.r = U.rng(99); c.resume().catch(() => { });
      try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); window.speechSynthesis.getVoices(); } } catch (e) { }
      if (this.pendingSong) this.play(this.pendingSong); this.banco();
    }
    lee(url) { return fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(d => new Promise((ok, no) => { const p = this.ctx.decodeAudioData(d, ok, no); if (p && p.catch) p.catch(no); })); }
    /** Cada archivo lleva una señal en el segundo 0,2: así se sabe cuánto silencio ha añadido el descompresor. */
    desfase(b) { const x = b.getChannelData(0), sr = b.sampleRate; let p = 0, m = 0; for (let i = 0; i < sr * 0.38; i++) { const v = Math.abs(x[i]); if (v > m) { m = v; p = i; } } return m > 0.2 ? p / sr - 0.2 : 0; }
    /** Baja el banco de grabaciones y lo trocea. Mientras no llega, suena lo sintetizado. */
    async banco() {
      if (this.bk || !RR.BANCO) return; this.bk = 1;
      try {
        const c = this.ctx, d = await this.lee(RR.BANCO_URL), sr = d.sampleRate, x = d.getChannelData(0), des = this.desfase(d);
        for (const k in RR.BANCO) {
          const [t, L, q] = RR.BANCO[k], i = Math.round((t + des) * sr), n = Math.round(L * sr), y = x.subarray(i, i + n), b = c.createBuffer(q === 2 ? 2 : 1, n, sr); b.copyToChannel(y, 0);
          if (q === 2) { const g = Math.round(n * 0.43), o = b.getChannelData(1); o.set(y.subarray(g), 0); o.set(y.subarray(0, g), n - g); } this.B[k] = b;      // el mismo bucle, girado, en el otro oído
        }
        this.E = {}; this.hay = true;
      } catch (e) { this.bk = 0; }
    }
    applyVol() { if (!this.ok) return; const t = this.ctx.currentTime, v = this.vol; this.master.gain.setTargetAtTime(v.master * 0.9, t, 0.05); this.bus.motor.gain.setTargetAtTime(v.motor, t, 0.05); this.bus.fx.gain.setTargetAtTime(v.fx, t, 0.05); this.bus.music.gain.setTargetAtTime(this.musicOn ? v.music * 0.62 : 0, t, 0.08); }
    setHidden(h) { this.hidden = h; if (!this.ok) return; if (h) this.ctx.suspend().catch(() => { }); else this.ctx.resume().catch(() => { }); }
    /** Prepara los sonidos de uno en uno mientras se está en el menú, para no hacerlo en plena carrera. Devuelve si queda alguno. */
    calienta() { if (!this.ok) return true; for (const k in BUF) if (!this.B[k]) { this.buf(k); return true; } return false; }
    buf(k) { let b = this.B[k]; if (b) return b; const x = BUF[k](this.r); b = this.ctx.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); return (this.B[k] = b); }
    loop(k, dest, rate) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf(k); s.loop = true; s.playbackRate.value = rate || 1; g.gain.value = 0; s.connect(g); g.connect(dest); s.start(0, R() * s.buffer.duration); return { s, g }; }
    shot(k, vol, rate, dest, when, pan) { if (!this.ok || vol < 0.004) return; if (k === 'chapa' && this.B.chapa0) k = 'chapa' + Math.floor(R() * 3); const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf(k); s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(dest || this.bus.fx); } else g.connect(dest || this.bus.fx); s.start(when || 0); }
    tone(f0, f1, dur, vol, type, when, dest) { if (!this.ok) return; const c = this.ctx, t = when || c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest || this.bus.fx); o.start(t); o.stop(t + dur + 0.02); }
    set(p, v, k) { p.setTargetAtTime(v, this.ctx.currentTime, k || 0.03); }

    /* ---------- Coche propio y rivales ---------- */
    engine(snd) { this.E = this.E || {}; if (this.E[snd]) return this.E[snd]; const real = 'm_' + (REAL[snd] || 'i4') + '_'; if (this.B[real + 0]) return (this.E[snd] = RPM.map((_, i) => this.B[real + i])); const r = U.rng(U.hash(snd)), e = ENG[snd] || ENG.i4; return (this.E[snd] = RPM.map(n => { const x = engineLoop(e, n, r), b = this.ctx.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); return b; })); }
    startRace(race) {
      if (!this.ok) return; this.stopRace(); const c = this.ctx, snd = race.player.p.car.snd, E = this.eng = ENG[snd], bufs = this.engine(snd), N0 = this.nodes = { all: [] }, reg = s => { N0.all.push(s); return s; };
      this.raceBus = c.createGain(); this.raceBus.gain.value = 1; const mb = this.raceMotor = c.createGain(); mb.connect(this.bus.motor); this.raceBus.connect(this.bus.fx);
      N0.lp = c.createBiquadFilter(); N0.lp.type = 'lowpass'; N0.lp.frequency.value = 1500; N0.lp.Q.value = 0.5; N0.eg = c.createGain(); N0.eg.gain.value = 0; N0.lp.connect(N0.eg); N0.eg.connect(mb);
      N0.layers = bufs.map(b => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(N0.lp); s.start(); reg(s); return { s, g }; });
      const osc = (type, f) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g); o.start(); reg(o); return { o, g }; };
      N0.whine = osc('sawtooth', 200); const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1600; wf.Q.value = 0.8; N0.whine.g.connect(wf); wf.connect(mb); N0.wf = wf;
      if (E.turbo) { N0.turbo = osc('sine', 5000); N0.turbo.g.connect(mb); const s = this.loop('viento', mb, 2.4); reg(s.s); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 2.5; s.g.disconnect(); s.g.connect(f); f.connect(mb); N0.tn = s; N0.tf = f; }
      for (const k of ['grava', 'rodar', 'nieve', 'agua', 'viento', 'chirrido', 'publico']) { const l = this.loop(k, this.raceBus, 1); reg(l.s); N0[k] = l; }
      const slip = this.loop(this.B.derrape ? 'derrape' : 'grava', this.raceBus, 0.82); reg(slip.s); N0.slip = slip; const L = RR.LIGHTS && RR.LIGHTS[RR.luz]; if (L && L.rain) { const q = this.loop('lluvia', this.raceBus, 1); reg(q.s); q.g.gain.value = 0.30; }
      const br = this.loop('agua', this.raceBus, 1.9); reg(br.s); N0.brake = br;
      // Tres voces para los rivales más próximos
      N0.riv = []; for (let i = 0; i < Math.min(3, race.cars.length - 1); i++) { const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 2400; f.connect(g); if (p) { g.connect(p); p.connect(mb); } else g.connect(mb); N0.riv.push({ g, f, p, id: -1, s: null }); }
      this.sit = null; this.casc = 0; this.ini = {}; if (race.atajos) this.capas({ ventisca: 0.22 }); this.previas(race.atajos ? ['noche', 'caza', 'tenebrosa', 'tierra', 'fiesta'] : ['tierra', 'cueva', this.song]); this.race = race; this.env = race.T.env; this.birdT = 1; this.lastBoost = 0; this.noteI = 0; this.sayT = 0;
    }
    stopRace(fade) { const n = this.nodes; if (!n) return; this.nodes = null; this.race = null; const c = this.ctx, t = c.currentTime, f = fade ? 0.5 : 0.04; this.raceBus.gain.setTargetAtTime(0, t, f / 3); this.raceMotor.gain.setTargetAtTime(0, t, f / 3); const a = this.raceBus, b = this.raceMotor; setTimeout(() => { n.all.forEach(s => { try { s.stop(); } catch (e) { } }); n.riv.forEach(r => { if (r.s) try { r.s.stop(); } catch (e) { } }); a.disconnect(); b.disconnect(); }, f * 1000 + 120); try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { } }
    pauseRace(p) { if (!this.nodes) return; const t = this.ctx.currentTime; this.raceBus.gain.setTargetAtTime(p ? 0 : 1, t, 0.05); this.raceMotor.gain.setTargetAtTime(p ? 0 : 1, t, 0.05); if (p) try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { } }
    update(dt, cam) {
      const n = this.nodes; if (!n || !this.race) return; const race = this.race, v = race.player, p = v.p, E = this.eng, set = (q, x, k) => this.set(q, x, k), load = v.hold ? v.input.thr * 0.7 : v.thrEff * (v.clutch ? 1 : 0.35), rpm = v.rpm * (1 + (R() - 0.5) * 0.004);
      // Capas de motor con fundido entre regímenes
      const rn = rpm * 8000 / p.red; for (let i = 0; i < RPM.length; i++) { const a = i ? RPM[i - 1] : 0, b = RPM[i], d = i < RPM.length - 1 ? RPM[i + 1] : 1e5; let w = rn < a || rn > d ? 0 : rn <= b ? (rn - a) / (b - a) : (d - rn) / (d - b); if (i === 0 && rn < b) w = 1; if (i === RPM.length - 1 && rn > b) w = 1; set(n.layers[i].g.gain, Math.sin(w * Math.PI / 2) * 0.74, 0.02); n.layers[i].s.playbackRate.setTargetAtTime(clamp(rn / b, 0.4, 2.0) * (p.red / 8000), this.ctx.currentTime, 0.015); }
      const x = rpm / p.red; set(n.lp.frequency, lerp(520, 1500, x) + load * lerp(1600, 7600, x), 0.04); set(n.eg.gain, (0.20 + 0.42 * load + 0.16 * x) * (v.limiter > 0 ? 0.45 : 1) * (v.clutch || v.hold ? 1 : 0.6), 0.025);
      const sp = v.speed, rs = Math.abs(v.vf); set(n.whine.o.frequency, 60 + rs * 27 * (1 + 0.12 * v.gear), 0.03); set(n.wf.frequency, 500 + rs * 42, 0.05); set(n.whine.g.gain, E.whine * 0.055 * sat(rs / 14) * (0.35 + 0.65 * load), 0.05);
      if (n.turbo) { const b = v.boost * E.turbo; set(n.turbo.o.frequency, 3200 + 6800 * x * v.boost, 0.06); set(n.turbo.g.gain, 0.010 * b * x, 0.06); set(n.tn.g.gain, 0.085 * b * x, 0.06); set(n.tf.frequency, 2600 + 3600 * v.boost, 0.06); if (this.lastBoost > 0.55 && v.thrEff < 0.25 && !this.cd.bov) { this.blowoff(E.turbo * this.lastBoost, race.player.p.curve === 'grupoB'); this.cd.bov = 0.5; } this.lastBoost = v.thrEff > 0.4 ? v.boost : this.lastBoost * Math.exp(-dt * 4); }
      for (const k in this.cd) if ((this.cd[k] -= dt) <= 0) delete this.cd[k];
      // Firme
      let on = 0, sl = 0, sv = 0, brk = v.input.brk > 0.1 && !v.rev && !v.hold ? 1 : 0; for (const w of v.w) if (w.on) { on += 0.25; sl += sat((w.slip - 0.85) * 1.2) * 0.25; sv += Math.min(w.sv, 12) / 48; }
      const S = RR.SURF[v.w[2].surf], id = S.id, asf = id === 'asfalto', sn = id === 'nieve' || id === 'nieveHonda' || id === 'hielo', wet = id === 'barro', q = sat(sp / 32) * on;
      set(n.grava.g.gain, (asf || sn ? 0 : wet ? 0.13 : 0.25) * Math.pow(q, 1.2), 0.05); n.grava.s.playbackRate.setTargetAtTime(0.62 + sp * 0.017, this.ctx.currentTime, 0.05); set(n.rodar.g.gain, (asf ? 0.26 : 0.27) * q, 0.05); n.rodar.s.playbackRate.setTargetAtTime(0.6 + sp * 0.022, this.ctx.currentTime, 0.05); set(n.nieve.g.gain, sn ? 0.34 * q + 0.32 * sl * q : 0, 0.05); n.nieve.s.playbackRate.setTargetAtTime(0.7 + sp * 0.012, this.ctx.currentTime, 0.05);
      set(n.slip.g.gain, asf || sn ? 0 : 0.44 * Math.min(1, sv * 1.1) * on, 0.04); n.slip.s.playbackRate.setTargetAtTime(0.70 + sv * 0.35, this.ctx.currentTime, 0.05); set(n.agua.g.gain, Math.min(0.5, v.wet * 0.55 * sat(sp / 8) + (wet ? 0.13 * q : 0) + (asf && race.T.def.wet ? 0.16 * q : 0)), 0.05);
      const sq = asf ? sat(sl * 1.5) * sat(sv * 1.9) * (race.T.def.wet ? 0.25 : 1) : 0; set(n.chirrido.g.gain, 0.30 * sq, 0.05); n.chirrido.s.playbackRate.setTargetAtTime(0.84 + 0.22 * sat(sp / 40) + 0.10 * sl, this.ctx.currentTime, 0.06); set(n.viento.g.gain, 0.34 * Math.pow(sat(sp / 62), 2) + (v.grounded ? 0 : 0.10), 0.1); set(n.brake.g.gain, brk * 0.075 * sat(sp / 18) * (1 + (asf ? 0.6 : 0)), 0.05);
      if (brk && asf && sp > 3 && sp < 17 && !this.cd.br && R() < dt * 2.2) { this.tone(2350 + R() * 500, 2150, 0.28, 0.018, 'triangle'); this.cd.br = 1.2; }
      // Público
      let cr = 0; for (const c of race.T.crowds) { const s = c.s, d = Math.abs((race.T.closed ? U.mod(race.me.prog, race.T.len) : race.me.prog + race.T.startS) - s); cr = Math.max(cr, sat(1 - d / 70) * Math.min(1, c.m / 12)); } set(n.publico.g.gain, (race.state === 'meta' ? 0.34 : 0.20) * cr * cr, 0.12);
      // Rivales
      if (n.riv.length && cam) { const cp = cam.position, e = cam.matrixWorld.elements, L = race.cars.filter(c => !c.me).map(c => ({ c, d: Math.hypot(c.v.x - cp.x, c.v.y - cp.y, c.v.z - cp.z) })).sort((a, b) => a.d - b.d).slice(0, n.riv.length); for (const r of n.riv) if (!L.some(l => l.c.id === r.id)) { r.id = -1; } for (const l of L) if (!n.riv.some(r => r.id === l.c.id)) { const r = n.riv.find(q2 => q2.id === -1); if (!r) continue; r.id = l.c.id; if (r.s) try { r.s.stop(); } catch (er) { } const s = r.s = this.ctx.createBufferSource(); s.buffer = this.engine(l.c.v.p.car.snd)[3]; s.loop = true; s.connect(r.f); s.start(); } for (const r of n.riv) { const l = L.find(q2 => q2.c.id === r.id); if (!l) { set(r.g.gain, 0, 0.05); continue; } const w = l.c.v, dx = w.x - cp.x, dz = w.z - cp.z, rel = ((w.vx - v.vx) * dx + (w.vz - v.vz) * dz) / Math.max(l.d, 1); set(r.g.gain, 0.34 * Math.pow(sat(1 - l.d / 85), 2) * (0.5 + 0.5 * w.thrEff), 0.06); set(r.f.frequency, 700 + 4200 * sat(1 - l.d / 60), 0.08); r.s.playbackRate.setTargetAtTime(clamp(w.rpm / RPM[3], 0.35, 1.9) * clamp(1 - rel / 343, 0.8, 1.25), this.ctx.currentTime, 0.04); if (r.p) set(r.p.pan, clamp((dx * e[0] + dz * e[2]) / Math.max(l.d, 3), -0.85, 0.85), 0.08); } }
      this.ambient(dt); if (race.atajos) this.nocturno(dt, race);
    }
    ambient(dt) {
      if ((this.birdT -= dt) > 0) return; const T = this.race.T, L = RR.luz, night = L === 'noche' || L === 'lluvia' || L === 'nochevieja'; this.birdT = 0.7 + R() * 3.2; const t = this.ctx.currentTime, d = this.raceBus;
      if (T.env === 'bosque' && !night) { const f = 2300 + R() * 2200, k = 2 + Math.floor(R() * 4); for (let i = 0; i < k; i++) this.tone(f * (0.9 + R() * 0.3), f * (0.8 + R() * 0.5), 0.07 + R() * 0.06, 0.012, 'sine', t + i * (0.09 + R() * 0.05), d); }
      else if (T.env === 'asfalto' && L === 'mediodia') { for (let i = 0; i < 14; i++) this.tone(4300 + R() * 120, 4200, 0.03, 0.006, 'triangle', t + i * 0.052, d); }
      else if (night && T.env === 'desierto') { for (let i = 0; i < 3; i++) this.tone(3900, 3900, 0.05, 0.007, 'sine', t + i * 0.09, d); }
      else if (T.env === 'montana' && R() < 0.3) { this.tone(1900, 1300, 0.5, 0.012, 'sine', t, d); }
    }
    blowoff(k, flutter) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf('viento'); s.playbackRate.value = 3; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.34); const a = 0.22 * Math.min(1.3, k); if (flutter) { for (let i = 0; i < 8; i++) { g.gain.setValueAtTime(a * (1 - i / 9), t + i * 0.046); g.gain.linearRampToValueAtTime(a * 0.12, t + i * 0.046 + 0.036); } } else { g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36); } s.connect(f); f.connect(g); g.connect(this.raceMotor || this.bus.motor); s.start(t, R()); s.stop(t + 0.42); }
    impact(kind, v, vol, me) {
      if (!this.ok || !vol) return; const key = 'i' + kind; if (this.cd[key]) return; this.cd[key] = 0.09; const k = sat(v / 13) * vol, kd = kind === 'fondo' ? 'golpe' : KIND[kind] || 'chapa';
      if (kind === 'fondo') { this.shot('golpe', 0.75 * k, 0.9 + R() * 0.2); if (v > 6) this.shot('chapa', 0.25 * k, 0.6); return; }
      this.shot(kd, (0.35 + 0.6 * k) * vol * (kd === 'chapa' ? sat(0.25 + k) : 1), 0.85 + R() * 0.3); if (v > 3.5) this.shot('golpe', 0.85 * k, 0.9 + R() * 0.3); if (kd !== 'chapa' && v > 6 && !['cono', 'estaca', 'bandera', 'hito', 'chevron'].includes(kind)) this.shot('chapa', 0.45 * k, 0.8 + R() * 0.3);
      if (me && v > 10) this.shot('chapa', 0.3 * k, 1.7 + R() * 0.4, null, this.ctx.currentTime + 0.06);
    }
    scrape(kind, v) { if (!this.ok || this.cd.sc) return; this.cd.sc = 0.07; if (kind === 'nieve') this.shot('chof', 0.10, 1.4); else if (kind !== 'suelo') this.shot('chapa', 0.10 * sat(v / 20), 1.5 + R() * 0.6); else this.shot('golpe', 0.12, 1.6); }
    land(air, v) { if (!this.ok) return; this.shot('golpe', 0.35 + 0.6 * sat(air * 0.9), 0.82 + R() * 0.12); if (air > 0.5) this.shot('chapa', 0.12 * sat(air), 0.55); }
    shift(up) { if (!this.ok) return; this.shot(this.B.cambio ? 'cambio' : 'plastico', this.B.cambio ? 0.30 : 0.13, up ? 1.05 : 0.86, this.raceMotor || this.bus.motor); }
    pop() { if (!this.ok || this.cd.pop) return; this.cd.pop = 0.07; this.shot('petardo', 0.38 + R() * 0.25, 0.85 + R() * 0.4, this.raceMotor || this.bus.motor); }

    /* ---------- Interfaz ---------- */
    ui(k) { if (!this.ok) return; const t = this.ctx.currentTime; if (k === 'toca') this.tone(620, 760, 0.05, 0.055, 'triangle', t); else if (k === 'ok') { this.tone(520, 520, 0.06, 0.07, 'triangle', t); this.tone(780, 780, 0.09, 0.07, 'triangle', t + 0.06); } else if (k === 'atras') this.tone(520, 380, 0.07, 0.055, 'triangle', t); else if (k === 'no') { this.tone(210, 180, 0.11, 0.08, 'square', t); this.tone(170, 150, 0.13, 0.08, 'square', t + 0.10); } else if (k === 'compra') { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.12, 0.075, 'triangle', t + i * 0.07)); this.shot('platoAb', 0.12, 1.1, null, t + 0.2); } else if (k === 'mejora') { this.shot('chapa', 0.16, 1.7); [392, 587, 784].forEach((f, i) => this.tone(f, f, 0.10, 0.07, 'triangle', t + 0.08 + i * 0.07)); } else if (k === 'estrella') { this.tone(988, 988, 0.08, 0.07, 'triangle', t); this.tone(1319, 1319, 0.22, 0.07, 'triangle', t + 0.07); } }
    light(go) { if (!this.ok) return; const t = this.ctx.currentTime; if (go) { this.tone(1046, 1046, 0.55, 0.16, 'square', t); this.tone(1568, 1568, 0.55, 0.07, 'square', t); } else this.tone(523, 523, 0.20, 0.15, 'square', t); }
    finish(win) { if (!this.ok) return; const t = this.ctx.currentTime, S = win ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 587, 659, 784]; S.forEach((f, i) => { this.tone(f, f, 0.20, 0.09, 'square', t + i * 0.12); this.tone(f / 2, f / 2, 0.20, 0.06, 'triangle', t + i * 0.12); }); }
    point() { if (!this.ok || this.cd.pt) return; this.cd.pt = 0.15; this.tone(880, 1175, 0.09, 0.04, 'triangle'); }

    /* ---------- Atajo trampa ---------- */
    /** Eco de túnel sobre el motor y el firme. */
    cueva(on) {
      if (!this.ok || !this.raceBus) return; const c = this.ctx; if (!this.eco) { const e = this.eco = c.createGain(), d = c.createDelay(0.5), f = c.createBiquadFilter(), g = c.createGain(); d.delayTime.value = 0.12; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0.55; e.gain.value = 0.55; e.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(this.bus.fx); }
      for (const b of [this.raceBus, this.raceMotor]) try { if (on) b.connect(this.eco); else b.disconnect(this.eco); } catch (e) { }
    }
    /** Ruido con barrido de filtro: base de fuego, rugido y explosión. */
    soplo(d, vol, f0, f1, q, rate, tipo, when) { if (!this.ok) return; const c = this.ctx, t = when || c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf('viento'); s.loop = true; s.playbackRate.value = rate; f.type = tipo || 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.09, d * 0.2)); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(this.bus.fx); s.start(t, R()); s.stop(t + d + 0.05); }
    brota() { if (!this.ok) return; const t = this.ctx.currentTime; this.soplo(1.0, 0.7, 160, 420, 0.7, 0.5); for (let i = 0; i < 6; i++) this.shot('golpe', 0.62, 0.55 + R() * 0.3, null, t + i * 0.13); this.shot('chapa', 0.3, 0.35, null, t + 0.7); }
    rugido() {
      if (!this.ok) return; const c = this.ctx, t = c.currentTime, d = 1.35, g = c.createGain(), l = c.createBiquadFilter(), am = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); l.type = 'lowpass'; l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(1500, t + 0.3); l.frequency.exponentialRampToValueAtTime(260, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55, t + 0.1); g.gain.setValueAtTime(0.55, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); am.gain.value = 0.62; lf.frequency.value = 27; lg.gain.value = 0.38; lf.connect(lg); lg.connect(am.gain); lf.start(t); lf.stop(t + d);
      for (const [f, ty, v] of [[104, 'sawtooth', 0.5], [78, 'sawtooth', 0.6], [52, 'square', 0.5], [157, 'sawtooth', 0.22]]) { const o = c.createOscillator(), q = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.28); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + d); q.gain.value = v; o.connect(q); q.connect(l); o.start(t); o.stop(t + d + 0.02); } l.connect(am); am.connect(g); g.connect(this.bus.fx); this.soplo(d, 0.75, 900, 240, 0.8, 0.8);
    }
    fuego(d) { if (!this.ok) return; const t = this.ctx.currentTime; this.soplo(d, 1.0, 420, 1500, 0.5, 1.5); this.soplo(d, 0.5, 2600, 1200, 0.6, 2.4); for (let i = 0; i < 9; i++) this.shot('petardo', 0.25 + R() * 0.25, 0.5 + R() * 0.5, null, t + R() * d); }
    explota(k) { if (!this.ok) return; k *= 0.74; const t = this.ctx.currentTime; this.shot('golpe', 1.0 * k, 0.45); this.shot('bombo', 1.0 * k, 0.5); this.shot('petardo', 0.8 * k, 0.4); this.soplo(1.3 * k + 0.2, 1.0 * k, 1800, 90, 0.5, 1.1, 'lowpass'); if (k > 0.6) { for (let i = 0; i < 9; i++) this.shot(i & 1 ? 'chapa' : 'plastico', 0.28, 0.8 + R() * 0.9, null, t + 0.25 + R() * 1.1); } }
    /** Trueno de los retos con tormenta, dentro de d segundos. */
    trueno(d) { if (!this.ok) return; const t = this.ctx.currentTime + d, k = 1.1 - d * 0.35; this.soplo(2.6, 0.62 * k, 420, 62, 0.4, 0.55, 'lowpass', t); this.soplo(1.1, 0.34 * k, 900, 160, 0.6, 0.8, 'lowpass', t); for (let i = 0; i < 5; i++) this.shot('golpe', (0.42 - i * 0.06) * k, 0.34 + R() * 0.2, null, t + 0.05 + i * (0.16 + R() * 0.14)); }
    /** Cohete que estalla a m metros: llega el estampido y luego el crepitar. */
    cohete(m) { if (!this.ok || this.cd.ch) return; this.cd.ch = 0.10; if (this.hay) { const t = this.ctx.currentTime + m / 420, k = clamp(110 / m, 0.18, 0.75), p = R() * 1.4 - 0.7; this.shot('estallido', 0.85 * k, 0.72 + R() * 0.5, null, t, p); if (R() < 0.55) this.shot('crepitar', 0.75 * k, 0.8 + R() * 0.5, null, t + 0.35, p); return; } const t = this.ctx.currentTime + m / 420, k = clamp(70 / m, 0.15, 0.5); this.shot('golpe', 0.62 * k, 0.6 + R() * 0.2, null, t); this.shot('petardo', 0.5 * k, 0.45 + R() * 0.2, null, t); for (let i = 0; i < 7; i++) this.shot('petardo', 0.16 * k, 1.5 + R() * 1.2, null, t + 0.45 + R() * 0.9, R() * 1.4 - 0.7); }
    risa() { if (!this.ok) return; const t = this.ctx.currentTime; for (let i = 0; i < 6; i++) { const f = 128 - i * 9, q = t + i * 0.19; this.synth(f, q, 0.13, 0.30, 'sawtooth', 620 - i * 40, 3.2, this.bus.fx); this.synth(f * 0.5, q, 0.14, 0.24, 'square', 380, 1.2, this.bus.fx); this.soplo(0.12, 0.22, 700, 420, 1.4, 1.0, 'bandpass', q); } }
    /** El dragón habla: un gruñido por sílaba y, si el navegador tiene voz en español, la frase en muy grave. */
    habla(txt) {
      const voz = this.voiceOn && this.hasVoice(); this.decir(txt, 0.1, 0.92); if (!this.ok) return; const t = this.ctx.currentTime, v = voz ? 0.12 : 0.30, S = [66, 74, 62, 70, 78, 66, 60, 74, 82, 70, 92, 78, 66].slice(0, Math.max(4, Math.round(txt.length / 3)) - 1).concat(54);
      S.forEach((f, i) => { const q = t + 0.05 + i * 0.16, d = i === S.length - 1 ? 0.30 : 0.12; this.synth(f, q, d, v, 'sawtooth', 460 + (i * 53 % 7) * 75, 4.2, this.bus.fx); this.synth(f * 0.5, q, d, v * 0.8, 'square', 340, 1.2, this.bus.fx); });
    }
    /** Musiquilla de máquina recreativa al perder. */
    perdiste() { if (!this.ok) return; const t = this.ctx.currentTime; [[392, 0], [370, 0.17], [349, 0.34], [330, 0.51], [262, 0.80], [196, 1.02], [131, 1.24]].forEach(([f, d], i) => { this.tone(f, f, i > 3 ? 0.2 : 0.15, 0.10, 'square', t + d); this.tone(f / 2, f / 2, i > 3 ? 0.22 : 0.15, 0.09, 'triangle', t + d); }); }

    /* ---------- Nochevieja ---------- */
    /** Bucles de ambiente que se funden entre sí. V = {nombre: volumen}; los que no están se apagan. */
    capas(V) {
      if (!this.ok || !this.nodes || !this.hay) return; const N = this.nodes, C = N.capas || (N.capas = {}), t = this.ctx.currentTime;
      for (const k in V) if (!C[k] && this.B[k]) { const l = this.loop(k, this.raceBus, 1); N.all.push(l.s); C[k] = l; } for (const k in C) C[k].g.gain.setTargetAtTime(V[k] || 0, t, V[k] ? 0.22 : 0.35);
    }
    /** Ambiente de cada sitio: música, bucles y sonidos sueltos. id null: de vuelta en el camino. */
    sitio(id, race) {
      this.sit = id; this.st = 0; this.sg = 0; const Z = { lobos: ['caza', { zumbido: 0.55, acoso: 0.50, latido: 0.45 }], hielo: ['noche', { ventisca: 0.42 }], ruinas: ['tenebrosa', { zumbido: 0.55, ventisca: 0.30 }], pantano: ['tenebrosa', { ranas: 0.50, zumbido: 0.40 }], cantera: ['tierra', { ventisca: 0.18 }], cementerio: ['tenebrosa', { zumbido: 0.70, latido: 0.38, ventisca: 0.16 }], fiesta: ['fiesta', { gentio: 0.85 }] }[id] || ['noche', { ventisca: 0.22 }];
      this.play(Z[0]); this.capas(Z[1]); if (!this.ok || !this.hay) return; const s = (k, v, r, d, p) => this.shot(k, v, r || 1, this.raceBus, this.ctx.currentTime + (d || 0), p);
      if (!id) { s('silbido', 0.5, 0.8); return; } s('silbido', 0.8, 0.62); if (id === 'lobos') { s('manada', 0.95, 1, 0.1); s('grunido0', 0.8, 0.9, 0.7, -0.6); } else if (id === 'ruinas') { s('campana', 0.75, 0.62, 0.35, -0.3); s('cuervos', 0.6, 1, 0.9, 0.4); } else if (id === 'cementerio') { s('gemido', 0.9, 0.9, 0.2, -0.4); s('campana', 0.5, 0.5, 0.5, 0.4); } else if (id === 'pantano') s('buho', 0.8, 0.9, 0.5, 0.5); else if (id === 'hielo') s('campanitas', 0.55, 1, 0.2); else if (id === 'fiesta') s('campanitas', 0.7, 1, 0.1);
    }
    /** Sonidos sueltos mientras dura el sitio, y la fiesta que se va oyendo al acercarse a la meta. */
    nocturno(dt, race) {
      if (!this.hay) return; const id = this.sit, s = (k, v, r, d) => this.shot(k, v, r || 1, this.raceBus, this.ctx.currentTime + (d || 0), R() * 1.5 - 0.75); this.st -= dt;
      if (race.at) {
        if (id === 'lobos') { this.sg -= dt; if (this.sg <= 0) { this.sg = 0.45 + R() * 0.8; s('grunido' + Math.floor(R() * 4), 0.45 + R() * 0.4, 0.8 + R() * 0.35); } if (this.st <= 0) { this.st = 2.4 + R() * 1.6; s(R() < 0.5 ? 'aullido0' : 'aullido1', 0.55, 0.85 + R() * 0.3); } }
        else if (this.st <= 0) { if (id === 'ruinas') { this.st = 2.3; this.shot('campana', 0.62, 0.62, this.raceBus, 0, -0.3); if (R() < 0.5) s('gemido', 0.45, 1.1, 0.6); } else if (id === 'cementerio') { this.st = 1.1 + R() * 0.8; s('gemido', 0.55 + R() * 0.3, 0.75 + R() * 0.6); if (R() < 0.35) s('alas', 0.6, 1, 0.3); } else if (id === 'pantano') { this.st = 2.6; s('buho', 0.6, 0.8 + R() * 0.3); } else if (id === 'fiesta') { this.st = 1.0 + R(); s('estallido', 0.35, 0.9 + R() * 0.4); } else this.st = 9; }
      } else { const k = smooth(1890, 2040, race.me.prog + race.T.startS); if (k > 0.02) { this.capas({ gentio: 0.95 * k, ventisca: 0.2 * (1 - k), cascabeles: this.casc ? 0.75 : 0 }); if (k > 0.2 && this.song !== 'fiesta') this.play('fiesta'); } }
      if (this.casc && (this.casc -= dt) <= 0) this.casc = 0;
    }
    lobo() { if (this.hay && !this.cd.lb) { this.cd.lb = 0.3; this.shot('grunido' + Math.floor(R() * 4), 0.85, 0.85 + R() * 0.3, null, 0, R() * 1.4 - 0.7); } }
    muerde(d) { if (!this.ok) return; if (this.hay) this.shot('mordisco', 1.1, 0.9 + R() * 0.2, null, 0, d > 0 ? -0.5 : 0.5); this.shot('golpe', 0.5, 1.1); this.shot('chapa', 0.22, 0.9); }
    trineo() { if (!this.ok) return; this.casc = 9; if (this.hay) { this.shot('silbido', 0.9, 0.5); this.shot('campanitas', 0.7, 1.12, null, this.ctx.currentTime + 0.3); } }
    /** Los dos cañones de confeti de la meta. */
    canon() { for (const p of [-0.6, 0.6]) { this.shot(this.hay ? 'estallido' : 'petardo', 0.55, 1.7, null, this.ok ? this.ctx.currentTime + (p > 0 ? 0.07 : 0) : 0, p); } }
    /** Las doce en la torre del reloj: la primera a los ini segundos y las demás cada paso. A la última, estribillo y clamor. */
    campanadas(n, ini, paso) {
      if (!this.ok) return; const t = this.ctx.currentTime, fin = ini + (n - 1) * paso; this.agacha(0.30, fin); if (!this.hay) return; for (let i = 0; i < n; i++) this.shot('campana', i === n - 1 ? 1.0 : 0.80, 0.94, this.raceBus, t + ini + i * paso, 0.25); this.capas({ gentio: 0.80, cascabeles: 0.35 });
    }
    /** Año nuevo: estribillo desde el principio, clamor y palmas. */
    anonuevo() { if (!this.ok) return; this.salta(RR.MUSICA && RR.MUSICA.fiesta ? RR.MUSICA.fiesta[1] / 2 : 0); this.capas({ gentio: 1.35, cascabeles: 0.5 }); if (this.hay) { this.shot('estallido', 0.9, 0.8, this.raceBus); this.shot('campanitas', 0.8, 1, this.raceBus, this.ctx.currentTime + 0.1); } }
    jojo() { if (!this.ok) return; this.agacha(0.42, 3.4); if (this.hay) this.shot('jojojo', 1.25, 1, this.raceBus); setTimeout(() => { if (this.nodes) this.decir('¡Feliz Año Nuevo!', 0.45, 0.92); }, 1900); }

    /* ---------- Copiloto ---------- */
    hasVoice() { try { return !!(window.speechSynthesis && (this.voices || (this.voices = window.speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)))).length) || (this.voices = null, false); } catch (e) { return false; } }
    /** Otra voz que no es la del copiloto: la del desconocido y la del dragón. */
    decir(txt, tono, ritmo) { if (!this.voiceOn || !this.hasVoice()) return; try { const s = window.speechSynthesis, u = new SpeechSynthesisUtterance(txt); s.cancel(); u.voice = this.voices.find(v => /es[-_]ES/i.test(v.lang)) || this.voices[0]; u.lang = u.voice.lang; u.pitch = tono; u.rate = ritmo; u.volume = Math.min(1, this.vol.master * 1.15); s.speak(u); } catch (e) { } }
    speak(txt, urgent) { if (!this.voiceOn || !this.hasVoice()) return; const s = window.speechSynthesis; try { if (urgent) s.cancel(); else if (s.speaking && s.pending) return; const u = new SpeechSynthesisUtterance(txt); u.voice = this.voices.find(v => /es[-_]ES/i.test(v.lang)) || this.voices[0]; u.lang = u.voice.lang; u.rate = 1.32; u.pitch = 0.95; u.volume = Math.min(1, this.vol.master * 1.15); s.speak(u); } catch (e) { } }

    /* ---------- Música ---------- */
    /** Trae una canción grabada: {b, t, L} o null si no se puede. */
    trae(k) { const M = this.M || (this.M = {}); return M[k] || (M[k] = this.lee(RR.MUSICA_URL(k)).then(b => ({ b, t: RR.MUSICA[k][0] + this.desfase(b), L: RR.MUSICA[k][1] })).catch(() => { setTimeout(() => { delete M[k]; }, 20000); return null; })); }
    /** Deja listas las canciones que van a hacer falta y suelta las demás. */
    previas(L) { if (!this.ok || !RR.MUSICA) return; for (const k of L) if (k && RR.MUSICA[k]) this.trae(k); for (const k in this.M) if (!L.includes(k) && k !== this.song && k !== 'parque' && k !== 'tierra') delete this.M[k]; }
    play(name) {
      if (!this.ok) { this.pendingSong = name; return; } if (this.song === name) return; this.song = name; const c = this.ctx, t = c.currentTime, v = this.sbus, s = this.src; if (v) { v.gain.cancelScheduledValues(t); v.gain.setTargetAtTime(0, t, 0.09); setTimeout(() => { try { if (s) s.stop(); } catch (e) { } v.disconnect(); }, 900); } this.sbus = this.src = this.S = null; if (!name) { clearInterval(this.tm); this.tm = null; return; }
      const g = this.sbus = c.createGain(); g.connect(this.bus.music); if (!RR.MUSICA || !RR.MUSICA[name]) return this.toca(name); this.trae(name).then(m => { if (this.sbus !== g) return; if (m) this.pon(m, g, name); else this.toca(name); });
    }
    /** Pone una canción grabada. Al volver a ella sigue por donde iría si no hubiera callado. */
    pon(m, g, name, desde) {
      const c = this.ctx, s = this.src = c.createBufferSource(), t = c.currentTime + 0.03, I = this.ini || (this.ini = {}); if (desde != null) I[name] = t - desde; else if (I[name] == null) I[name] = t; const o = U.mod(t - I[name], m.L); s.buffer = m.b; s.loop = true; s.loopStart = m.t; s.loopEnd = m.t + m.L; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(NIVEL, t + (desde == null && o > 0.1 ? 0.25 : 0.015)); s.connect(g); s.start(t, m.t + o);
    }
    /** Salta a un segundo concreto de la canción que suena (el estribillo, al dar las doce). */
    salta(seg) { const n = this.song, v = this.sbus, s = this.src; if (!s) return; this.trae(n).then(m => { if (!m || this.sbus !== v) return; const c = this.ctx, t = c.currentTime; v.gain.cancelScheduledValues(t); v.gain.setTargetAtTime(0, t, 0.03); setTimeout(() => { try { s.stop(); } catch (e) { } v.disconnect(); }, 300); const g = this.sbus = c.createGain(); g.connect(this.bus.music); this.pon(m, g, n, seg); }); }
    /** Baja la música a k durante d segundos para que se oiga lo demás. */
    agacha(k, d) { if (!this.sbus) return; const g = this.sbus.gain, t = this.ctx.currentTime, n = this.src ? NIVEL : 1; g.cancelScheduledValues(t); g.setTargetAtTime(k * n, t, 0.10); g.setTargetAtTime(n, t + d, 0.35); }
    /** Sin canción grabada, la toca el sintetizador nota a nota. */
    toca(name) { this.S = SONGS[name]; this.step = 0; this.next = this.ctx.currentTime + 0.12; if (!this.tm) this.tm = setInterval(() => this.sched(), 40); }
    sched() {
      if (!this.S || !this.musicOn || !this.sbus || this.ctx.state !== 'running') { this.next = this.ctx ? this.ctx.currentTime + 0.1 : 0; return; } const S = this.S, c = this.ctx, d6 = 60 / S.bpm / 4, out = this.sbus; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
      while (this.next < c.currentTime + 1.1) {      // más de un segundo por delante: un tirón de imagen no corta la música
        const st = this.step, i = st % 16, bar = Math.floor(st / 16), sec = S.ya ? 1 + Math.floor(bar / 8) % 2 : Math.floor(bar / 8) % 4, ch = S.ch[bar % 8], t = this.next + (i & 1 ? d6 * 0.06 : 0), root = ch[0], full = S.lead ? sec > 0 : true, brk = S.lead && sec === 3 && bar % 8 < 4;
        if (S.kick[i] === 'x' && !brk) this.shot('bombo', 0.62 * S.g, 1, out, t); if (S.snare[i] === 'x' && !brk) this.shot('caja', 0.36 * S.g, 1, out, t); if (S.hat[i] === 'x') this.shot('plato', (i % 4 === 2 ? 0.17 : 0.10) * S.g, 1, out, t); if (st % 128 === 0 && st) this.shot('platoAb', 0.24, 0.8, out, t); if (bar % 8 === 7 && i > 11 && S.lead) this.shot('caja', 0.14 + (i - 11) * 0.06, 1, out, t);
        if (S.bass[i] === 'x') this.synth(N(root, -1) * (i % 8 === 6 ? 2 : 1), t, d6 * 1.5, 0.21, 'sawtooth', 420 + (brk ? 0 : 420), 2.2, out);
        if (S.arpS[i] === 'x' && (sec !== 0 || !S.lead)) { let n = S.arp[st % S.arp.length]; if (ch[1] === 'M' && (n === 15)) n = 16; this.synth(N(root + n, S.lead ? 1 : 1), t, d6 * (S.lead ? 0.9 : 2.2), S.lead ? 0.045 : 0.06, S.lead ? 'square' : 'triangle', 1500 + 900 * Math.sin(st / 40), 1.4, out, i & 1 ? 0.35 : -0.35); }
        if (S.pad && i === 0) { const th = ch[1] === 'm' ? 3 : 4; for (const n of [0, th, 7, 12]) this.synth(N(root + n, 0), t, d6 * 15.5, 0.030, 'sawtooth', 760, 0.6, out, 0, 0.28); }
        if (S.lead && sec >= 1 && !brk) { const q = st % (S.ln || 64); for (const L of S.lead) if (L[0] === q) this.synth(N(S.ch[0][0] + L[1], 1), t, d6 * L[2] * 0.95, 0.070, 'sawtooth', 2300, 1.1, out, 0.1, 0.012, 1); }
        this.next += d6; this.step++;
      }
    }
    synth(f, t, dur, vol, type, cut, q, out, pan, att, vib) { const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = o2.type = type; o.frequency.value = f; o2.frequency.value = f * 1.006; l.type = 'lowpass'; l.Q.value = q; l.frequency.setValueAtTime(cut * 2.2, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.8), t + Math.min(dur, 0.25)); const a = att || 0.005; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(vol * 0.6, t + a, dur * 0.4); g.gain.setTargetAtTime(0.0001, t + dur * 0.82, dur * 0.07 + 0.01); o.connect(l); o2.connect(l); l.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); if (vib) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.4; vg.gain.value = f * 0.006; v.connect(vg); vg.connect(o.frequency); v.start(t + 0.12); v.stop(t + dur + 0.1); } o.start(t); o2.start(t); o.stop(t + dur + 0.12); o2.stop(t + dur + 0.12); }
  }
  RR.audio = new AudioSys(); RR.AUDIO_DATA = { ENG, RPM, SONGS, engineLoop, BUF, SR };
})();
