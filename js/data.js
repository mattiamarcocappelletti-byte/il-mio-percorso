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
      { id: 'colazione', name: 'Colazione', time: '07:30', icon: '☀️', detail: 'Yogurt greco con fiocchi d\'avena, frutti di bosco e caffè senza zucchero' },
      { id: 'spuntino', name: 'Spuntino', time: '10:30', icon: '🍏', detail: 'Un frutto + 15 g di frutta secca' },
      { id: 'pranzo', name: 'Pranzo', time: '13:00', icon: '🥗', detail: '70 g di cereali integrali, proteine magre e verdure a volontà' },
      { id: 'merenda', name: 'Merenda', time: '16:30', icon: '🥛', detail: 'Yogurt bianco oppure un frutto' },
      { id: 'cena', name: 'Cena', time: '20:00', icon: '🐟', detail: 'Pesce, uova o legumi con verdure e una fetta di pane integrale' },
    ],
    kitchenClose: '21:30',
    workoutTime: '18:30',
    notify: { enabled: false, meals: true, workout: true, kitchen: true },
    theme: 'auto',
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
  function dayStats(day, settings, date) {
    day = day || emptyDay(dateKey(date));
    const meals = settings.meals;
    const mealsDone = meals.filter((m) => day.meals && day.meals[m.id]).length;
    const rulesDone = (day.rules && day.rules.sweets ? 1 : 0) + (day.rules && day.rules.kitchen ? 1 : 0);
    const water = Math.min(8, day.water || 0);
    const plan = planFor(date);
    const exDone = plan.exercises.filter((_, i) => day.exercises && day.exercises[i]).length;
    const exTotal = plan.exercises.length;
    const units = meals.length + 2 + 2 + 4;
    const done = mealsDone + rulesDone + (water / 8) * 2 + (exDone / exTotal) * 4;
    const pct = Math.round((done / units) * 100);
    const workoutDone = exDone === exTotal;
    const km = parseFloat(String((day.run && day.run.km) || '').replace(',', '.')) || 0;
    const touched = mealsDone + rulesDone + water + exDone > 0;
    return { pct, mealsDone, rulesDone, water, exDone, exTotal, workoutDone, type: plan.type, km, touched };
  }

  /* ---- Promemoria ---- */
  function reminderList(settings, date) {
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
    for (const r of reminderList(settings, now)) {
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
    MANTRAS, CHEERS, WATER_CHEERS, DEFAULT_SETTINGS, PLANS,
    pad, dateKey, parseKey, mantraFor, planFor, timeToMin, minToTime, emptyDay, dayStats,
    reminderList, checkReminders,
  };
})(typeof self !== 'undefined' ? self : window);
