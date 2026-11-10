import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
const KEY = 'jakkon_opname_draft', today = () => new Date().toISOString().slice(0, 10)
export default function Opname() {
  const { canWrite } = useAuth(), video = useRef(null), ctl = useRef(null), scanIn = useRef(null), last = useRef({ v: '', t: 0 }), addRef = useRef(null), rowsRef = useRef([])
  const [rows, setRows] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } })
  const [code, setCode] = useState(''), [note, setNote] = useState(''), [msg, setMsg] = useState(null), [cam, setCam] = useState(false), [busy, setBusy] = useState(false)
  rowsRef.current = rows
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(rows)) } catch { /* abaikan */ } }, [rows])
  useEffect(() => () => ctl.current?.stop(), [])
  addRef.current = async raw => {
    const v = String(raw || '').trim(), now = Date.now()
    if (!v || (last.current.v === v && now - last.current.t < 2000)) return
    last.current = { v, t: now }
    const { data, error } = await supabase.from('assets').select('id,code,name,unit,qty_total,qty_in_use,locations(name)').eq('code', v).is('deleted_at', null).maybeSingle()
    if (error) return setMsg({ t: error.message, e: 1 })
    if (!data) return setMsg({ t: `Barcode "${v}" tidak terdaftar di sistem.`, e: 1 })
    navigator.vibrate?.(80)
    if (rowsRef.current.some(r => r.a.id === data.id)) setMsg({ t: `${data.name} sudah ada di daftar, isi hasil hitungnya di baris itu.` })
    else { setMsg(null); setRows([...rowsRef.current, { a: data, sys: data.qty_total, counted: '', done: null, err: '' }]) }
    setTimeout(() => document.getElementById('cnt-' + data.id)?.focus(), 80)
  }
  async function start() {
    setMsg(null)
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      ctl.current = await new BrowserMultiFormatReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, res => { if (res) addRef.current(res.getText()) })
      setCam(true)
    } catch { setMsg({ t: 'Kamera tidak bisa dibuka. Izinkan akses kamera, atau ketik kode / pakai alat scanner di kolom kode.', e: 1 }) }
  }
  const stop = () => { ctl.current?.stop(); ctl.current = null; setCam(false) }
  if (!canWrite) return <div className="card">Stok opname hanya untuk Administrator dan Staff.</div>
  const upd = (id, p) => setRows(rows.map(r => r.a.id === id ? { ...r, ...p } : r))
  const todo = rows.filter(r => r.counted !== '' && !r.done), diffs = todo.filter(r => Number(r.counted) !== r.sys)
  async function save() {
    if (!todo.length) return setMsg({ t: 'Belum ada hasil hitung yang diisi.', e: 1 })
    const bad = todo.find(r => !/^\d+$/.test(String(r.counted)))
    if (bad) return setMsg({ t: `Hasil hitung ${bad.a.name} harus bilangan bulat 0 atau lebih.`, e: 1 })
    if (!window.confirm(`Simpan opname? ${todo.length} barang diperiksa, ${diffs.length} akan dikoreksi stoknya.`)) return
    setBusy(true); const next = [...rows]
    for (const r of todo) {
      const n = Number(r.counted), i = next.findIndex(x => x.a.id === r.a.id)
      if (n === r.sys) { next[i] = { ...r, done: 'Sesuai, tidak ada perubahan', err: '' }; continue }
      const { error } = await supabase.rpc('apply_stock_movement', { p_asset: r.a.id, p_type: 'Koreksi', p_amount: n, p_reason: `Stok opname ${today()}${note.trim() ? ': ' + note.trim() : ''}` })
      next[i] = error ? { ...r, err: error.message } : { ...r, done: `Dikoreksi ${r.sys} → ${n}`, err: '' }
    }
    setRows(next); setBusy(false); setMsg({ t: 'Proses selesai. Cek hasil di tiap baris.' })
  }
  const reset = () => { if (!rows.length || window.confirm('Hapus daftar opname ini dan mulai sesi baru?')) { setRows([]); setMsg(null) } }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Stok Opname</h1>
      <div className="card space-y-3">
        <p className="text-sm text-mute">Scan barang satu per satu, isi jumlah hasil hitung fisik, lalu simpan. Selisih dengan stok sistem otomatis tercatat sebagai koreksi stok.</p>
        <video ref={video} className={`w-full max-w-md rounded-xl bg-black ${cam ? '' : 'hidden'}`} muted playsInline />
        <div className="flex flex-wrap gap-2"><button className={cam ? 'btn2' : 'btn'} onClick={cam ? stop : start}>{cam ? 'Matikan Kamera' : 'Nyalakan Kamera'}</button>
          <form className="flex gap-2 flex-1 min-w-[220px]" onSubmit={e => { e.preventDefault(); addRef.current(code); setCode('') }}>
            <input ref={scanIn} className="inp" autoFocus placeholder="Kode barang (ketik atau pakai alat scanner)" value={code} onChange={e => setCode(e.target.value)} /><button className="btn2">Tambah</button></form></div>
        <input className="inp" placeholder="Catatan sesi opname (opsional), misalnya: Ruang IT lantai 2" value={note} onChange={e => setNote(e.target.value)} />
      </div>
      {msg && <div className={`px-4 py-2 rounded-xl text-white font-semibold ${msg.e ? 'bg-bad' : 'bg-ok'}`}>{msg.t}</div>}
      <div className="card p-0 overflow-x-auto">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"><div className="font-bold">{rows.length} barang dipindai · {todo.length} sudah dihitung · <span className="text-amber-700">{diffs.length} selisih</span></div>
          <div className="flex gap-2"><button className="btn2" onClick={reset}>Sesi Baru</button><button className="btn" disabled={busy || !todo.length} onClick={save}>{busy ? 'Menyimpan...' : 'Simpan Opname'}</button></div></div>
        <table className="w-full text-sm"><thead><tr>{['Kode', 'Nama', 'Lokasi', 'Stok sistem', 'Hasil hitung', 'Selisih', 'Hasil', ''].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => { const d = r.counted === '' ? null : Number(r.counted) - r.sys; return <tr key={r.a.id}>
            <td className="td">{r.a.code}</td><td className="td font-semibold">{r.a.name}</td><td className="td">{r.a.locations?.name || '-'}</td><td className="td">{r.sys} {r.a.unit}</td>
            <td className="td"><input id={'cnt-' + r.a.id} className="inp !w-24 !py-1" type="number" inputMode="numeric" min="0" disabled={!!r.done} value={r.counted} onChange={e => upd(r.a.id, { counted: e.target.value, err: '' })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); scanIn.current?.focus() } }} /></td>
            <td className={`td font-bold ${d == null ? '' : d === 0 ? 'text-ok' : 'text-bad'}`}>{d == null ? '-' : d > 0 ? '+' + d : d}</td>
            <td className={`td whitespace-normal ${r.err ? 'text-bad' : 'text-ok'}`}>{r.err || r.done || ''}</td>
            <td className="td">{!r.done && <button className="text-bad text-xs font-semibold" onClick={() => setRows(rows.filter(x => x.a.id !== r.a.id))}>Hapus</button>}</td></tr> })}
            {!rows.length && <tr><td className="td text-mute" colSpan={8}>Belum ada barang. Scan barcode atau ketik kode barang untuk memulai.</td></tr>}</tbody></table></div>
    </div>)
}
