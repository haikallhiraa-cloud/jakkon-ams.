import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import NameModal from '../components/NameModal'
export default function Locations() {
  const { isAdmin } = useAuth()
  const [locs, setLocs] = useState([]), [stat, setStat] = useState({}), [modal, setModal] = useState(null), [msg, setMsg] = useState(null)
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  async function load() {
    const [l, a] = await Promise.all([supabase.from('locations').select('*').order('name'), supabase.from('assets').select('location_id,qty_total').is('deleted_at', null)])
    if (l.error) return flash(l.error.message, true)
    setLocs(l.data); const s = {}
    ;(a.data || []).forEach(r => { const o = s[r.location_id] || { n: 0, q: 0 }; o.n++; o.q += r.qty_total; s[r.location_id] = o }); setStat(s)
  }
  useEffect(() => { load() }, [])
  async function save(name) {
    const r = modal.l ? await supabase.from('locations').update({ name }).eq('id', modal.l.id) : await supabase.from('locations').insert({ name })
    if (r.error) return r.error.code === '23505' ? 'Nama lokasi sudah ada.' : r.error.message
    flash('Lokasi tersimpan'); load()
  }
  async function del(l) {
    if (stat[l.id]?.n) return flash(`Tidak bisa dihapus: masih ada ${stat[l.id].n} aset di ${l.name}.`, true)
    if (!window.confirm(`Hapus lokasi "${l.name}"?`)) return
    const r = await supabase.from('locations').delete().eq('id', l.id)
    r.error ? flash(r.error.code === '23503' ? 'Lokasi ini sudah punya riwayat perpindahan sehingga tidak bisa dihapus.' : r.error.message, true) : (flash('Lokasi dihapus'), load())
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-xl font-extrabold">Lokasi Aset</h1>
        {isAdmin && <button className="btn flex items-center gap-2" onClick={() => setModal({})}><Plus size={16} />Tambah Lokasi</button>}</div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card p-0 overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Lokasi', 'Jumlah aset', 'Total quantity', 'Aksi'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>{locs.map(l => <tr key={l.id}><td className="td font-semibold">{l.name}</td><td className="td">{stat[l.id]?.n || 0}</td><td className="td">{stat[l.id]?.q || 0}</td>
          <td className="td space-x-2">{isAdmin && <><button className="btn2 !py-1 !px-3 text-xs" onClick={() => setModal({ l })}>Ubah</button><button className="btn2 !py-1 !px-3 text-xs !text-bad" onClick={() => del(l)}>Hapus</button></>}</td></tr>)}
          {!locs.length && <tr><td className="td text-mute" colSpan={4}>Belum ada lokasi.</td></tr>}</tbody></table></div>
      {modal && <NameModal title={modal.l ? 'Ubah lokasi' : 'Tambah lokasi'} initial={modal.l?.name} onSave={save} onClose={() => setModal(null)} />}
    </div>)
}
