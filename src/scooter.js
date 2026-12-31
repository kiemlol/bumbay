import { blocked, deckHeight, clearance, obstacles, garageStop } from './town.js'

// The asset is in metres. Distances and speeds in the simulation are in
// plaza units, including the spacing between contacts on arched bridges.
export const bikeScale = 2.05
// Stable IDs preserve SH and Dream saves, camera presets and passenger slots.
export const manta = 4
export const isCar = (kind) => garageModels[kind]?.car === true
export const garageModels = [
  { name: 'SH 150i', tab: 'SH', paint: '#f8fafb', file: './sh.bin?v=10-ride' },
  { name: 'Dream II', tab: 'Dream', paint: '#9c2750', file: './dream.bin?v=dream1' },
  { name: 'Satria F150', tab: 'Satria', paint: '#272732', file: './satria.bin?v=sport1' },
  { name: 'Lime R', tab: 'Lime R', paint: '#ceff04', file: './lime.bin?v=sport1' },
  { car: true, name: 'Obsidian Manta', tab: 'Manta', paint: '#974cca', file: './manta.bin?v=sport1' },
  { car: true, name: 'Sóng Xanh', tab: 'Sóng', paint: '#0bc4be', file: './roadster.bin?v=bay1' },
  { car: true, name: 'Safari Nắng', tab: 'Safari', paint: '#ff762c', file: './safari.bin?v=bay1' },
  {
    name: 'Satria Hải Lam',
    tab: 'Hải Lam',
    paint: '#267dff',
    base: 2,
    finishes: {
      'Smoke black pearl': 0x084abd,
      Graphite: 0x1561d7,
      'Graphite bevel': 0x5fa5ff,
      'Signal red': 0xffbd28,
      'Platinum script': 0xffedca,
      'Anodised cyan': 0xfdac20,
    },
  },
  {
    name: 'Lime R San Hô',
    tab: 'San Hô',
    paint: '#ff4569',
    base: 3,
    finishes: {
      'Racing lime': 0xff234d,
      'Acid yellow': 0xff4c63,
      'Volt bevel': 0xff9c9a,
      'Anodised cyan': 0xffbc48,
      Piping: 0xff6453,
    },
  },
]
for (const edition of garageModels) if (edition.base != null) edition.file = garageModels[edition.base].file
export const carSeat = { x: 0, y: 0.388, z: -0.145 }
const carAxle = 0.97 * bikeScale
const carTrack = 0.654 * bikeScale
const carRadius = 0.267 * bikeScale
export const bikeView = { rear: 0, overhead: 1, first: 2 }
export const speedKmh = (bike) => Math.round(Math.abs(bike.speed) * 3.6)
// Pelvis anchors relative to the centre of the model, in asset metres.
export const riderSeat = { x: 0, y: 0.967, z: -0.092 }
export const pillionSeat = { x: -0.008, y: 1.029, z: -0.61 }
export const axle = 0.674 * bikeScale
const radius = 0.3 * bikeScale
const { cos, sin, abs, PI } = Math
const angle = (a) => Math.atan2(sin(a), cos(a))
const approach = (a, b, step) => a + Math.sign(b - a) * Math.min(abs(a - b), step)

