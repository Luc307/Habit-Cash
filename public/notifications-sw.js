self.addEventListener('push', event => {
  if (!event.data) return;
  const { title, body, key, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag: key,
    icon: '/icon-192.png',
    data: { url },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const requested = new URL(event.notification.data?.url || '/competitive', self.location.origin);
    const url = requested.origin === self.location.origin ? requested.href : self.location.origin;
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find(client => new URL(client.url).origin === self.location.origin);
    if (tab) {
      const navigated = await tab.navigate(url);
      if (navigated) { await navigated.focus(); return; }
    }
    await self.clients.openWindow(url);
  })());
});
