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

  /* Omino geometrico a segmenti (fronte o retro): metà sinistra specchiata */
  const FIG_BASE = [
    'M100 44 L112 51 L131 58 L134 70 L128 92 L121 132 L124 150 L76 150 L79 132 L72 92 L66 70 L69 58 L88 51 Z',
    'M68 60 L79 62 L79 86 L73 112 L66 138 L58 158 L50 170 L43 165 L48 140 L56 112 L59 88 L61 70 Z',
    'M77 148 L99 152 L98 190 L95 214 L92 232 L92 272 L90 288 L75 288 L76 262 L76 232 L78 214 L74 182 Z',
  ];
  const FIG_HEAD = 'M100 6 L109 10 L112 23 L108 36 L100 42 L92 36 L88 23 L91 10 Z';
  const FOREARM = ['M59 118 L68 121 L61 144 L52 160 L48 157 L52 137 Z', 'M68 125 L70 129 L64 146 L58 153 L61 141 Z'];
  const FIG = {
    front: {
      trapezio: ['M94 46 L86 55 L97 54 Z'],
      deltAnt: ['M70 60 L84 58 L82 72 L74 86 L65 80 L65 68 Z'],
      petto: ['M86 59 L99 61 L99 84 L90 89 L79 84 L83 72 Z'],
      bicipiti: ['M64 84 L76 89 L74 104 L66 117 L60 113 L61 96 Z'],
      avambracci: FOREARM,
      obliqui: ['M79 88 L89 92 L90 131 L83 127 L79 108 Z'],
      addome: ['M91 90 L99 90 L99 103 L91 103 Z', 'M91 106 L99 106 L99 119 L91 119 Z', 'M91 122 L99 122 L99 136 L94 138 L91 134 Z'],
      quadricipiti: ['M78 156 L86 158 L84 207 L78 199 L75 176 Z', 'M88 158 L96 161 L95 190 L90 210 L86 206 L87 180 Z'],
      adduttori: ['M97 162 L98.5 163 L98 186 L96.5 180 Z'],
      polpacci: ['M79 232 L87 230 L86 266 L80 274 L77 252 Z', 'M89 232 L91.5 234 L90 262 L87 268 Z'],
    },
    back: {
      trapezio: ['M100 44 L111 52 L127 59 L112 64 L104 84 L100 96 L96 84 L88 64 L73 59 L89 52 Z'],
      deltLat: ['M66 64 L71 60 L72 64 L66 82 L63 76 Z'],
      deltPost: ['M73 62 L85 65 L84 74 L75 85 L69 82 Z'],
      tricipiti: ['M64 85 L76 89 L74 106 L66 117 L60 112 L61 96 Z'],
      avambracci: FOREARM,
      dorsali: ['M87 67 L97 92 L96 116 L86 124 L78 104 L76 84 Z'],
      lombari: ['M93 112 L99 108 L99 142 L93 138 Z'],
      glutei: ['M78 146 L99 147 L99 172 L88 177 L78 168 Z'],
      femorali: ['M78 179 L88 181 L86 210 L80 212 L76 196 Z', 'M90 181 L98 179 L96 206 L90 212 Z'],
      polpacci: ['M78 230 L90 230 L92 246 L86 262 L78 256 L76 242 Z'],
    },
  };
  const MIR = 'matrix(-1 0 0 1 200 0)';
  let side = 'front';
  function figure(st, which) {
    const P = FIG[which];
    const path = (d) => '<path d="' + d + '"/>';
    let s = '<g class="bf-base">' + path(FIG_HEAD) + FIG_BASE.map(path).join('') + '<g transform="' + MIR + '">' + FIG_BASE.slice(1).map(path).join('') + '</g></g>';
    Object.keys(P).forEach((m) => {
      const d = st.muscles[m];
      const c = d ? heatColor(d.rec) : '';
      const g = P[m].map(path).join('');
      const whole = which === 'back' && m === 'trapezio';
      s += '<g data-m="' + m + '" class="' + (c ? 'bf-h' : 'bf-m') + '"' + (c ? ' style="fill:' + c + '"' : '') + '>' + g + (whole ? '' : '<g transform="' + MIR + '">' + g + '</g>') + '</g>';
    });
    return '<svg class="bf" viewBox="30 0 140 294" role="img" aria-label="Mappa del recupero muscolare, ' + (which === 'back' ? 'retro' : 'fronte') + '">' + s + '</svg>';
  }
  function mapHtml(st) {
    return '<div class="rcv-seg" role="tablist">' + [['front', 'Fronte'], ['back', 'Retro']].map((o) => '<button type="button" role="tab" data-rcv="side" data-v="' + o[0] + '" aria-selected="' + (side === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' +
      '<div class="rcv-fig" id="rcvFig">' + figure(st, side) + '</div>';
  }

  function groupRow(g, now) {
    const pct = Math.round(g.rec * 100);
    const col = g.state === 'none' ? 'var(--mm-m)' : heatColor(g.rec);
    return '<li class="rcv-g" data-rcv-g="' + g.k + '"><i class="rcv-dot" style="background:' + g.color + '"></i>' +
      '<span class="rcv-gt"><b>' + esc(g.label) + '</b><small>' + (g.state === 'rec' ? esc(leftTxt(g.left)) + ' · ' : '') + esc(ago(g.last, now)) + '</small></span>' +
      (g.state === 'none' ? '<em class="rcv-fresh">riposato</em>' : '<span class="rcv-pct"><i><u style="width:' + pct + '%;background:' + col + '"></u></i><small>' + pct + '%</small></span>') + '</li>';
  }

  async function render() {
    const el = document.getElementById('recoveryCard'); if (!el || !L()) return;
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
        '<div class="rcv-map">' + mapHtml(st) + '</div>' +
        '<p class="rcv-tip" id="rcvTip" aria-live="polite">' + (st.sessions ? 'Tocca un muscolo per i dettagli' : 'Completa un allenamento con una scheda: qui vedrai quali muscoli sono pronti') + '</p>' +
        '<div class="rcv-legend"><span>Allenato da poco</span><i><u></u><u></u><u></u><u></u></i><span>Pronto</span><b><s></s>Non allenato</b></div>' +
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
    const sd = e.target.closest('[data-rcv="side"]');
    if (sd) {
      side = sd.dataset.v;
      card.querySelectorAll('[data-rcv="side"]').forEach((b) => b.setAttribute('aria-selected', String(b === sd)));
      const f = document.getElementById('rcvFig'); if (f && last) f.innerHTML = figure(last, side);
      return;
    }
    const m = e.target.closest('[data-m]');
    if (m) { showMuscle(m.dataset.m); return; }
    const g = e.target.closest('[data-rcv-g]');
    if (g && L().GROUPS[g.dataset.rcvG]) {
      const mm = L().GROUPS[g.dataset.rcvG].muscles.slice().sort((a, b) => ((last.muscles[a] || { rec: 2 }).rec - (last.muscles[b] || { rec: 2 }).rec))[0];
      const want = FIG[side][mm] ? side : FIG.front[mm] ? 'front' : 'back';
      if (want !== side) { const b = card.querySelector('[data-rcv="side"][data-v="' + want + '"]'); if (b) b.click(); }
      showMuscle(mm);
      const f = document.getElementById('rcvFig'); if (f) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const go = e.target.closest('[data-rcv="start"]');
    if (go && window.ALLENA) window.ALLENA.start(go.dataset.id);
    if (e.target.closest('[data-rcv="train"]') && window.APP && window.APP.showTab) window.APP.showTab('schede');
  });

  window.RECOVERY = Object.assign({ render }, api);
})(typeof window !== 'undefined' ? window : globalThis);
