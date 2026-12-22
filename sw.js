// Runs in the background so notifications can arrive while Momma is closed. It keeps no copies of anything.
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('push', e => {
  let note = {};
  try { note = e.data.json(); } catch {}
  e.waitUntil(Promise.all([
    registration.showNotification(note.title ?? 'Momma', { body: note.body ?? 'Time for today’s picture.', icon: 'icons/app-192.png', tag: 'momma' }),
    note.badge ? navigator.setAppBadge?.(note.badge).catch(() => {}) : null,
  ]));
});

addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(open => open[0] ? open[0].focus() : clients.openWindow('./')));
});