// Match the compact chassis while reserving room for the unscaled
// characters. blocked() already includes the pedestrian radius.
const wheelProbes = [-0.876, -0.674, -0.34, 0, 0.34, 0.674, 0.847].map((d) => d * bikeScale)
const bars = 0.327 * bikeScale
const hands = 0.305 * bikeScale
const pillionZ = pillionSeat.z * bikeScale
const pillionX = pillionSeat.x * bikeScale
// Sample from the wing and slicks to the diffuser, inside the pedestrian
// padding already in blocked(). Include ends, also when reversing diagonally.
const carProbes = [
  [-1.41, 0.48],
  [-1.1, 0.66],
  [-0.8, 0.66],
  [-0.48, 0.49],
  [-0.18, 0.58],
  [0.14, 0.58],
  [0.45, 0.46],
  [0.82, 0.66],
  [1.11, 0.66],
  [1.45, 0.57],
].flatMap(([d, w]) => [-1, -0.5, 0, 0.5, 1].map((i) => [d * bikeScale, w * i * bikeScale]))
carProbes.push([1.56 * bikeScale, 0])
// Only interpolated samples in the server sweep need a small allowance for
// quantisation between physics steps. Driving and both endpoints use zero.
export function bikeFits(x, z, a, tandem, kind = 0, inset = 0) {
  const s = sin(a),
    c = cos(a)
  if (isCar(kind)) {
    for (const [d, w] of carProbes)
      if (blocked(x + d * s + w * c, z + d * c - w * s, 0.054 - inset)) return false
    return true
  }
  for (const d of wheelProbes) {
    if (blocked(x + d * s, z + d * c, (abs(d) > axle ? 0 : clearance) - inset)) return false
  }
  const handleX = x + bars * s,
    handleZ = z + bars * c
  if (
    blocked(handleX + hands * c, handleZ - hands * s, -inset) ||
    blocked(handleX - hands * c, handleZ + hands * s, -inset)
  )
    return false
  // The passenger leans over the left side of the seat.
  const shoulder = pillionX + 1.06,
    along = pillionZ + 0.23
  return !tandem || !blocked(x + along * s + shoulder * c, z + along * c - shoulder * s, 0.29 - inset)
}

// Stay on the same side of fences and shorelines when making space.
// Search headings before moving the origin, then try a short clear path.
export function parkingSpace(h, heading, tandem, kind) {
  function tryAt(x, z) {
    let fallback
    for (const offset of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
      const a = heading + (offset * PI) / 6
      if (!bikeFits(x, z, a, tandem, kind)) continue
      fallback ??= { x, z, a }
      // Prefer a stretch of open road when starting next to a railing.
      let d = 0.5
      for (; d <= 10; d += 0.5) if (!bikeFits(x + d * sin(a), z + d * cos(a), a, tandem, kind)) break
      if (d > 10) return { x, z, a }
    }
    return fallback
  }
  // Deliveries leave from the clear lane between the two streetlamps.
  // A car at the shop threshold would hide the rear camera in a lamp post.
  const entrance = garageStop.at
  if (Math.hypot(h.x - entrance.x, h.z - entrance.z) < 1.5) {
    const x = entrance.x - 4
    const a = cos(heading) > 0 ? 0 : PI
    if (bikeFits(x, entrance.z, a, tandem, kind)) return { x, z: entrance.z, a }
  }
  const here = tryAt(h.x, h.z)
  if (here) return here
  for (let step = 1; step <= 9; step++) {
    for (let i = 0; i < 12; i++) {
      const x = 0.43 * sin((i * PI) / 6),
        z = 0.43 * cos((i * PI) / 6)
      let j = 1
      for (; j <= step; j++) if (blocked(h.x + j * x, h.z + j * z)) break
      if (j <= step) continue
      const spot = tryAt(h.x + step * x, h.z + step * z)
      if (spot) return spot
    }
  }
}

