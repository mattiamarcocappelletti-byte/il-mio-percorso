/* Schede di allenamento: funzioni pure (ricerca, filtri), testabili con `node --test tests/*.test.js`. */
(function (root) {
  'use strict';

  // minuscolo e senza accenti, per una ricerca tollerante
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-–_/]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // testo in cui cercare: nome, gruppo, muscoli e attrezzatura (in italiano)
  function haystack(ex, lib) {
    const m = [ex.pri].concat(ex.sec).map((k) => lib.MUSCLES[k] || k);
    const q = ex.eq.map((k) => lib.EQUIP[k] || k);
    return norm([ex.n, (lib.GROUPS[ex.g] || {}).label].concat(ex.alt || [], m, q).join(' '));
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

  /* ---------- Fase 2: schede personalizzate (funzioni immutabili: non toccano mai la libreria) ---------- */
  const LIM = { name: 40, sets: [1, 10], rest: [0, 600], restStep: 15, reps: 20 };
  let seq = 0;
  function uid(prefix) { seq = (seq + 1) % 1e6; return (prefix || 'x') + Date.now().toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6); }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function cleanName(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, LIM.name); }
  // ripetizioni: testo breve con almeno un numero ("8-12", "10 per gamba", "30")
  function cleanReps(s) {
    const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().replace(/\s*[-–]\s*/g, '-').slice(0, LIM.reps);
    return /\d/.test(t) ? t : '';
  }

  function makePlan(name, now, id) {
    const t = now || Date.now();
    return { id: id || uid('p'), name: cleanName(name) || 'Nuova scheda', created: t, updated: t, items: [] };
  }
  // valori iniziali presi dalla libreria (copiati: modificarli non cambia la libreria)
  function itemFrom(ex, id) { return { uid: id || uid('i'), exId: ex.id, s: ex.s, r: ex.r, rec: ex.rec }; }
  const touch = (plan, items, now) => Object.assign({}, plan, { items, updated: now || Date.now() });

  function addItems(plan, exs, now) { return touch(plan, plan.items.concat(exs.map((ex) => itemFrom(ex))), now); }
  function removeItem(plan, id, now) { return touch(plan, plan.items.filter((it) => it.uid !== id), now); }
  function moveItem(plan, id, dir, now) {
    const i = plan.items.findIndex((it) => it.uid === id); const j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= plan.items.length) return plan;
    const items = plan.items.slice(); const t = items[i]; items[i] = items[j]; items[j] = t;
    return touch(plan, items, now);
  }
  function updateItem(plan, id, patch, now) {
    const items = plan.items.map((it) => {
      if (it.uid !== id) return it;
      const n = Object.assign({}, it);
      if (patch.s != null && isFinite(patch.s)) n.s = clamp(Math.round(patch.s), LIM.sets[0], LIM.sets[1]);
      if (patch.rec != null && isFinite(patch.rec)) n.rec = clamp(Math.round(patch.rec), LIM.rest[0], LIM.rest[1]);
      if (patch.r != null) { const r = cleanReps(patch.r); if (r) n.r = r; }
      return n;
    });
    return touch(plan, items, now);
  }
  function renamePlan(plan, name, now) { const n = cleanName(name); return n ? Object.assign({}, plan, { name: n, updated: now || Date.now() }) : plan; }

  // copia indipendente: nuovi id, nome "X (copia)", "X (copia 2)"…
  function copyName(name, existing) {
    const base = cleanName(name).replace(/ \(copia( \d+)?\)$/, '');
    const taken = new Set((existing || []).map((n) => cleanName(n).toLowerCase()));
    for (let k = 1; k < 1000; k++) {
      const n = cleanName(base.slice(0, LIM.name - 11) + (k === 1 ? ' (copia)' : ' (copia ' + k + ')'));
      if (!taken.has(n.toLowerCase())) return n;
    }
    return cleanName(base);
  }
  function duplicatePlan(plan, existingNames, now) {
    const t = now || Date.now();
    return { id: uid('p'), name: copyName(plan.name, existingNames), created: t, updated: t, items: plan.items.map((it) => Object.assign({}, it, { uid: uid('i') })) };
  }

  // ripara dati letti dal salvataggio (campi mancanti o rovinati)
  function normalizePlans(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter((p) => p && typeof p === 'object' && p.id).map((p) => ({
      id: String(p.id), name: cleanName(p.name) || 'Scheda', created: Number(p.created) || 0, updated: Number(p.updated) || Number(p.created) || 0,
      items: (Array.isArray(p.items) ? p.items : []).filter((it) => it && it.exId).map((it) => ({
        uid: String(it.uid || uid('i')), exId: String(it.exId),
        s: clamp(Math.round(Number(it.s)) || 3, LIM.sets[0], LIM.sets[1]),
        r: cleanReps(it.r) || '10',
        rec: clamp(Math.round(Number(it.rec)), LIM.rest[0], LIM.rest[1]) || 0,
      })),
    }));
  }

  // gruppi muscolari di una scheda, nell'ordine in cui compaiono
  function planGroups(plan, lib) {
    const out = [];
    plan.items.forEach((it) => { const ex = lib.byId(it.exId); if (ex && !out.includes(ex.g)) out.push(ex.g); });
    return out;
  }

  // salvataggio: kv con getKV/setKV (IndexedDB nell'app, memoria nei test)
  function createPlanStore(kv, key) {
    const K = key || 'schede';
    let list = [];
    return {
      async load() { list = normalizePlans(await kv.getKV(K, [])); return list; },
      all() { return list.slice(); },
      get(id) { return list.find((p) => p.id === id) || null; },
      async put(plan) {
        const i = list.findIndex((p) => p.id === plan.id);
        list = i < 0 ? [plan].concat(list) : list.map((p) => (p.id === plan.id ? plan : p));
        await kv.setKV(K, list); return plan;
      },
      async remove(id) { list = list.filter((p) => p.id !== id); await kv.setKV(K, list); },
    };
  }

  const api = { norm, filterExercises, equipmentOf, fmtRest, LIM, cleanName, cleanReps, makePlan, itemFrom, addItems, removeItem, moveItem, updateItem, renamePlan, copyName, duplicatePlan, normalizePlans, planGroups, createPlanStore };
  root.SCHEDE_CALC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
