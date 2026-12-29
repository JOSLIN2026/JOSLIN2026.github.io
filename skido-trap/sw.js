const prefix = 'skido-fieldbook:' + self.registration.scope + ':';
const current = prefix + 'replay-20261229-v1';
const files = [
  './assets/leaf-v1.dat',
  './assets/leaf-bank-v1.dat',
  './frontend/compare.js',
  './assets/guide/aphids.webp',
  './assets/guide/armyworm.webp',
  './assets/guide/bakanae.webp',
  './assets/guide/blast.webp',
  './assets/guide/bph.webp',
  './assets/guide/caseworm.webp',
  './assets/guide/collar.webp',
  './assets/guide/froghopper.webp',
  './assets/guide/healthy.webp',
  './assets/guide/leaf-blight.webp',
  './assets/guide/narrow.webp',
  './assets/guide/panicle.webp',
  './assets/guide/rice-bug.webp',
  './assets/guide/scald.webp',
  './assets/guide/sheath-blight.webp',
  './assets/guide/sheath-rot.webp',
  './assets/guide/smut.webp',
  './assets/guide/spot.webp',
  './assets/guide/stackburn.webp',
  './assets/guide/stemrot.webp',
  './assets/guide/termites.webp',
  './assets/guide/udbatta.webp',
  './assets/guide/whiteback.webp',

  './frontend/survey-data.js',
  './frontend/survey-questions.js',
  './frontend/fieldbook.js',
  './frontend/fieldbook.css',
  './frontend/readings.js',
  './frontend/replay.js',
  './frontend/rice-guide.js',
  './frontend/symbols.js',
  './assets/dm.woff2',
  './assets/ml.woff2',
  ...[
    'conditions',
    'leaf-check',
    'brown-spot',
    'planthopper',
    'blight',
    'leaf-folder',
    'stem-borer',
    'false-smut',
  ].map((k) => './assets/' + k + '.webp'),
  './',
  './notebook.html',
  './canopy.js',
  './canopy.css',
  './index.html',
  './app.js',
  './scanner.js',
  './vision.js',
  './leaf-marks.js',
  './paddy-spots.js',
  './selected-spot.js',
  './data.js',
  './styles.css',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/paddy.webp',
  './assets/paddy-field-2026-11-05.webp',
  './assets/paddy-leaves-2026-11-10.webp',
  './vendor/tf.min.js',
  ...['watch', 'inspect', 'routine', 'unknown'].map((k) => './assets/audio/' + k + '.mp3'),
];
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current);
      await cache.addAll(
        files.map((f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== current) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (
    req.url.startsWith(new URL('./api/', self.registration.scope).href) ||
    req.method !== 'GET' ||
    !req.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(current);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (err) {
        if (req.mode === 'navigate')
          return await cache.match(new URL('./index.html', self.registration.scope));
        throw err;
      }
    })(),
  );
});
