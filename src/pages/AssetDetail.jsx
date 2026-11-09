import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { AddForm, StockForm } from './Assets'
import { RB } from './QualityCheck'
import QCDetail from '../components/QCDetail'
import { rp } from './Maintenance'
const BADGE = { Tersedia: 'bg-green-50 text-ok', 'Dalam Perawatan': 'bg-amber-50 text-amber-700', Rusak: 'bg-red-50 text-bad' }
export default function AssetDetail() {
  const { id } = useParams(), { canWrite } = useAuth()
  const [a, setA] = useState(null), [moves, setMoves] = useState([]), [transfers, setTransfers] = useState([]), [qcs, setQcs] = useState([]), [photoUrl, setPhotoUrl] = useState(''), [uploading, setUploading] = useState(false), [mts, setMts] = useState([]), [ref, setRef] = useState({ cats: [], types: [], locs: [], deps: [] })
  const [modal, setModal] = useState(null), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  async function load() {
    const r = await supabase.from('assets').select('*,asset_types(name,categories(name)),locations(name),departments(name)').eq('id', id).is('deleted_at', null).maybeSingle()
    if (r.error) return setErr(r.error.message)
    if (!r.data) return setErr('Aset tidak ditemukan.')
    setA(r.data)
    if (r.data.photo_path) { const u = await supabase.storage.from('asset-photos').createSignedUrl(r.data.photo_path, 3600); setPhotoUrl(u.data?.signedUrl || '') } else setPhotoUrl('')
    const [m, c, t, l, d, tr, qc, mt] = await Promise.all([
      supabase.from('stock_movements').select('*,profiles(full_name)').eq('asset_id', id).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'), supabase.from('asset_types').select('*').order('name'),
      supabase.from('locations').select('*').order('name'), supabase.from('departments').select('*').order('name'),
      supabase.from('asset_transfers').select('*,from_loc:locations!asset_transfers_from_location_id_fkey(name),to_loc:locations!asset_transfers_to_location_id_fkey(name),profiles(full_name)').eq('asset_id', id).order('created_at', { ascending: false }),
      supabase.from('quality_checks').select('*,quality_check_items(item,passed,photo_path)').eq('asset_id', id).order('checked_at', { ascending: false }),
      supabase.from('maintenance').select('*').eq('asset_id', id).order('created_at', { ascending: false })])
    setMoves(m.data || []); setTransfers(tr.data || []); setQcs(qc.data || []); setMts(mt.data || []); setRef({ cats: c.data || [], types: t.data || [], locs: l.data || [], deps: d.data || [] })
  }
  useEffect(() => { load() }, [id])
  const done = m => { setModal(null); setMsg(m); setTimeout(() => setMsg(''), 4000); load() }
  if (err) return <div className="card text-bad">{err} <Link to="/assets" className="text-brand font-semibold">Kembali</Link></div>
  if (!a) return <div className="text-mute">Memuat...</div>
  const flashMsg = t => { setMsg(t); setTimeout(() => setMsg(''), 4000) }
  async function uploadPhoto(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) return flashMsg('File harus berupa gambar.')
    if (f.size > 5 * 1024 * 1024) return flashMsg('Ukuran foto maksimal 5 MB.')
    setUploading(true)
    const path = `${a.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    const up = await supabase.storage.from('asset-photos').upload(path, f)
    if (up.error) { setUploading(false); return flashMsg('Gagal mengunggah: ' + up.error.message) }
    const { error } = await supabase.from('assets').update({ photo_path: path }).eq('id', a.id)
    setUploading(false); error ? flashMsg('Gagal menyimpan foto: ' + error.message) : done('Foto berhasil diunggah')
  }
  const info = [['Kode', a.code], ['Kategori', a.asset_types?.categories?.name], ['Jenis', a.asset_types?.name], ['Merek', a.brand], ['Model / spesifikasi', a.model],
    ['Quantity total', `${a.qty_total} ${a.unit}`], ['Sedang digunakan', a.qty_in_use], ['Tersedia', a.qty_available], ['Lokasi', a.locations?.name], ['Departemen', a.departments?.name],
    ['Kondisi', a.condition], ['Status', a.status], ['Tanggal pengadaan', a.procurement_date], ['Nilai perolehan', a.acquisition_value != null ? 'Rp ' + Number(a.acquisition_value).toLocaleString('id-ID') : ''], ['Penanggung jawab', a.responsible]]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Link to="/assets" className="btn2 flex items-center gap-2"><ArrowLeft size={16} />Kembali</Link>
        {canWrite && <button className="btn" onClick={() => setModal('stock')}>Ubah Stok</button>}
        {canWrite && <button className="btn2" onClick={() => setModal('edit')}>Edit Aset</button>}
        {canWrite && <button className="btn2" onClick={() => setModal('move')}>Pindahkan</button>}
      </div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${/^(Gagal|File|Ukuran)/.test(msg) ? 'bg-bad' : 'bg-ok'}`}>{msg}</div>}
      <div className="card"><h1 className="text-xl font-extrabold mb-4">{a.name}</h1>
        <div className="mb-4 flex flex-wrap items-center gap-4">{photoUrl ? <img src={photoUrl} alt={a.name} className="h-40 rounded-xl border border-line object-cover" /> : <div className="h-40 w-40 rounded-xl bg-soft grid place-items-center text-mute text-xs">Belum ada foto</div>}
          {canWrite && <label className="btn2 cursor-pointer">{uploading ? 'Mengunggah...' : 'Unggah foto'}<input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} /></label>}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{info.map(([k, v]) => <div key={k}><div className="text-xs font-bold text-mute">{k}</div>
          {k === 'Status' ? <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${BADGE[v]}`}>{v}</span> : <div className="font-semibold">{v ?? '-'}{v === '' && '-'}</div>}</div>)}</div></div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Perubahan Stok</h2>
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Jenis', 'Perubahan', 'Sebelum', 'Sesudah', 'Alasan', 'Oleh'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{moves.map(m => <tr key={m.id}><td className="td">{new Date(m.created_at).toLocaleString('id-ID')}</td><td className="td">{m.movement_type}</td>
            <td className="td">{m.delta > 0 ? '+' : ''}{m.delta}</td><td className="td">{m.qty_before}</td><td className="td">{m.qty_after}</td><td className="td whitespace-normal">{m.reason}</td><td className="td">{m.profiles?.full_name || '-'}</td></tr>)}
            {!moves.length && <tr><td className="td text-mute" colSpan={7}>Belum ada riwayat stok.</td></tr>}</tbody></table></div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Perpindahan Lokasi</h2>
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Dari', 'Ke', 'Alasan', 'Oleh'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{transfers.map(r => <tr key={r.id}><td className="td">{new Date(r.created_at).toLocaleString('id-ID')}</td><td className="td">{r.from_loc?.name || '-'}</td><td className="td">{r.to_loc?.name}</td><td className="td whitespace-normal">{r.reason}</td><td className="td">{r.profiles?.full_name || '-'}</td></tr>)}
            {!transfers.length && <tr><td className="td text-mute" colSpan={5}>Belum ada perpindahan.</td></tr>}</tbody></table></div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Quality Check</h2>
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Pemeriksa', 'Hasil', 'Checklist', 'Catatan'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{qcs.map(q => <tr key={q.id}><td className="td">{q.checked_at}</td><td className="td">{q.inspector}</td><td className="td"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${RB[q.result]}`}>{q.result}</span></td><td className="td"><QCDetail items={q.quality_check_items} /></td><td className="td whitespace-normal">{q.notes}</td></tr>)}
            {!qcs.length && <tr><td className="td text-mute" colSpan={5}>Belum ada pemeriksaan.</td></tr>}</tbody></table></div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Maintenance</h2>
        <table className="w-full text-sm"><thead><tr>{['Mulai', 'Selesai', 'Kerusakan', 'Tindakan', 'Biaya', 'Status'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{mts.map(m => <tr key={m.id}><td className="td">{m.start_date}</td><td className="td">{m.end_date || '-'}</td><td className="td whitespace-normal">{m.damage}</td><td className="td whitespace-normal">{m.action}</td><td className="td">{rp(m.cost)}</td><td className="td">{m.status}</td></tr>)}
            {!mts.length && <tr><td className="td text-mute" colSpan={6}>Belum ada maintenance.</td></tr>}</tbody></table></div>
      {modal && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-xl max-h-[92vh] overflow-auto">
        <button className="float-right" onClick={() => setModal(null)} aria-label="Tutup">✕</button>
        {modal === 'stock' ? <StockForm a={a} done={done} /> : modal === 'move' ? <TransferForm a={a} locs={ref.locs} done={done} /> : <AddForm ref_={ref} asset={a} done={done} />}</div></div>}
    </div>)
}

