// Service worker JAKKON AMS: membuat aplikasi bisa diinstal dan membuka tampilan dasar saat offline.
// Data Supabase dan request non-GET tidak pernah di-cache.
const CACHE = 'jakkon-ams-v3'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/logo-jakkon.png', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  // Halaman: selalu coba jaringan dulu supaya versi terbaru langsung tampil, cadangan dari cache.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)); return res
    }).catch(() => caches.match('/index.html')))
    return
  }

  // File build (nama ber-hash) dan gambar: cache dulu, lalu jaringan.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.endsWith('.png')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
      return res
    })))
  }
})
