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
  if (/\.xls$/i.test(file.name)) throw new Error('File .xls (Excel lama) belum didukung. Buka di Excel lalu Save As "Excel Workbook (.xlsx)".')
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Format file harus .xlsx atau .csv.')
  const { default: readXlsxFile } = await import('read-excel-file')
  return readXlsxFile(file, { sheet: 1 })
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
const norm = v => String(v ?? '').trim().replace(/\s+/g, ' ')
export function buildRows(raw, ref, existing) {
  const head = (raw[0] || []).map(h => String(h ?? '').replace(/\*/g, '').trim().replace(/\s+/g, ' ').toLowerCase()), idx = {}
  for (const [k, al] of Object.entries(ALIAS)) idx[k] = head.findIndex(h => al.includes(h))
  const miss = Object.entries(REQ).filter(([k]) => idx[k] < 0).map(([, l]) => l)
  if (miss.length) throw new Error('Kolom wajib tidak ditemukan: ' + miss.join(', ') + '. Gunakan template yang disediakan.')
  const lc = s => String(s ?? '').trim().toLowerCase()
  const canon = (list, v) => { const n = norm(v); return list.find(x => lc(x.name) === lc(n))?.name || n }
  const seen = new Set(existing.map(a => [lc(a.name), lc(a.brand), lc(a.model), lc(a.locations?.name)].join('|'))), out = []
  raw.slice(1).forEach((r, i) => {
    if (!r || r.every(c => c == null || String(c).trim() === '')) return
    const c = k => idx[k] < 0 ? '' : (r[idx[k]] instanceof Date ? r[idx[k]] : String(r[idx[k]] ?? '').trim()), errors = []
    const name = norm(c('name')), category = canon(ref.cats, c('category')), catObj = ref.cats.find(x => x.name === category)
    const type0 = norm(c('type')), typeObj = catObj && ref.types.find(t => t.category_id === catObj.id && lc(t.name) === lc(type0)), type = typeObj?.name || type0
    const location = canon(ref.locs, c('location')), department = canon(ref.deps, c('department'))
    const qty = toNum(r[idx.qty]), cond = c('condition') || 'Baik', date = toDate(idx.date < 0 ? null : r[idx.date]), val = c('value') === '' ? 0 : toNum(c('value'))
    if (!name) errors.push('Nama barang kosong')
    if (!category) errors.push('Kategori kosong')
    if (!type) errors.push('Jenis kosong')
    if ([category, type, location, department].some(x => x.length > 80)) errors.push('Nama kategori, jenis, lokasi, atau departemen lebih dari 80 karakter')
    if (!Number.isInteger(qty) || qty < 0) errors.push('Quantity harus bilangan bulat 0 atau lebih')
    if (!COND.some(x => lc(x) === lc(cond))) errors.push(`Kondisi "${cond}" tidak valid`)
    if (date === undefined) errors.push('Format tanggal tidak dikenali (pakai dd/mm/yyyy atau yyyy-mm-dd)')
    if (!(val >= 0)) errors.push('Nilai perolehan tidak valid')
    const isNew = { cat: !!category && !catObj, type: !!type && !typeObj, loc: !!location && !ref.locs.some(x => x.name === location), dep: !!department && !ref.deps.some(x => x.name === department) }
    const key = [lc(name), lc(c('brand')), lc(c('model')), lc(location)].join('|'), dup = !errors.length && seen.has(key)
    if (!errors.length) seen.add(key)
    out.push({ line: i + 2, raw: r, name, cat: category, type, qty, errors, dup, isNew,
      news: [isNew.cat && 'kategori', isNew.type && 'jenis', isNew.loc && 'lokasi', isNew.dep && 'departemen'].filter(Boolean),
      names: { category, type, location, department },
      base: errors.length ? null : { name, brand: c('brand'), model: c('model'), qty_total: qty, unit: c('unit') || 'Unit', condition: COND.find(x => lc(x) === lc(cond)), procurement_date: date, responsible: c('pic'), acquisition_value: val } })
  })
  return out
}
// Membuat kategori, jenis, lokasi, dan departemen yang belum ada, lalu mengisi payload tiap baris.
export async function createMissing(supabase, rows, ref) {
  const lc = s => String(s ?? '').trim().toLowerCase()
  const cats = new Map(ref.cats.map(c => [lc(c.name), c.id])), locs = new Map(ref.locs.map(c => [lc(c.name), c.id])), deps = new Map(ref.deps.map(c => [lc(c.name), c.id]))
  const types = new Map(ref.types.map(t => [t.category_id + '|' + lc(t.name), t.id]))
  const mk = async (table, map, name, key, extra = {}) => {
    if (!name) return null
    if (map.has(key)) return map.get(key)
    const { data, error } = await supabase.from(table).insert({ name, ...extra }).select('id').single()
    if (error) throw new Error(`Gagal menambah "${name}": ${error.message}`)
    map.set(key, data.id); return data.id
  }
  for (const r of rows) {
    const n = r.names, category_id = await mk('categories', cats, n.category, lc(n.category))
    const type_id = await mk('asset_types', types, n.type, category_id + '|' + lc(n.type), { category_id })
    const location_id = await mk('locations', locs, n.location, lc(n.location)), department_id = await mk('departments', deps, n.department, lc(n.department))
    r.payload = { ...r.base, category_id, type_id, location_id, department_id }
  }
}
