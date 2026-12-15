/* Esempi animati degli esercizi: un omino disegnato in SVG nello stile dell'app.
   Ogni movimento è una sequenza di pose (angoli delle articolazioni) interpolate. */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // lunghezze dei segmenti (unità del disegno)
  const L = { T: 30, H: 11, R: 7.5, UA: 15, FA: 14, TH: 19, SH: 19, F: 6 };
  const W = 200, FLOOR = 120;
  const rad = (a) => (a * Math.PI) / 180;
  const add = (o, a, l) => [o[0] + Math.cos(rad(a)) * l, o[1] + Math.sin(rad(a)) * l];

  // posa in piedi di base (angoli assoluti in gradi: 0 = destra, 90 = giù, -90 = su)
  const S = { t: -90, h: 0, au: 100, al: 95, bu: 80, bl: 85, lu: 90, ll: 90, mu: 90, ml: 90, lf: 0, mf: 0, lift: 0 };
  const P = (o) => Object.assign({}, S, o);
  const swap = (p) => Object.assign({}, p, { au: p.bu, al: p.bl, bu: p.au, bl: p.al, lu: p.mu, ll: p.ml, mu: p.lu, ml: p.ll, lf: p.mf, mf: p.lf });

  function joints(p) {
    const hip = [0, 0];
    const sh = add(hip, p.t, L.T);
    const head = add(sh, p.t + p.h, L.H);
    const e1 = add(sh, p.au, L.UA), h1 = add(e1, p.al, L.FA);
    const e2 = add(sh, p.bu, L.UA), h2 = add(e2, p.bl, L.FA);
    const k1 = add(hip, p.lu, L.TH), a1 = add(k1, p.ll, L.SH), t1 = add(a1, p.ll - 90 + p.lf, L.F);
    const k2 = add(hip, p.mu, L.TH), a2 = add(k2, p.ml, L.SH), t2 = add(a2, p.ml - 90 + p.mf, L.F);
    return { hip, sh, head, e1, h1, e2, h2, k1, a1, t1, k2, a2, t2 };
  }
  function lowest(j) {
    let m = j.head[1] + L.R;
    ['hip', 'sh', 'e1', 'h1', 'e2', 'h2', 'k1', 'a1', 't1', 'k2', 'a2', 't2'].forEach((k) => { m = Math.max(m, j[k][1] + 3.5); });
    return m;
  }

  /* ---------------- Movimenti ---------------- */
  const stand = P({});
  const armsUp = { au: -82, al: -86, bu: -88, bl: -92 };
  const squatLow = P({ t: -48, lu: 6, ll: 110, mu: 10, ml: 112, au: -4, al: -6, bu: 2, bl: -2 });
  const plankHigh = P({ t: -20, lu: 160, ll: 160, mu: 160, ml: 160, au: 90, al: 90, bu: 88, bl: 88, h: 0 });
  const plankLow = P({ t: -9, lu: 171, ll: 171, mu: 171, ml: 171, au: 150, al: 40, bu: 148, bl: 40 });
  const plankElbow = P({ t: -8, lu: 172, ll: 172, mu: 172, ml: 172, au: 90, al: 0, bu: 88, bl: 0 });
  const back = (o) => P(Object.assign({ t: 0, h: 0, lu: 182, ll: 182, mu: 182, ml: 182, au: 178, al: 180, bu: 176, bl: 180, lf: 180, mf: 180 }, o));
  const prone = (o) => P(Object.assign({ t: 0, h: 0, lu: 180, ll: 180, mu: 180, ml: 180, au: 0, al: 0, bu: 2, bl: 2 }, o));
  const quad = P({ t: -19, au: 90, al: 90, bu: 90, bl: 90, lu: 90, ll: 180, mu: 90, ml: 180 });
  const hinge = (o) => P(Object.assign({ t: -28, lu: 80, ll: 96, mu: 82, ml: 96, au: 90, al: 90, bu: 92, bl: 92 }, o));
  const run1 = P({ t: -78, lu: 45, ll: 115, mu: 125, ml: 175, au: 130, al: 55, bu: 55, bl: -35, lift: 5 });
  const run2 = P({ t: -80, lu: 92, ll: 100, mu: 80, ml: 150, au: 100, al: 60, bu: 80, bl: 30, lift: 0 });
  const walk1 = P({ lu: 70, ll: 82, mu: 112, ml: 118, au: 112, al: 102, bu: 68, bl: 72 });
  const walk2 = P({ lu: 92, ll: 92, mu: 88, ml: 105, au: 92, al: 92, bu: 88, bl: 88 });
  const knee1 = P({ lu: -2, ll: 92, au: 140, al: 70, bu: 40, bl: -40 });

  // def: { f: frames, loop: ciclo continuo, anchor: punto fermo in orizzontale, yfix: [punto, y], hl: segmenti evidenziati, mus: muscoli, prop }
  const M = {
    squat: { f: [stand, squatLow], hl: ['thigh'], mus: 'Gambe e glutei' },
    jumpsquat: { f: [squatLow, P(Object.assign({ lift: 16 }, armsUp))], hl: ['thigh', 'shin'], mus: 'Gambe, glutei e fiato', dur: 650 },
    lunge: { f: [P({ lu: 68, ll: 82, mu: 116, ml: 124 }), P({ lu: 8, ll: 94, mu: 116, ml: 170, mf: 30 })], hl: ['thigh'], mus: 'Cosce e glutei' },
    pushup: { f: [plankHigh, plankLow], anchor: 'h1', hl: ['ua', 'torso'], mus: 'Petto, spalle e tricipiti' },
    kneepush: { f: [P({ t: -25, lu: 121, ll: 186, mu: 121, ml: 186, au: 90, al: 90, bu: 88, bl: 88 }), P({ t: -10, lu: 143, ll: 190, mu: 143, ml: 190, au: 150, al: 40, bu: 148, bl: 40 })], anchor: 'h1', hl: ['ua', 'torso'], mus: 'Petto e tricipiti' },
    wallpush: { f: [P({ t: -68, lu: 102, ll: 102, mu: 100, ml: 100, au: -2, al: -2, bu: 0, bl: 0 }), P({ t: -76, lu: 98, ll: 98, mu: 96, ml: 96, au: 150, al: -25, bu: 150, bl: -25 })], anchor: 'h1', prop: 'wallR', hl: ['ua'], mus: 'Petto e braccia (versione facile)' },
    pike: { f: [P({ t: 52, h: 0, lu: 128, ll: 128, mu: 128, ml: 128, au: 72, al: 72, bu: 70, bl: 70 }), P({ t: 66, h: 0, lu: 118, ll: 118, mu: 118, ml: 118, au: 25, al: 125, bu: 23, bl: 125 })], anchor: 'h1', hl: ['ua'], mus: 'Spalle e tricipiti' },
    dip: { f: [P({ t: -80, lu: 10, ll: 80, mu: 12, ml: 82, au: 100, al: 100, bu: 98, bl: 98 }), P({ t: -82, lu: -20, ll: 64, mu: -18, ml: 66, au: 160, al: 60, bu: 158, bl: 60 })], anchor: 'h1', yfix: ['h1', 92], prop: 'chair', hl: ['ua'], mus: 'Tricipiti e spalle' },
    plank: { f: [plankElbow, P(Object.assign({}, plankElbow, { t: -9.5, lu: 170.5, ll: 170.5, mu: 170.5, ml: 170.5 }))], anchor: 'e1', hl: ['torso'], mus: 'Addominali e core', dur: 1400 },
    plankHigh: { f: [plankHigh, P(Object.assign({}, plankHigh, { bu: -60, bl: -95 }))], anchor: 'h1', hl: ['torso'], mus: 'Core, spalle e stabilità', dur: 1100 },
    sideplank: { f: [P({ t: -19, lu: 166, ll: 166, mu: 166, ml: 166, au: -88, al: -88, bu: 90, bl: 2 }), P({ t: -27, lu: 153, ll: 153, mu: 153, ml: 153, au: -92, al: -92, bu: 90, bl: 2 })], anchor: 'e2', armsBold: true, hl: ['torso', 'ua', 'fa'], mus: 'Obliqui e fianchi: tieni il corpo dritto, bacino alto', dur: 1300 },
    sideplankRot: { f: [P({ t: -24, lu: 156, ll: 156, mu: 156, ml: 156, au: -90, al: -90, bu: 90, bl: 2 }), P({ t: -20, lu: 160, ll: 160, mu: 160, ml: 160, au: 120, al: 160, bu: 90, bl: 2 })], anchor: 'e2', armsBold: true, hl: ['torso'], mus: 'Obliqui e core' },
    mountain: { f: [P(Object.assign({}, plankHigh, { lu: 40, ll: 125 })), P(Object.assign({}, plankHigh, { mu: 40, ml: 125 }))], loop: true, anchor: 'h1', hl: ['torso', 'thigh'], mus: 'Core e fiato', dur: 380, hold: 60 },
    deadbug: { f: [back({ lu: -88, ll: 180, mu: -88, ml: 180, au: -90, al: -90, bu: -90, bl: -90, lf: 0, mf: 0 }), back({ lu: -88, ll: 180, mu: 186, ml: 184, au: -12, al: -8, bu: -90, bl: -90, lf: 0, mf: 180 })], loopSwap: true, hl: ['torso'], mus: 'Addominali profondi' },
    hollow: { f: [back({ t: -14, h: -6, lu: 196, ll: 196, mu: 196, ml: 196, au: -18, al: -14, bu: -20, bl: -16 }), back({ t: -22, h: -6, lu: 204, ll: 204, mu: 204, ml: 204, au: -26, al: -22, bu: -28, bl: -24 })], hl: ['torso'], mus: 'Addominali', dur: 1100 },
    vup: { f: [back({ t: -6, lu: 190, ll: 190, mu: 190, ml: 190, au: -8, al: -6, bu: -10, bl: -8 }), back({ t: -58, h: 10, lu: 232, ll: 232, mu: 232, ml: 232, au: -122, al: -125, bu: -124, bl: -127 })], hl: ['torso', 'thigh'], mus: 'Addominali' },
    crunch: { f: [back({ lu: 225, ll: 108, mu: 223, ml: 108, lf: 0, mf: 0, au: -50, al: 205, bu: -52, bl: 205 }), back({ t: -34, h: -8, lu: 225, ll: 108, mu: 223, ml: 108, lf: 0, mf: 0, au: -84, al: 175, bu: -86, bl: 175 })], hl: ['torso'], mus: 'Addominali' },
    bicycle: { f: [back({ t: -30, lu: -78, ll: 182, mu: 194, ml: 192, au: -84, al: 175, bu: -86, bl: 175 }), back({ t: -30, mu: -78, ml: 182, lu: 194, ll: 192, au: -84, al: 175, bu: -86, bl: 175 })], loop: true, hl: ['torso'], mus: 'Addominali e obliqui', dur: 600 },
    legraise: { f: [back({ lu: 186, ll: 186, mu: 186, ml: 186 }), back({ lu: 268, ll: 268, mu: 266, ml: 266 })], hl: ['torso', 'thigh'], mus: 'Addominali bassi' },
    revcrunch: { f: [back({ lu: -100, ll: 175, mu: -100, ml: 175, lf: 0, mf: 0 }), back({ lu: -62, ll: 200, mu: -62, ml: 200, lf: 0, mf: 0 })], hl: ['torso'], mus: 'Addominali bassi' },
    russian: { f: [P({ t: -118, lu: -32, ll: 16, mu: -30, ml: 18, au: 40, al: 20, bu: 40, bl: 20 }), P({ t: -118, lu: -32, ll: 16, mu: -30, ml: 18, au: -20, al: -40, bu: -20, bl: -40 })], anchor: 'hip', hl: ['torso'], mus: 'Obliqui e addominali', dur: 600 },
    bridge: { f: [back({ lu: 225, ll: 105, mu: 223, ml: 105, lf: 0, mf: 0 }), back({ t: 18, h: -18, lu: 198, ll: 95, mu: 196, ml: 95, lf: 0, mf: 0, au: 180, al: 180, bu: 178, bl: 180 })], anchor: 'a1', hl: ['thigh'], mus: 'Glutei e femorali' },
    superman: { f: [prone({}), prone({ t: -12, h: -6, lu: 168, ll: 168, mu: 168, ml: 168, au: -16, al: -16, bu: -14, bl: -14 })], anchor: 'hip', hl: ['torso'], mus: 'Schiena e glutei' },
    cobra: { f: [prone({ au: 140, al: 40, bu: 140, bl: 40 }), prone({ t: -28, h: -14, au: 98, al: 92, bu: 98, bl: 92 })], anchor: 'hip', hl: ['torso'], mus: 'Allungamento addome e schiena', dur: 1400 },
    row: { f: [hinge({}), hinge({ au: 168, al: 88, bu: 92, bl: 92 })], prop: 'db', hl: ['ua', 'torso'], mus: 'Dorsali e bicipiti' },
    curl: { f: [P({ au: 92, al: 92, bu: 88, bl: 88 }), P({ au: 96, al: -72, bu: 88, bl: 88 })], prop: 'db', hl: ['ua'], mus: 'Bicipiti' },
    press: { f: [P({ au: 165, al: -88, bu: 163, bl: -88 }), P({ au: -94, al: -92, bu: -92, bl: -90 })], prop: 'db', hl: ['ua'], mus: 'Spalle e tricipiti' },
    raise: { f: [P({ au: 92, al: 92, bu: 88, bl: 88 }), P({ au: 2, al: 0, bu: 4, bl: 2 })], prop: 'db', hl: ['ua'], mus: 'Spalle' },
    pushdown: { f: [P({ t: -84, au: 98, al: -22, bu: 96, bl: -22 }), P({ t: -84, au: 98, al: 88, bu: 96, bl: 88 })], hl: ['ua'], mus: 'Tricipiti', prop: 'cable' },
    bench: { f: [P({ t: 0, h: 0, lu: 180, ll: 90, mu: 178, ml: 92, au: -90, al: -90, bu: -88, bl: -90 }), P({ t: 0, h: 0, lu: 180, ll: 90, mu: 178, ml: 92, au: 158, al: -72, bu: 156, bl: -72 })], prop: 'bench', anchor: 'hip', hl: ['ua', 'torso'], mus: 'Petto, spalle e tricipiti: bilanciere al petto, poi spingi su', dur: 1000 },
    incline: { f: [P({ t: -32, h: 0, lu: 180, ll: 90, mu: 178, ml: 92, au: -100, al: -100, bu: -98, bl: -100 }), P({ t: -32, h: 0, lu: 180, ll: 90, mu: 178, ml: 92, au: 140, al: -85, bu: 138, bl: -85 })], prop: 'bench', anchor: 'hip', hl: ['ua', 'torso'], mus: 'Petto alto e spalle: schienale inclinato, spingi in alto', dur: 1000 },
    pullup: { f: [P({ au: -88, al: -90, bu: -90, bl: -92, lu: 100, ll: 135, mu: 98, ml: 135 }), P({ au: 112, al: -78, bu: 110, bl: -80, lu: 100, ll: 135, mu: 98, ml: 135 })], anchor: 'h1', yfix: ['h1', 14], prop: 'bar', hl: ['ua', 'torso'], mus: 'Dorsali e bicipiti' },
    invrow: { f: [P({ t: -8, h: 0, au: -90, al: -90, bu: -88, bl: -88, lu: 172, ll: 172, mu: 172, ml: 172, lf: 180, mf: 180 }), P({ t: -34, h: 0, au: 120, al: -70, bu: 118, bl: -70, lu: 146, ll: 146, mu: 146, ml: 146, lf: 180, mf: 180 })], anchor: 'h1', yfix: ['h1', 72], prop: 'table', hl: ['ua', 'torso'], mus: 'Dorsali e bicipiti' },
    deadlift: { f: [P({ au: 90, al: 90, bu: 90, bl: 90 }), hinge({ t: -8, lu: 80, ll: 96, mu: 82, ml: 96 })], prop: 'db', hl: ['thigh'], mus: 'Femorali, glutei e schiena' },
    calf: { f: [P({}), P({ lf: 52, mf: 52 })], hl: ['shin'], mus: 'Polpacci', dur: 700 },
    wallsit: { f: [P({ lu: 0, ll: 90, mu: 2, ml: 90, au: 60, al: 0, bu: 60, bl: 0 }), P({ t: -89, lu: 0, ll: 90, mu: 2, ml: 90, au: 60, al: 0, bu: 60, bl: 0 })], prop: 'wallL', hl: ['thigh'], mus: 'Quadricipiti', dur: 1400 },
    burpee: { f: [P(Object.assign({ lift: 12 }, armsUp)), squatLow, P(Object.assign({}, squatLow, { t: 10, au: 80, al: 90, bu: 82, bl: 90 })), plankHigh, P(Object.assign({}, squatLow, { t: 10, au: 80, al: 90, bu: 82, bl: 90 })), squatLow], loop: true, anchor: 'a1', hl: ['thigh', 'torso'], mus: 'Tutto il corpo e fiato', dur: 420, hold: 80 },
    jack: { f: [P({ au: 95, al: 95, bu: 85, bl: 85 }), P(Object.assign({ lift: 6, lu: 76, ll: 82, mu: 104, ml: 98 }, armsUp))], hl: ['ua', 'thigh'], mus: 'Riscaldamento e fiato', dur: 380, hold: 40 },
    run: { f: [run1, run2, swap(run1), swap(run2)], loop: true, anchor: 'hip', hl: ['thigh'], mus: 'Gambe e cuore', dur: 230, hold: 0, ground: true },
    walk: { f: [walk1, walk2, swap(walk1), swap(walk2)], loop: true, anchor: 'hip', hl: ['thigh'], mus: 'Gambe e cuore', dur: 380, hold: 0, ground: true },
    knees: { f: [knee1, swap(knee1)], loop: true, anchor: 'hip', hl: ['thigh'], mus: 'Fiato e gambe', dur: 360, hold: 40 },
    punch: { f: [P({ lu: 80, mu: 102, au: -4, al: -4, bu: 125, bl: -60 }), P({ lu: 80, mu: 102, au: 125, al: -60, bu: -4, bl: -4 })], loop: true, anchor: 'hip', hl: ['ua'], mus: 'Spalle e fiato', dur: 300, hold: 60 },
    legcurl: { f: [prone({}), prone({ ll: 255, ml: 253, lf: 180, mf: 180 })], anchor: 'hip', hl: ['thigh'], mus: 'Femorali' },
    kickback: { f: [quad, P(Object.assign({}, quad, { lu: 182, ll: 272, lf: 180 }))], anchor: 'h1', hl: ['thigh'], mus: 'Glutei' },
    catcow: { f: [P(Object.assign({}, quad, { h: -35 })), P(Object.assign({}, quad, { t: -14, h: 50 }))], anchor: 'h1', hl: ['torso'], mus: 'Mobilità della schiena', dur: 1300 },
    child: { f: [P({ t: 14, h: 0, lu: 22, ll: 182, mu: 22, ml: 182, au: 4, al: 4, bu: 6, bl: 6 }), P({ t: 10, h: 0, lu: 22, ll: 182, mu: 22, ml: 182, au: 0, al: 0, bu: 2, bl: 2 })], anchor: 'hip', hl: ['torso'], mus: 'Rilassa schiena e anche', dur: 1600 },
    rest: { f: [back({}), back({ t: -2 })], anchor: 'hip', hl: ['torso'], mus: 'Respira lento: inspira 4", espira 6"', dur: 1800 },
    legswall: { f: [back({ lu: 270, ll: 270, mu: 268, ml: 268, lf: 0, mf: 0 }), back({ t: -2, lu: 270, ll: 270, mu: 268, ml: 268, lf: 0, mf: 0 })], anchor: 'hip', prop: 'wallLegs', hl: ['thigh'], mus: 'Gambe leggere, rilassamento', dur: 1800 },
    seated: { f: [P({ lu: 14, ll: 168, mu: 18, ml: 165, au: 70, al: 15, bu: 72, bl: 15 }), P({ t: -87, lu: 14, ll: 168, mu: 18, ml: 165, au: 70, al: 15, bu: 72, bl: 15 })], anchor: 'hip', hl: ['torso'], mus: 'Respira e rilassa le anche', dur: 1700 },
    quadstretch: { f: [P({ lu: 108, ll: 250, lf: 180, au: 128, al: 150, bu: -10, bl: -10 }), P({ lu: 112, ll: 248, lf: 180, au: 130, al: 152, bu: -14, bl: -14 })], anchor: 'a2', hl: ['thigh'], mus: 'Quadricipiti', dur: 1500 },
    fold: { f: [P({}), P({ t: 70, h: 0, au: 92, al: 92, bu: 90, bl: 90, lu: 94, ll: 90, mu: 92, ml: 90 })], anchor: 'a1', hl: ['thigh'], mus: 'Femorali e schiena', dur: 1300 },
    dog: { f: [P({ t: 52, h: 0, lu: 128, ll: 128, mu: 128, ml: 128, au: 72, al: 72, bu: 70, bl: 70 }), P({ t: 56, h: 0, lu: 124, ll: 124, mu: 124, ml: 124, au: 68, al: 68, bu: 66, bl: 66 })], anchor: 'h1', hl: ['thigh', 'torso'], mus: 'Femorali, polpacci e spalle', dur: 1500 },
    circles: { f: [P({ au: -88, al: -88, bu: 92, bl: 92 }), P({ au: 0, al: 0, bu: 180, bl: 180 }), P({ au: 92, al: 92, bu: -88, bl: -88 }), P({ au: 180, al: 180, bu: 0, bl: 0 })], loop: true, hl: ['ua'], mus: 'Mobilità di spalle e collo', dur: 500, hold: 0 },
    chest: { f: [P({ au: 92, al: 92, bu: 88, bl: 88 }), P({ t: -94, au: 175, al: 170, bu: 173, bl: 168 })], hl: ['torso'], mus: 'Apre petto e spalle', dur: 1300 },
    hipflex: { f: [P({ lu: 8, ll: 94, mu: 122, ml: 172, mf: 30 }), P({ t: -96, lu: 2, ll: 98, mu: 128, ml: 172, mf: 30, au: -80, al: -85, bu: -78, bl: -82 })], hl: ['thigh'], mus: 'Flessori dell\'anca', dur: 1400 },
  };
  M.plankShoulder = M.plankHigh;

  // nome esercizio -> movimento (il primo che corrisponde)
  const MAP = [
    [/burpee|^♠|minuto 4/i, 'burpee'],
    [/jump squat|squat jump|minuto 1|affondi saltati/i, 'jumpsquat'],
    [/wall sit/i, 'wallsit'],
    [/squat|pressa|^♥/i, 'squat'],
    [/flessori dell'anca/i, 'hipflex'],
    [/affond|^♣/i, 'lunge'],
    [/al muro$|flessioni al muro|su tavolo|polpacci al muro/i, 'wallpush'],
    [/ginocchia\)|sulle ginocchia/i, 'kneepush'],
    [/pike|handstand/i, 'pike'],
    [/cane a testa/i, 'dog'],
    [/flessioni|piegamenti|push-up|negative|^♦|minuto 2|planche|plank alto/i, 'pushup'],
    [/dip/i, 'dip'],
    [/plank laterale con rotazione/i, 'sideplankRot'],
    [/plank laterale/i, 'sideplank'],
    [/tocco spalla|gomiti-mani|gamba alzata|roll-out|ab wheel/i, 'plankHigh'],
    [/plank/i, 'plank'],
    [/mountain|minuto 3/i, 'mountain'],
    [/dead bug/i, 'deadbug'],
    [/hollow/i, 'hollow'],
    [/v-up/i, 'vup'],
    [/bicycle/i, 'bicycle'],
    [/crunch inverso/i, 'revcrunch'],
    [/crunch/i, 'crunch'],
    [/leg raise|dragon flag/i, 'legraise'],
    [/russian|l-sit/i, 'russian'],
    [/ponte|hip thrust/i, 'bridge'],
    [/superman/i, 'superman'],
    [/cobra/i, 'cobra'],
    [/rematore inverso/i, 'invrow'],
    [/rematore|pulley|face pull/i, 'row'],
    [/curl con|curl bicipiti/i, 'curl'],
    [/leg curl|nordic/i, 'legcurl'],
    [/lento avanti|shoulder press/i, 'press'],
    [/alzate/i, 'raise'],
    [/push-down|pushdown/i, 'pushdown'],
    [/panca inclinata/i, 'incline'],
    [/panca/i, 'bench'],
    [/trazioni|lat machine/i, 'pullup'],
    [/stacco|femorali a gamba tesa|piegamento in avanti/i, 'deadlift'],
    [/calf|polpacci/i, 'calf'],
    [/jumping jack|saltelli|step laterali/i, 'jack'],
    [/ginocchia al petto|marcia/i, 'knees'],
    [/pugni/i, 'punch'],
    [/slanci|clamshell/i, 'kickback'],
    [/gatto/i, 'catcow'],
    [/bambino/i, 'child'],
    [/gambe al muro/i, 'legswall'],
    [/savasana|torsione|respirazione lenta|piriforme/i, 'rest'],
    [/farfalla|respirazione/i, 'seated'],
    [/quadricipite/i, 'quadstretch'],
    [/apertura del petto/i, 'chest'],
    [/rotazioni|mobilità/i, 'circles'],
    [/stretching|defaticamento e stretching/i, 'fold'],
    [/^riscaldamento$/i, 'jack'],
    [/partenza molto lenta|corsa|zona 2|ritmo|ripetut|veloce \+|salita|accelera|^primi|^ultimi|più svelti|km in|riscaldamento corsa|^\d+ × \(/i, 'run'],
    [/camminata|defaticamento|riscaldamento|mattina|pausa pranzo|^sera$/i, 'walk'],
  ];
  function find(name) {
    const n = String(name || '');
    for (const [re, k] of MAP) if (re.test(n)) return k;
    return null;
  }

  /* ---------------- Disegno ---------------- */
  function pose(def, i, k) {
    const a = def.f[i], b = def.f[(i + 1) % def.f.length];
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const o = {};
    Object.keys(S).forEach((key) => { o[key] = a[key] + (b[key] - a[key]) * e; });
    return o;
  }
  function place(def, p, base) {
    const j = joints(p);
    let dx, dy;
    if (def.yfix) dy = def.yfix[1] - j[def.yfix[0]][1];
    else dy = FLOOR - lowest(j) - p.lift;
    dx = base.x - j[base.anchor][0];
    const out = {};
    Object.keys(j).forEach((k) => { out[k] = [j[k][0] + dx, j[k][1] + dy]; });
    return out;
  }
  function baseFor(def) {
    const anchor = def.anchor || 'a1';
    // centra la prima posa nel riquadro
    const j = joints(def.f[0]);
    const xs = Object.values(j).map((q) => q[0]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    return { anchor, x: W / 2 + (j[anchor][0] - cx) };
  }
  const seg = (a, b, cls) => '<line class="' + cls + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>';
  function figure(j, def) {
    const hl = def.hl || [];
    const c = (part) => (hl.includes(part) ? ' hl' : '');
    let s = '';
    // ombra
    s += '<ellipse class="exm-shadow" cx="' + j.hip[0].toFixed(1) + '" cy="' + (FLOOR + 2) + '" rx="34" ry="3"/>';
    // arti lontani
    s += seg(j.hip, j.k2, 'far') + seg(j.k2, j.a2, 'far') + seg(j.a2, j.t2, 'far foot');
    const fa = def.armsBold ? 'near' : 'far';
    s += seg(j.sh, j.e2, fa) + seg(j.e2, j.h2, fa);
    // busto e testa
    s += seg(j.hip, j.sh, 'torso' + c('torso'));
    s += '<circle class="head" cx="' + j.head[0].toFixed(1) + '" cy="' + j.head[1].toFixed(1) + '" r="' + L.R + '"/>';
    // bilanciere visto di lato: disco dietro il braccio
    if (def.prop === 'bench') s += '<circle class="exm-plate" cx="' + j.h1[0].toFixed(1) + '" cy="' + j.h1[1].toFixed(1) + '" r="8"/><circle class="exm-hub" cx="' + j.h1[0].toFixed(1) + '" cy="' + j.h1[1].toFixed(1) + '" r="2"/>';
    // arti vicini
    s += seg(j.hip, j.k1, 'near' + c('thigh')) + seg(j.k1, j.a1, 'near' + c('shin')) + seg(j.a1, j.t1, 'near foot');
    s += seg(j.sh, j.e1, 'near' + c('ua')) + seg(j.e1, j.h1, 'near' + c('fa'));
    // attrezzi in mano
    if (def.prop === 'db') s += '<rect class="exm-db" x="' + (j.h1[0] - 6).toFixed(1) + '" y="' + (j.h1[1] - 3).toFixed(1) + '" width="12" height="6" rx="2"/>';
    if (def.prop === 'pbar') s += '<circle class="exm-plate" cx="' + j.h1[0].toFixed(1) + '" cy="' + j.h1[1].toFixed(1) + '" r="9"/><circle class="exm-hub" cx="' + j.h1[0].toFixed(1) + '" cy="' + j.h1[1].toFixed(1) + '" r="2.2"/>';
    if (def.prop === 'cable') s += '<line class="exm-cable" x1="' + j.h1[0].toFixed(1) + '" y1="' + j.h1[1].toFixed(1) + '" x2="' + (j.h1[0] + 4).toFixed(1) + '" y2="6"/>';
    return s;
  }
  function stage(def, j0) {
    // attrezzi fissi calcolati sulla prima posa
    let s = '<line class="exm-floor" x1="-200" y1="' + FLOOR + '" x2="' + (W + 200) + '" y2="' + FLOOR + '"/>';
    if (def.prop === 'wallR') { const x = j0.h1[0] + 5; s += '<rect class="exm-prop" x="' + x + '" y="20" width="8" height="' + (FLOOR - 20) + '" rx="2"/>'; }
    if (def.prop === 'wallL') { const x = j0.sh[0] - 13; s += '<rect class="exm-prop" x="' + x + '" y="20" width="8" height="' + (FLOOR - 20) + '" rx="2"/>'; }
    if (def.prop === 'wallLegs') { const x = j0.a1[0] - 14; s += '<rect class="exm-prop" x="' + x + '" y="20" width="8" height="' + (FLOOR - 20) + '" rx="2"/>'; }
    if (def.prop === 'chair') { const x = j0.h1[0], y = j0.h1[1] + 3; s += '<rect class="exm-prop" x="' + (x - 26) + '" y="' + y + '" width="32" height="6" rx="2"/><rect class="exm-prop" x="' + (x - 24) + '" y="' + y + '" width="5" height="' + (FLOOR - y) + '"/><rect class="exm-prop" x="' + (x - 2) + '" y="' + y + '" width="5" height="' + (FLOOR - y) + '"/><rect class="exm-prop" x="' + (x - 24) + '" y="' + (y - 30) + '" width="5" height="30" rx="2"/>'; }
    if (def.prop === 'bench') {
      // imbottitura appoggiata sotto la schiena (segue l'inclinazione del busto) + seduta + gambe della panca
      const off = 11, ang = Math.atan2(j0.sh[1] - j0.hip[1], j0.sh[0] - j0.hip[0]);
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const o = (q, d) => [q[0] + nx * off, q[1] + ny * off + (d || 0)];
      const top = add(j0.hip, ang * 180 / Math.PI, L.T + 12);
      const ln = (a, b, w) => '<line class="exm-pad" stroke-width="' + w + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>';
      const hipB = o(j0.hip), topB = o(top);
      const seatEnd = [hipB[0] - 12, hipB[1]];
      s += ln(hipB, topB, 8) + ln([hipB[0] + 2, hipB[1]], seatEnd, 8);
      const flat = Math.abs(topB[1] - hipB[1]) < 6;
      const legX1 = seatEnd[0] + 2, legX2 = flat ? topB[0] - 4 : hipB[0] + 4;
      s += ln([legX1, hipB[1]], [legX1, FLOOR], 5) + ln([legX2, hipB[1]], [legX2, FLOOR], 5);
      if (!flat) s += ln([topB[0] - 4, topB[1] + 4], [hipB[0] + 4, hipB[1]], 4);
    }
    if (def.prop === 'bar') s += '<line class="exm-bar" x1="-200" y1="' + (def.yfix[1] - 1) + '" x2="' + (W + 200) + '" y2="' + (def.yfix[1] - 1) + '"/>';
    if (def.prop === 'table') { const y = def.yfix[1] - 4; s += '<rect class="exm-prop" x="' + (j0.h1[0] - 40) + '" y="' + y + '" width="70" height="6" rx="2"/><rect class="exm-prop" x="' + (j0.h1[0] + 24) + '" y="' + y + '" width="5" height="' + (FLOOR - y) + '"/>'; }
    return s;
  }

  // inquadratura: zoom sull'area occupata dal movimento (anche gli esercizi a terra si vedono grandi)
  function viewFor(def, base) {
    let x1 = 1e9, x2 = -1e9, y1 = 1e9;
    def.f.forEach((f) => { const j = place(def, f, base); Object.values(j).forEach((q) => { x1 = Math.min(x1, q[0]); x2 = Math.max(x2, q[0]); y1 = Math.min(y1, q[1]); }); });
    y1 -= L.R + 4;
    if (def.yfix && def.prop === 'bar') y1 = Math.min(y1, def.yfix[1] - 8);
    if (/wall/.test(def.prop || '')) y1 = Math.min(y1, 20);
    const bottom = FLOOR + 8;
    let h = Math.max(70, bottom - y1 + 6);
    let w = Math.max((x2 - x1) + 44, h * W / 132);
    h = w * 132 / W;
    const cx = (x1 + x2) / 2;
    return (cx - w / 2).toFixed(1) + ' ' + (bottom - h).toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1);
  }

  let raf = 0;
  function animate(svg, key) {
    cancelAnimationFrame(raf);
    const def = M[key];
    const base = baseFor(def);
    const j0 = place(def, def.f[0], base);
    svg.setAttribute('viewBox', viewFor(def, base));
    svg.querySelector('.exm-stage').innerHTML = stage(def, j0);
    const fig = svg.querySelector('.exm-fig');
    const dur = def.dur || 900, hold = def.hold != null ? def.hold : 260;
    const n = def.f.length;
    // sequenza: ciclo (loop) oppure andata e ritorno
    const order = def.loop ? def.f.map((_, i) => i) : n === 2 ? [0, 1] : def.f.map((_, i) => i);
    const step = dur + hold;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    function frame(now) {
      const t = (now - t0) % (step * order.length);
      const si = Math.floor(t / step);
      const local = t - si * step;
      const k = Math.min(1, Math.max(0, (local - hold) / dur));
      const i = order[si];
      fig.innerHTML = figure(place(def, pose(def, i, reduce ? 0.5 : k), base), def);
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------------- Mappa muscolare (al posto del disegno animato) ---------------- */
  const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-–_/]/g, ' ').replace(/\s+/g, ' ').trim();
  // nomi comuni nell'app → esercizio della libreria
  const ALIAS = [
    [/^panca( piana)?$/, 'panca-piana'], [/^panca inclinata/, 'panca-inclinata-manubri'], [/^croci( con manubri)?$/, 'croci-manubri'], [/^chest press/, 'chest-press'],
    [/^dip( alle parallele)?$/, 'dip-petto'], [/^(flessioni|piegamenti|push up)$/, 'piegamenti'], [/^lento avanti|military/, 'lento-avanti'], [/^shoulder press/, 'shoulder-press-manubri'],
    [/^alzate laterali/, 'alzate-laterali'], [/^face pull/, 'face-pull'], [/^(curl|curl manubri|curl bicipiti)$/, 'curl-manubri'], [/^curl (con )?bilanciere/, 'curl-bilanciere'],
    [/^(french press|skull crusher)/, 'french-press'], [/^(push ?down|tricipiti al cavo)/, 'pushdown-cavi'], [/^(trazioni|pull up)/, 'trazioni'], [/^lat machine/, 'lat-machine'],
    [/^rematore/, 'rematore-manubrio'], [/^(pulley|seated row)/, 'pulley-basso'], [/^stacco( da terra)?$/, 'stacco-terra'], [/^stacco rumeno/, 'stacco-rumeno'],
    [/^squat$/, 'squat'], [/^squat bulgaro/, 'squat-bulgaro'], [/^goblet/, 'goblet-squat'], [/^(affondi|lunges?)/, 'affondi'], [/^leg press/, 'leg-press'], [/^leg curl/, 'leg-curl'],
    [/^leg extension/, 'leg-extension'], [/^hip thrust/, 'hip-thrust'], [/^(calf|polpacci)/, 'calf-raise'], [/^crunch$/, 'crunch'], [/^plank$/, 'plank'], [/^plank laterale$/, 'plank-laterale'],
    [/^russian twist/, 'russian-twist'], [/^dead bug/, 'dead-bug'], [/^(leg raise|sollevamento gambe)/, 'leg-raise-sbarra'], [/^(farmer|camminata del contadino)/, 'farmer-walk'],
  ];
  // esercizi fuori libreria: muscoli dedotti dal nome (gruppo per il colore)
  const GUESS = [
    [/obliq|laterale|russian|twist|bicycle|rotaz|windshield|tergicristallo/, 'addominali', ['obliqui'], ['addome']],
    [/crunch|plank|addom|leg raise|hollow|mountain|climber|dead bug|sit ?up|v ?up|flutter|scissor|forbic|bird dog|sollevament/, 'addominali', ['addome'], ['obliqui']],
    [/ponte|glute|hip|slanci/, 'gambe', ['glutei'], ['femorali']],
    [/\bdip\b/, 'tricipiti', ['tricipiti'], ['petto', 'deltAnt']],
    [/squat|affond|lunge|step ?up|sedia al muro|wall sit|salti/, 'gambe', ['quadricipiti'], ['glutei', 'polpacci']],
    [/flession|push ?up|piegament/, 'petto', ['petto'], ['tricipiti', 'deltAnt']],
    [/superman|iperestens/, 'schiena', ['lombari'], ['glutei']],
  ];
  function libFor(name) {
    const L = window.EXLIB; if (!L) return null;
    const n = nrm(name); if (!n) return null;
    let ex = L.EXERCISES.find((e) => nrm(e.n) === n) || L.EXERCISES.find((e) => (e.alt || []).some((a) => nrm(a) === n));
    if (!ex) { const a = ALIAS.find(([re]) => re.test(n)); if (a) ex = L.byId(a[1]); }
    if (!ex) ex = L.EXERCISES.find((e) => nrm(e.n).startsWith(n + ' '));
    if (ex) return { g: ex.g, pri: [ex.pri], sec: ex.sec, ex };
    const gu = GUESS.find(([re]) => re.test(n));
    return gu ? { g: gu[1], pri: gu[2], sec: gu[3], ex: null } : null;
  }

  function openMap(name, sets, tip, m) {
    const L = window.EXLIB; const g = L.GROUPS[m.g]; const ex = m.ex;
    const mus = (a) => a.map((k) => L.MUSCLES[k]).join(', ');
    const el = document.createElement('div');
    el.className = 'exd';
    el.id = 'exDemo';
    el.innerHTML = '<div class="exd-card" role="dialog" aria-modal="true" aria-label="Muscoli: ' + esc(name) + '" style="--gc:' + g.color + '">' +
      '<div class="exd-head"><div><h3>' + esc(name) + '</h3>' + (sets ? '<span class="exd-sets">' + esc(sets) + '</span>' : '') + '</div><button class="icon-btn" data-exd-close aria-label="Chiudi">×</button></div>' +
      '<div class="exd-mapbox">' + window.MUSCLEMAP.svg({ pri: m.pri, sec: m.sec, color: g.color, label: 'Muscoli coinvolti: ' + mus(m.pri) }) +
      '<div class="exd-legend"><span><i></i>Principale</span>' + (m.sec.length ? '<span><i class="sec"></i>Secondari</span>' : '') + '</div></div>' +
      '<dl class="exd-mlist"><dt>Principale</dt><dd>' + esc(mus(m.pri)) + '</dd>' + (m.sec.length ? '<dt>Secondari</dt><dd>' + esc(mus(m.sec)) + '</dd>' : '') + '</dl>' +
      (tip ? '<p class="exd-tip">' + esc(tip) + '</p>' : '') +
      (ex ? '<div class="exd-sec"><b>Tecnica</b><ol>' + ex.tec.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol></div>' +
        '<div class="exd-sec exd-err"><b>Errori da evitare</b><ul>' + ex.err.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' : '') +
      '<button class="btn btn-accent btn-block" data-exd-close>Ho capito</button></div>';
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-exd-close]')) close(); });
    return true;
  }

  /* ---------------- Finestra ---------------- */
  function open(name, sets, tip) {
    const key = find(name);
    const m = key === 'run' || key === 'walk' ? null : libFor(name);
    if (m && window.MUSCLEMAP) { close(true); return openMap(name, sets, tip, m); }
    if (!key) return false;
    close(true);
    const def = M[key];
    const el = document.createElement('div');
    el.className = 'exd';
    el.id = 'exDemo';
    el.innerHTML = '<div class="exd-card" role="dialog" aria-modal="true" aria-label="Esempio: ' + esc(name) + '">' +
      '<div class="exd-head"><div><h3>' + esc(name) + '</h3>' + (sets ? '<span class="exd-sets">' + esc(sets) + '</span>' : '') + '</div><button class="icon-btn" data-exd-close aria-label="Chiudi">×</button></div>' +
      '<div class="exd-stagebox"><svg class="exm" viewBox="0 0 ' + W + ' 132" role="img" aria-label="Animazione dell\'esercizio"><g class="exm-stage"></g><g class="exm-fig"></g></svg></div>' +
      '<div class="exd-mus"><span class="exd-dot"></span>' + esc(def.mus) + '</div>' +
      (tip ? '<p class="exd-tip">' + esc(tip) + '</p>' : '') +
      '<p class="exd-note">Illustrazione indicativa del movimento: vai piano e fermati se senti dolore.</p>' +
      '<button class="btn btn-accent btn-block" data-exd-close>Ho capito</button></div>';
    document.body.appendChild(el);
    animate(el.querySelector('svg'), key);
    requestAnimationFrame(() => el.classList.add('open'));
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-exd-close]')) close(); });
    return true;
  }
  function close(now) {
    const el = document.getElementById('exDemo');
    if (!el) return;
    cancelAnimationFrame(raf);
    if (now) { el.remove(); return; }
    el.classList.remove('open');
    setTimeout(() => el.remove(), 200);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // pulsante "guarda" accanto a ogni esercizio: intercetta il tocco prima delle spunte
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-demo]');
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    open(b.dataset.demo, b.dataset.sets, b.dataset.tip);
  }, true);

  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="4.5" r="2.2" fill="currentColor"/><path d="M12.5 8.5l-3 4.5 3.2 2.2-1.7 5.3M12.5 8.5l3.6 3.5 3.4-.8M9.5 13l-4.3 1.3M12.7 15.2l4 1.6 1 4.2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MUS_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.4" r="2.3" fill="currentColor"/><path d="M8.2 8.6h7.6l-1.1 6.2H9.3zM9.7 14.8l-.7 6.2M14.3 14.8l.7 6.2M8.2 8.6l-2.6 4.6M15.8 8.6l2.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // per ora gli esempi si vedono solo per corsa, camminata ed esercizi con attrezzi:
  // quelli a corpo libero sono nascosti finché i disegni non sono più precisi
  const SHOW_PROPS = ['db', 'cable', 'bench', 'pbar', 'bar'];
  // ora per gli esercizi si mostra la mappa dei muscoli (anche a corpo libero); l'animazione resta per corsa e camminata
  const visible = (k) => !!k && (k === 'run' || k === 'walk' || SHOW_PROPS.includes(M[k].prop));
  function button(name, sets, tip) {
    const k = find(name);
    const mapBtn = !(k === 'run' || k === 'walk') && !!libFor(name);
    if (!(k === 'run' || k === 'walk' || mapBtn || visible(k))) return '';
    if (mapBtn) return '<button type="button" class="demo-btn" data-demo="' + esc(name) + '" data-sets="' + esc(sets || '') + '" data-tip="' + esc(tip || '') + '" aria-label="Muscoli e tecnica: ' + esc(name) + '">' + MUS_ICON + '<small>muscoli</small></button>';
    return '<button type="button" class="demo-btn" data-demo="' + esc(name) + '" data-sets="' + esc(sets || '') + '" data-tip="' + esc(tip || '') + '" aria-label="Guarda come si fa: ' + esc(name) + '">' + ICON + '<small>guarda</small></button>';
  }

  // anteprima statica (per i test): posa i del movimento
  function still(key, i) {
    const def = M[key]; const base = baseFor(def);
    return '<svg class="exm" viewBox="' + viewFor(def, base) + '"><g>' + stage(def, place(def, def.f[0], base)) + '</g><g>' + figure(place(def, def.f[i], base), def) + '</g></svg>';
  }

  window.EXMOVES = { find, open, close, button, still, libFor, M, MAP };
})();
