import { readTrick, spar } from './spar.js'
import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { hub } from '../src/coast.js'
import { nearSpeaker } from '../src/station.js'
import { pose } from './phone.js'
import { visitor } from '../src/cafe/room.js'

// One shared directory for WebSockets and HTTP fallback. No frame is written
// to the phone database. These are visual poses, never authoritative game results.
export const sleepLease = 180_000
export function createLobby({
  capacity = 40,
  tickRate = 15,
  radio,
  plates = new Map(),
  clock = Date.now,
} = {}) {
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 2048 })
  const clients = new Map()
  let serial = 0
  const keyOf = (me, tab) => me + ':' + tab
  // Reserve a free patch of the square while the browser prepares its first
  // frame. Avoid stacking all of the players on the same patch of pavement.
  const arrivals = new Map()
  const spots = [
    { x: 0, z: 5 },
    { x: -1.52, z: 3.44 },
    { x: 1.52, z: 3.44 },
  ]
  // Two rings inside the flower beds. Keep the fountain, speaker, and
  // the four axial approaches clear while reserving up to 40 arrivals.
  for (const [radius, count] of [
    [5.9, 17],
    [8.25, 24],
    [10.55, 32],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count
      const x = Math.sin(a) * radius,
        z = Math.cos(a) * radius
      if (radius > 8 && x < -3.7 && z > 3.7) continue
      if (radius > 10 && Math.min(Math.abs(x), Math.abs(z)) > 3) continue
      spots.push({ x: hub.x + x, z: hub.z + z })
    }
  }
  function arrival(me) {
    const now = clock()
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
  function update(me, input, socket, cafeId = socket?.cafeId) {
    const data = input?.pose
    const casino = cafeId && (data?.zone === 'casino1' || data?.zone === 'casino2')
    // Never copy a hand, a table command, an account ID or a chosen floor ID
    // from a pose packet. Only the table handler owns seating and cards.
    const p = casino
      ? { ...visitor((data.zone === 'casino2' ? 'v-' : '') + cafeId, data), zone: data.zone }
      : pose(data)
    if (!p || !/^[a-f0-9]{24}$/.test(input?.tab)) return
    arrivals.delete(me)
    const key = keyOf(me, input.tab)
    if (socket?.key && socket.key !== key) return
    let c = clients.get(key)
    const revision = Number.isSafeInteger(input.revision) && input.revision >= 0 ? input.revision : 0
    const sleeping = input.sleeping === true
    // The keepalive request may arrive after the tab has resumed over WS.
    // It must neither put the player back to sleep nor extend a stale lease.
    if (c && revision < c.revision) return c
    if (!c) {
      if (sleeping) return
      if (clients.size >= capacity) return null
      c = { key, user: me, id: randomBytes(12).toString('hex'), slot: ++serial }
      clients.set(key, c)
    }
    if (socket && c.socket !== socket) {
      c.socket?.close(1000)
      socket.key = key
      c.socket = socket
      c.compact = input.wire === 2
      c.previous = c.users = ''
      c.ack = c.ping = 0
      c.sent = 0
      c.known = null
    }
    c.revision = revision
    if (c.pose?.sleeping && !sleeping) {
      c.sent = 0
      c.known = null
    }
    if (!casino && p.zone !== 'away') {
      const { punch, hand, on, sprinting, vy } = data
      p.punch = Number.isFinite(punch) ? Math.max(0, Math.min(punch, 1)) : 0
      p.hand = hand === -1 ? -1 : 1
      const dance = data.dance
      p.dance =
        Array.isArray(dance) && dance.length === 2 && dance.every(Number.isFinite)
          ? [
              Math.round(Math.min(16, Math.max(0, dance[0])) * 1000) / 1000,
              Math.round(Math.min(1, Math.max(0, dance[1])) * 100) / 100,
            ]
          : null
      p.on = on !== false
      p.sprinting = !!sprinting
      p.vy = Number.isFinite(vy) ? Math.max(-30, Math.min(30, vy)) : 0
      p.id = c.id
      p.user = me
    }
    if (sleeping) {
      p.sleeping = true
      if (p.zone !== 'away') {
        Object.assign(p, { mode: '', record: false, dance: null, tilt: 0 })
        if (casino) Object.assign(p, { y: 0, swing: 0, look: 0 })
        else {
          if (!p.on) p.y = Number.isFinite(data.ground) && Math.abs(data.ground - p.y) < 8 ? data.ground : 0
          Object.assign(p, { on: true, sprinting: false, vy: 0, punch: 0 })
        }
      }
    }
    for (const k of ['x', 'y', 'z', 'a', 'look', 'tilt', 'punch', 'vy'])
      if (Number.isFinite(p[k])) p[k] = Math.round(p[k] * 1000) / 1000
    const now = clock()
    if (p.zone !== c.pose?.zone || sleeping) {
      c.phase = c.combo = c.swings = 0
      c.aggressor = null
      c.blow = undefined
      c.notify = false
    }
    if (!sleeping && p.zone !== 'away') {
      if (data.roam === true) p.roam = true
      if (p.roam && !p.mode && data.trick) p.trick = readTrick(data.trick)
      if (c.blow && now - c.lastHurt < 720) p.blow = c.blow
    }
    c.pose = p
    c.updated = now
    spar(c, data, clients, now)
    // Appearance is sent only once per recipient, then again on edits.
    c.style = JSON.stringify([
      p.zone,
      p.pet,
      p.wear,
      p.colors,
      p.mode,
      p.finish,
      p.tap,
      p.record,
      p.sleeping,
      p.roam,
      p.blow?.id,
    ])
    c.move = casino
      ? [c.slot, p.x, p.y, p.z, p.a, p.tilt, p.look, [p.swing, p.dance, ...(p.trick ? [p.trick] : [])]]
      : [
          c.slot,
          p.x,
          p.y,
          p.z,
          p.a,
          p.tilt,
          p.punch,
          p.hand,
          p.on ? 1 : 0,
          p.sprinting ? 1 : 0,
          p.vy,
          ...(p.trick ? [p.dance, p.trick] : p.dance ? [p.dance] : []),
        ]
    c.change = c.move.join(',')
    return c
  }
  function neighbours(c) {
    if (c.pose.zone === 'away') return []
    const out = new Map()
    // Prefer a foreground tab even when the sleeping tab is in a different room.
    const active = new Set()
    for (const peer of clients.values()) if (!peer.pose.sleeping) active.add(peer.user)
    for (const peer of clients.values()) {
      if (peer.user === c.user || peer.pose.zone !== c.pose.zone) continue
      if (peer.pose.sleeping && active.has(peer.user)) continue
      out.set(peer.user, peer)
    }
    return [...out.values()]
  }
  function users(c) {
    return [...new Set(Array.from(clients.values(), (p) => p.user).filter((id) => id !== c.user))]
  }
  const publicPose = (c) => ({ ...c.pose, plate: plates.get(c.user) })
  function pulse(me, input, cafeId) {
    if (!/^[a-f0-9]{24}$/.test(input.tab)) return new Response(null, { status: 400 })
    if (input.sleeping === true && !clients.has(keyOf(me, input.tab))) return Response.json({ expired: true })
    if (input.leave === true) {
      const c = clients.get(keyOf(me, input.tab))
      if (c && Number.isSafeInteger(input.revision) && input.revision >= c.revision) {
        clients.delete(c.key)
        c.socket?.close(1000)
      }
      return Response.json({})
    }
    const c = update(me, input, null, cafeId)
    if (!c) return new Response(null, { status: c === null ? 503 : 400 })
    if (input.sleeping === true) return Response.json({})
    const online = users(c)
    return Response.json(
      {
        peers: neighbours(c).map(publicPose),
        self: c.pose.id,
        blow: clock() - c.lastHurt < 750 ? c.blow : undefined,
        online,
        count: online.length + 1,
        radio: radio && { ...radio.current, now: clock() },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }
  function publish() {
    if (!clients.size) return
    const now = clock()
    for (const [k, c] of clients) {
      // A slow render can delay JS heartbeats even when the network is
      // healthy. Native WebSocket pongs get a bounded grace period.
      if (c.pose.blow && now - c.lastHurt >= 720) {
        delete c.pose.blow
        c.style += ':clear'
      }
      const idle = now - c.updated
      // Hidden tabs may get just one JS timer per minute. A frozen or
      // discarded page must expire even when native pongs still arrive.
      const expired = c.pose.sleeping
        ? idle >= sleepLease
        : idle > 60000 || (idle > 16000 && (!c.socket || now - c.ack > 16000))
      if (expired) {
        clients.delete(k)
        c.socket?.terminate()
      } else if (
        !c.pose.sleeping &&
        c.socket?.readyState === WebSocket.OPEN &&
        idle > 8000 &&
        now - c.ping >= 8000
      ) {
        c.ping = now
        c.socket.ping()
      }
    }
    for (const c of clients.values()) {
      const s = c.socket
      if (c.pose.sleeping || !s || s.readyState !== WebSocket.OPEN || s.bufferedAmount > 65536) continue
      const others = neighbours(c)
      const online = users(c)
      const ids = online.join(',')
      const zone = c.pose.zone
      const reset = c.lastZone !== zone || !c.sent
      const roster = reset || c.users !== ids
      const tune = reset || radio?.current.started !== c.station
      const message = {
        now,
        zone,
        self: reset ? c.pose.id : undefined,
        count: online.length + 1,
        online: roster ? online : undefined,
      }
      if (tune && radio) message.radio = radio.current
      if (c.notify && now - c.lastHurt < 750) message.blow = c.blow
      c.notify = false
      if (c.compact) {
        const peers = [],
          moves = [],
          gone = []
        const prior = reset ? new Map() : c.known
        const next = new Map()
        for (const peer of others) {
          const old = prior.get(peer.slot)
          // A player can edit a plate while standing perfectly still.
          const plate = plates.get(peer.user)
          if (!old || old.style !== peer.style || old.plate !== plate)
            peers.push({ ...peer.pose, plate, slot: peer.slot })
          else if (old.change !== peer.change) moves.push(peer.move)
          next.set(peer.slot, { style: peer.style, change: peer.change, plate })
        }
        for (const slot of prior.keys()) if (!next.has(slot)) gone.push(slot)
        if (
          !message.blow &&
          !tune &&
          !roster &&
          !peers.length &&
          !moves.length &&
          !gone.length &&
          now - c.sent < 2500
        )
          continue
        Object.assign(message, { wire: 2, reset, peers, moves, gone })
        c.known = next
      } else {
        // An open tab from the previous release still understands full frames.
        message.peers = others.map(publicPose)
        const changes = JSON.stringify(message.peers)
        if (!message.blow && !tune && !roster && c.previous === changes && now - c.sent < 2500) continue
        c.previous = changes
      }
      s.send(JSON.stringify(message))
      c.station = radio?.current.started
      c.lastZone = zone
      c.users = ids
      c.sent = now
    }
  }
  const timer = setInterval(publish, Math.round(1000 / tickRate))
  timer.unref()
  function upgrade(req, socket, head, user, cafeId, onTable) {
    if (wss.clients.size >= capacity)
      return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n')
    wss.handleUpgrade(req, socket, head, (s) => {
      s.cafeId = cafeId
      const hello = setTimeout(() => s.terminate(), 30000)
      let since = clock(),
        count = 0
      s.on('error', () => s.terminate())
      s.on('pong', () => {
        const c = clients.get(s.key)
        if (c?.socket === s) c.ack = clock()
      })
      s.on('message', (bytes, binary) => {
        if (clock() - since >= 1000) {
          since = clock()
          count = 0
        }
        if (binary || ++count > 36) return s.close(1008)
        let message
        try {
          message = JSON.parse(bytes.toString())
        } catch {
          return s.close(1007)
        }
        if (message?.cafe && onTable) {
          if (clients.get(s.key)?.socket === s) onTable(s, message.cafe)
          return
        }
        const c = update(user, message, s)
        if (!c) return s.close(c === null ? 1013 : 1008)
        clearTimeout(hello)
      })
      s.on('close', () => {
        clearTimeout(hello)
        const c = clients.get(s.key)
        if (c?.socket !== s) return
        if (c.pose.sleeping) c.socket = null
        else clients.delete(s.key)
      })
    })
  }
  return {
    arrival,
    canSelect(user, tab) {
      if (typeof tab !== 'string') return false
      const c = clients.get(keyOf(user, tab))
      return !!c && !c.pose.sleeping && clock() - c.updated < 10000 && nearSpeaker(c.pose)
    },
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
