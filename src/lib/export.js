// CSV dengan penanda "sep=;" agar Excel (termasuk pengaturan regional Indonesia) memisahkan kolom dengan benar.
export function exportCSV(rows, name) {
  if (!rows.length) return false
  const h = Object.keys(rows[0]), q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'
  const csv = '\ufeffsep=;\r\n' + [h, ...rows.map(r => h.map(k => r[k]))].map(r => r.map(q).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `jakkon-${name.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click(); URL.revokeObjectURL(a.href)
  return true
}
