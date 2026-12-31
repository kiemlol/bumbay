import { collisionVersion } from './collision-version.js'
import { angle, casino, distance, doors, ground, landing, navigable, sweep } from './sweep.js'
import { nearSpeaker } from '../src/station.js'
import { blocked, entrances, places, pads } from '../src/town.js'
import { openWater } from '../src/swim.js'
import { isCar, garageModels, bikeFits, parkingSpace } from '../src/scooter.js'
import { layout, route as casinoRoute } from '../src/cafe/plan.js'
import { stands, gate, route as galleryRoute } from '../src/dealer/plan.js'

const layers = ['teleport', 'speed', 'fly', 'collision', 'interaction']
const show = places.find((p) => p.id === 'show')
const finite = (n) => Number.isFinite(n) && Math.abs(n) < 500
const point = (p) => finite(p?.x) && finite(p?.z)
const foot = (zone, x, z) => ({ zone, x, z, y: 0, a: 0 })
const lift = (p) => casino(p.zone) && Math.abs(p.x) < 1.4 && p.z <= -10.48
const insideDoor = (p) => Math.abs(p.x) < 1.75 && p.z >= (p.zone === 'garage' ? 14.2 : 12.34)
const onPad = (p, i) => Number.isInteger(i) && !!entrances[i] && distance(p, entrances[i]) < 2.55
const timed = (a, b) => Math.max(0, (b - a) / 1000)
const initial = (p, now) => ({ p, at: now, speed: 0, credit: 0.105, turn: 0.13, vy: 0 })
const place = (p) => ({ zone: p.zone, x: p.x, y: p.y, z: p.z, a: p.a })
const reject = (layer, reason, detail = {}, strong = true) => ({ layer, reason, detail, strong })
const limit = (n, a, b) => Math.max(a, Math.min(n, b))

// All portals are directed edges between surveyed entrances. A local match has
// no shared world coordinates. Only a validated door unlocks the mode selector.
function portal(s, p, now) {
  const a = s.p
  if (s.vehicle || s.air || s.water || s.cross || Math.abs(p.y) > 0.08) return false
  if (a.zone === 'port') {
    const used = s.hall != null && now - s.hallAt >= 1100
    if (p.zone === 'port') return used && distance(p, landing(s.hall)) < 0.25
    if (used && s.menu && p.zone === 'lake' && s.hall === 7) return distance(p, { x: 0, z: 8.22 }) < 0.36
    if (!used || p.zone === 'casino2' || doors[p.zone] !== s.hall || !onPad(a, doors[p.zone])) return false
    if (p.zone === 'lake') return distance(p, { x: 0, z: 8.22 }) < 0.36
    return (
      Math.abs(p.x) < 0.1 && (p.zone === 'garage' ? p.z >= 12.45 && p.z <= 17.26 : p.z >= 11.8 && p.z <= 15.3)
    )
  }
  if (p.zone === 'port')
    return (a.zone === 'lake' || insideDoor(a)) && distance(p, landing(doors[a.zone])) < 0.35
  return lift(a) && lift(p) && distance(a, p) < 0.42
}

// Navigation has a higher ceiling than the stick. Check a real, clear
// waypoint and progress along that line, never a client "auto" boolean.
function following(s, p, target, now) {
  if (!point(target) || p.zone !== 'port') return
  const prior = s.path
  const same = prior && distance(prior, target) < 0.001
  const d = distance(s.p, target)
  if (!same && (now - (s.routeAt ?? -Infinity) < 85 || !navigable(s.p, target))) return
  if (d < 0.001 || distance(p, target) > d + 0.005) return
  const u = (target.x - s.p.x) / d,
    v = (target.z - s.p.z) / d
  if (Math.abs((p.x - s.p.x) * v - (p.z - s.p.z) * u) > 0.08) return
  return { x: target.x, z: target.z, at: same ? prior.at : now }
}

// The guided indoor walk-out is faster than the joystick. Derive its
// sequence of aisle turns on the server, including detours around stands.
const foyer = { x: 0, z: 12.5 }
function exitRoute(s, n, intent, now) {
  if (intent.leave !== true) return
  const gallery = n.p.zone === 'garage'
  let path = s.exit
  if (!path) {
    if (now - (s.exitAt ?? -Infinity) < 700) return
    n.exitAt = now
    path = gallery ? galleryRoute(s.p, gate) : casinoRoute(s.p, foyer)
  }
  if (!path.length) return
  const next = path[0],
    left = distance(n.p, next),
    before = distance(s.p, next)
  const near = left < 0.16
  if (!near && left + distance(s.p, n.p) > before + 0.12) return
  return near ? path.slice(1) : path
}

