"""Funzioni comuni agli importatori (solo libreria standard)."""
import json, datetime, pathlib

def num(v):
    if v is None:
        return None
    s = str(v).strip().lower().replace(',', '.')
    if s in ('', '-', '--', 'n.d.', 'nd', 'n/a', 'na'):
        return None
    if s in ('tr', 'tracce', 'traces', '<0.1', '< 0.1'):
        return 0.0
    s = s.lstrip('<~≈ ')
    try:
        return float(s)
    except ValueError:
        return None

def r1(v):
    return None if v is None else round(v * 10) / 10

def verify(kcal, p, c, f):
    """Stesso controllo di js/fooddb-core.js (verify)."""
    if None in (kcal, p, c, f) or min(kcal, p, c, f) < 0:
        return False
    s = p + c + f
    if kcal > 930 or p > 100 or c > 100 or f > 100 or s > 102:
        return False
    macro = 4 * p + 4 * c + 9 * f
    if s > 3 and abs(kcal - macro) > max(60, kcal * 0.35):
        return False
    return True

def write_dataset(path, source, version, items, extra=None):
    ds = {
        'source': source, 'version': version,
        'generated': datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat(),
        'fields': ['id', 'name', 'alt', 'kcal', 'p', 'c', 'f', 'fib', 'cat'],
        'items': items,
    }
    ds.update(extra or {})
    p = pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(ds, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    return ds
