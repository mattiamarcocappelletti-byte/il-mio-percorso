/* Schede di allenamento
   Fase 1: libreria esercizi (gruppi, ricerca, filtro attrezzatura, dettaglio).
   Fase 2: schede personalizzate (crea, rinomina, duplica, elimina; aggiungi, rimuovi, riordina;
           serie/ripetizioni/recupero propri della scheda, la libreria non cambia).
   Vista: #view-schede (aperta da Oggi › Attività e dal pulsante "+"). Dati: kv 'schede'. */
(function () {
  'use strict';
  const L = () => window.EXLIB;
  const C = () => window.SCHEDE_CALC;
  const A = () => window.APP || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, s, c) => (window.ICO ? window.ICO.svg(n, s, c) : '');
  const toast = (m, c) => A().toast && A().toast(m, c || 'var(--forza)');

  // navigazione interna: pila di schermate { v: 'home' | 'group' | 'ex' | 'plan' | 'pick', g, id }
  const nav = { stack: [{ v: 'home' }], q: '', eq: '', pg: '', from: 'move' };
  const top = () => nav.stack[nav.stack.length - 1];
  let store = null; let ready = null;
  function loadStore() {
    if (!ready) { store = C().createPlanStore(window.DB); ready = store.load().catch(() => []); }
    return ready;
  }

  /* ---------- pezzi riutilizzati ---------- */
  function map(ex, size, label) {
    const g = L().GROUPS[ex.g];
    return window.MUSCLEMAP.svg({ pri: [ex.pri], sec: ex.sec, color: g.color, label: label || '', cls: size || '' });
  }
  function groupMap(gk, cls) {
    const g = L().GROUPS[gk];
    return window.MUSCLEMAP.svg({ pri: g.muscles, sec: [], color: g.color, cls: cls || 'mm-card' });
  }
  function exImg(ex, cls) {
    if (ex.img) return '<img class="sch-img ' + (cls || '') + '" src="' + esc(ex.img) + '" alt="' + esc(ex.n) + '" loading="lazy">';
    return map(ex, cls, 'Muscoli coinvolti: ' + L().MUSCLES[ex.pri]);
  }
  // "Petto · Pettorali", ma senza ripetere ("Tricipiti · Tricipiti" → "Tricipiti · Cavi")
  function sub(ex, withGroup) {
    const g = L().GROUPS[ex.g].label; const m = L().MUSCLES[ex.pri];
    if (!withGroup) return m;
    return g + ' · ' + (m.toLowerCase() === g.toLowerCase() ? eqTxt(ex) : m);
  }
  const reps = (ex) => ex.s + ' × ' + ex.r + (ex.t ? ' s' : '');
  const eqTxt = (ex) => ex.eq.map((k) => L().EQUIP[k]).join(' · ');
  const svgArrow = (d) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';

  function bar(title, sub, right) {
    const root = nav.stack.length === 1 && nav.from === 'tab'; // aperta dalla barra in basso: niente "indietro"
    return '<div class="sch-bar' + (root ? ' sch-bar-root' : '') + '">' + (root ? '' : '<button class="sch-back" type="button" data-sch="back" aria-label="Indietro">' + svgArrow('M15 5l-7 7 7 7') + '</button>') +
      '<div class="sch-bar-t"><h2>' + esc(title) + '</h2>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' + (right || '') + '</div>';
  }

  function searchBox(ph) {
    return '<label class="sch-search">' + ico('search', 18) +
      '<input type="search" id="schQ" placeholder="' + esc(ph) + '" value="' + esc(nav.q) + '" autocomplete="off" enterkeyhint="search" aria-label="' + esc(ph) + '">' +
      (nav.q ? '<button type="button" class="sch-clear" data-sch="clear" aria-label="Cancella ricerca">✕</button>' : '') + '</label>';
  }

  function exRow(ex, showGroup) {
    const g = L().GROUPS[ex.g];
    return '<li><button class="sch-ex" type="button" data-sch="ex" data-id="' + ex.id + '" style="--gc:' + g.color + '">' +
      '<span class="sch-ex-img">' + exImg(ex, 'mm-row') + '</span>' +
      '<span class="sch-ex-t"><b>' + esc(ex.n) + '</b><small>' + esc(sub(ex, showGroup)) + '</small>' +
      '<small class="sch-ex-eq">' + esc(eqTxt(ex)) + '</small></span>' +
      '<span class="sch-ex-r">' + esc(reps(ex)) + '</span></button></li>';
  }

  function emptyList() {
    return '<div class="card sch-empty"><p><b>Nessun esercizio trovato</b></p><p class="muted">Prova un altro nome o togli il filtro.</p>' +
      '<button class="btn" type="button" data-sch="reset">Mostra tutti</button></div>';
  }
  function list(items, showGroup) {
    if (!items.length) return emptyList();
    return '<ul class="sch-list">' + items.map((e) => exRow(e, showGroup)).join('') + '</ul>';
  }

  function fmtDate(t) {
    if (!t) return '';
    const d = new Date(t); const now = new Date();
    const same = (a, b) => a.toDateString() === b.toDateString();
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (same(d, now)) return 'oggi';
    if (same(d, y)) return 'ieri';
    return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  }

  /* ---------- schermata iniziale ---------- */
  function plansHtml() {
    const plans = store ? store.all() : [];
    let h = '<div class="section-row sch-sec"><h3 class="section-title">Le mie schede</h3>' +
      (plans.length ? '<button class="btn sch-new" type="button" data-sch="new">' + ico('plus', 18) + 'Nuova</button>' : '') + '</div>';
    if (!plans.length) {
      return h + '<div class="card sch-noplan"><span class="sch-noplan-ico">' + ico('clipboard', 26) + '</span>' +
        '<p><b>Nessuna scheda ancora</b></p><p class="muted">Crea la tua scheda: scegli gli esercizi dalla libreria e imposta serie, ripetizioni e recupero.</p>' +
        '<button class="btn btn-accent sch-cta" type="button" data-sch="new">' + ico('plus', 18) + 'Crea la prima scheda</button></div>';
    }
    h += '<ul class="sch-plans">';
    plans.forEach((p) => {
      const gs = C().planGroups(p, L());
      const lbl = gs.map((g) => L().GROUPS[g].label).join(' · ');
      h += '<li><button class="sch-plan" type="button" data-sch="plan" data-id="' + esc(p.id) + '">' +
        '<span class="sch-plan-dots">' + (gs.length ? gs.slice(0, 4).map((g) => '<i style="background:' + L().GROUPS[g].color + '"></i>').join('') : '<i></i>') + '</span>' +
        '<span class="sch-plan-t"><b>' + esc(p.name) + '</b><small>' + p.items.length + (p.items.length === 1 ? ' esercizio' : ' esercizi') + (lbl ? ' · ' + esc(lbl) : '') + '</small>' +
        '<small class="sch-plan-d">Modificata ' + fmtDate(p.updated) + '</small></span>' +
        '<span class="sch-plan-go" aria-hidden="true">›</span></button></li>';
    });
    return h + '</ul>';
  }

  /* ---------- esercizi base per i 5 gruppi principali ---------- */
  const BASE = [
    { k: 'petto', n: 'Petto', g: ['petto'], ex: ['panca-piana', 'panca-inclinata-manubri', 'croci-cavi'] },
    { k: 'schiena', n: 'Schiena', g: ['schiena'], ex: ['lat-machine', 'rematore-bilanciere', 'pulley-basso'] },
    { k: 'spalle', n: 'Spalle', g: ['spalle'], ex: ['shoulder-press-manubri', 'alzate-laterali', 'alzate-posteriori'] },
    { k: 'braccia', n: 'Braccia', g: ['bicipiti', 'tricipiti'], ex: ['curl-bilanciere', 'curl-martello', 'pushdown-corda'] },
    { k: 'gambe', n: 'Gambe', g: ['gambe'], ex: ['squat', 'leg-press', 'stacco-rumeno'] },
  ];
  function baseHtml() {
    const lib = L();
    return '<h3 class="section-title">Esercizi base per gruppo</h3><div class="sch-base">' + BASE.map((b) => {
      const exs = b.ex.map((id) => lib.byId(id)).filter(Boolean);
      const col = lib.GROUPS[b.g[0]].color;
      const mus = [].concat(...b.g.map((g) => lib.GROUPS[g].muscles));
      return '<section class="card sch-bcard" style="--gc:' + col + '"><header><span class="sch-bmap">' + window.MUSCLEMAP.svg({ pri: mus, sec: [], color: col, cls: 'mm-row' }) + '</span>' +
        '<span class="sch-bh"><b>' + b.n + '</b><small>' + exs.length + ' esercizi base</small></span></header><ol>' +
        exs.map((ex) => '<li><button type="button" data-sch="ex" data-id="' + ex.id + '"><span><b>' + esc(ex.n) + '</b><small>' + reps(ex) + ' · recupero ' + C().fmtRest(ex.rec) + '</small></span>' + svgArrow('M9 5l7 7-7 7') + '</button></li>').join('') +
        '</ol><button type="button" class="btn sch-bmake" data-sch="base-plan" data-k="' + b.k + '">' + ico('newplan', 18) + 'Crea scheda «' + b.n + ' base»</button></section>';
    }).join('') + '</div>';
  }
  async function makeBasePlan(k) {
    const b = BASE.find((x) => x.k === k); if (!b) return;
    const name = b.n + ' base';
    const ex = store.all().find((p) => p.name === name);
    if (ex) { go({ v: 'plan', id: ex.id }); toast('Hai già «' + name + '»: eccola'); return; }
    const p = C().addItems(C().makePlan(name), b.ex.map((id) => L().byId(id)).filter(Boolean));
    if (await save(p)) { go({ v: 'plan', id: p.id }); toast('Scheda «' + name + '» creata: puoi cambiarla come vuoi'); }
  }

  function homeHtml() {
    const lib = L();
    let h = bar(nav.from === 'tab' ? 'Allenamento' : 'Schede di allenamento', 'Le tue schede e ' + lib.EXERCISES.length + ' esercizi in 8 gruppi muscolari');
    if (!nav.q) h += runBanner();
    h += searchBox('Cerca un esercizio o un muscolo');
    // pulsante ben visibile (lo stesso pannello del pulsante tondo col manubrio)
    if (!nav.q) h += '<button class="btn btn-accent btn-block sch-add-cta" type="button" data-sch="hub">' + ico('plus', 20) + 'Aggiungi allenamento</button>';
    if (nav.q) return h + '<div id="schList">' + list(C().filterExercises(lib, { q: nav.q }), true) + '</div>';
    h += plansHtml();
    if (window.ALLENA_PROG && runReady) h += window.ALLENA_PROG.homeCard();
    h += baseHtml();
    h += '<h3 class="section-title">Libreria esercizi</h3><div class="sch-groups">';
    Object.keys(lib.GROUPS).forEach((k) => {
      const g = lib.GROUPS[k];
      const n = lib.EXERCISES.filter((e) => e.g === k).length;
      h += '<button class="sch-group" type="button" data-sch="group" data-g="' + k + '" style="--gc:' + g.color + '">' +
        groupMap(k) + '<span class="sch-group-t"><b>' + g.label + '</b><small>' + n + ' esercizi</small></span></button>';
    });
    return h + '</div>';
  }

  /* ---------- gruppo e dettaglio esercizio ---------- */
  function groupHtml(gk) {
    const lib = L(); const g = lib.GROUPS[gk];
    const all = lib.EXERCISES.filter((e) => e.g === gk);
    const eqs = C().equipmentOf(lib, gk);
    if (nav.eq && !eqs.includes(nav.eq)) nav.eq = '';
    let h = bar(g.label, all.length + ' esercizi');
    h += '<div class="sch-hero" style="--gc:' + g.color + '">' + window.MUSCLEMAP.svg({ pri: g.muscles, color: g.color, cls: 'mm-hero', label: 'Muscoli: ' + g.muscles.map((m) => lib.MUSCLES[m]).join(', ') }) + '</div>';
    h += searchBox('Cerca in ' + g.label.toLowerCase());
    h += '<div class="sch-filter" role="radiogroup" aria-label="Filtra per attrezzatura">' +
      ['', ...eqs].map((k) => '<button type="button" role="radio" class="sch-chip" data-sch="eq" data-eq="' + k + '" aria-checked="' + (nav.eq === k) + '">' + (k ? lib.EQUIP[k] : 'Tutti') + '</button>').join('') + '</div>';
    return h + '<div id="schList">' + list(C().filterExercises(lib, { g: gk, q: nav.q, eq: nav.eq })) + '</div>';
  }

  function exHtml(id) {
    const lib = L(); const ex = lib.byId(id);
    if (!ex) return bar('Esercizio') + '<p class="hint">Esercizio non trovato.</p>';
    const g = lib.GROUPS[ex.g];
    let h = bar(ex.n, g.label);
    h += '<div class="card sch-detail" style="--gc:' + g.color + '">';
    h += '<div class="sch-detail-img">' + exImg(ex, 'mm-hero') + '</div>';
    h += '<div class="sch-legend"><span><i class="lg-pri"></i>Principale</span><span><i class="lg-sec"></i>Secondari</span></div>';
    h += '<dl class="sch-muscles"><dt>Muscolo principale</dt><dd>' + esc(lib.MUSCLES[ex.pri]) + '</dd>' +
      '<dt>Secondari</dt><dd>' + esc(ex.sec.length ? ex.sec.map((m) => lib.MUSCLES[m]).join(', ') : 'Nessuno in particolare') + '</dd>' +
      '<dt>Attrezzatura</dt><dd>' + esc(eqTxt(ex)) + '</dd></dl>';
    h += '<div class="sch-stats">' +
      '<div><small>Serie</small><b>' + ex.s + '</b></div>' +
      '<div><small>' + (ex.t ? 'Secondi' : 'Ripetizioni') + '</small><b>' + esc(ex.r) + '</b></div>' +
      '<div><small>Recupero</small><b>' + C().fmtRest(ex.rec) + '</b></div></div>' +
      '<p class="sch-note">Valori consigliati. In ogni scheda puoi impostare i tuoi.</p></div>';
    h += '<button class="btn btn-accent btn-block sch-addto" type="button" data-sch="add-to" data-id="' + ex.id + '">' + ico('plus', 18) + 'Aggiungi a una scheda</button>';
    if (window.ALLENA_PROG && runReady) h += window.ALLENA_PROG.recordCard(ex.id);
    h += '<h3 class="section-title">Tecnica</h3><ol class="card sch-steps">' + ex.tec.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>';
    h += '<h3 class="section-title">Errori da evitare</h3><ul class="card sch-errs">' + ex.err.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';
    return h;
  }

  /* ---------- scheda personalizzata ---------- */
  function stepper(act, uidv, label, val, txt, dec, inc) {
    return '<div class="sch-step"><span class="sch-step-l">' + label + '</span><div class="sch-step-c">' +
      '<button type="button" class="sch-sb" data-sch="' + act + '" data-uid="' + uidv + '" data-d="-1" aria-label="' + dec + '"' + '>−</button>' +
      '<b aria-live="polite">' + txt + '</b>' +
      '<button type="button" class="sch-sb" data-sch="' + act + '" data-uid="' + uidv + '" data-d="1" aria-label="' + inc + '">+</button></div></div>';
  }

  function itemHtml(it, i, n) {
    const lib = L(); const ex = lib.byId(it.exId);
    const up = '<button type="button" class="sch-ib" data-sch="mv" data-uid="' + it.uid + '" data-d="-1" aria-label="Sposta su"' + (i === 0 ? ' disabled' : '') + '>' + svgArrow('M6 15l6-6 6 6') + '</button>';
    const dn = '<button type="button" class="sch-ib" data-sch="mv" data-uid="' + it.uid + '" data-d="1" aria-label="Sposta giù"' + (i === n - 1 ? ' disabled' : '') + '>' + svgArrow('M6 9l6 6 6-6') + '</button>';
    const rm = '<button type="button" class="sch-rm" data-sch="rm" data-uid="' + it.uid + '">Rimuovi</button>';
    if (!ex) {
      return '<li class="card sch-item sch-item-x"><div class="sch-item-h"><span class="sch-num">' + (i + 1) + '</span>' +
        '<span class="sch-item-t"><b>Esercizio non più disponibile</b><small>Puoi rimuoverlo dalla scheda</small></span></div><div class="sch-item-f">' + rm + '</div></li>';
    }
    const g = lib.GROUPS[ex.g];
    return '<li class="card sch-item" style="--gc:' + g.color + '" data-uid="' + it.uid + '">' +
      '<div class="sch-item-h"><span class="sch-num">' + (i + 1) + '</span>' +
      '<button type="button" class="sch-item-t" data-sch="ex" data-id="' + ex.id + '"><b>' + esc(ex.n) + '</b><small>' + esc(lib.MUSCLES[ex.pri] + ' · ' + eqTxt(ex)) + '</small></button>' +
      '<span class="sch-mv">' + up + dn + '</span></div>' +
      '<div class="sch-item-g">' +
      stepper('sets', it.uid, 'Serie', it.s, String(it.s), 'Una serie in meno', 'Una serie in più') +
      stepper('rest', it.uid, 'Recupero', it.rec, C().fmtRest(it.rec), 'Recupero più corto', 'Recupero più lungo') +
      '</div><div class="sch-item-f"><label class="sch-reps"><span>' + (ex.t ? 'Secondi' : 'Ripetizioni') + '</span>' +
      '<input type="text" inputmode="text" maxlength="20" data-reps="' + it.uid + '" value="' + esc(it.r) + '" aria-label="' + (ex.t ? 'Secondi' : 'Ripetizioni') + ' di ' + esc(ex.n) + '" autocomplete="off"></label>' + rm + '</div></li>';
  }

  function planHtml(id) {
    const p = store && store.get(id);
    if (!p) return bar('Scheda') + '<p class="hint">Questa scheda non esiste più.</p>';
    const n = p.items.length;
    let h = bar(p.name, n + (n === 1 ? ' esercizio' : ' esercizi'));
    const act0 = window.ALLENA && window.ALLENA.active();
    if (act0 && act0.planId !== p.id) h += runBanner();
    h += '<div class="sch-acts">' +
      '<button class="btn" type="button" data-sch="rename">' + ico('pen', 18) + 'Rinomina</button>' +
      '<button class="btn" type="button" data-sch="dup">' + ico('copy', 18) + 'Duplica</button>' +
      '<button class="btn btn-danger" type="button" data-sch="del">' + ico('trash', 18) + 'Elimina</button></div>';
    if (!n) {
      h += '<div class="card sch-noplan"><span class="sch-noplan-ico">' + ico('dumbbell', 26) + '</span><p><b>La scheda è vuota</b></p>' +
        '<p class="muted">Aggiungi gli esercizi dalla libreria: potrai cambiare serie, ripetizioni e recupero solo per questa scheda.</p></div>';
    } else {
      h += '<ol class="sch-items">' + p.items.map((it, i) => itemHtml(it, i, n)).join('') + '</ol>';
    }
    const act = window.ALLENA && window.ALLENA.active();
    if (n) h += '<button class="btn btn-accent btn-block sch-cta sch-start" type="button" data-run="start" data-id="' + esc(p.id) + '">' + ico('barbell', 20) + (act && act.planId === p.id ? 'Riprendi allenamento' : 'Inizia allenamento') + '</button>';
    h += '<button class="btn ' + (n ? '' : 'btn-accent ') + 'btn-block sch-cta" type="button" data-sch="pick">' + ico('plus', 18) + 'Aggiungi esercizi</button>';
    return h;
  }

  /* ---------- scelta esercizi da aggiungere ---------- */
  function pickRows(p) {
    const lib = L();
    const items = C().filterExercises(lib, { g: nav.pg, q: nav.q });
    if (!items.length) return emptyList();
    const count = {}; p.items.forEach((it) => { count[it.exId] = (count[it.exId] || 0) + 1; });
    return '<ul class="sch-list">' + items.map((ex) => {
      const g = lib.GROUPS[ex.g]; const c = count[ex.id] || 0;
      return '<li><button class="sch-ex sch-pick' + (c ? ' on' : '') + '" type="button" data-sch="pick-add" data-id="' + ex.id + '" style="--gc:' + g.color + '" aria-label="Aggiungi ' + esc(ex.n) + '">' +
        '<span class="sch-ex-img">' + exImg(ex, 'mm-row') + '</span>' +
        '<span class="sch-ex-t"><b>' + esc(ex.n) + '</b><small>' + esc(sub(ex, true)) + '</small></span>' +
        '<span class="sch-pick-b">' + (c ? '✓' + (c > 1 ? ' ×' + c : '') : ico('plus', 18)) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function pickHtml(id) {
    const p = store && store.get(id);
    if (!p) return bar('Aggiungi esercizi') + '<p class="hint">Questa scheda non esiste più.</p>';
    const lib = L();
    let h = bar('Aggiungi esercizi', 'a «' + p.name + '»');
    h += searchBox('Cerca un esercizio o un muscolo');
    h += '<div class="sch-filter" role="radiogroup" aria-label="Filtra per gruppo muscolare">' +
      ['', ...Object.keys(lib.GROUPS)].map((k) => '<button type="button" role="radio" class="sch-chip" data-sch="pg" data-g="' + k + '" aria-checked="' + (nav.pg === k) + '">' + (k ? lib.GROUPS[k].label : 'Tutti') + '</button>').join('') + '</div>';
    h += '<div id="schList">' + pickRows(p) + '</div>';
    h += '<div class="sch-done-wrap"><button class="btn btn-accent btn-block sch-done" type="button" data-sch="back">Fatto · ' + p.items.length + (p.items.length === 1 ? ' esercizio' : ' esercizi') + '</button></div>';
    return h;
  }

  /* ---------- render ---------- */
  function render() {
    const root = $('#schedeRoot'); if (!root || !L()) return;
    const R = window.ALLENA;
    if (!store) { loadStore().then(render); root.innerHTML = '<p class="hint">Caricamento…</p>'; return; }
    if (R && !runReady) { R.load().then(() => { runReady = true; render(); }); if (!root.innerHTML) root.innerHTML = '<p class="hint">Caricamento…</p>'; return; }
    const t = top();
    const P = window.ALLENA_PROG;
    root.innerHTML = t.v === 'run' ? R.runHtml() : t.v === 'fine' ? R.doneHtml(t.id) : t.v === 'prog' ? P.progHtml() : t.v === 'exprog' ? P.exHtml(t.id) : t.v === 'sess' ? P.sessHtml(t.id) : t.v === 'ex' ? exHtml(t.id) : t.v === 'group' ? groupHtml(t.g) : t.v === 'plan' ? planHtml(t.id) : t.v === 'pick' ? pickHtml(t.id) : homeHtml();
    root.classList.toggle('sch-picking', t.v === 'pick');
    root.classList.toggle('sch-running', t.v === 'run');
    const view = $('#view-schede'); if (view) view.classList.toggle('sch-no-fab', ['pick', 'run', 'fine', 'prog', 'exprog', 'sess'].includes(t.v));
  }
  let runReady = false;
  const runBanner = () => (window.ALLENA && runReady ? window.ALLENA.banner() : '');

  // aggiorna solo la lista (per non perdere il focus della tastiera mentre si scrive)
  function renderList() {
    const t = top(); const box = $('#schList');
    const clear = $('#schedeRoot .sch-clear');
    if (!box || (!!clear) !== !!nav.q) return render();
    if (t.v === 'home' && !nav.q) return render();
    if (t.v === 'pick') { const p = store.get(t.id); box.innerHTML = p ? pickRows(p) : ''; return; }
    box.innerHTML = t.v === 'group' ? list(C().filterExercises(L(), { g: t.g, q: nav.q, eq: nav.eq })) : list(C().filterExercises(L(), { q: nav.q }), true);
  }

  // ri-disegna mantenendo la posizione (dopo una modifica nella scheda)
  function rerender(focusSel) {
    const y = window.scrollY; render(); window.scrollTo({ top: y });
    if (focusSel) { const el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  }

  function go(screen) { nav.stack.push(screen); render(); window.scrollTo({ top: 0 }); }
  function back() {
    if (nav.stack.length > 1) {
      const leaving = nav.stack.pop();
      if (leaving.v === 'group' || leaving.v === 'pick') { nav.q = ''; nav.eq = ''; nav.pg = ''; }
      render(); window.scrollTo({ top: 0 }); return;
    }
    nav.q = '';
    if (A().showTab) A().showTab('oggi');
    if (nav.from === 'move' && A().showPane) A().showPane('move');
  }

  /* ---------- salvataggio ---------- */
  async function save(plan) {
    try { await store.put(plan); return true; } catch (_) { toast('Non sono riuscito a salvare. Riprova.', 'var(--danger)'); return false; }
  }
  async function editPlan(id, fn, focusSel) {
    const p = store.get(id); if (!p) return;
    const n = fn(p); if (!n || n === p) return;
    if (await save(n)) rerender(focusSel);
  }
  const curPlanId = () => { const t = top(); return t.v === 'plan' || t.v === 'pick' ? t.id : null; };

  /* ---------- pannelli (crea, rinomina, elimina, aggiungi a…) ---------- */
  function nameSheet(mode, p) {
    const title = mode === 'new' ? 'Nuova scheda' : 'Rinomina scheda';
    A().openSheet(
      '<div class="sheet-head"><div><h3>' + title + '</h3><p class="muted">' + (mode === 'new' ? 'Dalle un nome che ti dica subito cosa alleni' : 'Il nuovo nome vale anche per lo storico futuro') + '</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<form id="schsForm" class="sch-form" data-mode="' + mode + '" data-id="' + (p ? esc(p.id) : '') + '" novalidate>' +
      '<label class="sch-field"><span>Nome</span><input id="schsName" type="text" maxlength="' + C().LIM.name + '" value="' + esc(p ? p.name : '') + '" placeholder="Es. Petto e tricipiti" autocomplete="off" enterkeyhint="done" required></label>' +
      (mode === 'new' ? '<div class="chips sch-sugg">' + ['Push', 'Pull', 'Gambe', 'Full body', 'Parte alta', 'Parte bassa'].map((s) => '<button type="button" class="sch-sg" data-schs="sugg" data-v="' + s + '">' + s + '</button>').join('') + '</div>' : '') +
      '<p class="sch-err" id="schsErr" hidden>Scrivi un nome per la scheda.</p>' +
      '<button class="btn btn-accent btn-block" type="submit">' + (mode === 'new' ? 'Crea scheda' : 'Salva') + '</button></form>'
    );
    setTimeout(() => { const i = $('#schsName'); if (i) { i.focus(); i.select(); } }, 320);
  }

  function delSheet(p) {
    A().openSheet(
      '<div class="sheet-head"><div><h3>Eliminare la scheda?</h3><p class="muted">«' + esc(p.name) + '» · ' + p.items.length + ' esercizi</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<p class="sch-confirm">La scheda sparirà dall\'elenco. Gli allenamenti già fatti con questa scheda restano nello storico.</p>' +
      '<div class="sch-confirm-b"><button class="btn" type="button" data-close>Annulla</button><button class="btn btn-del" type="button" data-schs="del-ok" data-id="' + esc(p.id) + '">' + ico('trash', 18) + 'Elimina</button></div>'
    );
  }

  function addToSheet(exId) {
    const ex = L().byId(exId); if (!ex) return;
    const plans = store.all();
    A().openSheet(
      '<div class="sheet-head"><div><h3>Aggiungi a una scheda</h3><p class="muted">' + esc(ex.n) + '</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      (plans.length ? '<ul class="sch-plans">' + plans.map((p) => '<li><button class="sch-plan" type="button" data-schs="add-to" data-id="' + esc(p.id) + '" data-ex="' + ex.id + '">' +
        '<span class="sch-plan-t"><b>' + esc(p.name) + '</b><small>' + p.items.length + (p.items.length === 1 ? ' esercizio' : ' esercizi') + '</small></span><span class="sch-plan-go">' + ico('plus', 20) + '</span></button></li>').join('') + '</ul>' : '<p class="muted">Non hai ancora schede.</p>') +
      '<button class="btn btn-block sch-cta" type="button" data-schs="new-with" data-ex="' + ex.id + '">' + ico('plus', 18) + 'Nuova scheda con questo esercizio</button>'
    );
  }
  let pendingEx = null; // esercizio da mettere nella scheda appena creata

  /* ---------- pannello "Aggiungi allenamento" (pulsante col bilanciere) ---------- */
  function hubSheet() {
    const D = window.APP_DATA; let plan = null;
    try { plan = D && D.planFor ? D.planFor(new Date()) : null; } catch (_) { plan = null; }
    const T = [
      ...(store && store.all().some((p) => p.items.length) ? [['start', 'barbell', window.ALLENA && window.ALLENA.active() ? 'Riprendi o inizia' : 'Inizia una scheda', window.ALLENA && window.ALLENA.active() ? 'Hai un allenamento in corso' : 'Allenati serie per serie', 'c-gym ahub-wide']] : []),
      ['today', 'today', 'Allenamento di oggi', plan && plan.title ? plan.title : 'Spunta gli esercizi del giorno', 'c-today'],
      ['one', 'dumbbell', 'Esercizio singolo', 'Registra solo quello che hai fatto', 'c-str'],
      ['gym', 'barbell', 'Palestra / pesi', 'Più esercizi con serie e kg', 'c-gym'],
      ['run', 'run', 'Corsa', 'Km, minuti e ritmo', 'c-run'],
      ['walk', 'walk', 'Camminata', 'Uscita a piedi o tapis roulant', 'c-walk'],
      ['abs', 'core', 'Addominali', 'Il circuito di oggi', 'c-abs'],
      ['act', 'pulse', 'Altra attività', 'Bici, nuoto, sport, yoga…', 'c-act'],
      ['sug', 'sparkle', 'Allenamenti consigliati', 'Pronti da fare, per livello', 'c-sug'],
      ['plan', 'newplan', 'Nuova scheda', 'Crea la tua scheda', 'c-plan'],
      ['steps', 'route', 'Passi', 'Aggiorna i passi di oggi', 'c-step'],
    ];
    A().openSheet(
      '<div class="sheet-head"><div><h3>Aggiungi allenamento</h3><p class="muted">Scegli cosa registrare o cosa fare</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="ahub">' + T.map((t) => '<button type="button" class="ahub-tile ' + t[4] + '" data-schs="hub-' + t[0] + '"><span class="hub-ico">' + ico(t[1], 22) + '</span><span class="ahub-t"><b>' + esc(t[2]) + '</b><small>' + esc(t[3]) + '</small></span></button>').join('') + '</div>' +
      '<button type="button" class="btn btn-block ahub-search" data-schs="hub-search">' + ico('search', 18) + 'Cerca un esercizio nella libreria</button>'
    );
  }
  function hubGo(a) {
    const ACT = window.ACT; const later = (fn) => { A().closeSheet(); setTimeout(fn, 260); };
    const toOggi = (sel) => later(() => {
      A().showTab('oggi'); if (A().showPane) A().showPane('move');
      const el = document.querySelector(sel); if (!el) return;
      const t = el.previousElementSibling || el; t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    });
    if (a === 'hub-today') return toOggi('#workoutHead');
    if (a === 'hub-abs') return toOggi('#absBox');
    if (a === 'hub-one') return later(() => ACT && ACT.open('one'));
    if (a === 'hub-gym') return later(() => ACT && ACT.open('form', { type: 'palestra' }));
    if (a === 'hub-run') return later(() => ACT && ACT.open('form', { type: 'corsa' }));
    if (a === 'hub-walk') return later(() => ACT && ACT.open('form', { type: 'camminata' }));
    if (a === 'hub-act') return later(() => ACT && ACT.open('log'));
    if (a === 'hub-sug') return later(() => ACT && ACT.open('sug'));
    if (a === 'hub-steps') return later(() => { if (!ACT) return; ACT.open('log'); setTimeout(() => { const i = $('#stepIn'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 250); });
    if (a === 'hub-start') return window.ALLENA && window.ALLENA.pickSheet();
    if (a === 'hub-plan') { pendingEx = null; return nameSheet('new'); }
    if (a === 'hub-search') return later(() => { nav.stack = [{ v: 'home' }]; nav.q = ''; render(); window.scrollTo({ top: 0 }); const i = $('#schQ'); if (i) i.focus(); });
  }

  async function onSheetClick(e) {
    const b = e.target.closest('[data-schs]'); if (!b) return;
    const a = b.dataset.schs;
    if (a.startsWith('hub-')) return hubGo(a);
    if (a === 'sugg') { const i = $('#schsName'); if (i) { i.value = b.dataset.v; i.focus(); } return; }
    if (a === 'del-ok') {
      const id = b.dataset.id; const p = store.get(id);
      try { await store.remove(id); } catch (_) { toast('Non sono riuscito a eliminare. Riprova.', 'var(--danger)'); return; }
      A().closeSheet();
      while (nav.stack.length > 1 && (top().id === id)) nav.stack.pop();
      render(); window.scrollTo({ top: 0 });
      toast('Scheda «' + (p ? p.name : '') + '» eliminata');
      return;
    }
    if (a === 'add-to') {
      const p = store.get(b.dataset.id); const ex = L().byId(b.dataset.ex); if (!p || !ex) return;
      if (await save(C().addItems(p, [ex]))) { A().closeSheet(); toast('Aggiunto a «' + p.name + '»'); }
      return;
    }
    if (a === 'new-with') { pendingEx = b.dataset.ex; nameSheet('new'); }
  }

  async function onSheetSubmit(e) {
    if (e.target.id !== 'schsForm') return;
    e.preventDefault();
    const f = e.target; const name = C().cleanName($('#schsName').value);
    if (!name) { const er = $('#schsErr'); if (er) er.hidden = false; $('#schsName').focus(); return; }
    if (f.dataset.mode === 'new') {
      let p = C().makePlan(name);
      const ex = pendingEx && L().byId(pendingEx); pendingEx = null;
      if (ex) p = C().addItems(p, [ex]);
      if (!(await save(p))) return;
      A().closeSheet();
      if (ex) { toast('Scheda «' + p.name + '» creata con ' + ex.n); render(); return; }
      setTimeout(() => go({ v: 'plan', id: p.id }), 230);
    } else {
      const p = store.get(f.dataset.id); if (!p) return;
      if (!(await save(C().renamePlan(p, name)))) return;
      A().closeSheet(); render();
    }
  }

  /* ---------- eventi nella vista ---------- */
  async function onClick(e) {
    const b = e.target.closest('[data-sch]'); if (!b || b.disabled) return;
    const a = b.dataset.sch; const pid = curPlanId();
    if (a === 'hub') hubSheet();
    else if (a === 'back') back();
    else if (a === 'group') { nav.q = ''; nav.eq = ''; go({ v: 'group', g: b.dataset.g }); }
    else if (a === 'ex') go({ v: 'ex', id: b.dataset.id });
    else if (a === 'eq') { nav.eq = b.dataset.eq; render(); }
    else if (a === 'pg') { nav.pg = b.dataset.g; const y = window.scrollY; render(); window.scrollTo({ top: y }); }
    else if (a === 'clear') { nav.q = ''; render(); const i = $('#schQ'); if (i) i.focus(); }
    else if (a === 'reset') { nav.q = ''; nav.eq = ''; nav.pg = ''; render(); }
    else if (a === 'new') { pendingEx = null; nameSheet('new'); }
    else if (a === 'plan') go({ v: 'plan', id: b.dataset.id });
    else if (a === 'base-plan') makeBasePlan(b.dataset.k);
    else if (a === 'add-to') addToSheet(b.dataset.id);
    else if (!pid) return;
    else if (a === 'rename') nameSheet('rename', store.get(pid));
    else if (a === 'del') delSheet(store.get(pid));
    else if (a === 'dup') {
      const p = store.get(pid); if (!p) return;
      const d = C().duplicatePlan(p, store.all().map((x) => x.name));
      if (await save(d)) { nav.stack[nav.stack.length - 1] = { v: 'plan', id: d.id }; render(); window.scrollTo({ top: 0 }); toast('Creata «' + d.name + '»: ora stai modificando la copia'); }
    }
    else if (a === 'pick') { nav.q = ''; nav.pg = ''; go({ v: 'pick', id: pid }); }
    else if (a === 'pick-add') {
      const p = store.get(pid); const ex = L().byId(b.dataset.id); if (!p || !ex) return;
      if (await save(C().addItems(p, [ex]))) {
        const box = $('#schList'); if (box) box.innerHTML = pickRows(store.get(pid));
        const done = $('.sch-done'); const n = store.get(pid).items.length;
        if (done) done.textContent = 'Fatto · ' + n + (n === 1 ? ' esercizio' : ' esercizi');
        if (A().haptic) A().haptic();
      }
    }
    else if (a === 'mv') editPlan(pid, (p) => C().moveItem(p, b.dataset.uid, Number(b.dataset.d)), '[data-sch="mv"][data-uid="' + b.dataset.uid + '"][data-d="' + b.dataset.d + '"]');
    else if (a === 'rm') {
      const p = store.get(pid); const it = p && p.items.find((x) => x.uid === b.dataset.uid); if (!it) return;
      const idx = p.items.indexOf(it);
      if (await save(C().removeItem(p, it.uid))) {
        rerender();
        const ex = L().byId(it.exId);
        undoToast((ex ? ex.n : 'Esercizio') + ' rimosso', async () => {
          const cur = store.get(pid); if (!cur) return;
          const items = cur.items.slice(); items.splice(Math.min(idx, items.length), 0, it);
          if (await save(Object.assign({}, cur, { items, updated: Date.now() }))) rerender();
        });
      }
    }
    else if (a === 'sets') editPlan(pid, (p) => { const it = p.items.find((x) => x.uid === b.dataset.uid); return it && C().updateItem(p, it.uid, { s: it.s + Number(b.dataset.d) }); }, '[data-sch="sets"][data-uid="' + b.dataset.uid + '"][data-d="' + b.dataset.d + '"]');
    else if (a === 'rest') editPlan(pid, (p) => { const it = p.items.find((x) => x.uid === b.dataset.uid); return it && C().updateItem(p, it.uid, { rec: it.rec + Number(b.dataset.d) * C().LIM.restStep }); }, '[data-sch="rest"][data-uid="' + b.dataset.uid + '"][data-d="' + b.dataset.d + '"]');
  }

  // avviso con "Annulla" (per la rimozione di un esercizio)
  function undoToast(msg, onUndo) {
    let el = $('#schUndo');
    if (!el) { el = document.createElement('div'); el.id = 'schUndo'; el.className = 'sch-undo'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = '<span>' + esc(msg) + '</span><button type="button">Annulla</button>';
    el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 5000);
    el.querySelector('button').onclick = () => { el.classList.remove('show'); onUndo(); };
  }

  async function onChange(e) {
    const t = e.target;
    if (t.dataset && t.dataset.reps) {
      const pid = curPlanId(); const p = pid && store.get(pid); if (!p) return;
      const it = p.items.find((x) => x.uid === t.dataset.reps); if (!it) return;
      const r = C().cleanReps(t.value);
      if (!r) { t.value = it.r; toast('Scrivi un numero, ad esempio 10 oppure 8-12', 'var(--danger)'); return; }
      t.value = r;
      if (r !== it.r) await save(C().updateItem(p, it.uid, { r }));
    }
  }
  function onInput(e) {
    if (e.target.id !== 'schQ') return;
    const had = !!nav.q;
    nav.q = e.target.value;
    // nel picker la ricerca vale su tutta la libreria
    if (nav.q && nav.pg && top().v === 'pick') { nav.pg = ''; render(); const i = $('#schQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
    if (had !== !!nav.q) { render(); const i = $('#schQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    else renderList();
  }

  // apre la sezione (from: 'move' = torna al pannello Attività)
  function open(from) {
    nav.stack = [{ v: 'home' }]; nav.q = ''; nav.eq = ''; nav.pg = ''; nav.from = from || 'move';
    if (A().showTab) A().showTab('schede');
  }

  function init() {
    const root = $('#schedeRoot'); if (!root) return;
    root.addEventListener('click', onClick);
    const fab = $('#schFab'); if (fab) fab.addEventListener('click', hubSheet);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.reps) e.target.blur(); });
    root.addEventListener('submit', (e) => e.preventDefault());
    const sb = $('#sheetBody');
    if (sb) { sb.addEventListener('click', onSheetClick); sb.addEventListener('submit', onSheetSubmit); }
    document.addEventListener('click', (e) => { if (e.target.closest('[data-schede-open]')) open('move'); });
    // scheda "Allenamento" nella barra in basso: riparte sempre dalla pagina iniziale
    const tab = document.querySelector('.tab[data-tab="schede"]');
    if (tab) tab.addEventListener('click', () => { nav.stack = [{ v: 'home' }]; nav.q = ''; nav.eq = ''; nav.pg = ''; nav.from = 'tab'; }, true);
    loadStore();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // usati dalla modalità allenamento (allena.js)
  function showRunScreen(screen, replace) {
    const v = $('#view-schede');
    const away = !!(v && v.hidden && A().showTab);
    if (away) {
      // arrivo da un'altra scheda in basso: "indietro" porta alla pagina Allenamento
      nav.stack = [{ v: 'home' }, screen]; nav.from = 'tab'; nav.q = ''; nav.eq = ''; nav.pg = '';
    } else if (replace && top().v === 'run') nav.stack[nav.stack.length - 1] = screen;
    else if (top().v !== screen.v || top().id !== screen.id) nav.stack.push(screen);
    if (away) A().showTab('schede'); else render();
    window.scrollTo({ top: 0 });
  }
  const _ = {
    bar, map, arrow: svgArrow, top, render: () => render(),
    getPlan: (id) => store && store.get(id), plans: () => (store ? store.all() : []),
    goRun: () => showRunScreen({ v: 'run' }),
    goDone: (id) => showRunScreen({ v: 'fine', id }, true),
    leaveRun: () => { if (top().v === 'run') { if (nav.stack.length > 1) nav.stack.pop(); else nav.stack = [{ v: 'home' }]; } render(); window.scrollTo({ top: 0 }); },
    go: (screen) => go(screen),
    back: () => back(),
    newPlan: () => { pendingEx = null; nameSheet('new'); },
    openProg: () => showRunScreen({ v: 'prog' }),
    home: () => { while (nav.stack.length > 1) nav.stack.pop(); nav.stack[0] = { v: 'home' }; render(); window.scrollTo({ top: 0 }); },
  };
  window.SCHEDE = { open, render, back, _ };
})();
