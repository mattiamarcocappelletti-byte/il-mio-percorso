/* Pasti saltati, "Hai fatto colazione?" e "Chiudi la giornata".
   Lo scopo: a fine giornata niente resta in sospeso, così conto e voto sono giusti. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('it-IT', { maximumFractionDigits: 0 }).replace(/^(-?\d)(\d{3})$/, '$1.$2');

  const CLOSE_HOUR = 21;      // da quest'ora compare "Chiudi la giornata"
  const ASK_AFTER = 60;       // minuti dopo l'orario del pasto per chiedere "l'hai fatto?"
  const later = new Set();    // pasti rimandati con "Dopo" (solo per questa apertura)
  let view = 'list';          // foglio: 'list' (cose da sistemare) o 'summary'

  const isToday = () => A().isTodayView();
  const day = () => A().getDay(A().viewKey());
  const minutes = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const evening = () => new Date().getHours() >= CLOSE_HOUR;

  function mealStatus(d, m) {
    if (d.meals && d.meals[m.id]) return d.replaced && d.replaced[m.id] ? 'other' : 'done';
    if (d.skipped && d.skipped[m.id]) return 'skip';
    return 'open';
  }
  // pasti passati da più di un'ora e non ancora sistemati
  function overdueMeals(d) {
    const t = nowMin();
    return A().settings().meals.filter((m) => mealStatus(d, m) === 'open' && t >= minutes(m.time) + ASK_AFTER);
  }
  function openMeals(d) { return A().settings().meals.filter((m) => mealStatus(d, m) === 'open'); }

  const RULES = [{ id: 'sweets', name: '🚫 Zero dolci' }, { id: 'kitchen', name: '🔒 Cucina chiusa' }];
  const answered = (d, k) => !!(d.answers && d.answers[k]);
  function pending(d) {
    const out = { meals: openMeals(d), rules: RULES.filter((r) => !(d.rules && d.rules[r.id]) && !answered(d, 'rule_' + r.id)) };
    const s = A().stats(d.date);
    out.water = s.water < s.waterGoal && !answered(d, 'water') ? s : null;
    out.workout = s.type !== 'riposo' && !s.workoutDone && !answered(d, 'workout') ? s : null;
    out.mood = false; // voto con le faccine tolto (v2.29.7)
    out.count = out.meals.length + out.rules.length + (out.water ? 1 : 0) + (out.workout ? 1 : 0) + (out.mood ? 1 : 0);
    return out;
  }

  /* ---------------- Card in Oggi ---------------- */
  function render() {
    const el = $('#dayCheck'); if (!el) return;
    if (!isToday()) { el.innerHTML = ''; return; }
    const d = day();
    let html = '';
    if (evening()) {
      if (d.closed) {
        const g = window.SCORE && window.SCORE.dayGrade(d.date);
        const pts = window.SCORE ? window.SCORE.dayPoints(d.date).total : 0;
        html = '<button class="dc-closed" data-dc="open"><span>🌙</span><span><strong>Giornata chiusa</strong><small>' + (g ? 'Voto ' + g.txt + ' · ' + esc(g.label) + ' · ' : '') + '⭐ ' + fmt(pts) + ' punti · vedi riepilogo</small></span><b>›</b></button>';
      } else {
        const p = pending(d);
        html = '<div class="dc-card"><div class="dc-moon">🌙</div><div class="dc-body"><strong>È sera: chiudi la giornata</strong><small>' +
          (p.count ? p.count + (p.count === 1 ? ' cosa da sistemare' : ' cose da sistemare') + ', poi voto, punti e confronto con ieri.' : 'Tutto sistemato! Guarda voto e punti di oggi.') +
          '</small></div><button class="btn btn-accent" data-dc="open">Chiudi</button></div>';
      }
    } else {
      const due = overdueMeals(d).filter((m) => !later.has(d.date + m.id));
      if (due.length) {
        const m = due[0];
        html = '<div class="dc-ask"><div class="dc-ask-q"><span class="dc-ask-ico"><span>' + (window.PICS ? window.PICS.meal(m.icon, 30) : esc(m.icon)) + '</span></span><span><strong>Hai fatto ' + esc(m.name.toLowerCase()) + '?</strong><small>Erano le ' + esc(m.time) + (due.length > 1 ? ' · poi c\'è ' + (due.length - 1 === 1 ? 'un altro pasto' : 'altri ' + (due.length - 1) + ' pasti') : '') + '</small></span>' +
          '<button class="dc-later" data-dc="later" data-id="' + esc(m.id) + '" aria-label="Dopo">Dopo</button></div>' +
          '<div class="dc-ask-btns">' + mealBtns(m.id) + '</div></div>';
      }
    }
    el.innerHTML = html;
  }
  // icone disegnate (al posto delle emoji) per tasti più puliti
  const ICO = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/></svg>',
    skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l7 6-7 6M12 6l7 6-7 6"/></svg>',
    no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  };
  const btn = (cls, attrs, ico, label) => '<button class="dc-b ' + cls + '" ' + attrs + '>' + (ico ? '<i class="dc-i">' + ICO[ico] + '</i>' : '') + '<span>' + label + '</span></button>';
  function mealBtns(id) {
    return btn('ok', 'data-dc="meal" data-st="done" data-id="' + esc(id) + '"', 'check', 'Fatto') +
      btn('alt', 'data-dc="other" data-id="' + esc(id) + '"', 'swap', 'Altro') +
      btn('skip', 'data-dc="meal" data-st="skip" data-id="' + esc(id) + '"', 'skip', 'Saltato');
  }

  /* ---------------- Foglio "Chiudi la giornata" ---------------- */
  function openSheet(v) {
    view = v || (day().closed ? 'summary' : 'list');
    draftSteps = null;
    A().openSheet('<div id="dcSheet"></div>', () => A().refreshToday());
    renderSheet();
  }
  let draftSteps = null;
  function renderSheet() {
    const box = $('#dcSheet'); if (!box) return;
    const si = $('#dcStepIn'); if (si) draftSteps = si.value;
    const d = day();
    const head = (t, sub) => '<div class="sheet-head"><div><h3>' + t + '</h3>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';
    if (view === 'summary') { box.innerHTML = head('🌙 La tua giornata', fmtDate(d.date)) + summaryHtml(d); return; }
    const p = pending(d);
    const sec = (t, body) => '<div class="dc-sec"><h4>' + t + '</h4>' + body + '</div>';
    let html = head('🌙 Chiudi la giornata', p.count ? 'Sistema quello che manca: ci vogliono pochi secondi.' : 'Tutto a posto: puoi chiudere.');
    if (p.meals.length) html += sec('🍽️ Pasti', p.meals.map((m) => '<div class="dc-row"><span>' + (window.PICS ? window.PICS.meal(m.icon, 22, 'meal-pic-t') : esc(m.icon)) + ' ' + esc(m.name) + ' <small>' + esc(m.time) + '</small></span><div class="dc-row-btns">' + mealBtns(m.id) + '</div></div>').join(''));
    if (p.rules.length) html += sec('📏 Regole', p.rules.map((r) => '<div class="dc-row"><span>' + r.name + '</span><div class="dc-row-btns">' + btn('ok', 'data-dc="rule" data-id="' + r.id + '" data-v="1"', 'check', 'Rispettata') + btn('skip', 'data-dc="rule" data-id="' + r.id + '" data-v="0"', 'no', 'No') + '</div></div>').join(''));
    if (p.water) {
      const s = p.water;
      html += sec('💧 Acqua', '<div class="dc-row"><span>' + s.water + ' di ' + s.waterGoal + ' bicchieri</span><div class="dc-row-btns">' +
        (s.waterGoal - s.water > 1 ? btn('alt', 'data-dc="water" data-n="' + (s.water + 1) + '"', '', '+1') : '') +
        btn('ok', 'data-dc="water" data-n="' + s.waterGoal + '"', 'check', 'Tutti') + btn('skip', 'data-dc="water" data-n="-1"', '', 'Va bene così') + '</div></div>');
    }
    if (p.workout) {
      const s = p.workout;
      html += sec('💪 Allenamento', '<div class="dc-row"><span>' + s.exDone + ' di ' + s.exTotal + ' esercizi spuntati</span><div class="dc-row-btns">' + btn('ok', 'data-dc="workout" data-v="1"', 'check', 'Fatto tutto') + btn('skip', 'data-dc="workout" data-v="0"', 'skip', 'Non oggi') + '</div></div>' +
        '<p class="hint small">Hai fatto altro? Registralo da Movimento → "Ho fatto altro": vale come allenamento.</p>');
    }
    html += sec('👣 Passi', '<form class="scan-manual" id="dcSteps"><input type="number" inputmode="numeric" min="0" step="1" id="dcStepIn" value="' + esc(draftSteps != null && draftSteps !== '' ? draftSteps : d.steps || '') + '" placeholder="Totale dall\'app Salute" aria-label="Passi"><button class="btn" type="submit">Salva</button></form>');
    if (p.mood) html += sec('🙂 Com\'è andata?', '<div class="mood-row">' + D.MOODS.map((x) => '<button type="button" class="mood" data-dc="mood" data-v="' + x.v + '" aria-label="' + x.t + '"><span>' + x.e + '</span><small>' + x.v + '</small></button>').join('') + '</div>');
    const left = p.count - (p.mood ? 1 : 0);
    html += '<button class="btn btn-accent btn-block dc-go" data-dc="close">🌙 Chiudi la giornata</button>' +
      (left ? '<p class="hint small">Quello che resta in sospeso conta come non fatto.</p>' : '');
    box.innerHTML = html;
  }
  function fmtDate(key) { return new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).format(D.parseKey(key)); }

  function yesterdayKey(key) { const d = D.parseKey(key); d.setDate(d.getDate() - 1); return D.dateKey(d); }
  function summaryHtml(d) {
    const S = window.SCORE;
    const s = A().stats(d.date);
    const g = S && S.dayGrade(d.date);
    const pts = S ? S.dayPoints(d.date) : { total: 0, items: [] };
    const yk = yesterdayKey(d.date);
    const y = A().peekDay(yk) ? { pts: S ? S.dayPoints(yk).total : 0, pct: A().stats(yk).pct } : null;
    const streak = A().streakAt ? A().streakAt(d.date) : 0;
    const diff = (a, b, unit) => { const x = Math.round(a - b); return '<em class="' + (x > 0 ? 'up' : x < 0 ? 'down' : '') + '">' + (x > 0 ? '▲ +' : x < 0 ? '▼ ' : '= ') + fmt(x) + unit + '</em>'; };
    const msg = !g ? 'Domani si riparte!' : g.v >= 9 ? 'Giornata da incorniciare. Così si cambia davvero. 🏆' : g.v >= 7.5 ? 'Bella giornata: costanza vera. 💪' : g.v >= 6 ? 'Giornata sufficiente: anche questa conta. Domani un passo in più.' : 'Giornata storta capita a tutti. Domani si riparte da zero, senza sensi di colpa.';
    return '<div class="dc-sum">' +
      (g ? '<div class="dc-grade"><b>' + g.txt + '</b><span>' + esc(g.label) + '</span></div>' : '') +
      '<div class="dc-tiles">' +
      '<div><span class="eyebrow">Spunte</span><b>' + s.pct + '%</b>' + (y ? diff(s.pct, y.pct, '%') : '') + '</div>' +
      '<div><span class="eyebrow">Punti</span><b>' + fmt(pts.total) + '</b>' + (y ? diff(pts.total, y.pts, '') : '') + '</div>' +
      '<div><span class="eyebrow">Serie</span><b>' + (s.valid ? streak + ' 🔥' : '—') + '</b><em>' + (s.valid ? 'giornata valida' : 'sotto l\'80%') + '</em></div>' +
      '</div>' +
      (y ? '<p class="hint small">Confronto con ieri: ▲ meglio, ▼ peggio.</p>' : '') +
      '<p class="dc-msg">' + msg + '</p>' +
      (g && g.parts ? '<details class="pts-how"><summary>Come è stato calcolato il voto</summary><ul class="pts-list">' + g.parts.map((x) => '<li><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></li>').join('') + '</ul></details>' : '') +
      '</div>' +
      '<button class="btn btn-accent btn-block" data-close>Buonanotte 🌙</button>' +
      '<button class="btn btn-small btn-block" data-dc="reopen">Modifica qualcosa</button>';
  }

  /* ---------------- Azioni ---------------- */
  function onClick(e) {
    const b = e.target.closest('[data-dc]'); if (!b) return false;
    const a = b.dataset.dc, d = day();
    const inSheet = !!b.closest('#dcSheet');
    const done = (msg) => { A().playCheck('diet'); if (msg) A().toast(msg, 'var(--accent)', 2200); if (inSheet) renderSheet(); A().refreshToday(); };
    if (a === 'open') { openSheet(); return true; }
    if (a === 'reopen') { delete d.closed; A().saveDay(d); view = 'list'; renderSheet(); A().refreshToday(); return true; }
    if (a === 'later') { later.add(d.date + b.dataset.id); render(); return true; }
    if (a === 'meal') {
      const m = A().settings().meals.find((x) => x.id === b.dataset.id); if (!m) return true;
      A().mealState(d, m.id, b.dataset.st);
      done(b.dataset.st === 'skip' ? '⏭️ ' + m.name + ' saltato: vale mezzo, intero se a fine giornata le calorie sono nel range' : '✓ ' + m.name + ' fatto · +10 punti');
      return true;
    }
    if (a === 'skip') {
      // dal foglio del pasto: segna o annulla "saltato"
      const id = b.dataset.id, was = !!(d.skipped && d.skipped[id]);
      A().mealState(d, id, was ? 'none' : 'skip');
      A().closeSheet();
      A().toast(was ? 'Annullato' : '⏭️ Segnato come saltato: vale mezzo, intero se a fine giornata le calorie sono nel range', 'var(--accent)', 2600);
      return true;
    }
    if (a === 'other') { A().closeSheet(); setTimeout(() => window.MEALS && window.MEALS.openAdd('search', b.dataset.id), inSheet ? 260 : 0); return true; }
    if (a === 'rule') {
      d.answers = d.answers || {};
      if (b.dataset.v === '1') { d.rules[b.dataset.id] = true; delete d.answers['rule_' + b.dataset.id]; } else d.answers['rule_' + b.dataset.id] = 'no';
      A().saveDay(d); done(b.dataset.v === '1' ? '✓ Regola rispettata · +10 punti' : 'Ok, sincero è meglio. Domani si riprova.');
      return true;
    }
    if (a === 'water') {
      const n = Number(b.dataset.n);
      if (n < 0) { d.answers = d.answers || {}; d.answers.water = 'ok'; A().saveDay(d); } else A().setWater(d, n);
      done(n < 0 ? '' : '💧 Acqua aggiornata');
      return true;
    }
    if (a === 'workout') {
      if (b.dataset.v === '1') { const plan = D.planFor(D.parseKey(d.date)); plan.exercises.forEach((_, i) => { d.exercises[i] = true; }); }
      else { d.answers = d.answers || {}; d.answers.workout = 'no'; }
      A().saveDay(d); done(b.dataset.v === '1' ? '💪 Allenamento completato!' : 'Ok: il riposo fa parte del percorso.');
      return true;
    }
    if (a === 'mood') { d.mood = Number(b.dataset.v); A().saveDay(d); done(''); return true; }
    if (a === 'close') {
      const st = $('#dcStepIn');
      if (st && st.value !== '' && Number(st.value) !== (d.steps || 0)) d.steps = Math.max(0, Math.round(Number(st.value)));
      d.closed = new Date().toISOString();
      A().saveDay(d);
      view = 'summary'; renderSheet();
      const g = window.SCORE && window.SCORE.dayGrade(d.date);
      if (g && g.v >= 8) { A().confetti(); A().sound('reward'); } else A().playCheck('diet');
      A().refreshToday();
      return true;
    }
    return false;
  }
  function onSubmit(e) {
    if (e.target.id !== 'dcSteps') return false;
    e.preventDefault();
    const d = day(), v = Number($('#dcStepIn').value);
    if (!(v >= 0)) return true;
    d.steps = Math.round(v); A().saveDay(d);
    A().toast(fmt(d.steps) + ' passi salvati', 'var(--accent)', 1800);
    renderSheet(); A().refreshToday();
    return true;
  }

  // a cavallo dell'orario di un pasto o delle 21 la card si aggiorna da sola
  setInterval(() => { if (window.APP && document.visibilityState === 'visible' && $('#dayCheck') && isToday()) render(); }, 60 * 1000);

  window.DAYC = { render, onClick, onSubmit, open: openSheet, overdueMeals, pending };
})();
