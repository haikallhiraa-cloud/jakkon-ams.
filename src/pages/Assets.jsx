import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImageOff, Plus, Search, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { exportXLSX } from '../lib/xlsx'
import { photoUrls, thumbUrls } from '../lib/photos'
import { PhotoManager } from '../components/AssetPhoto'
const COND = ['Baik', 'Cukup', 'Rusak Ringan', 'Rusak Berat'], PS = 10
const BADGE = { Tersedia: 'bg-green-50 text-ok', 'Dalam Perawatan': 'bg-amber-50 text-amber-700', Rusak: 'bg-red-50 text-bad' }
export default function Assets() {
  const { canWrite, isAdmin } = useAuth()
  const [rows, setRows] = useState([]), [thumbs, setThumbs] = useState({}), [ref, setRef] = useState({ cats: [], types: [], locs: [], deps: [] })
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [page, setPage] = useState(1)
  const [loc, setLoc] = useState(''), [cond, setCond] = useState(''), [st, setSt] = useState(''), [ph, setPh] = useState(''), [urls, setUrls] = useState({}), [sort, setSort] = useState({ k: 'code', d: 1 })
  const [modal, setModal] = useState(null), [msg, setMsg] = useState(null), [sel, setSel] = useState(new Set())
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  async function load() {
    const [a, c, t, l, d] = await Promise.all([
      supabase.from('assets').select('*,asset_types(name,categories(name)),locations(name),departments(name)').is('deleted_at', null).order('code'),
      supabase.from('categories').select('*').order('name'), supabase.from('asset_types').select('*').order('name'),
      supabase.from('locations').select('*').order('name'), supabase.from('departments').select('*').order('name')])
    if (a.error) return flash('Gagal memuat aset: ' + a.error.message, true)
    setRows(a.data); setRef({ cats: c.data || [], types: t.data || [], locs: l.data || [], deps: d.data || [] })
  }
  useEffect(() => { load() }, [])
  const val = (a, k) => k === 'cat' ? a.asset_types?.categories?.name : k === 'type' ? a.asset_types?.name : k === 'loc' ? a.locations?.name : a[k]
  const list = useMemo(() => rows.filter(a => (!cat || String(a.category_id) === cat) && (!loc || String(a.location_id) === loc) && (!cond || a.condition === cond) && (!st || a.status === st) && (!ph || (ph === 'ada') === !!a.photo_path) &&
    (a.code + a.name + (a.brand || '') + (a.model || '')).toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => { const u = val(x, sort.k) ?? '', v = val(y, sort.k) ?? ''; return (u > v ? 1 : u < v ? -1 : 0) * sort.d }), [rows, q, cat, loc, cond, st, ph, sort])
  const pages = Math.max(1, Math.ceil(list.length / PS)), view = list.slice((page - 1) * PS, page * PS)
  const viewA = modal?.type === 'view' && rows.find(r => r.id === modal.id)
  const thumbKey = view.map(a => a.photo_path).filter(Boolean).join('|'), bigKey = viewA?.photo_path || ''
  useEffect(() => { if (thumbKey) thumbUrls(thumbKey.split('|')).then(u => setThumbs(o => ({ ...o, ...u }))) }, [thumbKey])
  useEffect(() => { if (bigKey) photoUrls([bigKey]).then(u => setUrls(o => ({ ...o, ...u }))) }, [bigKey])
  const open = a => setModal({ type: 'view', id: a.id })
  const asRows = () => list.map(a => ({ Kode: a.code, 'Nama Barang': a.name, Kategori: a.asset_types?.categories?.name, Jenis: a.asset_types?.name, Merek: a.brand, Model: a.model, Quantity: a.qty_total, Satuan: a.unit, Tersedia: a.qty_available, Lokasi: a.locations?.name, Departemen: a.departments?.name, Kondisi: a.condition, Status: a.status, 'Tanggal Pengadaan': a.procurement_date, 'Penanggung Jawab': a.responsible }))
  const selIds = list.filter(a => sel.has(a.id)).map(a => a.id)
  const allSel = list.length > 0 && selIds.length === list.length
  const toggleAll = () => setSel(allSel ? new Set() : new Set(list.map(a => a.id)))
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  async function delMany() {
    const ids = selIds
    if (!ids.length) return
    const ok = ids.length <= 5 ? window.confirm(`Hapus ${ids.length} aset terpilih? Riwayatnya tetap tersimpan.`)
      : window.prompt(`Anda akan menghapus ${ids.length} aset${ids.length === rows.length ? ' (SEMUA aset)' : ''}. Ketik HAPUS untuk melanjutkan.`) === 'HAPUS'
    if (!ok) return
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase.from('assets').update({ deleted_at: new Date().toISOString() }).in('id', ids.slice(i, i + 100))
      if (error) { flash('Gagal menghapus: ' + error.message, true); setSel(new Set()); load(); return }
    }
    setSel(new Set()); flash(`${ids.length} aset dihapus`); load()
  }
  async function del(a) {
    if (!window.confirm(`Hapus aset "${a.name}"? Riwayatnya tetap tersimpan.`)) return
    const { error } = await supabase.from('assets').update({ deleted_at: new Date().toISOString() }).eq('id', a.id)
    error ? flash('Gagal menghapus: ' + error.message, true) : (flash('Aset dihapus'), load())
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px]"><Search size={16} className="absolute left-3 top-3 text-mute" />
          <input className="inp pl-9" placeholder="Cari kode, nama, merek..." value={q} onChange={e => { setQ(e.target.value); setPage(1) }} /></div>
        <select className="inp w-auto" value={cat} onChange={e => { setCat(e.target.value); setPage(1) }}>
          <option value="">Semua kategori</option>{ref.cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="inp w-auto" value={loc} onChange={e => { setLoc(e.target.value); setPage(1) }}><option value="">Semua lokasi</option>{ref.locs.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <select className="inp w-auto" value={cond} onChange={e => { setCond(e.target.value); setPage(1) }}><option value="">Semua kondisi</option>{COND.map(c => <option key={c}>{c}</option>)}</select>
        <select className="inp w-auto" value={st} onChange={e => { setSt(e.target.value); setPage(1) }}><option value="">Semua status</option>{['Tersedia', 'Dalam Perawatan', 'Rusak'].map(c => <option key={c}>{c}</option>)}</select>
        <select className="inp w-auto" value={ph} onChange={e => { setPh(e.target.value); setPage(1) }}><option value="">Semua foto</option><option value="ada">Ada foto</option><option value="belum">Belum ada foto</option></select>
        {canWrite && <button className="btn flex items-center gap-2" onClick={() => setModal({ type: 'add' })}><Plus size={16} />Tambah Aset</button>}
        <button className="btn2" onClick={() => exportXLSX(asRows(), 'aset') || flash('Tidak ada data untuk diexport.', true)}>Export Excel</button>
        <button className="btn2" onClick={() => window.print()}>Export PDF</button>
        {canWrite && <Link to="/import" className="btn2">Impor Excel</Link>}
        {isAdmin && selIds.length > 0 && <button className="btn2 !text-bad" onClick={delMany}>Hapus Terpilih ({selIds.length})</button>}
      </div>
      {msg && <div className={`mb-3 px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card p-0 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr>{isAdmin && <th className="th"><input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Pilih semua" /></th>}<th className="th">Foto</th>{[['code', 'Kode'], ['name', 'Nama Barang'], ['cat', 'Kategori'], ['type', 'Jenis'], ['brand', 'Merek'], ['qty_total', 'Total'], ['qty_available', 'Tersedia'], ['loc', 'Lokasi'], ['condition', 'Kondisi'], ['status', 'Status']].map(([k, h]) => <th key={k} className="th cursor-pointer select-none" onClick={() => setSort({ k, d: sort.k === k ? -sort.d : 1 })}>{h}{sort.k === k ? (sort.d > 0 ? ' ↑' : ' ↓') : ''}</th>)}<th className="th">Aksi</th></tr></thead>
        <tbody>{view.map(a => <tr key={a.id}>{isAdmin && <td className="td"><input type="checkbox" checked={sel.has(a.id)} onChange={() => toggle(a.id)} aria-label={`Pilih ${a.name}`} /></td>}
          <td className="td !py-2"><button onClick={() => open(a)} className="block h-11 w-11 rounded-lg overflow-hidden border border-line bg-soft" title="Lihat foto" aria-label={`Lihat foto ${a.name}`}>
            {a.photo_path && thumbs[a.photo_path] ? <img src={thumbs[a.photo_path]} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ImageOff size={16} className="m-auto text-mute" />}</button></td>
          <td className="td"><Link to={`/assets/${a.id}`} className="text-brand font-semibold">{a.code}</Link></td><td className="td font-semibold"><button className="font-semibold text-left hover:text-brand hover:underline" onClick={() => open(a)}>{a.name}</button></td><td className="td">{a.asset_types?.categories?.name}</td><td className="td">{a.asset_types?.name}</td>
          <td className="td">{a.brand}</td><td className="td">{a.qty_total} {a.unit}</td><td className="td">{a.qty_available}</td><td className="td">{a.locations?.name}</td>
          <td className="td">{a.condition}</td><td className="td"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${BADGE[a.status]}`}>{a.status}</span></td>
          <td className="td space-x-2">{canWrite && <button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ type: 'edit', a })}>Edit</button>}{canWrite && <button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ type: 'stock', a })}>Stok</button>}
            {isAdmin && <button className="btn2 !py-1 !px-3 text-xs !text-bad" onClick={() => del(a)}>Hapus</button>}</td></tr>)}
          {!view.length && <tr><td className="td text-mute" colSpan={12}>Belum ada aset yang cocok.</td></tr>}</tbody></table></div>
      <div className="flex justify-end items-center gap-2 mt-3 text-sm text-mute">{list.length} aset · Halaman {page}/{pages}
        <button className="btn2 !py-1" disabled={page < 2} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <button className="btn2 !py-1" disabled={page >= pages} onClick={() => setPage(page + 1)}>Berikutnya</button></div>
      {viewA && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50" onClick={e => e.target === e.currentTarget && setModal(null)}><div className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[92vh] overflow-auto">
        <div className="flex items-start justify-between gap-3 mb-3"><div><div className="text-xs font-bold text-brand">{viewA.code}</div><h2 className="font-extrabold text-lg">{viewA.name}</h2></div>
          <button onClick={() => setModal(null)} aria-label="Tutup"><X size={20} /></button></div>
        <PhotoManager asset={viewA} url={urls[viewA.photo_path]} canWrite={canWrite} className="h-72 w-full" onChange={(m, e) => { flash(m, e); load() }} />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">{[['Kategori', viewA.asset_types?.categories?.name], ['Jenis', viewA.asset_types?.name], ['Merek', viewA.brand], ['Quantity', `${viewA.qty_total} ${viewA.unit}`], ['Tersedia', viewA.qty_available], ['Lokasi', viewA.locations?.name], ['Kondisi', viewA.condition], ['Status', viewA.status], ['Penanggung jawab', viewA.responsible]].map(([k, v]) =>
          <div key={k}><div className="text-xs font-bold text-mute">{k}</div><div className="font-semibold">{v || v === 0 ? v : '-'}</div></div>)}</div>
        <div className="flex justify-end mt-4"><Link to={`/assets/${viewA.id}`} className="btn">Lihat detail lengkap</Link></div></div></div>}
      {modal && modal.type !== 'view' && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"><div className="bg-white rounded-2xl p-5 w-full max-w-xl max-h-[92vh] overflow-auto">
        <button className="float-right" onClick={() => setModal(null)} aria-label="Tutup"><X size={18} /></button>
        {modal.type === 'stock' ? <StockForm a={modal.a} done={m => { setModal(null); flash(m); load() }} /> : <AddForm ref_={ref} asset={modal.a} done={m => { setModal(null); flash(m); load() }} />}
      </div></div>}
    </div>)
}
async function ensure(table, list, name, extra = {}) {
  const n = name.trim().replace(/\s+/g, ' ')
  if (!n) return null
  const hit = list.find(x => x.name.toLowerCase() === n.toLowerCase() && Object.entries(extra).every(([k, v]) => x[k] === v))
  if (hit) return hit.id
  const { data, error } = await supabase.from(table).insert({ name: n, ...extra }).select('id').single()
  if (error) throw new Error(`Gagal menambah "${n}": ${error.message}`)
  return data.id
}
export function AddForm({ ref_, done, asset }) {
  const nm = (list, id) => list.find(x => x.id === id)?.name || ''
  const [f, setF] = useState(asset ? { name: asset.name, category: nm(ref_.cats, asset.category_id), type: nm(ref_.types, asset.type_id), brand: asset.brand || '', model: asset.model || '', qty: asset.qty_total, unit: asset.unit, location: nm(ref_.locs, asset.location_id), department: nm(ref_.deps, asset.department_id), condition: asset.condition, date: asset.procurement_date || '', responsible: asset.responsible || '', value: asset.acquisition_value || 0 } : { name: '', category: '', type: '', brand: '', model: '', qty: 1, unit: 'Unit', location: '', department: '', condition: 'Baik', date: '', responsible: '', value: 0 })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const low = s => String(s).trim().toLowerCase()
  async function submit(e) {
    e.preventDefault(); setErr('')
    const qty = Number(f.qty)
    if (!f.name.trim() || !f.category.trim() || !f.type.trim()) return setErr('Nama barang, kategori, dan jenis wajib diisi.')
    if ([f.category, f.type, f.location, f.department].some(x => x.trim().length > 80)) return setErr('Nama kategori, jenis, lokasi, dan departemen maksimal 80 karakter.')
    if (!asset && (!Number.isInteger(qty) || qty < 0)) return setErr('Quantity harus bilangan bulat, tidak boleh negatif.')
    setBusy(true)
    try {
      const category_id = await ensure('categories', ref_.cats, f.category)
      const type_id = await ensure('asset_types', ref_.types, f.type, { category_id })
      const location_id = await ensure('locations', ref_.locs, f.location)
      const department_id = await ensure('departments', ref_.deps, f.department)
      const row = { name: f.name.trim(), category_id, type_id, brand: f.brand, model: f.model, unit: f.unit || 'Unit', location_id, department_id, condition: f.condition, procurement_date: f.date || null, responsible: f.responsible, acquisition_value: +f.value || 0 }
      const { error } = asset ? await supabase.from('assets').update(row).eq('id', asset.id) : await supabase.from('assets').insert({ ...row, qty_total: qty })
      if (error) throw new Error(error.message)
      done(asset ? 'Aset berhasil diperbarui' : 'Aset berhasil ditambahkan')
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const combo = (k, label, opts) => {
    const v = f[k].trim(), isNew = v && !opts.some(o => low(o) === low(v))
    return <label className="text-xs font-bold text-mute">{label}<input className="inp font-normal text-ink" list={'dl-' + k} value={f[k]} onChange={set(k)} placeholder="Pilih atau ketik baru" autoComplete="off" /><datalist id={'dl-' + k}>{opts.map(o => <option key={o} value={o} />)}</datalist>{isNew && <span className="block font-normal text-ok mt-1">Baru, akan ditambahkan otomatis</span>}</label>
  }
  const sel = (k, label, opts) => <label className="text-xs font-bold text-mute">{label}<select className="inp font-normal text-ink" value={f[k]} onChange={set(k)}>{opts.map(o => <option key={o}>{o}</option>)}</select></label>
  const inp = (k, label, type = 'text') => <label className="text-xs font-bold text-mute">{label}<input className="inp font-normal text-ink" type={type} value={f[k]} onChange={set(k)} /></label>
  const cat = ref_.cats.find(c => low(c.name) === low(f.category))
  const typeOpts = cat ? ref_.types.filter(t => t.category_id === cat.id).map(t => t.name) : []
  return (
    <form onSubmit={submit}><h2 className="font-bold text-lg mb-3">{asset ? 'Edit Aset' : 'Tambah Aset'}</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">{inp('name', 'Nama barang *')}</div>
        {combo('category', 'Kategori *', ref_.cats.map(c => c.name))}{combo('type', 'Jenis *', typeOpts)}
        {inp('brand', 'Merek')}{inp('model', 'Model / spesifikasi')}{!asset && inp('qty', 'Quantity awal *', 'number')}{inp('unit', 'Satuan')}
        {combo('location', 'Lokasi', ref_.locs.map(l => l.name))}{combo('department', 'Departemen', ref_.deps.map(d => d.name))}
        {sel('condition', 'Kondisi', COND)}{inp('date', 'Tanggal pengadaan', 'date')}{inp('responsible', 'Penanggung jawab')}{inp('value', 'Nilai perolehan (Rp)', 'number')}</div>
      {err && <div className="text-bad text-sm mt-3">{err}</div>}
      <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button></div></form>)
}
export function StockForm({ a, done }) {
  const [type, setType] = useState('Tambah'), [amount, setAmount] = useState(1), [reason, setReason] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setErr('')
    const n = Number(amount)
    if (!Number.isInteger(n) || n < 0) return setErr('Jumlah harus bilangan bulat valid.')
    if (!reason.trim()) return setErr('Alasan perubahan wajib diisi.')
    const after = type === 'Tambah' ? a.qty_total + n : type === 'Kurang' ? a.qty_total - n : n
    if (after < 0) return setErr(`Stok tidak mencukupi: saat ini tersisa ${a.qty_total} ${a.unit}.`)
    if (after < a.qty_in_use) return setErr(`Hasil stok tidak boleh kurang dari jumlah yang sedang digunakan (${a.qty_in_use}).`)
    setBusy(true)
    const { error } = await supabase.rpc('apply_stock_movement', { p_asset: a.id, p_type: type, p_amount: n, p_reason: reason })
    setBusy(false)
    error ? setErr(error.message) : done('Stok berhasil diperbarui')
  }
  return (
    <form onSubmit={submit}><h2 className="font-bold text-lg">Ubah Stok</h2>
      <p className="text-sm text-mute mb-3">{a.name} · total saat ini {a.qty_total} {a.unit}, digunakan {a.qty_in_use}</p>
      <label className="text-xs font-bold text-mute">Jenis perubahan<select className="inp font-normal text-ink mb-3" value={type} onChange={e => setType(e.target.value)}><option>Tambah</option><option>Kurang</option><option>Koreksi</option></select></label>
      <label className="text-xs font-bold text-mute">{type === 'Koreksi' ? 'Jumlah stok yang benar' : 'Jumlah'}<input className="inp font-normal text-ink mb-3" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label className="text-xs font-bold text-mute">Alasan *<textarea className="inp font-normal text-ink" rows={2} value={reason} onChange={e => setReason(e.target.value)} /></label>
      {err && <div className="text-bad text-sm mt-3">{err}</div>}
      <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button></div></form>)
}
