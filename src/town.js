// Survey in metres. The marina opens north, the other halls south. Each pad is the
// waiting point in the street, 1.85 metres from the sliding door.
const halls = ['Harbour', 'Pitch', 'Mine', 'Breakers', 'Forge', 'Lab', 'Paddock', 'Anglers', 'BakeryHall']
export const pads = [
  [0, -28.5, '#ffae16', '#f17912'],
  [55, -28, '#38de88', '#05a96d'],
  [-44, 21.5, '#ffcc22', '#ed8211'],
  [43, -42, '#29dfeb', '#0a9ac2'],
  [-23, 21.5, '#ff6d57', '#f23530'],
  [59, 21.5, '#b6ed32', '#4ead42'],
  [43, 21.5, '#8f7aff', '#6751f0'],
  [5, -51.6, '#38d7ff', '#1588de', -1],
  [-57.4, 21.5, '#ff80ba', '#ee4393'],
].map(([x, z, tone, ink, front = 1], i) => ({
  x,
  z,
  tone,
  ink,
  front,
  yaw: front === 1 ? 0 : Math.PI,
  model: halls[i],
  doorZ: z - 1.85 * front,
}))
export const bounds = { x: 72, minZ: -125, maxZ: 47 }
export const island = { x: -35, z: -103, r: 22 }
export const wharf = { x: 16, start: -52, end: -76, half: 3.34 }
export const bridge = { x: island.x, start: -52, end: -88, half: 3.34 }
export const river = { z: -13, half: 6.6 }
export const crossings = [-43, 0, 43].map((x) => ({
  x,
  z: river.z,
  start: -4.5,
  end: -21.5,
  half: x ? 3.34 : 4.7,
}))
export const decks = [...crossings, bridge, wharf]
export const sites = [],
  obstacles = [],
  places = []
