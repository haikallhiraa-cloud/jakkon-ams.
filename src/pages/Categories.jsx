import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import NameModal from '../components/NameModal'
export default function Categories() {
  const { isAdmin } = useAuth()
  const [cats, setCats] = useState([]), [types, setTypes] = useState([]), [nCat, setNCat] = useState({}), [nType, setNType] = useState({})
  const [modal, setModal] = useState(null), [msg, setMsg] = useState(null)
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  async function load() {
    const [c, t, a] = await Promise.all([supabase.from('categories').select('*').order('name'), supabase.from('asset_types').select('*').order('name'), supabase.from('assets').select('category_id,type_id').is('deleted_at', null)])
    if (c.error) return flash(c.error.message, true)
    setCats(c.data); setTypes(t.data || [])
    const x = {}, y = {}; (a.data || []).forEach(r => { x[r.category_id] = (x[r.category_id] || 0) + 1; y[r.type_id] = (y[r.type_id] || 0) + 1 }); setNCat(x); setNType(y)
  }
  useEffect(() => { load() }, [])
  async function save(name) {
    const { kind, c, t } = modal; let r
    if (kind === 'cat') r = c ? await supabase.from('categories').update({ name }).eq('id', c.id) : await supabase.from('categories').insert({ name })
    else r = t ? await supabase.from('asset_types').update({ name }).eq('id', t.id) : await supabase.from('asset_types').insert({ category_id: c.id, name })
    if (r.error) return r.error.code === '23505' ? 'Nama sudah dipakai.' : r.error.message
    flash('Perubahan tersimpan'); load()
  }
  async function delCat(c) {
    if (nCat[c.id]) return flash(`Tidak bisa dihapus: masih ada ${nCat[c.id]} aset di kategori ${c.name}.`, true)
    if (!window.confirm(`Hapus kategori "${c.name}" beserta jenisnya?`)) return
    const a = await supabase.from('asset_types').delete().eq('category_id', c.id)
    const b = a.error ? a : await supabase.from('categories').delete().eq('id', c.id)
    b.error ? flash(b.error.message, true) : (flash('Kategori dihapus'), load())
  }
  async function delType(t) {
    if (nType[t.id]) return flash(`Tidak bisa dihapus: masih ada ${nType[t.id]} aset berjenis ${t.name}.`, true)
    if (!window.confirm(`Hapus jenis "${t.name}"?`)) return
    const r = await supabase.from('asset_types').delete().eq('id', t.id)
    r.error ? flash(r.error.message, true) : (flash('Jenis dihapus'), load())
  }
  const title = !modal ? '' : modal.kind === 'cat' ? (modal.c ? 'Ubah nama kategori' : 'Tambah kategori') : (modal.t ? 'Ubah nama jenis' : `Tambah jenis di ${modal.c.name}`)
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-xl font-extrabold">Kategori Aset</h1>
        {isAdmin && <button className="btn flex items-center gap-2" onClick={() => setModal({ kind: 'cat' })}><Plus size={16} />Tambah Kategori</button>}</div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="grid gap-4 md:grid-cols-2">{cats.map(c => <div key={c.id} className="card">
        <div className="flex justify-between items-start gap-2"><div><h2 className="font-bold">{c.name}</h2><div className="text-xs text-mute">{nCat[c.id] || 0} aset</div></div>
          {isAdmin && <div className="space-x-2 whitespace-nowrap"><button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ kind: 'cat', c })}>Ubah nama</button><button className="btn2 !py-1 !px-3 text-xs !text-bad" onClick={() => delCat(c)}>Hapus</button></div>}</div>
        <div className="flex flex-wrap gap-2 mt-3 items-center">{types.filter(t => t.category_id === c.id).map(t => <span key={t.id} className="bg-soft text-brand rounded-full px-3 py-1 text-xs font-semibold">{t.name}
          {isAdmin && <><button className="ml-2" aria-label="Ubah jenis" onClick={() => setModal({ kind: 'type', c, t })}>✎</button><button className="ml-1 text-bad" aria-label="Hapus jenis" onClick={() => delType(t)}>✕</button></>}</span>)}
          {isAdmin && <button className="text-xs font-semibold text-brand" onClick={() => setModal({ kind: 'type', c })}>+ Jenis</button>}</div></div>)}
        {!cats.length && <div className="text-mute">Belum ada kategori.</div>}</div>
      {modal && <NameModal title={title} initial={modal.kind === 'cat' ? modal.c?.name : modal.t?.name} onSave={save} onClose={() => setModal(null)} />}
    </div>)
}
