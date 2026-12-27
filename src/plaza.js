import { aimPalm, gait, withinSwing } from './balance.js'
import { contact, preload, extension, topple, stepTumble } from './impact.js'
// Positions of the nine entrances on the promenade. Gameplay indices refer to modes in rules.js.
export const pads = [
  { x: 0, z: -4.68, tone: '#ffae16', ink: '#f17912' },
  { x: -5.72, z: -2.05, tone: '#38de88', ink: '#05a96d' },
  { x: -17.5, z: -3.65, tone: '#ffcc22', ink: '#ed8211' },
  { x: 12.25, z: -2.05, tone: '#29dfeb', ink: '#0a9ac2' },
  { x: 17.5, z: -3.65, tone: '#ff6d57', ink: '#f23530' },
  { x: 22.75, z: -2.05, tone: '#b6ed32', ink: '#4ead42' },
  { x: 5.72, z: -2.05, tone: '#8f7aff', ink: '#6751f0' },
  { x: -22.75, z: -2.05, tone: '#38d7ff', ink: '#1588de' },
  { x: -12.25, z: -2.05, tone: '#ff80ba', ink: '#ee4393' },
]
export const bounds = { x: 42, minZ: -27, maxZ: 16 }
export const limit = (v, a, b) => Math.min(b, Math.max(a, v))
export const places = [
  {
    id: 'well',
    name: 'Giếng cầu duyên',
    label: 'Thả đồng xu',
    icon: 'heart',
    x: -15,
    z: -21.5,
    offset: 3,
    h: 5,
  },
  {
    id: 'ride',
    name: 'Đu quay hoa',
    label: 'Lên đu quay',
    icon: 'ferris-wheel',
    x: 31,
    z: -16,
    offset: 6.5,
    h: 8.1,
  },
  {
    id: 'bench',
    name: 'Ghế anh đào',
    label: 'Ngồi nghỉ',
    icon: 'armchair',
    x: -10.8,
    z: -6.84,
    offset: 1.74,
    h: 2.28,
  },
  { id: 'pond', name: 'Hồ cá koi', label: 'Cho cá ăn', icon: 'fish', x: -31, z: -15, offset: 5.42, h: 2.47 },
  {
    id: 'bell',
    name: 'Đền chuông gió',
    label: 'Rung chuông',
    icon: 'bell',
    x: 0,
    z: -29,
    offset: 4.3,
    h: 6.4,
  },
  { id: 'drum', name: 'Trống lễ hội', label: 'Gõ trống', icon: 'drum', x: 15, z: -21, offset: 2.82, h: 4.25 },
  {
    id: 'bench',
    name: 'Ghế phố trà',
    label: 'Ngồi nghỉ',
    icon: 'armchair',
    x: 10.8,
    z: -6.84,
    offset: 1.74,
    h: 2.28,
  },
]
export const obstacles = []
const wall = (x, z, w, d, halfWidth = w) =>
  obstacles.push({ x, z, w: w + 0.59, d: d + 0.54, halfWidth, halfDepth: d })
