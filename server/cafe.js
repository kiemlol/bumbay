import { act, snapshot, tables, tick, visitor } from '../src/cafe/room.js'

const lease = 45000
const list = 'SELECT * FROM cafe WHERE id = ? OR touched >= ?'
const renew =
  'INSERT INTO cafe(id, touched, data) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET touched=excluded.touched, data=excluded.data'
const initial = 'INSERT OR IGNORE INTO cafe(id, touched, data) VALUES(?, ?, ?)'
const update = 'UPDATE cafe SET touched=?,data=?,revision=revision+1 WHERE id=? AND revision=?'

// Sessions supply only their own pose and an intent. Updating a single versioned
// seating plan keeps simultaneous joins, moves and timed turns atomic across workers.
export async function handle(db, body, now = Date.now()) {
  if (!/^[a-f0-9]{48}$/.test(body?.token) || !body?.pose || typeof body?.type !== 'string') return null
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.token))
  const id = Array.from(new Uint8Array(hash, 0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
  const me = visitor(id, body.pose)
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args)
  let requested = true
  for (let attempt = 0; attempt < 6; attempt++) {
    const rows = (await stmt(list, 'room', now - lease).all()).results
    const saved = rows.find((r) => r.id === 'room')
    const prev = rows.find((r) => r.id === id)
    const live = rows.filter((r) => r.id !== 'room' && r.id !== id).map((r) => JSON.parse(r.data))
    const changes = []
    if (body.type !== 'quit') {
      if (!prev && live.length >= 64) return { error: 'Quán đã đủ khách' }
      live.push(me)
      const data = JSON.stringify(me)
      if (requested && (!prev || prev.data !== data || now - prev.touched >= 8000)) {
        changes.push(stmt(renew, id, now, data))
        if (!prev) changes.push(stmt('DELETE FROM cafe WHERE id <> ? AND touched < ?', 'room', now - lease))
      }
    } else if (requested) changes.push(stmt('DELETE FROM cafe WHERE id = ?', id))
    const room = saved ? JSON.parse(saved.data) : tables()
    tick(room, live, now)
    let error
    try {
      act(room, me, body, now)
    } catch (e) {
      error = e.message
    }
    const data = JSON.stringify(room)
    const changed = saved ? saved.data !== data : room.some(Boolean)
    if (changed)
      changes.push(saved ? stmt(update, now, data, 'room', saved.revision) : stmt(initial, 'room', now, data))
    if (changes.length) {
      const result = await db.batch(changes)
      requested = false
      if (changed && !result.at(-1).meta.changes) continue
    }
    return snapshot(room, live, id, now, error)
  }
  return { error: 'Bàn đang thay đổi, thử lại nhé' }
}
export async function endpoint(request, db) {
  const origin = request.headers.get('origin')
  if (
    request.method !== 'POST' ||
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return new Response(null, { status: 403 })
  if (Number(request.headers.get('content-length')) > 4096) return new Response(null, { status: 413 })
  const text = await request.text()
  let out
  if (text.length <= 4096) {
    let body
    try {
      body = JSON.parse(text)
    } catch {
      return new Response(null, { status: 400 })
    }
    out = await handle(db, body)
  }
  return Response.json(out, { status: out ? 200 : 400, headers: { 'Cache-Control': 'private, no-store' } })
}
