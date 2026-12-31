import { speaker } from './station.js'
import spans from './spans.json' with { type: 'json' }

import {
  island,
  river,
  seaLevel,
  coast,
  south,
  north,
  lookout,
  beaches,
  beachHeight,
  promenade,
  sandWeight,
  tideline,
} from './coast.js'
export { island, river, seaLevel, coast }

// The games face north across the south square. Shopfronts face west.
const halls = ['Harbour', 'Pitch', 'Mine', 'Breakers', 'Forge', 'Lab', 'Paddock', 'Anglers', 'BakeryHall']
export const pads = [
  [-12, '#ffae16', '#f17912'],
  [25, '#38de88', '#05a96d'],
  [-51, '#ffcc22', '#ed8211'],
  [12, '#29dfeb', '#0a9ac2'],
  [-25, '#ff6d57', '#f23530'],
  [51, '#b6ed32', '#4ead42'],
  [38, '#8f7aff', '#6751f0'],
  [-38, '#38d7ff', '#1588de'],
  [-64, '#ff80ba', '#ee4393'],
].map(([x, tone, ink], i) => ({
  x,
  z: 39.11,
  // Recess the shopfronts 14 cm so the western fishing path stays clear.
  doorZ: 41.1,
  tone,
  ink,
  front: -1,
  yaw: Math.PI,
  model: halls[i],
}))
export const bounds = { x: 83, minZ: -125, maxZ: 51 }
export const wharf = { x: 16, start: -58, end: -82, half: 3.34 }
function span(model, x, z) {
  const spec = spans[model]
  return { model, x, z, ...spec, start: z + spec.length / 2, end: z - spec.length / 2 }
}
export const bridge = span('Crossing', island.x, -73)
export const crossings = [span('Canal', island.x, river.z), span('Aurora', wharf.x, river.z)]
export const bridges = [...crossings, bridge]
export const decks = [...bridges, wharf]
// Same cosine shoulders and level inlay as the source mesh in festival.py.
export function deckHeight(x, z) {
  for (const d of bridges) {
    if (Math.abs(x - d.x) > d.half + 0.42 || z > d.start || z < d.end) continue
    const u = Math.max(0, Math.abs(z - d.z) - 1.75) / (d.length / 2 - 1.75)
    return d.crown * 0.5 * (1 + Math.cos(Math.PI * u))
  }
  return z < promenade ? beachHeight(x, z) : 0
}
export const banks = [
  {
    z: river.z + river.half,
    side: 1,
    left: south.left + 0.28,
    right: south.right - 0.28,
    seats: [-60, -46, -22, -11.25, 6, 30, 45, 57],
  },
  {
    z: river.z - river.half,
    side: -1,
    left: north.left + 0.28,
    right: north.right - 0.28,
    seats: [-58, -46, -22, -9, 6, 30],
  },
]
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
function stop(id, name, label, icon, x, z, offset, h = 3.6, offsetX = 0) {
  const p = { id, name, label, icon, x, z, offset, h, offsetX, at: { x: x + offsetX, z: z + offset } }
  places.push(p)
  return p
}
for (const [i, p] of pads.entries()) {
  const site = add(p.model, p.x, p.doorZ, p.yaw)
  site.hall = i
  // Include the lit plinths, recessed doors and projecting brass handles.
  wall(p.x, p.doorZ - 3.77 * p.front, 5.62, 4.23, 6.5)
}

