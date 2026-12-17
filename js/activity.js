/* Attività libere, allenamenti consigliati, passi e calorie bruciate. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  // separatore delle migliaia anche a 4 cifre (6.000, non 6000)
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/^(-?\d)(\d{3})(?=,|$)/, '$1.$2');
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // MET per intensità [leggera, media, intensa] (Compendium of Physical Activities, valori arrotondati)
  const TYPES = {
    corsa: { name: 'Corsa', icon: '🏃', met: [7, 9.8, 11.5], dist: true, color: 'var(--corsa)' },
    camminata: { name: 'Camminata', icon: '🚶', met: [3, 3.8, 5], dist: true, color: 'var(--riposo)' },
    bici: { name: 'Bici', icon: '🚴', met: [5.8, 7.5, 10], dist: true, color: 'var(--corsa)' },
    nuoto: { name: 'Nuoto', icon: '🏊', met: [6, 8.3, 10], dist: true, color: 'var(--corsa)' },
    palestra: { name: 'Palestra / pesi', icon: '🏋️', met: [3.5, 5, 6], color: 'var(--forza)' },
    hiit: { name: 'HIIT / circuito', icon: '⚡', met: [6, 8, 10], color: 'var(--forza)' },
    corpo: { name: 'Corpo libero', icon: '🤸', met: [3, 4, 5.5], color: 'var(--forza)' },
    yoga: { name: 'Yoga / mobilità', icon: '🧘', met: [2.3, 2.8, 3.3], color: 'var(--riposo)' },
    calcio: { name: 'Calcio / calcetto', icon: '⚽', met: [6, 7, 9], color: 'var(--diet)' },
    racchetta: { name: 'Padel / tennis', icon: '🎾', met: [5, 7, 8], color: 'var(--diet)' },
    escursione: { name: 'Escursione', icon: '🥾', met: [5.3, 6.5, 7.8], dist: true, color: 'var(--riposo)' },
    ballo: { name: 'Ballo', icon: '💃', met: [4.5, 5.5, 7.3], color: 'var(--diet)' },
    scale: { name: 'Scale', icon: '🪜', met: [4, 6, 8.8], color: 'var(--diet)' },
    altro: { name: 'Altro', icon: '✨', met: [3, 5, 7], color: 'var(--diet)' },
  };
  const LEVELS = ['Leggera', 'Media', 'Intensa'];

  // Consigli pratici per ogni attività
  const ACT_TIPS = {
    corsa: ['Parti più lento di quanto ti sembri giusto: i primi 10 minuti decidono la corsa', 'Il ritmo giusto per la corsa facile è quello in cui riesci a parlare a frasi intere', 'Passi corti e frequenti (circa 160-170 al minuto) caricano meno ginocchia e tibie', 'Aumenta i km della settimana di massimo il 10%: così eviti gli infortuni'],
    camminata: ['Passo svelto, braccia che oscillano: la camminata veloce brucia quasi come una corsa lenta', 'Dopo i pasti 10-15 minuti di camminata aiutano a tenere stabile la glicemia', 'In salita o con le scale raddoppi il lavoro senza correre'],
    bici: ['Sella all\'altezza giusta: gamba quasi distesa quando il pedale è in basso', 'Pedalata agile (80-90 giri al minuto) affatica meno le ginocchia di rapporti duri', 'Bevi un sorso ogni 15 minuti, anche se non hai sete'],
    nuoto: ['Espira sott\'acqua lentamente: se trattieni il fiato ti stanchi subito', 'Alterna vasche tranquille e vasche veloci: è l\'intervallo più facile che esista', 'Spinta dal muro allungata: ogni virata è un mini riposo attivo'],
    palestra: ['Segna serie, ripetizioni e kg: battere il numero della volta scorsa è il modo più sicuro per migliorare', 'Prima la tecnica, poi il carico: le ultime 2 ripetizioni devono essere dure ma pulite', 'Recupera 1-2 minuti tra le serie pesanti, 45-60 secondi per i complementari', 'Proteine nelle 2-3 ore dopo l\'allenamento: aiutano a non perdere muscolo mentre dimagrisci'],
    hiit: ['Nell\'HIIT conta l\'intensità del lavoro, non la durata: 20 minuti fatti bene bastano', 'Riscaldati 5 minuti prima: gli scatti a freddo sono la prima causa di stiramenti', 'Non farlo due giorni di fila: il corpo ha bisogno di 48 ore per recuperare'],
    corpo: ['A corpo libero si progredisce rallentando: 3 secondi in discesa valgono più di 5 ripetizioni in più', 'Quando 15 ripetizioni diventano facili passa a una variante più difficile', 'Ritmo costante e respiro: espira nella fase di sforzo'],
    yoga: ['Respira lento dal naso: è il respiro che porta il rilassamento', 'Nello stretching tieni la posizione 30 secondi senza molleggiare', 'Fatto la sera aiuta a dormire meglio e a recuperare dagli allenamenti'],
    calcio: ['Riscaldati con corsa leggera e allunghi prima della partita', 'Le partite sono un ottimo allenamento a intervalli: contano come HIIT', 'Bevi prima, durante e dopo: in 1 ora si possono perdere 1-1,5 litri'],
    racchetta: ['Scalda polsi, spalle e caviglie: sono le articolazioni più sollecitate', 'Stai sulle punte e in movimento: lavori di più e rispondi prima', 'Dopo, stretching di avambracci e spalle per evitare il gomito del tennista'],
    escursione: ['In salita passi corti e respiro regolare: se hai il fiatone rallenta', 'In discesa ginocchia morbide, i bastoncini tolgono carico alle gambe', 'Porta acqua e uno snack: i chilometri in montagna valgono doppio'],
    ballo: ['Il ballo è cardio vero: un\'ora può valere come una camminata veloce lunga', 'Scarpe comode con suola che gira: proteggi ginocchia e caviglie'],
    scale: ['Fai i gradini uno alla volta, spingendo con tutto il piede', 'Scendere a piedi è utile, ma è salire che brucia: 10 minuti di scale sono un ottimo cardio'],
    altro: ['Ogni minuto di movimento conta: scegli l\'intensità in modo onesto per una stima più precisa', 'Se fai fatica a parlare l\'intensità è "Intensa", se parli tranquillo è "Leggera"'],
  };
  function tipsBox(type) {
    const list = ACT_TIPS[type] || [];
    if (!list.length) return '';
    return '<details class="act-tips"><summary>💡 ' + list.length + ' consigli per ' + esc((TYPES[type] || TYPES.altro).name.toLowerCase()) + '</summary><ul>' + list.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></details>';
  }

  const L = () => window.WORKOUTS_LIB;
  const findWo = (id) => L().LIST.find((x) => x.id === id);
  function age() { const p = window.BODY && window.BODY.getProfile(); return p ? num(p.age) : 0; }

  /* ---------------- Pesi: esercizi, serie, ripetizioni, kg e record ---------------- */
  const STRENGTH = ['palestra', 'corpo'];
  const EX_NAMES = ['Panca piana', 'Panca inclinata', 'Croci con manubri', 'Chest press', 'Dip', 'Flessioni', 'Lento avanti', 'Shoulder press', 'Alzate laterali', 'Face pull',
    'Trazioni', 'Lat machine', 'Rematore con bilanciere', 'Rematore con manubrio', 'Pulley basso', 'Stacco da terra', 'Stacco rumeno', 'Squat', 'Goblet squat', 'Pressa',
    'Affondi', 'Squat bulgaro', 'Hip thrust', 'Leg extension', 'Leg curl', 'Polpacci', 'Curl con bilanciere', 'Curl con manubri', 'Hammer curl', 'French press',
    'Push-down ai cavi', 'Crunch ai cavi', 'Plank', 'Kettlebell swing'];
  const key = (n) => String(n || '').trim().toLowerCase();
  const e1rm = (kg, r) => kg * (1 + Math.min(r, 12) / 30); // Epley: massimale stimato

  // Tutte le serie registrate, dalla più vecchia alla più recente
  function allSets(exceptId) {
    const out = [];
    (A().allDays() || []).slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((d) => (d.acts || []).forEach((a) => {
      if (a.id === exceptId || !a.sets) return;
      a.sets.forEach((x) => out.push({ date: d.date, id: a.id, n: x.n, s: num(x.s), r: num(x.r), kg: num(x.kg), sec: num(x.sec) }));
    }));
    return out;
  }
  function records(exceptId) {
    const best = {};
    allSets(exceptId).forEach((x) => {
      const k = key(x.n); if (!k) return;
      const b = best[k];
      if (!b || x.kg > b.kg || (x.kg === b.kg && x.r > b.r)) best[k] = { n: x.n, kg: x.kg, r: x.r, date: x.date };
    });
    return best;
  }
  function lastFor(name) {
    const k = key(name); if (!k) return null;
    const list = allSets().filter((x) => key(x.n) === k);
    return list.length ? list[list.length - 1] : null;
  }
  function suggestion(last) {
    if (!last) return '';
    if (last.sec) return 'Ultima volta ' + (last.s ? last.s + '×' : '') + last.sec + '″ → prova ' + (last.sec + 5) + '″';
    const txt = 'Ultima volta ' + (last.s ? last.s + '×' : '') + (last.r || '?') + (last.kg ? ' · ' + fmt(last.kg, last.kg % 1 ? 1 : 0) + ' kg' : '');
    if (!last.kg) return txt + ' → prova 1-2 ripetizioni in più';
    const next = last.r >= 12 ? fmt(last.kg + 2.5, 1) + ' kg' : (last.r + 1) + ' ripetizioni';
    return txt + ' → prova ' + next;
  }
  function setsSummary(a) {
    if (!a.sets || !a.sets.length) return '';
    const ser = a.sets.reduce((t, x) => t + (num(x.s) || 1), 0);
    const vol = a.sets.reduce((t, x) => t + (num(x.s) || 1) * num(x.r) * num(x.kg), 0);
    return a.sets.length + ' eserciz' + (a.sets.length === 1 ? 'io' : 'i') + ' · ' + ser + ' serie' + (vol ? ' · ' + fmt(vol) + ' kg sollevati' : '');
  }
  function setRow(x, i) {
    const open = cur.oxRow === i;
    return '<div class="set-row' + (open ? ' ox-open-row' : '') + '" data-i="' + i + '">' +
      '<span class="set-n"><input type="search" data-sf="n" name="ox-n' + i + '" value="' + esc(x.n || '') + '" placeholder="Esercizio" aria-label="Esercizio" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next">' +
      '<button type="button" class="set-dd' + (open ? ' on' : '') + '" data-ax="ox-row" data-i="' + i + '" aria-label="Scegli l\'esercizio dall\'elenco" aria-expanded="' + open + '">' + '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6') + '"/></svg>' + '</button></span>' +
      '<input type="number" inputmode="numeric" min="1" data-sf="s" value="' + esc(x.s || '') + '" placeholder="3" aria-label="Serie">' +
      '<input type="number" inputmode="numeric" min="1" data-sf="r" value="' + esc(x.r || '') + '" placeholder="' + (x.isSec ? 'sec' : '10') + '" aria-label="' + (x.isSec ? 'Secondi' : 'Ripetizioni') + '"' + (x.isSec ? ' class="is-sec"' : '') + '>' +
      '<input type="number" inputmode="decimal" min="0" step="0.5" data-sf="kg" value="' + esc(x.kg || '') + '" placeholder="–" aria-label="Kg">' +
      '<button type="button" class="x" data-ax="set-del" data-i="' + i + '" aria-label="Togli esercizio">×</button>' +
      '<small class="set-hint" id="sh' + i + '">' + (x.isSec ? 'In secondi · ' : '') + esc(suggestion(lastFor(x.n))) + '</small>' +
      '<div class="set-ox" id="sx' + i + '">' + (open ? oxMenuHtml(i) : '') + '</div></div>';
  }
  function setsBlock() {
    const hasLast = (A().allDays() || []).some((d) => (d.acts || []).some((a) => a.type === cur.type && a.sets && a.sets.length));
    return '<div class="sets"><div class="sets-head"><span class="field-label">Esercizi</span><span>Serie</span><span>Rip.</span><span>Kg</span><span></span></div>' +
      '<div id="setRows">' + cur.sets.map(setRow).join('') + '</div>' +
      '<div class="sets-actions"><button type="button" class="btn btn-small" data-ax="set-add">＋ Esercizio</button>' +
      (hasLast ? '<button type="button" class="btn btn-small" data-ax="set-repeat">' + (window.ICO ? window.ICO.svg('recent', 16) : '') + 'Ripeti l\'ultimo</button>' : '') + '</div></div>';
  }
  // minuti per serie (esecuzione + recupero): più intensità = recuperi più corti
  const REST = [3, 2.5, 2.2];
  function setsMinutes() { return Math.max(10, Math.round(cur.sets.filter((x) => x.n).reduce((t, x) => t + (num(x.s) || 1), 0) * REST[cur.lvl == null ? 1 : cur.lvl])); }
  const LVL_HINT = {
    strength: ['Recuperi lunghi (~2 min), carichi comodi: potevi fare ancora 4-5 ripetizioni', 'Recuperi di 1-1,5 min, ultime ripetizioni impegnative', 'Recuperi brevi o circuiti, serie quasi al limite: fiatone e sudore'],
    other: ['Riesci a parlare tranquillamente', 'Riesci a parlare, ma a frasi brevi', 'Fai fatica a parlare: fiatone'],
  };

  /* ---------------- Calcoli ---------------- */
  function weight() {
    const w = A().latestWeight();
    if (w) return w;
    const p = window.BODY && window.BODY.getProfile();
    return (p && num(p.weight)) || 75;
  }
  function estimate(type, min, km, lvl) {
    const t = TYPES[type] || TYPES.altro;
    const kg = weight();
    // per corsa e camminata la distanza è più precisa dei minuti
    if (type === 'corsa' && km > 0) return Math.round(kg * km * 1.0);
    if (type === 'camminata' && km > 0) return Math.round(kg * km * 0.5);
    return Math.round((t.met[lvl] * kg * min) / 60);
  }
  const stepGoal = () => Number(A().settings().stepGoal) || 8000;
  const STEP_BASE = 2500;
  const stepKcal = (steps) => Math.round(steps * 0.0005 * weight());
  const stepKm = (steps) => steps * 0.00075;
  // Passi che Salute/l'orologio contano già dentro corse e camminate registrate:
  // li tolgo dal conto dei passi per non contare due volte le stesse calorie
  function actSteps(day) {
    return Math.round((day && day.acts || []).reduce((a, x) => {
      if (x.type === 'corsa') return a + (x.min > 0 ? x.min * 160 : (x.km || 0) * 1000 / 1.05);
      if (x.type === 'camminata') return a + (x.km > 0 ? x.km * 1000 / 0.75 : (x.min || 0) * 100);
      return a;
    }, 0));
  }

  // Calorie bruciate in più e quota restituita al budget (metà, per non annullare il deficit)
  function burned(day) {
    if (!day) return { acts: 0, steps: 0, total: 0, bonus: 0 };
    const acts = (day.acts || []).reduce((a, x) => a + (x.kcal || 0), 0);
    const extraActs = (day.acts || []).filter((x) => !x.replace).reduce((a, x) => a + (x.kcal || 0), 0);
    const inActs = Math.min(day.steps || 0, actSteps(day));
    const free = Math.max(0, (day.steps || 0) - inActs);
    const steps = stepKcal(free);
    const overSteps = stepKcal(Math.max(0, free - stepGoal()));
    // calcolo sui passi veri: i primi STEP_BASE passi sono già nella "vita sedentaria" (metabolismo × 1,2)
    const stepsCounted = Math.max(0, free - STEP_BASE);
    const actList = (day.acts || []).map((x) => ({ kcal: x.kcal || 0, min: x.min || 0 }));
    return { acts, steps, total: acts + steps, extra: Math.round(extraActs + overSteps), bonus: Math.round((extraActs + overSteps) * 0.5), inActs, free,
      stepsCounted, stepsNet: stepKcal(stepsCounted), actList };
  }

  /* ---------------- Card "Movimento" in Oggi ---------------- */
  function renderCard(day) {
    const el = $('#moveCard'); if (!el) return;
    const steps = day.steps || 0, goal = stepGoal();
    const b = burned(day);
    const pct = Math.min(100, (steps / goal) * 100);
    el.innerHTML =
      '<div class="mv-steps"><button class="mv-num" data-ax="steps"><b' + (steps >= goal ? ' class="goal"' : '') + '>' + fmt(steps) + '</b><small>/ ' + fmt(goal) + ' passi</small></button>' +
      '<span class="mv-one"><button type="button" data-ax="step-add" data-n="-1" aria-label="Togli 1 passo"' + (steps ? '' : ' disabled') + '>−1</button><button type="button" data-ax="step-add" data-n="1" aria-label="Aggiungi 1 passo">+1</button></span>' +
      '</div>' +
      '<div class="mv-quick mv-quick4"><button class="qchip" data-ax="step-add" data-n="-500" aria-label="Togli 500 passi"' + (steps ? '' : ' disabled') + '>−500</button>' +
      '<button class="qchip" data-ax="step-add" data-n="500">+500</button><button class="qchip" data-ax="step-add" data-n="1000">+1.000</button><button class="qchip" data-ax="step-add" data-n="2000">+2.000</button></div>' +
      '<div class="mv-exact"><input type="number" inputmode="numeric" min="0" max="200000" step="1" id="stepQuick" placeholder="Numero esatto, es. 7432" aria-label="Passi di oggi, numero esatto" enterkeyhint="done">' +
      '<button class="btn" type="button" data-ax="step-set">Salva</button></div>' +
      '<div class="mv-bar' + (steps >= goal ? ' done' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      (steps >= goal ? '<p class="mv-over">🎯 Obiettivo superato' + (steps > goal ? ' di <b>+' + fmt(steps - goal) + '</b> passi' : '') + '</p>' : '') +
      ((day.acts || []).length ? '<ul class="mv-acts">' + day.acts.map((x) => {
        const t = TYPES[x.type] || TYPES.altro;
        return '<li style="--c:' + t.color + '"><span class="mv-ico">' + t.icon + '</span><span class="mv-body" role="button" tabindex="0" data-ax="edit" data-id="' + esc(x.id) + '"><strong>' + esc(x.name || t.name) + '</strong><small>' + (x.sets ? esc(setsSummary(x)) : fmt(x.min) + ' min' + (x.km ? ' · ' + fmt(x.km, 1) + ' km' : '')) + (x.replace ? ' · al posto dell\'allenamento' : '') + ' · <u>modifica</u></small></span><b>' + fmt(x.kcal) + ' kcal</b><button class="x" data-ax="del" data-id="' + esc(x.id) + '" aria-label="Elimina">×</button></li>';
      }).join('') + '</ul>' : '') +
      (b.total ? '<p class="mv-burn">🔥 Bruciate con il movimento ≈ <b>' + fmt(b.total) + ' kcal</b>' + (() => { const DT = window.BODY && window.BODY.dayTargets ? window.BODY.dayTargets(day) : null;
        if (DT) return DT.move ? ' · <b>+' + fmt(DT.move) + ' kcal</b> da mangiare' : ' · contano i passi oltre i 2.500';
        return b.bonus ? ' · +' + fmt(b.bonus) + ' kcal nel conto' : ''; })() + '</p>' : '') +
      (b.inActs >= 200 ? '<p class="hint small">Dei ' + fmt(steps) + ' passi, ≈ ' + fmt(b.inActs) + ' sono della corsa/camminata registrata: li tolgo in automatico, così la corsa non conta due volte. Restano ' + fmt(b.free) + ' passi: i primi 2.500 sono già nel conto base, gli altri valgono ≈ ' + fmt(b.stepsNet) + ' kcal.</p>' : '') +
      '<button class="btn btn-block" data-ax="open">➕ Ho fatto altro</button>';
  }

  /* ---------------- Foglio Attività ---------------- */
  let cur = null;

  function open(view, preset) {
    cur = Object.assign({ view: view || 'log', type: null, lvl: 1, wo: null, done: {} }, preset || {});
    A().openSheet('<div id="actSheet"></div>', () => { cur = null; A().refreshToday(); });
    render();
  }

  function tabs() {
    return '<div class="seg act-tabs" role="tablist">' + [['log', 'Registra'], ['sug', 'Consigliati'], ['hist', 'Storico']].map(([k, l]) =>
      '<button role="tab" data-ax="tab" data-v="' + k + '" aria-checked="' + (cur.view === k || (k === 'log' && cur.view === 'form') || (k === 'sug' && cur.view === 'wo')) + '">' + l + '</button>').join('') + '</div>';
  }

  function render() {
    const box = $('#actSheet'); if (!box || !cur) return;
    const head = '<div class="sheet-head"><div><h3>🏃 Attività</h3><p class="muted">Corsa extra, sport, palestra o un allenamento consigliato</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';
    const day = A().getDay(A().viewKey());

    if (cur.view === 'log') {
      box.innerHTML = head + tabs() + '<h4>Cosa hai fatto?</h4><div class="est-grid">' + Object.keys(TYPES).map((k) =>
        '<button class="est" data-ax="type" data-t="' + k + '"><span>' + TYPES[k].icon + '</span><small>' + esc(TYPES[k].name) + '</small></button>').join('') + '</div>' + stepsBox(day);
      return;
    }
    if (cur.view === 'form') {
      const t = TYPES[cur.type];
      const plan = D.planFor(D.parseKey(A().viewKey()));
      const canReplace = plan.type !== 'riposo' && (!day.workoutReplaced || day.workoutReplaced === cur.edit);
      const strength = STRENGTH.includes(cur.type);
      if (strength && !cur.sets) cur.sets = [{}];
      box.innerHTML = head + tabs() +
        '<form class="ev-form" id="actForm"><div class="act-title"><span>' + t.icon + '</span><strong>' + esc(t.name) + '</strong></div>' +
        (cur.edit ? '<p class="note-est">✏️ Stai modificando un\'attività già registrata: correggi quello che serve e salva.</p>' : '') +
        (cur.type === 'altro' ? '<input type="text" id="aName" placeholder="Cosa hai fatto? (es. arrampicata)" maxlength="40" required aria-label="Nome attività" value="' + esc(cur.name || '') + '">' : '') +
        (strength ? setsBlock() : '') +
        '<div class="form-grid fg-2">' +
        (t.dist ? '<label class="field field-big"><span>Km</span><input type="number" inputmode="decimal" min="0" step="0.01" id="aKm" value="' + (cur.km || '') + '" placeholder="0,0"></label>' : '') +
        '<label class="field' + (t.dist ? ' field-big' : '') + '"><span>Minuti' + (strength ? ' <small>facoltativo</small>' : '') + '</span><input type="number" inputmode="decimal" min="1" step="1" id="aMin" value="' + (cur.min || '') + '"' + (strength ? ' placeholder="auto"' : ' required') + '></label>' +
        '<label class="field' + (t.dist ? ' fg-full' : '') + '"><span>Ora</span><input type="time" id="aTime" value="' + (cur.time || nowTime()) + '"></label></div>' +
        (cur.type === 'corsa' && window.RUN ? window.RUN.formExtras(cur) : '') +
        '<span class="field-label">Intensità</span><div class="seg" id="aLvl">' + LEVELS.map((l, i) => '<button type="button" data-ax="lvl" data-v="' + i + '" aria-checked="' + (cur.lvl === i) + '">' + l + '</button>').join('') + '</div>' +
        '<p class="hint small lvl-hint" id="aLvlHint"></p>' +
        '<div class="act-est" id="aEst"></div>' + tipsBox(cur.type) +
        (canReplace ? '<label class="r-repeat"><input type="checkbox" id="aReplace"' + (cur.replace ? ' checked' : '') + '> Al posto dell\'allenamento di oggi (' + esc(plan.title) + '): la giornata conta come allenata</label>' : '') +
        '<button class="btn btn-accent btn-block" type="submit">' + (cur.edit ? '✓ Salva modifiche' : '✓ Salva attività') + '</button></form>' +
        (cur.edit ? '' : '<button class="btn btn-small" data-ax="tab" data-v="log">‹ Cambia attività</button>');
      updateEstimate();
      return;
    }
    if (cur.view === 'sug') {
      const type = D.planFor(D.parseKey(A().viewKey())).type;
      const cat = cur.cat || 'oggi';
      const all = L().LIST;
      let list;
      if (cat === 'oggi') {
        // i più adatti a oggi: uno per categoria, ordinati per affinità con il programma del giorno
        const seen = new Set();
        list = all.filter((w) => w.for.includes(type)).sort((a, b) => a.level - b.level || a.for.indexOf(type) - b.for.indexOf(type))
          .filter((w) => !seen.has(w.cat) && seen.add(w.cat)).slice(0, 6);
      } else list = all.filter((w) => w.cat === cat).sort((a, b) => a.level - b.level);
      const chips = '<div class="wo-cats">' + [{ id: 'oggi', name: 'Per oggi', icon: '⭐' }].concat(L().CATS).map((c) =>
        '<button class="wo-cat' + (c.id === cat ? ' on' : '') + '" data-ax="wo-cat" data-c="' + c.id + '">' + c.icon + ' ' + esc(c.name) + '</button>').join('') + '</div>';
      box.innerHTML = head + tabs() + chips +
        '<p class="hint small">' + (cat === 'oggi' ? 'I più adatti al programma di oggi. Scegli una categoria per vederli tutti.' : list.length + ' allenamenti, dal più facile al più duro.') + '</p>' +
        '<ul class="wo-list">' + list.map((w, i) => {
          const kcal = estimate(w.type, w.min, w.km || 0, w.lvl);
          return '<li><button class="wo" data-ax="wo" data-id="' + w.id + '"><span class="wo-ico">' + w.icon + '</span><span class="wo-body"><strong>' + esc(w.name) + (cat === 'oggi' && i === 0 ? ' <em>consigliato</em>' : '') + '</strong>' +
            '<small>' + esc(w.sub) + '</small><span class="wo-meta"><i class="lv lv' + w.level + '">' + L().LEVEL[w.level] + '</i>' + w.min + ' min' + (w.km ? ' · ' + w.km + ' km' : '') + ' · ≈ ' + fmt(kcal) + ' kcal</span></span><b>›</b></button></li>';
        }).join('') + '</ul>';
      return;
    }
    if (cur.view === 'wo') {
      const w = findWo(cur.wo);
      const n = w.ex.filter((_, i) => cur.done[i]).length;
      const ag = age();
      const hasZone = w.ex.some((e) => /\{Z\d\}/.test(e[1]));
      box.innerHTML = head + tabs() +
        '<div class="wo-head"><span>' + w.icon + '</span><div><strong>' + esc(w.name) + '</strong><small>' + esc(w.sub) + ' · ' + L().LEVEL[w.level] + ' · ' + w.min + ' min</small></div><b>' + n + '/' + w.ex.length + '</b></div>' +
        (hasZone ? '<p class="note-est">❤️ Zone calcolate sulla tua età' + (ag ? ' (battito massimo ≈ ' + Math.round(208 - 0.7 * ag) + ')' : ': completa l\'età nella scheda Corpo') + '. Senza orologio: Z2 = parli a frasi intere, Z4 = solo poche parole.</p>' : '') +
        '<ul class="task-list">' + w.ex.map((e, i) =>
          (() => { const db = window.EXMOVES ? window.EXMOVES.button(e[0], L().fill(e[1], ag), e[2] ? L().fill(e[2], ag) : '') : ''; return '<li' + (db ? ' class="ex-row"' : '') + '>' + '<button class="task' + (cur.done[i] ? ' done' : '') + '" data-ax="wo-ex" data-i="' + i + '" data-cat="' + (w.type === 'corsa' || w.type === 'camminata' ? 'corsa' : w.type === 'yoga' ? 'riposo' : 'forza') + '" aria-pressed="' + !!cur.done[i] + '"><span class="check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="task-body"><span class="task-title"><span>' + esc(e[0]) + '</span></span>' + (e[2] ? '<span class="task-detail">' + esc(e[2]) + '</span>' : '') + '</span><span class="task-sets">' + esc(L().fill(e[1], ag)) + '</span></button>' + db + '</li>'; })()).join('') + '</ul>' +
        '<button class="btn btn-accent btn-block" data-ax="wo-finish"' + (n ? '' : ' disabled') + '>' + (n === w.ex.length ? '🏁 Finito! Registra ' + w.min + ' min' : '✓ Registra (' + n + '/' + w.ex.length + ' esercizi)') + '</button>' +
        '<button class="btn btn-small" data-ax="tab" data-v="sug">‹ Altri allenamenti</button>';
      return;
    }
    if (cur.view === 'hist') { box.innerHTML = head + tabs() + history(); }
    if (cur.view === 'one') { box.innerHTML = oneHtml(); oneLive(); }
  }

  function stepsBox(day) {
    return '<h4>Passi di oggi</h4><form class="scan-manual" id="stepForm"><input type="number" inputmode="numeric" min="0" step="1" id="stepIn" value="' + (day.steps || '') + '" placeholder="Passi da Salute o dall\'orologio" aria-label="Passi"><button class="btn" type="submit">Salva</button></form>' +
      '<p class="hint small">Scrivi il totale dell\'app Salute (o di Strava/orologio), corsa compresa: i passi della corsa li tolgo io, così le calorie non contano due volte. Obiettivo: ' + fmt(stepGoal()) + ' passi (lo cambi in Impostazioni).</p>';
  }

  function history() {
    const days = [];
    const t = new Date(); t.setHours(0, 0, 0, 0);
    let wMin = 0, wKcal = 0, wKm = 0, mMin = 0, mKcal = 0, mKm = 0, wSteps = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(t); d.setDate(d.getDate() - i);
      const key = D.dateKey(d);
      const day = A().peekDay(key);
      if (!day) continue;
      const acts = day.acts || [];
      acts.forEach((x) => {
        if (i < 7) { wMin += x.min; wKcal += x.kcal; wKm += num(x.km); }
        mMin += x.min; mKcal += x.kcal; mKm += num(x.km);
      });
      if (i < 7) wSteps += day.steps || 0;
      if (acts.length || day.steps) days.push({ d, acts, steps: day.steps || 0 });
    }
    const df = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
    const tot = (l, m, k, km) => '<div class="act-tot"><span class="eyebrow">' + l + '</span><b>' + fmt(m) + '</b><small>min</small><b>' + fmt(k) + '</b><small>kcal</small>' + (km ? '<b>' + fmt(km, 1) + '</b><small>km</small>' : '') + '</div>';
    const rec = Object.values(records()).filter((r) => r.kg > 0).sort((a, b) => b.kg - a.kg).slice(0, 12);
    return (window.RUN && window.RUN.runs().length ? '<button class="btn btn-block run-open" data-run-open>🏃 Progressi nella corsa ›</button>' : '') + '<div class="act-tots">' + tot('7 giorni', wMin, wKcal, wKm) + tot('30 giorni', mMin, mKcal, mKm) + '</div>' +
      (rec.length ? '<h4>🏆 Record personali</h4><ul class="rec-list">' + rec.map((r) => '<li><span>' + esc(r.n) + '</span><b>' + fmt(r.kg, r.kg % 1 ? 1 : 0) + ' kg × ' + r.r + '</b><small>' + esc(new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' }).format(D.parseKey(r.date))) + '</small></li>').join('') + '</ul>' : '') +
      '<p class="hint small">Passi negli ultimi 7 giorni: <b>' + fmt(wSteps) + '</b> (≈ ' + fmt(stepKm(wSteps), 1) + ' km)</p>' +
      (days.length ? '<ul class="ev-list">' + days.map((g) => g.acts.map((x) => {
        const t2 = TYPES[x.type] || TYPES.altro;
        return '<li><span class="up-emoji">' + t2.icon + '</span><span class="up-body"><strong>' + esc(x.name || t2.name) + '</strong><small>' + esc(df.format(g.d)) + ' · ' + fmt(x.min) + ' min' + (x.km ? ' · ' + fmt(x.km, 1) + ' km' : '') + ' · ' + fmt(x.kcal) + ' kcal' + (x.sets ? '<br>' + esc(x.sets.map((y) => y.n + ' ' + y.s + '×' + y.r + (y.kg ? ' ' + fmt(y.kg, y.kg % 1 ? 1 : 0) + 'kg' : '')).join(' · ')) : '') + '</small></span></li>';
      }).join('') + (g.steps ? '<li><span class="up-emoji">🚶</span><span class="up-body"><strong>' + fmt(g.steps) + ' passi</strong><small>' + esc(df.format(g.d)) + ' · ≈ ' + fmt(stepKcal(g.steps)) + ' kcal</small></span></li>' : '')).join('') + '</ul>'
        : '<p class="hint">Ancora niente qui: registra la tua prima attività extra! 💪</p>');
  }

  function keepForm() {
    if ($('#aMin')) cur.min = $('#aMin').value;
    if ($('#aKm')) cur.km = $('#aKm').value;
    if ($('#aTime')) cur.time = $('#aTime').value;
    if ($('#aReplace')) cur.replace = $('#aReplace').checked;
    if ($('#aHr')) cur.hr = $('#aHr').value;
    if ($('#aElev')) cur.elev = $('#aElev').value;
  }

  function nowTime() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  function updateEstimate() {
    const el = $('#aEst'); if (!el) return;
    const hint = $('#aLvlHint'); if (hint) hint.textContent = LEVELS[cur.lvl] + ': ' + LVL_HINT[STRENGTH.includes(cur.type) ? 'strength' : 'other'][cur.lvl];
    let min = num($('#aMin') && $('#aMin').value);
    const km = num($('#aKm') && $('#aKm').value);
    const auto = !min && cur.sets && cur.sets.some((x) => x.n);
    if (auto) min = setsMinutes();
    const k = min ? estimate(cur.type, min, km, cur.lvl) : 0;
    const pace = cur.type === 'corsa' && min && km ? (() => { const p = min / km; return Math.floor(p) + ':' + String(Math.round((p % 1) * 60)).padStart(2, '0') + ' min/km'; })() : '';
    const vol = cur.sets ? cur.sets.reduce((t, x) => t + (num(x.s) || 1) * num(x.r) * num(x.kg), 0) : 0;
    el.innerHTML = k ? '🔥 ≈ <b>' + fmt(k) + ' kcal</b>' + (pace ? ' · passo ' + pace : '') + (vol ? ' · ' + fmt(vol) + ' kg sollevati' : '') +
      '<small>' + (auto ? 'circa ' + min + ' min stimati da serie e recuperi (' + LEVELS[cur.lvl].toLowerCase() + ') · ' : '') + 'stima con il tuo peso (' + fmt(weight(), 1) + ' kg)</small>'
      + (cur.type === 'corsa' && window.RUN ? window.RUN.liveCompare(km, min, num($('#aHr') && $('#aHr').value)) : '')
      : '<small>' + (cur.sets ? 'Aggiungi gli esercizi o scrivi i minuti' : 'Scrivi i minuti per la stima delle calorie') + '</small>';
  }

  function saveAct(a, prs) {
    if (prs && prs.length) a.prs = prs.length;
    const day = A().getDay(A().viewKey());
    day.acts = day.acts || [];
    const editId = cur && cur.edit;
    const idx = editId ? day.acts.findIndex((x) => x.id === editId) : -1;
    if (idx >= 0) {
      const old = day.acts[idx];
      a.id = old.id;
      if (old.one) a.one = true;
      if (!prs || !prs.length) { if (old.prs) a.prs = old.prs; }
      day.acts[idx] = a;
      if (a.replace) day.workoutReplaced = a.id; else if (day.workoutReplaced === a.id) delete day.workoutReplaced;
      A().saveDay(day);
      A().closeSheet();
      if (prs && prs.length) { A().celebrate('🏆 Nuovo record! ' + prs.join(' · '), true); return; }
      A().toast('✏️ Attività aggiornata · ' + fmt(a.min) + ' min · ' + fmt(a.kcal) + ' kcal', 'var(--accent)', 2200);
      return;
    }
    a.id = Date.now().toString(36);
    day.acts.push(a);
    if (a.replace) day.workoutReplaced = a.id;
    A().saveDay(day);
    A().closeSheet();
    if (prs && prs.length) { A().celebrate('🏆 Nuovo record! ' + prs.join(' · '), true); return; }
    A().celebrate(a.replace ? 'Allenamento di oggi fatto a modo tuo! 💪 ' + a.kcal + ' kcal' : (TYPES[a.type] || TYPES.altro).icon + ' Grande! ' + fmt(a.min) + ' min · ' + fmt(a.kcal) + ' kcal bruciate', !!a.replace);
  }

  function setSteps(n, quiet) {
    const day = A().getDay(A().viewKey());
    const before = day.steps || 0;
    day.steps = Math.max(0, Math.round(n));
    A().saveDay(day);
    const goal = stepGoal();
    if (before < goal && day.steps >= goal) A().celebrate('🎯 Obiettivo passi raggiunto! ' + fmt(day.steps) + ' passi', true);
    else if (day.steps > before && !quiet) { A().playCheck(); A().toast(fmt(day.steps) + ' passi · ≈ ' + fmt(stepKcal(day.steps)) + ' kcal', 'var(--riposo)', 1800); }
  }

  /* ---------------- Eventi ---------------- */
  function onClick(e) {
    const b = e.target.closest('[data-ax]');
    if (!b) return false;
    const a = b.dataset.ax;
    if (a === 'open') { open('log'); return true; }
    if (a === 'one' && !document.querySelector('#actSheet')) { open('one'); return true; }
    if (a === 'edit') { openEdit(b.dataset.id); return true; }
    if (a === 'sug' && !document.querySelector('#actSheet')) { open('sug'); return true; }
    if (a === 'steps') { open('log'); setTimeout(() => { const i = $('#stepIn'); if (i) i.focus(); }, 300); return true; }
    if (a === 'step-add') { const d = A().getDay(A().viewKey()); const n = Number(b.dataset.n); setSteps((d.steps || 0) + n, Math.abs(n) === 1); A().refreshToday(); return true; }
    if (a === 'step-set') {
      const i = $('#stepQuick'); const v = num(i && i.value);
      if (!i || i.value === '' || !(v >= 0) || v > 200000) { A().toast('Scrivi i passi, ad esempio 7432', 'var(--danger)'); if (i) i.focus(); return true; }
      setSteps(v); A().refreshToday(); return true;
    }
    if (a === 'del') {
      const d = A().getDay(A().viewKey());
      d.acts = (d.acts || []).filter((x) => x.id !== b.dataset.id);
      if (d.workoutReplaced === b.dataset.id) delete d.workoutReplaced;
      A().saveDay(d); A().refreshToday(); return true;
    }
    if (!cur) return false;
    if (a === 'tab') { cur.view = b.dataset.v; render(); return true; }
    if (a === 'type') { cur.type = b.dataset.t; cur.view = 'form'; cur.lvl = 1; cur.sets = null; render(); return true; }
    if (a === 'set-add') { keepForm(); cur.sets.push({}); render(); const r = document.querySelectorAll('#setRows [data-sf="n"]'); if (r.length) r[r.length - 1].focus(); return true; }
    if (a === 'set-del') { keepForm(); cur.sets.splice(Number(b.dataset.i), 1); if (!cur.sets.length) cur.sets.push({}); render(); return true; }
    if (a === 'set-repeat') {
      keepForm();
      let last = null;
      (A().allDays() || []).slice().sort((x, y) => x.date.localeCompare(y.date)).forEach((d) => (d.acts || []).forEach((x) => { if (x.type === cur.type && x.sets && x.sets.length) last = x; }));
      if (last) { cur.sets = last.sets.map((x) => ({ n: x.n, s: x.s, r: x.r, kg: x.kg })); cur.lvl = last.lvl != null ? last.lvl : cur.lvl; }
      render(); return true;
    }
    if (a === 'rkind') {
      cur.kind = cur.kind === b.dataset.v ? '' : b.dataset.v;
      document.querySelectorAll('[data-ax="rkind"]').forEach((x) => x.classList.toggle('on', x.dataset.v === cur.kind));
      return true;
    }
    if (a === 'lvl') {
      cur.lvl = Number(b.dataset.v);
      document.querySelectorAll('#aLvl button').forEach((x) => x.setAttribute('aria-checked', String(Number(x.dataset.v) === cur.lvl)));
      updateEstimate(); return true;
    }
    if (a === 'ox-menu') { keepOne(); cur.oMenu = !cur.oMenu; render(); return true; }
    if (a === 'ox-row') { keepForm(); const i = Number(b.dataset.i); cur.oxRow = cur.oxRow === i ? null : i; render(); const m = $('#sx' + i); if (m && cur.oxRow === i) m.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true; }
    if (a === 'ox-tab') { cur.oTab = b.dataset.v; const m = $('#oxMenu'); const row = b.dataset.i != null ? Number(b.dataset.i) : null; if (m) m.outerHTML = oxMenuHtml(row); return true; }
    if (a === 'ox-pick') { if (b.dataset.i != null) oxPickRow(Number(b.dataset.i), b.dataset.n, b.dataset.id); else oxPick(b.dataset.n, b.dataset.id); return true; }
    if (a === 'one-mode') { keepOne(); cur.oneSec = b.dataset.v === 'sec'; render(); return true; }
    if (a === 'wo-cat') { cur.cat = b.dataset.c; render(); const el = document.querySelector('.wo-cat.on'); if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' }); return true; }
    if (a === 'wo') { cur.wo = b.dataset.id; cur.done = {}; cur.view = 'wo'; render(); return true; }
    if (a === 'wo-ex') {
      const i = Number(b.dataset.i); cur.done[i] = !cur.done[i];
      if (cur.done[i]) A().playCheck(b.dataset.cat); render(); return true;
    }
    if (a === 'wo-finish') {
      const w = findWo(cur.wo);
      const n = w.ex.filter((_, i) => cur.done[i]).length; if (!n) return true;
      const min = Math.round((w.min * n) / w.ex.length);
      const km = w.km ? Math.round((w.km * n) / w.ex.length * 10) / 10 : 0;
      saveAct({ type: w.type, name: w.name, min, km, lvl: w.lvl, kcal: estimate(w.type, min, km, w.lvl), time: nowTime(), wo: w.id });
      return true;
    }
    return false;
  }

  function onInput(e) {
    const t = e.target;
    if (t.id === 'aMin' || t.id === 'aKm' || t.id === 'aHr') { updateEstimate(); return true; }
    if (t.id === 'aElev') return true;
    if (t.id === 'oName') { if (cur && cur.oneSec == null && /plank|hold|isometr|wall sit|sedia al muro|tenuta/i.test(t.value)) { keepOne(); cur.oneSec = true; render(); const n = $('#oName'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } return true; } if (e.type !== 'input') return true; cur.oName = t.value; const sg = $('#oSug'); if (sg) sg.innerHTML = oxSugHtml(); oneLive(); return true; }
    if (t.id === 'oS' || t.id === 'oR' || t.id === 'oKg') return true;
    if (t.id === 'aRpe' && window.RUN) {
      cur.rpe = Number(t.value); t.classList.remove('unset');
      const l = $('#aRpeTxt'); if (l) l.textContent = cur.rpe + '/10 · ' + window.RUN.RPE[cur.rpe];
      return true;
    }
    if (t.dataset && t.dataset.sf && cur && cur.sets) {
      const i = Number(t.closest('.set-row').dataset.i);
      cur.sets[i][t.dataset.sf] = t.value;
      if (t.dataset.sf === 'n') { const h = $('#sh' + i); if (h) h.textContent = suggestion(lastFor(t.value)); if (e.type === 'input') { const sx = $('#sx' + i); if (sx) sx.innerHTML = oxRowSug(i, t.value); } }
      updateEstimate();
      return true;
    }
    if (t.id === 'stepIn') return true;
    return false;
  }

  function onSubmit(e) {
    if (e.target.id === 'actForm') {
      e.preventDefault();
      const sets = (cur.sets || []).filter((x) => String(x.n || '').trim()).map((x) => (x.isSec ? { n: String(x.n).trim(), s: num(x.s) || 1, r: 0, kg: 0, sec: num(x.r) || 0 } : { n: String(x.n).trim(), s: num(x.s) || 1, r: num(x.r) || 0, kg: num(x.kg) || 0 }));
      let min = num($('#aMin').value);
      if (!min && sets.length) min = setsMinutes();
      if (!min) { const f = $('#aMin'); if (f) { f.focus(); f.placeholder = 'scrivi i minuti'; } return true; }
      const km = $('#aKm') ? num($('#aKm').value) : 0;
      const name = $('#aName') ? $('#aName').value.trim() : '';
      // record personali battuti con questo allenamento
      const before = records(cur.edit);
      const prs = [];
      sets.forEach((x) => {
        const b = before[key(x.n)];
        if (x.kg > 0 && b && (x.kg > b.kg || (x.kg === b.kg && x.r > b.r))) prs.push(x.n + ' ' + fmt(x.kg, x.kg % 1 ? 1 : 0) + ' kg × ' + x.r);
      });
      const a = { type: cur.type, name: name || (cur.edit && cur.type !== 'altro' ? cur.name : '') || undefined, min, km: km || 0, lvl: cur.lvl, kcal: estimate(cur.type, min, km, cur.lvl), time: $('#aTime').value, replace: !!($('#aReplace') && $('#aReplace').checked) || undefined, sets: sets.length ? sets : undefined };
      if (cur.type === 'corsa') {
        const hr = $('#aHr') ? num($('#aHr').value) : 0, elev = $('#aElev') ? num($('#aElev').value) : 0;
        if (hr) a.hr = hr;
        if (elev) a.elev = elev;
        if (cur.rpe) a.rpe = cur.rpe;
        if (cur.kind) a.kind = cur.kind;
        if (km > 0 && window.RUN && !cur.edit) {
          const up = window.RUN.levelUp(km, min);
          window.RUN.newRecords(km, min).forEach((x) => prs.push(x));
          if (up) prs.unshift('Livello corsa ' + up.n + ' ' + up.icon + ' ' + up.name);
        }
      }
      saveAct(a, prs);
      return true;
    }
    if (e.target.id === 'oneForm') { e.preventDefault(); saveOne(); return true; }
    if (e.target.id === 'stepForm') {
      e.preventDefault();
      setSteps(num($('#stepIn').value));
      A().closeSheet();
      return true;
    }
    return false;
  }

  /* ---------------- Modifica di un'attività già registrata ---------------- */
  function openEdit(id) {
    const day = A().getDay(A().viewKey());
    const x = (day.acts || []).find((a) => a.id === id); if (!x) return;
    open('form', {
      edit: x.id, type: TYPES[x.type] ? x.type : 'altro', lvl: x.lvl != null ? x.lvl : 1, name: x.name || '',
      sets: x.sets ? x.sets.map((s) => (num(s.sec) ? { n: s.n, s: s.s, r: s.sec, kg: '', isSec: true } : Object.assign({}, s))) : null, min: x.min, km: x.km || '', time: x.time || '',
      replace: day.workoutReplaced === x.id, hr: x.hr || '', elev: x.elev || '', rpe: x.rpe || 0, kind: x.kind || '',
    });
  }

  /* ---------------- Un esercizio singolo ---------------- */
  function exTip(n) {
    const k = String(n || '').trim().toLowerCase(); if (!k) return '';
    const all = Object.assign({}, D.EX_TIPS || {}, (window.ABS && window.ABS.TIPS) || {});
    const hit = Object.keys(all).find((x) => x.toLowerCase() === k) || Object.keys(all).find((x) => k.includes(x.toLowerCase()) || x.toLowerCase().includes(k));
    return hit ? all[hit] : '';
  }
  function exNames() {
    const set = new Set(EX_NAMES);
    Object.keys(D.EX_TIPS || {}).forEach((n) => { if (!/^Ripetuta|^Corsa|^Riscaldamento|^Defaticamento|^Stretching|^Camminata/.test(n)) set.add(n); });
    Object.keys((window.ABS && window.ABS.TIPS) || {}).forEach((n) => set.add(n));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }
  /* Menu di scelta esercizio: libreria (per gruppo), recenti e altri nomi noti */
  const oxNorm = (s) => (window.SCHEDE_CALC ? window.SCHEDE_CALC.norm(s) : String(s || '').toLowerCase());
  function oxRecent() {
    const seen = new Map();
    (A().allDays() || []).slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((d) => (d.acts || []).forEach((a) => (a.sets || []).forEach((x) => {
      const n = String(x.n || '').trim(); if (n && !seen.has(oxNorm(n))) seen.set(oxNorm(n), n);
    })));
    return Array.from(seen.values()).slice(0, 8);
  }
  function oxLib() { return window.EXLIB ? window.EXLIB.EXERCISES : []; }
  function oxOthers() {
    const lib = new Set(); oxLib().forEach((e) => [e.n].concat(e.alt || []).forEach((n) => lib.add(oxNorm(n))));
    return exNames().filter((n) => !lib.has(oxNorm(n)));
  }
  // voci: { n, sub, id? }
  function oxItems(tab) {
    const L = window.EXLIB;
    if (tab === 'rec') return oxRecent().map((n) => ({ n, sub: 'Usato di recente' }));
    if (tab === 'altri') return oxOthers().map((n) => ({ n, sub: '' }));
    return oxLib().filter((e) => e.g === tab).map((e) => ({ n: e.n, sub: L.MUSCLES[e.pri] + ' · ' + e.eq.map((k) => L.EQUIP[k]).join(', '), id: e.id }));
  }
  function oxTabs() {
    const L = window.EXLIB; const t = [];
    if (oxRecent().length) t.push(['rec', 'Recenti']);
    if (L) Object.keys(L.GROUPS).forEach((k) => t.push([k, L.GROUPS[k].label]));
    t.push(['altri', 'Altri']);
    return t;
  }
  function oxBtn(it, row) {
    return '<li><button type="button" class="ox-item" data-ax="ox-pick" data-n="' + esc(it.n) + '"' + (it.id ? ' data-id="' + esc(it.id) + '"' : '') + (row != null ? ' data-i="' + row + '"' : '') + '><b>' + esc(it.n) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</button></li>';
  }
  function oxMenuHtml(row) {
    const tabs = oxTabs();
    if (!tabs.some((t) => t[0] === cur.oTab)) cur.oTab = tabs[0][0];
    const r = row != null ? ' data-i="' + row + '"' : '';
    return '<div class="ox-menu" id="oxMenu"' + r + '><div class="ox-tabs" role="tablist">' + tabs.map(([k, l]) => '<button type="button" role="tab" class="ox-tab" data-ax="ox-tab" data-v="' + k + '"' + r + ' aria-selected="' + (cur.oTab === k) + '">' + l + '</button>').join('') + '</div>' +
      '<ul class="ox-list">' + oxItems(cur.oTab).map((it) => oxBtn(it, row)).join('') + '</ul></div>';
  }
  // suggerimenti mentre scrivi (o recenti a campo vuoto)
  function oxSugHtml() {
    if (cur.oMenu) return '';
    const q = oxNorm(cur.oName || '');
    if (!q) {
      const r = oxRecent().slice(0, 5);
      return r.length ? '<div class="ox-chips"><span>Recenti</span>' + r.map((n) => '<button type="button" class="ox-chip" data-ax="ox-pick" data-n="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>' : '';
    }
    const out = oxMatches(q);
    return out.length ? '<ul class="ox-list ox-list-sug">' + out.slice(0, 6).map((it) => oxBtn(it)).join('') + '</ul>' : '';
  }
  function oxMatches(q) {
    const words = q.split(' ');
    const pool = oxLib().map((e) => ({ n: e.n, id: e.id, sub: window.EXLIB.GROUPS[e.g].label, h: oxNorm([e.n, window.EXLIB.GROUPS[e.g].label, window.EXLIB.MUSCLES[e.pri]].concat(e.alt || []).join(' ')) }))
      .concat(oxOthers().concat(oxRecent()).map((n) => ({ n, sub: '', h: oxNorm(n) })));
    const seen = new Set(); const out = [];
    pool.forEach((it) => { const k = oxNorm(it.n); if (seen.has(k) || k === q) return; if (words.every((w) => it.h.includes(w))) { seen.add(k); out.push(it); } });
    out.sort((a, b) => (oxNorm(a.n).startsWith(q) ? 0 : 1) - (oxNorm(b.n).startsWith(q) ? 0 : 1));
    return out;
  }
  function oxRowSug(i, v) {
    const q = oxNorm(v); if (!q || cur.oxRow === i) return cur.oxRow === i ? oxMenuHtml(i) : '';
    const out = oxMatches(q);
    return out.length ? '<ul class="ox-list ox-list-sug">' + out.slice(0, 5).map((it) => oxBtn(it, i)).join('') + '</ul>' : '';
  }
  // scelta per una riga del modulo palestra
  function oxPickRow(i, n, id) {
    keepForm();
    const x = cur.sets[i]; if (!x) return;
    const ex = id && window.EXLIB ? window.EXLIB.byId(id) : (window.EXLIB ? window.EXLIB.EXERCISES.find((e) => oxNorm(e.n) === oxNorm(n)) : null);
    x.n = n;
    if (ex) {
      x.isSec = !!ex.t;
      if (!x.s) x.s = ex.s;
      if (!x.r) { const f = parseInt(String(ex.r), 10); if (f) x.r = f; }
    }
    cur.oxRow = null; render(); updateEstimate();
    const r = document.querySelector('.set-row[data-i="' + i + '"] [data-sf="kg"]');
    if (r && !x.isSec && !r.value) r.focus();
  }
  function oxPick(n, id) {
    keepOne();
    cur.oName = n; cur.oMenu = false;
    const ex = id && window.EXLIB ? window.EXLIB.byId(id) : (window.EXLIB ? window.EXLIB.EXERCISES.find((e) => oxNorm(e.n) === oxNorm(n)) : null);
    if (ex) {
      cur.oneSec = !!ex.t; cur.oS = ex.s;
      const first = parseInt(String(ex.r), 10); if (first) cur.oR = String(first);
    }
    render();
    const f = $('#oR'); if (f && !f.value) f.focus();
  }

  function keepOne() {
    const v = (id) => ($('#' + id) ? $('#' + id).value : undefined);
    if ($('#oName')) cur.oName = v('oName'); if ($('#oS')) cur.oS = v('oS'); if ($('#oR')) cur.oR = v('oR'); if ($('#oKg')) cur.oKg = v('oKg');
  }
  function oneHtml() {
    const sec = !!cur.oneSec;
    const day = A().getDay(A().viewKey());
    const extra = (day.acts || []).find((a) => a.one);
    return '<div class="sheet-head"><div><h3>Aggiungi un esercizio</h3><p class="muted">Solo quello che hai fatto: si somma agli esercizi extra di oggi</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<form class="ev-form" id="oneForm">' +
      '<div class="ox-wrap"><input type="search" id="oName" name="ox-esercizio" placeholder="Esercizio (es. Plank, Squat, Panca piana)" required maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" aria-label="Esercizio" value="' + esc(cur.oName || '') + '">' +
      '<button type="button" class="ox-open' + (cur.oMenu ? ' on' : '') + '" data-ax="ox-menu" aria-expanded="' + !!cur.oMenu + '">' + (cur.oMenu ? 'Chiudi' : 'Elenco') + '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (cur.oMenu ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6') + '"/></svg></button></div>' +
      '<div id="oSug" class="ox-sug">' + oxSugHtml() + '</div>' +
      (cur.oMenu ? oxMenuHtml() : '') +
      '<div class="seg" id="oMode">' + [['rep', 'Ripetizioni'], ['sec', 'Secondi']].map(([k, l]) => '<button type="button" data-ax="one-mode" data-v="' + k + '" aria-checked="' + ((k === 'sec') === sec) + '">' + l + '</button>').join('') + '</div>' +
      '<div class="form-grid' + (sec ? ' fg-2' : '') + '">' +
      '<label class="field field-big"><span>Serie</span><input type="number" inputmode="numeric" min="1" max="20" id="oS" value="' + esc(cur.oS || 3) + '"></label>' +
      '<label class="field field-big"><span>' + (sec ? 'Secondi' : 'Ripetizioni') + '</span><input type="number" inputmode="numeric" min="1" id="oR" value="' + esc(cur.oR || '') + '" placeholder="' + (sec ? '45' : '10') + '" required></label>' +
      (sec ? '' : '<label class="field field-big"><span>Kg <small>facoltativo</small></span><input type="number" inputmode="decimal" min="0" step="0.5" id="oKg" value="' + esc(cur.oKg || '') + '" placeholder="–"></label>') +
      '</div><div id="oLive" class="one-live"></div>' +
      '<button class="btn btn-accent btn-block" type="submit">＋ Aggiungi a oggi</button></form>' +
      (extra && extra.sets && extra.sets.length ? '<p class="hint small">Già fatti oggi: ' + extra.sets.map((x) => esc(x.n) + ' ' + setTxt(x)).join(' · ') + '</p>' : '') +
      '<p class="hint small">Vuoi registrare un allenamento intero? Usa "＋ Attività". Per correggere un esercizio già salvato tocca "modifica" sotto le attività.</p>';
  }
  function setTxt(x) { return (num(x.s) || 1) + '×' + (num(x.sec) ? num(x.sec) + '″' : (num(x.r) || 0)) + (num(x.kg) ? ' · ' + fmt(num(x.kg), num(x.kg) % 1 ? 1 : 0) + ' kg' : ''); }
  function oneLive() {
    const box = $('#oLive'); if (!box) return;
    const n = $('#oName') ? $('#oName').value.trim() : '';
    if (!n) { box.innerHTML = ''; return; }
    const tip = exTip(n), sug = suggestion(lastFor(n));
    const demo = window.EXMOVES ? window.EXMOVES.button(n, '', tip) : '';
    box.innerHTML = (tip || sug || demo) ? '<div class="one-card">' + (demo ? '<div class="one-demo">' + demo + '</div>' : '') + '<div>' + (tip ? '<p>💡 ' + esc(tip) + '</p>' : '') + (sug ? '<p class="muted">📈 ' + esc(sug) + '</p>' : '') + '</div></div>' : '';
  }
  function saveOne() {
    keepOne();
    const n = String(cur.oName || '').trim(); if (!n) return;
    const s = Math.max(1, Math.round(num(cur.oS) || 1)), r = Math.round(num(cur.oR)), kg = cur.oneSec ? 0 : num(cur.oKg);
    if (!r) { const f = $('#oR'); if (f) f.focus(); return; }
    const set = cur.oneSec ? { n, s, r: 0, kg: 0, sec: r } : { n, s, r, kg };
    const day = A().getDay(A().viewKey());
    day.acts = day.acts || [];
    let act = day.acts.find((a) => a.one);
    const prs = [];
    if (kg > 0) { const b = records()[key(n)]; if (b && (kg > b.kg || (kg === b.kg && r > b.r))) prs.push(n + ' ' + fmt(kg, kg % 1 ? 1 : 0) + ' kg × ' + r); }
    if (!act) { act = { id: Date.now().toString(36), type: 'corpo', name: 'Esercizi extra', one: true, lvl: 1, sets: [], min: 0, km: 0, kcal: 0, time: nowTime() }; day.acts.push(act); }
    act.sets.push(set);
    if (act.sets.some((x) => num(x.kg) > 0)) act.type = 'palestra';
    // minuti: tempo di lavoro + recupero per ogni serie
    act.min = Math.max(2, Math.round(act.sets.reduce((t, x) => t + (num(x.s) || 1) * ((num(x.sec) ? num(x.sec) / 60 : 0.6) + 1.2), 0)));
    act.kcal = estimate(act.type, act.min, 0, act.lvl);
    if (prs.length) act.prs = (act.prs || 0) + prs.length;
    A().saveDay(day);
    A().closeSheet();
    if (prs.length) A().celebrate('🏆 Nuovo record! ' + prs.join(' · '), true);
    else { A().playCheck('forza'); A().toast('💪 ' + n + ' ' + setTxt(set) + ' aggiunto', 'var(--forza)', 2200); }
  }

  // Invio nel campo "numero esatto" dei passi = Salva
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target || e.target.id !== 'stepQuick') return;
    e.preventDefault();
    const b = document.querySelector('[data-ax="step-set"]'); if (b) b.click();
  });
  window.ACT = { TYPES, ACT_TIPS, renderCard, open, onClick, onInput, onSubmit, burned, stepGoal, estimate };
})();
