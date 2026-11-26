/* =====================================================================
   Aplicación: pestañas, panel lateral, prueba práctica y ayuda
   ===================================================================== */
(function () {
  'use strict';
  const X = window.Exercises, S = window.Study, B = window.Bench;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------------- pestañas ---------------- */
  const views = { bench: '#benchView', practice: '#practiceView', study: '#studyView', equip: '#equipView', help: '#helpView' };
  function show(tab) {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    Object.keys(views).forEach(k => { $(views[k]).hidden = k !== tab; });
    if (tab === 'practice') renderPractice();
    try { localStorage.setItem('cme.tab', tab); } catch (e) { }
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));

  /* ---------------- modal ---------------- */
  function modal(html) { $('#modalBody').innerHTML = html; $('#modal').hidden = false; }
  $('#modalClose').addEventListener('click', () => { $('#modal').hidden = true; });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') $('#modal').hidden = true; });

  /* ---------------- banco ---------------- */
  const log = $('#log');
  function addLog(msg, type) {
    const li = document.createElement('li');
    li.className = type || '';
    const t = new Date();
    li.innerHTML = '<span class="muted">' + t.toLocaleTimeString().slice(0, 5) + '</span> ' + esc(msg);
    if (log.firstChild && log.firstChild.classList && log.firstChild.classList.contains('muted')) log.innerHTML = '';
    log.prepend(li);
    while (log.children.length > 8) log.lastChild.remove();
  }

  B.init($('#bench'), {
    onMessage: addLog,
    onPhoto: e => modal(`<h3>${esc(e.name)}</h3><img class="photo" src="img/${e.photo}" alt="${esc(e.name)}"><p class="muted small">Foto real del equipo en la mesa del laboratorio.</p>`),
    onTimer: () => { $('#tSlider').focus(); addLog('Ajusta el tiempo del TEM con la barra del panel "Herramientas" (o con la rueda del mouse sobre la perilla).'); },
    onHover: info => {
      const box = $('#jackInfo');
      if (!info) return;
      const p = info.probe === 'F' ? '<span class="tag f">FASE · 220 V respecto al neutro</span>' : info.probe === 'N' ? '<span class="tag n">NEUTRO</span>' : '<span class="tag x">sin tensión</span>';
      box.className = 'small';
      box.innerHTML = `<b>${esc(info.j.short)}</b><br>${esc(info.j.desc)}<br>Probador: ${p}<br>Cables: ${info.cables.length ? info.cables.map(esc).join(', ') : 'ninguno'}`;
    }
  });
  const colors = $('#colors');
  B.WIRE_COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'sw' + (i === 0 ? ' active' : ''); b.style.background = c; b.title = 'Color de cable';
    b.addEventListener('click', () => { B.color = c; colors.querySelectorAll('.sw').forEach(x => x.classList.toggle('active', x === b)); });
    colors.appendChild(b);
  });
  $('#btnUndo').addEventListener('click', () => B.undoLast());
  let clearArmed = 0;
  $('#btnClear').addEventListener('click', e => {
    if (Date.now() - clearArmed < 3000) { B.clearWires(); e.target.textContent = '🗑 Quitar todos los cables'; clearArmed = 0; return; }
    clearArmed = Date.now(); e.target.textContent = '¿Seguro? Clic otra vez';
    setTimeout(() => { e.target.textContent = '🗑 Quitar todos los cables'; }, 3000);
  });
  $('#btnReset').addEventListener('click', () => { B.resetState(); addLog('Equipos reiniciados: fuente apagada, automáticos abajo, térmico repuesto.'); });
  $('#speed').addEventListener('change', e => { B.speed = parseFloat(e.target.value); });
  $('#btnPause').addEventListener('click', e => { B.paused = !B.paused; e.target.textContent = B.paused ? '▶ Seguir' : '⏸ Pausar'; });
  $('#tSlider').addEventListener('input', e => B.setT(parseFloat(e.target.value)));
  B.listeners.push(() => {
    $('#tLabel').textContent = B.state.tm.T + ' s';
    if (document.activeElement !== $('#tSlider')) $('#tSlider').value = B.state.tm.T;
    $('#wireCount').textContent = B.wires.length + ' cable' + (B.wires.length === 1 ? '' : 's') + ' conectado' + (B.wires.length === 1 ? '' : 's') + '.';
  });
  B.changed();

  /* ---------------- prueba práctica ---------------- */
  let exam = null;
  function loadHistory() { try { return JSON.parse(localStorage.getItem('cme.hist') || '[]'); } catch (e) { return []; } }
  function saveHistory(h) { try { localStorage.setItem('cme.hist', JSON.stringify(h.slice(-30))); } catch (e) { } }

  function renderPractice() {
    const h = loadHistory().slice().reverse();
    $('#practiceView').innerHTML = `<div class="page-in">
      <h2>🧪 Prueba práctica</h2>
      <p>Simula la interrogación: te toca uno de los 4 circuitos de la guía <b>"Ejercicios CADe_SIMU – Lab de CME"</b>. Lo armas con cables en el banco, ajustas el temporizador y pulsas <b>Verificar</b>. El simulador prueba solo tu circuito (energiza, aprieta los botones, espera los tiempos, simula la falla) y te dice qué cumple y qué no. Cuando funciona, el "profesor" te hace preguntas.</p>
      <div class="card hl">
        <h3>🎲 Interrogación al azar</h3>
        <p>Circuito sorpresa, banco vacío y cronómetro. Sin ver la solución.</p>
        <label class="chk"><input type="checkbox" id="optClean" checked> Empezar con el banco vacío (quita los cables actuales)</label>
        <div class="row"><button class="btn" id="btnRandom">Empezar interrogación</button></div>
      </div>
      <h3>O elige un circuito</h3>
      <div class="grid">${X.EX.map(e => `<div class="card"><h4>Circuito ${e.n}</h4><p>${esc(e.short)}</p><ul class="reqs small">${e.reqs.map(r => '<li>' + esc(r) + '</li>').join('')}</ul><button class="btn ghost" data-ex="${e.id}">Practicar circuito ${e.n}</button></div>`).join('')}</div>
      <h3>Tus intentos</h3>
      ${h.length ? `<table class="wt"><thead><tr><th>Fecha</th><th>Circuito</th><th>Resultado</th><th>Tiempo</th><th>Verificaciones</th><th>Preguntas</th></tr></thead><tbody>${h.map(r => `<tr><td>${esc(r.date)}</td><td>${r.n}</td><td>${r.solution ? 'con solución' : r.ok ? '✅ funcionó' : '—'}</td><td>${esc(r.time)}</td><td>${r.tries}</td><td>${r.qs || '—'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Todavía no tienes intentos guardados en este navegador.</p>'}
    </div>`;
    $('#btnRandom').addEventListener('click', () => { const e = X.EX[Math.floor(Math.random() * X.EX.length)]; startExam(e.id, $('#optClean').checked, true); });
    $('#practiceView').querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => startExam(b.dataset.ex, $('#optClean').checked, false)));
  }

  function startExam(id, clean, random) {
    const ex = X.EX.find(e => e.id === id);
    if (clean) { B.clearWires(); B.resetState(); }
    exam = { ex, random, t0: Date.now(), tries: 0, ok: false, solution: false, qs: null, answers: {}, saved: false, result: null };
    show('bench');
    renderExam();
    addLog('Nueva tarea: ' + ex.title);
  }

  function fmtTime(ms) { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  setInterval(() => { const t = $('#examTime'); if (t && exam && !exam.done) t.textContent = fmtTime(Date.now() - exam.t0); }, 1000);

  function renderExam() {
    const card = $('#examCard');
    if (!exam) { card.hidden = true; return; }
    const e = exam.ex;
    card.hidden = false;
    let html = `<div class="examHead"><h3>${exam.random ? '🎲 Interrogación' : '🧪 Práctica'} · Circuito ${e.n}</h3><span class="clock">⏱ <span id="examTime">${fmtTime(Date.now() - exam.t0)}</span></span></div>
      <p><b>${esc(e.title)}</b></p><ul class="reqs small">${e.reqs.map(r => '<li>' + esc(r) + '</li>').join('')}</ul>
      <p class="muted small">Usa las ampolletas "Motor 1" y "Motor 2" como motores. Ajusta el TEM antes de verificar.</p>
      <div class="row"><button class="btn" id="btnCheck">✔ Verificar mi circuito</button>
      <button class="btn ghost small" id="btnSol">${exam.solArmed ? '¿Seguro? Clic otra vez' : '💡 Ver solución'}</button>
      <button class="btn ghost small" id="btnEnd">Terminar</button></div>`;
    if (exam.result) html += resultHTML(exam.result);
    if (exam.ok && exam.qs) html += questionsHTML();
    card.innerHTML = html;
    $('#btnCheck').addEventListener('click', doCheck);
    $('#btnEnd').addEventListener('click', () => { finish(); exam = null; renderExam(); });
    $('#btnSol').addEventListener('click', () => {
      if (!exam.solArmed) { exam.solArmed = true; renderExam(); setTimeout(() => { if (exam && exam.solArmed) { exam.solArmed = false; renderExam(); } }, 3000); return; }
      exam.solArmed = false; exam.solution = true;
      B.setWires(X.solution(e)); B.setT(e.T);
      addLog('Se armó la solución de referencia del circuito ' + e.n + '. Mira el diagrama en la pestaña Estudio.');
      modal(`<h3>Solución · Circuito ${e.n}</h3><p>${esc(e.explain)}</p>${S.ladder(e.ladder)}<p class="small muted">Los cables ya quedaron armados en el banco y el TEM en ${e.T} s. Enciende la fuente, sube los automáticos y prueba.</p>`);
      renderExam();
    });
    card.querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => { exam.answers[b.dataset.q] = b.dataset.ans; if (Object.keys(exam.answers).length === exam.qs.length) finish(); renderExam(); }));
    card.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => { exam.shown = exam.shown || {}; exam.shown[b.dataset.show] = true; renderExam(); }));
  }

  function resultHTML(r) {
    let h = `<div class="result ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '✅ ¡Tu circuito cumple todo!' : '❌ Todavía no cumple. Revisa lo marcado:'}</b>`;
    r.groups.forEach(g => {
      h += `<h4>${esc(g.title)}</h4><ul class="checks">` + g.items.map(i => `<li class="${i.ok ? 'ok' : 'bad'}">${i.ok ? '✔' : '✘'} ${esc(i.text)}${i.detail ? '<br><span class="small">' + esc(i.detail) + '</span>' : ''}</li>`).join('') + '</ul>';
    });
    return h + '</div>';
  }

  function questionsHTML() {
    const shown = exam.shown || {};
    let h = `<div class="profQs"><h3>👨‍🏫 Preguntas del profesor</h3><p class="small muted">Responde en voz alta o en un papel, después mira la respuesta y marca si la sabías.</p><ol>`;
    exam.qs.forEach((q, i) => {
      const a = exam.answers[i];
      h += `<li><p><b>${esc(q[0])}</b></p>` + (shown[i] || a ? `<p class="ans">${esc(q[1])}</p>` : `<button class="btn small ghost" data-show="${i}">Ver respuesta</button>`) +
        (a ? `<p class="small">${a === 'y' ? '✅ La sabías' : '📌 Para repasar'}</p>` : (shown[i] ? `<div class="row"><button class="btn small" data-q="${i}" data-ans="y">✔ La sabía</button><button class="btn small ghost" data-q="${i}" data-ans="n">✘ No la sabía</button></div>` : '')) + '</li>';
    });
    h += '</ol>';
    if (exam.done) {
      const good = Object.values(exam.answers).filter(v => v === 'y').length;
      h += `<div class="result ok"><b>Resumen:</b> circuito funcionando en ${esc(exam.timeTxt)} con ${exam.tries} verificación${exam.tries === 1 ? '' : 'es'}${exam.solution ? ' (usaste la solución)' : ''}. Preguntas: ${good} de ${exam.qs.length}.<div class="row"><button class="btn small" onclick="document.querySelector('[data-tab=practice]').click()">Otra prueba</button></div></div>`;
    }
    return h + '</div>';
  }

  function pickQuestions(e) {
    const own = e.qs.slice().sort(() => Math.random() - 0.5).slice(0, 2);
    const gen = S.GENERAL_QS[Math.floor(Math.random() * S.GENERAL_QS.length)];
    return own.concat([gen]);
  }

  function doCheck() {
    if (!exam) return;
    exam.tries++;
    const r = X.check(exam.ex.id, B.wires, B.state.tm.T);
    exam.result = r;
    if (r.ok && !exam.ok) { exam.ok = true; exam.okTime = Date.now() - exam.t0; exam.qs = pickQuestions(exam.ex); addLog('✅ El circuito ' + exam.ex.n + ' funciona. Ahora responde las preguntas del profesor.'); }
    else if (!r.ok) addLog('Verificación ' + exam.tries + ': hay puntos por corregir (míralos en la tarjeta de la tarea).');
    renderExam();
  }

  function finish() {
    if (!exam || exam.saved) return;
    exam.done = true; exam.saved = true;
    exam.timeTxt = fmtTime(exam.okTime || (Date.now() - exam.t0));
    const good = Object.values(exam.answers).filter(v => v === 'y').length;
    const h = loadHistory();
    h.push({ date: new Date().toLocaleString('es-CL').slice(0, 16), n: exam.ex.n, ok: exam.ok, solution: exam.solution, time: exam.timeTxt, tries: exam.tries, qs: exam.qs ? good + '/' + exam.qs.length : '' });
    saveHistory(h);
  }

  /* ---------------- estudio, equipos, ayuda ---------------- */
  $('#studyView').innerHTML = S.studyHTML();
  $('#studyView').querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
    const e = X.EX.find(x => x.id === b.dataset.load);
    B.setWires(X.solution(e)); B.setT(e.T); show('bench');
    addLog('Solución del circuito ' + e.n + ' armada. Enciende la fuente (On), sube los dos automáticos y prueba los botones.');
  }));
  $('#studyView').querySelectorAll('[data-practice]').forEach(b => b.addEventListener('click', () => startExam(b.dataset.practice, true, false)));
  $('#studyView').querySelectorAll('.toc a').forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); const t = document.querySelector(a.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth' }); }));
  $('#equipView').innerHTML = S.equipHTML();
  $('#equipView').querySelectorAll('img').forEach(img => img.addEventListener('click', () => modal(`<img class="photo" src="${img.getAttribute('src')}" alt="">`)));

  $('#helpView').innerHTML = `<div class="page-in"><h2>❔ Ayuda</h2>
    <article class="card"><h3>Cómo usar el banco</h3><ol>
      <li><b>Cables:</b> haz clic en un borne (círculo de color) y luego en otro. Se puede poner más de un cable en el mismo borne, como en las bananas apilables de la mesa. Clic sobre un cable lo quita. Ctrl+Z deshace.</li>
      <li><b>Energizar:</b> gira el selector de la fuente a <b>On</b> (clic en la perilla) y sube los automáticos (clic en las palancas).</li>
      <li><b>Pulsadores:</b> mantén apretado el botón con el mouse (o el dedo). START cierra mientras lo aprietas; STOP abre mientras lo aprietas. La parada de emergencia queda enclavada: un clic la presiona y otro la libera.</li>
      <li><b>Temporizador:</b> ajusta el tiempo con la barra del panel derecho o con la rueda del mouse sobre la perilla. El arco amarillo muestra cuánto lleva contando.</li>
      <li><b>Falla del motor 1:</b> botón naranja FALLA del relé térmico (dispara el térmico). RESET lo repone.</li>
      <li><b>Probador:</b> pasa el mouse sobre cualquier borne para ver si llega fase, neutro o nada.</li>
      <li><b>Velocidad:</b> con ×5 o ×10 no tienes que esperar los 25 segundos reales.</li>
      <li>Si unes fase con neutro sin una carga entre medio, salta el automático (cortocircuito).</li></ol></article>
    <article class="card"><h3>Cómo corrige la prueba práctica</h3>
      <p>No compara tus cables con una "respuesta única": <b>prueba el funcionamiento</b>, como haría el profesor. Por eso acepta cualquier forma correcta de armar el circuito.</p>
      <ol><li><b>A.</b> Baja el automático bipolar y revisa que no llegue ni fase ni neutro a ninguna bobina o luz; luego baja el tripolar y revisa lo mismo en las ampolletas.</li>
      <li><b>B.</b> Busca cuál de tus botones conectados funciona como partida y cuál como detención (prueba todas las combinaciones).</li>
      <li>Energiza, aprieta los botones, espera los tiempos (con tolerancia de ±0,6 s) y, en el circuito 4, simula la falla. En cada paso compara las ampolletas con lo que pide el enunciado.</li>
      <li><b>C.</b> Busca qué luz piloto se comportó como "energizado", cuál como M1 y cuál como M2 (tienen que ser tres luces distintas).</li>
      <li><b>D.</b> Revisa el ajuste del temporizador.</li></ol></article>
    <article class="card"><h3>Qué tan fiel es</h3><ul>
      <li><b>Sacado de las fotos:</b> fuente de la mesa (F, N, Gnd, selector), automático tripolar (L1-L3 → R-S-T), bipolar (FC1/FC2 IN-OUT), tablero con K1-K3 (A1-A2, R-S-T → U-V-W, 13-14), temporizador TEM Y-Δ (A1-A2, 17-18-28), relé térmico (95-96), botonera START/STOP, luces piloto (roja, ámbar, verde con IN/OUT), ampolleta y parada de emergencia (PE-IN/PE-OUT).</li>
      <li><b>Cableado real del tablero:</b> los bornes rotulados <b>K3 13-14</b> están conectados al contacto <b>97-98</b> del relé térmico (se cierran cuando el térmico dispara). Por eso en el simulador K3 no tiene auxiliar y se autorretiene con un contacto principal (R3-U3).</li>
      <li><b>Supuestos:</b> se pusieron <b>dos botoneras</b> (los circuitos 3 y 4 piden un botón de partida por motor). Los números de los bornes de la botonera (13-14 y 11-12) son los típicos; en la caja real solo aparecen los colores. La pausa estrella→triángulo del TEM es de 0,1 s.</li>
      <li><b>Simplificaciones:</b> todo es lógica de contactos a 220 V; no se simulan corrientes, caídas de tensión ni el tiempo de cierre de los contactores. El térmico solo dispara con el botón FALLA.</li>
      <li><b>Interpretación de los enunciados:</b> Circuito 2: DETENCIÓN debe detener M2 (sobre M1 no se exige nada). Circuito 3: cada motor se pide con su botón y M2 parte ${'20'} s después de pedirlo, aunque M1 no funcione. Circuito 4: la "falla" es el disparo del relé térmico de M1.</li></ul></article>
    <article class="card"><h3>Uso sin internet</h3><p>Descarga el repositorio y abre <code>index.html</code> en el navegador. No necesita instalar nada.</p></article>
  </div>`;

  let start = 'bench';
  try { start = localStorage.getItem('cme.tab') || 'bench'; } catch (e) { }
  show(views[start] ? start : 'bench');
})();
