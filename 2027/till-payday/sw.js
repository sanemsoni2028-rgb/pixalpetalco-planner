/* Keeps the planner working offline. Only ever touches caches whose name starts with "tillpayday-",
   because other apps on the same website have caches of their own. */
const PREFIX = 'tillpayday-';
const CACHE = `${PREFIX}878d9fc8a8`;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  /* the extra downloads in files/ are not part of the app: let the browser fetch them itself */
  if (request.url.startsWith(new URL('files/', self.registration.scope).href)) return;
  const fromCache = () => caches.open(CACHE).then((cache) => cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true }));
  if (request.mode !== 'navigate') {
    event.respondWith(fromCache().then((hit) => hit || fetch(request)));
    return;
  }
  /* The page: newest version when the network answers quickly, the saved one when it does not. */
  const fresh = fetch(request).then((response) => {
    if (!response.ok) throw new Error('bad response');
    return response;
  });
  const slow = new Promise((resolve, reject) => setTimeout(() => reject(new Error('slow')), 3500));
  event.respondWith(Promise.race([fresh, slow]).catch(() => fromCache().then((hit) => hit || fresh)));
});
