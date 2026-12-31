import { randomBytes, randomInt } from 'node:crypto'
import { Angler, bank, rods, weather } from '../src/camp/lake.js'
import { townClimate } from '../src/daylight.js'
import { fishingSpot, townWaters } from '../src/waterfront.js'
import { distance, ground, sweep } from './sweep.js'

const freeRods = new Set([0, 1, 2, 3])
const randomFraction = () => randomInt(2 ** 32) / 2 ** 32
const step = 1 / 90
const round = (x) => Math.round(x * 1000) / 1000
const positive = (n) => Number.isSafeInteger(n) && n > 0
const fields = {
  aim: ['rod'],
  cast: ['offset'],
  pull: ['id', 'seq'],
  ease: ['id', 'seq'],
  cancel: [],
}
function problem(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    typeof input.op !== 'string' ||
    !Object.hasOwn(fields, input.op) ||
    !positive(input.turn)
  )
    return 'fish-command'
  const keys = fields[input.op]
  if (Object.keys(input).length !== keys.length + 2 || !keys.every((k) => Object.hasOwn(input, k)))
    return 'fish-fields'
  if (input.op === 'aim' && !freeRods.has(input.rod)) return 'fish-rod'
  if (input.op === 'cast' && (!Number.isFinite(input.offset) || Math.abs(input.offset) > 1.350001))
    return 'fish-angle'
  if (keys.includes('seq') && (!positive(input.seq) || typeof input.id !== 'string')) return 'fish-command'
}

function approved(c, now) {
  // A fishing rig is private to its owner. Its visible pose can be "away".
  // Always use the physical point verified by movementGuard instead.
  const r = c?.guard,
    s = r?.s,
    p = s?.p
  if (
    !p ||
    (c.socket && (c.socket.readyState !== 1 || c.socket.expires <= Date.now())) ||
    r.invalid ||
    r.inactive ||
    c.pose.sleeping ||
    now - s.at > 8000 ||
    s.water ||
    s.cross ||
    s.air ||
    s.vehicle ||
    s.stage ||
    s.hall != null ||
    (p.zone !== 'lake' && p.zone !== 'port') ||
    Math.abs(p.y - ground(p)) > 0.09
  )
    return
  return p
}
function position(session, now) {
  const p = approved(session.client, now)
  return p && p.zone === session.anchor.zone && distance(p, session.anchor) <= 0.12
}

// Only this projection crosses the wire. Omit bite deadline, seed, force,
// species and measurements. Even the pre-bite ripple is a current sample.
function snapshot(s) {
  const l = s.line
  const frame = { turn: s.turn, state: l.state }
  if (l.state === 'aim') frame.id = s.id
  if (l.state === 'wait' || l.state === 'ground') {
    if (s.lastState === l.state) {
      const k = Math.min(1, Math.max(0, (l.time - l.wait + 1.3) / 1.3))
      frame.ripple = round(k * k * (3 - 2 * k) * 0.51)
    } else {
      frame.mark = l.mark
      frame.power = round(l.power)
      frame.climate = s.climate
    }
  }
  if (l.state === 'fight') {
    frame.reel = [l.strain, l.pull, l.progress, l.bob.span, l.bob.side, l.bearing, l.crank, l.slack].map(
      round
    )
  }
  if (l.state === 'miss') frame.note = l.note
  return frame
}

