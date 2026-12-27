// Shared survey for navigation, Rapier and the scene. North is negative Z.
// Portal indices match rules.js. Ground datum 0 includes the flush timber decks.
export const pads = [
  { x: 0, z: -4.68, tone: '#ffae16', ink: '#f17912' },
  { x: 51, z: -10, tone: '#38de88', ink: '#05a96d' },
  { x: -46, z: 19, tone: '#ffcc22', ink: '#ed8211' },
  { x: 32, z: -42, tone: '#29dfeb', ink: '#0a9ac2' },
  { x: 31, z: -2, tone: '#ff6d57', ink: '#f23530' },
  { x: 55, z: 22, tone: '#b6ed32', ink: '#4ead42' },
  { x: 41, z: 4, tone: '#8f7aff', ink: '#6751f0' },
  { x: 16, z: -71, tone: '#38d7ff', ink: '#1588de' },
  { x: -30, z: -30, tone: '#ff80ba', ink: '#ee4393' },
]
export const bounds = { x: 72, minZ: -125, maxZ: 47 }
export const island = { x: -35, z: -103, r: 22 }
export const wharf = { x: 16, start: -52, end: -76 }
export const bridge = { x: island.x, start: -52, end: -88 }
export const sites = [],
  obstacles = [],
  places = []
