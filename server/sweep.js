import { onLand, nearbyObstacles, blocked, deckHeight, entrances, cafePad, garagePad } from '../src/town.js'
import { openWater, obstacle as hull } from '../src/swim.js'
import { bikeFits } from '../src/scooter.js'
import { campsites, depth, pier, passable } from '../src/camp/geography.js'
import { obstacles } from '../src/cafe/plan.js'
import { stands } from '../src/dealer/plan.js'

export const distance = (p, q) => Math.hypot(q.x - p.x, q.z - p.z)
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const casino = (zone) => zone === 'casino1' || zone === 'casino2'
export const doors = { garage: garagePad, casino1: cafePad, casino2: cafePad, lake: 7 }
export function landing(i) {
  const d = entrances[i]
  return { x: (d.doorX ?? d.x) + (d.side || 0) * 4.41, z: (d.doorZ ?? d.z) + d.front * 4.41 }
}
export function ground(p) {
  if (p.zone === 'port') return deckHeight(p.x, p.z)
  if (p.zone !== 'lake' || pier(p.x, p.z)) return 0
  const d = depth(p.x, p.z)
  return -0.139 * clamp((d + 0.18) / 0.18) - 1.934 * clamp(d / 0.94)
}
const clamp = (x) => Math.max(0, Math.min(x, 1))
// Sweep the centre against Minkowski-expanded obstacles. Transform ellipses
// to unit circles first. Small skin accounts for rounding and sliding tangents.
function disk(a, b, x, z, w, d = w) {
  const u = (a.x - x) / w,
    v = (a.z - z) / d,
    dx = (b.x - a.x) / w,
    dz = (b.z - a.z) / d
  const t = clamp(-(u * dx + v * dz) / (dx * dx + dz * dz || 1))
  return (u + t * dx) ** 2 + (v + t * dz) ** 2 < 1
}
function hit(a, b, o) {
  const w = o.w - 0.013,
    d = o.d - 0.013
  if (o.round) return disk(a, b, o.x, o.z, w, d)
  // Slab intersection, including axis-aligned traces.
  let lo = 0,
    hi = 1
  for (const k of ['x', 'z']) {
    const r = k === 'x' ? w : d,
      delta = b[k] - a[k],
      x = o[k] - a[k]
    if (!delta) {
      if (Math.abs(x) >= r) return false
      continue
    }
    const centre = x / delta,
      half = r / Math.abs(delta)
    lo = Math.max(lo, centre - half)
    hi = Math.min(hi, centre + half)
    if (hi <= lo) return false
  }
  return true
}
function interior(p) {
  const x = Math.abs(p.x)
  // Narrow, animated exit corridors are outside the normal walkable floor.
  return p.zone === 'garage'
    ? x <= 15.461 && p.z >= -15.461 && p.z <= (x < 0.05 ? 18.28 : 15.461)
    : x <= 21.861 && p.z >= -11.021 && p.z <= (x < 0.05 ? 16.6 : x <= 1.62 ? 14.35 : 13.1)
}
export function sweep(a, b, { water = false, crossing = false, vehicle } = {}) {
  const length = distance(a, b)
  if (length > 30) return false
  if (b.zone === 'garage' || casino(b.zone)) {
    const gallery = b.zone === 'garage'
    if (!interior(b)) return false
    for (const c of gallery ? stands : obstacles) {
      if (disk(a, b, c.x, c.z, c.r + (gallery ? 0.69 : 0) - 0.035)) return false
    }
    for (let i = 1; i < length * 12; i++) {
      const k = i / (length * 12)
      if (!interior({ zone: b.zone, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })) return false
    }
    return true
  }
  const camp = b.zone === 'lake'
  if (camp) for (const [x, z, r] of campsites) if (disk(a, b, x, z, r - 0.01)) return false
  const turn = vehicle ? angle(b.a - a.a) : 0
  // Bound the distance travelled by the outer tyre as well as the pivot.
  const n = Math.max(1, Math.ceil((length + 3 * Math.abs(turn)) * 16))
  let last
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      x = a.x + (b.x - a.x) * k,
      z = a.z + (b.z - a.z) * k
    if (camp) {
      if (!passable(x, z)) return false
      continue
    }
    if (water) {
      if (!openWater(x, z)) return false
      continue
    }
    if (crossing) {
      if (hull(x, z)) return false
    } else if (!onLand(x, z)) return false
    if (vehicle && !bikeFits(x, z, a.a + turn * k, vehicle.tandem, vehicle.kind)) return false
    const bucket = nearbyObstacles(x, z)
    if (bucket && bucket !== last) {
      for (const o of bucket) if ((!crossing || o.height >= 2) && hit(a, b, o)) return false
    }
    last = bucket
  }
  return true
}
export function navigable(a, b) {
  const n = Math.ceil(distance(a, b) * 10)
  if (!n || n > 2700) return false
  for (let i = 1; i <= n; i++)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
  return true
}
