/* Vidari: avisos no celular (28/12). Entra junto do service worker do app. */
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = {}
  }
  e.waitUntil(self.registration.showNotification(d.title || 'Vidari', { body: d.body || '', tag: d.key || undefined, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', lang: 'pt-BR', data: { url: d.url || '/' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const path = String((e.notification.data && e.notification.data.url) || '/')
  // só endereços de dentro do app
  const url = new URL(path.startsWith('/') && !path.startsWith('//') ? path : '/', self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const open = list.find((c) => 'focus' in c)
      if (!open) return self.clients.openWindow(url)
      await open.focus()
      return open.navigate(url).catch(() => self.clients.openWindow(url))
    }),
  )
})
