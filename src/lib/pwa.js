// Pendaftaran service worker + penangkap event instal (dipakai tombol "Instal Aplikasi").
let deferred = null
const subs = new Set()
const emit = () => subs.forEach(f => f())

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const canPrompt = () => !!deferred
export function onInstallChange(f) { subs.add(f); return () => subs.delete(f) }
export async function promptInstall() {
  if (!deferred) return false
  deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null; emit()
  return outcome === 'accepted'
}

export function setupPWA() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; emit() })
  window.addEventListener('appinstalled', () => { deferred = null; emit() })
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
  }
}
