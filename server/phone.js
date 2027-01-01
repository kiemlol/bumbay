import { playback } from './playback.js'
import { fleetState, purchase } from '../src/fleet.js'
import { blank, change, letters, postKey } from '../src/phone/network.js'
const validAttachment = (id) =>
  typeof id === 'string' && /^(?:[0-9a-f-]{36}|[0-9a-f]{32}-[0-9a-f]{32})$/.test(id)
const maxBytes = 24000000
const maxFile = 17 * 1024 * 1024
const formats = ['image/jpeg', 'video/mp4', 'video/webm']

// Keep existing D1 rows readable by older game builds. New clients transfer
// binary files and only request the small, separately authorised poster in lists.
function base64(bytes) {
  if (bytes.toBase64) return bytes.toBase64()
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}
function decode(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text)
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}
function attachment(parts, binary) {
  if (!parts.length) return json(null, 404)
  if (!binary) return json({ url: parts.map((p) => p.data).join('') })
  const first = /^data:(image\/jpeg|video\/(?:webm|mp4));base64,/.exec(parts[0].data)
  if (!first) return json(null, 404)
  // Old chunks were split at fixed character offsets including the prefix.
  // Carry incomplete groups of four across those boundaries.
  parts[0].data = parts[0].data.slice(first[0].length)
  let tail = ''
  const chunks = parts.map(({ data }) => {
    const part = tail + data
    const end = part.length - (part.length % 4)
    tail = part.slice(end)
    return decode(part.slice(0, end))
  })
  if (tail) chunks.push(decode(tail))
  return new Response(new Blob(chunks), {
    headers: {
      'Content-Type': first[1],
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const clamp = (n, m) => (Number.isInteger(n) && n >= 0 && n <= m ? n : 0)
const costume = [5, 5, 4, 4]
export function pose(data) {
  const p = data || {}
  if (p.zone === 'away') return { zone: 'away' }
  if (
    !['port', 'lake', 'garage'].includes(p.zone) ||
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
async function run(db, me, b, now, streaming) {
  const { type } = b
  const canWearAdmin = db.canWearAdmin?.(me) === true
  if (type === 'nameplate' && b.title === 'admin' && !canWearAdmin)
    return json({ error: 'Cần mã mời Admin để gắn danh hiệu này.' }, 403)
  // A queued upload belongs to the player who tapped Send, even if the
  // browser has since signed in to a different account.
  if (b.owner !== undefined && b.owner !== me) return json({ error: 'Tài khoản đã thay đổi.' }, 403)
  const q = (s, ...v) => db.prepare(s).bind(...v)
  const all = async (...args) => (await q(...args).all()).results
  if (type === 'fleet' || type === 'buyCar') {
    // Per-player rows avoid serialising purchases behind feed and chat writes.
    const id = 'garage:' + me
    for (let attempt = 0; attempt < 5; attempt++) {
      const [row] = await all('SELECT revision,doc FROM phone_data WHERE id=?', id)
      const sales = row ? JSON.parse(row.doc) : []
      const next = type === 'fleet' ? sales : purchase(sales, b.kind)
      if (!next) return json({ error: 'Xe không bán hoặc không đủ xu.' }, 400)
      if (next !== sales) {
        const doc = JSON.stringify(next)
        const save = row
          ? q(
              'UPDATE phone_data SET doc=?,revision=revision+1,changed=? WHERE id=? AND revision=?',
              doc,
              now,
              id,
              row.revision
            )
          : q('INSERT OR IGNORE INTO phone_data VALUES(?,1,?,?)', id, now, doc)
        if (!(await save.run()).meta.changes) continue
      }
      return json({ me, ...fleetState(next) })
    }
    return json({ error: 'Kho xe vừa thay đổi. Hãy thử lại.' }, 409)
  }
  if (type === 'pulse') {
    const p = pose(b.pose)
    if (!p || !/^([0-9a-f]{24})$/.test(b.tab)) return json(null, 400)
    if (db.plates?.has(me)) p.plate = db.plates.get(me)
    const uid = 'here:' + me + ':' + b.tab
    await q(
      'INSERT INTO phone_data VALUES(?,1,?,?) ON CONFLICT(id) DO UPDATE SET changed=excluded.changed,doc=excluded.doc',
      uid,
      now,
      JSON.stringify(p)
    ).run()
    const nearby = await all(
      "SELECT id,doc FROM phone_data WHERE id LIKE 'here:%' AND id<>? AND changed>? ORDER BY changed DESC LIMIT 64",
      uid,
      now - 7700
    )
    if (Math.random() < 0.025)
      await q("DELETE FROM phone_data WHERE id LIKE 'here:%' AND changed<?", now - 60000).run()
    const peers = nearby.map((r) => ({ ...JSON.parse(r.doc), id: r.id.slice(-24), user: r.id.split(':')[1] }))
    const online = [...new Set(peers.map((r) => r.user).filter((id) => id !== me))]
    return json({
      peers: p.zone === 'away' ? [] : peers.filter((r) => r.zone === p.zone && r.user !== me),
      online,
      count: online.length + 1,
    })
  }
  if (type === 'media') {
    if (!validAttachment(b.id)) return json(null, 400)
    const filter = b.preview ? 'part=-1' : 'part>=0'
    const parts = await all(
      `SELECT data FROM phone_media WHERE id=? AND (audience='feed' OR owner=? OR audience=?) AND ${filter} ORDER BY part`,
      b.id,
      me,
      me
    )
    return attachment(parts, b.binary)
  }
  let media
  // Retrying an interrupted upload after a lost response must not send it
  // twice. Scope the retry key to this sender, never accept a database id.
  let id = crypto.randomUUID()
  const tagged = typeof b.tag === 'string' && /^[0-9a-f]{32}$/.test(b.tag)
  const taggedPost = tagged && (type === 'post' || type === 'share')
  if (taggedPost) id = postKey(me, b.tag)
  if (tagged && type === 'send') {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(me + '/' + b.tag))
    const hex = Array.from(new Uint8Array(digest, 0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
    id = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
  }
  const pieces = []
  if (b.file) {
    const file = b.file
    const binary = file instanceof Blob
    const invalid = binary
      ? !file.size || file.size > maxFile || !formats.includes(file.type)
      : typeof file !== 'string' ||
        file.length > maxBytes ||
        !/^data:(image\/jpeg|video\/(webm|mp4));base64,[a-zA-Z0-9+/]+=*$/.test(file)
    if (!['send', 'post'].includes(type) || invalid || (type === 'send' && !b.to))
      return json({ error: 'Chỉ đính kèm được ảnh và video từ thư viện, tối đa 17 MB.' }, 400)
    const mime = binary ? file.type : file.slice(5, file.indexOf(';'))
    media = { id, kind: mime === 'image/jpeg' ? 'photo' : 'video' }
    if (type === 'post' && binary) media.bytes = file.size
    if (clamp(b.w, 4096) && clamp(b.h, 4096)) Object.assign(media, { w: b.w, h: b.h })
    if (media.kind === 'video' && Number.isFinite(b.seconds) && b.seconds > 0 && b.seconds < 120)
      media.seconds = b.seconds
    const piece = (index, bytes) =>
      pieces.push(
        q('INSERT INTO phone_media VALUES(?,?,?,?,?)', id, index, me, type === 'send' ? b.to : 'feed', bytes)
      )
    if (
      typeof b.thumb === 'string' &&
      b.thumb.length <= 320000 &&
      /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(b.thumb)
    ) {
      media.preview = true
      piece(-1, b.thumb)
    }
    if (binary) {
      // Multiple of three, so only the final chunk can have padding.
      for (let offset = 0; offset < file.size; offset += 525000) {
        const chunk = new Uint8Array(await file.slice(offset, offset + 525000).arrayBuffer())
        piece(offset, (offset ? '' : 'data:' + mime + ';base64,') + base64(chunk))
      }
    } else {
      for (let i = 0; i < file.length; i += 700000) piece(i, file.slice(i, i + 700000))
    }
  }
  // New clients can retain the public feed while reading private mail.
  // Bind the cursor to the authenticated viewer, not a caller's user id.
  let version
  async function result(hub, saved) {
    const mail = await all(
      'SELECT doc,seen FROM phone_mail WHERE sender=? OR recipient=? ORDER BY sent DESC LIMIT 400',
      me,
      me
    )
    return json({
      me,
      canWearAdmin,
      streaming,
      version,
      hub: version === b.version ? undefined : hub,
      saved,
      mail: mail.reverse().map(({ doc, seen }) => {
        const m = JSON.parse(doc)
        if (m.by !== me) delete m.tag
        return { ...m, read: !!seen }
      }),
    })
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const [row] = await all('SELECT doc,revision,changed FROM phone_data WHERE id=?', 'square')
    version = row && me + ':' + row.revision + ':' + row.changed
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
    if (taggedPost && hub.posts.some((post) => post.id === id && post.by === me)) return result(hub, id)
    if (type === 'read') {
      if (typeof b.to !== 'string') return json(null, 400)
      await q('UPDATE phone_mail SET seen=1 WHERE recipient=? AND sender=? AND seen=0', me, b.to).run()
      return result(hub)
    }
    if (type === 'send') {
      if (tagged && (await all('SELECT id FROM phone_mail WHERE id=? AND sender=?', id, me)).length)
        return result(hub, id)
      const items = letters(hub, me, b, now, id, media)
      if (tagged) items[0].tag = b.tag
      await db.batch([
        ...pieces,
        ...items.map((m) =>
          q('INSERT INTO phone_mail VALUES (?,?,?,?,?,?)', m.id, m.by, m.to, m.at, +m.read, JSON.stringify(m))
        ),
      ])
      return result(hub, id)
    }
    if (type !== 'sync') change(hub, me, b, now, id, media, canWearAdmin)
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
      if (register || type === 'profile' || type === 'nameplate') db.updatePlate?.(me, hub.users[me])
      const current = !register && version === b.version
      version = me + ':' + ((row?.revision || 0) + 1) + ':' + now
      if (type === 'like' && current) {
        const post = hub.posts.find((p) => p.id === b.target)
        return json({ me, version, likes: post.likes })
      }
      if (type === 'delete')
        await q("DELETE FROM phone_media WHERE owner=? AND audience='feed' AND id=?", me, b.target).run()
      return result(hub, id)
    }
    if (pieces.length) await q('DELETE FROM phone_media WHERE owner=? AND id=?', me, id).run()
  }
  return json({ error: 'Bảng tin vừa thay đổi, hãy thử lại.' }, 409)
}
export async function phoneUser(identity) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bay-phone/' + identity))
  return Array.from(new Uint8Array(bytes, 0, 16), (v) => v.toString(16).padStart(2, '0')).join('')
}
export async function phoneEndpoint(
  req,
  db,
  dev = false,
  account = req.headers.get('oai-authenticated-user-id'),
  presence
) {
  const origin = req.headers.get('origin')
  const url = new URL(req.url)
  if (origin && origin !== url.origin) return json(null, 403)
  if (req.method === 'GET' && !dev && url.searchParams.has('video')) {
    if (!account) return json(null, 401)
    const site = req.headers.get('sec-fetch-site')
    if (site && site !== 'same-origin' && site !== 'none') return json(null, 403)
    const id = url.searchParams.get('video')
    if (!validAttachment(id)) return json(null, 400)
    try {
      return await playback(db, id, req.headers.get('range'), decode)
    } catch {
      return json(null, 503)
    }
  }
  const contentType = req.headers.get('content-type')?.split(';')[0]
  if (req.method !== 'POST' || !['application/json', 'multipart/form-data'].includes(contentType))
    return json(null, 403)
  if (+req.headers.get('content-length') > maxBytes + 8000) return json(null, 413)
  let b
  if (contentType === 'multipart/form-data') {
    try {
      const form = await req.formData()
      b = JSON.parse(form.get('message'))
      b.file = form.get('file')
      if (!(b.file instanceof Blob)) return json(null, 400)
    } catch {
      return json(null, 400)
    }
  } else b = await req.json().catch(() => null)
  if (!b || typeof b.type !== 'string' || (b.to !== undefined && typeof b.to !== 'string'))
    return json(null, 400)
  const identity = dev ? (/^[a-f0-9]{48}$/.test(b.key) ? b.key : null) : account
  if (!identity) return json({ error: 'Bạn cần đăng nhập để dùng mạng xã hội.' }, 401)
  const me = await phoneUser(identity)
  try {
    if (presence && b.type === 'pulse') return presence(me, b)
    return await run(db, me, b, Date.now(), !dev)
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
