/* Service worker: cache offline + promemoria locali. */
const VERSION = 'v2.34.0';
const CACHE = 'percorso-' + VERSION;
const ASSETS = [
  './icons/pics/gamberi.webp',
  './icons/pics/pancetta.webp',
  './icons/pics/cosce.webp',
  './icons/pics/pollo-arrosto.webp',
  './icons/pics/pane-integrale.webp',
  './icons/pics/patate-dolci.webp',
  './icons/pics/quinoa.webp',
  './icons/pics/couscous.webp',
  './icons/pics/zucchine.webp',
  './icons/pics/carote.webp',
  './icons/pics/peperoni.webp',
  './icons/pics/pomodori.webp',
  './icons/pics/spinaci.webp',
  './icons/pics/banana.webp',
  './icons/pics/mela.webp',
  './icons/pics/cocco.webp',
  './icons/pics/noci.webp',
  './icons/pics/anacardi.webp',
  './icons/pics/pistacchi.webp',
  './icons/pics/nocciole.webp',
  './icons/pics/cioccolato.webp',
  './icons/pics/burro-arachidi.webp',
  './icons/pics/miele.webp',
  './icons/pics/latte.webp',
  './icons/pics/energy.webp',
  './icons/pics/whey.webp',
  './icons/pics/creatina.webp',
  './icons/pics/acqua-limone.webp',
  './icons/pics/smoothie.webp',
  './icons/pics/centrifugato.webp',
  './icons/pics/mealprep.webp',
  './icons/pics/zuppa.webp',
  './icons/pics/acqua.webp',
  './icons/pics/allenamento.webp',
  './icons/pics/avena.webp',
  './icons/pics/avocado.webp',
  './icons/pics/bosco.webp',
  './icons/pics/bresaola.webp',
  './icons/pics/caffe.webp',
  './icons/pics/calorie.webp',
  './icons/pics/cola.webp',
  './icons/pics/formaggio.webp',
  './icons/pics/frutta.webp',
  './icons/pics/fruttasecca.webp',
  './icons/pics/insalata.webp',
  './icons/pics/integratori.webp',
  './icons/pics/legumi.webp',
  './icons/pics/piselli.webp',
  './icons/pics/torta-salata.webp',
  './icons/pics/manzo.webp',
  './icons/pics/misure.webp',
  './icons/pics/mozzarella.webp',
  './icons/pics/obiettivi.webp',
  './icons/pics/olio.webp',
  './icons/pics/pane.webp',
  './icons/pics/pasta.webp',
  './icons/pics/pasti.webp',
  './icons/pics/patate.webp',
  './icons/pics/peso.webp',
  './icons/pics/piano.webp',
  './icons/pics/pollo.webp',
  './icons/pics/progressi.webp',
  './icons/pics/prosciutto.webp',
  './icons/pics/proteine.webp',
  './icons/pics/ricotta.webp',
  './icons/pics/riso.webp',
  './icons/pics/risultati.webp',
  './icons/pics/salmone.webp',
  './icons/pics/salute.webp',
  './icons/pics/tisana.webp',
  './icons/pics/tonno.webp',
  './icons/pics/uova.webp',
  './icons/pics/verdure.webp',
  './icons/pics/yogurt.webp',
  './',
  './index.html',
  './css/styles.css',
  './js/db.js',
  './js/data.js',
  './js/foods.js',
  './js/body.js',
  './js/icons.js',
  './js/emoicons.js',
  './js/config.js',
  './js/fooddb-core.js',
  './js/fooddb.js',
  './data/synonyms.json',
  './js/pics.js',
  './js/meals.js',
  './js/tips.js',
  './js/workouts.js',
  './js/activity.js',
  './js/score.js',
  './js/exmoves.js',
  './js/abs.js',
  './js/prizes.js',
  './js/dayclose.js',
  './js/run.js',
  './js/share.js',
  './js/exlib.js',
  './js/schede-calc.js',
  './js/musclemap.js',
  './js/allena-calc.js',
  './js/allena.js',
  './js/allena-prog.js',
  './js/recovery.js',
  './js/weekcharts.js',
  './js/todaystats.js',
  './js/schede.js',
  './js/onboarding.js',
  './js/vendor/zxing.min.js',
  './js/app.js',
  './manifest.webmanifest',
  './fonts/archivo-latin-wght-normal.woff2',
  './fonts/inter-latin-wght-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
];

importScripts('./js/db.js', './js/data.js');

self.addEventListener('install', (event) => {
  // cache: 'reload' evita di prendere file vecchi dalla cache HTTP
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('percorso-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-first per le risorse dell'app, con aggiornamento in background.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Turni Studio (/turni/) è un tool a parte: niente cache dell'app
  if (new URL(req.url).pathname.includes('/turni/')) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
        return res;
      }).catch(() => null);
      if (cached) return cached;
      return network.then((res) => res || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});

function showReminder(r) {
  const today = APP_DATA.dateKey(new Date());
  return self.registration.showNotification(r.title, {
    body: r.body,
    tag: r.id + '-' + today,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    vibrate: [80, 40, 80],
    data: { url: './' },
  });
}

// Controllo periodico in background (Chrome/Android con app installata).
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'promemoria') event.waitUntil(APP_DATA.checkReminders(showReminder));
});

// Messaggi dalla pagina.
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'version' && event.ports[0]) event.ports[0].postMessage(VERSION);
  if (msg.type === 'check') event.waitUntil(APP_DATA.checkReminders(showReminder));
  if (msg.type === 'test') {
    event.waitUntil(self.registration.showNotification('🎉 Notifiche attive!', {
      body: 'Ti ricorderò pasti e allenamenti.\n✨ ' + APP_DATA.mantraFor(new Date()),
      tag: 'test', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: './' },
    }));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow((event.notification.data && event.notification.data.url) || './');
    })
  );
});
