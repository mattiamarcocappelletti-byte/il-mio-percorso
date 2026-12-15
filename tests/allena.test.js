/* Test della modalità allenamento (Fase 3). Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LIB = require('../js/exlib.js');
const C = require('../js/schede-calc.js');
const W = require('../js/allena-calc.js');

function memKV() {
  const data = {};
  return { data, async getKV(k, d) { return k in data ? JSON.parse(data[k]) : d; }, async setKV(k, v) { data[k] = JSON.stringify(v); } };
}
function plan() {
  let p = C.makePlan('Push', 1, 'p1');
  p = C.addItems(p, [LIB.byId('panca-piana'), LIB.byId('plank'), LIB.byId('piegamenti')], 1);
  p = C.updateItem(p, p.items[0].uid, { s: 3, r: '8-10', rec: 90 });
  p = C.updateItem(p, p.items[1].uid, { s: 2, rec: 30 });
  p = C.updateItem(p, p.items[2].uid, { s: 2, r: '12', rec: 60 });
  return p;
}
const T0 = 1_700_000_000_000;

test('nuova sessione: copia della scheda, valori dalla scheda se è la prima volta', () => {
  const p = plan();
  const s = W.startSession(p, LIB, [], T0, 'w1');
  assert.equal(s.planName, 'Push');
  assert.equal(s.items.length, 3);
  assert.equal(s.items[0].sets.length, 3);
  assert.deepEqual(s.items[0].sets[0], { kg: null, reps: 8, st: 'todo', at: null });
  assert.equal(s.items[1].t, true);
  assert.equal(s.items[1].sets[0].kg, 0); // a tempo: niente kg
  assert.equal(s.items[1].sets[0].reps, W.firstNum(p.items[1].r));
  assert.equal(s.items[2].sets[0].kg, 0); // corpo libero
  assert.equal(s.items[2].sets[0].reps, 12);
  // la sessione non cambia se poi la scheda viene modificata
  const p2 = C.renamePlan(C.removeItem(p, p.items[0].uid), 'Altro');
  assert.equal(p2.items.length, 2);
  assert.equal(s.items.length, 3);
  assert.equal(s.planName, 'Push');
});

test('precompila peso e ripetizioni con l\'ultima sessione', () => {
  const p = plan();
  let a = W.startSession(p, LIB, [], T0, 'a');
  a = W.completeSet(a, 0, 0, T0 + 1000, { kg: '60', reps: 10 });
  a = W.completeSet(a, 0, 1, T0 + 2000, { kg: '62,5', reps: 8 });
  a = W.skipSet(a, 0, 2);
  a = W.finishSession(a, T0 + 3000);
  let old = W.startSession(p, LIB, [], T0 - 99999, 'old');
  old = W.completeSet(old, 0, 0, T0 - 9000, { kg: 40, reps: 5 });
  old = W.finishSession(old, T0 - 8000);
  const b = W.startSession(p, LIB, [old, a], T0 + 100000, 'b');
  assert.deepEqual(b.items[0].sets.map((x) => [x.kg, x.reps]), [[60, 10], [62.5, 8], [62.5, 8]]);
  assert.equal(b.items[0].prev, true);
  assert.equal(b.items[1].prev, false);
  assert.deepEqual(W.lastSets([a], 'panca-piana'), [{ kg: 60, reps: 10 }, { kg: 62.5, reps: 8 }]);
  assert.equal(W.lastSets([a], 'squat'), null);
});

test('kg con decimali e ripetizioni pulite', () => {
  assert.equal(W.cleanKg('22,5'), 22.5);
  assert.equal(W.cleanKg('22.25'), 22.25);
  assert.equal(W.cleanKg(''), null);
  assert.equal(W.cleanKg('-3'), 0);
  assert.equal(W.cleanReps('8.6'), 9);
  assert.equal(W.cleanReps('abc'), null);
});

test('completa, modifica, salta e riapri una serie', () => {
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s = W.completeSet(s, 0, 0, T0 + 5000, { kg: 50, reps: 10 });
  assert.equal(s.items[0].sets[0].st, 'done');
  assert.equal(s.items[0].sets[0].at, T0 + 5000);
  s = W.editSet(s, 0, 0, { kg: '52,5' });
  assert.equal(s.items[0].sets[0].kg, 52.5);
  assert.equal(s.items[0].sets[0].st, 'done');
  s = W.skipSet(s, 0, 1);
  assert.equal(s.items[0].sets[1].st, 'skip');
  s = W.reopenSet(s, 0, 1);
  assert.equal(s.items[0].sets[1].st, 'todo');
  const before = JSON.stringify(s);
  W.completeSet(s, 0, 2, T0); // immutabile
  assert.equal(JSON.stringify(s), before);
  assert.equal(W.nextOpen(s, 0), 1);
});

test('recupero: parte da solo e si calcola sull\'orario di fine', () => {
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s = W.completeSet(s, 0, 0, T0, { kg: 50, reps: 10 });
  assert.deepEqual(s.rest, { end: T0 + 90000, total: 90000, paused: null, ex: 0 });
  // l'app va in background per 60 s: al ritorno mancano 30 s, non 90
  assert.equal(W.restLeft(s.rest, T0 + 60000), 30000);
  assert.equal(W.restLeft(s.rest, T0 + 200000), 0);
  // pausa: il tempo resta fermo
  s = W.pauseRest(s, T0 + 10000);
  assert.equal(W.restLeft(s.rest, T0 + 50000), 80000);
  s = W.addRest(s, 15, T0 + 50000);
  assert.equal(W.restLeft(s.rest, T0 + 50000), 95000);
  s = W.resumeRest(s, T0 + 70000);
  assert.equal(s.rest.end, T0 + 165000);
  assert.equal(W.restLeft(s.rest, T0 + 100000), 65000);
  s = W.addRest(s, 15, T0 + 100000);
  assert.equal(W.restLeft(s.rest, T0 + 100000), 80000);
  assert.equal(s.rest.total, 120000);
  s = W.skipRest(s);
  assert.equal(s.rest, null);
  assert.equal(W.fmtClock(65000), '1:05');
  assert.equal(W.fmtClock(400), '0:01');
});

test('niente recupero dopo l\'ultima serie dell\'allenamento', () => {
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s.items.forEach((it, i) => it.sets.forEach((_, j) => { if (!(i === 2 && j === 1)) s = W.completeSet(s, i, j, T0); }));
  assert.ok(s.rest);
  s = W.completeSet(s, 2, 1, T0 + 1);
  assert.equal(s.rest, null);
  assert.equal(W.isLastOpen(s), true);
  assert.equal(W.nextOpen(s, 0), -1);
});

test('volume = peso × ripetizioni delle sole serie completate', () => {
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s = W.completeSet(s, 0, 0, T0, { kg: 60, reps: 10 }); // 600
  s = W.completeSet(s, 0, 1, T0, { kg: 62.5, reps: 8 }); // 500
  s = W.editSet(s, 0, 2, { kg: 100, reps: 10 }); // non completata: non conta
  s = W.completeSet(s, 1, 0, T0, { reps: 45 }); // a tempo: non conta
  s = W.completeSet(s, 2, 0, T0, { reps: 15 }); // corpo libero: 0 kg
  s = W.skipSet(s, 2, 1);
  assert.equal(W.sessionVolume(s), 1100);
  const sum = W.summary(W.finishSession(s, T0 + 45 * 60000));
  assert.equal(sum.done, 4);
  assert.equal(sum.skip, 1);
  assert.equal(sum.todo, 2);
  assert.equal(sum.volume, 1100);
  assert.equal(sum.min, 45);
  assert.equal(sum.perEx[0].maxKg, 62.5);
  assert.equal(sum.perEx[2].maxReps, 15);
});

test('righe per il registro del giorno', () => {
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s = W.completeSet(s, 0, 0, T0, { kg: 60, reps: 10 });
  s = W.completeSet(s, 0, 1, T0, { kg: 60, reps: 10 });
  s = W.completeSet(s, 0, 2, T0, { kg: 65, reps: 8 });
  s = W.completeSet(s, 1, 0, T0, { reps: 40 });
  const rows = W.toActSets(s);
  assert.deepEqual(rows[0], { n: s.items[0].name, s: 2, r: 10, kg: 60 });
  assert.deepEqual(rows[1], { n: s.items[0].name, s: 1, r: 8, kg: 65 });
  assert.deepEqual(rows[2], { n: s.items[1].name, s: 1, r: 0, kg: 0, sec: 40 });
  assert.equal(rows.length, 3);
});

test('salvataggio a ogni serie e ripresa dopo la chiusura dell\'app', async () => {
  const kv = memKV();
  const st = W.createSessionStore(kv);
  assert.equal(await st.loadActive(), null);
  let s = W.startSession(plan(), LIB, [], T0, 'w');
  s = W.completeSet(s, 0, 0, T0 + 1000, { kg: '42,5', reps: 9 });
  await st.saveActive(s);
  // "riapro l'app": nuovo store sugli stessi dati
  const st2 = W.createSessionStore(kv);
  const r = await st2.loadActive();
  assert.deepEqual(r, s);
  assert.equal(r.items[0].sets[0].kg, 42.5);
  assert.equal(W.restLeft(r.rest, T0 + 31000), 60000);
  // fine: va nello storico e non è più in corso
  await st2.addHistory(W.finishSession(r, T0 + 5000));
  await st2.clearActive();
  const st3 = W.createSessionStore(kv);
  assert.equal(await st3.loadActive(), null);
  const h = await st3.loadHistory();
  assert.equal(h.length, 1);
  assert.equal(h[0].end, T0 + 5000);
  assert.equal(h[0].rest, null);
});

/* ---------- Fase 4: progressi ---------- */
const DAY = 86400000;
function sessAt(t, panca, piegamenti, id) {
  let s = W.startSession(plan(), LIB, [], t, id);
  panca.forEach((v, j) => { s = W.completeSet(s, 0, j, t, { kg: v[0], reps: v[1] }); });
  (piegamenti || []).forEach((r, j) => { s = W.completeSet(s, 2, j, t, { reps: r }); });
  return W.finishSession(s, t + 3600000);
}
const MON = new Date(2026, 11, 7, 18, 0).getTime(); // lunedì 7 dicembre 2026

