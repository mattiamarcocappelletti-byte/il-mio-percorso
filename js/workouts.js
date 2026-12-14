/* Libreria di allenamenti consigliati, divisi per categoria e livello.
   ex: [nome, serie/durata, nota facoltativa]. Le zone di corsa usano {Z1}…{Z5}: diventano battiti reali dall'età. */
(function () {
  'use strict';

  const CATS = [
    { id: 'core', name: 'Addome', icon: '🔥' },
    { id: 'alto', name: 'Petto e braccia', icon: '💪' },
    { id: 'gambe', name: 'Gambe e glutei', icon: '🍑' },
    { id: 'total', name: 'Total body', icon: '🤸' },
    { id: 'hiit', name: 'HIIT e cardio', icon: '⚡' },
    { id: 'corsa', name: 'Corsa', icon: '🏃' },
    { id: 'cammina', name: 'Camminata', icon: '🚶' },
    { id: 'palestra', name: 'Palestra', icon: '🏋️' },
    { id: 'mobilita', name: 'Mobilità', icon: '🧘' },
  ];
  const LEVEL = ['Base', 'Medio', 'Avanzato'];

  // type = tipo di attività per le calorie; lvl = intensità (0 leggera, 1 media, 2 intensa); level = difficoltà
  const W = [
    /* ---------- Addome ---------- */
    { id: 'core10', cat: 'core', icon: '🔥', name: 'Core 10\'', sub: 'Addominali e postura', type: 'corpo', min: 10, lvl: 1, level: 0, for: ['forza', 'riposo'], ex: [
      ['Plank', '3×30"', 'Glutei stretti, schiena dritta'], ['Dead bug', '3×10 per lato'], ['Crunch inverso', '3×12'], ['Plank laterale', '2×20" per lato'], ['Hollow hold', '3×20"'] ] },
    { id: 'abs15', cat: 'core', icon: '🔥', name: 'Addome scolpito 15\'', sub: 'Retto, obliqui e trasverso', type: 'corpo', min: 15, lvl: 1, level: 1, for: ['forza'], ex: [
      ['Crunch', '3×20', 'Espira forte in salita'], ['Russian twist', '3×20'], ['Leg raise', '3×12'], ['Bicycle crunch', '3×20'], ['Plank con tocco spalla', '3×16'], ['Mountain climber lenti', '3×20'] ] },
    { id: 'plank5', cat: 'core', icon: '⏱️', name: 'Sfida plank 5\'', sub: 'Tutto il core in 5 minuti', type: 'corpo', min: 5, lvl: 1, level: 1, for: ['riposo', 'corsa'], ex: [
      ['Plank', '1\''], ['Plank laterale destro', '30"'], ['Plank laterale sinistro', '30"'], ['Plank gomiti-mani', '1\''], ['Plank con gamba alzata', '1\''], ['Plank finale', '1\''] ] },
    { id: 'coreadv', cat: 'core', icon: '💎', name: 'Core avanzato 20\'', sub: 'Per chi vuole la tartaruga', type: 'corpo', min: 20, lvl: 2, level: 2, for: ['forza'], ex: [
      ['Hollow rock', '4×15'], ['V-up', '4×12'], ['Dragon flag negativa', '3×5', 'Scendi lento in 4-5"'], ['Ab wheel o roll-out con asciugamano', '3×10'], ['Plank laterale con rotazione', '3×10 per lato'], ['L-sit su sedie', '4×15"'] ] },

    /* ---------- Petto e braccia ---------- */
    { id: 'push0', cat: 'alto', icon: '💪', name: 'Flessioni da zero', sub: 'Impari le flessioni perfette', type: 'corpo', min: 15, lvl: 1, level: 0, for: ['forza'], ex: [
      ['Flessioni al muro', '3×15'], ['Flessioni su tavolo o divano', '3×10'], ['Flessioni sulle ginocchia', '3×8'], ['Negative: scendi in 3"', '3×5'], ['Plank alto', '3×30"'] ] },
    { id: 'push100', cat: 'alto', icon: '💯', name: '100 flessioni', sub: 'Dividile come vuoi, ma arriva a 100', type: 'corpo', min: 20, lvl: 2, level: 1, for: ['forza'], ex: [
      ['Serie 1', '20'], ['Serie 2', '20'], ['Serie 3', '20'], ['Serie 4', '20'], ['Serie 5', '20', 'Se serve, fai pause brevi o passa sulle ginocchia'] ] },
    { id: 'upper20', cat: 'alto', icon: '🦾', name: 'Parte alta 20\'', sub: 'Petto, spalle, tricipiti, schiena', type: 'corpo', min: 20, lvl: 1, level: 1, for: ['forza'], ex: [
      ['Flessioni', '4×12'], ['Pike push-up', '3×10'], ['Dip alla sedia', '3×12'], ['Rematore con zaino', '4×12'], ['Superman', '3×15'], ['Flessioni diamante', '2×max'] ] },
    { id: 'pushadv', cat: 'alto', icon: '🔱', name: 'Flessioni avanzate', sub: 'Varianti per spingere oltre', type: 'corpo', min: 25, lvl: 2, level: 2, for: ['forza'], ex: [
      ['Flessioni con piedi rialzati', '4×12'], ['Flessioni arciere', '3×6 per lato'], ['Flessioni esplosive', '3×8'], ['Pseudo planche push-up', '3×8'], ['Handstand hold al muro', '4×30"'] ] },

    /* ---------- Gambe e glutei ---------- */
    { id: 'gambe20', cat: 'gambe', icon: '🍑', name: 'Gambe e glutei 20\'', sub: 'Forza per correre meglio', type: 'corpo', min: 20, lvl: 1, level: 0, for: ['corsa', 'forza'], ex: [
      ['Squat', '4×15'], ['Affondi', '3×10 per gamba'], ['Ponte glutei', '3×15'], ['Sumo squat', '3×15'], ['Calf raise', '3×20'], ['Wall sit', '2×40"'] ] },
    { id: 'glutei15', cat: 'gambe', icon: '🍑', name: 'Glutei focus 15\'', sub: 'Attivazione e tono', type: 'corpo', min: 15, lvl: 1, level: 0, for: ['riposo', 'corsa'], ex: [
      ['Ponte glutei', '3×20'], ['Ponte su una gamba', '3×10 per lato'], ['Clamshell', '3×15 per lato'], ['Slanci all\'indietro a 4 zampe', '3×15 per lato'], ['Squat sumo con pausa', '3×12'] ] },
    { id: 'gambeadv', cat: 'gambe', icon: '🦵', name: 'Gambe di ferro 25\'', sub: 'Unilaterali e pliometria', type: 'corpo', min: 25, lvl: 2, level: 2, for: ['forza'], ex: [
      ['Squat bulgaro', '4×10 per gamba'], ['Jump squat', '4×10'], ['Pistol squat assistito', '3×6 per gamba'], ['Affondi saltati', '3×12'], ['Nordic curl assistito', '3×5'], ['Wall sit', '2×1\''] ] },

    /* ---------- Total body ---------- */
    { id: 'total20', cat: 'total', icon: '🤸', name: 'Total body 20\'', sub: '3 giri, tutto il corpo', type: 'corpo', min: 20, lvl: 1, level: 0, for: ['forza', 'riposo'], ex: [
      ['Squat', '3×15'], ['Flessioni (anche sulle ginocchia)', '3×10'], ['Affondi indietro', '3×10 per gamba'], ['Rematore con zaino', '3×12'], ['Plank', '3×30"'] ] },
    { id: 'emom20', cat: 'total', icon: '⏰', name: 'EMOM 20\'', sub: 'Ogni minuto parte un esercizio', type: 'hiit', min: 20, lvl: 2, level: 1, for: ['forza'], ex: [
      ['Minuto 1: 12 squat jump', '×5 giri'], ['Minuto 2: 10 flessioni', '×5 giri'], ['Minuto 3: 20 mountain climber', '×5 giri'], ['Minuto 4: 8 burpee', '×5 giri', 'Il tempo che avanza nel minuto è recupero'] ] },
    { id: 'deck', cat: 'total', icon: '🃏', name: 'Il mazzo di carte', sub: 'Gioco: 4 semi, 4 esercizi', type: 'hiit', min: 25, lvl: 2, level: 2, for: ['forza'], ex: [
      ['♥ Squat', 'quante il numero della carta'], ['♦ Flessioni', 'quante il numero della carta'], ['♣ Affondi', 'quante il numero della carta'], ['♠ Burpee', 'metà del numero'], ['Figure = 10, asso = 11', 'Pesca carte per 25 minuti'] ] },

    /* ---------- HIIT e cardio ---------- */
    { id: 'hiit15', cat: 'hiit', icon: '⚡', name: 'HIIT 15\'', sub: '3 giri · 40" lavoro, 20" pausa', type: 'hiit', min: 15, lvl: 2, level: 1, for: ['forza', 'corsa'], ex: [
      ['Jumping jack', '3×40"'], ['Squat jump', '3×40"'], ['Mountain climber', '3×40"'], ['Burpee', '3×40"'], ['Affondi alternati', '3×40"'] ] },
    { id: 'tabata', cat: 'hiit', icon: '🔥', name: 'Tabata 4\'', sub: '8 × (20" a tutta + 10" pausa)', type: 'hiit', min: 8, lvl: 2, level: 2, for: ['forza', 'corsa'], ex: [
      ['Riscaldamento', '3\''], ['Burpee o squat jump: 20" a tutta, 10" pausa', '×8'], ['Defaticamento', '1\''] ] },
    { id: 'cardio0', cat: 'hiit', icon: '🎵', name: 'Cardio dolce 15\'', sub: 'Senza salti, per il vicino di sotto', type: 'corpo', min: 15, lvl: 1, level: 0, for: ['riposo'], ex: [
      ['Marcia sul posto con braccia', '2\''], ['Step laterali', '2\''], ['Ginocchia al petto alternate', '2\''], ['Squat con braccia in alto', '2\''], ['Pugni avanti veloci', '2\''], ['Ripeti tutto', '1 giro'] ] },
    { id: 'corda', cat: 'hiit', icon: '🪢', name: 'Salto della corda 12\'', sub: 'Brucia tantissimo in poco tempo', type: 'hiit', min: 12, lvl: 2, level: 1, for: ['corsa'], ex: [
      ['Saltelli lenti', '2\''], ['10 × (30" veloce + 30" lento)', '10\''] ] },

    /* ---------- Corsa ---------- */
    { id: 'run5k', cat: 'corsa', icon: '🏃', name: 'Verso i 5 km', sub: 'Corsa e camminata alternate', type: 'corsa', min: 34, lvl: 0, level: 0, for: ['corsa', 'riposo'], ex: [
      ['Camminata di riscaldamento', '5\''], ['6 × (3\' corsa + 1\' camminata)', '24\''], ['Camminata di defaticamento', '5\''] ] },
    { id: 'z2_5k', cat: 'corsa', icon: '💚', name: '5 km in Z2', sub: 'Fondo lento: costruisce il motore', type: 'corsa', min: 35, km: 5, lvl: 0, level: 0, for: ['corsa'], ex: [
      ['Camminata veloce', '3\''], ['5 km in zona 2', '{Z2}', 'Devi riuscire a parlare a frasi intere. Se il battito sale, rallenta o cammina'], ['Stretching', '5\''] ] },
    { id: 'z2_45', cat: 'corsa', icon: '💚', name: 'Lungo Z2 45\'', sub: 'Resistenza e grasso come carburante', type: 'corsa', min: 45, lvl: 0, level: 1, for: ['corsa'], ex: [
      ['Partenza molto lenta', '5\' {Z1}'], ['Corsa costante in zona 2', '35\' {Z2}', 'Stesso passo dall\'inizio alla fine'], ['Defaticamento camminando', '5\''] ] },
    { id: 'interv', cat: 'corsa', icon: '⏱️', name: 'Intervalli 6×1\'', sub: 'Velocità e fiato', type: 'corsa', min: 30, lvl: 2, level: 1, for: ['corsa'], ex: [
      ['Riscaldamento corsa lenta', '10\' {Z2}'], ['6 × (1\' veloce + 2\' lento)', '18\' {Z4}', 'Il veloce è "faticoso ma controllato", non uno sprint'], ['Defaticamento', '5\''] ] },
    { id: 'fartlek', cat: 'corsa', icon: '🎲', name: 'Fartlek 30\'', sub: 'Giochi di ritmo, senza cronometro', type: 'corsa', min: 30, lvl: 1, level: 1, for: ['corsa'], ex: [
      ['Riscaldamento', '8\' {Z2}'], ['Accelera fino al prossimo lampione, poi recupera', '15\'', 'Alterna come ti senti: 8-10 allunghi'], ['Defaticamento', '7\' {Z1}'] ] },
    { id: 'tempo', cat: 'corsa', icon: '🔥', name: 'Tempo run 35\'', sub: 'Ritmo "comodamente duro"', type: 'corsa', min: 35, lvl: 2, level: 2, for: ['corsa'], ex: [
      ['Riscaldamento', '10\' {Z2}'], ['Corsa continua a ritmo soglia', '20\' {Z4}', 'Riesci a dire solo poche parole'], ['Defaticamento', '5\''] ] },
    { id: 'collina', cat: 'corsa', icon: '⛰️', name: 'Ripetute in salita', sub: 'Forza nelle gambe, tecnica migliore', type: 'corsa', min: 30, lvl: 2, level: 2, for: ['corsa'], ex: [
      ['Riscaldamento', '10\' {Z2}'], ['8 × 30" in salita decisa', 'recupero scendendo camminando'], ['Defaticamento', '8\''] ] },
    { id: 'progr', cat: 'corsa', icon: '📈', name: 'Progressivo 40\'', sub: 'Parti piano, chiudi forte', type: 'corsa', min: 40, lvl: 1, level: 1, for: ['corsa'], ex: [
      ['Primi 15\'', '{Z2}'], ['15\' più svelti', '{Z3}'], ['Ultimi 5\'', '{Z4}'], ['Defaticamento', '5\''] ] },
    { id: 'z2_10k', cat: 'corsa', icon: '🏅', name: '10 km in Z2', sub: 'Il traguardo dei 10 km, con calma', type: 'corsa', min: 70, km: 10, lvl: 0, level: 2, for: ['corsa'], ex: [
      ['10 km in zona 2', '{Z2}', 'Porta acqua se fa caldo'], ['Stretching', '5\''] ] },

    /* ---------- Camminata ---------- */
    { id: 'walk30', cat: 'cammina', icon: '🚶', name: 'Camminata veloce 30\'', sub: 'Brucia senza stancare', type: 'camminata', min: 30, lvl: 2, level: 0, for: ['riposo', 'forza'], ex: [
      ['Camminata tranquilla', '5\''], ['Camminata veloce', '20\' {Z2}'], ['Defaticamento e stretching', '5\''] ] },
    { id: 'walk10k', cat: 'cammina', icon: '👣', name: '10.000 passi', sub: 'Circa 7 km a passo normale', type: 'camminata', min: 90, km: 7, lvl: 1, level: 1, for: ['riposo'], ex: [
      ['Mattina', '3.000 passi'], ['Pausa pranzo', '3.000 passi'], ['Sera', '4.000 passi', 'Anche spezzati: contano tutti'] ] },
    { id: 'walkint', cat: 'cammina', icon: '⛰️', name: 'Camminata a intervalli', sub: 'Salita o scale per alzare il ritmo', type: 'camminata', min: 35, lvl: 2, level: 1, for: ['riposo', 'forza'], ex: [
      ['Riscaldamento', '5\''], ['8 × (2\' salita o scale + 1\' piano)', '24\''], ['Defaticamento', '5\''] ] },

    /* ---------- Palestra ---------- */
    { id: 'gymA', cat: 'palestra', icon: '🏋️', name: 'Palestra: spinta', sub: 'Petto, spalle, tricipiti', type: 'palestra', min: 50, lvl: 1, level: 1, for: ['forza'], ex: [
      ['Panca piana', '4×8', 'Lascia 1-2 ripetizioni in tasca'], ['Lento avanti con manubri', '3×10'], ['Panca inclinata manubri', '3×10'], ['Alzate laterali', '3×15'], ['Push-down ai cavi', '3×12'] ] },
    { id: 'gymB', cat: 'palestra', icon: '🏋️', name: 'Palestra: tirata', sub: 'Schiena e bicipiti', type: 'palestra', min: 50, lvl: 1, level: 1, for: ['forza'], ex: [
      ['Trazioni o lat machine', '4×8'], ['Rematore con bilanciere', '4×8'], ['Pulley basso', '3×12'], ['Face pull', '3×15'], ['Curl con manubri', '3×12'] ] },
    { id: 'gymC', cat: 'palestra', icon: '🏋️', name: 'Palestra: gambe', sub: 'Il giorno che non si salta', type: 'palestra', min: 55, lvl: 2, level: 1, for: ['forza'], ex: [
      ['Squat con bilanciere', '4×6-8'], ['Stacco rumeno', '3×8'], ['Pressa', '3×12'], ['Leg curl', '3×12'], ['Polpacci in piedi', '4×15'] ] },
    { id: 'gymFull', cat: 'palestra', icon: '🏋️', name: 'Palestra full body', sub: 'Se ci vai 2-3 volte a settimana', type: 'palestra', min: 50, lvl: 1, level: 0, for: ['forza'], ex: [
      ['Goblet squat', '3×12'], ['Panca con manubri', '3×10'], ['Lat machine', '3×10'], ['Hip thrust', '3×12'], ['Plank', '3×40"'] ] },

    /* ---------- Mobilità ---------- */
    { id: 'mob10', cat: 'mobilita', icon: '🧘', name: 'Mobilità 10\'', sub: 'Recupero, mattina o sera', type: 'yoga', min: 10, lvl: 0, level: 0, for: ['riposo', 'corsa', 'forza'], ex: [
      ['Gatto-mucca', '10'], ['Rotazioni delle anche', '10 per lato'], ['Affondo con torsione', '5 per lato'], ['Cane a testa in giù', '45"'], ['Piegamento in avanti', '45"'], ['Respirazione lenta', '1\''] ] },
    { id: 'runstretch', cat: 'mobilita', icon: '🦵', name: 'Stretching del runner', sub: 'Dopo la corsa, 8 minuti', type: 'yoga', min: 8, lvl: 0, level: 0, for: ['corsa'], ex: [
      ['Polpacci al muro', '30" per lato'], ['Quadricipite in piedi', '30" per lato'], ['Femorali a gamba tesa', '30" per lato'], ['Piriforme sdraiato', '30" per lato'], ['Flessori dell\'anca in affondo', '30" per lato'] ] },
    { id: 'schiena', cat: 'mobilita', icon: '🪑', name: 'Schiena da scrivania', sub: 'Collo, spalle e lombari', type: 'yoga', min: 10, lvl: 0, level: 0, for: ['riposo', 'forza'], ex: [
      ['Rotazioni del collo', '10'], ['Apertura del petto al muro', '45"'], ['Posizione del bambino', '1\''], ['Torsione da sdraiato', '30" per lato'], ['Ponte lento', '10'], ['Cobra', '30"'] ] },
    { id: 'sera', cat: 'mobilita', icon: '🌙', name: 'Yoga della sera 15\'', sub: 'Per dormire meglio', type: 'yoga', min: 15, lvl: 0, level: 0, for: ['riposo'], ex: [
      ['Respirazione 4-7-8', '2\''], ['Posizione del bambino', '2\''], ['Farfalla da seduto', '2\''], ['Gambe al muro', '3\''], ['Torsione supina', '1\' per lato'], ['Savasana', '4\''] ] },
  ];

  // Zone di frequenza cardiaca (Tanaka: 208 − 0,7 × età)
  const ZONES = { Z1: [50, 60], Z2: [60, 70], Z3: [70, 80], Z4: [80, 90], Z5: [90, 100] };
  function zoneText(z, age) {
    const r = ZONES[z]; if (!r) return z;
    if (!age) return z;
    const max = 208 - 0.7 * age;
    return z + ' · ' + Math.round((max * r[0]) / 100) + '–' + Math.round((max * r[1]) / 100) + ' bpm';
  }
  function fill(text, age) { return String(text).replace(/\{(Z\d)\}/g, (_, z) => zoneText(z, age)); }

  window.WORKOUTS_LIB = { CATS, LEVEL, LIST: W, fill };
})();