// Integrate the reachable speed envelope. Charge distance in seconds of the
// current speed limit so changing modes cannot refill the jitter allowance.
function horizontal(s, n, intent, dt, now, check) {
  const a = s.p,
    p = n.p,
    d = distance(a, p),
    v = n.vehicle
  const path = !v && !n.water && following(s, p, intent.goal, now)
  n.path = path
  if (path) n.routeAt = path.at
  const along = (p.x - a.x) * Math.sin(p.a) + (p.z - a.z) * Math.cos(p.a)
  const exit = casino(p.zone) || p.zone === 'garage'
  n.exit = exit && exitRoute(s, n, intent, now)
  const leaving = !!n.exit
  const auto = path || (s.path && distance(a, s.path) < 1.8 && distance(p, s.path) < 0.3)
  const lake = p.zone === 'lake'
  const swim = lake && ground(p) < -1.98 && ground(a) < -1.98 && p.y < -0.5
  const max = v
    ? along < -0.001
      ? 5.4
      : 21
    : n.water
      ? 7
      : swim
        ? 5.92
        : lake
          ? 9.25
          : auto
            ? Math.min(13.5, 7.8 + 2.1 * distance(a, path || s.path))
            : leaving
              ? 12
              : 9
  const accel = v ? (v.kind === 1 ? 10.5 : 11.5) : n.water ? 28 : lake ? 150 : 130
  const speed = auto || exit ? max : Math.min(n.speed, max)
  const peak = Math.min(max, speed + accel * dt)
  const reachable = peak * dt - (peak - speed) ** 2 / (2 * accel)
  // Increasing speed magnifies arrival jitter. Grant a bounded head start
  // only once per attained speed, never a fresh margin for each packet.
  const gain = v ? Math.max(0, peak - (s.high || 0)) * 0.09 : 0
  n.high = v ? Math.max(peak, s.high || 0) : 0
  const left = Math.min(0.68, s.credit + (reachable + gain) / max) - d / max
  if (check('teleport') && d > (v ? 14.3 : 9.2)) return reject('teleport', 'distance', { d, dt })
  if (check('speed') && left < -0.00001)
    return reject(
      'speed',
      peak < max ? 'acceleration' : 'speed',
      { d, dt, max, peak, credit: s.credit },
      left < -0.18
    )
  const reserve = Math.min(0.27, Math.max(s.credit, dt - 0.05, 0.12))
  n.credit = limit(left, 0, d < 0.001 ? (v ? 0.02 : 0.105) : reserve)
  // A late packet immediately followed by an early one is not a brake
  // and re-acceleration. Bound acceleration continuously; infer slowing
  // over a window, without dividing by the latest inter-packet time.
  n.speed = peak
  if (v) {
    let window = s.velocity ?? { at: s.at, travel: 0 }
    const travel = window.travel + d,
      span = timed(window.at, now),
      late = Math.max(window.late || 0, dt)
    if (span >= 0.45) {
      n.speed = Math.min(
        peak,
        travel / Math.max(0.12, span - Math.min(0.32, Math.max(0.16, late))) + accel * span * 0.5
      )
      window = { at: now, travel: 0 }
    } else window = { at: window.at, travel, late }
    n.velocity = window
  } else n.velocity = undefined
  if (d < 0.001 && dt > 0.04) n.speed = 0
  if (v) {
    const turn = Math.abs(angle(p.a - a.a)),
      cap = 2.11
    // Cars turn through wheel travel. Motorcycles in this game can steer
    // even at rest. Both still pay the angular velocity budget.
    const span = isCar(v.kind) ? Math.min(dt + 0.025, (d * 0.105) / cap) : dt
    const balance = Math.min(0.75, s.turn + span) - turn / cap
    const side = Math.abs((p.x - a.x) * Math.cos(p.a) - (p.z - a.z) * Math.sin(p.a))
    n.slip = Math.min(0.08, (s.slip ?? 0.08) + d * Math.min(0.92, turn + 0.05) - side)
    if (check('speed') && (balance < 0 || n.slip < 0))
      return reject('speed', 'steering', { turn, side, d, dt })
    n.turn = limit(balance, 0, 0.1)
  }
  n.pace =
    (s.pace || 0) * Math.exp(-dt * 9) + Math.min(max, d / Math.max(0.005, dt)) * (1 - Math.exp(-dt * 9))
  n.sprinting = !v && !n.water && !swim && n.pace > 6.85
}

