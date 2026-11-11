import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
export const ST = ['Menunggu Perbaikan', 'Dalam Proses', 'Selesai', 'Tidak Dapat Diperbaiki']
export const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID')
export default function Maintenance() {
  const { canWrite } = useAuth()
  const [rows, setRows] = useState([]), [assets, setAssets] = useState([]), [modal, setModal] = useState(null), [msg, setMsg] = useState(null), [f, setF] = useState('')
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  async function load() {
    const [m, a] = await Promise.all([supabase.from('maintenance').select('*,assets(id,code,name)').order('created_at', { ascending: false }), supabase.from('assets').select('id,code,name').is('deleted_at', null).order('code')])
    if (m.error) return flash(m.error.message, true)
    setRows(m.data); setAssets(a.data || [])
  }
  useEffect(() => { load() }, [])
  async function setStatus(m, s) {
    const { error } = await supabase.rpc('set_maintenance_status', { p_id: m.id, p_status: s })
    error ? flash(error.message, true) : (flash('Status maintenance diperbarui, status aset ikut disesuaikan'), load())
  }
  const view = rows.filter(r => !f || r.status === f), total = view.reduce((s, r) => s + Number(r.cost || 0), 0)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-extrabold">Maintenance</h1>
        <div className="flex gap-2"><select className="inp w-auto" value={f} onChange={e => setF(e.target.value)}><option value="">Semua status</option>{ST.map(s => <option key={s}>{s}</option>)}</select>
          {canWrite && <button className="btn" onClick={() => setModal({})}>+ Jadwal Maintenance</button>}</div></div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card p-0 overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Aset', 'Kerusakan', 'Tindakan', 'Biaya', 'Mulai', 'Selesai', 'Status', 'Aksi'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>{view.map(m => <tr key={m.id}><td className="td"><Link to={`/assets/${m.assets?.id}`} className="text-brand font-semibold">{m.assets?.code}</Link> {m.assets?.name}</td><td className="td whitespace-normal">{m.damage}</td><td className="td whitespace-normal">{m.action}</td><td className="td">{rp(m.cost)}</td><td className="td">{m.start_date}</td><td className="td">{m.end_date || '-'}</td>
          <td className="td">{canWrite ? <select className="inp !py-1" value={m.status} onChange={e => setStatus(m, e.target.value)}>{ST.map(s => <option key={s}>{s}</option>)}</select> : m.status}</td>
          <td className="td">{canWrite && <button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ m })}>Edit</button>}</td></tr>)}
          {!view.length && <tr><td className="td text-mute" colSpan={8}>Belum ada data maintenance.</td></tr>}</tbody></table></div>
      <div className="text-sm text-mute text-right">Total biaya perawatan (sesuai filter): <b className="text-ink">{rp(total)}</b></div>
      {modal && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[92vh] overflow-auto">
        <button className="float-right" onClick={() => setModal(null)} aria-label="Tutup">✕</button>
        <MForm assets={assets} m={modal.m} done={t => { setModal(null); flash(t); load() }} /></div></div>}
    </div>)
}
function MForm({ assets, m, done }) {
  const [f, setF] = useState({ asset_id: m ? String(m.asset_id) : '', damage: m?.damage || '', action: m?.action || '', cost: m?.cost ?? 0, start_date: m?.start_date || new Date().toISOString().slice(0, 10) })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const { isAdmin } = useAuth()
  async function remove() {
    if (!window.confirm('Hapus data maintenance ini? Data yang dihapus tidak bisa dikembalikan.')) return
    setBusy(true); setErr('')
    const { data, error } = await supabase.from('maintenance').delete().eq('id', m.id).select('id')
    setBusy(false)
    if (error) return setErr(error.message)
    if (!data?.length) return setErr('Data tidak terhapus. Pastikan Anda Administrator dan SQL izin hapus sudah dijalankan di Supabase.')
    done('Data maintenance dihapus')
  }
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!f.asset_id) return setErr('Pilih aset.')
    if (!f.damage.trim()) return setErr('Jenis kerusakan wajib diisi.')
    if (!(Number(f.cost) >= 0)) return setErr('Biaya tidak boleh negatif.')
    setBusy(true)
    const row = { damage: f.damage.trim(), action: f.action, cost: Number(f.cost), start_date: f.start_date }
    const { error } = m ? await supabase.from('maintenance').update(row).eq('id', m.id) : await supabase.from('maintenance').insert({ ...row, asset_id: +f.asset_id })
    setBusy(false)
    error ? setErr(error.message) : done(m ? 'Maintenance diperbarui' : 'Maintenance dicatat, aset tidak lagi dihitung tersedia')
  }
  const L = 'text-xs font-bold text-mute block mb-3', I = 'inp font-normal text-ink'
  return (
    <form onSubmit={submit}><h2 className="font-bold text-lg mb-3">{m ? 'Edit Maintenance' : 'Jadwal Maintenance'}</h2>
      <label className={L}>Aset *<select className={I} disabled={!!m} value={f.asset_id} onChange={e => setF({ ...f, asset_id: e.target.value })}><option value="">Pilih...</option>{assets.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}</select></label>
      <label className={L}>Jenis kerusakan *<input className={I} value={f.damage} onChange={e => setF({ ...f, damage: e.target.value })} /></label>
      <label className={L}>Tindakan perbaikan<textarea className={I} rows={2} value={f.action} onChange={e => setF({ ...f, action: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-3"><label className={L}>Biaya (Rp)<input className={I} type="number" min="0" value={f.cost} onChange={e => setF({ ...f, cost: e.target.value })} /></label>
        <label className={L}>Tanggal mulai<input className={I} type="date" value={f.start_date} onChange={e => setF({ ...f, start_date: e.target.value })} /></label></div>
      {err && <div className="text-bad text-sm">{err}</div>}
      <div className="flex justify-between mt-2">{m && isAdmin ? <button type="button" className="btn2 !text-bad" disabled={busy} onClick={remove}>Hapus</button> : <span />}<button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button></div></form>)
}
