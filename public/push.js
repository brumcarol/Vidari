/* Vidari: avisos no celular (28/12). Entra junto do service worker do app. */
/* o aviso de remédio traz dois botões (31/12); quem marca é o app, ao abrir */
const med = (key) => (/^remedio:/.test(key || '') ? { requireInteraction: true, actions: [{ action: 'tomei', title: 'Tomei' }, { action: 'adiar', title: 'Daqui a pouco' }] } : {})
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = {}
  }
  e.waitUntil(self.registration.showNotification(d.title || 'Vidari', { body: d.body || '', tag: d.key || undefined, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', lang: 'pt-BR', ...med(d.key), data: { url: d.url || '/', key: d.key || '' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const data = e.notification.data || {}
  const path = e.action === 'tomei' || e.action === 'adiar' ? `/pilares/saude/remedios?${e.action}=${encodeURIComponent(data.key || '')}` : String(data.url || '/')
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
