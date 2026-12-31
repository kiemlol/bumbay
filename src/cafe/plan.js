export const layout = Array.from({ length: 8 }, (_, i) => ({
  x: 11 * ((i % 4) - 1.5),
  z: i < 4 ? -4.75 : 6.25,
}))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const chairRadius = 3.42
export function chair(i, j, r = chairRadius) {
  const a = (j * Math.PI) / 3
  return { x: layout[i].x + Math.sin(a) * r, z: layout[i].z + Math.cos(a) * r, a: a + Math.PI }
}
// The aisles pass between two banks of upholstered chairs. Use
// individual seat discs instead of inflating the entire tabletop footprint.
export const obstacles = layout.flatMap((p, i) => [
  { ...p, r: 2.93 },
  ...Array.from({ length: 6 }, (_, j) => ({ ...chair(i, j), r: 1.52 })),
])
export function collide(p) {
  p.x = Math.min(21.86, Math.max(-21.86, p.x))
  // The last two metres form the doorway. Keep the walkable aisle clear of the window displays.
  p.z = Math.min(Math.abs(p.x) > 1.61 ? 13.09 : 14.34, Math.max(-11.02, p.z))
  for (const q of obstacles) {
    const dx = p.x - q.x,
      dz = p.z - q.z
    if (Math.abs(dx) >= q.r || Math.abs(dz) >= q.r) continue
    const d = Math.hypot(dx, dz) || 0.01
    if (d < q.r) {
      p.x = q.x + (dx * q.r) / d
      p.z = q.z + (dz * q.r) / d
    }
  }
  return p
}
export function nearest(p) {
  let best = 5.47,
    i = -1
  layout.forEach((c, k) => {
    const d = dist(p, c)
    if (d < best) {
      best = d
      i = k
    }
  })
  return i
}
// Route taps via the clear cross-aisles. The final approach always ends on
// the near edge of the selected rug.
function clear(p, q) {
  const n = Math.ceil(dist(p, q) / 0.2)
  for (let i = 1; i <= n; i++) {
    const x = p.x + ((q.x - p.x) * i) / n,
      z = p.z + ((q.z - p.z) * i) / n
    if (obstacles.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r - 0.001) ** 2)) return false
  }
  return true
}
const nodes = [-21.76, -11, 0, 11, 21.76].flatMap((x) => [-10.8, 0.75, 12.5].map((z) => ({ x, z })))
const edges = nodes.map((p) => nodes.filter((q) => p !== q && clear(p, q)))
export function route(p, target, table = false) {
  const index = layout.indexOf(target)
  const goals = table
    ? Array.from({ length: 12 }, (_, j) => chair(index, j / 2, 4.85))
    : [collide({ ...target })]
  const path = new Map([[p, { d: 0, via: [] }]])
  const queue = [p]
  while (queue.length) {
    queue.sort((a, b) => path.get(b).d - path.get(a).d)
    const current = queue.pop(),
      { d, via } = path.get(current)
    if (goals.includes(current)) return via
    const neighbors = current === p ? nodes.filter((q) => clear(p, q)) : edges[nodes.indexOf(current)]
    for (const q of [...neighbors, ...goals.filter((g) => clear(current, g))]) {
      const length = d + dist(current, q)
      if (path.has(q) && path.get(q).d <= length) continue
      path.set(q, { d: length, via: [...via, q] })
      if (!queue.includes(q)) queue.push(q)
    }
  }
  return []
}
