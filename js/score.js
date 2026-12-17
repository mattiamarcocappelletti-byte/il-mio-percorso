/* Punti per tutto, livelli e voto della giornata calcolato sull'andamento reale. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Come si guadagnano i punti
  const P = {
    meal: 10, rule: 10, glass: 2, waterGoal: 10, exercise: 5, workout: 30,
    actMin: 1, actMax: 60, steps1k: 1, stepGoal: 10, record: 25,
    kcalOk: 20, mood: 5, valid: 20, perfect: 30, abs: 15, badge: 50, skip: 5, close: 10,
  };
  const INT = [0.8, 1, 1.3];

  const LEVELS = [
    { at: 0, name: 'Principiante', icon: '🌱' },
    { at: 300, name: 'In cammino', icon: '🚶' },
    { at: 800, name: 'Costante', icon: '🏃' },
    { at: 1500, name: 'Determinato', icon: '💪' },
    { at: 2500, name: 'Inarrestabile', icon: '🔥' },
    { at: 4000, name: 'Atleta', icon: '⚡' },
    { at: 6000, name: 'Campione', icon: '🏆' },
    { at: 9000, name: 'Leggenda', icon: '👑' },
  ];
  function level(points) {
    let i = 0;
    while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].at) i++;
    // oltre Leggenda: un livello ogni 4.000 punti
    let n = i + 1, from = LEVELS[i].at, to = LEVELS[i + 1] ? LEVELS[i + 1].at : from + 4000, name = LEVELS[i].name, icon = LEVELS[i].icon;
    if (i === LEVELS.length - 1) {
      const extra = Math.floor((points - from) / 4000);
      n += extra; from += extra * 4000; to = from + 4000;
      if (extra) name += ' ' + ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.min(extra - 1, 8)];
    }
    return { n, name, icon, from, to, points, pct: Math.min(1, (points - from) / (to - from)) };
  }

  /* ---------------- Calorie: quanto sei vicino all'obiettivo ---------------- */
  function kcalStatus(key, day) {
    const T = window.BODY && window.BODY.targets();
    if (!T || !window.MEALS) return null;
    const e = window.MEALS.eatenTotals(day);
    if (!e.kcal) return null;
    const DT = window.BODY.dayTargets ? window.BODY.dayTargets(day) : null;
    const bonus = window.ACT ? window.ACT.burned(day).bonus : 0;
    const target = DT ? DT.kcal : T.kcal + bonus;
    const r = e.kcal / target;
    const isToday = key === D.dateKey(new Date());
    const closed = !isToday || new Date().getHours() >= 21;
    return { r, eaten: e.kcal, target, ok: r >= 0.88 && r <= 1.07, over: r > 1.07, under: r < 0.88, closed };
  }

  /* ---------------- Punti di un giorno ---------------- */
  function dayPoints(key) { return A().memo('pts' + key, () => dayPointsRaw(key)); }
  function dayPointsRaw(key) {
    const day = A().peekDay(key);
    const items = [];
    if (!day) return { total: 0, items };
    const s = A().stats(key);
    const add = (label, pts) => { if (pts > 0) items.push([label, Math.round(pts)]); };
    add('Pasti spuntati (' + s.mealsDone + ')', s.mealsDone * P.meal);
    if (s.mealsSkipped) add('Pasti saltati per scelta (' + s.mealsSkipped + ')', s.mealsSkipped * P.skip);
    add('Regole rispettate (' + s.rulesDone + ')', s.rulesDone * P.rule);
    add('Acqua (' + s.water + ' bicchieri)', s.water * P.glass);
    if (s.water >= s.waterGoal) add('Obiettivo acqua 💧', P.waterGoal);
    if (s.type !== 'riposo') {
      if (s.workoutDone) add(s.replaced ? 'Allenamento (sostituito) 💪' : 'Allenamento completo 💪', P.workout + s.exTotal * P.exercise);
      else add('Esercizi (' + s.exDone + ')', s.exDone * P.exercise);
    } else if (s.exDone) add('Riposo attivo', s.exDone * P.exercise + (s.workoutDone ? 10 : 0));
    (day.acts || []).forEach((a) => {
      if (a.id === day.workoutReplaced) return;
      add((a.name || (window.ACT && window.ACT.TYPES[a.type] ? window.ACT.TYPES[a.type].name : 'Attività')) + ' ' + a.min + '\'', Math.min(P.actMax, a.min * P.actMin * INT[a.lvl != null ? a.lvl : 1]));
    });
    const recs = (day.acts || []).reduce((t, a) => t + (a.prs || 0), 0);
    if (recs) add('Record personali 🏆 (' + recs + ')', recs * P.record);
    if (day.steps) {
      add('Passi (' + fmt(day.steps) + ')', Math.floor(day.steps / 1000) * P.steps1k);
      if (window.ACT && day.steps >= window.ACT.stepGoal()) add('Obiettivo passi 🎯', P.stepGoal);
    }
    const k = kcalStatus(key, day);
    if (k && k.ok && k.closed) add('Calorie nel range 🎯', P.kcalOk);
    if (day.mood) add('Voto alla giornata', P.mood);
    if (day.closed) add('Giornata chiusa 🌙', P.close);
    if (day.abs && day.abs.ok) add('Addominali d\'acciaio 🛡️', P.abs);
    if (window.ABS) window.ABS.badgesOn(key).forEach((b) => add('Emblema ' + b.icon + ' ' + b.name, P.badge));
    if (s.pct >= 100) add('Giornata perfetta ✨', P.valid + P.perfect);
    else if (s.pct >= 80) add('Giornata valida ✅', P.valid);
    let total = items.reduce((t, x) => t + x[1], 0);
    // serie: +10% dopo 7 giorni, +20% dopo 30
    const streak = A().streakAt ? A().streakAt(key) : 0;
    if (total && streak >= 7) {
      const b = Math.round(total * (streak >= 30 ? 0.2 : 0.1));
      items.push(['Bonus serie 🔥 ' + streak + ' giorni', b]); total += b;
    }
    return { total, items };
  }

  function allKeys() { return (A().allDays() || []).map((d) => d.date).filter((k) => k <= D.dateKey(new Date())); }
  function totalPoints() { return A().memo('total', () => allKeys().reduce((t, k) => t + dayPoints(k).total, 0)); }
  function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function weekPoints(offset) {
    const start = weekStart(new Date()); start.setDate(start.getDate() - 7 * (offset || 0));
    let t = 0;
    for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(d.getDate() + i); t += dayPoints(D.dateKey(d)).total; }
    return t;
  }
  function bestWeek() {
    const weeks = {};
    allKeys().forEach((k) => { const w = D.dateKey(weekStart(D.parseKey(k))); weeks[w] = (weeks[w] || 0) + dayPoints(k).total; });
    return Math.max(0, ...Object.values(weeks));
  }

  /* ---------------- Voto della giornata (andamento reale) ---------------- */
  function dayGrade(key) { return A().memo('gr' + key + (key === D.dateKey(new Date()) ? new Date().getHours() : ''), () => dayGradeRaw(key)); }
  function dayGradeRaw(key) {
    const day = A().peekDay(key);
    const s = A().stats(key);
    if (!s.touched) return null;
    if (s.cheat && s.pct < 80) return Object.assign(D.gradeFromScore(7), { parts: [['🍕 Sgarro day', 'serie salva']], cheat: true });
    const parts = [];
    // 1) spunte: la base del voto
    let v = s.pct / 10;
    parts.push(['Spunte ' + s.pct + '%', fmtV(v)]);
    // 2) calorie: premia chi resta nel range, penalizza chi esagera
    const k = day && kcalStatus(key, day);
    if (k) {
      if (k.over) { const pen = Math.min(2, (k.r - 1.07) * 10); v -= pen; parts.push(['Calorie oltre l\'obiettivo (' + Math.round(k.r * 100) + '%)', '−' + fmtV(pen)]); }
      else if (k.ok && k.closed) { v += 0.5; parts.push(['Calorie nel range 🎯', '+½']); }
      else if (k.under && k.closed && k.r < 0.7) { v -= 0.5; parts.push(['Hai mangiato troppo poco (' + Math.round(k.r * 100) + '%)', '−½']); }
      else parts.push(['Calorie ' + Math.round(k.r * 100) + '% (in corso)', '·']);
    } else parts.push(['Calorie non registrate', '·']);
    // 3) movimento extra: passi e attività
    let mv = 0;
    if (window.ACT && day && day.steps >= window.ACT.stepGoal()) { mv += 0.5; parts.push(['Obiettivo passi 🎯', '+½']); }
    if (day && (day.acts || []).some((a) => a.id !== day.workoutReplaced)) { mv += 0.5; parts.push(['Attività extra 🏃', '+½']); }
    if (day && (day.acts || []).some((a) => a.prs)) { mv += 0.5; parts.push(['Record personale 🏆', '+½']); }
    v += mv;
    if (s.water >= s.waterGoal && s.pct < 100) { v += 0.25; parts.push(['Acqua completa 💧', '+¼']); }
    v = Math.max(3, Math.min(10, v));
    const g = D.gradeFromScore(v);
    const isToday = key === D.dateKey(new Date());
    return Object.assign(g, { parts, live: isToday && new Date().getHours() < 21 });
  }
  function fmtV(v) { const r = Math.round(v * 2) / 2; return Math.floor(r) + (r % 1 ? '½' : ''); }

  /* ---------------- Foglio punti e livello ---------------- */
  function open(focus) {
    const key = A().viewKey();
    const tot = totalPoints();
    const L = level(tot);
    const dp = dayPoints(key);
    const g = dayGrade(key);
    const wk = weekPoints(0), best = bestWeek();
    const next = LEVELS.find((x) => x.at > tot);
    A().openSheet(
      '<div class="sheet-head"><div><h3>' + L.icon + ' Livello ' + L.n + ' · ' + esc(L.name) + '</h3><p class="muted">' + fmt(tot) + ' punti in totale</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="lvl-bar"><i style="width:' + (L.pct * 100).toFixed(1) + '%"></i></div>' +
      '<p class="hint small">' + (next ? 'Mancano <b>' + fmt(L.to - tot) + '</b> punti per ' + next.icon + ' ' + esc(next.name) : 'Mancano <b>' + fmt(L.to - tot) + '</b> punti al prossimo livello') + '</p>' +
      '<div class="act-tots"><div class="act-tot"><span class="eyebrow">Questa settimana</span><b>' + fmt(wk) + '</b><small>punti</small></div><div class="act-tot"><span class="eyebrow">Settimana record</span><b>' + fmt(Math.max(best, wk)) + '</b><small>punti' + (wk >= best && wk > 0 ? ' 🏆' : '') + '</small></div></div>' +
      (g ? '<h4 id="votoBox">📝 Voto ' + (g.live ? 'provvisorio ' : '') + 'di ' + (key === D.dateKey(new Date()) ? 'oggi' : 'questo giorno') + ': ' + g.txt + ' · ' + esc(g.label) + '</h4><ul class="pts-list">' + g.parts.map((p) => '<li><span>' + esc(p[0]) + '</span><b>' + esc(p[1]) + '</b></li>').join('') + '</ul>' +
        (g.live ? '<p class="hint small">Il voto si aggiorna mentre spunti, mangi e ti muovi. Le calorie contano dopo le 21, quando la giornata è quasi finita.</p>' : '') : '') +
      '<h4>⭐ Punti ' + (key === D.dateKey(new Date()) ? 'di oggi' : 'del giorno') + ': ' + fmt(dp.total) + '</h4>' +
      (dp.items.length ? '<ul class="pts-list">' + dp.items.map((x) => '<li><span>' + esc(x[0]) + '</span><b>+' + fmt(x[1]) + '</b></li>').join('') + '</ul>' : '<p class="hint">Spunta qualcosa per iniziare a fare punti!</p>') +
      '<details class="pts-how"><summary>Come si guadagnano i punti</summary><ul class="pts-list">' + [
        ['Pasto o regola spuntati', P.meal], ['Pasto saltato per scelta', P.skip], ['Giornata chiusa la sera', P.close], ['Bicchiere d\'acqua', P.glass], ['Obiettivo acqua', P.waterGoal], ['Esercizio', P.exercise], ['Allenamento completo', P.workout + ' + 5 a esercizio'],
        ['Attività extra', '1 al minuto (max 60)'], ['Ogni 1.000 passi', P.steps1k], ['Obiettivo passi', P.stepGoal], ['Record personale', P.record],
        ['Calorie nel range', P.kcalOk], ['Voto alla giornata', P.mood], ['Circuito addominali', P.abs], ['Emblema addominali', P.badge], ['Giornata valida', P.valid], ['Giornata perfetta', P.valid + P.perfect], ['Serie di 7 / 30 giorni', '+10% / +20%'],
      ].map((x) => '<li><span>' + x[0] + '</span><b>' + x[1] + '</b></li>').join('') + '</ul></details>');
    if (focus === 'voto') setTimeout(() => { const v = $('#votoBox'); if (v) v.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 250);
  }

  window.SCORE = { kcalStatus, P, LEVELS, level, dayPoints, dayGrade, totalPoints, weekPoints, bestWeek, open };
})();
