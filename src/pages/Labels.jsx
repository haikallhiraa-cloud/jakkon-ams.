import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import Barcode from '../components/Barcode'
export default function Labels() {
  const { canWrite } = useAuth(), [params] = useSearchParams()
  const [rows, setRows] = useState([]), [sel, setSel] = useState(new Set()), [q, setQ] = useState(''), [err, setErr] = useState('')
  useEffect(() => { (async () => {
    const { data, error } = await supabase.from('assets').select('id,code,name,locations(name)').is('deleted_at', null).order('code')
    if (error) return setErr(error.message)
    setRows(data); const ids = (params.get('ids') || '').split(',').filter(Boolean).map(Number); if (ids.length) setSel(new Set(ids))
  })() }, [])
  if (!canWrite) return <div className="card">Cetak label hanya untuk Administrator dan Staff.</div>
  const list = rows.filter(a => (a.code + a.name).toLowerCase().includes(q.toLowerCase())), chosen = rows.filter(a => sel.has(a.id))
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  return (
    <div className="space-y-4">
      <div className="no-print space-y-3"><h1 className="text-xl font-extrabold">Cetak Label Barcode</h1>
        <div className="flex flex-wrap gap-2"><input className="inp w-auto" placeholder="Cari aset..." value={q} onChange={e => setQ(e.target.value)} />
          <button className="btn2" onClick={() => setSel(new Set([...sel, ...list.map(a => a.id)]))}>Pilih semua hasil</button><button className="btn2" onClick={() => setSel(new Set())}>Kosongkan</button>
          <button className="btn" disabled={!chosen.length} onClick={() => window.print()}>Cetak {chosen.length} Label</button></div>
        {err && <div className="text-bad">{err}</div>}
        <div className="card max-h-64 overflow-auto">{list.map(a => <label key={a.id} className="flex gap-2 py-1 text-sm"><input type="checkbox" checked={sel.has(a.id)} onChange={() => toggle(a.id)} />{a.code} · {a.name}</label>)}
          {!list.length && <span className="text-mute text-sm">Tidak ada aset.</span>}</div></div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{chosen.map(a => <div key={a.id} className="border border-dashed border-mute rounded-lg p-3 bg-white text-center break-inside-avoid">
        <div className="font-bold text-sm truncate">{a.name}</div><div className="flex justify-center"><Barcode value={a.code} /></div><div className="text-xs text-mute">{a.locations?.name || ''}</div></div>)}</div>
    </div>)
}
