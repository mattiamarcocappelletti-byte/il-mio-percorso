/* Dati statici e logica condivisa (pagina + service worker). */
(function (root) {
  'use strict';

  const MANTRAS = [
    'Un passo alla volta, ma ogni giorno.',
    'La costanza batte la motivazione.',
    'Non devi essere perfetto, devi esserci.',
    'Il corpo ascolta quello che la mente ripete.',
    'Oggi semino, domani raccolgo.',
    'Piccole scelte, grandi cambiamenti.',
    'Fatto è meglio di perfetto.',
    'Sono più forte delle mie scuse.',
    'Respira, parti, continua.',
    'Ogni goccia di sudore è un investimento.',
    'La disciplina è amore per me stesso.',
    'Il mio unico avversario è chi ero ieri.',
    'Lento è comunque più veloce di fermo.',
    'Mi nutro per stare bene, non per riempire un vuoto.',
    'Quando è dura, sto diventando più forte.',
    'Ogni giorno conta, anche questo.',
    'Ho scelto questo percorso: lo onoro.',
    'Energia dentro, energia fuori.',
    'Un sì a me stesso alla volta.',
    'Il traguardo è la strada.',
  ];

  const CHEERS = [
    'Grande! Un mattone in più. 🧱',
    'Così si fa! 🔥',
    'Spuntato! Il futuro te ne è grato. ✨',
    'Vai così, stai costruendo l\'abitudine. 💪',
    'Un passo avanti, sempre. 👣',
    'Bellissimo! Continua a spingere. 🚀',
    'Ottima scelta! 🌱',
    'Fatto! Sei sulla strada giusta. 🛤️',
    'Che energia! ⚡',
    'Una vittoria piccola è comunque una vittoria. 🏅',
    'Costanza = risultati. 📈',
    'Stai mantenendo la promessa a te stesso. 🤝',
  ];

  const WATER_CHEERS = ['Glu glu! 💧', 'Idratazione al top! 💦', 'Bevi e brilla. 💧', 'Un bicchiere in più! 🥤'];

  const DEFAULT_SETTINGS = {
    meals: [
      { id: 'colazione', name: 'Colazione', time: '07:30', icon: '☀️', detail: 'Latticini o proteine, cereali integrali e frutta. Caffè o tè senza zucchero' },
      { id: 'spuntino', name: 'Spuntino', time: '10:30', icon: '🍏', detail: 'Un frutto e una manciata di frutta secca' },
      { id: 'pranzo', name: 'Pranzo', time: '13:00', icon: '🥗', detail: 'Carboidrati integrali, proteine magre, verdure a volontà e un filo d\'olio' },
      { id: 'merenda', name: 'Merenda', time: '16:30', icon: '🥛', detail: 'Uno yogurt o un frutto' },
      { id: 'cena', name: 'Cena', time: '20:00', icon: '🐟', detail: 'Pesce, carne bianca, uova o legumi con verdure e poco pane integrale' },
    ],
    kitchenClose: '21:30',
    workoutTime: '18:30',
    notify: { enabled: false, meals: true, workout: true, kitchen: true, events: true },
    theme: 'auto',
    palette: 'viola',
  };

  // type: forza | corsa | riposo
  const PLANS = {
    1: { type: 'forza', title: 'Forza A', subtitle: 'Spinta + core', exercises: [
      { name: 'Piegamenti', sets: '3×10' },
      { name: 'Pike push-up', sets: '3×8' },
      { name: 'Dip alla sedia', sets: '3×10' },
      { name: 'Plank', sets: '3×40"' },
      { name: 'Dead bug', sets: '3×10 per lato' },
      { name: 'Mountain climber', sets: '3×20' },
    ] },
    2: { type: 'corsa', title: 'Corsa facile', subtitle: '30 minuti a ritmo da conversazione', run: true, exercises: [
      { name: 'Riscaldamento: camminata veloce', sets: '5\'' },
      { name: 'Corsa facile', sets: '30\'' },
      { name: 'Stretching', sets: '5\'' },
    ] },
    3: { type: 'forza', title: 'Forza B', subtitle: 'Gambe', exercises: [
      { name: 'Squat', sets: '4×12' },
      { name: 'Affondi alternati', sets: '3×10 per gamba' },
      { name: 'Ponte glutei', sets: '3×15' },
      { name: 'Stacco rumeno', sets: '3×12' },
      { name: 'Calf raise', sets: '3×20' },
      { name: 'Wall sit', sets: '3×40"' },
    ] },
    4: { type: 'corsa', title: 'Intervalli', subtitle: '6×(1\' veloce + 2\' lento)', run: true, exercises: [
      { name: 'Riscaldamento: corsa lenta', sets: '10\'' },
      { name: 'Ripetuta 1', sets: '1\' veloce + 2\' lento' },
      { name: 'Ripetuta 2', sets: '1\' veloce + 2\' lento' },
      { name: 'Ripetuta 3', sets: '1\' veloce + 2\' lento' },
      { name: 'Ripetuta 4', sets: '1\' veloce + 2\' lento' },
      { name: 'Ripetuta 5', sets: '1\' veloce + 2\' lento' },
      { name: 'Ripetuta 6', sets: '1\' veloce + 2\' lento' },
      { name: 'Defaticamento', sets: '5\'' },
    ] },
    5: { type: 'forza', title: 'Forza C', subtitle: 'Tirata + core', exercises: [
      { name: 'Rematore con manubri/zaino', sets: '4×10' },
      { name: 'Rematore inverso al tavolo', sets: '3×8' },
      { name: 'Superman', sets: '3×12' },
      { name: 'Curl bicipiti', sets: '3×12' },
      { name: 'Plank laterale', sets: '3×30" per lato' },
      { name: 'Hollow hold', sets: '3×20"' },
    ] },
    6: { type: 'corsa', title: 'Lungo', subtitle: '45 minuti continui, ritmo facile', run: true, exercises: [
      { name: 'Riscaldamento: camminata veloce', sets: '5\'' },
      { name: 'Corsa lunga', sets: '45\'' },
      { name: 'Stretching', sets: '10\'' },
    ] },
    0: { type: 'riposo', title: 'Riposo attivo', subtitle: 'Recupera e muoviti dolcemente', exercises: [
      { name: 'Camminata', sets: '30–40\'' },
      { name: 'Mobilità articolare', sets: '10\'' },
      { name: 'Stretching / foam roller', sets: '10\'' },
    ] },
  };

  // Consigli di esecuzione per ogni esercizio del programma (recupero e variante facile)
  const EX_TIPS = {
    'Piegamenti': 'Corpo dritto come una tavola, petto quasi a terra · più facile: sulle ginocchia · recupero 60"',
    'Pike push-up': 'Sedere in alto a V, porta la testa verso il pavimento: lavora le spalle · recupero 60"',
    'Dip alla sedia': 'Mani sul bordo, gomiti indietro e non aperti, scendi a 90° · recupero 60"',
    'Plank': 'Gomiti sotto le spalle, addome e glutei stretti, non far cadere il bacino · recupero 30"',
    'Dead bug': 'Schiena bassa incollata a terra, braccio e gamba opposti scendono lenti · recupero 30"',
    'Mountain climber': 'Posizione da piegamento, ginocchia al petto alternate e veloci · recupero 45"',
    'Squat': 'Piedi larghi come le spalle, sedere indietro, talloni a terra, ginocchia in linea con le punte · recupero 90"',
    'Affondi alternati': 'Passo lungo, ginocchio dietro sfiora il pavimento, busto dritto · recupero 60"',
    'Ponte glutei': 'Spingi coi talloni, stringi i glutei in alto per 1 secondo · recupero 45"',
    'Stacco rumeno': 'Ginocchia appena piegate, porta il sedere indietro con la schiena dritta (zaino o manubri) · recupero 90"',
    'Calf raise': 'Su un gradino, sali piano sulle punte e scendi lento sotto il livello · recupero 30"',
    'Wall sit': 'Schiena al muro, cosce parallele al pavimento, respira · recupero 45"',
    'Rematore con manubri/zaino': 'Busto inclinato e schiena dritta, tira verso l\'ombelico stringendo le scapole · recupero 75"',
    'Rematore inverso al tavolo': 'Sotto un tavolo robusto, corpo dritto, tira il petto verso il bordo · recupero 75"',
    'Superman': 'A pancia in giù, solleva braccia e gambe insieme e tieni 2 secondi · recupero 45"',
    'Curl bicipiti': 'Gomiti fermi ai fianchi, sali e scendi lento (bottiglie o zaino) · recupero 45"',
    'Plank laterale': 'Gomito sotto la spalla, corpo in linea, bacino alto · più facile: ginocchia a terra',
    'Hollow hold': 'Schiena bassa a terra, braccia e gambe tese sollevate a banana · più facile: ginocchia piegate',
    'Riscaldamento: camminata veloce': 'Passo svelto e braccia che si muovono: scalda le articolazioni',
    'Riscaldamento: corsa lenta': 'Ritmo molto facile, devi riuscire a parlare',
    'Corsa facile': 'Ritmo da conversazione (zona 2): se hai il fiatone rallenta',
    'Corsa lunga': 'Parti piano e resta facile fino alla fine: conta il tempo, non la velocità',
    'Ripetuta 1': 'Veloce = 8 su 10 di sforzo, lento = corsetta o camminata per recuperare',
    'Defaticamento': 'Corsa lentissima o camminata per far scendere il cuore',
    'Stretching': 'Polpacci, cosce, glutei e schiena: 30" per posizione senza molleggiare',
    'Camminata': 'All\'aperto se puoi: passo tranquillo, anche dopo pranzo',
    'Mobilità articolare': 'Cerchi con collo, spalle, anche, caviglie: 10 per lato',
    'Stretching / foam roller': 'Rilassa le gambe dopo la settimana: 30-60" per zona',
  };
  const WARM = {
    forza: { pre: { name: 'Riscaldamento', sets: '5\'', tip: 'Jumping jack, cerchi con le braccia, 10 squat lenti e 10 piegamenti facili' },
      post: { name: 'Stretching finale', sets: '5\'', tip: 'Petto, spalle, cosce e schiena: 30" per posizione, respira lento' } },
  };
  Object.keys(PLANS).forEach((k) => {
    const p = PLANS[k];
    p.exercises.forEach((e) => { e.tip = EX_TIPS[e.name] || (/^Ripetuta/.test(e.name) ? EX_TIPS['Ripetuta 1'] : ''); });
    if (WARM[p.type]) { p.warm = WARM[p.type].pre; p.cool = WARM[p.type].post; }
  });

  const EVENT_TYPES = {
    gara: { emoji: '🏅', label: 'Gara' },
    extra: { emoji: '💪', label: 'Allenamento extra' },
    visita: { emoji: '🩺', label: 'Visita / check' },
    pesata: { emoji: '⚖️', label: 'Pesata / misure' },
    obiettivo: { emoji: '🎯', label: 'Obiettivo' },
    sgarro: { emoji: '🍕', label: 'Sgarro day' },
    altro: { emoji: '📌', label: 'Altro' },
  };

  const METRICS = {
    valid: 'giorni validi',
    streak: 'giorni di serie (record)',
    perfect: 'giorni perfetti',
    workouts: 'allenamenti',
    km: 'km corsi',
    acts: 'attività extra',
    points: 'punti',
    steps: 'passi',
  };

  const DEFAULT_REWARDS = [
    { id: 'sgarro', emoji: '🍕', name: 'Sgarro day', metric: 'valid', target: 10, repeat: true, cheat: true },
    { id: 'gelato', emoji: '🍦', name: 'Gelato senza sensi di colpa', metric: 'streak', target: 14, repeat: false },
    { id: 'scarpe', emoji: '👟', name: 'Scarpe da corsa nuove', metric: 'km', target: 100, repeat: false },
    { id: 'abbigliamento', emoji: '👕', name: 'Completo sportivo nuovo', metric: 'perfect', target: 30, repeat: false },
    { id: 'massaggio', emoji: '💆', name: 'Massaggio rilassante', metric: 'workouts', target: 50, repeat: false },
    { id: 'smartwatch', emoji: '⌚', name: 'Smartwatch', metric: 'valid', target: 365, repeat: false },
  ];

  const WORKOUT_PITCH = {
    forza: 'Tra un\'ora si alza ferro (o corpo libero)! Prepara acqua e playlist. 💪',
    corsa: 'Tra un\'ora si corre! Scarpe pronte e via. 👟',
    riposo: 'Tra un\'ora: muoviti con dolcezza, il recupero fa crescere. 🧘',
  };

  const MEAL_PITCH = {
    colazione: 'Buongiorno! Una colazione vera accende la giornata.',
    spuntino: 'Piccola pausa, grande energia.',
    pranzo: 'È ora di ricaricare: piatto colorato, mente leggera.',
    merenda: 'Merenda furba e arrivi a cena senza fame da lupo.',
    cena: 'Cena leggera, sonno migliore.',
  };

  function pad(n) { return String(n).padStart(2, '0'); }
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  function dayOfYear(d) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000); }
  function mantraFor(d) { return MANTRAS[dayOfYear(d) % MANTRAS.length]; }
  function planFor(d) { return PLANS[d.getDay()]; }
  function timeToMin(t) { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; }
  function minToTime(m) { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }

  function emptyDay(key) {
    return { date: key, meals: {}, rules: { sweets: false, kitchen: false }, water: 0, exercises: {}, run: { km: '', min: '' } };
  }

  /* Percentuale di completamento: dieta 60% (pasti, regole, acqua), allenamento 40%. */
  function dayStats(day, settings, date, opts) {
    day = day || emptyDay(dateKey(date));
    const meals = settings.meals;
    const mealsDone = meals.filter((m) => day.meals && day.meals[m.id]).length;
    // pasto saltato per scelta: vale mezzo, intero se a fine giornata le calorie sono nel range
    const mealsSkipped = meals.filter((m) => day.skipped && day.skipped[m.id] && !(day.meals && day.meals[m.id])).length;
    const rulesDone = (day.rules && day.rules.sweets ? 1 : 0) + (day.rules && day.rules.kitchen ? 1 : 0);
    // obiettivo acqua: quello salvato nel giorno; i giorni vecchi avevano 8 bicchieri
    const waterGoal = day.waterGoal || (Array.isArray(day.glasses) ? day.glasses.length : day.water ? 8 : settings.waterGoalNow || 8);
    const water = Math.min(waterGoal, day.water || 0);
    const plan = planFor(date);
    const exTotal = plan.exercises.length;
    // un'attività registrata "al posto dell'allenamento" vale come allenamento completo
    const replaced = !!(day.workoutReplaced && (day.acts || []).some((a) => a.id === day.workoutReplaced));
    const exDone = replaced ? exTotal : plan.exercises.filter((_, i) => day.exercises && day.exercises[i]).length;
    const units = meals.length + 2 + 2 + 4;
    const done = mealsDone + mealsSkipped * (opts && opts.skipFull ? 1 : 0.5) + rulesDone + (water / waterGoal) * 2 + (exDone / exTotal) * 4;
    const pct = Math.round((done / units) * 100);
    const workoutDone = exDone === exTotal;
    const actKm = (day.acts || []).filter((a) => a.type === 'corsa').reduce((t, a) => t + (Number(a.km) || 0), 0);
    const km = (parseFloat(String((day.run && day.run.km) || '').replace(',', '.')) || 0) + actKm;
    const cheat = !!day.cheat;
    const touched = mealsDone + mealsSkipped + rulesDone + water + exDone > 0 || cheat || (day.acts || []).length > 0 || (day.steps || 0) > 0;
    // uno sgarro day riscattato salva la serie anche sotto l'80%
    const valid = pct >= 80 || cheat;
    return { replaced, acts: (day.acts || []).length, steps: day.steps || 0, pct, grade: touched ? gradeFor(pct) : null, mood: day.mood || 0, mealsDone, mealsSkipped, skipFull: !!(opts && opts.skipFull), rulesDone, water, waterGoal, exDone, exTotal, workoutDone, type: plan.type, km, touched, cheat, valid };
  }

  /* Voto della giornata, in decimi come a scuola (mezzi voti compresi) */
  const MOODS = [
    { v: 1, e: '😫', t: 'Dura' }, { v: 2, e: '😕', t: 'Così così' }, { v: 3, e: '😐', t: 'Normale' },
    { v: 4, e: '🙂', t: 'Bene' }, { v: 5, e: '🤩', t: 'Alla grande' },
  ];
  function gradeFor(pct) { return gradeFromScore(pct / 10, pct >= 100); }
  function gradeFromScore(score, lode) {
    const v = Math.max(4, Math.min(10, Math.round(score * 2) / 2));
    const pct = lode || (v >= 10 && score >= 10) ? 100 : v * 10 - 1;
    const label = pct >= 100 ? 'Lode 🏆' : v >= 9 ? 'Ottimo' : v >= 8 ? 'Distinto' : v >= 7 ? 'Buono' : v >= 6 ? 'Sufficiente' : 'Si recupera 💪';
    const short = pct >= 100 ? 'lode' : v >= 9 ? 'ottimo' : v >= 8 ? 'distinto' : v >= 7 ? 'buono' : v >= 6 ? 'suff.' : 'dai!';
    const txt = (Math.floor(v) + (v % 1 ? '½' : ''));
    return { v, txt, label, short };
  }

  /* ---- Promemoria ---- */
  function reminderList(settings, date, events) {
    const list = [];
    const n = settings.notify || {};
    const mantra = mantraFor(date);
    if (n.meals) {
      settings.meals.forEach((m) => {
        list.push({
          id: 'meal-' + m.id, at: timeToMin(m.time),
          title: (m.icon || '🍽️') + ' ' + m.name + ' · ' + m.time,
          body: (MEAL_PITCH[m.id] || 'È il momento del tuo pasto.') + '\n' + m.detail + '\n✨ ' + mantra,
        });
      });
    }
    if (n.kitchen) {
      list.push({ id: 'kitchen', at: timeToMin(settings.kitchenClose), title: '🔒 Cucina chiusa', body: 'Da adesso si chiude la cucina: domani ti ringrazierai.\n✨ ' + mantra });
    }
    if (n.workout) {
      const p = planFor(date);
      list.push({
        id: 'workout', at: timeToMin(settings.workoutTime) - 60,
        title: (p.type === 'corsa' ? '🏃 ' : p.type === 'forza' ? '🏋️ ' : '🧘 ') + p.title + ' alle ' + settings.workoutTime,
        body: WORKOUT_PITCH[p.type] + '\n' + p.subtitle + '\n✨ ' + mantra,
      });
    }
    if (n.events !== false && events) {
      const key = dateKey(date);
      events.filter((e) => e.date === key).forEach((e) => {
        const t = EVENT_TYPES[e.type] || EVENT_TYPES.altro;
        const at = e.time ? timeToMin(e.time) - 60 : 8 * 60;
        list.push({
          id: 'event-' + e.id, at,
          title: t.emoji + ' ' + (e.time ? 'Tra un\'ora: ' : 'Oggi: ') + e.title,
          body: (e.note ? e.note + '\n' : '') + (e.type === 'gara' ? 'È il tuo momento: hai fatto il lavoro, ora goditela! 🏁' : 'Segnato in calendario: ci sei!') + '\n✨ ' + mantra,
        });
      });
    }
    return list;
  }

  const WINDOW_MIN = 45; // una notifica in ritardo oltre 45' non ha più senso

  async function checkReminders(show) {
    const DB = root.DB;
    const settings = Object.assign({}, DEFAULT_SETTINGS, await DB.getKV('settings', {}));
    if (!settings.notify || !settings.notify.enabled) return 0;
    const now = new Date();
    const key = dateKey(now);
    const sentKey = 'sent-' + key;
    const sent = await DB.getKV(sentKey, []);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    let count = 0;
    const events = await DB.getKV('events', []);
    for (const r of reminderList(settings, now, events)) {
      if (sent.includes(r.id)) continue;
      if (nowMin >= r.at && nowMin - r.at <= WINDOW_MIN) {
        sent.push(r.id);
        await DB.setKV(sentKey, sent);
        await show(r);
        count++;
      }
    }
    return count;
  }

  root.APP_DATA = {
    EX_TIPS, MANTRAS, CHEERS, WATER_CHEERS, DEFAULT_SETTINGS, PLANS, EVENT_TYPES, METRICS, DEFAULT_REWARDS,
    MOODS, gradeFor, gradeFromScore, pad, dateKey, parseKey, mantraFor, planFor, timeToMin, minToTime, emptyDay, dayStats,
    reminderList, checkReminders,
  };
})(typeof self !== 'undefined' ? self : window);
