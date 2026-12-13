/* Porzioni dei pasti, contatore calorie, alimenti extra e scanner del codice a barre. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const F = window.FOODS;
  const D = window.APP_DATA;
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const A = () => window.APP;
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  let products = {}; // codice a barre → prodotto salvato

  async function load() { products = await DB.getKV('products', {}); }
  const saveProducts = () => DB.setKV('products', products);

  /* ---------------- Piano del pasto ---------------- */
  function shares(meals) {
    const w = meals.map((m) => F.SPLIT[m.id] || 0.2);
    const tot = w.reduce((a, b) => a + b, 0) || 1;
    return w.map((x) => x / tot);
  }

  function plan(meal, day) {
    const T = window.BODY && window.BODY.targets();
    if (!T) return null;
    const st = A().settings();
    const share = shares(st.meals)[st.meals.findIndex((m) => m.id === meal.id)] || 0.2;
    const chosen = (day.foods && day.foods[meal.id]) || (st.mealFoods && st.mealFoods[meal.id]) || [];
    const items = F.portions(meal, T.kcal * share, T.p * share, chosen, st.excluded || []);
    const real = (day.grams && day.grams[meal.id]) || {};
    items.forEach((it) => { it.planned = it.g; if (real[it.i] !== undefined && real[it.i] !== '') it.g = num(real[it.i]); it.real = real[it.i] !== undefined && real[it.i] !== ''; });
    return { items, target: { kcal: T.kcal * share, p: T.p * share }, totals: F.totals(items) };
  }

  function summaryLine(items) {
    return items.map((it) => (it.food.tag === 'verdure' ? it.food.name + ' a volontà' : it.g + ' g ' + lower(it.food.name))).join(' · ');
  }

  function snap(t) { return { kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f) }; }

  /* Salva nel giorno le calorie del pasto spuntato (restano fisse nello storico). */
  function onMealToggle(day, mealId, done) {
    day.eaten = day.eaten || {};
    if (!done) { delete day.eaten[mealId]; return; }
    const meal = A().settings().meals.find((m) => m.id === mealId);
    const pl = meal && plan(meal, day);
    if (pl) day.eaten[mealId] = snap(pl.totals);
  }

  function refreshSnapshots(day) {
    let changed = false;
    A().settings().meals.forEach((m) => {
      if (!day.meals || !day.meals[m.id]) return;
      const pl = plan(m, day); if (!pl) return;
      const s = snap(pl.totals);
      const old = day.eaten && day.eaten[m.id];
      if (!old || old.kcal !== s.kcal || old.p !== s.p) { day.eaten = day.eaten || {}; day.eaten[m.id] = s; changed = true; }
    });
    return changed;
  }

  function eatenTotals(day) {
    const t = { kcal: 0, p: 0, c: 0, f: 0 };
    if (!day) return t;
    Object.keys(day.eaten || {}).forEach((id) => {
      if (!day.meals || !day.meals[id]) return;
      const e = day.eaten[id]; t.kcal += e.kcal; t.p += e.p; t.c += e.c; t.f += e.f;
    });
    (day.extras || []).forEach((e) => { t.kcal += e.kcal; t.p += e.p; t.c += e.c; t.f += e.f; });
    return t;
  }

  /* ---------------- Card calorie in Oggi ---------------- */
  function renderCard(day) {
    const el = $('#kcalCard'); if (!el) return;
    const T = window.BODY && window.BODY.targets();
    if (!T) {
      el.innerHTML = '<div class="kc-empty"><strong>🔥 Calorie e porzioni</strong><p>Completa età, altezza e peso nella scheda <b>Corpo</b>: calcolo i grammi di ogni pasto e il conto delle calorie.</p><button class="btn btn-accent btn-block" data-meals="go-body">Completa il profilo</button></div>';
      return;
    }
    if (A().isTodayView() && refreshSnapshots(day)) A().saveDay(day);
    const e = eatenTotals(day);
    const pct = Math.min(1.15, e.kcal / T.kcal);
    const left = Math.round(T.kcal - e.kcal);
    const over = left < -T.kcal * 0.05;
    const bar = (name, v, t, color) => '<div class="kc-m"><div><span>' + name + '</span><b>' + fmt(v) + '</b>/' + fmt(t) + ' g</div><i><u style="width:' + Math.min(100, (v / t) * 100).toFixed(0) + '%;background:' + color + '"></u></i></div>';
    el.innerHTML =
      '<div class="kc-top"><div><div class="eyebrow">Calorie di oggi</div><div class="kc-num"><b>' + fmt(e.kcal) + '</b> / ' + fmt(T.kcal) + ' kcal</div></div>' +
      '<div class="kc-left' + (over ? ' over' : '') + '">' + (left >= 0 ? 'ne restano<br><b>' + fmt(left) + '</b>' : 'oltre di<br><b>' + fmt(-left) + '</b>') + '</div></div>' +
      '<div class="kc-bar' + (over ? ' over' : '') + '"><i style="width:' + Math.min(100, pct * 100).toFixed(1) + '%"></i></div>' +
      '<div class="kc-macros">' + bar('Proteine', e.p, T.p, 'var(--forza)') + bar('Carboidrati', e.c, T.c, 'var(--diet)') + bar('Grassi', e.f, T.f, 'var(--water)') + '</div>' +
      ((day.extras || []).length ? '<ul class="kc-extras">' + day.extras.map((x) =>
        '<li><span>➕ ' + esc(x.name) + ' <small>' + fmt(x.grams) + ' g</small></span><b>' + fmt(x.kcal) + ' kcal</b><button class="x" data-meals="del-extra" data-id="' + esc(x.id) + '" aria-label="Elimina">×</button></li>').join('') + '</ul>' : '') +
      '<div class="kc-actions"><button class="btn" data-meals="add">➕ Aggiungi alimento</button><button class="btn" data-meals="scan">📷 Scansiona</button></div>' +
      '<p class="hint small">Spunta i pasti: contano i grammi del piano, oppure quelli reali che scrivi in "porzioni".</p>';
  }

  /* ---------------- Foglio del pasto ---------------- */
  let cur = null; // { kind, mealId, swap, ... }

  function openMeal(mealId) {
    cur = { kind: 'meal', mealId, swap: null };
    A().openSheet('<div id="mealSheet"></div>', () => { cur = null; A().refreshToday(); });
    renderMeal();
  }

  function mealCtx() {
    const st = A().settings();
    const meal = st.meals.find((m) => m.id === cur.mealId);
    const day = A().getDay(A().viewKey());
    return { st, meal, day, pl: meal && plan(meal, day) };
  }

  function renderMeal() {
    const { meal, day, pl } = mealCtx();
    const box = $('#mealSheet'); if (!box || !meal) return;
    if (!pl) { box.innerHTML = '<p>Completa il profilo nella scheda Corpo.</p>'; return; }
    const head = '<div class="sheet-head"><div><h3>' + esc(meal.icon + ' ' + meal.name) + ' · ' + esc(meal.time) + '</h3><p class="muted">Obiettivo ≈ ' + fmt(pl.target.kcal) + ' kcal · ' + fmt(pl.target.p) + ' g proteine</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';

    if (cur.swap !== null) {
      const it = pl.items[cur.swap];
      const st = A().settings();
      const ex = st.excluded || [];
      const chosenNow = pl.items.map((x) => x.food.id);
      const opts = Object.values(F.FOOD).filter((f) => f.tag === it.slot.tag && !ex.includes(f.id));
      box.innerHTML = head + '<button class="btn btn-small" data-meals="back">‹ Torna al pasto</button>' +
        '<h4>Al posto di: ' + esc(it.food.name) + '</h4>' +
        '<label class="r-repeat"><input type="checkbox" id="swapAlways"> Usa questa scelta anche nei prossimi giorni</label>' +
        '<ul class="swap-list">' + opts.map((f) => {
          const ch = chosenNow.slice(); ch[cur.swap] = f.id;
          const alt = F.portions(meal, pl.target.kcal, pl.target.p, ch, ex)[cur.swap];
          return '<li><button class="swap-item' + (f.id === it.food.id ? ' on' : '') + '" data-meals="pick" data-food="' + f.id + '"><span><strong>' + esc(f.name) + '</strong><small>' + fmt(f.kcal) + ' kcal · ' + fmt(f.p, 0) + ' g prot. per 100 g</small></span><b>' + alt.g + ' g</b></button></li>';
        }).join('') + '</ul>';
      return;
    }

    const eaten = !!(day.meals && day.meals[meal.id]);
    box.innerHTML = head +
      '<ul class="p-list">' + pl.items.map((it) =>
        '<li class="p-item"><button class="p-food" data-meals="swap" data-i="' + it.i + '"><strong>' + esc(it.food.name) + '</strong><small>' + esc(F.household(it.food, it.planned) || (it.food.tag === 'verdure' ? 'a volontà, conta poco' : '—')) + '</small><span class="p-swap">cambia ↺</span></button>' +
        '<div class="p-g"><b>' + it.planned + '</b><small>g piano</small></div>' +
        '<label class="p-real"><input type="number" inputmode="decimal" min="0" step="1" data-real="' + it.i + '" value="' + (it.real ? esc(it.g) : '') + '" placeholder="' + it.planned + '" aria-label="Grammi reali ' + esc(it.food.name) + '"><small>g reali</small></label></li>').join('') + '</ul>' +
      '<div class="p-tot" id="pTot"></div>' +
      '<p class="hint small">Pesa da crudo. Se mangi quantità diverse scrivi i grammi reali: il conto diventa esatto. Tocca un alimento per sostituirlo.</p>' +
      '<button class="btn btn-block ' + (eaten ? '' : 'btn-accent') + '" data-meals="toggle">' + (eaten ? '✓ Mangiato · tocca per annullare' : '✅ Segna come mangiato') + '</button>' +
      (pl.items.some((x) => x.real) ? '<button class="btn btn-small btn-block" data-meals="reset-real">Torna ai grammi del piano</button>' : '');
    renderMealTotals(pl);
  }

  function renderMealTotals(pl) {
    const el = $('#pTot'); if (!el) return;
    const t = pl.totals;
    el.innerHTML = '<b>' + fmt(t.kcal) + ' kcal</b><span>P ' + fmt(t.p) + ' g</span><span>C ' + fmt(t.c) + ' g</span><span>G ' + fmt(t.f) + ' g</span>';
  }

  let realT;
  function onRealInput(input) {
    const { meal, day } = mealCtx();
    day.grams = day.grams || {};
    day.grams[meal.id] = day.grams[meal.id] || {};
    const i = input.dataset.real;
    if (input.value === '') delete day.grams[meal.id][i]; else day.grams[meal.id][i] = num(input.value);
    if (day.meals && day.meals[meal.id]) onMealToggle(day, meal.id, true);
    clearTimeout(realT); realT = setTimeout(() => A().saveDay(day), 300);
    renderMealTotals(plan(meal, day));
  }

  /* ---------------- Foglio "Aggiungi alimento" ---------------- */
  function openAdd(view) {
    cur = { kind: 'add', view: view || 'search', q: '', sel: null };
    A().openSheet('<div id="addSheet"></div>', () => { stopScan(); cur = null; A().refreshToday(); });
    renderAdd();
    if (cur.view === 'scan') startScan();
  }

  function myProductList() {
    return Object.keys(products).map((code) => Object.assign({ id: 'bc:' + code, barcode: code, tag: 'mio' }, products[code]));
  }

  function renderAdd() {
    const box = $('#addSheet'); if (!box || !cur) return;
    const head = (t, sub) => '<div class="sheet-head"><div><h3>' + t + '</h3>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';
    const back = '<button class="btn btn-small" data-meals="add-back">‹ Indietro</button>';

    if (cur.view === 'search') {
      box.innerHTML = head('Aggiungi alimento', 'Fuori piano, sgarro o spuntino in più') +
        '<div class="kc-actions"><button class="btn" data-meals="to-scan">📷 Scansiona codice</button><button class="btn" data-meals="to-manual">✍️ Inserisci a mano</button></div>' +
        '<input type="search" id="foodQ" placeholder="Cerca: pizza, birra, mandorle…" value="' + esc(cur.q) + '" aria-label="Cerca alimento" autocomplete="off">' +
        '<ul class="swap-list" id="foodRes"></ul>';
      renderResults();
      return;
    }
    if (cur.view === 'qty') {
      const f = cur.sel;
      const g0 = f.serving || (f.unit ? f.unit[0] : 100);
      box.innerHTML = head(esc(f.name), (f.brand ? esc(f.brand) + ' · ' : '') + fmt(f.kcal) + ' kcal per 100 g') + back +
        '<div class="qty"><label><span>Quantità (g)</span><input type="number" id="qtyG" inputmode="decimal" min="1" value="' + g0 + '"></label><div class="qty-res" id="qtyRes"></div></div>' +
        (f.unit ? '<div class="quick">' + [0.5, 1, 2, 3].map((n) => '<button type="button" class="qchip" data-meals="qty-unit" data-g="' + Math.round(f.unit[0] * n) + '">' + (n === 0.5 ? '½' : n) + ' ' + esc(n > 1 ? f.unit[2] : f.unit[1]) + '</button>').join('') + '</div>' : '') +
        '<button class="btn btn-accent btn-block" data-meals="add-confirm">➕ Aggiungi a oggi</button>' +
        (f.src === 'off' ? '<p class="hint small">Dati: <a href="https://world.openfoodfacts.org/product/' + esc(f.barcode) + '" target="_blank" rel="noopener">Open Food Facts</a> (licenza ODbL). Se l\'etichetta dice altro, vale l\'etichetta.</p>' : '');
      updateQty();
      return;
    }
    if (cur.view === 'manual') {
      const m = cur.manual || {};
      box.innerHTML = head('Inserisci a mano', cur.msg || 'Copia i valori per 100 g dall\'etichetta') + back +
        '<form class="ev-form" id="manualForm">' +
        '<input type="text" id="mName" placeholder="Nome (es. Barretta proteica)" required maxlength="60" value="' + esc(m.name || '') + '" aria-label="Nome">' +
        '<div class="form-grid">' +
        mf('mKcal', 'kcal', 'per 100 g', m.kcal, true) + mf('mP', 'Proteine', 'g/100 g', m.p) + mf('mC', 'Carboidrati', 'g/100 g', m.c) +
        mf('mF', 'Grassi', 'g/100 g', m.f) + mf('mG', 'Quantità', 'g mangiati', m.grams || 100, true) + '</div>' +
        (m.barcode ? '<p class="hint small">Codice: ' + esc(m.barcode) + '</p>' : '') +
        '<label class="r-repeat"><input type="checkbox" id="mSave"' + (m.barcode ? ' checked' : '') + '> Salva in "I miei prodotti"' + (m.barcode ? ' (la prossima scansione lo trova subito, anche offline)' : '') + '</label>' +
        '<button class="btn btn-accent btn-block" type="submit">➕ Aggiungi a oggi</button></form>';
      return;
    }
    if (cur.view === 'scan') {
      box.innerHTML = head('Scansiona codice a barre', 'Inquadra il codice dentro il riquadro') + back +
        '<div class="scan-box"><video id="scanVideo" playsinline muted autoplay></video><div class="scan-frame"><i></i></div></div>' +
        '<p class="hint small" id="scanStatus">Avvio fotocamera…</p>' +
        '<form class="scan-manual" id="codeForm"><input type="text" inputmode="numeric" id="codeIn" placeholder="oppure scrivi il codice" aria-label="Codice a barre" pattern="[0-9]{6,14}"><button class="btn" type="submit">Cerca</button></form>';
    }
  }
  function mf(id, label, unit, v, req) {
    return '<label class="field"><span>' + label + ' <small>' + unit + '</small></span><input type="number" inputmode="decimal" step="0.1" min="0" id="' + id + '" value="' + (v === undefined || v === null ? '' : v) + '"' + (req ? ' required' : '') + '></label>';
  }

  function renderResults() {
    const res = F.search(cur.q, myProductList());
    $('#foodRes').innerHTML = res.length ? res.map((f) =>
      '<li><button class="swap-item" data-meals="sel" data-food="' + esc(f.id) + '"><span><strong>' + esc(f.name) + '</strong><small>' + (f.tag === 'mio' ? '📦 ' + esc(f.brand || 'I miei prodotti') + ' · ' : esc(F.TAG_LABEL[f.tag] || '') + ' · ') + fmt(f.kcal) + ' kcal/100 g</small></span><b>›</b></button></li>').join('')
      : '<li class="hint">Nessun risultato. Prova "Inserisci a mano" o lo scanner.</li>';
  }

  function updateQty() {
    const f = cur.sel, g = num($('#qtyG').value);
    const t = F.totals([{ food: f, g }]);
    $('#qtyRes').innerHTML = '<b>' + fmt(t.kcal) + ' kcal</b><small>P ' + fmt(t.p) + ' · C ' + fmt(t.c) + ' · G ' + fmt(t.f) + '</small>';
  }

  function addExtra(f, grams) {
    const day = A().getDay(A().viewKey());
    const t = F.totals([{ food: f, g: grams }]);
    day.extras = day.extras || [];
    day.extras.push({ id: Date.now().toString(36), name: f.name, grams, kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), barcode: f.barcode || undefined });
    A().saveDay(day);
    A().closeSheet();
    A().toast('➕ ' + f.name + ': ' + fmt(t.kcal) + ' kcal segnate. Contare è già scegliere 👍', 'var(--diet)', 2600);
  }

  /* ---------------- Scanner ---------------- */
  let stream = null, timer = null, detector = null, zxReader = null, canvas = null;

  function setStatus(t) { const el = $('#scanStatus'); if (el) el.textContent = t; }

  function loadZxing() {
    if (window.ZXing) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/zxing.min.js'; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function startScan() {
    const video = $('#scanVideo');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setStatus('Fotocamera non disponibile: scrivi il codice qui sotto.'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) { setStatus('Permesso fotocamera negato o non disponibile. Puoi scrivere il codice qui sotto.'); return; }
    if (!cur || cur.view !== 'scan' || !video) { stopScan(); return; }
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* iOS può richiedere un tocco */ }
    try {
      if ('BarcodeDetector' in window) {
        const fm = await window.BarcodeDetector.getSupportedFormats();
        if (fm.includes('ean_13')) detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((x) => fm.includes(x)) });
      }
      if (!detector) {
        setStatus('Carico il lettore…');
        await loadZxing();
        const Z = window.ZXing;
        const hints = new Map();
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
        hints.set(Z.DecodeHintType.TRY_HARDER, true);
        zxReader = new Z.MultiFormatReader(); zxReader.setHints(hints);
        canvas = document.createElement('canvas');
      }
    } catch (e) { setStatus('Lettore non disponibile: scrivi il codice qui sotto.'); return; }
    setStatus('Inquadra il codice a barre, tienilo fermo e ben illuminato.');
    tick();
  }

  async function tick() {
    if (!stream) return;
    const video = $('#scanVideo');
    let code = null;
    if (video && video.readyState >= 2) {
      try {
        if (detector) {
          const r = await detector.detect(video);
          if (r && r[0]) code = r[0].rawValue;
        } else if (zxReader) {
          const vw = video.videoWidth, vh = video.videoHeight;
          const cw = Math.min(800, vw), ch = Math.round((cw / vw) * vh * 0.5);
          canvas.width = cw; canvas.height = ch;
          // banda centrale: lì c'è il riquadro di mira
          canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, vh * 0.25, vw, vh * 0.5, 0, 0, cw, ch);
          const Z = window.ZXing;
          const bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
          try { code = zxReader.decode(bmp).getText(); } catch (e) { /* nessun codice in questo fotogramma */ }
        }
      } catch (e) { /* riprova */ }
    }
    if (code) { stopScan(); if (navigator.vibrate) navigator.vibrate(40); lookup(code); return; }
    timer = setTimeout(tick, 250);
  }

  function stopScan() {
    clearTimeout(timer); timer = null;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  }

  async function lookup(code) {
    code = String(code).replace(/\D/g, '');
    if (products[code]) { cur.view = 'qty'; cur.sel = Object.assign({ id: 'bc:' + code, barcode: code }, products[code]); renderAdd(); return; }
    cur.view = 'scan'; renderAdd(); setStatus('Cerco il prodotto ' + code + '…');
    try {
      if (!navigator.onLine) throw new Error('offline');
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 9000);
      const res = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,product_name_it,brands,nutriments,serving_quantity', { signal: ctrl.signal });
      clearTimeout(to);
      const data = await res.json();
      const p = data && data.status === 1 && data.product;
      const n = (p && p.nutriments) || {};
      let kcal = n['energy-kcal_100g'];
      if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
      const name = p ? (p.product_name_it || p.product_name || '').trim() : '';
      if (p && kcal != null) {
        const prod = { src: 'off', name: name || 'Prodotto ' + code, brand: (p.brands || '').split(',')[0].trim(), kcal: Math.round(kcal), p: round1(n.proteins_100g), c: round1(n.carbohydrates_100g), f: round1(n.fat_100g), serving: num(p.serving_quantity) || undefined };
        products[code] = prod; saveProducts();
        cur.view = 'qty'; cur.sel = Object.assign({ id: 'bc:' + code, barcode: code }, prod); renderAdd();
        return;
      }
      cur.view = 'manual'; cur.manual = { barcode: code, name };
      cur.msg = p ? 'Trovato, ma senza calorie: copiale dall\'etichetta (per 100 g).' : 'Prodotto non presente nel database: copia i valori dall\'etichetta (per 100 g).';
      renderAdd();
    } catch (e) {
      cur.view = 'manual'; cur.manual = { barcode: code };
      cur.msg = navigator.onLine ? 'Ricerca non riuscita: copia i valori dall\'etichetta (per 100 g).' : 'Sei offline: copia i valori dall\'etichetta, lo salvo per le prossime volte.';
      renderAdd();
    }
  }
  function round1(v) { return Math.round(num(v) * 10) / 10; }

  /* ---------------- Impostazioni: alimenti esclusi e prodotti ---------------- */
  function openPrefs() {
    const ex = A().settings().excluded || [];
    const tags = Object.keys(F.TAG_LABEL).filter((t) => t !== 'extra');
    const seen = new Set();
    A().openSheet('<div class="sheet-head"><div><h3>Alimenti che non mangio</h3><p class="muted">Non li userò nelle porzioni né nelle alternative.</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      tags.map((t) => '<h4>' + F.TAG_LABEL[t] + '</h4><div class="chips">' + Object.values(F.FOOD).filter((f) => f.tag === t && !seen.has(f.name) && seen.add(f.name)).map((f) =>
        '<label class="chip chip-x"><input type="checkbox" data-excl="' + f.id + '"' + (ex.includes(f.id) ? ' checked' : '') + '><span>' + esc(f.name) + '</span></label>').join('') + '</div>').join(''),
      () => A().refreshToday());
  }
  function onExclChange(input) {
    const st = A().settings();
    const f = F.FOOD[input.dataset.excl];
    const ids = Object.values(F.FOOD).filter((x) => x.name === f.name).map((x) => x.id);
    st.excluded = (st.excluded || []).filter((id) => !ids.includes(id));
    if (input.checked) st.excluded.push(...ids);
    A().saveSettings();
  }

  function openProducts() {
    const list = myProductList();
    A().openSheet('<div class="sheet-head"><div><h3>I miei prodotti</h3><p class="muted">Salvati dalle scansioni: funzionano anche offline.</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      (list.length ? '<ul class="ev-list">' + list.map((p) => '<li><span class="up-emoji">📦</span><span class="up-body"><strong>' + esc(p.name) + '</strong><small>' + esc(p.brand || '') + ' · ' + fmt(p.kcal) + ' kcal/100 g' + (/^\d+$/.test(p.barcode) ? ' · ' + esc(p.barcode) : '') + '</small></span><button class="x" data-meals="del-product" data-code="' + esc(p.barcode) + '" aria-label="Elimina">×</button></li>').join('') + '</ul>'
        : '<p class="hint">Nessun prodotto salvato. Scansiona un codice a barre da "Aggiungi alimento".</p>'));
  }

  /* ---------------- Eventi ---------------- */
  function onClick(e) {
    const b = e.target.closest('[data-meals]');
    if (!b) return false;
    const a = b.dataset.meals;
    const day = () => A().getDay(A().viewKey());
    if (a === 'go-body') { A().showTab('corpo'); return true; }
    if (a === 'add') { openAdd('search'); return true; }
    if (a === 'scan') { openAdd('scan'); return true; }
    if (a === 'del-extra') { const d = day(); d.extras = (d.extras || []).filter((x) => x.id !== b.dataset.id); A().saveDay(d); A().refreshToday(); return true; }
    if (a === 'swap') { cur.swap = Number(b.dataset.i); renderMeal(); return true; }
    if (a === 'back') { cur.swap = null; renderMeal(); return true; }
    if (a === 'pick') {
      const { st, meal, day: d, pl } = mealCtx();
      const ids = pl.items.map((x) => x.food.id);
      ids[cur.swap] = b.dataset.food;
      d.foods = d.foods || {}; d.foods[meal.id] = ids;
      if (d.grams && d.grams[meal.id]) delete d.grams[meal.id][cur.swap];
      if ($('#swapAlways') && $('#swapAlways').checked) { st.mealFoods = st.mealFoods || {}; st.mealFoods[meal.id] = ids.slice(); A().saveSettings(); }
      if (d.meals && d.meals[meal.id]) onMealToggle(d, meal.id, true);
      A().saveDay(d);
      cur.swap = null; renderMeal();
      return true;
    }
    if (a === 'toggle') {
      const btn = document.querySelector('.task[data-kind="meal"][data-id="' + CSS.escape(cur.mealId) + '"]');
      if (btn) btn.click();
      renderMeal();
      return true;
    }
    if (a === 'reset-real') { const { meal, day: d } = mealCtx(); if (d.grams) delete d.grams[meal.id]; if (d.meals && d.meals[meal.id]) onMealToggle(d, meal.id, true); A().saveDay(d); renderMeal(); return true; }
    if (a === 'add-back') { stopScan(); cur.view = 'search'; cur.msg = ''; renderAdd(); return true; }
    if (a === 'to-scan') { cur.view = 'scan'; renderAdd(); startScan(); return true; }
    if (a === 'to-manual') { cur.view = 'manual'; cur.manual = { name: cur.q }; cur.msg = ''; renderAdd(); return true; }
    if (a === 'sel') {
      const id = b.dataset.food;
      cur.sel = id.startsWith('bc:') ? myProductList().find((p) => p.id === id) : F.FOOD[id];
      cur.view = 'qty'; renderAdd(); return true;
    }
    if (a === 'qty-unit') { $('#qtyG').value = b.dataset.g; updateQty(); return true; }
    if (a === 'add-confirm') { const g = num($('#qtyG').value); if (g > 0) addExtra(cur.sel, g); return true; }
    if (a === 'prefs') { openPrefs(); return true; }
    if (a === 'products') { openProducts(); return true; }
    if (a === 'del-product') { delete products[b.dataset.code]; saveProducts(); openProducts(); return true; }
    return false;
  }

  function onInput(e) {
    const t = e.target;
    if (e.type === 'change' && (t.id === 'foodQ' || t.id === 'qtyG' || (t.dataset && t.dataset.real !== undefined))) return true;
    if (t.dataset && t.dataset.real !== undefined && cur && cur.kind === 'meal') { onRealInput(t); return true; }
    if (t.id === 'foodQ') { cur.q = t.value; renderResults(); return true; }
    if (t.id === 'qtyG') { updateQty(); return true; }
    if (t.dataset && t.dataset.excl) { if (e.type === 'change') onExclChange(t); return true; }
    return false;
  }

  function onSubmit(e) {
    if (e.target.id === 'manualForm') {
      e.preventDefault();
      const f = { name: $('#mName').value.trim() || 'Alimento', kcal: num($('#mKcal').value), p: num($('#mP').value), c: num($('#mC').value), f: num($('#mF').value) };
      const g = num($('#mG').value) || 100;
      const code = cur.manual && cur.manual.barcode;
      if ($('#mSave').checked) {
        const key = code || 'm' + Date.now().toString(36);
        products[key] = Object.assign({}, f); saveProducts();
        f.barcode = code;
      }
      addExtra(f, g);
      return true;
    }
    if (e.target.id === 'codeForm') {
      e.preventDefault();
      const v = $('#codeIn').value.replace(/\D/g, '');
      if (v.length >= 6) { stopScan(); lookup(v); }
      return true;
    }
    return false;
  }

  window.MEALS = { load, plan, summaryLine, onMealToggle, eatenTotals, renderCard, openMeal, onClick, onInput, onSubmit, stopScan, refreshSnapshots };
})();
