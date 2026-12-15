/* Schede di allenamento: funzioni pure (ricerca, filtri), testabili con `node --test tests/*.test.js`. */
(function (root) {
  'use strict';

  // minuscolo e senza accenti, per una ricerca tollerante
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }

  // testo in cui cercare: nome, gruppo, muscoli e attrezzatura (in italiano)
  function haystack(ex, lib) {
    const m = [ex.pri].concat(ex.sec).map((k) => lib.MUSCLES[k] || k);
    const q = ex.eq.map((k) => lib.EQUIP[k] || k);
    return norm([ex.n, (lib.GROUPS[ex.g] || {}).label].concat(m, q).join(' '));
  }

  // filtro: g = gruppo (facoltativo), q = testo, eq = attrezzatura (facoltativa)
  function filterExercises(lib, f) {
    const o = f || {};
    const words = norm(o.q).split(' ').filter(Boolean);
    return lib.EXERCISES.filter((ex) => {
      if (o.g && ex.g !== o.g) return false;
      if (o.eq && !ex.eq.includes(o.eq)) return false;
      if (!words.length) return true;
      const h = haystack(ex, lib);
      return words.every((w) => h.includes(w));
    });
  }

  // attrezzature presenti in un gruppo, nell'ordine di EQUIP
  function equipmentOf(lib, g) {
    const used = new Set();
    lib.EXERCISES.forEach((ex) => { if (!g || ex.g === g) ex.eq.forEach((k) => used.add(k)); });
    return Object.keys(lib.EQUIP).filter((k) => used.has(k));
  }

  // "90 s" / "2 min" / "2:30 min"
  function fmtRest(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return s + ' s';
    const m = Math.floor(s / 60), r = s % 60;
    return r ? m + ':' + String(r).padStart(2, '0') + ' min' : m + ' min';
  }

  const api = { norm, filterExercises, equipmentOf, fmtRest };
  root.SCHEDE_CALC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
