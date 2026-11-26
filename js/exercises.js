/* =====================================================================
   Ejercicios CADe_SIMU – Lab de CME (V1): enunciados, corrección
   automática, soluciones de referencia y preguntas del profesor.
   ===================================================================== */
(function (G) {
  'use strict';
  const { Sim, defaultState, LOADS } = G.SimLib;

  /* ---------------- botones físicos del banco ---------------- */
  const BUTTONS = {
    'b1.start': { name: 'PARTIDA (verde) de la botonera 1', type: 'NA', jacks: ['b1.S3', 'b1.S4'], set: (s, v) => { s.b1.start = v; } },
    'b2.start': { name: 'PARTIDA (verde) de la botonera 2', type: 'NA', jacks: ['b2.S3', 'b2.S4'], set: (s, v) => { s.b2.start = v; } },
    'b1.stop': { name: 'DETENCIÓN (rojo) de la botonera 1', type: 'NC', jacks: ['b1.P1', 'b1.P2'], set: (s, v) => { s.b1.stop = v; } },
    'b2.stop': { name: 'DETENCIÓN (rojo) de la botonera 2', type: 'NC', jacks: ['b2.P1', 'b2.P2'], set: (s, v) => { s.b2.stop = v; } },
    'pe': { name: 'PARADA DE EMERGENCIA', type: 'NC', jacks: ['pe.I', 'pe.O'], set: (s, v) => { s.pe.on = v; } }
  };
  const LIGHTS = { lr: 'luz piloto ROJA', la: 'luz piloto ÁMBAR', lv: 'luz piloto VERDE' };

  /* ---------------- guion de prueba ---------------- */
  class Abort extends Error { }

  function makeCtx(wires, T, roles) {
    const st = defaultState();
    st.tm.T = T;
    const sim = new Sim(wires.map(w => ({ a: w.a, b: w.b })), st);
    const log = [], samples = [];
    let energized = false;
    const ctx = {
      sim, log, samples, passed: 0,
      get now() { return sim.time; },
      energize() { st.bench.on = true; st.q1.on = true; st.q2.on = true; energized = true; sim.settle(); },
      deenergize() { st.q1.on = false; st.q2.on = false; energized = false; sim.settle(); },
      wait(sec) { sim.run(sec); },
      waitUntil(t) { if (t > sim.time) sim.run(t - sim.time); },
      press(role) {
        const b = BUTTONS[roles[role]];
        const t0 = sim.time;
        b.set(st, true); sim.settle(); sim.run(0.3); b.set(st, false); sim.settle(); sim.run(0.2);
        return t0;
      },
      fault() { const t0 = sim.time; st.rt.trip = true; sim.settle(); return t0; },
      reset() { st.rt.trip = false; sim.settle(); },
      expect(m1, m2, text) {
        const on = sim.on;
        samples.push({ energized, m1: !!on.m1, m2: !!on.m2, lr: !!on.lr, la: !!on.la, lv: !!on.lv });
        const bad = (m1 !== null && !!on.m1 !== !!m1) || (m2 !== null && !!on.m2 !== !!m2);
        const fmt = (n, v) => n + (v ? ' encendido' : ' apagado');
        const want = [m1 === null ? null : fmt('M1', m1), m2 === null ? null : fmt('M2', m2)].filter(Boolean).join(', ');
        const got = fmt('M1', on.m1) + ', ' + fmt('M2', on.m2);
        log.push({ ok: !bad, text, detail: bad ? 'Se esperaba ' + want + ', pero quedó ' + got + ' (t = ' + sim.time.toFixed(1) + ' s).' : '' });
        if (bad) throw new Abort();
        ctx.passed++;
      }
    };
    return ctx;
  }

  /* ---------------- los 4 circuitos ---------------- */
  const EX = [
    {
      id: 'c1', n: 1, T: 10,
      title: 'Circuito 1: Motor 1 y 2 funcionan manualmente, al mismo tiempo (no paralelo). Motor 2 funciona durante un tiempo',
      short: 'M1 y M2 parten juntos; M2 funciona 10 s',
      reqs: ['A.- Debe cortar fase y neutro en ambos circuitos (Control y Potencia).', 'B.- Debe tener un botón de partida y uno de detención.', 'C.- Debe tener una luz piloto de energizado y otras de funcionamiento de cada motor.', 'D.- Tiempo de funcionamiento motor 2 (10 seg.)'],
      roles: { start: 'NA', stop: 'NC' },
      explain: 'Con un solo botón de PARTIDA se energiza K1, que se autorretiene con su contacto 13-14. En paralelo con la bobina de K1 va la bobina del temporizador TEM, así que el tiempo empieza a contar al partir. K2 se alimenta a través del contacto 17-18 del TEM, que está cerrado mientras corre el tiempo y se abre al cumplirlo: M2 funciona 10 s y se detiene, mientras M1 sigue hasta que se pulse DETENCIÓN. "No paralelo" significa que el motor 2 no se conecta en paralelo con el motor 1: cada uno tiene su propio contactor.',
      script(c, T) {
        c.energize(); c.wait(1); c.expect(0, 0, 'Al energizar, los dos motores están detenidos');
        const t0 = c.press('start'); c.expect(1, 1, 'Al pulsar PARTIDA funcionan M1 y M2 al mismo tiempo');
        c.waitUntil(t0 + T - 0.6); c.expect(1, 1, 'M2 sigue funcionando antes de cumplir los ' + T + ' s');
        c.waitUntil(t0 + T + 0.7); c.expect(1, 0, 'Al cumplir ' + T + ' s se detiene M2 y M1 sigue funcionando');
        c.wait(3); c.expect(1, 0, 'M2 no vuelve a partir solo');
        c.press('stop'); c.expect(0, 0, 'DETENCIÓN apaga todo');
        c.press('start'); c.expect(1, 1, 'Se puede volver a partir');
        c.wait(2); c.press('stop'); c.expect(0, 0, 'DETENCIÓN también detiene M2 mientras está funcionando');
        c.wait(T + 2); c.expect(0, 0, 'Después de detener, nada vuelve a partir solo');
        c.deenergize(); c.expect(0, 0, 'Al bajar los automáticos se apaga todo');
      },
      steps: [
        { t: 'Partida de K1 con autorretención', d: 'Después del STOP va el START (NA) de la botonera 1 hacia A1 de K1. El contacto 13-14 de K1 va en paralelo con el START: cuando K1 se energiza, ese contacto lo mantiene encendido aunque sueltes el botón.', w: [['b1.P2', 'b1.S3'], ['b1.S4', 'k1.A1'], ['b1.P2', 'k1.13'], ['k1.14', 'k1.A1']] },
        { t: 'Bobina del temporizador en paralelo con K1', d: 'El TEM se energiza junto con K1, así que empieza a contar los 10 s en el mismo momento en que parten los motores.', w: [['k1.A1', 'tm.A1']] },
        { t: 'K2 a través del contacto 17-18', d: 'El 17-18 está cerrado mientras corre el tiempo: K2 (motor 2) funciona junto con K1. A los 10 s el 17-18 se abre y M2 se detiene, mientras M1 sigue.', w: [['k1.A1', 'tm.17'], ['tm.18', 'k2.A1']] }
      ],
      ladder: [
        [{ k: 'PBNC', l: 'S0' }, { par: [[{ k: 'PBNO', l: 'S1' }], [{ k: 'NO', l: 'K1', s: '13-14' }]] }, { k: 'COIL', l: 'K1' }],
        [{ k: 'WIRE', l: 'desde K1 A1' }, { k: 'COIL', l: 'TEM', s: 'A1-A2' }],
        [{ k: 'WIRE', l: 'desde K1 A1' }, { k: 'TNC', l: 'TEM', s: '17-18' }, { k: 'COIL', l: 'K2' }],
        [{ k: 'WIRE', l: 'fase mando' }, { k: 'LAMP', l: 'H0', s: 'energizado' }],
        [{ k: 'WIRE', l: 'en paralelo con K1' }, { k: 'LAMP', l: 'H1', s: 'M1' }],
        [{ k: 'WIRE', l: 'en paralelo con K2' }, { k: 'LAMP', l: 'H2', s: 'M2' }]
      ],
      qs: [
        ['¿Por qué M1 sigue funcionando al soltar el botón de partida?', 'Por la autorretención (enclavamiento): el contacto auxiliar 13-14 de K1 está en paralelo con el pulsador de partida. Cuando K1 se energiza, ese contacto se cierra y mantiene alimentada la bobina aunque se suelte el botón.'],
        ['¿Qué contacto del temporizador usaste para M2 y por qué?', 'El 17-18. En este temporizador estrella-triángulo, 17-18 se cierra al energizar la bobina y se abre cuando se cumple el tiempo. Así K2 funciona solo durante el tiempo ajustado (10 s).'],
        ['¿Qué pasa si pulsas DETENCIÓN mientras M2 está funcionando?', 'Se abre el pulsador NC, se cae K1, se pierde la autorretención y se desenergiza el TEM; como K2 depende del TEM y de K1, también se detiene. Todo vuelve al reposo y el temporizador se reinicia.'],
        ['¿Qué significa "no paralelo" en este circuito?', 'Que el motor 2 no puede ir en paralelo con el motor 1 en el mismo contactor, porque entonces no se podría detener por separado. Cada motor tiene su propio contactor (K1 y K2).']
      ]
    },
    {
      id: 'c2', n: 2, T: 15,
      title: 'Circuito 2: Motor 1 funciona al energizar y motor 2 funciona manualmente durante un tiempo',
      short: 'M1 parte al energizar; M2 con botón, 15 s',
      reqs: ['A.- Debe cortar fase y neutro en ambos circuitos (Control y Potencia).', 'B.- Debe tener un botón de partida y uno de detención.', 'C.- Debe tener una luz piloto de energizado y otras de funcionamiento de cada motor.', 'D.- Tiempo de funcionamiento de motor 2 (15 seg.)'],
      roles: { start: 'NA', stop: 'NC' },
      explain: 'K1 se conecta directo a la fase y al neutro de mando (después del automático bipolar), así que M1 funciona apenas se energiza el tablero. K2 se parte con el botón de PARTIDA y se autorretiene con su 13-14; la bobina del TEM va en paralelo con esa autorretención, y K2 pasa por el contacto 17-18 del TEM. Al cumplirse los 15 s se abre 17-18, cae K2, se pierde la autorretención y el TEM se reinicia solo, listo para otra partida.',
      script(c, T) {
        c.energize(); c.wait(1); c.expect(1, 0, 'Al energizar parte solo M1 (M2 detenido)');
        const t0 = c.press('start'); c.expect(1, 1, 'Al pulsar PARTIDA funciona M2');
        c.waitUntil(t0 + T - 0.6); c.expect(1, 1, 'M2 sigue funcionando antes de cumplir los ' + T + ' s');
        c.waitUntil(t0 + T + 0.7); c.expect(1, 0, 'Al cumplir ' + T + ' s se detiene M2 y M1 sigue');
        c.wait(3); c.expect(1, 0, 'M2 no vuelve a partir solo');
        c.press('start'); c.expect(1, 1, 'Se puede volver a partir M2');
        c.wait(2); c.press('stop'); c.expect(null, 0, 'DETENCIÓN detiene M2');
        c.wait(T + 1); c.expect(null, 0, 'M2 sigue detenido');
        c.deenergize(); c.expect(0, 0, 'Al bajar los automáticos se apaga todo');
      },
      steps: [
        { t: 'K1 directo a la fase de mando', d: 'La bobina de K1 va entre FC1-OUT y el neutro (su A2 ya está conectado). Por eso M1 funciona apenas se suben los automáticos.', w: [['q2.O1', 'k1.A1']] },
        { t: 'Partida de M2 con autorretención', d: 'Después del STOP va el START (NA). El 13-14 de K2 queda en paralelo con el START para mantener el pedido de M2 al soltar el botón.', w: [['b1.P2', 'b1.S3'], ['b1.P2', 'k2.13'], ['k2.14', 'b1.S4']] },
        { t: 'Temporizador alimentado desde la autorretención', d: 'La bobina del TEM se conecta después del START / 13-14 de K2: empieza a contar cuando se pide M2.', w: [['b1.S4', 'tm.A1']] },
        { t: 'K2 a través del contacto 17-18', d: 'K2 recibe fase por el 17-18. A los 15 s se abre, cae K2, se abre su 13-14 y el TEM queda sin tensión: se reinicia solo, listo para otra partida.', w: [['b1.S4', 'tm.17'], ['tm.18', 'k2.A1']] }
      ],
      ladder: [
        [{ k: 'WIRE', l: 'fase mando' }, { k: 'COIL', l: 'K1' }],
        [{ k: 'PBNC', l: 'S0' }, { par: [[{ k: 'PBNO', l: 'S1' }], [{ k: 'NO', l: 'K2', s: '13-14' }]] }, { k: 'TNC', l: 'TEM', s: '17-18' }, { k: 'COIL', l: 'K2' }],
        [{ k: 'WIRE', l: 'después de S1 / K2' }, { k: 'COIL', l: 'TEM', s: 'A1-A2' }],
        [{ k: 'WIRE', l: 'fase mando' }, { k: 'LAMP', l: 'H0', s: 'energizado' }],
        [{ k: 'WIRE', l: 'en paralelo con K1' }, { k: 'LAMP', l: 'H1', s: 'M1' }],
        [{ k: 'WIRE', l: 'en paralelo con K2' }, { k: 'LAMP', l: 'H2', s: 'M2' }]
      ],
      qs: [
        ['¿Cómo lograste que M1 parta solo al energizar?', 'La bobina de K1 va directo entre la fase y el neutro de mando, después del automático bipolar. Al subir el automático, K1 se energiza de inmediato y M1 funciona.'],
        ['¿Por qué se reinicia el temporizador después de que M2 se detiene?', 'Porque la bobina del TEM está alimentada a través de la autorretención de K2. Cuando 17-18 se abre y cae K2, se abre 13-14 de K2 y el TEM queda sin tensión, así que vuelve a cero.'],
        ['¿Qué pasaría si la bobina del TEM fuera directo a la fase de mando?', 'Empezaría a contar al energizar y, pasados 15 s, el 17-18 quedaría abierto para siempre: M2 ya no podría partir.'],
        ['¿Qué tipo de temporización necesita M2: a la conexión o a la desconexión?', 'Necesita que el contacto esté cerrado durante un tiempo después de partir, lo que equivale a usar el contacto que se abre al cumplir el tiempo (17-18). En CADe_SIMU se hace con un temporizador a la conexión y su contacto NC (o el contacto estrella).']
      ]
    },
    {
      id: 'c3', n: 3, T: 20,
      title: 'Circuito 3: Motor 1 y 2 deben funcionar optativo manualmente, motor 2 funciona después de un tiempo',
      short: 'Una partida por motor; M2 parte 20 s después',
      reqs: ['A.- Debe cortar fase y neutro en ambos circuitos (Control y Potencia).', 'B.- Debe tener un botón de partida de cada motor y solo uno de detención.', 'C.- Debe tener una luz piloto de energizado y otras de funcionamiento de cada motor.', 'D.- Tiempo de funcionamiento de motor 2 (20 seg.)'],
      roles: { start1: 'NA', start2: 'NA', stop: 'NC' },
      explain: 'Cada motor se pide por separado (optativo). PARTIDA 1 energiza K1, que se autorretiene. PARTIDA 2 energiza K3, que se usa como relé auxiliar: se autorretiene con uno de sus contactos principales (R3-U3), porque en este tablero K3 no tiene un 13-14 disponible, y alimenta la bobina del TEM. K2 se alimenta por el contacto 17-28 del TEM, que se cierra cuando se cumple el tiempo: M2 parte 20 s después de pedirlo. Un solo botón de DETENCIÓN está antes de todas las ramas y apaga todo. Se usa K3 porque el TEM no tiene contacto propio para autorretenerse. Como K3 no mueve ningún motor, sus contactos principales quedan libres para usarlos en el mando.',
      script(c, T) {
        c.energize(); c.wait(1); c.expect(0, 0, 'Al energizar, los dos motores están detenidos');
        c.press('start1'); c.expect(1, 0, 'PARTIDA 1 enciende solo M1'); c.wait(3); c.expect(1, 0, 'M2 no parte solo');
        const t0 = c.press('start2'); c.expect(1, 0, 'Al pulsar PARTIDA 2, M2 todavía no parte');
        c.waitUntil(t0 + T - 0.6); c.expect(1, 0, 'M2 sigue esperando antes de los ' + T + ' s');
        c.waitUntil(t0 + T + 0.8); c.expect(1, 1, 'M2 parte al cumplir ' + T + ' s');
        c.wait(2); c.expect(1, 1, 'Los dos siguen funcionando');
        c.press('stop'); c.expect(0, 0, 'DETENCIÓN apaga los dos motores'); c.wait(T + 2); c.expect(0, 0, 'Nada vuelve a partir solo');
        const t1 = c.press('start2'); c.expect(0, 0, 'Se puede pedir solo M2 (optativo)');
        c.waitUntil(t1 + T + 0.8); c.expect(0, 1, 'M2 parte a los ' + T + ' s aunque M1 no esté funcionando');
        c.press('stop'); c.expect(0, 0, 'DETENCIÓN apaga M2');
        c.deenergize(); c.expect(0, 0, 'Al bajar los automáticos se apaga todo');
      },
      steps: [
        { t: 'Partida 1: K1 con autorretención', d: 'STOP → START de la botonera 1 → A1 de K1, con el 13-14 de K1 en paralelo con el START. Así M1 se pide por separado.', w: [['b1.P2', 'b1.S3'], ['b1.S4', 'k1.A1'], ['b1.P2', 'k1.13'], ['k1.14', 'k1.A1']] },
        { t: 'Partida 2: K3 como relé auxiliar', d: 'El START de la botonera 2 (también después del único STOP) energiza K3. K3 se autorretiene con su contacto principal R3-U3, porque en este tablero los bornes "K3 13-14" son en realidad el 97-98 del térmico.', w: [['b1.P2', 'b2.S3'], ['b2.S4', 'k3.A1'], ['b1.P2', 'k3.R'], ['k3.U', 'k3.A1'], ['k3.A2', 'tm.A2']] },
        { t: 'Temporizador en paralelo con K3', d: 'El TEM empieza a contar cuando se pide M2 y sigue energizado gracias a la autorretención de K3.', w: [['k3.A1', 'tm.A1']] },
        { t: 'K2 a través del contacto 17-28', d: 'El 17-28 está abierto y se cierra cuando se cumplen los 20 s: M2 parte después del tiempo.', w: [['k3.A1', 'tm.17'], ['tm.28', 'k2.A1']] }
      ],
      ladder: [
        [{ k: 'PBNC', l: 'S0' }, { par: [[{ k: 'PBNO', l: 'S1' }], [{ k: 'NO', l: 'K1', s: '13-14' }]] }, { k: 'COIL', l: 'K1' }],
        [{ k: 'WIRE', l: 'después de S0' }, { par: [[{ k: 'PBNO', l: 'S2' }], [{ k: 'NO', l: 'K3', s: 'R3-U3' }]] }, { k: 'COIL', l: 'K3' }],
        [{ k: 'WIRE', l: 'en paralelo con K3' }, { k: 'COIL', l: 'TEM', s: 'A1-A2' }],
        [{ k: 'WIRE', l: 'desde K3 A1' }, { k: 'TNO', l: 'TEM', s: '17-28' }, { k: 'COIL', l: 'K2' }],
        [{ k: 'WIRE', l: 'fase mando' }, { k: 'LAMP', l: 'H0', s: 'energizado' }],
        [{ k: 'WIRE', l: 'en paralelo con K1 / K2' }, { k: 'LAMP', l: 'H1 / H2', s: 'M1 / M2' }]
      ],
      qs: [
        ['¿Para qué usaste K3 si solo hay dos motores?', 'Como relé auxiliar: el temporizador no tiene contacto auxiliar propio para autorretenerse, así que K3 "recuerda" que se pidió M2 (se autorretiene con su contacto principal R3-U3, ya que los bornes "K3 13-14" del tablero en realidad son el 97-98 del térmico) y mantiene energizado el TEM mientras cuenta.'],
        ['¿Se puede usar un contacto principal en el circuito de mando?', 'Sí. Es un contacto NA igual que el 13-14, solo que está hecho para más corriente. Si el contactor no se usa para un motor, sus contactos principales quedan libres para el mando.'],
        ['¿Qué contacto del TEM usaste y cómo funciona?', 'El 17-28 (contacto "triángulo"). Está abierto al energizar la bobina y se cierra cuando se cumple el tiempo ajustado (más una pausa de unos 50-100 ms). Funciona como un temporizador a la conexión.'],
        ['¿Por qué basta con un solo botón de detención?', 'Porque está en serie al comienzo de todas las ramas de mando. Al abrirlo se cae toda la autorretención (K1 y K3) y con ellas el TEM y K2.'],
        ['¿Qué diferencia hay entre 17-18 y 17-28?', '17-18 se cierra al energizar y se abre al cumplir el tiempo (sirve para "funcionar durante un tiempo"). 17-28 se cierra después del tiempo (sirve para "funcionar después de un tiempo"). Nunca están cerrados los dos a la vez.']
      ]
    },
    {
      id: 'c4', n: 4, T: 25,
      title: 'Circuito 4: Motor 1 optativo y el motor 2 funciona al fallar el primero, durante un tiempo',
      short: 'M2 parte 25 s cuando falla M1 (relé térmico)',
      reqs: ['A.- Debe cortar fase y neutro en ambos circuitos (Control y Potencia).', 'B.- Debe tener un botón de partida de cada motor y solo uno de detención.', 'C.- Debe tener una luz piloto de energizado y otras de funcionamiento de cada motor.', 'D.- Tiempo de funcionamiento de motor 2 (25 seg.)'],
      roles: { start1: 'NA', stop: 'NC' },
      explain: 'La "falla" del motor 1 es el disparo del relé térmico (sobrecarga). K1 se parte con PARTIDA 1, se autorretiene y pasa por el contacto 95-96 (NC) del térmico: si el térmico dispara, se abre 95-96 y M1 se detiene. Al mismo tiempo se cierra 97-98 (NA). Ojo: en este tablero el 97-98 está en los bornes rotulados "K3 13-14". Ese contacto energiza K3 (relé auxiliar que se autorretiene con su contacto principal R3-U3) y el TEM. K2 se alimenta por 17-18 del TEM, así que M2 funciona 25 s y se detiene. PARTIDA 2 está en paralelo con 97-98 para poder pedir M2 a mano. DETENCIÓN apaga todo.',
      script(c, T) {
        c.energize(); c.wait(1); c.expect(0, 0, 'Al energizar, los dos motores están detenidos');
        c.press('start1'); c.expect(1, 0, 'PARTIDA 1 enciende M1'); c.wait(3); c.expect(1, 0, 'M2 sigue detenido mientras M1 funciona bien');
        const t0 = c.fault(); c.wait(0.5); c.expect(0, 1, 'Al fallar M1 (disparo del relé térmico) se detiene M1 y parte M2');
        c.waitUntil(t0 + T - 0.6); c.expect(0, 1, 'M2 sigue funcionando antes de los ' + T + ' s');
        c.waitUntil(t0 + T + 0.8); c.expect(0, 0, 'M2 funciona solo ' + T + ' s y se detiene');
        c.wait(3); c.expect(0, 0, 'M2 no vuelve a partir solo');
        c.reset(); c.wait(0.5); c.press('stop'); c.expect(0, 0, 'Después de reponer el térmico y pulsar DETENCIÓN todo queda en reposo');
        c.press('start1'); c.expect(1, 0, 'M1 vuelve a partir después de reponer el térmico');
        c.press('stop'); c.expect(0, 0, 'DETENCIÓN apaga M1');
        c.deenergize(); c.expect(0, 0, 'Al bajar los automáticos se apaga todo');
      },
      steps: [
        { t: 'Partida de M1 protegida por el térmico', d: 'STOP → START de la botonera 1 (con el 13-14 de K1 en paralelo) → contacto 95-96 del térmico → A1 de K1. Si el térmico dispara, 95-96 se abre y M1 se detiene.', w: [['b1.P2', 'b1.S3'], ['b1.S4', 'rt.95'], ['b1.P2', 'k1.13'], ['k1.14', 'rt.95'], ['rt.96', 'k1.A1']] },
        { t: 'Señal de falla: contacto 97-98', d: 'El 97-98 del térmico (bornes rotulados "K3 13-14" en el tablero) se cierra al disparar y energiza K3.', w: [['b1.P2', 'rt.97'], ['rt.98', 'k3.A1']] },
        { t: 'Partida 2 en paralelo con la falla', d: 'El START de la botonera 2 queda en paralelo con el 97-98 para poder pedir M2 a mano.', w: [['b1.P2', 'b2.S3'], ['b2.S4', 'k3.A1']] },
        { t: 'K3 se autorretiene', d: 'Con su contacto principal R3-U3, K3 "recuerda" la falla aunque se reponga el térmico, hasta que se pulse STOP.', w: [['b1.P2', 'k3.R'], ['k3.U', 'k3.A1'], ['k3.A2', 'tm.A2']] },
        { t: 'Temporizador y K2 por el 17-18', d: 'El TEM va en paralelo con K3 y K2 recibe fase por el 17-18: M2 funciona 25 s después de la falla y se detiene.', w: [['k3.A1', 'tm.A1'], ['k3.A1', 'tm.17'], ['tm.18', 'k2.A1']] }
      ],
      ladder: [
        [{ k: 'PBNC', l: 'S0' }, { par: [[{ k: 'PBNO', l: 'S1' }], [{ k: 'NO', l: 'K1', s: '13-14' }]] }, { k: 'NC', l: 'F1', s: '95-96' }, { k: 'COIL', l: 'K1' }],
        [{ k: 'WIRE', l: 'después de S0' }, { par: [[{ k: 'NO', l: 'F1', s: '97-98*' }], [{ k: 'PBNO', l: 'S2' }], [{ k: 'NO', l: 'K3', s: 'R3-U3' }]] }, { k: 'COIL', l: 'K3' }],
        [{ k: 'WIRE', l: 'en paralelo con K3' }, { k: 'COIL', l: 'TEM', s: 'A1-A2' }],
        [{ k: 'WIRE', l: 'desde K3 A1' }, { k: 'TNC', l: 'TEM', s: '17-18' }, { k: 'COIL', l: 'K2' }],
        [{ k: 'WIRE', l: 'fase mando' }, { k: 'LAMP', l: 'H0', s: 'energizado' }],
        [{ k: 'WIRE', l: 'en paralelo con K1 / K2' }, { k: 'LAMP', l: 'H1 / H2', s: 'M1 / M2' }]
      ],
      qs: [
        ['¿Cómo "sabe" el circuito que falló el motor 1?', 'Por el relé térmico. Si M1 se sobrecarga, el térmico dispara: abre 95-96 (que está en serie con la bobina de K1, por eso M1 se detiene) y cierra 97-98, que da la señal para que parta M2. En el tablero del lab el 97-98 está cableado en los bornes rotulados K3 13-14.'],
        ['¿Por qué el contacto 95-96 va en el circuito de mando y no en el de fuerza?', 'Porque los contactos del térmico son auxiliares y de poca corriente. El térmico no corta el motor directamente: abre el mando, se cae la bobina de K1 y es el contactor el que desconecta el motor.'],
        ['¿Para qué sirve K3 en este circuito?', 'Es un relé auxiliar que se autorretiene (con R3-U3) cuando llega la señal de falla (o PARTIDA 2). Así el TEM sigue energizado aunque se reponga el térmico, y M2 cumple su tiempo una sola vez hasta que se pulse DETENCIÓN.'],
        ['Después de la falla, ¿cómo se vuelve a partir M1?', 'Hay que reponer (rearmar) el relé térmico con su botón de reset para que se vuelva a cerrar 95-96, pulsar DETENCIÓN para reiniciar y luego PARTIDA 1.']
      ]
    }
  ];

  // pasos comunes a los 4 circuitos (antes y después de los propios de cada circuito)
  const BASE_BEFORE = [
    { t: 'Alimentación de la fuerza', d: 'La fase (F) y el neutro (N) de la mesa entran a dos polos del automático tripolar Q1 (L1 y L2). Así, al bajarlo se cortan la fase y el neutro de los motores (requisito A).', w: [['f.F', 'q1.L1'], ['f.N', 'q1.L2']] },
    { t: 'Alimentación del mando', d: 'F y N también entran al automático bipolar Q2: FC1 lleva la fase y FC2 el neutro del mando. Cada circuito queda con su propia protección.', w: [['f.F', 'q2.I1'], ['f.N', 'q2.I2']] },
    { t: 'Fuerza del motor 1', d: 'R y S del tripolar van a las entradas R1 y S1 de K1. Las salidas U1 y V1 van a la ampolleta del motor 1. Así K1 corta fase y neutro del motor.', w: [['q1.R', 'k1.R'], ['q1.S', 'k1.S'], ['k1.U', 'm1.a'], ['k1.V', 'm1.b']] },
    { t: 'Fuerza del motor 2', d: 'Se puentea R1 → R2 y S1 → S2 para alimentar K2. Sus salidas U2 y V2 van a la ampolleta del motor 2.', w: [['k1.R', 'k2.R'], ['k1.S', 'k2.S'], ['k2.U', 'm2.a'], ['k2.V', 'm2.b']] },
    { t: 'Neutro del mando', d: 'El A2 de cada bobina (K1, K2, TEM) y la salida (OUT) de las tres luces piloto se unen al neutro de mando FC2-OUT.', w: [['k1.A2', 'q2.O2'], ['k2.A2', 'k1.A2'], ['tm.A2', 'k2.A2'], ['lp.RO', 'q2.O2'], ['lp.AO', 'lp.RO'], ['lp.VO', 'lp.AO']] },
    { t: 'Luz piloto de energizado', d: 'La luz roja va entre la fase de mando (FC1-OUT) y el neutro: se enciende apenas se suben los automáticos.', w: [['q2.O1', 'lp.RI']] },
    { t: 'Botón de detención', d: 'La fase de mando pasa primero por el STOP (NC) de la botonera 1. Todo lo que se conecte después de él (borne 12) se apaga al apretarlo.', w: [['q2.O1', 'b1.P1']] }
  ];
  const BASE_AFTER = [
    { t: 'Luces piloto de funcionamiento', d: 'La luz verde va en paralelo con la bobina de K1 (indica M1) y la ámbar en paralelo con la de K2 (indica M2). Encienden exactamente cuando su contactor está energizado.', w: [['lp.VI', 'k1.A1'], ['lp.AI', 'k2.A1']] }
  ];
  // graba las acciones del guion de prueba (para la demostración en el banco)
  function demoActions(ex) {
    let t = 0; const acts = [];
    const c = {
      get now() { return t; },
      energize() { acts.push({ t, a: 'energize' }); },
      deenergize() { acts.push({ t, a: 'deenergize' }); },
      wait(sec) { t += sec; },
      waitUntil(x) { if (x > t) t = x; },
      press(role) { const t0 = t; acts.push({ t, a: 'press', role }); t += 0.5; return t0; },
      fault() { acts.push({ t, a: 'fault' }); return t; },
      reset() { acts.push({ t, a: 'reset' }); },
      expect(m1, m2, text) { acts.push({ t, a: 'expect', m1, m2, text }); }
    };
    ex.script(c, ex.T);
    return acts;
  }
  const DEMO_ROLES = { start: 'b1.start', start1: 'b1.start', start2: 'b2.start', stop: 'b1.stop' };

  function solutionSteps(ex) { return BASE_BEFORE.concat(ex.steps, BASE_AFTER); }
  function solutionPairs(ex) { return [].concat(...solutionSteps(ex).map(s => s.w)); }
  function solution(ex) { return solutionPairs(ex).map(p => ({ a: p[0], b: p[1] })); }

  /* ---------------- requisito A: corta fase y neutro ---------------- */
  const CONTROL_LOADS = ['k1', 'k2', 'k3', 'tm', 'lr', 'la', 'lv'];
  function checkA(wires) {
    const out = [];
    const isolated = (q1, q2, ids) => {
      const st = defaultState(); st.bench.on = true; st.q1.on = q1; st.q2.on = q2;
      const sim = new Sim(wires.map(w => ({ a: w.a, b: w.b })), st);
      const bad = [];
      ids.forEach(id => LOADS[id].slice(0, 2).forEach(j => { const p = sim.probe(j); if (p) bad.push({ id, j, p }); }));
      return { bad, sim };
    };
    const describe = bad => {
      const f = bad.filter(b => b.p === 'F').map(b => LOADS[b.id][2]), n = bad.filter(b => b.p === 'N').map(b => LOADS[b.id][2]);
      const u = a => [...new Set(a)].join(', ');
      return (f.length ? 'Sigue llegando FASE a: ' + u(f) + '. ' : '') + (n.length ? 'Sigue llegando NEUTRO a: ' + u(n) + '.' : '');
    };
    const used = new Set(); wires.forEach(w => { used.add(w.a); used.add(w.b); });
    const ctrlWired = used.has('q2.O1') && used.has('q2.O2'), powWired = ['q1.R', 'q1.S', 'q1.T'].filter(j => used.has(j)).length >= 2;
    const a1 = isolated(true, false, CONTROL_LOADS);
    out.push({ ok: !a1.bad.length && ctrlWired, text: 'Mando: al bajar el automático bipolar se cortan la fase Y el neutro de todo el mando', detail: a1.bad.length ? describe(a1.bad) + ' El mando (bobinas y luces) debe alimentarse solo desde FC1-OUT (fase) y FC2-OUT (neutro).' : !ctrlWired ? 'El mando todavía no está conectado a las salidas FC1-OUT y FC2-OUT del automático bipolar.' : '' });
    const a2 = isolated(false, true, ['m1', 'm2']);
    out.push({ ok: !a2.bad.length && powWired, text: 'Fuerza: al bajar el automático tripolar se cortan la fase Y el neutro de los motores', detail: a2.bad.length ? describe(a2.bad) + ' La fuerza debe alimentarse desde las salidas R y S del automático tripolar.' : !powWired ? 'La fuerza todavía no está conectada a dos salidas del automático tripolar (por ejemplo R y S).' : '' });
    return out;
  }

  /* ---------------- corrección completa ---------------- */
  function permutations(roles, wires) {
    const used = new Set(); wires.forEach(w => { used.add(w.a); used.add(w.b); });
    const cand = t => Object.keys(BUTTONS).filter(b => BUTTONS[b].type === t && BUTTONS[b].jacks.some(j => used.has(j)));
    const keys = Object.keys(roles), res = [];
    const rec = (i, acc, taken) => {
      if (i === keys.length) { res.push(Object.assign({}, acc)); return; }
      cand(roles[keys[i]]).forEach(b => { if (!taken.has(b)) { acc[keys[i]] = b; taken.add(b); rec(i + 1, acc, taken); taken.delete(b); } });
    };
    rec(0, {}, new Set());
    return { list: res, missing: keys.filter(k => !cand(roles[k]).length) };
  }

  function lightsCheck(samples) {
    const roles = { energizado: s => s.energized, M1: s => s.m1, M2: s => s.m2 };
    const fits = {};
    Object.keys(roles).forEach(r => { fits[r] = Object.keys(LIGHTS).filter(l => samples.every(s => s[l] === roles[r](s))); });
    // asignación sin repetir
    let best = null;
    const keys = Object.keys(roles);
    const rec = (i, acc, used) => {
      if (best) return;
      if (i === keys.length) { best = Object.assign({}, acc); return; }
      fits[keys[i]].forEach(l => { if (!used.has(l)) { acc[keys[i]] = l; used.add(l); rec(i + 1, acc, used); used.delete(l); } });
    };
    rec(0, {}, new Set());
    const items = keys.map(r => {
      let l = best ? best[r] : null;
      if (!best && fits[r].length) {
        // hay luces que sirven, pero no alcanzan para una distinta por función
        return { ok: false, text: (r === 'energizado' ? 'Luz piloto de ENERGIZADO' : 'Luz piloto de funcionamiento de ' + r), detail: 'Cada función necesita su propia luz piloto: energizado, M1 y M2 deben ser tres luces distintas.' };
      }
      const txt = r === 'energizado' ? 'Luz piloto de ENERGIZADO (encendida siempre que el mando tiene tensión)' : 'Luz piloto de funcionamiento de ' + r;
      return { ok: !!l, text: txt + (l ? ' → ' + LIGHTS[l] : ''), detail: l ? '' : 'Ninguna luz piloto sigue ese comportamiento en toda la prueba.' + (r !== 'energizado' ? ' Conéctala en paralelo con la bobina del contactor de ' + r + ' (o a través de un contacto suyo).' : ' Conéctala entre la fase y el neutro de mando, después del automático bipolar.') };
    });
    return items;
  }

  function check(exId, wires, T) {
    const ex = EX.find(e => e.id === exId);
    const result = { ex, groups: [], ok: false };
    const A = checkA(wires);
    result.groups.push({ title: 'A. Corta fase y neutro en mando y fuerza', items: A });

    const p = permutations(ex.roles, wires);
    let best = null;
    if (!p.missing.length) {
      p.list.forEach(roles => {
        const c = makeCtx(wires, T, roles);
        try { ex.script(c, ex.T); } catch (e) { if (!(e instanceof Abort)) throw e; }
        if (!best || c.passed > best.passed) best = Object.assign(c, { roles });
      });
    }
    const B = [];
    const roleName = { start: 'botón de PARTIDA', start1: 'botón de PARTIDA del motor 1', start2: 'botón de PARTIDA del motor 2', stop: 'botón de DETENCIÓN' };
    if (p.missing.length) {
      p.missing.forEach(r => B.push({ ok: false, text: 'Falta conectar el ' + roleName[r], detail: (ex.roles[r] === 'NA' ? 'Usa el pulsador verde (contacto normalmente abierto).' : 'Usa el pulsador rojo o la parada de emergencia (contacto normalmente cerrado).') }));
    } else if (!p.list.length) {
      B.push({ ok: false, text: 'Faltan botones', detail: 'Este circuito necesita un botón de partida distinto para cada motor.' });
    } else {
      Object.keys(best.roles).forEach(r => B.push({ ok: true, text: roleName[r] + ': ' + BUTTONS[best.roles[r]].name, detail: '' }));
    }
    result.groups.push({ title: 'B. Botones', items: B });
    if (best) {
      result.groups.push({ title: 'Funcionamiento (prueba automática)', items: best.log });
      result.groups.push({ title: 'C. Luces piloto', items: lightsCheck(best.samples) });
    }
    const failedStep = best && best.log.find(l => !l.ok);
    const timing = { ok: Math.abs(T - ex.T) < 0.5, text: 'D. Temporizador TEM ajustado en ' + ex.T + ' s', detail: Math.abs(T - ex.T) < 0.5 ? '' : 'Está en ' + T + ' s. Ajusta la perilla TIME Y del temporizador a ' + ex.T + ' s.' };
    result.groups.push({ title: 'D. Tiempo', items: [timing] });
    result.ok = result.groups.every(g => g.items.length && g.items.every(i => i.ok));
    result.failedStep = failedStep;
    return result;
  }

  const Exercises = { EX, BUTTONS, LIGHTS, solution, solutionSteps, solutionPairs, demoActions, DEMO_ROLES, check, checkA };
  G.Exercises = Exercises;
  if (typeof module !== 'undefined') module.exports = Exercises;
})(typeof window !== 'undefined' ? window : globalThis);
