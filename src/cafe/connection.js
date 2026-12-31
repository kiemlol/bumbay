import { motionBuffer } from '../remote.js'
import { act, atTable, snapshot, tables, tick, visitor } from './room.js'

export function connect(pose, receive, status, floor = 1, tab) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
  // Table commands and private cards stay on the existing HTTP channel.
  // Sample timestamped public room poses when live motion is unavailable.
  const poses = motionBuffer(265)
  let sequence = 0
  const endpoint = '/api/cafe'
  let offline = import.meta.env?.MODE === 'offline' || ['file:', 'about:'].includes(location.protocol),
    closed = false,
    pending = false,
    timer,
    connected = false
  const local = tables()
  function practice(cmd) {
    const me = visitor(token.slice(0, 8), pose),
      now = Date.now()
    let error
    tick(local, [me], now)
    try {
      act(local, me, cmd, now)
    } catch (e) {
      error = e.message
    }
    return structuredClone(snapshot(local, [me], me.id, now, error))
  }
  function packet(cmd) {
    const publicPose = { ...pose }
    if (import.meta.env?.MODE === 'vm') {
      delete publicPose.wear
      delete publicPose.colors
      delete publicPose.pet
    }
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cmd, token, pose: publicPose, floor, tab }),
    }
  }
  let lastMove = 0
  // A button press supersedes any background read. The old request may
  // still finish at the server, but its reply cannot undo a later command.
  async function poll(cmd = { type: 'sync' }) {
    if (closed || (pending && cmd.type === 'sync')) return
    clearTimeout(timer)
    const version = ++sequence
    pending = true
    let delay = 500
    try {
      let state
      if (!offline) {
        const response = await fetch(endpoint, { ...packet(cmd), signal: AbortSignal.timeout(12000) })
        if (
          !connected &&
          ([404, 405].includes(response.status) ||
            response.headers.get('Content-Type')?.includes('text/html'))
        )
          offline = true
        else if (!response.ok) throw new Error()
        else state = await response.json()
      }
      if (closed || version !== sequence) return
      if (offline) state = practice(cmd)
      if (!state.tables) {
        status(state.error, cmd)
        return
      }
      connected = true
      status(offline ? 'Chơi ngoại tuyến' : '')
      poses.push(state.visitors, state.now)
      receive(state, cmd)
      delay = offline
        ? 230
        : performance.now() - lastMove < 1000
          ? import.meta.env?.MODE === 'vm'
            ? 220
            : 90
          : state.visitors.length > 1
            ? import.meta.env?.MODE === 'vm'
              ? 360
              : 130
            : 620
    } catch (e) {
      if (!closed && version === sequence) {
        status('Đang nối lại…', cmd)
        delay = 1400
        console.warn('Casino', e)
      }
    } finally {
      if (version === sequence) {
        pending = false
        // Keep the card server's normal 45s seat lease, without fetching
        // hundreds of unseen frames while the browser is in the background.
        if (!closed) timer = setTimeout(poll, globalThis.document?.hidden ? 18000 : delay)
      }
    }
  }
  function resume() {
    if (!document.hidden) poll()
  }
  function quit(event) {
    if (event?.persisted) return
    if (!offline) fetch(endpoint, { ...packet({ type: 'quit' }), keepalive: true }).catch(() => {})
  }
  globalThis.document?.addEventListener?.('visibilitychange', resume)
  window.addEventListener('pagehide', quit)
  poll()
  return {
    visitors(live) {
      const people = new Map(poses.sample().map((p) => [p.id, p]))
      for (const p of live || []) if (p.zone === 'casino' + floor) people.set(p.id, p)
      return [...people.values()]
    },
    send(cmd) {
      poll(cmd)
    },
    moved() {
      if (performance.now() - lastMove > 700) poll()
      lastMove = performance.now()
    },
    close() {
      closed = true
      clearTimeout(timer)
      globalThis.document?.removeEventListener?.('visibilitychange', resume)
      window.removeEventListener('pagehide', quit)
      quit()
    },
  }
}

// Rehearse only public seating actions. Never generate cards locally or
// settle bets from a snapshot (which deliberately omits other hands).
export function preview(state, pose, commands, now) {
  if (!commands.length) return state
  const next = structuredClone(state)
  const me = visitor(state.id, pose)
  for (const cmd of commands) {
    const i = atTable(next.tables, state.id)
    const t = next.tables[i]
    if (cmd.type === 'leave' && t) {
      t.seats = t.seats.filter((p) => p.id !== state.id)
      if (!t.seats.some((p) => !p.bot)) next.tables[i] = null
    } else if (cmd.type === 'start' && t) {
      t.phase = 'starting'
      t.pile = []
      t.event = null
      t.started = null
      for (const p of t.seats) p.count = 0
    } else if (t && (cmd.type === 'draw' || cmd.type === 'play')) {
      // The client may anticipate a gesture, never the result of a turn.
      t.preparing = { id: state.id, type: cmd.type }
    } else if (['sit', 'join', 'bot', 'create', 'wave'].includes(cmd.type)) {
      act(next.tables, me, cmd, now)
      for (const p of next.tables[cmd.table ?? i].seats) p.count ??= 0
    }
  }
  return next
}
