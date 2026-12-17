/* Porzioni dei pasti, contatore calorie, alimenti extra e scanner del codice a barre. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const F = window.FOODS;
  const D = window.APP_DATA;
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const A = () => window.APP;
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  let products = {}; // codice a barre → prodotto salvato

  // Stima veloce: valori medi per 100 g di categorie comuni (s = porzione tipica in g)
  const ESTIMATES = [
    { id: 'biscotti', name: 'Biscotti', icon: '🍪', kcal: 470, p: 7, c: 68, f: 18, fib: 2.5, s: 30 },
    { id: 'merendina', name: 'Merendina / brioche', icon: '🧁', kcal: 420, p: 6, c: 55, f: 19, fib: 2, s: 40 },
    { id: 'cioccolato', name: 'Cioccolato / snack dolce', icon: '🍫', kcal: 530, p: 6, c: 57, f: 30, fib: 4, s: 30 },
    { id: 'barretta', name: 'Barretta proteica', icon: '💪', kcal: 370, p: 30, c: 35, f: 12, fib: 5, s: 50 },
    { id: 'cereali', name: 'Cereali colazione', icon: '🥣', kcal: 380, p: 9, c: 75, f: 4, fib: 6, s: 40 },
    { id: 'cracker', name: 'Cracker / grissini / gallette', icon: '🥨', kcal: 420, p: 11, c: 70, f: 10, fib: 4, s: 30 },
    { id: 'patatine', name: 'Patatine / snack salato', icon: '🥔', kcal: 530, p: 6, c: 52, f: 33, fib: 4, s: 30 },
    { id: 'pane', name: 'Pane / piadina / tramezzino', icon: '🥪', kcal: 290, p: 9, c: 50, f: 6, fib: 3.5, s: 80 },
    { id: 'yogurt', name: 'Yogurt / dessert al latte', icon: '🥛', kcal: 85, p: 4, c: 12, f: 2.5, s: 125 },
    { id: 'proteico', name: 'Yogurt / budino proteico', icon: '🥄', kcal: 70, p: 10, c: 6, f: 0.5, s: 150 },
    { id: 'drinkpro', name: 'Bevanda proteica', icon: '🥤', kcal: 55, p: 8, c: 5, f: 0.3, s: 300 },
    { id: 'succo', name: 'Succo / bibita zuccherata', icon: '🧃', kcal: 45, p: 0, c: 11, f: 0, fib: 0.2, s: 250 },
    { id: 'zero', name: 'Bibita zero', icon: '🫧', kcal: 1, p: 0, c: 0, f: 0, s: 330 },
    { id: 'birra', name: 'Birra', icon: '🍺', kcal: 43, p: 0.5, c: 3.5, f: 0, s: 330 },
    { id: 'pronto', name: 'Piatto pronto (pasta, riso)', icon: '🍝', kcal: 150, p: 6, c: 20, f: 5, fib: 2, s: 300 },
    { id: 'carne', name: 'Carne / pollo cotti', icon: '🍗', kcal: 190, p: 27, c: 1, f: 9, s: 150 },
    { id: 'pesce', name: 'Pesce / tonno in scatola', icon: '🐟', kcal: 150, p: 25, c: 0, f: 5, s: 80 },
    { id: 'salumi', name: 'Salumi', icon: '🥓', kcal: 250, p: 22, c: 1, f: 18, s: 50 },
    { id: 'formaggio', name: 'Formaggio', icon: '🧀', kcal: 350, p: 24, c: 1, f: 28, s: 40 },
    { id: 'zuppa', name: 'Zuppa / vellutata', icon: '🍲', kcal: 45, p: 1.8, c: 6, f: 1.5, fib: 1.5, s: 300 },
    { id: 'insalata', name: 'Insalata / verdure pronte', icon: '🥗', kcal: 25, p: 1.5, c: 3, f: 0.3, fib: 2, s: 125 },
    { id: 'gelato', name: 'Gelato', icon: '🍦', kcal: 210, p: 3.5, c: 25, f: 10, fib: 0.7, s: 80 },
    { id: 'pizza', name: 'Pizza / focaccia', icon: '🍕', kcal: 270, p: 10, c: 33, f: 10, fib: 2.3, s: 250 },
  ];

  // I valori per 100 g sono credibili? (proteine+carbo+grassi ≤ 100 g, calorie coerenti con i macro)
  function checkValues(v) {
    const p = num(v.p), c = num(v.c), f = num(v.f), kcal = num(v.kcal);
    const macro = 4 * p + 4 * c + 9 * f;
    if (p + c + f > 102 || kcal > 930) return { ok: false, macro, why: 'Per 100 g i valori sono troppo alti: forse sono riferiti all\'intera confezione o a una porzione.' };
    if (p + c + f > 3 && Math.abs(kcal - macro) > Math.max(60, kcal * 0.35)) return { ok: false, macro, why: 'Le calorie (' + Math.round(kcal) + ') non tornano con proteine, carboidrati e grassi (≈ ' + Math.round(macro) + ' kcal).' };
    return { ok: true, macro };
  }

  async function load() {
    products = await DB.getKV('products', {});
    recipes = await DB.getKV('recipes', []); renderRecipeSettings();
    // nomi presi dal database ripuliti una volta (es. "Coca Cola Zéro" → "Coca-Cola Zero")
    let ch = false;
    Object.values(products).forEach((p) => { const n = prettyName(p.name); if (n && n !== p.name) { p.name = n; ch = true; } });
    if (ch) saveProducts();
    setTimeout(fillImages, 4000);
  }

  /* Nomi dei prodotti dal database (spesso in francese, MAIUSCOLI o con refusi) */
  const NAME_FIX = [
    [/\bz[ée]ro\b/gi, 'Zero'], [/\bcoca[\s-]*cola\b/gi, 'Coca-Cola'], [/\bsans sucres?\b/gi, 'senza zucchero'],
    [/\bl[ée]g[eè]re?\b/gi, 'light'], [/\bpoulet\b/gi, 'pollo'], [/\bfromage\b/gi, 'formaggio'],
  ];
  function prettyName(name) {
    let s = String(name || '').normalize('NFC').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return s;
    NAME_FIX.forEach(([re, v]) => { s = s.replace(re, v); });
    // TUTTO MAIUSCOLO → Solo la prima maiuscola (le sigle corte restano)
    if (s.length > 4 && s === s.toUpperCase() && /[A-Z]{3}/.test(s)) {
      const SMALL = /^(di|del|della|dei|delle|al|alla|allo|ai|alle|con|e|in|da|per|senza)$/;
      const KEEP = /^(dop|igp|stg|bio|uht|ml|kg|g|xl)$/;
      s = s.toLowerCase().split(' ').map((w, i) => (KEEP.test(w) ? w.toUpperCase() : i && SMALL.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
    }
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // miniatura del prodotto (foto da Open Food Facts) se c'è
  const imgOf = (x) => (x && (x.img || (x.barcode && products[x.barcode] && products[x.barcode].img))) || '';
  function thumb(x, fallback, cls) {
    const src = imgOf(x);
    const em = '<span class="fthumb-em" aria-hidden="true">' + esc(fallback) + '</span>';
    // prima l'illustrazione 3D del tipo di cibo; la foto del prodotto solo se non c'è un'illustrazione adatta
    const k = window.PICS ? window.PICS.forFood(x && x.name) : '';
    if (k) return '<span class="fthumb has-pic ' + (cls || '') + '">' + window.PICS.img(k, 46) + '</span>';
    if (!/^https:\/\/[a-z.]*openfoodfacts\.org\//.test(src)) return '<span class="fthumb ' + (cls || '') + '">' + em + '</span>';
    return '<span class="fthumb has-img ' + (cls || '') + '"><img src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove(\'has-img\');this.remove()">' + em + '</span>';
  }
  // prodotti salvati prima della v2.17.1: recupero la foto in silenzio, pochi alla volta
  async function fillImages() {
    if (!navigator.onLine) return;
    const todo = Object.keys(products).filter((c) => /^\d{6,}$/.test(c) && products[c].src === 'off' && (products[c].img === undefined || products[c].fib === undefined)).slice(0, 6);
    if (!todo.length) return;
    for (const code of todo) {
      try {
        const res = await fetch('https://world.openfoodfacts.org/api/v3/product/' + code + '?fields=image_front_small_url,image_front_thumb_url,nutriments');
        const d = await res.json();
        const p = d && d.product;
        products[code].img = (p && (p.image_front_small_url || p.image_front_thumb_url)) || '';
        products[code].fib = round1(p && p.nutriments && p.nutriments.fiber_100g);
      } catch (_) { return; }
    }
    saveProducts();
    if (A().refreshToday) A().refreshToday();
  }
  const saveProducts = () => DB.setKV('products', products);

  /* ---------------- Piano del pasto ---------------- */
  function shares(meals) {
    const w = meals.map((m) => F.SPLIT[m.id] || 0.2);
    const tot = w.reduce((a, b) => a + b, 0) || 1;
    return w.map((x) => x / tot);
  }

  function plan(meal, day) {
    // porzioni pensate per una giornata con l'obiettivo passi raggiunto (così i grammi non cambiano a ogni passo)
    const planDay = day && window.ACT ? Object.assign({}, day, { steps: Math.max(day.steps || 0, window.ACT.stepGoal()) }) : day;
    const T = window.BODY && ((window.BODY.dayTargets && window.BODY.dayTargets(planDay)) || window.BODY.targets());
    if (!T) return null;
    const st = A().settings();
    const share = shares(st.meals)[st.meals.findIndex((m) => m.id === meal.id)] || 0.2;
    const chosen = (day.foods && day.foods[meal.id]) || (st.mealFoods && st.mealFoods[meal.id]) || [];
    const items = F.portions(meal, T.kcal * share, T.p * share, chosen, st.excluded || []);
    const real = (day.grams && day.grams[meal.id]) || {};
    items.forEach((it) => { it.planned = it.g; if (real[it.i] !== undefined && real[it.i] !== '') it.g = num(real[it.i]); it.real = real[it.i] !== undefined && real[it.i] !== ''; });
    return { items, target: { kcal: T.kcal * share, p: T.p * share }, totals: F.totals(items) };
  }

  /* Icona in base al cibo: carne 🥩, pesce 🐟, ecc. */
  const FOOD_ICONS = [
    // bevande prima di tutto ("succo di arancia" è un succo, non frutta)
    [/ tè | the | tea |tisana|infuso|camomill/, '🍵'],
    [/succo|spremut|nettare|smoothie|frullat|estathe|brick/, '🧃'],
    [/\bacqua\b|minerale|frizzante|naturale lete|levissima|san benedetto|sant.anna/, '💧'],
    [/energy|red ?bull|monster|gatorade|powerade|isotonic/, '⚡'],
    [/coca|cola\b|pepsi|fanta|sprite|aranciata|chinotto|gassosa|tonica|lemonsoda|bibit|soda\b/, '🥤'],
    [/gamber|scamp|cozz|vongol|calamar|polp|seppi|frutti di mare|crostac/, '🦐'],
    [/pesce|salmon|tonno|merluzz|orata|branzin|sgombr|spigol|trot|sardin|alic|acciugh|baccal|pesce spada|sushi|sashimi|surimi|nasell|platess|halibut/, '🐟'],
    [/pollo|tacchin|petto di pollo|cotolett|nugget|alette|anatra|faraon/, '🍗'],
    [/hamburger|burger/, '🍔'],
    [/manzo|carne|bistecc|tagliat|pastrami|bresaol|prosciutt|maiale|salsicc|salam|vitell|angus|filetto|roast|arrost|polpett|ragù|ragu|speck|mortadel|wurstel|würstel|lonza|agnell|kebab|pancett|guanciale|cotechin|fesa|carpaccio|braciol|spiedin|costin|cinghial|cavall/, '🥩'],
    [/pizza|focacc/, '🍕'],
    [/pasta|spaghett|penne|fusill|maccheron|lasagn|gnocch|tortell|ravioli|rigaton|linguin|tagliatell|farfall|lasagne/, '🍝'],
    [/riso|risott|basmati|paella|poke/, '🍚'],
    [/uov|frittat|omelette/, '🥚'],
    [/insalat|verdur|zucchin|spinac|broccol|lattug|rucol|pomodor|carot|peperon|melanzan|fagiolin|cavol|finocch|asparag|minestrone/, '🥗'],
    [/zupp|minestr|vellutat|crema di|brodo/, '🍲'],
    [/patat|patatine|chips|fries/, '🍟'],
    [/fagiol|ceci|lenticch|legum|pisell|edamame|hummus|tofu|soia/, '🫘'],
    [/formagg|mozzarell|parmig|grana|ricott|pecorin|stracchin|burrat|fiocchi di latte|feta|emmental|scamorz|gorgonzol/, '🧀'],
    [/yogurt|skyr|kefir/, '🥛'],
    [/latte(?! in polvere)/, '🥛'],
    [/cioccolat|nutella|cacao/, '🍫'],
    [/gelato/, '🍨'],
    [/biscott|torta|dolc|cornett|brioche|croissant|merend|crostat|tiramis|muffin|pancake|waffle|plumcake|ciambell|cracker|grissin|wafer/, '🍪'],
    [/pane|panin|piadin|toast|tramezzin|fette biscott|wrap|tortill|bagel/, '🥪'],
    [/banan/, '🍌'], [/mela|mele/, '🍎'],
    [/frutt|aranc|pera|pere|kiwi|frago|uva|anguri|melone|ananas|pesca|pesche|albicocc|mirtill|lampon|mandarin|ciliegi|prugn/, '🍓'],
    [/noci|mandorl|nocciol|arachid|anacard|pistacch|frutta secca|burro d/, '🥜'],
    [/caff|espresso|cappuccin|ginseng/, '☕'],
    [/barrett|protein bar/, '🍫'],
    [/birra/, '🍺'], [/vino|spritz|aperitiv|cocktail/, '🍷'],
    [/proteic|shake|whey|hipro|bevand|coca|cola|pepsi|fanta|sprite|aranciata|chinotto|gassosa|tonica|lemonsoda|bibit|drink|soda/, '🥤'],
    [/olio|burro/, '🫒'],
    [/cereal|muesli|granola|avena|porridge|fiocchi/, '🥣'],
  ];
  function foodIcon(name, fallback) {
    const n = ' ' + String(name || '').toLowerCase() + ' ';
    for (const [re, ic] of FOOD_ICONS) if (re.test(n)) return ic;
    return fallback || '🍽️';
  }

  /* Liquidi: si misurano in ml (per le bevande 1 ml ≈ 1 g, i valori restano uguali) */
  const LIQUID = /coca|cola\b|pepsi|fanta|sprite|bibit|bevand|drink|succo|spremut|acqua|birra|vino|spritz|prosecco|champagne|(?:^|[^a-zà-ù])tè(?![a-zà-ù])|\bthe\b|\btea\b|tisana|caff[eè]|espresso|cappuccin|energy|red ?bull|gatorade|powerade|isotonic|smoothie|frullat|kefir|brodo|sciropp|aranciata|chinotto|gassosa|tonica|cocktail|liquore|amaro|grappa|\bgin\b|vodka|rum\b|whisky|latte(?! in polvere)/i;
  const NOT_LIQUID = /fiocchi di latte|latte in polvere|cioccolat[oa] al latte|caffè in grani/i;
  const isLiquid = (name) => LIQUID.test(String(name || '')) && !NOT_LIQUID.test(String(name || ''));
  const umOf = (x) => (x && (x.um === 'ml' || x.um === 'g') ? x.um : (x && isLiquid(x.name) ? 'ml' : 'g'));

  /* Pasto sostituito ("ho mangiato altro"): cosa mostrare in Oggi */
  function replacedInfo(day, mealId) {
    if (!day || !day.replaced || !day.replaced[mealId]) return null;
    const items = (day.extras || []).filter((x) => x.meal === mealId);
    return { items, kcal: items.reduce((a, x) => a + x.kcal, 0), line: '🔄 Mangiato altro: ' + (items.map((x) => prettyName(x.name)).join(', ') || '—') };
  }

  function summaryLine(items) {
    return items.map((it) => (it.food.tag === 'verdure' ? it.food.name + ' a volontà' : it.g + ' g ' + lower(it.food.name))).join(' · ');
  }

  function snap(t) { return { kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), fib: Math.round((t.fib || 0) * 10) / 10 }; }

  /* Salva nel giorno le calorie del pasto spuntato (restano fisse nello storico). */
  function onMealToggle(day, mealId, done) {
    day.eaten = day.eaten || {};
    if (!done) {
      delete day.eaten[mealId];
      if (day.replaced && day.replaced[mealId]) {
        delete day.replaced[mealId];
        (day.extras || []).forEach((x) => { if (x.meal === mealId) delete x.meal; });
      }
      return;
    }
    if (day.replaced && day.replaced[mealId]) { day.eaten[mealId] = { kcal: 0, p: 0, c: 0, f: 0 }; return; }
    const meal = A().settings().meals.find((m) => m.id === mealId);
    const pl = meal && plan(meal, day);
    if (pl) day.eaten[mealId] = snap(pl.totals);
  }

  function refreshSnapshots(day) {
    let changed = false;
    A().settings().meals.forEach((m) => {
      if (!day.meals || !day.meals[m.id] || (day.replaced && day.replaced[m.id])) return;
      const pl = plan(m, day); if (!pl) return;
      const s = snap(pl.totals);
      const old = day.eaten && day.eaten[m.id];
      if (!old || old.kcal !== s.kcal || old.p !== s.p || old.fib !== s.fib) { day.eaten = day.eaten || {}; day.eaten[m.id] = s; changed = true; }
    });
    return changed;
  }

  function eatenTotals(day) {
    const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
    if (!day) return t;
    Object.keys(day.eaten || {}).forEach((id) => {
      if (!day.meals || !day.meals[id]) return;
      const e = day.eaten[id]; t.kcal += e.kcal; t.p += e.p; t.c += e.c; t.f += e.f; t.fib += e.fib || 0;
    });
    (day.extras || []).forEach((e) => { t.kcal += e.kcal; t.p += e.p; t.c += e.c; t.f += e.f; t.fib += e.fib || 0; });
    return t;
  }

  /* Bilancio del giorno: quanto bruci (stima) − quanto mangi = deficit o surplus, confrontato con l'obiettivo */
  function balanceHtml(T, e, mv) {
    if (!T || !T.tdee) return '';
    // prudente: del movimento extra conto metà, come per le calorie da mangiare (così i due numeri tornano)
    const daily = T.model === 'passi';
    const burn = Math.round(daily ? T.tdee : T.tdee + (mv.bonus || 0));
    const bal = Math.round(burn - e.kcal); // > 0 = deficit
    const goalDef = Math.round(-(T.delta || 0)); // > 0 = deficit voluto, < 0 = surplus voluto (massa)
    const isDef = bal >= 0;
    let state, note;
    if (!e.kcal) { state = 'none'; note = 'Segna cosa mangi: qui vedi il bilancio della giornata'; }
    else if (goalDef > 0) {
      if (!isDef) { state = 'bad'; note = 'Oggi sei in surplus: niente deficit'; }
      else if (bal > goalDef * 1.5) { state = 'mid'; note = 'Deficit molto alto: non esagerare, recupera bene'; }
      else if (bal >= goalDef * 0.85) { state = 'ok'; note = 'Obiettivo di deficit raggiunto'; }
      else { state = 'mid'; note = 'Deficit sotto l\'obiettivo di ' + fmt(goalDef) + ' kcal'; }
    } else if (goalDef < 0) { const want = -goalDef; state = !isDef && -bal >= want * 0.6 ? 'ok' : 'mid'; note = 'Obiettivo massa: surplus di circa ' + fmt(want) + ' kcal'; }
    else { state = Math.abs(bal) <= 200 ? 'ok' : 'mid'; note = 'Obiettivo mantenimento: bilancio vicino a zero'; }
    const fatG = Math.round((Math.abs(bal) / 7700) * 1000);
    const goalTxt = goalDef > 0 ? 'Obiettivo: deficit di ' + fmt(goalDef) + ' kcal' : goalDef < 0 ? 'Obiettivo: surplus di ' + fmt(-goalDef) + ' kcal' : 'Obiettivo: pareggio';
    // barra: scala fino a 1,5× l'obiettivo, con una tacca sull'obiettivo; vuota finché non segni cosa mangi
    const pct = !e.kcal || goalDef <= 0 ? 0 : !isDef ? 100 : Math.min(100, (bal / (goalDef * 1.5)) * 100);
    return '<div class="kb kb-' + state + '">' +
      '<div class="kb-eq">' +
        '<div><small>Bruci oggi</small><b>' + fmt(burn) + '</b></div><i aria-hidden="true">−</i>' +
        '<div><small>Mangiato</small><b>' + fmt(e.kcal) + '</b></div><i aria-hidden="true">=</i>' +
        '<div class="kb-res"><small>' + (e.kcal ? (isDef ? 'Deficit' : 'Surplus') : 'Bilancio') + '</small><b>' + (e.kcal ? fmt(Math.abs(bal)) : '—') + '</b></div>' +
      '</div>' +
      (goalDef > 0 ? '<div class="kb-bar" role="img" aria-label="Deficit ' + fmt(Math.max(0, bal)) + ' su ' + fmt(goalDef) + ' kcal"><i style="width:' + pct.toFixed(0) + '%"></i><span class="kb-goal" aria-hidden="true"></span></div>' : '') +
      '<p class="kb-note"><b>' + esc(note) + '</b>' + (e.kcal && fatG >= 10 ? ' · ≈ ' + fmt(fatG) + ' g di grasso ' + (isDef ? 'in meno' : 'in più') : '') + '</p>' +
      '<details class="kb-how"><summary>Come lo calcolo · ' + esc(goalTxt) + '</summary><ul>' + (daily ?
        '<li><span>Metabolismo basale</span><b>' + fmt(T.bmr) + ' kcal</b></li>' +
        '<li><span>Vita di tutti i giorni <small>(da seduto, compresi i primi 2.500 passi)</small></span><b>+' + fmt(T.base - T.bmr) + ' kcal</b></li>' +
        '<li><span>Passi di oggi' + (T.stepsCounted ? ' <small>(' + fmt(T.stepsCounted) + ' oltre i 2.500)</small>' : ' <small>(contano quelli oltre i 2.500)</small>') + '</span><b>+' + fmt(T.stepsK) + ' kcal</b></li>' +
        '<li><span>Allenamenti e attività <small>(al netto di quello che bruceresti comunque)</small></span><b>+' + fmt(T.actNet) + ' kcal</b></li>' +
        '<li class="kb-tot"><span>Bruci oggi (stima)</span><b>' + fmt(burn) + ' kcal</b></li>' +
        '<li><span>Mangiato</span><b>−' + fmt(e.kcal) + ' kcal</b></li>' +
      '</ul><p>Calorie da mangiare = bruci oggi ' + (goalDef > 0 ? '− deficit voluto' : goalDef < 0 ? '+ surplus voluto' : '') + ' = <b>' + fmt(Math.round(burn - goalDef)) + ' kcal</b>. Il conto parte da una giornata da seduto e sale con i passi e gli allenamenti che fai davvero: più ti muovi, più puoi mangiare. 7.700 kcal ≈ 1 kg di grasso.</p></details>' : '') + (daily ? '' :
        '<li><span>Metabolismo basale</span><b>' + fmt(T.bmr) + ' kcal</b></li>' +
        '<li><span>Attività di tutti i giorni' + (T.calibrated ? ' (calibrata sul tuo peso)' : '') + '</span><b>+' + fmt(T.tdee - T.bmr) + ' kcal</b></li>' +
        '<li><span>Movimento extra di oggi, metà' + (mv.extra ? ' <small>(allenamenti e passi oltre l\'obiettivo ≈ ' + fmt(mv.extra) + ' kcal: ne conto metà per prudenza)</small>' : '') + '</span><b>+' + fmt(mv.bonus || 0) + ' kcal</b></li>' +
        '<li class="kb-tot"><span>Bruci oggi (stima)</span><b>' + fmt(burn) + ' kcal</b></li>' +
        '<li><span>Mangiato</span><b>−' + fmt(e.kcal) + ' kcal</b></li>' +
      '</ul><p>Calorie da mangiare = bruci oggi ' + (goalDef > 0 ? '− deficit voluto' : goalDef < 0 ? '+ surplus voluto' : '') + ' = <b>' + fmt(Math.round(burn - goalDef)) + ' kcal</b>. Del movimento extra conto solo metà perché i consumi stimati sono spesso ottimistici: così il deficit è vero. 7.700 kcal ≈ 1 kg di grasso.</p></details>') +
    '</div>';
  }

  /* ---------------- Card calorie in Oggi ---------------- */
  let showAllExtras = false;
  function renderCard(day) {
    const el = $('#kcalCard'); if (!el) return;
    let T = window.BODY && window.BODY.targets();
    if (!T) {
      el.innerHTML = '<div class="kc-empty"><strong>🔥 Calorie e porzioni</strong><p>Completa età, altezza e peso nella scheda <b>Corpo</b>: calcolo i grammi di ogni pasto e il conto delle calorie.</p><button class="btn btn-accent btn-block" data-meals="go-body">Completa il profilo</button></div>';
      return;
    }
    // nomi vecchi presi dal database (es. "Coca Cola Zéro") ripuliti anche negli alimenti già segnati
    let fixed = false;
    (day.extras || []).forEach((x) => { const n = prettyName(x.name); if (n && n !== x.name) { x.name = n; fixed = true; } });
    if ((A().isTodayView() && refreshSnapshots(day)) || fixed) A().saveDay(day);
    const e = eatenTotals(day);
    const mv = window.ACT ? window.ACT.burned(day) : { bonus: 0, total: 0 };
    // calorie del giorno sui passi e allenamenti veri (se il consumo non è calibrato sul peso)
    const DT = window.BODY.dayTargets ? window.BODY.dayTargets(day) : null;
    if (DT) T = DT;
    const T0 = T;
    if (!DT) T = Object.assign({}, T, { kcal: T.kcal + mv.bonus });
    const pct = Math.min(1.15, e.kcal / T.kcal);
    const left = Math.round(T.kcal - e.kcal);
    const over = left < -T.kcal * 0.05;
    // colore per soglia: in corso (colore del macro) → in target (verde) → sopra (arancio) → molto sopra (rosso)
    const bar = (name, v, t, color) => {
      const r = t ? v / t : 0;
      const lv = r > 1.2 ? 'lv-hi' : r > 1.05 ? 'lv-over' : r >= 0.85 ? 'lv-ok' : '';
      const over = Math.round(v - t);
      const tip = lv === 'lv-ok' ? 'in target' : lv ? '+' + fmt(over) + ' g oltre' : '';
      return '<div class="kc-m ' + lv + '"><div><span>' + name + '</span><b>' + fmt(v) + '</b>/' + fmt(t) + ' g</div>' +
        '<i' + (r > 1 ? ' class="kc-over"' : '') + '><u style="width:' + Math.min(100, r * 100).toFixed(0) + '%' + (lv ? '' : ';background:' + color) + '"></u>' +
        (r > 1 ? '<s style="left:' + (100 / r).toFixed(1) + '%" aria-hidden="true"></s>' : '') + '</i>' + (tip ? '<em>' + tip + '</em>' : '') + '</div>';
    };
    el.innerHTML =
      '<div class="kc-top"><div><div class="eyebrow">Calorie di oggi</div><div class="kc-num"><b>' + fmt(e.kcal) + '</b> / ' + fmt(T.kcal) + ' kcal</div></div>' +
      '<div class="kc-left' + (over ? ' over' : '') + '">' + (left >= 0 ? 'ne restano<br><b>' + fmt(left) + '</b>' : 'oltre di<br><b>' + fmt(-left) + '</b>') + '</div></div>' +
      balanceHtml(T0, e, mv) +
      '<div class="kc-bar' + (over ? ' over' : '') + '"><i style="width:' + Math.min(100, pct * 100).toFixed(1) + '%"></i></div>' +
      '<div class="kc-macros">' + bar('Proteine', e.p, T.p, 'var(--forza)') + bar('Carboidrati', e.c, T.c, 'var(--diet)') + bar('Grassi', e.f, T.f, 'var(--water)') + '</div>' +
      (e.fib >= 0.5 ? '<p class="kc-fib">Fibre <b>' + fmt(e.fib) + ' g</b></p>' : '') +
      ((day.extras || []).length ? '<ul class="kc-extras">' + (showAllExtras ? day.extras : day.extras.slice(-3)).map((x) => {
        const m = x.meal && A().settings().meals.find((mm) => mm.id === x.meal);
        return '<li><button class="kx-name" data-meals="edit-extra" data-id="' + esc(x.id) + '">' + thumb(x, foodIcon(x.name, '🍽️')) + '<span class="kx-t"><span class="kx-n">' + esc(prettyName(x.name)) + '</span><small>' + fmt(x.grams) + ' ' + umOf(x) + (m ? ' · al posto di ' + esc(lower(m.name)) : '') + (x.est ? ' · stima' : '') + '</small></span></button><b>' + fmt(x.kcal) + ' kcal</b><button class="x" data-meals="del-extra" data-id="' + esc(x.id) + '" aria-label="Elimina">×</button></li>';
      }).join('') + '</ul>' + (day.extras.length > 3 ? '<button class="kc-more" data-meals="more-extras">' + (showAllExtras ? 'Mostra meno ▲' : 'Mostra tutti (' + day.extras.length + ') ▼') + '</button>' : '') : '') +
      '<div class="kc-actions"><button class="btn" data-meals="add">➕ Aggiungi alimento</button><button class="btn" data-meals="scan">📷 Scansiona</button></div>' +
      '<p class="hint small">Hai mangiato altro invece del pasto? Apri ⚖️ grammi → "Ho mangiato altro". Tocca un alimento per correggerlo.</p>';
  }

  /* ---------------- Foglio del pasto ---------------- */
  let cur = null; // { kind, mealId, swap, ... }

  function openMeal(mealId) {
    cur = { kind: 'meal', mealId, swap: null };
    A().openSheet('<div id="mealSheet"></div>', () => { cur = null; A().refreshToday(); });
    renderMeal();
  }

  function mealCtx() {
    const st = A().settings();
    const meal = st.meals.find((m) => m.id === cur.mealId);
    const day = A().getDay(A().viewKey());
    return { st, meal, day, pl: meal && plan(meal, day) };
  }

  function renderMeal() {
    const { meal, day, pl } = mealCtx();
    const box = $('#mealSheet'); if (!box || !meal) return;
    if (!pl) { box.innerHTML = '<p>Completa il profilo nella scheda Corpo.</p>'; return; }
    const head = '<div class="sheet-head"><div><h3>' + (window.PICS ? window.PICS.meal(meal.icon, 28, 'meal-pic-t') : esc(meal.icon)) + ' ' + esc(meal.name) + ' · ' + esc(meal.time) + '</h3><p class="muted">Obiettivo ≈ ' + fmt(pl.target.kcal) + ' kcal · ' + fmt(pl.target.p) + ' g proteine</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';

    if (cur.swap !== null) {
      const it = pl.items[cur.swap];
      const st = A().settings();
      const ex = st.excluded || [];
      const chosenNow = pl.items.map((x) => x.food.id);
      const opts = Object.values(F.FOOD).filter((f) => f.tag === it.slot.tag && !ex.includes(f.id));
      box.innerHTML = head + '<button class="btn btn-small" data-meals="back">‹ Torna al pasto</button>' +
        '<h4>Al posto di: ' + esc(it.food.name) + '</h4>' +
        '<label class="r-repeat"><input type="checkbox" id="swapAlways"> Usa questa scelta anche nei prossimi giorni</label>' +
        '<ul class="swap-list">' + opts.map((f) => {
          const ch = chosenNow.slice(); ch[cur.swap] = f.id;
          const alt = F.portions(meal, pl.target.kcal, pl.target.p, ch, ex)[cur.swap];
          return '<li><button class="swap-item has-thumb' + (f.id === it.food.id ? ' on' : '') + '" data-meals="pick" data-food="' + f.id + '">' + thumb(f, foodIcon(f.name), 'fthumb-sm') + '<span class="swap-t"><strong>' + esc(f.name) + '</strong><small>' + fmt(f.kcal) + ' kcal · ' + fmt(f.p, 0) + ' g prot. per 100 g</small></span><b>' + alt.g + ' g</b></button></li>';
        }).join('') + '</ul>';
      return;
    }

    const eaten = !!(day.meals && day.meals[meal.id]);
    const rep = replacedInfo(day, meal.id);
    if (rep) {
      box.innerHTML = head +
        '<div class="rep-box"><strong>🔄 Hai mangiato altro</strong><ul class="kc-extras">' + rep.items.map((x) => '<li><span>' + esc(x.name) + ' <small>' + fmt(x.grams) + ' ' + umOf(x) + '</small></span><b>' + fmt(x.kcal) + ' kcal</b></li>').join('') + '</ul>' +
        '<p class="muted small">Totale ' + fmt(rep.kcal) + ' kcal · il pasto conta come fatto.</p></div>' +
        '<button class="btn btn-accent btn-block" data-meals="eat-other">➕ Aggiungi un altro alimento</button>' +
        '<button class="btn btn-block" data-meals="unreplace">↺ Torna al piano (toglie questi alimenti)</button>';
      return;
    }
    box.innerHTML = head +
      '<ul class="p-list">' + pl.items.map((it) =>
        '<li class="p-item"><button class="p-food" data-meals="swap" data-i="' + it.i + '"><strong>' + esc(it.food.name) + '</strong><small>' + esc(F.household(it.food, it.planned) || (it.food.tag === 'verdure' ? 'a volontà, conta poco' : '—')) + '</small><span class="p-swap">cambia ↺</span></button>' +
        '<div class="p-g"><b>' + it.planned + '</b><small>g piano</small></div>' +
        '<label class="p-real"><input type="number" inputmode="decimal" min="0" step="1" data-real="' + it.i + '" value="' + (it.real ? esc(it.g) : '') + '" placeholder="' + it.planned + '" aria-label="Grammi reali ' + esc(it.food.name) + '"><small>g reali</small></label></li>').join('') + '</ul>' +
      '<div class="p-tot" id="pTot"></div>' +
      '<p class="hint small">Pesa da crudo. Se mangi quantità diverse scrivi i grammi reali: il conto diventa esatto. Tocca un alimento per sostituirlo.</p>' +
      '<button class="btn btn-block ' + (eaten ? '' : 'btn-accent') + '" data-meals="toggle">' + (eaten ? '✓ Mangiato · tocca per annullare' : '✅ Segna come mangiato') + '</button>' +
      (pl.items.some((x) => x.real) ? '<button class="btn btn-small btn-block" data-meals="reset-real">Torna ai grammi del piano</button>' : '') +
      '<button class="btn btn-block" data-meals="eat-other">🍽️ Ho mangiato altro</button>' +
      (eaten ? '' : '<button class="btn btn-block" data-dc="skip" data-id="' + esc(meal.id) + '">' + (day.skipped && day.skipped[meal.id] ? '⏭️ Saltato · tocca per annullare' : '⏭️ L\'ho saltato') + '</button>') +
      '<p class="hint small">Scansiona, cerca o stima quello che hai mangiato davvero: sostituisce il piano e il pasto conta come fatto.</p>';
    renderMealTotals(pl);
  }

  function renderMealTotals(pl) {
    const el = $('#pTot'); if (!el) return;
    const t = pl.totals;
    el.innerHTML = '<b>' + fmt(t.kcal) + ' kcal</b><span>P ' + fmt(t.p) + ' g</span><span>C ' + fmt(t.c) + ' g</span><span>G ' + fmt(t.f) + ' g</span>';
  }

  let realT;
  function onRealInput(input) {
    const { meal, day } = mealCtx();
    day.grams = day.grams || {};
    day.grams[meal.id] = day.grams[meal.id] || {};
    const i = input.dataset.real;
    if (input.value === '') delete day.grams[meal.id][i]; else day.grams[meal.id][i] = num(input.value);
    if (day.meals && day.meals[meal.id]) onMealToggle(day, meal.id, true);
    clearTimeout(realT); realT = setTimeout(() => A().saveDay(day), 300);
    renderMealTotals(plan(meal, day));
  }


  /* ---------------- Ricettario (v2.33) ----------------
     Una ricetta = ingredienti crudi in grammi + porzioni (+ peso cotto facoltativo).
     Diventa un "alimento" con i valori per 100 g e la porzione come unità: così si segna
     con lo stesso foglio di sempre (½, 1, 2 porzioni o grammi, Extra o al posto di un pasto). */
  let recipes = [];
  function saveRecipes() { DB.setKV('recipes', recipes); renderRecipeSettings(); }
  function recipeTotals(r) {
    return (r.items || []).reduce((t, it) => {
      const g = num(it.g), v = it.per100 || {};
      t.kcal += g * num(v.kcal) / 100; t.p += g * num(v.p) / 100; t.c += g * num(v.c) / 100; t.f += g * num(v.f) / 100; t.fib += g * num(v.fib) / 100; t.g += g;
      return t;
    }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0, g: 0 });
  }
  function recipeFood(r) {
    const t = recipeTotals(r);
    const w = num(r.cooked) > 0 ? num(r.cooked) : t.g;
    const k = w > 0 ? 100 / w : 0;
    const portions = Math.max(1, num(r.portions) || 1);
    const pg = Math.max(1, Math.round(w / portions));
    return { id: 'rc:' + r.id, recipeId: r.id, name: r.name || 'Ricetta', tag: 'ricetta',
      kcal: Math.round(t.kcal * k), p: Math.round(t.p * k * 10) / 10, c: Math.round(t.c * k * 10) / 10, f: Math.round(t.f * k * 10) / 10, fib: Math.round(t.fib * k * 10) / 10,
      unit: [pg, 'porzione', 'porzioni'], serving: pg, portionKcal: Math.round(t.kcal / portions), weight: Math.round(w), portions };
  }
  const rcPic = (name, size, cls) => {
    const k = window.PICS && window.PICS.forFood(name || '');
    return k ? window.PICS.img(k, size, cls) : '<span class="rc-em" aria-hidden="true">🍲</span>';
  };
  function recipeListHtml(withNew) {
    const list = recipes.slice().sort((a, b) => (b.used || 0) - (a.used || 0) || String(a.name).localeCompare(String(b.name), 'it'));
    return (list.length ? '<ul class="rc-list">' + list.map((r) => {
      const f = recipeFood(r);
      return '<li><button type="button" class="rc-item" data-meals="rc-open" data-rc="' + esc(r.id) + '"><span class="rc-pic">' + rcPic(r.name, 46) + '</span>' +
        '<span class="rc-t"><b>' + esc(r.name) + '</b><small>' + f.portions + (f.portions === 1 ? ' porzione' : ' porzioni') + ' · ' + r.items.length + (r.items.length === 1 ? ' ingrediente' : ' ingredienti') + '</small></span>' +
        '<span class="rc-k">' + fmt(f.portionKcal) + '<small>kcal/porz.</small></span></button></li>';
    }).join('') + '</ul>' : '<p class="rc-empty">Nessuna ricetta ancora. Crea la prima: scrivi gli ingredienti crudi una volta, poi la segni in un tocco.</p>') +
      (withNew ? '<button type="button" class="rc-new" data-meals="rc-new">＋ Nuova ricetta</button>' : '');
  }
  function renderRecipeSettings() {
    const el = document.getElementById('recipeSettings'); if (!el) return;
    el.innerHTML = recipeListHtml(true);
  }
  function openRecipes(view, id) {
    openAdd('recipes');
    if (view === 'new') { cur.draft = { id: '', name: '', portions: 2, cooked: '', items: [] }; cur.view = 'recipe'; renderAdd(); }
    else if (view === 'edit' && id) { const r = recipes.find((x) => x.id === id); if (r) { cur.draft = JSON.parse(JSON.stringify(r)); cur.view = 'recipe'; renderAdd(); } }
  }
  function renderRecipeEditor(box, head) {
    const d = cur.draft;
    const t = recipeTotals(d), f = recipeFood(d);
    box.innerHTML = head(d.id ? 'Modifica ricetta' : 'Nuova ricetta', 'Scrivi gli ingredienti crudi: il conto lo faccio io') +
      '<button class="btn btn-small" data-meals="rc-list">‹ Ricettario</button>' +
      '<div class="rc-ed">' +
      '<input type="text" id="rcName" class="rc-name" placeholder="Nome della ricetta (es. Torta spinaci e ricotta)" maxlength="60" value="' + esc(d.name) + '" aria-label="Nome della ricetta">' +
      '<div class="rc-row"><span class="rc-lbl">Porzioni</span><span class="rc-step"><button type="button" data-meals="rc-port" data-n="-1" aria-label="Una porzione in meno">−</button><b id="rcPort">' + (num(d.portions) || 1) + '</b><button type="button" data-meals="rc-port" data-n="1" aria-label="Una porzione in più">＋</button></span>' +
        '<label class="rc-cooked"><span>Peso cotto <small>facoltativo</small></span><input type="number" id="rcCooked" inputmode="numeric" min="0" placeholder="g" value="' + esc(d.cooked || '') + '"></label></div>' +
      '<ul class="rc-ings">' + d.items.map((it, i) => '<li><span class="rc-ipic">' + rcPic(it.name, 36) + '</span><span class="rc-it"><b>' + esc(it.name) + '</b><small>' + fmt(it.per100.kcal) + ' kcal/100 ' + esc(it.um || 'g') + '</small></span>' +
        '<label class="rc-g"><input type="number" inputmode="decimal" min="0" data-rc-i="' + i + '" value="' + num(it.g) + '" aria-label="Grammi di ' + esc(it.name) + '"><span>' + esc(it.um || 'g') + '</span></label>' +
        '<button type="button" class="rc-x" data-meals="rc-del-ing" data-i="' + i + '" aria-label="Togli ' + esc(it.name) + '">×</button></li>').join('') + '</ul>' +
      '<button type="button" class="rc-add" data-meals="rc-pick">＋ Aggiungi ingrediente</button>' +
      '<div class="rc-tot" id="rcTot">' + recipeTotHtml(d) + '</div>' +
      '<button class="btn btn-accent btn-block" data-meals="rc-save">' + (d.id ? '✓ Salva modifiche' : 'Salva ricetta') + '</button>' +
      (d.id ? '<div class="rc-more"><button type="button" class="linkbtn" data-meals="rc-dup">Duplica</button> · <button type="button" class="linkbtn rc-danger" data-meals="rc-del">Elimina</button></div>' : '') +
      '</div>';
  }
  function recipeTotHtml(d) {
    if (!d.items.length) return '<p class="rc-hint">Aggiungi gli ingredienti: vedrai qui kcal e macro a porzione.</p>';
    const f = recipeFood(d), n = f.portions;
    const t = recipeTotals(d);
    return '<div class="rc-th"><span><b>' + fmt(t.kcal / n) + '</b> kcal a porzione</span><small>≈ ' + fmt(f.serving) + ' g · ' + fmt(f.kcal) + ' kcal/100 g</small></div>' +
      '<div class="rc-mac"><span><b>' + fmt(t.p / n) + ' g</b>Proteine</span><span><b>' + fmt(t.c / n) + ' g</b>Carboidrati</span><span><b>' + fmt(t.f / n) + ' g</b>Grassi</span></div>' +
      (t.fib >= 1 ? '<small class="rc-fib">Fibre ' + fmt(t.fib / n, 1) + ' g a porzione · in tutto ' + fmt(t.kcal) + ' kcal e ' + fmt(t.g) + ' g crudi</small>' : '<small class="rc-fib">In tutto ' + fmt(t.kcal) + ' kcal e ' + fmt(t.g) + ' g crudi</small>');
  }
  function addIngredient(food, g) {
    const d = cur.draft; if (!d) return;
    d.items.push({ name: prettyName(food.name) || 'Ingrediente', g: Math.round(num(g) * 10) / 10, um: umOf(food),
      per100: { kcal: num(food.kcal), p: num(food.p), c: num(food.c), f: num(food.f), fib: num(food.fib) } });
    cur.pick = false; cur.sel = null; cur.g0 = null; cur.q = ''; cur.view = 'recipe'; renderAdd();
  }
  function recipeClick(a, b) {
    if (a === 'to-recipes' || a === 'rc-list') { cur.view = 'recipes'; cur.pick = false; renderAdd(); return true; }
    if (a === 'rc-new') { if (!cur || !document.getElementById('addSheet')) { openRecipes('new'); return true; } cur.draft = { id: '', name: '', portions: 2, cooked: '', items: [] }; cur.view = 'recipe'; renderAdd(); return true; }
    if (a === 'rc-open') {
      const r = recipes.find((x) => x.id === b.dataset.rc); if (!r) return true;
      if (!cur || !document.getElementById('addSheet')) { openRecipes('edit', r.id); return true; }
      cur.sel = recipeFood(r); cur.g0 = cur.sel.serving; cur.view = 'qty'; renderAdd(); return true;
    }
    if (a === 'rc-edit') { const r = recipes.find((x) => x.id === b.dataset.rc); if (r) { cur.draft = JSON.parse(JSON.stringify(r)); cur.view = 'recipe'; renderAdd(); } return true; }
    if (a === 'rc-port') { const d = cur.draft; d.portions = Math.max(1, Math.min(40, (num(d.portions) || 1) + Number(b.dataset.n))); $('#rcPort').textContent = d.portions; $('#rcTot').innerHTML = recipeTotHtml(d); return true; }
    if (a === 'rc-pick') { cur.pick = true; cur.q = ''; cur.view = 'search'; renderAdd(); return true; }
    if (a === 'rc-back') { cur.pick = false; cur.view = 'recipe'; renderAdd(); return true; }
    if (a === 'rc-del-ing') { cur.draft.items.splice(Number(b.dataset.i), 1); renderAdd(); return true; }
    if (a === 'rc-add-ing') { const g = num($('#qtyG').value); if (g > 0) addIngredient(cur.sel, g); return true; }
    if (a === 'rc-save') {
      const d = cur.draft; d.name = ($('#rcName').value || '').trim();
      if (!d.name) { A().toast('Dai un nome alla ricetta', 'var(--danger)'); $('#rcName').focus(); return true; }
      if (!d.items.length) { A().toast('Aggiungi almeno un ingrediente', 'var(--danger)'); return true; }
      d.items = d.items.filter((it) => num(it.g) > 0);
      if (!d.id) { d.id = 'r' + Date.now().toString(36); recipes.push(d); } else { const i = recipes.findIndex((x) => x.id === d.id); if (i >= 0) recipes[i] = d; else recipes.push(d); }
      saveRecipes(); A().toast('📖 Ricetta salvata: ' + d.name, 'var(--forza)');
      cur.view = 'recipes'; renderAdd(); return true;
    }
    if (a === 'rc-dup') { const d = JSON.parse(JSON.stringify(cur.draft)); d.id = ''; d.name = (d.name || 'Ricetta') + ' (copia)'; cur.draft = d; renderAdd(); return true; }
    if (a === 'rc-del') {
      const d = cur.draft; if (!d || !d.id) return true;
      if (!confirm('Eliminare la ricetta "' + d.name + '"? Quello che hai già segnato nei giorni passati resta.')) return true;
      recipes = recipes.filter((x) => x.id !== d.id); saveRecipes(); cur.view = 'recipes'; renderAdd(); return true;
    }
    return false;
  }
  function recipeInput(e) {
    if (!cur || !cur.draft) return false;
    const t = e.target;
    if (t.id === 'rcName') { cur.draft.name = t.value; return true; }
    if (t.id === 'rcCooked') { cur.draft.cooked = t.value ? num(t.value) : ''; $('#rcTot').innerHTML = recipeTotHtml(cur.draft); return true; }
    if (t.dataset && t.dataset.rcI != null) { const it = cur.draft.items[Number(t.dataset.rcI)]; if (it) { it.g = num(t.value); $('#rcTot').innerHTML = recipeTotHtml(cur.draft); } return true; }
    return false;
  }

  /* ---------------- Foglio "Aggiungi alimento" ---------------- */
  function openAdd(view, dest) {
    cur = { kind: 'add', view: view || 'search', q: '', sel: null, dest: dest || '' };
    A().openSheet('<div id="addSheet"></div>', () => { stopScan(); cur = null; A().refreshToday(); });
    renderAdd();
    if (cur.view === 'scan') startScan();
  }

  const isCode = (c) => /^\d{6,}$/.test(String(c || ''));
  function myProductList() {
    return Object.keys(products).map((code) => Object.assign({ id: 'bc:' + code, barcode: code, tag: 'mio' }, products[code]));
  }

  function destName() {
    const m = cur.dest && A().settings().meals.find((x) => x.id === cur.dest);
    return m ? 'al posto di ' + m.icon + ' ' + lower(m.name) : '';
  }

  // "Dove lo metto?": extra oppure al posto di un pasto
  function destPicker() {
    const day = A().getDay(A().viewKey());
    const meals = A().settings().meals.filter((m) => !(day.meals && day.meals[m.id]) || (day.replaced && day.replaced[m.id]) || m.id === cur.dest);
    return '<div class="dest"><span class="eyebrow">Dove lo segno?</span><div class="chips">' +
      '<label class="chip"><input type="radio" name="dest" value=""' + (cur.dest ? '' : ' checked') + '><span>➕ Extra</span></label>' +
      meals.map((m) => '<label class="chip"><input type="radio" name="dest" value="' + esc(m.id) + '"' + (cur.dest === m.id ? ' checked' : '') + '><span>' + (window.PICS ? window.PICS.meal(m.icon, 22, 'meal-pic-t') : esc(m.icon)) + ' Al posto di ' + esc(lower(m.name)) + '</span></label>').join('') +
      '</div></div>';
  }

  function estimateGrid() {
    return '<div class="est-grid">' + ESTIMATES.map((e) => '<button class="est" data-meals="est" data-est="' + e.id + '"><span>' + ((window.PICS && window.PICS.img(window.PICS.forFood(e.name), 40, 'est-pic')) || e.icon) + '</span><small>' + esc(e.name) + '</small></button>').join('') + '</div>';
  }

  const ico = (n, s, c) => (window.ICO ? window.ICO.svg(n, s, c) : '');

  function renderAdd() {
    const box = $('#addSheet'); if (!box || !cur) return;
    const head = (t, sub) => '<div class="sheet-head"><div><h3>' + t + '</h3>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>';
    const back = '<button class="btn btn-small" data-meals="add-back">‹ Indietro</button>';
    if (cur.view === 'recipes') {
      box.innerHTML = head('Ricettario', 'Le tue ricette: tocca per segnarla') + '<button class="btn btn-small" data-meals="add-back">‹ Cerca alimento</button>' + recipeListHtml(true);
      return;
    }
    if (cur.view === 'recipe') { renderRecipeEditor(box, head); return; }

    if (cur.view === 'search') {
      box.innerHTML = (cur.pick ? head('Aggiungi ingrediente', 'Alla ricetta "' + esc(cur.draft && cur.draft.name || 'nuova') + '"') + '<button class="btn btn-small" data-meals="rc-back">‹ Torna alla ricetta</button>' : head(cur.dest ? 'Cosa hai mangiato?' : cur.hub ? 'Aggiungi' : 'Aggiungi alimento', cur.dest ? esc(destName().replace(/^a/, 'A')) : cur.hub ? 'Cibo, attività o passi' : 'Fuori piano, sgarro o spuntino in più')) +
        (cur.hub && !cur.pick ? '<div class="hub-move hub-pro">' + [['hub-act', 'pulse', 'Attività', 'c-run'], ['hub-one', 'dumbbell', 'Esercizio', 'c-str'], ['hub-abs', 'core', 'Addominali', 'c-abs'], ['hub-schede', 'clipboard', 'Schede', 'c-plan'], ['hub-steps', 'route', 'Passi', 'c-step']]
          .map((h) => '<button class="hub-tile ' + h[3] + '" data-meals="' + h[0] + '"><span class="hub-ico">' + ico(h[1], 22) + '</span><span class="hub-lbl">' + h[2] + '</span></button>').join('') + '</div>' : '') +
        '<label class="food-search">' + ico('search', 19) + '<input type="search" id="foodQ" placeholder="Cerca cibo: pizza, birra, mandorle…" value="' + esc(cur.q) + '" aria-label="Cerca alimento" autocomplete="off"></label>' +
        '<div class="kc-actions ' + (cur.pick ? 'kc-3' : 'kc-4') + ' food-modes"><button class="btn fm-btn c-scan" data-meals="to-scan">' + ico('scan', 19) + 'Scansiona</button><button class="btn fm-btn c-est" data-meals="to-est">' + ico('sparkle', 19) + 'Stima</button><button class="btn fm-btn c-man" data-meals="to-manual">' + ico('pen', 19) + 'A mano</button>' + (cur.pick ? '' : '<button class="btn fm-btn c-rc" data-meals="to-recipes"><span class="fm-emo" aria-hidden="true">📖</span>Ricette</button>') + '</div>' +
        '<div id="recentBox" class="recent-box"></div>' +
        '<ul class="swap-list" id="foodRes"></ul>' +
        '<div id="dbBox" class="off-box db-box" aria-live="polite"></div>' +
        '<div id="offBox" class="off-box" aria-live="polite"></div>';
      renderResults();
      return;
    }
    if (cur.view === 'qty') {
      const f = cur.sel;
      const g0 = cur.g0 || f.serving || (f.unit ? f.unit[0] : 100);
      const chk = checkValues(f);
      box.innerHTML = head(esc(f.name), (f.brand ? esc(f.brand) + ' · ' : '') + (f.est ? '≈ ' : '') + fmt(f.kcal) + ' kcal per 100 ' + umOf(f)) + back +
        (f.est ? '<p class="note-est">✨ Stima con valori medi di "' + esc(f.estName || f.name) + '". Per il conto esatto <button class="linkbtn" data-meals="to-label">copia l\'etichetta</button>.</p>' : '') +
        (!chk.ok ? '<p class="note-warn">⚠️ ' + esc(chk.why) + ' <button class="linkbtn" data-meals="to-label">Correggi</button></p>' : '') +
        '<div class="qty"><label><span>Quantità (' + umOf(f) + ')</span><input type="number" id="qtyG" inputmode="decimal" min="1" value="' + g0 + '"></label><div class="qty-res" id="qtyRes"></div></div>' +
        (f.unit ? '<div class="quick quick-units">' + [0.5, 1, 2, 3, 4, 5, 6].map((n) => '<button type="button" class="qchip" data-meals="qty-unit" data-g="' + Math.round(f.unit[0] * n) + '">' + (n === 0.5 ? '½' : n) + ' ' + esc(n > 1 ? f.unit[2] : f.unit[1]) + '</button>').join('') +
          '<select class="qchip qmore" id="qtyMore" aria-label="Di più"><option value="">Di più ▾</option>' + [7, 8, 9, 10].map((n) => '<option value="' + Math.round(f.unit[0] * n) + '">' + n + ' ' + esc(f.unit[2]) + '</option>').join('') + '</select></div>' : '') +
        (cur.pick ? '<button class="btn btn-accent btn-block" data-meals="rc-add-ing">＋ Aggiungi alla ricetta</button>' :
        destPicker() +
        '<button class="btn btn-accent btn-block" data-meals="add-confirm">' + (cur.editId ? '✓ Salva modifica' : '➕ Aggiungi a oggi') + '</button>' +
        (f.recipeId ? '<p class="rc-more"><button type="button" class="linkbtn" data-meals="rc-edit" data-rc="' + esc(f.recipeId) + '">✏️ Modifica ricetta</button> · ' + f.portions + ' porzioni da ' + fmt(f.serving) + ' g</p>' : '')) +
        (f.prov && window.FOODDB ? FOODDB.creditHtml(f) : f.src === 'off' ? '<p class="hint small">Dati: <a href="https://world.openfoodfacts.org/product/' + esc(f.barcode) + '" target="_blank" rel="noopener">Open Food Facts</a> (licenza ODbL). Se l\'etichetta dice altro, vale l\'etichetta.</p>' : '');
      updateQty();
      return;
    }
    if (cur.view === 'manual') {
      const m = cur.manual || {};
      const u = manualUm();
      box.innerHTML = head(cur.editId ? 'Correggi alimento' : 'Inserisci a mano', cur.msg || 'Copia i valori dall\'etichetta') + back +
        (cur.warn ? '<p class="note-warn">⚠️ ' + esc(cur.warn) + ' Controlla e premi di nuovo per confermare.</p>' : '') +
        '<form class="ev-form" id="manualForm">' +
        '<input type="text" id="mName" placeholder="Nome (es. Barretta proteica)" required maxlength="60" value="' + esc(m.name || '') + '" aria-label="Nome">' +
        '<div class="um-row"><span>Si misura in</span><div class="um-tog">' + ['g', 'ml'].map((x) => '<button type="button" class="' + (x === u ? 'on' : '') + '" data-meals="um" data-u="' + x + '">' + (x === 'g' ? 'grammi (g)' : 'millilitri (ml)') + '</button>').join('') + '</div></div>' +
        '<label class="base-row"><span>Valori dell\'etichetta riferiti a</span><input type="number" inputmode="decimal" min="1" id="mBase" value="' + (m.base || 100) + '" aria-label="Quantità di riferimento"><span class="u-l">' + u + '</span></label>' +
        '<div class="form-grid">' +
        mf('mKcal', 'kcal', '', m.kcal, true) + mf('mP', 'Proteine', 'g', m.p) + mf('mC', 'Carboidrati', 'g', m.c) +
        mf('mF', 'Grassi', 'g', m.f) + mf('mFib', 'Fibre', 'g', m.fib) + mf('mG', 'Quantità', '<span class="u-l">' + u + '</span> ' + (u === 'ml' ? 'bevuti' : 'mangiati'), m.grams || 100, true) + '</div>' +
        '<p class="hint small">Di solito l\'etichetta indica "per 100 g" o, per le bevande, "per 100 ml": se usi i valori "per porzione" o "per confezione", scrivi sopra quanto è.</p>' +
        destPicker() +
        (isCode(m.barcode) ? '<p class="hint small">Codice: ' + esc(m.barcode) + '</p>' : '') +
        '<label class="r-repeat"><input type="checkbox" id="mSave"' + (isCode(m.barcode) || m.savedKey ? ' checked' : '') + '> ' + (m.savedKey ? 'Salvato in "I miei prodotti" (aggiorno anche lì)' : 'Salva in "I miei prodotti"' + (isCode(m.barcode) ? ' (la prossima scansione lo trova subito, anche offline)' : '')) + '</label>' +
        '<button class="btn btn-accent btn-block" type="submit">' + (cur.editId ? '✓ Salva modifica' : '➕ Aggiungi a oggi') + '</button></form>';
      return;
    }
    if (cur.view === 'est') {
      const bc = cur.manual && cur.manual.barcode;
      box.innerHTML = head(bc ? 'Prodotto non trovato' : '✨ Stima veloce', bc ? (cur.msg || 'Scegli cosa assomiglia di più') : 'Scegli la categoria: uso valori medi') + back +
        (bc ? '<p class="note-est">Nessun problema: scegli la categoria più simile e uso valori medi. Lo ricordo per la prossima scansione.</p>' +
          '<input type="text" id="estName" placeholder="Nome (facoltativo)" maxlength="60" value="' + esc((cur.manual && cur.manual.name) || '') + '" aria-label="Nome del prodotto">' : '') +
        estimateGrid() +
        (bc ? '<button class="btn btn-block" data-meals="to-label">📝 Preferisco copiare l\'etichetta</button>' : '');
      return;
    }
    if (cur.view === 'scan') {
      box.innerHTML = head('Scansiona codice a barre', 'Inquadra il codice dentro il riquadro') + back +
        '<div class="scan-box"><video id="scanVideo" playsinline muted autoplay></video><div class="scan-frame"><i></i></div></div>' +
        '<p class="hint small" id="scanStatus">Avvio fotocamera…</p>' +
        '<form class="scan-manual" id="codeForm"><input type="text" inputmode="numeric" id="codeIn" placeholder="oppure scrivi il codice" aria-label="Codice a barre" pattern="[0-9]{6,14}"><button class="btn" type="submit">Cerca</button></form>';
    }
  }
  function manualUm() { return cur.umSet || umOf({ name: (document.getElementById('mName') || {}).value || (cur.manual && cur.manual.name) }); }
  function syncUm() {
    const u = manualUm();
    document.querySelectorAll('#manualForm .u-l').forEach((s) => { s.textContent = u; });
    document.querySelectorAll('[data-meals="um"]').forEach((b) => b.classList.toggle('on', b.dataset.u === u));
    const q = document.querySelector('#mG') && document.querySelector('#mG').closest('label');
    if (q) { const sm = q.querySelector('small'); if (sm) sm.innerHTML = '<span class="u-l">' + u + '</span> ' + (u === 'ml' ? 'bevuti' : 'mangiati'); }
  }
  function mf(id, label, unit, v, req) {
    return '<label class="field"><span>' + label + ' <small>' + unit + '</small></span><input type="number" inputmode="decimal" step="0.1" min="0" id="' + id + '" value="' + (v === undefined || v === null ? '' : v) + '"' + (req ? ' required' : '') + '></label>';
  }

  /* Cibi recenti: gli ultimi alimenti aggiunti, uno per nome, con l'ultima quantità */
  function recentFoods(limit) {
    const days = (A().allDays() || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const out = [], seen = new Set();
    for (const d of days) {
      for (const x of (d.extras || []).slice().reverse()) {
        const k = x.name.trim().toLowerCase();
        if (seen.has(k) || !x.grams) continue;
        seen.add(k);
        const per = x.per100 || { kcal: (x.kcal / x.grams) * 100, p: (x.p / x.grams) * 100, c: (x.c / x.grams) * 100, f: (x.f / x.grams) * 100, fib: ((x.fib || 0) / x.grams) * 100 };
        out.push({ id: 'rec:' + out.length, um: x.um, name: prettyName(x.name), barcode: x.barcode, est: x.est, grams: x.grams, kcal: Math.round(per.kcal), p: Math.round(per.p * 10) / 10, c: Math.round(per.c * 10) / 10, f: Math.round(per.f * 10) / 10, fib: Math.round((per.fib || 0) * 10) / 10, tag: 'recente' });
        if (out.length >= (limit || 8)) return out;
      }
    }
    return out;
  }

  function renderResults() {
    const box = $('#recentBox');
    if (box) {
      const rec = cur.q ? [] : recentFoods(8);
      cur.recent = rec;
      box.innerHTML = rec.length ? '<span class="eyebrow eb-ico">' + ico('recent', 14) + 'Mangiati di recente · tocca per riaggiungere</span><div class="rec-chips">' + rec.map((f, i) =>
        '<button class="rec-chip" data-meals="recent" data-i="' + i + '"><strong>' + esc(f.name) + '</strong><small>' + fmt(f.grams) + ' ' + umOf(f) + ' · ' + fmt((f.kcal * f.grams) / 100) + ' kcal</small></button>').join('') + '</div>' : '';
    }
    const res = F.search(cur.q, myProductList());
    $('#foodRes').innerHTML = res.length ? res.map((f) =>
      '<li><button class="swap-item has-thumb" data-meals="sel" data-food="' + esc(f.id) + '">' + thumb(f, foodIcon(f.name, f.tag === 'mio' ? '📦' : '🍽️'), 'fthumb-sm') + '<span class="swap-t"><strong>' + esc(f.name) + '</strong><small>' + (f.tag === 'mio' ? ico('box', 13, 'ico-inl') + ' ' + esc(f.brand || 'I miei prodotti') + ' · ' : esc(F.TAG_LABEL[f.tag] || '') + ' · ') + fmt(f.kcal) + ' kcal/100 ' + umOf(f) + '</small></span><b>›</b></button></li>').join('')
      : '<li class="hint">' + (cur.q.trim().length >= 3 ? 'Nessun alimento base con questo nome: guarda le banche dati qui sotto.' : 'Nessun risultato. Prova "Inserisci a mano" o lo scanner.') + '</li>';
    renderDb();
    scheduleOff();
  }

  /* ---------------- Banche dati: CREA, USDA, alimenti verificati condivisi (js/fooddb.js) ---------------- */
  let dbSeq = 0;
  function renderDb(extra) {
    const box = $('#dbBox'); if (!box) return;
    const q = (cur.q || '').trim();
    if (!window.FOODDB || q.length < 2) { box.innerHTML = ''; cur.db = []; return; }
    const seq = ++dbSeq;
    FOODDB.ready().then(() => {
      if (seq !== dbSeq || !cur) return;
      const st = FOODDB.status();
      if (!st.crea && !st.usda && !st.supabase && !st.cached) { box.innerHTML = ''; return; }
      let list = FOODDB.searchLocal(q, 20);
      const paint = (busy) => {
        if (seq !== dbSeq || !$('#dbBox')) return;
        cur.db = list;
        $('#dbBox').innerHTML = '<span class="eyebrow eb-ico">' + ico('layers', 14) + 'Banche dati' + (list.length ? ' · ' + list.length : '') + '</span>' +
          (list.length ? '<ul class="swap-list">' + list.map((f, i) =>
            '<li><button class="swap-item has-thumb" data-meals="sel-db" data-i="' + i + '">' + thumb(f, foodIcon(f.name, '🍽️'), 'fthumb-sm') + '<span class="swap-t"><strong>' + esc(f.name) + '</strong><small><span class="db-src db-' + esc(f.prov.source) + '">' + esc(FOODDB.label(f)) + '</span> ' + (f.brand ? esc(f.brand) + ' · ' : '') + fmt(f.kcal) + ' kcal/100 ' + umOf(f) + ' · P ' + fmt(f.p) + ' · C ' + fmt(f.c) + ' · G ' + fmt(f.f) + '</small></span><b>›</b></button></li>').join('') + '</ul>'
            : '<p class="hint small">' + (busy ? 'Cerco…' : 'Nessun alimento con questo nome nelle banche dati.') + '</p>') +
          (st.supabase && !cur.usdaDone && q.length >= 3 ? '<button class="btn btn-block off-more" data-meals="db-usda">Cerca anche in USDA (nomi in inglese)</button>' : '');
      };
      const add = (more) => { const seen = new Set(list.map((x) => x.barcode || x.id)); more.forEach((x) => { const k = x.barcode || x.id; if (!seen.has(k)) { seen.add(k); list.push(x); } }); };
      if (extra) add(extra);
      paint(st.supabase);
      if (st.supabase) FOODDB.searchCommunity(q).then((more) => { add(more); paint(false); }).catch(() => paint(false));
    });
  }

  /* ---------------- Prodotti di marca: ricerca per nome su Open Food Facts ----------------
     Dal telefono, come lo scanner. Solo prodotti con valori completi e credibili; prima quelli venduti in Italia. */
  const OFF_FIELDS = 'code,product_name,product_name_it,brands,nutriments,serving_quantity,image_front_small_url,image_front_thumb_url,countries_tags';
  const offCache = new Map();
  let offTimer = null, offSeq = 0;
  // prodotto del database → nostro formato; null se i dati non sono di qualità
  function offProd(p, strict) {
    const n = (p && p.nutriments) || {};
    let kcal = n['energy-kcal_100g'];
    if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
    const has = (k) => n[k] !== undefined && n[k] !== null && n[k] !== '' && isFinite(Number(n[k]));
    if (kcal == null || (strict && !(has('proteins_100g') && has('carbohydrates_100g') && has('fat_100g')))) return null;
    const name = prettyName(p.product_name_it || p.product_name || '');
    if (strict && (!name || name.length < 3)) return null;
    const prod = { src: 'off', name: name || 'Prodotto ' + p.code, brand: prettyName((p.brands || '').split(',')[0].trim()), kcal: Math.round(kcal), p: round1(n.proteins_100g), c: round1(n.carbohydrates_100g), f: round1(n.fat_100g), fib: round1(n.fiber_100g), serving: num(p.serving_quantity) || undefined, img: p.image_front_small_url || p.image_front_thumb_url || '' };
    const chk = checkValues(prod);
    if (!chk.ok) {
      if (strict) return null; // nella ricerca scarto i dati incoerenti
      if (prod.p + prod.c + prod.f > 3 && prod.p + prod.c + prod.f <= 102) prod.kcal = Math.round(chk.macro);
    }
    return prod;
  }
  function scheduleOff() {
    clearTimeout(offTimer);
    const box = $('#offBox'); if (!box) return;
    const q = (cur.q || '').trim();
    if (q.length < 3) { box.innerHTML = ''; return; }
    if (!navigator.onLine) { box.innerHTML = '<p class="hint small">Sei offline: la ricerca tra i prodotti di marca torna quando sei connesso.</p>'; return; }
    if (offCache.has(q.toLowerCase())) { renderOff(q, offCache.get(q.toLowerCase())); return; }
    box.innerHTML = '<p class="off-wait"><span class="off-spin" aria-hidden="true"></span>Cerco «' + esc(q) + '» tra i prodotti di marca…</p>';
    offTimer = setTimeout(() => offSearch(q, 1), 650);
  }
  async function offSearch(q, page) {
    const seq = ++offSeq;
    const key = q.toLowerCase();
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 12000);
      const url = 'https://it.openfoodfacts.org/cgi/search.pl?action=process&json=1&search_simple=1&sort_by=unique_scans_n&page_size=50&page=' + page +
        '&search_terms=' + encodeURIComponent(q) + '&fields=' + OFF_FIELDS;
      // con la cache locale la stessa ricerca non richiama Open Food Facts (e restano 10 ricerche al minuto al massimo)
      const data = window.FOODDB ? await FOODDB.offSearchJson(url) : await (await fetch(url, { signal: ctrl.signal })).json();
      clearTimeout(to);
      if (seq !== offSeq || !cur || (cur.q || '').trim().toLowerCase() !== key) return; // nel frattempo hai scritto altro
      const prev = page > 1 && offCache.get(key) ? offCache.get(key) : { list: [], seen: new Set(), page: 0, more: false };
      (data.products || []).forEach((p) => {
        if (!p || !p.code) return;
        const prod = offProd(p, true); if (!prod) return;
        const sig = (prod.name + '|' + prod.brand).toLowerCase();
        if (prev.seen.has(sig) || prev.seen.has(p.code)) return;
        prev.seen.add(sig); prev.seen.add(p.code);
        prod.it = (p.countries_tags || []).includes('en:italy');
        const full = window.FOODCORE && FOODCORE.fromOff(p); if (full) prod.prov = full.prov;
        prev.list.push(Object.assign({ id: 'off:' + p.code, barcode: String(p.code) }, prod));
      });
      // prima i prodotti venduti in Italia, poi gli altri (dentro ogni gruppo resta l'ordine di popolarità)
      prev.list.sort((a, b) => (b.it ? 1 : 0) - (a.it ? 1 : 0));
      prev.page = page; prev.more = (data.count || 0) > page * 50;
      offCache.set(key, prev);
      renderOff(q, prev);
    } catch (e) {
      if (seq !== offSeq) return;
      const box = $('#offBox');
      if (box) box.innerHTML = '<p class="hint small">Ricerca tra i prodotti di marca non riuscita. <button class="linkbtn" data-meals="off-retry">Riprova</button></p>';
    }
  }
  function renderOff(q, r) {
    const box = $('#offBox'); if (!box) return;
    cur.off = r.list;
    box.innerHTML = '<span class="eyebrow eb-ico">' + ico('box', 14) + 'Prodotti di marca' + (r.list.length ? ' · ' + r.list.length : '') + '</span>' +
      (r.list.length ? '<ul class="swap-list">' + r.list.map((f, i) =>
        '<li><button class="swap-item has-thumb" data-meals="sel-off" data-i="' + i + '">' + thumb(f, foodIcon(f.name, '📦'), 'fthumb-sm') + '<span class="swap-t"><strong>' + esc(f.name) + '</strong><small>' + (f.brand ? esc(f.brand) + ' · ' : '') + fmt(f.kcal) + ' kcal/100 ' + umOf(f) + ' · P ' + fmt(f.p) + ' · C ' + fmt(f.c) + ' · G ' + fmt(f.f) + '</small></span><b>›</b></button></li>').join('') + '</ul>'
        : '<p class="hint small">Nessun prodotto di marca con valori completi per «' + esc(q) + '».</p>') +
      (r.more ? '<button class="btn btn-block off-more" data-meals="off-more">Mostra altri prodotti</button>' : '') +
      '<p class="hint small off-src">Dati: Open Food Facts (licenza ODbL). Mostro solo prodotti con calorie e macro completi e coerenti.</p>';
  }

  function updateQty() {
    const f = cur.sel, g = num($('#qtyG').value);
    const t = F.totals([{ food: f, g }]);
    $('#qtyRes').innerHTML = '<b>' + fmt(t.kcal) + ' kcal</b><small>P ' + fmt(t.p) + ' · C ' + fmt(t.c) + ' · G ' + fmt(t.f) + (t.fib >= 0.5 ? ' · Fibre ' + fmt(t.fib, t.fib < 10 ? 1 : 0) : '') + '</small>';
    // evidenzia il numero di pezzi scelto
    document.querySelectorAll('.quick-units .qchip[data-g]').forEach((c) => c.classList.toggle('on', num(c.dataset.g) === g));
    const mo = $('#qtyMore');
    if (mo) { const o = [...mo.options].find((x) => x.value && num(x.value) === g); mo.value = o ? o.value : ''; mo.classList.toggle('on', !!o); }
  }

  function pickedDest() { const r = document.querySelector('input[name="dest"]:checked'); return r ? r.value : (cur.dest || ''); }

  function addExtra(f, grams) {
    const day = A().getDay(A().viewKey());
    const t = F.totals([{ food: f, g: grams }]);
    const dest = pickedDest();
    const isEdit = !!cur.editId;
    day.extras = day.extras || [];
    const item = { id: cur.editId || Date.now().toString(36), name: prettyName(f.name) || 'Alimento', grams, kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), fib: Math.round(t.fib * 10) / 10, barcode: f.barcode || undefined, img: f.img || undefined, est: f.est ? true : undefined, meal: dest || undefined, um: umOf(f),
      per100: { kcal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f), fib: num(f.fib) } };
    const oldIdx = cur.editId ? day.extras.findIndex((x) => x.id === cur.editId) : -1;
    const oldMeal = oldIdx >= 0 ? day.extras[oldIdx].meal : null;
    if (oldIdx >= 0) day.extras[oldIdx] = item; else day.extras.push(item);
    // pasto sostituito: conta come fatto, ma valgono le calorie di quello che hai mangiato davvero
    if (dest) {
      if (day.skipped) delete day.skipped[dest];
      day.replaced = day.replaced || {}; day.replaced[dest] = true;
      day.meals[dest] = true;
      day.eaten = day.eaten || {}; day.eaten[dest] = { kcal: 0, p: 0, c: 0, f: 0 };
    }
    if (oldMeal && oldMeal !== dest && !day.extras.some((x) => x.meal === oldMeal)) { day.meals[oldMeal] = false; onMealToggle(day, oldMeal, false); }
    A().saveDay(day);
    A().closeSheet();
    const m = dest && A().settings().meals.find((x) => x.id === dest);
    A().toast((isEdit ? '✓ Corretto: ' : (m ? m.icon + ' ' + m.name + ' segnato: ' : '➕ ')) + f.name + ' · ' + fmt(t.kcal) + ' kcal' + (m || isEdit ? ' ✓' : '. Contare è già scegliere 👍'), 'var(--diet)', 2600);
    if (m && window.APP.playCheck) window.APP.playCheck();
  }

  function useEstimate(id) {
    const e = ESTIMATES.find((x) => x.id === id); if (!e) return;
    const bc = cur.manual && cur.manual.barcode;
    const nm = ($('#estName') && $('#estName').value.trim()) || (cur.manual && cur.manual.name) || e.name;
    const prod = { src: 'stima', est: true, estName: e.name, name: nm, kcal: e.kcal, p: e.p, c: e.c, f: e.f, fib: e.fib || 0, serving: e.s };
    if (bc) { products[bc] = prod; saveProducts(); }
    cur.sel = Object.assign({ id: bc ? 'bc:' + bc : 'est:' + id, barcode: bc }, prod);
    cur.view = 'qty'; renderAdd();
  }

  // Dalla quantità/stima al modulo "etichetta" già compilato
  function toLabel() {
    const s = cur.sel || {};
    const g = $('#qtyG') ? num($('#qtyG').value) : 100;
    cur.manual = Object.assign({}, cur.manual || {}, { barcode: s.barcode || (cur.manual && cur.manual.barcode), name: s.name || (cur.manual && cur.manual.name) || '', grams: g || 100 });
    if (s.kcal != null && !s.est) Object.assign(cur.manual, { kcal: s.kcal, p: s.p, c: s.c, f: s.f, fib: s.fib });
    cur.view = 'manual'; cur.msg = 'Copia i valori dall\'etichetta'; cur.warn = '';
    renderAdd();
  }

  function editExtra(id) {
    const day = A().getDay(A().viewKey());
    const x = (day.extras || []).find((e) => e.id === id); if (!x) return;
    const per = x.per100 || { kcal: x.grams ? x.kcal / x.grams * 100 : 0, p: x.grams ? x.p / x.grams * 100 : 0, c: x.grams ? x.c / x.grams * 100 : 0, f: x.grams ? x.f / x.grams * 100 : 0, fib: x.grams ? (x.fib || 0) / x.grams * 100 : 0 };
    const r = (v) => Math.round(v * 10) / 10;
    openAdd('manual', x.meal || '');
    cur.editId = id;
    // già tra "I miei prodotti"? (dal codice o, per quelli vecchi, dal nome)
    const nm = prettyName(x.name).toLowerCase();
    const savedKey = x.barcode && products[x.barcode] ? x.barcode : Object.keys(products).find((k) => prettyName(products[k].name).toLowerCase() === nm) || '';
    cur.manual = { savedKey, name: prettyName(x.name), barcode: x.barcode, grams: x.grams, kcal: r(per.kcal), p: r(per.p), c: r(per.c), f: r(per.f), fib: r(per.fib || 0) };
    if (x.um) cur.umSet = x.um;
    cur.msg = 'Valori per 100 ' + umOf(x) + ' · cambia quello che non torna';
    renderAdd();
  }

  /* ---------------- Scanner ---------------- */
  let stream = null, timer = null, detector = null, zxReader = null, canvas = null;

  function setStatus(t) { const el = $('#scanStatus'); if (el) el.textContent = t; }

  function loadZxing() {
    if (window.ZXing) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/zxing.min.js'; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function startScan() {
    const video = $('#scanVideo');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setStatus('Fotocamera non disponibile: scrivi il codice qui sotto.'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) { setStatus('Permesso fotocamera negato o non disponibile. Puoi scrivere il codice qui sotto.'); return; }
    if (!cur || cur.view !== 'scan' || !video) { stopScan(); return; }
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* iOS può richiedere un tocco */ }
    try {
      if ('BarcodeDetector' in window) {
        const fm = await window.BarcodeDetector.getSupportedFormats();
        if (fm.includes('ean_13')) detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((x) => fm.includes(x)) });
      }
      if (!detector) {
        setStatus('Carico il lettore…');
        await loadZxing();
        const Z = window.ZXing;
        const hints = new Map();
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
        hints.set(Z.DecodeHintType.TRY_HARDER, true);
        zxReader = new Z.MultiFormatReader(); zxReader.setHints(hints);
        canvas = document.createElement('canvas');
      }
    } catch (e) { setStatus('Lettore non disponibile: scrivi il codice qui sotto.'); return; }
    setStatus('Inquadra il codice a barre, tienilo fermo e ben illuminato.');
    tick();
  }

  async function tick() {
    if (!stream) return;
    const video = $('#scanVideo');
    let code = null;
    if (video && video.readyState >= 2) {
      try {
        if (detector) {
          const r = await detector.detect(video);
          if (r && r[0]) code = r[0].rawValue;
        } else if (zxReader) {
          const vw = video.videoWidth, vh = video.videoHeight;
          const cw = Math.min(800, vw), ch = Math.round((cw / vw) * vh * 0.5);
          canvas.width = cw; canvas.height = ch;
          // banda centrale: lì c'è il riquadro di mira
          canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, vh * 0.25, vw, vh * 0.5, 0, 0, cw, ch);
          const Z = window.ZXing;
          const bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
          try { code = zxReader.decode(bmp).getText(); } catch (e) { /* nessun codice in questo fotogramma */ }
        }
      } catch (e) { /* riprova */ }
    }
    if (code) { stopScan(); if (navigator.vibrate) navigator.vibrate(40); lookup(code); return; }
    timer = setTimeout(tick, 250);
  }

  function stopScan() {
    clearTimeout(timer); timer = null;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  }

  async function lookup(code) {
    code = String(code).replace(/\D/g, '');
    if (products[code]) { cur.view = 'qty'; cur.sel = Object.assign({ id: 'bc:' + code, barcode: code }, products[code]); renderAdd(); return; }
    cur.view = 'scan'; renderAdd(); setStatus('Cerco il prodotto ' + code + '…');
    try {
      if (!navigator.onLine) throw new Error('offline');
      // cache locale → alimenti verificati su Supabase → Open Food Facts API v3 → USDA (js/fooddb.js)
      const r = await FOODDB.byBarcode(code);
      if (r.offline || r.error) throw new Error('rete');
      const rec = r.rec;
      const name = prettyName((rec && rec.name) || r.name || '');
      const p = !!rec || !!r.name;
      if (rec && rec.kcal != null) {
        const prod = { src: rec.prov.source, name: name || 'Prodotto ' + code, brand: prettyName(rec.brand || ''), kcal: Math.round(rec.kcal), p: round1(rec.p), c: round1(rec.c), f: round1(rec.f), fib: round1(rec.fib), serving: num(rec.serving) || undefined, img: rec.img || '', prov: rec.prov, lang: rec.lang };
        if (rec.um === 'ml') prod.um = 'ml';
        // dati sbagliati nel database: se i macro sono credibili ricalcolo le calorie da quelli
        const chk = checkValues(prod);
        if (!chk.ok && prod.p + prod.c + prod.f > 3 && prod.p + prod.c + prod.f <= 102) prod.kcal = Math.round(chk.macro);
        products[code] = prod; saveProducts();
        cur.view = 'qty'; cur.sel = Object.assign({ id: 'bc:' + code, barcode: code }, prod); renderAdd();
        return;
      }
      cur.view = 'est'; cur.manual = { barcode: code, name };
      cur.msg = p ? 'Trovato "' + (name || code) + '", ma senza calorie' : 'Codice ' + code + ' non presente nel database';
      renderAdd();
    } catch (e) {
      cur.view = 'est'; cur.manual = { barcode: code };
      cur.msg = navigator.onLine ? 'Ricerca non riuscita' : 'Sei offline';
      renderAdd();
    }
  }
  function round1(v) { return Math.round(num(v) * 10) / 10; }

  /* ---------------- Impostazioni: alimenti esclusi e prodotti ---------------- */
  function openPrefs() {
    const ex = A().settings().excluded || [];
    const tags = Object.keys(F.TAG_LABEL).filter((t) => t !== 'extra');
    const seen = new Set();
    A().openSheet('<div class="sheet-head"><div><h3>Alimenti che non mangio</h3><p class="muted">Non li userò nelle porzioni né nelle alternative.</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      tags.map((t) => '<h4>' + F.TAG_LABEL[t] + '</h4><div class="chips">' + Object.values(F.FOOD).filter((f) => f.tag === t && !seen.has(f.name) && seen.add(f.name)).map((f) =>
        '<label class="chip chip-x"><input type="checkbox" data-excl="' + f.id + '"' + (ex.includes(f.id) ? ' checked' : '') + '><span>' + esc(f.name) + '</span></label>').join('') + '</div>').join(''),
      () => A().refreshToday());
  }
  function onExclChange(input) {
    const st = A().settings();
    const f = F.FOOD[input.dataset.excl];
    const ids = Object.values(F.FOOD).filter((x) => x.name === f.name).map((x) => x.id);
    st.excluded = (st.excluded || []).filter((id) => !ids.includes(id));
    if (input.checked) st.excluded.push(...ids);
    A().saveSettings();
  }

  function openProducts() {
    const list = myProductList();
    A().openSheet('<div class="sheet-head"><div><h3>I miei prodotti</h3><p class="muted">Salvati dalle scansioni: funzionano anche offline.</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      (list.length ? '<ul class="ev-list">' + list.map((p) => '<li>' + thumb(p, foodIcon(p.name, '📦'), 'up-emoji') + '<span class="up-body"><strong>' + esc(p.name) + '</strong><small>' + esc(p.brand || '') + ' · ' + fmt(p.kcal) + ' kcal/100 ' + umOf(p) + (/^\d+$/.test(p.barcode) ? ' · ' + esc(p.barcode) : '') + '</small></span><button class="x x-pen" data-meals="ren-product" data-code="' + esc(p.barcode) + '" aria-label="Rinomina ' + esc(p.name) + '">✎</button><button class="x" data-meals="del-product" data-code="' + esc(p.barcode) + '" aria-label="Elimina">×</button></li>').join('') + '</ul>'
        : '<p class="hint">Nessun prodotto salvato. Scansiona un codice a barre da "Aggiungi alimento".</p>'));
  }

  /* ---------------- Eventi ---------------- */
  function onClick(e) {
    const b = e.target.closest('[data-meals]');
    if (!b) return false;
    const a = b.dataset.meals;
    const day = () => A().getDay(A().viewKey());
    if (/^(to-recipes|rc-)/.test(a) && recipeClick(a, b)) return true;
    if (a === 'go-body') { A().showTab('corpo'); return true; }
    if (a === 'add') { openAdd('search'); return true; }
    if (a === 'scan') { openAdd('scan'); return true; }
    if (a === 'quick') { openAdd('search'); cur.hub = true; renderAdd(); return true; }
    if (a === 'recent') { const f = cur.recent && cur.recent[Number(b.dataset.i)]; if (f) { cur.sel = f; cur.g0 = f.grams; cur.view = 'qty'; renderAdd(); } return true; }
    if (a === 'hub-schede') { A().closeSheet(); setTimeout(() => window.SCHEDE && window.SCHEDE.open('hub'), 260); return true; }
    if (a === 'hub-one') { A().closeSheet(); setTimeout(() => window.ACT && window.ACT.open('one'), 260); return true; }
    if (a === 'hub-abs') {
      A().closeSheet();
      setTimeout(() => {
        if (A().showTab) A().showTab('oggi');
        if (A().showPane) A().showPane('move');
        const box = document.getElementById('absBox'); if (!box) return;
        const t = box.previousElementSibling || box;
        t.scrollIntoView({ block: 'start', behavior: 'smooth' });
        box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
      }, 260);
      return true;
    }
    if (a === 'hub-act' || a === 'hub-steps') {
      A().closeSheet();
      setTimeout(() => { if (window.ACT) { window.ACT.open('log'); if (a === 'hub-steps') setTimeout(() => { const i = $('#stepIn'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 250); } }, 260);
      return true;
    }
    if (a === 'eat-other') { const id = cur.mealId; A().closeSheet(); setTimeout(() => openAdd('search', id), 260); return true; }
    if (a === 'unreplace') {
      const { meal, day: d } = mealCtx();
      d.extras = (d.extras || []).filter((x) => x.meal !== meal.id);
      if (d.replaced) delete d.replaced[meal.id];
      d.meals[meal.id] = false; delete (d.eaten || {})[meal.id];
      A().saveDay(d); A().closeSheet(); return true;
    }
    if (a === 'more-extras') { showAllExtras = !showAllExtras; renderCard(day()); return true; }
    if (a === 'edit-extra') { editExtra(b.dataset.id); return true; }
    if (a === 'um') { cur.umSet = b.dataset.u; syncUm(); return true; }
    if (a === 'to-est') { cur.view = 'est'; cur.manual = null; renderAdd(); return true; }
    if (a === 'est') { useEstimate(b.dataset.est); return true; }
    if (a === 'to-label') { toLabel(); return true; }
    if (a === 'del-extra') {
      const d = day(); const x = (d.extras || []).find((e) => e.id === b.dataset.id);
      d.extras = (d.extras || []).filter((e) => e.id !== b.dataset.id);
      if (x && x.meal && !d.extras.some((e) => e.meal === x.meal)) { d.meals[x.meal] = false; onMealToggle(d, x.meal, false); }
      A().saveDay(d); A().refreshToday(); return true;
    }
    if (a === 'swap') { cur.swap = Number(b.dataset.i); renderMeal(); return true; }
    if (a === 'back') { cur.swap = null; renderMeal(); return true; }
    if (a === 'pick') {
      const { st, meal, day: d, pl } = mealCtx();
      const ids = pl.items.map((x) => x.food.id);
      ids[cur.swap] = b.dataset.food;
      d.foods = d.foods || {}; d.foods[meal.id] = ids;
      if (d.grams && d.grams[meal.id]) delete d.grams[meal.id][cur.swap];
      if ($('#swapAlways') && $('#swapAlways').checked) { st.mealFoods = st.mealFoods || {}; st.mealFoods[meal.id] = ids.slice(); A().saveSettings(); }
      if (d.meals && d.meals[meal.id]) onMealToggle(d, meal.id, true);
      A().saveDay(d);
      cur.swap = null; renderMeal();
      return true;
    }
    if (a === 'toggle') {
      const btn = document.querySelector('.task[data-kind="meal"][data-id="' + CSS.escape(cur.mealId) + '"]');
      if (btn) btn.click();
      renderMeal();
      return true;
    }
    if (a === 'reset-real') { const { meal, day: d } = mealCtx(); if (d.grams) delete d.grams[meal.id]; if (d.meals && d.meals[meal.id]) onMealToggle(d, meal.id, true); A().saveDay(d); renderMeal(); return true; }
    if (a === 'add-back') { stopScan(); if (cur.editId) { A().closeSheet(); return true; } cur.view = 'search'; cur.msg = ''; cur.warn = ''; cur.g0 = null; renderAdd(); return true; }
    if (a === 'to-scan') { cur.view = 'scan'; renderAdd(); startScan(); return true; }
    if (a === 'to-manual') { cur.view = 'manual'; cur.manual = { name: cur.q }; cur.msg = ''; cur.warn = ''; renderAdd(); return true; }
    if (a === 'sel') {
      const id = b.dataset.food;
      cur.sel = id.startsWith('bc:') ? myProductList().find((p) => p.id === id) : F.FOOD[id];
      cur.view = 'qty'; renderAdd(); return true;
    }
    if (a === 'qty-unit') { $('#qtyG').value = b.dataset.g; const mo = $('#qtyMore'); if (mo) mo.value = ''; updateQty(); return true; }
    if (a === 'add-confirm') {
      const g = num($('#qtyG').value); if (!(g > 0)) return true;
      // prodotto trovato con la ricerca: lo salvo in "I miei prodotti" (poi lo trovi anche offline)
      const s = cur.sel;
      if (s && s.src === 'off' && s.barcode && !products[s.barcode]) { const keep = Object.assign({}, s); delete keep.id; delete keep.barcode; delete keep.it; products[s.barcode] = keep; saveProducts(); }
      // alimento da una banca dati: resta in cache (anche offline) e, se verificato, viene condiviso su Supabase
      if (s && s.prov && window.FOODDB && !s.est) { FOODDB.remember(Object.assign({}, s, { id: s.id && !/^bc:/.test(s.id) ? s.id : s.prov.source + ':' + s.prov.id })); FOODDB.share(s); }
      if (s && s.recipeId) { const r = recipes.find((x) => x.id === s.recipeId); if (r) { r.used = (r.used || 0) + 1; saveRecipes(); } }
      addExtra(s, g); return true;
    }
    if (a === 'sel-db') { const f = cur.db && cur.db[Number(b.dataset.i)]; if (f) { cur.sel = Object.assign({}, f); cur.view = 'qty'; renderAdd(); } return true; }
    if (a === 'db-usda') {
      b.disabled = true; b.textContent = 'Cerco in USDA…'; cur.usdaDone = true;
      FOODDB.searchUsda(cur.q.trim()).then((l) => renderDb(l)).catch(() => { b.disabled = false; b.textContent = 'USDA non raggiungibile · riprova'; cur.usdaDone = false; });
      return true;
    }
    if (a === 'sel-off') { const f = cur.off && cur.off[Number(b.dataset.i)]; if (f) { cur.sel = Object.assign({}, f); cur.view = 'qty'; renderAdd(); } return true; }
    if (a === 'off-more') { const r = offCache.get((cur.q || '').trim().toLowerCase()); if (r) { b.disabled = true; b.textContent = 'Carico…'; offSearch(cur.q.trim(), r.page + 1); } return true; }
    if (a === 'off-retry') { offCache.delete((cur.q || '').trim().toLowerCase()); scheduleOff(); return true; }
    if (a === 'prefs') { openPrefs(); return true; }
    if (a === 'products') { openProducts(); return true; }
    if (a === 'ren-product') {
      const pr = products[b.dataset.code]; if (!pr) return true;
      const n = prettyName(window.prompt('Nome del prodotto', pr.name) || '');
      if (n && n !== pr.name) {
        const old = pr.name; pr.name = n.slice(0, 60); saveProducts();
        // aggiorno anche quello che hai già segnato oggi con questo prodotto
        const d = A().getDay(A().viewKey());
        if ((d.extras || []).some((x) => x.barcode === b.dataset.code && x.name === old)) { d.extras.forEach((x) => { if (x.barcode === b.dataset.code) x.name = pr.name; }); A().saveDay(d); A().refreshToday(); }
      }
      openProducts(); return true;
    }
    if (a === 'del-product') { delete products[b.dataset.code]; saveProducts(); openProducts(); return true; }
    return false;
  }

  function onInput(e) {
    const t = e.target;
    if (recipeInput(e)) return true;
    if (e.type === 'change' && (t.id === 'foodQ' || t.id === 'qtyG' || (t.dataset && t.dataset.real !== undefined))) return true;
    if (t.dataset && t.dataset.real !== undefined && cur && cur.kind === 'meal') { onRealInput(t); return true; }
    if (t.id === 'foodQ') { cur.q = t.value; cur.usdaDone = false; renderResults(); return true; }
    if (t.id === 'qtyG') { updateQty(); return true; }
    if (t.id === 'qtyMore') { if (t.value) { $('#qtyG').value = t.value; updateQty(); } return true; }
    if (t.id === 'mName') { if (!cur.umSet) syncUm(); return true; }
    if (t.dataset && t.dataset.excl) { if (e.type === 'change') onExclChange(t); return true; }
    return false;
  }

  function onSubmit(e) {
    if (e.target.id === 'manualForm') {
      e.preventDefault();
      const base = num($('#mBase').value) || 100;
      const k = 100 / base, r1 = (v) => Math.round(v * k * 10) / 10;
      const f = { name: $('#mName').value.trim() || 'Alimento', kcal: Math.round(num($('#mKcal').value) * k), p: r1(num($('#mP').value)), c: r1(num($('#mC').value)), f: r1(num($('#mF').value)), fib: Math.min(100, r1(num($('#mFib').value))) };
      const g = num($('#mG').value) || 100;
      f.um = manualUm();
      const code = cur.manual && cur.manual.barcode;
      const chk = checkValues(f);
      const sig = JSON.stringify([f.kcal, f.p, f.c, f.f]);
      if (!chk.ok && cur.warnSig !== sig) {
        cur.warn = chk.why; cur.warnSig = sig;
        cur.manual = Object.assign({}, cur.manual, { name: f.name, kcal: $('#mKcal').value, p: $('#mP').value, c: $('#mC').value, f: $('#mF').value, fib: $('#mFib').value, grams: g, base });
        cur.dest = pickedDest();
        renderAdd(); return true;
      }
      const savedKey = cur.manual && cur.manual.savedKey;
      if ($('#mSave') && $('#mSave').checked) {
        const key = savedKey || code || 'm' + Date.now().toString(36);
        products[key] = Object.assign({}, products[key] || {}, f); saveProducts();
        f.barcode = key; // l'alimento resta collegato al prodotto: la spunta resta su quando lo riapri
        if (products[key].img) f.img = products[key].img;
      } else if (savedKey && products[savedKey]) {
        delete products[savedKey]; saveProducts();
        f.barcode = isCode(code) ? code : undefined;
      } else f.barcode = code;
      if (cur.pick) { addIngredient(f, g); return true; }
      addExtra(f, g);
      return true;
    }
    if (e.target.id === 'codeForm') {
      e.preventDefault();
      const v = $('#codeIn').value.replace(/\D/g, '');
      if (v.length >= 6) { stopScan(); lookup(v); }
      return true;
    }
    return false;
  }

  window.MEALS = { renderRecipeSettings, openRecipes, foodIcon, load, plan, summaryLine, replacedInfo, openAdd, onMealToggle, eatenTotals, renderCard, openMeal, onClick, onInput, onSubmit, stopScan, refreshSnapshots };
})();
