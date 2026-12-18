// スマホの中に保存したもので起動するための仕組み。
// ・2回目以降は、保存しておいたものをすぐに表示する（サーバーの返事を待たない）。
// ・電波があれば、新しい版が出ていないかを裏で確かめて保存し直す。
//   直した版は「その次に開いたとき」から使われる。
// ・電波がなくても、保存したもので普通に動く。
const PREFIX = 'multi-roulette-';
const CACHE = PREFIX + 'v1';
const SHELL = ['./', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// サーバーに新しい版がないかを確かめ、あれば保存し直す
function refresh(cache, req) {
  return fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }))
    .then((res) => {
      if (res.ok && !res.redirected) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = (await cache.match(req, { ignoreSearch: true }))
      || (req.mode === 'navigate' ? await cache.match('./') : undefined);

    if (saved) {
      e.waitUntil(refresh(cache, req));
      return saved;
    }
    const fresh = await refresh(cache, req);
    return fresh || Response.error();
  })());
});
