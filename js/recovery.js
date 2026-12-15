/* Recupero muscolare (v2.24): quali muscoli sono pronti e quali ancora in recupero,
   calcolato dagli allenamenti salvati (serie fatte, muscolo principale e secondari).
   Calcolo puro: RECOVERY.compute(history, lib, now) · UI: RECOVERY.render() in Progressi. */
(function (root) {
  'use strict';

  const H = 3600 * 1000;
  const WINDOW_DAYS = 14;
  // ore di recupero "di base" (serie medie): muscoli grandi ~48 h, medi ~36 h, piccoli ~30 h
  const NEED = {
    petto: 48, dorsali: 48, quadricipiti: 48, femorali: 48, glutei: 48, lombari: 48,
    deltAnt: 36, deltLat: 36, deltPost: 36, trapezio: 36, adduttori: 36,
    bicipiti: 30, tricipiti: 30, avambracci: 30, addome: 30, obliqui: 30, polpacci: 30,
  };
  const ORDER = ['petto', 'schiena', 'gambe', 'spalle', 'bicipiti', 'tricipiti', 'addominali', 'avambracci'];
  const MAIN = ['petto', 'schiena', 'gambe', 'spalle'];

  // più serie = recupero un po' più lungo; da secondario conta meno
  function needFor(m, sets, primary) {
    const base = NEED[m] || 36;
    const vol = sets >= 8 ? 1.3 : sets >= 4 ? 1 : 0.8;
    return base * vol * (primary ? 1 : 0.6);
  }

  function musclesOf(it, lib) {
    const ex = lib && lib.byId ? lib.byId(it.exId) : null;
    if (ex) return { pri: [ex.pri], sec: ex.sec || [] };
    const g = lib && lib.GROUPS && lib.GROUPS[it.g];
    return { pri: g ? g.muscles.slice() : [], sec: [] };
  }

  /* history: sessioni salvate (le più recenti prima). Ritorna lo stato di ogni muscolo e gruppo. */
  function compute(history, lib, now) {
    const t0 = now - WINDOW_DAYS * 24 * H;
    const mus = {}; // m → { rec, last, left }
    let sessions = 0;
    (history || []).forEach((s) => {
      const at = s.end || s.start || 0;
      if (!at || at < t0 || at > now + H) return;
      const load = {}; // m → { pri: serie, sec: serie }
      (s.items || []).forEach((it) => {
        const done = (it.sets || []).filter((x) => x.st === 'done').length;
        if (!done) return;
        const m = musclesOf(it, lib);
        m.pri.forEach((k) => { (load[k] = load[k] || { pri: 0, sec: 0 }).pri += done; });
        m.sec.forEach((k) => { (load[k] = load[k] || { pri: 0, sec: 0 }).sec += done; });
      });
      const keys = Object.keys(load);
      if (keys.length) sessions++;
      keys.forEach((k) => {
        const l = load[k];
        const need = l.pri ? needFor(k, l.pri + l.sec * 0.5, true) : needFor(k, l.sec, false);
        const hrs = (now - at) / H;
        const rec = Math.max(0, Math.min(1, hrs / need));
        const left = Math.max(0, need - hrs);
        const cur = mus[k];
        if (!cur) mus[k] = { rec, last: at, left };
        else { if (rec < cur.rec) { cur.rec = rec; cur.left = left; } if (at > cur.last) cur.last = at; }
      });
    });
    const groups = ORDER.filter((k) => lib && lib.GROUPS && lib.GROUPS[k]).map((k) => {
      const G = lib.GROUPS[k];
      const trained = G.muscles.filter((m) => mus[m]);
      if (!trained.length) return { k, label: G.label, color: G.color, rec: 1, last: null, left: 0, state: 'none' };
      const rec = Math.min(...trained.map((m) => mus[m].rec));
      const left = Math.max(...trained.map((m) => mus[m].left));
      const last = Math.max(...trained.map((m) => mus[m].last));
      return { k, label: G.label, color: G.color, rec, last, left, state: rec >= 0.9 ? 'ready' : 'rec' };
    });
    // oggi ideale: i gruppi grandi pronti, prima quelli fermi da più tempo
    const since = (g) => (g.last ? now - g.last : Infinity);
    const ideal = groups.filter((g) => MAIN.includes(g.k) && g.state !== 'rec').sort((a, b) => since(b) - since(a)).slice(0, 2).map((g) => g.k);
    return { muscles: mus, groups, ideal, sessions };
  }

  /* la scheda che allena di più i gruppi pronti (almeno 60% degli esercizi) */
  function bestPlan(plans, state, lib) {
    const ok = new Set(state.groups.filter((g) => g.state !== 'rec').map((g) => g.k));
    let best = null;
    (plans || []).forEach((p) => {
      const items = (p.items || []).map((it) => lib.byId(it.exId || it.id)).filter(Boolean);
      if (!items.length) return;
      const score = items.filter((e) => ok.has(e.g)).length / items.length;
      if (score >= 0.6 && (!best || score > best.score)) best = { plan: p, score };
    });
    return best && best.plan;
  }

  // colore del recupero: rosso → ambra → verde
  function heatColor(rec) {
    const stops = [[0, [239, 68, 68]], [0.45, [249, 115, 22]], [0.75, [250, 204, 21]], [1, [34, 197, 94]]];
    const r = Math.max(0, Math.min(1, rec));
    let i = 0; while (i < stops.length - 2 && r > stops[i + 1][0]) i++;
    const [a, ca] = stops[i], [b, cb] = stops[i + 1];
    const k = (r - a) / (b - a);
    const c = ca.map((v, j) => Math.round(v + (cb[j] - v) * k));
    return 'rgb(' + c.join(',') + ')';
  }

  const api = { compute, bestPlan, heatColor, NEED, WINDOW_DAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined') return;

  /* ---------------- UI ---------------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = () => window.EXLIB;
  let last = null; // ultimo stato calcolato (per il tocco sui muscoli)

  function ago(ts, now) {
    if (!ts) return 'non allenato di recente';
    const h = (now - ts) / H;
    if (h < 1) return 'allenato ora';
    if (h < 24) return 'allenato ' + Math.round(h) + ' h fa';
    const d = Math.floor(h / 24);
    return 'allenato ' + (d === 1 ? 'ieri' : d + ' g fa');
  }
  function leftTxt(h) {
    if (h <= 0) return 'pronto';
    if (h < 1) return 'pronto tra poco';
    if (h < 24) return 'pronto tra ~' + Math.ceil(h) + ' h';
    const d = Math.round(h / 24);
    return 'pronto tra ~' + d + (d === 1 ? ' giorno' : ' giorni');
  }

  const DEFS = '<defs>' +
    '<linearGradient id="rcvBody" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#5b4785"/><stop offset=".55" stop-color="#34265a"/><stop offset="1" stop-color="#1f163a"/></linearGradient>' +
    // rilievo 3D: luce dall'alto a sinistra sui bordi di ogni forma
    '<filter id="rcv3d" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="b"/>' +
      '<feSpecularLighting in="b" surfaceScale="3.2" specularConstant=".95" specularExponent="16" lighting-color="#ffffff" result="s"><fePointLight x="-30" y="-60" z="90"/></feSpecularLighting>' +
      '<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>' +
      '<feDiffuseLighting in="b" surfaceScale="2.4" diffuseConstant="1" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="55"/></feDiffuseLighting>' +
      '<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.05" k2="0" k3="0" k4="0" result="lit"/>' +
      '<feComposite in="lit" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".5" k4="0"/>' +
    '</filter>' +
    '<filter id="rcvGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '</defs>';

  function mapHtml(st) {
    const heat = {};
    Object.keys(st.muscles).forEach((m) => { heat[m] = heatColor(st.muscles[m].rec); });
    let s = window.MUSCLEMAP.svg({ heat, cls: 'rcv-mm', label: 'Mappa del recupero muscolare' });
    // definizioni (gradiente, rilievo, bagliore) dentro l'SVG
    s = s.replace(/(<svg[^>]*>(?:<title>[^<]*<\/title>)?)/, '$1' + DEFS);
    return s;
  }

  function groupRow(g, now) {
    const pct = Math.round(g.rec * 100);
    const col = g.state === 'none' ? 'var(--mm-m)' : heatColor(g.rec);
    return '<li class="rcv-g" data-rcv-g="' + g.k + '"><i class="rcv-dot" style="background:' + g.color + '"></i>' +
      '<span class="rcv-gt"><b>' + esc(g.label) + '</b><small>' + (g.state === 'rec' ? esc(leftTxt(g.left)) + ' · ' : '') + esc(ago(g.last, now)) + '</small></span>' +
      (g.state === 'none' ? '<em class="rcv-fresh">riposato</em>' : '<span class="rcv-pct"><i><u style="width:' + pct + '%;background:' + col + '"></u></i><small>' + pct + '%</small></span>') + '</li>';
  }

  async function render() {
    const el = document.getElementById('recoveryCard'); if (!el || !window.MUSCLEMAP || !L()) return;
    if (window.ALLENA && window.ALLENA.load) { try { await window.ALLENA.load(); } catch (_) { /* storico non disponibile */ } }
    const hist = window.ALLENA && window.ALLENA.history ? window.ALLENA.history() : [];
    const now = Date.now();
    const st = compute(hist, L(), now);
    last = st;
    const ready = st.groups.filter((g) => g.state !== 'rec');
    const rec = st.groups.filter((g) => g.state === 'rec').sort((a, b) => a.rec - b.rec);
    const names = (ks) => ks.map((k) => L().GROUPS[k].label).join(' e ');
    const plans = window.SCHEDE && window.SCHEDE._ && window.SCHEDE._.plans ? window.SCHEDE._.plans() : [];
    const plan = st.sessions ? bestPlan(plans, st, L()) : null;
    el.innerHTML =
      '<div class="rcv-stage">' +
        '<div class="rcv-top"><span class="rcv-eb">Recupero muscolare</span><span class="rcv-sub">ultimi ' + WINDOW_DAYS + ' giorni · ' + st.sessions + (st.sessions === 1 ? ' allenamento' : ' allenamenti') + '</span></div>' +
        '<div class="rcv-map">' + mapHtml(st) + '<span class="rcv-side l">Fronte</span><span class="rcv-side r">Retro</span></div>' +
        '<p class="rcv-tip" id="rcvTip" aria-live="polite">' + (st.sessions ? 'Tocca un muscolo per i dettagli' : 'Completa un allenamento con una scheda: qui vedrai quali muscoli sono pronti') + '</p>' +
        '<div class="rcv-legend"><span>In recupero</span><i></i><span>Pronto</span><b><s></s>Non allenato</b></div>' +
      '</div>' +
      (st.sessions ? '<div class="rcv-ideal"><span class="rcv-ideal-ico" aria-hidden="true">✦</span><div><small>Oggi ideale</small><b>' + (st.ideal.length ? esc(names(st.ideal)) : 'Riposo o cardio leggero') + '</b>' +
        (st.ideal.length ? '' : '<span>I gruppi grandi sono ancora in recupero</span>') + '</div>' +
        (plan ? '<button type="button" class="btn btn-accent rcv-go" data-rcv="start" data-id="' + esc(plan.id) + '">Inizia «' + esc(plan.name) + '»</button>' : '') + '</div>' : '') +
      (!st.sessions ? '<div class="rcv-empty"><button type="button" class="btn btn-accent btn-block" data-rcv="train">Vai agli allenamenti</button></div>' :
      '<div class="rcv-cols">' +
        '<div><h4><i class="ok"></i>Pronti da allenare <small>' + ready.length + '</small></h4><ul>' + (ready.length ? ready.map((g) => groupRow(g, now)).join('') : '<li class="rcv-none">Nessuno per ora</li>') + '</ul></div>' +
        '<div><h4><i class="wait"></i>Ancora in recupero <small>' + rec.length + '</small></h4><ul>' + (rec.length ? rec.map((g) => groupRow(g, now)).join('') : '<li class="rcv-none">Nessuno: sei pronto</li>') + '</ul></div>' +
      '</div>') +
      '<p class="hint small rcv-note">Stima indicativa: muscoli grandi ~48 h, piccoli ~30 h, di più dopo tante serie. Ascolta sempre il tuo corpo.</p>';
  }

  function showMuscle(m) {
    const tip = document.getElementById('rcvTip'); if (!tip || !last) return;
    const name = (L().MUSCLES && L().MUSCLES[m]) || m;
    const d = last.muscles[m];
    const now = Date.now();
    tip.innerHTML = '<b>' + esc(name) + '</b> · ' + (d ? Math.round(d.rec * 100) + '% recuperato · ' + esc(ago(d.last, now)) + (d.left > 0 ? ' · ' + esc(leftTxt(d.left)) : '') : 'non allenato negli ultimi ' + WINDOW_DAYS + ' giorni');
    document.querySelectorAll('#recoveryCard [data-m]').forEach((g) => g.classList.toggle('rcv-sel', g.dataset.m === m));
  }

  document.addEventListener('click', (e) => {
    const card = e.target.closest && e.target.closest('#recoveryCard'); if (!card) return;
    const m = e.target.closest('[data-m]');
    if (m) { showMuscle(m.dataset.m); return; }
    const g = e.target.closest('[data-rcv-g]');
    if (g && L().GROUPS[g.dataset.rcvG]) { showMuscle(L().GROUPS[g.dataset.rcvG].muscles.slice().sort((a, b) => ((last.muscles[a] || { rec: 2 }).rec - (last.muscles[b] || { rec: 2 }).rec))[0]); return; }
    const go = e.target.closest('[data-rcv="start"]');
    if (go && window.ALLENA) window.ALLENA.start(go.dataset.id);
    if (e.target.closest('[data-rcv="train"]') && window.APP && window.APP.showTab) window.APP.showTab('schede');
  });

  window.RECOVERY = Object.assign({ render }, api);
})(typeof window !== 'undefined' ? window : globalThis);
