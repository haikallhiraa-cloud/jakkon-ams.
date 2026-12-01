// Pembuatan file Excel (.xlsx) asli. exceljs dimuat hanya saat dibutuhkan agar halaman lain tetap ringan.
import { COND } from './importAssets'
const NAVY = 'FF0B2E59', SOFT = 'FFE8EEF6'
const loadExcel = () => import('exceljs').then(m => m.default || m)
const fname = name => `jakkon-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${new Date().toISOString().slice(0, 10)}.xlsx`
async function save(wb, name) {
  const buf = await wb.xlsx.writeBuffer(), a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  a.download = fname(name); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function styleHeader(ws, n) {
  const row = ws.getRow(1); row.height = 22
  for (let i = 1; i <= n; i++) {
    const c = row.getCell(i)
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { vertical: 'middle', wrapText: true }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }
  }
  ws.views = [{ state: 'frozen', ySplit: 1 }]
}
const width = (h, vals) => Math.min(50, Math.max(10, String(h).length + 2, ...vals.map(v => String(v ?? '').length + 2)))

// Tabel biasa (Export Excel di Semua Aset dan Reports). Mengembalikan false bila tidak ada data.
export function exportXLSX(rows, name, extra = {}) {
  if (!rows.length) return false
  ;(async () => {
    const ExcelJS = await loadExcel(), wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Data')
    const h = extra.headers || Object.keys(rows[0])
    ws.columns = h.map(k => ({ header: k, key: k, width: width(k, rows.slice(0, 300).map(r => r[k])) }))
    rows.forEach(r => ws.addRow(h.map(k => r[k] ?? null)))
    styleHeader(ws, h.length); ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: h.length } }
    if (extra.highlight) ws.getColumn(extra.highlight).eachCell((c, i) => { if (i > 1) { c.font = { color: { argb: 'FFB91C1C' } }; c.alignment = { wrapText: true } } })
    await save(wb, name)
  })().catch(e => alert('Gagal membuat file Excel: ' + e.message))
  return true
}

export const TEMPLATE_COLS = [
  { h: 'Nama Barang', req: 1, w: 32, note: 'Wajib. Nama aset, misalnya "Laptop Lenovo ThinkPad".' },
  { h: 'Kategori', req: 1, w: 22, list: 'cat', note: 'Wajib. Pilih dari daftar. Nama baru boleh diketik dan akan dibuat otomatis.' },
  { h: 'Jenis', req: 1, w: 20, list: 'type', note: 'Wajib. Pilih dari daftar (lihat sheet Referensi untuk pasangan kategori-jenis). Nama baru akan dibuat otomatis.' },
  { h: 'Merek', w: 16, note: 'Opsional.' },
  { h: 'Model', w: 20, note: 'Opsional. Model atau spesifikasi.' },
  { h: 'Quantity', req: 1, w: 11, note: 'Wajib. Bilangan bulat 0 atau lebih.' },
  { h: 'Satuan', w: 10, note: 'Opsional. Kosong = Unit.' },
  { h: 'Lokasi', w: 30, list: 'loc', note: 'Pilih dari daftar. Nama baru akan dibuat otomatis.' },
  { h: 'Departemen', w: 18, list: 'dep', note: 'Pilih dari daftar. Nama baru akan dibuat otomatis.' },
  { h: 'Kondisi', w: 14, list: 'cond', note: `Pilih salah satu: ${COND.join(', ')}. Kosong = Baik.` },
  { h: 'Tanggal Pengadaan', w: 18, note: 'Opsional. Format dd/mm/yyyy, contoh 15/03/2026.' },
  { h: 'Penanggung Jawab', w: 20, note: 'Opsional.' },
  { h: 'Nilai Perolehan', w: 16, note: 'Opsional. Angka rupiah tanpa titik/Rp, contoh 16500000.' }]
const ROWS = 1000

