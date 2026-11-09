import { useState } from 'react'
import { supabase } from '../lib/supabase'
export default function QCDetail({ items }) {
  const [open, setOpen] = useState(false), [urls, setUrls] = useState({})
  async function show() {
    setOpen(true)
    const paths = items.map(i => i.photo_path).filter(Boolean)
    if (!paths.length) return
    const { data } = await supabase.storage.from('qc-evidence').createSignedUrls(paths, 3600)
    setUrls(Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl])))
  }
  return (
    <>
      <span>{items.filter(i => i.passed).length}/{items.length} baik</span>
      <button className="text-brand font-semibold ml-2" onClick={show}>Detail</button>
      {open && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[92vh] overflow-auto whitespace-normal">
        <button className="float-right" onClick={() => setOpen(false)} aria-label="Tutup">✕</button>
        <h2 className="font-bold text-lg mb-3">Detail Checklist</h2>
        {items.map(i => <div key={i.item} className="py-2 border-b border-line flex gap-3 items-center">
          <div className="flex-1"><div className="font-semibold">{i.item}</div><div className={i.passed ? 'text-ok text-sm' : 'text-bad text-sm'}>{i.passed ? 'Baik' : 'Bermasalah'}</div></div>
          {i.photo_path && (urls[i.photo_path] ? <a href={urls[i.photo_path]} target="_blank" rel="noreferrer"><img src={urls[i.photo_path]} alt={`Foto ${i.item}`} className="h-16 w-16 rounded-lg object-cover border border-line" /></a> : <span className="text-xs text-mute">Memuat foto...</span>)}</div>)}
      </div></div>}
    </>)
}
