/* Illustrazioni 3D di cibi e sezioni (icons/pics/*.webp, sfondo trasparente).
   PICS.forFood(nome) → chiave dell'immagine o '' (allora resta l'emoji). */
(function () {
  'use strict';
  const KEYS = ['torta-salata', 'pollo', 'manzo', 'salmone', 'tonno', 'uova', 'formaggio', 'mozzarella', 'ricotta', 'prosciutto', 'bresaola', 'pane', 'riso', 'pasta', 'patate', 'avena', 'legumi',
    'verdure', 'insalata', 'avocado', 'olio', 'fruttasecca', 'frutta', 'bosco', 'yogurt', 'cola', 'acqua', 'caffe', 'tisana', 'proteine', 'integratori', 'allenamento', 'salute',
    'calorie', 'peso', 'progressi', 'obiettivi', 'pasti', 'piano', 'misure', 'risultati',
    'piselli', 'gamberi', 'pancetta', 'cosce', 'pollo-arrosto', 'pane-integrale', 'patate-dolci', 'quinoa', 'couscous', 'zucchine', 'carote', 'peperoni', 'pomodori', 'spinaci', 'banana',
    'mela', 'cocco', 'noci', 'anacardi', 'pistacchi', 'nocciole', 'cioccolato', 'burro-arachidi', 'miele', 'latte', 'energy', 'whey', 'creatina', 'acqua-limone', 'smoothie',
    'centrifugato', 'mealprep', 'zuppa'];
  // l'ordine conta: bevande e piatti composti prima degli ingredienti ("pasta al pomodoro" è pasta)
  const RULES = [
    [/birra|vino|spritz|cocktail|aperol|prosecco/, ''],
    [/smoothie|frullat|frappè|frappe|milkshake/, 'smoothie'],
    [/centrifug|estratto|detox|succo verde|green juice/, 'centrifugato'],
    [/succo|spremut|nettare|limonata/, ''],
    [/energy|red ?bull|monster|burn\b|isotonic|gatorade|powerade/, 'energy'],
    [/coca|\bcola\b|bibit[ae] zero|cola zero|pepsi|fanta|sprite|chinotto|aranciata/, 'cola'],
    [/acqua (e|col|con) limone|limone e acqua|acqua aromatizzat/, 'acqua-limone'],
    [/\bacqua\b|minerale|levissima|san benedetto|sant.anna|frizzante/, 'acqua'],
    [/caff|espresso|cappuccin|ginseng|latte macchiato|macchiat/, 'caffe'],
    [/(^|[^a-zà-ù])tè(?![a-zà-ù])|\bthe\b|\btea\b|tisana|infuso|camomill/, 'tisana'],
    [/barrett/, ''],
    [/(?<!fiocchi di |al |con )latte(?! di cocco| in polvere)|bevanda (di|alla) (soia|avena|mandorl|riso)/, 'latte'],
    [/yogurt|skyr|kefir|budino/, 'yogurt'],
    [/whey|isolat|caseina|proteine in polvere/, 'whey'],
    [/creatin/, 'creatina'],
    [/proteic|shake|bevanda proteica/, 'proteine'],
    [/integrator|vitamin|omega ?3|bcaa|multivitamin|magnesio|capsul|compress/, 'integratori'],
    [/torta (salat|rustic|pasqualin|di (verdur|spinac|zucchin|porr|patat|cipoll|erbett|biet))|torta.{0,20}(spinac|ricott|zucchin|verdur|porr|biet|erbett)|torta pasqualina|quiche|erbazzon|sfoglia (salat|ripien)|rustico|savory pie|bon ?roll|strudel (di verdur|salat|spinac)|fagottin[oi] (di|al|alla|con) (spinac|ricott|verdur|prosciut)|girell[ae] salat/, 'torta-salata'],
    [/meal ?prep|schiscetta|pranzo al sacco|bowl pollo/, 'mealprep'],
    [/burro d.? arachid|crema (di|d') ?arachid|peanut/, 'burro-arachidi'],
    [/cioccolat|cacao|fondente|nutella/, 'cioccolato'],
    [/miele/, 'miele'],
    [/cocco/, 'cocco'],
    [/anacard/, 'anacardi'],
    [/pistacch/, 'pistacchi'],
    [/nocciol/, 'nocciole'],
    [/\bnoc[ei]\b|noci (sgusciat|di)|gherigl/, 'noci'],
    [/arachid|mandorl|frutta secca|mix (di )?semi|semi (di|misti)/, 'fruttasecca'],
    [/ricott|fiocchi di latte|quark/, 'ricotta'],
    [/mozzarell|burrat|stracciatell|fior di latte|caprese/, 'mozzarella'],
    [/zupp|vellutat|minestr|passato di|brodo/, 'zuppa'],
    [/pasta (sfoglia|brisè|brisé|brise|frolla|fillo|phyllo|di pane)|pasta per pizza/, 'pane'],
    [/pasta|spaghett|penne|fusill|maccheron|lasagn|gnocch|tortell|ravioli|rigaton|linguin|tagliatell|farfall|piatto pronto/, 'pasta'],
    [/quinoa/, 'quinoa'],
    [/cous ?cous|bulgur|farro|orzo/, 'couscous'],
    [/riso|risott|basmati|paella|poke/, 'riso'],
    [/formagg|parmig|grana|pecorin|emmental|scamorz|gorgonzol|feta|provolon|asiago|fontina|caciott|stracchin/, 'formaggio'],
    [/uov|albume|frittat|omelette/, 'uova'],
    [/tonno/, 'tonno'],
    [/gamber|scamp|mazzancoll|frutti di mare|cozz|vongol|calamar|polpo|seppi/, 'gamberi'],
    [/salmon|pesce|merluzz|orata|branzin|sgombr|spigol|trot|sardin|alic|acciugh|baccal|sushi|platess|nasell/, 'salmone'],
    [/bresaol/, 'bresaola'],
    [/pancett|bacon|guancial|lardo/, 'pancetta'],
    [/prosciutt|speck|salum|salam|mortadel|coppa|fesa|affettat/, 'prosciutto'],
    [/pollo arrost|pollo al forno|pollo intero|girarrost/, 'pollo-arrosto'],
    [/cosc[ei]|fusi di|sovracosc|alette|\bali\b/, 'cosce'],
    [/pollo|tacchin|cotolett|nugget|anatra/, 'pollo'],
    [/manzo|carne|bistecc|fegat|trippa|ossobuc|spezzatin|scaloppin|involtin|brasato|bollito|cotechin|zampone|rognon|cuore di|coniglio|cervo|cinghial|capriol|roastbeef|carpaccio|tartare|stinco|tagliata|hamburger|burger|maiale|vitell|filetto|arrost|polpett|ragù|ragu|salsicc|agnell|kebab|lonza/, 'manzo'],
    [/avena|porridge|muesli|granola|cereal/, 'avena'],
    [/pane integrale|pan ?bauletto|pancarr|fette biscott|segale|pane (di|ai) cereal|toast|tramezzin|wasa|gallett/, 'pane-integrale'],
    [/pane|panin|piadin|wrap|bagel|cracker|grissin|focacc|baguette|ciabatt/, 'pane'],
    [/patat[ae] dolc|patata americana|batat/, 'patate-dolci'],
    [/patat|chips|fries/, 'patate'],
    [/pisell|taccol|edamame/, 'piselli'],
    [/fagiol(?!in)|ceci|lenticch|legum|edamame|hummus|soia|tofu/, 'legumi'],
    [/avocado|guacamole/, 'avocado'],
    [/olio|\bburro\b/, 'olio'],
    [/mirtill|lampon|frutti di bosco|\bmore\b|ribes|frago/, 'bosco'],
    [/banan/, 'banana'],
    [/\bmel[ae]\b|mela /, 'mela'],
    [/frutt|aranc|\bper[ae]\b|kiwi|\buva\b|anguri|melone|ananas|pesc[ah]e?\b|albicocc|mandarin|ciliegi|prugn/, 'frutta'],
    [/insalat|lattug|rucol|valerian|misticanza/, 'insalata'],
    [/spinac|bietol|cavolo nero|kale|cicori|catalogn|scarol|indivi|puntarell|cime di rap|friariell|broccolett|erbett|tarassac/, 'spinaci'],
    [/zucchin/, 'zucchine'],
    [/carot/, 'carote'],
    [/peperon(?!cin)/, 'peperoni'],
    [/pomodor|pachino|ciliegin|datterin/, 'pomodori'],
    [/verdur|broccol|melanzan|fagiolin|cavol|finocch|asparag|funghi/, 'verdure'],
  ];
  const src = (k) => 'icons/pics/' + k + '.webp';
  function forFood(name) {
    const n = ' ' + String(name || '').toLowerCase() + ' ';
    for (const [re, k] of RULES) if (re.test(n)) return k;
    return '';
  }
  // <img> pronto da mettere in un riquadro
  function img(k, size, cls) {
    if (!k || KEYS.indexOf(k) < 0) return '';
    return '<img class="pic ' + (cls || '') + '" src="' + src(k) + '" alt="" width="' + (size || 40) + '" height="' + (size || 40) + '" loading="lazy" decoding="async">';
  }
  // icone dei pasti (emoji nelle impostazioni) → illustrazione 3D
  const MEAL = { '☀️': 'avena', '☀': 'avena', '☕': 'caffe', '🥣': 'avena', '🍏': 'mela', '🍎': 'mela', '🍌': 'banana', '🥜': 'fruttasecca', '🥗': 'insalata',
    '🍽️': 'pasta', '🍽': 'pasta', '🍲': 'zuppa', '🥛': 'yogurt', '🥚': 'uova', '🍞': 'pane', '🐟': 'salmone', '🌙': 'tisana' };
  function forMeal(icon) { return MEAL[String(icon || '').trim()] || ''; }
  // <img> del pasto, oppure l'emoji così com'è se non c'è un'illustrazione
  function meal(icon, size, cls) {
    const k = forMeal(icon);
    if (k) return '<img class="pic meal-pic ' + (cls || '') + '" src="' + src(k) + '" alt="" width="' + (size || 28) + '" height="' + (size || 28) + '" decoding="async">';
    return String(icon || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  window.PICS = { KEYS, forFood, img, src, forMeal, meal };
  if (typeof module !== 'undefined' && module.exports) module.exports = { KEYS, forFood };
})();
