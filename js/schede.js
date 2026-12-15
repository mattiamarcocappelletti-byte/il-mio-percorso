/* Schede di allenamento – Fase 1: libreria esercizi (gruppi, ricerca, filtro attrezzatura, dettaglio).
   Vista: #view-schede (aperta da Oggi › Attività e dal pulsante "+"). */
(function () {
  'use strict';
  const L = () => window.EXLIB;
  const C = () => window.SCHEDE_CALC;
  const A = () => window.APP || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // navigazione interna: pila di schermate { v: 'home' | 'group' | 'ex', g, id }
  const nav = { stack: [{ v: 'home' }], q: '', eq: '', from: 'move' };
  const top = () => nav.stack[nav.stack.length - 1];

  function map(ex, size, label) {
    const g = L().GROUPS[ex.g];
    return window.MUSCLEMAP.svg({ pri: [ex.pri], sec: ex.sec, color: g.color, label: label || '', cls: size || '' });
  }
  function groupMap(gk) {
    const g = L().GROUPS[gk];
    return window.MUSCLEMAP.svg({ pri: g.muscles, sec: [], color: g.color, cls: 'mm-card' });
  }
  function exImg(ex, cls) {
    if (ex.img) return '<img class="sch-img ' + (cls || '') + '" src="' + esc(ex.img) + '" alt="' + esc(ex.n) + '" loading="lazy">';
    return map(ex, cls, 'Muscoli coinvolti: ' + L().MUSCLES[ex.pri]);
  }
  const reps = (ex) => ex.s + ' × ' + ex.r + (ex.t ? ' s' : '');
  const eqTxt = (ex) => ex.eq.map((k) => L().EQUIP[k]).join(' · ');

  function bar(title, sub) {
    return '<div class="sch-bar"><button class="sch-back" type="button" data-sch="back" aria-label="Indietro">' +
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<div class="sch-bar-t"><h2>' + esc(title) + '</h2>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>';
  }

  function searchBox(ph) {
    return '<label class="sch-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>' +
      '<input type="search" id="schQ" placeholder="' + esc(ph) + '" value="' + esc(nav.q) + '" autocomplete="off" enterkeyhint="search" aria-label="' + esc(ph) + '">' +
      (nav.q ? '<button type="button" class="sch-clear" data-sch="clear" aria-label="Cancella ricerca">✕</button>' : '') + '</label>';
  }

  function exRow(ex, showGroup) {
    const g = L().GROUPS[ex.g];
    return '<li><button class="sch-ex" type="button" data-sch="ex" data-id="' + ex.id + '" style="--gc:' + g.color + '">' +
      '<span class="sch-ex-img">' + exImg(ex, 'mm-row') + '</span>' +
      '<span class="sch-ex-t"><b>' + esc(ex.n) + '</b><small>' + esc((showGroup ? g.label + ' · ' : '') + L().MUSCLES[ex.pri]) + '</small>' +
      '<small class="sch-ex-eq">' + esc(eqTxt(ex)) + '</small></span>' +
      '<span class="sch-ex-r">' + esc(reps(ex)) + '</span></button></li>';
  }

  function list(items, showGroup) {
    if (!items.length) {
      return '<div class="card sch-empty"><p><b>Nessun esercizio trovato</b></p><p class="muted">Prova un altro nome o togli il filtro.</p>' +
        '<button class="btn" type="button" data-sch="reset">Mostra tutti</button></div>';
    }
    return '<ul class="sch-list">' + items.map((e) => exRow(e, showGroup)).join('') + '</ul>';
  }

  /* ---------- schermate ---------- */
  function homeHtml() {
    const lib = L();
    let h = bar('Schede di allenamento', lib.EXERCISES.length + ' esercizi in 8 gruppi muscolari');
    h += searchBox('Cerca un esercizio o un muscolo');
    if (nav.q) return h + '<div id="schList">' + list(C().filterExercises(lib, { q: nav.q }), true) + '</div>';
    h += '<h3 class="section-title">Libreria esercizi</h3><div class="sch-groups">';
    Object.keys(lib.GROUPS).forEach((k) => {
      const g = lib.GROUPS[k];
      const n = lib.EXERCISES.filter((e) => e.g === k).length;
      h += '<button class="sch-group" type="button" data-sch="group" data-g="' + k + '" style="--gc:' + g.color + '">' +
        groupMap(k) + '<span class="sch-group-t"><b>' + g.label + '</b><small>' + n + ' esercizi</small></span></button>';
    });
    return h + '</div>';
  }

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
      '<div><small>Recupero</small><b>' + C().fmtRest(ex.rec) + '</b></div></div></div>';
    h += '<h3 class="section-title">Tecnica</h3><ol class="card sch-steps">' + ex.tec.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>';
    h += '<h3 class="section-title">Errori da evitare</h3><ul class="card sch-errs">' + ex.err.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';
    return h;
  }

  function render() {
    const root = $('#schedeRoot'); if (!root || !L()) return;
    const t = top();
    root.innerHTML = t.v === 'ex' ? exHtml(t.id) : t.v === 'group' ? groupHtml(t.g) : homeHtml();
  }

  // aggiorna solo la lista (per non perdere il focus della tastiera mentre si scrive)
  function renderList() {
    const t = top(); const box = $('#schList');
    const clear = $('#schedeRoot .sch-clear');
    if (!box || (!!clear) !== !!nav.q) return render();
    if (t.v === 'home' && !nav.q) return render();
    box.innerHTML = t.v === 'group' ? list(C().filterExercises(L(), { g: t.g, q: nav.q, eq: nav.eq })) : list(C().filterExercises(L(), { q: nav.q }), true);
  }

  function go(screen) { nav.stack.push(screen); render(); window.scrollTo({ top: 0 }); }
  function back() {
    if (nav.stack.length > 1) {
      const leaving = nav.stack.pop();
      if (leaving.v === 'group') { nav.q = ''; nav.eq = ''; }
      render(); window.scrollTo({ top: 0 }); return;
    }
    nav.q = '';
    if (A().showTab) A().showTab('oggi');
    if (nav.from === 'move' && A().showPane) A().showPane('move');
  }

  function onClick(e) {
    const b = e.target.closest('[data-sch]'); if (!b) return;
    const a = b.dataset.sch;
    if (a === 'back') back();
    else if (a === 'group') { nav.q = ''; nav.eq = ''; go({ v: 'group', g: b.dataset.g }); }
    else if (a === 'ex') go({ v: 'ex', id: b.dataset.id });
    else if (a === 'eq') { nav.eq = b.dataset.eq; render(); }
    else if (a === 'clear') { nav.q = ''; render(); const i = $('#schQ'); if (i) i.focus(); }
    else if (a === 'reset') { nav.q = ''; nav.eq = ''; render(); }
  }
  function onInput(e) {
    if (e.target.id !== 'schQ') return;
    const had = !!nav.q;
    nav.q = e.target.value;
    if (had !== !!nav.q) { render(); const i = $('#schQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    else renderList();
  }

  // apre la sezione (from: 'move' = torna al pannello Attività)
  function open(from) {
    nav.stack = [{ v: 'home' }]; nav.q = ''; nav.eq = ''; nav.from = from || 'move';
    if (A().showTab) A().showTab('schede');
  }

  function init() {
    const root = $('#schedeRoot'); if (!root) return;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('submit', (e) => e.preventDefault());
    document.addEventListener('click', (e) => { if (e.target.closest('[data-schede-open]')) open('move'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.SCHEDE = { open, render, back };
})();