for (const s of [-1, 1]) {
  // The route planner leaves a margin for the overhang. The solid
  // timber wall itself is 6.43 m across (craft.stall).
  for (const x of [10.8, 19.1]) wall(s * x, -12.6, 3.3, 2.96, 6.43 / 2)
  for (const x of [7, 15, 23.2, 37]) wall(s * x, -8, 1, 1)
  wall(3.91 * s, -11, 0.89, 0.89)
  for (const x of [6.6, 24, 38]) wall(s * x, -23, 1.1, 1.18)
  for (const x of [9.8, 23.5, 34]) wall(s * x, 10.5, 1.29, 1.32)
  wall(10.8 * s, -6.84, 2.06, 0.73)
  for (const x of [5.26, 25.3]) wall(s * x, -7.07, 0.52, 0.52)
}
wall(-15, -21.5, 1.86, 1.87)
wall(31, -16, 5.27, 5.23)
wall(-31, -15, 5.72, 4.4)
wall(15, -21, 1.89, 1.64)
wall(0, -29, 5, 3.4)
const blocked = (x, z) => obstacles.some((b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.d)
const clampX = (x) => limit(x, -bounds.x, bounds.x)
const clampZ = (z) => limit(z, bounds.minZ, bounds.maxZ)
const length = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const pass = (a, b) => {
  const n = Math.ceil(length(a, b) * 8)
  for (let i = 1; i <= n; i++)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
  return true
}
// Walk the shortest clear sight lines of a grid path. The same collision
// volumes are used for manual movement, path planning and arrival.
function route(a, b) {
  if (!blocked(b.x, b.z) && pass(a, b)) return [b]
  const options = new Map(),
    open = []
  function add(x, z, from) {
    if (x !== clampX(x) || z !== clampZ(z) || blocked(x, z)) return
    const key = z * 100 + x
    if (options.has(key)) return
    const p = { x, z, from }
    options.set(key, p)
    open.push(p)
  }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const x = Math.round(a.x) + i,
        z = Math.round(a.z) + j
      if (pass(a, { x, z })) add(x, z, null)
    }
  let best = null
  for (let i = 0; i < open.length; i++) {
    const p = open[i]
    if (!best || length(p, b) < length(best, b)) best = p
    if (length(p, b) < 1.5 && pass(p, b)) {
      best = { ...b, from: p }
      break
    }
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      add(p.x + x, p.z + z, p)
  }
  const path = []
  for (let p = best; p; p = p.from) path.unshift(p)
  const result = []
  while (path.length) {
    let i = path.length - 1
    while (i > 0 && !pass(a, path[i])) i--
    a = path[i]
    result.push({ x: a.x, z: a.z })
    path.splice(0, i + 1)
  }
  return result
}
const angle = (n) => Math.atan2(Math.sin(n), Math.cos(n))
const blank = () => ({
  hand: -1,
  contacts: [],
  jumpDelay: 0,
  preload: 0,
  stagger: 0,
  punch: 0,
  x: 0,
  z: 5,
  y: 0,
  a: 0,
  i: 0,
  vx: 0,
  vz: 0,
  vy: 0,
  walk: 0,
  steps: null,
  palm: null,
  reaction: null,
  glance: 0,
  run: 0,
  sprinting: false,
  wallX: 0,
  wallZ: 0,
  on: true,
})
export class Plaza {
  constructor() {
    this.hero = blank()
    this.reset()
  }
  reset(pad = -1) {
    const p = pads[pad]
    Object.assign(this.hero, blank(), p ? { x: p.x, z: p.z + 7.17 } : null)
    this.prevCamX = this.camX = this.hero.x
    this.prevCamZ = this.camZ = this.hero.z
    this.near = -1
    this.route = []
    this.progress = 0
    this.destination = -1
    this.moved = false
    this.active = this.tour = this.spot = -1
    this.elapsed = 0
    this.serial = 0
    this.seatView = 0
    this.exitSeat = -1
    this.exitTime = 0
    this.time = this.nextPunch = 0
    this.queued = 0
    this.contact = this.sound = null
    this.friends = [-1, 1, 1].map((side, i) => ({
      ...blank(),
      i: i + 1,
      x: side * (i === 2 ? 15 : 3.35),
      z: i === 0 ? 3.83 : i === 1 ? 4.34 : 2.34,
      a: -side * 1.14,
      stun: 0,
      hit: 0,
      down: 0,
      offsetX: 0,
      offsetZ: 0,
      pause: 0,
      combo: 0,
      lastHit: -1,
      tumble: null,
      cycle: (i + 1) * 1.57,
    }))
  }
  explore(i) {
    const p = places[i]
    this.walkTo(p.x, p.z + p.offset)
    this.tour = i
  }
  use() {
    if (this.active >= 0) {
      this.stop()
      return
    }
    if (this.spot >= 0) this.explore(this.spot)
  }
  stop() {
    if (places[this.active]?.id === 'bench') {
      this.exitSeat = this.active
      this.exitTime = 0.42 * Math.min(1, this.elapsed / 0.46)
    }
    this.active = this.tour = -1
    this.elapsed = 0
    this.route = []
    this.destination = -1
    this.hero.vx = this.hero.vz = 0
    this.hero.sprinting = false
    this.progress = 0
    this.near = -1
  }
  walkTo(x, z, target = -1) {
    this.stop()
    this.destination = target
    this.route = route(this.hero, { x: clampX(x), z: clampZ(z) })
  }
  visit(i) {
    this.walkTo(pads[i].x, pads[i].z, i)
  }
  // Playful sparring in the plaza. A single buffered input permits
  // rapid alternating taps without storing a long queue of later hits.
  spar(input, dt) {
    const h = this.hero
    this.time += dt
    for (const f of [h, ...this.friends]) f.contacts.length = 0
    stepTumble(h, dt)
    const active = this.active >= 0 || this.tour >= 0 || this.destination >= 0 || this.exitTime > 0
    if (active) {
      h.punch = this.queued = 0
      this.contact = null
    }
    if (this.contact) aimPalm(h, this.contact)
    if (!h.punch) h.palm = null
    const before = h.punch
    h.punch = Math.max(0, h.punch - dt / 0.326)
    if (this.contact && before > 1 - extension && h.punch <= 1 - extension) {
      const f = this.contact
      this.contact = null
      if (Math.hypot(f.x - h.x, f.z - h.z) < 2.34 && h.y < 1.16 && withinSwing(h, h.palm)) {
        const angle = Math.atan2(f.x - h.x, f.z - h.z)
        f.impactAngle = angle
        f.combo = this.time - f.lastHit < 0.56 ? (f.combo % 3) + 1 : 1
        f.lastHit = this.time
        f.heavy = f.combo === 3
        if (f.heavy || f.tumble) topple(f, false, f.heavy ? 0.86 : 0.43)
        contact(
          f,
          'punch',
          angle,
          f.heavy ? 6.34 : f.combo === 2 ? 4.29 : 3.29,
          1.455 + 0.117 * h.hand,
          h.hand,
          0.16,
          h.palm
        )
        contact(h, 'recoil', angle + Math.PI, f.heavy ? 1.67 : 1, 1.46, h.hand)
        f.spin = h.hand * (f.heavy ? 0.23 : 0.128)
        f.pause = f.heavy ? 0.82 : 0.61
        const shove = f.heavy ? 2.53 : f.combo === 2 ? 3.27 : 2.58
        f.vx = Math.sin(angle) * shove
        f.vz = Math.cos(angle) * shove
        f.vy = f.heavy ? 4.03 : f.combo === 2 ? 1.85 : 0.92
        f.on = false
        f.hit = 1
        f.stun = 0.241
        this.sound = 'hit'
      }
    }
    let near,
      range = 2.23
    for (const f of this.friends) {
      // Finish the exchange in place, then resume the interrupted stroll.
      stepTumble(f, dt)
      f.spin = (f.spin || 0) * Math.exp(-dt * 12)
      f.pause = Math.max(0, f.pause - dt)
      const oldX = f.x,
        oldZ = f.z
      if (!f.pause && !f.tumble) f.cycle += dt * 0.51
      const side = f.i === 1 ? -1 : 1,
        cycle = f.cycle
      f.hit = Math.max(0, f.hit - dt * 4.8)
      f.stun = Math.max(0, f.stun - dt)
      f.down += (Number(f.stun > 0.144) * 0.5 - f.down) * Math.min(1, dt * 18)
      const drag = Math.exp(-dt * (f.tumble && f.physical ? (f.on ? 4 : 0.14) : 8))
      f.vx *= drag
      f.vz *= drag
      f.offsetX = (f.offsetX + f.vx * dt) * Math.exp(-dt * 9.0)
      f.offsetZ = (f.offsetZ + f.vz * dt) * Math.exp(-dt * 9.0)
      f.vy -= dt * 19
      f.y = Math.max(0, f.y + dt * f.vy)
      f.on = f.y === 0
      if (f.on && f.vy < -1.7) contact(f, 'floor', 0, -f.vy, 0.1, 0, 20)
      if (f.on) f.vy = 0
      const x = side * (f.i === 3 ? 15 : 3.66) + 0.65 * Math.sin(cycle)
      const z = (f.i === 1 ? 3.79 : f.i === 2 ? 4.37 : 2.27) + 0.5 * Math.cos(cycle)
      const dx = x - h.x,
        dz = z - h.z,
        d = Math.hypot(dx, dz)
      // A visitor pushed past the centre of its patrol must pass around
      // the runner. Projecting the patrol radius through zero used to flip
      // the goal by 4.2 m in a single tick, right through both dolls.
      const rx = f.x - h.x,
        rz = f.z - h.z
      const span = Math.hypot(rx, rz)
      let tx = x,
        tz = z
      if (d < 2.103 || span < 2.103) {
        const current = Math.atan2(rx, rz)
        const target = d > 0.001 ? Math.atan2(dx, dz) : current
        const around = angle(target - current)
        const speed = Math.hypot(h.vx, h.vz)
        const closing = (h.vx * rx + h.vz * rz) / Math.max(0.001, span)
        // Let a light contact land. When the player keeps running, take a
        // sidestep and keep that side while the two centres pass each other.
        if (!f.passSide && closing > 3.4 && span < 2.04) {
          f.passSide = Math.sign(rx * h.vz - rz * h.vx) || side
        }
        if (speed < 1 || span > 2.3) f.passSide = 0
        const turn =
          f.passSide && closing > 0 ? f.passSide * Math.min(0.86, 0.114 * speed) : limit(around, -0.56, 0.56)
        const a = current + turn
        const range = Math.max(d, 2.103)
        tx = h.x + Math.sin(a) * range
        tz = h.z + Math.cos(a) * range
      } else f.passSide = 0
      const weight = 1 - Math.exp(-dt * 12)
      if (f.tumble && f.physical) {
        // Keep the patrol and player-separation attractors off the fallen body.
        f.x += f.vx * dt
        f.z += f.vz * dt
        f.returning = true
        f.offsetX = f.offsetZ = 0
      } else {
        const ex = tx + f.offsetX - f.x,
          ez = tz + f.offsetZ - f.z
        const follow = f.returning
          ? Math.min(weight, (2.92 * dt) / Math.max(0.001, Math.hypot(ex, ez)))
          : weight
        const rate = Math.min(follow, (8.7 * dt) / Math.max(0.001, Math.hypot(ex, ez)))
        f.x += ex * rate
        f.z += ez * rate
        if (Math.hypot(ex, ez) < 0.09) f.returning = false
        // If a shoulder check blocks this step, shorten the patrol command
        // at the actual centre of support. Never drive the visitor through
        // the player to reach the other side of the patrol circle.
        if (f.physical?.active && !f.pause && !f.hit && !f.returning) {
          const { Tummy, Pelvis } = f.physical.bodies
          const px = f.x - (0.47 * Tummy.p.x + 0.53 * Pelvis.p.x)
          const pz = f.z - (0.47 * Tummy.p.z + 0.53 * Pelvis.p.z)
          const gap = Math.hypot(px, pz)
          if (gap > 0.34) {
            const back = Math.min(gap - 0.34, dt * 11) / gap
            f.x -= px * back
            f.z -= pz * back
          }
        }
      }
      gait(f, f.x - oldX, f.z - oldZ, dt, 0.94)
      const glance = angle(Math.atan2(h.x - f.x, h.z - f.z) - f.a)
      const lookAtPlayer = d < 5.35 && d > 2.66 && Math.abs(glance) < 1.47
      f.glance += ((lookAtPlayer ? glance * 0.39 : 0) - f.glance) * weight
      if (!f.tumble)
        f.a = f.returning
          ? Math.atan2(f.x - oldX, f.z - oldZ)
          : d < 2.66
            ? Math.atan2(h.x - f.x, h.z - f.z)
            : -side * 0.91 + Math.sin(cycle) * 0.22
      const gap = Math.hypot(f.x - h.x, f.z - h.z)
      if (gap < range) {
        range = gap
        near = f
      }
    }
    if (active) return
    this.queued = input.tap ? 0.17 : Math.max(0, this.queued - dt)
    if ((input.hit || this.queued) && this.time >= this.nextPunch) {
      this.nextPunch = this.time + 0.309
      this.queued = 0
      h.hand = -h.hand
      h.punch = 1
      this.contact = near
      h.palm = null
      aimPalm(h, near)
      if (near) {
        h.a = Math.atan2(near.x - h.x, near.z - h.z)
        near.pause = Math.max(near.pause, 0.14)
      } else this.sound = 'miss'
    }
  }
  cameraAt(alpha = 1) {
    return [
      this.prevCamX + alpha * (this.camX - this.prevCamX),
      this.prevCamZ + alpha * (this.camZ - this.prevCamZ),
    ]
  }
  step(input, dt) {
    this.prevCamX = this.camX
    this.prevCamZ = this.camZ
    const h = this.hero
    let dx = input.x || 0,
      dz = input.z || 0
    if ((dx || dz || input.jump) && (this.route.length || this.active >= 0 || this.destination >= 0))
      this.stop()
    this.exitTime = Math.max(0, this.exitTime - dt)
    this.spar(input, dt)
    if (this.active >= 0) {
      this.elapsed += dt
      this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 9))
      this.camZ += (h.z - this.camZ) * (1 - Math.exp(-dt * 9))
      const p = places[this.active]
      h.a = p.id === 'bench' || p.id === 'ride' ? 0 : Math.PI
      h.run = 0
      if (this.elapsed > 5.7 && !['ride', 'bench'].includes(p.id)) this.stop()
      return -1
    }
    while (this.route.length) {
      const dest = this.route[0]
      dx = dest.x - h.x
      dz = dest.z - h.z
      if (Math.hypot(dx, dz) > 0.012) break
      this.route.shift()
      dx = dz = 0
      if (!this.route.length && this.tour !== -1 && h.on) {
        this.seatView = 0
        this.active = this.tour
        this.serial++
        this.tour = -1
        this.elapsed = 0
        h.vx = h.vz = 0
      }
    }
    const d = Math.hypot(dx, dz)
    h.sprinting = !this.route.length && d > 0.04 && !!(input.sprint || input.dash) && (h.on || h.sprinting)
    const speed = this.route.length ? Math.min(13.5, d / dt) : (h.sprinting ? 9 : 6.4) * Math.min(1, d)
    if (d) {
      this.moved = true
      if (!this.contact && h.punch < 0.56) h.a += angle(Math.atan2(dx, dz) - h.a) * (1 - Math.exp(-dt * 17))
    }
    const cutting = dx * h.vx + dz * h.vz < -0.35
    const response = !h.on ? 8.37 : cutting ? 10.6 : d ? 13.45 : 13.97
    const accel = this.route.length || this.tour >= 0 ? 1 : 1 - Math.exp(-dt * response)
    h.vx += ((d ? (dx * speed) / d : 0) - h.vx) * accel
    h.vz += ((d ? (dz * speed) / d : 0) - h.vz) * accel
    if (Math.abs(h.vx) < 0.006) h.vx = 0
    if (Math.abs(h.vz) < 0.006) h.vz = 0
    const ox = h.x,
      oz = h.z
    let x = clampX(h.x + h.vx * dt),
      z = clampZ(h.z + h.vz * dt)
    // Keep steering live along the tangent and back out of a contact. If
    // the physical centre cannot follow (e.g. a pin in a corner), don't
    // let the stick, foot targets and camera keep advancing through it.
    let constrained = false
    if (!this.route.length && h.physical?.active && h.on && !h.punch) {
      const { Tummy, Pelvis } = h.physical.bodies
      const rx = ox - (Tummy.p.x * 0.47 + Pelvis.p.x * 0.53)
      const rz = oz - (Tummy.p.z * 0.47 + Pelvis.p.z * 0.53)
      const gap = Math.hypot(rx, rz)
      const limit = 0.64 * h.physical.size
      if (gap > limit - 0.16) {
        const outward = ((x - ox) * rx + (z - oz) * rz) / gap
        const blockedStep = Math.max(0, outward - Math.max(0, limit - gap))
        if (blockedStep > 0) {
          x = clampX(x - (rx * blockedStep) / gap)
          z = clampZ(z - (rz * blockedStep) / gap)
          constrained = true
        }
      }
    }
    if (!blocked(x, z)) {
      h.x = x
      h.z = z
    } else if (!blocked(x, h.z)) h.x = x
    else if (!blocked(h.x, z)) h.z = z
    this.spot = places.findIndex((p) => length(h, { x: p.x, z: p.z + p.offset }) < 2.38)
    gait(h, h.x - ox, h.z - oz, dt, 1.118)
    // Transfer only the blocked component, once per impact. Continuous
    // stick pressure must not feed the tangential speed back into the wall.
    const wallX = !constrained && !this.route.length && ox === h.x ? Math.sign(h.vx) : 0
    const wallZ = !constrained && !this.route.length && oz === h.z ? Math.sign(h.vz) : 0
    const nx = wallX && wallX !== h.wallX ? -h.vx : 0
    const nz = wallZ && wallZ !== h.wallZ ? -h.vz : 0
    const incoming = Math.hypot(nx, nz)
    if (incoming > 1.3) contact(h, 'wall', Math.atan2(nx, nz), incoming, 1.39)
    if (wallX) h.vx = 0
    if (wallZ) h.vz = 0
    // The rejected trial can leave up to one sprint tick of clearance.
    // Moving into that last sliver isn't a second impact. Re-arm only
    // after actually clearing the side, including sliding past a corner.
    const edgeX = h.x + 0.112 * h.wallX
    const edgeZ = h.z + 0.112 * h.wallZ
    h.wallX = wallX || (h.wallX && (blocked(edgeX, h.z) || edgeX !== clampX(edgeX)) ? h.wallX : 0)
    h.wallZ = wallZ || (h.wallZ && (blocked(h.x, edgeZ) || edgeZ !== clampZ(edgeZ)) ? h.wallZ : 0)
    if (preload(h, input.jump && h.on, dt)) {
      h.vy = 8.4
      h.on = false
    }
    h.vy -= dt * 23
    h.y = Math.max(0, h.y + h.vy * dt)
    if (!h.y) {
      if (h.vy < -1.6) contact(h, 'floor', 0, -h.vy, 0.1, 0, 20)
      h.vy = 0
      h.on = true
    }
    this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 8))
    this.camZ += (h.z - this.camZ) * (1 - Math.exp(-dt * 7))
    const near = pads.findIndex(
      (p, i) =>
        this.tour < 0 &&
        (this.destination < 0 || this.destination === i) &&
        Math.hypot(h.x - p.x, h.z - p.z) < 1.42
    )
    if (near < 0 && !this.route.length) this.destination = -1
    if (near !== this.near) {
      this.near = near
      this.progress = 0
    }
    if (near !== -1 && h.y < 0.4) {
      this.progress += dt / 0.23
      if (this.progress >= 1) return near
    }
    return -1
  }
}
