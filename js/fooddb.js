/* Ricerca alimenti unificata: pacchetti locali (CREA, USDA), cache IndexedDB, Supabase (alimenti verificati),
   Open Food Facts API v3 (codici a barre) e USDA FoodData Central (tramite la funzione Supabase, la chiave non sta nel browser).
   Ogni chiamata esterna passa dalla cache: niente richieste ripetute per lo stesso codice o la stessa ricerca. */
(function () {
  'use strict';
  const C = window.FOODCORE;
  const CFG = window.FITNUT_CONFIG || {};
  const DAY = 864e5;
  const TTL = { off: 30 * DAY, usda: 180 * DAY, community: 30 * DAY, miss: 7 * DAY, query: 3 * DAY, sbQuery: 1 * DAY, usdaQuery: 30 * DAY };
  const MAX_ITEMS = 3000;

  /* ---------------- IndexedDB (database separato, non tocca quello dei diari) ---------------- */
  const IDB_NAME = 'il-mio-percorso-alimenti';
  const STORES = ['items', 'barcodes', 'queries', 'saved'];
  let dbp = null;
  const mem = { items: new Map(), barcodes: new Map(), queries: new Map(), saved: new Map() };
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        if (typeof indexedDB === 'undefined') return res(null);
        const r = indexedDB.open(IDB_NAME, 1);
        r.onupgradeneeded = () => STORES.forEach((s) => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); });
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function op(store, mode, fn) {
    const db = await idb();
    if (!db) return fn(null);
    return new Promise((res) => {
      try {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
        t.onerror = t.onabort = () => res(undefined);
      } catch (e) { res(undefined); }
    });
  }
  async function get(store, key) {
    if (mem[store].has(key)) return mem[store].get(key);
    const v = await op(store, 'readonly', (s) => (s ? s.get(key) : null));
    if (v !== undefined && v !== null) mem[store].set(key, v);
    return v === null ? undefined : v;
  }
  function put(store, key, val) { mem[store].set(key, val); return op(store, 'readwrite', (s) => (s ? s.put(val, key) : null)); }
  function del(store, key) { mem[store].delete(key); return op(store, 'readwrite', (s) => (s ? s.delete(key) : null)); }
  const fresh = (v, ttl) => v && v.ts && Date.now() - v.ts < ttl;

  /* ---------------- Pacchetti locali e sinonimi ---------------- */
  const datasets = {}; // crea / usda → { version, generated, n, list }
  let synGroups = [];
  let readyP = null;
  async function loadJson(path) {
    try { const r = await fetch(path, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
  }
  function ready() {
    if (readyP) return readyP;
    readyP = (async () => {
      const syn = await loadJson('data/synonyms.json');
      if (syn) { synGroups = syn.groups || []; C.setSynonyms(syn); }
      // alimenti già visti (cache), per la ricerca anche offline
      const all = await op('items', 'readonly', (s) => (s ? s.getAll() : null));
      (all || []).forEach((v) => { if (v && v.rec) mem.items.set(v.rec.id, v); });
      // i pacchetti esistono solo dopo l'importazione (vedi tools/): se mancano, la fonte resta spenta
      await Promise.all(['crea', 'usda'].map(async (src) => {
        const ds = await loadJson('data/' + src + '.json');
        if (ds && ds.source === src) datasets[src] = { version: ds.version, generated: ds.generated, list: C.fromDataset(ds) };
      }));
      Object.values(datasets).forEach((d) => { d.n = d.list.length; });
      return status();
    })();
    return readyP;
  }

  /* ---------------- Supabase ---------------- */
  const sbOn = () => !!(CFG.supabaseUrl && CFG.supabaseKey);
  function sbHeaders() {
    const h = { apikey: CFG.supabaseKey };
    if (/^eyJ/.test(CFG.supabaseKey)) h.Authorization = 'Bearer ' + CFG.supabaseKey; // vecchia chiave "anon" (JWT)
    return h;
  }
  async function withTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), ms || 9000);
    try { return await fetch(url, Object.assign({ signal: ctrl.signal }, opts || {})); } finally { clearTimeout(to); }
  }
  async function sbSelect(query) {
    const r = await withTimeout(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/foods?' + query, { headers: sbHeaders() }, 8000);
    if (!r.ok) throw new Error('supabase ' + r.status);
    return r.json();
  }
  async function callFn(body) {
    if (!sbOn()) throw new Error('supabase off');
    const r = await withTimeout(CFG.supabaseUrl.replace(/\/$/, '') + '/functions/v1/' + (CFG.foodFunction || 'fitnut-food'), {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, sbHeaders()), body: JSON.stringify(body),
    }, 15000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'funzione ' + r.status);
    return j;
  }
  // varianti dello stesso codice (EAN-13 con zero davanti = UPC-A)
  function codeVariants(code) {
    const c = C.cleanBarcode(code); if (!c) return [];
    const bare = c.replace(/^0+/, '');
    return Array.from(new Set([c, bare, bare.padStart(12, '0'), bare.padStart(13, '0'), bare.padStart(14, '0')])).filter((x) => x.length >= 6);
  }

  /* ---------------- Cache alimenti ---------------- */
  async function remember(rec) {
    if (!rec || !rec.id) return;
    const v = { rec, ts: Date.now() };
    await put('items', rec.id, v);
    if (rec.barcode) await put('barcodes', C.cleanBarcode(rec.barcode).replace(/^0+/, ''), { id: rec.id, ts: v.ts });
    if (mem.items.size > MAX_ITEMS) {
      const old = Array.from(mem.items.entries()).sort((a, b) => a[1].ts - b[1].ts).slice(0, mem.items.size - MAX_ITEMS);
      old.forEach(([k]) => del('items', k));
    }
  }
  const ttlOf = (rec) => TTL[rec.src] || TTL.off;

  /* ---------------- Codice a barre: cache → Supabase → Open Food Facts v3 → USDA ---------------- */
  const inflight = new Map();
  function byBarcode(code) {
    const key = C.cleanBarcode(code).replace(/^0+/, '');
    if (!key) return Promise.resolve({ miss: true });
    if (inflight.has(key)) return inflight.get(key);
    const p = lookupBarcode(key, C.cleanBarcode(code)).finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }
  async function lookupBarcode(key, orig) {
    const hit = await get('barcodes', key);
    if (hit && hit.id) {
      const it = await get('items', hit.id);
      if (it && fresh(it, ttlOf(it.rec))) return { rec: it.rec, from: 'cache' };
    }
    if (hit && hit.miss && fresh(hit, TTL.miss)) return { miss: true, name: hit.name || '', from: 'cache' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { offline: true };
    let partial = '';
    let offAnswered = false;
    // 1) alimenti verificati condivisi (nessuna chiamata alle fonti se qualcuno l'ha già trovato)
    if (sbOn()) {
      try {
        const rows = await sbSelect('select=*&barcode=in.(' + codeVariants(key).join(',') + ')&limit=5');
        const rec = rows && rows.map(C.fromRow).filter(Boolean)[0];
        if (rec) { await remember(rec); return { rec, from: 'community' }; }
      } catch (e) { /* Supabase non raggiungibile: si passa alle fonti */ }
    }
    // 2) Open Food Facts API v3
    try {
      // UPC-A a 12 cifre → EAN-13 con lo zero davanti, come li salva Open Food Facts
      const r = await withTimeout(C.offProductUrl(orig.length === 12 ? '0' + orig : orig), {}, 9000);
      const j = await r.json().catch(() => null);
      offAnswered = !!j && (r.ok || r.status === 404);
      const rec = C.parseOffV3(j);
      if (rec) {
        partial = rec.name;
        if (rec.kcal != null) { await remember(rec); share(rec); return { rec, from: 'off' }; }
      }
    } catch (e) { /* rete */ }
    // 3) USDA (prodotti di marca, soprattutto USA) tramite la funzione Supabase
    if (sbOn()) {
      try {
        const j = await callFn({ action: 'usda_gtin', code: key });
        const rec = j && j.food;
        if (rec && rec.kcal != null) { await remember(rec); share(rec); return { rec, from: 'usda' }; }
      } catch (e) { /* funzione non raggiungibile */ }
    }
    if (!offAnswered) return { error: true, name: partial };
    await put('barcodes', key, { miss: true, name: partial, ts: Date.now() });
    return { miss: true, name: partial };
  }

  /* ---------------- Salvataggio su Supabase (verificato dal server alla fonte) ---------------- */
  async function share(rec) {
    try {
      if (!sbOn() || !rec || !rec.prov || !['off', 'usda'].includes(rec.prov.source)) return false;
      if (!C.verify(rec).ok) return false;
      const k = rec.prov.source + ':' + rec.prov.id;
      const s = await get('saved', k);
      if (s && fresh(s, 30 * DAY)) return true;
      const j = await callFn({ action: 'save', source: rec.prov.source, id: rec.prov.id });
      if (j && j.saved) { await put('saved', k, { ts: Date.now() }); return true; }
    } catch (e) { /* riprova la prossima volta */ }
    return false;
  }

  /* ---------------- Ricerca per nome ---------------- */
  function cachedRecs() { return Array.from(mem.items.values()).filter((v) => fresh(v, ttlOf(v.rec))).map((v) => v.rec); }
  function searchLocal(q, limit) {
    const lists = [];
    if (datasets.crea) lists.push(datasets.crea.list);
    lists.push(cachedRecs());
    if (datasets.usda) lists.push(datasets.usda.list);
    return C.search(q, lists, limit || 30).filter((r) => C.verify(r).ok);
  }
  // query in inglese per USDA: ogni parola italiana → ultima voce del suo gruppo di sinonimi
  function englishQuery(q) {
    return C.words(q).map((w) => { const g = synGroups.find((x) => x.some((y) => C.norm(y) === w)); return g ? g[g.length - 1] : w; }).join(' ');
  }
  async function cachedQuery(key, ttl, fn) {
    const c = await get('queries', key);
    if (fresh(c, ttl)) return c.val;
    const val = await fn();
    await put('queries', key, { val, ts: Date.now() });
    return val;
  }
  // risultati condivisi su Supabase
  async function searchCommunity(q) {
    if (!sbOn()) return [];
    const groups = C.expandQuery(q).map((alts) => alts.filter((a) => /^[a-z0-9]{2,}$/.test(a)).slice(0, 6)).filter((g) => g.length).slice(0, 4);
    if (!groups.length) return [];
    const key = 'sb:' + groups.map((g) => g[0]).join(' ');
    const rows = await cachedQuery(key, TTL.sbQuery, () => sbSelect('select=*&limit=30&and=(' + groups.map((g) => 'or(' + g.map((a) => 'search_text.ilike.*' + a + '*').join(',') + ')').join(',') + ')'));
    const recs = (rows || []).map(C.fromRow).filter(Boolean);
    return C.search(q, [recs], 30);
  }
  // USDA online (nomi in inglese), solo su richiesta
  async function searchUsda(q) {
    if (!sbOn()) return [];
    const eq = englishQuery(q);
    if (eq.length < 3) return [];
    const list = await cachedQuery('usda:' + eq, TTL.usdaQuery, async () => ((await callFn({ action: 'usda_search', q: eq })).foods || []));
    return list.filter((r) => C.verify(r).ok);
  }
  // risposte JSON di Open Food Facts (ricerca per nome) in cache, con limite di 10 ricerche al minuto
  const stamps = [];
  async function offSearchJson(url) {
    return cachedQuery('offq:' + url, TTL.query, async () => {
      const now = Date.now();
      while (stamps.length && now - stamps[0] > 60000) stamps.shift();
      if (stamps.length >= 10) await new Promise((r) => setTimeout(r, 60000 - (now - stamps[0]) + 50));
      stamps.push(Date.now());
      const r = await withTimeout(url, {}, 12000);
      if (!r.ok) throw new Error('off ' + r.status);
      const j = await r.json();
      return { count: j.count || 0, products: j.products || [] };
    });
  }

  /* ---------------- Attribuzioni ---------------- */
  const escH = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function label(rec) {
    const s = rec && rec.prov && C.SOURCES[rec.prov.source];
    return s ? (rec.prov.source === 'crea' ? 'CREA' : rec.prov.source === 'usda' ? 'USDA' : 'Open Food Facts') : '';
  }
  function creditHtml(rec) {
    const p = rec && rec.prov; if (!p || !C.SOURCES[p.source]) return '';
    const S = C.SOURCES[p.source];
    const when = p.modified || p.retrieved || p.verifiedAt;
    return '<p class="hint small db-credit">Fonte: <a href="' + escH(p.url || S.home) + '" target="_blank" rel="noopener">' + escH(S.name) + '</a> · <a href="' + escH(S.licenseUrl) + '" target="_blank" rel="noopener">' + escH(S.license) + '</a>' +
      (rec.lang === 'en' ? ' · nome originale in inglese' : '') + (when ? (p.modified ? ' · aggiornati il ' : ' · scaricati il ') + escH(String(when).slice(0, 10).split('-').reverse().join('/')) : '') +
      (rec.src === 'community' ? ' · verificato e condiviso' : '') + '. Se l\'etichetta dice altro, vale l\'etichetta.</p>';
  }
  function status() {
    return {
      crea: datasets.crea ? { n: datasets.crea.n, version: datasets.crea.version } : null,
      usda: datasets.usda ? { n: datasets.usda.n, version: datasets.usda.version } : null,
      supabase: sbOn(), cached: mem.items.size,
    };
  }
  async function clearCache() {
    for (const s of STORES) { mem[s].clear(); await op(s, 'readwrite', (st) => (st ? st.clear() : null)); }
  }

  /* Impostazioni → Fonti e crediti: stato delle banche dati */
  async function paintStatus() {
    const el = document.getElementById('dbStatus'); if (!el) return;
    await ready();
    const s = status();
    const row = (t, v) => '<li><span>' + t + '</span><b>' + v + '</b></li>';
    el.innerHTML = '<h4>Banche dati in questa app</h4><ul class="db-st">' +
      row('CREA', s.crea ? s.crea.n.toLocaleString('it-IT') + ' alimenti · ' + escH(s.crea.version) : 'non importato') +
      row('USDA (offline)', s.usda ? s.usda.n.toLocaleString('it-IT') + ' alimenti' : 'non importato') +
      row('Database condiviso', s.supabase ? 'collegato' : 'non configurato') +
      row('In cache su questo telefono', s.cached.toLocaleString('it-IT') + ' alimenti') + '</ul>' +
      '<button class="btn btn-small" id="dbClear">Svuota la cache alimenti</button>';
  }
  document.addEventListener('toggle', (e) => { if (e.target && e.target.querySelector && e.target.querySelector('#dbStatus') && e.target.open) paintStatus(); }, true);
  document.addEventListener('click', async (e) => {
    if (!e.target.closest || !e.target.closest('#dbClear')) return;
    await clearCache();
    if (window.APP && APP.toast) APP.toast('Cache alimenti svuotata');
    paintStatus();
  });

  window.FOODDB = { ready, status, searchLocal, searchCommunity, searchUsda, byBarcode, share, remember, offSearchJson, creditHtml, label, englishQuery, clearCache, codeVariants };
  ready();
})();
