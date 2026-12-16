"""Genera supabase/functions/fitnut-food/index.ts = js/fooddb-core.js + tools/edge-handler.js (un solo file, da incollare nell'editor di Supabase)."""
import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
def build():
    core = (ROOT / 'js/fooddb-core.js').read_text(encoding='utf8')
    handler = (ROOT / 'tools/edge-handler.js').read_text(encoding='utf8')
    return '// @ts-nocheck\n// File generato da tools/build_edge.py: non modificarlo a mano.\n' + core + '\n' + handler
if __name__ == '__main__':
    out = ROOT / 'supabase/functions/fitnut-food/index.ts'
    out.write_text(build(), encoding='utf8')
    print('scritto', out.relative_to(ROOT))