function add(model, x, z, yaw = 0, scale = 1, y = 0) {
  sites.push({ model, x, z, yaw, scale, y })
}
function wall(x, z, halfWidth, halfDepth, height = 5, round = false) {
  obstacles.push({ x, z, w: halfWidth + 0.59, d: halfDepth + 0.54, halfWidth, halfDepth, height, round })
}
function solid(model, x, z, w, d, h, round = false, yaw = 0, scale = 1) {
  add(model, x, z, yaw, scale)
  wall(x, z, w, d, h, round)
}
function stop(id, name, label, icon, x, z, offset, h = 3.6) {
  places.push({ id, name, label, icon, x, z, offset, h })
}
// West, the baker's arcades and the canal market. East, the music shell and fair.
stop('well', 'Giếng ước', 'Thả đồng xu', 'heart', -42, -30, 3, 5)
stop('ride', 'Đu quay hoa', 'Lên đu quay', 'ferris-wheel', 50, 12, 6.5, 8)
stop('bench', 'Ghế anh đào', 'Ngồi nghỉ', 'armchair', -10.8, -6.84, 1.74, 2.28)
stop('pond', 'Hồ cá koi', 'Cho cá ăn', 'fish', 28, 18, 5.42, 4.75)
stop('bell', 'Tháp đồng hồ', 'Rung chuông', 'bell', -9.5, -23.8, 4.95, 5)
stop('drum', 'Trống lễ hội', 'Gõ trống', 'drum', 19, -10, 2.82, 4.25)
stop('bench', 'Ghế sân khấu', 'Ngồi nghỉ', 'armchair', 10.8, -6.84, 1.74, 2.28)
for (const p of places) {
  const [w, d, h, round] = {
    well: [1.89, 1.87, 5, true],
    ride: [5.36, 5.36, 6, true],
    pond: [5.87, 4.68, 1, true],
    drum: [1.68, 1.25, 3.25],
    bench: [2.06, 0.73, 2.12],
    bell: [2.75, 3.25, 16],
  }[p.id]
  wall(p.x, p.z, w, d, h, round)
}
add('Clock', -9.5, -23.8, 0, 0.785)
solid('Stage', 11, -15.5, 6.44, 3.47, 6)
solid('Fountain', 0, -12.1, 4, 4, 1.04, true)
solid('Stadium', 53, -24, 12.43, 8.3, 8, true)
solid('Light', -41, -111, 3, 3, 16, true)
solid('Hotel', -55, -32, 8.5, 5, 13)
solid('Picnic', -42, -98, 2.18, 1.71, 1.65)
solid('Picnic', -24, -100, 2.18, 1.71, 1.65)
export const wheel = { x: 27.65, z: -23, r: 10, hub: 13.5, drop: 1.71 }
add('Trestle', wheel.x, wheel.z)
wall(wheel.x, wheel.z - 3.44, 6.62, 2.62, 5)
wall(wheel.x, wheel.z, 6.61, 1.3, 2.17)
stop('wheel', 'Vòng quay Vịnh Bông', 'Ngắm toàn cảnh', 'ferris-wheel', wheel.x, wheel.z, 5, 7)
stop('show', 'Sân khấu Vỏ Sò', 'Biểu diễn', 'star', 11, -15.5, 4.86, 6)
stop('spray', 'Đài Cá Voi', 'Bật vòi phun', 'droplets', 0, -12.1, 5.38, 5.35)
stop('picnic', 'Đảo Dã Ngoại', 'Mở giỏ bánh', 'apple', -42, -98, 3.11)
stop('look', 'Hải đăng Sao Mai', 'Ngắm vịnh', 'binoculars', -41, -111, 4.61, 6)
stop('resort', 'Khu nghỉ Vịnh Bông', 'Đi dạo bãi biển', 'palmtree', -55, -32, 6.69, 7)
stop('sail', 'Bến Thuyền', 'Đi thuyền buồm', 'sailboat', 16, -65, 1.22, 3.2)
export const shops = [
  ['Cafe', -19.1, 'Cà phê Mây', 'Uống cà phê', 'coffee'],
  ['Bakery', -28.55, 'Lò bánh Bơ', 'Nếm bánh mì', 'croissant'],
  ['Bistro', -38, 'Bếp Vịnh', 'Thử cá nướng', 'fish'],
  ['Boutique', -47.45, 'Tiệm thời trang', 'Thử trang phục', 'shirt'],
  ['Gelato', -56.9, 'Kem Bông', 'Thưởng thức kem', 'ice-cream-cone'],
]
for (const [model, x, name, label, icon] of shops) {
  solid(model, x, -13.1, 4.3, 3.5, 9)
  stop(model, name, label, icon, x, -13.1, 5.04, 6.38)
}
for (const [x, z, yaw] of [
  [-19, -31, 0],
  [-48, 14, 0],
  [-59, 14, 0],
  [-60, 29, 0],
  [-21, 24, 0],
  [21, 34, 0],
  [32, 34, 0],
  [-12, 24, 0],
  [4, 25, 0],
  [12.5, -30, 0],
  [61, -3, -1.57],
]) {
  const style = x % 3 === 0 ? 'VillaSea' : x % 2 === 0 ? 'VillaRose' : 'Villa'
  solid(style, x, z, yaw ? 3.5 : 4.3, yaw ? 4.3 : 3.5, 9, false, yaw)
}
for (const [x, z] of [
  [-22.4, -3],
  [-34, -3],
  [-54, -3],
  [-59, -23],
  [-50, -23],
  [12, 14],
  [-54, 23],
]) {
  solid('Terrace', x, z, 2.01, 1, 3.85)
}
for (const [x, z] of [
  [-59, -45],
  [-50, -48],
  [-14, -49],
  [-4, -45],
  [7, -48],
  [42, -47],
  [52, -45],
  [-31, -115],
  [63, 13],
]) {
  solid('Parasol', x, z, 1.99, 1.72, 3.6)
}
// Public furniture and gardens. A planting bed is a single collider shared
// by its fruit tree, flowers and masonry. Grass and shells are walkable.
function planters(x, z, model, s = 1, tub = true) {
  if (tub) add('Tub', x, z)
  add(model, x, z, x * 0.69, s, tub ? 0.42 : 0)
  wall(x, z, tub ? 1.31 : 0.64 * s, tub ? 1.31 : 0.64 * s, 4, true)
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39
    add(i % 3 ? 'Daisy' : 'Grass', x + Math.cos(a) * 0.86, z + Math.sin(a) * 0.86, a, 0.84, tub ? 0.48 : 0)
  }
}
for (const s of [-1, 1]) {
  planters(s * 9.8, 10.5, 'Blossom')
  planters(s * 17, 10.5, 'Palm', 0.95)
  planters(s * 7, -8, 'Blossom', 0.85)
  planters(s * 6.45, -1.16, 'Palm', 0.83)
  planters(s * 5.89, -32, 'Palm', 1.12)
}
for (const [x, z, k] of [
  [-27, 11, 0],
  [-35, 11, 1],
  [-62, -5, 1],
  [-14, -4, 2],
  [-26, -22, 1],
  [-46, -5, 0],
  [-61, 6, 1],
  [22, -2, 0],
  [39, -2, 2],
  [39, -12, 1],
  [62, -11, 1],
  [24, 9, 1],
  [37, 9, 0],
  [42, 17, 1],
  [-24, 17, 1],
  [17, 25, 2],
  [5, 15, 0],
  [-5, 15, 1],
  [-36, 24, 1],
  [-37, 33, 0],
  [45, 26, 2],
  [-23, -36, 0],
  [-44, -37, 1],
]) {
  planters(x, z, ['Blossom', 'Shade', 'Palm'][k])
}
for (const [x, z] of [
  [-12.5, 0],
  [12.5, 0],
  [-24, -6],
  [-33, -6],
  [-42, -6],
  [-52, -6],
  [-62, -6],
  [29, 4],
  [41, -6],
  [59, -6],
  [18, 10],
  [-21, 10],
  [-4, -18],
  [4, -18],
  [-4, -27],
  [4, -27],
  [-39, -47],
  [-31, -47],
  [20, -47],
  [12, -47],
  [34, 26],
  [-30, 22],
]) {
  solid('Lamp', x, z, 0.36, 0.36, 5, true)
}
for (const z of [-55, -61, -67, -73, -79, -85]) add('Span', -35, z)
add('Rigging', -35, -70)
for (const z of [-55, -61, -67, -73]) add('Wharf', 16, z)
for (const sign of [-1, 1]) {
  add('Bollard', 16 + 3.34 * sign, -51.76)
  add('Bollard', -35 + 3.34 * sign, -51.76)
}
for (const dir of [-1, 1]) {
  for (const x of [23, 29, 35, 47, 53]) add('Curb', dir * x, -0.15)
  for (const x of [19, 25, 31, 37, 43, 49, 55]) add('Curb', dir * x, 9.82)
}
for (const [x, z, k] of [
  [-47, 32, 1],
  [-27, 34, 0.85],
  [-54, 4, 0.73],
  [9, 34, 1.09],
  [49, 34, 0.95],
  [63, 7, 0.57],
  [26, -33, 0.72],
  [-8, -33, 0.73],
  [-47, -107, 0.66],
]) {
  solid('TerraceGarden', x, z, 4.69 * k, 3.71 * k, 2.26 * k, true, 0, k)
  add('Shade', x - 0.86 * k, z - 0.66 * k, 1.37 * x, 0.96 * k, 1.94 * k)
  add('Cypress', x + 1.41 * k, z + 0.37 * k, 0.92 * z, 1.12 * k, 1.91 * k)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    add(
      i % 3 ? 'Daisy' : 'Hedge',
      x + 3.25 * k * Math.cos(a),
      z + 2.5 * k * Math.sin(a),
      i * 3.43,
      k * 0.91,
      1.45 * k
    )
  }
}
for (const { x, start, end } of [wharf, bridge]) {
  for (const s of [-1, 1]) wall(x + s * 3.34, (start + end) / 2, 0.24, (start - end) / 2, 1.5)
}
for (const s of [-1, 1]) for (const z of [-60, -80]) wall(-35 + s * 3.38, z, 0.65, 0.65, 8)
for (const x of [-61, -13, 37, 53]) {
  for (let j = 0; j < 3; j++) add('Rail', x + j * 4, -38.6)
  wall(x + 4, -38.6, 6, 0.16, 1.45)
}
export function coast(x, z) {
  // Rounded headlands with a scalloped beach, plus the detached island.
  const u = Math.abs(x) - 52,
    v = Math.abs(z + 6) - 32
  const main = Math.min(0, Math.max(u, v)) + Math.hypot(Math.max(0, u), Math.max(0, v)) - 19.4
  const ripple =
    1.45 * Math.sin(x * 0.19 + z * 0.068) +
    0.76 * Math.sin(z * 0.23 - x * 0.12) +
    0.44 * Math.cos(0.37 * x + 0.36 * z)
  return Math.min(main, Math.hypot(x - island.x, z - island.z) - island.r) + ripple
}
for (const [x, z, model, s] of [
  [-51, -103, 'Palm', 1],
  [-48, -111, 'Palm', 0.88],
  [-28, -107, 'Blossom', 1.18],
  [-19, -104, 'Palm', 0.97],
  [-40, -90, 'Palm', 1],
  [-31, -92, 'Palm', 0.84],
  [-45, -95, 'Shade', 0.94],
  [-26, -96, 'Shade', 0.8],
  [-36, -118, 'Cypress', 1.3],
  [-60, -42, 'Palm', 1.06],
  [-43, -48, 'Palm', 1.18],
  [-25, -46, 'Palm', 1],
  [-15, -45, 'Palm', 1.17],
  [1, -49, 'Palm', 0.92],
  [24, -47, 'Palm', 1],
  [39, -43, 'Palm', 1.11],
  [56, -41, 'Palm', 1.02],
  [63, 22, 'Palm', 0.83],
  [-58, 36, 'Palm', 1.21],
  [-18, 34, 'Palm', 0.88],
  [44, 36, 'Palm', 1.01],
  [35, 20, 'Shade', 0.96],
  [21, 19, 'Blossom', 1.08],
  [36, 14, 'Cypress', 1.14],
  [22, 16, 'Cypress', 0.82],
  [59, 12, 'Shade', 1.17],
  [60, 19, 'Shade', 1.08],
  [57, 31, 'Palm', 1],
  [62, 6, 'Cypress', 1],
])
  planters(x, z, model, s, false)