function add(model, x, z, yaw = 0, scale = 1, y = 0) {
  const p = { model, x, z, yaw, scale, y }
  sites.push(p)
  return p
}
function wall(x, z, halfWidth, halfDepth, height = 5, round = false) {
  obstacles.push({ x, z, w: halfWidth + 0.59, d: halfDepth + 0.54, halfWidth, halfDepth, height, round })
}
function solid(model, x, z, w, d, h, round = false, yaw = 0, scale = 1) {
  wall(x, z, w, d, h, round)
  return add(model, x, z, yaw, scale)
}
function stop(id, name, label, icon, x, z, offset, h = 3.6) {
  const p = { id, name, label, icon, x, z, offset, h }
  places.push(p)
  return p
}
for (const [i, p] of pads.entries()) {
  const site = add(p.model, p.x, p.doorZ, p.yaw)
  site.hall = i
  wall(p.x, p.doorZ - 4 * p.front, 5.5, 4, 6.5)
}
export const stage = { x: 34, z: -32.85 }
export const fountain = { x: -21, z: 34.4 }
export const wheel = { x: 19.6, z: -35, r: 10, hub: 13.5, drop: 1.71 }
export const clock = { x: -9.72, z: -35.6 }
export const ride = { x: 23, z: 17.9 }
export const pond = { x: 27, z: 35 }
stop('well', 'Giếng ước', 'Thả đồng xu', 'heart', -24, -45, 3, 5)
stop('ride', 'Đu quay hoa', 'Lên đu quay', 'ferris-wheel', ride.x, ride.z, 6.54, 8)
stop('bench', 'Ghế ven sông', 'Ngồi nghỉ', 'armchair', -14, -3.74, 1.74, 2.28)
stop('pond', 'Hồ cá koi', 'Cho cá ăn', 'fish', pond.x, pond.z, 5.62, 4.75)
stop('bell', 'Tháp đồng hồ', 'Rung chuông', 'bell', clock.x, clock.z, 4.95, 5)
stop('drum', 'Trống lễ hội', 'Gõ trống', 'drum', 20, -2.24, 2.82, 4.25)
stop('bench', 'Ghế ngắm cầu', 'Ngồi nghỉ', 'armchair', 10.8, -3.74, 1.74, 2.28)
for (const p of places) {
  const [w, d, h, round] = {
    well: [1.89, 1.87, 5, true],
    ride: [5.45, 5.45, 6, true],
    pond: [5.87, 4.68, 1, true],
    drum: [1.68, 1.25, 3.25],
    bench: [2.06, 0.73, 2.12],
    bell: [2.75, 3.25, 16],
  }[p.id]
  wall(p.x, p.z, w, d, h, round)
}
add('Clock', clock.x, clock.z, 0, 0.785)
solid('Stage', stage.x, stage.z, 6.44, 3.47, 6)
solid('Fountain', fountain.x, fountain.z, 4, 4, 1.04, true)
solid('Light', -41, -111, 3, 3, 16, true)
solid('Hotel', -55, -46, 8.5, 5, 13)
solid('Picnic', -42, -98, 2.18, 1.71, 1.65)
solid('Picnic', -24, -100, 2.18, 1.71, 1.65)
add('Trestle', wheel.x, wheel.z)
wall(wheel.x, wheel.z - 3.44, 6.62, 2.62, 5)
wall(wheel.x, wheel.z, 6.61, 1.3, 2.17)
stop('wheel', 'Vòng quay Vịnh Bông', 'Ngắm toàn cảnh', 'ferris-wheel', wheel.x, wheel.z, 5, 7)
stop('show', 'Sân khấu Vỏ Sò', 'Biểu diễn', 'star', stage.x, stage.z, 4.86, 6)
stop('spray', 'Đài Cá Voi', 'Bật vòi phun', 'droplets', fountain.x, fountain.z, 5.38, 5.35)
stop('picnic', 'Đảo Dã Ngoại', 'Mở giỏ bánh', 'apple', -42, -98, 3.11)
stop('look', 'Hải đăng Sao Mai', 'Ngắm vịnh', 'binoculars', -41, -111, 4.61, 6)
stop('resort', 'Khu nghỉ Vịnh Bông', 'Đi dạo bãi biển', 'palmtree', -55, -46, 6.69, 7)
stop('sail', 'Bến Thuyền', 'Đi thuyền buồm', 'sailboat', 16, -65, 1.22, 3.2)
export const shops = [
  ['Cafe', -17.85, 'Cà phê Mây', 'Uống cà phê', 'coffee'],
  ['Bakery', -28.55, 'Lò bánh Bơ', 'Nếm bánh mì', 'croissant'],
  ['Bistro', -42, 'Bếp Vịnh', 'Thử cá nướng', 'fish'],
  ['Boutique', -52.7, 'Tiệm thời trang', 'Thử trang phục', 'shirt'],
  ['Gelato', -63.4, 'Kem Bông', 'Thưởng thức kem', 'ice-cream-cone'],
]
for (const [model, x, name, label, icon] of shops) {
  solid(model, x, -33, 4.3, 3.5, 9)
  stop(model, name, label, icon, x, -33, 5.04, 6.38)
}
for (const d of decks) {
  const mid = (d.start + d.end) / 2
  if (d === wharf) for (const z of [-55, -61, -67, -73]) add('Wharf', d.x, z)
  else add(d === bridge ? 'Crossing' : d.x ? 'Canal' : 'Aurora', d.x, mid)
  for (const s of [-1, 1]) wall(d.x + s * d.half, mid, 0.33, (d.start - d.end) / 2, 1.5)
}
export const lamps = [
  [-6.08, -3.58],
  [6.08, -3.58],
  [-6.08, -22],
  [6.08, -22],
  [-39, -3],
  [-47, -3],
  [39, -3],
  [47, -3],
  [-39, -22],
  [-47, -22],
  [39, -22],
  [47, -22],
  [-23.2, -28.8],
  [-31.7, -28.8],
  [-47.35, -28.8],
  [-58.05, -28.8],
  [-39, -51],
  [-31, -51],
  [20, -51],
  [12, -51],
  [-38, 13],
  [-30, 13],
  [-17, 11],
  [10, 13],
  [37, 13],
  [55, 12],
  [-38, 23.1],
  [-17, 23.1],
  [12, 23.1],
  [37, 23.1],
  [55, 23.1],
  [-39, -92],
  [-31, -92],
  [-50, -104],
  [-21, -104],
]
for (const [x, z] of lamps) solid('Lamp', x, z, 0.31, 0.31, 5, true)
export const firs = [
  [-8.94, -2.83, 1.04],
  [9.97, -29.39, 1.09],
  [-12.8, 18, 0.82],
  [12.8, 18, 0.73],
  [-27, -105, 0.77],
  [-29, -45, 0.74],
  [58, -1, 0.83],
]
for (const [x, z, k] of firs) solid('Solstice', x, z, 2.56 * k, 2.56 * k, 5, true, 0, k)
for (const [x, z, k] of [
  [-26.17, 11.28, 0.79],
  [32, -2, 0.84],
  [-34, -2, 0.87],
  [-56, -2, 0.8],
  [-13, -46, 0.75],
  [23, -48, 0.89],
  [-51, -103, 0.9],
  [-31, -94, 0.78],
  [-40, 33, 0.79],
  [55, 34, 0.96],
  [9, 34, 0.78],
]) {
  add('Tub', x, z)
  add('Shade', x, z, x * 0.73, k, 0.47)
  wall(x, z, 1.34, 1.34, 5, true)
}
for (const [x, z] of [
  [-46, -111],
  [-38, -116],
  [-23, -110],
  [-62, 32],
  [-47, 36],
  [-40, 35],
  [-29, 32],
  [-13, 35],
  [5, 32],
  [39, 34],
  [57, 30],
  [-63, -42],
  [52, -46],
  [57, -45],
  [-7, -46],
]) {
  solid('Cypress', x, z, 0.62, 0.62, 4, true, 0, 0.91)
}
for (const [x, z] of [
  [-50, 33.2],
  [49, 31],
  [-35, 31],
])
  solid('Picnic', x, z, 2.18, 1.71, 1.65)