// Zero means one rider. A second seat refers to a specific roster slot,
// never a second copy of the driver.
export function mount(g, passenger = 0, kind = 0) {
  const h = g.hero
  if (
    !Number.isInteger(kind) ||
    !garageModels[kind] ||
    (isCar(kind) && passenger !== 0) ||
    !Number.isInteger(passenger) ||
    passenger < 0 ||
    passenger > g.friends.length ||
    !h.on ||
    h.tumble ||
    h.flip ||
    g.swim ||
    g.bike ||
    g.fishing ||
    g.stowing ||
    g.overview ||
    g.active >= 0 ||
    g.door ||
    g.exitTime > 0
  )
    return false
  const spot = parkingSpace(h, g.viewAngle + PI, passenger > 0, kind)
  if (!spot) return false
  g.stop()
  g.contact = g.bank = null
  g.spot = -1
  g.queued = 0
  g.moved = true
  Object.assign(h, spot, {
    steps: null,
    palm: null,
    preload: 0,
    walk: 0,
    run: 0,
    vy: 0,
    punch: 0,
    wallX: 0,
    wallZ: 0,
  })
  h.ground = h.y = deckHeight(h.x, h.z)
  g.camX = g.prevCamX = h.x
  g.camZ = g.prevCamZ = h.z
  g.bike = {
    kind,
    passenger,
    speed: 0,
    roll: 0,
    differential: isCar(kind) ? [0, 0, 0, 0] : undefined,
    steer: 0,
    lean: 0,
    compression: 0,
    brake: false,
    obstructed: false,
    oldOrbit: g.orbit,
    oldPitch: g.pitchGoal,
  }
  if (passenger) {
    const f = g.friends[passenger - 1]
    Object.assign(f, {
      steps: null,
      walk: 0,
      run: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      hit: 0,
      stun: 0,
      down: 0,
      offsetX: 0,
      offsetZ: 0,
      glance: 0,
      spin: 0,
      tumble: null,
      on: true,
      pause: 0,
      returning: false,
      passSide: 0,
    })
    f.contacts.length = 0
    carry(g)
  }
  setBikeView(g, bikeView.rear)
  return true
}

function carry(g) {
  const f = g.friends[g.bike.passenger - 1]
  if (!f) return
  const { x, z, a } = g.hero
  f.x = x + pillionZ * sin(a) + pillionX * cos(a)
  f.z = z + pillionZ * cos(a) - pillionX * sin(a)
  f.a = a
  f.ground = f.y = deckHeight(f.x, f.z)
}

// Drop the actual companion off nearby. Resume the ordinary short stroll
// here rather than pulling them back through the river to the old square.
function alight(g, f) {
  const h = g.hero
  let best,
    score = -1
  for (const offset of [PI / 2, -PI / 2, PI, 0, PI * 0.75, -PI * 0.75, PI * 0.25, -PI * 0.25]) {
    const a = h.a + offset
    const x = h.x + 2.65 * sin(a),
      z = h.z + 2.65 * cos(a)
    if (blocked(x, z) || blocked((x + h.x) / 2, (z + h.z) / 2)) continue
    const separation = Math.min(
      2.25,
      ...g.friends.filter((o) => o !== f).map((o) => Math.hypot(o.x - x, o.z - z))
    )
    if (separation > score) {
      best = { x, z, a: a + PI }
      score = separation
    }
  }
  // Wheel positions are always guaranteed clear, even in a narrow alley.
  best ??= { x: h.x - axle * sin(h.a), z: h.z - axle * cos(h.a), a: h.a }
  Object.assign(f, best)
  f.stroll = best
  f.ground = f.y = deckHeight(f.x, f.z)
}

export function dismount(g) {
  if (g.bike.passenger) alight(g, g.friends[g.bike.passenger - 1])
  g.orbit = g.bike.oldOrbit
  g.pitch = g.pitchGoal = g.bike.oldPitch
  g.bike = null
  const h = g.hero
  h.vx = h.vz = 0
  h.ground = h.y = deckHeight(h.x, h.z)
}

export function setBikeView(g, index = (g.bike.view + 1) % 3) {
  const b = g.bike
  // Cut to and from the cockpit. A continuous orbit would pass through
  // the passenger and the driver's head. Ease between the exterior views.
  const cut = b.view === undefined || b.view === bikeView.first || index === bikeView.first
  b.view = index
  b.look = 0
  g.orbit = angle(g.hero.a + PI)
  g.pitchGoal = [0.272, 1.29, 0.41][index]
  if (cut) {
    g.viewAngle = g.orbit
    g.pitch = g.pitchGoal
    b.elevation = Number(index === bikeView.overhead)
    b.clearPitch = undefined
  }
}

