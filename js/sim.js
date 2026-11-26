/* =====================================================================
   Motor de simulación eléctrica (lógica de contactos, 220 V monofásico)
   ---------------------------------------------------------------------
   - Cada borne es un nodo. Los cables y los contactos cerrados unen nodos
     (union-find). Así se forman "redes" (nets).
   - La fuente de la mesa entrega FASE (SRC_F) y NEUTRO (SRC_N).
   - Una carga (bobina, luz piloto, ampolleta) se enciende cuando uno de
     sus bornes está en la red de la fase y el otro en la red del neutro.
   - Si la fase y el neutro quedan en la misma red sin pasar por una
     carga, es un CORTOCIRCUITO: salta la protección.
   - Al cambiar una bobina cambian sus contactos, así que se repite el
     cálculo hasta que nada cambie (estado estable).
   ===================================================================== */
(function (G) {
  'use strict';

  const CONTACTORS = ['k1', 'k2', 'k3'];
  const TRANSITION = 0.1;   // pausa estrella→triángulo del temporizador (s)

  // cargas: id -> [borne A, borne B, nombre]
  const LOADS = {
    k1: ['k1.A1', 'k1.A2', 'Bobina K1'],
    k2: ['k2.A1', 'k2.A2', 'Bobina K2'],
    k3: ['k3.A1', 'k3.A2', 'Bobina K3'],
    tm: ['tm.A1', 'tm.A2', 'Bobina del temporizador TEM'],
    lr: ['lp.RI', 'lp.RO', 'Luz piloto roja'],
    la: ['lp.AI', 'lp.AO', 'Luz piloto ámbar'],
    lv: ['lp.VI', 'lp.VO', 'Luz piloto verde'],
    m1: ['m1.a', 'm1.b', 'Ampolleta Motor 1'],
    m2: ['m2.a', 'm2.b', 'Ampolleta Motor 2']
  };

  function defaultState() {
    return {
      bench: { on: false }, q1: { on: false }, q2: { on: false },
      k1: { on: false }, k2: { on: false }, k3: { on: false },
      rt: { trip: false },
      tm: { on: false, t: 0, T: 10 },
      b1: { start: false, stop: false }, b2: { start: false, stop: false },
      pe: { on: false }
    };
  }

  // contactos cerrados según el estado
  function switches(s) {
    const w = [];
    if (s.bench.on) w.push(['SRC_F', 'f.F'], ['SRC_N', 'f.N']);
    if (s.q1.on) w.push(['q1.L1', 'q1.R'], ['q1.L2', 'q1.S'], ['q1.L3', 'q1.T']);
    if (s.q2.on) w.push(['q2.I1', 'q2.O1'], ['q2.I2', 'q2.O2']);
    CONTACTORS.forEach(k => {
      if (s[k].on) w.push([k + '.R', k + '.U'], [k + '.S', k + '.V'], [k + '.T', k + '.W']);
    });
    // K1 y K2 tienen su auxiliar 13-14 en el tablero. Los bornes "K3 13-14" están cableados al 97-98 del térmico.
    ['k1', 'k2'].forEach(k => { if (s[k].on) w.push([k + '.13', k + '.14']); });
    if (s.rt.trip) w.push(['rt.97', 'rt.98']); else w.push(['rt.95', 'rt.96']);
    if (s.tm.on && s.tm.t < s.tm.T) w.push(['tm.17', 'tm.18']);
    if (s.tm.on && s.tm.t >= s.tm.T + TRANSITION) w.push(['tm.17', 'tm.28']);
    ['b1', 'b2'].forEach(b => {
      if (s[b].start) w.push([b + '.S3', b + '.S4']);
      if (!s[b].stop) w.push([b + '.P1', b + '.P2']);
    });
    if (!s.pe.on) w.push(['pe.I', 'pe.O']);
    return w;
  }

  function UF() {
    const p = new Map();
    const find = x => {
      if (!p.has(x)) { p.set(x, x); return x; }
      let r = x; while (p.get(r) !== r) r = p.get(r);
      while (p.get(x) !== r) { const n = p.get(x); p.set(x, r); x = n; }
      return r;
    };
    return { find, union: (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) p.set(ra, rb); } };
  }

  function buildNets(wires, extra) {
    const uf = UF();
    wires.forEach(c => uf.union(c.a, c.b));
    extra.forEach(([a, b]) => uf.union(a, b));
    return uf;
  }

  class Sim {
    constructor(wires, state) {
      this.wires = wires || [];
      this.s = state || defaultState();
      this.events = [];       // mensajes (cortocircuitos, oscilaciones)
      this.time = 0;
      this.on = {};           // cargas encendidas
      this.uf = null;
      this.settle();
    }

    // ¿hay cortocircuito con este estado?
    _short(s) {
      const uf = buildNets(this.wires, switches(s));
      return uf.find('SRC_F') === uf.find('SRC_N');
    }

    settle() {
      const s = this.s;
      for (let it = 0; it < 30; it++) {
        let uf = buildNets(this.wires, switches(s));
        if (uf.find('SRC_F') === uf.find('SRC_N')) {
          this._trip();
          continue;
        }
        const F = uf.find('SRC_F'), N = uf.find('SRC_N');
        const on = {};
        for (const id in LOADS) {
          const a = uf.find(LOADS[id][0]), b = uf.find(LOADS[id][1]);
          on[id] = (a === F && b === N) || (a === N && b === F);
        }
        let changed = false;
        CONTACTORS.forEach(k => { if (s[k].on !== on[k]) { s[k].on = on[k]; changed = true; } });
        if (on.tm && !s.tm.on) { s.tm.on = true; s.tm.t = 0; changed = true; }
        if (!on.tm && s.tm.on) { s.tm.on = false; s.tm.t = 0; changed = true; }
        this.uf = uf; this.on = on;
        if (!changed) return;
      }
      this.events.push({ type: 'osc', msg: 'El circuito oscila (una bobina se corta a sí misma). Revisa las conexiones.' });
    }

    // salta la protección más cercana al cortocircuito
    _trip() {
      const s = this.s;
      for (const q of ['q2', 'q1']) {
        if (!s[q].on) continue;
        const t = JSON.parse(JSON.stringify(s)); t[q].on = false;
        if (!this._short(t)) {
          s[q].on = false;
          this.events.push({ type: 'short', msg: '⚡ ¡Cortocircuito! Saltó el automático ' + (q === 'q1' ? 'tripolar (fuerza)' : 'bipolar (mando)') + '. Revisa los cables y vuelve a subirlo.' });
          return;
        }
      }
      s.bench.on = false;
      this.events.push({ type: 'short', msg: '⚡ ¡Cortocircuito directo entre fase y neutro! Se cortó la fuente de la mesa.' });
    }

    step(dt) {
      this.time += dt;
      if (this.s.tm.on) this.s.tm.t += dt;
      this.settle();
    }

    // avanza tiempo en pasos pequeños (para pruebas automáticas)
    run(seconds, dt) {
      dt = dt || 0.05;
      const n = Math.round(seconds / dt);
      for (let i = 0; i < n; i++) this.step(dt);
    }

    // qué hay en un borne: 'F', 'N' o null
    probe(jack) {
      if (!this.uf) return null;
      const r = this.uf.find(jack);
      if (r === this.uf.find('SRC_F')) return 'F';
      if (r === this.uf.find('SRC_N')) return 'N';
      return null;
    }

    // ¿el borne está unido (con este estado) a la fase o al neutro de la mesa?
    touchesSource(jack) {
      const p = this.probe(jack);
      return p === 'F' || p === 'N';
    }
  }

  const SimLib = { Sim, defaultState, LOADS, switches, TRANSITION };
  G.SimLib = SimLib;
  if (typeof module !== 'undefined') module.exports = SimLib;
})(typeof window !== 'undefined' ? window : globalThis);
