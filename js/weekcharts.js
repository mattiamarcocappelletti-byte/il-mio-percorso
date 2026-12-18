/* La tua settimana (v2.30): due grafici in Progressi, al posto della mappa del recupero.
   1. Macronutrienti: per ogni giorno proteine, carboidrati e grassi in % del tuo obiettivo.
   2. Calorie: kcal mangiate per giorno, con la tacca dell'obiettivo; tocca un giorno per i dettagli.
   Usa solo dati veri: i giorni senza niente segnato restano vuoti. */
(function () {
  'use strict';
  const A = () => window.APP;
  const D = () => window.APP_DATA;
  const fmt = (n) => Math.round(n || 0).toLocaleString('it-IT');
  const NAMES = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  const MAC = [['p', 'Proteine', 'var(--forza)', 4], ['c', 'Carboidrati', 'var(--diet)', 4], ['f', 'Grassi', 'var(--water)', 9]];
  let offset = 0;      // 0 = questa settimana, -1 = la scorsa…
  let sel = null;      // giorno selezionato nel grafico calorie (indice 0-6)

  const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  function weekDays() {
    const t = midnight(new Date());
    const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7) + offset * 7);
    return NAMES.map((n, i) => {
      const d = new Date(mon); d.setDate(mon.getDate() + i);
      const key = D().dateKey(d);
      const future = d > t, isToday = +d === +t;
      const day = A().getDay(key);
      const e = window.MEALS ? window.MEALS.eatenTotals(day) : { kcal: 0, p: 0, c: 0, f: 0 };
      const T = (window.BODY && (window.BODY.dayTargets(day) || window.BODY.targets())) || null;
      const st = D().dayStats(day, A().settings(), d);
      const mv = window.ACT ? window.ACT.burned(day) : {};
      const burn = T && T.tdee ? Math.round(T.model === 'passi' ? T.tdee : T.tdee + (mv.bonus || 0)) : 0;
      return { i, n, d, key, future, isToday, e, T, has: e.kcal > 0, steps: day.steps || 0, st, bal: burn && e.kcal > 0 ? burn - Math.round(e.kcal) : null };
    });
  }

  function macroChart(W) {
    const withData = W.filter((w) => w.has && w.T);
    const MAX = 150; // scala fino al 150% dell'obiettivo; oltre, la barra si ferma e ha la punta
    // legenda: media della settimana in % dell'obiettivo (la stessa misura delle barre)
    const avg = (k) => withData.length ? Math.round(withData.reduce((s, w) => s + (w.T[k] ? w.e[k] / w.T[k] : 0), 0) / withData.length * 100) : null;
    const legend = MAC.map(([k, name, col]) => { const a = avg(k); return '<span><i style="background:' + col + '"></i>' + name + (a != null ? ' <b>' + a + '%</b>' : '') + '</span>'; }).join('') +
      '<span class="wk-lg-goal"><i></i>obiettivo</span>';
    const cols = W.map((w) => {
      const on = w.i === sel;
      const bars = MAC.map(([k, name, col]) => {
        const goal = w.T ? w.T[k] : 0;
        const raw = w.has && goal ? (w.e[k] / goal) * 100 : 0;
        const cap = raw > MAX;
        return '<i class="wk-mb' + (w.has ? '' : ' empty') + (cap ? ' cap' : '') + '" style="--c:' + col + ';height:' + (w.has ? Math.max(3, Math.min(raw, MAX) / MAX * 100).toFixed(1) : 30) + '%"></i>';
      }).join('');
      return '<button type="button" class="wk-col wk-mc' + (on ? ' on' : '') + (w.isToday ? ' today' : '') + '" data-wk-day="' + w.i + '"' + (w.future ? ' disabled' : '') + ' aria-pressed="' + on + '" aria-label="' + w.n + '"><div class="wk-bars wk-mbars">' + bars + '</div><small>' + w.n + '</small></button>';
    }).join('');
    const s = W[sel];
    const detail = s && s.has && s.T ? '<div class="wk-detail"><b>' + s.n + ' ' + s.d.getDate() + '</b>' + MAC.map(([k, name, col]) => {
      const g = s.T[k] || 0, v = s.e[k] || 0, pc = g ? Math.round(v / g * 100) : 0;
      const st = pc > 115 ? 'hi' : pc >= 85 ? 'ok' : 'lo';
      return '<span class="wk-d-' + st + '"><i style="background:' + col + '"></i>' + name + '<em>' + fmt(v) + ' / ' + fmt(g) + ' g</em><strong>' + pc + '%</strong></span>';
    }).join('') + '</div>' : '<div class="wk-detail wk-detail-empty">' + (s && !s.future ? 'Niente segnato ' + (s.isToday ? 'oggi' : 'questo giorno') : 'Tocca un giorno per vedere i grammi') + '</div>';
    return '<div class="wk-chart"><div class="wk-head"><b>Macronutrienti</b><small>quanto del tuo obiettivo hai raggiunto ogni giorno · accanto ai nomi la media della settimana</small></div>' +
      '<div class="wk-legend">' + legend + '</div>' +
      '<div class="wk-plot wk-mplot">' +
        '<span class="wk-line" style="bottom:calc(22px + (100% - 22px) * ' + (50 / MAX).toFixed(4) + ')"><em>50%</em></span>' +
        '<span class="wk-line wk-goal" style="bottom:calc(22px + (100% - 22px) * ' + (100 / MAX).toFixed(4) + ')"><em>100%</em></span>' +
        cols + '</div>' + detail + '</div>';
  }

  function kcalChart(W) {
    const past = W.filter((w) => w.has && !w.isToday && w.T);
    const diff = past.reduce((s, w) => s + (w.e.kcal - w.T.kcal), 0);
    const sub = !past.length ? 'Qui vedi le calorie di ogni giorno rispetto al tuo budget'
      : Math.abs(diff) < 50 ? 'Nei giorni passati sei in pari con il budget'
      : fmt(Math.abs(diff)) + ' kcal ' + (diff > 0 ? 'sopra' : 'sotto') + ' il budget nei giorni passati';
    const max = Math.max(1, ...W.map((w) => Math.max(w.e.kcal, w.T ? w.T.kcal : 0))) * 1.3;
    const cols = W.map((w) => {
      const h = w.has ? Math.max(4, (w.e.kcal / max) * 100) : 0;
      const goal = w.T ? (w.T.kcal / max) * 100 : 0;
      const on = w.i === sel;
      const over = w.has && w.T && w.e.kcal > w.T.kcal;
      const tip = on && w.has ? '<span class="wk-tip" style="bottom:calc(' + Math.max(h, goal).toFixed(1) + '% + 8px)">' + (w.T ? (over ? fmt(w.e.kcal - w.T.kcal) + ' in più' : fmt(w.T.kcal - w.e.kcal) + ' in meno') + '<b>' : '<b>') + fmt(w.e.kcal) + ' kcal</b></span>' : '';
      return '<button type="button" class="wk-col wk-kc' + (on ? ' on' : '') + (over ? ' over' : '') + (w.isToday ? ' today' : '') + '" data-wk-day="' + w.i + '"' + (w.future ? ' disabled' : '') + ' aria-pressed="' + on + '" aria-label="' + w.n + ': ' + (w.has ? fmt(w.e.kcal) + ' kcal' : 'niente segnato') + '">' +
        '<div class="wk-bars">' + (w.T && !w.future ? '<span class="wk-tick" style="bottom:' + goal.toFixed(1) + '%"></span>' : '') +
        '<i class="wk-kb' + (w.has ? '' : ' empty') + '" style="height:' + (w.has ? h.toFixed(1) : 100) + '%"></i>' + tip + '</div><small>' + w.n + '</small></button>';
    }).join('');
    return '<div class="wk-chart"><div class="wk-head"><b>Calorie</b><small>' + sub + '</small></div>' +
      '<div class="wk-plot wk-kplot">' + cols + '</div><p class="wk-note"><span class="wk-tick-l"></span> il tuo budget del giorno · tocca un giorno per i dettagli</p></div>';
  }

  // Medie della settimana: contano i giorni già finiti con dati (oggi solo se è l'unico)
  function averages(W) {
    const pick = (f) => { const done = W.filter((w) => !w.future && !w.isToday && f(w)); return done.length ? done : W.filter((w) => w.isToday && f(w)); };
    const mean = (l, g) => l.length ? l.reduce((a, w) => a + g(w), 0) / l.length : null;
    const goal = window.ACT && window.ACT.stepGoal ? window.ACT.stepGoal() : 0;
    const sd = pick((w) => w.steps > 0), kd = pick((w) => w.has), bd = pick((w) => w.bal != null);
    const ms = mean(sd, (w) => w.steps), mk = mean(kd, (w) => w.e.kcal), mt = mean(kd.filter((w) => w.T), (w) => w.T.kcal), mb = mean(bd, (w) => w.bal);
    const hit = sd.filter((w) => goal && w.steps >= goal).length;
    const wk = W.filter((w) => !w.future && w.st && w.st.type !== 'riposo');
    const wDone = wk.filter((w) => w.st.workoutDone).length;
    const days = (l) => l.length + (l.length === 1 ? ' giorno' : ' giorni');
    const tile = (col, label, val, unit, sub) => '<div class="wk-av" style="--t:' + col + '"><small>' + label + '</small><b>' + val + (unit ? ' <em>' + unit + '</em>' : '') + '</b><span>' + sub + '</span></div>';
    return '<div class="wk-chart wk-avg"><div class="wk-head"><b>Medie della settimana</b><small>al giorno, sui giorni con dati segnati</small></div><div class="wk-avgrid">' +
      tile('#22c55e', 'Passi', ms != null ? fmt(ms) : '—', ms != null && goal ? '/ ' + fmt(goal) : '', ms != null ? 'obiettivo centrato ' + hit + ' su ' + days(sd) : 'nessun passo segnato') +
      tile('var(--diet)', 'Calorie', mk != null ? fmt(mk) : '—', mk != null ? 'kcal' : '', mk != null ? (mt ? 'budget medio ' + fmt(mt) + ' · ' : '') + days(kd) : 'niente segnato') +
      tile(mb == null ? 'var(--muted)' : mb >= 0 ? '#22c55e' : 'var(--danger)', 'Bilancio', mb != null ? (mb >= 0 ? '−' : '+') + fmt(Math.abs(mb)) : '—', mb != null ? 'kcal' : '', mb != null ? (mb >= 0 ? 'deficit' : 'surplus') + ' medio · ≈ ' + (Math.abs(mb) * 7 / 7700).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' kg a settimana' : 'serve il profilo e il cibo') +
      tile('var(--forza)', 'Allenamenti', wDone, '/ ' + wk.length, wk.length ? 'giorni di allenamento fatti' : 'nessuno in programma') +
      '</div></div>';
  }

  function stepsChart(W) {
    const goal = window.ACT && window.ACT.stepGoal ? window.ACT.stepGoal() : 0;
    const max = Math.max(1, goal, ...W.map((w) => w.steps)) * 1.15;
    const g = goal ? (goal / max) * 100 : 0;
    const cols = W.map((w) => {
      const h = w.steps ? Math.max(4, (w.steps / max) * 100) : 0;
      const on = w.i === sel;
      const tip = on && w.steps ? '<span class="wk-tip" style="bottom:calc(' + Math.max(h, g).toFixed(1) + '% + 8px)"><b>' + fmt(w.steps) + '</b></span>' : '';
      return '<button type="button" class="wk-col wk-sc' + (on ? ' on' : '') + (goal && w.steps >= goal ? ' hit' : '') + (w.isToday ? ' today' : '') + '" data-wk-day="' + w.i + '"' + (w.future ? ' disabled' : '') + ' aria-pressed="' + on + '" aria-label="' + w.n + ': ' + fmt(w.steps) + ' passi">' +
        '<div class="wk-bars">' + (goal && !w.future ? '<span class="wk-tick" style="bottom:' + g.toFixed(1) + '%"></span>' : '') +
        '<i class="wk-kb wk-sb' + (w.steps ? '' : ' empty') + '" style="height:' + (w.steps ? h.toFixed(1) : 100) + '%"></i>' + tip + '</div><small>' + w.n + '</small></button>';
    }).join('');
    const tot = W.reduce((a, w) => a + w.steps, 0);
    return '<div class="wk-chart wk-steps"><div class="wk-head"><b>Passi</b><small>' + (tot ? fmt(tot) + ' passi in tutto questa settimana' : 'Segna i passi dal riquadro Passi in Oggi') + '</small></div>' +
      '<div class="wk-plot wk-kplot">' + cols + '</div><p class="wk-note"><span class="wk-tick-l"></span> obiettivo ' + fmt(goal) + ' passi · in verde i giorni centrati</p></div>';
  }

  function render() {
    const el = document.getElementById('weekCharts'); if (!el || !A() || !D()) return;
    const W = weekDays();
    if (sel == null || !W[sel] || W[sel].future) sel = (W.find((w) => w.isToday) || W.filter((w) => w.has).pop() || W[0]).i;
    const a = W[0].d, b = W[6].d;
    const f = (d) => d.getDate() + ' ' + d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
    el.innerHTML = '<div class="wk-nav"><button type="button" class="icon-btn" data-wk-nav="-1" aria-label="Settimana prima">‹</button><b>' + (offset === 0 ? 'Questa settimana' : offset === -1 ? 'Settimana scorsa' : f(a) + ' – ' + f(b)) + '</b><button type="button" class="icon-btn" data-wk-nav="1" aria-label="Settimana dopo"' + (offset >= 0 ? ' disabled' : '') + '>›</button></div>' +
      averages(W) + macroChart(W) + kcalChart(W) + stepsChart(W);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('#weekCharts [data-wk-nav], #weekCharts [data-wk-day]'); if (!t) return;
    if (t.dataset.wkNav) { offset = Math.min(0, offset + Number(t.dataset.wkNav)); sel = null; }
    else sel = Number(t.dataset.wkDay);
    render();
  });

  window.WEEKCHARTS = { render };
})();
