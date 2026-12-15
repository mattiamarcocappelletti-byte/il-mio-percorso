/* Modalità allenamento: funzioni pure (sessione, serie, recupero, volume, salvataggio).
   Usate dalla pagina (window.ALLENA_CALC) e dai test con Node (module.exports).
   Una sessione è una COPIA della scheda: modificare o eliminare la scheda dopo non cambia lo storico. */
(function (root) {
  'use strict';

  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; };
  // kg con al massimo 2 decimali, mai negativi; vuoto → null
  function cleanKg(v) {
    const n = num(v); if (n == null) return null;
    return Math.min(999, Math.max(0, Math.round(n * 100) / 100));
  }
  // ripetizioni (o secondi) intere, 0–999; vuoto → null
  function cleanReps(v) {
    const n = num(v); if (n == null) return null;
    return Math.min(999, Math.max(0, Math.round(n)));
  }
  // "8-12" → 8, "30-60" → 30, "max" → null
  function firstNum(r) { const m = String(r || '').match(/\d+/); return m ? Number(m[0]) : null; }
  const uid = (p) => (p || 's') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- ultima volta ---------- */
  // serie completate dell'esercizio nella sessione più recente in cui è stato fatto
  function lastSets(history, exId) {
    let best = null;
    (history || []).forEach((s) => {
      if (!s || !Array.isArray(s.items)) return;
      const t = s.end || s.start || 0;
      s.items.forEach((it) => {
        if (it.exId !== exId) return;
        const done = (it.sets || []).filter((x) => x.st === 'done');
        if (done.length && (!best || t >= best.t)) best = { t, sets: done.map((x) => ({ kg: x.kg, reps: x.reps })) };
      });
    });
    return best ? best.sets : null;
  }

  /* ---------- inizio sessione ---------- */
  function startSession(plan, lib, history, now, id) {
    now = now || Date.now();
    const items = (plan.items || []).map((it) => {
      const ex = lib.byId(it.exId);
      if (!ex) return null;
      const last = lastSets(history, ex.id);
      const defReps = firstNum(it.r);
      const sets = [];
      for (let j = 0; j < it.s; j++) {
        const prev = last ? last[Math.min(j, last.length - 1)] : null;
        sets.push({
          kg: prev && prev.kg != null ? prev.kg : (ex.bw || ex.t ? 0 : null),
          reps: prev && prev.reps != null ? prev.reps : defReps,
          st: 'todo', at: null,
        });
      }
      return { uid: it.uid || uid('i'), exId: ex.id, name: ex.n, g: ex.g, bw: !!ex.bw, t: !!ex.t, rec: it.rec, target: { s: it.s, r: it.r }, prev: !!last, sets };
    }).filter(Boolean);
    return { id: id || uid('w'), planId: plan.id, planName: plan.name, start: now, end: null, cur: 0, rest: null, items };
  }

  /* ---------- serie ---------- */
  const clone = (s) => JSON.parse(JSON.stringify(s));
  function withSet(sess, i, j, fn) {
    const n = clone(sess); const it = n.items[i]; const st = it && it.sets[j];
    if (!st) return sess;
    fn(st, it, n);
    return n;
  }
  // modifica peso o ripetizioni (anche di una serie già completata)
  function editSet(sess, i, j, patch) {
    return withSet(sess, i, j, (st) => {
      if ('kg' in patch) st.kg = cleanKg(patch.kg);
      if ('reps' in patch) st.reps = cleanReps(patch.reps);
    });
  }
  // completa la serie e fa partire il recupero, calcolato sull'orario di fine
  function completeSet(sess, i, j, now, vals) {
    now = now || Date.now();
    return withSet(sess, i, j, (st, it, n) => {
      if (vals) { if ('kg' in vals) st.kg = cleanKg(vals.kg); if ('reps' in vals) st.reps = cleanReps(vals.reps); }
      st.st = 'done'; st.at = now;
      n.cur = i;
      const last = isLastOpen(n);
      n.rest = !last && it.rec > 0 ? { end: now + it.rec * 1000, total: it.rec * 1000, paused: null, ex: i } : null;
    });
  }
  function skipSet(sess, i, j) {
    return withSet(sess, i, j, (st) => { st.st = 'skip'; st.at = null; });
  }
  // riporta la serie "da fare" (annulla completata o saltata), i valori restano
  function reopenSet(sess, i, j) {
    return withSet(sess, i, j, (st) => { st.st = 'todo'; st.at = null; });
  }
  // nessuna serie ancora da fare in tutta la sessione
  function isLastOpen(sess) { return !sess.items.some((it) => it.sets.some((x) => x.st === 'todo')); }
  const exDone = (it) => it.sets.every((x) => x.st !== 'todo');
  // prossimo esercizio con serie da fare (dopo i, poi da capo); -1 se finito
  function nextOpen(sess, i) {
    const n = sess.items.length;
    for (let k = 1; k <= n; k++) { const x = (i + k) % n; if (!exDone(sess.items[x])) return x; }
    return -1;
  }
  function goTo(sess, i) {
    if (i < 0 || i >= sess.items.length || i === sess.cur) return sess;
    return Object.assign({}, sess, { cur: i });
  }

  /* ---------- recupero ---------- */
  function restLeft(rest, now) {
    if (!rest) return 0;
    if (rest.paused != null) return Math.max(0, rest.paused);
    return Math.max(0, rest.end - (now || Date.now()));
  }
  function pauseRest(sess, now) {
    if (!sess.rest || sess.rest.paused != null) return sess;
    return Object.assign({}, sess, { rest: Object.assign({}, sess.rest, { paused: restLeft(sess.rest, now) }) });
  }
  function resumeRest(sess, now) {
    if (!sess.rest || sess.rest.paused == null) return sess;
    const r = sess.rest;
    return Object.assign({}, sess, { rest: Object.assign({}, r, { end: (now || Date.now()) + r.paused, paused: null }) });
  }
  function addRest(sess, sec, now) {
    if (!sess.rest) return sess;
    const r = Object.assign({}, sess.rest); const ms = (sec || 15) * 1000;
    if (r.paused != null) r.paused += ms;
    else r.end = Math.max(r.end, now || Date.now()) + ms;
    r.total += ms;
    return Object.assign({}, sess, { rest: r });
  }
  function skipRest(sess) { return sess.rest ? Object.assign({}, sess, { rest: null }) : sess; }
  // "1:05"
  function fmtClock(ms) {
    const s = Math.ceil(Math.max(0, ms) / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  /* ---------- volume e riepilogo ---------- */
  // volume = somma di peso × ripetizioni delle sole serie completate (gli esercizi a tempo non contano)
  function itemVolume(it) {
    if (it.t) return 0;
    return it.sets.reduce((t, x) => t + (x.st === 'done' ? (x.kg || 0) * (x.reps || 0) : 0), 0);
  }
  function sessionVolume(sess) {
    return Math.round(sess.items.reduce((t, it) => t + itemVolume(it), 0) * 100) / 100;
  }
  function counts(sess) {
    let done = 0; let skip = 0; let total = 0;
    sess.items.forEach((it) => it.sets.forEach((x) => { total++; if (x.st === 'done') done++; else if (x.st === 'skip') skip++; }));
    return { done, skip, todo: total - done - skip, total };
  }
  function summary(sess, now) {
    const end = sess.end || now || Date.now();
    const c = counts(sess);
    return {
      done: c.done, skip: c.skip, todo: c.todo, total: c.total,
      volume: sessionVolume(sess),
      min: Math.max(1, Math.round((end - sess.start) / 60000)),
      perEx: sess.items.map((it) => {
        const d = it.sets.filter((x) => x.st === 'done');
        return {
          name: it.name, t: it.t, bw: it.bw, done: d.length, total: it.sets.length,
          volume: Math.round(itemVolume(it) * 100) / 100,
          maxKg: d.reduce((m, x) => Math.max(m, x.kg || 0), 0),
          maxReps: d.reduce((m, x) => Math.max(m, x.reps || 0), 0),
        };
      }),
    };
  }
  // chiude la sessione: le serie non fatte restano "da fare" nello storico (non contano nel volume)
  function finishSession(sess, now) {
    return Object.assign({}, sess, { end: now || Date.now(), rest: null });
  }

  // righe per il registro attività del giorno ({ n, s, r, kg } come "Palestra / pesi")
  function toActSets(sess) {
    const out = [];
    sess.items.forEach((it) => {
      const d = it.sets.filter((x) => x.st === 'done');
      d.forEach((x) => {
        const last = out[out.length - 1];
        const row = it.t ? { n: it.name, s: 1, r: 0, kg: 0, sec: x.reps || 0 } : { n: it.name, s: 1, r: x.reps || 0, kg: x.kg || 0 };
        if (last && last.n === row.n && last.r === row.r && last.kg === row.kg && last.sec === row.sec) last.s++;
        else out.push(row);
      });
    });
    return out;
  }

  /* ---------- salvataggio ---------- */
  // kv 'sessione' = allenamento in corso; kv 'sessioni' = storico (più recente per primo)
  function createSessionStore(kv) {
    let hist = [];
    return {
      async loadActive() { const s = await kv.getKV('sessione', null); return s && Array.isArray(s.items) ? s : null; },
      saveActive: (s) => kv.setKV('sessione', s),
      clearActive: () => kv.setKV('sessione', null),
      async loadHistory() { const h = await kv.getKV('sessioni', []); hist = Array.isArray(h) ? h : []; return hist; },
      history: () => hist,
      async addHistory(s) {
        hist = [s].concat(hist.filter((x) => x.id !== s.id));
        await kv.setKV('sessioni', hist);
        return hist;
      },
    };
  }

  const api = {
    cleanKg, cleanReps, firstNum, lastSets, startSession,
    editSet, completeSet, skipSet, reopenSet, isLastOpen, nextOpen, goTo,
    restLeft, pauseRest, resumeRest, addRest, skipRest, fmtClock,
    itemVolume, sessionVolume, counts, summary, finishSession, toActSets, createSessionStore,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ALLENA_CALC = api;
})(typeof self !== 'undefined' ? self : this);
