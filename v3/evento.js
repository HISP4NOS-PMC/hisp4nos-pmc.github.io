/* HISPANOS RALLY — el evento: calendario, códigos de marca y clasificación.
   Quien juega no puede escribir en la clasificación: su marca viaja en un código que pega en el
   grupo, y la organización lo añade desde el panel. La clasificación se guarda en la base de datos
   de la página (la leen quienes entran con cuenta) y en RR.MARCAS (la ve todo el mundo). */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {}, U = RR.U, E = RR.EVENTO, T0 = Date.parse(E.desde), T1 = Date.parse(E.hasta), SAL = 'sierra del escudo ' + E.id;
  const AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', NK = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_', NG = 13;
  const Ev = RR.Ev = { desde: T0, hasta: T1 };

  /* ---------- Calendario ---------- */
  /** 'antes', 'abierto' o 'cerrado'. */
  Ev.estado = (t = Date.now()) => (t < T0 ? 'antes' : t > T1 ? 'cerrado' : 'abierto');
  /** Tiempo que falta para abrir o cerrar, en palabras. */
  Ev.falta = (t = Date.now()) => { const s = Math.max(0, Math.floor(((t < T0 ? T0 : T1) - t) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, q = s % 60, z = n => String(n).padStart(2, '0'); return d ? `${d} d ${h} h ${z(m)} min` : h ? `${h} h ${z(m)} min` : `${m} min ${z(q)} s`; };
  Ev.fecha = t => { const d = new Date(t), D = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; return `${D[d.getDay()]} ${d.getDate()} de ${M[d.getMonth()]}`; };

  /* ---------- Apodos ---------- */
  Ev.limpia = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_ ]/g, '').replace(/ +/g, ' ').trim().slice(0, 20);
  Ev.clave = n => Ev.limpia(n).toLowerCase().replace(/ /g, '_');

  /* ---------- Código de marca: tiempo, coche, pasos por puerta, fecha y apodo, con firma ---------- */
  const firma = s => { let a = U.hash(SAL + s), b = U.hash(s + SAL + 'x'); return ((a ^ (b >>> 3)) >>> 0) & 0x3fffffff; };
  Ev.codifica = q => {
    let v = 1n; const put = (x, n) => { v = (v << BigInt(n)) | BigInt(Math.max(0, Math.min(2 ** n - 1, Math.round(x)))); }, nick = Ev.limpia(q.name);
    put(1, 3); put(q.time * 1000, 19); put(RR.CARS.findIndex(c => c.id === q.car), 3); put(q.res || 0, 4); put((q.at - T0) / 60000 + 1440, 15);
    let p = 0; for (let i = 0; i < NG; i++) { const g = (q.gates || [])[i] || p; put((g - p) * 64, 11); p = g; }
    put(nick.length, 5); for (const c of nick) put(NK.indexOf(c), 6); put(firma(v.toString(36)), 30);
    let s = ''; while (v > 0n) { s = AL[Number(v % 62n)] + s; v /= 62n; } return 'HR' + s;
  };
  /** Lee un código. Devuelve {ok, name, time, car, gates, at, res, ruta} o {ok: false, why}.
      Tras el guion va el recorrido; si llega cortado o cambiado, la marca se lee igual pero queda como 'rota'. */
  Ev.descifra = code => {
    try {
      const [corto, larga] = code.split('-'), s = corto.replace(/^HR/, ''); let v = 0n; for (const c of s) { const i = AL.indexOf(c); if (i < 0) return { ok: false, why: 'código incompleto' }; v = v * 62n + BigInt(i); }
      const f = Number(v & 0x3fffffffn); v >>= 30n; if (firma(v.toString(36)) !== f) return { ok: false, why: 'código alterado o incompleto' };
      const bits = v.toString(2).slice(1); let k = 0; const get = n => { const x = parseInt(bits.substr(k, n), 2); k += n; return x; }; if (get(3) !== 1) return { ok: false, why: 'versión desconocida' };
      const o = { ok: true, con: larga ? 'rota' : 'sin', time: get(19) / 1000, car: (RR.CARS[get(3)] || RR.CARS[0]).id, res: get(4), at: (get(15) - 1440) * 60000 + T0, gates: [], code }; let p = 0; for (let i = 0; i < NG; i++) { p += get(11) / 64; o.gates.push(Math.round(p * 1000) / 1000); }
      const n = get(5); o.name = ''; for (let i = 0; i < n; i++) o.name += NK[get(6)]; o.key = Ev.clave(o.name); if (!o.key) return { ok: false, why: 'sin apodo' };
      if (o.gates.some((g, i) => i && g < o.gates[i - 1]) || o.gates[NG - 1] >= o.time) return { ok: false, why: 'tiempos imposibles' };
      o.aviso = o.time < RR.MEDALLAS[0].time * 0.84 ? 'más rápido de lo que parece posible: pide un vídeo' : o.at < T0 - 60000 || o.at > T1 + 60000 ? 'fuera de las fechas del evento' : '';
      if (larga && larga.length > 5 && RR.Ruta.sello(corto, larga.slice(5)) === larga.slice(0, 5)) { o.con = 'si'; let q; Object.defineProperty(o, 'ruta', { get: () => (q === undefined ? (q = RR.Ruta.abre(larga.slice(5))) : q) }); }
      return o;
    } catch (e) { return { ok: false, why: 'código ilegible' }; }
  };
  const COD = /HR[0-9A-Za-z]{30,90}(?:-[0-9A-Za-z]*)?/g;
  Ev.busca = txt => [...new Set(String(txt).match(COD) || [])];
  /** Código completo: el corto de siempre y, si la carrera está grabada, un guion y el recorrido. */
  Ev.codigo = (m, name) => { const c = Ev.codifica({ ...m, name }); return m.ruta ? c + '-' + RR.Ruta.sello(c, m.ruta) + m.ruta : c; };
  Ev.mensaje = (m, name) => `Hispanos Rally, ${RR.TRAMO.name}: ${U.time(m.time)} con el ${RR.CAR[m.car].name}. Piloto: ${Ev.limpia(name)}\n${Ev.codigo(m, name)}`;
  /** Lo que decía el texto del mensaje, si no coincide con lo que lleva dentro el código. */
  Ev.retocado = (txt, o) => { const s = String(txt), i = s.indexOf(o.code), m = i < 0 ? null : s.slice(Math.max(0, i - 220), i).match(/:\s*(\d+:\d\d,\d{3})\s+con el [^\n]*?Piloto:\s*([^\n]*?)\s*$/); return m && (m[1] !== U.time(o.time) || Ev.clave(m[2]) !== o.key) ? { time: m[1], name: m[2] } : null; };

  /* ---------- Clasificación ---------- */
  class Tabla {
    constructor() { this.m = new Map(); this.db = null; this.puede = false; this.subs = []; for (const c of RR.MARCAS || []) { const o = Ev.descifra(c); if (o.ok) this.pon(o, 1); } this.local(); }
    /** Una marca cuenta si trae su carrera grabada y, al repetirla, sale ese mismo tiempo. */
    vale(o) { return o.con === 'si' && !o.falla; }
    /** Guarda una marca por piloto: una que cuenta desbanca siempre a una que no; entre iguales, la más rápida. */
    pon(o, callado) {
      const q = this.m.get(o.key), v = this.vale(o), w = !!q && this.vale(q); if (q && (v === w ? q.time <= o.time : w)) return v === w ? (q.time === o.time ? 'igual' : 'peor') : 'nula';
      this.m.set(o.key, o); if (!callado) this.avisa(); return !q ? 'nueva' : v && !w ? 'vale' : 'mejora';
    }
    /** Al repetir la carrera no sale el tiempo del código: deja de contar. */
    anula(o) { o.falla = true; this.avisa(); }
    avisa() { this.L = null; for (const f of this.subs) f(); }
    get lista() { if (!this.L) this.L = [...this.m.values()].sort((a, b) => this.vale(b) - this.vale(a) || a.time - b.time || a.at - b.at); return this.L; }
    /** Las que cuentan para el premio, de la más rápida a la más lenta. En lista van detrás las que no. */
    get validas() { return this.lista.filter(o => this.vale(o)); }
    /** Otro piloto con la misma carrera: alguien ha copiado un código. */
    copia(o) { return this.lista.find(q => q.key !== o.key && q.time === o.time && q.gates.every((g, i) => g === o.gates[i])) || (o.ruta && this.lista.find(q => q.key !== o.key && q.ruta && q.ruta.cinta.huella === o.ruta.cinta.huella)) || null; }
    puesto(t, key) { let p = 1; for (const q of this.validas) if (q.key !== key && q.time < t) p++; return p; }
    /* La organización guarda también una copia en su navegador, por si entra sin cuenta */
    get lk() { return 'hispanos.marcas.' + E.id; }
    local() { try { for (const c of JSON.parse(localStorage.getItem(this.lk) || '[]')) { const o = Ev.descifra(c); if (o.ok) this.pon(o, 1); } } catch (e) { } }
    guarda() { try { localStorage.setItem(this.lk, JSON.stringify(this.lista.map(o => o.code))); } catch (e) { } }
    /** Conecta con la base de datos de la página: todos leen, solo la organización escribe. */
    async conecta(db, puede) {
      this.puede = puede; if (!db) return; this.db = db; const C = db.collection('evento/' + E.id + '/marcas');
      C.onSnapshot(s => { for (const c of s.docChanges()) { const d = c.doc.data(), o = d && typeof d.code === 'string' ? Ev.descifra(d.code) : null; if (!o || !o.ok || o.key !== c.doc.id) continue; if (c.type === 'removed') { const q = this.m.get(o.key); if (q && q.code === o.code) this.m.delete(o.key); } else { const q = this.m.get(o.key); if (!q || c.type === 'modified' || (this.vale(o) === this.vale(q) ? o.time <= q.time : this.vale(o))) this.m.set(o.key, o); } } this.enNube = true; this.avisa(); }, () => { this.enNube = false; });
    }
    /** Añade las marcas de un texto pegado. Devuelve un resumen por código. */
    async importa(txt) {
      const R = []; for (const c of Ev.busca(txt)) { const o = Ev.descifra(c); if (!o.ok) { R.push({ why: o.why, code: c }); continue; } const k = this.pon(o, 1); R.push({ o, k, texto: Ev.retocado(txt, o) }); if (['nueva', 'mejora', 'vale'].includes(k) && this.db && this.puede) try { await this.db.doc('evento/' + E.id + '/marcas/' + o.key).set({ code: o.code, t: o.time }); } catch (e) { this.fallo = 1; } }
      this.guarda(); this.avisa(); return R;
    }
    async quita(key) { this.m.delete(key); this.guarda(); this.avisa(); if (this.db && this.puede) try { await this.db.doc('evento/' + E.id + '/marcas/' + key).delete(); } catch (e) { this.fallo = 1; } }
    /** Contenido completo de js/marcas.js con la clasificación actual, para las copias sin base de datos. */
    archivo() { return `/* HISPANOS RALLY — marcas publicadas del evento */\n(function (root) { const RR = root.RR = root.RR || {}; RR.MARCAS = ${JSON.stringify(this.lista.map(o => o.code), null, 1)}; })(typeof window !== 'undefined' ? window : globalThis);\n`; }
    texto() { const L = this.validas.slice(0, 20), N = this.lista.filter(o => !this.vale(o)); return `Hispanos Rally, ${E.name.toLowerCase()} (premio: ${E.premio})\n` + (L.length ? L.map((o, i) => `${i + 1}. ${o.name}  ${U.time(o.time)}`).join('\n') : 'Todavía no hay marcas') + (N.length ? '\nSin repetición, no cuentan: ' + N.map(o => `${o.name} ${U.time(o.time)}`).join(', ') : '') + `\nCierre: ${Ev.fecha(T1)}, 23:59`; }
  }
  RR.Tabla = Tabla;
  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
