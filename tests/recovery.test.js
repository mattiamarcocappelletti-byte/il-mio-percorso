/* Test della mappa del recupero (v2.24). Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LIB = require('../js/exlib.js');
const R = require('../js/recovery.js');

const H = 3600 * 1000;
const NOW = Date.UTC(2026, 11, 15, 20);
const sets = (n, st = 'done') => Array.from({ length: n }, () => ({ kg: 50, reps: 8, st }));
const sess = (hoursAgo, items) => ({ id: 's' + hoursAgo, start: NOW - hoursAgo * H - H, end: NOW - hoursAgo * H, items });

test('senza allenamenti: tutto riposato, nessun ideale forzato a recupero', () => {
  const st = R.compute([], LIB, NOW);
  assert.equal(st.sessions, 0);
  assert.ok(st.groups.every((g) => g.state === 'none' && g.rec === 1));
  assert.deepEqual(Object.keys(st.muscles), []);
});

test('petto allenato 12 h fa: petto in recupero, secondari meno, gambe pronte', () => {
  const st = R.compute([sess(12, [{ exId: 'panca-piana', g: 'petto', sets: sets(4) }])], LIB, NOW);
  const petto = st.muscles.petto, tric = st.muscles.tricipiti;
  assert.ok(Math.abs(petto.rec - 12 / 48) < 1e-9, 'petto 4 serie → 48 h');
  assert.ok(tric.rec > petto.rec, 'il secondario recupera prima');
  assert.equal(st.groups.find((g) => g.k === 'petto').state, 'rec');
  assert.equal(st.groups.find((g) => g.k === 'gambe').state, 'none');
  assert.ok(!st.ideal.includes('petto'));
  assert.ok(st.ideal.includes('gambe') || st.ideal.includes('schiena'));
});

test('serie saltate non contano; oltre 14 giorni ignorato', () => {
  const st = R.compute([sess(5, [{ exId: 'squat', g: 'gambe', sets: sets(3, 'skip') }]), sess(24 * 20, [{ exId: 'panca-piana', g: 'petto', sets: sets(4) }])], LIB, NOW);
  assert.equal(st.sessions, 0);
  assert.equal(st.muscles.quadricipiti, undefined);
});

test('tante serie allungano il recupero; vale la sessione più faticosa', () => {
  const pochi = R.compute([sess(30, [{ exId: 'squat', g: 'gambe', sets: sets(3) }])], LIB, NOW).muscles.quadricipiti;
  const tanti = R.compute([sess(30, [{ exId: 'squat', g: 'gambe', sets: sets(9) }])], LIB, NOW).muscles.quadricipiti;
  assert.ok(tanti.rec < pochi.rec);
  const due = R.compute([sess(60, [{ exId: 'squat', g: 'gambe', sets: sets(4) }]), sess(10, [{ exId: 'squat', g: 'gambe', sets: sets(2) }])], LIB, NOW).muscles.quadricipiti;
  assert.equal(due.last, NOW - 10 * H);
  assert.ok(due.rec < 0.3);
});

test('dopo il tempo di recupero il gruppo è pronto e il colore va dal rosso al verde', () => {
  const st = R.compute([sess(80, [{ exId: 'panca-piana', g: 'petto', sets: sets(4) }])], LIB, NOW);
  assert.equal(st.groups.find((g) => g.k === 'petto').state, 'ready');
  assert.equal(R.heatColor(0), 'rgb(239,68,68)');
  assert.equal(R.heatColor(1), 'rgb(34,197,94)');
});

test('scheda consigliata: quella con gli esercizi dei gruppi pronti', () => {
  const st = R.compute([sess(12, [{ exId: 'panca-piana', g: 'petto', sets: sets(4) }])], LIB, NOW);
  const plans = [{ id: 'a', name: 'Petto', items: [{ exId: 'panca-piana' }, { exId: 'croci-cavi' }] }, { id: 'b', name: 'Gambe', items: [{ exId: 'squat' }, { exId: 'leg-press' }] }, { id: 'c', name: 'Vuota', items: [] }];
  assert.equal(R.bestPlan(plans, st, LIB).id, 'b');
});