function TransferForm({ a, locs, done }) {
  const [to, setTo] = useState(''), [reason, setReason] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!to) return setErr('Pilih lokasi tujuan.')
    if (+to === a.location_id) return setErr('Lokasi tujuan sama dengan lokasi saat ini.')
    if (!reason.trim()) return setErr('Alasan pemindahan wajib diisi.')
    setBusy(true)
    const { error } = await supabase.rpc('transfer_asset', { p_asset: a.id, p_to: +to, p_reason: reason })
    setBusy(false)
    error ? setErr(error.message) : done('Aset berhasil dipindahkan')
  }
  return (
    <form onSubmit={submit}><h2 className="font-bold text-lg">Pindahkan Aset</h2>
      <p className="text-sm text-mute mb-3">{a.name} · lokasi saat ini: {a.locations?.name || '-'}</p>
      <label className="text-xs font-bold text-mute">Lokasi tujuan<select className="inp font-normal text-ink mb-3" value={to} onChange={e => setTo(e.target.value)}><option value="">Pilih...</option>{locs.filter(l => l.id !== a.location_id).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      <label className="text-xs font-bold text-mute">Alasan *<textarea className="inp font-normal text-ink" rows={2} value={reason} onChange={e => setReason(e.target.value)} /></label>
      {err && <div className="text-bad text-sm mt-3">{err}</div>}
      <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Pindahkan'}</button></div></form>)
}
