'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const C = require('../js/fooddb-core.js');
C.setSynonyms(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/synonyms.json'), 'utf8')));
const usdaList = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/usda-list.json'), 'utf8'));

test('sinonimi: parole italiane trovano i nomi USDA in inglese', () => {
  const recs = usdaList.map((f) => C.fromUsda(f));
  const r = C.search('petto di pollo', [recs]);
  assert.strictEqual(r[0].name, 'Chicken, broilers or fryers, breast, meat only, raw');
  assert.strictEqual(C.search('mela', [recs])[0].id, 'usda:2346384');
  assert.strictEqual(C.search('carote', [recs]).length, 0);
});

test('verifica: scarta valori incoerenti e senza provenienza', () => {
  const [ok, apple, bad] = usdaList.map((f) => C.fromUsda(f));
  assert.ok(C.verify(ok).ok);
  assert.ok(C.verify(apple).ok, 'energia Atwater (957) usata se manca la 208');
  assert.strictEqual(apple.kcal, 64);
  assert.strictEqual(apple.fib, 2.1);
  assert.ok(!C.verify(bad).ok);
  assert.ok(!C.verify(Object.assign({}, ok, { prov: null })).ok);
});

test('Open Food Facts v3: prodotto trovato e non trovato', () => {
  const j = { status: 'success', product: { code: '8001234567890', product_name_it: 'Yogurt greco', brands: 'Marca, Altra', quantity: '500 g',
    nutriments: { 'energy-kcal_100g': 97, proteins_100g: 9, carbohydrates_100g: 3.9, fat_100g: 5, fiber_100g: 0 }, last_modified_t: 1700000000 } };
  const r = C.parseOffV3(j, '2026-01-01T00:00:00Z');
  assert.strictEqual(r.id, 'off:8001234567890');
  assert.strictEqual(r.brand, 'Marca');
  assert.strictEqual(r.prov.source, 'off');
  assert.match(r.prov.license, /ODbL/);
  assert.strictEqual(r.prov.url, 'https://world.openfoodfacts.org/product/8001234567890');
  assert.ok(C.verify(r).ok);
  assert.strictEqual(C.parseOffV3({ status: 'failure', errors: [{}] }), null);
  assert.match(C.offProductUrl('800-123'), /\/api\/v3\/product\/800123\?/);
});

test('USDA: formato dettaglio (nutrient annidato) e codice a barre', () => {
  const r = C.fromUsda({ fdcId: 5, description: 'Greek yogurt', dataType: 'Branded', gtinUpc: '036632031234', brandOwner: 'Acme', servingSize: 170, servingSizeUnit: 'g',
    foodNutrients: [{ nutrient: { number: '208', unitName: 'kcal' }, amount: 59 }, { nutrient: { number: '203', unitName: 'g' }, amount: 10.3 }, { nutrient: { number: '204', unitName: 'g' }, amount: 0.4 }, { nutrient: { number: '205', unitName: 'g' }, amount: 3.6 }] });
  assert.strictEqual(r.kcal, 59);
  assert.strictEqual(r.serving, 170);
  assert.ok(C.sameBarcode(r.barcode, '0036632031234'));
  assert.ok(!C.sameBarcode('123', '124'));
});

test('Supabase: riga ↔ alimento conserva la provenienza', () => {
  const rec = C.fromUsda(usdaList[0]);
  const row = C.toRow(rec);
  assert.strictEqual(row.source, 'usda');
  assert.strictEqual(row.source_id, '171477');
  assert.match(row.attribution, /FoodData Central/);
  const back = C.fromRow(Object.assign({ created_at: 'x' }, row));
  assert.strictEqual(back.src, 'community');
  assert.strictEqual(back.prov.source, 'usda');
  assert.strictEqual(back.kcal, 120);
  assert.strictEqual(C.fromRow({ source: 'altro' }), null);
});

test('importatori: USDA e CREA producono pacchetti validi', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fdb-'));
  execFileSync('python3', ['-I', path.join(ROOT, 'tools/import_usda.py'), '--from-file', path.join(__dirname, 'fixtures/usda-list.json'), '--out', path.join(tmp, 'usda.json')]);
  const u = JSON.parse(fs.readFileSync(path.join(tmp, 'usda.json'), 'utf8'));
  assert.strictEqual(u.source, 'usda');
  assert.strictEqual(u.items.length, 2, 'il record incoerente viene scartato');
  const recs = C.fromDataset(u);
  assert.ok(recs.every((r) => C.verify(r).ok));
  // CREA: senza conferma della licenza non scrive nulla
  assert.throws(() => execFileSync('python3', ['-I', path.join(ROOT, 'tools/import_crea.py'), path.join(__dirname, 'fixtures/crea-sample.csv'), '--out', path.join(tmp, 'crea.json')], { stdio: 'pipe' }));
  assert.ok(!fs.existsSync(path.join(tmp, 'crea.json')));
  execFileSync('python3', ['-I', path.join(ROOT, 'tools/import_crea.py'), path.join(__dirname, 'fixtures/crea-sample.csv'), '--license-ok', '--version', 'CREA prova', '--out', path.join(tmp, 'crea.json')]);
  const c = JSON.parse(fs.readFileSync(path.join(tmp, 'crea.json'), 'utf8'));
  assert.strictEqual(c.items.length, 3);
  const cr = C.fromDataset(c);
  const olio = cr.find((r) => r.id === 'crea:004');
  assert.strictEqual(olio.f, 99.9, 'lipidi totali, non saturi');
  assert.strictEqual(olio.fib, 0, '"tr" = tracce = 0');
  assert.strictEqual(C.search('olio di oliva', [cr])[0].id, 'crea:004');
  assert.strictEqual(C.search('petto pollo', [cr])[0].prov.source, 'crea');
  // XLSX minimo costruito al volo
  const xl = path.join(tmp, 'crea.xlsx');
  execFileSync('python3', ['-I', '-c', `
import zipfile,sys
rows=[['Codice','Alimento','Energia (kcal)','Proteine (g)','Lipidi (g)','Carboidrati disponibili (g)','Fibra totale (g)'],['010','Pane integrale',224,7.5,1.3,48.5,6.5]]
ss=[]; idx={}
def cell(r,c,v):
    ref=chr(65+c)+str(r)
    if isinstance(v,str):
        if v not in idx: idx[v]=len(ss); ss.append(v)
        return '<c r="%s" t="s"><v>%d</v></c>'%(ref,idx[v])
    return '<c r="%s"><v>%s</v></c>'%(ref,v)
body=''.join('<row r="%d">%s</row>'%(i+1,''.join(cell(i+1,j,v) for j,v in enumerate(r))) for i,r in enumerate(rows))
ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
z=zipfile.ZipFile(sys.argv[1],'w')
z.writestr('xl/worksheets/sheet1.xml','<worksheet xmlns="%s"><sheetData>%s</sheetData></worksheet>'%(ns,body))
z.writestr('xl/sharedStrings.xml','<sst xmlns="%s">%s</sst>'%(ns,''.join('<si><t>%s</t></si>'%s for s in ss)))
z.close()`, xl]);
  execFileSync('python3', ['-I', path.join(ROOT, 'tools/import_crea.py'), xl, '--license-ok', '--out', path.join(tmp, 'crea2.json')]);
  const x = JSON.parse(fs.readFileSync(path.join(tmp, 'crea2.json'), 'utf8'));
  assert.deepStrictEqual(x.items[0].slice(0, 4), ['010', 'Pane integrale', '', 224]);
});

