import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import Barcode from '../components/Barcode'
const NONE = '__none__'
export default function Labels() {
  const { canWrite } = useAuth(), [params] = useSearchParams()
  const [rows, setRows] = useState([]), [sel, setSel] = useState(new Set()), [q, setQ] = useState(''), [loc, setLoc] = useState(''), [cat, setCat] = useState(''), [err, setErr] = useState('')
  useEffect(() => { (async () => {
    const { data, error } = await supabase.from('assets').select('id,code,name,qty_total,unit,location_id,locations(name),asset_types(categories(name))').is('deleted_at', null).order('code')
    if (error) return setErr(error.message)
    setRows(data); const ids = (params.get('ids') || '').split(',').filter(Boolean).map(Number); if (ids.length) setSel(new Set(ids))
  })() }, [])
  if (!canWrite) return <div className="card">Cetak label hanya untuk Administrator dan Staff.</div>
  const locName = a => a.locations?.name || 'Tanpa lokasi', catName = a => a.asset_types?.categories?.name || '-'
  const locs = [...new Map(rows.map(a => [a.location_id ?? NONE, locName(a)])).entries()].sort((x, y) => x[1].localeCompare(y[1]))
  const cats = [...new Set(rows.map(catName))].sort()
  const list = rows.filter(a => (a.code + a.name).toLowerCase().includes(q.toLowerCase()) && (!loc || String(a.location_id ?? NONE) === loc) && (!cat || catName(a) === cat))
  const chosen = rows.filter(a => sel.has(a.id)).sort((a, b) => locName(a).localeCompare(locName(b)) || a.code.localeCompare(b.code))
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const selInList = list.filter(a => sel.has(a.id)).length
  return (
    <div className="space-y-4">
      <div className="no-print space-y-3"><h1 className="text-xl font-extrabold">Cetak Label Barcode</h1>
        <p className="text-sm text-mute">Pilih ruangan untuk menampilkan hanya barang di ruangan itu, lalu klik Pilih semua hasil. Satu label dicetak untuk setiap catatan barang, berapa pun jumlah unitnya.</p>
        <div className="flex flex-wrap gap-2">
          <select className="inp w-auto" value={loc} onChange={e => setLoc(e.target.value)} aria-label="Filter ruangan"><option value="">Semua ruangan</option>{locs.map(([id, n]) => <option key={id} value={id}>{n} ({rows.filter(a => String(a.location_id ?? NONE) === String(id)).length})</option>)}</select>
          <select className="inp w-auto" value={cat} onChange={e => setCat(e.target.value)} aria-label="Filter kategori"><option value="">Semua kategori</option>{cats.map(c => <option key={c}>{c}</option>)}</select>
          <input className="inp w-auto" placeholder="Cari kode atau nama..." value={q} onChange={e => setQ(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn2" onClick={() => setSel(new Set([...sel, ...list.map(a => a.id)]))}>Pilih semua hasil ({list.length})</button>
          <button className="btn2" onClick={() => setSel(new Set([...sel].filter(id => !list.some(a => a.id === id))))}>Batalkan pilihan hasil ini</button>
          <button className="btn2" onClick={() => setSel(new Set())}>Kosongkan semua</button>
          <button className="btn" disabled={!chosen.length} onClick={() => window.print()}>Cetak {chosen.length} Label</button></div>
        <div className="text-sm text-mute">{list.length} barang sesuai filter · {selInList} terpilih di daftar ini · {chosen.length} label akan dicetak, diurutkan per ruangan</div>
        {err && <div className="text-bad">{err}</div>}
        <div className="card max-h-64 overflow-auto">{list.map(a => <label key={a.id} className="flex gap-2 py-1 text-sm"><input type="checkbox" checked={sel.has(a.id)} onChange={() => toggle(a.id)} />{a.code} · {a.name} · {a.qty_total} {a.unit} · <span className="text-mute">{locName(a)}</span></label>)}
          {!list.length && <span className="text-mute text-sm">Tidak ada barang yang sesuai.</span>}</div></div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{chosen.map(a => <div key={a.id} className="border border-dashed border-mute rounded-lg p-3 bg-white text-center break-inside-avoid">
        <div className="font-bold text-sm truncate">{a.name}</div><div className="flex justify-center"><Barcode value={a.code} /></div><div className="text-xs text-mute">{locName(a)} · {a.qty_total} {a.unit}</div></div>)}</div>
    </div>)
}
