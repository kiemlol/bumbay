// The same shoreline drives the mesh, the walkable region and the cast test.
export const shore = (x) => 1.9 * Math.cos(0.19 * x) - 0.01 * x * x + 0.48 * Math.sin(0.54 * x)
export const pier = (x, z) => z >= -7.5 && z <= 2.8 && Math.abs(x) <= (z < -4.7 ? 2.65 : 1.44)
export const wet = (x, z) => z < shore(x) && !pier(x, z)
// Shared above-water silhouettes for the rock garden and line of sight.
export const reef = Array.from({ length: 16 }, (_, j) => [
  -19.5 + Math.cos(j * 2.4) * 3.86,
  -10.45 + Math.sin(j * 2.4) * 1.65,
  0.89 + 1.25 * (0.5 + 0.5 * Math.cos(j * 7.86)),
])
export const openWater = (x, z) =>
  wet(x, z) && !reef.some(([a, b]) => Math.abs(x - a) < 1.56 && Math.abs(z - b) < 1.29)
export const tents = [
  [-10, 7, 3.28],
  [10, 6, 3.35],
  [-18, 1, 3.19],
  [17, 2, 2.9],
]
export const campsites = [...tents, [4.7, 5.8, 1.72], [-4.6, 7, 1.4], [-8, 12, 1.05], [8.8, 12, 1.37]]
export function walkable(x, z) {
  return (
    Math.abs(x) <= 23.6 &&
    z <= 15 &&
    (z >= shore(x) + 0.22 || pier(x, z)) &&
    !campsites.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r)
  )
}
export const biomes = ['Bờ cát', 'Bãi đá', 'Đầm sen', 'Lòng hồ']
export const grades = ['Thường', 'Ít gặp', 'Hiếm', 'Siêu hiếm', 'Huyền thoại']
export const periods = ['Bình minh', 'Ban ngày', 'Hoàng hôn', 'Đêm']
export const skies = ['Trời trong', 'Mưa nhẹ', 'Sương mỏng']
export const gradeInks = ['#176a68', '#2151af', '#7e36c1', '#be266b', '#a94b05']
export const species = [
  // name, rarity, cm range, preferred habitats, time, weather, weight factor
  ['Diếc quýt', 0, 14, 27, [0, 2], 1, 0, 1.6],
  ['Trích bạc hà', 0, 16, 36, [1, 3], 0, 2, 0.97],
  ['Cá bướm đào', 1, 19, 33, [2, 0], 2, 0, 2.2],
  ['Hồi đốm son', 1, 31, 64, [1, 3], 0, 1, 1.14],
  ['Cá buồm lam', 2, 55, 104, [3], 1, 0, 0.88],
  ['Cá đèn mơ', 2, 25, 47, [2, 1], 3, 2, 2.37],
  ['Koi lụa trăng', 2, 33, 79, [0, 2], 2, 1, 1.48],
  ['Sư tử san hô', 3, 41, 69, [1], 1, 1, 2.1],
  ['Phượng cực quang', 3, 65, 121, [2], 3, 2, 1.15],
  ['Long ngư thiên hà', 4, 99, 186, [3], 3, 1, 1.3],
].map(([name, grade, min, max, areas, period, sky, fat], id) => ({
  id,
  name,
  grade,
  min,
  max,
  areas,
  period,
  sky,
  fat,
}))
export const rods = [
  ['Trúc ngọc', 'Tay quay êm, sức căng tăng chậm', 11, 0.8, 1, 1],
  ['Cánh chuồn', 'Ném xa nhất, hợp săn cá lòng hồ', 16, 1, 0.97, 1],
  ['Thủy triều', 'Tời đôi thu dây nhanh hơn 26%', 13, 1.09, 1.26, 1],
  ['Nhật thực', 'Mồi dạ quang, tăng cơ hội gặp cá hiếm', 13.5, 1.04, 1, 1.62],
].map(([name, hint, range, load, speed, luck], id) => ({ id, name, hint, range, load, speed, luck }))
export function weather(seconds) {
  return { period: Math.floor(seconds / 45) % 4, sky: Math.floor(seconds / 67) % 3 }
}
export function zone(x, z) {
  if (z <= -13.4) return 3
  if (x < -7.4) return 1
  if (x > 7.4) return 2
  return 0
}
// No hard clock lockouts. Accurate casts, weather and time improve the odds.
export function shoal(x, z, conditions, rod, random) {
  const area = zone(x, z)
  const options = species.filter((s) => s.areas.includes(area))
  const weights = options.map(
    (s) =>
      [44, 31, 15, 5, 2][s.grade] *
      (s.period === conditions.period ? 1.85 : 1) *
      (s.sky === conditions.sky ? 1.55 : 1) *
      (s.grade > 1 ? rod.luck : 1)
  )
  let roll = random() * weights.reduce((a, b) => a + b)
  const fish = options.find((_, i) => (roll -= weights[i]) <= 0) || options.at(-1)
  const size = random()
  const cm = Math.round(fish.min + size * (fish.max - fish.min))
  return { fish, cm, kg: +((fish.fat * cm ** 3) / 100000).toFixed(2), area, size }
}
export function target(p, angle, power, rod) {
  const near = pier(p.x, p.z) || Math.abs(p.x) < 1.45 ? Math.max(3.25, p.z + 8.02) : 3.25
  const span = Math.min(rod.range, near + (rod.range - near) * power)
  const x = p.x + Math.sin(angle) * span,
    z = p.z + Math.cos(angle) * span
  if (!openWater(x, z) || !openWater(x, z + 0.24)) return null
  // Walk the line from the outer edge. Never drag a fish over a board or reef.
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  let landing = 3.49,
    overWater = false
  for (let d = 0.25; d <= span; d += 0.18) {
    const u = p.x + dx * d,
      v = p.z + dz * d
    if (!wet(u, v)) {
      if (overWater || (pier(u, v) && !pier(p.x, p.z))) return null
      landing = d + 0.58
    } else {
      overWater = true
      if (!openWater(u, v)) return null
    }
  }
  return { x, z, span, angle, landing: Math.min(span, Math.max(3.49, landing)), area: zone(x, z) }
}
export const bank = (p) => (Math.abs(p.x) < 1.45 ? p.z <= 2.61 : p.z < shore(p.x) + 2.25 || pier(p.x, p.z))
export function retrieve(p, mark, progress, sway) {
  const { angle, landing } = mark
  const span = mark.span + (landing - mark.span) * progress
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  const x = p.x + dx * span,
    z = p.z + dz * span
  let side = sway * (1 - progress)
  while (Math.abs(side) > 0.006 && !openWater(x + dz * side, z - dx * side)) side *= 0.5
  return { span, side, x: x + dz * side, z: z - dx * side }
}
const cap = (n) => Math.max(0, Math.min(n, 1))
export class Angler {
  constructor(random = Math.random) {
    this.random = random
    this.rod = rods[0]
    this.set('roam')
    this.angle = Math.PI
    this.power = 0.45
    this.age = 0
  }
  set(state) {
    this.state = state
    this.time = 0
  }
  down(p) {
    if (this.state === 'roam' && bank(p)) {
      this.set('aim')
      this.age = 0
      this.power = 0
      this.angle = Math.PI
      this.session = {}
      this.note = ''
    } else if (this.state === 'wait' && this.time > 1.43) this.lose('Giật sớm quá')
    else if (this.state === 'bite') {
      this.set('fight')
      this.strain = 0.16
      this.progress = 0
      this.held = true
      this.slack = 0
      this.crank = 0
    } else if (this.state === 'fight') this.held = true
  }
  up(p, conditions) {
    this.held = false
    if (this.state !== 'aim') return
    this.mark = target(p, this.angle, this.power, this.rod)
    if (!this.mark) {
      this.lose('Hãy nhắm ra vùng nước trống')
      return
    }
    this.prize = shoal(this.mark.x, this.mark.z, conditions, this.rod, this.random)
    this.wait = 2.92 + this.random() * 3.32
    this.seed = this.random() * Math.PI * 2
    this.set('wait')
  }
  lose(msg) {
    this.held = false
    this.note = msg
    this.set('miss')
  }
  cancel() {
    this.held = false
    if (this.state === 'show') {
      this.set('roam')
      this.mark = null
    } else if (this.state !== 'roam' && this.state !== 'stow') this.set('stow')
  }
  tick(dt) {
    this.age += dt
    this.time += dt
    const t = this.time
    if (this.state === 'aim') this.power = 0.5 - 0.5 * Math.cos(2.25 * t)
    if (this.state === 'wait' && t > this.wait) this.set('bite')
    else if (this.state === 'bite' && t > 1.68 - 0.092 * this.prize.fish.grade) this.lose('Cá đã nhả mồi')
    else if (this.state === 'fight') {
      const { fish, size } = this.prize
      const force = fish.grade * 0.145 + size * 0.19
      // Surges travel through the line even while the player lets go.
      const burst = Math.max(0, Math.sin(t * (2.76 + force) + this.seed)) ** 3
      this.pull = burst * (0.37 + force * 0.59)
      this.strain = cap(
        this.strain + dt * ((this.held ? (0.36 + force * 0.23) * this.rod.load : -0.77) + this.pull)
      )
      this.slack = this.strain < 0.02 ? this.slack + dt : 0
      if (this.held) this.crank += dt * 9.56 * this.rod.speed
      this.progress = cap(
        this.progress +
          dt *
            (this.held
              ? (this.rod.speed * (1 - 0.31 * this.pull)) / (2.75 + force * 3.78 + this.mark.span * 0.062)
              : -0.037 * (1 + this.pull))
      )
      if (this.strain >= 1) this.lose('Đứt dây! Nhả tay khi kim tới màu vàng')
      else if (this.slack > 0.94) this.lose('Chùng dây quá lâu, cá đã tuột')
      else if (this.progress >= 1) {
        this.set('caught')
        this.held = false
      }
    } else if (this.state === 'caught' && t > 0.94) this.set('show')
    else if (this.state === 'miss' && t > 1.6) this.cancel()
    else if (this.state === 'stow' && t > 0.58) {
      this.set('roam')
      this.mark = null
    }
  }
}
const slot = 'bump-bay/lake/1'
export function journal(storage) {
  let data
  try {
    data = JSON.parse(storage.getItem(slot))
  } catch {}
  const book = { rod: rods[data?.rod]?.id ?? 0, fish: {} }
  for (const { id } of species) {
    const r = data?.fish?.[id]
    if (r?.count > 0 && Number.isFinite(r.cm) && Number.isFinite(r.kg)) book.fish[id] = r
  }
  const save = () => {
    try {
      storage.setItem(slot, JSON.stringify(book))
    } catch {}
  }
  return {
    book,
    equip(id) {
      book.rod = id
      save()
    },
    land({ fish, cm, kg }) {
      const prev = book.fish[fish.id]
      const record = !prev || cm > prev.cm
      book.fish[fish.id] = {
        count: (prev?.count || 0) + 1,
        cm: record ? cm : prev.cm,
        kg: record ? kg : prev.kg,
      }
      save()
      return record
    },
  }
}