// Ballistic envelope anchored to the last real surface, not to reported
// on/ground/vy. The upper envelope also covers the timed somersault.
function vertical(s, n, dt, now) {
  const a = s.p,
    p = n.p,
    h = ground(p),
    dy = p.y - a.y,
    lake = p.zone === 'lake'
  n.air = undefined
  n.vy = 0
  if (n.water) return Math.abs(p.y + 3.23) > 0.79 ? 'buoyancy' : null
  if (n.vehicle) return Math.abs(p.y - h) > 0.067 ? 'vehicle-height' : null
  const last = ground(a)
  // Wading, climbing a dock, and jumping into deep water change the support
  // surface continuously. Falling is timed even while crossing that boundary.
  const shore = lake && (h < -0.001 || last < -0.001)
  if (lake && h < -0.01 && p.y >= h - 0.21 && p.y <= h + 0.24) return
  if (shore && Math.abs(h - last) > 0.02) n.bankUntil = now + 380
  if (shore && now <= n.bankUntil && p.y >= -2.24 && p.y <= 0.02) return
  if (p.y < h - 0.082) return 'below-ground'
  if (Math.abs(p.y - h) < 0.057) {
    if (s.air && !shore && -dy > 13 * dt + 0.48) return 'fall'
    return
  }
  const gravity = lake ? 21 : 23,
    launch = lake ? 7.4 : 9.92
  const air = s.air ?? { start: now, base: Math.max(a.y, last), peak: 0, down: false, low: p.y }
  const age = timed(air.start, now),
    t = Math.max(0, age - 0.16)
  const ceiling = air.base + launch ** 2 / (2 * gravity) + 0.08
  const flight = Math.min(launch / gravity, age + (air.takeoff ?? dt) + 0.085)
  if (
    p.y > ceiling ||
    dy > launch * dt + 0.43 ||
    p.y > air.base + launch * flight - 0.5 * gravity * flight * flight + 0.15
  )
    return 'rise'
  if (-dy > 13 * dt + 0.46 && !shore) return 'fall'
  if (
    age > 1.16 + (shore ? 0.28 : 0) ||
    (t > launch / gravity && p.y > air.base + launch * t - 0.5 * gravity * t * t + 0.28)
  )
    return 'gravity'
  if (air.down && p.y > air.trough + 0.16) return 'air-jump'
  const peak = Math.max(air.peak, p.y - air.base)
  const down = air.down || air.base + peak - p.y > 0.13
  if (s.air && Math.abs(p.y - air.low) < 0.012 && now - (air.still ?? now) > 320) return 'hover'
  n.air = {
    ...air,
    takeoff: air.takeoff ?? dt,
    peak,
    down,
    trough: down ? Math.min(air.trough ?? Infinity, p.y) : undefined,
    low: p.y,
    still: Math.abs(p.y - air.low) < 0.012 ? (air.still ?? now) : now,
  }
  n.vy = limit(dy / Math.max(0.03, dt), -17, launch)
}

// A coast vault must connect land to actual open water (or vice versa).
// Lock its endpoints until the animation lands. Never treat a swim flag as
// permission to pass through scenery, to change altitude or to reset a jump.
function vault(s, n, aim, now, dt, check) {
  let arc = s.cross
  if (!arc) {
    if (s.air || s.vehicle || s.p.zone !== 'port' || !point(aim)) return reject('fly', 'vault')
    const length = distance(s.p, aim)
    if (
      length < 1.8 ||
      length > (s.water ? 5.87 : 7.65) ||
      (s.water ? blocked(aim.x, aim.z) : !openWater(aim.x, aim.z)) ||
      !sweep(s.p, aim, { crossing: true })
    )
      return reject('collision', 'shore')
    arc = { from: s.p, to: { x: aim.x, z: aim.z }, length, start: now, progress: 0 }
  }
  const p = n.p,
    d = distance(arc.from, p),
    remaining = distance(arc.to, p),
    age = timed(arc.start, now)
  const base = s.water ? ground({ ...arc.to, zone: 'port' }) : arc.from.y
  if (
    check('collision') &&
    ((aim && d + remaining > arc.length + 0.095) ||
      d < arc.progress - 0.03 ||
      !sweep(s.p, p, { crossing: true }))
  )
    return reject('collision', 'shore-line')
  if (
    check('speed') &&
    (d > arc.length * (age + 0.21) * 2.22 || distance(s.p, p) > arc.length * (dt + 0.11) * 2.25)
  )
    return reject('speed', 'vault-speed')
  if (check('fly') && (p.y < -4.1 || p.y > base + 2.52 || age > 1.34)) return reject('fly', 'vault-height')
  if (!aim) {
    if (remaining > 0.85 || age < 0.45) return reject('teleport', 'vault-end')
    n.water = !s.water
    if (check('collision') && !sweep({ ...arc.to, zone: 'port', a: p.a }, p, { water: n.water }))
      return reject('collision', 'landing-path')
    n.cross = undefined
    if (check('collision') && !(n.water ? openWater(p.x, p.z) : !blocked(p.x, p.z)))
      return reject('collision', 'landing')
    if (check('fly') && vertical(s, n, dt, now)) return reject('fly', 'landing-height')
  } else n.cross = { ...arc, progress: d }
  n.speed = 0
  n.vy = 0
  n.credit = 0.08
}

