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

// Perkecil foto (maks 1600px, JPEG) agar upload dari HP cepat dan hemat penyimpanan.
async function shrink(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f
  try {
    const bmp = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    if (s === 1 && f.size < 800 * 1024) return f
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82))
    return b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f
  } catch { return f }
}

// Unggah/ganti foto aset. Mengembalikan pesan error (string) atau '' bila berhasil.
export async function uploadAssetPhoto(asset, file) {
  if (!file) return ''
  if (!file.type.startsWith('image/')) return 'File harus berupa gambar.'
  const f = await shrink(file)
  if (f.size > 5 * 1024 * 1024) return 'Ukuran foto maksimal 5 MB.'
  const path = `${asset.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const up = await supabase.storage.from(BUCKET).upload(path, f, { contentType: f.type })
  if (up.error) return 'Gagal mengunggah: ' + up.error.message
  const { error } = await supabase.from('assets').update({ photo_path: path }).eq('id', asset.id)
  if (error) { await supabase.storage.from(BUCKET).remove([path]); return 'Gagal menyimpan foto: ' + error.message }
  if (asset.photo_path) supabase.storage.from(BUCKET).remove([asset.photo_path]).then(() => {}, () => {})
  return ''
}

export async function removeAssetPhoto(asset) {
  const { error } = await supabase.from('assets').update({ photo_path: null }).eq('id', asset.id)
  if (error) return 'Gagal menghapus foto: ' + error.message
  supabase.storage.from(BUCKET).remove([asset.photo_path]).then(() => {}, () => {})
  return ''
}
