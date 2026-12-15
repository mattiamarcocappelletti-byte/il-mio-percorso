/* Modalità allenamento (Fase 3)
   Un esercizio alla volta, serie con peso e ripetizioni, recupero automatico (sull'orario di fine),
   salvataggio a ogni serie e ripresa dopo la chiusura dell'app.
   Dati: kv 'sessione' (in corso) e kv 'sessioni' (storico, copia indipendente dalle schede).
   Le schermate 'run' e 'fine' vivono dentro #schedeRoot (vedi schede.js). */
(function () {
  'use strict';
  const W = () => window.ALLENA_CALC;
  const L = () => window.EXLIB;
  const A = () => window.APP || {};
  const S = () => window.SCHEDE._;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, s, c) => (window.ICO ? window.ICO.svg(n, s, c) : '');
  const toast = (m, c, ms) => A().toast && A().toast(m, c || 'var(--forza)', ms);
  const fmtN = (n) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
  const fmtKg = (n) => (Math.round(n * 10) / 10).toLocaleString('it-IT');

  let sstore = null; let ready = null;
  let active = null; // sessione in corso
  let timer = null; let restEndedAt = 0;

  function load() {
    if (!ready) {
      sstore = W().createSessionStore(window.DB);
      ready = Promise.all([sstore.loadActive().catch(() => null), sstore.loadHistory().catch(() => [])]).then(([a]) => { active = a; sync(); });
    }
    return ready;
  }
  async function save(sess) {
    active = sess;
    try { await sstore.saveActive(sess); return true; } catch (_) { toast('Non sono riuscito a salvare la serie. Riprova.', 'var(--danger)'); return false; }
  }

  /* ---------- schermata allenamento ---------- */
  const onRun = () => { const v = $('#view-schede'); const t = window.SCHEDE && S().top(); return !!(v && !v.hidden && t && t.v === 'run'); };
  const elapsed = () => (active ? W().fmtClock(Date.now() - active.start) : '0:00');

  function lastTxt(it) {
    const hist = sstore ? sstore.history() : [];
    const last = W().lastSets(hist, it.exId);
    if (!last) return it.t ? 'Prima volta: scegli una durata che riesci a tenere bene.' : it.bw ? 'Prima volta: annota le ripetizioni che fai davvero.' : 'Prima volta: parti leggero e scrivi il peso che usi.';
    const txt = last.map((x) => (it.t ? x.reps + ' s' : (x.kg ? fmtN(x.kg) + ' kg × ' : '') + x.reps)).join(' · ');
    return 'Ultima volta: ' + txt;
  }

  function setRow(it, i, x, j, nextJ) {
    const cls = 'run-set st-' + x.st + (j === nextJ ? ' is-next' : '');
    const lab = 'serie ' + (j + 1);
    let h = '<div class="' + cls + '" data-i="' + i + '" data-j="' + j + '"><span class="run-n">' + (j + 1) + '</span>';
    if (!it.t) h += '<label class="run-f"><input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-run-kg="' + j + '" value="' + esc(fmtN(x.kg)) + '" placeholder="' + (it.bw ? '0' : '–') + '" aria-label="Peso in kg, ' + lab + '"' + (x.st === 'skip' ? ' disabled' : '') + '><span>' + (it.bw ? 'kg +' : 'kg') + '</span></label>';
    h += '<label class="run-f"><input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" data-run-reps="' + j + '" value="' + esc(x.reps == null ? '' : x.reps) + '" placeholder="–" aria-label="' + (it.t ? 'Secondi' : 'Ripetizioni') + ', ' + lab + '"' + (x.st === 'skip' ? ' disabled' : '') + '><span>' + (it.t ? 'sec' : 'rip') + '</span></label>';
    if (x.st === 'todo') {
      h += '<button type="button" class="run-ok" data-run="ok" data-j="' + j + '" aria-label="Completa ' + lab + '">' + ico('check', 22) + '</button>' +
        '<button type="button" class="run-skip" data-run="skip" data-j="' + j + '" aria-label="Salta ' + lab + '">Salta</button>';
    } else if (x.st === 'done') {
      h += '<button type="button" class="run-ok on" data-run="reopen" data-j="' + j + '" aria-label="Fatta. Tocca per segnarla da rifare">' + ico('check', 22) + '</button>' +
        '<span class="run-tag">Fatta</span>';
    } else {
      h += '<button type="button" class="run-undo" data-run="reopen" data-j="' + j + '" aria-label="Ripristina ' + lab + '">Ripristina</button>';
    }
    return h + '</div>';
  }

  function restHtml() {
    const r = active && active.rest;
    if (!r) return '<div class="run-rest" id="runRest" hidden></div>';
    const left = W().restLeft(r, Date.now());
    const pct = r.total ? Math.max(0, Math.min(100, (left / r.total) * 100)) : 0;
    const paused = r.paused != null;
    return '<div class="run-rest' + (paused ? ' paused' : '') + '" id="runRest" role="timer" aria-live="off">' +
      '<div class="run-rest-bar"><i id="runRestBar" style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="run-rest-row"><div class="run-rest-t"><small>' + (paused ? 'Recupero in pausa' : 'Recupero') + '</small><b id="runRestT">' + W().fmtClock(left) + '</b></div>' +
      '<button type="button" class="run-rb" data-run="r-pause" aria-label="' + (paused ? 'Riprendi il recupero' : 'Metti in pausa il recupero') + '">' + (paused ? 'Riprendi' : 'Pausa') + '</button>' +
      '<button type="button" class="run-rb" data-run="r-add" aria-label="Aggiungi 15 secondi">+15 s</button>' +
      '<button type="button" class="run-rb run-rb-go" data-run="r-skip" aria-label="Salta il recupero">Salta</button></div></div>';
  }

  function runHtml() {
    const s = active;
    if (!s) return S().bar('Allenamento') + '<div class="card sch-noplan"><p><b>Nessun allenamento in corso</b></p><p class="muted">Apri una scheda e tocca «Inizia allenamento».</p></div>';
    const lib = L(); const i = Math.min(s.cur, s.items.length - 1); const it = s.items[i];
    const ex = lib.byId(it.exId); const g = lib.GROUPS[it.g] || { color: 'var(--forza)', label: '' };
    const c = W().counts(s);
    let h = S().bar(s.planName, 'Esercizio ' + (i + 1) + ' di ' + s.items.length + ' · ' + c.done + '/' + c.total + ' serie',
      '<span class="run-clock" aria-label="Tempo trascorso">' + ico('recent', 16) + '<b id="runClock">' + elapsed() + '</b></span>');
    h += '<div class="run-strip" role="tablist" aria-label="Esercizi">' + s.items.map((x, k) => {
      const d = x.sets.filter((y) => y.st === 'done').length; const fin = x.sets.every((y) => y.st !== 'todo');
      return '<button type="button" role="tab" class="run-chip' + (k === i ? ' on' : '') + (fin ? ' fin' : '') + '" data-run="go" data-i="' + k + '" aria-selected="' + (k === i) + '" style="--gc:' + (lib.GROUPS[x.g] || g).color + '">' +
        '<b>' + (k + 1) + '</b><span>' + esc(x.name) + '</span><small>' + d + '/' + x.sets.length + '</small></button>';
    }).join('') + '</div>';
    if (!c.todo) {
      h += '<div class="card run-alldone"><span class="run-alldone-ico">' + ico('check', 26) + '</span><div><b>Tutte le serie fatte!</b><small>Salva l\'allenamento per vederlo nello storico.</small></div></div>' +
        '<button type="button" class="btn btn-accent btn-block sch-cta" data-run="end">Termina e salva</button>';
    }
    h += '<div class="card run-ex" style="--gc:' + g.color + '">' +
      '<div class="run-ex-top"><span class="run-map">' + (ex ? S().map(ex, 'mm-row', 'Muscoli: ' + lib.MUSCLES[ex.pri]) : '') + '</span>' +
      '<div class="run-ex-t"><small>' + esc(g.label) + '</small><h3>' + esc(it.name) + '</h3>' +
      '<span class="run-target">' + it.target.s + ' × ' + esc(it.target.r) + (it.t ? ' s' : '') + ' · recupero ' + window.SCHEDE_CALC.fmtRest(it.rec) + '</span></div></div>' +
      '<p class="run-last">' + esc(lastTxt(it)) + '</p>' +
      (ex ? '<details class="run-how"><summary>Tecnica ed errori da evitare</summary><ol class="sch-steps">' + ex.tec.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>' +
        '<ul class="sch-errs">' + ex.err.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></details>' : '') + '</div>';
    const nextJ = it.sets.findIndex((x) => x.st === 'todo');
    h += '<div class="run-sets' + (it.t ? ' is-t' : '') + '"><div class="run-head" aria-hidden="true"><span>#</span>' + (it.t ? '' : '<span>Peso</span>') + '<span>' + (it.t ? 'Secondi' : 'Ripetizioni') + '</span><span></span></div>' +
      it.sets.map((x, j) => setRow(it, i, x, j, nextJ)).join('') + '</div>';
    h += '<div class="run-nav">' +
      '<button type="button" class="btn" data-run="go" data-i="' + (i - 1) + '"' + (i === 0 ? ' disabled' : '') + '>' + S().arrow('M15 5l-7 7 7 7') + 'Precedente</button>' +
      '<button type="button" class="btn" data-run="go" data-i="' + (i + 1) + '"' + (i === s.items.length - 1 ? ' disabled' : '') + '>Successivo' + S().arrow('M9 5l7 7-7 7') + '</button></div>';
    if (c.todo) h += '<button type="button" class="btn btn-block run-end" data-run="end">Termina allenamento</button>';
    h += restHtml();
    return h;
  }

  /* ---------- riepilogo ---------- */
  function doneHtml(id) {
    const s = sstore && sstore.history().find((x) => x.id === id);
    if (!s) return S().bar('Allenamento') + '<p class="hint">Allenamento non trovato.</p>';
    const m = W().summary(s);
    let h = S().bar('Allenamento completato', s.planName);
    h += '<div class="card run-sum"><span class="run-sum-ico">' + ico('check', 30) + '</span><h3>Ottimo lavoro!</h3>' +
      '<div class="sch-stats"><div><small>Durata</small><b>' + m.min + ' min</b></div><div><small>Serie fatte</small><b>' + m.done + '/' + m.total + '</b></div><div><small>Volume</small><b>' + fmtKg(m.volume) + ' kg</b></div></div>' +
      '<p class="sch-note">Salvato nello storico e tra le attività del giorno.' + (m.skip ? ' Serie saltate: ' + m.skip + '.' : '') + '</p></div>';
    const prev = sstore.history().filter((x) => x.id !== s.id && x.start < s.start);
    const prs = W().prsOf(s, prev);
    if (prs.length) {
      const lab = { kg: (v) => fmtN(v) + ' kg', vol: (v) => fmtKg(v) + ' kg di volume', reps: (v) => v + ' ripetizioni', sec: (v) => v + ' s' };
      h += '<div class="card run-prs"><b>' + ico('sparkle', 18) + (prs.length === 1 ? 'Nuovo record!' : prs.length + ' nuovi record!') + '</b><ul>' +
        prs.map((p) => '<li><span>' + esc(p.name) + '</span><b>' + lab[p.k](p.v) + '</b></li>').join('') + '</ul></div>';
    }
    h += '<h3 class="section-title">Esercizi</h3><ul class="card run-sum-list">' + m.perEx.map((e) => '<li><span><b>' + esc(e.name) + '</b><small>' + e.done + '/' + e.total + ' serie' +
      (e.done ? (e.t ? ' · max ' + e.maxReps + ' s' : e.maxKg ? ' · max ' + fmtN(e.maxKg) + ' kg' : ' · max ' + e.maxReps + ' rip') : '') + '</small></span>' +
      '<b class="run-sum-v">' + (e.volume ? fmtKg(e.volume) + ' kg' : '') + '</b></li>').join('') + '</ul>';
    h += '<button type="button" class="btn btn-accent btn-block sch-cta" data-run="fine-ok">Fatto</button>';
    h += '<button type="button" class="btn btn-block sch-cta" data-prog="open">' + ico('pulse', 18) + 'Vedi i progressi</button>';
    return h;
  }

  /* ---------- avvisi: allenamento in corso ---------- */
  function banner() {
    if (!active) return '';
    const c = W().counts(active);
    return '<button type="button" class="card run-banner" data-run="resume"><span class="run-banner-dot"></span><span class="run-banner-t"><b>Allenamento in corso</b><small>' + esc(active.planName) + ' · ' + c.done + '/' + c.total + ' serie</small></span><span class="run-banner-go">Riprendi</span></button>';
  }
  function pill() {
    let el = $('#runPill');
    const show = !!active && !onRun() && !document.body.classList.contains('sheet-open');
    if (!show) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('button'); el.type = 'button'; el.id = 'runPill'; el.className = 'run-pill';
      el.addEventListener('click', resume); document.body.appendChild(el);
    }
    const r = active.rest; const left = r ? W().restLeft(r, Date.now()) : 0;
    el.innerHTML = '<span class="run-banner-dot"></span><span>' + (r ? 'Recupero ' + W().fmtClock(left) : 'Allenamento in corso · ' + elapsed()) + '</span><b>Riprendi</b>';
    el.hidden = false;
  }

  /* ---------- timer (calcolato sull'orario di fine) ---------- */
  function tick() {
    if (!active) { stop(); pill(); return; }
    const now = Date.now();
    const clk = $('#runClock'); if (clk) clk.textContent = elapsed();
    const r = active.rest;
    if (r) {
      const left = W().restLeft(r, now);
      const t = $('#runRestT'); if (t) t.textContent = W().fmtClock(left);
      const b = $('#runRestBar'); if (b) b.style.width = (r.total ? Math.max(0, Math.min(100, (left / r.total) * 100)) : 0).toFixed(1) + '%';
      if (left <= 0 && r.paused == null) restOver(now - r.end);
    }
    pill();
  }
  function restOver(late) {
    save(W().skipRest(active));
    // se l'app era in background da tanto, niente suono a sorpresa
    if (late < 10000) {
      if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
      if (A().sound) A().sound('perfect');
    }
    restEndedAt = Date.now();
    const box = $('#runRest');
    if (box) { box.outerHTML = '<div class="run-rest run-rest-end" id="runRest" role="status"><div class="run-rest-row"><div class="run-rest-t"><small>Recupero finito</small><b>Via!</b></div></div></div>'; setTimeout(() => { if (Date.now() - restEndedAt >= 1900) { const b = $('#runRest'); if (b && b.classList.contains('run-rest-end')) b.hidden = true; } }, 2000); }
    const nx = $('.run-set.is-next input'); if (nx && onRun()) nx.closest('.run-set').classList.add('flash');
  }
  function sync() {
    if (active && !timer) timer = setInterval(tick, 250);
    if (!active) stop();
    pill();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  const refreshRest = () => { const b = $('#runRest'); if (b) b.outerHTML = restHtml(); };

  /* ---------- azioni ---------- */
  function rerun() { const y = window.scrollY; S().render(); window.scrollTo({ top: y }); }
  function rowVals(row) {
    const k = row.querySelector('[data-run-kg]'); const r = row.querySelector('[data-run-reps]');
    const v = {}; if (k) v.kg = k.value; if (r) v.reps = r.value; return v;
  }

  async function complete(btn) {
    const row = btn.closest('.run-set'); const i = Number(row.dataset.i); const j = Number(row.dataset.j);
    const vals = rowVals(row);
    const it = active.items[i];
    if (W().cleanReps(vals.reps) == null) { toast('Scrivi ' + (it.t ? 'i secondi' : 'le ripetizioni') + ' fatte', 'var(--danger)'); const r = row.querySelector('[data-run-reps]'); if (r) r.focus(); return; }
    let s = W().completeSet(active, i, j, Date.now(), vals);
    // le serie successive ancora vuote prendono gli stessi valori
    const done = s.items[i].sets[j];
    s.items[i].sets.forEach((x, k) => { if (k > j && x.st === 'todo') { if (x.kg == null) x.kg = done.kg; if (x.reps == null) x.reps = done.reps; } });
    const exFinished = s.items[i].sets.every((x) => x.st !== 'todo');
    let next = -1;
    if (exFinished) { next = W().nextOpen(s, i); if (next >= 0) s = W().goTo(s, next); }
    if (!(await save(s))) return;
    if (A().playCheck) A().playCheck('forza');
    sync();
    rerun();
    const el = $('.run-set[data-i="' + i + '"][data-j="' + j + '"]'); if (el) el.classList.add('pop');
    if (next >= 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (W().isLastOpen(s)) { if (A().confetti) A().confetti(); if (A().sound) A().sound('reward'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }

  async function onClick(e) {
    const b = e.target.closest('[data-run]'); if (!b || b.disabled) return;
    const a = b.dataset.run;
    if (a === 'resume') return resume();
    if (a === 'start') return start(b.dataset.id);
    if (a === 'fine-ok') { S().home(); return; }
    if (!active) return;
    if (a === 'ok') return complete(b);
    const row = b.closest('.run-set');
    const i = row ? Number(row.dataset.i) : active.cur; const j = Number(b.dataset.j);
    if (a === 'skip') {
      let s = W().skipSet(active, i, j);
      if (W().isLastOpen(s)) s = W().skipRest(s);
      else if (s.items[i].sets.every((x) => x.st !== 'todo')) { const nx = W().nextOpen(s, i); if (nx >= 0) s = W().goTo(s, nx); }
      if (await save(s)) { const moved = s.cur !== i; rerun(); if (moved) window.scrollTo({ top: 0, behavior: 'smooth' }); }
    }
    else if (a === 'reopen') { if (await save(W().reopenSet(active, i, j))) rerun(); }
    else if (a === 'go') { const k = Number(b.dataset.i); if (await save(W().goTo(active, k))) { S().render(); window.scrollTo({ top: 0 }); } }
    else if (a === 'r-pause') { await save(active.rest && active.rest.paused != null ? W().resumeRest(active, Date.now()) : W().pauseRest(active, Date.now())); refreshRest(); }
    else if (a === 'r-add') { await save(W().addRest(active, 15, Date.now())); refreshRest(); }
    else if (a === 'r-skip') { await save(W().skipRest(active)); refreshRest(); }
    else if (a === 'end') endSheet();
  }
  // modifica peso o ripetizioni: salvato subito (anche per una serie già fatta)
  async function onChange(e) {
    const t = e.target; if (!active || !t.closest('.run-set')) return;
    const row = t.closest('.run-set'); const i = Number(row.dataset.i); const j = Number(row.dataset.j);
    const patch = t.dataset.runKg != null ? { kg: t.value } : t.dataset.runReps != null ? { reps: t.value } : null;
    if (!patch) return;
    const s = W().editSet(active, i, j, patch);
    const x = s.items[i].sets[j];
    t.value = t.dataset.runKg != null ? fmtN(x.kg) : (x.reps == null ? '' : x.reps);
    await save(s);
  }
  function onKey(e) {
    if (e.key !== 'Enter' || !e.target.closest || !e.target.closest('.run-set')) return;
    e.preventDefault();
    const row = e.target.closest('.run-set');
    if (e.target.dataset.runKg != null) { const r = row.querySelector('[data-run-reps]'); if (r) { r.focus(); r.select(); return; } }
    e.target.blur();
  }

  /* ---------- inizio, ripresa, fine ---------- */
  async function start(planId) {
    await load();
    const p = S().getPlan(planId);
    if (!p) return;
    if (!p.items.length) { toast('Aggiungi almeno un esercizio alla scheda', 'var(--danger)'); return; }
    if (active) {
      if (active.planId === planId) return resume();
      return busySheet(p);
    }
    const s = W().startSession(p, L(), sstore.history(), Date.now());
    if (!s.items.length) { toast('Gli esercizi di questa scheda non sono più disponibili', 'var(--danger)'); return; }
    if (!(await save(s))) return;
    sync();
    if (A().closeSheet) A().closeSheet();
    S().goRun();
  }
  async function resume() {
    await load();
    if (!active) return;
    if (A().closeSheet) A().closeSheet();
    S().goRun();
  }
  function busySheet(p) {
    const c = W().counts(active);
    A().openSheet('<div class="sheet-head"><div><h3>Hai un allenamento in corso</h3><p class="muted">«' + esc(active.planName) + '» · ' + c.done + '/' + c.total + ' serie fatte</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="run-choice"><button type="button" class="btn btn-accent btn-block" data-runs="resume">Riprendi «' + esc(active.planName) + '»</button>' +
      '<button type="button" class="btn btn-block" data-runs="switch" data-id="' + esc(p.id) + '">' + (c.done ? 'Salva quello e inizia «' : 'Lascia quello e inizia «') + esc(p.name) + '»</button></div>');
  }
  function endSheet() {
    const c = W().counts(active);
    const none = !c.done;
    A().openSheet('<div class="sheet-head"><div><h3>' + (none ? 'Uscire dall\'allenamento?' : 'Terminare l\'allenamento?') + '</h3><p class="muted">' + c.done + ' serie fatte su ' + c.total + ' · ' + elapsed() + '</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<p class="sch-confirm">' + (none ? 'Non hai ancora completato nessuna serie: l\'allenamento non verrà salvato.' : c.todo ? 'Le ' + c.todo + (c.todo === 1 ? ' serie non fatta non verrà contata.' : ' serie non fatte non verranno contate.') : c.skip ? 'Hai fatto ' + c.done + ' serie e ne hai saltate ' + c.skip + '.' : 'Hai completato tutte le serie.') + '</p>' +
      '<div class="run-choice">' + (none ? '<button type="button" class="btn btn-del btn-block" data-runs="discard">Esci senza salvare</button>' : '<button type="button" class="btn btn-accent btn-block" data-runs="finish">Termina e salva</button>') +
      '<button type="button" class="btn btn-block" data-close>Continua ad allenarti</button>' +
      (none ? '' : '<button type="button" class="btn btn-block btn-danger run-discard" data-runs="discard-ask">Elimina senza salvare</button>') + '</div>');
  }
  function discardSheet() {
    A().openSheet('<div class="sheet-head"><div><h3>Eliminare l\'allenamento?</h3><p class="muted">«' + esc(active.planName) + '»</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<p class="sch-confirm">Le serie fatte oggi in questo allenamento andranno perse. Lo storico precedente non cambia.</p>' +
      '<div class="sch-confirm-b"><button class="btn" type="button" data-close>Annulla</button><button class="btn btn-del" type="button" data-runs="discard">' + ico('trash', 18) + 'Elimina</button></div>');
  }

  // l'allenamento diventa anche un'attività del giorno in cui è iniziato
  function logActivity(s) {
    try {
      const D = window.APP_DATA; const key = D.dateKey(new Date(s.start));
      const m = W().summary(s);
      const min = Math.min(m.min, 300);
      const day = A().getDay(key);
      day.acts = day.acts || [];
      const end = new Date(s.end);
      const sets = W().toActSets(s);
      day.acts.push({
        id: Date.now().toString(36), type: 'palestra', name: s.planName, lvl: 1, min, km: 0,
        kcal: window.ACT && window.ACT.estimate ? window.ACT.estimate('palestra', min, 0, 1) : 0,
        time: String(end.getHours()).padStart(2, '0') + ':' + String(end.getMinutes()).padStart(2, '0'),
        sets: sets.length ? sets : undefined, sess: s.id,
      });
      A().saveDay(day);
      if (A().renderAll) A().renderAll();
    } catch (_) { /* lo storico è già salvato: il registro del giorno è un di più */ }
  }
  async function finish(after) {
    const s = W().finishSession(active, Date.now());
    try { await sstore.addHistory(s); } catch (_) { toast('Non sono riuscito a salvare. Riprova.', 'var(--danger)'); return; }
    logActivity(s);
    active = null;
    try { await sstore.clearActive(); } catch (_) { /* resta solo una copia in corso, già nello storico */ }
    sync();
    A().closeSheet();
    if (after) return after();
    S().goDone(s.id);
    if (A().confetti) A().confetti();
    if (A().sound) A().sound('reward');
    if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  }
  // elimina un allenamento dallo storico e dalle attività del giorno in cui era stato registrato
  async function removeSession(id) {
    const s = sstore.history().find((x) => x.id === id);
    try { await sstore.removeHistory(id); } catch (_) { toast('Non sono riuscito a eliminare. Riprova.', 'var(--danger)'); return false; }
    try {
      if (s) {
        const day = A().getDay(window.APP_DATA.dateKey(new Date(s.start)));
        const n = (day.acts || []).length;
        day.acts = (day.acts || []).filter((a) => a.sess !== id);
        if (day.acts.length !== n) { A().saveDay(day); if (A().renderAll) A().renderAll(); }
      }
    } catch (_) { /* ignora */ }
    return true;
  }
  async function discard() {
    active = null;
    try { await sstore.clearActive(); } catch (_) { /* ignora */ }
    sync(); A().closeSheet(); S().leaveRun();
    toast('Allenamento eliminato', 'var(--muted)');
  }

  async function onSheetClick(e) {
    const b = e.target.closest('[data-runs]'); if (!b) return;
    const a = b.dataset.runs;
    if (a === 'resume') return resume();
    if (a === 'start') return start(b.dataset.id);
    if (!active) return;
    if (a === 'finish') return finish();
    if (a === 'discard-ask') return discardSheet();
    if (a === 'discard') return discard();
    if (a === 'switch') {
      const id = b.dataset.id;
      if (!W().counts(active).done) { active = null; await sstore.clearActive().catch(() => {}); A().closeSheet(); return start(id); }
      return finish(() => start(id));
    }
  }

  // elenco schede da cui partire (dal pulsante col bilanciere)
  function pickSheet() {
    const plans = S().plans();
    A().openSheet('<div class="sheet-head"><div><h3>Inizia un allenamento</h3><p class="muted">Scegli la scheda</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      (active ? '<div class="run-choice">' + banner().replace('data-run="resume"', 'data-runs="resume"') + '</div>' : '') +
      (plans.length ? '<ul class="sch-plans">' + plans.map((p) => '<li><button class="sch-plan" type="button" data-runs="start" data-id="' + esc(p.id) + '"' + (p.items.length ? '' : ' disabled') + '>' +
        '<span class="sch-plan-t"><b>' + esc(p.name) + '</b><small>' + (p.items.length ? p.items.length + (p.items.length === 1 ? ' esercizio' : ' esercizi') : 'Scheda vuota') + '</small></span><span class="sch-plan-go">' + ico('barbell', 20) + '</span></button></li>').join('') + '</ul>'
        : '<p class="muted">Non hai ancora schede.</p>'));
  }

  function init() {
    const root = $('#schedeRoot'); if (!root) return;
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    root.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('.run-set input')) setTimeout(() => { try { e.target.select(); } catch (_) { /* ignora */ } }, 0); });
    const sb = $('#sheetBody'); if (sb) sb.addEventListener('click', onSheetClick);
    // tornando dall'app in background il recupero si ricalcola subito
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    document.addEventListener('click', () => setTimeout(pill, 0));
    load();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.ALLENA = {
    load, runHtml, doneHtml, banner, start, resume, pickSheet, removeSession,
    active: () => active, history: () => (sstore ? sstore.history() : []),
  };
})();
