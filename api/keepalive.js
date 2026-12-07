// Cron harian Vercel: ping Supabase agar project free plan tidak di-pause karena jarang dipakai.
// Jadwal diatur di vercel.json → "crons". Bisa juga dibuka manual: /api/keepalive
const URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://zobrfumhdpnpmwsdmpyl.supabase.co'
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_bHItQjKGDV8ZWinEM2G-JQ_OdYTmvuI'

export default async function handler(req, res) {
  const source = req.headers['user-agent']?.includes('vercel-cron') ? 'cron' : 'manual'
  try {
    const r = await fetch(`${URL}/rest/v1/rpc/keepalive_ping`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_source: source })
    })
    const body = await r.text()
    if (!r.ok) return res.status(502).json({ ok: false, status: r.status, error: body })
    return res.status(200).json({ ok: true, source, last_ping: JSON.parse(body) })
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) })
  }
}