// Template impor: sheet "Data Aset" (diisi), "Petunjuk", dan "Referensi" (sumber dropdown dari data sistem).
export async function downloadTemplate(ref) {
  const ExcelJS = await loadExcel(), wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Data Aset'), guide = wb.addWorksheet('Petunjuk'), rs = wb.addWorksheet('Referensi')
  const typeName = t => t.name, catOf = id => ref.cats.find(c => c.id === id)?.name || '-'
  const lists = { cat: ref.cats.map(c => c.name), type: [...new Set(ref.types.map(typeName))].sort(), loc: ref.locs.map(l => l.name), dep: ref.deps.map(d => d.name), cond: COND }
  // Referensi
  const refCols = [['Kategori', lists.cat], ['Jenis', lists.type], ['Lokasi', lists.loc], ['Departemen', lists.dep], ['Kondisi', lists.cond]]
  const range = {}
  refCols.forEach(([h, vals], i) => {
    const col = String.fromCharCode(65 + i); rs.getCell(`${col}1`).value = h
    vals.forEach((v, j) => { rs.getCell(`${col}${j + 2}`).value = v })
    rs.getColumn(i + 1).width = width(h, vals)
    if (vals.length) range[['cat', 'type', 'loc', 'dep', 'cond'][i]] = `Referensi!$${col}$2:$${col}$${vals.length + 1}`
  })
  rs.getCell('G1').value = 'Kategori'; rs.getCell('H1').value = 'Jenis di kategori ini'
  ref.types.map(t => [catOf(t.category_id), t.name]).sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])).forEach(([c, t], j) => { rs.getCell(`G${j + 2}`).value = c; rs.getCell(`H${j + 2}`).value = t })
  rs.getColumn(7).width = 22; rs.getColumn(8).width = 26
  styleHeader(rs, 8); rs.getCell('F1').fill = { type: 'pattern', pattern: 'none' }
  // Data Aset
  ws.columns = TEMPLATE_COLS.map(c => ({ header: c.req ? `${c.h} *` : c.h, width: c.w }))
  styleHeader(ws, TEMPLATE_COLS.length)
  TEMPLATE_COLS.forEach((c, i) => {
    const col = ws.getColumn(i + 1), hc = ws.getRow(1).getCell(i + 1)
    hc.note = c.note
    if (c.req) hc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16457F' } }
    let dv = null
    if (c.list && range[c.list]) dv = { type: 'list', allowBlank: true, formulae: [range[c.list]], showErrorMessage: true,
      errorStyle: c.list === 'cond' ? 'stop' : 'warning', errorTitle: 'Tidak ada di daftar',
      error: c.list === 'cond' ? `Kondisi harus salah satu: ${COND.join(', ')}` : 'Nama ini belum ada di sistem dan akan dibuat baru saat impor. Klik Yes bila memang benar, No untuk memperbaiki ejaan.' }
    if (c.h === 'Quantity') dv = { type: 'whole', operator: 'greaterThanOrEqual', formulae: [0], allowBlank: true, showErrorMessage: true, errorTitle: 'Quantity tidak valid', error: 'Isi bilangan bulat 0 atau lebih.' }
    if (c.h === 'Tanggal Pengadaan') { col.numFmt = 'dd/mm/yyyy'; dv = { type: 'date', operator: 'greaterThan', formulae: [new Date(1990, 0, 1)], allowBlank: true, showErrorMessage: true, errorStyle: 'warning', errorTitle: 'Tanggal', error: 'Isi tanggal dengan format dd/mm/yyyy.' } }
    if (c.h === 'Nilai Perolehan') { col.numFmt = '#,##0'; dv = { type: 'decimal', operator: 'greaterThanOrEqual', formulae: [0], allowBlank: true, showErrorMessage: true, errorTitle: 'Nilai tidak valid', error: 'Isi angka 0 atau lebih tanpa "Rp".' } }
    if (dv) for (let r = 2; r <= ROWS + 1; r++) ws.getCell(r, i + 1).dataValidation = dv
  })
  // Petunjuk
  guide.getColumn(1).width = 22; guide.getColumn(2).width = 90
  const g = [['CARA MENGISI', ''], ['1', 'Isi data aset di sheet "Data Aset" mulai baris 2. Satu baris = satu aset. Jangan ubah judul kolom.'],
    ['2', 'Kolom bertanda * wajib diisi. Kolom Kategori, Jenis, Lokasi, Departemen, dan Kondisi punya dropdown dari data sistem.'],
    ['3', 'Nama kategori/jenis/lokasi/departemen yang belum ada akan dibuat otomatis saat impor, jadi periksa ejaannya.'],
    ['4', 'Simpan file (.xlsx), lalu buka menu Impor Data di JAKKON AMS dan pilih/tarik file ini.'],
    ['5', 'Baris yang error tidak diimpor. Unduh "baris error", perbaiki, lalu impor file itu lagi.'],
    ['6', 'Aset dengan nama, merek, model, dan lokasi yang sama dengan data yang sudah ada dianggap duplikat dan dilewati.'], ['', ''], ['KOLOM', 'KETERANGAN'],
    ...TEMPLATE_COLS.map(c => [c.h + (c.req ? ' *' : ''), c.note]), ['', ''], ['CONTOH', 'Laptop Lenovo ThinkPad | Elektronik | Laptop | Lenovo | T14 i5 16GB | 10 | Unit | Gedung A - Lantai 1 | IT | Baik | 15/03/2026 | Budi | 16500000']]
  g.forEach(r => guide.addRow(r))
  guide.eachRow(r => { r.getCell(2).alignment = { wrapText: true, vertical: 'top' }; r.getCell(1).alignment = { vertical: 'top' } })
  ;[1, 9, g.length].forEach(n => { const r = guide.getRow(n); r.font = { bold: true, color: { argb: NAVY } }; [1, 2].forEach(i => { r.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } } }) })
  await save(wb, 'template impor aset')
}
