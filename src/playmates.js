// World coordinates describe the feet. A floating emote keeps its takeoff
// point on the ground for the final return, but leaves that space free.
import { airTime, crouchTime } from './combo.js'

const { hypot, sin, cos, min, max, exp } = Math
const airborne = (p) => p.trick?.[0] === 1 || p.balloon
export function canMeet(a, b) {
  return !airborne(a) && !airborne(b) && Math.abs(a.y - b.y) < 2.22
}

// Resolve a proposed step against the most recent positions, independently
// of camera visibility and of the delayed samples used for drawing peers.
// Remove just the inward component. An overlap from a late packet is
// corrected over several ticks instead of teleporting either player.
export function separate(h, net, fromX, fromZ, dt, auto = false) {
  const peers = net?.bodies ?? net?.peers
  if (!peers?.length || h.balloon || !h.roam) return
  const r = 1.84
  for (const p of peers) {
    if (
      !(p.roam || p.sleeping || p.mode) ||
      !canMeet(h, p) ||
      Math.abs(p.x - h.x) > r + 2 ||
      Math.abs(p.z - h.z) > r + 2
    )
      continue
    let nx = fromX - p.x,
      nz = fromZ - p.z
    const distance = hypot(nx, nz)
    if (distance < 0.0001) {
      nx = net.self < p.id ? -1 : 1
      nz = 0
    } else {
      nx /= distance
      nz /= distance
    }
    const dx = h.x - fromX,
      dz = h.z - fromZ
    const forward = dx * nx + dz * nz
    if (distance + forward >= r) continue
    const along = dx * nz - dz * nx
    const normal = max(forward, min(r - distance, dt * 5.4))
    const slide = auto && forward < 0 ? Math.sign(along || 1) * min(-forward * 0.9, dt * 4.3) : 0
    h.x = fromX + nx * normal + nz * (along + slide)
    h.z = fromZ + nz * normal - nx * (along + slide)
    const closing = nx * h.vx + nz * h.vz
    if (closing < 0) {
      h.vx -= nx * closing
      h.vz -= nz * closing
    }
  }
}
export function trick(h) {
  const b = h.balloon
  if (b) return [1, b.age, b.release]
  if (h.flip) return [2, h.flip.age, h.flip.side]
  return null
}
export function actions(p, now = performance.now()) {
  const attack = p.strike
  return {
    roam: !!p.roam,
    trick: trick(p),
    strike: attack && now < attack.until ? [attack.id, attack.target, attack.keep] : undefined,
  }
}
export function receiveBlow(net, data, zone) {
  net.self = data.self ?? net.self
  if (data.blow && data.blow.id !== net.lastBlow && data.blow.zone === zone) {
    net.lastBlow = data.blow.id
    net.incoming = { ...data.blow, until: performance.now() + 650 }
  }
}
export function remotePose(f, p, dt) {
  const gesture = p?.trick
  f.balloon = gesture?.[0] === 1 ? { age: gesture[1], release: gesture[2] } : null
  if (gesture?.[0] === 2) {
    const [, age, side] = gesture
    f.flip = {
      age,
      side,
      heading: p.a,
      flight: min(airTime, max(0, age - crouchTime)),
      landed: age < crouchTime + airTime ? -1 : age - crouchTime - airTime,
    }
  } else f.flip = null
  const b = p?.blow
  if (b && f.received !== b.id) {
    f.received = b.id
    f.impactAngle = b.angle
    f.heavy = b.power >= 3
    f.reaction = {
      age: 0,
      angle: b.angle,
      amount: f.heavy ? 1.1 : 0.64,
      arm: b.hand,
      high: 0.65,
      spin: b.hand * 0.29,
    }
  } else if (f.reaction) f.reaction.age += dt
  const t = f.reaction?.age ?? 5
  f.hit = max(0, 1 - 4.8 * t)
  f.down = f.heavy ? min(1, t * 5) * min(1, max(0, (1.38 - t) * 2.1)) : f.hit * 0.24
  if (t > 1.4) f.reaction = null
}
export function shove(h, dt) {
  if (!h.shove) return
  const s = h.shove
  const drag = exp(-dt * s.drag)
  const step = (s.speed * (1 - drag)) / s.drag
  h.x += sin(s.angle) * step
  h.z += cos(s.angle) * step
  s.speed *= drag
  if (s.speed < 0.13) h.shove = null
}

// Selection uses a short approach radius. Committing a strike always
// rechecks the nearer, live contact distance at the extension frame.
export const reach = 2.2,
  assistRange = 4.3
export function playerTarget(field, id, accept = () => true) {
  const h = field.hero
  if (!h.roam || h.balloon) return
  let near,
    distance = id ? 4.85 : assistRange + 1e-6
  for (const p of field.phone?.bodies ?? field.phone?.peers ?? []) {
    if (
      !p.roam ||
      p.sleeping ||
      p.mode ||
      (id && p.id !== id) ||
      !canMeet(h, p) ||
      Math.abs(h.y - p.y) > 1.92 ||
      !accept(p)
    )
      continue
    const gap = hypot(p.x - h.x, p.z - h.z)
    if (gap < distance) {
      if (field.clearLine && !field.clearLine(h, p)) continue
      distance = gap
      near = p
    }
  }
  return near
}

export function approach(field, input) {
  const h = field.hero
  if (
    !h.approach ||
    !h.roam ||
    h.shove ||
    h.tumble ||
    h.balloon ||
    input.jump ||
    hypot(input.x || 0, input.z || 0) > 0.26
  ) {
    h.approach = null
    return
  }
  const { friend, id, until } = h.approach
  const p = friend || playerTarget(field, id)
  if (!p || field.time > until || (friend && (friend.tumble || !field.clearLine(h, p)))) {
    h.approach = null
    return
  }
  // Count extra taps on the first step just as if the windup had begun.
  if (input.tap && !h.chain) h.approach.taps = min(3, h.approach.taps + 1)
  const dist = hypot(p.x - h.x, p.z - h.z)
  h.a = Math.atan2(p.x - h.x, p.z - h.z)
  if (dist <= (friend ? reach : 1.94)) {
    if (h.approach.taps && !h.chain) h.pending = h.approach.taps + 1
    h.approach = null
    field.queued = 0.18
    return
  }
  return p
}
export function socialStep(field, ox, oz, dt, auto = false) {
  const h = field.hero
  if (h.approach) {
    const dist = hypot(h.approach.x - ox, h.approach.z - oz)
    const step = min(dt * 6.6, max(0, dist - (h.approach.friend ? 2.1 : 1.86)))
    h.x = ox + step * sin(h.a)
    h.z = oz + step * cos(h.a)
  }
  shove(h, dt)
  separate(h, field.phone, ox, oz, dt, auto)
}
export function clearPath(a, b, valid) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.38)
  for (let i = 1; i < n; i++) {
    if (!valid(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
  }
  return true
}
