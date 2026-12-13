/* Benvenuto al primo avvio: 4 passi (presentazione, profilo, routine e notifiche, avvertenze). */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  let step = 0;
  let prof = null;
  let el = null;

  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  async function start() {
    prof = Object.assign({ sex: 'M', age: '', height: '', weight: '', goal: 'dimagrire', activity: 1.55, pace: 'normale' }, await DB.getKV('profile', {}));
    step = 0;
    el = document.createElement('div');
    el.className = 'onb';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Benvenuto');
    document.body.appendChild(el);
    document.body.classList.add('sheet-open');
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    render();
    requestAnimationFrame(() => el.classList.add('open'));
  }

  function dots() {
    return '<div class="onb-dots">' + [0, 1, 2, 3].map((i) => '<i class="' + (i === step ? 'on' : i < step ? 'done' : '') + '"></i>').join('') + '</div>';
  }

  function installHint() {
    if (isStandalone()) return '';
    return '<div class="onb-hint">📲 <b>Installala sulla Home</b> per usarla come un\'app (e per le notifiche): ' +
      (isIOS() ? 'in <b>Safari</b> tocca <b>Condividi</b> → <b>Aggiungi alla schermata Home</b>.' : 'in <b>Chrome</b> apri il menu <b>⋮</b> → <b>Installa app</b>.') + '</div>';
  }

  function seg(name, opts, cur) {
    return '<div class="seg" role="radiogroup">' + opts.map(([v, l]) => '<button type="button" role="radio" data-onb-set="' + name + '" data-v="' + v + '" aria-checked="' + (String(cur) === String(v)) + '">' + l + '</button>').join('') + '</div>';
  }

  function render() {
    let body = '';
    if (step === 0) {
      body = '<div class="onb-hero"><img src="icons/icon.svg" alt="" width="96" height="96"><h1>Il mio percorso</h1><p>Dieta, corsa e forza in un\'unica app. Un giorno alla volta.</p></div>' +
        '<ul class="onb-feat">' +
        '<li><span>✅</span><div><b>Spunta la tua giornata</b><small>pasti, acqua e allenamento: l\'anello si riempie</small></div></li>' +
        '<li><span>⚖️</span><div><b>Porzioni su misura</b><small>grammi e calorie calcolati sul tuo corpo e obiettivo</small></div></li>' +
        '<li><span>🔥</span><div><b>Serie e premi</b><small>giornate valide, sgarro day e i premi che scegli tu</small></div></li>' +
        '<li><span>📅</span><div><b>Calendario e progressi</b><small>gare, eventi, peso e grafici</small></div></li></ul>' +
        installHint() +
        '<button class="btn btn-accent btn-block onb-next" data-onb="next">Iniziamo →</button>';
    } else if (step === 1) {
      body = '<h2>Parlami di te</h2><p class="onb-sub">Serve per calcolare calorie e porzioni. Puoi cambiare tutto dopo nella scheda <b>Corpo</b>.</p>' +
        seg('sex', [['M', 'Uomo'], ['F', 'Donna']], prof.sex) +
        '<div class="form-grid">' +
        fld('age', 'Età', 'anni', prof.age) + fld('height', 'Altezza', 'cm', prof.height) + fld('weight', 'Peso', 'kg', prof.weight) + '</div>' +
        '<div class="eyebrow">Il tuo obiettivo</div>' + seg('goal', [['dimagrire', 'Dimagrire'], ['mantenere', 'Mantenere'], ['massa', 'Massa']], prof.goal) +
        '<div class="eyebrow">Quanto ti muovi</div>' + seg('activity', [[1.375, 'Poco'], [1.55, 'Abbastanza'], [1.725, 'Molto']], prof.activity) +
        '<div class="onb-row"><button class="btn" data-onb="back">‹</button><button class="btn btn-accent onb-next" data-onb="next">Avanti →</button></div>' +
        '<button class="onb-skip" data-onb="skip-profile">Salta per ora</button>';
    } else if (step === 2) {
      const st = A().settings();
      const canNotify = 'Notification' in window;
      const granted = canNotify && Notification.permission === 'granted' && st.notify.enabled;
      body = '<h2>La tua routine</h2><p class="onb-sub">Ti ricordo pasti e allenamento al momento giusto.</p>' +
        '<label class="onb-field"><span>🏋️ A che ora ti alleni di solito?</span><input type="time" id="onbWorkout" value="' + st.workoutTime + '"></label>' +
        '<label class="onb-field"><span>☀️ A che ora fai colazione?</span><input type="time" id="onbBreakfast" value="' + st.meals[0].time + '"></label>' +
        '<div class="onb-card"><b>🔔 Promemoria</b><small>Pasti, un\'ora prima dell\'allenamento ed eventi del calendario.</small>' +
        (granted ? '<div class="onb-ok">✓ Notifiche attive</div>'
          : canNotify ? '<button class="btn btn-block" data-onb="notify">Attiva le notifiche</button>'
            : '<small class="onb-warn">' + (isIOS() ? 'Su iPhone le notifiche funzionano dopo aver installato l\'app sulla Home (iOS 16.4+). Potrai attivarle in Impostazioni.' : 'Questo browser non supporta le notifiche.') + '</small>') +
        '</div>' +
        '<div class="onb-row"><button class="btn" data-onb="back">‹</button><button class="btn btn-accent onb-next" data-onb="next">Avanti →</button></div>';
    } else {
      body = '<h2>Prima di iniziare</h2>' +
        '<ul class="onb-feat small">' +
        '<li><span>⚠️</span><div><b>Non è un consiglio medico</b><small>Calorie, porzioni e stime sono indicative e non sostituiscono medico, nutrizionista o allenatore. In caso di patologie, gravidanza o dubbi chiedi a un professionista.</small></div></li>' +
        '<li><span>🔒</span><div><b>I tuoi dati restano tuoi</b><small>Tutto è salvato solo su questo telefono: niente account, niente server.</small></div></li>' +
        '<li><span>💾</span><div><b>Fai un backup ogni tanto</b><small>Impostazioni → Backup → Esporta. Se cancelli i dati del browser o cambi telefono, lo reimporti.</small></div></li></ul>' +
        '<div class="onb-row"><button class="btn" data-onb="back">‹</button><button class="btn btn-accent onb-next" data-onb="finish">Ho capito, iniziamo! 🚀</button></div>';
    }
    el.innerHTML = '<div class="onb-panel">' + dots() + '<div class="onb-body">' + body + '</div></div>';
    const first = el.querySelector('.onb-next');
    if (first) first.focus({ preventScroll: true });
  }

  function fld(f, label, unit, v) {
    return '<label class="field"><span>' + label + ' <small>' + unit + '</small></span><input type="number" inputmode="decimal" min="0" data-onb-f="' + f + '" value="' + (v === '' || v == null ? '' : v) + '"></label>';
  }

  function onInput(e) {
    const f = e.target.dataset.onbF;
    if (f) prof[f] = e.target.value;
  }

  async function saveProfile() {
    await DB.setKV('profile', prof);
    if (num(prof.weight) && !A().latestWeight()) {
      const d = new Date();
      const key = APP_DATA.dateKey(d);
      await A().addWeight(key, num(prof.weight));
    }
    if (window.BODY) await window.BODY.load();
  }

  async function onClick(e) {
    const s = e.target.closest('[data-onb-set]');
    if (s) {
      prof[s.dataset.onbSet] = s.dataset.onbSet === 'activity' ? Number(s.dataset.v) : s.dataset.v;
      render(); return;
    }
    const b = e.target.closest('[data-onb]');
    if (!b) return;
    const a = b.dataset.onb;
    if (a === 'back') { step = Math.max(0, step - 1); render(); return; }
    if (a === 'skip-profile') { step = 2; render(); return; }
    if (a === 'notify') {
      await A().enableNotifications();
      render(); return;
    }
    if (a === 'next') {
      if (step === 1) {
        if (!num(prof.age) || !num(prof.height) || !num(prof.weight)) {
          A().toast('Inserisci età, altezza e peso, oppure tocca "Salta per ora".', 'var(--diet)', 2600);
          return;
        }
        await saveProfile();
      }
      if (step === 2) saveRoutine();
      step++; render(); return;
    }
    if (a === 'finish') finish();
  }

  function saveRoutine() {
    const st = A().settings();
    const wt = $('#onbWorkout'), bt = $('#onbBreakfast');
    if (wt && wt.value) st.workoutTime = wt.value;
    if (bt && bt.value && bt.value !== st.meals[0].time) {
      // sposta tutti i pasti della stessa differenza, così la giornata resta in proporzione
      const diff = APP_DATA.timeToMin(bt.value) - APP_DATA.timeToMin(st.meals[0].time);
      st.meals.forEach((m) => { m.time = APP_DATA.minToTime(APP_DATA.timeToMin(m.time) + diff); });
      st.kitchenClose = APP_DATA.minToTime(APP_DATA.timeToMin(st.kitchenClose) + diff);
    }
    A().saveSettings();
  }

  async function finish() {
    await DB.setKV('onboarded', new Date().toISOString());
    el.classList.remove('open');
    document.body.classList.remove('sheet-open');
    setTimeout(() => { el.remove(); el = null; }, 300);
    A().afterOnboarding();
  }

  window.ONBOARD = { start };
})();