export const stage = { x: -9, z: -51 }
// The 2 m paver facing the gap between the carousel and the Harbour hall.
export const fountain = { x: -7, z: 25 }
export const wheel = { x: -72, z: 16.5, r: 10, hub: 13.5, drop: 1.71, yaw: Math.PI / 2 }
export const clock = { x: 32, z: -51 }
export const ride = { x: 0, z: 42.4 }
stop('ride', 'Đu quay hoa', 'Lên đu quay', 'ferris-wheel', ride.x, ride.z, -6.75, 8)
stop('bell', 'Tháp đồng hồ', 'Rung chuông', 'bell', clock.x, clock.z, 4.95, 5)
// Travel along each run with the water on local +Z. The Blender bay
// has one end post. Its neighbour supplies the other at every corner.
export const rails = []
function railing(x1, z1, x2, z2) {
  const dx = x2 - x1,
    dz = z2 - z1
  const length = Math.hypot(dx, dz)
  const n = Math.max(1, Math.round(length / 4))
  const yaw = Math.atan2(-dz, dx)
  rails.push({ x1, z1, x2, z2 })
  wall((x1 + x2) / 2, (z1 + z2) / 2, dx ? Math.abs(dx) / 2 : 0.18, dz ? Math.abs(dz) / 2 : 0.18, 1.43)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    add('Quay', x1 + t * dx, z1 + t * dz, yaw).width = length / (4 * n)
  }
}
for (const b of banks) {
  const z = b.z + 0.28 * b.side
  let from = b.left
  for (const d of [...crossings, null]) {
    const to = d ? d.x - d.half : b.right
    if (b.side === 1) railing(to, z, from, z)
    else railing(from, z, to, z)
    if (d) from = d.x + d.half
  }
  for (const [i, x] of b.seats.entries()) {
    const seat = stop(
      'bench',
      b.side === 1 ? 'Ghế ven sông' : 'Ghế ngắm cầu',
      'Ngồi nghỉ',
      'armchair',
      x,
      z + 4.17 * b.side,
      -2.01 * b.side,
      2.28
    )
    seat.yaw = b.side === 1 ? Math.PI : 0
    seat.local = i !== 3
  }
}
// Follow the stepped west pier, including both short returns. The back
// fence sits just outside the wall line of the halls and the shops.
const [lower, upper] = banks
const west = lookout.left + 0.28,
  first = lookout.top + 0.28,
  last = lookout.bottom - 0.28
const back = south.bottom - 0.14
railing(lower.left, lower.z + 0.28, lower.left, first)
railing(lower.left, first, west, first)
railing(west, first, west, last)
railing(west, last, lower.left, last)
railing(lower.left, last, lower.left, back)
railing(lower.left, back, lower.right, back)
railing(lower.right, back, lower.right, lower.z + 0.28)

