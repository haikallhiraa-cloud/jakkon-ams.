import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { canPrompt, isIOS, isStandalone, onInstallChange, promptInstall } from '../lib/pwa'

export default function InstallButton({ className = '' }) {
  const [, force] = useState(0), [help, setHelp] = useState(false)
  useEffect(() => onInstallChange(() => force(n => n + 1)), [])
  if (isStandalone()) return null
  const ios = isIOS()
  if (!canPrompt() && !ios) return null
  return (<>
    <button onClick={() => (canPrompt() ? promptInstall() : setHelp(true))} className={`btn w-full flex items-center justify-center gap-2 ${className}`}><Download size={16} />Instal Aplikasi</button>
    {help && <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50" onClick={() => setHelp(false)}>
      <div className="bg-white rounded-2xl p-5 w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Instal JAKKON AMS</h2><button onClick={() => setHelp(false)} aria-label="Tutup"><X size={18} /></button></div>
        <ol className="list-decimal pl-5 text-sm space-y-1 text-ink">
          <li>Buka halaman ini di <b>Safari</b>.</li>
          <li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li>
          <li>Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.</li>
        </ol>
      </div></div>}
  </>)
}
