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
      async removeHistory(id) {
        hist = hist.filter((x) => x.id !== id);
        await kv.setKV('sessioni', hist);
        return hist;
      },
      async addHistory(s) {
        hist = [s].concat(hist.filter((x) => x.id !== s.id));
        await kv.setKV('sessioni', hist);
        return hist;
      },
    };
  }

  /* ---------- progressi (Fase 4) ---------- */
  // per ogni allenamento in cui l'esercizio ha serie completate, in ordine di data
  function exerciseLog(history, exId) {
    const out = [];
    (history || []).forEach((s) => {
      if (!s || !s.end || !Array.isArray(s.items)) return;
      const its = s.items.filter((it) => it.exId === exId);
      const done = [];
      its.forEach((it) => it.sets.forEach((x) => { if (x.st === 'done') done.push({ kg: x.kg || 0, reps: x.reps || 0 }); }));
      if (!done.length) return;
      const t = !!its[0].t;
      out.push({
        id: s.id, t: s.start, end: s.end, name: its[0].name, timed: t, bw: !!its[0].bw, sets: done,
        maxKg: done.reduce((m, x) => Math.max(m, x.kg), 0),
        maxReps: done.reduce((m, x) => Math.max(m, x.reps), 0),
        reps: done.reduce((m, x) => m + x.reps, 0),
        vol: t ? 0 : Math.round(done.reduce((m, x) => m + x.kg * x.reps, 0) * 100) / 100,
      });
    });
    return out.sort((a, b) => a.t - b.t);
  }
  // record: peso massimo e volume massimo in un allenamento; ripetizioni (o secondi) massime
  function records(history, exId) {
    const log = exerciseLog(history, exId);
    if (!log.length) return null;
    const best = (k) => log.reduce((b, e) => (e[k] > b.v ? { v: e[k], t: e.t, id: e.id } : b), { v: 0, t: null, id: null });
    return { n: log.length, last: log[log.length - 1].t, timed: log[0].timed, bw: log[0].bw, maxKg: best('maxKg'), maxVol: best('vol'), maxReps: best('maxReps') };
  }
  // esercizi fatti almeno una volta, dal più recente
  function exercisesDone(history) {
    const seen = {};
    (history || []).forEach((s) => {
      if (!s || !s.end || !Array.isArray(s.items)) return;
      s.items.forEach((it) => {
        if (!it.sets.some((x) => x.st === 'done')) return;
        const e = seen[it.exId] || (seen[it.exId] = { exId: it.exId, name: it.name, g: it.g, t: !!it.t, bw: !!it.bw, n: 0, last: 0, ids: {} });
        if (!e.ids[s.id]) { e.ids[s.id] = 1; e.n++; }
        if (s.start >= e.last) { e.last = s.start; e.name = it.name; }
      });
    });
    return Object.values(seen).map((e) => { delete e.ids; return e; }).sort((a, b) => b.last - a.last);
  }
  // lunedì 00:00 (ora locale) della settimana di t
  function weekStart(t) {
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }
  // allenamenti a settimana, le ultime `weeks` settimane (la corrente per ultima)
  function weekly(history, now, weeks) {
    weeks = weeks || 8;
    const cur = weekStart(now || Date.now());
    const out = [];
    for (let i = weeks - 1; i >= 0; i--) { const d = new Date(cur); d.setDate(d.getDate() - 7 * i); out.push({ start: d.getTime(), n: 0 }); }
    (history || []).forEach((s) => {
      if (!s || !s.end || !s.items || !s.items.some((it) => it.sets.some((x) => x.st === 'done'))) return;
      const w = weekStart(s.start); const b = out.find((x) => x.start === w); if (b) b.n++;
    });
    return out;
  }
  // nuovi record di una sessione rispetto allo storico precedente (la prima volta non è un record)
  function prsOf(sess, prev) {
    const out = [];
    const seen = {};
    sess.items.forEach((it) => {
      if (seen[it.exId]) return; seen[it.exId] = 1;
      const old = records(prev, it.exId);
      const now = records([Object.assign({}, sess, { end: sess.end || 1 })], it.exId);
      if (!old || !now) return;
      if (it.t) { if (now.maxReps.v > old.maxReps.v) out.push({ exId: it.exId, name: it.name, k: 'sec', v: now.maxReps.v }); return; }
      if (now.maxKg.v > old.maxKg.v) out.push({ exId: it.exId, name: it.name, k: 'kg', v: now.maxKg.v });
      else if (it.bw && !now.maxKg.v && now.maxReps.v > old.maxReps.v) out.push({ exId: it.exId, name: it.name, k: 'reps', v: now.maxReps.v });
      if (now.maxVol.v > old.maxVol.v && old.maxVol.v > 0) out.push({ exId: it.exId, name: it.name, k: 'vol', v: now.maxVol.v });
    });
    return out;
  }

  // confronto: ultimi `days` giorni contro i `days` precedenti
  // vol = volume totale; load = media delle variazioni del carico massimo per esercizio
  // (a corpo libero senza zavorra: ripetizioni massime; gli esercizi a tempo non contano)
  function periodCompare(history, now, days) {
    days = days || 28; now = now || Date.now();
    const D = 86400000; const t1 = now - days * D; const t0 = now - 2 * days * D;
    const fin = (history || []).filter((s) => s && s.end && Array.isArray(s.items));
    const cur = fin.filter((s) => s.start > t1 && s.start <= now);
    const prev = fin.filter((s) => s.start > t0 && s.start <= t1);
    const vol = (arr) => Math.round(arr.reduce((t, s) => t + sessionVolume(s), 0) * 100) / 100;
    const pct = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);
    const best = (arr) => {
      const m = {};
      arr.forEach((s) => s.items.forEach((it) => {
        if (it.t) return;
        it.sets.forEach((x) => {
          if (x.st !== 'done') return;
          const e = m[it.exId] || (m[it.exId] = { kg: 0, reps: 0 });
          e.kg = Math.max(e.kg, x.kg || 0); e.reps = Math.max(e.reps, x.reps || 0);
        });
      }));
      return m;
    };
    const bc = best(cur); const bp = best(prev);
    const ch = [];
    Object.keys(bc).forEach((id) => {
      const a = bc[id]; const b = bp[id]; if (!b) return;
      if (a.kg > 0 && b.kg > 0) ch.push((a.kg - b.kg) / b.kg);
      else if (!a.kg && !b.kg && b.reps > 0) ch.push((a.reps - b.reps) / b.reps);
    });
    const first = fin.reduce((m, s) => Math.min(m, s.start), Infinity);
    const vc = vol(cur); const vp = vol(prev);
    return {
      days, cur: { n: cur.length, vol: vc }, prev: { n: prev.length, vol: vp },
      vol: pct(vc, vp),
      load: ch.length ? Math.round((ch.reduce((t, x) => t + x, 0) / ch.length) * 1000) / 10 : null,
      loadN: ch.length,
      // giorni dal primo allenamento (per dire quando arriva il confronto)
      since: isFinite(first) ? Math.floor((now - first) / D) : null,
    };
  }

  const api = {
    cleanKg, cleanReps, firstNum, lastSets, startSession,
    editSet, completeSet, skipSet, reopenSet, isLastOpen, nextOpen, goTo,
    restLeft, pauseRest, resumeRest, addRest, skipRest, fmtClock,
    itemVolume, sessionVolume, counts, summary, finishSession, toActSets, createSessionStore,
    exerciseLog, records, exercisesDone, weekStart, weekly, prsOf, periodCompare,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ALLENA_CALC = api;
})(typeof self !== 'undefined' ? self : this);
