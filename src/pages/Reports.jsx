import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { exportXLSX } from '../lib/xlsx'
import { photoUrls, thumbUrls } from '../lib/photos'
import { Lightbox } from '../components/AssetPhoto'
const PHOTO_TYPES = ['Total aset', 'Quantity', 'Aset rusak', 'Maintenance']
const TYPES = ['Total aset', 'Per kategori', 'Quantity', 'Per lokasi', 'Kondisi aset', 'Maintenance', 'Perubahan stok', 'Aset rusak']
async function build(t, from, to, loc) {
  const inR = d => (!from && !to) || (d && (!from || d >= from) && (!to || d <= to))
  const inL = id => !loc || String(id) === String(loc)
  if (t === 'Maintenance') {
    const { data, error } = await supabase.from('maintenance').select('*,assets(code,name,location_id,photo_path)').order('start_date', { ascending: false }); if (error) throw error
    return data.filter(r => inR(r.start_date) && inL(r.assets?.location_id)).map(r => ({ _photo: r.assets?.photo_path || '', Mulai: r.start_date, Selesai: r.end_date, Kode: r.assets?.code, Aset: r.assets?.name, Kerusakan: r.damage, Tindakan: r.action, 'Biaya (Rp)': r.cost, Status: r.status }))
  }
  if (t === 'Perubahan stok') {
    const { data, error } = await supabase.from('stock_movements').select('*,assets(code,name,location_id),profiles(full_name)').order('created_at', { ascending: false }).limit(2000); if (error) throw error
    return data.filter(r => inR(r.created_at.slice(0, 10)) && inL(r.assets?.location_id)).map(r => ({ Tanggal: new Date(r.created_at).toLocaleString('id-ID'), Kode: r.assets?.code, Aset: r.assets?.name, Jenis: r.movement_type, Perubahan: r.delta, Sebelum: r.qty_before, Sesudah: r.qty_after, Alasan: r.reason, Oleh: r.profiles?.full_name }))
  }
  const { data, error } = await supabase.from('assets').select('*,asset_types(name,categories(name)),locations(name)').is('deleted_at', null).order('code'); if (error) throw error
  const L = data.filter(a => inR(a.procurement_date) && inL(a.location_id)), cat = a => a.asset_types?.categories?.name || '-'
  const grp = (f, label) => Object.entries(L.reduce((o, a) => { const k = f(a) || '-', x = o[k] || (o[k] = { n: 0, q: 0, v: 0 }); x.n++; x.q += a.qty_total; x.v += a.qty_available; return o }, {})).map(([k, x]) => ({ [label]: k, 'Jumlah item': x.n, 'Total quantity': x.q, Tersedia: x.v }))
  if (t === 'Per kategori') return grp(cat, 'Kategori')
  if (t === 'Per lokasi') return grp(a => a.locations?.name, 'Lokasi')
  if (t === 'Kondisi aset') return grp(a => a.condition, 'Kondisi')
  if (t === 'Quantity') return L.map(a => ({ _photo: a.photo_path || '', Kode: a.code, Nama: a.name, Total: a.qty_total, Digunakan: a.qty_in_use, Tersedia: a.qty_available, Satuan: a.unit }))
  const full = a => ({ _photo: a.photo_path || '', Kode: a.code, Nama: a.name, Kategori: cat(a), Jenis: a.asset_types?.name, Merek: a.brand, Quantity: a.qty_total, Tersedia: a.qty_available, Lokasi: a.locations?.name, Kondisi: a.condition, Status: a.status, Pengadaan: a.procurement_date, 'Nilai (Rp)': a.acquisition_value })
  return (t === 'Aset rusak' ? L.filter(a => a.status === 'Rusak' || a.condition.startsWith('Rusak')) : L).map(full)
}
export default function Reports() {
  const [t, setT] = useState(TYPES[0]), [from, setFrom] = useState(''), [to, setTo] = useState(''), [rows, setRows] = useState(null), [err, setErr] = useState(''), [loc, setLoc] = useState(''), [locs, setLocs] = useState([])
  const [showPh, setShowPh] = useState(true), [thumbs, setThumbs] = useState({}), [big, setBig] = useState(null), [printing, setPrinting] = useState(false)
  useEffect(() => { supabase.from('locations').select('id,name').order('name').then(({ data }) => setLocs(data || [])) }, [])
  useEffect(() => { setRows(null); setErr(''); build(t, from, to, loc).then(setRows).catch(e => setErr(e.message)) }, [t, from, to, loc])
  const locName = locs.find(l => String(l.id) === String(loc))?.name, title = `${t}${locName ? ` - ${locName}` : ''}`
  const withPh = showPh && PHOTO_TYPES.includes(t) && rows?.length > 0
  const h = rows?.[0] ? Object.keys(rows[0]).filter(k => k[0] !== '_') : []
  const clean = () => (rows || []).map(r => Object.fromEntries(Object.entries(r).filter(([k]) => k[0] !== '_')))
  useEffect(() => {
    if (!withPh) return
    const ps = [...new Set(rows.map(r => r._photo).filter(p => p && !thumbs[p]))]
    ;(async () => { for (let i = 0; i < ps.length; i += 200) { const u = await thumbUrls(ps.slice(i, i + 200)); setThumbs(o => ({ ...o, ...u })) } })()
  }, [rows, withPh])
  async function zoom(r) { const u = await photoUrls([r._photo]); u[r._photo] && setBig({ src: u[r._photo], alt: r.Nama || r.Aset }) }
  // Tunggu semua foto selesai dimuat sebelum dialog cetak dibuka (maks 20 detik).
  async function printPdf() {
    setPrinting(true)
    const imgs = [...document.querySelectorAll('.report img')].filter(i => !i.complete)
    await Promise.race([Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r }))), new Promise(r => setTimeout(r, 20000))])
    setPrinting(false); setTimeout(() => window.print(), 50)
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold no-print">Reports</h1>
      <div className="flex flex-wrap gap-2 items-center no-print">
        <select className="inp w-auto" value={t} onChange={e => setT(e.target.value)}>{TYPES.map(x => <option key={x}>{x}</option>)}</select>
        <select className="inp w-auto" value={loc} onChange={e => setLoc(e.target.value)} aria-label="Lokasi"><option value="">Semua lokasi</option>{locs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <input className="inp w-auto" type="date" value={from} onChange={e => setFrom(e.target.value)} aria-label="Dari tanggal" /><span className="text-mute">s/d</span>
        <input className="inp w-auto" type="date" value={to} onChange={e => setTo(e.target.value)} aria-label="Sampai tanggal" />
        <button className="btn2" onClick={() => exportXLSX(clean(), title) || setErr('Tidak ada data untuk diexport.')}>Export Excel</button>
        <button className="btn2" disabled={printing} onClick={printPdf}>{printing ? 'Memuat foto...' : 'Export PDF'}</button>
        {PHOTO_TYPES.includes(t) && <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer"><input type="checkbox" checked={showPh} onChange={e => setShowPh(e.target.checked)} />Tampilkan foto</label>}</div>
      {err && <div className="card text-bad">{err}</div>}
      <div className="card p-0 overflow-x-auto report"><div className="print-only report-head"><img src="/logo-jakkon.png" alt="" /><div><div className="font-extrabold">JAKKON Asset Management System</div><div className="text-xs">Dicetak {new Date().toLocaleString('id-ID')}</div></div></div>
        <div className="px-5 pt-4 font-bold report-title">Laporan {title}{(from || to) && ` (${from || '...'} s/d ${to || '...'})`}{rows && <span className="font-normal text-mute text-sm"> · {rows.length} baris</span>}</div>
        {rows ? <table className="w-full text-sm mt-2 report-table"><thead><tr>{withPh && <th className="th">Foto</th>}{h.map(k => <th key={k} className="th">{k}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{withPh && <td className="td report-photo !py-1.5">{r._photo && thumbs[r._photo] ? <img src={thumbs[r._photo]} alt="" onClick={() => zoom(r)} className="h-12 w-12 rounded-lg object-cover border border-line cursor-zoom-in" /> : <div className="h-12 w-12 rounded-lg bg-soft grid place-items-center text-[9px] text-mute text-center leading-tight">{r._photo ? '...' : 'Tanpa foto'}</div>}</td>}{h.map(k => <td key={k} className="td">{String(r[k] ?? '')}</td>)}</tr>)}
            {!rows.length && <tr><td className="td text-mute" colSpan={h.length + 1}>Tidak ada data pada periode ini.</td></tr>}</tbody></table> : !err && <div className="p-5 text-mute">Memuat...</div>}</div>
      {big && <Lightbox src={big.src} alt={big.alt} onClose={() => setBig(null)} />}
    </div>)
}
