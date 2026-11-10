import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
export default function Scan() {
  const nav = useNavigate(), video = useRef(null), ctl = useRef(null), last = useRef({ v: '', t: 0 })
  const [code, setCode] = useState(''), [msg, setMsg] = useState(null), [cam, setCam] = useState(false)
  const find = useCallback(async raw => {
    const v = String(raw || '').trim()
    if (!v) return
    const now = Date.now()
    if (last.current.v === v && now - last.current.t < 3000) return
    last.current = { v, t: now }
    const { data, error } = await supabase.from('assets').select('id,code,name').eq('code', v).is('deleted_at', null).maybeSingle()
    if (error) return setMsg(error.message)
    if (!data) return setMsg(`Barcode "${v}" tidak terdaftar di sistem.`)
    navigator.vibrate?.(100); nav(`/assets/${data.id}`)
  }, [nav])
  async function start() {
    setMsg(null)
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      ctl.current = await new BrowserMultiFormatReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, res => { if (res) find(res.getText()) })
      setCam(true)
    } catch { setMsg('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau ketik kode secara manual di bawah.') }
  }
  const stop = () => { ctl.current?.stop(); ctl.current = null; setCam(false) }
  useEffect(() => () => ctl.current?.stop(), [])
  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="text-xl font-extrabold">Scan Barang</h1>
      <div className="card space-y-3">
        <video ref={video} className={`w-full rounded-xl bg-black ${cam ? '' : 'hidden'}`} muted playsInline />
        {!cam && <p className="text-sm text-mute">Arahkan kamera ke barcode pada label barang. Setelah terbaca, halaman detail barang terbuka otomatis.</p>}
        <button className={cam ? 'btn2' : 'btn'} onClick={cam ? stop : start}>{cam ? 'Matikan Kamera' : 'Nyalakan Kamera'}</button>
      </div>
      <form className="card space-y-2" onSubmit={e => { e.preventDefault(); find(code); setCode('') }}>
        <label className="text-xs font-bold text-mute">Kode barang (ketik manual atau pakai alat scanner barcode)</label>
        <div className="flex gap-2"><input className="inp" autoFocus placeholder="Contoh: JKN-ELE-0001" value={code} onChange={e => setCode(e.target.value)} /><button className="btn">Cari</button></div>
      </form>
      {msg && <div className="px-4 py-2 rounded-xl text-white font-semibold bg-bad">{msg}</div>}
    </div>)
}
