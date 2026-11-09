import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { AddForm, StockForm } from './Assets'
const BADGE = { Tersedia: 'bg-green-50 text-ok', 'Dalam Perawatan': 'bg-amber-50 text-amber-700', Rusak: 'bg-red-50 text-bad' }
export default function AssetDetail() {
  const { id } = useParams(), { canWrite } = useAuth()
  const [a, setA] = useState(null), [moves, setMoves] = useState([]), [ref, setRef] = useState({ cats: [], types: [], locs: [], deps: [] })
  const [modal, setModal] = useState(null), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  async function load() {
    const r = await supabase.from('assets').select('*,asset_types(name,categories(name)),locations(name),departments(name)').eq('id', id).is('deleted_at', null).maybeSingle()
    if (r.error) return setErr(r.error.message)
    if (!r.data) return setErr('Aset tidak ditemukan.')
    setA(r.data)
    const [m, c, t, l, d] = await Promise.all([
      supabase.from('stock_movements').select('*,profiles(full_name)').eq('asset_id', id).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'), supabase.from('asset_types').select('*').order('name'),
      supabase.from('locations').select('*').order('name'), supabase.from('departments').select('*').order('name')])
    setMoves(m.data || []); setRef({ cats: c.data || [], types: t.data || [], locs: l.data || [], deps: d.data || [] })
  }
  useEffect(() => { load() }, [id])
  const done = m => { setModal(null); setMsg(m); setTimeout(() => setMsg(''), 4000); load() }
  if (err) return <div className="card text-bad">{err} <Link to="/assets" className="text-brand font-semibold">Kembali</Link></div>
  if (!a) return <div className="text-mute">Memuat...</div>
  const info = [['Kode', a.code], ['Kategori', a.asset_types?.categories?.name], ['Jenis', a.asset_types?.name], ['Merek', a.brand], ['Model / spesifikasi', a.model],
    ['Quantity total', `${a.qty_total} ${a.unit}`], ['Sedang digunakan', a.qty_in_use], ['Tersedia', a.qty_available], ['Lokasi', a.locations?.name], ['Departemen', a.departments?.name],
    ['Kondisi', a.condition], ['Status', a.status], ['Tanggal pengadaan', a.procurement_date], ['Nilai perolehan', a.acquisition_value != null ? 'Rp ' + Number(a.acquisition_value).toLocaleString('id-ID') : ''], ['Penanggung jawab', a.responsible]]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Link to="/assets" className="btn2 flex items-center gap-2"><ArrowLeft size={16} />Kembali</Link>
        {canWrite && <button className="btn" onClick={() => setModal('stock')}>Ubah Stok</button>}
        {canWrite && <button className="btn2" onClick={() => setModal('edit')}>Edit Aset</button>}
      </div>
      {msg && <div className="px-4 py-2 rounded-xl text-white font-semibold bg-ok">{msg}</div>}
      <div className="card"><h1 className="text-xl font-extrabold mb-4">{a.name}</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{info.map(([k, v]) => <div key={k}><div className="text-xs font-bold text-mute">{k}</div>
          {k === 'Status' ? <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${BADGE[v]}`}>{v}</span> : <div className="font-semibold">{v ?? '-'}{v === '' && '-'}</div>}</div>)}</div></div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Perubahan Stok</h2>
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Jenis', 'Perubahan', 'Sebelum', 'Sesudah', 'Alasan', 'Oleh'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{moves.map(m => <tr key={m.id}><td className="td">{new Date(m.created_at).toLocaleString('id-ID')}</td><td className="td">{m.movement_type}</td>
            <td className="td">{m.delta > 0 ? '+' : ''}{m.delta}</td><td className="td">{m.qty_before}</td><td className="td">{m.qty_after}</td><td className="td whitespace-normal">{m.reason}</td><td className="td">{m.profiles?.full_name || '-'}</td></tr>)}
            {!moves.length && <tr><td className="td text-mute" colSpan={7}>Belum ada riwayat stok.</td></tr>}</tbody></table></div>
      {modal && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-xl max-h-[92vh] overflow-auto">
        <button className="float-right" onClick={() => setModal(null)} aria-label="Tutup">✕</button>
        {modal === 'stock' ? <StockForm a={a} done={done} /> : <AddForm ref_={ref} asset={a} done={done} />}</div></div>}
    </div>)
}
