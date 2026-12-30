import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { pose } from './phone.js'

// One shared directory for WebSockets and HTTP fallback. No frame is written
// to the phone database. These are visual poses, never authoritative game results.
export function createLobby({ capacity = 40, tickRate = 15 } = {}) {
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 2048 })
  const clients = new Map()
  const keyOf = (me, tab) => me + ':' + tab
  // Reserve a free patch of the square while the browser prepares its first
  // frame. Otherwise everyone starts at exactly (0,5) and is culled as self.
  const arrivals = new Map()
  const spots = [
    { x: 0, z: 5 },
    { x: -1.52, z: 3.44 },
    { x: 1.52, z: 3.44 },
  ]
  for (let row = 0; row < 6; row++) {
    for (const side of [-1, 1, -3, 3, -5, 5, -7, 7]) spots.push({ x: side * 1.24, z: 6.96 + row * 2.5 })
  }
  function arrival(me) {
    const now = Date.now()
    for (const [user, r] of arrivals) if (now >= r.until) arrivals.delete(user)
    if (arrivals.has(me)) return arrivals.get(me).spot
    if (clients.size >= capacity) return null
    const used = Array.from(arrivals.values(), (r) => r.spot)
    const busy = Array.from(clients.values(), (c) => c.pose).filter((p) => p.zone === 'port')
    const spot = spots.find(
      (s) => !used.includes(s) && !busy.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1.95)
    )
    if (spot) arrivals.set(me, { spot, until: now + 30000 })
    return spot ?? spots[0]
  }
  function update(me, input, socket) {
    const p = pose(input?.pose)
    if (!p || !/^[a-f0-9]{24}$/.test(input?.tab)) return
    arrivals.delete(me)
    const key = keyOf(me, input.tab)
    if (socket?.key && socket.key !== key) return
    let c = clients.get(key)
    if (!c) {
      if (clients.size >= capacity) return null
      c = { key, user: me, id: randomBytes(12).toString('hex') }
      clients.set(key, c)
    }
    if (socket && c.socket !== socket) {
      c.socket?.close(1000)
      socket.key = key
      c.socket = socket
      c.previous = c.users = ''
    }
    const { punch, hand, on, sprinting, vy } = input.pose
    p.punch = Number.isFinite(punch) ? Math.max(0, Math.min(punch, 1)) : 0
    p.hand = hand === -1 ? -1 : 1
    p.on = on !== false
    p.sprinting = !!sprinting
    p.vy = Number.isFinite(vy) ? Math.max(-30, Math.min(30, vy)) : 0
    for (const k of ['x', 'y', 'z', 'a', 'tilt', 'punch', 'vy']) p[k] = Math.round(p[k] * 1000) / 1000
    c.pose = { ...p, id: c.id, user: me }
    c.updated = Date.now()
    return c
  }
  function nearest(c) {
    const out = []
    for (const peer of clients.values()) {
      if (peer === c || peer.pose.zone !== c.pose.zone) continue
      const d = (peer.pose.x - c.pose.x) ** 2 + (peer.pose.z - c.pose.z) ** 2
      if (d < 32 * 32 && d > 0.8 * 0.8) out.push([d, peer.pose])
    }
    // The existing mobile visitor renderer draws five nearby players.
    return out
      .sort((a, b) => a[0] - b[0])
      .slice(0, 5)
      .map((row) => row[1])
  }
  function users(c) {
    return [
      ...new Set(
        Array.from(clients.values())
          .filter((p) => p !== c)
          .map((p) => p.user)
      ),
    ]
  }
  function pulse(me, input) {
    const c = update(me, input)
    if (!c) return new Response(null, { status: c === null ? 503 : 400 })
    return Response.json(
      { peers: nearest(c), online: users(c) },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }
  function publish() {
    if (!clients.size) return
    const now = Date.now()
    for (const [k, c] of clients) {
      if (now - c.updated > 16000) {
        clients.delete(k)
        c.socket?.terminate()
      }
    }
    for (const c of clients.values()) {
      const s = c.socket
      if (!s || s.readyState !== WebSocket.OPEN || s.bufferedAmount > 65536) continue
      const peers = nearest(c)
      const changes = JSON.stringify(peers)
      const online = users(c)
      const ids = online.join(',')
      if (c.previous === changes && c.users === ids && now - c.sent < 3000) continue
      s.send(JSON.stringify({ peers, online: c.users !== ids || !c.previous ? online : undefined }))
      c.users = ids
      c.previous = changes
      c.sent = now
    }
  }
  const timer = setInterval(publish, Math.round(1000 / tickRate))
  timer.unref()
  function upgrade(req, socket, head, user) {
    if (wss.clients.size >= capacity)
      return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n')
    wss.handleUpgrade(req, socket, head, (s) => {
      const hello = setTimeout(() => s.terminate(), 30000)
      let since = Date.now(),
        count = 0
      s.on('error', () => s.terminate())
      s.on('message', (bytes, binary) => {
        if (Date.now() - since >= 1000) {
          since = Date.now()
          count = 0
        }
        if (binary || ++count > 36) return s.close(1008)
        let message
        try {
          message = JSON.parse(bytes.toString())
        } catch {
          return s.close(1007)
        }
        const c = update(user, message, s)
        if (!c) return s.close(c === null ? 1013 : 1008)
        clearTimeout(hello)
      })
      s.on('close', () => {
        clearTimeout(hello)
        if (clients.get(s.key)?.socket === s) clients.delete(s.key)
      })
    })
  }
  return {
    arrival,
    upgrade,
    pulse,
    close() {
      clearInterval(timer)
      for (const s of wss.clients) s.terminate()
      clients.clear()
      wss.close()
    },
  }
}
