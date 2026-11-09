import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { exportCSV } from '../lib/export'
import { buildRows, parseFile, COND } from '../lib/importAssets'
export default function ImportAssets() {
  const { canWrite } = useAuth()
  const [ref, setRef] = useState(null), [existing, setExisting] = useState([]), [rows, setRows] = useState(null), [fname, setFname] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null)
  useEffect(() => { (async () => {
    const [c, t, l, d, a] = await Promise.all(['categories', 'asset_types', 'locations', 'departments'].map(n => supabase.from(n).select('*').order('name')).concat(supabase.from('assets').select('name,brand,model').is('deleted_at', null)))
    const e = [c, t, l, d, a].find(x => x.error); if (e) return setErr(e.error.message)
    setRef({ cats: c.data, types: t.data, locs: l.data, deps: d.data }); setExisting(a.data)
  })() }, [])
  if (!canWrite) return <div className="card">Impor data hanya untuk Administrator dan Staff.</div>
  const template = () => exportCSV([
    { 'Nama Barang': 'Laptop Lenovo ThinkPad', Kategori: 'Elektronik', Jenis: 'Laptop', Merek: 'Lenovo', Model: 'T14 i5 16GB', Quantity: 10, Satuan: 'Unit', Lokasi: 'Gedung A - Lantai 1', Departemen: 'IT', Kondisi: 'Baik', 'Tanggal Pengadaan': '15/03/2026', 'Penanggung Jawab': 'Nama PIC', 'Nilai Perolehan': 16500000 },
    { 'Nama Barang': 'Kursi Ergonomis', Kategori: 'Peralatan Kantor', Jenis: 'Kursi', Merek: 'Ergotec', Model: 'EC-200', Quantity: 40, Satuan: 'Unit', Lokasi: 'Gedung A - Lantai 2', Departemen: 'Umum', Kondisi: 'Baik', 'Tanggal Pengadaan': '02/09/2026', 'Penanggung Jawab': 'Nama PIC', 'Nilai Perolehan': 1250000 }], 'template impor aset')
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setRows(null); setDone(null); setFname(f.name)
    try { setRows(buildRows(await parseFile(f), ref, existing)) } catch (x) { setErr(x.message) }
  }
  const ok = (rows || []).filter(r => !r.errors.length && !r.dup), bad = (rows || []).filter(r => r.errors.length), dup = (rows || []).filter(r => r.dup)
  async function run() {
    if (!window.confirm(`Import ${ok.length} aset ke database?`)) return
    setBusy(true); setErr(''); let n = 0
    for (let i = 0; i < ok.length; i += 50) {
      const { error } = await supabase.from('assets').insert(ok.slice(i, i + 50).map(r => r.payload))
      if (error) { setBusy(false); setDone({ n }); return setErr(`Gagal pada baris ${ok[i].line} dan sesudahnya: ${error.message}. ${n} aset sebelumnya sudah masuk.`) }
      n += Math.min(50, ok.length - i)
    }
    setBusy(false); setRows(null); setDone({ n }); setFname('')
    const a = await supabase.from('assets').select('name,brand,model').is('deleted_at', null); setExisting(a.data || [])
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Impor Data Aset dari Excel</h1>
      <div className="card space-y-3 text-sm">
        <p>1. Unduh template, isi data aset di Excel, lalu simpan sebagai <b>.xlsx</b> (atau .csv). 2. Pilih file di bawah. Sistem memeriksa setiap baris dan menampilkan hasilnya sebelum apa pun disimpan. 3. Klik Import untuk memasukkan baris yang valid.</p>
        <div className="flex flex-wrap gap-2 items-center"><button className="btn2" onClick={template}>Unduh Template</button>
          <label className="btn cursor-pointer">Pilih File Excel<input type="file" accept=".xlsx,.csv" className="hidden" disabled={!ref || busy} onChange={pick} /></label>{fname && <span className="text-mute">{fname}</span>}</div>
        {ref && <details className="text-mute"><summary className="cursor-pointer font-semibold text-ink">Nilai yang dikenali sistem</summary>
          <p className="mt-2">Kategori dan jenis: {ref.cats.map(c => `${c.name} (${ref.types.filter(t => t.category_id === c.id).map(t => t.name).join(', ')})`).join('; ')}</p>
          <p>Lokasi: {ref.locs.map(l => l.name).join(', ') || '-'}</p><p>Departemen: {ref.deps.map(d => d.name).join(', ') || '-'}</p><p>Kondisi: {COND.join(', ')}</p>
          <p>Kategori, jenis, lokasi, dan departemen harus sudah ada. Tambahkan dulu di menu Kategori Aset atau Lokasi Aset bila belum ada.</p></details>}</div>
      {err && <div className="card text-bad">{err}</div>}
      {done && !err && <div className="px-4 py-2 rounded-xl text-white font-semibold bg-ok">{done.n} aset berhasil diimpor. <Link to="/assets" className="underline">Lihat daftar aset</Link></div>}
      {rows && <div className="card p-0 overflow-x-auto"><div className="px-5 py-4 flex flex-wrap gap-4 items-center justify-between"><div className="font-bold">{rows.length} baris dibaca: <span className="text-ok">{ok.length} siap</span> · <span className="text-bad">{bad.length} error</span> · <span className="text-amber-700">{dup.length} duplikat (dilewati)</span></div>
        <button className="btn" disabled={!ok.length || busy} onClick={run}>{busy ? 'Mengimpor...' : `Import ${ok.length} Aset`}</button></div>
        <table className="w-full text-sm"><thead><tr>{['Baris', 'Nama', 'Kategori', 'Jenis', 'Qty', 'Hasil'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.line}><td className="td">{r.line}</td><td className="td">{r.name}</td><td className="td">{r.cat}</td><td className="td">{r.type}</td><td className="td">{String(r.qty)}</td>
            <td className={`td whitespace-normal ${r.errors.length ? 'text-bad' : r.dup ? 'text-amber-700' : 'text-ok'}`}>{r.errors.length ? r.errors.join('; ') : r.dup ? 'Sudah ada di database atau di file ini' : 'Siap'}</td></tr>)}</tbody></table></div>}
    </div>)
}
