import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { nearSpeaker } from '../src/station.js'
import { pose } from './phone.js'
import { movementGuard } from './movement.js'
import { stage } from '../src/town.js'
import { visitor } from '../src/cafe/room.js'

// One shared directory for WebSockets and HTTP fallback. No frame is written
// to the phone database. These are visual poses, never authoritative game results.
export const sleepLease = 180_000
export function createLobby({
  capacity = 40,
  tickRate = 15,
  radio,
  clock = Date.now,
  movement,
  ownership,
  fishing,
} = {}) {
  const guard = movementGuard(movement)
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 2048 })
  const clients = new Map()
  let serial = 0,
    frameId = 0
  const keyOf = (me, tab) => me + ':' + tab
  // Reserve a free patch of the square while the browser prepares its first
  // frame. Avoid stacking all of the players on the same patch of pavement.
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
    const now = clock()
    for (const [user, r] of arrivals) if (now >= r.until) arrivals.delete(user)
    if (arrivals.has(me)) return arrivals.get(me).spot
    if (clients.size >= capacity) return null
    const used = Array.from(arrivals.values(), (r) => r.spot)
    const busy = Array.from(clients.values(), (c) => c.pose).filter((p) => p.zone === 'port')
    const spot = spots.find(
      (s) => !used.includes(s) && !busy.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1.95)
    )
    if (spot) arrivals.set(me, { spot, until: now + 180000 })
    return spot ?? spots[0]
  }
  function style(p) {
    return JSON.stringify([p.zone, p.pet, p.wear, p.colors, p.mode, p.finish, p.tap, p.record, p.sleeping])
  }
  function dressed(me, delta) {
    const appearance = ownership.appearance(me)
    for (const c of clients.values()) {
      if (c.user !== me) continue
      if (c.pose.zone !== 'away') {
        Object.assign(c.pose, appearance)
        if (c.pose.zone.startsWith('casino')) c.pose.name = visitor(c.pose.id, appearance).name
        c.style = style(c.pose)
      }
      if (c.socket?.readyState === WebSocket.OPEN && c.socket.bufferedAmount < 65536)
        c.socket.send(JSON.stringify({ personal: { wardrobe: delta } }))
    }
  }
  function mismatch(data, approved) {
    return ['wear', 'colors'].some(
      (key) => data?.[key] !== undefined && JSON.stringify(data[key]) !== JSON.stringify(approved[key])
    )
  }
  function update(me, input, socket, cafeId = socket?.cafeId) {
    const data = input?.pose
    const casino = cafeId && (data?.zone === 'casino1' || data?.zone === 'casino2')
    // Never copy a hand, a table command, an account ID or a chosen floor ID
    // from a player packet. The HTTP game owns seating and card state.
    let p = casino
      ? { ...visitor((data.zone === 'casino2' ? 'v-' : '') + cafeId, data), zone: data.zone }
      : pose(data)
    if (typeof input?.tab !== 'string' || !/^[a-f0-9]{24}$/.test(input.tab)) return
    if (!p) {
      if (!guard?.enforce || !data || typeof data !== 'object') return
      p = { zone: 'away' }
    }
    const key = keyOf(me, input.tab)
    if (socket?.key && socket.key !== key) return
    let c = clients.get(key)
    const revision = Number.isSafeInteger(input.revision) && input.revision >= 0 ? input.revision : 0
    const sleeping = input.sleeping === true
    // The keepalive request may arrive after the tab has resumed over WS.
    // It must neither put the player back to sleep nor extend a stale lease.
    if (c) c.personal = c.correction = undefined
    if (c && revision < c.revision) return c
    if (!c) {
      if (sleeping) return
      if (clients.size >= capacity) return null
      c = { key, user: me, id: randomBytes(12).toString('hex'), slot: ++serial }
      clients.set(key, c)
    }
    if (socket && c.socket !== socket) {
      if (c.socket) fishing?.disconnect(c)
      c.socket?.close(1000)
      socket.key = key
      c.socket = socket
      c.compact = input.wire === 2
      c.delta = input.wardrobeRevision !== undefined
      c.previous = c.users = ''
      c.ack = c.ping = 0
      c.sent = 0
      c.known = null
    }
    const claim = arrivals.get(me)
    const spawn = claim && claim.until >= clock() ? claim.spot : spots[0]
    arrivals.delete(me)
    const before = c.guard?.s.vehicle
    let forged = false
    if (ownership) {
      const approved = ownership.appearance(me)
      if (p.zone !== 'away') {
        if (casino && p.pet !== approved.pet) p.name = visitor(p.id, approved).name
        Object.assign(p, approved)
      }
      const invalid = mismatch(data, approved) || input.wear !== undefined || input.colors !== undefined
      if (invalid) ownership.report(me, 'pose-outfit')
      if (
        invalid ||
        (input.wardrobeRevision !== undefined && input.wardrobeRevision !== ownership.revision(me))
      )
        c.personal = { wardrobe: ownership.snapshot(me) }
      forged = [input, data, data.intent].some(
        (o) =>
          o &&
          ['owned', 'coins', 'price', 'vehicle', 'driving', 'vehicleId', 'sales', 'fleet', 'isDriving'].some(
            (k) => Object.hasOwn(o, k)
          )
      )
      if (forged || (!guard && (input.drive != null || data.intent?.kind != null))) {
        ownership.report(me, 'pose-vehicle')
        c.personal = { ...c.personal, drive: before ?? null, fleet: ownership.fleet(me) }
        forged = true
      }
    }
    // HTTP fallback is single-flight. A WebSocket may release many samples
    // together. Determine the transport here, never from a packet field.
    const verdict = guard?.validate(c, forged ? { ...input, drive: {} } : input, spawn, !socket)
    fishing?.moved(c)
    const vehicle = c.guard?.s.vehicle
    if (
      ownership &&
      !verdict?.stale &&
      (input.drive !== undefined ||
        vehicle !== before ||
        (verdict?.correction && (vehicle || data.intent?.kind != null)))
    ) {
      c.personal = { ...c.personal, drive: vehicle ?? null }
      if (verdict?.correction) c.personal.fleet = ownership.fleet(me)
    }
    if (forged && !guard) p = { zone: 'away' }
    if (verdict?.correction || verdict?.stale) {
      c.correction = verdict.correction
      if (c.pose) return c
      p = { zone: 'away' }
    } else if (verdict?.hidden || (!sleeping && data.private === true)) p = { zone: 'away' }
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
    if (verdict?.p && p.zone !== 'away') {
      Object.assign(p, verdict.p)
      if (!casino)
        Object.assign(p, {
          on: !verdict.air && !verdict.water && !verdict.cross,
          vy: verdict.vy,
          sprinting: !!verdict.sprinting,
        })
    }
    if ((verdict?.stage || (!guard?.enforce && data.intent?.stage)) && p.zone === 'port' && !sleeping) {
      Object.assign(p, { x: stage.x, y: 1.21, z: stage.z + 1.98, a: 0 })
    }
    if (sleeping) {
      p.sleeping = true
      if (p.zone !== 'away') {
        Object.assign(p, { mode: '', record: false, dance: null, tilt: 0 })
        if (casino) Object.assign(p, { y: 0, swing: 0, look: 0 })
        else {
          if (verdict?.rest != null) p.y = verdict.rest
          else if (!p.on)
            p.y = Number.isFinite(data.ground) && Math.abs(data.ground - p.y) < 8 ? data.ground : 0
          Object.assign(p, { on: true, sprinting: false, vy: 0, punch: 0 })
        }
      }
    }
    for (const k of ['x', 'y', 'z', 'a', 'look', 'tilt', 'punch', 'vy'])
      if (Number.isFinite(p[k])) p[k] = Math.round(p[k] * 1000) / 1000
    c.pose = p
    c.updated = clock()
    // Appearance is sent only once per recipient, then again on edits.
    c.style = style(p)
    c.move = casino
      ? [c.slot, p.x, p.y, p.z, p.a, p.tilt, p.look, [p.swing, p.dance]]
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
          ...(p.dance ? [p.dance] : []),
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
  function changes(others, prior, delta) {
    const peers = [],
      moves = [],
      gone = [],
      next = new Map()
    for (const peer of others) {
      const old = prior?.get(peer.slot)
      if (!old || old.style !== peer.style) {
        const update = { ...peer.pose, slot: peer.slot }
        // A camera or sleep change doesn't require another outfit payload.
        if (
          delta &&
          old &&
          old.id === peer.pose.id &&
          old.wear === peer.pose.wear &&
          old.colors === peer.pose.colors &&
          old.pet === peer.pose.pet
        ) {
          delete update.wear
          delete update.colors
          delete update.pet
        }
        peers.push(update)
      } else if (old.change !== peer.change) moves.push(peer.move)
      const { wear, colors, pet } = peer.pose
      next.set(peer.slot, { id: peer.pose.id, style: peer.style, change: peer.change, wear, colors, pet })
    }
    if (prior) for (const id of prior.keys()) if (!next.has(id)) gone.push(id)
    return { peers, moves, gone, next }
  }
  function pulse(me, input, cafeId) {
    if (!/^[a-f0-9]{24}$/.test(input.tab)) return new Response(null, { status: 400 })
    if (input.sleeping === true && !clients.has(keyOf(me, input.tab))) return Response.json({ expired: true })
    if (input.leave === true) {
      const c = clients.get(keyOf(me, input.tab))
      if (c && Number.isSafeInteger(input.revision) && input.revision >= c.revision) {
        fishing?.disconnect(c)
        clients.delete(c.key)
        c.socket?.close(1000)
      }
      return Response.json({})
    }
    const c = update(me, input, null, cafeId)
    if (!c) return new Response(null, { status: c === null ? 503 : 400 })
    if (input.sleeping === true) return Response.json({})
    const online = users(c)
    const others = neighbours(c)
    let payload
    if (Number.isSafeInteger(input.frame)) {
      // HTTP can lose a whole response. Only delta against an acknowledged frame.
      const reset = !c.http || input.frame !== c.frame
      const { peers, moves, gone, next } = changes(others, reset ? null : c.http, true)
      c.frame = ++frameId
      c.http = next
      payload = { wire: 2, frame: c.frame, reset, peers, moves, gone }
    } else payload = { peers: others.map((v) => v.pose) }
    return Response.json(
      {
        correction: c.correction,
        personal: c.personal,
        ...payload,
        online,
        count: online.length + 1,
        radio: radio && { ...radio.current, now: clock() },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }
  function publish() {
    guard?.prune(clients)
    fishing?.tick()
    if (!clients.size) return
    const now = clock()
    for (const [k, c] of clients) {
      // A slow render can delay JS heartbeats even when the network is
      // healthy. Native WebSocket pongs get a bounded grace period.
      const settled = guard?.expire(c)
      if (settled?.reason === 'shore-timeout' && c.socket?.readyState === WebSocket.OPEN) {
        c.socket.send(JSON.stringify({ correction: settled }))
      } else if (settled && c.pose.zone === settled.zone) {
        c.pose.y = c.move[2] = settled.y
        if (!c.pose.zone.startsWith('casino')) {
          c.pose.on = true
          c.move[8] = 1
          c.pose.vy = c.move[10] = 0
        }
        c.change = c.move.join(',')
        if (c.socket?.readyState === WebSocket.OPEN) c.socket.send(JSON.stringify({ correction: settled }))
      }
      const idle = now - c.updated
      // Hidden tabs may get just one JS timer per minute. A frozen or
      // discarded page must expire even when native pongs still arrive.
      const expired = c.pose.sleeping
        ? idle >= sleepLease
        : idle > 60000 || (idle > 16000 && (!c.socket || now - c.ack > 16000))
      if (expired) {
        fishing?.disconnect(c)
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
      const message = { now, zone, count: online.length + 1, online: roster ? online : undefined }
      if (tune && radio) message.radio = radio.current
      if (c.compact) {
        const { peers, moves, gone, next } = changes(others, reset ? null : c.known, c.delta)
        if (!tune && !roster && !peers.length && !moves.length && !gone.length && now - c.sent < 2500)
          continue
        Object.assign(message, { wire: 2, reset, peers, moves, gone })
        c.known = next
      } else {
        // An open tab from the previous release still understands full frames.
        message.peers = others.map((p) => p.pose)
        const changes = JSON.stringify(message.peers)
        if (!tune && !roster && c.previous === changes && now - c.sent < 2500) continue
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
  function upgrade(req, socket, head, user, cafeId) {
    if (wss.clients.size >= capacity)
      return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n')
    wss.handleUpgrade(req, socket, head, (s) => {
      s.expires = req.bayExpires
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
        if (req.bayExpires <= Date.now()) return s.close(1008)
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
        if (message && Object.hasOwn(message, 'fishing')) {
          const client = clients.get(s.key)
          if (!fishing || client?.socket !== s || client.user !== user) {
            fishing?.report(user, 'fish-session')
            return
          }
          fishing.command(client, Object.keys(message).length === 1 ? message.fishing : null)
          return
        }
        const c = update(user, message, s)
        if (!c) return s.close(c === null ? 1013 : 1008)
        if (c.personal && s.bufferedAmount < 65536) s.send(JSON.stringify({ personal: c.personal }))
        if (
          c.correction &&
          (c.correction.warn || !c.replied || clock() - c.replied >= 100) &&
          s.bufferedAmount < 65536
        ) {
          c.replied = clock()
          s.send(JSON.stringify({ correction: c.correction }))
        }
        clearTimeout(hello)
      })
      s.on('close', () => {
        clearTimeout(hello)
        const c = clients.get(s.key)
        if (c?.socket !== s) return
        fishing?.disconnect(c)
        if (c.pose.sleeping) c.socket = null
        else clients.delete(s.key)
      })
    })
  }
  return {
    arrival,
    dressed,
    fishProbe: fishing?.probe,
    probe(user, tab, action, kind) {
      return guard?.probe(clients.get(keyOf(user, tab)), action, kind)
    },
    canSelect(user, tab) {
      if (typeof tab !== 'string') return false
      const c = clients.get(keyOf(user, tab))
      if (guard && !guard.authorize(c, 'speaker')) return false
      return !!c && !c.pose.sleeping && clock() - c.updated < 10000 && nearSpeaker(c.pose)
    },
    canBuy(user, input) {
      return (
        !!guard &&
        guard.authorize(
          typeof input.tab === 'string' ? clients.get(keyOf(user, input.tab)) : null,
          'sale',
          input.kind
        )
      )
    },
    table(user, cmd) {
      if (ownership && cmd.type !== 'quit') {
        const appearance = ownership.appearance(user)
        if (mismatch(cmd.pose, appearance)) ownership.report(user, 'table-outfit')
        cmd.pose = { ...cmd.pose, ...appearance }
      }
      if (!guard || cmd.type === 'quit') return {}
      const c = typeof cmd.tab === 'string' ? clients.get(keyOf(user, cmd.tab)) : null
      const zone = cmd.floor === 2 ? 'casino2' : 'casino1'
      const near = (table) => guard.authorize(c, cmd.type === 'sync' ? 'lease' : 'table', table, zone)
      if (!near(cmd.type === 'sit' || cmd.type === 'join' ? cmd.table : null)) return null
      // Ignore HTTP coordinates, including on sync. Only approved poses can
      // enter the second (table/spectator) directory.
      if (guard.enforce && c) cmd.pose = c.pose
      return { near }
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
