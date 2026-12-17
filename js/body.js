/* Corpo: profilo e calcolatore (IMC, BMR, TDEE, calorie, macro, acqua, grasso, zone cardio). */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const fmt = (n, d = 0) => Number(n).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;

  const ACTIVITY = [
    { v: 1.2, label: 'Sedentario', hint: 'lavoro seduto, poco movimento' },
    { v: 1.375, label: 'Leggero', hint: '1–3 allenamenti a settimana' },
    { v: 1.55, label: 'Moderato', hint: '4–5 allenamenti a settimana' },
    { v: 1.725, label: 'Attivo', hint: '6–7 allenamenti a settimana' },
    { v: 1.9, label: 'Molto attivo', hint: 'lavoro fisico + allenamento' },
  ];
  const GOALS = {
    dimagrire: { label: 'Dimagrire', prot: 2.0 },
    mantenere: { label: 'Mantenere', prot: 1.6 },
    massa: { label: 'Aumentare massa', prot: 1.8 },
  };
  const PACE = { lento: { label: '0,25 kg/sett.', kcal: 275 }, normale: { label: '0,5 kg/sett.', kcal: 550 }, deciso: { label: '0,75 kg/sett.', kcal: 825 } };
  const MEAL_SPLIT = [0.2, 0.1, 0.35, 0.1, 0.25];

  const DEFAULT_PROFILE = { sex: 'M', age: '', height: '', weight: '', waist: '', neck: '', hip: '', activity: 1.55, goal: 'dimagrire', pace: 'normale', target: '' };

  function calc(p) {
    const w = num(p.weight), h = num(p.height), a = num(p.age);
    if (!w || !h || !a) return null;
    const hm = h / 100;
    const male = p.sex !== 'F';
    const bmi = w / (hm * hm);
    const bmr = 10 * w + 6.25 * h - 5 * a + (male ? 5 : -161);
    const tdeeFormula = bmr * num(p.activity || 1.55);
    const tdee = num(p.tdeeOverride) || tdeeFormula;
    let kcal = tdee, delta = 0;
    if (p.goal === 'dimagrire') {
      delta = -Math.min(PACE[p.pace || 'normale'].kcal, tdee * 0.25);
      kcal = Math.max(tdee + delta, bmr, male ? 1500 : 1200);
      delta = kcal - tdee;
    } else if (p.goal === 'massa') { delta = 250; kcal = tdee + delta; }

    // con IMC alto le proteine si calcolano sul peso "di riferimento" (IMC 25)
    const refW = bmi > 30 ? 25 * hm * hm : w;
    const prot = GOALS[p.goal || 'mantenere'].prot * refW;
    const fat = Math.max(0.8 * refW, (kcal * 0.22) / 9);
    const carb = Math.max(0, (kcal - prot * 4 - fat * 9) / 4);

    const waist = num(p.waist), neck = num(p.neck), hip = num(p.hip);
    let bf = null, bfMethod = '';
    if (waist && neck && (male || hip) && waist > neck) {
      bf = male
        ? 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450
        : 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(h)) - 450;
      bfMethod = 'metodo US Navy (circonferenze)';
    } else {
      bf = 1.2 * bmi + 0.23 * a - 10.8 * (male ? 1 : 0) - 5.4;
      bfMethod = 'stima da IMC ed età: inserisci vita e collo per un valore più preciso';
    }
    const fcmax = 208 - 0.7 * a;
    const target = num(p.target);
    let weeks = null;
    if (target && delta && Math.sign(target - w) === Math.sign(delta)) weeks = (Math.abs(target - w) * 7700) / (Math.abs(delta) * 7);

    return {
      w, h, a, male, bmi, bmr, tdee, tdeeFormula, calibrated: !!num(p.tdeeOverride), kcal, delta, prot, fat, carb, bf, bfMethod, fcmax, target, weeks,
      ideal: [18.5 * hm * hm, 24.9 * hm * hm],
      water: w * 0.035,
      whtr: waist ? waist / h : null,
    };
  }

  function bmiCat(b) {
    if (b < 18.5) return ['Sottopeso', 'var(--corsa)'];
    if (b < 25) return ['Normopeso', 'var(--riposo)'];
    if (b < 30) return ['Sovrappeso', 'var(--diet)'];
    return ['Obesità', 'var(--danger)'];
  }
  function bfCat(bf, male) {
    const t = male ? [6, 14, 18, 25] : [14, 21, 25, 32];
    if (bf < t[0]) return 'molto basso';
    if (bf < t[1]) return 'atletico';
    if (bf < t[2]) return 'in forma';
    if (bf < t[3]) return 'nella media';
    return 'alto';
  }

  let profile = null;
  let saveT;

  function formHtml(p) {
    const opt = (arr, cur) => arr.map((o) => '<option value="' + o.v + '"' + (Number(cur) === o.v ? ' selected' : '') + '>' + o.label + ' · ' + o.hint + '</option>').join('');
    const seg = (name, obj, cur) => Object.keys(obj).map((k) => '<button type="button" data-set="' + name + '" data-v="' + k + '" aria-checked="' + (cur === k) + '" role="radio">' + obj[k].label + '</button>').join('');
    return '' +
      '<div class="seg seg-2" role="radiogroup" aria-label="Sesso">' +
      '<button type="button" data-set="sex" data-v="M" role="radio" aria-checked="' + (p.sex !== 'F') + '">Uomo</button>' +
      '<button type="button" data-set="sex" data-v="F" role="radio" aria-checked="' + (p.sex === 'F') + '">Donna</button></div>' +
      '<div class="form-grid">' +
      field('age', 'Età', 'anni', p.age) + field('height', 'Altezza', 'cm', p.height) + field('weight', 'Peso', 'kg', p.weight, '0.1') +
      field('target', 'Peso obiettivo', 'kg', p.target, '0.1') + field('waist', 'Vita', 'cm', p.waist, '0.5') + field('neck', 'Collo', 'cm', p.neck, '0.5') +
      (p.sex === 'F' ? field('hip', 'Fianchi', 'cm', p.hip, '0.5') : '') +
      '</div>' +
      '<label class="field-full"><span>Livello di attività</span><select data-f="activity">' + opt(ACTIVITY, p.activity) + '</select></label>' +
      '<div class="eyebrow">Obiettivo</div><div class="seg" role="radiogroup" aria-label="Obiettivo">' + seg('goal', GOALS, p.goal) + '</div>' +
      (p.goal === 'dimagrire' ? '<div class="eyebrow">Ritmo</div><div class="seg" role="radiogroup" aria-label="Ritmo">' + seg('pace', PACE, p.pace) + '</div>' : '');
  }
  function field(f, label, unit, v, step) {
    return '<label class="field"><span>' + label + ' <small>' + unit + '</small></span><input type="number" inputmode="decimal" step="' + (step || '1') + '" min="0" data-f="' + f + '" value="' + (v === '' || v == null ? '' : v) + '"></label>';
  }

  function resultsHtml(r, meals) {
    if (!r) return '<div class="card empty-state">Inserisci <strong>età, altezza e peso</strong> per vedere i tuoi numeri. ✨</div>';
    const [cat, catColor] = bmiCat(r.bmi);
    const bmiPos = Math.min(100, Math.max(0, ((r.bmi - 15) / (40 - 15)) * 100));
    const totK = r.prot * 4 + r.fat * 9 + r.carb * 4;
    const pct = (k) => Math.round((k / totK) * 100);
    const split = meals.length === 5 ? MEAL_SPLIT : meals.map(() => 1 / meals.length);
    const zones = [
      ['Z1', 50, 60, 'Recupero · riposo attivo', 'var(--riposo)'],
      ['Z2', 60, 70, 'Facile · corsa facile e lungo', 'var(--corsa)'],
      ['Z3', 70, 80, 'Medio · ritmo sostenuto', 'var(--water)'],
      ['Z4', 80, 90, 'Soglia · tratti veloci degli intervalli', 'var(--diet)'],
      ['Z5', 90, 100, 'Massimo · sprint brevi', 'var(--danger)'],
    ];
    const goalLine = r.delta < 0 ? 'deficit di ' + fmt(-r.delta) + ' kcal' : r.delta > 0 ? 'surplus di ' + fmt(r.delta) + ' kcal' : 'mantenimento';

    return '' +
      '<div class="card kcal-hero">' +
      '<div><div class="eyebrow">' + (r.calibrated ? 'Calorie al giorno' : 'Calorie in una giornata media') + '</div><div class="big">' + fmt(Math.round(r.kcal / 10) * 10) + ' <small>kcal</small></div>' +
      '<div class="sub">' + goalLine + (r.weeks ? ' · obiettivo in circa <strong>' + fmt(Math.ceil(r.weeks)) + ' settimane</strong>' : '') + '</div></div>' +
      '<div class="kcal-mini"><div><span>' + fmt(r.bmr) + '</span>metabolismo basale</div><div><span>' + fmt(r.tdee) + '</span>TDEE · ' + (r.calibrated ? 'calibrato ✓' : 'consumo totale') + '</div></div>' +
      (r.calibrated ? '' : '<p class="hint small kcal-daynote">In Oggi il conto cambia ogni giorno: vita sedentaria + passi e allenamenti veri. Più ti muovi, più puoi mangiare.</p>') +
      '<div id="calib"></div></div>' +

      '<h2 class="section-title">Macronutrienti</h2><div class="card">' +
      '<div class="macro-bar"><i style="flex:' + pct(r.prot * 4) + ';background:var(--forza)"></i><i style="flex:' + pct(r.carb * 4) + ';background:var(--diet)"></i><i style="flex:' + pct(r.fat * 9) + ';background:var(--water)"></i></div>' +
      '<div class="macro-grid">' +
      macro('Proteine', r.prot, pct(r.prot * 4), 'var(--forza)', fmt(r.prot / r.w, 1) + ' g per kg') +
      macro('Carboidrati', r.carb, pct(r.carb * 4), 'var(--diet)', 'meglio integrali') +
      macro('Grassi', r.fat, pct(r.fat * 9), 'var(--water)', 'olio EVO, frutta secca') + '</div></div>' +

      '<h2 class="section-title">Calorie per pasto</h2><div class="card meal-kcal">' +
      meals.map((m, i) => '<div><span>' + m.icon + ' ' + escapeHtml(m.name) + ' <small>' + m.time + '</small></span><strong>' + fmt(Math.round((r.kcal * split[i]) / 10) * 10) + ' kcal</strong></div>').join('') + '</div>' +

      '<h2 class="section-title">Composizione</h2><div class="stats">' +
      '<div class="card stat"><div class="stat-value" style="color:' + catColor + '">' + fmt(r.bmi, 1) + '</div><div class="stat-label">IMC · ' + cat + '</div>' +
      '<div class="bmi-bar"><i style="left:' + bmiPos + '%"></i></div></div>' +
      '<div class="card stat"><div class="stat-value">' + fmt(r.ideal[0], 0) + '–' + fmt(r.ideal[1], 0) + ' <small>kg</small></div><div class="stat-label">Peso nella fascia sana per la tua altezza</div></div>' +
      '<div class="card stat"><div class="stat-value">' + fmt(Math.max(3, r.bf), 1) + ' <small>%</small></div><div class="stat-label">Grasso corporeo · ' + bfCat(r.bf, r.male) + '<br><small>' + r.bfMethod + '</small></div></div>' +
      (r.whtr ? '<div class="card stat"><div class="stat-value" style="color:' + (r.whtr < 0.5 ? 'var(--riposo)' : 'var(--diet)') + '">' + fmt(r.whtr, 2) + '</div><div class="stat-label">Vita/altezza · ' + (r.whtr < 0.5 ? 'ottimo, sotto 0,5' : 'meglio sotto 0,5') + '</div></div>' : '') +
      '<div class="card stat"><div class="stat-value">' + fmt(r.water, 1) + ' <small>L</small></div><div class="stat-label">Acqua al giorno (≈ ' + Math.ceil((r.water * 1000) / 250) + ' bicchieri) · +0,5 L quando ti alleni</div></div>' +
      '<div class="card stat"><div class="stat-value">' + fmt(r.fcmax) + ' <small>bpm</small></div><div class="stat-label">Frequenza cardiaca massima stimata</div></div>' +
      '</div>' +

      '<h2 class="section-title">Zone cardio per la corsa</h2><div class="card zones">' +
      zones.map((z) => '<div class="zone"><b style="background:' + z[4] + '">' + z[0] + '</b><div><strong>' + fmt(r.fcmax * z[1] / 100) + '–' + fmt(r.fcmax * z[2] / 100) + ' bpm</strong><small>' + z[3] + '</small></div></div>').join('') + '</div>' +
      '<p class="hint small disclaimer">Sono stime da formule standard (Mifflin-St Jeor, US Navy, Tanaka): ti orientano, ma non sostituiscono il parere di un medico o di un nutrizionista.</p>';
  }
  function macro(name, g, p, color, hint) {
    return '<div class="macro"><span class="dot" style="background:' + color + '"></span><div><strong>' + fmt(g) + ' g</strong> <small>' + p + '%</small><div>' + name + '</div><small>' + hint + '</small></div></div>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function renderResults() {
    const r = calc(profile);
    $('#bodyResults').innerHTML = resultsHtml(r, window.APP.settings().meals);
    if (r) renderCalibration(r);
  }

  /* ---- Calibrazione: consumo reale da calorie registrate e andamento del peso ---- */
  function calibration() {
    const DAYS = 28;
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const from = new Date(t); from.setDate(from.getDate() - DAYS);
    const fk = APP_DATA.dateKey(from), tk = APP_DATA.dateKey(t);
    const ws = window.APP.weights().filter((w) => w.date >= fk && w.date <= tk);
    const intakes = [];
    for (let d = new Date(from); d < t; d.setDate(d.getDate() + 1)) {
      const e = window.APP.eatenOn(APP_DATA.dateKey(d));
      if (e && e.kcal >= 800) intakes.push(e.kcal);
    }
    const span = ws.length > 1 ? (APP_DATA.parseKey(ws[ws.length - 1].date) - APP_DATA.parseKey(ws[0].date)) / 86400000 : 0;
    const need = { days: Math.max(0, 10 - intakes.length), weights: Math.max(0, 4 - ws.length), span: Math.max(0, 14 - Math.round(span)) };
    if (need.days || need.weights || need.span) return { ready: false, need, intakes: intakes.length, weights: ws.length };
    // pendenza del peso (kg al giorno) con i minimi quadrati
    const xs = ws.map((w) => APP_DATA.parseKey(w.date) / 86400000), ys = ws.map((w) => w.kg);
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    let num1 = 0, den = 0;
    xs.forEach((x, i) => { num1 += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
    const slope = den ? num1 / den : 0;
    const avg = intakes.reduce((a, b) => a + b) / intakes.length;
    return { ready: true, avg, slope, tdee: Math.round((avg - slope * 7700) / 10) * 10, days: intakes.length, weights: ws.length };
  }

  function renderCalibration(r) {
    const el = $('#calib'); if (!el) return;
    const c = calibration();
    let html = '<div class="calib"><div class="calib-head"><strong>🎯 Calibrazione automatica</strong>';
    if (!c.ready) {
      const parts = [];
      if (c.need.days) parts.push(c.need.days + ' giorni con i pasti segnati');
      if (c.need.weights) parts.push(c.need.weights + ' pesate');
      if (c.need.span) parts.push('pesate distribuite su almeno 14 giorni');
      const prog = Math.min(1, (c.intakes / 10 + c.weights / 4) / 2);
      html += '</div><div class="r-bar"><i style="width:' + Math.round(prog * 100) + '%"></i></div><small>Le formule sbagliano anche del 10–15%. Segna i pasti e pesati 2 volte a settimana: mancano ' + parts.join(', ') + '. Poi calcolo il tuo consumo reale.</small>';
    } else {
      const diff = c.tdee - Math.round(r.tdeeFormula);
      html += '</div><small>Ultimi 28 giorni: media <b>' + fmt(c.avg) + ' kcal</b> mangiate, peso ' + (c.slope <= 0 ? '−' : '+') + fmt(Math.abs(c.slope * 7), 2) + ' kg a settimana.</small>' +
        '<div class="calib-val">Consumo reale ≈ <b>' + fmt(c.tdee) + ' kcal</b> <small>(formula: ' + fmt(r.tdeeFormula) + ', ' + (diff >= 0 ? '+' : '') + fmt(diff) + ')</small></div>' +
        (r.calibrated
          ? '<button class="btn btn-small" data-calib="off">Torna alla formula</button> <button class="btn btn-small" data-calib="on">Aggiorna valore</button>'
          : '<button class="btn btn-small btn-accent" data-calib="on">Usa il mio consumo reale</button>');
      el.dataset.tdee = c.tdee;
    }
    el.innerHTML = html + '</div>';
  }

  async function render() {
    if (!profile) {
      profile = Object.assign({}, DEFAULT_PROFILE, await DB.getKV('profile', {}));
    }
    const lw = window.APP.latestWeight();
    if (!profile.weight && lw) profile.weight = lw;
    $('#bodyForm').innerHTML = formHtml(profile);
    const note = $('#bodyWeightNote');
    note.hidden = !(lw && num(profile.weight) !== lw);
    if (!note.hidden) note.innerHTML = 'Ultimo peso registrato: <strong>' + fmt(lw, 1) + ' kg</strong> <button class="btn btn-small" id="useLastWeight">Usalo</button>';
    renderResults();
  }

  function save() { clearTimeout(saveT); saveT = setTimeout(() => DB.setKV('profile', profile), 300); }

  function bind() {
    const form = $('#bodyForm');
    form.addEventListener('input', (e) => {
      const f = e.target.dataset.f; if (!f) return;
      profile[f] = f === 'activity' ? Number(e.target.value) : e.target.value;
      save(); renderResults(); window.APP.refreshToday();
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-set]'); if (!b) return;
      profile[b.dataset.set] = b.dataset.v;
      save(); render(); window.APP.refreshToday();
    });
    $('#bodyResults').addEventListener('click', (e) => {
      const b = e.target.closest('[data-calib]'); if (!b) return;
      if (b.dataset.calib === 'on') { profile.tdeeOverride = Number($('#calib').dataset.tdee) || ''; window.APP.toast('Obiettivo calibrato sul tuo consumo reale 🎯', 'var(--accent)'); }
      else profile.tdeeOverride = '';
      DB.setKV('profile', profile); renderResults(); window.APP.refreshToday();
    });
    $('#bodyWeightNote').addEventListener('click', (e) => {
      if (e.target.id !== 'useLastWeight') return;
      profile.weight = window.APP.latestWeight(); save(); render();
    });
  }

  async function load() {
    profile = Object.assign({}, DEFAULT_PROFILE, await DB.getKV('profile', {}));
  }

  /* Obiettivi giornalieri per le porzioni: null se il profilo è incompleto. */
  function targets() {
    if (!profile) return null;
    const p = Object.assign({}, profile);
    if (!num(p.weight)) p.weight = window.APP.latestWeight() || '';
    const r = calc(p);
    return r ? { kcal: r.kcal, p: r.prot, c: r.carb, f: r.fat, tdee: r.tdee, bmr: r.bmr, delta: r.delta, calibrated: r.calibrated, goal: p.goal || '' } : null;
  }

  /* Calorie del giorno sui passi e allenamenti veri:
     vita sedentaria (metabolismo × 1,2, comprende ~2.500 passi) + passi oltre i 2.500 + allenamenti al netto
     (tolgo quello che avresti bruciato comunque in quei minuti). Obiettivo (deficit/surplus) applicato a questo totale.
     Se il consumo è calibrato sul tuo peso reale resta quello (null → metodo medio). */
  function dayTargets(day) {
    if (!profile || !day) return null;
    const p = Object.assign({}, profile);
    if (!num(p.weight)) p.weight = window.APP.latestWeight() || '';
    if (num(p.tdeeOverride)) return null;
    const r0 = calc(p); if (!r0) return null;
    const base = r0.bmr * 1.2;
    const mv = window.ACT ? window.ACT.burned(day) : null;
    const perMin = base / 1440;
    const actNet = mv ? (mv.actList || []).reduce((a, x) => a + Math.max(0, x.kcal - perMin * x.min), 0) : 0;
    const stepsK = mv ? mv.stepsNet || 0 : 0;
    const move = Math.round(actNet + stepsK);
    const r = calc(Object.assign(p, { tdeeOverride: base + move }));
    return { kcal: r.kcal, p: r.prot, c: r.carb, f: r.fat, tdee: r.tdee, bmr: r.bmr, delta: r.delta, calibrated: false, goal: p.goal || '', model: 'passi',
      base: Math.round(base), move, stepsK: Math.round(stepsK), actNet: Math.round(actNet), stepsCounted: mv ? mv.stepsCounted || 0 : 0, free: mv ? mv.free || 0 : 0 };
  }

  window.BODY = {
    render, bind, load, targets, dayTargets,
    reset() { profile = null; },
    getProfile: () => profile,
  };
})();
