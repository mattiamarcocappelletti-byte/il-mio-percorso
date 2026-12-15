/* Tabella alimenti (valori medi per 100 g, peso da crudo) e calcolo delle porzioni. */
(function (root) {
  'use strict';

  // [id, nome, tag, kcal, proteine, carboidrati, grassi, extra]
  // extra: unit = [grammi, 'singolare', 'plurale'], cook = fattore crudo→cotto
  const RAW = [
    // Cereali e carboidrati
    ['pasta_int', 'Pasta integrale', 'carbo', 340, 13, 64, 2.5, { cook: 2.1 }],
    ['pasta', 'Pasta di semola', 'carbo', 355, 12.5, 72, 1.5, { cook: 2.1 }],
    ['riso_basmati', 'Riso basmati', 'carbo', 350, 7.5, 78, 0.6, { cook: 2.6 }],
    ['riso_int', 'Riso integrale', 'carbo', 350, 7.5, 74, 2.5, { cook: 2.5 }],
    ['farro', 'Farro', 'carbo', 335, 15, 67, 2.5, { cook: 2.4 }],
    ['quinoa', 'Quinoa', 'carbo', 368, 14, 64, 6, { cook: 2.7 }],
    ['couscous', 'Cous cous integrale', 'carbo', 360, 12.5, 72, 1.5, { cook: 2.4 }],
    ['pane_int', 'Pane integrale', 'carbo', 245, 9, 45, 3, { unit: [35, 'fetta', 'fette'] }],
    ['patate', 'Patate', 'carbo', 77, 2, 17, 0.1, { unit: [150, 'patata media', 'patate medie'] }],
    ['patate_dolci', 'Patate dolci', 'carbo', 86, 1.6, 20, 0.1, {}],
    ['gallette', 'Gallette di riso', 'carbo', 380, 8, 82, 3, { unit: [8, 'galletta', 'gallette'] }],
    // Colazione
    ['avena', "Fiocchi d'avena", 'colazione', 370, 13, 60, 7, { unit: [10, 'cucchiaio', 'cucchiai'] }],
    ['fette_bisc', 'Fette biscottate integrali', 'colazione', 400, 12, 72, 6, { unit: [10, 'fetta', 'fette'] }],
    ['muesli', 'Muesli senza zuccheri', 'colazione', 365, 10, 62, 6, { unit: [10, 'cucchiaio', 'cucchiai'] }],
    ['pane_int_c', 'Pane integrale tostato', 'colazione', 245, 9, 45, 3, { unit: [35, 'fetta', 'fette'] }],
    ['gallette_c', 'Gallette di riso', 'colazione', 380, 8, 82, 3, { unit: [8, 'galletta', 'gallette'] }],
    // Proteine
    ['pollo', 'Petto di pollo', 'proteine', 110, 23, 0, 1.5, { cook: 0.75 }],
    ['tacchino', 'Petto / fesa di tacchino', 'proteine', 107, 24, 0, 1.2, { cook: 0.75, alt: 'petto di tacchino fesa di tacchino turkey' }],
    ['gamberi', 'Gamberi', 'proteine', 85, 18, 0.5, 1, { cook: 0.85, alt: 'gamberetti mazzancolle' }],
    ['manzo', 'Manzo magro', 'proteine', 120, 21.5, 0, 3.5, { cook: 0.7 }],
    ['salmone', 'Salmone', 'proteine', 185, 20, 0, 12, { cook: 0.8 }],
    ['merluzzo', 'Merluzzo', 'proteine', 80, 18, 0, 0.7, { cook: 0.8 }],
    ['orata', 'Orata / branzino', 'proteine', 120, 20, 0, 4.5, { cook: 0.8 }],
    ['tonno', 'Tonno al naturale', 'proteine', 105, 25, 0, 1, { unit: [80, 'scatoletta', 'scatolette'] }],
    ['uova', 'Uova', 'proteine', 140, 12.5, 0.7, 9.5, { unit: [55, 'uovo', 'uova'], alt: 'uovo' }],
    ['albume', 'Albume', 'proteine', 50, 11, 0.7, 0.2, { unit: [33, 'albume', 'albumi'] }],
    ['lenticchie', 'Lenticchie secche', 'proteine', 325, 23, 52, 1.5, { cook: 2.5 }],
    ['ceci_sc', 'Ceci in scatola', 'proteine', 120, 7, 17, 2.5, { unit: [240, 'scatola', 'scatole'] }],
    ['fagioli_sc', 'Fagioli in scatola', 'proteine', 95, 6.5, 13, 0.5, { unit: [240, 'scatola', 'scatole'] }],
    ['tofu', 'Tofu', 'proteine', 125, 13, 2, 7.5, {}],
    ['bresaola', 'Bresaola', 'proteine', 150, 32, 0, 2, { unit: [10, 'fetta', 'fette'] }],
    ['crudo', 'Prosciutto crudo sgrassato', 'proteine', 145, 28, 0, 3.5, { unit: [15, 'fetta', 'fette'] }],
    ['mozz_light', 'Mozzarella light', 'proteine', 165, 20, 2, 9, { unit: [125, 'mozzarella', 'mozzarelle'] }],
    ['fiocchi_latte', 'Fiocchi di latte', 'proteine', 100, 12, 3, 4.5, { unit: [150, 'vasetto', 'vasetti'] }],
    // Latticini per colazione e merenda
    ['greco0', 'Yogurt greco 0%', 'latticini', 57, 10, 4, 0, { unit: [170, 'vasetto', 'vasetti'] }],
    ['greco2', 'Yogurt greco 2%', 'latticini', 73, 9.5, 3.5, 2, { unit: [170, 'vasetto', 'vasetti'] }],
    ['skyr', 'Skyr', 'latticini', 63, 11, 4, 0.2, { unit: [150, 'vasetto', 'vasetti'] }],
    ['yogurt', 'Yogurt bianco magro', 'latticini', 41, 4.3, 5.6, 0.2, { unit: [125, 'vasetto', 'vasetti'] }],
    ['latte', 'Latte parzialmente scremato', 'latticini', 46, 3.3, 5, 1.6, { unit: [200, 'tazza', 'tazze'] }],
    ['soia', 'Bevanda di soia senza zuccheri', 'latticini', 33, 3.3, 0.6, 1.8, { unit: [200, 'tazza', 'tazze'] }],
    ['fiocchi_latte_c', 'Fiocchi di latte', 'latticini', 100, 12, 3, 4.5, { unit: [150, 'vasetto', 'vasetti'] }],
    ['whey', 'Proteine in polvere (whey)', 'latticini', 380, 78, 6, 5, { unit: [30, 'misurino', 'misurini'] }],
    // Verdure
    ['verdure', 'Verdure miste', 'verdure', 25, 1.5, 4, 0.3, {}],
    ['insalata', 'Insalata mista', 'verdure', 15, 1.5, 2, 0.2, {}],
    ['zucchine', 'Zucchine', 'verdure', 15, 1.3, 1.4, 0.1, {}],
    ['broccoli', 'Broccoli', 'verdure', 33, 3, 4, 0.4, {}],
    ['spinaci', 'Spinaci', 'verdure', 30, 3.4, 3, 0.7, {}],
    ['pomodori', 'Pomodori', 'verdure', 18, 1, 3.5, 0.2, {}],
    ['minestrone', 'Minestrone di verdure', 'verdure', 30, 1.5, 5, 0.3, {}],
    ['carote', 'Carote', 'verdure', 41, 0.9, 7.6, 0.2, { unit: [80, 'carota', 'carote'] }],
    ['peperoni', 'Peperoni', 'verdure', 26, 1, 4.2, 0.3, { unit: [160, 'peperone', 'peperoni'] }],
    ['melanzane', 'Melanzane', 'verdure', 18, 1.1, 2.6, 0.2, {}],
    ['finocchi', 'Finocchi', 'verdure', 15, 1.2, 1, 0.1, { unit: [250, 'finocchio', 'finocchi'] }],
    ['fagiolini', 'Fagiolini', 'verdure', 31, 1.8, 4.5, 0.1, {}],
    ['cavolfiore', 'Cavolfiore', 'verdure', 25, 1.9, 3, 0.3, {}],
    ['asparagi', 'Asparagi', 'verdure', 20, 2.2, 2, 0.1, {}],
    ['funghi', 'Funghi champignon', 'verdure', 22, 3.1, 0.8, 0.3, {}],
    ['cetrioli', 'Cetrioli', 'verdure', 12, 0.7, 1.8, 0.1, { unit: [200, 'cetriolo', 'cetrioli'] }],
    ['rucola', 'Rucola', 'verdure', 25, 2.6, 2, 0.7, {}],
    // Grassi e frutta secca
    ['olio', 'Olio extravergine', 'grassi', 899, 0, 0, 100, { unit: [10, 'cucchiaio', 'cucchiai'] }],
    ['mandorle', 'Mandorle', 'grassi', 603, 22, 5, 52, { unit: [30, 'manciata', 'manciate'] }],
    ['noci', 'Noci', 'grassi', 680, 15, 5, 65, { unit: [5, 'gheriglio', 'gherigli'] }],
    ['burro_arachidi', "Burro d'arachidi 100%", 'grassi', 600, 25, 12, 50, { unit: [15, 'cucchiaio', 'cucchiai'] }],
    ['avocado', 'Avocado', 'grassi', 160, 2, 2, 15, { unit: [140, 'avocado', 'avocado'] }],
    ['parmigiano', 'Parmigiano', 'grassi', 390, 33, 0, 28, { unit: [10, 'cucchiaio', 'cucchiai'] }],
    ['cioccolato85', 'Cioccolato fondente 85%', 'grassi', 600, 10, 19, 46, { unit: [10, 'quadretto', 'quadretti'] }],
    // Frutta
    ['mela', 'Mela', 'frutta', 52, 0.3, 12, 0.2, { unit: [180, 'mela', 'mele'] }],
    ['banana', 'Banana', 'frutta', 90, 1.1, 21, 0.3, { unit: [120, 'banana', 'banane'] }],
    ['bosco', 'Frutti di bosco', 'frutta', 45, 1, 8.5, 0.4, { unit: [125, 'vaschetta', 'vaschette'] }],
    ['kiwi', 'Kiwi', 'frutta', 60, 1.1, 12, 0.5, { unit: [80, 'kiwi', 'kiwi'] }],
    ['arancia', 'Arancia', 'frutta', 45, 0.9, 10, 0.2, { unit: [150, 'arancia', 'arance'] }],
    ['pera', 'Pera', 'frutta', 55, 0.4, 12, 0.1, { unit: [170, 'pera', 'pere'] }],
    ['fragole', 'Fragole', 'frutta', 32, 0.7, 7.5, 0.3, {}],
    ['ananas', 'Ananas', 'frutta', 50, 0.5, 11, 0.1, {}],
    // Extra e fuori piano (non usati nelle porzioni)
    ['pizza', 'Pizza margherita', 'extra', 270, 11, 33, 10, { unit: [320, 'pizza', 'pizze'] }],
    ['birra', 'Birra', 'extra', 43, 0.5, 3.5, 0, { unit: [330, 'bottiglia', 'bottiglie'] }],
    ['vino', 'Vino', 'extra', 85, 0, 2.6, 0, { unit: [125, 'bicchiere', 'bicchieri'] }],
    ['gelato', 'Gelato', 'extra', 200, 3.5, 25, 10, { unit: [100, 'coppetta', 'coppette'] }],
    ['patatine', 'Patatine in busta', 'extra', 540, 6.5, 50, 34, { unit: [25, 'bustina', 'bustine'] }],
    ['biscotti', 'Biscotti', 'extra', 450, 7, 68, 16, { unit: [10, 'biscotto', 'biscotti'] }],
    ['cornetto', 'Cornetto', 'extra', 410, 8, 45, 21, { unit: [60, 'cornetto', 'cornetti'] }],
    ['hamburger', 'Panino hamburger', 'extra', 250, 13, 25, 11, { unit: [220, 'panino', 'panini'] }],
    ['sushi', 'Sushi misto', 'extra', 150, 6, 28, 1.5, { unit: [30, 'pezzo', 'pezzi'] }],
    ['tiramisu', 'Tiramisù', 'extra', 290, 6, 30, 16, { unit: [120, 'porzione', 'porzioni'] }],
    ['aperitivo', 'Spritz', 'extra', 120, 0, 12, 0, { unit: [200, 'bicchiere', 'bicchieri'] }],
  ];

  // fibre per 100 g (valori medi, crudo); quello che manca ne ha ~0 (carne, pesce, latticini, olio, bevande)
  const FIB = { pasta_int: 7, pasta: 3, riso_basmati: 1.3, riso_int: 3.5, farro: 7, quinoa: 7, couscous: 5, pane_int: 7, patate: 2, patate_dolci: 3, gallette: 3, avena: 10, fette_bisc: 7, muesli: 8, pane_int_c: 7, gallette_c: 3, lenticchie: 14, ceci_sc: 5, fagioli_sc: 6, tofu: 1, uova: 0, albume: 0, fiocchi_latte: 0, soia: 0.5, verdure: 2.5, insalata: 1.5, zucchine: 1.2, broccoli: 2.6, spinaci: 2.2, pomodori: 1.2, minestrone: 2, mandorle: 12.5, noci: 6.5, burro_arachidi: 6, avocado: 6.7, cioccolato85: 11, mela: 2.4, banana: 2.6, bosco: 5, kiwi: 3, arancia: 2.2, pera: 3.1, fragole: 2, ananas: 1.4, pizza: 2.3, gelato: 0.7, patatine: 4, biscotti: 2.5, cornetto: 2, hamburger: 1.5, sushi: 0.5, tiramisu: 0.5,
    carote: 2.8, peperoni: 1.9, melanzane: 2.6, finocchi: 2.2, fagiolini: 2.7, cavolfiore: 2, asparagi: 2.1, funghi: 1, cetrioli: 0.5, rucola: 1.6 };
  const FOOD = {};
  RAW.forEach(([id, name, tag, kcal, p, c, f, x]) => { FOOD[id] = Object.assign({ id, name, tag, kcal, p, c, f, fib: FIB[id] || 0 }, x); });

  const TAG_LABEL = {
    carbo: 'Carboidrati', colazione: 'Cereali per colazione', proteine: 'Proteine', latticini: 'Latticini e proteici',
    verdure: 'Verdure', grassi: 'Grassi e frutta secca', frutta: 'Frutta', extra: 'Extra / fuori piano',
  };

  /* Ruoli: solve-c e solve-p si calcolano insieme per centrare calorie e proteine;
     fill riempie le calorie rimaste; veg/oil/fruit sono quantità fisse. */
  const TEMPLATES = {
    colazione: [{ tag: 'latticini', def: 'greco0', role: 'solve-p' }, { tag: 'colazione', def: 'avena', role: 'solve-c' }, { tag: 'frutta', def: 'bosco', role: 'fruit', g: 100 }],
    spuntino: [{ tag: 'frutta', def: 'mela', role: 'fruit' }, { tag: 'grassi', def: 'mandorle', role: 'fill' }],
    pranzo: [{ tag: 'carbo', def: 'pasta_int', role: 'solve-c' }, { tag: 'proteine', def: 'pollo', role: 'solve-p' }, { tag: 'verdure', def: 'verdure', role: 'veg' }, { tag: 'grassi', def: 'olio', role: 'oil' }],
    merenda: [{ tag: 'latticini', def: 'greco0', role: 'fill' }, { tag: 'frutta', def: 'kiwi', role: 'fruit' }],
    cena: [{ tag: 'proteine', def: 'salmone', role: 'solve-p' }, { tag: 'carbo', def: 'pane_int', role: 'solve-c' }, { tag: 'verdure', def: 'insalata', role: 'veg' }, { tag: 'grassi', def: 'olio', role: 'oil' }],
    generico: [{ tag: 'carbo', def: 'pasta_int', role: 'solve-c' }, { tag: 'proteine', def: 'pollo', role: 'solve-p' }, { tag: 'verdure', def: 'verdure', role: 'veg' }, { tag: 'grassi', def: 'olio', role: 'oil' }],
  };
  const SPLIT = { colazione: 0.2, spuntino: 0.1, pranzo: 0.35, merenda: 0.1, cena: 0.25 };

  const r5 = (g) => Math.max(5, Math.round(g / 5) * 5);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function templateFor(meal) { return TEMPLATES[meal.id] || TEMPLATES.generico; }

  function pick(slot, chosen, excluded) {
    if (chosen && FOOD[chosen] && !excluded.includes(chosen)) return FOOD[chosen];
    if (!excluded.includes(slot.def)) return FOOD[slot.def];
    return Object.values(FOOD).find((f) => f.tag === slot.tag && !excluded.includes(f.id)) || FOOD[slot.def];
  }

  /* Restituisce le voci del pasto con grammi calcolati per avvicinarsi a kcal e proteine obiettivo. */
  function portions(meal, K, P, chosen, excluded) {
    chosen = chosen || []; excluded = excluded || [];
    const tpl = templateFor(meal);
    const items = tpl.map((slot, i) => ({ slot, i, food: pick(slot, chosen[i], excluded), g: 0 }));
    let kr = K, pr = P;
    const use = (it, g) => { it.g = g; kr -= (g * it.food.kcal) / 100; pr -= (g * it.food.p) / 100; };

    items.forEach((it) => {
      const f = it.food;
      if (it.slot.role === 'veg') use(it, K < 450 ? 150 : 200);
      else if (it.slot.role === 'oil') use(it, f.id === 'olio' ? clamp(r5((K * 0.11) / 9), 5, 15) : r5(clamp((K * 0.11) / (f.kcal / 100), 10, 60)));
      else if (it.slot.role === 'fruit') use(it, it.slot.g || (f.unit ? f.unit[0] : 150));
    });

    const c = items.find((x) => x.slot.role === 'solve-c');
    const p = items.find((x) => x.slot.role === 'solve-p');
    if (c && p) {
      const ck = c.food.kcal / 100, cp = c.food.p / 100, pk = p.food.kcal / 100, pp = p.food.p / 100;
      const det = ck * pp - pk * cp;
      let x = det ? (kr * pp - pk * pr) / det : -1;
      let y = det ? (ck * pr - kr * cp) / det : -1;
      if (!(x >= 15 && y >= 30)) {
        // le proteine non si possono centrare con questi alimenti: dai priorità alle calorie
        y = clamp(pr / Math.max(pp, 0.01), 30, (kr * 0.6) / pk);
        x = (kr - y * pk) / ck;
      }
      x = Math.max(15, x); y = Math.max(30, y);
      use(c, r5(x)); use(p, r5(y));
    } else if (c) use(c, r5(Math.max(15, kr / (c.food.kcal / 100))));
    else if (p) use(p, r5(Math.max(30, kr / (p.food.kcal / 100))));

    items.forEach((it) => {
      if (it.slot.role === 'fill') {
        const per = it.food.kcal / 100;
        const max = it.food.tag === 'grassi' ? 40 : 250;
        use(it, r5(clamp(kr / per, it.food.tag === 'grassi' ? 10 : 80, max)));
      }
    });
    return items;
  }

  function totals(list) {
    return list.reduce((t, it) => {
      const g = it.g || 0, f = it.food || it;
      t.kcal += (g * f.kcal) / 100; t.p += (g * f.p) / 100; t.c += (g * f.c) / 100; t.f += (g * f.f) / 100; t.fib += (g * (+f.fib || 0)) / 100;
      return t;
    }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
  }

  function fraction(n) {
    const whole = Math.floor(n), half = n - whole >= 0.25 && n - whole < 0.75;
    const w = n - whole >= 0.75 ? whole + 1 : whole;
    if (half) return (whole ? whole : '') + '½';
    return String(w || '½');
  }

  function household(food, g) {
    const out = [];
    if (food.unit) {
      const n = g / food.unit[0];
      if (n >= 0.4 && n <= 12) out.push('≈ ' + fraction(n) + ' ' + (n > 1.25 ? food.unit[2] : food.unit[1]));
    }
    if (food.cook) out.push('≈ ' + Math.round((g * food.cook) / 10) * 10 + ' g cotti');
    return out.join(' · ');
  }

  function search(q, extraList) {
    q = q.trim().toLowerCase();
    const all = Object.values(FOOD).filter((f, i, arr) => arr.findIndex((o) => o.name === f.name) === i);
    const list = (extraList || []).concat(all);
    if (!q) return list.slice(0, 30);
    // ogni parola cercata deve comparire (senza accenti, anche nei nomi alternativi): "petto di tacchino", "carota"
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const stem = (w) => (w.length > 4 ? w.replace(/[aeio]$/, '') : w);
    const words = norm(q).split(/[^a-z0-9%]+/).filter((w) => w && !/^(di|del|della|al|alla|con|e|in)$/.test(w)).map(stem);
    if (!words.length) return list.slice(0, 30);
    return list.filter((f) => { const h = norm(f.name + ' ' + (f.brand || '') + ' ' + (f.alt || '')); return words.every((w) => h.includes(w)); }).slice(0, 30);
  }

  root.FOODS = { FOOD, TAG_LABEL, TEMPLATES, SPLIT, templateFor, portions, totals, household, search, r5 };
})(typeof self !== 'undefined' ? self : window);
