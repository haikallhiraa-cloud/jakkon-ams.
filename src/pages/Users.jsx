import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import NameModal from '../components/NameModal'
const ROLES = { admin: 'Administrator', staff: 'Staff', viewer: 'Viewer' }
const DESC = { admin: 'Seluruh fitur, pengguna, kategori, dan lokasi', staff: 'Lihat data, kelola aset, stok, Quality Check, Maintenance', viewer: 'Hanya melihat data' }
export default function Users() {
  const { isAdmin, profile: me } = useAuth()
  const [rows, setRows] = useState([]), [msg, setMsg] = useState(null), [edit, setEdit] = useState(null)
  const flash = (t, e) => { setMsg({ t, e }); setTimeout(() => setMsg(null), 4000) }
  const load = async () => { const { data, error } = await supabase.from('profiles').select('*').order('created_at'); error ? flash(error.message, true) : setRows(data) }
  useEffect(() => { load() }, [])
  async function upd(id, patch, ok) { const { error } = await supabase.from('profiles').update(patch).eq('id', id); error ? flash(error.message, true) : (flash(ok), load()) }
  if (!isAdmin) return <div className="card">Halaman ini hanya untuk Administrator.</div>
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">User Management</h1>
      <div className="card text-sm text-mute">Akun baru dibuat oleh administrator di Supabase (Authentication → Add user). Setelah akun pertama kali masuk, atur peran dan statusnya di sini. Akun baru otomatis berperan Viewer.</div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card p-0 overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Nama', 'Peran', 'Hak akses', 'Status', 'Aksi'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>{rows.map(u => { const self = u.id === me.id; return <tr key={u.id}><td className="td font-semibold">{u.full_name || '-'}{self && ' (Anda)'}</td>
          <td className="td"><select className="inp !py-1 w-auto" disabled={self} value={u.role} onChange={e => upd(u.id, { role: e.target.value }, 'Peran diperbarui')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
          <td className="td whitespace-normal text-mute">{DESC[u.role]}</td><td className="td"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.active ? 'bg-green-50 text-ok' : 'bg-red-50 text-bad'}`}>{u.active ? 'Aktif' : 'Nonaktif'}</span></td>
          <td className="td space-x-2"><button className="btn2 !py-1 !px-3 text-xs" onClick={() => setEdit(u)}>Ubah nama</button>
            {!self && <button className="btn2 !py-1 !px-3 text-xs" onClick={() => window.confirm(`${u.active ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.full_name}?`) && upd(u.id, { active: !u.active }, u.active ? 'Akun dinonaktifkan' : 'Akun diaktifkan')}>{u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>}</td></tr> })}</tbody></table></div>
      {edit && <NameModal title="Ubah nama pengguna" initial={edit.full_name} onClose={() => setEdit(null)} onSave={async n => { const { error } = await supabase.from('profiles').update({ full_name: n }).eq('id', edit.id); if (error) return error.message; flash('Nama diperbarui'); load() }} />}
    </div>)
}
