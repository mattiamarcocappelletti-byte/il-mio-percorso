/* Corsa: dati in più (frequenza cardiaca, dislivello, sensazione, tipo) e analisi dei progressi:
   record, confronto con la corsa precedente, previsioni sui tempi, forma (VDOT) ed efficienza. */
(function () {
  'use strict';
  const A = () => window.APP;
  const D = window.APP_DATA;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dshort = (k) => new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' }).format(D.parseKey(k));

  const KINDS = [['facile', '🙂 Facile'], ['lungo', '🛣️ Lungo'], ['ripetute', '⚡ Ripetute'], ['gara', '🏅 Gara / test']];
  const RPE = ['', 'Passeggiata', 'Molto facile', 'Facile', 'Comoda', 'Un po\' impegnativa', 'Impegnativa', 'Dura', 'Molto dura', 'Al limite', 'Massimo'];

  function pace(p) { if (!isFinite(p) || p <= 0) return '–:–'; let m = Math.floor(p), s = Math.round((p - m) * 60); if (s === 60) { m++; s = 0; } return m + ':' + String(s).padStart(2, '0'); }
  function time(min) { const t = Math.round(min * 60); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); }

  // tutte le corse con km e minuti: attività "corsa" e corse del programma
  function runs() {
    const out = [];
    (A().allDays() || []).forEach((d) => {
      (d.acts || []).forEach((a) => { if (a.type === 'corsa' && num(a.km) > 0 && num(a.min) > 0) out.push({ id: a.id, date: d.date, km: num(a.km), min: num(a.min), hr: num(a.hr), elev: num(a.elev), rpe: num(a.rpe), kind: a.kind || '' }); });
      if (d.run && num(d.run.km) > 0 && num(d.run.min) > 0) out.push({ id: 'plan' + d.date, date: d.date, km: num(d.run.km), min: num(d.run.min), hr: 0, elev: 0, rpe: 0, kind: 'programma' });
    });
    return out.sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  }

  // VDOT di Jack Daniels: stima della forma aerobica dalla prestazione
  function vdot(km, min) {
    if (km < 1.5 || min < 6) return 0;
    const v = (km * 1000) / min;
    const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
    const f = 0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);
    return vo2 / f;
  }
  // tempo previsto su un'altra distanza (formula di Riegel)
  const riegel = (km, min, to) => min * Math.pow(to / km, 1.06);
  // efficienza: metri percorsi per ogni battito (più alto = cuore più allenato)
  const eff = (r) => (r.hr ? (r.km * 1000) / (r.min * r.hr) : 0);

  const DIST = [[5, '5 km'], [10, '10 km'], [21.0975, 'Mezza maratona']];
  function records(list) {
    const rec = { longest: null, pace: null };
    DIST.forEach(([d]) => { rec[d] = null; });
    list.forEach((r) => {
      const p = r.min / r.km;
      if (!rec.longest || r.km > rec.longest.km) rec.longest = r;
      if (r.km >= 3 && (!rec.pace || p < rec.pace.min / rec.pace.km)) rec.pace = r;
      DIST.forEach(([d]) => { if (r.km >= d - 0.05) { const t = p * d; if (!rec[d] || t < rec[d].t) rec[d] = { t, r }; } });
    });
    return rec;
  }
  // record battuti da una nuova corsa (solo se esisteva già un riferimento)
  function newRecords(km, min) {
    const before = records(runs());
    const out = [];
    const p = min / km;
    DIST.forEach(([d, l]) => { if (km >= d - 0.05 && before[d] && p * d < before[d].t - 0.05) out.push(l + ' più veloce: ' + time(p * d)); });
    if (before.longest && km > before.longest.km + 0.05) out.push('Corsa più lunga: ' + fmt(km, 1) + ' km');
    else if (km >= 3 && before.pace && p < before.pace.min / before.pace.km - 0.02 && !out.length) out.push('Passo migliore: ' + pace(p) + ' min/km');
    return out;
  }

  /* ---------------- Livelli in base ai tempi ---------------- */
  // soglie sul 5 km "equivalente" (minuti): qualsiasi distanza viene convertita con Riegel
  const LEVELS = [
    { t: Infinity, name: 'Si parte', icon: '🌱' },
    { t: 40, name: 'Corridore', icon: '👟' },
    { t: 35, name: 'Costante', icon: '🏃' },
    { t: 32, name: 'In crescita', icon: '📈' },
    { t: 30, name: 'Sotto i 30', icon: '🔥' },
    { t: 27.5, name: 'Veloce', icon: '⚡' },
    { t: 25, name: 'Sotto i 25', icon: '🚀' },
    { t: 22.5, name: 'Agonista', icon: '🏅' },
    { t: 20, name: 'Sotto i 20', icon: '🦅' },
    { t: 18, name: 'Élite amatori', icon: '🏆' },
    { t: 16, name: 'Fulmine', icon: '👑' },
  ];
  const eq5 = (r) => riegel(r.km, r.min, 5);
  // forma attuale = miglior 5 km equivalente degli ultimi 60 giorni (corse da almeno 2 km)
  function best5(list, until) {
    const end = until ? D.parseKey(until).getTime() : Date.now();
    let b = null;
    list.forEach((r) => {
      const age = end - D.parseKey(r.date).getTime();
      if (r.km < 2 || age < 0 || age > 60 * 864e5) return;
      const t = eq5(r);
      if (!b || t < b.t) b = { t, r };
    });
    return b;
  }
  function levelOf(t5) {
    let i = 0;
    while (i + 1 < LEVELS.length && t5 != null && t5 < LEVELS[i + 1].t) i++;
    const L = LEVELS[i], next = LEVELS[i + 1] || null;
    return { n: i + 1, name: L.name, icon: L.icon, next, nextN: i + 2, t5 };
  }
  function level(list) { const b = best5(list || runs()); return levelOf(b ? b.t : null); }
  // livello raggiunto con una nuova corsa (se sale)
  function levelUp(km, min) {
    if (km < 2) return null;
    const before = level();
    const b = best5(runs());
    const t = riegel(km, min, 5);
    const after = levelOf(b ? Math.min(b.t, t) : t);
    return after.n > before.n ? after : null;
  }
  function levelHtml(L, big) {
    const head = '<span class="run-lv' + (big ? ' big' : '') + '"><b>Lv ' + L.n + '</b>' + L.icon + ' ' + esc(L.name) + '</span>';
    if (!big) return head;
    if (!L.t5) return '<div class="run-level">' + head + '<p class="hint small">Registra una corsa di almeno 2 km per scoprire il tuo livello.</p></div>';
    if (!L.next) return '<div class="run-level">' + head + '<p class="hint small">Livello massimo: sei un fulmine! 👑</p></div>';
    const prev = LEVELS[L.n - 1].t;
    const from = isFinite(prev) ? prev : Math.max(L.t5, L.next.t) + 8;
    const pct = Math.max(0.04, Math.min(1, (from - L.t5) / (from - L.next.t)));
    const gap = L.t5 - L.next.t;
    return '<div class="run-level">' + head +
      '<div class="lvl-bar"><i style="width:' + (pct * 100).toFixed(0) + '%"></i></div>' +
      '<p class="hint small">Per il <b>Lv ' + L.nextN + ' ' + L.next.icon + '</b>: 5 km sotto <b>' + time(L.next.t) + '</b> (passo ' + pace(L.next.t / 5) + '/km). Ti mancano ' + time(gap) + ', cioè ' + Math.ceil((gap / 5) * 60) + ' s/km. Ora vali ' + time(L.t5) + ' sui 5 km.</p></div>';
  }
  function levelsTable(cur) {
    return '<details class="run-levels"><summary>Tutti i livelli</summary><ul class="rec-list">' + LEVELS.map((L, i) => '<li' + (cur.n === i + 1 ? ' class="on"' : '') + '><span>Lv ' + (i + 1) + ' ' + L.icon + ' ' + esc(L.name) + '</span><b>' + (isFinite(L.t) ? '5 km < ' + time(L.t) : 'per iniziare') + '</b><small>' + (isFinite(L.t) ? pace(L.t / 5) + '/km' : '') + '</small></li>').join('') + '</ul><p class="hint small">Conta qualsiasi corsa da almeno 2 km degli ultimi 60 giorni: il tempo viene convertito in un 5 km equivalente.</p></details>';
  }

  /* ---------------- Modulo: dati in più ---------------- */
  function formExtras(cur) {
    const rpe = num(cur.rpe);
    return '<details class="run-more"' + (cur.hr || cur.elev || cur.rpe || cur.kind ? ' open' : '') + '><summary>📈 Più dati per misurare i progressi <small>facoltativi</small></summary>' +
      '<div class="run-kinds">' + KINDS.map(([k, l]) => '<button type="button" class="chip' + (cur.kind === k ? ' on' : '') + '" data-ax="rkind" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<div class="form-grid fg-2"><label class="field"><span>❤️ Battito medio</span><input type="number" inputmode="numeric" min="60" max="220" id="aHr" value="' + (cur.hr || '') + '" placeholder="bpm"></label>' +
      '<label class="field"><span>⛰️ Dislivello</span><input type="number" inputmode="numeric" min="0" id="aElev" value="' + (cur.elev || '') + '" placeholder="metri"></label></div>' +
      '<label class="field run-rpe"><span>Com\'è stata? <b id="aRpeTxt">' + (rpe ? rpe + '/10 · ' + RPE[rpe] : 'scegli') + '</b></span><input type="range" min="1" max="10" step="1" id="aRpe" value="' + (rpe || 5) + '"' + (rpe ? '' : ' class="unset"') + '></label>' +
      '<p class="hint small">Il battito lo trovi sull\'orologio o nell\'app Fitness. Con questi dati l\'app capisce se a parità di fatica vai più forte.</p></details>';
  }
  // riga di confronto nella stima, mentre scrivi
  function liveCompare(km, min, hr) {
    if (!(km > 0 && min > 0)) return '';
    const list = runs();
    const p = min / km;
    const out = [];
    const sim = list.filter((r) => r.km >= km * 0.7 && r.km <= km * 1.3).pop();
    if (sim) {
      const dp = Math.round((p - sim.min / sim.km) * 60);
      out.push((dp < 0 ? '⬆️ ' + Math.abs(dp) + ' s/km più veloce' : dp > 0 ? '⬇️ ' + dp + ' s/km più lento' : '= stesso passo') + ' della corsa del ' + dshort(sim.date) + ' (' + fmt(sim.km, 1) + ' km a ' + pace(sim.min / sim.km) + ')');
      if (hr && sim.hr) { const de = (eff({ km, min, hr }) / eff(sim) - 1) * 100; out.push('❤️ efficienza ' + (de >= 0 ? '+' : '') + fmt(de, 1) + '% (più metri per battito = più allenato)'); }
    }
    const nr = newRecords(km, min);
    if (nr.length) out.push('🏆 Sarebbe un record: ' + nr.join(' · '));
    const up = levelUp(km, min);
    if (up) out.push('🎖️ Con questa corsa sali al Lv ' + up.n + ' ' + up.icon + ' ' + up.name + '!');
    else if (km >= 2) { const L = level(); if (L.t5) out.push('🎖️ Livello corsa: Lv ' + L.n + ' ' + L.icon + ' ' + L.name + (L.next ? ' · per il Lv ' + L.nextN + ' serve un 5 km sotto ' + time(L.next.t) : '')); }
    const v = vdot(km, min);
    if (v) out.push('📊 Forma stimata (VDOT): ' + fmt(v, 1));
    return out.length ? '<span class="run-cmp">' + out.map(esc).join('<br>') + '</span>' : '';
  }

  /* ---------------- Pannello progressi ---------------- */
  function chart(list) {
    const last = list.slice(-10);
    if (last.length < 2) return '';
    const ps = last.map((r) => r.min / r.km);
    const lo = Math.min(...ps), hi = Math.max(...ps), span = Math.max(0.25, hi - lo);
    const W = 300, H = 110, pad = 14;
    const x = (i) => pad + (i * (W - 2 * pad)) / (last.length - 1);
    const y = (p) => pad + ((p - lo) / span) * (H - 2 * pad); // più in alto = più veloce
    const pts = ps.map((p, i) => x(i).toFixed(1) + ',' + y(p).toFixed(1)).join(' ');
    return '<div class="run-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Passo delle ultime corse"><polyline points="' + pts + '" fill="none" stroke="var(--corsa)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
      ps.map((p, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p).toFixed(1) + '" r="' + (i === ps.length - 1 ? 5.5 : 3.5) + '" fill="' + (i === ps.length - 1 ? 'var(--accent)' : 'var(--corsa)') + '" stroke="var(--surface)" stroke-width="1.5"/>').join('') +
      '</svg><div class="run-chart-lbl"><span>più veloce ↑</span><span>ultime ' + last.length + ' corse · passo min/km</span></div></div>';
  }
  function trendLine(list) {
    const t = Date.now(), d30 = 30 * 864e5;
    const age = (r) => t - D.parseKey(r.date).getTime();
    const now = list.filter((r) => age(r) <= d30), prev = list.filter((r) => age(r) > d30 && age(r) <= 2 * d30);
    if (!now.length || !prev.length) return '';
    const avg = (l) => l.reduce((s, r) => s + r.min, 0) / l.reduce((s, r) => s + r.km, 0);
    const dp = Math.round((avg(now) - avg(prev)) * 60);
    let s = dp < 0 ? '⬆️ Questo mese corri in media <b>' + Math.abs(dp) + ' s/km più veloce</b> del mese prima' : dp > 0 ? '⬇️ Questo mese in media ' + dp + ' s/km più lento: capita, conta la costanza' : '= Passo medio uguale al mese scorso';
    const eN = now.filter((r) => r.hr), eP = prev.filter((r) => r.hr);
    if (eN.length && eP.length) {
      const m = (l) => l.reduce((x, r) => x + eff(r), 0) / l.length;
      const de = (m(eN) / m(eP) - 1) * 100;
      s += '<br>❤️ Efficienza del cuore ' + (de >= 0 ? '+' : '') + fmt(de, 1) + '% rispetto al mese prima';
    }
    return '<p class="run-trend">' + s + '</p>';
  }
  function weeks(list) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const mon = new Date(t); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const w = Array.from({ length: 8 }, (_, i) => { const s = new Date(mon); s.setDate(s.getDate() - 7 * (7 - i)); return { s, km: 0 }; });
    list.forEach((r) => { const d = D.parseKey(r.date); w.forEach((x) => { const e = new Date(x.s); e.setDate(e.getDate() + 7); if (d >= x.s && d < e) x.km += r.km; }); });
    const max = Math.max(1, ...w.map((x) => x.km));
    return '<div class="run-weeks">' + w.map((x, i) => '<div><b style="height:' + Math.max(3, (x.km / max) * 100).toFixed(0) + '%"' + (i === 7 ? ' class="now"' : '') + '></b><small>' + (x.km ? fmt(x.km, x.km < 10 ? 1 : 0) : '') + '</small></div>').join('') + '</div><p class="hint small">Km a settimana, ultime 8 (l\'ultima è questa). Aumenta al massimo del 10% a settimana.</p>';
  }
  function panel() {
    const list = runs();
    if (!list.length) return '<div class="card run-panel"><h3>🏃 Progressi nella corsa</h3><p class="hint">Registra una corsa con km e minuti per vedere record, previsioni e miglioramenti.</p></div>';
    const rec = records(list);
    // forma: miglior VDOT degli ultimi 60 giorni vs i 60 prima
    const t = Date.now(), d60 = 60 * 864e5;
    const age = (r) => t - D.parseKey(r.date).getTime();
    const best = (l) => l.reduce((m, r) => (vdot(r.km, r.min) > vdot(m ? m.km : 0, m ? m.min : 0) ? r : m), null);
    const cur = best(list.filter((r) => age(r) <= d60)) || best(list);
    const old = best(list.filter((r) => age(r) > d60 && age(r) <= 2 * d60));
    const v = cur ? vdot(cur.km, cur.min) : 0, v0 = old ? vdot(old.km, old.min) : 0;
    const recRow = (l, val, sub) => '<li><span>' + l + '</span><b>' + val + '</b><small>' + sub + '</small></li>';
    let recs = '';
    DIST.forEach(([d, l]) => { if (rec[d]) recs += recRow(l, time(rec[d].t), dshort(rec[d].r.date) + (rec[d].r.km > d + 0.2 ? ' · dentro ' + fmt(rec[d].r.km, 1) + ' km' : '')); });
    if (rec.longest) recs += recRow('Corsa più lunga', fmt(rec.longest.km, 1) + ' km', dshort(rec.longest.date));
    if (rec.pace) recs += recRow('Passo migliore', pace(rec.pace.min / rec.pace.km) + '/km', dshort(rec.pace.date) + ' · ' + fmt(rec.pace.km, 1) + ' km');
    const pred = cur ? DIST.concat([[42.195, 'Maratona']]).map(([d, l]) => '<div><small>' + l + '</small><b>' + time(riegel(cur.km, cur.min, d)) + '</b><span>' + pace(riegel(cur.km, cur.min, d) / d) + '/km</span></div>').join('') : '';
    const last = list[list.length - 1];
    const LV = level(list);
    return '<div class="card run-panel"><h3>🏃 Progressi nella corsa</h3>' + levelHtml(LV, true) +
      '<div class="run-kpis"><div><small>Forma (VDOT)</small><b>' + (v ? fmt(v, 1) : '–') + '</b><span>' + (v && v0 ? (v >= v0 ? '⬆️ +' : '⬇️ ') + fmt(v - v0, 1) + ' in 2 mesi' : 'dalla corsa migliore') + '</span></div>' +
      '<div><small>Corse</small><b>' + list.length + '</b><span>' + fmt(list.reduce((s, r) => s + r.km, 0), 0) + ' km in tutto</span></div>' +
      '<div><small>Ultima</small><b>' + pace(last.min / last.km) + '</b><span>' + fmt(last.km, 1) + ' km · ' + dshort(last.date) + '</span></div></div>' +
      trendLine(list) + chart(list) +
      '<h4>🏆 Record</h4><ul class="rec-list">' + recs + '</ul>' +
      (pred ? '<h4>🔮 Previsioni se corressi oggi</h4><div class="run-pred">' + pred + '</div><p class="hint small">Calcolate dalla tua corsa migliore degli ultimi 2 mesi (' + fmt(cur.km, 1) + ' km in ' + time(cur.min) + '). Per le distanze lunghe servono anche gli allenamenti lunghi.</p>' : '') +
      '<h4>🎖️ Livelli</h4>' + levelsTable(LV) +
      '<h4>📅 Volume</h4>' + weeks(list) +
      '<p class="hint small">💡 Per misurare bene: ogni tanto fai lo stesso percorso "test" a tutta (segnalo come 🏅 Gara / test) e aggiungi il battito medio.</p></div>';
  }
  function openPanel() {
    A().openSheet('<div class="sheet-head"><div><h3>🏃 La tua corsa</h3><p class="muted">Record, previsioni e miglioramenti</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' + panel());
  }
  function summary() {
    const list = runs(); if (!list.length) return null;
    const r = records(list);
    let v = 0; list.forEach((x) => { v = Math.max(v, vdot(x.km, x.min)); });
    return { n: list.length, best5: r[5] ? time(r[5].t) : null, vdot: v, level: level(list) };
  }

  window.RUN = { LEVELS, level, levelUp, levelHtml, KINDS, RPE, runs, formExtras, liveCompare, newRecords, panel, openPanel, summary, pace, time, vdot };
})();
