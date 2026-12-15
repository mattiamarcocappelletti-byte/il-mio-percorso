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
