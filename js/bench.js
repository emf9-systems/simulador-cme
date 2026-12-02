/* =====================================================================
   Banco de trabajo interactivo: dibujo SVG, cables, controles y simulación
   ===================================================================== */
(function (G) {
  'use strict';
  const { EQUIP, JACKS, JMAP, COL } = G.Layout;
  const { Sim, defaultState } = G.SimLib;
  const NS = 'http://www.w3.org/2000/svg';
  const WIRE_COLORS = ['#2f6fd6', '#e0322f', '#1d1d1f', '#1fa34a', '#e8c516', '#8a4fd6', '#f07b1a'];

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, cls, anchor) {
    const t = el('text', { x, y, class: cls || 'lbl', 'text-anchor': anchor || 'middle' }, parent);
    t.textContent = s; return t;
  }

  const Bench = {
    wires: [], state: defaultState(), sim: null, speed: 1, paused: false,
    color: WIRE_COLORS[0], pending: null, undo: [], dyn: {}, listeners: [], lastMsgs: [],

    init(svg, opts) {
      this.svg = svg; this.opts = opts || {};
      svg.setAttribute('viewBox', G.Layout.VIEW.join(' '));
      this.load();
      this.draw();
      this.rebuild();
      this.loop();
    },

    /* ---------------- persistencia (solo comodidad) ---------------- */
    save() {
      try { localStorage.setItem('cme.wires', JSON.stringify(this.wires)); localStorage.setItem('cme.T', String(this.state.tm.T)); } catch (e) { }
    },
    load() {
      try {
        const w = JSON.parse(localStorage.getItem('cme.wires') || '[]');
        if (Array.isArray(w)) this.wires = w.filter(c => JMAP[c.a] && JMAP[c.b]);
        const T = parseFloat(localStorage.getItem('cme.T'));
        if (T > 0) this.state.tm.T = T;
      } catch (e) { }
    },

    /* ---------------- dibujo estático ---------------- */
    draw() {
      const svg = this.svg; svg.innerHTML = '';
      const defs = el('defs', {}, svg);
      defs.innerHTML = `
        <radialGradient id="glow" cx="50%" cy="45%" r="60%"><stop offset="0%" stop-color="#fffbe0"/><stop offset="45%" stop-color="#ffe066"/><stop offset="100%" stop-color="#ffb300" stop-opacity="0.9"/></radialGradient>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe680" stop-opacity="0.75"/><stop offset="100%" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
        <radialGradient id="bulbOff" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cfd3d6"/></radialGradient>
        <pattern id="wood" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#c8a36b"/><circle cx="7" cy="9" r="1.2" fill="#a9844f"/><circle cx="27" cy="22" r="1" fill="#e0c393"/><circle cx="17" cy="33" r="1.3" fill="#a9844f"/><circle cx="34" cy="5" r="0.9" fill="#e7cfa2"/></pattern>`;
      const gEq = el('g', { id: 'equip' }, svg);
      EQUIP.forEach(e => this.drawEquip(gEq, e));
      this.gWires = el('g', { id: 'wires' }, svg);
      this.gJacks = el('g', { id: 'jacks' }, svg);
      JACKS.forEach(j => this.drawJack(j));
      this.rubber = el('path', { class: 'rubber', d: '' }, svg);
      svg.addEventListener('pointermove', ev => this.onMove(ev));
      svg.addEventListener('pointerleave', () => { this.rubber.setAttribute('d', ''); });
      document.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') this.cancelPending();
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); this.undoLast(); }
      });
    },

    drawEquip(g, e) {
      const grp = el('g', { class: 'eq eq-' + e.kind, 'data-eq': e.id }, g);
      el('rect', { x: e.x, y: e.y, width: e.w, height: e.h, rx: e.kind === 'box' ? 14 : 8, class: 'eqbg' }, grp);
      txt(grp, e.x + 12, e.y + 22, e.name, 'eqname', 'start');
      if (e.photo) {
        const cam = el('g', { class: 'cam', transform: `translate(${e.x + e.w - 30},${e.y + 8})` }, grp);
        el('rect', { width: 22, height: 18, rx: 4 }, cam); txt(cam, 11, 14, '📷', 'camtxt');
        cam.addEventListener('click', ev => { ev.stopPropagation(); this.opts.onPhoto && this.opts.onPhoto(e); });
        el('title', {}, cam).textContent = 'Ver foto real';
      }
      const d = this.dyn, s = this.state, self = this;
      const click = (node, fn, title) => { node.classList.add('clk'); node.addEventListener('click', ev => { ev.stopPropagation(); fn(); self.changed(); }); if (title) el('title', {}, node).textContent = title; };
      const hold = (node, on, off, title) => {
        node.classList.add('clk');
        node.addEventListener('pointerdown', ev => { ev.stopPropagation(); node.setPointerCapture && node.setPointerCapture(ev.pointerId); on(); self.changed(); });
        const up = ev => { off(); self.changed(); };
        node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
        if (title) el('title', {}, node).textContent = title;
      };

      if (e.id === 'bench') {
        d.benchOff = el('circle', { cx: 80, cy: 80, r: 13, class: 'pilot', fill: '#1a7a33' }, grp); txt(grp, 80, 112, 'Off', 'lbl dark');
        d.benchOn = el('circle', { cx: 160, cy: 80, r: 13, class: 'pilot', fill: '#8a1b1b' }, grp); txt(grp, 160, 112, 'On', 'lbl dark');
        el('rect', { x: 55, y: 125, width: 130, height: 120, rx: 10, fill: '#d9dcdf', stroke: '#9aa0a5' }, grp);
        const knob = el('g', { transform: 'translate(120,185)' }, grp);
        el('circle', { r: 32, fill: '#222', stroke: '#555', 'stroke-width': 3 }, knob);
        d.benchKnob = el('rect', { x: -5, y: -30, width: 10, height: 60, rx: 4, fill: '#ddd' }, knob);
        click(knob, () => { s.bench.on = !s.bench.on; }, 'Selector Off / On de la mesa');
        txt(grp, 205, 95, 'F', 'lbl dark', 'end'); txt(grp, 205, 150, 'N', 'lbl dark', 'end'); txt(grp, 215, 205, 'Gnd', 'lbl dark', 'end');
      }
      if (e.id === 'q1' || e.id === 'q2') {
        const n = e.id === 'q1' ? 3 : 2, x0 = e.id === 'q1' ? 345 : 580, w = n * 60 + 10;
        el('rect', { x: x0, y: 100, width: w, height: 105, rx: 6, fill: '#f3f4f5', stroke: '#9aa0a5' }, grp);
        el('rect', { x: x0, y: 122, width: w, height: 12, fill: '#333' }, grp);
                const lev = el('g', {}, grp); d[e.id + 'Lev'] = [];
        for (let i = 0; i < n; i++) {
          el('rect', { x: x0 + 12 + i * 60, y: 140, width: 46, height: 55, rx: 4, fill: '#111' }, lev);
          d[e.id + 'Lev'].push(el('rect', { x: x0 + 20 + i * 60, y: 145, width: 30, height: 20, rx: 3, fill: '#eee' }, lev));
        }
        d[e.id + 'Txt'] = txt(grp, x0 + w / 2, 117, 'OFF', 'lbl small dark');
        click(lev, () => { s[e.id].on = !s[e.id].on; }, 'Clic para subir (ON) o bajar (OFF) el automático');
      }
      if (e.id === 'm1' || e.id === 'm2') {
        const cx = e.x + e.w / 2 - 10, cy = 120;
        d[e.id + 'Halo'] = el('circle', { cx, cy, r: 90, fill: 'url(#halo)', opacity: 0 }, grp);
        el('rect', { x: cx - 22, y: cy + 38, width: 44, height: 30, rx: 4, fill: '#bbb' }, grp);
        d[e.id + 'Bulb'] = el('circle', { cx, cy, r: 50, fill: 'url(#bulbOff)', stroke: '#aab', 'stroke-width': 2 }, grp);
        d[e.id + 'Txt'] = txt(grp, cx, 205, 'APAGADO', 'lbl dark');
      }
      if (e.id === 'board') this.drawBoard(grp);
      if (e.id === 'b1' || e.id === 'b2') {
        const x0 = e.x;
        const g1 = el('g', {}, grp);
        el('circle', { cx: x0 + 65, cy: 885, r: 38, fill: '#cfd3d6' }, g1);
        d[e.id + 'Start'] = el('circle', { cx: x0 + 65, cy: 885, r: 30, fill: '#1fa34a', stroke: '#0c5d27', 'stroke-width': 3 }, g1);
        txt(grp, x0 + 65, 940, 'START (NA)', 'lbl dark');
        hold(g1, () => { s[e.id].start = true; }, () => { s[e.id].start = false; }, 'Mantén apretado: cierra 13-14');
        const g2 = el('g', {}, grp);
        el('circle', { cx: x0 + 65, cy: 1000, r: 38, fill: '#cfd3d6' }, g2);
        d[e.id + 'Stop'] = el('circle', { cx: x0 + 65, cy: 1000, r: 30, fill: '#e0322f', stroke: '#7a1210', 'stroke-width': 3 }, g2);
        txt(grp, x0 + 65, 1055, 'STOP (NC)', 'lbl dark');
        hold(g2, () => { s[e.id].stop = true; }, () => { s[e.id].stop = false; }, 'Mantén apretado: abre 11-12');
        txt(grp, x0 + 175, 925, 'NA', 'lbl small dark'); txt(grp, x0 + 175, 1040, 'NC', 'lbl small dark');
      }
      if (e.id === 'lp') {
        d.lights = {};
        [['lr', 600, '#ff3b30', '#5a1a17', 'ROJA'], ['la', 735, '#ffb020', '#5a4210', 'ÁMBAR'], ['lv', 870, '#33d16a', '#1b4a2a', 'VERDE']].forEach(([id, x, on, off, n]) => {
          el('circle', { cx: x, cy: 905, r: 44, fill: '#cfd3d6' }, grp);
          d.lights[id] = { c: el('circle', { cx: x, cy: 905, r: 34, fill: off, stroke: '#222', 'stroke-width': 2 }, grp), on, off };
          txt(grp, x, 975, n, 'lbl dark');
        });
      }
      if (e.id === 'pe') {
        const g1 = el('g', {}, grp);
        el('rect', { x: 1070, y: 860, width: 90, height: 90, rx: 10, fill: '#f2c400', stroke: '#8a7000' }, g1);
        d.peBtn = el('circle', { cx: 1115, cy: 905, r: 38, fill: '#d62520', stroke: '#6d0f0c', 'stroke-width': 4 }, g1);
        d.peTxt = txt(grp, 1115, 980, 'LIBERADA', 'lbl dark');
        click(g1, () => { s.pe.on = !s.pe.on; }, 'Clic: presionar (queda enclavada). Otro clic: liberar (girar).');
      }
    },

    drawBoard(grp) {
      const d = this.dyn, s = this.state, self = this;
      const label = (x, y, t, cls) => txt(grp, x, y, t, cls || 'lbl small dark');
      label(130, 365, 'K1', 'lbl dark start'); label(80, 460, 'K2', 'lbl dark start'); label(80, 630, 'TEM', 'lbl dark start');
      label(1135, 390, 'K3', 'lbl dark start');
      label(1155, 463, 'K3 13-14', 'lbl small dark start'); label(1155, 479, '(= térmico 97-98)', 'lbl small warn start'); label(1155, 515, 'K3 13-14', 'lbl small dark start'); label(1155, 531, '(contacto de K3)', 'lbl small ok start'); label(1155, 569, 'K2 13-14', 'lbl small dark start'); label(1155, 619, 'K1 13-14', 'lbl small dark start');
      label(1155, 669, 'R.TERM 95-96', 'lbl small dark start');
      // riel DIN
      el('rect', { x: 150, y: 470, width: 880, height: 22, fill: '#9aa3ab' }, grp);
      // temporizador
      const tg = el('g', {}, grp);
      el('rect', { x: 150, y: 395, width: 140, height: 270, rx: 8, fill: '#2b2f2a', stroke: '#111' }, tg);
      el('rect', { x: 150, y: 395, width: 140, height: 40, rx: 8, fill: '#b5cc4a' }, tg);
      label(220, 420, 'A1   A2', 'lbl small dark');
      txt(tg, 220, 460, 'TEM · Y-Δ', 'lbl small light');
      d.tmDialG = el('g', { transform: 'translate(220,520)' }, tg);
      el('circle', { r: 36, fill: '#2a2a2a', stroke: '#8bc34a', 'stroke-width': 3 }, d.tmDialG);
      d.tmArc = el('path', { d: '', fill: 'none', stroke: '#ffd84a', 'stroke-width': 6 }, d.tmDialG);
      d.tmNeedle = el('line', { x1: 0, y1: 0, x2: 0, y2: -28, stroke: '#8bc34a', 'stroke-width': 4, 'stroke-linecap': 'round' }, d.tmDialG);
      d.tmSet = txt(tg, 220, 585, '10 s', 'lbl light big');
      d.tmRun = txt(tg, 220, 610, 'reposo', 'lbl small light');
      d.tmLed = el('circle', { cx: 270, cy: 450, r: 6, fill: '#333' }, tg);
      txt(tg, 220, 650, '17   18   28', 'lbl small light');
      el('title', {}, d.tmDialG).textContent = 'Perilla TIME Y: rueda del mouse o clic para cambiar el tiempo (también en el panel de la derecha)';
      d.tmDialG.classList.add('clk');
      d.tmDialG.addEventListener('wheel', ev => { ev.preventDefault(); self.setT(s.tm.T + (ev.deltaY < 0 ? 1 : -1)); }, { passive: false });
      d.tmDialG.addEventListener('click', ev => { ev.stopPropagation(); self.opts.onTimer && self.opts.onTimer(); });
      // contactores
      d.k = {};
      [['k1', 395], ['k2', 615], ['k3', 835]].forEach(([k, x]) => {
        const cg = el('g', {}, grp);
        el('rect', { x, y: 395, width: 150, height: 170, rx: 8, fill: '#f4f5f6', stroke: '#9aa0a5' }, cg);
        for (let i = 0; i < 4; i++) { el('circle', { cx: x + 30 + i * 30, cy: 418, r: 9, fill: '#555' }, cg); el('circle', { cx: x + 30 + i * 30, cy: 545, r: 9, fill: '#555' }, cg); }
        el('rect', { x: x + 40, y: 455, width: 70, height: 60, rx: 4, fill: '#ddd', stroke: '#999' }, cg);
        const arm = el('rect', { x: x + 62, y: 462, width: 26, height: 44, rx: 3, fill: '#222' }, cg);
        const st = el('rect', { x: x + 10, y: 520, width: 130, height: 18, rx: 3, fill: '#bbb' }, cg);
        const stt = txt(cg, x + 75, 533, 'S-T10 · reposo', 'lbl small dark');
        txt(cg, x + 75, 590, k.toUpperCase(), 'lbl big dark');
        d.k[k] = { arm, st, stt };
      });
      // relé térmico bajo K1
      const rg = el('g', {}, grp);
      el('rect', { x: 400, y: 605, width: 140, height: 80, rx: 6, fill: '#f4f5f6', stroke: '#9aa0a5' }, rg);
      txt(rg, 470, 623, 'Relé térmico', 'lbl small dark');
      const rb = el('g', {}, rg); d.rtReset = el('rect', { x: 412, y: 633, width: 50, height: 34, rx: 6, fill: '#2f6fd6' }, rb); txt(rb, 437, 655, 'RESET', 'lbl small light');
      const fb = el('g', {}, rg); el('rect', { x: 476, y: 633, width: 54, height: 34, rx: 6, fill: '#f07b1a' }, fb); txt(fb, 503, 655, 'FALLA', 'lbl small light');
      d.rtTxt = txt(rg, 470, 680, '', 'lbl small dark');
      const clk = (n, fn, t) => { n.classList.add('clk'); n.addEventListener('click', ev => { ev.stopPropagation(); fn(); self.changed(); }); el('title', {}, n).textContent = t; };
      clk(rb, () => { s.rt.trip = false; }, 'Reponer (rearmar) el relé térmico');
      clk(fb, () => { s.rt.trip = true; }, 'Simular sobrecarga del motor 1: el térmico dispara (abre 95-96, cierra 97-98)');
    },

    drawJack(j) {
      const g = el('g', { class: 'jack', 'data-id': j.id, transform: `translate(${j.x},${j.y})` }, this.gJacks);
      el('circle', { r: 15, class: 'jring', fill: j.color }, g);
      el('circle', { r: 8, class: 'jhole' }, g);
      const ly = (j.id.startsWith('lp.') || j.id.startsWith('pe.') || j.id.startsWith('m')) ? 30 : (j.y > 700 && j.y < 760 ? 30 : -21);
      txt(g, 0, ly, j.label, 'jlbl');
      g.addEventListener('click', ev => { ev.stopPropagation(); this.onJack(j.id); });
      g.addEventListener('pointerenter', () => this.hover(j.id));
      g.addEventListener('pointerleave', () => this.hover(null));
    },

    /* ---------------- cables ---------------- */
    wirePath(a, b) {
      const A = JMAP[a], B = JMAP[b];
      const dist = Math.hypot(A.x - B.x, A.y - B.y);
      const sag = 25 + dist * 0.18;
      return `M${A.x},${A.y} C${A.x},${A.y + sag} ${B.x},${B.y + sag} ${B.x},${B.y}`;
    },
    renderWires() {
      const g = this.gWires; g.innerHTML = '';
      this.wires.forEach((w, i) => {
        const p = this.wirePath(w.a, w.b);
        const grp = el('g', { class: 'wire' }, g);
        el('path', { d: p, class: 'wshadow' }, grp);
        el('path', { d: p, class: 'wcore', stroke: w.color || '#2f6fd6' }, grp);
        el('path', { d: p, class: 'whit' }, grp);
        el('title', {}, grp).textContent = JMAP[w.a].short + '  ↔  ' + JMAP[w.b].short + '  (clic para quitar)';
        grp.addEventListener('click', ev => { ev.stopPropagation(); this.removeWire(i); });
      });
      // marcar bornes con cable
      const used = {}; this.wires.forEach(w => { used[w.a] = (used[w.a] || 0) + 1; used[w.b] = (used[w.b] || 0) + 1; });
      this.gJacks.querySelectorAll('.jack').forEach(n => n.classList.toggle('used', !!used[n.dataset.id]));
    },
    onJack(id) {
      if (this.locked) return;
      if (!this.pending) { this.pending = id; this.markPending(); return; }
      if (this.pending === id) { this.cancelPending(); return; }
      const a = this.pending, b = id;
      this.cancelPending();
      if (this.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { this.toast('Esos dos bornes ya están unidos.'); return; }
      this.pushUndo();
      this.wires.push({ a, b, color: this.color });
      this.rebuild();
    },
    markPending() {
      this.gJacks.querySelectorAll('.jack').forEach(n => n.classList.toggle('pending', n.dataset.id === this.pending));
    },
    cancelPending() { this.pending = null; this.markPending(); if (this.rubber) this.rubber.setAttribute('d', ''); },
    onMove(ev) {
      if (!this.pending) return;
      const pt = this.svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
      const A = JMAP[this.pending];
      this.rubber.setAttribute('d', `M${A.x},${A.y} L${p.x},${p.y}`);
      this.rubber.setAttribute('stroke', this.color);
    },
    removeWire(i) { if (this.locked) return; this.pushUndo(); this.wires.splice(i, 1); this.rebuild(); },
    pushUndo() { this.undo.push(JSON.stringify(this.wires)); if (this.undo.length > 100) this.undo.shift(); },
    undoLast() { if (!this.undo.length) return; this.wires = JSON.parse(this.undo.pop()); this.rebuild(); },
    clearWires() { if (!this.wires.length) return; this.pushUndo(); this.wires = []; this.rebuild(); },
    setWires(list) {
      this.pushUndo();
      this.wires = list.map((w, i) => ({ a: w.a, b: w.b, color: w.color || this.autoColor(w) }));
      this.rebuild();
    },
    // agrega un cable dibujándolo de a poco (armado animado)
    addWireAnimated(w, ms) {
      this.wires.push({ a: w.a, b: w.b, color: w.color || this.autoColor(w) });
      this.rebuild();
      const g = this.gWires.lastChild;
      [w.a, w.b].forEach(id => { const n = this.gJacks.querySelector('[data-id="' + id + '"]'); if (n) { n.classList.add('flash'); setTimeout(() => n.classList.remove('flash'), ms + 600); } });
      if (!g || !g.animate) return;
      g.querySelectorAll('.wshadow, .wcore').forEach(path => {
        const L = path.getTotalLength();
        path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
        const an = path.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
        an.onfinish = () => { path.style.strokeDasharray = ''; path.style.strokeDashoffset = ''; an.cancel(); };
      });
    },
    autoColor(w) {
      const ids = w.a + ' ' + w.b;
      if (/m[12]\.|k\d\.[RSTUVW]\b|q1\./.test(ids)) return '#1d1d1f';
      if (/f\./.test(ids)) return '#e0322f';
      return '#2f6fd6';
    },

    /* ---------------- simulación ---------------- */
    rebuild() {
      this.sim = new Sim(this.wires, this.state);
      this.renderWires();
      this.save();
      this.changed();
    },
    resetState() {
      const T = this.state.tm.T;
      Object.assign(this.state, defaultState()); this.state.tm.T = T;
      this.rebuild();
    },
    setT(v) {
      v = Math.max(1, Math.min(60, Math.round(v)));
      this.state.tm.T = v; this.save(); this.changed();
    },
    changed() {
      this.sim.settle();
      this.flushEvents();
      this.paint();
      this.listeners.forEach(f => f());
    },
    flushEvents() {
      const ev = this.sim.events.splice(0);
      ev.forEach(e => this.toast(e.msg, e.type));
    },
    toast(msg, type) { this.opts.onMessage && this.opts.onMessage(msg, type); },
    loop() {
      let last = performance.now();
      const tick = now => {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        if (!this.paused && !this.hold) {
          let rem = dt * this.speed;
          while (rem > 1e-6) { const h = Math.min(0.05, rem); this.sim.step(h); rem -= h; }
          this.flushEvents();
          this.paint();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },

    /* ---------------- pintar estado ---------------- */
    paint() {
      const s = this.state, d = this.dyn, on = this.sim.on || {};
      d.benchOn.setAttribute('fill', s.bench.on ? '#ff3b30' : '#5a1a17');
      d.benchOff.setAttribute('fill', s.bench.on ? '#1b4a2a' : '#33d16a');
      d.benchKnob.setAttribute('transform', s.bench.on ? 'rotate(45)' : 'rotate(-45)');
      ['q1', 'q2'].forEach(q => {
        d[q + 'Lev'].forEach(r => r.setAttribute('y', s[q].on ? 145 : 170));
        d[q + 'Txt'].textContent = (q === 'q1' ? 'C6 3P · ' : 'C6 2P · ') + (s[q].on ? 'ON' : 'OFF');
      });
      ['m1', 'm2'].forEach(m => {
        d[m + 'Bulb'].setAttribute('fill', on[m] ? 'url(#glow)' : 'url(#bulbOff)');
        d[m + 'Halo'].setAttribute('opacity', on[m] ? 1 : 0);
        d[m + 'Txt'].textContent = on[m] ? 'ENCENDIDO (motor funcionando)' : 'APAGADO';
      });
      ['k1', 'k2', 'k3'].forEach(k => {
        const c = d.k[k], o = s[k].on;
        c.arm.setAttribute('y', o ? 472 : 462);
        c.st.setAttribute('fill', o ? '#33d16a' : '#bbb');
        c.stt.textContent = o ? 'ENERGIZADO' : 'S-T10 · reposo';
      });
      const tm = s.tm;
      d.tmSet.textContent = tm.T + ' s';
      d.tmNeedle.setAttribute('transform', 'rotate(' + (-135 + 270 * (tm.T / 60)) + ')');
      const frac = tm.on ? Math.min(1, tm.t / tm.T) : 0;
      if (frac > 0) {
        const a0 = -Math.PI / 2, a1 = a0 + frac * 2 * Math.PI * 0.999, r = 30;
        d.tmArc.setAttribute('d', `M${r * Math.cos(a0)},${r * Math.sin(a0)} A${r},${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${r * Math.cos(a1)},${r * Math.sin(a1)}`);
      } else d.tmArc.setAttribute('d', '');
      d.tmRun.textContent = !tm.on ? 'reposo' : tm.t < tm.T ? tm.t.toFixed(1) + ' s · 17-18' : tm.t < tm.T + 0.1 ? 'Y→Δ' : '17-28 cerrado';
      d.tmLed.setAttribute('fill', tm.on ? '#8bc34a' : '#333');
      d.rtTxt.textContent = s.rt.trip ? '⚠ DISPARADO (95-96 abierto)' : 'normal';
      d.rtTxt.setAttribute('class', s.rt.trip ? 'lbl small warn' : 'lbl small dark');
      ['b1', 'b2'].forEach(b => {
        d[b + 'Start'].setAttribute('r', s[b].start ? 26 : 30);
        d[b + 'Stop'].setAttribute('r', s[b].stop ? 26 : 30);
      });
      for (const id in d.lights) d.lights[id].c.setAttribute('fill', on[id] ? d.lights[id].on : d.lights[id].off);
      for (const id in d.lights) d.lights[id].c.style.filter = on[id] ? 'drop-shadow(0 0 10px ' + d.lights[id].on + ')' : '';
      d.peBtn.setAttribute('r', s.pe.on ? 33 : 38);
      d.peTxt.textContent = s.pe.on ? 'PRESIONADA (abierta)' : 'LIBERADA';
      if (this.hovered) this.hover(this.hovered);
    },

    hover(id) {
      this.hovered = id;
      this.opts.onHover && this.opts.onHover(id ? this.jackInfo(id) : null);
    },
    jackInfo(id) {
      const j = JMAP[id], p = this.sim.probe(id);
      const n = this.wires.filter(w => w.a === id || w.b === id);
      return { j, probe: p, cables: n.map(w => JMAP[w.a === id ? w.b : w.a].short) };
    }
  };

  Bench.WIRE_COLORS = WIRE_COLORS;
  G.Bench = Bench;
})(window);
