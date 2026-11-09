import { useState } from 'react'
export default function NameModal({ title, initial = '', onSave, onClose }) {
  const [v, setV] = useState(initial), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!v.trim()) return setErr('Nama wajib diisi.')
    setBusy(true); const m = await onSave(v.trim()); setBusy(false)
    m ? setErr(m) : onClose()
  }
  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50">
      <form onSubmit={submit} className="bg-white rounded-2xl p-5 w-full max-w-sm">
        <h2 className="font-bold text-lg mb-3">{title}</h2>
        <input className="inp" autoFocus value={v} onChange={e => setV(e.target.value)} />
        {err && <div className="text-bad text-sm mt-2">{err}</div>}
        <div className="flex justify-end gap-2 mt-4"><button type="button" className="btn2" onClick={onClose}>Batal</button><button className="btn" disabled={busy}>Simpan</button></div>
      </form>
    </div>)
}
