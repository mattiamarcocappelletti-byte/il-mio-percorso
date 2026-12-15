/* Segreti e consigli: uno al giorno, scelto in base all'allenamento di oggi */
(function () {
  'use strict';

  const CATS = {
    addome: { label: 'Addominali', icon: '🔥', color: '#7fa30f' },
    dieta: { label: 'Alimentazione', icon: '🥗', color: 'var(--diet)' },
    forza: { label: 'Forza', icon: '💪', color: 'var(--forza)' },
    corsa: { label: 'Corsa', icon: '🏃', color: 'var(--corsa)' },
    recupero: { label: 'Recupero', icon: '😴', color: 'var(--forza)' },
    mente: { label: 'Testa', icon: '🧠', color: 'var(--diet)' },
  };

  // t = titolo breve (usato anche nei messaggi), x = spiegazione
  const TIPS = [
    // ---- Addominali
    { c: 'addome', t: 'Gli addominali si scolpiscono a tavola', x: 'Ce li hai già: sono coperti da uno strato di grasso. Si vedono quando la massa grassa scende (indicativamente sotto il 12–15% per gli uomini, 20–22% per le donne). Il deficit calorico fa più di mille crunch.' },
    { c: 'addome', t: 'Non esiste il dimagrimento localizzato', x: 'Fare addominali non brucia il grasso della pancia in particolare: il corpo lo prende da dove vuole lui. Allena il core per forza e postura, e lascia alla dieta il resto.' },
    { c: 'addome', t: 'Il plank perfetto vale più di quello lungo', x: 'Glutei contratti, bacino leggermente in retroversione, ombelico verso la colonna. 3 serie da 30" fatte bene battono 2 minuti con la schiena che cede.' },
    { c: 'addome', t: 'Allena gli addominali come gli altri muscoli', x: 'Servono carico e progressione: 2–3 volte a settimana, 8–15 ripetizioni impegnative. Quando un esercizio diventa facile passa a una variante più difficile.' },
    { c: 'addome', t: 'Espira forte sullo sforzo', x: 'Nel crunch, nel dead bug e negli hollow espira tutta l\'aria mentre contrai: le costole scendono e l\'addome lavora molto di più.' },
    { c: 'addome', t: 'Squat e piegamenti allenano anche il core', x: 'Negli esercizi multiarticolari il core lavora per stabilizzare il tronco. Una base solida di squat, piegamenti e affondi fa bene anche agli addominali.' },
    { c: 'addome', t: 'La pancia gonfia non è (sempre) grasso', x: 'Sale, poca acqua, pasti molto abbondanti e poco sonno trattengono liquidi e gonfiano. Giudica i progressi sulla media settimanale, non sullo specchio di un giorno.' },
    { c: 'addome', t: 'Gli obliqui si allenano anche resistendo', x: 'Pallof press, plank laterale e camminate con un peso in una mano sola allenano il core a non ruotare: è la sua funzione principale.' },
    { c: 'addome', t: 'Il sonno pesa sulla pancia', x: 'Dormire meno di 6 ore aumenta fame e voglia di dolci il giorno dopo. Spesso il segreto per vedere gli addominali è andare a letto prima.' },

    // ---- Alimentazione
    { c: 'dieta', t: 'Proteine a ogni pasto', x: 'Distribuire le proteine in 3–5 pasti (20–40 g ciascuno) aiuta a mantenere i muscoli mentre dimagrisci e tiene la fame sotto controllo.' },
    { c: 'dieta', t: 'Riempi metà piatto di verdure', x: 'Tante fibre, pochissime calorie e molto volume: ti senti pieno con meno energia. Il trucco più semplice per stare nel deficit senza soffrire.' },
    { c: 'dieta', t: 'Pesa l\'olio, non stimarlo', x: 'Un cucchiaio sono circa 90 kcal e "un giro" ne vale spesso tre. È la fonte di errore più comune quando i conti non tornano.' },
    { c: 'dieta', t: 'Le calorie liquide non saziano', x: 'Succhi, bibite, alcol e caffè zuccherati aggiungono calorie senza togliere fame. Acqua, tè e caffè amaro sono i tuoi alleati.' },
    { c: 'dieta', t: 'La sete si traveste da fame', x: 'Prima di uno spuntino fuori programma bevi un bicchiere d\'acqua e aspetta 10 minuti. Spesso la voglia passa.' },
    { c: 'dieta', t: 'Mangia lentamente', x: 'Il segnale di sazietà arriva dopo circa 20 minuti. Posa la forchetta tra un boccone e l\'altro: mangerai meno senza accorgertene.' },
    { c: 'dieta', t: 'L\'80% conta più del 100%', x: 'Una dieta seguita bene l\'80% delle volte per mesi batte una dieta perfetta per due settimane. Per questo qui una giornata è valida dall\'80%.' },
    { c: 'dieta', t: 'Lo sgarro non rovina niente', x: 'Un pasto abbondante non annulla una settimana di deficit. Quello che fa danni è il "tanto ormai" dei giorni dopo: riparti dal pasto successivo.' },
    { c: 'dieta', t: 'La bilancia oscilla, la media no', x: 'Il peso può variare di 1–2 kg da un giorno all\'altro per acqua e cibo nell\'intestino. Pesati alla stessa ora e guarda l\'andamento sulle settimane.' },
    { c: 'dieta', t: 'Fai la spesa da sazio', x: 'Quello che non compri non lo mangi. Una lista e la pancia piena al supermercato valgono più della forza di volontà alle 22.' },
    { c: 'dieta', t: 'Prepara in anticipo', x: 'Cuocere cereali e proteine per 2–3 giorni rende la scelta giusta anche la più comoda. Le giornate storte si vincono la domenica.' },
    { c: 'dieta', t: 'Carboidrati intorno all\'allenamento', x: 'Non sono il nemico: mettili soprattutto nei pasti prima e dopo l\'allenamento, quando servono per spingere e recuperare.' },
    { c: 'dieta', t: 'Legumi: proteine e sazietà', x: 'Ceci, lenticchie e fagioli hanno proteine, tante fibre e saziano a lungo. Due o tre volte a settimana sono un ottimo secondo.' },
    { c: 'dieta', t: 'Lo yogurt greco è un jolly', x: 'Circa 10 g di proteine ogni 100 g, cremoso e versatile: colazione, merenda o base per salse al posto della maionese.' },
    { c: 'dieta', t: 'La cucina chiusa funziona', x: 'Molti extra arrivano la sera, per noia più che per fame. Un orario oltre cui non si mangia toglie la decisione: è già presa.' },
    { c: 'dieta', t: 'Non bere le calorie del weekend', x: 'Due birre e un aperitivo possono valere un pasto intero. Se esci, alterna ogni drink con un bicchiere d\'acqua.' },

    // ---- Forza
    { c: 'forza', t: 'Progressione o niente', x: 'Ogni settimana prova a fare un po\' di più: una ripetizione, qualche secondo, una variante più difficile. Senza progressione il corpo non ha motivo di cambiare.' },
    { c: 'forza', t: 'Fermati a 1–3 ripetizioni dal cedimento', x: 'Serve fatica vera, ma arrivare sempre al cedimento aumenta il recupero necessario senza dare più risultati. Lascia un paio di ripetizioni "in tasca".' },
    { c: 'forza', t: 'La tecnica prima del numero', x: 'Una ripetizione lenta e controllata vale più di tre fatte di slancio. Scendi in 2–3 secondi, risali deciso.' },
    { c: 'forza', t: 'Riscaldati con l\'esercizio stesso', x: 'Una serie leggera dello stesso movimento prepara articolazioni e muscoli meglio di 10 minuti di stretching statico prima di iniziare.' },
    { c: 'forza', t: 'Recupera tra le serie', x: '60–90 secondi per gli esercizi leggeri, 2–3 minuti per quelli pesanti. Recuperi troppo brevi ti fanno fare meno lavoro utile.' },
    { c: 'forza', t: 'La forza protegge i muscoli in dieta', x: 'In deficit calorico l\'allenamento con i pesi dice al corpo di tenersi i muscoli. Così il peso che perdi è soprattutto grasso.' },
    { c: 'forza', t: 'Squat profondo, ginocchia libere', x: 'È normale che le ginocchia superino le punte dei piedi: segui la direzione delle dita e scendi finché la schiena resta neutra.' },
    { c: 'forza', t: 'Piegamenti troppo facili? Rallenta', x: 'Scendi in 3 secondi, fermati 1 secondo vicino a terra, poi spingi. Oppure alza i piedi su una sedia: diventano subito più duri.' },
    { c: 'forza', t: 'Gli affondi rivelano lo squilibrio', x: 'Inizia sempre dalla gamba più debole e fai lo stesso numero di ripetizioni con l\'altra. Col tempo le due metà si pareggiano.' },
    { c: 'forza', t: 'Scrivi quello che fai', x: 'Annotare ripetizioni e varianti rende visibile la progressione ed è la motivazione più forte che ci sia: vedere che sei migliorato.' },

    // ---- Corsa
    { c: 'corsa', t: 'Corri piano per correre forte', x: 'Circa l\'80% dei chilometri va fatto a ritmo da conversazione: se riesci a parlare a frasi intere sei al ritmo giusto. Costruisce il fiato senza sfinirti.' },
    { c: 'corsa', t: 'Più 10% a settimana, al massimo', x: 'Aumentare chilometri o minuti in fretta è la causa più comune di infortuni. Sali gradualmente e ogni 3–4 settimane fai una settimana più leggera.' },
    { c: 'corsa', t: 'Passi corti e frequenti', x: 'Appoggiare il piede sotto il corpo, non davanti, riduce l\'impatto su ginocchia e tibie. Prova ad aumentare un po\' la frequenza dei passi.' },
    { c: 'corsa', t: 'Negli intervalli, parti calmo', x: 'La prima ripetuta deve sembrarti facile: l\'ultima deve essere veloce come la prima. Se rallenti molto, sei partito troppo forte.' },
    { c: 'corsa', t: 'Il lungo si corre lento', x: 'L\'uscita lunga serve ad abituare il corpo alla durata, non alla velocità. Rallenta pure di 30–60 secondi al chilometro rispetto al solito.' },
    { c: 'corsa', t: 'Le scarpe hanno una scadenza', x: 'Dopo circa 600–800 km l\'ammortizzazione cala. Se iniziano dolori nuovi senza motivo, guarda la suola delle scarpe.' },
    { c: 'corsa', t: 'Respira con la pancia', x: 'Respiri profondi con il diaframma riducono il fiatone e la fitta al fianco. Prova a inspirare per 3 passi ed espirare per 2.' },
    { c: 'corsa', t: 'Camminare non è barare', x: 'Alternare corsa e camminata è un metodo serio per costruire resistenza. Meglio 30 minuti con pause che 10 minuti e poi stop.' },
    { c: 'corsa', t: 'Rinforza polpacci e glutei', x: 'Calf raise, ponte glutei e affondi rendono la corsa più efficiente e proteggono ginocchia e tendine d\'Achille.' },
    { c: 'corsa', t: 'Il passo dice tutto', x: 'Segnare minuti e chilometri ti mostra i progressi: a parità di fatica, il passo al chilometro scende settimana dopo settimana.' },

    // ---- Recupero
    { c: 'recupero', t: 'I muscoli crescono mentre riposi', x: 'L\'allenamento è lo stimolo, il recupero è dove avviene il miglioramento. Il giorno di riposo fa parte del programma.' },
    { c: 'recupero', t: 'Dormi 7–9 ore', x: 'Il sonno migliora recupero, forza, umore e controllo della fame. È il "integratore" più efficace e gratuito che esista.' },
    { c: 'recupero', t: 'Il riposo attivo accelera il recupero', x: 'Una camminata di 30–40 minuti, un po\' di mobilità o una pedalata tranquilla fanno circolare il sangue senza affaticarti.' },
    { c: 'recupero', t: 'Indolenzimento non vuol dire allenamento riuscito', x: 'I dolori muscolari dei giorni dopo calano con l\'abitudine. Non servono per capire se ti sei allenato bene: la progressione sì.' },
    { c: 'recupero', t: 'Dolore acuto? Fermati', x: 'La fatica muscolare è normale; un dolore pungente, a un\'articolazione o che peggiora no. Meglio un giorno di stop che un mese fermo.' },
    { c: 'recupero', t: 'Cammina ogni giorno', x: '7–10 mila passi al giorno bruciano più calorie di quanto pensi, aiutano il recupero e non pesano sull\'allenamento.' },
    { c: 'recupero', t: 'Stretching dopo, non prima', x: 'L\'allungamento statico va bene a fine allenamento o la sera per rilassarti. Prima di allenarti preferisci movimenti dinamici.' },
    { c: 'recupero', t: 'Schermi spenti, sonno migliore', x: 'Abbassa le luci e lascia il telefono 30 minuti prima di dormire. Addormentarsi prima conta quanto dormire di più.' },

    // ---- Testa
    { c: 'mente', t: 'La motivazione va e viene, l\'abitudine resta', x: 'Non aspettare di avere voglia: rendi le cose automatiche. Stesso orario, stessa borsa pronta, stesso primo passo.' },
    { c: 'mente', t: 'La regola dei 5 minuti', x: 'Nei giorni no, promettiti solo 5 minuti di allenamento. Quasi sempre, una volta iniziato, finisci tutto.' },
    { c: 'mente', t: 'Non saltare due volte', x: 'Saltare un giorno capita. Il segreto delle serie lunghe è non saltarne mai due di fila.' },
    { c: 'mente', t: 'Fotografa i progressi', x: 'Una foto al mese, stessa luce e stessa posa. Lo specchio ogni giorno non vede i cambiamenti, le foto sì.' },
    { c: 'mente', t: 'Confrontati solo con te stesso', x: 'Ognuno parte da un punto diverso. L\'unico confronto utile è con te di un mese fa.' },
    { c: 'mente', t: 'Obiettivi di azione, non di risultato', x: '"Mi alleno 3 volte a settimana" lo controlli tu, "perdo 5 kg" no. Le azioni portano i risultati.' },
    { c: 'mente', t: 'Dillo a qualcuno', x: 'Condividere l\'obiettivo con un amico o allenarsi in compagnia aumenta molto la costanza. Coinvolgi qualcuno.' },
  ];

  TIPS.push(...[
    // ---- Alimentazione: frasi motivanti e intelligenti (v2.13)
    { c: 'dieta', t: 'Non devi mangiare perfetto, devi mangiare spesso bene', x: 'Una cena sbagliata non rovina una settimana giusta. Conta la media: 80% di scelte buone e il resto vivilo senza sensi di colpa. È così che si dura anni, non settimane.' },
    { c: 'dieta', t: 'La fame è un segnale, non un ordine', x: 'Prima di aprire il frigo bevi un bicchiere d\'acqua e aspetta 10 minuti. Spesso è sete, noia o stanchezza. Se dopo 10 minuti hai ancora fame, allora è fame vera: mangia e goditela.' },
    { c: 'dieta', t: 'Le proteine sono la tua assicurazione sui muscoli', x: 'In deficit il corpo può prendere energia anche dai muscoli. Una fonte proteica a ogni pasto (carne, pesce, uova, yogurt greco, legumi) gli dice: questi tienili. Dimagrisci di grasso, non di forma.' },
    { c: 'dieta', t: 'Il piatto si decide al supermercato', x: 'Quello che non compri non lo mangi alle 23. Fai la spesa a stomaco pieno e con la lista: è la decisione più facile della giornata, e ne evita dieci difficili.' },
    { c: 'dieta', t: 'Mangia lento: il cervello arriva in ritardo', x: 'Il senso di sazietà impiega circa 20 minuti a farsi sentire. Posa la forchetta tra un boccone e l\'altro: a parità di piatto ti alzi più sazio e con meno voglia di bis.' },
    { c: 'dieta', t: 'Le calorie liquide non saziano', x: 'Bibite, succhi, alcol e cappuccini zuccherati sommano centinaia di calorie senza toglierti la fame. Sostituirle con acqua, tè o bibite zero è il taglio più indolore che esista.' },
    { c: 'dieta', t: 'Pesare è sapere, stimare è sperare', x: 'L\'occhio sbaglia facilmente del 30–50%, soprattutto con pasta, olio e frutta secca. Pesa per due settimane: poi l\'occhio impara e potrai farne a meno.' },
    { c: 'dieta', t: 'L\'olio è sano, ma pesa', x: 'Un cucchiaio d\'olio sono circa 90 kcal. Misuralo col cucchiaio invece di versarlo a filo: non rinunci al gusto e risparmi facilmente 200 kcal al giorno.' },
    { c: 'dieta', t: 'Sgarrare non è fallire, mollare sì', x: 'Dopo uno sgarro il pasto successivo è normale, non "di punizione". Saltare pasti per compensare porta solo a più fame e al prossimo sgarro. Si riparte dal pasto dopo, sempre.' },
    { c: 'dieta', t: 'La costanza batte l\'intensità', x: 'Un deficit moderato tenuto per 6 mesi vale molto più di una dieta drastica tenuta per 3 settimane. Il miglior piano non è il più duro: è quello che riesci a seguire anche nelle giornate storte.' },
    { c: 'dieta', t: 'Prepara prima, scegli meglio', x: 'Quando hai fame decide la fame, non tu. Avere già pronto il pranzo di domani o uno spuntino sano in borsa ti toglie dalle scelte d\'impulso nei momenti peggiori.' },
    { c: 'dieta', t: 'La bilancia oscilla, la tendenza no', x: 'Acqua, sale, carboidrati e ciclo possono spostare il peso di 1–2 kg in un giorno. Guarda la media della settimana: è quella che racconta la verità.' },
    { c: 'dieta', t: 'Ogni pasto è una nuova occasione', x: 'Non serve aspettare lunedì per ricominciare. Il prossimo pasto è il momento giusto: una scelta buona adesso vale più di un piano perfetto da domani.' },
    { c: 'dieta', t: 'Il sonno è parte della dieta', x: 'Dormire meno di 6 ore aumenta gli ormoni della fame e la voglia di dolci il giorno dopo. Andare a letto mezz\'ora prima è una strategia alimentare, non solo di riposo.' },
    { c: 'dieta', t: 'Verdure prima, il resto dopo', x: 'Iniziare il pasto con verdure o un\'insalata riempie lo stomaco, rallenta l\'assorbimento degli zuccheri e ti fa arrivare al secondo con meno fame.' },
    { c: 'dieta', t: 'Non togliere, sostituisci', x: 'Vietarsi un cibo lo rende un\'ossessione. Trova la versione furba: yogurt greco con cacao al posto del budino, popcorn al posto delle patatine, cioccolato fondente al posto della barretta.' },
    // ---- Allenamento: frasi motivanti e intelligenti (v2.13)
    { c: 'forza', t: 'Il muscolo è il tuo miglior alleato per dimagrire', x: 'Più muscolo significa più energia consumata anche a riposo e un corpo più tonico a parità di peso. Allenarsi con i pesi mentre dimagrisci è ciò che trasforma "più magro" in "più in forma".' },
    { c: 'forza', t: 'Batti il te stesso della settimana scorsa', x: 'Una ripetizione o un chilo in più rispetto all\'ultima volta è progresso vero. Non devi battere nessun altro: segna i numeri e supera solo i tuoi.' },
    { c: 'forza', t: 'Le ultime due ripetizioni sono quelle che contano', x: 'Il muscolo cresce quando la serie diventa difficile. Se finisci la serie fresco come l\'hai iniziata, la prossima volta aumenta il carico o le ripetizioni.' },
    { c: 'forza', t: 'La tecnica è la tua armatura', x: 'Un carico sollevato male è un infortunio in rata. Prima impara il movimento con pesi leggeri, poi carica: andare piano all\'inizio è il modo più veloce di arrivare lontano.' },
    { c: 'forza', t: 'Allenarsi stanchi vale doppio', x: 'Le giornate in cui non hai voglia sono quelle che costruiscono l\'abitudine. Anche una versione ridotta dell\'allenamento conta: l\'importante è non saltare l\'appuntamento.' },
    { c: 'corsa', t: 'Corri lento per correre veloce', x: 'La maggior parte dei km va fatta a ritmo da conversazione. Costruisce il motore aerobico senza distruggerti, così puoi allenarti più spesso. La velocità arriva da sola.' },
    { c: 'corsa', t: 'Il primo km mente sempre', x: 'I primi minuti sono i più faticosi per tutti: il corpo sta ancora "accendendo" il sistema aerobico. Dagli 10 minuti prima di giudicare come sta andando la corsa.' },
    { c: 'corsa', t: 'Ogni corsa finita è una promessa mantenuta', x: 'Non importa il ritmo: sei uscito, hai corso, sei tornato. È questo che separa chi sogna di correre da chi corre davvero.' },
    { c: 'corsa', t: 'Le gambe si allenano, la testa si convince', x: 'Quando vuoi fermarti spesso il corpo ne ha ancora. Dividi la corsa in pezzi piccoli: arrivo al prossimo incrocio, poi al prossimo. Un pezzo alla volta si arriva ovunque.' },
    { c: 'corsa', t: 'Aumenta piano, arriva lontano', x: 'Non aumentare i km settimanali di più del 10% alla volta. Tendini e articolazioni si adattano più lentamente del fiato: rispettarli è ciò che ti tiene in strada tutto l\'anno.' },
    { c: 'recupero', t: 'Il riposo fa parte dell\'allenamento', x: 'I muscoli non crescono mentre ti alleni, ma mentre recuperi. Un giorno di riposo fatto bene non è un giorno perso: è il giorno in cui incassi il lavoro fatto.' },
    { c: 'recupero', t: 'Muoversi piano aiuta a recuperare', x: 'Nei giorni di riposo una camminata o 10 minuti di mobilità sciolgono la rigidità più del divano. Recupero attivo: il corpo ringrazia.' },
    { c: 'recupero', t: 'Il dolore buono e quello cattivo', x: 'Indolenzimento diffuso dopo 1–2 giorni è normale. Dolore acuto, localizzato o che peggiora con il movimento no: in quel caso fermati e ascolta il corpo.' },
    { c: 'mente', t: 'La motivazione ti fa partire, l\'abitudine ti fa arrivare', x: 'Non aspettare di avere voglia: la voglia arriva spesso dopo aver iniziato. Metti le scarpe, fai il primo esercizio. Il resto viene da sé.' },
    { c: 'mente', t: 'Diventi quello che fai ogni giorno', x: 'Ogni allenamento è un voto per la persona che vuoi diventare. Non serve vincere tutte le giornate: serve che la maggioranza dei voti vada nella direzione giusta.' },
    { c: 'mente', t: 'Il te stesso di domani ti ringrazierà', x: 'Ogni scelta di oggi è un regalo o un debito per il te di domani. Nelle giornate difficili chiediti: cosa vorrebbe che facessi il me stesso di tra tre mesi?' },
    { c: 'mente', t: 'Fatto è meglio di perfetto', x: 'Un allenamento da 20 minuti fatto batte uno da un\'ora rimandato. Abbassa l\'asticella nei giorni no, ma non saltare: la serie vale più della singola giornata.' },
    { c: 'addome', t: 'Il core forte protegge la schiena', x: 'Addominali e muscoli profondi lavorano come una cintura naturale: rendono più sicuri squat, stacchi e corsa e riducono il mal di schiena. Non è solo estetica, è salute.' },
    { c: 'addome', t: 'Respira mentre lavori', x: 'Negli esercizi per l\'addome espira durante lo sforzo e non trattenere il fiato. Il respiro controllato attiva i muscoli profondi e rende ogni ripetizione più efficace.' },
  ]);

  // Categorie più adatte al tipo di giornata
  const AFFINITY = {
    forza: ['forza', 'addome', 'dieta', 'mente'],
    corsa: ['corsa', 'dieta', 'recupero', 'mente'],
    riposo: ['recupero', 'dieta', 'addome', 'mente'],
  };

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function poolFor(type) {
    const cats = AFFINITY[type] || Object.keys(CATS);
    return TIPS.map((t, i) => i).filter((i) => cats.includes(TIPS[i].c));
  }

  // Segreti per sezione: Alimentazione e Allenamento (in base al tipo di giornata)
  const MOVE_CATS = { forza: ['forza', 'addome', 'mente'], corsa: ['corsa', 'recupero', 'mente'], riposo: ['recupero', 'addome', 'mente'] };
  function indexForPane(dateKey, pane, type, offset) {
    const cats = pane === 'cibo' ? ['dieta'] : (MOVE_CATS[type] || ['forza', 'corsa', 'recupero', 'addome', 'mente']);
    const pool = TIPS.map((t, i) => i).filter((i) => cats.includes(TIPS[i].c));
    return pool[(hash(dateKey + pane) + (offset || 0) * 7) % pool.length];
  }

  // Indice del segreto del giorno (stabile per data); offset = "un altro"
  function indexFor(dateKey, type, offset) {
    const pool = poolFor(type);
    return pool[(hash(dateKey) + (offset || 0) * 7) % pool.length];
  }

  // Un segreto della categoria indicata, diverso da quelli da escludere
  function pick(cat, seed, exclude) {
    const pool = TIPS.map((t, i) => i).filter((i) => (!cat || TIPS[i].c === cat) && !(exclude || []).includes(i));
    return pool.length ? pool[hash(String(seed)) % pool.length] : 0;
  }

  window.TIPS = { CATS, TIPS, indexFor, indexForPane, pick };
})();
