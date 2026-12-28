// Distances in metres. Positive depth means water. The shore, swim animation,
// water shader and the line test all sample this continuous field.
const { abs, sin, cos, max, min, hypot } = Math
export const shore = (x) => 1.9 * cos(0.19 * x) - 0.01 * x * x + 0.48 * sin(0.54 * x)
export const islands = [
  [-12.6, -20.6, 5.8, 4.76, 'Đảo Phong'],
  [13.6, -17.3, 5.24, 4.1, 'Đảo Hoa'],
  [3.4, -29.9, 4.88, 3.95, 'Đảo Đèn'],
]
function inlet(a, b) {
  return min(a, b) - max(0, 6 - abs(a - b)) ** 2 / 24
}
export function depth(x, z) {
  let d = inlet(
    min(shore(x) - z, z + 40.4 + 1.19 * cos(0.34 * x) + 0.69 * sin(0.74 * x)),
    31.6 - abs(x + 1.24 * sin(0.44 * z)) - 0.012 * (z + 20) ** 2 + 0.62 * cos(0.88 * z)
  )
  for (const [u, v, w, h] of islands) {
    const a = (x - u) / w,
      b = (z - v) / h
    if (abs(a) > 4 || abs(b) > 4) continue
    const theta = Math.atan2(b, a)
    d = min(
      d,
      (hypot(a, b) - 1 - 0.087 * sin(3 * theta + u) - 0.047 * cos(5 * theta + v) - 0.035 * sin(8 * theta)) * h
    )
  }
  return d
}
// Pontoon centres and rotation around Y. Local -Z points out onto the lake.
export const docks = [
  [-28, -25, -Math.PI / 2],
  [28, -22, Math.PI / 2],
  [16, -38, Math.PI],
]
export function pier(x, z, gap = 0) {
  if (z >= -7.5 - gap && z <= 2.8 + gap && abs(x) <= (z < -4.7 + gap ? 2.65 : 1.44) + gap) return true
  return docks.some(
    ([u, v, theta]) =>
      abs((x - u) * cos(theta) - (z - v) * sin(theta)) <= 1.36 + gap &&
      abs((z - v) * cos(theta) + (x - u) * sin(theta)) <= 4.5 + gap
  )
}
export const wet = (x, z, gap = 0) => depth(x, z) > gap && !pier(x, z, gap)
export const reef = Array.from({ length: 16 }, (_, j) => [
  -19.5 + cos(j * 2.4) * 3.86,
  -10.45 + sin(j * 2.4) * 1.65,
  0.89 + 1.25 * (0.5 + 0.5 * cos(j * 7.86)),
])
// Small rowing boats are moored alongside the landings, clear of their tips.
export const boats = [
  [-27.4, -27.65, Math.PI / 2, 0.67],
  [18.78, -37.72, 0, 0.73],
]
const hulls = boats.map(([x, z, a, s]) => [x, z, Math.cos(a), Math.sin(a), s])
const blocked = (x, z, gap = 0) =>
  (z < -23 &&
    hulls.some(
      ([u, v, c, s, k]) =>
        (((x - u) * c - (z - v) * s) / (1.42 * k + 0.26 + gap)) ** 2 +
          (((z - v) * c + (x - u) * s) / (2.8 * k + 0.24 + gap)) ** 2 <
        1
    )) ||
  (x > -15.6 - gap && x < 5.4 + gap && z < -39.2 + gap) ||
  (x < -13 && z < -7 && z > -14 && reef.some(([a, b]) => abs(x - a) < 1.56 + gap && abs(z - b) < 1.29 + gap))
export const openWater = (x, z, gap = 0) => wet(x, z, gap) && !blocked(x, z, gap)
export const tents = [
  [-10, 7, 3.28],
  [10, 6, 3.35],
  [-18, 1, 3.19],
  [17, 2, 2.9],
]
export const groves = [
  [-12.8, -21.1, 1.1],
  [13.8, -17.9, 1.23],
  [3.6, -30.4, 1.72],
  [-32.6, -8.8, 1.18],
  [28.6, -4, 1.13],
  [-22, -43.65, 1.14],
  [31, -36, 1.2],
  [-35, -23.1, 1.16],
  [33.9, -25, 1.2],
  [12.4, -43.6, 1.1],
]
export const picnic = [
  [-34.9, -28, 1.76],
  [34.7, -17, 1.76],
  [21, -44.3, 1.76],
]
export const campsites = [
  ...tents,
  ...groves,
  ...picnic,
  [4.7, 5.8, 1.72],
  [-4.6, 7, 1.4],
  [-8, 12, 1.05],
  [8.8, 12, 1.37],
  ...[-1, 1].flatMap((s) => [
    [s * 2.72, 1.956, 0.5],
    ...[-7.22, -4.97, -2.4, 0.76].map((z) => [s * (z < -4 ? 2.539 : 1.46), z, 0.42]),
  ]),
  ...docks.flatMap(([x, z, a]) =>
    [-1, 1].flatMap((s) =>
      [-4.2, 3.8].map((v) => [x + 1.26 * s * cos(a) + v * sin(a), z - 1.26 * s * sin(a) + v * cos(a), 0.43])
    )
  ),
]
export function passable(x, z) {
  return (
    abs(x) <= 36 &&
    z <= 15 &&
    z >= -45 &&
    !blocked(x, z) &&
    !campsites.some(([a, b, r]) => abs(x - a) < r && (x - a) ** 2 + (z - b) ** 2 < r * r)
  )
}
export const walkable = (x, z) => passable(x, z) && !wet(x, z)
export function bank(p) {
  const { x, z } = p
  if (!passable(x, z)) return false
  if (pier(x, z)) return z <= 2.61
  const d = depth(x, z)
  return d <= 0 && d >= -2.25 && !(abs(x) < 1.45 && z > 2.61)
}
// Choose the shortest clear route, so auto-walk never drives into a tent or
// through an island. A swimmer targets a point on dry ground facing the lake.
export function approach(p) {
  if (abs(p.x) < 0.94 && p.z > 2.61) return { x: 0, z: -5.98, a: Math.PI }
  const swimming = wet(p.x, p.z)
  let best,
    limit = 70
  for (let i = 0; i < 72; i++) {
    const a = p.a + (i * Math.PI) / 36
    for (let r = 0.24; r < limit; r += 0.24) {
      const x = p.x + sin(a) * r,
        z = p.z + cos(a) * r
      if (!passable(x, z)) break
      if (bank({ x, z }) && (pier(x, z) || depth(x, z) < -0.42)) {
        best = { x, z, a: swimming ? a + Math.PI : a }
        limit = r
        break
      }
      if (!swimming && wet(x, z)) break
    }
  }
  return best
}
