import { useState } from 'react'
import { Camera, ImageOff, Images, X } from 'lucide-react'
import { uploadAssetPhoto, removeAssetPhoto } from '../lib/photos'

// Foto aset ukuran penuh di layar (klik di mana saja untuk menutup).
export function Lightbox({ src, alt, onClose }) {
  return <div className="fixed inset-0 z-[60] bg-black/85 grid place-items-center p-4" onClick={onClose}>
    <button className="absolute top-4 right-4 text-white" aria-label="Tutup"><X size={28} /></button>
    <img src={src} alt={alt} className="max-h-[90vh] max-w-full rounded-xl object-contain" /></div>
}

// Kotak foto + tombol Unggah/Ganti/Hapus. onChange(pesan, isError) dipanggil setelah berubah.
export function PhotoManager({ asset, url, canWrite, onChange, className = 'h-56 w-full' }) {
  const [busy, setBusy] = useState(false), [zoom, setZoom] = useState(false)
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setBusy(true); const r = await uploadAssetPhoto(asset, f); setBusy(false)
    if (r.error || r.info) onChange(r.error || `Foto berhasil disimpan (diperkecil ${r.info})`, !!r.error)
  }
  async function del() {
    if (!window.confirm(`Hapus foto "${asset.name}"?`)) return
    setBusy(true); const err = await removeAssetPhoto(asset); setBusy(false)
    onChange(err || 'Foto dihapus', !!err)
  }
  return <div className="space-y-2">
    {asset.photo_path && url ? <img src={url} alt={asset.name} onClick={() => setZoom(true)} className={`${className} rounded-xl border border-line object-contain bg-page cursor-zoom-in`} />
      : <div className={`${className} rounded-xl bg-soft grid place-items-center text-mute text-sm`}><div className="text-center">{asset.photo_path ? 'Memuat foto...' : <><ImageOff className="mx-auto mb-1" size={28} />Belum ada foto</>}</div></div>}
    {canWrite && <div className="flex flex-wrap gap-2">
      {busy ? <span className="btn2 !py-1.5 text-sm opacity-60">Memperkecil & mengunggah...</span> : <>
        <label className="btn !py-1.5 text-sm cursor-pointer flex items-center gap-2"><Camera size={16} />{asset.photo_path ? 'Ambil foto baru' : 'Ambil foto'}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} /></label>
        <label className="btn2 !py-1.5 text-sm cursor-pointer flex items-center gap-2"><Images size={16} />Pilih dari galeri
          <input type="file" accept="image/*" className="hidden" onChange={pick} /></label></>}
      {asset.photo_path && <button className="btn2 !py-1.5 text-sm !text-bad" disabled={busy} onClick={del}>Hapus foto</button>}</div>}
    {zoom && <Lightbox src={url} alt={asset.name} onClose={() => setZoom(false)} />}
  </div>
}
