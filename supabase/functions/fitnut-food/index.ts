// @ts-nocheck
// File generato da tools/build_edge.py: non modificarlo a mano.
/* Banche dati alimentari: funzioni pure, condivise tra app (browser), test (Node) e funzione Supabase (Deno).
   Fonti ammesse: Open Food Facts (API v3), USDA FoodData Central, CREA. Nessun servizio a pagamento.
   Ogni alimento porta con sé la provenienza (fonte, licenza, link, data) per le attribuzioni. */
(function (root) {
  'use strict';

  const SOURCES = {
    off: {
      name: 'Open Food Facts',
      license: 'Open Database License (ODbL) 1.0 · contenuti DbCL 1.0 · immagini CC BY-SA 3.0',
      licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
      home: 'https://world.openfoodfacts.org',
      attribution: 'Dati da Open Food Facts (openfoodfacts.org), licenza ODbL',
      shareAlike: true,
    },
    usda: {
      name: 'USDA FoodData Central',
      license: 'CC0 1.0 (pubblico dominio)',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      home: 'https://fdc.nal.usda.gov',
      attribution: 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central (fdc.nal.usda.gov)',
      shareAlike: false,
    },
    crea: {
      name: 'CREA – Tabelle di composizione degli alimenti',
      license: 'Secondo le condizioni d\'uso del CREA, con citazione della fonte',
      licenseUrl: 'https://www.alimentinutrizione.it/tabelle-nutrizionali',
      home: 'https://www.alimentinutrizione.it',
      attribution: 'CREA – Centro di ricerca Alimenti e Nutrizione, Tabelle di composizione degli alimenti',
      shareAlike: false,
    },
  };

  const STOP = new Set(['di', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'al', 'alla', 'allo', 'ai', 'agli', 'alle', 'con', 'e', 'ed', 'in', 'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'una', 'uno', 'da', 'per', 'a', 'of', 'the', 'and', 'with']);

  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; };
  const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  const norm = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ' ');
  const stem = (w) => (w.length > 4 ? w.replace(/(i|e|a|o|s)$/, '') : w);
  function words(s) { return norm(s).split(/[^a-z0-9%]+/).filter((w) => w && !STOP.has(w)); }

  /* Codici a barre: solo cifre, 8–14 (EAN-8, UPC-A, EAN-13, GTIN-14). Confronto senza zeri iniziali. */
  function cleanBarcode(code) { const c = String(code == null ? '' : code).replace(/\D/g, ''); return c.length >= 6 && c.length <= 14 ? c : ''; }
  function sameBarcode(a, b) { const x = cleanBarcode(a).replace(/^0+/, ''), y = cleanBarcode(b).replace(/^0+/, ''); return !!x && x === y; }

  /* Sinonimi: gruppi di parole equivalenti (anche italiano → inglese per i nomi USDA) */
  let SYN = new Map();
  function setSynonyms(data) {
    SYN = new Map();
    ((data && data.groups) || []).forEach((g) => {
      const list = g.map((x) => norm(x).trim()).filter(Boolean);
      list.forEach((w) => { const cur = SYN.get(w) || new Set(); list.forEach((o) => cur.add(o)); SYN.set(w, cur); });
    });
    return SYN.size;
  }
  /* "petto di pollo" → [["petto","breast"],["pollo","chicken"]]: ogni gruppo deve comparire */
  function expandQuery(q) {
    return words(q).map((w) => {
      const alts = new Set([w, stem(w)]);
      [w, stem(w)].forEach((k) => (SYN.get(k) || []).forEach((s) => alts.add(s)));
      // sinonimi di più parole ("pane integrale") restano frasi intere
      return Array.from(alts).filter(Boolean);
    });
  }
  function haystack(rec) { return ' ' + norm([rec.name, rec.brand, rec.alt, (rec.synonyms || []).join(' ')].filter(Boolean).join(' ')).replace(/[^a-z0-9%]+/g, ' ') + ' '; }
  function wordHit(h, alt) {
    if (alt.includes(' ')) return h.includes(' ' + alt);
    if (alt.length <= 3) return h.includes(' ' + alt + ' ') || h.includes(' ' + alt + 's ');
    return h.includes(' ' + alt);
  }
  function matches(rec, groups) { if (!groups.length) return false; const h = rec._h || (rec._h = haystack(rec)); return groups.every((alts) => alts.some((a) => wordHit(h, a))); }

  const SRC_RANK = { crea: 0, local: 1, community: 2, usda: 3, off: 4 };
  /* Punteggio: nome che inizia con la prima parola, nomi corti, crudo/fresco, fonte più affidabile */
  function score(rec, groups) {
    const n = ' ' + norm(rec.name).replace(/[^a-z0-9%]+/g, ' ');
    let s = 0;
    if (groups[0] && groups[0].some((a) => n.startsWith(' ' + a))) s += 30;
    groups.forEach((alts) => { if (alts.some((a) => wordHit(n + ' ', a))) s += 10; });
    s -= Math.min(25, n.length / 6);
    if (/\b(raw|crudo|cruda|fresco|fresca)\b/.test(n)) s += 6;
    s -= (SRC_RANK[rec.src] || 0) * 2;
    return s;
  }
  function search(q, lists, limit) {
    const groups = expandQuery(q);
    if (!groups.length) return [];
    const out = [];
    const seen = new Set();
    lists.forEach((list) => (list || []).forEach((rec) => {
      if (!rec || !matches(rec, groups)) return;
      const k = rec.barcode ? 'bc:' + cleanBarcode(rec.barcode).replace(/^0+/, '') : rec.id;
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ rec, s: score(rec, groups) });
    }));
    out.sort((a, b) => b.s - a.s);
    return out.slice(0, limit || 40).map((x) => x.rec);
  }

  /* Controllo di qualità: valori per 100 g/ml completi e credibili */
  function verify(rec) {
    const why = [];
    if (!rec || !rec.name || String(rec.name).trim().length < 2) why.push('nome mancante');
    ['kcal', 'p', 'c', 'f'].forEach((k) => { if (rec == null || rec[k] == null || !isFinite(rec[k]) || rec[k] < 0) why.push('manca ' + k); });
    if (!why.length) {
      const sum = rec.p + rec.c + rec.f;
      if (rec.kcal > 930) why.push('calorie oltre 930 per 100 g');
      if (rec.p > 100 || rec.c > 100 || rec.f > 100 || sum > 102) why.push('macro oltre 100 g');
      if (rec.fib != null && (rec.fib < 0 || rec.fib > 100)) why.push('fibre fuori scala');
      const macro = 4 * rec.p + 4 * rec.c + 9 * rec.f;
      if (sum > 3 && Math.abs(rec.kcal - macro) > Math.max(60, rec.kcal * 0.35)) why.push('calorie incoerenti con i macro');
    }
    if (!rec || !rec.prov || !rec.prov.source || !SOURCES[rec.prov.source]) why.push('provenienza mancante');
    return { ok: !why.length, why };
  }

  function prov(source, id, url, extra) {
    const S = SOURCES[source];
    return Object.assign({ source, id: String(id), url, license: S.license, licenseUrl: S.licenseUrl, attribution: S.attribution }, extra || {});
  }

  /* -------- Open Food Facts API v3: /api/v3/product/{barcode} -------- */
  const OFF_FIELDS = 'code,product_name,product_name_it,generic_name_it,brands,nutriments,serving_quantity,image_front_small_url,image_front_thumb_url,countries_tags,last_modified_t,nutrition_data_per,quantity';
  function offProductUrl(code, host) { return (host || 'https://world.openfoodfacts.org') + '/api/v3/product/' + encodeURIComponent(cleanBarcode(code)) + '?lc=it&cc=it&fields=' + OFF_FIELDS; }
  function fromOff(p, retrieved) {
    if (!p) return null;
    const code = cleanBarcode(p.code);
    if (!code) return null;
    const n = p.nutriments || {};
    let kcal = num(n['energy-kcal_100g']);
    if (kcal == null && num(n.energy_100g) != null) kcal = num(n.energy_100g) / 4.184;
    const name = String(p.product_name_it || p.product_name || '').trim();
    const liquid = /\b(ml|cl|l)\b/i.test(String(p.quantity || '')) || p.nutrition_data_per === '100ml';
    return {
      id: 'off:' + code, src: 'off', barcode: code, name, brand: String(p.brands || '').split(',')[0].trim(),
      alt: String(p.generic_name_it || '').trim(),
      kcal: kcal == null ? null : Math.round(kcal), p: r1(num(n.proteins_100g)), c: r1(num(n.carbohydrates_100g)), f: r1(num(n.fat_100g)), fib: r1(num(n.fiber_100g)),
      um: liquid ? 'ml' : 'g', serving: num(p.serving_quantity) || undefined,
      img: p.image_front_small_url || p.image_front_thumb_url || '',
      it: (p.countries_tags || []).includes('en:italy'),
      prov: prov('off', code, 'https://world.openfoodfacts.org/product/' + code, { retrieved: retrieved || new Date().toISOString(), modified: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString() : undefined }),
    };
  }
  /* Risposta v3: {status:'success'|'success_with_warnings'|'failure', product:{…}} */
  function parseOffV3(json, retrieved) {
    if (!json || !/^success/.test(String(json.status || '')) || !json.product) return null;
    return fromOff(json.product, retrieved);
  }

  /* -------- USDA FoodData Central (API e importazione) -------- */
  // numeri nutriente FDC: energia kcal 208 (o Atwater 957/958), kJ 268, proteine 203, grassi 204, carboidrati 205, fibre 291
  const USDA_NUM = { kcal: ['208', '957', '958'], kj: ['268'], p: ['203'], f: ['204'], c: ['205'], fib: ['291'] };
  function usdaNutrients(list) {
    const by = {};
    (list || []).forEach((x) => {
      const nn = String(x.number || x.nutrientNumber || (x.nutrient && x.nutrient.number) || '');
      const unit = String(x.unitName || (x.nutrient && x.nutrient.unitName) || '').toUpperCase();
      const v = num(x.amount != null ? x.amount : x.value);
      if (!nn || v == null) return;
      if (by[nn] == null) by[nn] = { v, unit };
    });
    const pick = (keys) => { for (const k of keys) if (by[k]) return by[k].v; return null; };
    let kcal = null;
    for (const k of USDA_NUM.kcal) if (by[k] && by[k].unit !== 'KJ') { kcal = by[k].v; break; }
    if (kcal == null && pick(USDA_NUM.kj) != null) kcal = pick(USDA_NUM.kj) / 4.184;
    const p = pick(USDA_NUM.p), f = pick(USDA_NUM.f), c = pick(USDA_NUM.c);
    if (kcal == null && p != null && f != null && c != null) kcal = 4 * p + 4 * c + 9 * f;
    return { kcal, p, c, f, fib: pick(USDA_NUM.fib) };
  }
  function fromUsda(food, retrieved) {
    if (!food || food.fdcId == null) return null;
    const v = usdaNutrients(food.foodNutrients);
    const unit = String(food.servingSizeUnit || '').toLowerCase();
    const bc = cleanBarcode(food.gtinUpc);
    return {
      id: 'usda:' + food.fdcId, src: 'usda', barcode: bc || undefined,
      name: String(food.description || '').trim(), brand: String(food.brandName || food.brandOwner || '').trim(), lang: 'en',
      kcal: v.kcal == null ? null : Math.round(v.kcal), p: r1(v.p), c: r1(v.c), f: r1(v.f), fib: r1(v.fib),
      um: unit === 'ml' ? 'ml' : 'g', serving: unit === 'g' || unit === 'ml' ? num(food.servingSize) || undefined : undefined,
      dataType: food.dataType,
      prov: prov('usda', food.fdcId, 'https://fdc.nal.usda.gov/food-details/' + food.fdcId + '/nutrients', { retrieved: retrieved || new Date().toISOString(), modified: food.publicationDate || food.modifiedDate || undefined, dataType: food.dataType }),
    };
  }

  /* -------- Pacchetti locali (data/crea.json, data/usda.json) -------- */
  // { source, version, generated, fields:[...], items:[[...]] } → record
  function fromDataset(ds) {
    if (!ds || !SOURCES[ds.source] || !Array.isArray(ds.items) || !Array.isArray(ds.fields)) return [];
    const F = ds.fields;
    const ix = (k) => F.indexOf(k);
    const I = { id: ix('id'), name: ix('name'), alt: ix('alt'), kcal: ix('kcal'), p: ix('p'), c: ix('c'), f: ix('f'), fib: ix('fib'), cat: ix('cat') };
    const url = (id) => (ds.source === 'usda' ? 'https://fdc.nal.usda.gov/food-details/' + id + '/nutrients' : (ds.itemUrl ? ds.itemUrl.replace('{id}', encodeURIComponent(id)) : SOURCES[ds.source].home));
    return ds.items.map((row) => {
      const g = (k) => (I[k] >= 0 ? row[I[k]] : null);
      const id = String(g('id'));
      return {
        id: ds.source + ':' + id, src: ds.source, name: String(g('name') || ''), alt: g('alt') || '', cat: g('cat') || '',
        lang: ds.source === 'usda' ? 'en' : 'it',
        kcal: num(g('kcal')), p: num(g('p')), c: num(g('c')), f: num(g('f')), fib: num(g('fib')), um: 'g',
        prov: prov(ds.source, id, url(id), { dataset: ds.version, retrieved: ds.generated }),
      };
    }).filter((r) => r.name && r.kcal != null);
  }

  /* -------- Supabase: riga tabella foods ↔ record -------- */
  function toRow(rec) {
    return {
      source: rec.prov.source, source_id: String(rec.prov.id), barcode: cleanBarcode(rec.barcode) || null,
      name: String(rec.name).slice(0, 120), brand: rec.brand ? String(rec.brand).slice(0, 80) : null, lang: rec.lang || 'it',
      synonyms: rec.alt ? words(rec.alt).slice(0, 20) : [],
      unit: rec.um === 'ml' ? 'ml' : 'g', kcal: rec.kcal, protein: rec.p, carbs: rec.c, fat: rec.f, fiber: rec.fib == null ? null : rec.fib,
      serving_g: rec.serving > 0 && rec.serving <= 2000 ? rec.serving : null, image_url: /^https:\/\/images\.openfoodfacts\.org\//.test(rec.img || '') ? rec.img : null,
      license: rec.prov.license, attribution: rec.prov.attribution, source_url: rec.prov.url,
      source_modified: rec.prov.modified || null, retrieved_at: rec.prov.retrieved || new Date().toISOString(),
    };
  }
  function fromRow(row) {
    if (!row || !SOURCES[row.source]) return null;
    return {
      id: 'sb:' + row.source + ':' + row.source_id, src: 'community', barcode: row.barcode || undefined, name: row.name, brand: row.brand || '', lang: row.lang || 'it',
      alt: (row.synonyms || []).join(' '), kcal: num(row.kcal), p: num(row.protein), c: num(row.carbs), f: num(row.fat), fib: num(row.fiber),
      um: row.unit === 'ml' ? 'ml' : 'g', serving: num(row.serving_g) || undefined, img: row.image_url || '',
      prov: { source: row.source, id: row.source_id, url: row.source_url, license: row.license, licenseUrl: SOURCES[row.source].licenseUrl, attribution: row.attribution, retrieved: row.retrieved_at, modified: row.source_modified || undefined, verifiedAt: row.updated_at || row.created_at },
    };
  }

  root.FOODCORE = { SOURCES, OFF_FIELDS, norm, words, stem, cleanBarcode, sameBarcode, setSynonyms, expandQuery, matches, search, verify, offProductUrl, fromOff, parseOffV3, usdaNutrients, fromUsda, fromDataset, toRow, fromRow };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FOODCORE;
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);

