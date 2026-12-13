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
  }

  function mergeSettings(saved) {
    const def = clone(D.DEFAULT_SETTINGS);
    if (!saved) return def;
    return Object.assign(def, saved, { notify: Object.assign(def.notify, saved.notify || {}) });
  }

  function saveSettings() { return DB.setKV('settings', state.settings); }

  function getDay(key) {
    const d = state.days.get(key) || D.emptyDay(key);
    d.meals = d.meals || {}; d.rules = d.rules || { sweets: false, kitchen: false };
    d.exercises = d.exercises || {}; d.run = d.run || { km: '', min: '' };
    return d;
  }

  function saveDay(day) {
    state.days.set(day.date, day);
    return DB.put('days', day);
  }

  function statsFor(date) { return D.dayStats(state.days.get(D.dateKey(date)), state.settings, date); }

  /* ---------------- Serie ---------------- */
  function computeStreaks() {
    const t = today();
    let current = 0;
    const cursor = new Date(t);
    if (statsFor(cursor).pct < 80) cursor.setDate(cursor.getDate() - 1); // oggi è ancora in corso
    while (statsFor(cursor).pct >= 80) { current++; cursor.setDate(cursor.getDate() - 1); }

    let best = 0, run = 0, perfect = 0, valid = 0;
    const keys = Array.from(state.days.keys()).sort();
    if (keys.length) {
      const d = D.parseKey(keys[0]);
      while (d <= t) {
        const s = statsFor(d);
        if (s.pct >= 80) { run++; valid++; best = Math.max(best, run); } else if (D.dateKey(d) !== D.dateKey(t)) run = 0;
        if (s.pct >= 100) perfect++;
        d.setDate(d.getDate() + 1);
      }
    }
    return { current, best: Math.max(best, current), perfect, valid };
  }

  /* ---------------- Header ---------------- */
  function renderHeader() {
    $('#topbarDate').textContent = fmtLong.format(new Date());
    const s = computeStreaks();
    $('#streakCount').textContent = s.current;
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

    $('#mantra').textContent = '“' + D.mantraFor(date) + '”';

    // Pasti + regole
    const mealsHtml = st.meals.map((m) => taskHtml({
      kind: 'meal', id: m.id, cat: 'diet', done: !!day.meals[m.id],
      title: esc(m.icon + ' ' + m.name), time: esc(m.time), detail: esc(m.detail),
    })).join('');
    const rulesHtml = [
      taskHtml({ kind: 'rule', id: 'sweets', cat: 'diet', done: !!day.rules.sweets, title: '🚫 Zero dolci', detail: 'Nessun dolce oggi: il gusto si rieduca.' }),
      taskHtml({ kind: 'rule', id: 'kitchen', cat: 'diet', done: !!day.rules.kitchen, title: '🔒 Cucina chiusa', time: esc(st.kitchenClose), detail: 'Dopo quest\'ora niente più spuntini.' }),
    ].join('');
    $('#mealList').innerHTML = mealsHtml + rulesHtml;

    // Acqua
    renderWater(day);

    // Allenamento
    const color = TYPE_COLOR[plan.type];
    $('#workoutDot').style.background = color;
    $('#workoutHeading').textContent = 'Allenamento · ' + TYPE_LABEL[plan.type];
    const head = $('#workoutHead');
    head.style.setProperty('--c', color);
    head.innerHTML = '<div><h3>' + esc(plan.title) + '</h3><p>' + esc(plan.subtitle) + '</p></div><span class="badge" id="exBadge"></span>';
    $('#exerciseList').innerHTML = plan.exercises.map((e, i) => taskHtml({
      kind: 'ex', id: String(i), cat: plan.type, done: !!day.exercises[i], title: esc(e.name), sets: esc(e.sets),
    })).join('');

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
    return '<li><button class="task' + (o.done ? ' done' : '') + '" data-kind="' + o.kind + '" data-id="' + esc(o.id) + '" data-cat="' + o.cat + '" aria-pressed="' + o.done + '">' +
      '<span class="check">' + CHECK_SVG + '</span>' +
      '<span class="task-body"><span class="task-title"><span>' + o.title + '</span>' + (o.time ? '<span class="task-time">' + o.time + '</span>' : '') + '</span>' +
      (o.detail ? '<span class="task-detail">' + o.detail + '</span>' : '') + '</span>' +
      (o.sets ? '<span class="task-sets">' + o.sets + '</span>' : '') +
      '</button></li>';
  }

  function renderWater(day) {
    const n = day.water || 0;
    $('#water').innerHTML = Array.from({ length: 8 }, (_, i) =>
      '<button class="glass' + (i < n ? ' full' : '') + '" data-glass="' + i + '" aria-label="Bicchiere ' + (i + 1) + '" aria-pressed="' + (i < n) + '"><span>' + (i + 1) + '</span></button>').join('');
    $('#waterCount').textContent = n + '/8';
  }

  let lastPct = null;
  function updateProgress(celebrate) {
    const s = statsFor(state.viewDate);
    const C = 326.73;
    $('#ringFg').style.strokeDashoffset = String(C - (C * s.pct) / 100);
    $('#ringPct').textContent = s.pct;
    $('.ring-wrap').classList.toggle('full', s.pct >= 100);
    const badge = $('#exBadge');
    if (badge) badge.textContent = s.exDone + '/' + s.exTotal;

    const streak = renderHeader();
    const line = $('#streakLine');
    if (isToday(state.viewDate)) {
      line.innerHTML = s.pct >= 80
        ? 'Giornata valida ✅ · serie di <strong>' + streak.current + '</strong> giorn' + (streak.current === 1 ? 'o' : 'i')
        : 'Ancora <strong>' + Math.max(0, 80 - s.pct) + '%</strong> per una giornata valida · serie: <strong>' + streak.current + '</strong>';
    } else {
      line.innerHTML = s.pct >= 80 ? 'Giornata valida ✅' : 'Giornata sotto l\'80%';
    }

    if (celebrate && lastPct !== null) {
      if (s.pct >= 100 && lastPct < 100) {
        confetti();
        toast('Giornata perfetta! Sei una forza della natura 🎉', 'var(--accent)', 3200);
      } else if (s.pct >= 80 && lastPct < 80) {
        toast('Giornata valida! La serie continua 🔥', 'var(--accent)', 2800);
      }
    }
    lastPct = s.pct;
    return s;
  }

  function onTaskClick(btn) {
    const key = D.dateKey(state.viewDate);
    const day = getDay(key);
    const kind = btn.dataset.kind, id = btn.dataset.id;
    let now;
    const before = statsFor(state.viewDate);
    if (kind === 'meal') now = day.meals[id] = !day.meals[id];
    else if (kind === 'rule') now = day.rules[id] = !day.rules[id];
    else if (kind === 'ex') now = day.exercises[id] = !day.exercises[id];
    saveDay(day);

    btn.classList.toggle('done', now);
    btn.setAttribute('aria-pressed', String(now));
    if (now) {
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
      haptic();
    }
    const after = updateProgress(true);
    const milestone = (after.pct >= 80 && before.pct < 80) || (after.pct >= 100 && before.pct < 100);
    if (now && !milestone) {
      if (kind === 'ex' && after.workoutDone && !before.workoutDone) toast('Allenamento completato! 💪 ' + rand(D.CHEERS), TYPE_COLOR[after.type]);
      else toast(rand(D.CHEERS), kind === 'ex' ? TYPE_COLOR[btn.dataset.cat] : 'var(--diet)');
    }
  }

  function onGlassClick(btn) {
    const key = D.dateKey(state.viewDate);
    const day = getDay(key);
    const i = Number(btn.dataset.glass);
    const prev = day.water || 0;
    day.water = prev === i + 1 ? i : i + 1;
    saveDay(day);
    renderWater(day);
    const before = lastPct;
    const after = updateProgress(true);
    if (day.water > prev) {
      const g = $('[data-glass="' + (day.water - 1) + '"]');
      if (g) g.classList.add('pop');
      haptic();
      const milestone = (after.pct >= 80 && before < 80) || (after.pct >= 100 && before < 100);
      if (!milestone) toast(day.water === 8 ? 'Obiettivo acqua raggiunto! 💧🏆' : rand(D.WATER_CHEERS), 'var(--water)', 1600);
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
      if (p >= 0.5) cls.push('hi');
      const dot = !future && s.workoutDone ? '<span class="wdot" style="background:' + TYPE_COLOR[s.type] + '"></span>' : '';
      html += '<button class="' + cls.join(' ') + '" style="--p:' + p.toFixed(2) + '" data-date="' + key + '"' + (future ? ' disabled' : '') +
        ' aria-label="' + esc(fmtLong.format(date)) + ', ' + (s.touched ? s.pct + '%' : 'nessun dato') + '">' + d + dot + '</button>';
    }
    $('#calGrid').innerHTML = html;
    const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    $('#calNext').disabled = next > t;
  }

  /* ---------------- PROGRESSI ---------------- */
  function renderProgress() {
    const s = computeStreaks();
    let workouts = 0, km = 0, runs = 0, last7 = 0;
    const t = today();
    state.days.forEach((day, key) => {
      const date = D.parseKey(key);
      if (date > t) return;
      const st = D.dayStats(day, state.settings, date);
      if (st.workoutDone && st.type !== 'riposo') workouts++;
      if (st.km > 0) { km += st.km; runs++; }
    });
    for (let i = 0; i < 7; i++) { const d = new Date(t); d.setDate(d.getDate() - i); last7 += statsFor(d).pct; }
    const kmStr = km.toLocaleString('it-IT', { maximumFractionDigits: 1 });
    $('#stats').innerHTML =
      '<div class="card stat feature"><div><div class="stat-value">' + s.current + '</div><div class="stat-label">Serie attuale 🔥</div></div>' +
      '<div><div class="stat-value">' + s.best + '</div><div class="stat-label">Record 🏆</div></div></div>' +
      stat(s.perfect, '', 'Giorni perfetti ✨') +
      stat(s.valid, '', 'Giorni validi (≥80%)') +
      stat(workouts, '', 'Allenamenti totali 💪') +
      stat(kmStr, 'km', 'Km totali · ' + runs + ' cors' + (runs === 1 ? 'a' : 'e') + ' 🏃') +
      stat(Math.round(last7 / 7), '%', 'Media ultimi 7 giorni');
    renderChart14();
    renderWeights();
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
    ['#nMeals', '#nWorkout', '#nKitchen', '#workoutTime'].forEach((s) => { $(s).disabled = !st.notify.enabled; });
    $('#workoutTime').value = st.workoutTime;
    $('#kitchenClose').value = st.kitchenClose;
    updateNotifStatus();
    $('#mealSettings').innerHTML = st.meals.map((m, i) =>
      '<div class="meal-edit" data-meal="' + i + '">' +
      '<input type="text" data-f="icon" value="' + esc(m.icon) + '" aria-label="Icona" maxlength="4">' +
      '<input type="text" data-f="name" value="' + esc(m.name) + '" aria-label="Nome pasto">' +
      '<input type="time" data-f="time" value="' + esc(m.time) + '" aria-label="Orario">' +
      '<textarea data-f="detail" rows="2" aria-label="Dettaglio">' + esc(m.detail) + '</textarea></div>').join('') +
      '<button class="btn btn-small" id="resetMeals">Ripristina pasti predefiniti</button>';
    $$('#themeSeg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === st.theme)));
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

  function exportData() {
    const data = {
      app: 'il-mio-percorso', version: 1, exportedAt: new Date().toISOString(),
      settings: state.settings,
      days: Array.from(state.days.values()),
      weights: state.weights,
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
  }

  /* ---------------- Tema ---------------- */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const t = state.settings.theme;
    const dark = t === 'dark' || (t === 'auto' && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }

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
    state.tab = tab;
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== tab; });
    $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'oggi') { lastPct = null; renderToday(); }
    if (tab === 'calendario') renderCalendar();
    if (tab === 'progressi') renderProgress();
    if (tab === 'impostazioni') renderSettings();
    window.scrollTo({ top: 0 });
  }

  function renderAll() {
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
      const t = e.target.closest('.task'); if (t) return onTaskClick(t);
      const g = e.target.closest('.glass'); if (g) return onGlassClick(g);
    });
    $('#runKm').addEventListener('input', onRunInput);
    $('#runMin').addEventListener('input', onRunInput);

    $('#calPrev').addEventListener('click', () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() - 1, 1); renderCalendar(); });
    $('#calNext').addEventListener('click', () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + 1, 1); renderCalendar(); });
    $('#calGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-date]'); if (!b || b.disabled) return;
      goToDate(D.parseKey(b.dataset.date));
    });

    $('#weightForm').addEventListener('submit', onWeightSubmit);
    $('#weightList').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-del-weight]'); if (!b) return;
      await DB.del('weights', b.dataset.delWeight);
      state.weights = state.weights.filter((w) => w.date !== b.dataset.delWeight);
      renderWeights();
    });

    $('#nEnabled').addEventListener('change', onNotifToggle);
    [['#nMeals', 'meals'], ['#nWorkout', 'workout'], ['#nKitchen', 'kitchen']].forEach(([sel, k]) =>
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
      if (e.target.id !== 'resetMeals') return;
      if (!confirm('Ripristinare nomi, orari e dettagli predefiniti dei pasti?')) return;
      state.settings.meals = clone(D.DEFAULT_SETTINGS.meals);
      state.settings.kitchenClose = D.DEFAULT_SETTINGS.kitchenClose;
      saveSettings(); renderSettings();
    });
    $('#themeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-theme]'); if (!b) return;
      state.settings.theme = b.dataset.theme; saveSettings(); applyTheme(); renderSettings();
    });
    mq.addEventListener('change', applyTheme);

    $('#exportBtn').addEventListener('click', exportData);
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
    });
  }

  /* ---------------- Avvio ---------------- */
  async function init() {
    await load();
    applyTheme();
    state.calMonth = new Date(today().getFullYear(), today().getMonth(), 1);
    state.lastTodayKey = D.dateKey(today());
    bind();
    renderAll();

    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('sw.js');
        if (state.settings.notify.enabled) registerPeriodicSync();
      } catch (e) { console.warn('SW non registrato', e); }
    }
    checkRemindersNow();
    setInterval(checkRemindersNow, 30 * 1000);
  }

  init();
})();
