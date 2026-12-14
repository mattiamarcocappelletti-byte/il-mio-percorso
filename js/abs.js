/* Addominali d'acciaio: circuito quotidiano a fasi, conto alla rovescia di un anno,
   frequenza che si adatta ai risultati ed emblemi. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const GOAL = 365;
  const PHASES = [
    { at: 0, name: 'Fondamenta', icon: '🥉', ex: [{ n: 'Crunch', s: 3, r: 15 }, { n: 'Plank', s: 3, sec: 30 }, { n: 'Dead bug', s: 3, r: 10, side: true }, { n: 'Leg raise', s: 2, r: 10 }] },
    { at: 60, name: 'Costruzione', icon: '🥈', ex: [{ n: 'Crunch', s: 3, r: 20 }, { n: 'Bicycle crunch', s: 3, r: 20 }, { n: 'Plank', s: 3, sec: 45 }, { n: 'Russian twist', s: 3, r: 20 }] },
    { at: 150, name: 'Definizione', icon: '🥇', ex: [{ n: 'V-up', s: 3, r: 12 }, { n: 'Hollow hold', s: 3, sec: 30 }, { n: 'Plank laterale', s: 3, sec: 40, side: true }, { n: 'Leg raise', s: 3, r: 15 }] },
    { at: 270, name: 'Acciaio', icon: '🛡️', ex: [{ n: 'Hollow rock', s: 3, r: 20 }, { n: 'Dragon flag negativa', s: 3, r: 5 }, { n: 'Plank', s: 3, sec: 120 }, { n: 'V-up', s: 3, r: 20 }] },
  ];
  const TIPS = {
    'Crunch': 'Mani alle tempie senza tirare il collo, sali con l\'addome e scendi lento',
    'Plank': 'Gomiti sotto le spalle, pancia e glutei stretti, non far cadere il bacino',
    'Dead bug': 'Schiena bassa incollata a terra, braccio e gamba opposti scendono lenti',
    'Leg raise': 'Mani sotto i glutei, gambe tese che salgono e scendono senza toccare terra',
    'Bicycle crunch': 'Gomito verso il ginocchio opposto, gamba tesa lontana, senza fretta',
    'Russian twist': 'Busto indietro a 45°, ruota le spalle da un lato all\'altro',
    'V-up': 'Mani e piedi si incontrano in alto, scendi controllando',
    'Hollow hold': 'Schiena bassa a terra, braccia e gambe sollevate a banana',
    'Plank laterale': 'Gomito sotto la spalla, corpo in linea, bacino alto',
    'Hollow rock': 'Nella posizione a banana dondola avanti e indietro senza perdere la forma',
    'Dragon flag negativa': 'Su una panca, corpo dritto in alto e scendi più piano che puoi',
  };

  // emblemi: tier = colore della medaglia
  const BADGES = [
    { id: 'c100', icon: '💯', name: '100 crunch', tier: 'bronze', m: 'crunch', goal: 100 },
    { id: 'c1000', icon: '💯', name: '1.000 crunch', tier: 'silver', m: 'crunch', goal: 1000 },
    { id: 'c5000', icon: '💯', name: '5.000 crunch', tier: 'gold', m: 'crunch', goal: 5000 },
    { id: 'c10000', icon: '🏆', name: '10.000 crunch', tier: 'steel', m: 'crunch', goal: 10000 },
    { id: 'l500', icon: '🦵', name: '500 leg raise', tier: 'bronze', m: 'legraise', goal: 500 },
    { id: 'l2000', icon: '🦵', name: '2.000 leg raise', tier: 'silver', m: 'legraise', goal: 2000 },
    { id: 'p10', icon: '⏱️', name: '10 minuti di plank', tier: 'bronze', m: 'plank', goal: 600, unit: 'min' },
    { id: 'p60', icon: '⏱️', name: '1 ora di plank', tier: 'silver', m: 'plank', goal: 3600, unit: 'min' },
    { id: 'p300', icon: '⏱️', name: '5 ore di plank', tier: 'gold', m: 'plank', goal: 18000, unit: 'min' },
    { id: 'p2', icon: '🧱', name: 'Plank 2 minuti di fila', tier: 'gold', m: 'plankBest', goal: 120, unit: 'sec' },
    { id: 'd7', icon: '📅', name: '7 circuiti', tier: 'bronze', m: 'sessions', goal: 7 },
    { id: 'd30', icon: '📅', name: '30 circuiti', tier: 'silver', m: 'sessions', goal: 30 },
    { id: 'd100', icon: '📅', name: '100 circuiti', tier: 'gold', m: 'sessions', goal: 100 },
    { id: 'd200', icon: '📅', name: '200 circuiti', tier: 'steel', m: 'sessions', goal: 200 },
    { id: 'habit', icon: '🔥', name: 'Abitudine creata', desc: '3 settimane di fila con l\'obiettivo', tier: 'silver', m: 'weekStreak', goal: 3 },
    { id: 'morning', icon: '🌅', name: 'Mattiniero', desc: '10 circuiti prima delle 8', tier: 'silver', m: 'morning', goal: 10 },
    { id: 'perfect', icon: '🎯', name: 'Settimana perfetta', desc: '7 circuiti su 7', tier: 'gold', m: 'bestWeek', goal: 7 },
    { id: 'steel', icon: '🛡️', name: 'Addominali d\'acciaio', desc: 'Un anno di percorso completato', tier: 'steel', m: 'progress', goal: GOAL },
  ];

  let st = { vol: 1, targets: {}, evalWeek: null, note: null, badges: {} };
  async function load() { st = Object.assign(st, await DB.getKV('abs', {})); }
  const save = () => DB.setKV('abs', st);

  /* ---------------- Settimane e progressi ---------------- */
  function weekKey(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return D.dateKey(x); }
  function absDays() { return (A().allDays() || []).filter((d) => d.abs && d.abs.ok).sort((a, b) => a.date.localeCompare(b.date)); }
  function targetFor(wk) {
    const keys = Object.keys(st.targets).filter((k) => k <= wk).sort();
    return keys.length ? st.targets[keys[keys.length - 1]] : 5;
  }
  function weeks() {
    const m = {};
    absDays().forEach((d) => { const w = weekKey(D.parseKey(d.date)); m[w] = (m[w] || 0) + 1; });
    return m;
  }
  function progress() {
    const w = weeks();
    let p = 0;
    Object.keys(w).forEach((k) => { p += Math.min(7, (w[k] * 7) / targetFor(k)); });
    return Math.min(GOAL, p);
  }
  function phaseOf(p) { let i = 0; while (i + 1 < PHASES.length && p >= PHASES[i + 1].at) i++; return i; }

  // a inizio settimana: adatta la frequenza ai risultati della settimana prima
  function evaluate() {
    const days = absDays();
    if (!days.length) return;
    const cur = weekKey(new Date());
    const first = weekKey(D.parseKey(days[0].date));
    let wk = st.evalWeek ? nextWeek(st.evalWeek) : first;
    const w = weeks();
    let changed = false;
    while (wk < cur) {
      const t = targetFor(wk), done = w[wk] || 0;
      let nt = t;
      if (done < t - 1) nt = Math.max(3, t - 1);
      else if (done >= t && t < 5) nt = t + 1;
      const nx = nextWeek(wk);
      if (nt !== t) {
        st.targets[nx] = nt;
        st.note = { week: cur, text: nt < t ? 'La settimana scorsa ne hai fatti ' + done + ': ho abbassato l\'obiettivo a ' + nt + ' a settimana. Meglio costanti che perfetti 💪' : 'Settimana centrata! Obiettivo portato a ' + nt + ' a settimana 🚀' };
      }
      st.evalWeek = wk; wk = nx; changed = true;
    }
    if (changed) save();
  }
  function nextWeek(wk) { const d = D.parseKey(wk); d.setDate(d.getDate() + 7); return D.dateKey(d); }

  /* ---------------- Circuito del giorno ---------------- */
  function circuit(day) {
    if (day.abs && day.abs.ex) return day.abs.ex;
    const ph = PHASES[phaseOf(progress())];
    const v = st.vol || 1;
    return ph.ex.map((e) => Object.assign({}, e, e.sec ? { sec: Math.max(10, Math.round((e.sec * v) / 5) * 5) } : { r: Math.max(4, Math.round(e.r * v)) }));
  }
  const setsTxt = (e) => e.s + '×' + (e.sec ? (e.sec >= 60 && e.sec % 60 === 0 ? e.sec / 60 + '′' : e.sec + '″') : e.r) + (e.side ? ' per lato' : '');

  function metrics() {
    const m = { crunch: 0, legraise: 0, plank: 0, plankBest: 0, sessions: 0, morning: 0, bestWeek: 0, weekStreak: 0, progress: progress() };
    absDays().forEach((d) => {
      m.sessions++;
      if (d.abs.time && d.abs.time < '08:00') m.morning++;
      (d.abs.ex || []).forEach((e, i) => {
        if (!d.abs.done || !d.abs.done[i]) return;
        const reps = e.s * (e.r || 0) * (e.side ? 2 : 1);
        if (/crunch/i.test(e.n)) m.crunch += reps;
        if (/leg raise/i.test(e.n)) m.legraise += reps;
        if (/plank/i.test(e.n)) { m.plank += e.s * e.sec * (e.side ? 2 : 1); m.plankBest = Math.max(m.plankBest, e.sec); }
      });
    });
    const w = weeks();
    const keys = Object.keys(w).sort();
    keys.forEach((k) => { m.bestWeek = Math.max(m.bestWeek, w[k]); });
    // settimane consecutive con l'obiettivo raggiunto
    let run = 0, best = 0, prev = null;
    keys.forEach((k) => {
      const ok = w[k] >= targetFor(k);
      if (ok && prev && nextWeek(prev) === k) run++; else run = ok ? 1 : 0;
      if (!ok) run = 0;
      best = Math.max(best, run); prev = k;
    });
    m.weekStreak = best;
    return m;
  }
  function checkBadges(key) {
    const m = metrics();
    const fresh = BADGES.filter((b) => !st.badges[b.id] && m[b.m] >= b.goal);
    fresh.forEach((b) => { st.badges[b.id] = key; });
    if (fresh.length) save();
    return fresh;
  }

  /* ---------------- Oggi ---------------- */
  function render() {
    const box = $('#absBox'); if (!box) return;
    evaluate();
    const key = A().viewKey();
    const day = A().getDay(key);
    const ex = circuit(day);
    const p = progress();
    const ph = phaseOf(p);
    const P = PHASES[ph];
    const left = Math.max(0, Math.ceil(GOAL - p));
    const wk = weekKey(D.parseKey(key));
    const target = targetFor(wk);
    const doneWeek = weeks()[wk] || 0;
    const ok = day.abs && day.abs.ok;
    const dots = Array.from({ length: Math.max(target, doneWeek) }, (_, i) => '<i class="' + (i < doneWeek ? 'on' : '') + '"></i>').join('');
    const rest = !ok && doneWeek >= target;
    const note = st.note && st.note.week === weekKey(new Date()) ? '<p class="abs-note">' + esc(st.note.text) + '</p>' : '';
    const marks = PHASES.slice(1).map((x) => '<span style="left:' + (x.at / GOAL * 100) + '%"></span>').join('');
    box.innerHTML = '<div class="card abs-card">' +
      '<div class="abs-top"><div><span class="abs-phase">' + P.icon + ' ' + P.name + ' · fase ' + (ph + 1) + '/4</span>' +
      '<h3>' + (left ? 'Mancano <b>' + left + '</b> giorni' : 'Addominali d\'acciaio! 🛡️') + '</h3>' +
      '<p class="muted">' + (left ? 'Giorno ' + Math.floor(p) + ' di ' + GOAL + ' · ogni settimana centrata vale 7 giorni' : 'Anno completato: ora si mantiene') + '</p></div>' +
      '<button class="abs-medal tier-' + (ph === 3 ? 'steel' : ['bronze', 'silver', 'gold'][ph]) + '" data-abs-board aria-label="Emblemi">' + P.icon + '</button></div>' +
      '<div class="abs-bar"><i style="width:' + (p / GOAL * 100).toFixed(1) + '%"></i>' + marks + '</div>' +
      '<div class="abs-week"><span>Settimana</span><span class="abs-dots">' + dots + '</span><b>' + doneWeek + '/' + target + '</b>' +
      (rest ? '<small>obiettivo raggiunto: oggi recupero 😌</small>' : '') + '</div>' + note + '</div>' +
      '<ul class="task-list abs-list">' + ex.map((e, i) => {
        const tip = TIPS[e.n] || '';
        const db = window.EXMOVES ? window.EXMOVES.button(e.n, setsTxt(e), tip) : '';
        const done = !!(day.abs && day.abs.done && day.abs.done[i]);
        return '<li' + (db ? ' class="ex-row"' : '') + '><button class="task' + (done ? ' done' : '') + '" data-kind="abs" data-id="' + i + '" data-cat="forza" aria-pressed="' + done + '" style="--c: var(--abs)"><span class="check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
          '<span class="task-body"><span class="task-title"><span>' + esc(e.n) + '</span></span></span><span class="task-sets">' + setsTxt(e) + '</span></button>' + db + '</li>';
      }).join('') + '</ul>' +
      (ok ? '<div class="card abs-done"><strong>✅ Circuito fatto!</strong><span>Com\'era? Lo adatto la prossima volta</span><div class="seg" id="absFb">' +
        [['0', '😴 Facile'], ['1', '👌 Giusto'], ['2', '🥵 Troppo']].map(([v, l]) => '<button type="button" data-absfb="' + v + '" aria-checked="' + (String(day.abs.fb) === v) + '">' + l + '</button>').join('') + '</div></div>' : '') +
      '<p class="abs-diet">' + dietTip(day) + '</p>';
  }
  function dietTip(day) {
    const T = window.BODY && window.BODY.targets();
    const e = window.MEALS ? window.MEALS.eatenTotals(day) : null;
    if (T && e && e.kcal) {
      const r = e.kcal / T.kcal;
      return '🍽️ Gli addominali si vedono a tavola: oggi ' + fmt(e.kcal) + ' di ' + fmt(T.kcal) + ' kcal' + (r > 1.07 ? ' · sei un po\' sopra, domani si recupera' : ' · sei nel percorso giusto');
    }
    return '🍽️ Gli addominali si fanno anche in cucina: segna i pasti per vedere se sei nel range di calorie';
  }

  async function onTask(btn) {
    const key = A().viewKey();
    const day = A().getDay(key);
    const ex = circuit(day);
    const i = Number(btn.dataset.id);
    day.abs = day.abs || { done: {} };
    day.abs.ex = ex;
    day.abs.done = day.abs.done || {};
    const now = day.abs.done[i] = !day.abs.done[i];
    const wasOk = !!day.abs.ok;
    day.abs.ok = ex.every((_, j) => day.abs.done[j]);
    if (day.abs.ok && !wasOk) { const d = new Date(); day.abs.time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    if (!Object.values(day.abs.done).some(Boolean)) delete day.abs;
    await A().saveDay(day);
    if (now) A().playCheck('forza');
    if (day.abs && day.abs.ok && !wasOk) {
      const fresh = checkBadges(key);
      if (fresh.length) A().celebrate((fresh.length > 1 ? 'Nuovi emblemi: ' : 'Nuovo emblema: ') + fresh.map((b) => b.icon + ' ' + b.name).join(', ') + '! +' + 50 * fresh.length + ' punti', true);
      else A().celebrate('Circuito addominali fatto! 🛡️ Un passo verso l\'acciaio', false);
    } else A().refreshToday();
  }
  async function onFeedback(b) {
    const day = A().getDay(A().viewKey());
    if (!day.abs || !day.abs.ok) return;
    const v = Number(b.dataset.absfb);
    if (day.abs.fb === v) return;
    // annulla l'effetto della scelta precedente e applica la nuova
    const F = [1.1, 1, 0.85];
    if (day.abs.fb != null) st.vol /= F[day.abs.fb];
    st.vol = Math.min(1.6, Math.max(0.6, (st.vol || 1) * F[v]));
    day.abs.fb = v;
    await save(); await A().saveDay(day);
    A().toast(['Allora la prossima volta un po\' di più 💪', 'Perfetto, si continua così 👌', 'Ok, la prossima volta un po\' meno: conta la costanza 🙂'][v], 'var(--abs)');
    A().refreshToday();
  }

  /* ---------------- Emblemi ---------------- */
  function badgeHtml(b, m) {
    const got = st.badges[b.id];
    const val = m[b.m];
    const show = (x) => (b.unit === 'min' ? Math.floor(x / 60) + '′' : b.unit === 'sec' ? x + '″' : fmt(Math.floor(x)));
    return '<div class="badge-item' + (got ? ' got' : '') + '"><span class="abs-medal tier-' + b.tier + '">' + b.icon + '</span><strong>' + esc(b.name) + '</strong>' +
      '<small>' + (got ? (b.desc ? esc(b.desc) + ' · ' : '') + 'preso il ' + D.parseKey(got).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : show(Math.min(val, b.goal)) + ' / ' + show(b.goal)) + '</small>' +
      (got ? '' : '<i class="badge-bar"><b style="width:' + Math.min(100, (val / b.goal) * 100).toFixed(0) + '%"></b></i>') + '</div>';
  }
  function boardHtml() {
    const m = metrics();
    const n = Object.keys(st.badges).length;
    return '<div class="card abs-board"><div class="abs-board-head"><h3>🛡️ Emblemi addominali</h3><span>' + n + '/' + BADGES.length + '</span></div>' +
      '<div class="badge-grid">' + BADGES.map((b) => badgeHtml(b, m)).join('') + '</div></div>';
  }
  function openBoard() {
    A().openSheet('<div class="sheet-head"><div><h3>🛡️ Addominali d\'acciaio</h3><p class="muted">I tuoi emblemi e quelli da conquistare</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' + boardHtml());
  }
  // punti emblemi per la giornata in cui sono stati presi
  function badgesOn(key) { return BADGES.filter((b) => st.badges[b.id] === key); }
  function latestBadge() {
    const ids = Object.keys(st.badges).sort((a, b) => st.badges[b].localeCompare(st.badges[a]));
    return ids.length ? Object.assign({ date: st.badges[ids[0]] }, BADGES.find((b) => b.id === ids[0])) : null;
  }

  function onClick(e) {
    const fb = e.target.closest('[data-absfb]'); if (fb) { onFeedback(fb); return true; }
    if (e.target.closest('[data-abs-board]')) { openBoard(); return true; }
    const t = e.target.closest('[data-kind="abs"]'); if (t) { onTask(t); return true; }
    return false;
  }

  window.ABS = { load, render, onClick, boardHtml, badgesOn, latestBadge, metrics, progress, PHASES, BADGES };
})();
