/* Test della libreria "Schede di allenamento". Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LIB = require('../js/exlib.js');
const C = require('../js/schede-calc.js');

const GRUPPI = ['petto', 'spalle', 'bicipiti', 'tricipiti', 'schiena', 'gambe', 'addominali', 'avambracci'];

test('ci sono tutti gli 8 gruppi, ognuno con almeno 6 esercizi', () => {
  assert.deepEqual(Object.keys(LIB.GROUPS), GRUPPI);
  for (const g of GRUPPI) {
    const n = LIB.EXERCISES.filter((e) => e.g === g).length;
    assert.ok(n >= 6, g + ' ha solo ' + n + ' esercizi');
  }
});

test('ogni esercizio ha tutti i campi e valori validi', () => {
  const ids = new Set();
  for (const e of LIB.EXERCISES) {
    const w = 'esercizio ' + e.id;
    assert.ok(/^[a-z0-9-]+$/.test(e.id), w + ': id non valido');
    assert.ok(!ids.has(e.id), w + ': id duplicato'); ids.add(e.id);
    assert.ok(LIB.GROUPS[e.g], w + ': gruppo sconosciuto');
    assert.ok(e.n && e.n.length > 2, w + ': nome mancante');
    assert.ok(LIB.MUSCLES[e.pri], w + ': muscolo principale sconosciuto');
    assert.ok(Array.isArray(e.sec) && e.sec.every((m) => LIB.MUSCLES[m] && m !== e.pri), w + ': secondari non validi');
    assert.ok(e.eq.length && e.eq.every((k) => LIB.EQUIP[k]), w + ': attrezzatura non valida');
    assert.ok(Number.isInteger(e.s) && e.s >= 1 && e.s <= 6, w + ': serie');
    assert.ok(typeof e.r === 'string' && /\d/.test(e.r), w + ': ripetizioni');
    assert.ok(e.rec >= 30 && e.rec <= 300, w + ': recupero');
    assert.ok(e.tec.length >= 2 && e.tec.every((t) => t.length > 10), w + ': tecnica');
    assert.ok(e.err.length >= 2, w + ': errori da evitare');
    assert.equal(typeof e.bw, 'boolean'); assert.equal(typeof e.t, 'boolean');
  }
});

test('ricerca: ignora maiuscole e accenti, cerca anche per muscolo e attrezzatura', () => {
  const nomi = (r) => r.map((e) => e.id);
  assert.ok(nomi(C.filterExercises(LIB, { q: 'PANCA piana' })).includes('panca-piana'));
  assert.ok(nomi(C.filterExercises(LIB, { q: 'trazióni' })).includes('trazioni'));
  const fem = C.filterExercises(LIB, { q: 'femorali' });
  assert.ok(fem.some((e) => e.pri === 'femorali'));
  assert.equal(C.filterExercises(LIB, { q: 'xyz inesistente' }).length, 0);
});

test('filtro per gruppo e attrezzatura', () => {
  const r = C.filterExercises(LIB, { g: 'petto', eq: 'manubri' });
  assert.ok(r.length >= 2);
  assert.ok(r.every((e) => e.g === 'petto' && e.eq.includes('manubri')));
  assert.equal(C.filterExercises(LIB, { g: 'petto' }).length, LIB.EXERCISES.filter((e) => e.g === 'petto').length);
});

test('attrezzature di un gruppo: solo quelle usate, in ordine', () => {
  const eq = C.equipmentOf(LIB, 'petto');
  assert.ok(eq.includes('bilanciere') && eq.includes('cavi'));
  assert.ok(!eq.includes('kettlebell'));
  for (const k of eq) assert.ok(C.filterExercises(LIB, { g: 'petto', eq: k }).length > 0);
});

test('formato del recupero', () => {
  assert.equal(C.fmtRest(45), '45 s');
  assert.equal(C.fmtRest(60), '1 min');
  assert.equal(C.fmtRest(90), '1:30 min');
  assert.equal(C.fmtRest(150), '2:30 min');
});

test('ricerca: trattini e spazi sono equivalenti', () => {
  for (const q of ['push-down', 'push down', 'PUSH–DOWN']) {
    assert.ok(C.filterExercises(LIB, { q }).some((e) => e.id === 'pushdown-cavi'), q);
  }
});

test('ricerca anche per nomi alternativi (es. inglesi)', () => {
  const ids = (q) => C.filterExercises(LIB, { q }).map((e) => e.id);
  assert.ok(ids('reverse fly').includes('reverse-fly-macchina'));
  assert.ok(ids('reverse fly').includes('alzate-posteriori'));
  assert.ok(ids('deadlift').includes('stacco-terra'));
  assert.ok(ids('military press').includes('lento-avanti'));
  for (const e of LIB.EXERCISES) if (e.alt) assert.ok(Array.isArray(e.alt) && e.alt.every((a) => typeof a === 'string' && a.length > 1), e.id);
});
