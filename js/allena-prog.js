/* Progressi degli allenamenti (Fase 4)
   Storico delle sessioni, record per esercizio, grafici (peso e volume per esercizio, allenamenti a settimana).
   Legge solo lo storico 'sessioni' (copie fatte a fine allenamento): schede modificate o eliminate non lo cambiano.
   Schermate dentro #schedeRoot: 'prog' (panoramica), 'exprog' (un esercizio), 'sess' (un allenamento). */
(function () {
  'use strict';
  const W = () => window.ALLENA_CALC;
  const L = () => window.EXLIB;
  const A = () => window.APP || {};
  const S = () => window.SCHEDE._;
  const R = () => window.ALLENA;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, s, c) => (window.ICO ? window.ICO.svg(n, s, c) : '');
  const nf = (n, d) => Number(n || 0).toLocaleString('it-IT', { maximumFractionDigits: d == null ? 2 : d });
  const fDay = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
  const fFull = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const fYear = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  const dShort = (t) => fDay.format(new Date(t));
  const dLong = (t) => { const s = fFull.format(new Date(t)); return s.charAt(0).toUpperCase() + s.slice(1); };
  const dYear = (t) => fYear.format(new Date(t));
  const hist = () => (R() ? R().history() : []);
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const unitOf = (e) => (e.timed ? 's' : e.bw && !e.maxKg ? 'rip' : 'kg');

  /* ---------- grafici (SVG, una serie, tocco per il dettaglio) ---------- */
  const CW = 340; const CH = 168; const PL = 36; const PR = 14; const PT = 22; const PB = 26;
  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  function frame(id, title, svg, note) {
    return '<figure class="card pchart" id="' + id + '"><figcaption>' + esc(title) + '</figcaption>' + svg +
      '<p class="pchart-tip" aria-live="polite">' + esc(note || 'Tocca un punto per il dettaglio') + '</p></figure>';
  }
  function grid(lo, hi, y, fmt) {
    let g = '';
    [lo, (lo + hi) / 2, hi].forEach((v) => {
      g += '<line class="grid" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>' +
        '<text x="' + (PL - 6) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + fmt(v) + '</text>';
    });
    return g;
  }
  // etichette dell'asse x: poche, mai sovrapposte
  function xLabels(pts, x) {
    const n = pts.length; const step = Math.max(1, Math.ceil(n / 5));
    return pts.map((p, i) => ((i % step === 0 && n - 1 - i >= step) || i === n - 1 ? '<text x="' + x(i).toFixed(1) + '" y="' + (CH - 8) + '" text-anchor="middle">' + esc(p.label) + '</text>' : '')).join('');
  }
  // pts: [{ label, v, tip }]
  function lineChart(id, title, pts, unit) {
    const n = pts.length;
    const vals = pts.map((p) => p.v);
    let lo = Math.min(...vals); let hi = Math.max(...vals);
    const pad = Math.max((hi - lo) * 0.15, hi * 0.05, 1);
    // assi su numeri tondi (multipli di 2, 10 o 20) così anche il valore centrale è intero
    const st = hi - lo + 2 * pad > 40 ? 20 : hi - lo + 2 * pad > 12 ? 10 : 2;
    lo = Math.max(0, Math.floor((lo - pad) / st) * st); hi = Math.ceil((hi + pad) / st) * st;
    const cw = CW - PL - PR; const ch = CH - PT - PB;
    const x = (i) => PL + (n === 1 ? cw / 2 : (i / (n - 1)) * cw);
    const y = (v) => PT + ch - ((v - lo) / (hi - lo)) * ch;
    let g = grid(lo, hi, y, (v) => nf(v, 0));
    if (n > 1) g += '<path class="pc-line" d="' + pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ') + '"/>';
    pts.forEach((p, i) => { g += '<circle class="pc-dot" cx="' + x(i).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="4.5"/>'; });
    const last = pts[n - 1]; const lx = x(n - 1);
    g += '<text class="pc-val" x="' + Math.min(lx, CW - PR - 2).toFixed(1) + '" y="' + (y(last.v) - 10).toFixed(1) + '" text-anchor="' + (n === 1 ? 'middle' : 'end') + '">' + nf(last.v) + ' ' + unit + '</text>';
    g += xLabels(pts, x);
    // aree di tocco più larghe del punto
    const hw = n === 1 ? cw / 2 : cw / (n - 1) / 2;
    pts.forEach((p, i) => { g += '<rect class="pc-hit" data-tip="' + esc(p.tip) + '" x="' + (x(i) - hw).toFixed(1) + '" y="' + PT + '" width="' + (hw * 2).toFixed(1) + '" height="' + (CH - PT) + '" tabindex="0" role="img" aria-label="' + esc(p.tip) + '"/>'; });
    return frame(id, title, '<svg class="chart pc-svg" viewBox="0 0 ' + CW + ' ' + CH + '" role="group" aria-label="' + esc(title) + '">' + g + '</svg>', n === 1 ? 'Un solo allenamento: dal prossimo vedrai l\'andamento' : '');
  }
  function barChart(id, title, pts, unit, hiLast, int) {
    const n = pts.length;
    const top0 = Math.max(...pts.map((p) => p.v), 0);
    // conteggi: solo numeri interi sull'asse
    const hi = int ? Math.max(2, Math.ceil(top0 / 2) * 2) : niceMax(top0 || 1);
    const cw = CW - PL - PR; const ch = CH - PT - PB;
    const slot = cw / n; const bw = Math.min(28, slot * 0.62);
    const x = (i) => PL + slot * i + slot / 2;
    const y = (v) => PT + ch - (v / hi) * ch;
    let g = grid(0, hi, y, (v) => nf(v, hi < 10 ? 1 : 0));
    pts.forEach((p, i) => {
      if (!p.v) return;
      const top = y(p.v); const h = PT + ch - top; const r = Math.min(4, h, bw / 2); const l = x(i) - bw / 2;
      g += '<path class="pc-bar' + (hiLast && i === n - 1 ? ' now' : '') + '" d="M' + l.toFixed(1) + ' ' + (PT + ch) + 'V' + (top + r).toFixed(1) + 'Q' + l.toFixed(1) + ' ' + top.toFixed(1) + ' ' + (l + r).toFixed(1) + ' ' + top.toFixed(1) +
        'H' + (l + bw - r).toFixed(1) + 'Q' + (l + bw).toFixed(1) + ' ' + top.toFixed(1) + ' ' + (l + bw).toFixed(1) + ' ' + (top + r).toFixed(1) + 'V' + (PT + ch) + 'Z"/>';
    });
    g += '<line class="pc-base" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + (PT + ch) + '" y2="' + (PT + ch) + '"/>';
    // etichetta solo sull'ultima barra (la più recente) e sulla più alta
    const maxI = pts.reduce((b, p, i) => (p.v > pts[b].v ? i : b), 0);
    [...new Set([maxI, n - 1])].forEach((i) => { if (pts[i].v) g += '<text class="pc-val" x="' + x(i).toFixed(1) + '" y="' + (y(pts[i].v) - 6).toFixed(1) + '" text-anchor="middle">' + nf(pts[i].v, 0) + '</text>'; });
    g += xLabels(pts, x);
    pts.forEach((p, i) => { g += '<rect class="pc-hit" data-tip="' + esc(p.tip) + '" x="' + (x(i) - slot / 2).toFixed(1) + '" y="' + PT + '" width="' + slot.toFixed(1) + '" height="' + (CH - PT) + '" tabindex="0" role="img" aria-label="' + esc(p.tip) + '"/>'; });
    return frame(id, title + (unit ? ' (' + unit + ')' : ''), '<svg class="chart pc-svg" viewBox="0 0 ' + CW + ' ' + CH + '" role="group" aria-label="' + esc(title) + '">' + g + '</svg>');
  }

  /* ---------- pezzi ---------- */
  function tiles(arr) { return '<div class="sch-stats p-tiles">' + arr.map((t) => '<div><small>' + esc(t[0]) + '</small><b>' + t[1] + '</b>' + (t[2] ? '<em>' + esc(t[2]) + '</em>' : '') + '</div>').join('') + '</div>'; }
  function sessRow(s) {
    const m = W().summary(s);
    return '<li><button type="button" class="p-row" data-prog="sess" data-id="' + esc(s.id) + '"><span class="p-date"><b>' + new Date(s.start).getDate() + '</b><small>' + fDay.format(new Date(s.start)).split(' ')[1] + '</small></span>' +
      '<span class="p-row-t"><b>' + esc(s.planName) + '</b><small>' + m.min + ' min · ' + plural(m.done, 'serie', 'serie') + (m.volume ? ' · ' + nf(m.volume, 0) + ' kg' : '') + '</small></span>' + S().arrow('M9 5l7 7-7 7') + '</button></li>';
  }
  function emptyHtml(title) {
    const hasPlans = S().plans().some((p) => p.items.length);
    return S().bar(title || 'Progressi', 'Storico, record e grafici') +
      '<div class="card sch-noplan p-empty"><span class="sch-noplan-ico">' + ico('pulse', 26) + '</span><p><b>Nessun allenamento ancora</b></p>' +
      '<p class="muted">Quando finisci il primo allenamento da una scheda, qui trovi lo storico con pesi e ripetizioni, i tuoi record e i grafici dei progressi.</p>' +
      (hasPlans ? '<button type="button" class="btn btn-accent btn-block sch-cta" data-prog="startpick">' + ico('barbell', 20) + 'Inizia un allenamento</button>'
        : '<button type="button" class="btn btn-accent btn-block sch-cta" data-prog="newplan">' + ico('plus', 18) + 'Crea la prima scheda</button>') + '</div>';
  }

  /* ---------- panoramica ---------- */
  let showAll = false;
  function progHtml() {
    const H = hist().filter((s) => s.end);
    if (!H.length) return emptyHtml();
    const now = Date.now();
    const wk = W().weekly(H, now, 10);
    const done = H.reduce((t, s) => t + W().counts(s).done, 0);
    let h = S().bar('Progressi', 'Storico, record e grafici');
    h += tiles([['Allenamenti', nf(H.length, 0)], ['Questa settimana', nf(wk[wk.length - 1].n, 0)], ['Serie fatte', nf(done, 0)]]);
    h += barChart('pcWeek', 'Allenamenti a settimana', wk.map((w, i) => ({
      label: dShort(w.start), v: w.n,
      tip: (i === wk.length - 1 ? 'Questa settimana' : 'Settimana dal ' + dShort(w.start)) + ': ' + plural(w.n, 'allenamento', 'allenamenti'),
    })), '', true, true);
    const ex = W().exercisesDone(H);
    h += '<h3 class="section-title">Record per esercizio</h3><ul class="card p-list">' + ex.map((e) => {
      const r = W().records(H, e.exId);
      const main = e.t ? nf(r.maxReps.v, 0) + ' s' : r.maxKg.v ? nf(r.maxKg.v) + ' kg' : nf(r.maxReps.v, 0) + ' rip';
      const g = L().GROUPS[e.g];
      return '<li><button type="button" class="p-row" data-prog="ex" data-id="' + esc(e.exId) + '" style="--gc:' + (g ? g.color : 'var(--forza)') + '"><span class="p-dot"></span>' +
        '<span class="p-row-t"><b>' + esc(e.name) + '</b><small>' + plural(e.n, 'allenamento', 'allenamenti') + ' · ultimo ' + dShort(e.last) + '</small></span><span class="p-rec">' + main + '</span>' + S().arrow('M9 5l7 7-7 7') + '</button></li>';
    }).join('') + '</ul>';
    const list = showAll ? H : H.slice(0, 15);
    h += '<h3 class="section-title">Storico allenamenti</h3><ul class="card p-list">' + list.map(sessRow).join('') + '</ul>';
    if (H.length > list.length) h += '<button type="button" class="btn btn-block p-more" data-prog="more">Mostra tutti (' + H.length + ')</button>';
    return h;
  }

  /* ---------- un esercizio ---------- */
  function exHtml(exId) {
    const H = hist();
    const log = W().exerciseLog(H, exId);
    const lex = L().byId(exId);
    if (!log.length) return emptyHtml(lex ? lex.n : 'Esercizio');
    const r = W().records(H, exId); const last = log[log.length - 1];
    const g = lex && L().GROUPS[lex.g];
    let h = S().bar(last.name, (g ? g.label + ' · ' : '') + plural(log.length, 'allenamento', 'allenamenti'));
    const when = (b) => (b.t ? dShort(b.t) : '');
    const t = [];
    if (r.timed) t.push(['Tempo massimo', nf(r.maxReps.v, 0) + ' s', when(r.maxReps)]);
    else {
      if (r.maxKg.v || !r.bw) t.push(['Peso massimo', nf(r.maxKg.v) + ' kg', when(r.maxKg)]);
      if (r.bw) t.push(['Ripetizioni max', nf(r.maxReps.v, 0), when(r.maxReps)]);
      if (r.maxVol.v) t.push(['Volume max', nf(r.maxVol.v, 0) + ' kg', when(r.maxVol)]);
    }
    h += tiles(t);
    const recent = log.slice(-12);
    const lab = (e) => dShort(e.t);
    if (r.timed) {
      h += lineChart('pcA', 'Tempo massimo per allenamento', recent.map((e) => ({ label: lab(e), v: e.maxReps, tip: dLong(e.t) + ': ' + e.maxReps + ' s' })), 's');
    } else if (r.bw && !r.maxKg.v) {
      h += lineChart('pcA', 'Ripetizioni massime per allenamento', recent.map((e) => ({ label: lab(e), v: e.maxReps, tip: dLong(e.t) + ': ' + e.maxReps + ' ripetizioni' })), 'rip');
      h += barChart('pcB', 'Ripetizioni totali per allenamento', recent.map((e) => ({ label: lab(e), v: e.reps, tip: dLong(e.t) + ': ' + e.reps + ' ripetizioni in ' + plural(e.sets.length, 'serie', 'serie') })), '');
    } else {
      h += lineChart('pcA', 'Peso massimo per allenamento', recent.map((e) => ({ label: lab(e), v: e.maxKg, tip: dLong(e.t) + ': ' + nf(e.maxKg) + ' kg' })), 'kg');
      h += barChart('pcB', 'Volume per allenamento', recent.map((e) => ({ label: lab(e), v: e.vol, tip: dLong(e.t) + ': ' + nf(e.vol, 0) + ' kg (peso × ripetizioni)' })), 'kg');
    }
    // tabella: anche senza grafici si leggono tutti i valori
    h += '<h3 class="section-title">Tutte le serie</h3><ul class="card p-list p-sets">' + log.slice().reverse().map((e) =>
      '<li><button type="button" class="p-row" data-prog="sess" data-id="' + esc(e.id) + '"><span class="p-row-t"><b>' + dYear(e.t) + '</b><small>' +
      e.sets.map((x) => (e.timed ? x.reps + ' s' : (x.kg ? nf(x.kg) + ' × ' : '') + x.reps)).join(' · ') + '</small></span>' +
      (e.vol ? '<span class="p-rec">' + nf(e.vol, 0) + ' kg</span>' : '') + S().arrow('M9 5l7 7-7 7') + '</button></li>').join('') + '</ul>';
    if (lex) h += '<button type="button" class="btn btn-block p-more" data-sch="ex" data-id="' + esc(exId) + '">Tecnica dell\'esercizio</button>';
    return h;
  }

  /* ---------- un allenamento ---------- */
  function sessHtml(id) {
    const s = hist().find((x) => x.id === id);
    if (!s) return S().bar('Allenamento') + '<p class="hint">Questo allenamento non è più nello storico.</p>';
    const m = W().summary(s);
    let h = S().bar(s.planName, dLong(s.start));
    h += tiles([['Durata', m.min + ' min'], ['Serie fatte', m.done + '/' + m.total], ['Volume', nf(m.volume, 0) + ' kg']]);
    h += s.items.map((it) => {
      const g = L().GROUPS[it.g];
      const v = W().itemVolume(it);
      return '<div class="card p-sess" style="--gc:' + (g ? g.color : 'var(--forza)') + '"><div class="p-sess-h"><b>' + esc(it.name) + '</b>' + (v ? '<span class="p-rec">' + nf(v, 0) + ' kg</span>' : '') + '</div>' +
        '<ol class="p-sess-sets">' + it.sets.map((x, j) => '<li class="st-' + x.st + '"><span class="run-n">' + (j + 1) + '</span><span>' +
          (x.st === 'skip' ? 'Saltata' : x.st === 'todo' ? 'Non fatta' : it.t ? x.reps + ' s' : (x.kg ? nf(x.kg) + ' kg × ' : it.bw ? 'Corpo libero × ' : '0 kg × ') + x.reps) + '</span>' +
          (x.st === 'done' ? '<i aria-label="completata">' + ico('check', 16) + '</i>' : '') + '</li>').join('') + '</ol></div>';
    }).join('');
    h += '<button type="button" class="btn btn-block btn-danger p-del" data-prog="del" data-id="' + esc(s.id) + '">' + ico('trash', 18) + 'Elimina dallo storico</button>';
    return h;
  }

  /* ---------- record nel dettaglio di un esercizio della libreria ---------- */
  function recordCard(exId) {
    const r = W().records(hist(), exId); if (!r) return '';
    const v = r.timed ? nf(r.maxReps.v, 0) + ' s' : r.maxKg.v ? nf(r.maxKg.v) + ' kg' : nf(r.maxReps.v, 0) + ' rip';
    return '<button type="button" class="card run-banner p-recbtn" data-prog="ex" data-id="' + esc(exId) + '"><span class="p-recico">' + ico('pulse', 20) + '</span><span class="run-banner-t"><b>Il tuo record: ' + v + '</b><small>' + plural(r.n, 'allenamento', 'allenamenti') + ' · grafici e storico</small></span><span class="run-banner-go">Vedi</span></button>';
  }
  // riquadro nella pagina Allenamento
  function homeCard() {
    const H = hist().filter((s) => s.end);
    const wk = H.length ? W().weekly(H, Date.now(), 1)[0].n : 0;
    return '<button type="button" class="card p-home" data-prog="open"><span class="p-recico">' + ico('pulse', 22) + '</span><span class="run-banner-t"><b>Progressi</b><small>' +
      (H.length ? plural(H.length, 'allenamento', 'allenamenti') + ' · ' + wk + ' questa settimana' : 'Storico, record e grafici') + '</small></span>' + S().arrow('M9 5l7 7-7 7') + '</button>';
  }

  /* ---------- eventi ---------- */
  function onClick(e) {
    const hit = e.target.closest('.pc-hit');
    if (hit) {
      const fig = hit.closest('.pchart'); const tip = fig && fig.querySelector('.pchart-tip');
      if (tip) tip.textContent = hit.dataset.tip;
      fig.querySelectorAll('.pc-hit.on').forEach((x) => x.classList.remove('on')); hit.classList.add('on');
      return;
    }
    const b = e.target.closest('[data-prog]'); if (!b) return;
    const a = b.dataset.prog;
    if (a === 'open') S().go({ v: 'prog' });
    else if (a === 'ex') S().go({ v: 'exprog', id: b.dataset.id });
    else if (a === 'sess') S().go({ v: 'sess', id: b.dataset.id });
    else if (a === 'more') { showAll = true; const y = window.scrollY; S().render(); window.scrollTo({ top: y }); }
    else if (a === 'startpick') R().pickSheet();
    else if (a === 'newplan') S().newPlan();
    else if (a === 'del') delSheet(b.dataset.id);
  }
  function onKey(e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pc-hit')) { e.preventDefault(); onClick(e); } }
  function delSheet(id) {
    const s = hist().find((x) => x.id === id); if (!s) return;
    A().openSheet('<div class="sheet-head"><div><h3>Eliminare l\'allenamento?</h3><p class="muted">«' + esc(s.planName) + '» · ' + esc(dLong(s.start)) + '</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<p class="sch-confirm">Sparisce dallo storico, dai record e dai grafici, e anche dalle attività di quel giorno. Non si può annullare.</p>' +
      '<div class="sch-confirm-b"><button class="btn" type="button" data-close>Annulla</button><button class="btn btn-del" type="button" data-progs="del-ok" data-id="' + esc(id) + '">' + ico('trash', 18) + 'Elimina</button></div>');
  }
  async function onSheetClick(e) {
    const b = e.target.closest('[data-progs]'); if (!b) return;
    if (b.dataset.progs === 'del-ok') {
      if (!(await R().removeSession(b.dataset.id))) return;
      A().closeSheet(); S().back();
      if (A().toast) A().toast('Allenamento eliminato dallo storico', 'var(--forza)');
    }
  }
  function init() {
    const root = $('#schedeRoot'); if (root) { root.addEventListener('click', onClick); root.addEventListener('keydown', onKey); }
    const sb = $('#sheetBody'); if (sb) sb.addEventListener('click', onSheetClick);
    // dalla pagina Progressi dell'app
    document.addEventListener('click', (e) => { if (e.target.closest('[data-gymprog]') && window.SCHEDE) window.SCHEDE._.openProg(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.ALLENA_PROG = { progHtml, exHtml, sessHtml, recordCard, homeCard };
})();
