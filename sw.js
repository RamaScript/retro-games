/* Retro Games — Offline PWA Service Worker */
const CACHE = 'retro-games-v1';
const CORE = [
  '/retro-games/',
  '/retro-games/index.html',
  '/retro-games/styles.css',
  '/retro-games/app.js',
  '/retro-games/site.webmanifest',
  '/retro-games/assets/logo.webp',
  '/retro-games/assets/icon-192.png',
  '/retro-games/assets/feature-graphic.webp',
  '/retro-games/play/',
  '/retro-games/play/arcade.css',
  '/retro-games/play/arcade-core.js',
  '/retro-games/play/games/snake.js',
  '/retro-games/play/games/flappy-bird.js',
  '/retro-games/play/games/game-2048.js',
  '/retro-games/play/games/ludo.js',
  '/retro-games/play/games/tic-tac-toe.js',
  '/retro-games/play/games/dots-and-boxes.js',
  '/retro-games/play/games/simon-says.js',
  '/retro-games/play/games/tower-of-hanoi.js',
  '/retro-games/play/games/sudoku.js',
  '/retro-games/play/games/maze.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then((cached) => {
      const fetchNet = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || fetchNet;
    })
  );
});
