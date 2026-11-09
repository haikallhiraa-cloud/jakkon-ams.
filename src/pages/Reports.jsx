import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { exportCSV } from '../lib/export'
const TYPES = ['Total aset', 'Per kategori', 'Quantity', 'Per lokasi', 'Kondisi aset', 'Quality Check', 'Maintenance', 'Perubahan stok', 'Aset rusak']
async function build(t, from, to) {
  const inR = d => (!from && !to) || (d && (!from || d >= from) && (!to || d <= to))
  if (t === 'Quality Check') {
    const { data, error } = await supabase.from('quality_checks').select('*,assets(code,name),quality_check_items(passed)').order('checked_at', { ascending: false }); if (error) throw error
    return data.filter(r => inR(r.checked_at)).map(r => ({ Tanggal: r.checked_at, Kode: r.assets?.code, Aset: r.assets?.name, Pemeriksa: r.inspector, Hasil: r.result, 'Checklist baik': `${r.quality_check_items.filter(i => i.passed).length}/${r.quality_check_items.length}`, Catatan: r.notes }))
  }
  if (t === 'Maintenance') {
    const { data, error } = await supabase.from('maintenance').select('*,assets(code,name)').order('start_date', { ascending: false }); if (error) throw error
    return data.filter(r => inR(r.start_date)).map(r => ({ Mulai: r.start_date, Selesai: r.end_date, Kode: r.assets?.code, Aset: r.assets?.name, Kerusakan: r.damage, Tindakan: r.action, 'Biaya (Rp)': r.cost, Status: r.status }))
  }
  if (t === 'Perubahan stok') {
    const { data, error } = await supabase.from('stock_movements').select('*,assets(code,name),profiles(full_name)').order('created_at', { ascending: false }).limit(2000); if (error) throw error
    return data.filter(r => inR(r.created_at.slice(0, 10))).map(r => ({ Tanggal: new Date(r.created_at).toLocaleString('id-ID'), Kode: r.assets?.code, Aset: r.assets?.name, Jenis: r.movement_type, Perubahan: r.delta, Sebelum: r.qty_before, Sesudah: r.qty_after, Alasan: r.reason, Oleh: r.profiles?.full_name }))
  }
  const { data, error } = await supabase.from('assets').select('*,asset_types(name,categories(name)),locations(name)').is('deleted_at', null).order('code'); if (error) throw error
  const L = data.filter(a => inR(a.procurement_date)), cat = a => a.asset_types?.categories?.name || '-'
  const grp = (f, label) => Object.entries(L.reduce((o, a) => { const k = f(a) || '-', x = o[k] || (o[k] = { n: 0, q: 0, v: 0 }); x.n++; x.q += a.qty_total; x.v += a.qty_available; return o }, {})).map(([k, x]) => ({ [label]: k, 'Jumlah item': x.n, 'Total quantity': x.q, Tersedia: x.v }))
  if (t === 'Per kategori') return grp(cat, 'Kategori')
  if (t === 'Per lokasi') return grp(a => a.locations?.name, 'Lokasi')
  if (t === 'Kondisi aset') return grp(a => a.condition, 'Kondisi')
  if (t === 'Quantity') return L.map(a => ({ Kode: a.code, Nama: a.name, Total: a.qty_total, Digunakan: a.qty_in_use, Tersedia: a.qty_available, Satuan: a.unit }))
  const full = a => ({ Kode: a.code, Nama: a.name, Kategori: cat(a), Jenis: a.asset_types?.name, Merek: a.brand, Quantity: a.qty_total, Tersedia: a.qty_available, Lokasi: a.locations?.name, Kondisi: a.condition, Status: a.status, Pengadaan: a.procurement_date, 'Nilai (Rp)': a.acquisition_value })
  return (t === 'Aset rusak' ? L.filter(a => a.status === 'Rusak' || a.condition.startsWith('Rusak')) : L).map(full)
}
export default function Reports() {
  const [t, setT] = useState(TYPES[0]), [from, setFrom] = useState(''), [to, setTo] = useState(''), [rows, setRows] = useState(null), [err, setErr] = useState('')
  useEffect(() => { setRows(null); setErr(''); build(t, from, to).then(setRows).catch(e => setErr(e.message)) }, [t, from, to])
  const h = rows?.[0] ? Object.keys(rows[0]) : []
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Reports</h1>
      <div className="flex flex-wrap gap-2 items-center no-print">
        <select className="inp w-auto" value={t} onChange={e => setT(e.target.value)}>{TYPES.map(x => <option key={x}>{x}</option>)}</select>
        <input className="inp w-auto" type="date" value={from} onChange={e => setFrom(e.target.value)} aria-label="Dari tanggal" /><span className="text-mute">s/d</span>
        <input className="inp w-auto" type="date" value={to} onChange={e => setTo(e.target.value)} aria-label="Sampai tanggal" />
        <button className="btn2" onClick={() => exportCSV(rows || [], t) || setErr('Tidak ada data untuk diexport.')}>Export Excel</button>
        <button className="btn2" onClick={() => window.print()}>Export PDF</button></div>
      {err && <div className="card text-bad">{err}</div>}
      <div className="card p-0 overflow-x-auto"><div className="px-5 pt-4 font-bold">Laporan {t}{(from || to) && ` (${from || '...'} s/d ${to || '...'})`}</div>
        {rows ? <table className="w-full text-sm mt-2"><thead><tr>{h.map(k => <th key={k} className="th">{k}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{h.map(k => <td key={k} className="td">{String(r[k] ?? '')}</td>)}</tr>)}
            {!rows.length && <tr><td className="td text-mute">Tidak ada data pada periode ini.</td></tr>}</tbody></table> : !err && <div className="p-5 text-mute">Memuat...</div>}</div>
    </div>)
}
