import { waterfrontRails } from './quays.js'
import { speaker } from './station.js'
import spans from './spans.json' with { type: 'json' }

import {
  island,
  river,
  seaLevel,
  coast,
  hub,
  hotel,
  headland,
  basin,
  rim,
  rimX,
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
  doorZ: 41.1,
  tone,
  ink,
  front: -1,
  yaw: Math.PI,
  model: halls[i],
}))
export const bounds = { x: 80, minZ: -126, maxZ: 53 }
export const wharf = { x: 44, z: -73, start: -61, end: -85, half: 3.34 }
// start/end are stations on the long axis. Positive local Z on a rotated
// bridge points east. Physics, surface picking and steering use this frame.
function span(model, x, z, east = false) {
  const spec = spans[model],
    center = east ? x : z
  return { model, x, z, east, ...spec, start: center + spec.length / 2, end: center - spec.length / 2 }
}
export const bridge = span('Crossing', island.x, -73)
export const crossings = [span('Canal', -31, hub.z, true), span('Aurora', 31, hub.z, true)]
export const bridges = [...crossings, bridge]
export const decks = [...bridges, wharf]
export const stationAt = (d, x, z) => (d.east ? x : z)
export const across = (d, x, z) => (d.east ? d.z - z : x - d.x)
export const deckPoint = (d, station, side = 0) => (d.east ? [station, d.z - side] : [d.x + side, station])
export function overDeck(d, x, z, gap = 0) {
  const s = stationAt(d, x, z)
  return s <= d.start + gap && s >= d.end - gap && Math.abs(across(d, x, z)) <= d.half + gap
}
export function crown(d, station) {
  if (!d.crown) return 0
  const u = Math.max(0, Math.abs(station - stationAt(d, d.x, d.z)) - 1.75) / (d.length / 2 - 1.75)
  return d.crown * 0.5 * (1 + Math.cos(Math.PI * Math.min(u, 1)))
}
export function deckHeight(x, z) {
  for (const d of bridges) if (overDeck(d, x, z, 0.42)) return crown(d, stationAt(d, x, z))
  return z < promenade ? beachHeight(x, z) : 0
}
export const banks = [-1, 1].map((side) => ({
  z: hub.z + side * basin.depth,
  side,
  left: -32,
  right: 32,
  seats: side === 1 ? [-30, -21, 21, 30] : [-30, -17, 17, 30],
}))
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
const shopsForFade = new Set(['Cafe', 'Garage', 'Bistro', 'Boutique', 'Gelato'])
function solid(model, x, z, w, d, h, round = false, yaw = 0, scale = 1) {
  wall(x, z, w, d, h, round)
  const site = add(model, x, z, yaw, scale)
  if (model === 'Hotel' || shopsForFade.has(model)) site.facade = obstacles.at(-1)
  return site
}
function stop(id, name, label, icon, x, z, offset, h = 3.6, offsetX = 0) {
  const p = { id, name, label, icon, x, z, offset, h, offsetX, at: { x: x + offsetX, z: z + offset } }
  places.push(p)
  return p
}
for (const [i, p] of pads.entries()) {
  const site = add(p.model, p.x, p.doorZ, p.yaw)
  site.hall = i
  const canopy = add(['RoseRoof', 'LagoonRoof', 'IndigoRoof'][i % 3], p.x, p.doorZ)
  // Include the lit plinths, recessed doors and projecting brass handles.
  wall(p.x, p.doorZ - 3.77 * p.front, 5.62, 4.23, 8.4)
  site.facade = canopy.facade = obstacles.at(-1)
}

