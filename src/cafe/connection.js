import { motionBuffer } from '../remote.js'
import { act, applyOnce, atTable, snapshot, tables, tick, visitor } from './room.js'

function randomId(bytes = 12) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
}

// Animation time must move forwards even when a slow packet follows a fast one.
// Slew towards the server clock without rewinding a throw or a hit.
export function tableClock(time = () => performance.now()) {
  let at = time(),
    server = Date.now(),
    correction = 0,
    ready = false
  const starts = new Map()
  function read() {
    const stamp = time(),
      elapsed = Math.max(0, stamp - at)
    const adjust = Math.max(-elapsed * 0.05, Math.min(elapsed * 0.05, correction))
    server += elapsed + adjust
    correction -= adjust
    at = stamp
    return server
  }
  return {
    read,
    intent(type, props) {
      const cmd = { ...props, type, op: randomId(), startedAt: read() }
      if (type === 'prank' || type === 'wave') {
        starts.set(cmd.op, cmd.startedAt)
        if (starts.size > 24) starts.delete(starts.keys().next().value)
      }
      return cmd
    },
    sync(state, rtt = 0) {
      const delta = state.now + Math.min(rtt / 2, 200) - read()
      if (!ready || delta > 2000) {
        server += delta
        correction = 0
        ready = true
      } else if (rtt < 700) correction = delta
      const t = state.tables[atTable(state.tables, state.id)]
      if (!t || !starts.size) return
      for (const action of [t.wave, ...(t.pranks || [])]) {
        if (action?.id === state.id && starts.has(action.op)) {
          action.serverAt ??= action.at
          action.at = starts.get(action.op)
        }
      }
    },
  }
}