test('storico di un esercizio con pesi, ripetizioni e volume', () => {
  const a = sessAt(MON, [[60, 10], [62.5, 8]], [12, 10], 'a');
  const b = sessAt(MON + 3 * DAY, [[65, 6]], [], 'b');
  const log = W.exerciseLog([b, a], 'panca-piana');
  assert.deepEqual(log.map((e) => e.id), ['a', 'b']);
  assert.equal(log[0].maxKg, 62.5);
  assert.equal(log[0].vol, 1100);
  assert.deepEqual(log[0].sets, [{ kg: 60, reps: 10 }, { kg: 62.5, reps: 8 }]);
  assert.equal(log[1].vol, 390);
  // sessione non finita o senza serie fatte: esclusa
  const open = W.startSession(plan(), LIB, [], MON, 'x');
  assert.equal(W.exerciseLog([open], 'panca-piana').length, 0);
});

test('record: peso massimo, volume massimo, ripetizioni a corpo libero', () => {
  const a = sessAt(MON, [[60, 10], [62.5, 8]], [12, 10], 'a');
  const b = sessAt(MON + 3 * DAY, [[65, 6]], [15], 'b');
  const r = W.records([a, b], 'panca-piana');
  assert.deepEqual(r.maxKg, { v: 65, t: MON + 3 * DAY, id: 'b' });
  assert.deepEqual(r.maxVol, { v: 1100, t: MON, id: 'a' });
  assert.equal(r.n, 2);
  const bw = W.records([a, b], 'piegamenti');
  assert.equal(bw.bw, true);
  assert.equal(bw.maxReps.v, 15);
  assert.equal(bw.maxKg.v, 0);
  assert.equal(W.records([a], 'squat'), null);
});