/* ---- Funzione Supabase "fitnut-food" (Deno). Generata da tools/build_edge.py: non modificare index.ts a mano. ----
   Azioni (POST JSON):
     { action: 'usda_search', q }   → ricerca USDA FoodData Central (la chiave resta qui, nel segreto USDA_API_KEY)
     { action: 'usda_gtin', code }  → prodotto USDA "Branded" dal codice a barre (salvato se valido)
     { action: 'save', source: 'off'|'usda', id } → riscarica dalla fonte, verifica e salva nella tabella foods
   Segreti/variabili: USDA_API_KEY (obbligatorio per USDA), ALLOWED_ORIGINS (facoltativo),
   SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (forniti da Supabase). */
const CORE = globalThis.FOODCORE;
const env = (k, d) => (Deno.env.get(k) || d || '');
const ORIGINS = env('ALLOWED_ORIGINS', 'https://mattiamarcocappelletti-byte.github.io,http://localhost:8765').split(',').map((s) => s.trim()).filter(Boolean);
const UA = env('OFF_USER_AGENT', 'IlMioPercorso/1.0 (https://github.com/mattiamarcocappelletti-byte/il-mio-percorso)');
const USDA = 'https://api.nal.usda.gov/fdc/v1';
const hits = new Map();
const memo = new Map();

