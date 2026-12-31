/* HISPANOS RALLY — datos del juego: evento, tramo, coches, mejoras y economía. */
(function (root) {
  'use strict';
  const RR = root.RR = root.RR || {};

  /* ---------- El evento ----------
     Para otra semana basta con cambiar id, fechas y premio. El id separa las marcas de cada evento. */
  RR.EVENTO = { id: 'hispanos1', name: 'Evento semanal', org: 'Hispanos', premio: '45 Robux', cifra: '45', moneda: 'Robux', desde: '2026-12-28T00:00:00+01:00', hasta: '2027-01-03T23:59:59+01:00',
    /* Del primero al último puesto con premio */
    premios: ['45 Robux y rol «Campeón del Rally»', '20 Robux y rol «Subcampeón»', '10 Robux y rol «Podio»', 'Elige el nombre de un coche o una valla del próximo evento', 'Rol «Piloto Hispanos» con color propio durante un mes'] };

  /* ---------- Retos del día ----------
     Cada uno dura un día, de 0:00 a 23:59 hora peninsular, y tiene su propia tabla. El número n viaja dentro del código
     de marca: no se reutiliza ni se cambian agarre, frenos o coche de un reto que ya tenga marcas, o dejarían de cuadrar.
     luz: ambiente (en world.js y clima.js) · agarre y frenos: respecto a lo normal · coche: obligatorio y sin igualar
     min: por debajo de este tiempo se avisa a la organización
     ed: edición del reto. Se sube si hay que cambiarle los caminos ya abierto: sus marcas y códigos de antes dejan de contar */
  RR.RETOS = [
    { n: 1, dia: '2026-12-31', fecha: '31 de diciembre', semana: 'jueves', name: 'Nochevieja', icono: 'luna', luz: 'nochevieja', musica: 'noche', agarre: 0.985, frenos: 1, atajos: 1, ed: 2, min: 40, lema: 'Niebla cerrada y siete desvíos: tú eliges por dónde', carga: 'Se hace de noche…',
      reglas: ['La carretera casi no se ve: busca los carteles y los faroles de colores', 'Siete desvíos: sales de la carretera, cruzas un sitio distinto y vuelves más adelante', 'Lobos, rocas, saltos, ruinas… y alguien esperándote en la meta'] },
    { n: 2, dia: '2027-01-01', fecha: '1 de enero', semana: 'viernes', name: 'Diluvio', icono: 'lluvia', luz: 'lluvia', musica: 'tierra', agarre: 0.78, frenos: 0.86, min: 53, lema: 'Llueve a cántaros y el coche patina', carga: 'Se pone a llover…',
      reglas: ['La pista mojada agarra un 22 % menos', 'Se tarda más en frenar: levanta antes', 'Todos los coches van igualados'] },
    { n: 3, dia: '2027-01-02', fecha: '2 de enero', semana: 'sábado', name: 'A ciegas', icono: 'niebla', luz: 'niebla', musica: 'tierra', agarre: 0.99, frenos: 1, min: 51, lema: 'Una niebla que no deja ver la curva', carga: 'Baja la niebla…',
      reglas: ['No se ve más allá de unos 60 metros', 'Fíate del copiloto y del mapa', 'Todos los coches van igualados'] },
    { n: 4, dia: '2027-01-03', fecha: '3 de enero', semana: 'domingo', name: 'La bestia', icono: 'llama', luz: 'ocaso', musica: 'tierra', agarre: 1, frenos: 1, coche: 'vendaval', min: 46.5, lema: 'Vendaval X sin limitar: 860 caballos', carga: 'Se despierta la bestia…',
      reglas: ['Todos corren con el Vendaval X, aunque no lo tengas', 'Va sin igualar: el doble de potencia que en el evento', 'Al atardecer, con el sol bajo'] }
  ];
  RR.RETO = {}; for (const r of RR.RETOS) { r.ini = Date.parse(r.dia + 'T' + (r.hora || '00:00') + ':00+01:00'); r.fin = Date.parse(r.dia + 'T23:59:59+01:00'); RR.RETO[r.n] = r; }

  /* ---------- Terreno común ---------- */
  RR.ENV_PHYS = { bosque: { off: 'hierba', ditch: 0.04, bank: 1.5, blend: 15 } };

  /* ---------- El tramo del evento ----------
     Todo está colocado a mano. plan: rectas {L} y curvas {R, a en grados, s: 1 izquierda, -1 derecha}.
     Las posiciones son una marca del plan ('salto') o marca más metros (['salto', 40]).
     lado: 1 izquierda, -1 derecha · d: metros desde el eje, positivo a la izquierda. */
  RR.TRAMO = {
    id: 'escudo', env: 'bosque', name: 'Sierra del Escudo', seed: 1492, width: 11, light: 'evento',
    desc: 'Bosque, laguna, barro, horquillas y un pueblo en fiestas. Dos kilómetros y ni un respiro.',
    plan: [
      { id: 'inicio', L: 112 }, { id: 'c1', R: 125, a: 36, s: 1 }, { L: 28 }, { id: 'c2', R: 68, a: 52, s: -1 }, { id: 'loma', R: 150, a: 22, s: 1 },
      { id: 'salto', L: 168 },
      { id: 'hayedo', R: 58, a: 48, s: -1 }, { R: 52, a: 58, s: 1 }, { R: 38, a: 62, s: -1 }, { id: 'claro', L: 40 },
      { id: 'laguna', R: 80, a: 100, s: 1 }, { id: 'orilla', L: 36 },
      { id: 'barrizal', L: 92 }, { id: 'lodo', R: 36, a: 70, s: -1 }, { L: 18 },
      { id: 'revueltas', L: 56 }, { id: 'h1', R: 14.5, a: 156, s: 1 }, { id: 'rampa', L: 70 }, { id: 'h2', R: 15, a: 150, s: -1 }, { id: 'subida', L: 44 },
      { id: 'pueblo', L: 60 }, { id: 'plaza', R: 18, a: 88, s: -1 }, { id: 'calle', L: 54 }, { id: 'fuente', R: 18, a: 84, s: 1 }, { id: 'afueras', L: 58 },
      { id: 'bajada', R: 112, a: 42, s: 1 }, { R: 84, a: 50, s: -1 }, { id: 'mirador', L: 34 }, { R: 118, a: 32, s: 1 }, { id: 'recta', L: 186 }
    ],
    /* Cotas en metros */
    alt: [['inicio', 0], [['inicio', 90], 0], ['c2', 5], ['loma', 9], ['salto', 9.5], [['salto', 168], 4], ['claro', -4], ['laguna', -7], [['laguna', 80], -8], ['orilla', -8], ['barrizal', -7.6], ['revueltas', -6], ['h1', -1], ['rampa', 0.6], ['h2', 6.6], ['subida', 8.6], ['pueblo', 12.6], ['plaza', 13.2], ['afueras', 13.6], ['bajada', 12.4], ['mirador', 7], ['recta', 3.4], ['fin', 1]],
    rasgos: [{ t: 'rasante', at: ['loma', 6], H: 1.25 }, { t: 'salto', at: ['salto', 64], H: 1.6 }, { t: 'vado', at: ['barrizal', 20] }, { t: 'baches', at: ['barrizal', 44], n: 4, H: 0.12 }, { t: 'salto', at: ['afueras', 26], H: 1.35, cae: 0.7 }, { t: 'salto', at: ['recta', 30], H: 1.35 }],
    anchos: [['barrizal', ['lodo', 20], 12.4], ['revueltas', 'subida', 10.4], [['pueblo', 10], ['bajada', -16], 9.4]],
    firme: [['inicio', 'tierra'], [['laguna', -14], 'grava'], [['barrizal', -6], 'barro'], ['revueltas', 'grava'], [['pueblo', 12], 'asfalto'], [['bajada', -8], 'tierra']],
    zonas: [{ id: 'bosque', at: 'inicio', name: 'Pinar de la Salida' }, { id: 'pradera', at: ['salto', -20], name: 'Salto del Escudo' }, { id: 'hayedo', at: 'hayedo', name: 'El Hayedo' }, { id: 'ribera', at: ['claro', 20], name: 'La Laguna' }, { id: 'barro', at: ['barrizal', -10], name: 'El Barrizal' }, { id: 'monte', at: ['revueltas', -20], name: 'Las Revueltas' }, { id: 'pueblo', at: 'pueblo', name: 'Villa Hispana' }, { id: 'dorado', at: ['bajada', -10], name: 'Bajada a meta' }],
    lagos: [{ at: ['laguna', 80], d: 58, r: 45 }, { at: ['laguna', 84], d: 112, r: 58 }],
    /* Paredes de roca (h > 0) y laderas que caen (h < 0): off y w en metros desde el borde */
    taludes: [
      { a: 'inicio', b: 'loma', lado: 0, off: 24, w: 50, h: 11 }, { a: 'salto', b: 'hayedo', lado: -1, off: 14, w: 45, h: -7 }, { a: ['salto', 40], b: ['hayedo', 60], lado: 1, off: 18, w: 40, h: 9 }, { a: 'hayedo', b: 'claro', lado: 1, off: 8, w: 18, h: 9 },
      { a: ['revueltas', -10], b: ['rampa', 6], lado: -1, off: 4.6, w: 9, h: 24 }, { a: ['subida', -4], b: ['pueblo', 6], lado: -1, off: 4.6, w: 9, h: 15 },
      { a: 'bajada', b: ['recta', 20], lado: -1, off: 10, w: 48, h: -13 }, { a: ['bajada', 20], b: ['recta', 40], lado: 1, off: 16, w: 46, h: 12 }
    ],
    barreras: [
      [1, ['laguna', 16], ['orilla', 4], 'guarda', 1.5], [1, ['lodo', -6], ['lodo', 58], 'ruedas', 1.5], [-1, ['revueltas', 6], ['rampa', -2], 'roca', 4.7], [1, ['h2', -10], ['subida', 4], 'guarda'], [-1, ['subida', 8], ['pueblo', 2], 'roca', 4.7],
      [-1, ['pueblo', 14], ['plaza', -12], 'muro'], [1, ['plaza', -8], ['plaza', 36], 'paca', 1.2], [1, ['calle', 8], ['fuente', -10], 'muro'], [-1, ['fuente', -8], ['fuente', 34], 'paca', 1.2], [-1, ['bajada', 14], ['bajada', 84], 'guarda', 1.2]
    ],
    obstaculos: [{ k: 'tronco', at: ['orilla', 14], lado: -1 }, { k: 'rocas', at: ['subida', 24], lado: -1 }, { k: 'pacas', at: ['calle', 14], lado: 1 }, { k: 'pacas', at: ['calle', 36], lado: -1 }],
    charcos: [[['barrizal', 62], 0.5, 4.5, 1.7], [['barrizal', 74], -0.45, 4, 1.8], [['lodo', 22], 0.2, 4, 1.5], [['c2', 30], -0.5, 3, 1.3]],
    calles: [[['pueblo', 15], ['plaza', -4], 1, 7.2, 13.6], [['pueblo', 18], ['plaza', -8], -1, 7.6, 13.6], [['calle', 6], ['fuente', -2], 1, 7.6, 13.4], [['calle', 10], ['fuente', -8], -1, 7.2, 13.4], [['afueras', 2], ['afueras', 50], 1, 7.6, 14], [['afueras', 10], ['afueras', 46], -1, 7.6, 14]],
    casas: [[['plaza', 14], 21, 'torre'], [['pueblo', 26], 32, 'casona'], [['pueblo', 40], -31, 'casa'], [['calle', 24], -31, 'casona'], [['calle', 34], 32, 'casa'], [['afueras', 24], 33, 'casona'], [['laguna', 52], -27, 'cabana'], [['laguna', 76], -31, 'cabana'], [['c1', 56], 37, 'cabana']],
    /* p: abundancia en cada zona, en el orden de zonas */
    veg: [
      { t: 'pino', cell: 9.4, p: [0.82, 0.30, 0.36, 0.42, 0.50, 0.40, 0.08, 0.06], nk: 1.2, ns: 90, s: [0.85, 1.70], far: 215, col: 0.40, colH: 8, clear: 4.4 },
      { t: 'haya', cell: 12, p: [0.14, 0.12, 0.66, 0.14, 0.08, 0.03, 0.08, 0.05], s: [0.9, 1.4], far: 150, col: 0.36, colH: 6, clear: 5 },
      { t: 'abedul', cell: 13, p: [0, 0, 0, 0.46, 0.34, 0, 0, 0], s: [0.85, 1.4], far: 130, col: 0.26, colH: 6, clear: 5 },
      { t: 'olivo', cell: 14, p: [0, 0, 0, 0, 0, 0, 0.30, 0.46], s: [0.85, 1.5], far: 170, col: 0.38, colH: 3, clear: 5, maxSlope: 0.6 },
      { t: 'cipres', cell: 16, p: [0, 0, 0, 0, 0, 0, 0.34, 0.24], s: [0.75, 1.3], far: 180, col: 0.30, colH: 6, clear: 4.4, maxSlope: 0.7 },
      { t: 'pinoMed', cell: 22, p: [0, 0, 0, 0, 0, 0, 0.20, 0.30], s: [0.85, 1.3], far: 190, col: 0.36, colH: 6, clear: 6, maxSlope: 0.7 },
      { t: 'penasco', cell: 34, p: [0, 0.02, 0, 0.02, 0, 0.52, 0.02, 0.05], s: [0.8, 2.0], far: 150, col: 2.3, colH: 5, clear: 10, sink: 0.6, maxSlope: 2.4 },
      { t: 'roca', cell: 20, p: [0.24, 0.16, 0.22, 0.26, 0.12, 0.62, 0.08, 0.24], s: [0.5, 1.9], far: 95, col: 0.85, colH: 1, clear: 3.4, sink: 0.1, maxSlope: 1.6 },
      { t: 'tocon', cell: 32, p: [0.22, 0, 0.30, 0, 0.30, 0, 0, 0], s: [0.8, 1.3], far: 45, col: 0.34, colH: 0.7, clear: 2.8 },
      { t: 'arbusto', cell: 12, p: [0.24, 0.16, 0.26, 0.26, 0.18, 0.12, 0.16, 0.18], s: [0.7, 1.4], far: 60, clear: 2.4 },
      { t: 'hierba', cell: 4.6, p: [0.26, 0.28, 0.22, 0.22, 0.18, 0.10, 0.10, 0.28], s: [0.6, 1.35], far: 36, clear: 0.7, edge: 0.8 },
      { t: 'flor', cell: 5.4, p: [0.06, 0.40, 0.03, 0.12, 0, 0.03, 0.12, 0.34], nk: 1.6, ns: 22, s: [0.8, 1.4], far: 38, clear: 0.9 }
    ],
    publico: [
      [['inicio', 80], -1, 6], [['inicio', 95], 1, 6], [['c1', 80], -1, 5], [['salto', 70], 1, 9], [['salto', 76], -1, 9], [['salto', 92], 1, 6], [['claro', 14], 1, 6], [['laguna', 70], -1, 8], [['barrizal', 40], 1, 7], [['barrizal', 56], -1, 6], [['lodo', 28], 1, 7],
      [['h2', 22], 1, 8], [['pueblo', 34], 1, 5, 2.6], [['plaza', 17], 1, 8], [['calle', 27], -1, 5, 2.8], [['fuente', 17], -1, 8], [['afueras', 32], 1, 5, 2.8], [['mirador', 14], 1, 7], [['recta', 36], 1, 9], [['recta', 44], -1, 9], [['recta', 90], 1, 8], [['recta', 102], -1, 8], [['recta', 116], 1, 7], [['recta', 126], -1, 6]
    ],
    /* k: 0-5 patrocinadores inventados, 6 y 7 Hispanos */
    vallas: [
      [['inicio', 73], 1, 6], [['inicio', 75], -1, 0], [['c1', 50], -1, 7], [['c2', 20], 1, 3], [['salto', 26], 1, 1], [['salto', 116], -1, 6], [['claro', 30], -1, 2], [['laguna', 36], -1, 4], [['laguna', 118], -1, 7], [['barrizal', 6], 1, 5], [['lodo', 8], 1, 0], [['rampa', 36], -1, 6, 4.4],
      [['afueras', 52], -1, 3], [['bajada', 90], 1, 1], [['mirador', 26], -1, 7], [['recta', 10], 1, 4], [['recta', 66], 1, 2], [['recta', 78], -1, 6]
    ],
    /* c: 0 negra, 1 roja, 2 dorada */
    banderas: [[['inicio', 65], 1], [['inicio', 84], 2], [['salto', 54], 2], [['salto', 66], 1], [['recta', 22], 0], [['recta', 95], 2], [['recta', 105], 1]],
    bultos: [
      [['inicio', 26], 1, 'camion', 1, 9], [['inicio', 22], -1, 'carpa', 1, 8], [['inicio', 42], -1, 'carpa', 1, 8.4], [['c1', 24], 1, 'lena', 2], [['c2', 44], -1, 'lena', 1], [['salto', 140], 1, 'carpa', 1, 9], [['hayedo', 64], -1, 'lena', 2], [['barrizal', 66], -1, 'alpaca', 4], [['barrizal', 80], 1, 'alpaca', 3],
      [['bajada', 60], 1, 'alpaca', 3], [['mirador', -10], 1, 'alpaca', 4], [['recta', 58], -1, 'carpa', 1, 9], [['recta', 124], 1, 'camion', 1, 10], [['recta', 140], -1, 'carpa', 1, 9]
    ],
    guirnaldas: [['pueblo', 18], ['pueblo', 34], ['calle', 8], ['calle', 25], ['calle', 45], ['afueras', 8]],
    globos: [[['salto', 100], 96, 30, 1.9], [['laguna', 96], 118, 30, 1.7], [['mirador', 0], -120, 34, 2.1]],
    molinos: [[['bajada', 116], 50], [['mirador', 20], 58], [['recta', 6], 54]]
  };
  RR.STAGE = { [RR.TRAMO.id]: RR.TRAMO };

  /* ---------- Coches ---------- */
  RR.CLASSES = {
    compacto: { name: 'Compacto', desc: 'Ligeros y nobles, con tracción delantera' },
    clasico: { name: 'Clásico', desc: 'Propulsión trasera y mucho contravolante' },
    moderno: { name: 'Moderno', desc: 'Turbo, tracción total y precisión' },
    potencia: { name: 'Alta potencia', desc: 'Demasiado motor para tan poco peso' }
  };
  /* cv, masa (kg), vmax (km/h), drive, fs: reparto delantero, wf: peso delantero,
     gripL/gripT: agarre en tierra/asfalto, brk: frenada, stab: estabilidad 0-1, down: carga aerodinámica */
  RR.CARS = [
    { id: 'grillo', name: 'Grillo Kit', cls: 'compacto', cv: 190, mass: 860, vmax: 158, drive: 'FWD', fs: 1, wf: 0.61, gripL: 0.94, gripT: 0.94, brk: 0.9, stab: 0.8, down: 0.02,
      gears: 5, red: 7000, curve: 'atmo', snd: 'i4', price: 0,
      L: 3.70, W: 1.60, H: 1.38, wb: 2.40, track: 1.40, r: 0.295, ride: 0.17, model: 'hatch80',
      desc: 'Pequeño, honrado y casi imposible de cruzar sin querer. Con él empezó todo el mundo.' },
    { id: 'garduna', name: 'Garduña GTi', cls: 'compacto', cv: 245, mass: 960, vmax: 168, drive: 'FWD', fs: 1, wf: 0.60, gripL: 0.98, gripT: 1.0, brk: 0.96, stab: 0.78, down: 0.05,
      gears: 6, red: 8200, curve: 'atmo', snd: 'i4r', price: 2500,
      L: 3.98, W: 1.76, H: 1.36, wb: 2.50, track: 1.54, r: 0.310, ride: 0.16, model: 'hatch00',
      desc: 'Un kit car de aletas anchas. Motor atmosférico que vive por encima de las 6.000.' },
    { id: 'abrego', name: 'Ábrego 1800', cls: 'clasico', cv: 225, mass: 760, vmax: 166, drive: 'RWD', fs: 0, wf: 0.42, gripL: 0.97, gripT: 0.98, brk: 0.9, stab: 0.46, down: 0.0,
      gears: 5, red: 7400, curve: 'atmo', snd: 'i4c', price: 4000,
      L: 3.86, W: 1.56, H: 1.14, wb: 2.12, track: 1.34, r: 0.300, ride: 0.15, model: 'coupe60',
      desc: 'Berlineta de motor trasero. Gira con el pensamiento y castiga a quien duda.' },
    { id: 'montaraz', name: 'Montaraz RS', cls: 'clasico', cv: 320, mass: 1000, vmax: 174, drive: 'RWD', fs: 0, wf: 0.52, gripL: 1.0, gripT: 1.0, brk: 0.95, stab: 0.52, down: 0.03,
      gears: 5, red: 8600, curve: 'atmo', snd: 'i4c', price: 6500,
      L: 4.04, W: 1.68, H: 1.37, wb: 2.42, track: 1.46, r: 0.310, ride: 0.17, model: 'saloon70',
      desc: 'La berlina cuadrada que ganó medio campeonato de lado. Se conduce mirando por la ventanilla.' },
    { id: 'cierzo', name: 'Cierzo Turbo', cls: 'moderno', cv: 400, mass: 1180, vmax: 180, drive: 'AWD', fs: 0.42, wf: 0.56, gripL: 1.04, gripT: 1.04, brk: 1.0, stab: 0.74, down: 0.12,
      gears: 6, red: 7600, curve: 'turbo', snd: 'b4', price: 10000,
      L: 4.36, W: 1.77, H: 1.41, wb: 2.54, track: 1.51, r: 0.318, ride: 0.17, model: 'sedan90',
      desc: 'Bóxer turbo, cuatro ruedas motrices y un alerón que se ve desde el valle de al lado.' },
    { id: 'lince', name: 'Lince R5', cls: 'moderno', cv: 430, mass: 1150, vmax: 184, drive: 'AWD', fs: 0.48, wf: 0.54, gripL: 1.08, gripT: 1.09, brk: 1.06, stab: 0.82, down: 0.24,
      gears: 6, red: 7800, curve: 'turbo', snd: 'i4t', price: 15000,
      L: 4.12, W: 1.84, H: 1.35, wb: 2.57, track: 1.60, r: 0.322, ride: 0.18, model: 'wrc',
      desc: 'Puro cronómetro: suspensiones largas, vías anchas y un cambio que no perdona parpadeos.' },
    { id: 'galerna', name: 'Galerna B', cls: 'potencia', cv: 600, mass: 1010, vmax: 200, drive: 'AWD', fs: 0.36, wf: 0.47, gripL: 1.08, gripT: 1.09, brk: 1.06, stab: 0.5, down: 0.30,
      gears: 5, red: 8000, curve: 'grupoB', snd: 'i5t', price: 22000,
      L: 4.10, W: 1.90, H: 1.33, wb: 2.42, track: 1.60, r: 0.325, ride: 0.17, model: 'grupoB',
      desc: 'Cinco cilindros, una turbina enorme y ninguna paciencia. Prohibido por algo.' },
    { id: 'vendaval', name: 'Vendaval X', cls: 'potencia', cv: 860, mass: 960, vmax: 216, drive: 'AWD', fs: 0.44, wf: 0.48, gripL: 1.15, gripT: 1.19, brk: 1.16, stab: 0.72, down: 0.85,
      gears: 6, red: 8600, curve: 'grupoB', snd: 'v6t', price: 32000,
      L: 4.48, W: 2.02, H: 1.24, wb: 2.68, track: 1.70, r: 0.330, ride: 0.14, model: 'proto',
      desc: 'Prototipo de subidas al límite. Los alerones pesan menos de lo que empujan.' }
  ];
  RR.CAR = {}; RR.CARS.forEach(c => { RR.CAR[c.id] = c; });
  /** En el evento todos corren con la misma mecánica: cambia la carrocería y el sonido, no las prestaciones.
      Hasta el 30 de diciembre el cambio de marcha dependía de la clase; v = 1 lo conserva para repetir aquellas carreras. */
  RR.specEvento = (id, v) => ({ ...RR.CAR.lince, cambio: v === 1 ? 0 : 0.085, id: 'evento', name: RR.CAR[id].name, snd: RR.CAR[id].snd, cls: RR.CAR[id].cls });

  /** Mecánica de un reto: la del evento, o el coche obligatorio tal cual es, con el agarre y los frenos de ese día. */
  RR.specReto = (n, id) => { const r = RR.RETO[n], b = r.coche ? { ...RR.CAR[r.coche], cambio: 0.085 } : RR.specEvento(id); return { ...b, gripL: b.gripL * r.agarre, gripT: b.gripT * r.agarre, brk: b.brk * r.frenos }; };

  RR.PAINTS = [
    { name: 'Hispanos', a: '#17181c', b: '#e4b04a', c: '#c8202a' }, { name: 'Rojo tramo', a: '#d3262a', b: '#f4efe2', c: '#17181c' }, { name: 'Blanco y azul', a: '#f4efe2', b: '#1f57b8', c: '#d3262a' }, { name: 'Azul noche', a: '#1c49a8', b: '#ffc933', c: '#f4efe2' }, { name: 'Amarillo', a: '#f2bb1c', b: '#17181c', c: '#d3262a' },
    { name: 'Verde monte', a: '#12704a', b: '#f4efe2', c: '#e4b04a' }, { name: 'Naranja', a: '#ec5f1e', b: '#17181c', c: '#f4efe2' }, { name: 'Turquesa', a: '#18a3ab', b: '#f4efe2', c: '#ec5f1e' }, { name: 'Morado', a: '#5b3a9c', b: '#ffc933', c: '#f4efe2' }, { name: 'Dorado', a: '#d9a53c', b: '#17181c', c: '#f4efe2' }
  ];

  /* ---------- Mejoras ---------- */
  RR.UPGRADES = {
    motor: { name: 'Motor', max: 5, desc: 'Más potencia y mejor respuesta', levels: ['De serie', 'Admisión libre', 'Escape de competición', 'Árboles de levas', 'Turbina reforzada', 'Preparación total'] },
    neumaticos: { name: 'Neumáticos', max: 5, desc: 'Más agarre en todos los firmes', levels: ['De serie', 'Mixtos', 'Tierra blandos', 'Carcasa reforzada', 'Compuesto de carreras', 'Compuesto oficial'] },
    suspension: { name: 'Suspensión', max: 5, desc: 'Más estabilidad en baches y saltos', levels: ['De serie', 'Muelles firmes', 'Amortiguadores de gas', 'Largo recorrido', 'Regulable en tres vías', 'Geometría oficial'] },
    frenos: { name: 'Frenos', max: 5, desc: 'Frenadas más cortas y estables', levels: ['De serie', 'Pastillas duras', 'Discos ventilados', 'Pinzas de cuatro pistones', 'Discos rayados', 'Equipo oficial'] }
  };
  RR.UPG_KEYS = Object.keys(RR.UPGRADES);
  RR.upgradeCost = (car, lvl) => Math.round((260 + (car.price || 1500) * 0.05) * [1, 1.7, 2.7, 4, 6][lvl] / 50) * 50;

  /* ---------- Dificultad ---------- */
  RR.DIFFS = [
    { id: 'facil', name: 'Fácil', ai: 0.76, reward: 0.7, desc: 'Rivales tranquilos que no se escapan' },
    { id: 'normal', name: 'Normal', ai: 0.85, reward: 1.0, desc: 'Un reto equilibrado' },
    { id: 'dificil', name: 'Difícil', ai: 0.925, reward: 1.45, desc: 'Rivales rápidos que casi no fallan' },
    { id: 'leyenda', name: 'Leyenda', ai: 0.99, reward: 2.1, desc: 'Al límite en cada curva' }
  ];

  /* ---------- Rivales ---------- */
  RR.RIVALS = [
    { n: 'Aitana Ruscos', s: 1.00, a: 0.7 }, { n: 'Oier Zabalketa', s: 0.985, a: 0.5 }, { n: 'Joonas Metsälä', s: 1.012, a: 0.6 },
    { n: 'Carme Vallhonesta', s: 0.97, a: 0.4 }, { n: 'Rui Penha', s: 0.978, a: 0.8 }, { n: 'Marta Ferradal', s: 0.992, a: 0.6 },
    { n: 'Beñat Olabe', s: 0.962, a: 0.3 }, { n: 'Lucía Montesa', s: 0.972, a: 0.5 }, { n: 'Pietro Gallo', s: 0.988, a: 0.9 },
    { n: 'Ingrid Solheim', s: 1.006, a: 0.4 }, { n: 'Teo Carballeira', s: 0.955, a: 0.6 }
  ];

  /* ---------- Premios en créditos del juego ---------- */
  RR.reward = (diffIdx, pos, style) => ({ race: Math.round(900 * ([1.6, 1.15, 0.9, 0.62, 0.5, 0.42][pos - 1] || 0.4) * RR.DIFFS[diffIdx].reward / 10) * 10, style: Math.round(Math.min(500, (style || 0) * 0.10) / 10) * 10 });
  /* Tiempos de medalla del evento, en segundos */
  RR.MEDALLAS = [{ id: 3, name: 'Oro', time: 64 }, { id: 2, name: 'Plata', time: 70 }, { id: 1, name: 'Bronce', time: 80 }];

  if (typeof module !== 'undefined') module.exports = RR;
})(typeof window !== 'undefined' ? window : globalThis);