function gardenSpace(x, z) {
  // Keep the koi pool, cafe tables, doors and paths free of vegetation.
  return obstacles.every((o) => Math.abs(x - o.x) > o.w || Math.abs(z - o.z) > o.d)
}
let seed = 1927182
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
for (const [x, z, n] of [
  [-51, -99, 6],
  [-27, -110, 6],
  [24, 13, 5],
  [35, 17, 6],
  [-55, 35, 9],
  [-38, 29, 8],
  [53, 32, 8],
  [19, 30, 7],
  [63, 2, 7],
  [-59, -39, 6],
  [-15, -38, 5],
  [43, -36, 6],
  [26, -31, 5],
  [-25, 26, 5],
  [-50, 29, 4],
  [-19, 17, 5],
]) {
  for (let j = 0; j < n; j++) {
    const a = random() * 6.28,
      d = 1 + random() * 3.76
    const tx = x + d * Math.cos(a),
      tz = z + d * Math.sin(a),
      scale = 0.61 + random() * 0.44
    if (
      !gardenSpace(tx, tz) ||
      Math.abs(tz + 38) < 2.85 ||
      Math.abs(tz - 31) < 2.25 ||
      Math.abs(tx + 35) < 2.8 ||
      Math.abs(tx - 16) < 3
    )
      continue
    if (
      j % 4 === 0 &&
      obstacles.every((o) => Math.abs(tx - o.x) > o.w + 1.6 || Math.abs(tz - o.z) > o.d + 1.6)
    )
      solid('Cypress', tx, tz, 0.31, 0.31, 4, true, a, scale)
    else add('Hedge', tx, tz, a, scale)
  }
  for (let j = 0; j < n * 4; j++) {
    const a = random() * 6.28,
      d = 1 + random() * 5
    const tx = x + d * Math.cos(a),
      tz = z + d * Math.sin(a),
      scale = 0.48 + random() * 0.81
    if (
      !gardenSpace(tx, tz) ||
      Math.abs(tz + 38) < 3.8 ||
      Math.abs(tz - 31) < 3 ||
      Math.abs(tx + 35) < 3 ||
      Math.abs(tx - 16) < 3
    )
      continue
    add(j % 3 ? 'Grass' : 'Daisy', tx, tz, a, scale)
  }
}
for (let i = 0; i < 5800; i++) {
  const x = random() * 150 - 75,
    z = random() * 176 - 126,
    dist = coast(x, z)
  if (Math.abs(x + 35) < 4.8 || Math.abs(x - 16) < 4.8) continue
  if (dist > 1.2 && dist < 4.4 && (z > -43 || x < -44 || x > 38 || z < -89))
    add('Reef', x, z, random() * 6, 0.31 + random() * 1.24, -0.94)
  if (dist < -0.38 && dist > -8.75)
    add(
      i % 5 === 0 ? 'Shell' : i % 3 || dist > -4.3 ? 'Pebbles' : 'Grass',
      x,
      z,
      random() * 6,
      0.38 + random() * 0.78
    )
}