test('funzione Supabase: generata dal nucleo e aggiornata', () => {
  const built = execFileSync('python3', ['-I', '-c', 'import sys; sys.path.insert(0, sys.argv[1]); import build_edge; sys.stdout.write(build_edge.build())', path.join(ROOT, 'tools')]).toString();
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'supabase/functions/fitnut-food/index.ts'), 'utf8'), built, 'esegui python3 tools/build_edge.py');
});

/* La funzione Deno, eseguita con Deno e fetch finti */
function loadEdge(envVars, fetchImpl) {
  let handler = null;
  const ctx = {
    Deno: { env: { get: (k) => envVars[k] }, serve: (h) => { handler = h; } },
    fetch: fetchImpl, Response, Request, Headers, URL, console, setTimeout, clearTimeout,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'supabase/functions/fitnut-food/index.ts'), 'utf8').replace('// @ts-nocheck', ''), ctx);
  return handler;
}
const ORIGIN = 'https://mattiamarcocappelletti-byte.github.io';
const post = (body, origin) => new Request('https://x.supabase.co/functions/v1/fitnut-food', { method: 'POST', headers: { origin: origin || ORIGIN, 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4' }, body: JSON.stringify(body) });

test('funzione Supabase: USDA con chiave nascosta, salvataggio verificato alla fonte', async () => {
  const calls = [];
  const fake = async (url, opts) => {
    calls.push({ url: String(url), opts });
    if (String(url).includes('/foods/search')) return new Response(JSON.stringify({ foods: usdaList }), { status: 200 });
    if (String(url).includes('/api/v3/product/')) return new Response(JSON.stringify({ status: 'success', product: { code: '8001234567890', product_name: 'Yogurt', nutriments: { 'energy-kcal_100g': 97, proteins_100g: 9, carbohydrates_100g: 3.9, fat_100g: 5 } } }), { status: 200 });
    if (String(url).includes('/rest/v1/foods')) return new Response('', { status: 201 });
    return new Response('{}', { status: 404 });
  };
  const h = loadEdge({ USDA_API_KEY: 'k-segreta', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.service' }, fake);
  const r1 = await (await h(post({ action: 'usda_search', q: 'chicken breast' }))).json();
  assert.strictEqual(r1.foods.length, 2, 'scarta il record incoerente');
  assert.strictEqual(calls[0].opts.headers['X-Api-Key'], 'k-segreta');
  assert.ok(!JSON.stringify(r1).includes('k-segreta'), 'la chiave non esce mai');
  await h(post({ action: 'usda_search', q: 'chicken breast' }));
  assert.strictEqual(calls.filter((c) => c.url.includes('/foods/search')).length, 1, 'seconda ricerca uguale dalla cache');

  const r2 = await (await h(post({ action: 'save', source: 'off', id: '8001234567890' }))).json();
  assert.deepStrictEqual(r2, { saved: true });
  const off = calls.find((c) => c.url.includes('/api/v3/product/8001234567890'));
  assert.match(off.opts.headers['User-Agent'], /IlMioPercorso/);
  const up = calls.find((c) => c.url.includes('/rest/v1/foods?on_conflict=source,source_id'));
  const row = JSON.parse(up.opts.body)[0];
  assert.strictEqual(row.source, 'off');
  assert.match(row.license, /ODbL/);
  assert.strictEqual(up.opts.headers.Authorization, 'Bearer eyJ.service');

  const bad = await (await h(post({ action: 'save', source: 'crea', id: '1' }))).json();
  assert.strictEqual(bad.saved, false);
  const forb = await h(post({ action: 'usda_search', q: 'x' }, 'https://altro.sito'));
  assert.strictEqual(forb.status, 403);
});

test('funzione Supabase: senza chiave USDA risponde 503, limite di richieste', async () => {
  const h = loadEdge({}, async () => new Response('{}'));
  assert.strictEqual((await h(post({ action: 'usda_search', q: 'apple' }))).status, 503);
  let last;
  for (let i = 0; i < 62; i++) last = await h(post({ action: 'nulla' }));
  assert.strictEqual(last.status, 429);
});

test('importatore: dati uguali → file non riscritto', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fdb-'));
  const out = path.join(tmp, 'usda.json');
  const run = () => execFileSync('python3', ['-I', path.join(ROOT, 'tools/import_usda.py'), '--from-file', path.join(__dirname, 'fixtures/usda-list.json'), '--out', out]).toString();
  run();
  const first = fs.readFileSync(out, 'utf8');
  assert.match(run(), /Nessun cambiamento/);
  assert.strictEqual(fs.readFileSync(out, 'utf8'), first);
});

test('illustrazioni: piselli e cicoria', () => {
  global.window = {};
  require('../js/pics.js');
  const P = global.window.PICS;
  assert.strictEqual(P.forFood('Piselli stufati con cipolla'), 'piselli');
  assert.strictEqual(P.forFood('Cicoria Aglio E Peperoncino'), 'spinaci');
  assert.strictEqual(P.forFood('Peperoni ripieni'), 'peperoni');
  assert.ok(fs.existsSync(path.join(ROOT, 'icons/pics/piselli.webp')));
});