export const stage = { x: -31, z: -56.7 }
export const fountain = { x: hub.x, z: hub.z }
export const wheel = { x: -68, z: -10, r: 10, hub: 13.5, drop: 1.71, yaw: Math.PI / 2 }
export const clock = { x: 11.8, z: -56.35 }
export const ride = { x: 64, z: 42 }
export const pavilion = { x: 60, z: -49 }
export const gate = { x: 0, z: 41 }
stop('ride', 'Đu quay hoa', 'Lên đu quay', 'ferris-wheel', ride.x, ride.z, -6.75, 8)
stop('bell', 'Tháp đồng hồ', 'Rung chuông', 'bell', clock.x, clock.z, 4.95, 5)
export const rails = []
waterfrontRails(bridges, wharf, (x1, z1, x2, z2) => {
  const dx = x2 - x1,
    dz = z2 - z1,
    length = Math.hypot(dx, dz)
  const n = Math.max(1, Math.round(length / 4)),
    yaw = Math.atan2(-dz, dx)
  rails.push({ x1, z1, x2, z2 })
  // Keep a narrow oriented box for arc chords, not a solid bounding rectangle.
  wall((x1 + x2) / 2, (z1 + z2) / 2, length / 2, 0.18, 1.43)
  Object.assign(obstacles.at(-1), { yaw, c: Math.cos(yaw), s: Math.sin(yaw) })
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    add('Quay', x1 + t * dx, z1 + t * dz, yaw).width = length / (4 * n)
  }
})
for (const b of banks)
  for (const x of b.seats) {
    const seat = stop(
      'bench',
      b.side === 1 ? 'Ghế ven sông' : 'Ghế ngắm cầu',
      'Ngồi nghỉ',
      'armchair',
      x,
      b.z + 3.44 * b.side,
      -1.77 * b.side,
      2.28
    )
    seat.yaw = b.side === 1 ? Math.PI : 0
    seat.local = Math.abs(x) === 30
  }
for (const [x, z, sign] of [
  [-10, -109, 1],
  [10, -109, 1],
  [-69, 11, -1],
  [-69, -34, -1],
  [-52, -58, 1],
  [33, -56, 1],
]) {
  const seat = stop(
    'bench',
    Math.abs(x) < 15 ? 'Ghế ngắm đảo' : 'Ghế dạo biển',
    'Ngồi nghỉ',
    'armchair',
    x,
    z,
    sign * 2.01,
    2.28
  )
  seat.yaw = sign === 1 ? 0 : Math.PI
  seat.local = true
}
for (const p of places) {
  const [w, d, h, round] = {
    ride: [5.45, 5.45, 6, true],
    bench: [2.06, 0.73, 2.12],
    bell: [2.75, 3.25, 16],
  }[p.id]
  if (p.id === 'bell') solid('Clock', clock.x, clock.z, w, d, h, round, 0, 0.785)
  else wall(p.x, p.z, w, d, h, round)
}
solid('Stage', stage.x, stage.z, 6.44, 3.47, 6)
// Face the southern arrival path on the compass.
solid('Fountain', fountain.x, fountain.z, 4, 4, 1.04, true)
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
export const lighthouse = solid('Light', 0, -115, 3, 3, 16, true)
solid('Hotel', hotel.x, hotel.z, 8.5, 5, 13)
solid('Picnic', -10, -99, 2.18, 1.71, 1.65)
solid('Picnic', 10, -99, 2.18, 1.71, 1.65)
add('Trestle', wheel.x, wheel.z, wheel.yaw)
wall(wheel.x - 3.44, wheel.z, 2.62, 6.62, 5)
wall(wheel.x, wheel.z, 1.3, 6.61, 2.17)
stop('wheel', 'Vòng quay Vịnh Bông', 'Ngắm toàn cảnh', 'ferris-wheel', wheel.x, wheel.z, 0, 7, 5)
stop('show', 'Sân khấu Vỏ Sò', 'Biểu diễn', 'star', stage.x, stage.z, 4.86, 6)
stop('spray', 'Đài Cá Voi', 'Bật vòi phun', 'droplets', fountain.x, fountain.z, 5.38, 5.35)
stop('picnic', 'Đảo Dã Ngoại', 'Mở giỏ bánh', 'apple', -10, -99, 3.11)
stop('look', 'Hải đăng Sao Mai', 'Ngắm vịnh', 'binoculars', lighthouse.x, lighthouse.z, 4.61, 6)
stop('resort', 'Khu nghỉ Vịnh Bông', 'Đi dạo bãi biển', 'palmtree', hotel.x, hotel.z, 6.69, 7)
stop('sail', 'Bến Thuyền', 'Đi thuyền buồm', 'sailboat', wharf.x, -74, 1.22, 3.2)
export const shops = [
  ['Cafe', 6.1, 'Casino Vịnh Bông', 'Vào Casino', 'crown'],
  ['Garage', 15.35, 'Gara ô tô', 'Vào gara', 'car-front'],
  ['Bistro', -36, 'Bếp Vịnh', 'Thử cá nướng', 'fish'],
  ['Boutique', -26.75, 'Tiệm thời trang', 'Thử trang phục', 'shirt'],
  ['Gelato', 24.6, 'Kem Bông', 'Thưởng thức kem', 'ice-cream-cone'],
]
for (const [model, z, name, label, icon] of shops) {
  solid(model, 69.05, z, 3.19, 3.96, 10, false, -Math.PI / 2, 0.9)
  stop(model, name, label, icon, 69.05, z, 0, 6.38, -4.89)
}
for (const d of decks) {
  const mid = (d.start + d.end) / 2
  if (d === wharf) for (let k = 0; k < 4; k++) add('Wharf', d.x, d.start - 3 - 6 * k)
  else add(d.model, d.x, d.z, d.east ? Math.PI / 2 : 0)
  for (const s of [-1, 1]) {
    const half = (d.start - d.end) / 2
    wall(...deckPoint(d, mid, s * d.half), d.east ? half : 0.33, d.east ? 0.33 : half, 1.5)
    obstacles.at(-1).deck = d
  }
}
add('Regatta', gate.x, gate.z)
for (const side of [-1, 1]) wall(side * 5.9, gate.z, 1, 1, 6.3)
add('Rotunda', pavilion.x, pavilion.z)
for (let i = 0; i < 8; i++) {
  const a = (Math.PI * (i + 0.5)) / 4
  wall(pavilion.x + 4.44 * Math.sin(a), pavilion.z + 4.44 * Math.cos(a), 0.56, 0.56, 5, true)
}
// A sheltered reading spot under the dome, accessible through every arch.
const gazebo = stop(
  'bench',
  'Lầu Ngọc Trai',
  'Ngồi nghỉ',
  'armchair',
  pavilion.x,
  pavilion.z - 1.5,
  2.01,
  2.28
)
gazebo.yaw = 0
gazebo.local = true
wall(gazebo.x, gazebo.z, 2.06, 0.73, 2.12)
for (const [x, z, yaw] of [
  [-50.8, -62.22, 0.18],
  [-37.15, -62.18, -0.18],
  [38, -56, 0.04],
  [51, -53, -0.84],
]) {
  solid('Terrace', x, z, 2.12, 1.57, 3.6, true, yaw, 0.93)
}
for (const [x, z] of [
  [-16, -62],
  [11, -62],
  [36, -62],
]) {
  add('Parasol', x, z, Math.PI, 0.81, beachHeight(x, z))
  wall(x, z, 1.75, 1.4, 3.2, true)
}
// Fragrant quarters. Each stone bed bends around the compass with a 12.9m radius.
for (const s of [-1, 1])
  for (const k of [-1, 1]) {
    const a = Math.atan2(s, k)
    const x = hub.x + 12.9 * Math.sin(a),
      z = hub.z + 12.9 * Math.cos(a)
    add('Garland', x, z, a)
    for (const da of [-0.155, 0, 0.155])
      wall(12.9 * Math.sin(a + da), hub.z + 12.9 * Math.cos(a + da), 1.24, 1.24, 1.38, true)
  }
