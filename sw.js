// CALGAS Workforce service worker (14.0).
// The app shell is cached so the app opens offline and at once. The PDF
// reader (vendor/) and the fonts and logo are kept once fetched. Requests to
// the server are never cached. 13.x caches (face-scanning models, kiosk) are
// removed.
const CACHE_PREFIX = 'calgaswf-shell-';
const CACHE_VERSION = CACHE_PREFIX + 'v10';
const MEDIA_CACHE = 'calgaswf-static-v1';
const SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => (k.startsWith(CACHE_PREFIX) && k !== CACHE_VERSION) || k.startsWith('calgas-workforce-'))
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // The PDF reader, fonts, logo and ExcelJS change only with their file name: cache first.
  if ((url.origin === location.origin && /\/(vendor|fonts|logo|icons)\//.test(url.pathname)) || url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(caches.open(MEDIA_CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin === location.origin) {
    // Network first for the page (so a new version arrives), cache as fallback.
    e.respondWith(fetch(req).then(res => {
      if (res.ok) caches.open(CACHE_VERSION).then(c => c.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
  }
});

// ---- Notifications ----
// The server sends an empty push (nothing to decrypt); this worker then asks
// the server (whose address the page keeps in PUSH_CACHE) for the newest
// unread notification, naming this device by its push address, and shows it.
// If that fails, a plain line shows instead. Open pages are told, so their
// bell catches up.
const PUSH_CACHE = 'calgas-wf-push';
const ICON = new URL('icons/icon-192.png', self.registration.scope).href;
const BADGE = new URL('icons/badge-96.png', self.registration.scope).href;

async function latestNotification() {
  const cache = await caches.open(PUSH_CACHE);
  const saved = await cache.match(new URL('__push_session', self.registration.scope).href);
  if (!saved) return null;
  const cfg = await saved.json();
  const sub = await self.registration.pushManager.getSubscription();
  if (!cfg || !cfg.url || !sub) return null;
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'pushPeek', params: { endpoint: sub.endpoint } })
  });
  const json = await res.json();
  return json && json.ok ? json : null;
}

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let title = 'CALGAS Workforce', options = { body: 'Something needs a look. Open the app to see it.', icon: ICON, badge: BADGE, tag: 'wf-notification', data: {} };
    try {
      const d = await latestNotification();
      const n = d && d.items && d.items[0];
      if (n) {
        title = n.Title;
        options = {
          body: n.Body + (d.unread > 1 ? '\n(' + (d.unread - 1) + ' more unread)' : ''),
          icon: ICON, badge: BADGE, tag: n.ID, timestamp: Number(n.Created_At) || Date.now(),
          data: { link: n.Link || '', id: n.ID }
        };
        if (self.navigator && self.navigator.setAppBadge) self.navigator.setAppBadge(d.unread).catch(() => {});
      }
    } catch (err) { /* show the plain line */ }
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.filter((c) => c.url.indexOf(self.registration.scope) === 0).forEach((c) => c.postMessage({ type: 'notif' }));
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const here = open.filter((c) => c.url.indexOf(self.registration.scope) === 0)[0];
    if (here) {
      await here.focus();
      if (data.link) here.postMessage({ type: 'open-notif', link: data.link, id: data.id });
      return;
    }
    const url = new URL('./', self.registration.scope);
    if (data.link) url.hash = 'notif=' + encodeURIComponent(data.link) + '&id=' + encodeURIComponent(data.id || '');
    await self.clients.openWindow(url.href);
  })());
});
