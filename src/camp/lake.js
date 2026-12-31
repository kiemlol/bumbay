import { pier, wet, openWater, bank } from './geography.js'
export * from './geography.js'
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
  ['Long Lân Xích Triều', 4, 108, 198, [1, 3], 2, 2, 1.46],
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
  if (z < -35 && x < 0) return 1
  if (x > 9 && z <= -13.4 && z >= -23) return 2
  if (z <= -13.4) return 3
  if (x < -7.4) return 1
  if (x > 7.4) return 2
  return 0
}
export const fishWeight = (fish, cm) => +((fish.fat * cm ** 3) / 100000).toFixed(2)
// No hard clock lockouts. Accurate casts, weather and time improve the odds.
export function shoal(x, z, conditions, rod, random, area = zone(x, z)) {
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
  return { fish, cm, kg: fishWeight(fish, cm), area, size }
}
// A short cast must clear the end of the pier *in the chosen direction*.
export function toss(p, angle, power, rod) {
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  let near = 3.25
  if (pier(p.x, p.z)) {
    for (let d = 0.1; d < rod.range; d += 0.1) {
      if (!pier(p.x + dx * d, p.z + dz * d)) break
      near = Math.max(near, d + 0.56)
    }
  }
  const span = Math.min(rod.range, near + (rod.range - near) * power)
  return { x: p.x + dx * span, z: p.z + dz * span, span, angle }
}
export function target(p, angle, power, rod) {
  const { x, z, span } = toss(p, angle, power, rod)
  // Use a corridor wider than half the sampling step. A centre ray can
  // otherwise miss the corner of a pier and trap the hook on retrieval.
  const clearance = 0.125
  if (!openWater(x, z, clearance)) return null
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  let landing = 2.56,
    overWater = false
  for (let d = 0.1; d <= span; d += 0.1) {
    const u = p.x + dx * d,
      v = p.z + dz * d
    if (!wet(u, v, clearance)) {
      if (overWater || (pier(u, v) && !pier(p.x, p.z))) return null
      landing = Math.max(2.56, d + 0.58)
    } else {
      overWater = true
      if (!openWater(u, v, clearance)) return null
    }
  }
  return { x, z, span, angle, landing: Math.min(span, landing), area: zone(x, z) }
}
function alongLine(p, angle, span, side, clear = openWater) {
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  let x = p.x + dx * span,
    z = p.z + dz * span
  if (!clear(x, z)) return null
  const n = Math.max(1, Math.ceil(Math.abs(side) / 0.14))
  for (let i = 1; i <= n; i++) {
    const u = x + (dz * side) / n,
      v = z - (dx * side) / n
    if (!clear(u, v)) return { span, side: (side * (i - 1)) / n, x, z }
    x = u
    z = v
  }
  return { span, side, x, z }
}
export function retrieve(p, mark, progress, sway) {
  const span = mark.span + (mark.landing - mark.span) * progress
  return alongLine(p, mark.angle, span, sway * (1 - progress))
}
const cap = (n) => Math.max(0, Math.min(n, 1))
const lake = { bank, target, toss, openWater }
export class Angler {
  constructor(random = Math.random, waters = lake) {
    this.waters = waters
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
    if ((this.state === 'roam' || this.state === 'ready') && this.waters.bank(p)) {
      if (this.state === 'roam') {
        this.age = 0
        this.session = {}
      }
      this.set('aim')
      this.mark = this.prize = this.bob = null
      this.power = this.pull = this.strain = 0
      this.heading = this.waters.heading ?? p.a ?? Math.PI
      if (this.waters.heading == null) this.angle = this.heading
      this.note = ''
    } else if (this.state === 'wait' && this.time > 1.43) this.lose('Giật sớm quá')
    else if (this.state === 'bite') {
      this.set('fight')
      this.strain = 0.16
      this.progress = 0
      this.origin = { x: p.x, z: p.z }
      this.bob = { ...this.mark, side: 0 }
      this.distance = this.mark.span
      this.sideSpeed = this.speed = 0
      this.bearing = 0
      this.held = true
      this.slack = 0
      this.crank = 0
    } else if (this.state === 'fight') this.held = true
  }
  up(p, conditions) {
    this.held = false
    if (this.state !== 'aim') return
    this.mark = this.waters.target(p, this.angle, this.power, this.rod)
    if (!this.mark) {
      this.mark = this.waters.toss(p, this.angle, this.power, this.rod)
      this.set('ground')
      return
    }
    this.prize = shoal(this.mark.x, this.mark.z, conditions, this.rod, this.random, this.mark.area)
    this.wait = 2.92 + this.random() * 3.32
    this.seed = this.random() * Math.PI * 2
    this.set('wait')
  }
  again() {
    if (this.state !== 'show' && this.state !== 'miss') return
    this.mark = this.bob = this.prize = null
    this.pull = this.power = this.strain = 0
    this.set('ready')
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
  fight(dt, force) {
    const { mark, origin, rod, held, time: t, seed } = this
    const wave = t * (2.93 + 0.56 * force) + seed
    const surge = Math.max(0, Math.sin(wave)) ** 3
    const fatigue = 1 - 0.53 * cap((t - 4) / 14)
    // The same impulse pulls the hook away, bows the tip and loads the reel.
    const previousPull = this.pull
    this.pull = (0.17 + 0.2 * force + (0.78 + 0.38 * force) * surge) * fatigue
    // Ease the first impact so a touch player can react to the warning.
    const tension = held ? (0.24 + 0.125 * force) * rod.load + 0.45 * this.pull : -0.94 + 0.77 * this.pull
    const jerk = Math.max(0, this.pull - previousPull) * (held ? 0.069 : 0.128)
    this.strain = cap(this.strain + tension * dt + jerk)
    this.slack = this.strain < 0.025 ? this.slack + dt : 0
    if (held) this.crank += dt * 9.56 * rod.speed
    // Reserve enough line for short casts too. A fish can take line past
    // the original splash point. Progress measures net line brought in.
    const length = Math.max(4.1, mark.span - mark.landing)
    const wind = held ? (rod.speed * length) / (2.54 + force * 1.96 + mark.span * 0.043) : 0
    const run = length * (0.127 + 0.075 * force) * this.pull * (held ? 0.38 : 1)
    this.speed += (run - wind - this.speed) * (1 - Math.exp(-dt * 10))
    const d = Math.min(mark.span + 4.3, Math.max(mark.span - length, this.distance + this.speed * dt))
    const progress = cap((mark.span - d) / length)
    const span = mark.span + Math.max(0, d - mark.span) - progress * (mark.span - mark.landing)
    const room = cap((d - mark.span + length) / 2)
    const sweep = (1.85 + 1.6 * this.pull) * Math.sin(wave * 0.59 + 0.38 * Math.sin(wave)) * room
    this.sideSpeed += (sweep - this.sideSpeed) * (1 - Math.exp(-dt * 6.4))
    let side = (this.bob.side + this.sideSpeed * dt) * Math.exp(-dt * 0.64)
    side = Math.sign(side) * Math.min(Math.abs(side), room * 2.88)

    // Keep both the fish and the path back to the original retrieve line in
    // open water. Slide along a bank and let the sideways impulse dissipate.
    const next = alongLine(origin, mark.angle, span, side, this.waters.openWater)
    if (next) {
      this.distance = d
      if (Math.hypot(next.x - this.bob.x, next.z - this.bob.z) > 0.001)
        this.bearing = Math.atan2(next.z - this.bob.z, next.x - this.bob.x)
      this.bob = next
    } else this.speed = 0
    this.progress =
      this.distance <= mark.span - length + 0.00001 ? 1 : cap((mark.span - this.distance) / length)
  }
  tick(dt, biteGrace = 0) {
    if (this.remote?.tick(dt)) return
    this.age += dt
    this.time += dt
    const t = this.time
    if (this.state === 'aim') this.power = 0.5 - 0.5 * Math.cos(2.25 * t)
    if (this.state === 'ground' && t > 0.82) this.lose('Mồi vướng bờ hoặc đá · Đang thu dây')
    if (this.state === 'wait' && t > this.wait) this.set('bite')
    else if (this.state === 'bite' && t > 1.68 - 0.092 * this.prize.fish.grade + biteGrace)
      this.lose('Cá đã nhả mồi')
    else if (this.state === 'fight') {
      const { fish, size } = this.prize
      const force = fish.grade * 0.145 + size * 0.19
      this.fight(dt, force)
      if (this.strain >= 1) this.lose('Đứt dây! Nhả tay khi kim tới màu vàng')
      else if (this.slack > 0.94) this.lose('Chùng dây quá lâu, cá đã tuột')
      else if (this.progress >= 1) {
        this.set('caught')
        this.held = false
      }
    } else if (this.state === 'caught' && t > 0.94) this.set('show')
    else if (this.state === 'miss' && t > 1.6) this.again()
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
    if (storage) data = JSON.parse(storage.getItem(slot))
  } catch {}
  const book = { rod: rods[data?.rod]?.id ?? 0, fish: {} }
  for (const { id } of species) {
    const r = data?.fish?.[id]
    if (r?.count > 0 && Number.isFinite(r.cm) && Number.isFinite(r.kg)) book.fish[id] = r
  }
  // V1 only stored the record for each species. Keep the actual measured
  // fish once, never synthesize copies for earlier catches of unknown size.
  const catches = []
  const measured = new Set()
  for (const row of Array.isArray(data?.catches) ? data.catches : []) {
    if (!Array.isArray(row)) continue
    const [id, cm, kg] = row
    if (
      !Number.isInteger(id) ||
      !species[id] ||
      !book.fish[id] ||
      !Number.isFinite(cm) ||
      cm <= 0 ||
      !Number.isFinite(kg) ||
      kg < 0
    )
      continue
    measured.add(id)
    catches.push({ fish: species[id], cm, kg })
  }
  for (const fish of species) {
    const best = book.fish[fish.id]
    if (best && !measured.has(fish.id)) catches.push({ fish, cm: best.cm, kg: best.kg })
  }
  const save = () => {
    if (!storage) return
    try {
      storage.setItem(
        slot,
        JSON.stringify({
          ...book,
          catches: catches.map(({ fish, cm, kg }) => [fish.id, cm, kg]),
        })
      )
    } catch {}
  }
  return {
    ...tackleBag(book, catches, save),
    land({ fish, cm, kg }) {
      catches.push({ fish, cm, kg })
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

export function tackleBag(book = { rod: 0, fish: {} }, catches = [], save = () => {}) {
  return {
    book,
    catches,
    held: null,
    equip(id) {
      if (!rods[id]) return
      book.rod = id
      this.held = { rod: rods[id] }
      save()
    },
    show(prize) {
      if (catches.includes(prize)) this.held = { prize }
    },
    putAway() {
      this.held = null
    },
  }
}
