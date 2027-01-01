// Survey of Vịnh Bông, in metres. The lighthouse is due north (-Z).
export const seaLevel = -1.56
export const island = { x: 0, z: -105, r: 20 }
export const hub = { x: 0, z: -10, r: 17 }
export const basin = { width: 45, depth: 29, causeway: 6.5, outer: 13, inner: 8 }
export const river = { z: hub.z, half: basin.depth }
export const rim = { x: 79, top: -64, bottom: 53, r: 18 }
export const promenade = -60
export const beaches = [
  {
    left: -27,
    right: -5,
    gates: [
      [-24, -19],
      [-13, -8],
    ],
  },
  { left: 5, right: 40, gates: [[16, 32]] },
]
export const beachWalk = { x: -21.5, z: -65 }
const { sin, cos, min, max, hypot, abs } = Math
function smooth(v) {
  const t = min(1, max(0, v))
  return t * t * (3 - 2 * t)
}
// The stone apron and rail share this profile. The two eased shoulders
// meet the original quay tangentially, with a broad crown behind the hotel.
export const hotel = { x: -44, z: -69 }
export function headland(x) {
  const u = Math.abs(x - hotel.x)
  return rim.top - 16 * smooth((17 - u) / 10) - 2 * smooth((17 - u) / 13)
}
export const boulevard = { side: 55, north: -47.8, south: 29, r: 18, width: 9 }
export function cove(x) {
  if (x > beaches[0].left && x < beaches[0].right) return beaches[0]
  if (x > beaches[1].left && x < beaches[1].right) return beaches[1]
}
export function tideline(x) {
  const bay = cove(x)
  if (!bay) return headland(x)
  const span = bay.right - bay.left
  const u = (x - bay.left) / span
  const envelope = smooth(min(u, 1 - u) * 4.5)
  const bar = bay === beaches[0] ? 6.3 + 1.53 * sin(7 * u) : 7.7 - 2.08 * cos(9.6 * u)
  return rim.top - envelope * (bar + 0.53 * sin(x * 0.6) + 0.23 * cos(x * 1.32))
}
export function sandWeight(x, z) {
  const bay = cove(x)
  if (!bay || z > promenade + 1 || z < -78) return 0
  return smooth(min(x - bay.left, bay.right - x) / 2.6) * smooth((z + 78) / 3)
}
// Two scalloped edges frame the shop windows and the observation wheel.
export function rimX(z) {
  const u = min(1, abs(z - hub.z) / 34)
  return rim.x - 3.3 * (0.5 + 0.5 * cos(Math.PI * u))
}
function rounded(u, v, r) {
  return u > -r && v > -r ? hypot(u + r, v + r) - r : max(u, v)
}
// Water has positive distance everywhere, including under the arches.
// The same radii drive the stone coping, fishing, vehicles and the chart.
export function coast(x, z) {
  const a = abs(x)

  const outer = rounded(a - rimX(z), max(z - rim.bottom, rim.top - z), rim.r)
  if (z < -55) {
    const beach = outer + (tideline(x) - rim.top) * smooth((-55 - z) / 5)
    return min(beach, hypot(a, z - island.z) - island.r)
  }
  const b = abs(z - hub.z)
  const u = a - basin.width,
    v = b - basin.depth
  const inner = min(
    -rounded(u, v, basin.outer),
    -rounded(basin.causeway - a, v, basin.inner),
    hypot(a, b) - hub.r
  )
  return max(outer, inner)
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