test('esercizi fatti e allenamenti a settimana', () => {
  const a = sessAt(MON, [[60, 10]], [12], 'a');
  const b = sessAt(MON + 2 * DAY, [[60, 10]], [], 'b');
  const c = sessAt(MON - 7 * DAY, [[50, 10]], [], 'c');
  const d = sessAt(MON - 30 * DAY, [[50, 10]], [], 'd');
  const ex = W.exercisesDone([a, b, c, d]);
  assert.deepEqual(ex.map((e) => [e.exId, e.n]), [['panca-piana', 4], ['piegamenti', 1]]);
  assert.equal(W.weekStart(MON + 6 * DAY + 3600000), new Date(2026, 11, 7).getTime()); // domenica sera → lunedì
  const w = W.weekly([a, b, c, d], MON + 4 * DAY, 4);
  assert.deepEqual(w.map((x) => x.n), [0, 0, 1, 2]);
  assert.equal(w[3].start, new Date(2026, 11, 7).getTime());
});

test('nuovi record rispetto allo storico (la prima volta non conta)', () => {
  const a = sessAt(MON, [[60, 10], [60, 10]], [12], 'a');
  const b = sessAt(MON + DAY, [[62.5, 10], [60, 10]], [14], 'b');
  const prs = W.prsOf(b, [a]);
  assert.deepEqual(prs.map((x) => [x.exId, x.k, x.v]), [['panca-piana', 'kg', 62.5], ['panca-piana', 'vol', 1225], ['piegamenti', 'reps', 14]]);
  assert.deepEqual(W.prsOf(a, []), []);
});