// Swiping adjusts the current view relative to the handlebars. Steering
// still works, and the next camera press continues the three-view cycle.
export function lookAroundBike(g, yaw, pitch) {
  const b = g.bike
  const first = b.view === bikeView.first
  b.look = first ? Math.max(-1.24, Math.min(1.24, yaw)) : yaw
  g.pitchGoal = Math.min(first ? 0.94 : 1.45, Math.max(first ? -0.16 : 0.045, pitch))
}
// Average each axle across its two contact patches, then fit an inclined
// plane. Bank is from terrain alone, never the motorcycle's steering lean.
export function wheelPlane(x, z, a, kind = 0) {
  if (isCar(kind)) {
    const s = sin(a),
      c = cos(a)
    const at = (d, w) => deckHeight(x + d * s + w * c, z + d * c - w * s)
    const fl = at(carAxle, carTrack),
      fr = at(carAxle, -carTrack)
    const rl = at(-carAxle, carTrack),
      rr = at(-carAxle, -carTrack)
    const tilt = Math.atan2(rl + rr - fl - fr, 4 * carAxle)
    const bank = Math.atan2(fl + rl - fr - rr, 4 * carTrack)
    return { tilt, bank, height: (fl + fr + rl + rr) * 0.25 + carRadius * (1 - cos(tilt) * cos(bank)) }
  }
  const dx = sin(a) * axle,
    dz = cos(a) * axle
  const front = deckHeight(x + dx, z + dz),
    rear = deckHeight(x - dx, z - dz)
  const tilt = Math.atan2(rear - front, 2 * axle)
  return { tilt, height: (front + rear) * 0.5 + radius * (1 - cos(tilt)) }
}

export function drive(g, input, dt) {
  const b = g.bike,
    h = g.hero
  g.time += dt
  const car = isCar(b.kind)
  const lever = input.z || 0
  const throttle = input.jump ? 1 : Math.max(-lever, 0)
  const reverse = lever > 0 && !throttle
  const brake = !!input.hit || (reverse && b.speed > 0) || (throttle > 0 && b.speed < 0)
  const target = brake ? 0 : reverse ? -5.4 * lever : throttle * (input.sprint || input.dash ? 21 : 16)
  const before = b.speed
  const velocity = approach(before, target, dt * (brake ? 32 : target ? (b.kind === 1 ? 10.5 : 11.5) : 8.7))
  const bar = -(input.x || 0)
  const damp = 1 - Math.exp(-dt * 11)
  b.steer += (bar * (b.kind === 1 ? 0.385 : 0.36) - b.steer) * damp
  // Steering at rest turns the front pair only. Integrate curvature with
  // signed road speed so reverse follows the same arc in the opposite direction.
  const turn = car
    ? (Math.tan(b.steer) * velocity) / (2 * carAxle)
    : b.steer * (velocity < -0.01 ? -1 : 1) * (4.2 + Math.min(1, abs(velocity) / 10))
  const initial = h.a
  const heading = angle(h.a + turn * dt)
  const step = velocity * dt
  const tandem = !!b.passenger
  // Resolve rotation and translation independently so the rider can
  // steer away while braking and reverse out of a dead end.
  if (bikeFits(h.x, h.z, heading, tandem, b.kind)) h.a = heading
  const dx = sin(h.a) * step,
    dz = cos(h.a) * step
  b.obstructed = !!step && !bikeFits(h.x + dx, h.z + dz, h.a, tandem, b.kind)
  b.speed = b.obstructed ? 0 : velocity
  b.brake = !!brake || b.obstructed
  const dip = b.brake ? 0.07 * Math.min(1, abs(before) * 0.26) : -0.025 * Math.sign(velocity - before)
  b.compression += (dip - b.compression) * damp
  b.lean += ((car ? 0 : -0.48) * b.steer * Math.min(1, abs(b.speed) / 13) - b.lean) * damp
  if (!b.obstructed) {
    if (car && step && initial !== h.a) {
      // Integrate each tyre's own arc. The outside slicks travel farther,
      // even when reversing. Keep the accumulated offset on straight roads.
      const curvature = angle(h.a - initial) / step
      for (let i = 0; i < 4; i++) {
        const travel = 1 + (i % 2 ? carTrack : -carTrack) * curvature
        const factor = i < 2 ? Math.hypot(travel, 2 * carAxle * curvature) : travel
        b.differential[i] = (b.differential[i] + (step * (factor - 1)) / carRadius) % (2 * PI)
      }
    }
    h.x += dx
    h.z += dz
    b.roll = (b.roll + step / (car ? carRadius : radius)) % (2 * PI)
    h.y = h.ground = deckHeight(h.x, h.z)
  }
  carry(g)
  g.camX = h.x
  g.camZ = h.z
  g.orbit = angle(h.a + PI + b.look)
  g.viewAngle =
    b.view === bikeView.first
      ? g.orbit
      : angle(g.viewAngle + angle(g.orbit - g.viewAngle) * (1 - Math.exp(-dt * 6)))
  const ease = 1 - Math.exp(-dt * 7)
  g.pitch += (g.pitchGoal - g.pitch) * ease
  b.elevation += (Number(b.view === bikeView.overhead) - b.elevation) * ease
}

