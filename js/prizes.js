/* Premi: catalogo di idee, ruota dei premi (un giro ogni 500 punti) e premi del mese a rotazione. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const SPIN_EVERY = 500;
  // size: s = piccolo (va sulla ruota), m = medio, l = grande. m/t = misura e quanto serve in più da oggi
  const CATALOG = [
    { cat: '🍫 Piccoli piaceri', items: [
      { e: '🍫', n: 'Quadratino di cioccolato fondente', s: 's', m: 'valid', t: 5 },
      { e: '☕', n: 'Colazione al bar con cornetto', s: 's', m: 'valid', t: 7 },
      { e: '🍕', n: 'Pizza con gli amici', s: 'm', m: 'perfect', t: 10 },
      { e: '🍣', n: 'Cena sushi', s: 'm', m: 'workouts', t: 15 },
      { e: '🍿', n: 'Cinema con popcorn', s: 's', m: 'points', t: 1500 },
      { e: '📚', n: 'Un libro nuovo', s: 's', m: 'valid', t: 14 },
      { e: '🎮', n: 'Serata videogiochi', s: 's', m: 'acts', t: 5 },
      { e: '🍹', n: 'Aperitivo analcolico', s: 's', m: 'valid', t: 7 },
    ] },
    { cat: '💆 Relax', items: [
      { e: '🛁', n: 'Bagno caldo con sali', s: 's', m: 'workouts', t: 5 },
      { e: '📺', n: 'Serata serie TV senza sensi di colpa', s: 's', m: 'valid', t: 5 },
      { e: '😴', n: 'Sonnellino della domenica', s: 's', m: 'workouts', t: 4 },
      { e: '🧖', n: 'Giornata alla spa', s: 'm', m: 'perfect', t: 20 },
      { e: '💆', n: 'Massaggio sportivo', s: 'm', m: 'workouts', t: 25 },
      { e: '🌿', n: 'Mattina libera senza sveglia', s: 's', m: 'valid', t: 10 },
    ] },
    { cat: '🏃 Attrezzatura', items: [
      { e: '🧦', n: 'Calze tecniche da corsa', s: 's', m: 'km', t: 30 },
      { e: '🚰', n: 'Borraccia termica', s: 's', m: 'valid', t: 14 },
      { e: '❤️', n: 'Fascia cardio', s: 'm', m: 'km', t: 80 },
      { e: '🎧', n: 'Cuffie sportive', s: 'm', m: 'workouts', t: 30 },
      { e: '🧘', n: 'Tappetino yoga', s: 's', m: 'workouts', t: 12 },
      { e: '🏋️', n: 'Manubri regolabili', s: 'm', m: 'workouts', t: 40 },
      { e: '🎽', n: 'Maglia tecnica', s: 's', m: 'km', t: 50 },
      { e: '🦵', n: 'Foam roller', s: 's', m: 'acts', t: 10 },
    ] },
    { cat: '🎉 Esperienze', items: [
      { e: '🏅', n: 'Iscrizione a una gara', s: 'm', m: 'km', t: 60 },
      { e: '⛰️', n: 'Gita in montagna', s: 'm', m: 'perfect', t: 15 },
      { e: '🏄', n: 'Lezione di surf o SUP', s: 'm', m: 'acts', t: 15 },
      { e: '🎾', n: 'Partita a padel con gli amici', s: 's', m: 'workouts', t: 8 },
      { e: '🎤', n: 'Biglietto per un concerto', s: 'm', m: 'points', t: 6000 },
      { e: '🧗', n: 'Ingresso in palestra di arrampicata', s: 's', m: 'acts', t: 6 },
    ] },
    { cat: '👕 Stile', items: [
      { e: '👕', n: 'Maglietta nuova', s: 's', m: 'valid', t: 21 },
      { e: '🧢', n: 'Cappellino da corsa', s: 's', m: 'km', t: 40 },
      { e: '💈', n: 'Taglio di capelli dal barbiere', s: 's', m: 'valid', t: 20 },
      { e: '🕶️', n: 'Occhiali da sole sportivi', s: 'm', m: 'km', t: 120 },
      { e: '👖', n: 'Jeans di una taglia in meno', s: 'l', m: 'perfect', t: 45 },
    ] },
    { cat: '🏆 Grandi traguardi', items: [
      { e: '⌚', n: 'Smartwatch', s: 'l', m: 'valid', t: 120 },
      { e: '🚲', n: 'Bici nuova', s: 'l', m: 'workouts', t: 120 },
      { e: '🏨', n: 'Weekend fuori', s: 'l', m: 'perfect', t: 60 },
      { e: '✈️', n: 'Viaggio', s: 'l', m: 'points', t: 40000 },
      { e: '👟', n: 'Scarpe da corsa top di gamma', s: 'l', m: 'km', t: 300 },
    ] },
  ];
  const ALL = CATALOG.flatMap((c) => c.items.map((x) => Object.assign({ cat: c.cat }, x)));
  const SMALL = ALL.filter((x) => x.s === 's');

  let st = { used: 0, won: [] };
  async function load() { st = Object.assign(st, await DB.getKV('wheel', {})); }
  const save = () => DB.setKV('wheel', st);

  // generatore pseudo-casuale con seme: stesso mese = stesse proposte
  function seeded(seed) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
  function monthSeed(d) { d = d || new Date(); return d.getFullYear() * 100 + d.getMonth() + 1; }
  function shuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // ruota: 8 piccoli premi, cambiano ogni mese
  function slices() { return shuffle(SMALL, seeded(monthSeed() * 7 + 3)).slice(0, 8); }
  // premi del mese: 3 proposte (uno per taglia, quando possibile) che non hai già
  function monthly() {
    const have = new Set((A().rewardList() || []).map((r) => r.name));
    const rnd = seeded(monthSeed() * 13 + 5);
    const pick = (s) => shuffle(ALL.filter((x) => x.s === s && !have.has(x.n)), rnd)[0];
    return ['s', 'm', 'l'].map(pick).filter(Boolean);
  }

  function points() { return window.SCORE ? window.SCORE.totalPoints() : 0; }
  function spinsLeft() { return Math.max(0, Math.floor(points() / SPIN_EVERY) - st.used); }
  function toNext() { return SPIN_EVERY - (points() % SPIN_EVERY); }

  /* ---------------- Aggiungi dal catalogo ---------------- */
  function add(item) {
    const m = A().metricsNow();
    const base = Math.floor(m[item.m] || 0);
    // obiettivo a partire da oggi: i piccoli si ripetono, gli altri sono una volta sola
    const repeat = item.s === 's';
    const r = { id: 'r' + Date.now().toString(36), emoji: item.e, name: item.n, metric: item.m, target: repeat ? item.t : base + item.t, repeat };
    A().addReward(r);
    A().toast(item.e + ' Aggiunto: ' + item.n + ' · ' + (repeat ? 'ogni ' + fmt(item.t) : 'tra ' + fmt(item.t)) + ' ' + D.METRICS[item.m], 'var(--accent)', 2600);
  }
  const sizeTxt = { s: 'piccolo', m: 'medio', l: 'grande' };
  function catalogHtml() {
    const have = new Set((A().rewardList() || []).map((r) => r.name));
    return '<div class="sheet-head"><div><h3>💡 Idee premi</h3><p class="muted">Tocca per aggiungerne uno: l\'obiettivo parte da oggi e puoi cambiarlo in Modifica</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      CATALOG.map((c) => '<h4 class="cat-h">' + c.cat + '</h4><div class="cat-grid">' + c.items.map((x) => {
        const on = have.has(x.n);
        return '<button class="cat-item' + (on ? ' on' : '') + '" data-prize-add="' + esc(x.n) + '"' + (on ? ' disabled' : '') + '><span>' + x.e + '</span><strong>' + esc(x.n) + '</strong><small>' + (on ? '✓ già tra i tuoi' : sizeTxt[x.s] + ' · ' + (x.s === 's' ? 'ogni ' : 'tra ') + fmt(x.t) + ' ' + D.METRICS[x.m]) + '</small></button>';
      }).join('') + '</div>').join('');
  }
  function openCatalog() { A().openSheet(catalogHtml()); }

  /* ---------------- Ruota ---------------- */
  const COLORS = ['#8b5cf6', '#c8f53c', '#38bdf8', '#ff8a3d', '#a78bfa', '#d9f99d', '#7dd3fc', '#fdba74'];
  function wheelSvg(items) {
    const n = items.length, R = 140, c = 150;
    let s = '';
    items.forEach((x, i) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
      const p = (a) => (c + R * Math.cos(a)).toFixed(1) + ' ' + (c + R * Math.sin(a)).toFixed(1);
      s += '<path d="M' + c + ' ' + c + ' L' + p(a0) + ' A' + R + ' ' + R + ' 0 0 1 ' + p(a1) + ' Z" fill="' + COLORS[i % COLORS.length] + '" stroke="#fff" stroke-width="3"/>';
      const am = (a0 + a1) / 2;
      s += '<text x="' + (c + R * 0.66 * Math.cos(am)).toFixed(1) + '" y="' + (c + R * 0.66 * Math.sin(am)).toFixed(1) + '" font-size="30" text-anchor="middle" dominant-baseline="central">' + x.e + '</text>';
    });
    return '<svg viewBox="0 0 300 300" class="wheel-svg" id="wheelSvg"><g id="wheelRot">' + s + '</g><circle cx="150" cy="150" r="26" fill="#2a1342" stroke="#c8f53c" stroke-width="4"/><text x="150" y="150" font-size="22" text-anchor="middle" dominant-baseline="central">🎁</text></svg>';
  }
  function wheelHtml() {
    const items = slices();
    const left = spinsLeft();
    return '<div class="sheet-head"><div><h3>🎡 Ruota dei premi</h3><p class="muted">Un giro ogni ' + fmt(SPIN_EVERY) + ' punti · i premi cambiano ogni mese</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="wheel-wrap"><div class="wheel-pin" aria-hidden="true"></div>' + wheelSvg(items) + '</div>' +
      '<p class="wheel-res" id="wheelRes" aria-live="polite">' + (left ? 'Hai <b>' + left + '</b> ' + (left === 1 ? 'giro' : 'giri') + ' da fare!' : 'Prossimo giro tra <b>' + fmt(toNext()) + '</b> punti') + '</p>' +
      '<button class="btn btn-accent btn-block" id="wheelGo" data-prize-spin' + (left ? '' : ' disabled') + '>🎡 Gira la ruota</button>' +
      '<details class="wheel-list"><summary>Cosa c\'è sulla ruota questo mese</summary><ul>' + items.map((x) => '<li>' + x.e + ' ' + esc(x.n) + '</li>').join('') + '</ul></details>';
  }
  function openWheel() { A().openSheet(wheelHtml()); }
  let spinning = false;
  function spin() {
    if (spinning || !spinsLeft()) return;
    spinning = true;
    const items = slices();
    const i = Math.floor(Math.random() * items.length);
    const slice = 360 / items.length;
    const jitter = (Math.random() - 0.5) * slice * 0.6;
    const deg = 360 * 6 + (360 - (i * slice + slice / 2)) + jitter;
    const g = $('#wheelRot');
    const btn = $('#wheelGo'); if (btn) btn.disabled = true;
    st.used++;
    const prize = { id: 'w' + Date.now().toString(36), e: items[i].e, n: items[i].n, date: D.dateKey(new Date()) };
    st.won.unshift(prize);
    save();
    if (g) {
      g.style.transformOrigin = '150px 150px';
      g.style.transition = 'transform 4.2s cubic-bezier(.12,.8,.12,1)';
      requestAnimationFrame(() => { g.style.transform = 'rotate(' + deg + 'deg)'; });
    }
    setTimeout(() => {
      spinning = false;
      const res = $('#wheelRes');
      const left = spinsLeft();
      if (res) res.innerHTML = '🎉 Hai vinto: <b>' + prize.e + ' ' + esc(prize.n) + '</b>!<br><small>Lo trovi in Premi → Vinti alla ruota' + (left ? ' · ' + (left === 1 ? 'ti resta 1 giro' : 'ti restano ' + left + ' giri') : '') + '</small>';
      if (btn) { btn.disabled = !left; btn.textContent = left ? '🎡 Gira ancora' : '🎡 Gira la ruota'; if (left) { const g2 = $('#wheelRot'); if (g2) { g2.style.transition = 'none'; g2.style.transform = 'rotate(' + (deg % 360) + 'deg)'; } } }
      A().celebrate('🎡 Ruota dei premi: ' + prize.e + ' ' + prize.n + '!', true);
    }, 4400);
  }
  function redeem(id) {
    const p = st.won.find((x) => x.id === id); if (!p || p.done) return;
    p.done = D.dateKey(new Date()); save();
    A().toast('Goditelo: ' + p.e + ' ' + p.n + '! 🏆', 'var(--accent)', 3000);
    A().refreshProgress();
  }

  /* ---------------- Box in Progressi ---------------- */
  function boxHtml() {
    const left = spinsLeft();
    const pct = ((SPIN_EVERY - toNext()) / SPIN_EVERY) * 100;
    const open = st.won.filter((x) => !x.done);
    const mon = monthly();
    const monthName = new Intl.DateTimeFormat('it-IT', { month: 'long' }).format(new Date());
    return '<button class="card wheel-card' + (left ? ' ready' : '') + '" data-prize-wheel><span class="wheel-mini">🎡</span><div><strong>Ruota dei premi</strong><small>' + (left ? 'Hai ' + left + (left === 1 ? ' giro' : ' giri') + ' da fare! Tocca per girare' : 'Prossimo giro tra ' + fmt(toNext()) + ' punti') + '</small>' +
      '<span class="r-bar"><i style="width:' + (left ? 100 : pct).toFixed(0) + '%"></i></span></div>' + (left ? '<b class="wheel-count">' + left + '</b>' : '') + '</button>' +
      (open.length ? '<div class="card won-list"><h4>🎁 Vinti alla ruota</h4><ul>' + open.slice(0, 8).map((x) => '<li><span>' + x.e + ' ' + esc(x.n) + '</span><button class="btn btn-small btn-accent" data-prize-redeem="' + x.id + '">Riscatta</button></li>').join('') + '</ul></div>' : '') +
      (mon.length ? '<div class="card month-picks"><h4>✨ Premi di ' + monthName + '</h4><p class="muted small">3 idee nuove ogni mese: aggiungi quelle che ti piacciono</p><div class="mp-row">' + mon.map((x) => '<button class="mp" data-prize-add="' + esc(x.n) + '"><span>' + x.e + '</span><strong>' + esc(x.n) + '</strong><small>' + sizeTxt[x.s] + '</small><em>＋ Aggiungi</em></button>').join('') + '</div></div>' : '') +
      '<button class="btn btn-block" data-prize-catalog>💡 Tutte le idee premi (' + ALL.length + ')</button>';
  }
  function render() { const el = $('#prizeBox'); if (el) el.innerHTML = boxHtml(); }

  function onClick(e) {
    const a = e.target.closest('[data-prize-add]');
    if (a) { const it = ALL.find((x) => x.n === a.dataset.prizeAdd); if (it) { add(it); if ($('#sheetBody .cat-grid')) $('#sheetBody').innerHTML = catalogHtml(); render(); } return true; }
    if (e.target.closest('[data-prize-spin]')) { spin(); return true; }
    if (e.target.closest('[data-prize-wheel]')) { openWheel(); return true; }
    if (e.target.closest('[data-prize-catalog]')) { openCatalog(); return true; }
    const r = e.target.closest('[data-prize-redeem]'); if (r) { redeem(r.dataset.prizeRedeem); return true; }
    return false;
  }

  window.PRIZES = { load, render, onClick, spinsLeft, openWheel, openCatalog, CATALOG, slices, monthly };
})();