const strand = promenade + 0.28
railing(upper.left, north.top + 0.28, upper.left, strand)
railing(upper.left, strand, upper.left, upper.z - 0.28)
railing(upper.right, upper.z - 0.28, upper.right, north.top + 0.28)
railing(upper.right, north.top + 0.28, wharf.x + wharf.half, north.top + 0.28)
for (const [i, bay] of beaches.entries()) {
  let start = i ? bridge.x + bridge.half : upper.left
  for (const [a, b] of bay.gates) {
    railing(a, strand, start, strand)
    start = b
  }
  const pier = i ? wharf : bridge
  railing(pier.x - pier.half, strand, start, strand)
}
for (const p of places) {
  const [w, d, h, round] = {
    ride: [5.45, 5.45, 6, true],
    bench: [2.06, 0.73, 2.12],
    bell: [2.75, 3.25, 16],
  }[p.id]
  wall(p.x, p.z, w, d, h, round)
}
add('Clock', clock.x, clock.z, 0, 0.785)
solid('Stage', stage.x, stage.z, 6.44, 3.47, 6)
// Face the open square. The eight evenly spaced nozzles are half-turn symmetric.
solid('Fountain', fountain.x, fountain.z, 4, 4, 1.04, true, Math.PI)
wall(speaker.x, speaker.z, speaker.width / 2, speaker.depth / 2, speaker.height)
stop(
  'radio',
  'Loa Vịnh Bông',
  'Chọn nhạc',
  'music-2',
  speaker.x,
  speaker.z,
  2.4 * Math.cos(speaker.yaw),
  speaker.height + 0.8
)
export const lighthouse = solid('Light', -41, -111, 3, 3, 16, true)
solid('Hotel', -55, -52, 8.5, 5, 13)
solid('Picnic', -48, -98, 2.18, 1.71, 1.65)
solid('Picnic', -24, -100, 2.18, 1.71, 1.65)
add('Trestle', wheel.x, wheel.z, wheel.yaw)
wall(wheel.x - 3.44, wheel.z, 2.62, 6.62, 5)
wall(wheel.x, wheel.z, 1.3, 6.61, 2.17)
stop('wheel', 'Vòng quay Vịnh Bông', 'Ngắm toàn cảnh', 'ferris-wheel', wheel.x, wheel.z, 0, 7, 5)
stop('show', 'Sân khấu Vỏ Sò', 'Biểu diễn', 'star', stage.x, stage.z, 4.86, 6)
stop('spray', 'Đài Cá Voi', 'Bật vòi phun', 'droplets', fountain.x, fountain.z, -5.38, 5.35)
stop('picnic', 'Đảo Dã Ngoại', 'Mở giỏ bánh', 'apple', -48, -98, 3.11)
stop('look', 'Hải đăng Sao Mai', 'Ngắm vịnh', 'binoculars', lighthouse.x, lighthouse.z, 4.61, 6)
stop('resort', 'Khu nghỉ Vịnh Bông', 'Đi dạo bãi biển', 'palmtree', -55, -52, 6.69, 7)
stop('sail', 'Bến Thuyền', 'Đi thuyền buồm', 'sailboat', 16, -71, 1.22, 3.2)
export const shops = [
  ['Cafe', 6.1, 'Casino Vịnh Bông', 'Vào Casino', 'crown'],
  ['Garage', 15.35, 'Gara ô tô', 'Vào gara', 'car-front'],
  ['Bistro', 24.6, 'Bếp Vịnh', 'Thử cá nướng', 'fish'],
  ['Boutique', 33.85, 'Tiệm thời trang', 'Thử trang phục', 'shirt'],
  ['Gelato', 43.1, 'Kem Bông', 'Thưởng thức kem', 'ice-cream-cone'],
]
for (const [model, z, name, label, icon] of shops) {
  solid(model, 69.05, z, 3.19, 3.96, 10, false, -Math.PI / 2, 0.9)
  stop(model, name, label, icon, 69.05, z, 0, 6.38, -4.89)
}
for (const d of decks) {
  const mid = (d.start + d.end) / 2
  if (d === wharf) for (const z of [-61, -67, -73, -79]) add('Wharf', d.x, z)
  else add(d.model, d.x, mid)
  for (const s of [-1, 1]) {
    wall(d.x + s * d.half, mid, 0.33, (d.start - d.end) / 2, 1.5)
    obstacles.at(-1).deck = d
  }
}
export const lamps = [
  ...banks.flatMap((b) =>
    [-65, -59, -40.6, -29.4, -16, 0, 9.64, 22.36, 36, 51, 61]
      .filter((x) => x < b.right)
      .map((x) => (x === 0 ? [2.6, b.z + b.side * 1.09] : [x, b.z + b.side * 4.3]))
  ),
  [20, -58.8],
  [-38, -92],
  [-31, -92],
  [-50, -104],
  [-21, -104],
  [-17, -46.4],
  [-1, -46.4],
  ...beaches.flatMap((bay) =>
    bay.gates.flatMap(([a, b]) => [
      [a - 1.08, strand + 0.75],
      [b + 1.08, strand + 0.75],
    ])
  ),
  [-57.5, 37.66],
  [-44.5, 37.66],
  [-31.5, 37.66],
  [-18.5, 37.66],
  [-6, 37.66],
  [6, 37.66],
  [18.5, 37.66],
  [31.5, 37.66],
  [44.5, 37.66],
  [57.5, 37.66],
  [64.55, 10.73],
  [64.55, 19.98],
  [64.55, 29.23],
  [64.55, 38.48],
  [-63, 10],
  [-57.5, 23],
  [-56, -45.5],
  [-42, -45.5],
]
for (const [x, z] of lamps) solid('Lamp', x, z, 0.31, 0.31, 5, true)
export const firs = [
  [-66.8, -54, 0.88],
  [-27, -105, 0.77],
  [27, 18, 0.93],
  [-29, 18, 0.89],
  [23, -53, 0.84],
]
for (const [x, z, k] of firs) solid('Solstice', x, z, 2.56 * k, 2.56 * k, 5, true, 0, k)
export const spruces = [
  [-6.72, 3.22, 0.91, 0.35],
  [26, 3.22, 0.83, 0.38],
  [40.5, 3.22, 0.89, -0.5],
  [-50, 3.22, 0.86, Math.PI],
  [-26.2, 3.22, 0.82, Math.PI],
  [-4.6, -35.15, 0.9, 0],
  [-50, -35.15, 0.96, 0],
  [-26.2, -35.15, 0.87, 0],
  [26, -35.15, 0.89, 0],
  [7.4, 31, 0.96, 0],
  [-18, -48.8, 0.89, 0],
  [0, -48.8, 0.89, 0],
]
for (const [x, z, k, yaw] of spruces) solid('Noel', x, z, 1.74 * k, 1.83 * k, 4, true, yaw, k)
for (const [x, z, k] of [
  [-51, -103, 0.9],
  [-31, -94, 0.78],
]) {
  add('Tub', x, z)
  add('Shade', x, z, x * 0.73, k, 0.47)
  wall(x, z, 1.34, 1.34, 5, true)
}
for (const [x, z] of [
  [-46, -111],
  [-38, -116],
  [-23, -110],
]) {
  solid('Cypress', x, z, 0.62, 0.62, 4, true, 0, 0.91)
}
for (const [x, z] of [
  [-63, -41],
  [33, -42],
])
  solid('Picnic', x, z, 2.18, 1.71, 1.65)
