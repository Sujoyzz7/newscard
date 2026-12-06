/* NewsCard Studio — app shell cache so the editor opens fast and works offline. */
const V = 'ncs-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
const FONT_HOSTS = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const timeout = ms => new Promise(r => setTimeout(() => r(null), ms));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  let url;
  try { url = new URL(r.url); } catch { return; }

  // Google Fonts: cache first so the second visit paints with real type instantly.
  if (FONT_HOSTS.test(url.hostname)) {
    e.respondWith(
      caches.match(r).then(hit => hit || fetch(r).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
        return res;
      }).catch(() => hit))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Navigations: cached shell answered at once when the network is slow, fresh copy kept in the background.
  if (r.mode === 'navigate') {
    const cached = caches.match('./index.html');
    const net = fetch(r).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => null);
    e.respondWith(
      Promise.race([net, timeout(2200)])
        .then(res => res || cached)
        .then(res => res || net)
    );
    return;
  }

  // Static assets: cache first, refresh in the background.
  e.respondWith(
    caches.match(r).then(hit => {
      const net = fetch(r).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(V).then(c => c.put(r, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
