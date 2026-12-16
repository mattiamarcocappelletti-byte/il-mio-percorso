"""Converte le Tabelle di composizione degli alimenti CREA (file CSV o XLSX) in data/crea.json.

Uso:  python3 tools/import_crea.py data/raw/crea.xlsx --license-ok [--version "CREA 2019"] [--out data/crea.json]

Il CREA non pubblica i dati con una licenza aperta standard: prima di pubblicarli nell'app
verifica le condizioni d'uso (o chiedi l'autorizzazione al CREA). Senza --license-ok lo script non scrive nulla.

Colonne riconosciute (maiuscole/minuscole e accenti non contano; valori per 100 g di parte edibile):
  codice · alimento/nome · energia (kcal) · proteine · lipidi/grassi · carboidrati disponibili · fibra totale
  facoltative: categoria · nome inglese/sinonimi/nome scientifico
"""
import argparse, csv, io, os, re, sys, unicodedata, zipfile
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fooddata_common import num, r1, verify, write_dataset

def low(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', s).strip()

def read_xlsx(path):
    ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    with zipfile.ZipFile(path) as z:
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', ns):
                shared.append(''.join(t.text or '' for t in si.iter('{%s}t' % ns['m'])))
        sheets = sorted(n for n in z.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', n))
        root = ET.fromstring(z.read(sheets[0]))
    rows = []
    for row in root.iter('{%s}row' % ns['m']):
        cells = {}
        for c in row.findall('m:c', ns):
            ref = re.match(r'([A-Z]+)', c.get('r', 'A')).group(1)
            col = 0
            for ch in ref:
                col = col * 26 + ord(ch) - 64
            v = c.find('m:v', ns)
            if c.get('t') == 's' and v is not None:
                val = shared[int(v.text)]
            elif c.get('t') == 'inlineStr':
                val = ''.join(t.text or '' for t in c.iter('{%s}t' % ns['m']))
            else:
                val = v.text if v is not None else ''
            cells[col - 1] = val
        rows.append([cells.get(i, '') for i in range(max(cells) + 1)] if cells else [])
    return rows

def read_csv(path):
    raw = open(path, 'rb').read()
    for enc in ('utf-8-sig', 'cp1252', 'latin-1'):
        try:
            text = raw.decode(enc); break
        except UnicodeDecodeError:
            continue
    # separatore: ';' e tab prima della virgola (in italiano la virgola è anche il separatore decimale)
    lines = [l for l in text.splitlines()[:200] if l.strip()]
    delim = next((d for d in (';', '\t') if sum(d in l for l in lines) > len(lines) / 2), ',')
    return list(csv.reader(io.StringIO(text), delimiter=delim))

def pick(headers, must, avoid=()):
    for i, h in enumerate(headers):
        if all(m in h for m in must) and not any(a in h for a in avoid):
            return i
    return -1

def map_columns(headers):
    h = [low(x) for x in headers]
    cols = {
        'id': pick(h, ['codice']) if pick(h, ['codice']) >= 0 else pick(h, ['cod']),
        'name': next((i for i in (pick(h, ['alimento'], ['categ', 'codice']), pick(h, ['nome'], ['inglese', 'scientific', 'english']), pick(h, ['descrizione'])) if i >= 0), -1),
        'kcal': pick(h, ['energia', 'kcal']),
        'p': pick(h, ['proteine'], ['animal', 'vegetal']),
        'f': next((i for i in (pick(h, ['lipidi'], ['saturi', 'insaturi', 'monoins', 'polins', 'animal', 'vegetal']), pick(h, ['grassi'], ['saturi', 'insaturi'])) if i >= 0), -1),
        'c': next((i for i in (pick(h, ['carboidrati disponibili']), pick(h, ['carboidrati'], ['solubili', 'amido'])) if i >= 0), -1),
        'fib': pick(h, ['fibra']),
        'cat': pick(h, ['categoria']),
        'alt': next((i for i in (pick(h, ['inglese']), pick(h, ['english']), pick(h, ['sinonim']), pick(h, ['scientific'])) if i >= 0), -1),
    }
    return cols

def convert(rows):
    for hi, row in enumerate(rows[:40]):
        cols = map_columns(row)
        if all(cols[k] >= 0 for k in ('name', 'kcal', 'p', 'f', 'c')):
            break
    else:
        need = 'alimento/nome, energia (kcal), proteine, lipidi, carboidrati'
        sys.exit('Intestazioni non riconosciute: servono almeno le colonne ' + need + '.')
    items, skipped, auto = [], 0, 0
    for n, row in enumerate(rows[hi + 1:], 1):
        g = lambda k: row[cols[k]] if 0 <= cols[k] < len(row) else ''
        name = str(g('name')).strip()
        if not name:
            continue
        kcal, p, c, f, fib = num(g('kcal')), num(g('p')), num(g('c')), num(g('f')), num(g('fib'))
        if not verify(kcal, p, c, f):
            skipped += 1
            continue
        cid = str(g('id')).strip() if cols['id'] >= 0 else ''
        if not cid:
            auto += 1
            cid = 'r' + str(n)
        items.append([cid, name, str(g('alt')).strip(), round(kcal), r1(p), r1(c), r1(f), r1(fib), str(g('cat')).strip()])
    return items, skipped, cols

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('file')
    ap.add_argument('--out', default='data/crea.json')
    ap.add_argument('--version', default='CREA · Tabelle di composizione degli alimenti')
    ap.add_argument('--item-url', default='', help='link a una scheda, con {id} al posto del codice (facoltativo)')
    ap.add_argument('--license-ok', action='store_true', help='confermo di avere il permesso di pubblicare questi dati')
    a = ap.parse_args()
    if not a.license_ok:
        sys.exit('Fermato: conferma con --license-ok di poter pubblicare i dati CREA (vedi condizioni d\'uso del CREA).')
    rows = read_xlsx(a.file) if a.file.lower().endswith(('.xlsx', '.xlsm')) else read_csv(a.file)
    items, skipped, cols = convert(rows)
    if not items:
        sys.exit('Nessun alimento valido nel file: niente scritto.')
    extra = {'attribution': 'CREA – Centro di ricerca Alimenti e Nutrizione, Tabelle di composizione degli alimenti'}
    if a.item_url:
        extra['itemUrl'] = a.item_url
    write_dataset(a.out, 'crea', a.version, items, extra)
    print('CREA:', len(items), 'alimenti salvati,', skipped, 'scartati (valori incompleti o incoerenti) →', a.out)

if __name__ == '__main__':
    main()
