/* Il mio percorso — logica dell'app */
(function () {
  'use strict';
  const D = window.APP_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const fmtLong = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtMonth = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
  const fmtShort = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  const TYPE_LABEL = { forza: 'Forza', corsa: 'Corsa', riposo: 'Riposo' };
  const TYPE_COLOR = { forza: 'var(--forza)', corsa: 'var(--corsa)', riposo: 'var(--riposo)' };

  const state = {
    settings: null,
    days: new Map(),
    weights: [],
    viewDate: today(),
    tab: 'oggi',
    calMonth: null,
    events: [],
    rewards: [],
    rstate: { redeemed: {}, seen: {} },
  };

  function today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function isToday(d) { return D.dateKey(d) === D.dateKey(new Date()); }
  function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------------- Dati ---------------- */
  async function load() {
    const saved = await DB.getKV('settings', null);
    state.settings = mergeSettings(saved);
    const days = await DB.getAll('days');
    state.days = new Map(days.map((d) => [d.date, d]));
    state.weights = (await DB.getAll('weights')).sort((a, b) => a.date.localeCompare(b.date));
    state.events = await DB.getKV('events', []);
    state.rewards = await DB.getKV('rewards', null) || clone(D.DEFAULT_REWARDS);
    state.rstate = Object.assign({ redeemed: {}, seen: null }, await DB.getKV('rstate', {}));
    if (window.BODY) await window.BODY.load();
    if (window.MEALS) await window.MEALS.load();
    if (window.ABS) await window.ABS.load();
    if (window.PRIZES) await window.PRIZES.load();
    lastLevel = await DB.getKV('level', 0);
  }
  const saveEvents = () => DB.setKV('events', state.events);
  const saveRewards = () => DB.setKV('rewards', state.rewards);
  const saveRState = () => DB.setKV('rstate', state.rstate);

  function mergeSettings(saved) {
    const def = clone(D.DEFAULT_SETTINGS);
    if (!saved) return def;
    return Object.assign(def, saved, { notify: Object.assign(def.notify, saved.notify || {}) });
  }

  function saveSettings() { dataVer++; return DB.setKV('settings', state.settings); }

  function getDay(key) {
    const d = state.days.get(key) || D.emptyDay(key);
    d.meals = d.meals || {}; d.rules = d.rules || { sweets: false, kitchen: false };
    d.exercises = d.exercises || {}; d.run = d.run || { km: '', min: '' };
    return d;
  }

  function saveDay(day) {
    dataVer++;
    state.days.set(day.date, day);
    return DB.put('days', day);
  }

  let dataVer = 0;
  const memo = new Map();
  function memoize(k, fn) { const key = dataVer + '|' + k; if (!memo.has(key)) { if (memo.size > 4000) memo.clear(); memo.set(key, fn()); } return memo.get(key); }
  // serie di giorni validi che termina in quella data
  function streakAt(key) {
    return memoize('streak' + key, () => {
      const s = statsFor(D.parseKey(key));
      if (!s.valid) return 0;
      const prev = D.parseKey(key); prev.setDate(prev.getDate() - 1);
      return 1 + (state.days.has(D.dateKey(prev)) ? streakAt(D.dateKey(prev)) : 0);
    });
  }
  function statsFor(date) {
    state.settings.waterGoalNow = currentWaterGoal();
    const key = D.dateKey(date), day = state.days.get(key);
    let opts = null;
    if (day && day.skipped && Object.keys(day.skipped).length && window.SCORE) {
      const k = window.SCORE.kcalStatus(key, day);
      opts = { skipFull: !!(k && k.ok && k.closed) };
    }
    return D.dayStats(day, state.settings, date, opts);
  }
  // stato di un pasto: 'done' (mangiato), 'skip' (saltato per scelta), 'none'
  function mealState(day, id, st) {
    day.skipped = day.skipped || {};
    const was = !!day.meals[id];
    if (st === 'done') { delete day.skipped[id]; if (!was) { day.meals[id] = true; if (window.MEALS) window.MEALS.onMealToggle(day, id, true); } }
    else {
      if (was) { day.meals[id] = false; if (window.MEALS) window.MEALS.onMealToggle(day, id, false); }
      if (st === 'skip') day.skipped[id] = true; else delete day.skipped[id];
    }
    saveDay(day);
  }

  /* ---------------- Serie ---------------- */
  function computeStreaks() {
    const t = today();
    let current = 0;
    const cursor = new Date(t);
    if (!statsFor(cursor).valid) cursor.setDate(cursor.getDate() - 1); // oggi è ancora in corso
    while (statsFor(cursor).valid) { current++; cursor.setDate(cursor.getDate() - 1); }

    let best = 0, run = 0, perfect = 0, valid = 0;
    const keys = Array.from(state.days.keys()).sort();
    if (keys.length) {
      const d = D.parseKey(keys[0]);
      while (d <= t) {
        const s = statsFor(d);
        if (s.valid) { run++; best = Math.max(best, run); } else if (D.dateKey(d) !== D.dateKey(t)) run = 0;
        if (s.pct >= 80) valid++;
        if (s.pct >= 100) perfect++;
        d.setDate(d.getDate() + 1);
      }
    }
    return { current, best: Math.max(best, current), perfect, valid };
  }

  function metrics() {
    const s = computeStreaks();
    let workouts = 0, km = 0, runs = 0, acts = 0, steps = 0;
    const t = today();
    state.days.forEach((day, key) => {
      const date = D.parseKey(key);
      if (date > t) return;
      const st = D.dayStats(day, state.settings, date);
      if (st.workoutDone && st.type !== 'riposo') workouts++;
      if (st.km > 0) { km += st.km; runs++; }
      acts += st.acts; steps += st.steps;
    });
    const points = window.SCORE ? window.SCORE.totalPoints() : 0;
    return Object.assign(s, { workouts, km, runs, acts, steps, points, streak: s.best });
  }

  /* ---------------- Header ---------------- */
  let lastLevel = 0;
  function renderHeader() {
    $('#topbarDate').textContent = fmtLong.format(new Date());
    const s = computeStreaks();
    $('#streakCount').textContent = s.current;
    if (window.SCORE) {
      const L = window.SCORE.level(window.SCORE.totalPoints());
      $('#ptsCount').textContent = L.points.toLocaleString('it-IT');
      // icona del livello: disegno pulito su cerchio (al posto dell'emoji)
      const LV = { '🌱': 'sprout', '🚶': 'steps', '🏃': 'run', '💪': 'dumbbell', '🔥': 'flame', '⚡': 'bolt', '🏆': 'trophy', '👑': 'crown' };
      const lvEl = $('#lvlIcon');
      if (window.ICO && LV[L.icon]) { lvEl.className = 'lvl-badge'; lvEl.innerHTML = window.ICO.svg('lv-' + LV[L.icon], 18); lvEl.title = L.name; }
      else lvEl.textContent = L.icon;
      if (lastLevel && L.n > lastLevel) {
        setTimeout(() => { confetti(); Sound.reward(); toast(L.icon + ' Livello ' + L.n + ': ' + L.name + '! Continua così 🚀', 'var(--accent)', 3800); }, 600);
      }
      if (lastLevel !== L.n) { lastLevel = L.n; DB.setKV('level', L.n); }
    }
    return s;
  }

  /* ---------------- OGGI ---------------- */
  function renderToday() {
    const date = state.viewDate;
    const key = D.dateKey(date);
    const day = getDay(key);
    const plan = D.planFor(date);
    const st = state.settings;

    const editing = !isToday(date);
    $('#editingBanner').hidden = !editing;
    if (editing) $('#editingDate').textContent = fmtLong.format(date);
    // interruttore Ieri / Oggi
    const yest = today(); yest.setDate(yest.getDate() - 1);
    const isYest = key === D.dateKey(yest);
    $$('[data-dayjump]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dayjump === '0' ? !editing : isYest)));
    $('#backToday').hidden = isYest;

    $('#mantra').textContent = '“' + D.mantraFor(date) + '”';
    renderTip(key, plan.type);

    // Pasti + regole
    // i pasti già sistemati (fatti o saltati) vanno in fondo, chiusi in "N pasti fatti"
    const passed = [];
    const openHtml = st.meals.map((m) => {
      const pl = window.MEALS && window.MEALS.plan(m, day);
      const rep = window.MEALS && window.MEALS.replacedInfo(day, m.id);
      const skipped = !day.meals[m.id] && !!(day.skipped && day.skipped[m.id]);
      const html = taskHtml({
        kind: 'meal', id: m.id, cat: 'diet', done: !!day.meals[m.id], skipped,
        title: (window.PICS ? window.PICS.meal(m.icon, 26, 'meal-pic-t') + ' ' : esc(m.icon) + ' ') + esc(m.name), time: esc(m.time),
        detail: skipped ? '⏭️ Saltato per scelta · se poi l\'hai mangiato tocca il cerchio' : rep ? esc(rep.line) : pl ? esc(window.MEALS.summaryLine(pl.items)) : esc(m.detail),
        kcal: skipped ? null : rep ? rep.kcal || null : pl ? Math.round(pl.totals.kcal) : null,
        portions: !!pl, mealId: m.id,
      });
      if (day.meals[m.id] || skipped) { passed.push(html); return ''; }
      return html;
    }).join('');
    const nDone = passed.length;
    const mealsHtml = openHtml + (nDone ? '<li class="meals-done"><details' + (state.mealsDoneOpen ? ' open' : '') + ' data-meals-done><summary>' + CHECK_SVG + '<span>' + (nDone === 1 ? '1 pasto sistemato' : nDone + ' pasti sistemati') + '</span><small>' + (state.mealsDoneOpen ? 'nascondi' : 'mostra') + '</small></summary><ul class="task-list">' + passed.join('') + '</ul></details></li>' : '');
    const rulesHtml = [
      taskHtml({ kind: 'rule', id: 'sweets', cat: 'diet', done: !!day.rules.sweets, title: '🚫 Zero dolci', detail: 'Nessun dolce oggi: il gusto si rieduca.' }),
      taskHtml({ kind: 'rule', id: 'kitchen', cat: 'diet', done: !!day.rules.kitchen, title: '🔒 Cucina chiusa', time: esc(st.kitchenClose), detail: 'Dopo quest\'ora niente più spuntini.' }),
    ].join('');
    $('#mealList').innerHTML = mealsHtml + rulesHtml;
    const det = $('#mealList [data-meals-done]');
    if (det) det.addEventListener('toggle', () => { state.mealsDoneOpen = det.open; const sm = det.querySelector('summary small'); if (sm) sm.textContent = det.open ? 'nascondi' : 'mostra'; });

    // Acqua
    renderWater(day);
    renderMood(day);
    if (window.ACT) window.ACT.renderCard(day);
    if (window.ABS) window.ABS.render();
    if (window.DAYC) window.DAYC.render();

    // Allenamento
    const color = TYPE_COLOR[plan.type];
    $('#workoutDot').style.background = color;
    $('#workoutHeading').textContent = 'Allenamento · ' + TYPE_LABEL[plan.type];
    const head = $('#workoutHead');
    head.style.setProperty('--c', color);
    const repAct = day.workoutReplaced && (day.acts || []).find((a) => a.id === day.workoutReplaced);
    head.innerHTML = '<div><h3>' + esc(plan.title) + '</h3><p>' + (repAct ? '✓ Sostituito da ' + esc(repAct.name || (window.ACT ? window.ACT.TYPES[repAct.type].name : '')) + ' · ' + repAct.min + ' min' : esc(plan.subtitle)) + '</p></div><span class="badge" id="exBadge"></span>';
    const wu = day.wu || {};
    const planHtml = (plan.warm ? taskHtml({ kind: 'wu', id: 'pre', cat: plan.type, done: !!wu.pre, title: '🔥 ' + esc(plan.warm.name), sets: esc(plan.warm.sets), detail: esc(plan.warm.tip), demo: plan.warm.name, demoSets: plan.warm.sets, demoTip: plan.warm.tip }) : '') +
      plan.exercises.map((e, i) => taskHtml({
        kind: 'ex', id: String(i), cat: plan.type, done: !!day.exercises[i], title: esc(e.name), sets: esc(e.sets), detail: e.tip ? esc(e.tip) : '', demo: e.name, demoSets: e.sets, demoTip: e.tip,
      })).join('') +
      (plan.cool ? taskHtml({ kind: 'wu', id: 'post', cat: plan.type, done: !!wu.post, title: '🧘 ' + esc(plan.cool.name), sets: esc(plan.cool.sets), detail: esc(plan.cool.tip), demo: plan.cool.name, demoSets: plan.cool.sets, demoTip: plan.cool.tip }) : '');
    const actName = (a) => a.name || (window.ACT && window.ACT.TYPES[a.type] ? window.ACT.TYPES[a.type].name : 'Attività');
    const actIcon = (a) => (window.ACT && window.ACT.TYPES[a.type] ? window.ACT.TYPES[a.type].icon : '🏃');
    // righe spuntabili per un'attività registrata: una per esercizio (pesi) o una per l'attività
    const actRows = (a) => (a.sets && a.sets.length
      ? a.sets.map((x, i) => { const st = (x.s || 1) + '×' + (x.sec ? x.sec + '″' : (x.r || 0)) + (x.kg ? ' · ' + String(x.kg).replace('.', ',') + ' kg' : ''); return taskHtml({ kind: 'aex', id: a.id + ':' + i, cat: plan.type === 'riposo' ? 'forza' : plan.type, done: !x.off, title: esc(x.n), demo: x.n, demoSets: st, sets: st, detail: i === 0 ? actIcon(a) + ' ' + esc(actName(a)) + (a.time ? ' · ' + esc(a.time) : '') : '' }); }).join('') + editRow(a)
      : taskHtml({ kind: 'act', id: a.id, cat: plan.type === 'riposo' ? 'corsa' : plan.type, done: !a.off, title: actIcon(a) + ' ' + esc(actName(a)), sets: (a.km ? String(a.km).replace('.', ',') + ' km · ' : '') + a.min + '\'', detail: (a.time ? esc(a.time) + ' · ' : '') + '≈ ' + a.kcal + ' kcal' }) + editRow(a));
    function editRow(a) { return '<li class="ex-editrow"><button class="linkbtn" data-ax="edit" data-id="' + esc(a.id) + '">✏️ Modifica ' + esc(actName(a).toLowerCase()) + '</button></li>'; }
    const extras = (day.acts || []).filter((a) => a.id !== day.workoutReplaced);
    $('#exerciseList').innerHTML = (repAct
      ? actRows(repAct) + '<li><details class="plan-fold"><summary>Allenamento previsto: ' + esc(plan.title) + ' <small>(non serve oggi)</small></summary><ul class="task-list">' + planHtml + '</ul></details></li>'
      : planHtml) +
      (extras.length ? '<li class="ex-sub">In più oggi</li>' + extras.map(actRows).join('') : '') +
      '<li class="ex-more"><button class="btn btn-small" data-ax="sug">💡 Consigliati</button><button class="btn btn-small" data-ax="one">＋ Esercizio</button><button class="btn btn-small" data-ax="open">＋ Attività</button></li>';

    // Corsa
    $('#runBox').hidden = !plan.run;
    if (plan.run) {
      $('#runKm').value = day.run.km;
      $('#runMin').value = day.run.min;
      updatePace();
    }
    updateProgress(false);
  }

  function taskHtml(o) {
    const demo = o.demo && window.EXMOVES ? window.EXMOVES.button(o.demo, o.demoSets, o.demoTip) : '';
    return '<li' + (o.portions ? ' class="meal-row"' : demo ? ' class="ex-row"' : '') + '><button class="task' + (o.done ? ' done' : '') + (o.skipped ? ' skipped' : '') + '" data-kind="' + o.kind + '" data-id="' + esc(o.id) + '" data-cat="' + o.cat + '" aria-pressed="' + o.done + '">' +
      '<span class="check">' + (o.skipped ? '<b class="skip-ico">⏭</b>' : CHECK_SVG) + '</span>' +
      '<span class="task-body"><span class="task-title"><span>' + o.title + '</span>' + (o.time ? '<span class="task-time">' + o.time + '</span>' : '') + '</span>' +
      (o.detail ? '<span class="task-detail">' + o.detail + '</span>' : '') + '</span>' +
      (o.kcal ? '<span class="task-kcal">' + o.kcal.toLocaleString('it-IT') + '<small>kcal</small></span>' : '') +
      (o.sets ? '<span class="task-sets">' + o.sets + '</span>' : '') +
      '</button>' +
      demo +
      (o.portions ? '<button class="pbtn" data-portions="' + esc(o.mealId) + '" aria-label="Porzioni e grammi"><span>⚖️</span><small>grammi</small></button>' : '') +
      '</li>';
  }

  const GLASS_PATH = 'M7 6 L53 6 L47.5 73 Q47 77 43 77 L17 77 Q13 77 12.5 73 Z';
  const WAVE = 'M0 0 Q7.5 -3 15 0 T30 0 T45 0 T60 0 T75 0 T90 0 T105 0 T120 0 V90 H0 Z';
  function glassSvg(i) {
    const delay = (-(i * 0.37) % 2).toFixed(2);
    return '<svg viewBox="0 0 60 82" aria-hidden="true"><defs>' +
      '<clipPath id="gc' + i + '"><path d="' + GLASS_PATH + '"/></clipPath>' +
      '<linearGradient id="wg' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe9ff"/><stop offset=".55" stop-color="#22b8e0"/><stop offset="1" stop-color="#0d7fb8"/></linearGradient></defs>' +
      '<path class="glass-back" d="' + GLASS_PATH + '"/>' +
      '<g clip-path="url(#gc' + i + ')"><g class="lvl">' +
      '<g class="slosh"><path class="wave wave-b" d="' + WAVE + '" style="animation-delay:' + delay + 's"/>' +
      '<path class="wave wave-f" d="' + WAVE + '" fill="url(#wg' + i + ')" style="animation-delay:' + (delay / 2).toFixed(2) + 's"/></g>' +
      '<circle class="bub" cx="22" cy="40" r="1.6"/><circle class="bub b2" cx="36" cy="50" r="1.2"/><circle class="bub b3" cx="29" cy="58" r="1.4"/>' +
      '</g></g>' +
      '<path class="glass-edge" d="' + GLASS_PATH + '"/>' +
      '<path class="glare" d="M13 12 L16 12 L14.5 66 L12.8 66 Z"/>' +
      '</svg><span class="gl-n">' + (i + 1) + '</span>';
  }
  /* Obiettivo acqua: dal peso (35 ml/kg) diviso per la capienza del bicchiere, oppure scelto a mano */
  function waterSize() { return Number(state.settings.waterSize) || 250; }
  function autoWaterGoal() {
    const p = window.BODY && window.BODY.getProfile();
    const w = (state.weights.length && state.weights[state.weights.length - 1].kg) || (p && parseNum(p.weight));
    return w ? Math.max(4, Math.min(16, Math.round((w * 35) / waterSize()))) : Math.round(2000 / waterSize());
  }
  function currentWaterGoal() { return Number(state.settings.waterGoal) || autoWaterGoal(); }
  function waterGoalFor(day) {
    if (isToday(state.viewDate)) return currentWaterGoal();
    return day.waterGoal || (Array.isArray(day.glasses) ? day.glasses.length : day.water ? 8 : currentWaterGoal());
  }

  function renderWater(day) {
    const goal = waterGoalFor(day);
    if (isToday(state.viewDate) && day.waterGoal && day.waterGoal !== goal) {
      day.glasses = glassesOf(day); day.waterGoal = goal; day.water = day.glasses.filter(Boolean).length; saveDay(day);
    }
    const gl = glassesOf(day);
    const pages = Math.ceil(goal / WATER_PAGE);
    // pagina automatica: il primo gruppo da 8 non ancora completo
    let auto = 0;
    while (auto < pages - 1 && gl.slice(auto * WATER_PAGE, (auto + 1) * WATER_PAGE).every(Boolean)) auto++;
    const page = waterPage != null && waterPageKey === day.date && waterPage < pages && waterPage <= auto ? waterPage : auto;
    const from = page * WATER_PAGE, to = Math.min(goal, from + WATER_PAGE);
    let html = '';
    for (let i = from; i < to; i++) html += '<button class="glass" data-glass="' + i + '" aria-label="Bicchiere ' + (i + 1) + '">' + glassSvg(i) + '</button>';
    $('#water').innerHTML = html + (pages > 1 ? waterPager(gl, page, auto) : '');
    $('#water').dataset.page = page;
    updateWater(day, false);
  }
  function waterAuto(gl) {
    const pages = Math.ceil(gl.length / WATER_PAGE);
    let auto = 0;
    while (auto < pages - 1 && gl.slice(auto * WATER_PAGE, (auto + 1) * WATER_PAGE).every(Boolean)) auto++;
    return auto;
  }
  function waterPager(gl, page, auto) {
    const goal = gl.length, pages = Math.ceil(goal / WATER_PAGE);
    const from = page * WATER_PAGE, to = Math.min(goal, from + WATER_PAGE);
    {
      const left = goal - to;
      return '<div class="water-pager">' + Array.from({ length: pages }, (_, p) => {
        const done = gl.slice(p * WATER_PAGE, (p + 1) * WATER_PAGE).every(Boolean);
        const locked = p > auto;
        return '<button type="button" class="wp' + (p === page ? ' on' : '') + (done ? ' done' : '') + '" data-wpage="' + p + '"' + (locked ? ' disabled aria-label="Bloccato"' : ' aria-label="Bicchieri ' + (p * WATER_PAGE + 1) + '–' + Math.min(goal, (p + 1) * WATER_PAGE) + '"') + '>' + (locked ? '🔒' : done ? '✓' : p + 1) + '</button>';
      }).join('') + '<span>' + (left > 0 ? 'Completa questi per sbloccarne altri ' + left : 'Ultimo giro: ' + (from + 1) + '–' + to) + '</span></div>';
    }
  }
  const WATER_PAGE = 8;
  let waterPage = null, waterPageKey = null;
  // stato di ogni bicchiere; i dati vecchi (solo il numero) diventano i primi N pieni
  function glassesOf(day) {
    const goal = waterGoalFor(day);
    const old = Array.isArray(day.glasses) ? day.glasses : Array.from({ length: day.water || 0 }, () => true);
    if (old.length === goal) return old;
    // obiettivo cambiato: tengo i bicchieri pieni, al massimo fino al nuovo numero
    const n = Math.min(goal, old.filter(Boolean).length);
    return Array.from({ length: goal }, (_, i) => i < n);
  }

  function updateWater(day, animate) {
    const gl = glassesOf(day);
    const n = gl.filter(Boolean).length;
    $$('#water .glass').forEach((g) => {
      const full = !!gl[Number(g.dataset.glass)];
      const was = g.classList.contains('full');
      g.classList.toggle('full', full);
      g.setAttribute('aria-pressed', String(full));
      if (animate && full !== was) { g.classList.remove('pour'); void g.offsetWidth; g.classList.add('pour'); }
    });
    const goal = gl.length;
    const pg = $('#water .water-pager');
    if (pg) pg.outerHTML = waterPager(gl, Number($('#water').dataset.page) || 0, waterAuto(gl));
    const L = (x) => (Math.round((x * waterSize()) / 100) / 10).toLocaleString('it-IT');
    $('#waterCount').textContent = n + '/' + goal + ' · ' + L(n) + ' di ' + L(goal) + ' L';
  }

  let lastPct = null;
  /* ---------------- Interruttore Alimentazione | Attività ---------------- */
  let pane = 'cibo';
  function setPane(p, scroll) {
    pane = p === 'move' ? 'move' : 'cibo';
    document.querySelectorAll('.ps-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.pane === pane)));
    document.querySelectorAll('[data-pane-box]').forEach((x) => { x.hidden = x.dataset.paneBox !== pane; });
    if (scroll) {
      const sw = $('.pane-switch'); if (!sw) return;
      const head = $('.app-header') || $('header');
      const off = (head ? head.getBoundingClientRect().height : 0) + 8;
      if (sw.getBoundingClientRect().top < off) window.scrollTo({ top: window.scrollY + sw.getBoundingClientRect().top - off, behavior: 'smooth' });
    }
  }
  const fmtInt = (n) => Math.round(n).toLocaleString('it-IT').replace(/^(\d)(\d{3})$/, '$1.$2');
  function renderSwitch(s) {
    const a = $('#psCibo'), b = $('#psMove'); if (!a || !b) return;
    const day = getDay(D.dateKey(state.viewDate));
    const T = window.BODY && window.BODY.targets();
    const e = window.MEALS ? window.MEALS.eatenTotals(day) : null;
    const nm = state.settings.meals.length;
    a.textContent = (T && e ? fmtInt(e.kcal) + ' kcal · ' : '') + s.mealsDone + '/' + nm + ' pasti';
    const parts = [s.type === 'riposo' ? 'Riposo' : s.workoutDone ? 'Allenamento fatto' : s.exDone + '/' + s.exTotal + ' esercizi'];
    if (day.steps) parts.push(fmtInt(day.steps) + ' passi');
    else if (s.acts) parts.push(s.acts + ' attività');
    b.textContent = parts.join(' · ');
    document.querySelectorAll('.ps-btn').forEach((x) => x.classList.toggle('ps-done', x.dataset.pane === 'cibo' ? s.mealsDone === nm : s.workoutDone));
  }

  function updateProgress(celebrate) {
    const s = statsFor(state.viewDate);
    renderSwitch(s);
    if (window.TODAYSTATS) window.TODAYSTATS.render(s);
    if (window.DAYC) window.DAYC.render();
    const C = 326.73;
    $('#ringFg').style.strokeDashoffset = String(C - (C * s.pct) / 100);
    $('#ringPct').textContent = s.pct;
    $('.ring-wrap').classList.toggle('full', s.pct >= 100);
    renderGrade(s);
    const badge = $('#exBadge');
    if (badge) badge.textContent = s.exDone + '/' + s.exTotal;
    if (window.MEALS) window.MEALS.renderCard(getDay(D.dateKey(state.viewDate)));

    const streak = renderHeader();
    const line = $('#streakLine');
    if (s.cheat && s.pct < 80) {
      line.innerHTML = 'Sgarro day 🍕 · la serie è salva: <strong>' + streak.current + '</strong>';
    } else if (isToday(state.viewDate)) {
      line.innerHTML = s.pct >= 80
        ? 'Giornata valida ✅ · serie di <strong>' + streak.current + '</strong> giorn' + (streak.current === 1 ? 'o' : 'i')
        : 'Ancora <strong>' + Math.max(0, 80 - s.pct) + '%</strong> per una giornata valida · serie: <strong>' + streak.current + '</strong>';
    } else {
      line.innerHTML = s.pct >= 80 ? 'Giornata valida ✅' : 'Giornata sotto l\'80%';
    }

    if (celebrate && lastPct !== null) {
      if (s.pct >= 100 && lastPct < 100) {
        confetti(); Sound.perfect();
        toast('Giornata perfetta! Sei una forza della natura 🎉', 'var(--accent)', 3200);
      } else if (s.pct >= 80 && lastPct < 80) {
        Sound.valid();
        toast('Giornata valida! La serie continua 🔥', 'var(--accent)', 2800);
      }
    }
    lastPct = s.pct;
    if (celebrate) checkRewardUnlocks();
    return s;
  }

  function onTaskClick(btn) {
    const key = D.dateKey(state.viewDate);
    const day = getDay(key);
    const kind = btn.dataset.kind, id = btn.dataset.id;
    let now;
    const before = statsFor(state.viewDate);
    if (kind === 'meal') {
      if (day.skipped && day.skipped[id]) { delete day.skipped[id]; btn.classList.remove('skipped'); btn.querySelector('.check').innerHTML = CHECK_SVG; }
      now = day.meals[id] = !day.meals[id]; if (window.MEALS) window.MEALS.onMealToggle(day, id, now);
    }
    else if (kind === 'rule') now = day.rules[id] = !day.rules[id];
    else if (kind === 'ex') now = day.exercises[id] = !day.exercises[id];
    else if (kind === 'wu') { day.wu = day.wu || {}; now = day.wu[id] = !day.wu[id]; }
    else if (kind === 'aex' || kind === 'act') {
      const [aid, si] = id.split(':');
      const a = (day.acts || []).find((x) => x.id === aid); if (!a) return;
      const t = kind === 'aex' ? a.sets[Number(si)] : a;
      if (!t) return;
      if (t.off) delete t.off; else t.off = true;
      now = !t.off;
    }
    saveDay(day);

    btn.classList.toggle('done', now);
    btn.setAttribute('aria-pressed', String(now));
    if (now) {
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
      haptic();
      Sound.check(btn.dataset.cat);
    } else Sound.uncheck();
    const after = updateProgress(true);
    const milestone = (after.pct >= 80 && before.pct < 80) || (after.pct >= 100 && before.pct < 100);
    if (now && !milestone) {
      if (kind === 'ex' && after.workoutDone && !before.workoutDone) {
        toast('Allenamento completato! 💪 ' + rand(D.CHEERS), TYPE_COLOR[after.type]);
        unlockBonusTip(after.type);
      }
      else toast(rand(D.CHEERS), kind === 'ex' ? TYPE_COLOR[btn.dataset.cat] : 'var(--diet)');
    }
  }

  /* ---------------- Voto e umore della giornata ---------------- */
  function renderGrade(s) {
    const el = $('#grade'); if (!el) return;
    if (s.cheat && s.pct < 80) { el.innerHTML = '<b>🍕</b><small>sgarro</small>'; el.dataset.v = ''; return; }
    const g = window.SCORE ? window.SCORE.dayGrade(D.dateKey(state.viewDate)) : s.grade;
    el.innerHTML = g ? '<small>' + (g.live ? 'in corso' : 'voto') + '</small><b>' + g.txt + '</b><small>' + g.short + '</small>' : '<small>voto</small><b>–</b>';
    el.dataset.v = g ? (g.v >= 9 ? 'top' : g.v >= 6 ? 'ok' : 'low') : '';
    const prev = el.dataset.last;
    el.dataset.last = g ? g.txt : '';
    if (g && prev && prev !== g.txt) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }

  function renderMood(day) {
    const el = $('#moodCard'); if (!el) return;
    const m = day.mood || 0;
    const sel = D.MOODS.find((x) => x.v === m);
    el.innerHTML = '<div class="mood-q">' + (sel ? 'Oggi: <b>' + sel.e + ' ' + sel.t + '</b>' : 'Il tuo voto alla giornata, da 1 a 5') + '</div>' +
      '<div class="mood-row" role="radiogroup" aria-label="Come è andata">' + D.MOODS.map((x) =>
        '<button type="button" class="mood' + (x.v === m ? ' on' : '') + '" data-mood="' + x.v + '" role="radio" aria-checked="' + (x.v === m) + '" aria-label="' + x.t + '"><span>' + x.e + '</span><small>' + x.v + '</small></button>').join('') + '</div>';
  }

  function onMood(btn) {
    const day = getDay(D.dateKey(state.viewDate));
    const v = Number(btn.dataset.mood);
    day.mood = day.mood === v ? 0 : v;
    saveDay(day); renderMood(day); haptic();
    if (day.mood) {
      Sound.check('diet');
      const msg = { 1: 'Le giornate dure contano doppio. Domani si riparte 💪', 2: 'Anche così così è un passo avanti 👣', 3: 'Costanza batte perfezione 👍', 4: 'Bene così! Continua 🔥', 5: 'Giornata da incorniciare! 🤩' }[day.mood];
      toast(msg, 'var(--accent)', 2400);
    }
  }

  /* ---------------- Segreti / consigli ---------------- */
  const tipState = { key: null, off: { cibo: 0, move: 0 }, bonus: null };

  function renderTip(key, type) {
    const T = window.TIPS;
    if (!T || !T.indexForPane) return;
    if (tipState.key !== key) { tipState.key = key; tipState.off = { cibo: 0, move: 0 }; tipState.bonus = null; }
    ['cibo', 'move'].forEach((p) => {
      const el = $(p === 'cibo' ? '#tipCibo' : '#tipMove'); if (!el) return;
      const bonus = p === 'move' && tipState.bonus != null;
      const idx = bonus ? tipState.bonus : T.indexForPane(key, p, type, tipState.off[p]);
      const tip = T.TIPS[idx]; const cat = T.CATS[tip.c];
      el.style.setProperty('--tc', cat.color);
      el.innerHTML =
        '<div class="tip-head"><span class="tip-key">🔑</span><span class="eyebrow">' + (bonus ? 'Segreto sbloccato' : 'Segreto del giorno') + '</span>' +
        '<span class="tip-cat">' + cat.icon + ' ' + cat.label + '</span></div>' +
        '<h3 class="tip-title">' + esc(tip.t) + '</h3><p class="tip-text">' + esc(tip.x) + '</p>' +
        '<button class="tip-more" data-tip-more="' + p + '" type="button">Un altro segreto ' + (p === 'cibo' ? 'di alimentazione' : 'di allenamento') + ' ↻</button>';
    });
  }

  function unlockBonusTip(type) {
    const T = window.TIPS; if (!T) return;
    const cat = type === 'corsa' ? 'corsa' : type === 'forza' ? (Math.random() < .5 ? 'addome' : 'forza') : 'recupero';
    tipState.bonus = T.pick(cat, Date.now());
    tipState.key = D.dateKey(state.viewDate);
    setTimeout(() => {
      renderTip(tipState.key, type);
      toast('🔑 Segreto sbloccato: ' + T.TIPS[tipState.bonus].t, 'var(--accent)', 3500);
      Sound.reward();
      const el = $('#tipMove'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    }, 2600);
  }

  function onTipMore(p) {
    if (p === 'move') tipState.bonus = null;
    tipState.off[p] = (tipState.off[p] || 0) + 1;
    renderTip(D.dateKey(state.viewDate), D.planFor(state.viewDate).type);
    const el = $(p === 'cibo' ? '#tipCibo' : '#tipMove'); el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    haptic();
  }

  function onGlassClick(btn) {
    const key = D.dateKey(state.viewDate);
    const day = getDay(key);
    const i = Number(btn.dataset.glass);
    const prev = day.water || 0;
    const gl = glassesOf(day).slice();
    gl[i] = !gl[i];
    day.glasses = gl;
    day.waterGoal = gl.length;
    day.water = gl.filter(Boolean).length;
    saveDay(day);
    updateWater(day, true);
    if (gl[i]) Sound.pour(day.water === gl.length); else Sound.empty();
    // gruppo da 8 completato: dopo un attimo si sbloccano i successivi
    const pg = Math.floor(i / WATER_PAGE);
    if (gl[i] && (pg + 1) * WATER_PAGE < gl.length && gl.slice(pg * WATER_PAGE, (pg + 1) * WATER_PAGE).every(Boolean)) {
      waterPage = null;
      setTimeout(() => {
        renderWater(getDay(key));
        $('#water').classList.remove('unlock'); void $('#water').offsetWidth; $('#water').classList.add('unlock');
        toast('Sbloccati altri ' + Math.min(WATER_PAGE, gl.length - (pg + 1) * WATER_PAGE) + ' bicchieri 💧🔓', 'var(--water)', 1800);
      }, 650);
      updateProgress(true); haptic();
      return;
    }
    const before = lastPct;
    const after = updateProgress(true);
    if (day.water > prev) {
      haptic();
      const milestone = (after.pct >= 80 && before < 80) || (after.pct >= 100 && before < 100);
      if (!milestone) toast(day.water === gl.length ? 'Obiettivo acqua raggiunto! 💧🏆' : rand(D.WATER_CHEERS), 'var(--water)', 1600);
    }
  }

  function parseNum(v) { return parseFloat(String(v || '').replace(',', '.')) || 0; }
  function updatePace() {
    const km = parseNum($('#runKm').value), min = parseNum($('#runMin').value);
    $('#runPace').textContent = km > 0 && min > 0 ? formatPace(min / km) : '–:–';
  }
  function formatPace(p) {
    let m = Math.floor(p), s = Math.round((p - m) * 60);
    if (s === 60) { m++; s = 0; }
    return m + ':' + String(s).padStart(2, '0');
  }
  let runTimer;
  function onRunInput() {
    updatePace();
    clearTimeout(runTimer);
    runTimer = setTimeout(() => {
      const day = getDay(D.dateKey(state.viewDate));
      day.run = { km: $('#runKm').value, min: $('#runMin').value };
      saveDay(day);
    }, 300);
  }

  /* ---------------- CALENDARIO ---------------- */
  function renderCalendar() {
    const m = state.calMonth;
    $('#calTitle').textContent = fmtMonth.format(m);
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // lunedì = 0
    const daysIn = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const t = today();
    let html = '';
    for (let i = 0; i < offset; i++) html += '<span class="cal-day empty"></span>';
    for (let d = 1; d <= daysIn; d++) {
      const date = new Date(m.getFullYear(), m.getMonth(), d);
      const key = D.dateKey(date);
      const future = date > t;
      const s = statsFor(date);
      const p = future || !s.touched ? 0 : s.pct / 100;
      const cls = ['cal-day'];
      if (future) cls.push('future');
      if (key === D.dateKey(t)) cls.push('today');
      if (!future && s.pct >= 100) cls.push('perfect');
      if (s.cheat) cls.push('cheat');
      if (p >= 0.5) cls.push('hi');
      const dot = (!future && s.workoutDone ? '<span class="wdot" style="background:' + TYPE_COLOR[s.type] + '"></span>' : '') +
        (!future && s.acts && !s.replaced ? '<span class="adot" title="attività extra"></span>' : '');
      const evs = eventsOn(key);
      const mark = s.cheat ? '🍕' : evs.length ? (D.EVENT_TYPES[evs[0].type] || D.EVENT_TYPES.altro).emoji : '';
      html += '<button class="' + cls.join(' ') + '" style="--p:' + p.toFixed(2) + '" data-date="' + key + '"' +
        ' aria-label="' + esc(fmtLong.format(date)) + ', ' + (s.touched ? s.pct + '%' : 'nessun dato') + (evs.length ? ', ' + evs.length + ' eventi' : '') + '">' + d + dot +
        (mark ? '<span class="evmark">' + mark + '</span>' : '') + '</button>';
    }
    $('#calGrid').innerHTML = html;
    renderUpcoming();
  }

  function eventsOn(key) {
    return state.events.filter((e) => e.date === key).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  }

  function renderUpcoming() {
    const tk = D.dateKey(today());
    const up = state.events.filter((e) => e.date >= tk).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 6);
    const df = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
    $('#calUpcoming').innerHTML = up.length
      ? up.map((e) => {
        const t = D.EVENT_TYPES[e.type] || D.EVENT_TYPES.altro;
        const days = Math.round((D.parseKey(e.date) - today()) / 86400000);
        return '<li><button class="up-item" data-date="' + e.date + '"><span class="up-emoji">' + t.emoji + '</span><span class="up-body"><strong>' + esc(e.title) + '</strong>' +
          '<small>' + esc(df.format(D.parseKey(e.date))) + (e.time ? ' · ' + esc(e.time) : '') + '</small></span><span class="up-when">' + (days === 0 ? 'oggi' : days === 1 ? 'domani' : 'tra ' + days + ' gg') + '</span></button></li>';
      }).join('')
      : '<li class="hint">Nessun evento in programma. Tocca un giorno per aggiungere una gara, una visita o un obiettivo.</li>';
  }

  /* ---------------- Foglio (bottom sheet) ---------------- */
  // Tastiera iOS: il foglio segue la parte visibile dello schermo (visualViewport)
  (function keyboardFix() {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let raf = 0;
    const sync = () => {
      raf = 0;
      root.style.setProperty('--vvh', vv.height + 'px');
      root.style.setProperty('--vvt', vv.offsetTop + 'px');
      document.body.classList.toggle('kb-open', window.innerHeight - vv.height > 120);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(sync); };
    vv.addEventListener('resize', queue);
    vv.addEventListener('scroll', queue);
    window.addEventListener('orientationchange', queue);
    sync();
    document.addEventListener('focusin', (e) => {
      const t = e.target;
      if (!t || !t.closest || !t.closest('#sheet') || !t.matches('input, textarea, select')) return;
      setTimeout(() => { sync(); try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {} }, 320);
    });
    document.addEventListener('focusout', () => setTimeout(queue, 120));
  })();
  let sheetOnClose = null;
  function openSheet(html, onClose) {
    $('#sheetBody').innerHTML = html;
    $('#sheet').hidden = false;
    document.body.classList.add('sheet-open');
    sheetOnClose = onClose || null;
    requestAnimationFrame(() => $('#sheet').classList.add('open'));
  }
  function closeSheet() {
    const el = $('#sheet');
    if (el.hidden) return;
    el.classList.remove('open');
    document.body.classList.remove('sheet-open');
    setTimeout(() => { el.hidden = true; $('#sheetBody').innerHTML = ''; }, 220);
    const cb = sheetOnClose; sheetOnClose = null;
    if (cb) cb();
  }

  /* ---------------- Giorno dal calendario ---------------- */
  const QUICK_EVENTS = [
    ['gara', 'Gara 10 km'], ['gara', 'Mezza maratona'], ['extra', 'Lezione di yoga'], ['extra', 'Uscita in bici'],
    ['visita', 'Visita nutrizionista'], ['pesata', 'Pesata e misure'], ['pesata', 'Foto progressi'], ['obiettivo', 'Primi 5 km senza fermarmi'],
  ];
  let sheetDate = null;
  function openDaySheet(key) {
    sheetDate = key;
    renderDaySheet();
  }
  function renderDaySheet() {
    const key = sheetDate;
    const date = D.parseKey(key);
    const future = date > today();
    const s = statsFor(date);
    const evs = eventsOn(key);
    const cheatR = state.rewards.find((r) => r.cheat);
    const cheatSt = cheatR ? rewardStatus(cheatR, metrics()) : null;
    const types = Object.keys(D.EVENT_TYPES).filter((k) => k !== 'sgarro');
    const status = future ? 'Giorno futuro · puoi programmare eventi'
      : s.touched ? s.pct + '% · voto ' + (window.SCORE ? window.SCORE.dayGrade(key).txt : s.grade.txt) + (window.SCORE ? ' · ⭐ ' + window.SCORE.dayPoints(key).total + ' punti' : '') + (s.pct >= 100 ? ' · perfetto ✨' : s.pct >= 80 ? ' · valido ✅' : '') + (s.mood ? ' · ' + D.MOODS[s.mood - 1].e : '') : 'Nessun dato';

    let cheatHtml = '';
    if (s.cheat) cheatHtml = '<div class="cheat-box on"><span>🍕 <strong>Sgarro day</strong> attivo: la serie è salva.</span><button class="btn btn-small" data-act="uncheat">Annulla</button></div>';
    else if (cheatSt && cheatSt.available > 0) cheatHtml = '<div class="cheat-box"><span>Hai <strong>' + cheatSt.available + '</strong> sgarro day da usare 🍕</span><button class="btn btn-small btn-accent" data-act="cheat">Usalo qui</button></div>';
    else if (cheatSt) cheatHtml = '<div class="cheat-box muted-box">🍕 Prossimo sgarro day tra <strong>' + cheatSt.remaining + '</strong> ' + D.METRICS[cheatR.metric] + '.</div>';

    openSheet(
      '<div class="sheet-head"><div><h3>' + esc(fmtLong.format(date)) + '</h3><p class="muted">' + status + '</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      (!future ? '<button class="btn btn-accent btn-block" data-act="open">✏️ Apri e compila la giornata</button>' : '') +
      cheatHtml +
      '<h4>Eventi</h4>' +
      (evs.length ? '<ul class="ev-list">' + evs.map((e) => {
        const t = D.EVENT_TYPES[e.type] || D.EVENT_TYPES.altro;
        return '<li><span class="up-emoji">' + t.emoji + '</span><span class="up-body"><strong>' + esc(e.title) + '</strong><small>' + esc(t.label) + (e.time ? ' · ' + esc(e.time) : '') + (e.note ? ' · ' + esc(e.note) : '') + '</small></span>' +
          '<button class="x" data-del-event="' + esc(e.id) + '" aria-label="Elimina evento">×</button></li>';
      }).join('') + '</ul>' : '<p class="hint small">Nessun evento in questo giorno.</p>') +
      '<form class="ev-form" id="evForm">' +
      '<div class="chips" role="radiogroup" aria-label="Tipo di evento">' + types.map((k, i) =>
        '<label class="chip"><input type="radio" name="evType" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + D.EVENT_TYPES[k].emoji + ' ' + D.EVENT_TYPES[k].label + '</span></label>').join('') + '</div>' +
      '<input type="text" id="evTitle" placeholder="Es. Gara 10 km al parco" maxlength="60" required aria-label="Titolo evento">' +
      '<div class="ev-row"><label><span>Ora (facoltativa)</span><input type="time" id="evTime"></label><label><span>Nota</span><input type="text" id="evNote" maxlength="80" placeholder="pettorale, luogo…"></label></div>' +
      '<div class="quick">' + QUICK_EVENTS.map((q) => '<button type="button" class="qchip" data-qtype="' + q[0] + '" data-qtitle="' + esc(q[1]) + '">' + D.EVENT_TYPES[q[0]].emoji + ' ' + esc(q[1]) + '</button>').join('') + '</div>' +
      '<button class="btn btn-accent btn-block" type="submit">➕ Aggiungi evento</button></form>' +
      '<p class="hint small">Con le notifiche attive ti avviso un\'ora prima (o alle 8:00 se non metti l\'ora).</p>',
      () => { sheetDate = null; if (state.tab === 'progressi') renderCalendar(); }
    );
  }

  function onSheetClick(e) {
    if (e.target.closest('[data-close]')) return closeSheet();
    if (window.DAYC && window.DAYC.onClick(e)) return;
    if (window.ABS && window.ABS.onClick(e)) return;
    if (window.MEALS && window.MEALS.onClick(e)) return;
    if (window.ACT && window.ACT.onClick(e)) return;
    if (e.target.closest('[data-run-open]') && window.RUN) return window.RUN.openPanel();
    if (window.SHARE && window.SHARE.onClick(e)) return;
    const act = e.target.closest('[data-act]');
    if (act && sheetDate) {
      const key = sheetDate;
      if (act.dataset.act === 'open') { closeSheet(); return goToDate(D.parseKey(key)); }
      if (act.dataset.act === 'cheat' || act.dataset.act === 'uncheat') {
        const day = getDay(key);
        const cheatR = state.rewards.find((r) => r.cheat);
        if (act.dataset.act === 'cheat') {
          day.cheat = cheatR ? cheatR.id : 'sgarro';
          toast('Te lo sei meritato! Goditelo senza sensi di colpa 🍕', 'var(--diet)', 2800);
          confetti(); Sound.reward();
        } else { delete day.cheat; toast('Sgarro day annullato: resta disponibile 👍', 'var(--diet)'); }
        saveDay(day);
        renderHeader();
        return renderDaySheet();
      }
    }
    const del = e.target.closest('[data-del-event]');
    if (del) {
      state.events = state.events.filter((x) => x.id !== del.dataset.delEvent);
      saveEvents();
      return renderDaySheet();
    }
    const q = e.target.closest('[data-qtype]');
    if (q) {
      $('#evTitle').value = q.dataset.qtitle;
      const r = $('input[name="evType"][value="' + q.dataset.qtype + '"]');
      if (r) r.checked = true;
      return;
    }
    const rw = e.target.closest('[data-reward-act]');
    if (rw) return onRewardAction(rw);
    if (window.PRIZES && window.PRIZES.onClick(e)) return;
  }

  function onSheetSubmit(e) {
    if (window.DAYC && window.DAYC.onSubmit(e)) return;
    if (window.MEALS && window.MEALS.onSubmit(e)) return;
    if (window.ACT && window.ACT.onSubmit(e)) return;
    if (e.target.id !== 'evForm') return;
    e.preventDefault();
    const title = $('#evTitle').value.trim();
    if (!title) return;
    const type = ($('input[name="evType"]:checked') || {}).value || 'altro';
    state.events.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: sheetDate, type, title, time: $('#evTime').value || '', note: $('#evNote').value.trim() });
    saveEvents();
    haptic(); Sound.check('forza');
    toast((D.EVENT_TYPES[type] || D.EVENT_TYPES.altro).emoji + ' Evento aggiunto! ' + (type === 'gara' ? 'Ora hai un traguardo 🏁' : 'Segnato 💪'), 'var(--forza)');
    renderDaySheet();
  }

  /* ---------------- PREMI ---------------- */
  function rewardStatus(r, m) {
    const value = Math.floor(m[r.metric] || 0);
    const target = Math.max(1, Number(r.target) || 1);
    const earned = r.repeat ? Math.floor(value / target) : value >= target ? 1 : 0;
    let redeemed;
    if (r.cheat) { redeemed = 0; state.days.forEach((d) => { if (d.cheat === r.id) redeemed++; }); }
    else redeemed = state.rstate.redeemed[r.id] || 0;
    const into = r.repeat ? value % target : Math.min(value, target);
    return {
      value, target, earned, redeemed, available: Math.max(0, earned - redeemed),
      progress: r.repeat ? into / target : Math.min(1, value / target),
      remaining: r.repeat ? target - into : Math.max(0, target - value),
    };
  }

  function checkRewardUnlocks() {
    const m = metrics();
    const first = !state.rstate.seen;
    if (first) state.rstate.seen = {};
    let changed = first;
    for (const r of state.rewards) {
      const st = rewardStatus(r, m);
      const seen = state.rstate.seen[r.id];
      if (seen === undefined || first) { state.rstate.seen[r.id] = st.earned; changed = true; continue; }
      if (st.earned > seen) {
        state.rstate.seen[r.id] = st.earned; changed = true;
        setTimeout(() => { confetti(); Sound.reward(); toast('🎁 Premio sbloccato: ' + r.emoji + ' ' + r.name + '!', 'var(--accent)', 4000); }, 900);
      } else if (st.earned < seen) { state.rstate.seen[r.id] = st.earned; changed = true; }
    }
    if (changed) saveRState();
    renderNextReward(m);
  }

  function renderNextReward(m) {
    const el = $('#nextReward');
    if (!el) return;
    m = m || metrics();
    let best = null;
    for (const r of state.rewards) {
      const st = rewardStatus(r, m);
      if (st.available > 0 && r.cheat) { el.innerHTML = '🍕 Hai <strong>' + st.available + '</strong> sgarro day da usare · <u>calendario</u>'; el.dataset.go = 'calendario'; el.hidden = false; return; }
      if (st.available > 0) { el.innerHTML = '🎁 Premio da riscattare: <strong>' + esc(r.emoji + ' ' + r.name) + '</strong>'; el.dataset.go = 'progressi'; el.hidden = false; return; }
      if (st.remaining > 0 && (!best || st.progress > best.st.progress)) best = { r, st };
    }
    const spins = window.PRIZES ? window.PRIZES.spinsLeft() : 0;
    if (spins) { el.innerHTML = '🎡 Hai <strong>' + spins + '</strong> ' + (spins === 1 ? 'giro' : 'giri') + ' della ruota dei premi · <u>gira</u>'; el.dataset.go = 'progressi'; el.hidden = false; return; }
    if (best) {
      el.innerHTML = '<span class="nr-bar"><i style="width:' + Math.round(best.st.progress * 100) + '%"></i></span>' + esc(best.r.emoji) + ' <strong>' + esc(best.r.name) + '</strong> tra ' + best.st.remaining + ' ' + D.METRICS[best.r.metric];
      el.dataset.go = 'progressi'; el.hidden = false;
    } else el.hidden = true;
  }

  function renderRewards(m) {
    const df = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
    $('#rewards').innerHTML = state.rewards.map((r) => {
      const st = rewardStatus(r, m);
      const cond = (r.repeat ? 'ogni ' : '') + st.target + ' ' + D.METRICS[r.metric];
      let action;
      if (r.cheat) {
        action = st.available > 0
          ? '<span class="r-state ok">' + st.available + ' disponibil' + (st.available === 1 ? 'e' : 'i') + '</span><button class="btn btn-small btn-accent" data-reward-act="cheat-today" data-id="' + esc(r.id) + '">Usa oggi</button>'
          : '<span class="r-state">mancano ' + st.remaining + '</span>';
      } else if (st.available > 0) {
        action = '<span class="r-state ok">Sbloccato! 🎉</span><button class="btn btn-small btn-accent" data-reward-act="redeem" data-id="' + esc(r.id) + '">Riscatta</button>';
      } else if (st.redeemed > 0 && !r.repeat) {
        const when = state.rstate.when && state.rstate.when[r.id];
        action = '<span class="r-state ok">Riscattato ✓' + (when ? ' · ' + esc(df.format(D.parseKey(when))) : '') + '</span>';
      } else action = '<span class="r-state">mancano ' + st.remaining + '</span>';
      const done = st.earned > 0 && st.available === 0 && !r.repeat;
      return '<li class="reward' + (st.available > 0 ? ' ready' : '') + (done ? ' done' : '') + '"><span class="r-emoji">' + esc(r.emoji) + '</span>' +
        '<div class="r-body"><div class="r-top"><strong>' + esc(r.name) + '</strong><small>' + esc(cond) + '</small></div>' +
        '<div class="r-bar"><i style="width:' + Math.round((st.available > 0 || done ? 1 : st.progress) * 100) + '%"></i></div>' +
        '<div class="r-foot">' + action + '</div></div></li>';
    }).join('');
  }

  function onRewardAction(btn) {
    const r = state.rewards.find((x) => x.id === btn.dataset.id);
    const act = btn.dataset.rewardAct;
    if (act === 'cheat-today' && r) {
      const day = getDay(D.dateKey(today()));
      if (day.cheat) return toast('Oggi è già uno sgarro day 🍕', 'var(--diet)');
      day.cheat = r.id; saveDay(day);
      confetti(); Sound.reward(); toast('Sgarro day attivo oggi! Goditelo 🍕', 'var(--diet)', 2800);
      renderProgress(); renderHeader();
    } else if (act === 'redeem' && r) {
      state.rstate.redeemed[r.id] = (state.rstate.redeemed[r.id] || 0) + 1;
      state.rstate.when = state.rstate.when || {};
      state.rstate.when[r.id] = D.dateKey(today());
      saveRState();
      confetti(); Sound.reward(); toast('Goditi il tuo premio: ' + r.emoji + ' ' + r.name + '! Te lo sei guadagnato 🏆', 'var(--accent)', 3500);
      renderProgress();
    } else if (act === 'edit') openRewardEditor();
    else if (act === 'add') {
      state.rewards.push({ id: 'r' + Date.now().toString(36), emoji: '🎁', name: 'Nuovo premio', metric: 'valid', target: 30, repeat: false });
      saveRewards(); openRewardEditor();
    } else if (act === 'del' && r) {
      if (r.cheat && state.rewards.filter((x) => x.cheat).length === 1) return toast('Lo sgarro day non si può eliminare, ma puoi cambiarne l\'obiettivo.', 'var(--diet)', 3000);
      state.rewards = state.rewards.filter((x) => x.id !== r.id); saveRewards(); openRewardEditor();
    } else if (act === 'defaults') {
      state.rewards = clone(D.DEFAULT_REWARDS); saveRewards(); openRewardEditor();
    }
  }

  function openRewardEditor() {
    const mopts = (cur) => Object.keys(D.METRICS).map((k) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + D.METRICS[k] + '</option>').join('');
    openSheet(
      '<div class="sheet-head"><div><h3>I tuoi premi</h3><p class="muted">Scegli cosa ti regali e quando te lo meriti.</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="r-editor">' + state.rewards.map((r) =>
        '<div class="r-edit" data-rid="' + esc(r.id) + '">' +
        '<input type="text" data-rf="emoji" value="' + esc(r.emoji) + '" maxlength="4" aria-label="Emoji">' +
        '<input type="text" data-rf="name" value="' + esc(r.name) + '" maxlength="40" aria-label="Nome premio">' +
        '<button class="x" data-reward-act="del" data-id="' + esc(r.id) + '" aria-label="Elimina premio">×</button>' +
        '<input type="number" data-rf="target" value="' + esc(r.target) + '" min="1" inputmode="numeric" aria-label="Obiettivo">' +
        '<select data-rf="metric" aria-label="Misura">' + mopts(r.metric) + '</select>' +
        '<label class="r-repeat"><input type="checkbox" data-rf="repeat"' + (r.repeat ? ' checked' : '') + '> ripetibile' + (r.cheat ? ' · <b>sgarro day</b>' : '') + '</label>' +
        '</div>').join('') + '</div>' +
      '<button class="btn btn-block btn-accent" data-prize-catalog>💡 Scegli dalle idee premi</button>' +
      '<button class="btn btn-block" data-reward-act="add">➕ Aggiungi un premio</button>' +
      '<button class="btn btn-small btn-block" data-reward-act="defaults">Ripristina premi predefiniti</button>',
      () => { if (state.tab === 'progressi') renderProgress(); }
    );
  }

  function onSheetInput(e) {
    if (window.MEALS && window.MEALS.onInput(e)) return;
    if (window.ACT && window.ACT.onInput(e)) return;
    if (window.SHARE && window.SHARE.onInput(e)) return;
    const row = e.target.closest('[data-rid]');
    if (!row) return;
    const r = state.rewards.find((x) => x.id === row.dataset.rid);
    const f = e.target.dataset.rf;
    if (!r || !f) return;
    r[f] = f === 'repeat' ? e.target.checked : f === 'target' ? Math.max(1, parseInt(e.target.value, 10) || 1) : e.target.value;
    clearTimeout(onSheetInput.t); onSheetInput.t = setTimeout(saveRewards, 300);
  }

  /* ---------------- PROGRESSI ---------------- */
  function renderProgress() {
    const s = metrics();
    const { workouts, km, runs } = s;
    let last7 = 0;
    const t = today();
    renderRewards(s);
    if (window.PRIZES) window.PRIZES.render();
    if (window.RECOVERY) window.RECOVERY.render();
    if (window.WEEKCHARTS) window.WEEKCHARTS.render();
    for (let i = 0; i < 7; i++) { const d = new Date(t); d.setDate(d.getDate() - i); last7 += statsFor(d).pct; }
    const kmStr = km.toLocaleString('it-IT', { maximumFractionDigits: 1 });
    $('#stats').innerHTML =
      '<div class="card stat feature"><div><div class="stat-value">' + s.current + '</div><div class="stat-label">Serie attuale 🔥</div></div>' +
      '<div><div class="stat-value">' + s.best + '</div><div class="stat-label">Record 🏆</div></div></div>' +
      stat(s.perfect, '', 'Giorni perfetti ✨') +
      stat(s.valid, '', 'Giorni validi (≥80%)') +
      stat(workouts, '', 'Allenamenti totali 💪') +
      stat(kmStr, 'km', 'Km totali · ' + runs + ' cors' + (runs === 1 ? 'a' : 'e') + ' 🏃') +
      stat(avgGrade(), '', 'Voto medio 7 giorni · ' + Math.round(last7 / 7) + '%') +
      (window.SCORE ? (() => { const L = window.SCORE.level(s.points); const wk = window.SCORE.weekPoints(0), best = window.SCORE.bestWeek();
        return '<button class="card stat feature pts-feature" data-open-score><div><div class="stat-value">' + L.icon + ' ' + L.n + '</div><div class="stat-label">' + esc(L.name) + ' · ' + s.points.toLocaleString('it-IT') + ' punti</div><div class="lvl-bar"><i style="width:' + (L.pct * 100).toFixed(1) + '%"></i></div></div>' +
          '<div><div class="stat-value">' + wk.toLocaleString('it-IT') + '</div><div class="stat-label">Punti settimana · record ' + Math.max(best, wk).toLocaleString('it-IT') + '</div></div></button>'; })() : '') +
      (window.RUN ? (() => { const r = window.RUN.summary(); return '<button class="card stat feature run-feature" data-run-open><div><div class="stat-value">' + (r && r.level.t5 ? 'Lv ' + r.level.n + ' ' + r.level.icon : '🏃 ' + (r ? r.n : '–')) + '</div><div class="stat-label">' + (r ? (r.level.t5 ? 'Corsa · ' + r.level.name + (r.vdot ? ' · VDOT ' + r.vdot.toFixed(1).replace('.', ',') : '') : 'Corse') + (r.best5 ? ' · 5 km in ' + r.best5 : '') : 'Registra una corsa') + '</div></div><div class="run-feature-go">Progressi corsa ›</div></button>'; })() : '') +
      '<div class="share-row"><button class="btn btn-share" data-share="week">📤 La mia settimana</button><button class="btn btn-share" data-share="goal">🏆 Traguardo</button></div>' +
      (window.ABS ? window.ABS.boardHtml() : '');
    renderChart14();
    renderWeights();
  }
  function avgGrade() {
    if (!window.SCORE) return '–';
    let t = 0, n = 0;
    for (let i = 0; i < 7; i++) { const d = today(); d.setDate(d.getDate() - i); const g = window.SCORE.dayGrade(D.dateKey(d)); if (g) { t += g.v; n++; } }
    return n ? D.gradeFromScore(t / n).txt : '–';
  }
  function stat(v, unit, label) {
    return '<div class="card stat"><div class="stat-value">' + v + (unit ? ' <small>' + unit + '</small>' : '') + '</div><div class="stat-label">' + label + '</div></div>';
  }

  function renderChart14() {
    const svg = $('#chart14');
    const W = 340, H = 170, L = 26, R = 6, T = 10, B = 30;
    const cw = W - L - R, ch = H - T - B;
    const t = today();
    const bw = cw / 14;
    let out = '';
    [0, 50, 100].forEach((v) => {
      const y = T + ch - (v / 100) * ch;
      out += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 4) + '" y="' + (y + 3) + '" text-anchor="end">' + v + '</text>';
    });
    const y80 = T + ch - 0.8 * ch;
    out += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y80 + '" y2="' + y80 + '" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="4 3"/>';
    for (let i = 13; i >= 0; i--) {
      const d = new Date(t); d.setDate(d.getDate() - i);
      const s = statsFor(d);
      const x = L + (13 - i) * bw + bw * 0.18;
      const w = bw * 0.64;
      const h = Math.max(2, (s.pct / 100) * ch);
      const fill = s.pct >= 100 ? 'var(--accent)' : s.pct >= 80 ? 'color-mix(in srgb, var(--accent) 70%, var(--forza))' : 'var(--forza)';
      out += '<rect x="' + x.toFixed(1) + '" y="' + (T + ch - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + fill + '" opacity="' + (s.touched ? 1 : 0.25) + '"><title>' + fmtShort.format(d) + ': ' + s.pct + '%</title></rect>';
      if (s.workoutDone) out += '<circle cx="' + (x + w / 2).toFixed(1) + '" cy="' + (H - B + 8) + '" r="2.5" fill="' + TYPE_COLOR[s.type] + '"/>';
      out += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + d.getDate() + '</text>';
    }
    svg.innerHTML = out;
  }

  function renderWeights() {
    const ws = state.weights;
    const list = $('#weightList');
    const sum = $('#weightSummary');
    const svg = $('#weightChart');
    if (!$('#weightDate').value) $('#weightDate').value = D.dateKey(new Date());
    if (!ws.length) {
      sum.innerHTML = 'Registra il tuo peso per vedere l\'andamento.';
      svg.innerHTML = ''; svg.style.display = 'none'; list.innerHTML = '';
      return;
    }
    svg.style.display = '';
    const first = ws[0].kg, last = ws[ws.length - 1].kg;
    const diff = last - first;
    const min = Math.min(...ws.map((w) => w.kg));
    const fmt = (n) => n.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    sum.innerHTML = '<span>Attuale <strong>' + fmt(last) + ' kg</strong></span>' +
      '<span>Variazione <strong class="' + (diff < 0 ? 'down' : diff > 0 ? 'up' : '') + '">' + (diff > 0 ? '+' : '') + fmt(diff) + ' kg</strong></span>' +
      '<span>Minimo <strong>' + fmt(min) + ' kg</strong></span>';

    // grafico
    const W = 340, H = 170, L = 34, R = 10, T = 12, B = 26;
    const cw = W - L - R, ch = H - T - B;
    const pts = ws.slice(-30);
    const t0 = D.parseKey(pts[0].date).getTime(), t1 = D.parseKey(pts[pts.length - 1].date).getTime();
    let lo = Math.min(...pts.map((p) => p.kg)), hi = Math.max(...pts.map((p) => p.kg));
    if (hi - lo < 2) { const mid = (hi + lo) / 2; lo = mid - 1; hi = mid + 1; }
    lo = Math.floor(lo - 0.3); hi = Math.ceil(hi + 0.3);
    const X = (d) => L + (t1 === t0 ? cw / 2 : ((D.parseKey(d).getTime() - t0) / (t1 - t0)) * cw);
    const Y = (kg) => T + ch - ((kg - lo) / (hi - lo)) * ch;
    let out = '';
    [lo, (lo + hi) / 2, hi].forEach((v) => {
      out += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 4) + '" y="' + (Y(v) + 3) + '" text-anchor="end">' + fmt(v) + '</text>';
    });
    const path = pts.map((p, i) => (i ? 'L' : 'M') + X(p.date).toFixed(1) + ' ' + Y(p.kg).toFixed(1)).join(' ');
    if (pts.length > 1) {
      out += '<path d="' + path + ' L' + X(pts[pts.length - 1].date).toFixed(1) + ' ' + (T + ch) + ' L' + X(pts[0].date).toFixed(1) + ' ' + (T + ch) + 'Z" fill="var(--forza)" opacity=".12"/>';
      out += '<path d="' + path + '" fill="none" stroke="var(--forza)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    pts.forEach((p, i) => {
      out += '<circle cx="' + X(p.date).toFixed(1) + '" cy="' + Y(p.kg).toFixed(1) + '" r="' + (i === pts.length - 1 ? 5 : 3) + '" fill="' + (i === pts.length - 1 ? 'var(--accent)' : 'var(--forza)') + '" stroke="var(--surface)" stroke-width="1.5"><title>' + p.date + ': ' + fmt(p.kg) + ' kg</title></circle>';
    });
    const df = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
    out += '<text x="' + L + '" y="' + (H - 6) + '">' + df.format(D.parseKey(pts[0].date)) + '</text>';
    if (pts.length > 1) out += '<text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + df.format(D.parseKey(pts[pts.length - 1].date)) + '</text>';
    svg.innerHTML = out;

    list.innerHTML = ws.slice().reverse().map((w) =>
      '<li><span>' + fmtShort.format(D.parseKey(w.date)) + '</span><strong>' + fmt(w.kg) + ' kg</strong><button class="x" data-del-weight="' + w.date + '" aria-label="Elimina">×</button></li>').join('');
  }

  async function onWeightSubmit(e) {
    e.preventDefault();
    const date = $('#weightDate').value;
    const kg = parseNum($('#weightKg').value);
    if (!date || !kg) return;
    const entry = { date, kg: Math.round(kg * 10) / 10 };
    await DB.put('weights', entry);
    state.weights = state.weights.filter((w) => w.date !== date).concat(entry).sort((a, b) => a.date.localeCompare(b.date));
    $('#weightKg').value = '';
    renderWeights();
    const prev = state.weights[state.weights.indexOf(entry) - 1];
    toast(prev && entry.kg < prev.kg ? 'Giù di ' + (prev.kg - entry.kg).toFixed(1).replace('.', ',') + ' kg! 📉 Continua così!' : 'Peso registrato. Il numero non ti definisce, la costanza sì. ⚖️', 'var(--forza)');
  }

  /* ---------------- IMPOSTAZIONI ---------------- */
  function renderSettings() {
    const st = state.settings;
    $('#nEnabled').checked = !!st.notify.enabled;
    $('#nMeals').checked = !!st.notify.meals;
    $('#nWorkout').checked = !!st.notify.workout;
    $('#nKitchen').checked = !!st.notify.kitchen;
    $('#nEvents').checked = st.notify.events !== false;
    ['#nMeals', '#nWorkout', '#nKitchen', '#nEvents', '#workoutTime'].forEach((s) => { $(s).disabled = !st.notify.enabled; });
    $('#workoutTime').value = st.workoutTime;
    $('#kitchenClose').value = st.kitchenClose;
    updateNotifStatus();
    $('#mealSettings').innerHTML = st.meals.map((m, i) =>
      '<div class="meal-edit" data-meal="' + i + '">' +
      // icona: tocca per cambiarla (disegni del set, non emoji da tastiera)
      '<button type="button" class="meal-ico-btn" data-meal-ico aria-label="Cambia icona di ' + esc(m.name) + '">' + (window.PICS ? window.PICS.meal(m.icon, 34) : esc(m.icon)) + '</button>' +
      '<input type="text" data-f="name" value="' + esc(m.name) + '" aria-label="Nome pasto">' +
      '<input type="time" data-f="time" value="' + esc(m.time) + '" aria-label="Orario">' +
      '<textarea data-f="detail" rows="2" aria-label="Dettaglio">' + esc(m.detail) + '</textarea></div>').join('') +
      '<button class="btn btn-small" id="resetMeals">Ripristina pasti predefiniti</button>';
    $$('#themeSeg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === st.theme)));
    renderPalettes();
    $('#soundOn').checked = st.sound !== false;
    const auto = autoWaterGoal();
    $('#waterGoal').innerHTML = '<option value="">Auto (peso) · ' + auto + '</option>' +
      Array.from({ length: 13 }, (_, i) => i + 4).map((n) => '<option value="' + n + '">' + n + '</option>').join('');
    $('#waterGoal').value = st.waterGoal ? String(st.waterGoal) : '';
    $('#stepGoal').innerHTML = [5000, 6000, 7000, 8000, 10000, 12000, 15000].map((n) => '<option value="' + n + '">' + n.toLocaleString('it-IT') + '</option>').join('');
    $('#stepGoal').value = String(st.stepGoal || 8000);
    $$('#waterSize button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.size) === waterSize())));
    const g = currentWaterGoal();
    $('#waterInfo').textContent = g + ' × ' + waterSize() + ' ml = ' + (Math.round((g * waterSize()) / 100) / 10).toLocaleString('it-IT') + ' L al giorno. Consiglio: circa 35 ml per kg di peso, mezzo litro in più quando ti alleni.';
  }

  function updateNotifStatus() {
    const el = $('#notifStatus');
    const wt = state.settings.workoutTime;
    if (!('Notification' in window)) { el.textContent = 'Questo browser non supporta le notifiche. Su iPhone installa prima l\'app sulla Home (iOS 16.4+).'; return; }
    const perm = Notification.permission;
    if (perm === 'denied') el.textContent = '⚠️ Notifiche bloccate: abilitale dalle impostazioni del browser/sistema.';
    else if (state.settings.notify.enabled && perm === 'granted') el.textContent = '✅ Attive. Promemoria allenamento alle ' + D.minToTime(D.timeToMin(wt) - 60) + '.';
    else el.textContent = 'Ricevi un promemoria agli orari dei pasti e un\'ora prima dell\'allenamento.';
  }

  async function enableNotifications() {
    if (!('Notification' in window)) { toast('Notifiche non supportate qui. Su iPhone installa prima l\'app sulla Home.', 'var(--danger)', 3000); return false; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Permesso negato: potrai attivarle dalle Impostazioni.', 'var(--danger)'); return false; }
    state.settings.notify.enabled = true;
    await saveSettings();
    await registerPeriodicSync();
    toast('Notifiche attivate! 🔔', 'var(--accent)');
    return true;
  }

  async function onNotifToggle(e) {
    const st = state.settings;
    if (e.target.checked) {
      if (!('Notification' in window)) { e.target.checked = false; updateNotifStatus(); return; }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { e.target.checked = false; st.notify.enabled = false; await saveSettings(); renderSettings(); toast('Permesso negato: niente notifiche per ora.', 'var(--danger)'); return; }
      st.notify.enabled = true;
      await saveSettings();
      await registerPeriodicSync();
      toast('Notifiche attivate! 🔔', 'var(--accent)');
    } else {
      st.notify.enabled = false;
      await saveSettings();
    }
    renderSettings();
  }

  async function registerPeriodicSync() {
    try {
      const reg = await navigator.serviceWorker.ready;
      if ('periodicSync' in reg) {
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
        if (status.state === 'granted') await reg.periodicSync.register('promemoria', { minInterval: 15 * 60 * 1000 });
      }
    } catch (_) { /* non supportato: si usa il controllo ad app aperta */ }
  }

  async function showNotification(r) {
    const opts = { body: r.body, tag: r.id + '-' + D.dateKey(new Date()), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [80, 40, 80], data: { url: './' } };
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(r.title, opts);
    } catch (_) {
      try { new Notification(r.title, opts); } catch (__) { /* ignora */ }
    }
  }

  function checkRemindersNow() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    D.checkReminders(showNotification).catch(() => {});
  }

  async function exportData() {
    const data = {
      app: 'il-mio-percorso', version: 1, exportedAt: new Date().toISOString(),
      settings: state.settings,
      days: Array.from(state.days.values()),
      weights: state.weights,
      events: state.events,
      rewards: state.rewards,
      rewardState: state.rstate,
      profile: (window.BODY && window.BODY.getProfile()) || null,
      products: await DB.getKV('products', {}),
      schede: await DB.getKV('schede', []),
      sessioni: await DB.getKV('sessioni', []),
      sessione: await DB.getKV('sessione', null),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'il-mio-percorso-' + D.dateKey(new Date()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Backup esportato 💾', 'var(--accent)');
  }

  async function importData(file) {
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'il-mio-percorso' || !Array.isArray(data.days)) throw new Error('formato');
      if (!confirm('Importare il backup del ' + (data.exportedAt ? new Date(data.exportedAt).toLocaleDateString('it-IT') : '?') + '? I dati attuali verranno sostituiti.')) return;
      await DB.clear('days'); await DB.clear('weights');
      for (const d of data.days) if (d && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) await DB.put('days', d);
      for (const w of data.weights || []) if (w && w.date && typeof w.kg === 'number') await DB.put('weights', w);
      if (data.settings) await DB.setKV('settings', mergeSettings(data.settings));
      await DB.setKV('events', Array.isArray(data.events) ? data.events : []);
      if (Array.isArray(data.rewards)) await DB.setKV('rewards', data.rewards);
      if (data.rewardState) await DB.setKV('rstate', data.rewardState);
      if (data.profile) await DB.setKV('profile', data.profile);
      if (data.products) await DB.setKV('products', data.products);
      // schede e allenamenti (backup dalla v2.17); i backup più vecchi non li toccano
      if (Array.isArray(data.schede)) await DB.setKV('schede', data.schede);
      if (Array.isArray(data.sessioni)) await DB.setKV('sessioni', data.sessioni);
      if ('sessione' in data) await DB.setKV('sessione', data.sessione || null);
      await load();
      applyTheme();
      renderAll();
      toast('Dati importati ✅', 'var(--accent)');
    } catch (err) {
      toast('File non valido: impossibile importare.', 'var(--danger)');
    }
  }

  async function resetData() {
    if (!confirm('Cancellare davvero tutti i dati? Consiglio: esporta prima un backup.')) return;
    await DB.clear('days'); await DB.clear('weights'); await DB.clear('kv');
    await load();
    applyTheme();
    renderAll();
    toast('Dati cancellati. Si riparte! 🌱', 'var(--accent)');
    maybeOnboard();
  }

  /* ---------------- Tema ---------------- */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const t = state.settings.theme;
    const dark = t === 'dark' || (t === 'auto' && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const pal = PALETTES.find((p) => p.id === state.settings.palette) || PALETTES[0];
    document.documentElement.dataset.palette = pal.id;
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', pal.h1);
  }
  // stili dei colori (Impostazioni → Aspetto): i valori veri stanno nel CSS, qui solo nome e anteprima
  const PALETTES = [
    { id: 'viola', name: 'Viola', h1: '#2a1342', h2: '#3b1d5c', a: '#c8f53c' },
    { id: 'grafite', name: 'Grafite', h1: '#1d2027', h2: '#2c3039', a: '#f08a4b' },
    { id: 'notte', name: 'Notte', h1: '#0c0c0e', h2: '#1c1c21', a: '#ffa047' },
    { id: 'oceano', name: 'Oceano', h1: '#0d2a45', h2: '#164a72', a: '#5eead4' },
    { id: 'foresta', name: 'Foresta', h1: '#10291e', h2: '#1c4432', a: '#f5c542' },
    { id: 'corallo', name: 'Corallo', h1: '#3a0f2f', h2: '#5c1a49', a: '#ff8fab' },
    { id: 'aurora', name: 'Aurora', h1: '#1a1446', h2: '#2c2475', a: '#7dd3fc' },
  ];
  function renderPalettes() {
    const g = $('#palGrid'); if (!g) return;
    const cur = state.settings.palette || 'viola';
    g.innerHTML = PALETTES.map((p) => '<button type="button" class="pal" role="radio" data-pal="' + p.id + '" aria-checked="' + (p.id === cur) + '"><span class="pal-sw" style="--h1:' + p.h1 + ';--h2:' + p.h2 + ';--a:' + p.a + '"></span><span class="pal-t">' + p.name + '</span></button>').join('');
  }

  /* ---------------- Suoni (generati con Web Audio, nessun file) ---------------- */
  const Sound = (() => {
    let ctx = null, bus = null;
    function ac() {
      if (state.settings.sound === false) return null;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) {
          // "ambient": si mescola alla musica e rispetta il silenzioso dell'iPhone
          if (navigator.audioSession) { try { navigator.audioSession.type = 'ambient'; } catch (e) { /* ignora */ } }
          ctx = new AC();
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
      } catch (e) { return null; }
    }
    // uscita comune: suono diretto + un filo di riverbero, per un timbro più rotondo
    function out(c) {
      if (bus) return bus;
      bus = c.createGain(); bus.gain.value = 0.9;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      const rev = c.createConvolver();
      const len = Math.floor(c.sampleRate * 0.9);
      const ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      rev.buffer = ir;
      const wet = c.createGain(); wet.gain.value = 0.22;
      bus.connect(lp).connect(c.destination);
      lp.connect(rev).connect(wet).connect(c.destination);
      return bus;
    }
    function dest(c, pan) {
      if (pan && c.createStereoPanner) {
        const p = c.createStereoPanner(); p.pan.value = pan; p.connect(out(c)); return p;
      }
      return out(c);
    }
    // bollicina: tono che sale (o scende) in fretta, come una bolla vera
    function bubble(c, t, f0, ratio, dur, vol, pan) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * ratio, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(dest(c, pan));
      o.start(t); o.stop(t + dur + 0.02);
    }
    // nota "morbida" con attacco rapido e coda naturale
    function note(c, t, f, dur, vol, type) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(out(c));
      o.start(t); o.stop(t + dur + 0.03);
    }
    // campanella: parziali inarmoniche come una campana vera
    function bell(c, t, f, vol) {
      [[1, 1, 1.2], [2.76, 0.4, 0.7], [5.4, 0.18, 0.4]].forEach(([m, v, d]) => note(c, t, f * m, d, vol * v));
    }
    const rnd = (a, b) => a + Math.random() * (b - a);
    const CHECK = { diet: [1046.5, 1318.5], forza: [784, 1046.5], corsa: [1318.5, 1568], riposo: [880, 1174.7] };
    return {
      check(cat) {
        const c = ac(); if (!c) return;
        const t = c.currentTime + 0.01;
        const [a, b] = CHECK[cat] || CHECK.diet;
        const type = cat === 'forza' ? 'triangle' : 'sine';
        note(c, t, a, 0.12, 0.13, type);
        note(c, t + 0.07, b, 0.22, 0.13, type);
      },
      uncheck() {
        const c = ac(); if (!c) return;
        bubble(c, c.currentTime + 0.01, 520, 0.6, 0.12, 0.07, 0);
      },
      valid() {
        const c = ac(); if (!c) return;
        const t = c.currentTime + 0.18;
        [523.3, 659.3, 784, 1046.5].forEach((f, i) => note(c, t + i * 0.09, f, 0.35, 0.11, 'triangle'));
      },
      perfect() {
        const c = ac(); if (!c) return;
        const t = c.currentTime + 0.18;
        [523.3, 659.3, 784, 1046.5].forEach((f, i) => note(c, t + i * 0.1, f, 0.3, 0.12, 'triangle'));
        [1046.5, 1318.5, 1568].forEach((f) => { note(c, t + 0.45, f, 1.3, 0.08, 'triangle'); note(c, t + 0.45, f * 2, 0.9, 0.025); });
        for (let i = 0; i < 7; i++) note(c, t + 0.55 + i * 0.07, 2093 + Math.random() * 1500, 0.18, 0.03);
      },
      reward() {
        const c = ac(); if (!c) return;
        const t = c.currentTime + 0.05;
        [1318.5, 1568, 2093].forEach((f, i) => bell(c, t + i * 0.16, f, 0.09));
      },
      // riempi: cascata di bollicine che salgono, il tono cresce come un bicchiere che si riempie
      pour(goal) {
        const c = ac(); if (!c) return;
        const t0 = c.currentTime + 0.01;
        const n = 9;
        let t = t0;
        for (let i = 0; i < n; i++) {
          const base = 420 + i * 70;
          bubble(c, t, rnd(base * 0.85, base * 1.15), rnd(1.9, 2.6), rnd(0.045, 0.08), rnd(0.07, 0.14), rnd(-0.6, 0.6));
          if (Math.random() < 0.35) bubble(c, t + 0.018, rnd(900, 1400), 2.2, 0.035, 0.04, rnd(-0.8, 0.8));
          t += rnd(0.035, 0.07);
        }
        // "plink" finale cristallino
        bubble(c, t + 0.03, 1250, 1.6, 0.12, 0.09, 0);
        if (goal) [1568, 2093].forEach((f, i) => bell(c, t + 0.22 + i * 0.16, f, 0.08));
      },
      // svuota: bollicine che scendono, più morbide
      empty() {
        const c = ac(); if (!c) return;
        let t = c.currentTime + 0.01;
        for (let i = 0; i < 6; i++) {
          const base = 950 - i * 95;
          bubble(c, t, rnd(base * 0.9, base * 1.1), rnd(0.45, 0.6), rnd(0.06, 0.1), rnd(0.05, 0.09), rnd(-0.5, 0.5));
          t += rnd(0.05, 0.08);
        }
      },
    };
  })();

  /* ---------------- Toast, coriandoli, vibrazione ---------------- */
  function toast(msg, color, ms = 2200) {
    const wrap = $('#toastWrap');
    while (wrap.children.length > 1) wrap.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    if (color) el.style.setProperty('--c', color);
    wrap.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
  }

  function haptic() { if (navigator.vibrate) navigator.vibrate(12); }

  function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = $('#confetti');
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ['#c8f53c', '#ff8a3d', '#8b5cf6', '#38bdf8', '#2dd4bf', '#ffffff'];
    const parts = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    const start = performance.now();
    (function frame(now) {
      const el = now - start;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach((p) => {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - el / 3200);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r)));
        ctx.restore();
      });
      if (el < 3200) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(start);
    if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
  }

  /* ---------------- Navigazione ---------------- */
  function showTab(tab) {
    // il calendario ora sta dentro Progressi
    const toCal = tab === 'calendario';
    if (toCal) tab = 'progressi';
    state.tab = tab;
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== tab; });
    $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.body.classList.toggle('fab-on', tab === 'oggi');
    if (tab === 'oggi') { lastPct = null; renderToday(); }
    if (tab === 'progressi') { renderProgress(); renderCalendar(); }
    if (tab === 'impostazioni') renderSettings();
    if (tab === 'corpo' && window.BODY) window.BODY.render();
    if (tab === 'schede' && window.SCHEDE) window.SCHEDE.render();
    if (tab === 'oggi') renderNextReward();
    window.scrollTo({ top: 0 });
    if (toCal) { const c = $('#calSection'); if (c) setTimeout(() => c.scrollIntoView({ block: 'start' }), 30); }
  }

  function renderAll() {
    dataVer++;
    renderHeader();
    showTab(state.tab);
  }

  function goToDate(date) {
    state.viewDate = date;
    lastPct = null;
    showTab('oggi');
  }

  /* ---------------- Eventi ---------------- */
  function bind() {
    $$('.tab').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.tab === 'oggi' && state.tab === 'oggi' && !isToday(state.viewDate)) state.viewDate = today();
      showTab(b.dataset.tab);
    }));
    $('#backToday').addEventListener('click', () => goToDate(today()));
    $('#view-oggi').addEventListener('click', (e) => {
      const dj = e.target.closest('[data-dayjump]');
      if (dj) { const d = today(); d.setDate(d.getDate() + Number(dj.dataset.dayjump)); goToDate(d); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const ps = e.target.closest('[data-pane]'); if (ps) { setPane(ps.dataset.pane, true); return; }
      const pb = e.target.closest('[data-portions]'); if (pb) return window.MEALS.openMeal(pb.dataset.portions);
      if (e.target.closest('[data-meals]') && window.MEALS) return window.MEALS.onClick(e);
      if (window.DAYC && window.DAYC.onClick(e)) return;
      if (window.ABS && window.ABS.onClick(e)) return;
      const t = e.target.closest('.task'); if (t) return onTaskClick(t);
      const g = e.target.closest('.glass'); if (g) return onGlassClick(g);
      const wp = e.target.closest('[data-wpage]'); if (wp) { waterPage = Number(wp.dataset.wpage); waterPageKey = D.dateKey(state.viewDate); return renderWater(getDay(waterPageKey)); }
      const md = e.target.closest('[data-mood]'); if (md) return onMood(md);
      if (e.target.closest('[data-ax]') && window.ACT) return window.ACT.onClick(e);
      const sh = e.target.closest('[data-share]'); if (sh && window.SHARE) return window.SHARE.open(sh.dataset.share);
    });
    $('#runKm').addEventListener('input', onRunInput);
    $('#runMin').addEventListener('input', onRunInput);

    $('#calPrev').addEventListener('click', () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() - 1, 1); renderCalendar(); });
    $('#calNext').addEventListener('click', () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + 1, 1); renderCalendar(); });
    $('#calGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-date]'); if (!b) return;
      openDaySheet(b.dataset.date);
    });
    $('#calUpcoming').addEventListener('click', (e) => {
      const b = e.target.closest('[data-date]'); if (!b) return;
      openDaySheet(b.dataset.date);
    });
    $('#calToday').addEventListener('click', () => { state.calMonth = new Date(today().getFullYear(), today().getMonth(), 1); renderCalendar(); openDaySheet(D.dateKey(today())); });
    $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') return closeSheet(); onSheetClick(e); });
    $('#sheet').addEventListener('submit', onSheetSubmit);
    $('#sheet').addEventListener('input', onSheetInput);
    $('#sheet').addEventListener('change', onSheetInput);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    $('#view-progressi').addEventListener('click', (e) => { const b = e.target.closest('[data-reward-act]'); if (b) return onRewardAction(b); if (window.PRIZES) window.PRIZES.onClick(e); });
    $('#ptsPill').addEventListener('click', () => window.SCORE && window.SCORE.open());
    $('#grade').addEventListener('click', () => window.SCORE && window.SCORE.open('voto'));
    $('#stats').addEventListener('click', (e) => {
      const sh = e.target.closest('[data-share]'); if (sh && window.SHARE) return window.SHARE.open(sh.dataset.share);
      if (e.target.closest('[data-run-open]') && window.RUN) return window.RUN.openPanel();
      if (e.target.closest('[data-open-score]') && window.SCORE) window.SCORE.open();
    });
    ['#tipCibo', '#tipMove'].forEach((id) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-tip-more]'); if (b) onTipMore(b.dataset.tipMore); }));
    $('#nextReward').addEventListener('click', (e) => { const g = e.currentTarget.dataset.go; if (g) showTab(g); });
    if (window.BODY) window.BODY.bind();

    $('#weightForm').addEventListener('submit', onWeightSubmit);
    $('#weightList').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-del-weight]'); if (!b) return;
      await DB.del('weights', b.dataset.delWeight);
      state.weights = state.weights.filter((w) => w.date !== b.dataset.delWeight);
      renderWeights();
    });

    $('#nEnabled').addEventListener('change', onNotifToggle);
    [['#nMeals', 'meals'], ['#nWorkout', 'workout'], ['#nKitchen', 'kitchen'], ['#nEvents', 'events']].forEach(([sel, k]) =>
      $(sel).addEventListener('change', (e) => { state.settings.notify[k] = e.target.checked; saveSettings(); }));
    $('#workoutTime').addEventListener('change', (e) => { if (e.target.value) { state.settings.workoutTime = e.target.value; saveSettings(); updateNotifStatus(); } });
    $('#kitchenClose').addEventListener('change', (e) => { if (e.target.value) { state.settings.kitchenClose = e.target.value; saveSettings(); } });
    $('#testNotif').addEventListener('click', async () => {
      if (!('Notification' in window)) return toast('Notifiche non supportate su questo browser.', 'var(--danger)');
      if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return toast('Serve il permesso per le notifiche.', 'var(--danger)');
      showNotification({ id: 'test', title: '🎉 Notifica di prova', body: 'Così ti ricorderò pasti e allenamenti!\n✨ ' + D.mantraFor(new Date()) });
    });
    $('#mealSettings').addEventListener('input', (e) => {
      const row = e.target.closest('[data-meal]'); if (!row) return;
      const m = state.settings.meals[Number(row.dataset.meal)];
      const f = e.target.dataset.f;
      if (f === 'time' && !e.target.value) return;
      m[f] = e.target.value;
      clearTimeout(bind.mt); bind.mt = setTimeout(saveSettings, 300);
    });
    $('#mealSettings').addEventListener('click', (e) => {
      const ib = e.target.closest('[data-meal-ico]');
      if (ib) {
        const MEAL_ICONS = ['☀️', '☕', '🥣', '🍏', '🍌', '🥜', '🥗', '🍽️', '🍲', '🥛', '🥚', '🍞', '🐟', '🌙'];
        const m = state.settings.meals[Number(ib.closest('[data-meal]').dataset.meal)];
        const i = MEAL_ICONS.indexOf(m.icon);
        m.icon = MEAL_ICONS[(i + 1) % MEAL_ICONS.length];
        ib.innerHTML = window.PICS ? window.PICS.meal(m.icon, 34) : esc(m.icon);
        saveSettings();
        return;
      }
      if (e.target.id !== 'resetMeals') return;
      if (!confirm('Ripristinare nomi, orari e dettagli predefiniti dei pasti?')) return;
      state.settings.meals = clone(D.DEFAULT_SETTINGS.meals);
      state.settings.kitchenClose = D.DEFAULT_SETTINGS.kitchenClose;
      saveSettings(); renderSettings();
    });
    $('#stepGoal').addEventListener('change', (e) => { state.settings.stepGoal = Number(e.target.value); saveSettings(); });
    $('#waterGoal').addEventListener('change', (e) => { state.settings.waterGoal = e.target.value ? Number(e.target.value) : null; saveSettings(); renderSettings(); });
    $('#waterSize').addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]'); if (!b) return;
      // l'acqua già bevuta oggi resta la stessa in litri
      const oldSize = waterSize();
      const day = state.days.get(D.dateKey(today()));
      state.settings.waterSize = Number(b.dataset.size);
      if (day && day.water) {
        const goal = currentWaterGoal();
        const n = Math.min(goal, Math.round((day.water * oldSize) / waterSize()));
        day.glasses = Array.from({ length: goal }, (_, i) => i < n); day.waterGoal = goal; day.water = n; saveDay(day);
      }
      saveSettings(); renderSettings();
    });
    $('#soundOn').addEventListener('change', (e) => {
      state.settings.sound = e.target.checked; saveSettings();
      if (e.target.checked) Sound.check('diet');
    });
    $('#palGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pal]'); if (!b) return;
      state.settings.palette = b.dataset.pal; saveSettings(); applyTheme(); renderPalettes();
    });
    $('#themeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-theme]'); if (!b) return;
      state.settings.theme = b.dataset.theme; saveSettings(); applyTheme(); renderSettings();
    });
    mq.addEventListener('change', applyTheme);

    $('#view-impostazioni').addEventListener('click', (e) => { if (window.MEALS) window.MEALS.onClick(e); });
    $('#exportBtn').addEventListener('click', exportData);
    $('#checkUpdate').addEventListener('click', checkForUpdate);
    $('#replayOnb').addEventListener('click', () => { if (window.ONBOARD) window.ONBOARD.start(); });
    $('#importFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) importData(f); e.target.value = ''; });
    $('#resetBtn').addEventListener('click', resetData);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      // dopo la mezzanotte, se stavi guardando "oggi", passa al nuovo giorno
      const nowKey = D.dateKey(today());
      if (nowKey !== state.lastTodayKey && D.dateKey(state.viewDate) === state.lastTodayKey) state.viewDate = today();
      state.lastTodayKey = nowKey;
      renderAll();
      checkRemindersNow();
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
    });
  }

  /* ---------------- Versione e aggiornamenti ---------------- */
  function swVersion() {
    return new Promise((res) => {
      const ctl = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!ctl) return res(null);
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => res(e.data);
      ctl.postMessage({ type: 'version' }, [ch.port2]);
      setTimeout(() => res(null), 1500);
    });
  }
  async function showVersion() {
    const v = await swVersion();
    const el = $('#appVersion'); if (el) el.textContent = v ? v.replace(/^v/, '') : '—';
  }
  async function checkForUpdate() {
    const btn = $('#checkUpdate'); btn.disabled = true; btn.textContent = '🔄 Controllo…';
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) throw new Error('no sw');
      await reg.update();
      const nw = reg.installing || reg.waiting;
      if (nw) {
        toast('Nuova versione trovata! Si aggiorna tra un attimo… ✨', 'var(--accent)', 4000);
        // se il nuovo SW non prende il controllo da solo, ricarica comunque
        setTimeout(() => location.reload(), 6000);
      } else {
        toast('Hai già l\'ultima versione 👍 (' + ((await swVersion()) || '') + ')', 'var(--accent)');
      }
    } catch (e) {
      toast('Non riesco a controllare: sei offline?', 'var(--danger)');
    }
    btn.disabled = false; btn.textContent = '🔄 Cerca aggiornamenti';
  }

  /* ---------------- Benvenuto al primo avvio ---------------- */
  async function maybeOnboard() {
    if (!window.ONBOARD || await DB.getKV('onboarded', null)) return;
    const p = window.BODY && window.BODY.getProfile();
    // chi usa già l'app non rivede il benvenuto
    if (state.days.size || state.weights.length || (p && p.age)) { DB.setKV('onboarded', 'existing'); return; }
    window.ONBOARD.start();
  }

  /* ---------------- Avvio ---------------- */
  async function init() {
    window.APP = {
      settings: () => state.settings,
      saveSettings,
      latestWeight: () => (state.weights.length ? state.weights[state.weights.length - 1].kg : null),
      weights: () => state.weights,
      getDay, saveDay, mealState, showPane: (p) => setPane(p, false),
      setWater: (day, n) => { const gl = glassesOf(day).map((_, i) => i < n); day.glasses = gl; day.waterGoal = gl.length; day.water = gl.filter(Boolean).length; saveDay(day); },
      waterGoalFor: (day) => waterGoalFor(day),
      sound: (k, a) => { try { Sound[k](a); } catch (_) {} },
      confetti: () => confetti(),
      renderAll: () => renderAll(),
      viewKey: () => D.dateKey(state.viewDate),
      isTodayView: () => isToday(state.viewDate),
      enableNotifications,
      playCheck: (cat) => { haptic(); Sound.check(cat || 'diet'); },
      peekDay: (key) => state.days.get(key) || null,
      allDays: () => Array.from(state.days.values()),
      stats: (key) => memoize('st' + key, () => statsFor(D.parseKey(key))),
      streakAt,
      streak: () => memoize('streaks', computeStreaks),
      memo: memoize,
      celebrate: (msg, big) => {
        haptic(); renderAll();
        if (big) { confetti(); Sound.reward(); } else Sound.check('forza');
        toast(msg, 'var(--accent)', 3000);
        checkRewardUnlocks();
      },
      addWeight: async (date, kg) => {
        const entry = { date, kg: Math.round(kg * 10) / 10 };
        await DB.put('weights', entry);
        state.weights = state.weights.filter((w) => w.date !== date).concat(entry).sort((a, b) => a.date.localeCompare(b.date));
      },
      afterOnboarding: () => {
        state.viewDate = today(); state.tab = 'oggi'; renderAll();
        setTimeout(() => { confetti(); Sound.reward(); toast('Benvenuto! Il primo passo è fatto 💪', 'var(--accent)', 3000); }, 350);
      },
      eatenOn: (key) => (state.days.has(key) && window.MEALS ? window.MEALS.eatenTotals(state.days.get(key)) : null),
      openSheet, closeSheet, toast, showTab,
      rewardList: () => state.rewards,
      addReward: (r) => { state.rewards.push(r); saveRewards(); checkRewardUnlocks(); if (state.tab === 'progressi') renderProgress(); },
      metricsNow: () => metrics(),
      refreshProgress: () => { if (state.tab === 'progressi') { const y = window.scrollY; renderProgress(); window.scrollTo(0, y); } },
      refreshToday: () => { if (state.tab === 'oggi') { const y = window.scrollY; renderToday(); window.scrollTo(0, y); } },
    };
    await load();
    applyTheme();
    state.calMonth = new Date(today().getFullYear(), today().getMonth(), 1);
    state.lastTodayKey = D.dateKey(today());
    bind();
    renderAll();
    checkRewardUnlocks();
    maybeOnboard();

    if ('serviceWorker' in navigator) {
      try {
        // quando arriva una nuova versione, ricarica una volta sola per mostrarla
        const hadController = !!navigator.serviceWorker.controller;
        let reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadController || reloaded) return;
          reloaded = true;
          location.reload();
        });
        await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
        showVersion();
        if (state.settings.notify.enabled) registerPeriodicSync();
      } catch (e) { console.warn('SW non registrato', e); }
    }
    checkRemindersNow();
    setInterval(checkRemindersNow, 30 * 1000);
  }

  init();
})();
