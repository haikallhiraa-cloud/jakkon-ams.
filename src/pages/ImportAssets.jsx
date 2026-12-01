import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth'
import { downloadTemplate, exportXLSX } from '../lib/xlsx'
import { buildRows, createMissing, parseFile, COND } from '../lib/importAssets'
const uniq = a => [...new Map(a.map(x => [x.toLowerCase(), x])).values()]
export default function ImportAssets() {
  const { canWrite } = useAuth()
  const [ref, setRef] = useState(null), [existing, setExisting] = useState([]), [rows, setRows] = useState(null), [fname, setFname] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null)
  async function loadRef() {
    const [c, t, l, d, a] = await Promise.all(['categories', 'asset_types', 'locations', 'departments'].map(n => supabase.from(n).select('*').order('name')).concat(supabase.from('assets').select('name,brand,model,locations(name)').is('deleted_at', null)))
    const e = [c, t, l, d, a].find(x => x.error); if (e) return setErr(e.error.message)
    setRef({ cats: c.data, types: t.data, locs: l.data, deps: d.data }); setExisting(a.data)
  }
  useEffect(() => { loadRef() }, [])
  if (!canWrite) return <div className="card">Impor data hanya untuk Administrator dan Staff.</div>
  const [drag, setDrag] = useState(false), [tpl, setTpl] = useState(false)
  const template = async () => { setTpl(true); setErr(''); try { await downloadTemplate(ref) } catch (x) { setErr('Gagal membuat template: ' + x.message) } setTpl(false) }
  const errFile = () => {
    const h = (rows.raw0 || []).map(x => String(x ?? '')), list = rows.filter(r => r.errors.length)
    exportXLSX(list.map(r => Object.fromEntries([...h.map((k, i) => [k, r.raw[i] ?? null]), ['Keterangan Error', r.errors.join('; ')]])), 'baris error impor', { highlight: h.length + 1, headers: [...h, 'Keterangan Error'] })
  }
  async function load(f) {
    if (!f || !ref || busy) return
    setErr(''); setRows(null); setDone(null); setFname(f.name)
    try { const raw = await parseFile(f), out = buildRows(raw, ref, existing); out.raw0 = raw[0]; setRows(out); if (!out.length) setErr('File tidak berisi data. Isi sheet "Data Aset" mulai baris 2.') } catch (x) { setErr(x.message) }
  }
  const pick = e => { const f = e.target.files?.[0]; e.target.value = ''; load(f) }
  const drop = e => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files?.[0]) }
  const ok = (rows || []).filter(r => !r.errors.length && !r.dup), bad = (rows || []).filter(r => r.errors.length), dup = (rows || []).filter(r => r.dup)
  const nw = { Kategori: uniq(ok.filter(r => r.isNew.cat).map(r => r.names.category)), Jenis: uniq(ok.filter(r => r.isNew.type).map(r => `${r.names.type} (${r.names.category})`)),
    Lokasi: uniq(ok.filter(r => r.isNew.loc).map(r => r.names.location)), Departemen: uniq(ok.filter(r => r.isNew.dep).map(r => r.names.department)) }
  const nNew = Object.values(nw).reduce((s, a) => s + a.length, 0)
  async function run() {
    if (!window.confirm(`Import ${ok.length} aset${nNew ? ` dan buat ${nNew} data baru (kategori, jenis, lokasi, departemen)` : ''}?`)) return
    setBusy(true); setErr(''); let n = 0
    try { await createMissing(supabase, ok, ref) } catch (x) { setBusy(false); return setErr(x.message + ' Tidak ada aset yang diimpor. Kalau Anda Staff, pastikan izin menambah kategori sudah diaktifkan oleh Administrator.') }
    for (let i = 0; i < ok.length; i += 50) {
      const { error } = await supabase.from('assets').insert(ok.slice(i, i + 50).map(r => r.payload))
      if (error) { setBusy(false); setDone({ n }); loadRef(); return setErr(`Gagal pada baris ${ok[i].line} dan sesudahnya: ${error.message}. ${n} aset sebelumnya sudah masuk.`) }
      n += Math.min(50, ok.length - i)
    }
    setBusy(false); setRows(null); setDone({ n }); setFname(''); loadRef()
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Impor Data Aset dari Excel</h1>
      <div className="card space-y-4 text-sm">
        <div className="grid gap-3 md:grid-cols-3">
          {[['1', 'Unduh template Excel', 'File .xlsx berisi dropdown kategori, jenis, lokasi, departemen, dan kondisi sesuai data di sistem, plus sheet Petunjuk.'],
            ['2', 'Isi di Excel', 'Isi sheet "Data Aset" mulai baris 2, satu baris per aset. Kolom bertanda * wajib. Simpan sebagai .xlsx.'],
            ['3', 'Upload & Import', 'Pilih atau tarik file ke kotak di bawah. Hasil pemeriksaan tampil dulu; data baru disimpan setelah Anda klik Import.']].map(([n, t, d]) =>
            <div key={n} className="flex gap-3 p-3 rounded-xl bg-page"><div className="w-7 h-7 shrink-0 rounded-full bg-navy text-white font-bold grid place-items-center">{n}</div><div><div className="font-bold">{t}</div><div className="text-mute">{d}</div></div></div>)}</div>
        <button className="btn" onClick={template} disabled={!ref || tpl}>{tpl ? 'Membuat template...' : 'Unduh Template Excel (.xlsx)'}</button>
        <label onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={drop}
          className={`block border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition ${drag ? 'border-brand bg-soft' : 'border-line hover:bg-page'} ${!ref || busy ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="font-bold text-base">{fname || 'Tarik file Excel ke sini, atau klik untuk memilih'}</div>
          <div className="text-mute mt-1">{fname ? 'Klik atau tarik file lain untuk mengganti' : 'Format .xlsx atau .csv'}</div>
          <input type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={!ref || busy} onChange={pick} /></label>
        <p className="text-mute">Kategori, jenis, lokasi, dan departemen yang <b>belum ada</b> akan dibuat otomatis, jadi periksa ejaannya (misalnya "Elektronk" akan dianggap kategori baru). Daftarnya ditampilkan sebelum Import. Aset yang nama, merek, model, dan lokasinya sama dengan data yang sudah ada akan dilewati sebagai duplikat.</p>
        {ref && <details className="text-mute"><summary className="cursor-pointer font-semibold text-ink">Data yang sudah ada di sistem</summary>
          <p className="mt-2">Kategori dan jenis: {ref.cats.map(c => `${c.name} (${ref.types.filter(t => t.category_id === c.id).map(t => t.name).join(', ')})`).join('; ') || '-'}</p>
          <p>Lokasi: {ref.locs.map(l => l.name).join(', ') || '-'}</p><p>Departemen: {ref.deps.map(d => d.name).join(', ') || '-'}</p><p>Kondisi (harus salah satu): {COND.join(', ')}</p></details>}</div>
      {err && <div className="card text-bad">{err}</div>}
      {done && !err && <div className="px-4 py-2 rounded-xl text-white font-semibold bg-ok">{done.n} aset berhasil diimpor. <Link to="/assets" className="underline">Lihat daftar aset</Link></div>}
      {rows && nNew > 0 && <div className="card text-sm border-amber-300"><div className="font-bold mb-1">Akan dibuat otomatis ({nNew} data baru). Periksa ejaannya:</div>
        {Object.entries(nw).filter(([, a]) => a.length).map(([k, a]) => <div key={k}><b>{k}:</b> {a.join(', ')}</div>)}</div>}
      {rows && <div className="card p-0 overflow-x-auto"><div className="px-5 py-4 flex flex-wrap gap-4 items-center justify-between"><div className="font-bold">{rows.length} baris dibaca: <span className="text-ok">{ok.length} siap</span> · <span className="text-bad">{bad.length} error</span> · <span className="text-amber-700">{dup.length} duplikat (dilewati)</span></div>
        <div className="flex flex-wrap gap-2">{bad.length > 0 && <button className="btn2" onClick={errFile}>Unduh {bad.length} Baris Error</button>}
          <button className="btn" disabled={!ok.length || busy} onClick={run}>{busy ? 'Mengimpor...' : `Import ${ok.length} Aset`}</button></div></div>
        <table className="w-full text-sm"><thead><tr>{['Baris', 'Nama', 'Kategori', 'Jenis', 'Qty', 'Hasil'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.line}><td className="td">{r.line}</td><td className="td">{r.name}</td><td className="td">{r.cat}</td><td className="td">{r.type}</td><td className="td">{String(r.qty)}</td>
            <td className={`td whitespace-normal ${r.errors.length ? 'text-bad' : r.dup ? 'text-amber-700' : 'text-ok'}`}>{r.errors.length ? r.errors.join('; ') : r.dup ? 'Sudah ada di database atau di file ini' : 'Siap' + (r.news.length ? ` (baru: ${r.news.join(', ')})` : '')}</td></tr>)}</tbody></table></div>}
    </div>)
}
