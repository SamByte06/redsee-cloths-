self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'New Order — REDSEE STORE',
    body: 'A customer just placed an order.',
    url: '/admin/orders',
    tag: 'redsee-order',
  };

  try {
    const parsed = event.data.json();
    payload = { ...payload, ...parsed };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      requireInteraction: true,
      tag: payload.tag || 'redsee-order',
      data: { url: payload.url || '/admin/orders' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/admin/orders';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const isAdminTarget = targetUrl.startsWith('/admin');
      for (const client of clientList) {
        const matches = isAdminTarget
          ? client.url.includes('/admin')
          : client.url.startsWith(self.location.origin);
        if ('focus' in client && matches) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
