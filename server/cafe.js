import { phoneUser } from './phone.js'
import { applyOnce, snapshot, tables, tick, visitor } from '../src/cafe/room.js'

const lease = 45000
const list = 'SELECT * FROM cafe WHERE id = ? OR (touched >= ? AND id GLOB ?)'
const renew =
  'INSERT INTO cafe(id, touched, data) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET touched=excluded.touched, data=excluded.data'
const initial = 'INSERT OR IGNORE INTO cafe(id, touched, data) VALUES(?, ?, ?)'
const update = 'UPDATE cafe SET touched=?,data=?,revision=revision+1 WHERE id=? AND revision=?'

export async function cafeUser(token, vip = false) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return (
    (vip ? 'v-' : '') +
    Array.from(new Uint8Array(hash, 0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
  )
}

// Only the authenticated owner can discover their active floor on a fresh page.
export async function occupiedFloor(db, token) {
  const id = await cafeUser(token)
  const { results } = await db.prepare("SELECT id,data FROM cafe WHERE id IN ('room','vip')").bind().all()
  for (const row of results) {
    const vip = row.id === 'vip'
    const player = vip ? 'v-' + id : id
    if (
      JSON.parse(row.data).some((t) => t?.phase === 'play' && t.seats.some((p) => p.id === player && !p.wait))
    )
      return vip ? 2 : 1
  }
}

// Sessions supply only their own pose and an intent. Updating a single versioned
// seating plan keeps simultaneous joins, moves and timed turns atomic across workers.
export async function handle(db, body, now = Date.now(), publish) {
  if (!/^[a-f0-9]{48}$/.test(body?.token) || !body?.pose || typeof body?.type !== 'string') return null
  const vip = body.floor === 2
  const [id, user] = await Promise.all([cafeUser(body.token, vip), phoneUser(body.token)])
  return processFloor(db, vip, visitor(id, body.pose), body, now, publish, user)
}

// The VM can advance an expired turn without impersonating a player or
// renewing an absent guest. Other hosts continue to tick on requests.
export function advanceFloor(db, floor, now, publish) {
  return processFloor(db, floor === 2, null, null, now, publish)
}
async function processFloor(db, vip, me, body, now, publish, user) {
  // Keep the profile key in private presence metadata. Resolve the display
  // name at read time so a saved seat never retains a revoked badge.
  function guest(person, profile) {
    const plate = db.plates?.get(profile)
    return plate ? { ...person, plate } : person
  }
  const roomId = vip ? 'vip' : 'room',
    id = me?.id
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args)
  let requested = true
  for (let attempt = 0; attempt < 6; attempt++) {
    const rows = (await stmt(list, roomId, now - lease, vip ? 'v-*' : '[0-9a-f]*').all()).results
    const saved = rows.find((r) => r.id === roomId)
    const prev = rows.find((r) => r.id === id)
    const live = []
    const changes = []
    let prior
    for (const row of rows) {
      if (row.id === roomId) continue
      // The page identifier and visibility revision stay in the presence row,
      // never in a public visitor, a hand, or a seat.
      const { presence, ...person } = JSON.parse(row.data)
      if (row.id === id) prior = presence
      else if (!presence?.away) live.push(guest(person, presence?.user))
    }
    const away = body?.type === 'away' || body?.type === 'quit'
    const session =
      typeof body?.session === 'string' && /^[a-f0-9]{24}$/.test(body.session) ? body.session : ''
    const cycle = Number.isSafeInteger(body?.cycle) ? body.cycle : 0
    if (
      me &&
      prior &&
      ((away && prior.session !== session) || (prior.session === session && cycle < prior.cycle))
    )
      return { ignored: true }
    if (me && (!away || prev)) {
      if (!prev && live.length >= 64) return { error: 'Tầng này đã đủ khách' }
      if (!away) live.push(guest(me, user))
      const data = JSON.stringify({ ...me, presence: { session, cycle, away, user } })
      if (requested && (!prev || prev.data !== data || now - prev.touched >= 8000)) {
        changes.push(stmt(renew, id, now, data))
        if (!prev)
          changes.push(
            stmt('DELETE FROM cafe WHERE id NOT IN (?,?) AND touched < ?', 'room', 'vip', now - lease)
          )
      }
    }
    const room = saved ? JSON.parse(saved.data) : tables()
    const previous = publish && room.map((t) => JSON.stringify(t))
    tick(room, live, now)
    let error
    try {
      if (me && !away) applyOnce(room, me, body, now)
    } catch (e) {
      error = e.message
    }
    const data = JSON.stringify(room)
    const changed = saved ? saved.data !== data : room.some(Boolean)
    if (changed)
      changes.push(saved ? stmt(update, now, data, roomId, saved.revision) : stmt(initial, roomId, now, data))
    if (changes.length) {
      const result = await db.batch(changes)
      requested = false
      if (changed && !result.at(-1).meta.changes) continue
    }
    const revision = (saved?.revision || 0) + Number(changed)
    if (changed && publish) {
      const indices = room.flatMap((t, i) => (JSON.stringify(t) === previous[i] ? [] : [i]))
      publish(vip ? 2 : 1, room, indices, now, revision)
    }
    if (!me) return { tables: room, revision }
    return { ...snapshot(room, live, id, now, error), revision }
  }
  return { error: 'Bàn đang thay đổi, thử lại nhé' }
}
export async function endpoint(request, db, publish, onHttp) {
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
    out = await handle(db, body, Date.now(), publish)
    if (out?.tables) onHttp?.(out, body)
  }
  return Response.json(out, { status: out ? 200 : 400, headers: { 'Cache-Control': 'private, no-store' } })
}