// Raise the riding camera when its sightline crosses a tree, arch or
// facade. Keep the whole vehicle in frame and the pedestrian view intact.
export function roadPitch(hero, yaw, span, targetY, desired) {
  if (desired >= 1.19) return desired
  const sx = sin(yaw),
    sz = cos(yaw)
  let pitch = desired
  for (const o of obstacles) {
    const u = o.x - hero.x,
      v = o.z - hero.z
    const height = o.deck?.crown ? 9 + o.deck.crown : o.height
    if (height < targetY - 0.5 || abs(u) > span + o.w || abs(v) > span + o.d) continue
    const side = abs(u * sz - v * sx)
    const across = o.halfWidth * abs(sz) + o.halfDepth * abs(sx)
    if (side > across + 1) continue
    const d = u * sx + v * sz
    const reach = o.halfWidth * abs(sx) + o.halfDepth * abs(sz)
    if (d + reach < 1 || d - reach > span) continue
    // Slab intersection, including long thin railings at oblique angles.
    let near = 1,
      far = span
    for (const [delta, dir, r] of [
      [u, sx, o.halfWidth + 0.36],
      [v, sz, o.halfDepth + 0.36],
    ]) {
      if (abs(dir) < 1e-6) {
        if (abs(delta) > r) far = 0
        continue
      }
      near = Math.max(near, delta / dir - r / abs(dir))
      far = Math.min(far, delta / dir + r / abs(dir))
    }
    if (near > far) continue
    pitch = Math.max(pitch, Math.min(Math.atan2(height + 0.55 - targetY, near), Math.acos(near / span)))
  }
  return Math.min(1.19, pitch)
}

export function frameBike(camera, plaza, chassis, walking, delta) {
  const { hero, bike: b, viewAngle: yaw } = plaza
  const car = isCar(b.kind)
  if (b.view === bikeView.first) {
    // Eye level over the saddle. Leave space below the horizon for the
    // mirrors and instrument cluster on the compact, short-reach SH.
    const setback = 0.13 + 0.51 * walking.mobile
    const pitch = plaza.pitch + 0.16 * (1 - walking.mobile) + chassis.rotation.x
    camera.position
      .set(0, car ? 2.39 : 3.7, -setback - (car ? 0.29 : 0))
      .applyQuaternion(chassis.quaternion)
      .add(chassis.position)
    camera.rotation.set(-pitch, yaw, -b.lean * 0.28, 'YXZ')
    camera.fov = 90
    return
  }
  const span = walking.distance * (1 + 0.1 * b.elevation)
  const y = hero.ground + (car ? 1.68 : 2.78)
  const goal = roadPitch(hero, yaw, span, y, plaza.pitch)
  b.clearPitch ??= goal
  b.clearPitch += (goal - b.clearPitch) * (1 - Math.exp(-delta * (goal > b.clearPitch ? 12 : 5)))
  const pitch = Math.max(plaza.pitch, b.clearPitch)
  const reach = cos(pitch) * span
  camera.fov = walking.fov
  camera.position.set(hero.x + sin(yaw) * reach, y + sin(pitch) * span, hero.z + cos(yaw) * reach)
  camera.lookAt(hero.x, y, hero.z)
}
