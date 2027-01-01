import {
  obstruction,
  blocked,
  coast,
  deckHeight,
  decks,
  moorings,
  sites,
  seaLevel,
  wharf,
  across,
  stationAt,
  crown,
} from './town.js'
import { ramp } from './balance.js'

// A play boundary, deliberately independent of the ocean drawn to the horizon.
export const swimArea = { west: -86, east: 86, north: -154, south: 60 }
const { sin, cos, hypot, abs, atan2, PI } = Math
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
const angle = (v) => atan2(sin(v), cos(v))
const follow = (x, y, rate, dt) => x + (y - x) * (1 - Math.exp(-rate * dt))
const inside = (x, z) =>
  x >= swimArea.west && x <= swimArea.east && z >= swimArea.north && z <= swimArea.south
export function swell(x, z, t) {
  return (
    0.062 * sin(t * 1.56 + x * 0.65 + z * 0.78) +
    0.067 * sin(z * 1.31 - x * 0.47 - t * 1.115) +
    0.092 * sin(coast(x, z) * 1.51 + t * 1.61) * Math.exp(-abs(coast(x, z)) * 0.114)
  )
}
function overDeck(x, z, gap = 0) {
  return decks.find((d) => {
    const t = stationAt(d, x, z)
    return abs(across(d, x, z)) < d.half + gap && t < d.start + gap && t > d.end - gap
  })
}
// The first boat is moored whenever the player is in the water.
// Keep hulls and exposed rocks in the same survey as the renderer.
const hulls = moorings.map(([x, z, yaw]) => ({ x, z, c: cos(yaw), s: sin(yaw) }))
const reefs = new Map()
const key = (x, z) => Math.floor(x / 6) + 64 * Math.floor(z / 6)
for (const p of sites) {
  if ((p.model !== 'Reef' && p.model !== 'Outcrop') || p.scale < 0.49) continue
  const r = p.scale * 1.28 + 0.52
  for (let a = Math.floor((p.x - r) / 6); a <= Math.floor((p.x + r) / 6); a++)
    for (let b = Math.floor((p.z - r) / 6); b <= Math.floor((p.z + r) / 6); b++) {
      const i = a + 64 * b
      if (!reefs.has(i)) reefs.set(i, [])
      reefs.get(i).push({ ...p, r2: r * r })
    }
}
function obstacle(x, z) {
  for (const h of hulls) {
    const dx = x - h.x,
      dz = z - h.z
    if (
      abs(dx) < 4 &&
      abs(dz) < 4 &&
      ((dx * h.c - dz * h.s) / 2.07) ** 2 + ((dx * h.s + dz * h.c) / 3.43) ** 2 < 1
    )
      return true
  }
  return reefs.get(key(x, z))?.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < p.r2)
}
export function openWater(x, z) {
  if (!inside(x, z) || coast(x, z) < 1.03 || obstacle(x, z)) return false
  const d = overDeck(x, z, 0.72)
  // Leave room for the head under the crown. The low wharf is solid.
  return !d || (d !== wharf && crown(d, stationAt(d, x, z)) > 1.23)
}
export function waterEntry(h, spot) {
  if (!spot || spot.depth >= 0) return
  for (const da of [0, 0.35, -0.35, 0.72, -0.72, 1.02, -1.02, 1.3, -1.3]) {
    const a = spot.angle + da
    for (let d = 0.42; d <= Math.max(spot.span + 0.15, 7.3); d += 0.28) {
      const x = h.x + d * sin(a),
        z = h.z + d * cos(a)
      // Vault a low parapet, never a shop, a tree, or a boat.
      if (obstruction(x, z, -0.08, 2) || obstacle(x, z)) break
      if (d >= 3.2 && coast(x, z) > 1.81 && openWater(x, z) && !overDeck(x, z, 1.48)) return { x, z, a }
    }
  }
}
export function launch(g) {
  const h = g.hero
  if (
    g.swim ||
    g.fishing ||
    g.stowing ||
    g.bike ||
    g.door ||
    g.overview ||
    g.exitTime ||
    g.active >= 0 ||
    !h.on ||
    h.tumble ||
    h.punch ||
    h.flip
  )
    return false
  const aim = waterEntry(h, g.shore)
  if (!aim) return false
  g.stop()
  g.spot = -1
  g.welcome = g.shore = g.bank = g.contact = null
  g.moved = true
  Object.assign(h, { steps: null, walk: 0, run: 0, punch: 0, preload: 0, vy: 0, on: false })
  g.swim = {
    state: 'enter',
    age: 0,
    from: { x: h.x, z: h.z, a: h.a, y: h.y },
    aim,
    blend: 0,
    pace: 0,
    phase: 0,
    roll: 0,
    heave: 0,
    rollV: 0,
    camera: 0,
    edge: 0,
    stroke: 0,
    burst: 0,
    boost: 0,
    turn: 0,
    queued: null,
    before: { x: h.x, z: h.z, y: h.y, a: h.a, phase: 0 },
    alpha: 1,
  }
  g.sound = 'jump'
  return true
}
// Find a dry landing with space for a whole plush. Do not pick points
// inside a building or march back through land when coming from open sea.
function landing(h, far = false) {
  const n = far ? 64 : 20
  let best,
    limit = far ? 160 : 5.7
  const start = atan2(
    coast(h.x - 0.12, h.z) - coast(h.x + 0.12, h.z),
    coast(h.x, h.z - 0.12) - coast(h.x, h.z + 0.12)
  )
  for (let j = 0; j < n; j++) {
    const a = start + ((j % 2 ? -1 : 1) * Math.ceil(j / 2) * 2 * PI) / n,
      dx = sin(a),
      dz = cos(a)
    let first = Infinity
    for (let r = 0.8; r < limit; r += r < 7 ? 0.22 : 0.43) {
      const x = h.x + r * dx,
        z = h.z + r * dz
      if (!inside(x, z)) break
      if (!openWater(x, z)) first = Math.min(first, r)
      if (obstacle(x, z) || overDeck(x, z)?.model || obstruction(x, z, -0.08, 2)) break
      if (r > first + 5.15) break
      if (blocked(x, z, 0.13)) continue
      const deck = overDeck(x, z)
      if (deck && (deck !== wharf || abs(deck.x - x) < 0.91)) continue
      if (!deck && coast(x, z) > -1.36) continue
      best = { x, z, a, y: deckHeight(x, z), distance: r }
      limit = r
      break
    }
  }
  return best
}
// If a row of buildings, a mooring or a bridge blocks every direct
// approach, search connected water. This runs only on a return request.
function detour(h) {
  const queue = [{ x: h.x, z: h.z, key: 0 }]
  const seen = new Set([0])
  const step = 1.44
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]
    if (coast(p.x, p.z) < 4.15) {
      const goal = landing(p)
      if (goal) {
        const path = [goal]
        for (let q = p; q.key !== 0; q = q.parent) path.push(q)
        return path.reverse()
      }
    }
    for (let k = 0; k < 8; k++) {
      const a = Math.round(sin((k * PI) / 4)),
        b = Math.round(cos((k * PI) / 4))
      const key = p.key + a + 512 * b
      if (seen.has(key)) continue
      const x = p.x + a * step,
        z = p.z + b * step
      if (!openWater(x, z) || !openWater((p.x + x) / 2, (p.z + z) / 2)) continue
      if (!openWater(p.x + a * 0.08, p.z + b * 0.08) || !openWater(x - a * 0.21, z - b * 0.21)) continue
      seen.add(key)
      queue.push({ x, z, key, parent: p })
    }
  }
}
function around(g) {
  const path = detour(g.hero)
  const s = g.swim
  if (!path) {
    s.home = null
    s.queued = null
    return false
  }
  s.home = path.shift()
  s.path = path
  s.stuck = 0
  return true
}
export function returnToLand(g, queued) {
  const s = g.swim
  if (!s) return false
  if (queued) s.queued = queued
  if (s.state === 'enter') {
    s.pending = true
    return true
  }
  if (s.state === 'exit') return true
  const h = g.hero
  const spot = landing(h) || landing(h, true)
  s.path = null
  if (!spot) return around(g)
  if (spot.distance > 5.72) {
    s.home = spot
    return true
  }
  s.home = null
  s.state = 'exit'
  s.age = 0
  s.from = { x: h.x, y: h.y, z: h.z, a: h.a }
  s.aim = spot
  h.vx = h.vz = h.vy = 0
  s.burst++
  return true
}
function cross(g, s, h, dt) {
  const entering = s.state === 'enter',
    a = s.aim,
    b = s.from
  const dur = entering ? 0.81 : 0.9
  const u = clamp(s.age / dur, 0, 1)
  const k = ramp(u, 0.065, 0.965)
  h.a = b.a + angle(a.a - b.a) * ramp(u, 0, 0.52)
  h.x = b.x + (a.x - b.x) * k
  h.z = b.z + (a.z - b.z) * k
  const rise = entering ? b.y : a.y
  // A shallow crouch, push, then a ballistic arc clear of the parapet.
  const arc = sin(PI * ramp(u, 0.07, 1))
  if (entering) {
    h.y = rise + 2.38 * arc - 0.14 * sin(PI * ramp(u, 0, 0.18)) + (seaLevel - 1.66 - rise) * u ** 3
    s.blend = ramp(u, 0.05, 0.77)
    s.camera = ramp(u, 0.3, 1)
    if (h.y < seaLevel + 0.2 && !s.burst) {
      s.burst++
      g.sound = 'splash'
    }
  } else {
    h.y = b.y + (rise - b.y) * ramp(u, 0, 0.48) + 2.09 * arc
    s.blend = 1 - ramp(u, 0.27, 0.98)
    s.camera = 1 - ramp(u, 0, 0.84)
  }
  if (u < 1) return
  s.age = 0
  if (entering) {
    s.state = 'float'
    h.vy = -3.74
    s.heave = -0.015
    h.vx = sin(h.a) * 2.25
    h.vz = cos(h.a) * 2.25
    if (s.pending) returnToLand(g)
  } else {
    h.y = h.ground = rise
    h.on = true
    h.vx = h.vz = h.vy = 0
    h.wallX = h.wallZ = 0
    g.swim = null
    if (s.queued) s.queued()
  }
}
export function swimStep(g, dx, dz, input, dt) {
  const h = g.hero,
    s = g.swim
  Object.assign(s.before, { x: h.x, y: h.y, z: h.z, a: h.a, phase: s.phase })
  s.age += dt
  if (s.state === 'enter' || s.state === 'exit') {
    cross(g, s, h, dt)
  } else {
    if (dx || dz) {
      s.queued = s.home = s.path = null
    }
    if (s.home) {
      const ex = s.home.x - h.x,
        ez = s.home.z - h.z,
        d = hypot(ex, ez)
      dx = ex / Math.max(0.01, d)
      dz = ez / Math.max(0.01, d)
      if (s.stuck > 0.47) {
        around(g)
        return -1
      }
      if (s.path?.length) {
        if (d < 0.92) s.home = s.path.shift()
      } else if (d < 5.43) {
        returnToLand(g)
        return -1
      }
    }
    const steering = Math.min(1, hypot(dx, dz))
    const turn = steering > 0.01 ? angle(atan2(dx, dz) - h.a) : 0
    h.a += clamp(turn * (1 - Math.exp(-8.4 * dt)), -7 * dt, 7 * dt)
    s.turn = follow(s.turn, clamp(turn, -1, 1), 6, dt)
    s.boost = Math.max(0, s.boost - dt)
    if (input.jump && !s.boost) s.boost = 0.83
    // A tap from rest kicks in the facing direction even with the stick centred.
    const push = steering || ramp(s.boost, 0.48, 0.72)
    const speed = hypot(h.vx, h.vz)
    s.pace = follow(s.pace, Math.min(1, push * 0.72 + speed * 0.056), push ? 6.8 : 4.6, dt)
    s.phase += dt * (2.84 + s.pace * 3.95 + (input.sprint ? 1.08 : 0) + s.boost * 1.34)
    const pull = 0.86 - 0.25 * cos(2 * s.phase - 0.7)
    const power =
      (input.sprint ? 17.3 : 12.5) * push * pull * (s.boost > 0.48 ? 1.45 : 1) * (s.path?.length ? 0.73 : 1)
    // Linear and quadratic drag, with short lateral slip after a turn.
    const damp = 1 / (1 + dt * (1.22 + 0.286 * speed + (push ? 0 : 1.37)))
    h.vx = (h.vx + power * sin(h.a) * dt) * damp
    h.vz = (h.vz + power * cos(h.a) * dt) * damp
    if (s.home && s.path?.length) {
      // Brake the lateral component at corners and follow the path tangent
      // rather than driving into a hull until the torso finishes turning.
      const v = hypot(h.vx, h.vz)
      h.vx = v * dx
      h.vz = v * dz
    }
    const x = h.x + dt * h.vx,
      z = h.z + dt * h.vz
    s.edge = Math.max(0, s.edge - dt)
    if (!inside(x, z)) s.edge = 1.14
    if (openWater(x, z)) {
      h.x = x
      h.z = z
    } else {
      if (openWater(x, h.z)) h.x = x
      else h.vx = 0
      if (openWater(h.x, z)) h.z = z
      else h.vz = 0
    }
    s.stuck = s.home && hypot(h.vx, h.vz) < 0.25 ? (s.stuck || 0) + dt : 0
    const p = s.phase
    if (Math.floor(p / PI) !== Math.floor(s.before.phase / PI)) {
      s.stroke++
      if (s.pace > 0.65 && s.stroke % 4 === 1) g.sound = 'splash'
    }
    s.state = s.pace > 0.15 ? 'swim' : 'float'
    // Buoyancy follows the same surface phases as the vertex shader.
    // The weighted torso sinks on entry, then rises against water drag.
    const w = swell(h.x, h.z, g.time)
    const pitch = sin(2 * p - 0.4) * 0.044 * s.pace
    const target = w + pitch + 0.366 * s.pace
    h.vy += dt * ((target - s.heave) * 76 - 10.56 * h.vy)
    s.heave += dt * h.vy
    h.y = seaLevel - 1.67 + s.heave
    s.rollV += dt * ((0.15 * sin(p - 0.3) * s.pace - 0.14 * s.turn - s.roll) * 107 - 11 * s.rollV)
    s.roll += s.rollV * dt
  }
  g.camX = follow(g.camX, h.x, 8.4, dt)
  g.camZ = follow(g.camZ, h.z, 8.4, dt)
  return -1
}
