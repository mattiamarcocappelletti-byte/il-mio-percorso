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
      return { i, n, d, key, future, isToday, e, T, has: e.kcal > 0 };
    });
  }

  function macroChart(W) {
    const withData = W.filter((w) => w.has);
    // media della settimana: % delle kcal da ciascun macro
    let kp = 0, kc = 0, kf = 0;
    withData.forEach((w) => { kp += w.e.p * 4; kc += w.e.c * 4; kf += w.e.f * 9; });
    const tot = kp + kc + kf;
    const avg = tot ? MAC.map(([k, name, col], j) => '<span><i style="background:' + col + '"></i>' + name + ' ' + Math.round(([kp, kc, kf][j] / tot) * 100) + '%</span>').join('') : '<span class="muted">Segna cosa mangi per vedere i tuoi macro</span>';
    const MAX = 140; // scala fino al 140% dell'obiettivo
    const cols = W.map((w) => {
      const bars = MAC.map(([k, name, col]) => {
        const goal = w.T ? w.T[k] : 0;
        const pct = w.has && goal ? Math.min(MAX, (w.e[k] / goal) * 100) : 0;
        return '<i class="wk-mb' + (w.has ? '' : ' empty') + '" style="--c:' + col + ';height:' + (w.has ? Math.max(4, (pct / MAX) * 100).toFixed(1) : 100) + '%" title="' + name + ' ' + fmt(w.e[k]) + ' g"></i>';
      }).join('');
      return '<div class="wk-col' + (w.isToday ? ' today' : '') + '"><div class="wk-bars wk-mbars">' + bars + '</div><small>' + w.n + '</small></div>';
    }).join('');
    return '<div class="wk-chart"><div class="wk-head"><b>Macronutrienti</b><small>in % del tuo obiettivo · la linea è il 100%</small></div>' +
      '<div class="wk-legend">' + avg + '</div>' +
      '<div class="wk-plot"><span class="wk-goal" style="bottom:' + (100 / MAX * 100).toFixed(1) + '%"></span>' + cols + '</div></div>';
  }

  function kcalChart(W) {
    const past = W.filter((w) => w.has && !w.isToday && w.T);
    const diff = past.reduce((s, w) => s + (w.e.kcal - w.T.kcal), 0);
    const sub = !past.length ? 'Qui vedi le calorie di ogni giorno rispetto al tuo budget'
      : Math.abs(diff) < 50 ? 'Nei giorni passati sei in pari con il budget'
      : fmt(Math.abs(diff)) + ' kcal ' + (diff > 0 ? 'sopra' : 'sotto') + ' il budget nei giorni passati';
    const max = Math.max(1, ...W.map((w) => Math.max(w.e.kcal, w.T ? w.T.kcal : 0))) * 1.3;
    if (sel == null || !W[sel] || W[sel].future) sel = (W.find((w) => w.isToday) || W.filter((w) => w.has).pop() || W[0]).i;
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

  function render() {
    const el = document.getElementById('weekCharts'); if (!el || !A() || !D()) return;
    const W = weekDays();
    const a = W[0].d, b = W[6].d;
    const f = (d) => d.getDate() + ' ' + d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
    el.innerHTML = '<div class="wk-nav"><button type="button" class="icon-btn" data-wk-nav="-1" aria-label="Settimana prima">‹</button><b>' + (offset === 0 ? 'Questa settimana' : offset === -1 ? 'Settimana scorsa' : f(a) + ' – ' + f(b)) + '</b><button type="button" class="icon-btn" data-wk-nav="1" aria-label="Settimana dopo"' + (offset >= 0 ? ' disabled' : '') + '>›</button></div>' +
      macroChart(W) + kcalChart(W);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('#weekCharts [data-wk-nav], #weekCharts [data-wk-day]'); if (!t) return;
    if (t.dataset.wkNav) { offset = Math.min(0, offset + Number(t.dataset.wkNav)); sel = null; }
    else sel = Number(t.dataset.wkDay);
    render();
  });

  window.WEEKCHARTS = { render };
})();
