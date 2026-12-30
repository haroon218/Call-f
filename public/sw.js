/* The part of the app that lives while it is closed: it shows notices, lets a call ring, and says when there is no connection. It keeps no data of the company. */
const KEPT = 'app-1', OFF = '/offline.html';
addEventListener('install', (e) => e.waitUntil(caches.open(KEPT).then((c) => c.addAll([OFF, '/icons/app-192.png'])).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== KEPT).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate' && e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request).catch(() => caches.match(OFF)));
});
addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { d = { title: 'Something new', body: 'Open the app to see it.' }; }
  const o = { body: d.body || '', tag: d.tag, icon: '/icons/app-192.png', badge: '/icons/badge.png', data: { path: d.path || '/', ring: d.ring || 0, no: d.no || '', till: d.ring ? Date.now() + (d.secs || 20) * 1000 : 0 } };
  if (d.ring) Object.assign(o, { requireInteraction: true, renotify: true, vibrate: [400, 200, 400, 200, 400, 1000, 400, 200, 400, 200, 400], actions: [{ action: 'answer', title: 'Answer' }, { action: 'no', title: 'Decline' }] });
  if (d.over) o.silent = true;
  if (typeof d.badge === 'number') navigator.setAppBadge?.(d.badge).catch(() => 0);
  e.waitUntil((async () => {
    await registration.showNotification(d.title || 'Something new', o);
    if (d.over) { await new Promise((r) => setTimeout(r, 5000)); (await registration.getNotifications({ tag: d.tag })).forEach((n) => n.data?.ring || n.close()); }
  })());
});
addEventListener('notificationclick', (e) => {
  const d = e.notification.data || {}; e.notification.close();
  if (e.action === 'no') { e.waitUntil(fetch('/api/app/refuse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: d.no }) }).catch(() => 0)); return; }
  const rings = d.ring && Date.now() < d.till, to = rings ? '/home?' + (e.action === 'answer' ? 'answer=' : 'ring=') + d.ring : d.path || '/';
  e.waitUntil((async () => {
    const l = await clients.matchAll({ type: 'window', includeUncontrolled: true }), w = l.find((c) => c.focused) || l.find((c) => c.visibilityState === 'visible') || l[0];
    if (!w) return clients.openWindow(to);
    w.postMessage(rings ? { answer: e.action === 'answer' ? d.ring : 0, ring: d.ring } : { path: to });
    return w.focus().catch(() => clients.openWindow(to));
  })());
});
addEventListener('pushsubscriptionchange', (e) => e.waitUntil((async () => {
  const old = e.oldSubscription; if (!old) return;
  const n = e.newSubscription || (await registration.pushManager.subscribe(old.options));
  await fetch('/api/app/moved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ old: old.endpoint, ...n.toJSON() }) });
})()));
