/* Condivisione: crea un'immagine (giornata, settimana o traguardo) e la apre nel menu Condividi del telefono. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const A = () => window.APP;
  const D = window.APP_DATA;
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const URL_APP = 'https://mattiamarcocappelletti-byte.github.io/il-mio-percorso/';
  const C = { bg1: '#2a1342', bg2: '#4a2470', lime: '#c8f53c', ink: '#1d2a00', violet: '#8b5cf6', orange: '#ff8a3d', sky: '#38bdf8', green: '#84cc16', white: '#ffffff', mute: 'rgba(255,255,255,.62)' };

  let st = { kind: 'day', fmt: 'post', kcal: false, prot: true, blob: null, url: null };

  /* ---------------- Dati ---------------- */
  function dayData() {
    const key = A().viewKey();
    const date = D.parseKey(key);
    const s = A().stats(key);
    const day = A().peekDay(key) || {};
    const plan = D.planFor(date);
    const S = window.SCORE;
    const g = S ? S.dayGrade(key) : null;
    const pts = S ? S.dayPoints(key).total : 0;
    const L = S ? S.level(S.totalPoints()) : null;
    const T = window.BODY && ((window.BODY.dayTargets && window.BODY.dayTargets(day)) || window.BODY.targets());
    const eaten = window.MEALS ? window.MEALS.eatenTotals(day) : null;
    const acts = day.acts || [];
    const km = s.km;
    const size = Number(A().settings().waterSize) || 250;
    // allenamenti con le schede: serie fatte, kg sollevati, minuti
    const gym = acts.filter((a) => a.sess || (a.type === 'palestra' && (a.sets || []).length)).map((a) => {
      const sets = (a.sets || []).reduce((t, x) => t + (x.s || 1), 0);
      const kg = (a.sets || []).reduce((t, x) => t + (x.s || 1) * (x.r || 0) * (x.kg || 0), 0);
      return { name: a.name || 'Allenamento', sets, kg, min: a.min || 0, ids: a.id };
    });
    return { gym, key, date, s, day, plan, g, pts, L, T, eaten, acts, km, waterL: (s.water * size) / 1000, waterGoalL: (s.waterGoal * size) / 1000, streak: A().streak().current };
  }
  function weekData() {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const start = new Date(t); start.setDate(start.getDate() - 6);
    const days = [];
    let valid = 0, workouts = 0, km = 0, kg = 0, mins = 0, steps = 0, gsum = 0, gn = 0, pts = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const key = D.dateKey(d);
      const future = d > t;
      const s = A().stats(key);
      const day = A().peekDay(key) || {};
      days.push({ d, pct: future ? null : s.pct, valid: s.valid, perfect: s.pct >= 100, today: +d === +t });
      if (future) continue;
      if (s.valid) valid++;
      if (window.SCORE) pts += window.SCORE.dayPoints(key).total;
      if (s.workoutDone && s.type !== 'riposo') workouts++;
      km += s.km; steps += day.steps || 0;
      (day.acts || []).forEach((a) => { mins += a.min || 0; (a.sets || []).forEach((x) => { kg += (x.s || 1) * (x.r || 0) * (x.kg || 0); }); });
      const g = window.SCORE && window.SCORE.dayGrade(key); if (g) { gsum += g.v; gn++; }
    }
    const S = window.SCORE;
    return { start, days, valid, workouts, km, kg, mins, steps, grade: gn ? D.gradeFromScore(gsum / gn) : null, pts, L: S ? S.level(S.totalPoints()) : null, streak: A().streak().current };
  }
  // Traguardo più bello disponibile: record recente, serie, livello, premio
  function bestMilestone() {
    const nb = window.ABS && window.ABS.latestBadge();
    if (nb && (Date.now() - D.parseKey(nb.date).getTime()) < 4 * 864e5) return { emoji: nb.icon, title: 'Nuovo emblema!', big: nb.name, sub: nb.desc || 'Addominali d\'acciaio 🛡️' };
    const days = (A().allDays() || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    for (const d of days) {
      for (const a of (d.acts || [])) {
        if (a.prs && a.sets) {
          const top = a.sets.slice().sort((x, y) => (y.kg || 0) - (x.kg || 0))[0];
          return { emoji: '🏆', title: 'Nuovo record!', big: top.n, sub: fmt(top.kg, top.kg % 1 ? 1 : 0) + ' kg × ' + top.r, date: D.parseKey(d.date) };
        }
      }
    }
    const sk = A().streak();
    if (sk.current >= 3) return { emoji: '🔥', title: 'Serie in corso', big: sk.current + ' giorni', sub: 'di fila con la giornata valida' + (sk.current >= sk.best ? ' · record personale!' : '') };
    const S = window.SCORE;
    if (S) { const L = S.level(S.totalPoints()); return { emoji: L.icon, title: 'Livello ' + L.n, big: L.name, sub: fmt(L.points) + ' punti' }; }
    return { emoji: '🚀', title: 'Si parte!', big: 'Il mio percorso', sub: 'un giorno alla volta' };
  }

  /* ---------------- Disegno ---------------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function font(w, size, fam) { return w + ' ' + size + 'px ' + (fam === 'i' ? 'Inter' : 'Archivo') + ', -apple-system, system-ui, sans-serif'; }
  function text(c, t, x, y, f, col, align) { c.font = f; c.fillStyle = col; c.textAlign = align || 'left'; c.fillText(t, x, y); }
  function fit(c, t, f, maxW) { c.font = f; if (c.measureText(t).width <= maxW) return t; let s = t; while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }

  function background(c, W, H) {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, C.bg1); g.addColorStop(1, C.bg2);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // bagliori decorativi
    const glow = (x, y, r, col) => { const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2); };
    glow(W * 0.9, H * 0.08, W * 0.55, 'rgba(200,245,60,.16)');
    glow(W * 0.05, H * 0.95, W * 0.6, 'rgba(139,92,246,.35)');
  }
  function header(c, W, top, sub) {
    // logo: anello con freccia
    c.lineWidth = 9; c.strokeStyle = C.lime; c.lineCap = 'round';
    c.beginPath(); c.arc(98, top + 38, 30, -Math.PI * 0.5, Math.PI * 1.25); c.stroke();
    text(c, 'Il mio percorso', 148, top + 34, font(900, 40), C.white);
    text(c, sub, 148, top + 74, font(600, 26, 'i'), C.lime);
  }
  function footer(c, W, H) {
    text(c, 'Allenati con me 👉 ' + URL_APP.replace('https://', '').replace(/\/$/, ''), W / 2, H - 56, font(600, 22, 'i'), C.mute, 'center');
  }
  function ring(c, x, y, r, pct, lw) {
    c.lineWidth = lw; c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    if (pct > 0) {
      c.strokeStyle = C.lime; c.shadowColor = 'rgba(200,245,60,.6)'; c.shadowBlur = pct >= 100 ? 30 : 0;
      c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(100, pct)) / 100); c.stroke();
      c.shadowBlur = 0;
    }
  }
  function tile(c, x, y, w, h, emoji, val, label, col) {
    rr(c, x, y, w, h, 28); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
    text(c, emoji, x + 28, y + 62, font(400, 40), C.white);
    text(c, fit(c, val, font(900, 44), w - 110), x + 88, y + 62, font(900, 44), col || C.white);
    text(c, fit(c, label, font(600, 22, 'i'), w - 56), x + 28, y + h - 28, font(600, 22, 'i'), C.mute);
  }

  function drawDay(c, W, H, story) {
    const d = dayData();
    const dateTxt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).format(d.date);
    background(c, W, H);
    let y = story ? 150 : 64;
    header(c, W, y, dateTxt.charAt(0).toUpperCase() + dateTxt.slice(1));
    y += story ? 200 : 150;
    // anello + voto
    const R = story ? 200 : 170;
    const cx = W / 2 - (story ? 0 : 150), cy = y + R;
    ring(c, cx, cy, R, d.s.pct, story ? 34 : 30);
    text(c, d.s.pct + '%', cx, cy + 30, font(900, story ? 110 : 96), C.white, 'center');
    text(c, d.s.pct >= 100 ? 'giornata perfetta ✨' : d.s.valid ? 'giornata valida ✅' : 'della giornata', cx, cy + 80, font(600, 26, 'i'), C.mute, 'center');
    if (d.g) {
      const gx = story ? W / 2 : W - 230, gy = story ? cy + R + 50 : cy - 120;
      rr(c, gx - 120, gy, 240, 210, 36); c.fillStyle = d.g.v >= 9 ? C.lime : 'rgba(255,255,255,.1)'; c.fill();
      const ink = d.g.v >= 9 ? C.ink : C.white;
      text(c, 'VOTO', gx, gy + 48, font(800, 24, 'i'), ink, 'center');
      text(c, d.g.txt, gx, gy + 140, font(900, 96), d.g.v >= 9 ? C.ink : C.lime, 'center');
      text(c, d.g.short, gx, gy + 186, font(700, 24, 'i'), ink, 'center');
    }
    y = story ? cy + R + 300 : cy + R + 70;
    // tessere
    const tiles = [];
    tiles.push(['⭐', '+' + fmt(d.pts), 'punti oggi' + (d.L ? ' · ' + d.L.icon + ' liv. ' + d.L.n : ''), C.lime]);
    tiles.push(['🔥', String(d.streak), d.streak === 1 ? 'giorno di serie' : 'giorni di serie', C.orange]);
    const repl = d.day.workoutReplaced && d.acts.find((a) => a.id === d.day.workoutReplaced);
    tiles.push(['💪', d.plan.type === 'riposo' ? 'Riposo' : d.s.workoutDone ? 'Fatto!' : d.s.exDone + '/' + d.s.exTotal, d.plan.type === 'riposo' ? 'giorno di recupero' : 'allenamento · ' + (repl ? (repl.name || 'attività') : d.plan.title), C.violet]);
    d.gym.slice(0, 2).forEach((w) => tiles.push(['🏋️', w.name, w.sets + ' serie' + (w.kg ? ' · ' + fmt(w.kg) + ' kg' : '') + (w.min ? ' · ' + fmt(w.min) + '\'' : ''), C.violet]));
    if (st.prot && d.eaten && d.T && d.eaten.p) tiles.push(['🥩', fmt(d.eaten.p) + ' g', 'proteine · obiettivo ' + fmt(d.T.p) + ' g', C.violet]);
    tiles.push(['💧', fmt(d.waterL, 1) + ' L', 'acqua · obiettivo ' + fmt(d.waterGoalL, 1) + ' L', C.sky]);
    const gymIds = d.acts.filter((a) => a.sess || (a.type === 'palestra' && (a.sets || []).length));
    const extra = d.acts.filter((a) => a.id !== d.day.workoutReplaced && !gymIds.includes(a));
    if (d.km) tiles.push(['🏃', fmt(d.km, 1) + ' km', 'di corsa', C.sky]);
    else if (extra.length) tiles.push(['🏃', fmt(extra.reduce((t, a) => t + a.min, 0)) + '\'', 'di attività extra', C.sky]);
    if (d.day.steps) tiles.push(['🚶', fmt(d.day.steps), 'passi', C.green]);
    if (d.day.abs && d.day.abs.ok && window.ABS) { const p = window.ABS.progress(); tiles.push(['🛡️', 'Fatto!', 'addominali · mancano ' + Math.max(0, Math.ceil(365 - p)) + ' giorni', C.lime]); }
    if (st.kcal && d.eaten && d.T) tiles.push(['🍽️', fmt(d.eaten.kcal), 'kcal su ' + fmt(d.T.kcal), C.orange]);
    // post: fino a 8 tessere (più basse se sono tante); storia: fino a 10
    const max = story ? 10 : 8, many = tiles.length > (story ? 8 : 6);
    const cols = 2, gap = many ? 18 : 24, tw = (W - 120 - gap) / cols, th = many ? (story ? 130 : 118) : 150;
    tiles.slice(0, max).forEach((t, i) => tile(c, 60 + (i % cols) * (tw + gap), y + Math.floor(i / cols) * (th + gap), tw, th, t[0], t[1], t[2], t[3]));
    footer(c, W, H);
  }

  function drawWeek(c, W, H, story) {
    const w = weekData();
    const df = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
    const end = new Date(w.start); end.setDate(end.getDate() + 6);
    background(c, W, H);
    let y = story ? 150 : 64;
    header(c, W, y, 'La mia settimana · ' + df.format(w.start) + ' – ' + df.format(end));
    const letters = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
    y += story ? 220 : 160;
    // titolo grande
    text(c, w.valid + '/7', 60, y + 100, font(900, 140), C.lime);
    text(c, 'giornate valide', 60, y + 150, font(700, 30, 'i'), C.white);
    if (w.grade) {
      rr(c, W - 300, y, 240, 180, 36); c.fillStyle = 'rgba(255,255,255,.1)'; c.fill();
      text(c, 'VOTO MEDIO', W - 180, y + 44, font(800, 22, 'i'), C.mute, 'center');
      text(c, w.grade.txt, W - 180, y + 140, font(900, 90), C.lime, 'center');
    }
    y += story ? 260 : 220;
    // barre dei 7 giorni
    const bw = (W - 120 - 6 * 22) / 7, bh = story ? 300 : 230;
    w.days.forEach((d, i) => {
      const x = 60 + i * (bw + 22);
      rr(c, x, y, bw, bh, 20); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
      if (d.pct) {
        const h = Math.max(24, (bh * Math.min(100, d.pct)) / 100);
        rr(c, x, y + bh - h, bw, h, 20);
        c.fillStyle = d.perfect ? C.lime : d.valid ? 'rgba(200,245,60,.75)' : 'rgba(139,92,246,.8)'; c.fill();
        if (d.perfect) text(c, '✨', x + bw / 2, y + bh - h - 14, font(400, 30), C.white, 'center');
      }
      text(c, letters[d.d.getDay()], x + bw / 2, y + bh + 44, font(800, 28, 'i'), d.today ? C.lime : C.mute, 'center');
    });
    y += bh + (story ? 110 : 90);
    const tiles = [
      ['💪', String(w.workouts), 'allenamenti', C.violet],
      ['⭐', fmt(w.pts), 'punti' + (w.L ? ' · ' + w.L.icon + ' liv. ' + w.L.n : ''), C.lime],
    ];
    if (w.km) tiles.push(['🏃', fmt(w.km, 1) + ' km', 'di corsa', C.sky]);
    if (w.kg) tiles.push(['🏋️', fmt(w.kg) + ' kg', 'sollevati', C.violet]);
    if (w.mins) tiles.push(['⏱️', fmt(w.mins) + '\'', 'di attività extra', C.orange]);
    if (w.steps) tiles.push(['🚶', fmt(w.steps), 'passi', C.green]);
    tiles.push(['🔥', String(w.streak), 'giorni di serie', C.orange]);
    const cols = 2, gap = 24, tw = (W - 120 - gap) / cols, th = 140;
    tiles.slice(0, story ? 8 : 4).forEach((t, i) => tile(c, 60 + (i % cols) * (tw + gap), y + Math.floor(i / cols) * (th + gap), tw, th, t[0], t[1], t[2], t[3]));
    footer(c, W, H);
  }

  function drawMilestone(c, W, H, story) {
    const m = bestMilestone();
    background(c, W, H);
    header(c, W, story ? 150 : 64, 'Traguardo raggiunto');
    const cy = H / 2 - (story ? 60 : 30);
    // raggi
    c.save(); c.translate(W / 2, cy - 120);
    for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.fillStyle = i % 2 ? 'rgba(200,245,60,.08)' : 'rgba(255,255,255,.04)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -W); c.lineTo(60, -W); c.closePath(); c.fill(); }
    c.restore();
    text(c, m.emoji, W / 2, cy - 60, font(400, story ? 220 : 180), C.white, 'center');
    text(c, m.title.toUpperCase(), W / 2, cy + 60, font(800, 34, 'i'), C.lime, 'center');
    text(c, fit(c, m.big, font(900, 92), W - 120), W / 2, cy + 160, font(900, 92), C.white, 'center');
    text(c, m.sub, W / 2, cy + 225, font(600, 38, 'i'), C.mute, 'center');
    footer(c, W, H);
  }

  async function render() {
    try { await Promise.all([document.fonts.load('900 40px Archivo'), document.fonts.load('600 20px Inter'), document.fonts.load('800 20px Inter')]); } catch (e) { /* va bene anche senza */ }
    const story = st.fmt === 'story';
    const W = 1080, H = story ? 1920 : 1350;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.textBaseline = 'alphabetic';
    if (st.kind === 'day') drawDay(c, W, H, story);
    else if (st.kind === 'week') drawWeek(c, W, H, story);
    else drawMilestone(c, W, H, story);
    // JPEG: è il formato che WhatsApp e le altre app accettano sempre (il PNG a volte viene rifiutato)
    const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.92));
    if (st.url) URL.revokeObjectURL(st.url);
    st.blob = blob; st.url = URL.createObjectURL(blob);
    const img = $('#shareImg'); if (img) { img.src = st.url; img.classList.toggle('story', story); }
    const b = $('#shareGo'); if (b) b.disabled = false;
  }

  /* ---------------- Foglio ---------------- */
  function open(kind) {
    st = Object.assign(st, { kind: kind || st.kind || 'day', blob: null });
    const seg = (id, opts, val) => '<div class="seg' + (opts.length === 2 ? ' seg-2' : '') + '" id="' + id + '">' + opts.map((o) => '<button type="button" data-sh="' + id + '" data-v="' + o[0] + '" aria-checked="' + (o[0] === val) + '">' + o[1] + '</button>').join('') + '</div>';
    A().openSheet('<div class="sheet-head"><div><h3>📤 Condividi</h3><p class="muted">Crea un\'immagine e mandala su WhatsApp, Instagram…</p></div><button class="icon-btn" data-close aria-label="Chiudi">×</button></div>' +
      '<div class="share-sheet">' +
      seg('shKind', [['day', 'Giornata'], ['week', 'Settimana'], ['goal', 'Traguardo']], st.kind) +
      seg('shFmt', [['post', '📱 Post 4:5'], ['story', '🎬 Storia 9:16']], st.fmt) +
      '<label class="row-switch"><span>Mostra le proteine<small class="sw-hint">grammi mangiati oggi e obiettivo</small></span><input type="checkbox" id="shProt" class="switch"' + (st.prot ? ' checked' : '') + '></label>' +
      '<label class="row-switch"><span>Mostra le calorie<small class="sw-hint">di solito si tengono private</small></span><input type="checkbox" id="shKcal" class="switch"' + (st.kcal ? ' checked' : '') + '></label>' +
      '<div class="share-prev"><img id="shareImg" alt="Anteprima dell\'immagine da condividere"></div>' +
      '<button class="btn btn-accent btn-block" id="shareGo" data-sh="go" disabled>📤 Condividi</button>' +
      '<p class="hint small">Esce solo questa immagine: i tuoi dati restano sul telefono.</p></div>');
    render();
  }

  async function go() {
    if (!st.blob) return;
    const name = 'il-mio-percorso-' + (st.kind === 'week' ? 'settimana' : st.kind === 'goal' ? 'traguardo' : 'giornata') + '.jpg';
    const file = new File([st.blob], name, { type: 'image/jpeg', lastModified: Date.now() });
    const textMsg = st.kind === 'week' ? 'La mia settimana su Il mio percorso 💪' : st.kind === 'goal' ? 'Nuovo traguardo! 🏆' : 'La mia giornata su Il mio percorso 🔥';
    const caption = textMsg + '\n' + URL_APP;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      // Solo l'immagine: WhatsApp rifiuta la condivisione se insieme al file arrivano anche testo/link
      // (apre la pagina d'aiuto "impossibile condividere"). Il testo va negli appunti, da incollare.
      let copied = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(caption).catch(() => {}); copied = true; } } catch (e) { /* niente appunti */ }
      try {
        await navigator.share({ files: [file] });
        A().toast(copied ? 'Condiviso! Il testo col link è negli appunti: incollalo 📋' : 'Condiviso! Grazie per il passaparola 🙌', 'var(--accent)');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    // senza menu Condividi (es. computer): scarica l'immagine
    const a = document.createElement('a'); a.href = st.url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    A().toast('Immagine salvata 📥', 'var(--accent)');
  }

  function onClick(e) {
    const b = e.target.closest('[data-sh]'); if (!b) return false;
    const k = b.dataset.sh;
    if (k === 'go') { go(); return true; }
    if (k === 'shKind') st.kind = b.dataset.v;
    if (k === 'shFmt') st.fmt = b.dataset.v;
    document.querySelectorAll('[data-sh="' + k + '"]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    const g = $('#shareGo'); if (g) g.disabled = true;
    render();
    return true;
  }
  function onInput(e) {
    if (e.target.id === 'shProt') { if (e.type === 'change') { st.prot = e.target.checked; render(); } return true; }
    if (e.target.id === 'shKcal') { if (e.type === 'change') { st.kcal = e.target.checked; render(); } return true; }
    return false;
  }

  window.SHARE = { open, onClick, onInput };
})();
