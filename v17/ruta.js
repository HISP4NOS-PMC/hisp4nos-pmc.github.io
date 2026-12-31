/* HISPANOS RALLY — el recorrido dentro del código.
   Cada marca lleva grabados los mandos de toda la carrera (volante, gas, freno, freno de mano y marchas), paso a
   paso y comprimidos. Con ellos el juego repite la carrera con la misma física: así comprueba que el tiempo es
   real, enseña la repetición y saca la sombra de cada piloto. Sin gráficos: también se ejecuta en Node. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, Math = RR.DM, { clamp } = U;
  const AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', VER = 2, NMAX = 16383;
  RR.OPT_EVENTO = { abs: true, tcs: 0.5, esp: 0.5, damage: 0.5 };

  /* ---------- Compresor aritmético binario: cada decisión aprende su probabilidad ---------- */
  class Modelo {
    constructor() { this.p = new Int32Array(160).fill(32768); this.n = new Uint8Array(160); for (const [i, p, n] of INI) { this.p[i] = p; this.n[i] = n; } }
    aprende(i, v) { const p = this.p[i], n = this.n[i]; this.p[i] = clamp(p + Math.trunc(((v ? 65536 : 0) - p) / (n + 1.6)), 200, 65336); if (n < 40) this.n[i] = n + 1; }
  }
  /* Punto de partida: [decisión, probabilidad inicial, confianza] */
  const INI = [];
  for (let i = 0; i < 18; i++) INI.push([i, 5200, 5]);                                   // con teclas casi nunca cambia nada
  for (let i = 18; i < 22; i++) INI.push([i, 22000, 3]); for (let i = 22; i < 26; i++) INI.push([i, 700, 12]);
  for (const k of [30, 31]) INI.push([k, 1500, 6]); for (const k of [70, 71]) INI.push([k, 60000, 4]); for (const k of [72, 73, 74]) INI.push([k, 3000, 2]);
  class Escribe {
    constructor() { this.m = new Modelo(); this.low = 0; this.r = 4294967295; this.b = []; this.c = 0; this.k = 1; }
    bit(i, v) { const q = (this.r >>> 16) * this.m.p[i]; if (v) this.r = q; else { this.low += q; this.r -= q; } this.m.aprende(i, v); while (this.r < 16777216) { this.r = this.r * 256; this.saca(); } return v; }
    plano(x, n) { for (let i = n - 1; i >= 0; i--) { const v = Math.floor(x / P2[i]) % 2; this.r = Math.floor(this.r / 2); if (!v) this.low += this.r; while (this.r < 16777216) { this.r = this.r * 256; this.saca(); } } return x; }
    saca() { if (this.low < 4278190080 || this.low > 4294967295) { const a = this.low > 4294967295 ? 1 : 0; let c = this.c; do { this.b.push((c + a) & 255); c = 255; } while (--this.k); this.c = Math.floor(this.low / 16777216) & 255; } this.k++; this.low = (this.low % 16777216) * 256; }
    /** Cierra con el valor más corto que cabe en el intervalo. */
    fin() { for (let k = 31; k >= 0; k--) { const x = Math.ceil(this.low / P2[k]) * P2[k]; if (x < this.low + this.r) { this.low = x; break; } } for (let i = 0; i < 5; i++) this.saca(); const b = this.b.slice(1); while (b.length && b[b.length - 1] === 0) b.pop(); return b; }
  }
  class Lee {
    constructor(b) { this.m = new Modelo(); this.b = b; this.i = 0; this.r = 4294967295; this.c = 0; for (let k = 0; k < 4; k++) this.c = this.c * 256 + this.sig(); }
    sig() { return this.i < this.b.length ? this.b[this.i++] : (this.i++, 0); }
    bit(i) { const q = (this.r >>> 16) * this.m.p[i]; let v; if (this.c < q) { this.r = q; v = 1; } else { this.c -= q; this.r -= q; v = 0; } this.m.aprende(i, v); while (this.r < 16777216) { this.r = this.r * 256; this.c = this.c * 256 + this.sig(); } return v; }
    plano(x, n) { let y = 0; for (let i = 0; i < n; i++) { this.r = Math.floor(this.r / 2); let v = 1; if (this.c >= this.r) { this.c -= this.r; v = 0; } y = y * 2 + v; while (this.r < 16777216) { this.r = this.r * 256; this.c = this.c * 256 + this.sig(); } } return y; }
  }
  const P2 = []; for (let i = 0, a = 1; i < 40; i++, a *= 2) P2.push(a);

  /* ---------- Bytes a letras: 8 bytes en 11 caracteres, sin signos que los chats puedan comerse ---------- */
  const LET = [0, 2, 3, 5, 6, 7, 9, 10, 11];
  const letras = b => { let s = ''; for (let i = 0; i < b.length; i += 8) { const q = b.slice(i, i + 8); let v = 0n, t = ''; for (const x of q) v = v * 256n + BigInt(x); for (let k = 0; k < LET[q.length]; k++) { t = AL[Number(v % 62n)] + t; v /= 62n; } s += t; } return s; };
  const bytes = s => { const b = []; for (let i = 0; i < s.length; i += 11) { const t = s.slice(i, i + 11), n = LET.indexOf(t.length); if (n < 0) return null; let v = 0n; for (const c of t) { const k = AL.indexOf(c); if (k < 0) return null; v = v * 62n + BigInt(k); } if (v >= 1n << BigInt(8 * n)) return null; const q = []; for (let k = 0; k < n; k++) { q.unshift(Number(v & 255n)); v >>= 8n; } b.push(...q); } return b; };

  /* ---------- Cinta: el estado de los mandos en cada paso (60 por segundo) ---------- */
  class Cinta {
    constructor() { this.n = 0; this.s0 = 0; this.a = new Int8Array(4096 * 7); }
    pon(q, ac) { if (this.n > NMAX) return; const i = this.n++ * 7; if (i >= this.a.length) { const b = new Int8Array(this.a.length * 2); b.set(this.a); this.a = b; } const a = this.a; a[i] = q.k; a[i + 1] = q.st; a[i + 2] = q.gas; a[i + 3] = q.fr; a[i + 4] = q.hb; a[i + 5] = q.man; a[i + 6] = ac; }
    /** Deja en q los mandos del paso n y devuelve la acción suelta. Acabada la cinta, manos fuera. */
    lee(n, q) { if (n >= this.n) { q.st = q.gas = q.fr = q.hb = 0; this.agotada = true; return 0; } const a = this.a, i = n * 7; q.k = a[i]; q.st = a[i + 1]; q.gas = a[i + 2]; q.fr = a[i + 3]; q.hb = a[i + 4]; q.man = a[i + 5]; return a[i + 6]; }
    /** Resumen de la conducción: dos carreras con la misma huella son la misma carrera. */
    get huella() { if (this.h == null) { let h = 2166136261; for (let i = 0; i < this.n * 7; i++) { h ^= this.a[i] & 255; h = Math.imul(h, 16777619); } this.h = h >>> 0; } return this.h; }
  }
  const cubo = d => (d < 3 ? d : d < 5 ? 3 : d < 8 ? 4 : d < 13 ? 5 : d < 21 ? 6 : d < 41 ? 7 : 8);
  /** Número con signo distinto de cero, en base al cambio anterior. g: grupo de probabilidades. */
  function delta(c, g, prev, x, leo) {
    const s = c.bit(g + (prev > 0 ? 2 : prev < 0 ? 1 : 0), x > 0 ? 1 : 0); let m = leo ? 0 : Math.abs(x) - 1, e = 0;
    if (leo) { while (e < 6 && c.bit(g + 3 + e)) e++; m = P2[e] - 1 + c.plano(0, e); return s ? m + 1 : -m - 1; }
    while (m + 1 >= P2[e + 1]) e++; for (let k = 0; k < e; k++) c.bit(g + 3 + k, 1); if (e < 6) c.bit(g + 3 + e, 0); c.plano(m + 1 - P2[e], e); return x;
  }
  /** Pasa la cinta por el compresor, para escribirla o para leerla (mismo camino en los dos sentidos). */
  function pasa(c, t, n, leo) {
    const q = { k: 0, st: 0, gas: 0, fr: 0, hb: 0, man: 0 }, w = {}; let ac = 0, since = 9, last = 0, u1 = 0, u2 = 0, ds = 0, dg = 0, df = 0;
    for (let i = 0; i < n; i++) {
      if (!leo) ac = t.lee(i, w); else { Object.assign(w, q); ac = 0; }
      const an = q.k > 0, x0 = an ? (i & 1 ? 22 + u1 : 18 + u1 * 2 + u2) : cubo(since) * 2 + (q.st ? 1 : 0);
      const otra = !leo && (w.k !== q.k || w.man !== q.man || ac > 0), cam = c.bit(x0, otra || w.st !== q.st || w.gas !== q.gas || w.fr !== q.fr || w.hb !== q.hb ? 1 : 0); since++; if (!(an && i & 1)) { u2 = u1; u1 = cam; } if (!cam) { if (leo) t.pon(q, 0); continue; }
      const A = an ? 1 : 0, O = c.bit(30 + A, otra ? 1 : 0);
      if (O) {
        if (c.bit(32, w.k !== q.k ? 1 : 0)) { const a = (q.k + 1) % 3, b = c.bit(33, w.k === a ? 1 : 0); if (leo) w.k = b ? a : (q.k + 2) % 3; } if (c.bit(34, w.man !== q.man ? 1 : 0) && leo) w.man = 1 - q.man;
        if (c.bit(35, ac > 0 ? 1 : 0)) { const a = c.bit(36, ac === 4 ? 1 : 0), b = a ? 0 : c.bit(37, ac === 1 ? 1 : 0); if (leo) ac = a ? 4 : b ? 1 : 2; }
      }
      const B = w.k, S = c.bit(40 + B * 2 + O, w.st !== q.st ? 1 : 0);
      if (S) { if (!B) { const p = q.st > 0 ? 2 : q.st < 0 ? 0 : 1, raro = c.bit(46, w.st === 0 || (Math.abs(w.st) === RR.QS && Math.sign(w.st) !== Math.sign(q.st)) ? 0 : 1); if (raro) { const y = c.plano(w.st + 64, 7); if (leo) w.st = y - 64; } else { const nx = p === 1 ? 1 : w.st === 0 ? 0 : 1, a = p === 1 ? c.bit(47 + (last > 0 ? 1 : 0), w.st > 0 ? 1 : 0) : c.bit(49 + (p >> 1), nx); if (leo) w.st = p === 1 ? (a ? RR.QS : -RR.QS) : a ? -Math.sign(q.st) * RR.QS || RR.QS : 0; } if (w.st) last = w.st; } else { const d = delta(c, 100 + (B - 1) * 10, ds, w.st - q.st, leo); if (leo) w.st = q.st + d; ds = d; } }
      const G = c.bit(52 + B * 2 + S, w.gas !== q.gas ? 1 : 0);
      if (G) { if (B < 2) { const e = c.bit(70, w.gas === (q.gas ? 0 : RR.QG) ? 1 : 0); if (e) w.gas = q.gas ? 0 : RR.QG; else { const y = c.plano(w.gas, 4); if (leo) w.gas = y; } } else { const d = delta(c, 120, dg, w.gas - q.gas, leo); if (leo) w.gas = q.gas + d; dg = d; } }
      const F = c.bit(58 + B * 4 + S + G * 2, w.fr !== q.fr ? 1 : 0);
      if (F) { if (B < 2) { const e = c.bit(71, w.fr === (q.fr ? 0 : RR.QG) ? 1 : 0); if (e) w.fr = q.fr ? 0 : RR.QG; else { const y = c.plano(w.fr, 4); if (leo) w.fr = y; } } else { const d = delta(c, 130, df, w.fr - q.fr, leo); if (leo) w.fr = q.fr + d; df = d; } }
      if (O || S || G || F) { if (c.bit(72 + (q.hb ? 1 : 0), w.hb !== q.hb ? 1 : 0) && leo) w.hb = 1 - q.hb; } else if (leo) w.hb = 1 - q.hb;
      Object.assign(q, w); since = 0; if (leo) t.pon(q, ac);
    }
  }

  /* ---------- Empaquetar y abrir ---------- */
  /* Ficha que acompaña a la cinta: [campo, bits] */
  const FICHA = [['pintura', 4], ['dorsal', 7], ['fps', 6], ['reloj', 14], ['pausas', 4], ['parado', 10], ['falsas', 6], ['intento', 10], ['tactil', 1]];
  const Ruta = RR.Ruta = { Cinta };
  /** Cinta y ficha en letras. Vacío si la carrera es demasiado larga para grabarla. */
  Ruta.guarda = (cinta, f) => {
    if (!cinta || !cinta.n || cinta.n > NMAX) return ''; const c = new Escribe(); c.plano(VER, 3); c.plano(cinta.n, 14); c.plano(cinta.s0 + 32, 6);
    for (const [k, n] of FICHA) c.plano(clamp(Math.round(+f[k] || 0), 0, P2[n] - 1), n); pasa(c, cinta, cinta.n, false); return letras(c.fin());
  };
  Ruta.abre = s => {
    try {
      const b = bytes(s); if (!b || b.length < 8) return null; const c = new Lee(b); const v = c.plano(0, 3); if (v < 1 || v > VER) return null; const n = c.plano(0, 14), t = new Cinta(), f = { v };      // v: con qué reglas se corrió
      t.s0 = c.plano(0, 6) - 32;
      for (const [k, m] of FICHA) f[k] = c.plano(0, m); pasa(c, t, n, true); if (t.n !== n || c.i > b.length + 6) return null; f.reloj /= 10; f.cinta = t; return f;
    } catch (e) { return null; }
  };
  /** Sello que une el recorrido con su código corto: cinco letras. */
  Ruta.sello = (corto, s) => { let v = (U.hash('ruta ' + corto + s + RR.EVENTO.id) ^ (U.hash(s + corto) >>> 5)) >>> 0, t = ''; for (let i = 0; i < 5; i++) { t = AL[v % 62] + t; v = Math.floor(v / 62); } return t; };

  /* ---------- Repetir una carrera sin dibujarla ---------- */
  /** El tramo tal cual, pero con sus propias vallas y pacas: así no estorba a la carrera que se ve. */
  const aparte = T => { const L = Object.create(T); L.cols = T.cols.map(q => ({ ...q })); return L; };
  /** Carrera del evento, o de un reto, conducida por la grabación de una marca. */
  Ruta.carrera = (T, o, espera) => new RR.Race({ track: T, mode: 'evento', car: o.car, spec: o.dia ? RR.specReto(o.dia, o.car) : RR.specEvento(o.car, o.ruta.v), up: {}, paint: o.ruta.pintura % RR.PAINTS.length, name: o.name, opt: RR.OPT_EVENTO, cinta: o.ruta.cinta, espera, atajos: o.dia && RR.RETO[o.dia].atajos ? T.atajos || (T.atajos = RR.buildAtajos(T)) : null });
  class Repaso {
    constructor(T, o) { this.o = o; this.race = Ruta.carrera(aparte(T), o, 0); this.f = { fuera: 0, golpes: 0, dif: 0, dn: 0 }; const v = this.race.player, car = this.car = Object.create(v); car.input = { steer: 0, thr: 0, brk: 0, hb: 0 }; this.ia = new RR.Driver(car, this.race.T, 1, { seed: 3, mistakes: 0 }); this.ia.lane = 0; }
    /** Avanza hasta ms milisegundos. Devuelve true al terminar. */
    avanza(ms) {
      const r = this.race, v = r.player, h = RR.DT * 4, c = r.cinta, F = this.f, fin = Date.now() + ms; let k = 0;
      while (!this.fin) {
        r.tick(h); for (const e of v.ev) if (e.t === 'choque' && e.v > 3) F.golpes++; v.ev.length = 0; r.ev.length = 0; if (v.grounded && !v.w[0].road && !v.w[1].road) F.fuera += h;
        if (r.state === 'carrera' && r.n % 3 === 0 && v.vf > 8 && !r.at) { this.ia.update(h * 3, null); F.dif += Math.abs(this.ia.raw - v.input.steer); F.dn++; }
        if (r.state === 'meta' || c.agotada) this.fin = true; if ((++k & 63) === 0 && Date.now() > fin) break;
      }
      if (this.fin && !this.res) { const m = r.me; this.res = { acaba: r.state === 'meta', time: Math.round(m.time * 1000) / 1000, gates: r.gateT || [], res: Math.round(r.pen / RR.PENALTY), pasos: r.n, max: r.maxV * 3.6, fuera: F.fuera, golpes: F.golpes, ia: F.dn ? F.dif / F.dn : 1, sombra: r.ghostData(), splits: r.splits }; this.race = this.ia = this.car = null; }
      return !!this.fin;
    }
  }
  Ruta.Repaso = Repaso;
  /** Repite entera una marca y devuelve el resultado. */
  Ruta.simula = (T, o) => { const q = new Repaso(T, o); q.avanza(1e9); return q.res; };

  /* ---------- Señales de que quizá no conducía una persona ---------- */
  /** Rasgos de la mano: cuánto cambia, cuánto duran los toques y si lo hace a un ritmo fijo. */
  Ruta.rasgos = (c, fps) => {
    const a = c.a, n = c.n, ev = [], uso = [0, 0, 0]; let p = 0, run = 0, cortos = 0, toques = 0, man = 0;
    for (let i = 0; i < n; i++) { const k = a[i * 7], s = a[i * 7 + 1]; uso[k]++; man += a[i * 7 + 5]; if (k) { p = 0; run = 0; continue; } if (s !== p) { ev.push(i); if (p) { toques++; if (run <= 2) cortos++; } run = 0; p = s; } run++; }
    let ritmo = 0, cada = 0; if (ev.length > 24) for (let P = Math.max(4, 90 / (fps || 60)); P < 40; P += 0.25 * P * P / n) { let x = 0, y = 0; for (const e of ev) { const w = e / P * U.TAU; x += Math.cos(w); y += Math.sin(w); } const q = Math.hypot(x, y) / ev.length; if (q > ritmo) { ritmo = q; cada = P; } }
    return { uso, man: man > n / 2, cambios: uso[0] ? ev.length / (uso[0] / 60) : 0, toques, cortos: toques ? cortos / toques : 0, ritmo, cada };
  };
  const coma = (x, n) => x.toFixed(n).replace('.', ',');
  /** ¿Da la repetición exactamente el tiempo del código? El código corto guarda como mucho 15 vueltas a la pista. */
  Ruta.bien = (o, res) => res.acaba && res.time === o.time && Math.min(15, res.res) === o.res;
  /** Informe para la organización: {estado: 'ok' | 'mal' | 'sin' | 'rota', titulo, avisos: [...], datos: [[nombre, valor]...]}. */
  Ruta.informe = (o, res, copia) => {
    if (o.vieja) return { estado: 'sin', titulo: 'No cuenta: es de antes de que cambiaran los caminos', avisos: [], datos: [] };
    const av = [], D = [], f = o.con === 'si' ? o.ruta : null; let estado = o.con, titulo;
    if (copia) av.push(`Es la misma carrera que la de ${copia.name}: alguien ha copiado el código.`);
    if (!f) { if (o.con !== 'sin') estado = 'rota'; titulo = estado === 'sin' ? 'No cuenta: sin repetición' : 'No cuenta: el código ha llegado cortado o cambiado'; if (o.aviso) av.push('El tiempo parece ' + o.aviso + '.'); return { estado, titulo, avisos: av, datos: D }; }
    const bien = Ruta.bien(o, res); estado = bien ? 'ok' : 'mal'; titulo = bien ? 'Tiempo comprobado' : 'No cuenta: la repetición no da ese tiempo';
    if (!bien) av.push(res.acaba ? `Al repetir la carrera sale ${U.time(res.time)}. O el código está manipulado o ha fallado algo: que la repita.` : 'Al repetir la carrera, el coche no llega a la meta. O el código está manipulado o ha fallado algo: que la repita.');
    const c = f.cinta, R = Ruta.rasgos(c, f.fps), sim = c.n / 60, k = f.reloj ? f.reloj / sim : 1;
    if (f.falsas) av.push(`Un programa pulsó los mandos: ${f.falsas} pulsaciones no venían de una persona.`);
    if (res.ia < 0.07) av.push('Conduce casi igual que el piloto automático del juego.');
    if (R.cambios > 12) av.push(`Cambia de dirección ${coma(R.cambios, 0)} veces por segundo, más de lo que da una mano.`);
    if (R.toques > 40 && R.cortos > 0.25) av.push('Muchos toques duran menos de 4 centésimas, demasiado cortos para un dedo.');
    if (R.ritmo > 0.35) av.push(`Mueve el volante a un ritmo fijo, cada ${coma(R.cada / 60, 2)} s, como un programa.`);
    if (k > 1.08) av.push(`El juego iba a cámara lenta: ${coma(sim, 0)} s de carrera duraron ${coma(f.reloj, 0)} s reales. Así es más fácil.`); else if (f.reloj && k < 0.92) av.push(`La carrera duró ${coma(f.reloj, 0)} s reales y debería haber durado ${coma(sim, 0)}: iba acelerada.`);
    if (f.pausas > 2) av.push(`Paró el juego ${f.pausas} veces durante la carrera.`);
    if (o.aviso) av.push('El tiempo parece ' + o.aviso + '.');
    const m = R.uso.indexOf(Math.max(...R.uso)); D.push(['Mandos', (f.tactil && !m ? 'Botones táctiles' : ['Teclado', 'Táctil deslizando', 'Mando'][m]) + (R.man ? ', cambio manual' : '')]);
    D.push(['Tiempo real de juego', f.reloj ? coma(f.reloj, 1) + ' s' : 'sin dato'], ['Pausas', f.pausas ? `${f.pausas} (${f.parado} s)` : 'Ninguna'], ['Imágenes por segundo', f.fps >= 60 ? '60 o más' : String(f.fps)], ['Fuera de la pista', coma(res.fuera, 1) + ' s'], ['Golpes', String(res.golpes)], ['Velocidad máxima', Math.round(res.max) + ' km/h'], ['Vueltas a la pista', res.res ? `${res.res} (+${res.res * RR.PENALTY} s)` : 'Ninguna'], ['Intento número', String(f.intento)]);
    return { estado, titulo, avisos: av, datos: D };
  };

  /* ---------- Sombras de la clasificación ---------- */
  /** Prepara poco a poco las sombras y comprobaciones, a ratos libres, para no dar tirones. */
  class Sombras {
    /** al(marca, resultado) se llama cada vez que se termina de repetir una. */
    constructor(T, al) { this.T = T; this.al = al || (() => { }); this.m = new Map(); this.cola = []; this.act = null; this.ref = null; }
    /** Resultado de repetir una marca, o null si aún no está. */
    res(o) { return this.m.get(o.code) || null; }
    pide(L) { for (const o of L) if (o.con === 'si' && !o.vieja && !this.m.has(o.code) && !this.cola.includes(o) && !(this.act && this.act.o === o)) this.cola.push(o); }
    get libre() { return !this.act && !this.cola.length; }
    /** Trabaja ms milisegundos. Devuelve la marca que acaba de terminar, si la hay. */
    paso(ms) {
      if (!this.act) { const o = this.cola.shift(); if (!o) return null; if (!o.ruta) { const r = { acaba: false, time: 0, gates: [], res: 0, ia: 1, fuera: 0, golpes: 0, max: 0 }; this.m.set(o.code, r); this.al(o, r); return o; } this.act = new Repaso(this.T, o); }
      if (!this.act.avanza(ms)) return null; const q = this.act; this.act = null; this.m.set(q.o.code, q.res); this.al(q.o, q.res); return q.o;
    }
    /** Termina ya lo que falte de una marca. */
    ya(o) { let r; while (!(r = this.res(o))) { this.cola = this.cola.filter(q => q !== o); if (this.act && this.act.o !== o) { this.cola.unshift(this.act.o); this.act = null; } if (!this.act) this.cola.unshift(o); this.paso(1e9); } return r; }
    /** Sombra de una marca: la carrera de verdad o, si el código es antiguo, una aproximada con sus pasos por puerta. */
    sombra(o) {
      const r = this.res(o), real = r && r.acaba && r.time === o.time; return { ...(real ? r.sombra : this.aprox(o)), car: o.car, time: o.time, name: o.name, key: o.key, paint: o.con === 'si' && o.ruta ? o.ruta.pintura : U.hash(o.key) % RR.PAINTS.length, aprox: !real };
    }
    aprox(o) {
      if (!this.ref) { const L = aparte(this.T), r = new RR.Race({ track: L, mode: 'evento', car: 'grillo', spec: RR.specEvento('grillo'), up: {}, opt: RR.OPT_EVENTO }), D = new RR.Driver(r.player, L, 1, { seed: 3, mistakes: 0 }); D.lane = 0; for (let i = 0; i < 7200 && r.state !== 'meta'; i++) { D.update(1 / 60, null); if (i < 20) r.player.input.thr = 1; r.player.ev.length = r.ev.length = 0; r.tick(RR.DT * 4); } this.ref = { ...r.ghostData(), g: [0, ...r.gateT, r.me.time] }; }
      const G = this.ref.g, g = [0, ...o.gates, o.time], n = Math.ceil(o.time * 10) + 2, d = new Float32Array(n * 7), q = {}; let k = 1;
      for (let i = 0; i < n; i++) { const t = i / 10; while (k < g.length - 1 && t > g[k]) k++; const u = clamp((t - g[k - 1]) / Math.max(0.01, g[k] - g[k - 1]), 0, 1); RR.ghostAt(this.ref, G[k - 1] + (G[k] - G[k - 1]) * u, q); d.set([q.x, q.y, q.z, q.qx, q.qy, q.qz, q.qw], i * 7); }
      return { d, dt: 0.1 };
    }
  }
  RR.Sombras = Sombras;

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
