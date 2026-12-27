import { blocked, bounds, clearance } from './town.js'

// Bake a connected walking grid on first use. Cache edges as well as
// samples so the winding shoreline and diagonal tangencies never cut a path.
const W = 2 * bounds.x + 3,
  H = bounds.maxZ - bounds.minZ + 3,
  N = W * H
const key = (x, z) => x + bounds.x + 1 + (z - bounds.minZ + 1) * W
const pos = (k) => ({ x: (k % W) - bounds.x - 1, z: Math.floor(k / W) + bounds.minZ - 1 })
const dirs = [1, -1, W, -W],
  grids = new Map()
const parent = new Int32Array(N),
  queue = new Int32Array(N)
const length = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// A route allows room for the plush to lean around corners. At a start
// or end point tight against a wall, taper back to the manual clearance.
function pass(a, b, space, edge = false) {
  const n = Math.ceil(length(a, b) * 12)
  for (let i = 1; i <= n; i++) {
    const margin = edge ? space : Math.min(space, i / 16, (n - i) / 16)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, margin)) return false
  }
  return true
}
function grid(space) {
  if (grids.has(space)) return grids.get(space)
  const edges = new Uint8Array(N)
  for (let k = W + 1; k < N - W - 1; k++) {
    const a = pos(k)
    if (blocked(a.x, a.z, space)) continue
    for (const i of [0, 2]) {
      const next = k + dirs[i]
      if (!pass(a, pos(next), space, true)) continue
      edges[k] |= 1 << i
      edges[next] |= 1 << (i + 1)
    }
  }
  grids.set(space, edges)
  return edges
}
export function route(a, b) {
  // Prefer wide streets. A visitor may be standing in a narrow alley or
  // against a wall where only the normal walking envelope fits.
  return search(a, b, clearance) ?? search(a, b, 0) ?? []
}
function search(a, b, space) {
  if (pass(a, b, space)) return [b]
  const edges = grid(space)
  parent.fill(-1)
  let count = 0
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const k = key(Math.round(a.x) + i, Math.round(a.z) + j)
      if (edges[k] && pass(a, pos(k), space)) {
        queue[count++] = k
        parent[k] = k
      }
    }
  const exact = !blocked(b.x, b.z)
  let end = -1,
    best = Infinity,
    reached = false
  for (let i = 0; i < count; i++) {
    const k = queue[i],
      p = pos(k),
      d = length(p, b)
    if (d < best) {
      end = k
      best = d
    }
    if (exact && d < 1.6 && pass(p, b, space)) {
      end = k
      reached = true
      break
    }
    for (let dir = 0; dir < 4; dir++) {
      if (!(edges[k] & (1 << dir))) continue
      const v = k + dirs[dir]
      if (parent[v] !== -1) continue
      parent[v] = k
      queue[count++] = v
    }
  }
  if (end < 0 || (space && exact && !reached)) return null
  const path = reached ? [b] : []
  for (let k = end; ; k = parent[k]) {
    path.push(pos(k))
    if (parent[k] === k) break
  }
  const out = []
  while (path.length) {
    let pick = 0
    while (pick < path.length - 1 && !pass(a, path[pick], space)) pick++
    out.push((a = path[pick]))
    path.length = pick
  }
  return out
}