function step(s, p, intent, now, check, owns) {
  const n = { ...s, at: now, p, hall: undefined, menu: false, stage: false }
  const dt = Math.min(0.65, timed(s.at, now))
  if (p.zone !== s.p.zone || (s.hall != null && distance(p, landing(s.hall)) < 0.25)) {
    if (check('teleport') && !portal(s, p, now))
      return reject('teleport', 'portal', { from: s.p.zone, to: p.zone })
    if (check('collision') && !sweep(p, p)) return reject('collision', 'entry')
    if (check('fly') && Math.abs(p.y - ground(p)) > 0.08) return reject('fly', 'entry-height')
    return { ...initial(p, now), parked: s.parked }
  }
  if (s.cross || intent.aim) {
    const problem = vault(s, n, intent.aim, now, dt, check)
    return problem || n
  }
  if (intent.kind != null) {
    const { kind, tandem = false } = intent
    if (
      !Number.isInteger(kind) ||
      !garageModels[kind] ||
      typeof tandem !== 'boolean' ||
      (tandem && isCar(kind)) ||
      p.zone !== 'port' ||
      s.air ||
      s.water ||
      (s.vehicle && (kind !== s.vehicle.kind || tandem !== s.vehicle.tandem))
    )
      return reject('speed', 'vehicle-state')
    if (!s.vehicle) {
      if (now - (s.mountAt ?? -Infinity) < 400) return reject('speed', 'remount', {}, false)
      n.mountAt = now
      if (!owns(kind) || !bikeFits(p.x, p.z, p.a, tandem, kind)) return reject('speed', 'vehicle-permission')
      const d = distance(s.p, p)
      // Only the game's deterministic parking search may adjust the pivot.
      if (d > 0.15) {
        const spot = d < 5.6 && parkingSpace(s.p, p.a, tandem, kind)
        if (!spot || distance(p, spot) > 0.15 || now - (s.parked ?? -Infinity) < 1200 || !sweep(s.p, p))
          return reject('teleport', 'mount', { d })
        n.parked = now
      }
      if (!sweep(s.p, p)) return reject('collision', 'mount-path')
      n.vehicle = { kind, tandem }
      n.speed = 0
      n.credit = 0.008
      n.turn = 0.08
      if (Math.abs(p.y - ground(p)) > 0.067) return reject('fly', 'mount-height')
      return n
    }
  } else if (s.vehicle) {
    n.vehicle = undefined
    n.speed = 0
  }
  const speed = horizontal(s, n, intent, dt, now, check)
  if (speed && s.vehicle && !n.vehicle) {
    // Dismount can happen between two network samples, after the last
    // wheel movement. Only an already authorised vehicle can pay for that
    // final segment. Require its full footprint and steering throughout.
    const finalRide = { ...s, p }
    if (
      horizontal(s, finalRide, {}, dt, now, check) ||
      (check('collision') && !sweep(s.p, p, finalRide)) ||
      (check('fly') && Math.abs(p.y - ground(p)) > 0.067)
    )
      return speed
    n.credit = Math.min(0.08, finalRide.credit)
    n.high = 0
    n.velocity = undefined
    n.pace = 0
  } else if (speed) return speed
  if (check('collision') && !sweep(s.p, p, n)) return reject('collision', 'sweep', { d: distance(s.p, p) })
  const fly = vertical(s, n, dt, now)
  if (fly && check('fly')) return reject('fly', fly, { ground: ground(p), dy: p.y - s.p.y, dt })
  if (intent.stage && p.zone === 'port' && !n.vehicle && !n.air && distance(p, show.at) < 0.65) n.stage = true
  if (!n.air && !n.vehicle && p.zone === 'port' && onPad(p, intent.door)) {
    n.hall = intent.door
    n.hallAt = s.hall === n.hall ? s.hallAt : now
  }
  return n
}

