import { advanceFloor, handle } from './cafe.js'
import { snapshot } from '../src/cafe/room.js'

// The motion socket carries a separate, private table stream. Never put a
// personalised snapshot in the broadcast frames shared by nearby players.
export function tableStream(db) {
  const watchers = new Map()
  const timers = new Map()
  const disconnects = new Map()
  function cancelDisconnect(id) {
    clearTimeout(disconnects.get(id))
    disconnects.delete(id)
  }
  function subscribed({ id, session, cycle }) {
    return [...watchers.values()].some((p) => p.id === id && p.session === session && p.cycle === cycle)
  }
  function expectReconnect(last, account, delay) {
    cancelDisconnect(last.id)
    const timer = setTimeout(() => {
      disconnects.delete(last.id)
      if (closed || subscribed(last)) return
      handle(db, { ...last, token: account, type: 'away', pose: {} }, Date.now(), publish).catch(() => {})
    }, delay)
    timer.unref()
    disconnects.set(last.id, timer)
  }
  // While the motion socket is reconnecting, the visible page polls over
  // HTTP. A force-closed browser can disappear without a final pagehide.
  function onHttp(state, cmd) {
    if (closed || !cmd.session) return
    const { id } = state
    cancelDisconnect(id)
    if (
      !state.tables.some((t) => t?.phase === 'play' && t.seats.some((p) => p.id === id && !p.wait && !p.away))
    )
      return
    const last = { id, floor: cmd.floor === 2 ? 2 : 1, session: cmd.session, cycle: cmd.cycle }
    // An HTTP retry of a live move is still covered by the socket close handler.
    if (!subscribed(last)) expectReconnect(last, cmd.token, 6000)
  }
  let closed = false
  // Timers belong to the round, including when the last browser is closed.
  for (const { id, data, revision } of db
    .prepare("SELECT id,data,revision FROM cafe WHERE id IN ('room','vip')")
    .bind()
    .all().results) {
    schedule(id === 'vip' ? 2 : 1, JSON.parse(data), revision)
  }
  function send(socket, data) {
    if (closed || socket.readyState !== 1 || socket.bufferedAmount > 128 * 1024) return
    socket.send(data)
  }
  function schedule(floor, tables, revision, minimum = 1) {
    const last = timers.get(floor)
    if (closed || last?.revision >= revision) return
    clearTimeout(last?.timer)
    const due = Math.min(...tables.map((t) => (t?.phase === 'play' ? (t.autoAt ?? t.until) : Infinity)))
    if (!Number.isFinite(due)) {
      timers.delete(floor)
      return
    }
    const timer = setTimeout(
      async () => {
        timers.delete(floor)
        if (closed) return
        try {
          const next = await advanceFloor(db, floor, Date.now(), publish)
          if (next?.tables) schedule(floor, next.tables, next.revision)
        } catch {
          if (!closed && !timers.has(floor)) schedule(floor, tables, revision, 1000)
        }
      },
      Math.max(minimum, due - Date.now() + 5)
    )
    timer.unref()
    timers.set(floor, { timer, revision })
  }
  function publish(floor, room, indices, now, revision, except) {
    if (closed) return
    // Position samples already travel on the motion stream. Publish just
    // the affected tables, materialising the public view only once.
    const updates = indices.map((i) => room[i])
    const seated = new Set(updates.flatMap((t) => t?.seats.map((p) => p.id) ?? []))
    function encode(id) {
      const { tables } = snapshot(updates, [], id, now)
      return JSON.stringify({ cafe: { floor, state: { indices, now, revision, tables } } })
    }
    let publicFrame
    for (const [socket, peer] of watchers) {
      if (socket === except || peer.floor !== floor || socket.readyState !== 1) continue
      send(socket, seated.has(peer.id) ? encode(peer.id) : (publicFrame ??= encode(null)))
    }
    schedule(floor, room, revision)
  }
  async function request(socket, account, packet) {
    const { rid, cmd } = packet
    if (closed || !cmd || typeof rid !== 'string' || !/^[\w-]{1,56}$/.test(rid)) return
    if (!socket.tableSession) {
      socket.tableSession = 0
      socket.once('close', () => {
        const last = watchers.get(socket)
        watchers.delete(socket)
        if (!last || closed) return
        // Give a reconnect time to replace the old socket. A lost tab may
        // never have sent its visibility notification.
        if (!disconnects.has(last.id)) expectReconnect(last, account, 1200)
      })
    }
    const session = ++socket.tableSession
    const floor = cmd.floor === 2 ? 2 : 1
    if (cmd.type === 'unsubscribe') {
      watchers.delete(socket)
      return
    }
    try {
      let changes
      const state = await handle(
        db,
        { ...cmd, token: account },
        Date.now(),
        (side, room, indices, now, version) => {
          changes = indices
          publish(side, room, indices, now, version, socket)
        }
      )
      if (closed || socket.readyState !== 1 || !state) return
      if (session === socket.tableSession && state.tables) {
        cancelDisconnect(state.id)
        watchers.set(socket, { id: state.id, floor, session: cmd.session, cycle: cmd.cycle })
        schedule(floor, state.tables, state.revision)
      }
      // Send a full snapshot at join, periodic resync and after any gap.
      // In particular never trust the client to select another hand.
      const reply =
        changes && cmd.type !== 'sync' && packet.base === state.revision - 1
          ? {
              indices: changes,
              tables: changes.map((i) => state.tables[i]),
              now: state.now,
              revision: state.revision,
              error: state.error,
            }
          : state
      send(socket, JSON.stringify({ cafe: { rid, floor, state: reply } }))
    } catch {
      // Recover on the independent HTTP path using the same intent id.
      send(socket, JSON.stringify({ cafe: { rid, floor, retry: true } }))
    }
  }
  return {
    request,
    onHttp,
    publish,
    close() {
      closed = true
      watchers.clear()
      for (const timer of disconnects.values()) clearTimeout(timer)
      disconnects.clear()
      for (const { timer } of timers.values()) clearTimeout(timer)
      timers.clear()
    },
  }
}