export function riverDistance(x, z) {
  return river.half - Math.abs(z - river.z)
}
let seed = 775
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
for (let i = 0; i < 1370; i++) {
  const x = random() * 150 - 75,
    z = random() * 176 - 126,
    d = coast(x, z)
  if (Math.abs(z - river.z) < river.half + 4 || Math.abs(x + 35) < 5 || Math.abs(x - 16) < 5) continue
  if (sandWeight(x, z) > 0) continue
  if (d > 1.2 && d < 4.2) add('Reef', x, z, random() * 6, 0.33 + random() * 0.94, seaLevel - 0.51)
  else if (z < -80 && d < -0.5 && d > -4.21)
    add(i % 3 ? 'Pebbles' : 'Shell', x, z, random() * 6, 0.53 + random() * 0.51)
}

// A light, broken wrack line on each strand. Keep the water approaches
// free of the large offshore reef colliders.
for (const bay of beaches) {
  for (let i = 0; i < 27; i++) {
    const x = bay.left + 3 + random() * (bay.right - bay.left - 6)
    const z = tideline(x) + 1.55 + random() * 1.35
    const k = 0.36 + random() * 0.57
    add(i % 4 ? 'Shell' : 'Pebbles', x, z, random() * 6, k, beachHeight(x, z) + 0.018)
  }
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
export function nearbyObstacles(x, z) {
  return buckets.get(cell(x, z))
}
export function onLand(x, z) {
  if (Math.abs(x) > bounds.x || z < bounds.minZ || z > bounds.maxZ) return false
  for (const d of decks)
    if (z <= d.start && z >= d.end + (d === wharf ? 0.68 : 0) && Math.abs(x - d.x) < d.half - 0.25)
      return true
  return coast(x, z) <= -1.18
}
export function blocked(x, z, margin = 0) {
  return !onLand(x, z) || obstruction(x, z, margin)
}
export function obstruction(x, z, margin = 0, minHeight = 0) {
  const bucket = buckets.get(cell(x, z))
  if (!bucket) return false
  for (const o of bucket) {
    if (o.height < minHeight) continue
    const dx = Math.abs(x - o.x),
      dz = Math.abs(z - o.z)
    const w = o.w + margin,
      d = o.d + margin
    if (dx < w && dz < d && (!o.round || (dx / w) ** 2 + (dz / d) ** 2 < 1)) return true
  }
  return false
}
export function district(x, z) {
  if (z < promenade && sandWeight(x, z) > 0.1) return 'Bãi cát Sao Mai'
  if (z < -83) return 'Đảo Dã Ngoại'
  if (z < -53 && Math.abs(x + 35) < 5) return 'Cầu Sao Bắc'
  if (Math.abs(z - river.z) < river.half + 1.18) return 'Sông Ngân'
  if (z > 27) return 'Phố Hội'
  if (x > 57 && z > 0) return 'Phố Cánh Buồm'
  if (z < -51 || Math.abs(x) > 67) return 'Bờ biển Sao Mai'
  if (z < -20) return x < -14 ? 'Phố Cánh Buồm' : 'Bến Bắc'
  if (z > 11 && x > 12) return 'Công viên San Hô'
  if (z > 11) return 'Phố Hội'
  return 'Quảng trường Cá Voi'
}

export const moorings = [
  [21, -72, 0],
  [-12, -81, 1.1],
  [-51, -78, -0.8],
  [57, -64, -2.15],
  [10.7, -73, 0],
  [-5, -96, 1.2],
  [29, -96, -0.97],
  [49, -65, 1.58],
]

export const garagePlace = places.findIndex((p) => p.id === 'Garage')
export const garageStop = places[garagePlace]
// The café is a social interior, not another competitive mode.
export const cafePlace = places.findIndex((p) => p.id === 'Cafe')
export const cafePad = pads.length
export const cafeEntrance = { ...places[cafePlace].at, yaw: -Math.PI / 2, doorX: 65.9, front: 0, side: -1 }
export const garagePad = cafePad + 1
export const garageEntrance = { ...garageStop.at, yaw: -Math.PI / 2, doorX: 66.28, front: 0, side: -1 }
export const entrances = [...pads, cafeEntrance, garageEntrance]
