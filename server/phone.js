import { blank, change, letters } from '../src/phone/network.js'
const maxBytes = 24000000
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const clamp = (n, m) => (Number.isInteger(n) && n >= 0 && n <= m ? n : 0)
const costume = [5, 5, 4, 4]
function pose(data) {
  const p = data || {}
  if (
    !['port', 'lake'].includes(p.zone) ||
    ![p.x, p.y, p.z, p.a].every((v) => Number.isFinite(v) && Math.abs(v) < 500)
  )
    return
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    a: p.a,
    tilt: Number.isFinite(p.tilt) ? Math.max(-1.05, Math.min(1.21, p.tilt)) : 0,
    zone: p.zone,
    pet: clamp(p.pet, 10),
    wear: costume.map((m, i) => clamp(p.wear?.[i], m)),
    colors: costume.map((_, i) => clamp(p.colors?.[i], 7)),
    mode: ['home', 'social', 'rear', 'selfie'].includes(p.mode) ? p.mode : '',
    finish: clamp(p.finish, 2),
    tap: clamp(p.tap, 999999),
    record: !!p.record,
  }
}
async function run(db, me, b, now) {
  const { type } = b
  const q = (s, ...v) => db.prepare(s).bind(...v)
  const all = async (...args) => (await q(...args).all()).results
  if (type === 'pulse') {
    const p = pose(b.pose)
    if (!p || !/^([0-9a-f]{24})$/.test(b.tab)) return json(null, 400)
    const uid = 'here:' + me + ':' + b.tab
    await q(
      'INSERT INTO phone_data VALUES(?,1,?,?) ON CONFLICT(id) DO UPDATE SET changed=excluded.changed,doc=excluded.doc',
      uid,
      now,
      JSON.stringify(p)
    ).run()
    const nearby = await all(
      "SELECT id,doc FROM phone_data WHERE id LIKE 'here:%' AND id<>? AND changed>? ORDER BY changed DESC LIMIT 32",
      uid,
      now - 7700
    )
    if (Math.random() < 0.025)
      await q("DELETE FROM phone_data WHERE id LIKE 'here:%' AND changed<?", now - 60000).run()
    const peers = nearby.map((r) => ({ ...JSON.parse(r.doc), id: r.id.slice(-24), user: r.id.split(':')[1] }))
    return json({ peers: peers.filter((r) => r.zone === p.zone), online: peers.map((r) => r.user) })
  }
  if (type === 'media') {
    if (!/^[0-9a-f-]{36}$/.test(b.id)) return json(null, 400)
    const parts = await all(
      "SELECT data FROM phone_media WHERE id=? AND (audience='feed' OR owner=? OR audience=?) ORDER BY part",
      b.id,
      me,
      me
    )
    return parts.length ? json({ url: parts.map((p) => p.data).join('') }) : json(null, 404)
  }
  let media
  const id = crypto.randomUUID(),
    pieces = []
  if (b.file) {
    if (
      !['send', 'post'].includes(type) ||
      typeof b.file !== 'string' ||
      b.file.length > maxBytes ||
      !/^data:(image\/jpeg|video\/(webm|mp4));base64,[a-zA-Z0-9+/]+=*$/.test(b.file)
    )
      return json({ error: 'Chỉ đính kèm được ảnh và video từ thư viện, tối đa 17 MB.' }, 400)
    media = { id, kind: b.file.startsWith('data:image') ? 'photo' : 'video' }
    // Keep every row below the D1 value limit. A recipient can only
    // retrieve an attachment through the same permission as the message.
    for (let i = 0; i < b.file.length; i += 700000)
      pieces.push(
        q(
          'INSERT INTO phone_media VALUES(?,?,?,?,?)',
          id,
          i,
          me,
          type === 'send' ? b.to : 'feed',
          b.file.slice(i, i + 700000)
        )
      )
  }
  async function result(hub) {
    const mail = await all(
      'SELECT doc,seen FROM phone_mail WHERE sender=? OR recipient=? ORDER BY sent DESC LIMIT 400',
      me,
      me
    )
    return json({ me, hub, mail: mail.reverse().map((m) => ({ ...JSON.parse(m.doc), read: !!m.seen })) })
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const [row] = await all('SELECT doc,revision FROM phone_data WHERE id=?', 'square')
    const hub = row ? JSON.parse(row.doc) : blank()
    const register = !hub.users[me]
    if (register) {
      change(hub, me, { type: 'register', pet: b.pet })
      // A direct first message also needs a stable profile in the recipient's directory.
      if (type === 'send' || type === 'read') {
        const registered = await run(db, me, { type: 'sync', pet: b.pet }, now)
        if (!registered.ok) return registered
        continue
      }
    }
    if (type === 'sync' && !register) return result(hub)
    if (type === 'read') {
      if (typeof b.to !== 'string') return json(null, 400)
      await q('UPDATE phone_mail SET seen=1 WHERE recipient=? AND sender=? AND seen=0', me, b.to).run()
      return result(hub)
    }
    if (type === 'send') {
      const items = letters(hub, me, b, now, id, media)
      await db.batch([
        ...pieces,
        ...items.map((m) =>
          q('INSERT INTO phone_mail VALUES (?,?,?,?,?,?)', m.id, m.by, m.to, m.at, +m.read, JSON.stringify(m))
        ),
      ])
      return result(hub)
    }
    if (type !== 'sync') change(hub, me, b, now, id, media)
    const doc = JSON.stringify(hub)
    if (new TextEncoder().encode(doc).length > 1850000)
      return json({ error: 'Bảng tin đã đầy. Hãy xóa bớt bài cũ.' }, 409)
    // A conditional revision prevents concurrent likes and comments from
    // overwriting each other. The feed only sees a complete upload.
    const save = row
      ? q(
          'UPDATE phone_data SET doc=?,revision=revision+1,changed=? WHERE id=? AND revision=?',
          doc,
          now,
          'square',
          row.revision
        )
      : q('INSERT OR IGNORE INTO phone_data VALUES(?,1,?,?)', 'square', now, doc)
    const [saved] = await db.batch([save, ...pieces])
    if (saved.meta.changes) {
      if (type === 'delete')
        await q("DELETE FROM phone_media WHERE owner=? AND audience='feed' AND id=?", me, b.target).run()
      return result(hub)
    }
    if (pieces.length) await q('DELETE FROM phone_media WHERE owner=? AND id=?', me, id).run()
  }
  return json({ error: 'Bảng tin vừa thay đổi, hãy thử lại.' }, 409)
}
export async function phoneEndpoint(req, db, dev = false) {
  const origin = req.headers.get('origin')
  if (
    req.method !== 'POST' ||
    (origin && origin !== new URL(req.url).origin) ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return json(null, 403)
  if (+req.headers.get('content-length') > maxBytes + 8000) return json(null, 413)
  const b = await req.json().catch(() => null)
  if (!b || typeof b.type !== 'string' || (b.to !== undefined && typeof b.to !== 'string'))
    return json(null, 400)
  const identity = dev
    ? /^[a-f0-9]{48}$/.test(b.key)
      ? b.key
      : null
    : req.headers.get('oai-authenticated-user-id')
  if (!identity) return json({ error: 'Bạn cần đăng nhập để dùng mạng xã hội.' }, 401)
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bay-phone/' + identity))
  const me = Array.from(new Uint8Array(bytes, 0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
  try {
    return await run(db, me, b, Date.now())
  } catch (e) {
    if (
      [
        'Bài gốc đã được xóa',
        'Thao tác không hợp lệ',
        'Hãy nhập tên hồ sơ',
        'Hãy viết vài dòng hoặc chọn ảnh, video',
        'Chưa chọn người nhận hoặc tin nhắn trống',
      ].includes(e.message)
    )
      return json({ error: e.message }, 400)
    return json({ error: 'Không thể lưu dữ liệu. Hãy thử lại.' }, 503)
  }
}