export function createFishing(
  book,
  {
    clock = () => performance.now(),
    random = randomFraction,
    log = (row) => console.warn(JSON.stringify(row)),
    send = (c, fishing) => {
      if (c.socket?.readyState === 1 && c.socket.bufferedAmount < 65536)
        c.socket.send(JSON.stringify({ fishing }))
    },
  } = {}
) {
  const active = new Map()
  const reports = new Map()
  function report(user, reason) {
    const now = clock()
    if (now - (reports.get(user) ?? -Infinity) < 1000) return
    if (reports.size >= 256) reports.delete(reports.keys().next().value)
    reports.set(user, now)
    log({ event: 'fishing', time: new Date().toISOString(), account: user.slice(0, 10), reason })
  }
  function reject(c, input, reason) {
    report(c.user, reason)
    send(c, { turn: positive(input?.turn) ? input.turn : 0, error: reason })
  }
  function end(s, note) {
    active.delete(s.user)
    s.client.closedLine = { turn: s.turn, id: s.id, seq: s.seq }
    if (note) send(s.client, { turn: s.turn, state: 'miss', note })
  }
  function emit(s, now) {
    const l = s.line
    if (l.state === 'caught') {
      // Remove from the live set before the single atomic insert. No
      // confirmation, replay or client "claim" can execute this code twice.
      end(s)
      try {
        const receipt = book.land(s)
        if (!receipt) throw Error('duplicate')
        send(s.client, { ...snapshot(s), ...receipt })
      } catch (e) {
        report(s.user, 'storage-' + (e.code ?? e.message))
        end(s, 'Chưa lưu được cá · Hãy kiểm tra Sổ cá')
      }
      return
    }
    if (l.state === 'miss') end(s)
    send(s.client, snapshot(s))
    s.lastState = l.state
    s.sent = now
  }
  function advance(s, now) {
    if (!position(s, now) || now - s.start > 120000 || (s.line.state === 'aim' && now - s.start > 30000))
      return end(s, 'Đã thu dây · Hãy thử lại')
    const l = s.line
    const ticks = Math.floor(((now - s.start) * 90) / 1000)
    // Simulate elapsed monotonic time exactly once, including the interval
    // BEFORE each input. A burst of controls earns no extra winding steps.
    while (s.steps < ticks) {
      ++s.steps
      l.tick(step, 0.32)
      if (l.state === 'miss' || l.state === 'caught') return emit(s, now)
    }
    if (
      l.state !== s.lastState ||
      (now - s.sent >= 115 && (l.state === 'fight' || (l.state === 'wait' && l.wait - l.time < 1.3)))
    )
      emit(s, now)
    return true
  }
  function command(c, input) {
    const error = problem(input)
    if (error) return reject(c, input, error)
    const now = clock()
    const { turn, op } = input
    const user = c.user
    const s = active.get(user)
    if (op === 'aim') {
      if (s) return reject(c, input, 'fish-busy')
      if (turn <= (c.fishTurn ?? 0)) return reject(c, input, 'fish-replay')
      const p = approved(c, now)
      if (!p || !sweep(p, p)) return reject(c, input, 'fish-bank')
      const spot = p.zone === 'port' && fishingSpot(p.x, p.z)
      if (p.zone === 'lake' ? !bank(p) : !spot) return reject(c, input, 'fish-bank')
      const line = new Angler(random, spot ? townWaters(spot) : undefined)
      line.rod = rods[input.rod]
      line.down(p)
      const session = {
        user,
        client: c,
        turn,
        line,
        anchor: { ...p },
        id: randomBytes(16).toString('hex'),
        start: now,
        steps: 0,
        seq: 0,
      }
      c.fishTurn = turn
      active.set(user, session)
      return emit(session, now)
    }
    if (!s || s.client !== c || s.turn !== turn) {
      // A release or strike can cross the last server frame in transit.
      // Drop it without a violation. It cannot resume a cast or claim a fish.
      const closed = c.closedLine
      if (closed?.turn === turn) {
        if (op === 'cancel') return
        if ((op === 'pull' || op === 'ease') && input.id === closed.id && input.seq > closed.seq) {
          closed.seq = input.seq
          return
        }
      }
      return reject(c, input, 'fish-session')
    }
    if (op === 'cancel') return end(s)
    if (!advance(s, now)) return
    const l = s.line
    if (op === 'cast') {
      // The release may already be in flight before the aim acknowledgement.
      // Its turn belongs only to this ordered authenticated socket.
      if (l.state !== 'aim') return reject(c, input, 'fish-replay')
      const r = c.guard
      s.climate =
        s.anchor.zone === 'lake' ? weather((now - r.lakeAt) / 1000) : townClimate((now - r.worldAt) / 1000)
      l.angle = l.heading + input.offset
      l.up(s.anchor, s.climate)
      return emit(s, now)
    }
    if (s.id !== input.id || input.seq <= s.seq) return reject(c, input, 'fish-replay')
    s.seq = input.seq
    if (op === 'pull' && l.state === 'wait') {
      // Preserve the normal early strike penalty, even for a scripted tap.
      l.down(s.anchor)
      if (l.state === 'miss') emit(s, now)
      return
    }
    if ((l.state !== 'fight' && l.state !== 'bite') || (op === 'ease' && l.state !== 'fight'))
      return reject(c, input, 'fish-phase')
    if (op === 'pull') l.down(s.anchor)
    else l.up(s.anchor)
    if (s.lastState !== l.state) emit(s, now)
  }
  return {
    command,
    report,
    tick() {
      if (!active.size) return
      const now = clock()
      for (const s of active.values()) advance(s, now)
    },
    moved(c) {
      const s = active.get(c.user)
      if (s?.client === c && !position(s, clock())) end(s, 'Đã thu dây · Hãy thử lại')
    },
    disconnect(c) {
      const s = active.get(c.user)
      if (s?.client === c) end(s)
    },
    probe(user, input) {
      const reason = problem(input)
      if (reason) report(user, 'probe-' + reason)
      return { blocked: !!reason, reason }
    },
  }
}
