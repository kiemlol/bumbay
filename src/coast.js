// Shared survey in metres. Negative z points out to the lighthouse.
export const river = { z: -16, half: 14 }
export const seaLevel = -1.56
export const island = { x: -35, z: -103, r: 22 }
export const south = { left: -73, right: 73, top: river.z + river.half, bottom: 50 }
export const lookout = { left: -81, right: south.left, top: 3, bottom: 30 }
export const north = { left: -71, right: 43, top: -64, bottom: river.z - river.half }
export const promenade = -60
export const beaches = [
  { left: north.left, right: -38, gates: [[-56, -42.25]] },
  {
    left: -32,
    right: 13,
    gates: [
      [-29, -19],
      [-4, 8],
    ],
  },
]
export const beachWalk = { x: -44, z: -65 }
const { sin, cos, min, max, hypot } = Math
function smooth(v) {
  const t = min(1, max(0, v))
  return t * t * (3 - 2 * t)
}
export function cove(x) {
  if (x > beaches[0].left && x < beaches[0].right) return beaches[0]
  if (x > beaches[1].left && x < beaches[1].right) return beaches[1]
}
// Broad spits with a sheltered hollow between them. The sea reaches the
// stone abutments at the original depth, clear of the yacht route.
export function tideline(x) {
  const bay = cove(x)
  if (!bay) return north.top
  const span = bay.right - bay.left
  const u = (x - bay.left) / span
  const envelope = smooth(min(u, 1 - u) * 4.5)
  const bar = bay === beaches[0] ? 6.3 + 1.53 * sin(7 * u) : 7.7 - 2.08 * cos(9.6 * u)
  return north.top - envelope * (bar + 0.53 * sin(x * 0.6) + 0.23 * cos(x * 1.32))
}
export function sandWeight(x, z) {
  const bay = cove(x)
  if (!bay || z > promenade + 1 || z < -78) return 0
  return smooth(min(x - bay.left, bay.right - x) / 2.6) * smooth((z + 78) / 3)
}
// Straight retaining walls, including the two inside corners of the
// Ferris wheel apron. No radius or smooth union on the rectangular quays.
function rect(x, z, r, top = r.top) {
  const u = max(r.left - x, x - r.right)
  const v = max(top - z, z - r.bottom)
  if (u > 0 && v > 0) return hypot(u, v)
  return max(u, v)
}
export function coast(x, z) {
  if (z >= river.z) {
    // Overlap the two rectangles so the apron has no inner shoreline.
    const main = rect(x, z, south)
    const extension = max(lookout.left - x, x + 60, lookout.top - z, z - lookout.bottom)
    return min(main, extension)
  }
  const quay = rect(x, z, north, z < -48 ? tideline(x) : north.top)
  if (z > -54) return quay
  const ripple =
    1.45 * sin(x * 0.19 + z * 0.068) + 0.76 * sin(z * 0.23 - x * 0.12) + 0.44 * cos(0.37 * x + 0.36 * z)
  return min(quay, hypot(x - island.x, z - island.z) - island.r + ripple)
}

// Match the dry pavement, a low berm, the intertidal slope and submerged
// sand. The same vertices feed Three, the walking surface and Rapier.
export const beachShelf = -76
export function beachHeight(x, z) {
  const weight = sandWeight(x, z)
  if (!weight || z >= promenade || z < beachShelf) return 0
  const width = promenade - tideline(x)
  const v = (promenade - z) / width
  const ramp = min(1, v)
  const undulations =
    (0.043 * sin(x * 1.06 + z * 0.48) + 0.032 * cos(z * 2.1 - x * 0.37)) * sin(Math.PI * ramp)
  const slope = seaLevel * ramp * (0.55 + 0.45 * ramp) + undulations
  return weight * (slope - max(0, v - 1) * width * 0.63)
}
export function beachGrid(bay) {
  const points = [],
    faces = []
  const stride = bay.right - bay.left + 1
  for (let z = beachShelf; z <= promenade; z++) {
    for (let x = bay.left; x <= bay.right; x++) {
      const a = points.length / 3
      points.push(x, beachHeight(x, z), z)
      if (x < bay.right && z < promenade) faces.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
    }
  }
  return { points: new Float32Array(points), faces: new Uint32Array(faces) }
}
