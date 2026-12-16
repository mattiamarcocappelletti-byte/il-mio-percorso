# Banche dati alimenti

Tutto gratuito, senza prove a scadenza:
- Open Food Facts: API v3, nessuna chiave.
- USDA FoodData Central: chiave gratuita.
- CREA: file delle tabelle.
- Supabase: piano Free.

## Come funziona

| Cosa | Dove | File |
|---|---|---|
| Ricerca unificata (nome, sinonimi, codice a barre) | app | `js/fooddb-core.js`, `js/fooddb.js` |
| Sinonimi italiano ↔ inglese | app | `data/synonyms.json` |
| Pacchetti locali CREA e USDA | app (offline) | `data/crea.json`, `data/usda.json`, creati dagli importatori |
| Cache IndexedDB (alimenti, codici, ricerche, codici "non trovati") | telefono | database `il-mio-percorso-alimenti` |
| Alimenti verificati condivisi | Supabase | `supabase/schema.sql` |
| Chiave USDA, verifica e salvataggio | Supabase Edge Function | `supabase/functions/fitnut-food/index.ts` |
| Importazione dati | GitHub Actions | `.github/workflows/import-food-data.yml`, `tools/*.py` |

### Codice a barre

L'app cerca il codice in quest'ordine:
1. cache del telefono;
2. Supabase (se un altro utente l'ha già trovato, nessuna chiamata alle fonti);
3. Open Food Facts v3;
4. USDA Branded.

I codici non trovati restano in memoria per 7 giorni, così non si ripete la stessa chiamata.

### Ricerca per nome

Mostra insieme le voci di base dell'app, CREA, USDA (offline), la cache e Supabase.
- Open Food Facts: la ricerca per nome resta quella ufficiale (`/cgi/search.pl`), perché l'API v3 non ha la ricerca testuale. È salvata in cache 3 giorni, con al massimo 10 ricerche al minuto (limite di Open Food Facts).
- USDA online: si attiva solo col pulsante, con risultati in cache 30 giorni.

### Salvataggio su Supabase

Dal browser non si può scrivere. Il telefono manda solo "fonte + codice".

La funzione riscarica il prodotto dalla fonte, lo controlla e lo salva. I controlli sono:
- valori completi;
- calorie coerenti con i macro;
- tutto entro 100 g.

Gli stessi controlli sono ripetuti dai vincoli della tabella.

## Licenze e attribuzioni

| Fonte | Licenza | Obblighi |
|---|---|---|
| Open Food Facts | ODbL 1.0 (database), DbCL 1.0 (contenuti), CC BY-SA 3.0 (immagini) | Citare Open Food Facts. La tabella `foods` con dati OFF è un database derivato e va resa disponibile sotto ODbL. |
| USDA FoodData Central | CC0 1.0, pubblico dominio | Citazione richiesta: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central." |
| CREA | Condizioni d'uso del CREA, non una licenza aperta standard | Citare la fonte. Pubblicare i dati nell'app solo dopo aver verificato le condizioni o ottenuto il permesso. |

Ogni alimento porta con sé la provenienza: fonte, codice, link, licenza, attribuzione, data dei dati e data di scaricamento.

L'app la mostra:
- sotto ogni alimento;
- in Impostazioni → Fonti e crediti.

## Operazioni manuali

1. **Chiave USDA** (gratuita): https://fdc.nal.usda.gov/api-key-signup. Basta un'email e la chiave arriva subito.
2. **Progetto Supabase** (piano Free): https://supabase.com, poi New project.
   - SQL Editor → incolla `supabase/schema.sql` → Run.
   - Edge Functions → Deploy a new function → Via editor.
     - Nome: `fitnut-food`.
     - Incolla tutto `supabase/functions/fitnut-food/index.ts`.
     - Disattiva "Verify JWT".
     - Deploy.
   - Edge Functions → Secrets: aggiungi `USDA_API_KEY` = la tua chiave USDA.
   - Project Settings → API: copia "Project URL" e la chiave pubblica (Publishable key o anon public) in `js/config.js`.
3. **GitHub** → Settings → Secrets and variables → Actions → New repository secret: `USDA_API_KEY`.
   - Poi Actions → "Importa banche dati alimenti" → Run workflow (USDA spuntato).
4. **CREA**:
   - ottieni il file delle tabelle (CSV o XLSX) e verifica le condizioni d'uso, oppure chiedi l'autorizzazione al CREA;
   - caricalo in `data/raw/crea.xlsx` (o `.csv`);
   - Run workflow con "CREA" e "Confermo il permesso" spuntati.

Note del piano Free di Supabase:
- un progetto senza attività per 7 giorni viene messo in pausa; si riattiva dal pannello;
- i dati restano.