export function connect(pose, receive, status, floor = 1, link) {
  const token = randomId(24),
    session = randomId()
  const poses = motionBuffer(265)
  const endpoint = '/api/cafe'
  let offline = ['file:', 'about:'].includes(location.protocol),
    suspended = !!globalThis.document?.hidden,
    cycle = 0,
    closed = false,
    connected = false,
    active,
    timer,
    queued,
    current,
    gap = 0,
    sequence = 0,
    lastMove = 0,
    revision = -1
  const local = tables()
  function practice(cmd) {
    const me = visitor(token.slice(0, 8), pose),
      now = Date.now()
    let error
    tick(local, [me], now)
    try {
      applyOnce(local, me, cmd, now)
    } catch (e) {
      error = e.message
    }
    return structuredClone(snapshot(local, [me], me.id, now, error))
  }
  function packet(cmd) {
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session, cycle, ...cmd, token, pose, floor }),
    }
  }
  function cancel(job) {
    if (!job) return
    clearTimeout(job.fallback)
    clearTimeout(job.retry)
    clearTimeout(job.timeout)
    job.controller?.abort()
    active = null
  }
  function next(delay) {
    clearTimeout(timer)
    if (!closed) timer = setTimeout(poll, globalThis.document?.hidden ? 18000 : delay)
  }
  function accept(state, cmd, rtt) {
    if (state.revision != null && state.revision < revision) return
    revision = state.revision ?? revision
    connected = true
    status(offline ? 'Chơi ngoại tuyến' : '')
    if (state.visitors && state.visitors !== current?.visitors) poses.push(state.visitors, state.now)
    current = state
    receive(state, cmd, rtt)
  }
  function finish(job, state, stream) {
    if (closed || active !== job) return
    cancel(job)
    const rtt = performance.now() - job.began
    const pushed = queued
    queued = null
    if (!state?.tables) {
      next(600)
      status(state?.error || 'Đang nối lại…', job.cmd)
      if (pushed) accept(pushed, { type: 'sync' }, 0)
      return
    }
    // A newer push may have overtaken the acknowledgement on the other path.
    // Complete the command exactly once, keeping the most recent table version.
    if (pushed && pushed.revision > state.revision) state = { ...pushed, error: state.error }
    const delay = offline
      ? 230
      : stream
        ? 4000
        : performance.now() - lastMove < 1000
          ? link
            ? 220
            : 90
          : state.visitors.length > 1
            ? link
              ? 360
              : 130
            : 620
    next(gap > state.revision ? 0 : delay)
    accept(state, job.cmd, pushed ? 0 : rtt)
  }
  async function http(job) {
    if (closed || active !== job || job.controller || job.retry) return
    clearTimeout(job.fallback)
    const controller = (job.controller = new AbortController())
    job.timeout = setTimeout(() => controller.abort(), 3200)
    try {
      const response = await fetch(endpoint, { ...packet(job.wire), signal: controller.signal })
      if (closed || active !== job) return
      if (
        !connected &&
        !link &&
        ([404, 405].includes(response.status) || response.headers.get('Content-Type')?.includes('text/html'))
      )
        offline = true
      else if (!response.ok) {
        if (response.status >= 500 || response.status === 429) throw Error()
        return finish(job, null, false)
      }
      const state = offline ? practice(job.cmd) : await response.json()
      finish(job, state, false)
    } catch {
      if (closed || active !== job) return
      clearTimeout(job.timeout)
      job.controller = null
      if (job.retried || job.cmd.type === 'sync') return finish(job, null, false)
      job.retried = true
      status('Đang nối lại…')
      job.retry = setTimeout(() => {
        job.retry = null
        dispatch(job)
      }, 250)
    }
  }
  function dispatch(job) {
    if (closed || active !== job) return
    if (offline) return finish(job, practice(job.cmd), false)
    if (link?.send({ rid: job.rid, base: revision, cmd: { ...job.wire, pose, floor } })) {
      clearTimeout(job.fallback)
      job.fallback = setTimeout(() => http(job), job.cmd.type === 'sync' ? 1300 : 650)
    } else void http(job)
  }
  // A button press bypasses a background read. Replies to an old request
  // can never undo an action or shift the following action out of the queue.
  function poll(cmd = { type: 'sync' }) {
    if (closed || suspended || (active && (cmd.type === 'sync' || active.cmd.type !== 'sync'))) return
    clearTimeout(timer)
    cancel(active)
    const { startedAt, ...wire } = { ...cmd, session, cycle }
    if (wire.type !== 'sync') wire.op ??= randomId()
    active = { cmd, wire, began: performance.now(), rid: session + '-' + ++sequence }
    dispatch(active)
  }
  function resume() {
    if (closed || globalThis.document?.hidden) return
    if (suspended) {
      suspended = false
      cycle++
    }
    poll()
  }
  function notify(type) {
    if (!offline) fetch(endpoint, { ...packet({ type }), keepalive: true }).catch(() => {})
  }
  function suspend() {
    if (closed || suspended) return
    suspended = true
    cycle++
    clearTimeout(timer)
    queued = null
    if (active) {
      const job = active
      cancel(job)
      status('', job.cmd)
    }
    notify('away')
  }
  const visibility = () => (globalThis.document?.hidden ? suspend() : resume())
  if (link) {
    link.receive = ({ rid, state, floor: side, retry }) => {
      if (closed || suspended || side !== floor) return
      if (rid && active?.rid !== rid) return
      if (rid && retry) return http(active)
      if (!rid && (!state?.tables || state.revision <= revision)) return
      if (state?.indices) {
        const base = queued ?? current
        if (base && state.revision <= base.revision) {
          if (rid) finish(active, { ...base, error: state.error }, true)
          return
        }
        if (!base || state.revision !== base.revision + 1) {
          // A tab may have slept or skipped a frame under backpressure.
          // Never apply a partial update on top of a missing revision.
          gap = Math.max(gap, state.revision)
          if (rid) void http(active)
          else if (!active) poll()
          return
        }
        const tables = base.tables.slice()
        state.indices.forEach((i, j) => {
          tables[i] = state.tables[j]
        })
        state = {
          id: base.id,
          visitors: base.visitors,
          tables,
          revision: state.revision,
          now: state.now,
          error: state.error,
        }
      }
      if (rid) return finish(active, state, true)
      if (active?.cmd.type === 'sync') {
        cancel(active)
        next(4000)
      }
      if (active) {
        if (!queued || state.revision > queued.revision) queued = state
      } else accept(state, { type: 'sync' }, 0)
    }
    link.lost = () => (active ? http(active) : resume())
    link.resume = () => {
      if (!active) return resume()
      clearTimeout(active.retry)
      active.retry = null
      dispatch(active)
    }
  }
  globalThis.document?.addEventListener?.('visibilitychange', visibility)
  globalThis.document?.addEventListener?.('freeze', suspend)
  globalThis.document?.addEventListener?.('resume', resume)
  window.addEventListener('online', resume)
  window.addEventListener('pageshow', resume)
  window.addEventListener('pagehide', suspend)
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
      if (closed) return
      closed = true
      cancel(active)
      clearTimeout(timer)
      if (link) {
        link.send({ rid: session + '-bye', cmd: { type: 'unsubscribe', floor } })
        delete link.receive
        delete link.lost
        delete link.resume
      }
      globalThis.document?.removeEventListener?.('visibilitychange', visibility)
      globalThis.document?.removeEventListener?.('freeze', suspend)
      globalThis.document?.removeEventListener?.('resume', resume)
      window.removeEventListener('online', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('pagehide', suspend)
      notify('quit')
    },
  }
}

// Only animate cards that the player already holds. Never predict a draw,
// decide whose turn comes next or change the bets.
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
    } else if (t && cmd.type === 'play' && cmd.op && t.turn === state.id && t.stamp === cmd.stamp) {
      const self = t.seats.find((p) => p.id === state.id)
      if (!cmd.cards?.length || !cmd.cards.every((c) => self.hand.includes(c))) continue
      const cards = t.game === 'bluff' ? cmd.cards.map(() => -1) : cmd.cards.slice()
      if (t.game === 'tien') cards.sort((a, b) => a - b)
      t.localPlay = { op: cmd.op, id: state.id, at: cmd.startedAt ?? now, cards }
      t.pile = t.game === 'uno' ? cards.slice(-1) : cards
      self.hand = self.hand.filter((c) => !cmd.cards.includes(c))
      self.count = self.hand.length
    } else if (t && (cmd.type === 'draw' || cmd.type === 'play' || cmd.type === 'give')) {
      t.preparing = { id: state.id, type: cmd.type }
    } else if (['sit', 'join', 'bot', 'create', 'wave', 'prank'].includes(cmd.type)) {
      act(next.tables, me, cmd, cmd.startedAt ?? now)
      for (const p of next.tables[cmd.table ?? i].seats) p.count ??= 0
    }
  }
  return next
}
