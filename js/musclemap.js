/* Mappa muscolare SVG (fronte e retro): colora il muscolo principale e i secondari.
   Uso: MUSCLEMAP.svg({ pri: ['petto'], sec: ['tricipiti'], color: '#f0506e', label: 'Petto' }) */
(function () {
  'use strict';

  // Forme di un mezzo corpo (lato sinistro, figura larga 100); il lato destro è lo specchio.
  const BASE_HALF =
    '<path d="M50 28 Q40 28 33 32 Q27 34 24 42 L21 64 L16 90 Q15 96 19 99 Q23 98 23 92 L28 68 L31 50 L32 60 Q31 74 35 88 Q34 104 37 124 L38 132 Q37 150 39 170 L37 176 L46 177 L46 170 Q47 150 47 132 L49 108 L50 108 Z"/>';
  const HEAD = '<ellipse cx="50" cy="15" rx="8.5" ry="10.5"/><rect x="45.5" y="23" width="9" height="7" rx="2"/>';

  const FRONT_HALF = {
    deltAnt: '<path d="M33 32.5 Q27 34.5 25.5 41 Q27 46 31.5 46 Q35 41 36 35 Z"/>',
    petto: '<path d="M49 34 Q41 32.5 36.5 35.5 Q33.5 41 34 46 Q38 51 44 51 Q48 50 49 47 Z"/>',
    bicipiti: '<path d="M25 44 Q23 53 24 61 L28 62 Q30.5 54 30.5 47 Z"/>',
    avambracci: '<path d="M22.5 65 L18 88 L22 89 L27.5 67 Z"/>',
    obliqui: '<path d="M36 52 Q35 64 37.5 80 L43 80 L43 53 Z"/>',
    quadricipiti: '<path d="M37 92 Q36 108 39 126 L46.5 126 Q48.5 110 47.5 93 Z"/>',
    adduttori: '<path d="M47.8 93 L49.6 93 L49.4 112 L47.6 108 Z"/>',
  };
  const FRONT_CENTER = {
    trapezio: '<path d="M45 29 L37 32.5 L45 33 Z M55 29 L63 32.5 L55 33 Z"/>',
    addome: '<rect x="44.3" y="52" width="11.4" height="30" rx="4"/>',
  };
  const BACK_HALF = {
    deltLat: '<path d="M27 35.5 Q24.5 38.5 24.5 43 Q26 45.5 28 45 Q28 39 30 35 Z"/>',
    deltPost: '<path d="M30.5 34 Q28.5 39 29 45.5 Q33.5 46 36.5 41 Q36 36 33 33.5 Z"/>',
    tricipiti: '<path d="M24.5 45 Q22.5 54 23.5 62 L28 62.5 Q31 55 30.5 47 Z"/>',
    avambracci: '<path d="M22.5 65 L18 88 L22 89 L27.5 67 Z"/>',
    dorsali: '<path d="M37 41 Q34 53 39 67 L47 63 Q46 50 44 41 Z"/>',
    glutei: '<path d="M36 84 Q34.5 92 37 99 Q43 102 49.5 99 L49.5 84 Q43 81.5 36 84 Z"/>',
    femorali: '<path d="M37.5 102 Q37 114 39.5 127 L46.5 127 Q48.5 114 48.5 103 Z"/>',
    polpacci: '<path d="M38.5 133 Q37 143 39.5 154 L45.5 154 Q47.5 143 46.5 133 Z"/>',
  };
  const BACK_CENTER = {
    trapezio: '<path d="M50 26 L38 32.5 L44.5 37 L50 54 L55.5 37 L62 32.5 Z"/>',
    lombari: '<rect x="45.5" y="62" width="9" height="19" rx="3"/>',
  };
  const MIRROR = 'matrix(-1 0 0 1 100 0)';

  function cls(m, o) { return o.pri.includes(m) ? 'mm-pri' : o.sec.includes(m) ? 'mm-sec' : 'mm-m'; }
  // con opts.heat ({ muscolo: colore }) ogni muscolo ha il suo colore (mappa del recupero)
  function attrs(m, o) {
    if (!o.heat) return 'class="' + cls(m, o) + '"';
    const c = o.heat[m];
    return 'class="' + (c ? 'mm-h' : 'mm-m') + '" data-m="' + m + '"' + (c ? ' style="fill:' + c + '"' : '');
  }

  function figure(half, center, o) {
    let parts = '';
    Object.keys(half).forEach((m) => { parts += '<g ' + attrs(m, o) + '>' + half[m] + '</g>'; });
    let s = '<g class="mm-base">' + HEAD + BASE_HALF + '<g transform="' + MIRROR + '">' + BASE_HALF + '</g></g>';
    s += parts + '<g transform="' + MIRROR + '">' + parts + '</g>';
    Object.keys(center).forEach((m) => { s += '<g ' + attrs(m, o) + '>' + center[m] + '</g>'; });
    return s;
  }

  function svg(opts) {
    const o = { pri: [], sec: [], color: '#8b5cf6', label: '', cls: '', heat: null, ...(opts || {}) };
    const title = o.label ? '<title>' + String(o.label).replace(/[<&]/g, '') + '</title>' : '';
    return '<svg class="mm ' + o.cls + '" viewBox="0 0 200 182" role="img" style="--mc:' + o.color + '"' + (o.label ? '' : ' aria-hidden="true"') + '>' + title +
      '<g>' + figure(FRONT_HALF, FRONT_CENTER, o) + '</g>' +
      '<g transform="translate(100 0)">' + figure(BACK_HALF, BACK_CENTER, o) + '</g>' +
      '</svg>';
  }

  window.MUSCLEMAP = { svg };
})();
