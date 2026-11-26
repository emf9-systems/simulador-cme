/* =====================================================================
   Estudio: diagramas escalera, explicación de componentes, preguntas
   probables y fichas de los equipos con sus fotos reales.
   ===================================================================== */
(function (G) {
  'use strict';
  const X = G.Exercises, L = G.Layout;

  /* ---------------- diagrama escalera (ladder) ---------------- */
  const EW = 92, EH = 64;
  function measure(it) {
    if (it.par) { const ms = it.par.map(b => mSeries(b)); return { w: Math.max(...ms.map(m => m.w)) + 30, h: ms.reduce((a, m) => a + m.h, 0) }; }
    if (it.k === 'WIRE') return { w: 140, h: EH };
    return { w: EW, h: EH };
  }
  function mSeries(list) { const ms = list.map(measure); return { w: ms.reduce((a, m) => a + m.w, 0), h: Math.max(...ms.map(m => m.h)) }; }

  function sym(it, x, y) {
    // (x,y) = punto izquierdo de la línea; el elemento ocupa EW
    const c = x + EW / 2, L1 = `<line x1="${x}" y1="${y}" x2="${c - 10}" y2="${y}"/><line x1="${c + 10}" y1="${y}" x2="${x + EW}" y2="${y}"/>`;
    const lab = `<text x="${c}" y="${y - 22}" class="ll">${it.l}</text>` + (it.s ? `<text x="${c}" y="${y + 30}" class="ls">${it.s}</text>` : '');
    const bars = `<line x1="${c - 10}" y1="${y - 13}" x2="${c - 10}" y2="${y + 13}"/><line x1="${c + 10}" y1="${y - 13}" x2="${c + 10}" y2="${y + 13}"/>`;
    const diag = `<line x1="${c - 14}" y1="${y + 14}" x2="${c + 14}" y2="${y - 14}"/>`;
    const push = `<line x1="${c}" y1="${y - 13}" x2="${c}" y2="${y - 18}" stroke-dasharray="2 2"/><line x1="${c - 7}" y1="${y - 18}" x2="${c + 7}" y2="${y - 18}"/>`;
    const tmr = `<path d="M${c - 8},${y - 15} q8,-8 16,0" fill="none"/>`;
    switch (it.k) {
      case 'NO': return L1 + bars + lab;
      case 'NC': return L1 + bars + diag + lab;
      case 'PBNO': return L1 + bars + push + lab;
      case 'PBNC': return L1 + bars + diag + push + lab;
      case 'TNO': return L1 + bars + tmr + lab;
      case 'TNC': return L1 + bars + diag + tmr + lab;
      case 'COIL': return `<line x1="${x}" y1="${y}" x2="${c - 16}" y2="${y}"/><line x1="${c + 16}" y1="${y}" x2="${x + EW}" y2="${y}"/><circle cx="${c}" cy="${y}" r="16" class="coil"/><text x="${c}" y="${y + 5}" class="lc">${it.l === 'TEM' ? 'T' : ''}</text>` + lab;
      case 'LAMP': return `<line x1="${x}" y1="${y}" x2="${c - 16}" y2="${y}"/><line x1="${c + 16}" y1="${y}" x2="${x + EW}" y2="${y}"/><circle cx="${c}" cy="${y}" r="16" class="lamp"/><line x1="${c - 11}" y1="${y - 11}" x2="${c + 11}" y2="${y + 11}"/><line x1="${c - 11}" y1="${y + 11}" x2="${c + 11}" y2="${y - 11}"/>` + lab;
    }
    return '';
  }
  function drawSeries(list, x, y) {
    let s = '';
    list.forEach(it => {
      const m = measure(it);
      if (it.par) {
        let yy = y, xe = x + m.w;
        const ys = [];
        it.par.forEach(b => {
          const mb = mSeries(b);
          s += `<line x1="${x}" y1="${yy}" x2="${x + 15}" y2="${yy}"/>`;
          s += drawSeries(b, x + 15, yy);
          s += `<line x1="${x + 15 + mb.w}" y1="${yy}" x2="${xe}" y2="${yy}"/>`;
          ys.push(yy); yy += mb.h;
        });
        s += `<line x1="${x}" y1="${ys[0]}" x2="${x}" y2="${ys[ys.length - 1]}"/><line x1="${xe}" y1="${ys[0]}" x2="${xe}" y2="${ys[ys.length - 1]}"/>`;
      } else if (it.k === 'WIRE') {
        s += `<line x1="${x}" y1="${y}" x2="${x + m.w}" y2="${y}" stroke-dasharray="5 4"/><text x="${x + m.w / 2}" y="${y - 10}" class="ls">${it.l}</text>`;
      } else s += sym(it, x, y);
      x += m.w;
    });
    return s;
  }
  function ladder(rungs) {
    const W = 760, left = 40, right = W - 40;
    let y = 62, body = '';
    rungs.forEach(r => {
      const last = r[r.length - 1];
      const head = r.slice(0, -1);
      const m = mSeries(head);
      const startsWire = r[0].k === 'WIRE';
      body += drawSeries(head, left + (startsWire ? 0 : 0), y);
      const xEnd = left + m.w, xc = right - EW - 20;
      body += `<line x1="${xEnd}" y1="${y}" x2="${xc}" y2="${y}"/>` + sym(last, xc, y) + `<line x1="${xc + EW}" y1="${y}" x2="${right}" y2="${y}"/>`;
      y += Math.max(m.h, EH) + 18;
    });
    const H = y;
    return `<svg class="ladder" viewBox="0 0 ${W} ${H}" role="img"><g class="lg">
      <line x1="${left}" y1="20" x2="${left}" y2="${H - 10}" class="rail"/><line x1="${right}" y1="20" x2="${right}" y2="${H - 10}" class="rail"/>
      <text x="6" y="14" class="ls l">Fase mando (FC1-OUT)</text><text x="${W - 6}" y="14" class="ls r">Neutro mando (FC2-OUT)</text>${body}</g></svg>`;
  }

  /* ---------------- tabla de conexiones ---------------- */
  function wiringTable(pairs, title) {
    const nm = id => L.JMAP[id] ? L.JMAP[id].short : id;
    return `<table class="wt"><thead><tr><th>#</th><th>Desde</th><th>Hasta</th></tr></thead><tbody>${pairs.map((p, i) => `<tr><td>${i + 1}</td><td>${nm(p[0])}</td><td>${nm(p[1])}</td></tr>`).join('')}</tbody></table>`;
  }

  function stepsHTML(steps) {
    const nm = id => L.JMAP[id] ? L.JMAP[id].short : id;
    return '<ol class="steps">' + steps.map(st => `<li><b>${st.t}.</b> ${st.d}<ul class="small">${st.w.map(p => '<li>' + nm(p[0]) + ' → ' + nm(p[1]) + '</li>').join('')}</ul></li>`).join('') + '</ol>';
  }

  /* ---------------- diagrama de tiempos del TEM ---------------- */
  function timerDiagram() {
    return `<svg class="diagram" viewBox="0 0 640 220">
      <g class="lg"><text x="10" y="40" class="ls l">Bobina A1-A2</text><text x="10" y="100" class="ls l">17-18 (Y)</text><text x="10" y="160" class="ls l">17-28 (Δ)</text>
      <path d="M120,50 H170 V25 H520 V50 H620" class="sig"/>
      <path d="M120,110 H170 V85 H400 V110 H620" class="sig y"/>
      <path d="M120,170 H412 V145 H520 V170 H620" class="sig d"/>
      <line x1="170" y1="190" x2="400" y2="190" class="dim"/><text x="285" y="208" class="ls">tiempo ajustado T</text>
      <line x1="400" y1="130" x2="412" y2="130" class="dim"/><text x="406" y="125" class="ls">0,1 s</text>
      <text x="170" y="16" class="ls">energiza</text><text x="520" y="16" class="ls">desenergiza</text></g></svg>`;
  }

  const GENERAL_QS = [
    ['¿Cuál es la diferencia entre el circuito de fuerza y el de mando?', 'El de fuerza (potencia) lleva la energía a los motores (aquí, las ampolletas) a través de los contactos principales de los contactores. El de mando es el que "decide": pulsadores, bobinas, contactos auxiliares, temporizador y luces piloto. Cada uno tiene su propia protección.'],
    ['¿Por qué se pide cortar fase y neutro?', 'Para que, al bajar el automático, el circuito quede totalmente sin tensión. Si solo se corta la fase y el neutro queda conectado, o si por error se invierten fase y neutro, puede quedar tensión en las bobinas o en el motor. Por eso se usan automáticos bipolares (mando) y de varios polos (fuerza).'],
    ['¿Qué es un contacto NA y un NC?', 'NA (normalmente abierto) está abierto en reposo y se cierra al accionarlo (pulsador de partida, 13-14 de un contactor). NC (normalmente cerrado) está cerrado en reposo y se abre al accionarlo (pulsador de parada, 95-96 del térmico).'],
    ['¿Por qué el botón de parada es NC y va en serie?', 'Porque al apretarlo debe interrumpir la corriente de las bobinas. Además, si se corta su cable, el circuito se detiene (falla segura).'],
    ['¿Qué es la autorretención?', 'Conectar un contacto auxiliar NA del propio contactor (13-14) en paralelo con el pulsador de partida. Así, al soltar el pulsador, la bobina sigue alimentada por su propio contacto hasta que se abra la parada.'],
    ['¿Para qué sirve el relé térmico?', 'Protege al motor de sobrecargas. Si la corriente es mayor a la ajustada durante cierto tiempo, se calienta su bimetálico y dispara: abre 95-96 (corta el mando del contactor) y cierra 97-98 (señal de falla).'],
    ['¿Qué tipo de temporizador tiene el tablero?', 'Un temporizador estrella-triángulo (Y-Δ). Tiene un común 17 y dos contactos: 17-18 (estrella) que se cierra al energizar y se abre al cumplirse el tiempo, y 17-28 (triángulo) que se cierra después del tiempo y de una pequeña pausa.'],
    ['¿Para qué se usa la luz piloto de energizado?', 'Indica que el circuito de mando tiene tensión (automáticos arriba). Se conecta entre la fase y el neutro de mando, después del automático bipolar.'],
    ['¿Por qué en el laboratorio se usan ampolletas en vez de motores?', 'Porque se ve claramente cuándo cada "motor" está funcionando, no consumen corriente de arranque y no hay piezas girando. La lógica de mando es exactamente la misma.'],
    ['¿Qué pasa si conectas la fase directamente al neutro?', 'Es un cortocircuito: circula una corriente muy grande y salta la protección (automático). En el simulador también salta el automático más cercano.']
  ];

  const EQUIP_INFO = [
    ['Fuente de la mesa', 'fuente.jpg', 'Tablero de madera con un selector Off/On, dos luces (Off verde, On roja), un contactor y los bornes F (fase), N (neutro) y Gnd (tierra). De aquí sale todo: hay que llevar F y N a los automáticos.'],
    ['Automático tripolar (L1-L2-L3 → R-S-T)', 'tripolar.jpg', 'Interruptor termomagnético de 3 polos (C6). Protege el circuito de fuerza. Para un motor monofásico se usan dos polos: uno para la fase y otro para el neutro, así se cortan ambos.'],
    ['Automático bipolar (FC1 / FC2)', 'bipolar.jpg', 'Interruptor termomagnético de 2 polos. Protege el circuito de mando: FC1 lleva la fase y FC2 el neutro de mando.'],
    ['Tablero de contactores', 'tablero.jpg', 'Tres contactores S-T10 (K1, K2, K3) con sus bobinas (A1-A2), contactos principales (R-S-T → U-V-W) y un auxiliar NA 13-14 cada uno; el temporizador TEM (Y-Δ, bornes 17-18-28) y el relé térmico bajo K1 (95-96).'],
    ['Bobinas y entradas de los contactores', 'tablero_bobinas.jpg', 'A la izquierda, los bornes de bobina K1 (A2-A1), K2 y TEM. Arriba, las entradas R1-S1-T1, R2-S2-T2 y R3-S3-T3 de los contactos principales.'],
    ['Contactos auxiliares', 'tablero_auxiliares.jpg', 'A la derecha del tablero: bobina de K3 (A1-A2) y los contactos K3 13-14, K2 13-14, K1 13-14 y R.TERM 95-96. Abajo, las salidas U-V-W. Ojo: los bornes rotulados K3 13-14 están cableados al 97-98 del relé térmico, así que K3 no tiene auxiliar disponible.'],
    ['Temporizador TEM', 'temporizador.jpg', 'Temporizador estrella-triángulo: perilla TIME Y para el tiempo y TIME Y→Δ para la pausa. Bornes A1-A2 (bobina) y 17 (común), 18 (Y), 28 (Δ).'],
    ['Botonera START / STOP', 'botonera.jpg', 'Pulsador verde START (NA) y rojo STOP (NC), cada uno con sus dos bornes.'],
    ['Luces piloto', 'luces.jpg', 'Tres luces: roja, ámbar y verde, cada una con bornes IN y OUT. Encienden con 220 V entre sus bornes.'],
    ['Ampolleta (reemplaza al motor)', 'ampolleta.jpg', 'Caja con una ampolleta y dos bornes. En el laboratorio cada motor se reemplaza por una de estas.'],
    ['Parada de emergencia', 'emergencia.jpg', 'Seta roja con contacto NC (PE-IN / PE-OUT). Al presionarla queda enclavada hasta girarla.'],
    ['La mesa completa', 'mesa.jpg', 'Vista general del puesto de trabajo.']
  ];

  function studyHTML() {
    const ex = X.EX.map((e, i) => `
      <article class="card" id="st${2 + i}">
        <h3>${e.title}</h3>
        <ul class="reqs">${e.reqs.map(r => '<li>' + r + '</li>').join('')}</ul>
        <h4>Cómo funciona la solución</h4><p>${e.explain}</p>
        <h4>Diagrama de mando (escalera)</h4>${ladder(e.ladder)}
        <p class="muted small">S0 = DETENCIÓN (NC), S1/S2 = PARTIDA (NA), H0/H1/H2 = luces piloto. El circuito de fuerza es igual en los 4 circuitos: Q1 (R y S) → contactos principales de K1 y K2 → ampolletas.</p>
        <details><summary>Ver el armado paso a paso en el banco (${X.solutionPairs(e).length} cables)</summary>
          ${stepsHTML(X.solutionSteps(e))}</details>
        <div class="row"><button class="btn" data-load="${e.id}">⚡ Armar esta solución en el banco</button><button class="btn ghost" data-practice="${e.id}">🧪 Practicar este circuito</button></div>
        <h4>Preguntas del profesor</h4>${qaList(e.qs)}
      </article>`).join('');
    return `
      <div class="page-in">
      <h2>📚 Estudio</h2>
      <nav class="toc">${['Cómo es el laboratorio', 'Componentes', ...X.EX.map(e => 'Circuito ' + e.n), 'Preguntas generales', 'En CADe_SIMU'].map((t, i) => `<a href="#st${i}">${t}</a>`).join('')}</nav>
      <article class="card" id="st0"><h3>Cómo es el laboratorio</h3>
        <p>Se diseñan en <b>CADe_SIMU</b> los circuitos de <b>mando</b> y de <b>fuerza</b> para dos motores monofásicos y después se arman con cables en la mesa. En la mesa los motores se reemplazan por <b>ampolletas</b>: si la ampolleta enciende, ese motor está funcionando.</p>
        <ol><li><b>Alimentación:</b> la fuente de la mesa (F y N) alimenta dos automáticos: el <b>tripolar</b> para la fuerza y el <b>bipolar</b> para el mando. Así se cortan fase y neutro de cada circuito (requisito A).</li>
        <li><b>Fuerza:</b> R y S del tripolar → contactos principales de K1 (R1-S1 → U1-V1) → ampolleta M1; igual con K2 para M2.</li>
        <li><b>Mando:</b> FC1-OUT (fase) → DETENCIÓN (NC) → partidas (NA) con autorretención → bobinas → FC2-OUT (neutro). El temporizador y el térmico se intercalan según el circuito.</li>
        <li><b>Luces piloto:</b> una de energizado (entre fase y neutro de mando) y una por motor (en paralelo con la bobina de su contactor).</li></ol>
      </article>
      <article class="card" id="st1"><h3>Componentes</h3>
        <dl class="defs">
          <dt>Contactor (K1, K2, K3)</dt><dd>Interruptor que se acciona con su bobina (A1-A2, 220 V). Tiene 3 contactos principales (R-S-T → U-V-W) para la fuerza y un auxiliar NA (13-14) para el mando. Un contacto principal libre también se puede usar en el mando.</dd>
          <dt>Pulsador NA (START)</dt><dd>Cierra solo mientras se mantiene apretado. Por eso se necesita la autorretención.</dd>
          <dt>Pulsador NC (STOP) y parada de emergencia</dt><dd>Cerrados en reposo; abren al apretarlos. Van en serie al comienzo del mando.</dd>
          <dt>Autorretención</dt><dd>13-14 del contactor en paralelo con su pulsador de partida.</dd>
          <dt>Relé térmico</dt><dd>Protección contra sobrecarga. 95-96 (NC) va en serie con la bobina del contactor; 97-98 (NA) se cierra al disparar y sirve como señal de falla. Se rearma con RESET. <b>En este tablero, el 97-98 está en los bornes rotulados "K3 13-14"</b> (están mal cableados), así que para autorretener K3 hay que usar uno de sus contactos principales.</dd>
          <dt>Temporizador TEM (estrella-triángulo)</dt><dd>Bobina A1-A2; común 17; 17-18 cerrado durante el tiempo; 17-28 cerrado después del tiempo.${timerDiagram()}
            <b>Regla práctica:</b> "funciona <u>durante</u> un tiempo" → 17-18. "Funciona <u>después</u> de un tiempo" → 17-28.</dd>
          <dt>Automáticos</dt><dd>Interruptores termomagnéticos: protegen contra cortocircuito y sobrecarga y permiten cortar fase y neutro a la vez.</dd>
        </dl></article>
      ${ex}
      <article class="card" id="st${2 + X.EX.length}"><h3>Preguntas generales</h3>${qaList(GENERAL_QS)}</article>
      <article class="card" id="st${3 + X.EX.length}"><h3>Cómo se hace en CADe_SIMU</h3>
        <ul><li>Alimentación: usa el símbolo de fase y neutro (L-N) y, debajo, un interruptor magnetotérmico de 2 polos para el mando y otro para la fuerza.</li>
        <li>Contactores: pon la bobina (KM) en el mando y sus contactos principales en la fuerza con el <b>mismo nombre</b> (por ejemplo K1). Así el programa los relaciona.</li>
        <li>Temporizador: usa una bobina temporizada a la conexión (KT) y sus contactos temporizados. El contacto NC temporizado equivale a 17-18 y el NA temporizado a 17-28.</li>
        <li>Relé térmico: en la fuerza va el elemento térmico después del contactor, y en el mando sus contactos 95-96 (NC) y 97-98 (NA) con el mismo nombre (por ejemplo F1).</li>
        <li>Motores monofásicos: usa el motor monofásico o una lámpara, con fase y neutro pasando por dos contactos del contactor.</li>
        <li>Para simular: botón ▶ y haz clic en los pulsadores. Revisa que cada luz piloto se encienda cuando corresponde.</li></ul></article>
      </div>`;
  }

  function qaList(qs) {
    return `<ol class="qa">${qs.map(q => `<li><details><summary>${q[0]}</summary><p>${q[1]}</p></details></li>`).join('')}</ol>`;
  }

  function equipHTML() {
    return `<div class="page-in"><h2>📷 Equipos del laboratorio</h2>
      <p class="muted">Fotos reales de la mesa de trabajo y qué hace cada equipo. En el banco de trabajo puedes abrir la foto de cada equipo con el botón 📷.</p>
      <div class="grid">${EQUIP_INFO.map(e => `<figure class="card eqcard"><img src="img/${e[1]}" alt="${e[0]}" loading="lazy"><figcaption><b>${e[0]}</b><p>${e[2]}</p></figcaption></figure>`).join('')}</div></div>`;
  }

  G.Study = { ladder, wiringTable, stepsHTML, studyHTML, equipHTML, GENERAL_QS, EQUIP_INFO, qaList };
})(window);