// Per-tab history survives a transport switch. Neither reconnect, "away",
// sleep, nor changing a revision grants another spawn. New tabs start only
// on a server-assigned tile. Times below are monotonic server milliseconds.
export function movementGuard({
  mode = 'off',
  disabled = [],
  log = (row) => console.warn(JSON.stringify(row)),
  owns = (_, kind) => kind <= 4,
  clock = () => performance.now(),
} = {}) {
  if (
    !['off', 'monitor', 'enforce'].includes(mode) ||
    !Array.isArray(disabled) ||
    disabled.some((k) => !layers.includes(k))
  )
    throw Error('Invalid BAY_MOVEMENT settings')
  if (mode === 'off') return
  const enforce = mode === 'enforce',
    check = (k) => !disabled.includes(k),
    history = new Map()
  function record(r, problem, now, attempt) {
    const { layer, reason, strong, detail } = problem
    const gap = timed(r.last ?? now, now)
    r.count = strong ? (gap > 2 ? 1 : (r.count || 0) + 1) : 0
    r.score = Math.min(100, Math.max(0, (r.score || 0) - gap * 1.5) + (strong ? 3 : 0.5))
    r.last = now
    const warn = strong && r.count >= 4 && r.score >= 10 && now - (r.warned ?? -Infinity) > 10000
    if (warn) r.warned = now
    if (
      warn ||
      r.logged == null ||
      now - r.logged >= 1000 ||
      (reason !== r.reason && now - r.logged >= 150)
    ) {
      log({
        event: 'movement',
        mode,
        time: new Date().toISOString(),
        slot: r.slot,
        layer,
        reason,
        ...detail,
        accepted: r.s?.p,
        attempt,
        score: Math.round(r.score * 10) / 10,
        consecutive: r.count,
        warn,
        suppressed: r.skipped || 0,
      })
      r.logged = now
      r.skipped = 0
    } else r.skipped = (r.skipped || 0) + 1
    r.reason = reason
    return warn
  }
  function correction(r, reason, warn = false) {
    const s = r.s
    return {
      ...s.p,
      vy: s.vy,
      water: !!s.water,
      vehicle: s.vehicle?.kind,
      reason,
      warn,
      seq: r.seq,
      map: collisionVersion,
    }
  }
  function validate(c, input, spawn) {
    const now = clock(),
      raw = input.pose
    let r = history.get(c.key)
    const arriving = !r
    if (!r) {
      r = { spawn: foot('port', spawn.x, spawn.z), s: initial(foot('port', spawn.x, spawn.z), now), seq: 0 }
      history.set(c.key, r)
    }
    r.slot = c.slot
    r.touched = now
    c.guard = r
    if (Number.isSafeInteger(input.seq)) {
      if (input.seq <= r.seq) return { stale: true }
      r.seq = input.seq
    }
    const s = r.s
    let result
    const p =
      point(raw) &&
      finite(raw.y) &&
      finite(raw.a) &&
      (['port', 'garage', 'lake'].includes(raw.zone) || casino(raw.zone))
        ? place(raw)
        : null
    if (input.map !== collisionVersion) result = reject('collision', 'map-version', {}, false)
    else if (arriving && p?.zone === 'port' && p.x === 0 && p.z === 5 && distance(p, s.p) > 1) {
      // The browser may have missed /api/arrival during a long GPU start.
      // Re-send the assigned tile; never accept a replacement from the client.
      return enforce ? { correction: correction(r, 'spawn') } : {}
    } else if (input.sleeping === true || raw.zone === 'away') {
      // A presence change is not a move. Never use client-supplied ground.
      r.inactive = true
      if (
        s.hall != null &&
        s.hall < pads.length &&
        now - s.hallAt >= 1100 &&
        raw.zone === 'away' &&
        Number.isInteger(raw.menu) &&
        pads[raw.menu]
      ) {
        // Existing mode selector allows cycling halls after walking into one.
        s.hall = raw.menu
        s.menu = true
      }
      if (r.paused == null) r.paused = now
      return enforce
        ? {
            hidden: !input.sleeping || raw.zone !== s.p.zone,
            rest: s.water || s.cross ? s.p.y : ground(s.p),
            ...s,
          }
        : {}
    } else if (!p) result = reject('teleport', 'malformed')
    else {
      if (r.paused != null) {
        // Suspend the jump only for a real hidden interval. A visible
        // re-entry must start at the saved position with no saved credit.
        const gap = now - r.paused
        if (s.air) {
          s.air.start += gap
          s.air.still += gap
        }
        if (s.velocity) s.velocity.at += gap
        if (s.cross) s.cross.start += gap
        s.at = Math.max(now - 90, s.at + gap)
        s.credit = Math.min(s.credit, 0.09)
        r.paused = undefined
      }
      // Transport failure during a transition can strand the renderer in a
      // different scene. Only an outstanding denied portal may be abandoned,
      // and only to the original server spawn, never a client destination.
      if (
        r.invalid &&
        r.reason === 'portal' &&
        raw.intent?.recover === true &&
        now - (r.recovered ?? -Infinity) > 30000
      ) {
        r.s = initial(r.spawn, now)
        r.recovered = now
        return enforce ? { correction: correction(r, 'respawn') } : {}
      }
      result = step(s, p, raw.intent || {}, now, check, (k) => owns(c.user, k))
    }
    if (result.layer) {
      r.invalid = true
      const warn = record(r, result, now, p)
      return enforce ? { correction: correction(r, result.reason, warn) } : {}
    }
    r.invalid = r.inactive = false
    r.count = 0
    r.s = result
    return enforce
      ? { ...result, hidden: !!raw.private || !!result.vehicle || !!result.cross || !!result.water }
      : {}
  }
  function authorize(c, kind, value, zone) {
    if (!check('interaction')) return true
    const r = c?.guard,
      s = r?.s,
      p = s?.p,
      now = clock()
    if (
      kind === 'lease' &&
      s &&
      !r.invalid &&
      c.pose.sleeping &&
      s.p.zone === zone &&
      c.pose.zone === zone &&
      now - r.touched < 45000
    )
      return true
    if (
      s &&
      !r.invalid &&
      !r.inactive &&
      !s.vehicle &&
      !s.water &&
      !s.cross &&
      !s.stage &&
      !c.pose.sleeping &&
      c.pose.zone === p.zone &&
      now - s.at < 9000
    ) {
      if (kind === 'speaker' && nearSpeaker(p)) return true
      if (
        (kind === 'table' || kind === 'lease') &&
        p.zone === zone &&
        casino(zone) &&
        (value == null ||
          (Number.isInteger(value) && layout[value] && distance(p, layout[value]) <= 5.58 && p.y < 0.4))
      )
        return true
      if (
        kind === 'sale' &&
        p.zone === 'garage' &&
        stands.some((a) => a.kinds.includes(value) && distance(a, p) <= a.r + 3.32)
      )
        return true
    }
    if (r) record(r, reject('interaction', kind, { zone }, false), now)
    return !enforce
  }
  function expire(c) {
    const r = c.guard,
      s = r?.s,
      now = clock()
    if (!s || r.inactive) return
    if (s.cross && now - s.cross.start > 1900) {
      // A dropped transfer must never leave the player inside a retaining
      // wall. Recover on its already verified dry bank.
      const bank = s.water ? { ...s.cross.from, ...s.cross.to } : s.cross.from
      s.p = { ...bank, y: ground(bank) }
      s.water = false
      s.cross = undefined
      if (enforce) return correction(r, 'shore-timeout')
    }
    if (!s.air || !check('fly') || now - s.air.start < 1500) return
    // A client can stop sending samples at the apex. End the jump on
    // the server as well, without treating packet loss as a strike.
    s.air = undefined
    s.p = { ...s.p, y: ground(s.p) }
    s.vy = 0
    if (enforce) return correction(r, 'settle')
  }
  let nextSweep = 0
  function prune(active) {
    const now = clock()
    if (now < nextSweep && history.size < 256) return
    nextSweep = now + 10000
    for (const [k, r] of history)
      if (!active.has(k) && (now - r.touched > 180000 || history.size >= 256)) history.delete(k)
  }
  return { validate, authorize, expire, prune, enforce }
}
