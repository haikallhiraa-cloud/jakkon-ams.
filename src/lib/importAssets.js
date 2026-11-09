export const COND = ['Baik', 'Cukup', 'Rusak Ringan', 'Rusak Berat']
const ALIAS = {
  name: ['nama barang', 'nama', 'nama aset'], category: ['kategori'], type: ['jenis', 'jenis barang'], brand: ['merek'], model: ['model', 'model / spesifikasi', 'spesifikasi', 'model/spesifikasi'],
  qty: ['quantity', 'qty', 'jumlah'], unit: ['satuan'], location: ['lokasi'], department: ['departemen', 'divisi', 'departemen / divisi'], condition: ['kondisi'],
  date: ['tanggal pengadaan', 'tanggal pembelian', 'tgl pengadaan'], pic: ['penanggung jawab', 'pic'], value: ['nilai perolehan', 'nilai perolehan (rp)', 'nilai', 'nilai (rp)'] }
const REQ = { name: 'Nama Barang', category: 'Kategori', type: 'Jenis', qty: 'Quantity' }
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '')
  if (/^sep=/i.test(text)) text = text.replace(/^[^\r\n]*\r?\n/, '')
  const first = text.split(/\r?\n/)[0], d = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ','
  const rows = []; let row = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === d) { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' }
    else cur += c
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row) }
  return rows
}
export async function parseFile(file) {
  if (/\.csv$/i.test(file.name)) return parseCSV(await file.text())
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Format file harus .xlsx atau .csv.')
  const { default: readXlsxFile } = await import('read-excel-file')
  return readXlsxFile(file)
}
const valid = v => { const t = new Date(v + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === v ? v : undefined }
const toDate = v => {
  if (v == null || v === '') return null
  if (v instanceof Date) return isNaN(v) ? undefined : v.toISOString().slice(0, 10)
  const s = String(v).trim(); let m
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return valid(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`)
  if ((m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) return valid(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`)
  return undefined
}
const toNum = v => {
  if (typeof v === 'number') return v
  let s = String(v ?? '').replace(/[^\d.,-]/g, '')
  if (!s) return NaN
  s = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.')
  return Number(s)
}
export function buildRows(raw, ref, existing) {
  const head = (raw[0] || []).map(h => String(h ?? '').trim().toLowerCase()), idx = {}
  for (const [k, al] of Object.entries(ALIAS)) idx[k] = head.findIndex(h => al.includes(h))
  const miss = Object.entries(REQ).filter(([k]) => idx[k] < 0).map(([, l]) => l)
  if (miss.length) throw new Error('Kolom wajib tidak ditemukan: ' + miss.join(', ') + '. Gunakan template yang disediakan.')
  const lc = s => String(s ?? '').trim().toLowerCase(), by = (list, v) => list.find(x => lc(x.name) === lc(v))
  const seen = new Set(existing.map(a => [lc(a.name), lc(a.brand), lc(a.model)].join('|'))), out = []
  raw.slice(1).forEach((r, i) => {
    if (!r || r.every(c => c == null || String(c).trim() === '')) return
    const c = k => idx[k] < 0 ? '' : (r[idx[k]] instanceof Date ? r[idx[k]] : String(r[idx[k]] ?? '').trim()), errors = []
    const name = c('name'), cat = by(ref.cats, c('category')), type = cat && ref.types.find(t => t.category_id === cat.id && lc(t.name) === lc(c('type')))
    const loc = c('location') ? by(ref.locs, c('location')) : null, dep = c('department') ? by(ref.deps, c('department')) : null
    const qty = toNum(r[idx.qty]), cond = c('condition') || 'Baik', date = toDate(idx.date < 0 ? null : r[idx.date]), val = c('value') === '' ? 0 : toNum(c('value'))
    if (!name) errors.push('Nama barang kosong')
    if (!cat) errors.push(`Kategori "${c('category')}" tidak ada`); else if (!type) errors.push(`Jenis "${c('type')}" tidak ada di kategori ${cat.name}`)
    if (!Number.isInteger(qty) || qty < 0) errors.push('Quantity harus bilangan bulat 0 atau lebih')
    if (c('location') && !loc) errors.push(`Lokasi "${c('location')}" tidak ada`)
    if (c('department') && !dep) errors.push(`Departemen "${c('department')}" tidak ada`)
    if (!COND.some(x => lc(x) === lc(cond))) errors.push(`Kondisi "${cond}" tidak valid`)
    if (date === undefined) errors.push('Format tanggal tidak dikenali (pakai dd/mm/yyyy atau yyyy-mm-dd)')
    if (!(val >= 0)) errors.push('Nilai perolehan tidak valid')
    const key = [lc(name), lc(c('brand')), lc(c('model'))].join('|'), dup = !errors.length && seen.has(key)
    if (!errors.length) seen.add(key)
    out.push({ line: i + 2, name, cat: cat?.name || c('category'), type: c('type'), qty, errors, dup,
      payload: errors.length ? null : { name, category_id: cat.id, type_id: type.id, brand: c('brand'), model: c('model'), qty_total: qty, unit: c('unit') || 'Unit',
        location_id: loc?.id ?? null, department_id: dep?.id ?? null, condition: COND.find(x => lc(x) === lc(cond)), procurement_date: date, responsible: c('pic'), acquisition_value: val } })
  })
  return out
}
