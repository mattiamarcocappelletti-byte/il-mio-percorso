/* Oggi (v2.31): striscia degli ultimi 7 giorni, "Statistiche" 2×2 (calorie, passi, allenamento,
   bilancio) e macro rimasti. Prende il posto dell'anello con la percentuale e di Ieri/Oggi.
   Solo dati veri del giorno che stai guardando. */
(function () {
  'use strict';
  const A = () => window.APP;
  const D = () => window.APP_DATA;
  const ico = (n, s) => (window.ICO ? window.ICO.svg(n, s || 17) : '');
  const fmt = (n) => Math.round(n || 0).toLocaleString('it-IT').replace(/^(-?\d)(\d{3})$/, '$1.$2');
  const DN = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

  function strip() {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const vk = A().viewKey();
    let h = '';
    for (let i = -6; i <= 0; i++) {
      const d = new Date(t); d.setDate(t.getDate() + i);
      const on = D().dateKey(d) === vk;
      h += '<button type="button" data-dayjump="' + i + '" aria-pressed="' + on + '" aria-label="' + (i === 0 ? 'Oggi' : i === -1 ? 'Ieri' : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' })) + '">' + (i === 0 ? 'Oggi' : DN[d.getDay()]) + '<b>' + d.getDate() + '</b></button>';
    }
    return '<div class="dstrip" role="group" aria-label="Scegli il giorno">' + h + '</div>';
  }

  function tile(o) {
    return '<button type="button" class="st" data-ts="' + o.go + '" style="--t:' + o.color + '"><span class="i">' + ico(o.icon) + '</span><small>' + o.label + '</small>' +
      '<span class="v">' + o.value + (o.unit ? '<em>' + o.unit + '</em>' : '') + '</span><span class="sub">' + o.sub + '</span></button>';
  }

  function render(s) {
    const el = document.getElementById('todayStats'); if (!el || !A() || !D()) return;
    const day = A().getDay(A().viewKey());
    const e = window.MEALS ? window.MEALS.eatenTotals(day) : { kcal: 0, p: 0, c: 0, f: 0 };
    const T = window.BODY ? (window.BODY.dayTargets(day) || window.BODY.targets()) : null;
    const mv = window.ACT ? window.ACT.burned(day) : {};
    const goal = window.ACT && window.ACT.stepGoal ? window.ACT.stepGoal() : 0;
    const steps = day.steps || 0;
    let h = strip() + '<div class="st-grid">';
    // Calorie
    const left = T ? T.kcal - e.kcal : 0;
    h += tile({ go: 'cibo', icon: 'fn-flame', color: 'var(--diet)', label: 'Calorie', value: fmt(e.kcal), unit: T ? '/ ' + fmt(T.kcal) + ' kcal' : 'kcal',
      sub: !T ? 'Completa il profilo in Corpo' : left >= 0 ? 'ne restano ' + fmt(left) : fmt(-left) + ' oltre il budget' });
    // Passi
    h += tile({ go: 'steps', icon: 'fn-walking', color: '#22c55e', label: 'Passi', value: fmt(steps), unit: goal ? '/ ' + fmt(goal) : '',
      sub: mv.stepsNet ? '+' + fmt(mv.stepsNet) + ' kcal da mangiare' : steps ? 'i primi 2.500 sono già nel conto' : 'tocca per segnarli' });
    // Allenamento
    const rest = s.type === 'riposo';
    h += tile({ go: 'move', icon: rest ? 'fn-sleep' : 'fn-dumbbell', color: 'var(--forza)', label: 'Allenamento',
      value: rest ? 'Riposo' : s.workoutDone ? 'Fatto' : (s.exDone || 0), unit: rest || s.workoutDone ? '' : '/ ' + (s.exTotal || 0) + ' esercizi',
      sub: rest ? 'recupera bene' : s.workoutDone ? 'ottimo lavoro' : mv.acts ? '+' + fmt(mv.acts) + ' kcal di attività' : 'tocca per iniziare' });
    // Bilancio
    if (T && T.tdee) {
      const burn = Math.round(T.model === 'passi' ? T.tdee : T.tdee + (mv.bonus || 0));
      const bal = burn - Math.round(e.kcal);
      const goalDef = Math.round(-(T.delta || 0));
      const st = !e.kcal ? 'var(--muted)' : bal < 0 && goalDef > 0 ? 'var(--danger)' : goalDef > 0 && bal >= goalDef * 0.85 && bal <= goalDef * 1.5 ? '#22c55e' : '#f59e0b';
      h += tile({ go: 'kcal', icon: 'fn-target', color: st, label: 'Bilancio', value: e.kcal ? (bal >= 0 ? '−' : '+') + fmt(Math.abs(bal)) : '—', unit: e.kcal ? 'kcal' : '',
        sub: !e.kcal ? 'bruci circa ' + fmt(burn) + ' kcal' : (bal >= 0 ? 'deficit' : 'surplus') + (goalDef > 0 ? ' · obiettivo ' + fmt(goalDef) : '') });
    }
    h += '</div>';
    // Macro rimasti
    if (T) {
      const mac = [['p', 'Proteine', 'var(--forza)'], ['c', 'Carboidrati', 'var(--diet)'], ['f', 'Grassi', 'var(--water)']];
      h += '<button type="button" class="mc" data-ts="kcal">' + mac.map(([k, n, c]) => {
        const g = T[k] || 0, v = e[k] || 0, r = Math.round(g - v);
        return '<span style="--c:' + c + '"><b>' + n + '</b><i><s style="width:' + (g ? Math.min(100, (v / g) * 100) : 0).toFixed(0) + '%"></s></i><small>' + (r >= 0 ? fmt(r) + ' g rimasti' : fmt(-r) + ' g in più') + '</small></span>';
      }).join('') + '</button>';
    }
    el.innerHTML = h;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('#todayStats [data-ts]'); if (!b) return;
    const go = b.dataset.ts;
    if (go === 'steps') {
      // porta alla scheda "Passi e attività extra" in Attività
      A().showPane('move');
      setTimeout(() => {
        const card = document.getElementById('moveCard');
        const t = card && card.previousElementSibling && card.previousElementSibling.classList.contains('section-title') ? card.previousElementSibling : card;
        const bar = document.querySelector('.topbar'), off = (bar ? bar.getBoundingClientRect().bottom : 70) + 14;
        if (t) window.scrollTo({ top: window.scrollY + t.getBoundingClientRect().top - off, behavior: 'smooth' });
      }, 30);
      return;
    }
    A().showPane(go === 'move' ? 'move' : 'cibo');
    const target = go === 'kcal' || go === 'cibo' ? document.getElementById('kcalCard') : document.querySelector('[data-pane-box="move"]');
    if (target) setTimeout(() => window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - 110, behavior: 'smooth' }), 30);
  });

  window.TODAYSTATS = { render };
})();
