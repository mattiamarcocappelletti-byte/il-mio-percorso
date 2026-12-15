/* Illustrazioni 3D di cibi e sezioni (icons/pics/*.webp, sfondo trasparente).
   PICS.forFood(nome) → chiave dell'immagine o '' (allora resta l'emoji). */
(function () {
  'use strict';
  const KEYS = ['pollo', 'manzo', 'salmone', 'tonno', 'uova', 'formaggio', 'mozzarella', 'ricotta', 'prosciutto', 'bresaola', 'pane', 'riso', 'pasta', 'patate', 'avena', 'legumi',
    'verdure', 'insalata', 'avocado', 'olio', 'fruttasecca', 'frutta', 'bosco', 'yogurt', 'cola', 'acqua', 'caffe', 'tisana', 'proteine', 'integratori', 'allenamento', 'salute',
    'calorie', 'peso', 'progressi', 'obiettivi', 'pasti', 'piano', 'misure', 'risultati'];
  // l'ordine conta: bevande e piatti composti prima degli ingredienti ("pasta al pomodoro" è pasta)
  const RULES = [
    [/succo|spremut|nettare|smoothie|birra|vino|spritz|(?<!fiocchi di |al )latte(?! di| in polvere)/, ''],
    [/coca|\bcola\b|bibit[ae] zero|cola zero/, 'cola'],
    [/\bacqua\b|minerale|levissima|san benedetto|sant.anna|frizzante/, 'acqua'],
    [/caff|espresso|cappuccin|ginseng/, 'caffe'],
    [/(^|[^a-zà-ù])tè(?![a-zà-ù])|\bthe\b|\btea\b|tisana|infuso|camomill/, 'tisana'],
    [/barrett/, ''],
    [/yogurt|skyr|kefir|budino/, 'yogurt'],
    [/proteic|whey|shake|isolat|caseina|bevanda proteica/, 'proteine'],
    [/integrator|creatina|vitamin|omega ?3|bcaa|multivitamin|magnesio/, 'integratori'],
    [/burro d|arachid|noci|mandorl|nocciol|anacard|pistacch|frutta secca/, 'fruttasecca'],
    [/ricott|fiocchi di latte|quark/, 'ricotta'],
    [/mozzarell|burrat|stracciatell|fior di latte/, 'mozzarella'],
    [/pasta|spaghett|penne|fusill|maccheron|lasagn|gnocch|tortell|ravioli|rigaton|linguin|tagliatell|farfall|piatto pronto/, 'pasta'],
    [/riso|risott|basmati|paella|poke/, 'riso'],
    [/formagg|parmig|grana|pecorin|emmental|scamorz|gorgonzol|feta|provolon|asiago|fontina|caciott|stracchin/, 'formaggio'],
    [/uov|albume|frittat|omelette/, 'uova'],
    [/tonno/, 'tonno'],
    [/salmon|pesce|merluzz|orata|branzin|sgombr|spigol|trot|sardin|alic|acciugh|baccal|sushi|platess|nasell|gamber/, 'salmone'],
    [/bresaol/, 'bresaola'],
    [/prosciutt|speck|salum|salam|mortadel|pancett|coppa|fesa|affettat/, 'prosciutto'],
    [/pollo|tacchin|alette|\bali\b|cotolett|nugget|anatra/, 'pollo'],
    [/manzo|carne|bistecc|tagliata|hamburger|burger|maiale|vitell|filetto|arrost|polpett|ragù|ragu|salsicc|agnell|kebab|lonza/, 'manzo'],
    [/avena|porridge|muesli|granola|cereal/, 'avena'],
    [/pane|panin|piadin|toast|tramezzin|fette biscott|wrap|bagel|gallett|cracker|grissin/, 'pane'],
    [/patat|chips|fries/, 'patate'],
    [/fagiol(?!in)|ceci|lenticch|legum|pisell|edamame|hummus|soia|tofu/, 'legumi'],
    [/avocado|guacamole/, 'avocado'],
    [/olio|\bburro\b/, 'olio'],
    [/mirtill|lampon|frutti di bosco|\bmore\b|ribes/, 'bosco'],
    [/frutt|\bmel[ae]\b|banan|aranc|\bper[ae]\b|kiwi|frago|\buva\b|anguri|melone|ananas|pesc[ah]e?\b|albicocc|mandarin|ciliegi|prugn/, 'frutta'],
    [/insalat|lattug|rucol|valerian|misticanza/, 'insalata'],
    [/verdur|zucchin|spinac|broccol|pomodor|carot|peperon|melanzan|fagiolin|cavol|finocch|asparag|minestrone|funghi|zupp|vellutat/, 'verdure'],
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
  window.PICS = { KEYS, forFood, img, src };
  if (typeof module !== 'undefined' && module.exports) module.exports = { KEYS, forFood };
})();
