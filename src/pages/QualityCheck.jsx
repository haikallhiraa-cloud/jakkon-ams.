import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import QCDetail from '../components/QCDetail'
export const ITEMS = ['Kondisi fisik', 'Fungsi barang', 'Kelengkapan barang', 'Keamanan penggunaan', 'Kebersihan', 'Kelayakan operasional']
const RES = ['Lulus', 'Lulus dengan Catatan', 'Tidak Lulus', 'Perlu Perbaikan']
export const RB = { Lulus: 'bg-green-50 text-ok', 'Lulus dengan Catatan': 'bg-amber-50 text-amber-700', 'Tidak Lulus': 'bg-red-50 text-bad', 'Perlu Perbaikan': 'bg-red-50 text-bad' }
const today = () => new Date().toISOString().slice(0, 10)
export default function QualityCheck() {
  const { canWrite, profile } = useAuth()
  const [assets, setAssets] = useState([]), [checks, setChecks] = useState([]), [modal, setModal] = useState(null), [msg, setMsg] = useState(null)
  const [sched, setSched] = useState(''), [due, setDue] = useState(today())
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  async function load() {
    const [a, c] = await Promise.all([supabase.from('assets').select('id,code,name,needs_qc,qc_due').is('deleted_at', null).order('code'),
      supabase.from('quality_checks').select('*,assets(id,code,name),quality_check_items(item,passed,photo_path)').order('checked_at', { ascending: false }).order('created_at', { ascending: false }).limit(100)])
    if (a.error || c.error) return flash((a.error || c.error).message, true)
    setAssets(a.data); setChecks(c.data)
  }
  useEffect(() => { load() }, [])
  async function schedule() {
    if (!sched) return flash('Pilih aset yang akan dijadwalkan.', true)
    const { error } = await supabase.from('assets').update({ needs_qc: true, qc_due: due || null }).eq('id', sched)
    error ? flash(error.message, true) : (flash('Pemeriksaan dijadwalkan'), setSched(''), load())
  }
  const pending = assets.filter(a => a.needs_qc)
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Quality Check</h1>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card overflow-x-auto"><div className="flex flex-wrap justify-between gap-2 mb-2"><h2 className="font-bold">Aset yang Perlu Diperiksa</h2>
        {canWrite && <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setModal({})}>+ Form Pemeriksaan</button></div>}</div>
        <table className="w-full text-sm"><thead><tr>{['Kode', 'Nama', 'Jadwal', 'Aksi'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{pending.map(a => <tr key={a.id}><td className="td"><Link to={`/assets/${a.id}`} className="text-brand font-semibold">{a.code}</Link></td><td className="td">{a.name}</td><td className="td">{a.qc_due || '-'}</td>
            <td className="td">{canWrite && <button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ id: a.id })}>Periksa</button>}</td></tr>)}
            {!pending.length && <tr><td className="td text-mute" colSpan={4}>Tidak ada aset yang menunggu pemeriksaan.</td></tr>}</tbody></table>
        {canWrite && <div className="flex flex-wrap gap-2 mt-3 items-center"><select className="inp w-auto" value={sched} onChange={e => setSched(e.target.value)}><option value="">Jadwalkan pemeriksaan untuk...</option>{assets.filter(a => !a.needs_qc).map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}</select>
          <input className="inp w-auto" type="date" value={due} onChange={e => setDue(e.target.value)} aria-label="Tanggal jadwal" /><button className="btn2" onClick={schedule}>Jadwalkan</button></div>}</div>
      <div className="card overflow-x-auto"><h2 className="font-bold mb-2">Riwayat Quality Check</h2>
        <table className="w-full text-sm"><thead><tr>{['Tanggal', 'Aset', 'Pemeriksa', 'Hasil', 'Checklist', 'Catatan'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{checks.map(c => <tr key={c.id}><td className="td">{c.checked_at}</td><td className="td"><Link to={`/assets/${c.assets?.id}`} className="text-brand font-semibold">{c.assets?.code}</Link> {c.assets?.name}</td><td className="td">{c.inspector}</td>
            <td className="td"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${RB[c.result]}`}>{c.result}</span></td><td className="td"><QCDetail items={c.quality_check_items} /></td><td className="td whitespace-normal">{c.notes}</td></tr>)}
            {!checks.length && <tr><td className="td text-mute" colSpan={6}>Belum ada pemeriksaan.</td></tr>}</tbody></table></div>
      {modal && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-xl max-h-[92vh] overflow-auto">
        <button className="float-right" onClick={() => setModal(null)} aria-label="Tutup">✕</button>
        <QCForm assets={assets} initial={modal.id} inspector={profile.full_name} done={m => { setModal(null); flash(m); load() }} /></div></div>}
    </div>)
}
export function QCForm({ assets, initial, inspector, done }) {
  const [f, setF] = useState({ id: initial ? String(initial) : '', date: today(), by: inspector || '', res: 'Lulus', notes: '' })
  const [ck, setCk] = useState(ITEMS.map(() => true)), [files, setFiles] = useState(ITEMS.map(() => null)), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!f.id) return setErr('Pilih aset yang diperiksa.')
    if (!f.by.trim()) return setErr('Nama pemeriksa wajib diisi.')
    if (f.res === 'Lulus' && ck.some(x => !x)) return setErr('Hasil Lulus hanya jika seluruh checklist Baik.')
    const bad = files.find(x => x && (!x.type.startsWith('image/') || x.size > 5 * 1024 * 1024))
    if (bad) return setErr(`Foto "${bad.name}" harus berupa gambar dan maksimal 5 MB.`)
    setBusy(true)
    const paths = []
    for (let i = 0; i < ITEMS.length; i++) {
      if (!files[i]) { paths.push(null); continue }
      const path = `${f.id}/${Date.now()}-${i}-${files[i].name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const up = await supabase.storage.from('qc-evidence').upload(path, files[i])
      if (up.error) { setBusy(false); return setErr('Gagal mengunggah foto: ' + up.error.message) }
      paths.push(path)
    }
    const { error } = await supabase.rpc('complete_quality_check', { p_asset: +f.id, p_date: f.date, p_inspector: f.by.trim(), p_result: f.res, p_notes: f.notes, p_items: ITEMS.map((item, i) => ({ item, passed: ck[i], photo_path: paths[i] })) })
    setBusy(false)
    error ? setErr(error.message) : done('Hasil pemeriksaan disimpan dan status aset diperbarui')
  }
  const L = 'text-xs font-bold text-mute'
  return (
    <form onSubmit={submit}><h2 className="font-bold text-lg mb-3">Form Pemeriksaan</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className={`${L} sm:col-span-2`}>Aset *<select className="inp font-normal text-ink" value={f.id} onChange={e => setF({ ...f, id: e.target.value })}><option value="">Pilih...</option>{assets.map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}</select></label>
        <label className={L}>Tanggal<input className="inp font-normal text-ink" type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
        <label className={L}>Pemeriksa *<input className="inp font-normal text-ink" value={f.by} onChange={e => setF({ ...f, by: e.target.value })} /></label>
        {ITEMS.map((it, i) => <label key={it} className={L}>{it}<select className="inp font-normal text-ink" value={ck[i] ? 'Baik' : 'Bermasalah'} onChange={e => setCk(ck.map((x, j) => j === i ? e.target.value === 'Baik' : x))}><option>Baik</option><option>Bermasalah</option></select><input type="file" accept="image/*" className="mt-1 text-xs font-normal text-mute w-full" onChange={e => setFiles(files.map((x, j) => j === i ? (e.target.files?.[0] || null) : x))} /></label>)}
        <label className={L}>Hasil pemeriksaan<select className="inp font-normal text-ink" value={f.res} onChange={e => setF({ ...f, res: e.target.value })}>{RES.map(r => <option key={r}>{r}</option>)}</select></label>
        <label className={`${L} sm:col-span-2`}>Catatan<textarea className="inp font-normal text-ink" rows={2} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></label></div>
      {err && <div className="text-bad text-sm mt-3">{err}</div>}
      <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan Hasil'}</button></div></form>)
}
