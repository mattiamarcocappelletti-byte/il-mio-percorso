/* Icone FitNut (outline 24px, tratto 1.8) al posto delle emoji usate come piccole icone.
   Sostituisce solo le emoji che hanno un'icona equivalente; il resto resta com'è.
   Non tocca: <option>, campi di testo, canvas/immagini condivise, [data-emoji] */
(function () {
  'use strict';
  const PATHS = {
"fn-meal": "<path d=\"M3 12h18M5 12v7h14v-7M7 9V4m5 5V3m5 6V4\"/>",
"fn-running": "<circle cx=\"15\" cy=\"4.5\" r=\"2\"/><path d=\"M13.5 8.2 11 13.2m2.5-5 3.4 2.3 2.6-.8M13.5 8.2 9.6 8.6 7.6 11.2M11 13.2l3.6 2.2-.9 4.8M11 13.2l-2.2 3.9-4 .9\"/>",
"fn-shoe": "<path d=\"M2.5 16.5V9.2c0-.7.6-1.1 1.2-.9L6 9l2.4-2.6c.3-.3.8-.4 1.2-.1l3.4 4.7 5.3 1.4a3 3 0 0 1 2.2 2.9v1.2Z\"/><path d=\"M2.5 16.5v1.3c0 .4.3.7.7.7h17.6c.4 0 .7-.3.7-.7v-1.3M9.4 9.2l1.6-.9M10.9 11.2l1.6-.9\"/>",
"fn-walking": "<circle cx=\"13\" cy=\"4.5\" r=\"2\"/><path d=\"M12.6 8.2 11.5 13.2M12.6 8.6l2.6 2.6 1.8 1.2M12.6 8.6 9.6 10.6l-.9 2.6M11.5 13.2l2.6 3.4.9 3.9M11.5 13.2l-1.5 3.6-2 3.7\"/>",
"fn-cycling": "<circle cx=\"5\" cy=\"17\" r=\"3\"/><circle cx=\"19\" cy=\"17\" r=\"3\"/><path d=\"m5 17 4-7h4l6 7m-10-7 4 7h6m-7-10h3\"/>",
"fn-water-wave": "<path d=\"M2 9c3-3 5 3 8 0s5 3 8 0 4 0 4 0M2 16c3-3 5 3 8 0s5 3 8 0 4 0 4 0\"/>",
"fn-dumbbell": "<path d=\"M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12\"/>",
"fn-biceps": "<path d=\"M5 14c2-1 3-4 3-7l3-2 2 4 3 1 2 4 3 1-2 5H9l-5-3v-3Z\"/><path d=\"m11 5 1-2m-5 11 4 2\"/>",
"fn-flame": "<path d=\"M12 22c5 0 8-4 7-9-1-4-4-6-5-10-1 4-4 5-4 9-2-1-3-3-3-3-4 7-1 13 5 13Z\"/><path d=\"M12 18c2 0 3-2 2-4-1 1-2 1-2 2-1-1-1-2-1-2-2 2-1 4 1 4Z\"/>",
"fn-trophy": "<path d=\"M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Z\"/><path d=\"M7 6H4v3a4 4 0 0 0 4 4m9-7h3v3a4 4 0 0 1-4 4\"/>",
"fn-medal": "<circle cx=\"12\" cy=\"9\" r=\"5\"/><path d=\"m9 13-2 8 5-3 5 3-2-8\"/>",
"fn-award": "<circle cx=\"12\" cy=\"9\" r=\"6\"/><path d=\"m8 14-2 8 6-3 6 3-2-8\"/>",
"fn-target": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>",
"fn-drop": "<path d=\"M12 2s-7 8-7 13a7 7 0 0 0 14 0c0-5-7-13-7-13Z\"/>",
"fn-water-bottle": "<path d=\"M9 3h6v3l2 2v13H7V8l2-2V3Z\"/><path d=\"M9 6h6m-8 8h10\"/>",
"fn-water-glass": "<path d=\"M6 3h12l-1 18H7L6 3Z\"/><path d=\"M7 13c3-2 7 2 10 0\"/>",
"fn-scale": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"3\"/><path d=\"M8 8a4 4 0 0 1 8 0l-4 2-4-2Z\"/>",
"fn-body": "<circle cx=\"12\" cy=\"4.5\" r=\"2\"/><path d=\"M12 7.5v7M7.5 10h9M12 14.5l-2.5 6M12 14.5l2.5 6\"/>",
"fn-calendar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2\"/>",
"fn-clipboard": "<rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V2h6v2m-7 6h8m-8 4h8m-8 4h5\"/>",
"fn-share": "<circle cx=\"18\" cy=\"5\" r=\"2.5\"/><circle cx=\"6\" cy=\"12\" r=\"2.5\"/><circle cx=\"18\" cy=\"19\" r=\"2.5\"/><path d=\"m8.3 10.8 7.4-4.5m-7.4 7.4 7.4 4.5\"/>",
"fn-bell": "<path d=\"M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4\"/>",
"fn-lock": "<rect x=\"4\" y=\"10\" width=\"16\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3m-4 5v2\"/>",
"fn-info": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5m0-8h.01\"/>",
"fn-edit": "<path d=\"m4 16-.8 4.8L8 20l11-11-4-4L4 16Z\"/><path d=\"m13.5 6.5 4 4\"/>",
"fn-stopwatch": "<circle cx=\"12\" cy=\"13\" r=\"8\"/><path d=\"M12 13V8m0-5v2m-3-2h6m2 4 2-2\"/>",
"fn-timer": "<circle cx=\"12\" cy=\"13\" r=\"8\"/><path d=\"M12 13 16 10M9 2h6m-3 0v3\"/>",
"fn-chart": "<path d=\"M4 20V4m0 16h17\"/><path d=\"m7 15 4-4 3 2 6-7\"/>",
"fn-bar-chart": "<path d=\"M4 20V11h4v9m4 0V4h4v16m4 0v-7h4v7\"/>",
"fn-heart": "<path d=\"M12 21S3 15 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12Z\"/>",
"fn-yoga": "<circle cx=\"12\" cy=\"4.5\" r=\"2\"/><path d=\"M12 7.5V13M12 9l-3.5 3.5-2 2.5M12 9l3.5 3.5 2 2.5M4.5 19c2.4-2.6 4.8-3.8 7.5-3.8s5.1 1.2 7.5 3.8M4.5 19h15\"/>",
"fn-push-up": "<circle cx=\"4.6\" cy=\"9.6\" r=\"2\"/><path d=\"M7.5 11.6 20.5 16.5M8.6 12v6.5M7 18.5h3.2M19 18.5h2.5\"/>",
"fn-squat": "<circle cx=\"11.5\" cy=\"4.6\" r=\"2\"/><path d=\"M11 8.3 8 14h7l-.6 6M11.2 9.4h6.6M12.6 20h3.4\"/>",
"fn-sleep": "<path d=\"M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10Z\"/><path d=\"m16 3 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z\"/>",
"fn-moon": "<path d=\"M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11Z\"/>",
"fn-sunrise": "<path d=\"M3 18h18M5 14a7 7 0 0 1 14 0M12 2v5m-4-3 2 3m6-3-2 3M2 10l3 1m17-1-3 1\"/>",
"fn-apple": "<path d=\"M12 8c-3-4-8-2-8 4 0 5 3 9 7 9 1 0 1-1 2-1s1 1 2 1c4 0 7-4 7-9 0-6-5-8-10-4Z\"/><path d=\"M12 8c0-3 2-5 5-5\"/>",
"fn-salad": "<path d=\"M3 11h18c0 6-4 9-9 9s-9-3-9-9Z\"/><path d=\"M8 10c-2-3 0-6 3-6m1 6c0-4 3-6 6-5\"/>",
"fn-milk": "<path d=\"M7 3h10v4l2 3v11H5V10l2-3V3Z\"/><path d=\"M7 7h10m-9 6h8\"/>",
"fn-fish": "<path d=\"M3 12s4-6 10-6 8 6 8 6-2 6-8 6S3 12 3 12Z\"/><path d=\"m21 12 2-4v8l-2-4Zm-11-1h.01\"/>",
"fn-chicken": "<path d=\"M8 8c3-3 8-2 10 1s2 7-2 9-8 1-10-2-1-6 2-8Z\"/><path d=\"m6 16-3 3m3-3 3 3m9-12 2-2\"/>",
"fn-steak": "<path d=\"M4 8c3-5 12-5 16 0s1 11-5 12S1 16 4 8Z\"/><path d=\"M9 10c2-2 5-1 6 1s-1 4-3 4-4-3-3-5Z\"/>",
"fn-pasta": "<path d=\"M4 7c4-3 12-3 16 0l-2 12H6L4 7Z\"/><path d=\"M7 5c1 3 2 3 3 0m2 0c1 3 2 3 3 0m2 0c1 3 2 3 3 0\"/>",
"fn-rice-bowl": "<path d=\"M3 11h18c0 6-4 9-9 9s-9-3-9-9Z\"/><path d=\"M6 8c0-2 2-3 2-5m4 5c0-2 2-3 2-5m3 5c0-2 2-3 2-5\"/>",
"fn-egg": "<path d=\"M12 3c-4 0-8 7-8 12a8 8 0 0 0 16 0c0-5-4-12-8-12Z\"/>",
"fn-cheese": "<path d=\"M3 9 17 4l4 4v11H3V9Z\"/><path d=\"m3 9 18 5M8 14h2m5-6h1m1 8h1\"/>",
"fn-soup": "<path d=\"M3 12h18c0 5-4 8-9 8s-9-3-9-8Z\"/><path d=\"M6 8c0-2 2-2 2-4m5 4c0-2 2-2 2-4m3 4c0-2 2-2 2-4\"/>",
"fn-pizza": "<path d=\"m3 5 18 14-18 2V5Z\"/><path d=\"m3 5 18 14M9 12h.01m5 3h.01m-4-7h.01\"/>",
"fn-burger": "<path d=\"M4 10a8 8 0 0 1 16 0H4Zm-1 2h18v3H3zm2 5h14l-2 4H7l-2-4Z\"/><path d=\"M8 7h.01m4-1h.01m4 1h.01\"/>",
"fn-banana": "<path d=\"M4 5c2 8 7 13 15 13l2-3C13 15 8 9 7 3L4 5Z\"/><path d=\"m4 5-1-2m16 15 2 1\"/>",
"fn-nuts": "<path d=\"M12 4c-4-3-8 1-7 6s4 10 7 10 6-5 7-10-3-9-7-6Z\"/><path d=\"M12 4v16\"/>",
"fn-coffee": "<path d=\"M4 8h14v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z\"/><path d=\"M18 10h1a3 3 0 0 1 0 6h-2M8 4c-1 1 1 2 0 3m5-3c-1 1 1 2 0 3\"/>",
"fn-oil-drop": "<path d=\"M12 3s-7 8-7 12a7 7 0 0 0 14 0c0-4-7-12-7-12Z\"/><path d=\"M9 16c.5 1.5 1.5 2 3 2\"/>",
"fn-yogurt": "<path d=\"M6 7h12l-1 14H7L6 7Z\"/><path d=\"M5 4h14l-1 3H6L5 4Zm4 7h6\"/>",
"fn-bread": "<path d=\"M4 10c-2-4 2-7 8-7s10 3 8 7v10H4V10Z\"/><path d=\"M8 11v3m4-4v3m4-3v3\"/>",
"fn-broccoli": "<path d=\"M8 13c-3 0-5-2-5-4s2-4 5-4c1-3 6-3 7 0 3-1 6 1 6 4s-2 4-5 4\"/><path d=\"m9 13-1 7h8l-2-7\"/>",
"fn-carrot": "<path d=\"m5 8 13 4-8 9L5 8Z\"/><path d=\"M5 8 3 4m4 5 1-5m1 6 4-5\"/>",
"fn-avocado": "<path d=\"M9 3c2-2 4-2 6 0l5 10c2 5-1 9-8 9s-10-4-8-9L9 3Z\"/><circle cx=\"12\" cy=\"15\" r=\"3\"/>",
"fn-flag": "<path d=\"M5 22V3m0 1c5-3 9 3 14 0v10c-5 3-9-3-14 0\"/>",
"fn-brain": "<path d=\"M12 4a3 3 0 0 0-5-1 4 4 0 0 0-3 6 4 4 0 0 0 1 7 4 4 0 0 0 5 5h2V4Zm0 0a3 3 0 0 1 5-1 4 4 0 0 1 3 6 4 4 0 0 1-1 7 4 4 0 0 1-5 5h-2\"/>",
"fn-checkup": "<path d=\"M4 4h16v16H4z\"/><path d=\"m8 12 3 3 5-6\"/>",
"fn-shield": "<path d=\"M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z\"/><path d=\"m9 12 2 2 4-4\"/>",
"fn-streak": "<path d=\"M12 22c5 0 8-4 7-9-1-4-4-6-5-10-1 4-4 5-4 9-2-1-3-3-3-3-4 7-1 13 5 13Z\"/><path d=\"M4 4 2 2m18 2 2-2\"/>",
"fn-abs": "<path d=\"M8 3h8l2 4-1 14H7L6 7l2-4Z\"/><path d=\"M12 7v13M7 11h10m-9 4h8\"/>",
"fn-training-plan": "<rect x=\"4\" y=\"4\" width=\"16\" height=\"17\" rx=\"2\"/><path d=\"M8 2v4m8-4v4M8 10h8m-8 4h5m-5 4h7\"/>",
"fn-home": "<path d=\"m3 11 9-8 9 8v10h-6v-6H9v6H3V11Z\"/>",
"fn-user": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/>",
"fn-settings": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.8Z\"/>",
"fn-search": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 5 5\"/>",
"fn-trash": "<path d=\"M4 7h16m-10 4v7m4-7v7M6 7l1 14h10l1-14M9 7V4h6v3\"/>",
"fn-lungs": "<path d=\"M11 5v7c-2-4-4-6-6-4-2 2-3 9-1 12 3 2 7 0 8-4 1 4 5 6 8 4 2-3 1-10-1-12-2-2-4 0-6 4V5\"/>",
"fn-thermometer": "<path d=\"M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z\"/><path d=\"M11 11v7\"/>",
"fn-chevron-right": "<path d=\"m9 5 7 7-7 7\"/>",
"fn-jump-rope": "<circle cx=\"12\" cy=\"5.5\" r=\"1.8\"/><path d=\"M12 8.3v5.7M12 14l-2 5.5M12 14l2 5.5M12 9.8l-3.6 2.7M12 9.8l3.6 2.7M8.4 12.5C4.2 9 6 2 12 2s7.8 7 3.6 10.5\"/>",
"fn-rowing": "<circle cx=\"6\" cy=\"6.5\" r=\"2\"/><path d=\"M7 9.4 10 16h10M7.6 11l3.6 2.6 2.4-2.6M3.5 19h17\"/>",
"fn-sunset": "<path d=\"M3 18h18M5 14a7 7 0 0 1 14 0M12 2v5m-4-3 2 3m6-3-2 3M2 10l3 1m17-1-3 1\"/>",
"fn-check-circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m8 12 3 3 5-6\"/>",
"fn-close": "<path d=\"m6 6 12 12M18 6 6 18\"/>"
};
  const MAP = {"🍽️": "fn-meal", "🏃": "fn-running", "🚶": "fn-walking", "🚴": "fn-cycling", "🏊": "fn-water-wave", "🏋️": "fn-dumbbell", "💪": "fn-biceps", "🦾": "fn-biceps", "🔥": "fn-flame", "🏆": "fn-trophy", "🏅": "fn-medal", "🎖️": "fn-medal", "🥇": "fn-medal", "🥈": "fn-medal", "🥉": "fn-medal", "👑": "fn-award", "⭐": "fn-award", "🎯": "fn-target", "💧": "fn-drop", "💦": "fn-drop", "🥤": "fn-water-bottle", "🚰": "fn-water-glass", "⚖️": "fn-scale", "📏": "fn-body", "📅": "fn-calendar", "📋": "fn-clipboard", "📤": "fn-share", "🔔": "fn-bell", "🔒": "fn-lock", "🔓": "fn-lock", "⚠️": "fn-info", "💡": "fn-info", "✏️": "fn-edit", "📝": "fn-edit", "✎": "fn-edit", "⏱️": "fn-stopwatch", "⏰": "fn-timer", "📈": "fn-chart", "📉": "fn-chart", "📊": "fn-bar-chart", "❤️": "fn-heart", "💚": "fn-heart", "🧘": "fn-yoga", "🤸": "fn-push-up", "🦵": "fn-squat", "🍑": "fn-squat", "👣": "fn-walking", "👟": "fn-shoe", "😴": "fn-sleep", "🌙": "fn-moon", "🌅": "fn-sunrise", "☀️": "fn-sunrise", "🍏": "fn-apple", "🍎": "fn-apple", "🥗": "fn-salad", "🥛": "fn-milk", "🐟": "fn-fish", "🍗": "fn-chicken", "🥩": "fn-steak", "🍝": "fn-pasta", "🍚": "fn-rice-bowl", "🥚": "fn-egg", "🧀": "fn-cheese", "🍲": "fn-soup", "🍕": "fn-pizza", "🍔": "fn-burger", "🍌": "fn-banana", "🥜": "fn-nuts", "☕": "fn-coffee", "🫒": "fn-oil-drop", "🥣": "fn-yogurt", "🥪": "fn-bread", "🍞": "fn-bread", "🥦": "fn-broccoli", "🥕": "fn-carrot", "🥑": "fn-avocado", "🏁": "fn-flag", "🧠": "fn-brain", "🩺": "fn-checkup", "🛡️": "fn-shield", "🌱": "fn-streak", "🎁": "fn-award", "🎉": "fn-trophy", "🧱": "fn-abs", "📚": "fn-training-plan", "🏠": "fn-home", "👤": "fn-user", "⚙️": "fn-settings", "🔍": "fn-search", "🗑️": "fn-trash", "ℹ️": "fn-info", "🚩": "fn-flag", "🫀": "fn-heart", "🫁": "fn-lungs", "🌡️": "fn-thermometer", "💤": "fn-sleep", "🥵": "fn-thermometer", "⏭️": "fn-chevron-right", "⏭": "fn-chevron-right", "🪢": "fn-jump-rope", "🚣": "fn-rowing", "🎽": "fn-running", "🌇": "fn-sunset", "➕": "plus", "📷": "scan", "✨": "sparkle", "📦": "box", "🔄": "recent", "🔑": "fn-lock", "⌚": "fn-stopwatch", "💯": "fn-check-circle", "🚫": "fn-close", "🔊": "fn-bell"};
  if (window.ICO) {
    const base = window.ICO.svg;
    window.ICO.svg = function (name, size, extra) {
      if (!PATHS[name]) return base(name, size, extra);
      const s = size || 22;
      return '<svg class="ico ' + (extra || '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PATHS[name] + '</svg>';
    };
    const has = window.ICO.has;
    window.ICO.has = (n) => !!PATHS[n] || has(n);
  }
  const keys = Object.keys(MAP).sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/\uFE0F/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\uFE0F?');
  const RE = new RegExp('(' + keys.join('|') + ')', 'gu');
  const SKIP = /^(SCRIPT|STYLE|OPTION|SELECT|TEXTAREA|INPUT|CANVAS|svg|TITLE|NOSCRIPT)$/;
  const norm = (e) => MAP[e] || MAP[e + '\uFE0F'] || MAP[e.replace(/\uFE0F/g, '')];
  function iconFor(e, solo) {
    const n = norm(e);
    return window.ICO.svg(n, 24, 'emo' + (solo ? ' emo-solo' : '')).replace('aria-hidden="true"', 'aria-hidden="true" data-emo="' + e + '"');
  }
  function fixText(node) {
    const v = node.nodeValue;
    if (!v || !RE.test(v)) return;
    RE.lastIndex = 0;
    const p = node.parentNode;
    if (!p || SKIP.test(p.nodeName) || p.closest('[data-emoji],[contenteditable],svg')) return;
    const solo = v.trim().replace(RE, '').replace(/[\uFE0F\u200D\s]/g, '') === '' && p.childNodes.length === 1;
    const frag = document.createDocumentFragment();
    let last = 0;
    v.replace(RE, (m, _g, i) => {
      if (i > last) frag.appendChild(document.createTextNode(v.slice(last, i)));
      const t = document.createElement('template');
      t.innerHTML = iconFor(m, solo);
      frag.appendChild(t.content.firstChild);
      last = i + m.length;
      return m;
    });
    if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last)));
    p.replaceChild(frag, node);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(fixText);
  }
  function start() {
    scan(document.body);
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') fixText(m.target);
        else m.addedNodes.forEach(scan);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  window.EMOICO = { MAP, PATHS, scan, svgFor: (e) => (norm(e) ? iconFor(e, false) : '') };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
