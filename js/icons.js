/* Icone vettoriali dell'app (tratto uniforme 1.8, angoli arrotondati). Uso: ICO.svg('dumbbell', 22) */
(function () {
  'use strict';
  const P = {
    pulse: '<path d="M2.5 12h3.8l2.4-6.5 4.6 13 2.6-6.5h5.6"/>',
    dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    core: '<path d="M12 3.2l7 2.6v5.7c0 4.4-2.9 7.6-7 9.3-4.1-1.7-7-4.9-7-9.3V5.8z"/><path d="M12 7.5v9M8.6 10h6.8M8.9 13.5h6.2"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.6"/><path d="M9 4.5V3.8c0-.7.5-1.3 1.2-1.3h3.6c.7 0 1.2.6 1.2 1.3v.7"/><path d="M8.8 10.2h6.4M8.8 13.6h6.4M8.8 17h3.8"/>',
    route: '<circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><path d="M8.5 18.5h8a3.3 3.3 0 0 0 0-6.6h-9a3.3 3.3 0 0 1 0-6.6h8"/>',
    scan: '<path d="M3.5 8V6a2.5 2.5 0 0 1 2.5-2.5h2M16 3.5h2A2.5 2.5 0 0 1 20.5 6v2M20.5 16v2a2.5 2.5 0 0 1-2.5 2.5h-2M8 20.5H6A2.5 2.5 0 0 1 3.5 18v-2"/><path d="M8 8.5v7M11 8.5v7M13.5 8.5v7M16 8.5v7"/>',
    sparkle: '<path d="M11 3.5l1.7 4.8 4.8 1.7-4.8 1.7L11 16.5l-1.7-4.8L4.5 10l4.8-1.7z"/><path d="M18 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    pen: '<path d="M4 20l1-4.2L15.6 5.2a2.2 2.2 0 0 1 3.1 0l.1.1a2.2 2.2 0 0 1 0 3.1L8.2 19 4 20z"/><path d="M13.8 7l3.2 3.2M13 20h7"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M20 20l-4.6-4.6"/>',
    layers: '<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5l9 4.5 9-4.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    recent: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5v4h4"/><path d="M12 8v4.3l2.8 1.7"/>',
    box: '<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z"/><path d="M4 7.2l8 4.4 8-4.4M12 11.6v9.6M8 5l8 4.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    barbell: '<path d="M2.5 12h19"/><rect x="5" y="7" width="2.6" height="10" rx="1"/><rect x="16.4" y="7" width="2.6" height="10" rx="1"/><path d="M9.3 8.8v6.4M14.7 8.8v6.4"/>',
    run: '<circle cx="14.5" cy="4.3" r="2"/><path d="M13.3 8.3l-3.1 4.4 3.3 2.3-1.8 5.5M13.3 8.3l3.7 3.6 3.4-.9M10.2 12.7l-4.4 1.3M13.5 15l4 1.7 1 4.3"/>',
    walk: '<circle cx="12.5" cy="4.2" r="2"/><path d="M11.6 8l-1.9 5.2 2.6 2.4-.9 5.4M11.6 8l2.6 3.4 2.8.7M9.7 13.2l-2.3 1.6M12.3 15.6l2.4 5.4"/>',
    today: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M9 15l2 2 4-4"/>',
    newplan: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.6"/><path d="M9 4.5V3.8c0-.7.5-1.3 1.2-1.3h3.6c.7 0 1.2.6 1.2 1.3v.7"/><path d="M12 10v6M9 13h6"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
    // livelli (barra in alto)
    'lv-crown': '<path d="M4 8.5l4 3.5 4-6.5 4 6.5 4-3.5-1.8 9.5H5.8z"/><path d="M6 21h12"/>',
    'lv-sprout': '<path d="M12 20.5V12"/><path d="M12 12.5c0-4.4 2.8-7 7.5-7 0 4.6-2.9 7-7.5 7z"/><path d="M12 14.5c0-3.6-2.4-5.8-6.5-5.8 0 3.9 2.5 5.8 6.5 5.8z"/><path d="M8 20.5h8"/>',
    'lv-steps': '<path d="M8.2 3c1.8 0 2.8 1.9 2.8 4.4S10.1 12 8.2 12 5.4 9.9 5.4 7.4 6.4 3 8.2 3z"/><path d="M5.8 14.6h4.8v1.6a2.4 2.4 0 0 1-4.8 0z"/><path d="M15.8 7c1.8 0 2.8 1.9 2.8 4.4s-.9 4.6-2.8 4.6-2.8-2.1-2.8-4.6.9-4.4 2.8-4.4z"/><path d="M13.4 18.6h4.8v.4a2.4 2.4 0 0 1-4.8 0z"/>',
    'lv-run': '<circle cx="15" cy="4.5" r="2"/><path d="M5 12.5l3.5-3 4 .5 3 3.5 3.5.5"/><path d="M12.5 10l-2 5 3.5 2.5-1 4"/><path d="M10.5 15l-2.5 3.5H4.5"/>',
    'lv-dumbbell': '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    'lv-flame': '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.4 3.6-8.3.5 1.9 1.4 3 2.6 3.6C11.6 6.6 12.9 4 15.5 2.8c-.4 3.2 3 5.6 3 10.6 0 4.6-2.8 7.6-6.5 7.6z"/><path d="M12 21c-1.7 0-2.8-1.2-2.8-2.8 0-1.8 1.4-2.7 2.3-4.2.4 1 1 1.5 1.6 1.8.5-.9.9-1.5 1.4-1.9.2 1.6.4 2.6.4 4.1 0 1.8-1.1 3-2.9 3z"/>',
    'lv-bolt': '<path d="M13.5 2.5 5 13.5h6.5l-1 8 8.5-11h-6.5z"/>',
    'lv-trophy': '<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z"/>',
    trash: '<path d="M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7"/><path d="M6.2 6.5l.9 12.2A2.5 2.5 0 0 0 9.6 21h4.8a2.5 2.5 0 0 0 2.5-2.3l.9-12.2M10.2 10.5v6.5M13.8 10.5v6.5"/>',
  };
  function svg(name, size, extra) {
    const s = size || 22;
    return '<svg class="ico ' + (extra || '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }
  window.ICO = { svg, has: (n) => !!P[n] };
})();