test('modificare o eliminare la scheda non cambia lo storico; eliminare una sessione sì', async () => {
  const kv = memKV(); const st = W.createSessionStore(kv);
  let p = plan();
  const a = sessAt(MON, [[60, 10]], [], 'a');
  await st.addHistory(a);
  await st.addHistory(sessAt(MON + DAY, [[61, 10]], [], 'b'));
  p = C.renamePlan(C.removeItem(p, p.items[0].uid), 'Cambiata');
  const ps = C.createPlanStore(kv); await ps.put(p); await ps.remove(p.id);
  const st2 = W.createSessionStore(kv); const h = await st2.loadHistory();
  assert.equal(h.length, 2);
  assert.equal(h[1].planName, 'Push');
  assert.equal(W.records(h, 'panca-piana').maxKg.v, 61);
  await st2.removeHistory('b');
  const h2 = await W.createSessionStore(kv).loadHistory();
  assert.deepEqual(h2.map((x) => x.id), ['a']);
});

test('confronto ultime 4 settimane: volume totale e carico', () => {
  const NOW = MON + 20 * DAY;
  const old = sessAt(NOW - 40 * DAY, [[60, 10], [60, 10]], [10], 'o'); // periodo precedente: 1200 kg
  const nw = sessAt(NOW - 5 * DAY, [[75, 10], [75, 10]], [12], 'n'); // attuale: 1500 kg
  const nw2 = sessAt(NOW - 2 * DAY, [[60, 5]], [], 'n2'); // attuale: 300 kg
  const tooOld = sessAt(NOW - 80 * DAY, [[10, 10]], [], 'x');
  const c = W.periodCompare([nw2, nw, old, tooOld], NOW, 28);
  assert.equal(c.cur.n, 2); assert.equal(c.prev.n, 1);
  assert.equal(c.cur.vol, 1800); assert.equal(c.prev.vol, 1200);
  assert.equal(c.vol, 50);
  // panca 60 → 75 kg = +25%; piegamenti 10 → 12 rip = +20% → media 22,5%
  assert.equal(c.load, 22.5);
  assert.equal(c.loadN, 2);
  assert.equal(c.since, 80);
  // senza periodo precedente niente percentuali
  const d = W.periodCompare([nw], NOW, 28);
  assert.equal(d.vol, null); assert.equal(d.load, null); assert.equal(d.since, 5);
  assert.equal(W.periodCompare([], NOW).since, null);
});