function cors(origin) {
  const ok = ORIGINS.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : ORIGINS[0] || '',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function reply(origin, status, body) {
  return new Response(JSON.stringify(body), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors(origin)) });
}
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 60;
}
async function cached(key, ms, fn) {
  const c = memo.get(key);
  if (c && Date.now() - c.ts < ms) return c.val;
  const val = await fn();
  memo.set(key, { val, ts: Date.now() });
  if (memo.size > 500) memo.delete(memo.keys().next().value);
  return val;
}
async function usda(path, body) {
  const key = env('USDA_API_KEY');
  if (!key) throw Object.assign(new Error('USDA_API_KEY non impostata'), { status: 503 });
  const r = await fetch(USDA + path, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Api-Key': key }, body: JSON.stringify(body) }
    : { headers: { 'X-Api-Key': key } });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('USDA ' + r.status), { status: 502 });
  return r.json();
}
async function saveRow(rec) {
  const url = env('SUPABASE_URL');
  const sk = env('SUPABASE_SERVICE_ROLE_KEY', env('SB_SECRET_KEY'));
  if (!url || !sk) throw Object.assign(new Error('Supabase non configurato'), { status: 503 });
  const h = { 'Content-Type': 'application/json', apikey: sk, Prefer: 'resolution=merge-duplicates,return=minimal' };
  if (/^eyJ/.test(sk)) h.Authorization = 'Bearer ' + sk;
  const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/foods?on_conflict=source,source_id', { method: 'POST', headers: h, body: JSON.stringify([CORE.toRow(rec)]) });
  if (!r.ok) throw Object.assign(new Error('salvataggio non riuscito: ' + r.status + ' ' + (await r.text()).slice(0, 200)), { status: 502 });
  return true;
}
async function fetchOff(code) {
  const r = await fetch(CORE.offProductUrl(code), { headers: { 'User-Agent': UA } });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('Open Food Facts ' + r.status), { status: 502 });
  return CORE.parseOffV3(await r.json());
}

