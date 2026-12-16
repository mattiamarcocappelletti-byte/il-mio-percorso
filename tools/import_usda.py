"""Importa gli alimenti generici USDA FoodData Central (Foundation + SR Legacy, pubblico dominio CC0) in data/usda.json.

Uso:  USDA_API_KEY=... python3 tools/import_usda.py [--out data/usda.json]
      python3 tools/import_usda.py --from-file risposta.json   (per i test, senza rete)
Usa l'endpoint ufficiale POST /fdc/v1/foods/list a pagine da 200 (circa 45 richieste, limite USDA 1000/ora).
Citazione richiesta da USDA: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central."
"""
import argparse, json, os, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fooddata_common import num, r1, verify, write_dataset

API = 'https://api.nal.usda.gov/fdc/v1/foods/list'
KCAL, KJ, PROT, FAT, CARB, FIB = ('208', '957', '958'), ('268',), '203', '204', '205', '291'

def nutrients(food):
    by = {}
    for x in food.get('foodNutrients') or []:
        n = str(x.get('number') or x.get('nutrientNumber') or (x.get('nutrient') or {}).get('number') or '')
        unit = str(x.get('unitName') or (x.get('nutrient') or {}).get('unitName') or '').upper()
        v = num(x.get('amount') if x.get('amount') is not None else x.get('value'))
        if n and v is not None and n not in by:
            by[n] = (v, unit)
    kcal = next((by[k][0] for k in KCAL if k in by and by[k][1] != 'KJ'), None)
    if kcal is None and KJ[0] in by:
        kcal = by[KJ[0]][0] / 4.184
    g = lambda k: by[k][0] if k in by else None
    p, f, c = g(PROT), g(FAT), g(CARB)
    if kcal is None and None not in (p, f, c):
        kcal = 4 * p + 4 * c + 9 * f
    return kcal, p, c, f, g(FIB)

def convert(foods):
    items, skipped, seen = [], 0, set()
    for food in foods:
        fid = food.get('fdcId')
        name = str(food.get('description') or '').strip()
        if fid is None or not name or fid in seen:
            continue
        seen.add(fid)
        kcal, p, c, f, fib = nutrients(food)
        if not verify(kcal, p, c, f):
            skipped += 1
            continue
        items.append([str(fid), name, '', round(kcal), r1(p), r1(c), r1(f), r1(fib), food.get('dataType') or ''])
    items.sort(key=lambda x: x[1].lower())
    return items, skipped

def fetch_all(key, data_types=('Foundation', 'SR Legacy')):
    out, page = [], 1
    while True:
        body = json.dumps({'dataType': list(data_types), 'pageSize': 200, 'pageNumber': page, 'sortBy': 'fdcId', 'sortOrder': 'asc'}).encode()
        req = urllib.request.Request(API, data=body, headers={'Content-Type': 'application/json', 'X-Api-Key': key, 'User-Agent': 'IlMioPercorso-import/1.0'})
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    batch = json.load(r)
                break
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503) and attempt < 3:
                    time.sleep(5 * (attempt + 1)); continue
                raise
        if not batch:
            return out
        out.extend(batch)
        print('pagina', page, '·', len(out), 'alimenti', file=sys.stderr)
        page += 1
        time.sleep(0.5)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='data/usda.json')
    ap.add_argument('--from-file')
    a = ap.parse_args()
    if a.from_file:
        foods = json.load(open(a.from_file, encoding='utf8'))
    else:
        key = os.environ.get('USDA_API_KEY', '').strip()
        if not key:
            sys.exit('Manca USDA_API_KEY (chiave gratuita da https://fdc.nal.usda.gov/api-key-signup).')
        foods = fetch_all(key)
    items, skipped = convert(foods)
    if not items:
        sys.exit('Nessun alimento valido ricevuto: file non scritto.')
    write_dataset(a.out, 'usda', 'FoodData Central · Foundation + SR Legacy', items, {
        'license': 'CC0 1.0 (pubblico dominio)',
        'attribution': 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, fdc.nal.usda.gov',
    })
    print('USDA:', len(items), 'alimenti salvati,', skipped, 'scartati (valori incompleti o incoerenti) →', a.out)

if __name__ == '__main__':
    main()
