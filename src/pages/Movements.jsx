import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
const dt = s => new Date(s).toLocaleString('id-ID')
export default function Movements() {
  const [tab, setTab] = useState('transfer'), [tr, setTr] = useState([]), [st, setSt] = useState([]), [err, setErr] = useState('')
  useEffect(() => { (async () => {
    const a = await supabase.from('asset_transfers').select('*,assets(id,code,name),from_loc:locations!asset_transfers_from_location_id_fkey(name),to_loc:locations!asset_transfers_to_location_id_fkey(name),profiles(full_name)').order('created_at', { ascending: false }).limit(200)
    const b = await supabase.from('stock_movements').select('*,assets(id,code,name),profiles(full_name)').order('created_at', { ascending: false }).limit(200)
    if (a.error || b.error) return setErr((a.error || b.error).message)
    setTr(a.data); setSt(b.data)
  })() }, [])
  const A = ({ a }) => a ? <Link to={`/assets/${a.id}`} className="text-brand font-semibold">{a.code}</Link> : '-'
  const tabBtn = (k, l) => <button className={tab === k ? 'btn' : 'btn2'} onClick={() => setTab(k)}>{l}</button>
  if (err) return <div className="card text-bad">Gagal memuat riwayat: {err}</div>
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Riwayat Pergerakan</h1>
      <div className="flex gap-2">{tabBtn('transfer', 'Perpindahan Lokasi')}{tabBtn('stock', 'Perubahan Stok')}</div>
      <div className="card p-0 overflow-x-auto">{tab === 'transfer' ?
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Aset', 'Nama', 'Dari', 'Ke', 'Alasan', 'Oleh'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{tr.map(r => <tr key={r.id}><td className="td">{dt(r.created_at)}</td><td className="td"><A a={r.assets} /></td><td className="td">{r.assets?.name}</td><td className="td">{r.from_loc?.name || '-'}</td><td className="td">{r.to_loc?.name}</td><td className="td whitespace-normal">{r.reason}</td><td className="td">{r.profiles?.full_name || '-'}</td></tr>)}
            {!tr.length && <tr><td className="td text-mute" colSpan={7}>Belum ada perpindahan aset. Buka detail aset lalu klik Pindahkan.</td></tr>}</tbody></table> :
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Aset', 'Nama', 'Jenis', 'Perubahan', 'Sesudah', 'Alasan', 'Oleh'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{st.map(r => <tr key={r.id}><td className="td">{dt(r.created_at)}</td><td className="td"><A a={r.assets} /></td><td className="td">{r.assets?.name}</td><td className="td">{r.movement_type}</td><td className="td">{r.delta > 0 ? '+' : ''}{r.delta}</td><td className="td">{r.qty_after}</td><td className="td whitespace-normal">{r.reason}</td><td className="td">{r.profiles?.full_name || '-'}</td></tr>)}
            {!st.length && <tr><td className="td text-mute" colSpan={8}>Belum ada perubahan stok.</td></tr>}</tbody></table>}</div>
    </div>)
}