async function handle(body) {
  const a = body && body.action;
  if (a === 'usda_search') {
    const q = String(body.q || '').trim().slice(0, 80);
    if (q.length < 2) return { foods: [] };
    const foods = await cached('s:' + q.toLowerCase(), 600000, async () => {
      const j = await usda('/foods/search', { query: q, dataType: ['Foundation', 'SR Legacy', 'Branded'], pageSize: 30, requireAllWords: true });
      return ((j && j.foods) || []).map((f) => CORE.fromUsda(f)).filter((r) => r && CORE.verify(r).ok);
    });
    return { foods };
  }
  if (a === 'usda_gtin') {
    const code = CORE.cleanBarcode(body.code);
    if (!code) return { food: null };
    const food = await cached('g:' + code, 600000, async () => {
      const j = await usda('/foods/search', { query: code.replace(/^0+/, ''), dataType: ['Branded'], pageSize: 10 });
      const f = ((j && j.foods) || []).find((x) => CORE.sameBarcode(x.gtinUpc, code));
      const rec = f && CORE.fromUsda(f);
      return rec && CORE.verify(rec).ok ? rec : null;
    });
    let saved = false;
    if (food) saved = await saveRow(food).catch(() => false);
    return { food, saved };
  }
  if (a === 'save') {
    const src = body.source, id = String(body.id || '');
    let rec = null;
    if (src === 'off' && CORE.cleanBarcode(id)) rec = await fetchOff(CORE.cleanBarcode(id));
    else if (src === 'usda' && /^\d{1,10}$/.test(id)) { const j = await usda('/food/' + id); rec = j && CORE.fromUsda(j); }
    else return { saved: false, error: 'richiesta non valida' };
    if (!rec) return { saved: false, error: 'non trovato alla fonte' };
    const v = CORE.verify(rec);
    if (!v.ok) return { saved: false, error: 'dati non verificati: ' + v.why.join(', ') };
    await saveRow(rec);
    return { saved: true };
  }
  return { error: 'azione sconosciuta' };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (origin && !ORIGINS.includes(origin)) return reply(origin, 403, { error: 'origine non ammessa' });
  if (req.method !== 'POST') return reply(origin, 405, { error: 'usa POST' });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return reply(origin, 429, { error: 'troppe richieste, riprova tra un minuto' });
  try {
    const body = await req.json().catch(() => null);
    return reply(origin, 200, await handle(body));
  } catch (e) {
    return reply(origin, e.status || 500, { error: String(e.message || e) });
  }
});
