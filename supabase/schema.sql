-- Il mio percorso · banca dati alimenti verificati (Supabase, piano gratuito)
-- Da eseguire una volta: Supabase → SQL Editor → New query → incolla tutto → Run.
-- Si può rieseguire senza danni.
--
-- Regole:
--  * chiunque abbia la chiave pubblica può LEGGERE gli alimenti;
--  * nessuno può scrivere dal browser: salva solo la funzione "fitnut-food",
--    che riscarica il prodotto dalla fonte (Open Food Facts / USDA), lo controlla e lo inserisce;
--  * ogni riga conserva fonte, identificativo, licenza, attribuzione e date (provenienza).
--  * Contenuti derivati da Open Food Facts restano sotto ODbL (condividi allo stesso modo).

create extension if not exists pg_trgm;

create table if not exists public.foods (
  id              bigint generated always as identity primary key,
  source          text not null check (source in ('off', 'usda', 'crea')),
  source_id       text not null check (char_length(source_id) between 1 and 40),
  barcode         text check (barcode ~ '^[0-9]{6,14}$'),
  name            text not null check (char_length(name) between 2 and 120),
  brand           text check (char_length(brand) <= 80),
  lang            text not null default 'it' check (lang in ('it', 'en')),
  synonyms        text[] not null default '{}',
  unit            text not null default 'g' check (unit in ('g', 'ml')),
  kcal            numeric(6,1) not null check (kcal between 0 and 930),
  protein         numeric(5,1) not null check (protein between 0 and 100),
  carbs           numeric(5,1) not null check (carbs between 0 and 100),
  fat             numeric(5,1) not null check (fat between 0 and 100),
  fiber           numeric(5,1) check (fiber between 0 and 100),
  serving_g       numeric(6,1) check (serving_g > 0 and serving_g <= 2000),
  image_url       text check (image_url is null or image_url like 'https://images.openfoodfacts.org/%'),
  license         text not null,
  attribution     text not null,
  source_url      text not null check (source_url like 'https://%'),
  source_modified timestamptz,
  retrieved_at    timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  search_text     text not null default '',
  constraint foods_source_unique unique (source, source_id),
  constraint foods_macro_sum check (protein + carbs + fat <= 102),
  constraint foods_kcal_coherent check (
    protein + carbs + fat <= 3
    or abs(kcal - (4 * protein + 4 * carbs + 9 * fat)) <= greatest(60, kcal * 0.35)
  )
);

-- testo di ricerca (minuscolo, senza accenti) calcolato dal database, non dal browser
create or replace function public.foods_search_text() returns trigger
language plpgsql set search_path = public as $$
begin
  new.search_text := lower(translate(
    coalesce(new.name, '') || ' ' || coalesce(new.brand, '') || ' ' || array_to_string(new.synonyms, ' '),
    'àáâäèéêëìíîïòóôöùúûüçñÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜÇÑ',
    'aaaaeeeeiiiioooouuuucnaaaaeeeeiiiioooouuuucn'));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists foods_search_text on public.foods;
create trigger foods_search_text before insert or update on public.foods
  for each row execute function public.foods_search_text();

create index if not exists foods_barcode_idx on public.foods (barcode);
create index if not exists foods_search_trgm on public.foods using gin (search_text gin_trgm_ops);

-- Sicurezza: lettura pubblica, scrittura solo dal server (service role, che ignora RLS)
alter table public.foods enable row level security;
drop policy if exists "foods_read_all" on public.foods;
create policy "foods_read_all" on public.foods for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.foods from anon, authenticated;
grant select on public.foods to anon, authenticated;