// Uniform broad phase for narrow passages. The safety margin keeps the
// centre of an upright animal on land; the surf runs up the last metre.
export const clearance = 0.44
const buckets = new Map()
const cell = (x, z) => Math.floor(x / 6) + 64 * Math.floor(z / 6)
for (const o of obstacles) {
  for (let i = Math.floor((o.x - o.w - clearance) / 6); i <= Math.floor((o.x + o.w + clearance) / 6); i++)
    for (let j = Math.floor((o.z - o.d - clearance) / 6); j <= Math.floor((o.z + o.d + clearance) / 6); j++) {
      const key = i + 64 * j
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(o)
    }
}
export function onLand(x, z) {
  if (Math.abs(x) > bounds.x || z < bounds.minZ || z > bounds.maxZ) return false
  if (
    z < -50 &&
    ((Math.abs(x - bridge.x) < 3.1 && z >= bridge.end) ||
      (Math.abs(x - wharf.x) < 3.1 && z >= wharf.end + 0.68))
  )
    return true
  return coast(x, z) <= -1.18
}
export function blocked(x, z, margin = 0) {
  if (!onLand(x, z)) return true
  const bucket = buckets.get(cell(x, z))
  if (!bucket) return false
  for (const o of bucket) {
    const dx = Math.abs(x - o.x),
      dz = Math.abs(z - o.z)
    const w = o.w + margin,
      d = o.d + margin
    if (dx < w && dz < d && (!o.round || (dx / w) ** 2 + (dz / d) ** 2 < 1)) return true
  }
  return false
}
export function district(x, z) {
  if (z < -83) return 'Đảo Dã Ngoại'
  if (z < -53 && Math.abs(x + 35) < 5) return 'Cầu Vồng'
  if (z < -39 || z > 37 || Math.abs(x) > 63) return 'Bờ biển Sao Mai'
  if (x < -15) return 'Phố Cánh Buồm'
  if (x > 18) return 'Công viên San Hô'
  return 'Quảng trường Cá Voi'
}
