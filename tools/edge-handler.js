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
