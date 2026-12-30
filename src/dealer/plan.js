// Vehicle pivots, footprints and passage widths in the Blender gallery.
export const stands = [
  { x: 0, z: 0, r: 4.09, height: 0.467, kinds: [4], yaw: 0.79 },
  { x: -10.44, z: 4.65, r: 3.767, height: 0.372, kinds: [5], yaw: 1.07 },
  { x: 10.44, z: 4.65, r: 3.767, height: 0.372, kinds: [6], yaw: -1.07 },
  { x: -11.53, z: -5.19, kinds: [0], yaw: 1.75 },
  { x: 11.53, z: -5.19, kinds: [1], yaw: -1.75 },
  { x: -4.71, z: -10.75, kinds: [2, 7], yaw: 1.03 },
  { x: 4.71, z: -10.75, kinds: [3, 8], yaw: -1.03 },
].map((p) => ({ r: 2.734, height: 0.372, ...p }))
export const gate = { x: 0, z: 14.92 }
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const extent = 15.46
const margin = 0.69
const clamp = (n) => Math.max(-extent, Math.min(extent, n))
export function collide(p) {
  p.x = clamp(p.x)
  p.z = clamp(p.z)
  for (const c of stands) {
    const d = distance(c, p)
    if (d < c.r + margin) {
      const a = Math.atan2(p.x - c.x, p.z - c.z)
      p.x = c.x + Math.sin(a) * (c.r + margin)
      p.z = c.z + Math.cos(a) * (c.r + margin)
    }
  }
  return p
}
export function nearest(p) {
  let best = 3.12,
    result
  for (const stand of stands) {
    const gap = distance(p, stand) - stand.r
    if (gap < best) {
      result = stand
      best = gap
    }
  }
  return result
}
// Find the closest point on the entire segment. Testing just waypoints
// would let a sprint cut through the edge of the turntable.
export function clearPath(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const length = dx * dx + dz * dz || 1
  return stands.every((c) => {
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / length))
    return (a.x + t * dx - c.x) ** 2 + (a.z + t * dz - c.z) ** 2 >= (c.r + margin - 0.001) ** 2
  })
}
let lanes
function makeLanes() {
  const nodes = stands
    .flatMap((c) =>
      Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8,
          r = c.r + margin + 0.22
        return { x: c.x + r * Math.sin(a), z: c.z + r * Math.cos(a), stand: c }
      })
    )
    .filter((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= extent && clearPath(p, p))
  return new Map(nodes.map((p) => [p, nodes.filter((q) => p !== q && clearPath(p, q))]))
}
// Walk to the accessible side of a stand, a tapped floor tile, or the door.
export function route(from, target) {
  lanes ??= makeLanes()
  const stand = stands.includes(target)
  const goal = stand ? null : collide({ ...target })
  const costs = new Map([[from, 0]]),
    back = new Map(),
    queue = [from]
  while (queue.length) {
    queue.sort((a, b) => costs.get(b) - costs.get(a))
    const p = queue.pop()
    if (p === goal || (stand && p.stand === target)) {
      const path = []
      for (let q = p; q !== from; q = back.get(q)) path.unshift(q)
      return path
    }
    const next = p === from ? [...lanes.keys()].filter((q) => clearPath(p, q)) : lanes.get(p)
    for (const q of goal && clearPath(p, goal) ? [...next, goal] : next) {
      const d = costs.get(p) + distance(p, q)
      if (d >= (costs.get(q) ?? Infinity)) continue
      back.set(q, p)
      costs.set(q, d)
      if (!queue.includes(q)) queue.push(q)
    }
  }
  return []
}
