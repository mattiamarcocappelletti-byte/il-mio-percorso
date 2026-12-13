# Il mio percorso

PWA mobile-first in italiano per seguire **dieta, corsa e forza**. Funziona offline, si installa sulla Home e salva tutto sul dispositivo (IndexedDB). Niente backend, niente build: HTML, CSS e JavaScript puri.

## Struttura

```
index.html              pagina unica (4 viste: Oggi, Calendario, Progressi, Impostazioni)
css/styles.css          stile (tema chiaro/scuro, colori, animazioni)
js/db.js                IndexedDB (condiviso con il service worker)
js/data.js              mantra, piani di allenamento, pasti predefiniti, calcolo %, promemoria
js/app.js               interfaccia e logica (oggi, calendario, eventi, premi, progressi)
js/body.js              sezione Corpo: TDEE, IMC, calorie, macro, acqua, grasso, zone cardio, calibrazione
js/foods.js             tabella alimenti (valori per 100 g da crudo) e calcolo delle porzioni
js/meals.js             porzioni in grammi, contatore calorie, alimenti extra, scanner codici a barre
js/vendor/zxing.min.js  lettore codici a barre (ZXing, Apache 2.0)
sw.js                   service worker: cache offline + notifiche
manifest.webmanifest    manifest per l'installazione
fonts/                  Archivo + Inter (self-hosted, OFL)
icons/                  icone PNG/SVG
```

## Provarla in locale

Serve un server (i service worker non funzionano con `file://`):

```bash
cd il-mio-percorso
python3 -m http.server 8080
# apri http://localhost:8080
```

## Come si calcola la percentuale

- Dieta 60%: 5 pasti + "zero dolci" + "cucina chiusa" (1 punto ciascuno) e acqua (8 bicchieri = 2 punti)
- Allenamento 40%: in proporzione agli esercizi spuntati

Un giorno è **valido** con almeno l'80% e **perfetto** al 100%.

## Porzioni e calorie

Con il profilo compilato in Corpo, ogni pasto mostra i grammi (da crudo) calcolati per centrare calorie e proteine.
Il tasto "grammi" accanto al pasto apre il dettaglio: si può sostituire un alimento e scrivere i grammi reali.
Lo scanner cerca i prodotti su Open Food Facts (serve internet) e li salva in "I miei prodotti" per l'uso offline.
Dopo 2–3 settimane di pasti e pesate, la calibrazione in Corpo stima il consumo reale.

## Premi e sgarro day

I premi si sbloccano in base a giorni validi, serie record, giorni perfetti, allenamenti o km, e si modificano in Progressi → Premi → Modifica.
Lo sgarro day si usa dal calendario: quel giorno la serie non si interrompe, anche sotto l'80%.

## Aggiornare l'app pubblicata

Dopo aver modificato i file, cambia `VERSION` in `sw.js` (es. `v1.0.1`): così i telefoni scaricano la nuova versione.
