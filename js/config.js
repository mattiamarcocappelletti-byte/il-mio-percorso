/* Configurazione pubblica dell'app. Qui vanno SOLO valori pensati per stare nel browser.
   - supabaseUrl: "Project URL" del progetto Supabase (es. https://abcd1234.supabase.co)
   - supabaseKey: chiave PUBBLICA del progetto ("Publishable key" sb_publishable_… oppure la vecchia "anon public").
     Mai la "secret" / "service_role": quella resta solo dentro Supabase.
   Lasciati vuoti, l'app funziona lo stesso con i dati locali e Open Food Facts. */
window.FITNUT_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  // nome della funzione Supabase (cartella supabase/functions/fitnut-food)
  foodFunction: 'fitnut-food',
};
