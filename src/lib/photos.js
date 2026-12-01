import { supabase } from './supabase'
const BUCKET = 'asset-photos', cache = new Map()

// URL bertanda tangan (bucket privat) untuk banyak foto sekaligus; di-cache 50 menit.
export async function photoUrls(paths) {
  const now = Date.now(), need = [...new Set(paths.filter(p => p && !(cache.get(p)?.exp > now)))]
  if (need.length) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(need, 3600)
    ;(data || []).forEach(d => d.signedUrl && cache.set(d.path, { url: d.signedUrl, exp: now + 50 * 60 * 1000 }))
  }
  return Object.fromEntries(paths.filter(p => cache.has(p)).map(p => [p, cache.get(p).url]))
}

// Foto HP (biasanya 3–8 MB) diperkecil otomatis sebelum diunggah:
// foto utama maks 1280px dengan target ±250 KB, plus thumbnail 240px (±15 KB) untuk daftar aset.
const MAX = 1280, TARGET = 250 * 1024, THUMB = 240
export const thumbPath = p => p + '.thumb.jpg'
const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q))
function draw(bmp, max) {
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height)
  return c
}
async function compress(f) {
  let bmp
  try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { return null }
  const c = draw(bmp, MAX); let q = 0.8, main = await toBlob(c, q)
  while (main && main.size > TARGET && q > 0.45) { q -= 0.1; main = await toBlob(c, q) }
  const thumb = await toBlob(draw(bmp, THUMB), 0.7); bmp.close?.()
  return main && { main, thumb }
}
const kb = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB' : Math.round(n / 1024) + ' KB'

// Unggah/ganti foto aset. Mengembalikan { error } atau { info } (ringkasan ukuran sebelum → sesudah).
export async function uploadAssetPhoto(asset, file) {
  if (!file) return {}
  if (file.type && !file.type.startsWith('image/')) return { error: 'File harus berupa gambar.' }
  const z = await compress(file)
  if (!z && file.size > 5 * 1024 * 1024) return { error: 'Foto tidak bisa diperkecil otomatis dan ukurannya lebih dari 5 MB. Coba ambil ulang dengan kamera biasa (format JPG).' }
  const body = z?.main || file, path = `${asset.id}/${Date.now()}.${z ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')}`
  const st = supabase.storage.from(BUCKET), up = await st.upload(path, body, { contentType: z ? 'image/jpeg' : file.type, cacheControl: '31536000' })
  if (up.error) return { error: 'Gagal mengunggah: ' + up.error.message }
  if (z?.thumb) await st.upload(thumbPath(path), z.thumb, { contentType: 'image/jpeg', cacheControl: '31536000' })
  const { error } = await supabase.from('assets').update({ photo_path: path }).eq('id', asset.id)
  if (error) { await st.remove([path, thumbPath(path)]); return { error: 'Gagal menyimpan foto: ' + error.message } }
  if (asset.photo_path) st.remove([asset.photo_path, thumbPath(asset.photo_path)]).then(() => {}, () => {})
  return { info: `${kb(file.size)} → ${kb(body.size)}` }
}

// Thumbnail untuk daftar; foto lama tanpa thumbnail memakai foto utamanya.
export async function thumbUrls(paths) {
  const u = await photoUrls(paths.map(thumbPath)), miss = paths.filter(p => !u[thumbPath(p)])
  const full = miss.length ? await photoUrls(miss) : {}
  return Object.fromEntries(paths.map(p => [p, u[thumbPath(p)] || full[p]]).filter(([, v]) => v))
}

export async function removeAssetPhoto(asset) {
  const { error } = await supabase.from('assets').update({ photo_path: null }).eq('id', asset.id)
  if (error) return 'Gagal menghapus foto: ' + error.message
  supabase.storage.from(BUCKET).remove([asset.photo_path, thumbPath(asset.photo_path)]).then(() => {}, () => {})
  return ''
}
