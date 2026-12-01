import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, Boxes, Tags, MapPin, ScanLine, Printer, ClipboardCheck, Wrench, BarChart3, Users, KeyRound, Upload, LogOut, Menu } from 'lucide-react'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import InstallButton from './InstallButton'
const ROLE = { admin: 'Administrator', staff: 'Staff', viewer: 'Viewer' }
export default function Layout() {
  const [open, setOpen] = useState(false), [pwd, setPwd] = useState(false)
  const { profile, role, isAdmin, canWrite, signOut } = useAuth()
  const item = ({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold mb-1 ${isActive ? 'bg-navy text-white' : 'text-mute hover:bg-soft'}`
  return (
    <div className="min-h-screen">
      <aside className={`fixed inset-y-0 left-0 w-60 bg-white border-r border-line p-4 z-30 flex flex-col transition-transform ${open ? '' : '-translate-x-full'} md:translate-x-0`}>
        <img src="/logo-jakkon.png" alt="JAKKON" className="w-40 mx-2 mt-1 mb-6" />
        <nav onClick={() => setOpen(false)} className="flex-1">
          <NavLink to="/" end className={item}><LayoutDashboard size={18} />Dashboard</NavLink>
          <NavLink to="/assets" className={item}><Boxes size={18} />Semua Aset</NavLink>
          {canWrite && <NavLink to="/import" className={item}><Upload size={18} />Impor Data</NavLink>}
          <NavLink to="/scan" className={item}><ScanLine size={18} />Scan Barang</NavLink>
          {canWrite && <NavLink to="/labels" className={item}><Printer size={18} />Cetak Label</NavLink>}
          {canWrite && <NavLink to="/opname" className={item}><ClipboardCheck size={18} />Stok Opname</NavLink>}
          <NavLink to="/categories" className={item}><Tags size={18} />Kategori Aset</NavLink>
          <NavLink to="/locations" className={item}><MapPin size={18} />Lokasi Aset</NavLink>
          <NavLink to="/maintenance" className={item}><Wrench size={18} />Maintenance</NavLink>
          <NavLink to="/reports" className={item}><BarChart3 size={18} />Reports</NavLink>
          {isAdmin && <NavLink to="/users" className={item}><Users size={18} />User Management</NavLink>}
        </nav>
        <div className="border-t border-line pt-3">
          <div className="px-2 text-sm font-semibold truncate">{profile.full_name || 'Pengguna'}</div>
          <div className="px-2 text-xs text-mute mb-2">{ROLE[role]}</div>
          <InstallButton className="mb-2" />
          <button onClick={() => setPwd(true)} className="btn2 w-full mb-2 flex items-center justify-center gap-2"><KeyRound size={16} />Ganti Password</button>
          <button onClick={signOut} className="btn2 w-full flex items-center justify-center gap-2"><LogOut size={16} />Keluar</button>
        </div>
      </aside>
      <main className="md:ml-60 p-4 md:p-6">
        <button className="md:hidden btn2 mb-3" onClick={() => setOpen(!open)} aria-label="Menu"><Menu size={18} /></button>
        <Outlet />{pwd && <PasswordModal onClose={() => setPwd(false)} />}
      </main>
    </div>)
}

function PasswordModal({ onClose }) {
  const [p, setP] = useState(''), [c, setC] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (p.length < 8) return setErr('Password minimal 8 karakter.')
    if (p !== c) return setErr('Konfirmasi password tidak sama.')
    setBusy(true); const { error } = await supabase.auth.updateUser({ password: p }); setBusy(false)
    error ? setErr(error.message) : setOk(true)
  }
  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50">
      <form onSubmit={submit} className="bg-white rounded-2xl p-5 w-full max-w-sm">
        <h2 className="font-bold text-lg mb-3">Ganti Password</h2>
        {ok ? <p className="text-ok font-semibold">Password berhasil diganti.</p> : <>
          <label className="text-xs font-bold text-mute">Password baru<input className="inp font-normal text-ink mb-3" type="password" value={p} onChange={e => setP(e.target.value)} /></label>
          <label className="text-xs font-bold text-mute">Ulangi password baru<input className="inp font-normal text-ink" type="password" value={c} onChange={e => setC(e.target.value)} /></label>
          {err && <div className="text-bad text-sm mt-2">{err}</div>}</>}
        <div className="flex justify-end gap-2 mt-4"><button type="button" className="btn2" onClick={onClose}>{ok ? 'Tutup' : 'Batal'}</button>{!ok && <button className="btn" disabled={busy}>Simpan</button>}</div>
      </form>
    </div>)
}
