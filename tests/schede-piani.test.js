/* Test delle schede personalizzate (Fase 2). Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LIB = require('../js/exlib.js');
const C = require('../js/schede-calc.js');

const ex = (id) => LIB.byId(id);
const libSnapshot = JSON.stringify(LIB.EXERCISES);

function memKV() {
  const data = {};
  return { data, async getKV(k, d) { return k in data ? JSON.parse(data[k]) : d; }, async setKV(k, v) { data[k] = JSON.stringify(v); } };
}

test('crea una scheda con nome pulito', () => {
  const p = C.makePlan('  Push   day  ', 1000, 'p1');
  assert.deepEqual(p, { id: 'p1', name: 'Push day', created: 1000, updated: 1000, items: [] });
  assert.equal(C.makePlan('   ').name, 'Nuova scheda');
  assert.equal(C.cleanName('x'.repeat(80)).length, 40);
});

test('aggiunge esercizi con i valori della libreria, come copia', () => {
  let p = C.makePlan('A', 1);
  p = C.addItems(p, [ex('panca-piana'), ex('croci-cavi')], 2);
  assert.equal(p.items.length, 2);
  assert.deepEqual([p.items[0].exId, p.items[0].s, p.items[0].r, p.items[0].rec], ['panca-piana', 4, '6-10', 120]);
  assert.equal(p.updated, 2);
  assert.notEqual(p.items[0].uid, p.items[1].uid);
});

test('modifica serie, ripetizioni e recupero senza alterare la libreria', () => {
  let p = C.addItems(C.makePlan('A'), [ex('panca-piana')]);
  const id = p.items[0].uid;
  p = C.updateItem(p, id, { s: 5, r: ' 5 – 8 ', rec: 135 });
  assert.deepEqual([p.items[0].s, p.items[0].r, p.items[0].rec], [5, '5-8', 135]);
  p = C.updateItem(p, id, { s: 99, rec: -10 });
  assert.equal(p.items[0].s, 10); assert.equal(p.items[0].rec, 0);
  p = C.updateItem(p, id, { s: 0, rec: 9999, r: 'tante' });
  assert.equal(p.items[0].s, 1); assert.equal(p.items[0].rec, 600); assert.equal(p.items[0].r, '5-8', 'ripetizioni senza numeri ignorate');
  assert.equal(ex('panca-piana').s, 4); assert.equal(ex('panca-piana').r, '6-10'); assert.equal(ex('panca-piana').rec, 120);
  assert.equal(JSON.stringify(LIB.EXERCISES), libSnapshot, 'la libreria non deve cambiare');
});

test('rimuove e riordina gli esercizi', () => {
  let p = C.addItems(C.makePlan('A'), [ex('squat'), ex('leg-press'), ex('leg-curl')]);
  const [a, b, c] = p.items.map((i) => i.uid);
  p = C.moveItem(p, c, -1);
  assert.deepEqual(p.items.map((i) => i.uid), [a, c, b]);
  assert.equal(C.moveItem(p, a, -1), p, 'il primo non sale');
  assert.equal(C.moveItem(p, b, 1), p, "l'ultimo non scende");
  p = C.removeItem(p, c);
  assert.deepEqual(p.items.map((i) => i.uid), [a, b]);
});

test('la scheda originale resta intatta (funzioni immutabili)', () => {
  const p = C.addItems(C.makePlan('A'), [ex('squat')]);
  const before = JSON.stringify(p);
  C.updateItem(p, p.items[0].uid, { s: 9 }); C.removeItem(p, p.items[0].uid); C.renamePlan(p, 'B');
  assert.equal(JSON.stringify(p), before);
});

test('rinomina: nome vuoto non accettato', () => {
  const p = C.makePlan('A', 1);
  assert.equal(C.renamePlan(p, '  Gambe  ', 5).name, 'Gambe');
  assert.equal(C.renamePlan(p, '   '), p);
});

test('duplica: copia indipendente con nome nuovo', () => {
  const p = C.addItems(C.makePlan('Push'), [ex('panca-piana'), ex('pushdown-cavi')]);
  const d = C.duplicatePlan(p, ['Push']);
  assert.notEqual(d.id, p.id);
  assert.equal(d.name, 'Push (copia)');
  assert.deepEqual(d.items.map((i) => i.exId), p.items.map((i) => i.exId));
  assert.ok(d.items.every((it, k) => it.uid !== p.items[k].uid));
  const d2 = C.updateItem(d, d.items[0].uid, { s: 7 });
  assert.equal(p.items[0].s, 4, "modificare la copia non tocca l'originale");
  assert.equal(d2.items[0].s, 7);
  assert.equal(C.copyName('Push (copia)', ['Push', 'Push (copia)']), 'Push (copia 2)');
});

test('normalizza dati salvati rovinati', () => {
  const out = C.normalizePlans([null, { name: 'senza id' }, { id: 'p', name: '', items: [{ exId: 'squat', s: '50', r: '', rec: 'x' }, { s: 3 }] }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].name, 'Scheda');
  assert.deepEqual([out[0].items.length, out[0].items[0].s, out[0].items[0].r, out[0].items[0].rec], [1, 10, '10', 0]);
  assert.deepEqual(C.normalizePlans('rotto'), []);
});

test('salvataggio: crea, modifica, elimina e rilegge', async () => {
  const kv = memKV();
  const st = C.createPlanStore(kv);
  assert.deepEqual(await st.load(), []);
  const p = C.addItems(C.makePlan('Pull'), [ex('trazioni')]);
  await st.put(p);
  await st.put(C.makePlan('Legs'));
  await st.put(C.renamePlan(p, 'Pull pesante'));
  const st2 = C.createPlanStore(kv);
  const list = await st2.load();
  assert.deepEqual(list.map((x) => x.name), ['Legs', 'Pull pesante']);
  assert.equal(st2.get(p.id).items[0].exId, 'trazioni');
  await st2.remove(p.id);
  assert.deepEqual((await C.createPlanStore(kv).load()).map((x) => x.name), ['Legs']);
});

test('gruppi di una scheda', () => {
  const p = C.addItems(C.makePlan('A'), [ex('panca-piana'), ex('pushdown-cavi'), ex('croci-cavi')]);
  assert.deepEqual(C.planGroups(p, LIB), ['petto', 'tricipiti']);
});
