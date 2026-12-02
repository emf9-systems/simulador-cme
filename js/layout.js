/* =====================================================================
   Banco de trabajo: posición de cada equipo y de cada borne (jack)
   Coordenadas en el viewBox 0 0 1280 1100 del SVG.
   ===================================================================== */
(function (G) {
  'use strict';
  const COL = { red: '#e0322f', black: '#1d1d1f', blue: '#2f6fd6', yellow: '#e8c516', green: '#1fa34a' };

  const EQUIP = [
    { id: 'bench', name: 'Fuente de la mesa (220 V)', x: 20, y: 20, w: 280, h: 250, kind: 'wood', photo: 'fuente.jpg' },
    { id: 'q1', name: 'Q1 · Tripolar (fuerza)', x: 320, y: 20, w: 220, h: 250, kind: 'acrylic', photo: 'tripolar.jpg' },
    { id: 'q2', name: 'Q2 · Bipolar (mando)', x: 560, y: 20, w: 180, h: 250, kind: 'acrylic', photo: 'bipolar.jpg' },
    { id: 'm1', name: 'Motor 1 (ampolleta)', x: 760, y: 20, w: 230, h: 250, kind: 'box', photo: 'ampolleta.jpg' },
    { id: 'm2', name: 'Motor 2 (ampolleta)', x: 1010, y: 20, w: 250, h: 250, kind: 'box', photo: 'ampolleta.jpg' },
    { id: 'board', name: 'Tablero de contactores K1 · K2 · K3 · temporizador TEM · relé térmico', x: 20, y: 295, w: 1240, h: 480, kind: 'acrylic', photo: 'tablero.jpg' },
    { id: 'b1', name: 'Botonera 1', x: 20, y: 800, w: 230, h: 280, kind: 'box', photo: 'botonera.jpg' },
    { id: 'b2', name: 'Botonera 2', x: 270, y: 800, w: 230, h: 280, kind: 'box', photo: 'botonera.jpg' },
    { id: 'lp', name: 'Luces piloto', x: 520, y: 800, w: 430, h: 280, kind: 'box', photo: 'luces.jpg' },
    { id: 'pe', name: 'Parada de emergencia', x: 970, y: 800, w: 290, h: 280, kind: 'box', photo: 'emergencia.jpg' }
  ];

  const J = [];
  const add = (id, x, y, color, label, desc, short) => J.push({ id, x, y, color, label, desc, short: short || label });

  // Fuente
  add('f.F', 250, 95, COL.red, 'F', 'Fase de la mesa (220 V respecto al neutro). Llega solo con el selector en ON.', 'F (mesa)');
  add('f.N', 250, 150, COL.black, 'N', 'Neutro de la mesa.', 'N (mesa)');
  add('f.G', 250, 205, COL.green, 'Gnd', 'Tierra de protección. En estos circuitos no se usa.', 'Gnd (mesa)');
  // Q1 tripolar
  [['L1', 370, COL.blue], ['L2', 430, COL.black], ['L3', 490, COL.red]].forEach(([l, x, c]) => add('q1.' + l, x, 82, c, l, 'Entrada del automático tripolar (polo ' + l + ').', 'Q1 ' + l));
  [['R', 370, COL.blue, 'L1'], ['S', 430, COL.black, 'L2'], ['T', 490, COL.red, 'L3']].forEach(([l, x, c, i]) => add('q1.' + l, x, 235, c, l, 'Salida del automático tripolar (viene de ' + i + '). Con el automático arriba (ON) queda unida a ' + i + '.', 'Q1 ' + l));
  // Q2 bipolar
  add('q2.I1', 605, 82, COL.red, 'FC1-IN', 'Entrada del polo 1 del automático bipolar del mando.', 'FC1-IN');
  add('q2.I2', 695, 82, COL.green, 'FC2-IN', 'Entrada del polo 2 del automático bipolar del mando.', 'FC2-IN');
  add('q2.O1', 605, 235, COL.red, 'FC1-OUT', 'Salida del polo 1 (viene de FC1-IN).', 'FC1-OUT');
  add('q2.O2', 695, 235, COL.green, 'FC2-OUT', 'Salida del polo 2 (viene de FC2-IN).', 'FC2-OUT');
  // ampolletas
  add('m1.a', 840, 235, COL.black, '1', 'Borne de la ampolleta que reemplaza al motor 1.', 'M1 borne 1');
  add('m1.b', 910, 235, COL.black, '2', 'Borne de la ampolleta que reemplaza al motor 1.', 'M1 borne 2');
  add('m2.a', 1100, 235, COL.black, '1', 'Borne de la ampolleta que reemplaza al motor 2.', 'M2 borne 1');
  add('m2.b', 1170, 235, COL.black, '2', 'Borne de la ampolleta que reemplaza al motor 2.', 'M2 borne 2');

  // Tablero: bobinas (columna izquierda)
  add('k1.A2', 55, 360, COL.black, 'A2', 'Bobina de K1, borne A2.', 'K1 A2');
  add('k1.A1', 105, 360, COL.red, 'A1', 'Bobina de K1, borne A1. Entre A1 y A2 van los 220 V que energizan el contactor.', 'K1 A1');
  add('k2.A1', 55, 430, COL.red, 'A1', 'Bobina de K2, borne A1.', 'K2 A1');
  add('k2.A2', 55, 480, COL.black, 'A2', 'Bobina de K2, borne A2.', 'K2 A2');
  add('tm.A1', 55, 600, COL.red, 'A1', 'Bobina del temporizador TEM, borne A1. Al energizarla empieza a contar el tiempo.', 'TEM A1');
  add('tm.A2', 55, 650, COL.black, 'A2', 'Bobina del temporizador TEM, borne A2.', 'TEM A2');
  // contactos principales
  const PC = { k1: 420, k2: 640, k3: 860 };
  Object.keys(PC).forEach(k => {
    const x0 = PC[k], n = k[1];
    [['R', 0, COL.yellow], ['S', 50, COL.blue], ['T', 100, COL.green]].forEach(([l, dx, c]) =>
      add(k + '.' + l, x0 + dx, 360, c, l + n, 'Entrada del contacto principal ' + l + n + ' de ' + k.toUpperCase() + '. Se une con la salida ' + ({ R: 'U', S: 'V', T: 'W' })[l] + n + ' cuando la bobina está energizada.', l + n));
    [['U', 0, COL.yellow], ['V', 50, COL.blue], ['W', 100, COL.green]].forEach(([l, dx, c]) =>
      add(k + '.' + l, x0 + dx, 735, c, l + n, 'Salida del contacto principal de ' + k.toUpperCase() + ' (hacia la carga).', l + n));
  });
  // temporizador
  add('tm.17', 160, 735, COL.yellow, '17', 'Común de los contactos del temporizador TEM.', 'TEM 17');
  add('tm.18', 210, 735, COL.blue, '18', 'Contacto "estrella" (Y): 17-18 se CIERRA al energizar la bobina y se ABRE al cumplirse el tiempo.', 'TEM 18');
  add('tm.28', 260, 735, COL.green, '28', 'Contacto "triángulo" (Δ): 17-28 está ABIERTO y se CIERRA cuando se cumple el tiempo (más una pausa de 0,1 s).', 'TEM 28');
  // columna derecha
  add('k3.A1', 1110, 360, COL.red, 'A1', 'Bobina de K3, borne A1.', 'K3 A1');
  add('k3.A2', 1110, 410, COL.black, 'A2', 'Bobina de K3, borne A2.', 'K3 A2');
  // Junto a K3 hay 4 bornes: los 2 de arriba son el 97-98 del relé térmico y los 2 de abajo el 13-14 de K3.
  add('rt.97', 1060, 465, COL.black, '13', 'Par de arriba, rotulado "K3 13-14", pero cableado al contacto NA 97-98 del relé térmico: abierto normalmente, se CIERRA cuando el térmico dispara (falla del motor 1).', 'K3 13-14 de arriba (= térmico 97) 13');
  add('rt.98', 1120, 465, COL.black, '14', 'Par de arriba (= térmico 97-98), otro extremo.', 'K3 13-14 de arriba (= térmico 98) 14');
  const AUX = [['k3', 515, 'K3 13-14 (bobina K3)'], ['k2', 565, 'K2 13-14'], ['k1', 615, 'K1 13-14']];
  AUX.forEach(([k, y, l]) => {
    add(k + '.13', 1060, y, COL.black, '13', 'Contacto auxiliar NA (normalmente abierto) de ' + k.toUpperCase() + ': se cierra cuando la bobina está energizada. Sirve para la autorretención.', (k === 'k3' ? 'K3 13-14 de abajo (bobina K3) 13' : k.toUpperCase() + ' 13'));
    add(k + '.14', 1120, y, COL.black, '14', 'Contacto auxiliar NA de ' + k.toUpperCase() + ' (otro extremo).', k === 'k3' ? 'K3 13-14 de abajo (bobina K3) 14' : k.toUpperCase() + ' 14');
  });
  add('rt.95', 1060, 665, COL.black, '95', 'Relé térmico, contacto NC 95-96: cerrado normalmente, se ABRE cuando el térmico dispara (sobrecarga).', 'R.TERM 95');
  add('rt.96', 1120, 665, COL.black, '96', 'Relé térmico, contacto NC 95-96 (otro extremo).', 'R.TERM 96');

  // botoneras
  ['b1', 'b2'].forEach((b, i) => {
    const x0 = 20 + i * 250;
    add(b + '.S3', x0 + 150, 885, COL.green, '13', 'Pulsador verde START, contacto NA (13-14): se cierra solo mientras lo mantienes apretado.', 'Botonera ' + (i + 1) + ' START 13');
    add(b + '.S4', x0 + 200, 885, COL.green, '14', 'Pulsador verde START, contacto NA (otro extremo).', 'Botonera ' + (i + 1) + ' START 14');
    add(b + '.P1', x0 + 150, 1000, COL.red, '11', 'Pulsador rojo STOP, contacto NC (11-12): está cerrado y se abre mientras lo aprietas.', 'Botonera ' + (i + 1) + ' STOP 11');
    add(b + '.P2', x0 + 200, 1000, COL.red, '12', 'Pulsador rojo STOP, contacto NC (otro extremo).', 'Botonera ' + (i + 1) + ' STOP 12');
  });
  // luces piloto
  [['R', 600, COL.red, 'roja'], ['A', 735, COL.yellow, 'ámbar'], ['V', 870, COL.green, 'verde']].forEach(([l, x, c, n]) => {
    add('lp.' + l + 'O', x - 35, 1035, c, l + '-OUT', 'Luz piloto ' + n + ', borne de salida. La luz enciende con 220 V entre IN y OUT.', 'Luz ' + n + ' ' + l + '-OUT');
    add('lp.' + l + 'I', x + 35, 1035, c, l + '-IN', 'Luz piloto ' + n + ', borne de entrada.', 'Luz ' + n + ' ' + l + '-IN');
  });
  // emergencia
  add('pe.I', 1030, 1030, COL.blue, 'PE-IN', 'Parada de emergencia, contacto NC. Se abre al presionar la seta y queda enclavada hasta girarla (clic otra vez).', 'PE-IN');
  add('pe.O', 1200, 1030, COL.blue, 'PE-OUT', 'Parada de emergencia, contacto NC (otro extremo).', 'PE-OUT');

  const JMAP = {}; J.forEach(j => JMAP[j.id] = j);
  const Layout = { EQUIP, JACKS: J, JMAP, COL, VIEW: [0, 0, 1280, 1100] };
  G.Layout = Layout;
  if (typeof module !== 'undefined') module.exports = Layout;
})(typeof window !== 'undefined' ? window : globalThis);