export const lamps = [
  ...[-57.5, -44.5, -31.5, -18.5, 18.5, 31.5, 44.5, 57.5].map((x) => [x, 37.2]),
  ...[-41.3, -31.36, 1.48, 10.73, 19.98, 29.55].map((z) => [64.46, z]),
  [-62, 21],
  [-71, 26],
  [-63, -40],
  [-71, -31],
  [-38.55, -54.2],
  [-23.4, -54.2],
  [8, -54.2],
  [15.7, -54.2],
  [40, -58],
  [48, -58],
  [-50, -54],
  [-47.8, -63],
  [-40.2, -63],
  [-54, -70],
  [-34, -70],
  [55.55, -44.35],
  [65, -44],
  ...beaches.flatMap((b) =>
    b.gates.flatMap(([a, h]) => [
      [a - 0.96, -59.13],
      [h + 0.96, -59.13],
    ])
  ),
]
for (const s of [-1, 1]) {
  lamps.push(
    [s * 4.74, -57.7],
    [s * 4.82, -88.94],
    [s * 15.7, -104.6],
    [s * 7.14, -118],
    [s * 5.32, -31.54],
    [s * 5.32, 11.54],
    [s * 47.2, -16.58],
    [s * 47.2, -3.42],
    [s * 37, -39.45],
    [s * 37, 19.45],
    [s * 25.36, -40.55],
    [s * 25.36, 20.55],
    [s * 46, -30],
    [s * 46, 10],
    [s * 71, 36.18],
    [s * 21, 49.6],
    [s * 46, 49.6]
  )
  for (const t of [-1, 1]) {
    lamps.push([s * 12.8, hub.z + 6.46 * t], [s * 6.75, hub.z + 12.47 * t])
    solid('Ensign', s * 47.2, hub.z + 10.27 * t, 0.29, 0.29, 6.53, true, (-s * Math.PI) / 2)
    solid('Ensign', s * 10.95, hub.z + 29.85 * t, 0.29, 0.29, 6.53, true, t === 1 ? Math.PI : 0)
  }
  for (const z of [-82, -64]) add('Ensign', wharf.x + s * 2.87, z, 0, 0.68)
  solid('Ensign', s * 4.94, -91.5, 0.29, 0.29, 6.53, true)
  add('Garland', s * 10.8, -115.3, s * 0.8 + Math.PI)
  wall(s * 10.8, -115.3, 2.77, 2.39, 1.38, true)
}
for (const [x, z] of lamps) solid('Lamp', x, z, 0.31, 0.31, 5, true)
function garden(model, x, z, k, a = 0) {
  add('Tub', x, z)
  add(model, x, z, a, k, 0.41)
  wall(x, z, 1.34, 1.34, 5, true)
}
for (const s of [-1, 1]) {
  for (const [x, z, k] of [
    [39.5, -40.3, 0.89],
    [48.05, -24, 0.93],
    [48.05, 4, 0.87],
    [39.5, 21.1, 0.81],
    [8.55, 37, 0.91],
    [58, 27.6, 0.87],
    [11, -91.8, 0.77],
    [5.4, -113, 0.97],
  ]) {
    garden('Palm', s * x, z, k, s * z * 0.21)
  }
}
for (const [x, z] of [
  [-54, -64],
  [-34, -65.5],
  [-14, -55.7],
  [27.3, -55.7],
  [-63.5, 26],
]) {
  garden('Palm', x, z, 0.94, x * 1.71)
}
for (const [x, z, k] of [
  [13, -110, 0.94],
  [-14, -102, 0.86],
  [52.2, -49.17, 0.94],
  [66, -53, 1.1],
  [-56, -53, 0.94],
  [-67, -49, 0.93],
  [60, 21, 0.82],
  [-67, 31, 0.89],
  [-63, -23, 0.95],
  [-63, 5, 0.95],
  [-35, -73, 0.83],
  [19.75, -56, 0.85],
]) {
  garden('Blossom', x, z, k, z * 0.19)
}
export const firs = [
  [-71, -40, 0.79],
  [45, -54, 0.78],
  [-63, 15, 0.86],
  [61.7, -37.7, 0.78],
]
export const spruces = [
  [-54, -73, 0.74, 0],
  [31, -60, 0.78, 0.32],
  [51, -58, 0.83, 0.44],
  [-69, 17, 0.86, 0.34],
  [-45, 35.16, 0.9, 0],
  [45, 35.16, 0.9, 0.1],
  [62, -1, 0.79, 0.1],
  [-62, -2, 0.82, 0],
]
for (const [x, z, k] of firs) solid('Solstice', x, z, 2.56 * k, 2.56 * k, 5, true, 0, k)
for (const [x, z, k, yaw] of spruces) solid('Noel', x, z, 1.74 * k, 1.83 * k, 4, true, yaw, k)
for (const [x, z] of [
  [-4.4, -119],
  [4.4, -119],
  [-12, -112],
  [12, -112],
  [-15, -99],
  [15, -99],
  [-15, -108],
  [15, -108],
  [-62, -55],
  [-65, -52],
  [-54, -61.4],
  [-54.9, -58.8],
  [-49.2, -77.5],
  [-37.8, -77],
  [64, -56],
  [56, -55],
  [-69, 14],
  [66, 34],
  [-71, -21],
  [23, -55],
  [-17.5, -55.2],
  ...[-1, 1].flatMap((s) => [
    [s * 20, 36.6],
    [s * 33.7, 36.6],
  ]),
]) {
  solid('Hedge', x, z, 0.91, 0.91, 1.25, true, x * 0.12, 1.07)
}
export function riverDistance(x, z) {
  return Math.min(basin.width - Math.abs(x), basin.depth - Math.abs(z - hub.z))
}
let seed = 775
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
// Broken sea wall toes. Keep the sand, landing channel and sheltered basins clear.
for (let i = 0; i < 355; i++) {
  const angle = i * 2.4,
    s = i % 2 ? -1 : 1
  let x, z
  if (i < 100) {
    const r = 20.3 + random() * 2.6
    x = Math.sin(angle) * r
    z = island.z + Math.cos(angle) * r
    if (z > -96 && Math.abs(x) < 7) continue
  } else if (i < 215) {
    x = random() * 168 - 84
    z = rim.bottom + random() * 3 - 1
  } else {
    z = random() * 120 - 66
    x = s * (rimX(z) + random() * 3 - 0.78)
  }
  const d = coast(x, z)
  if (d < 0.06 || d > 3.7) continue
  add(i % 3 ? 'Reef' : 'Outcrop', x, z, angle, 0.46 + random() * 0.81, seaLevel - 0.45)
}
// Stagger outcrops along the contour, including the rocky north point.
for (let i = 0; i < 30; i++) {
  const x = -62 + i * 1.12
  add(
    i % 3 ? 'Reef' : 'Outcrop',
    x,
    headland(x) - 0.6 - random() * 1.7,
    i * 2.3,
    0.69 + random() * 0.69,
    seaLevel - 0.55
  )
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
  const dx = o.yaw ? Math.abs(o.c) * (o.w + clearance) + Math.abs(o.s) * (o.d + clearance) : o.w + clearance
  const dz = o.yaw ? Math.abs(o.s) * (o.w + clearance) + Math.abs(o.c) * (o.d + clearance) : o.d + clearance
  for (let i = Math.floor((o.x - dx) / 6); i <= Math.floor((o.x + dx) / 6); i++)
    for (let j = Math.floor((o.z - dz) / 6); j <= Math.floor((o.z + dz) / 6); j++) {
      const key = i + 64 * j
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(o)
    }
}
export function onLand(x, z) {
  if (Math.abs(x) > bounds.x || z < bounds.minZ || z > bounds.maxZ) return false
  for (const d of decks)
    if (overDeck(d, x, z) && Math.abs(across(d, x, z)) < d.half - 0.25 && (d !== wharf || z >= d.end + 0.68))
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
    const u = x - o.x,
      v = z - o.z
    const dx = Math.abs(o.yaw ? o.c * u - o.s * v : u),
      dz = Math.abs(o.yaw ? o.s * u + o.c * v : v)
    const w = o.w + margin,
      d = o.d + margin
    if (dx < w && dz < d && (!o.round || (dx / w) ** 2 + (dz / d) ** 2 < 1)) return true
  }
  return false
}
export function district(x, z) {
  if (z < promenade && sandWeight(x, z) > 0.1) return 'Bãi cát Sao Mai'
  if (z < -84 && Math.abs(x) < 22) return 'Đảo Dã Ngoại'
  if (z < -57 && Math.abs(x) < 5) return 'Cầu Sao Bắc'
  if (z < -59 && Math.abs(x - wharf.x) < 5) return 'Bến Thuyền'
  if (Math.hypot(x, z - hub.z) < 18) return 'Quảng trường La Bàn'
  if (Math.abs(z - hub.z) < basin.depth && Math.abs(x) < basin.width) return 'Sông Ngân'
  if (z > 34) return 'Phố Hội'
  if (x > 55 && z > -41) return 'Phố Cánh Buồm'
  if (x < -47 && z > -36) return 'Công viên San Hô'
  if (z < -51 || Math.abs(x) > 67) return 'Bờ biển Sao Mai'
  if (z < -25) return 'Bến Bắc'
  return 'Quảng trường Cá Voi'
}
export const moorings = [
  [wharf.x + 5, -76, 0],
  [-24, -26, 0.76],
  [26, 5, 1.19],
  [25, -25, -0.47],
  [-31, -19, 1.36],
  [33, -30, -0.12],
  [-27, 6, 1.12],
  [-35, -86, 0.68],
  [39, -76, 0.12],
  [27, -91, -0.62],
  [-16, 9, 1.6],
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
