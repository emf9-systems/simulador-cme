global.SimLib = require('../js/sim.js');
const X = require('../js/exercises.js');
let fail = 0;
const show = r => r.groups.forEach(g => g.items.forEach(i => { if (!i.ok) console.log('   ✗', g.title, '|', i.text, '|', i.detail); }));
X.EX.forEach(ex => {
  const w = X.solution(ex);
  const r = X.check(ex.id, w, ex.T);
  console.log(ex.id, 'solución de referencia:', r.ok ? 'OK' : 'FALLA'); if (!r.ok) { fail++; show(r); }
  // timer mal ajustado debe fallar
  const r2 = X.check(ex.id, w, ex.T + 5);
  console.log(ex.id, 'timer mal:', r2.ok ? 'PASA (mal)' : 'falla (bien)'); if (r2.ok) fail++;
  // solución de otro circuito debe fallar
  X.EX.filter(o => o !== ex).forEach(o => { const r3 = X.check(ex.id, X.solution(o), ex.T); if (r3.ok) { console.log('  ', ex.id, 'acepta solución de', o.id, '(mal)'); fail++; } });
  // neutro directo (sin bipolar) debe fallar A
  const w4 = w.map(c => c.a === 'q2.O2' ? { a: 'f.N', b: c.b } : c.b === 'q2.O2' ? { a: c.a, b: 'f.N' } : c);
  const r4 = X.check(ex.id, w4, ex.T);
  console.log(ex.id, 'neutro sin automático:', r4.groups[0].items[0].ok ? 'PASA (mal)' : 'falla (bien)'); if (r4.groups[0].items[0].ok) fail++;
  // sin luz piloto
  const r5 = X.check(ex.id, w.filter(c => !(c.a === 'q2.O1' && c.b === 'lp.RI')), ex.T);
  if (r5.ok) { console.log(ex.id, 'sin luz energizado PASA (mal)'); fail++; }
});
// cortocircuito
const { Sim, defaultState } = SimLib;
const st = defaultState(); st.bench.on = st.q1.on = st.q2.on = true;
const s = new Sim([{ a: 'f.F', b: 'q2.I1' }, { a: 'f.N', b: 'q2.I2' }, { a: 'q2.O1', b: 'q2.O2' }], st);
console.log('corto:', s.events.map(e => e.msg).join(' | '), 'q2 =', st.q2.on);
process.exit(fail ? 1 : 0);