export function riverDistance(x, z) {
  return river.half - Math.abs(z - river.z) + 0.29 * Math.sin(0.158 * x) + 0.13 * Math.sin(0.36 * x)
}
export function coast(x, z) {
  const u = Math.abs(x) - 52,
    v = Math.abs(z + 6) - 32
  const main = Math.min(0, Math.max(u, v)) + Math.hypot(Math.max(0, u), Math.max(0, v)) - 19.4
  const ripple =
    1.45 * Math.sin(x * 0.19 + z * 0.068) +
    0.76 * Math.sin(z * 0.23 - x * 0.12) +
    0.44 * Math.cos(0.37 * x + 0.36 * z)
  return Math.max(
    riverDistance(x, z),
    Math.min(main, Math.hypot(x - island.x, z - island.z) - island.r) + ripple
  )
}
let seed = 775
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
for (let i = 0; i < 1370; i++) {
  const x = random() * 150 - 75,
    z = random() * 176 - 126,
    d = coast(x, z)
  if (Math.abs(z + 13) < 12 || Math.abs(x + 35) < 5 || Math.abs(x - 16) < 5) continue
  if (d > 1.2 && d < 4.2) add('Reef', x, z, random() * 6, 0.33 + random() * 0.94, -0.94)
  else if (d < -0.5 && d > -4.21) add(i % 3 ? 'Pebbles' : 'Shell', x, z, random() * 6, 0.53 + random() * 0.51)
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
  for (const d of decks)
    if (z <= d.start && z >= d.end + (d === wharf ? 0.68 : 0) && Math.abs(x - d.x) < d.half - 0.25)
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
  if (z < -53 && Math.abs(x + 35) < 5) return 'Cầu Sao Bắc'
  if (Math.abs(z + 13) < 8.51) return 'Sông Ngân'
  if (z < -51 || z > 38 || Math.abs(x) > 63) return 'Bờ biển Sao Mai'
  if (z < -20) return x < -14 ? 'Phố Cánh Buồm' : 'Bến Bắc'
  if (z > 11 && x > 12) return 'Công viên San Hô'
  if (z > 11) return 'Phố Hội'
  return 'Quảng trường Cá Voi'
}
