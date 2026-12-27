import { coast, decks, pond, fountain, river, onLand, seaLevel, obstacles } from './town.js'

import { ramp, gait } from './balance.js'

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k
// Choose open water from the actual shoreline, including a cast from a deck.
// Pools have a different surface height and a short cast to clear the masonry.
export function fishingSpot(x, z) {
  for (const [p, rx, rz, y] of [
    [pond, 5.52, 4.35, 0.09],
    [fountain, 3.53, 3.53, 0.81],
  ]) {
    const dx = p.x - x,
      dz = p.z - z
    const distance = Math.hypot(dx, dz)
    if (distance > 0 && distance - distance / Math.hypot(dx / rx, dz / rz) < 3.22)
      return {
        angle: Math.atan2(dx, dz),
        depth: y,
        span: distance - (p === pond ? 1.26 : 1.16),
        water: p === pond ? 'Hồ cá koi' : 'Đài Cá Voi',
        side: 0,
      }
  }
  const above = decks.find((d) => z <= d.start && z >= d.end && Math.abs(x - d.x) <= d.half)
  if (!above && coast(x, z) < -3.85) return
  const normal = above ? Math.sign(x - above.x) || 1 : coast(x + 0.25, z) - coast(x - 0.25, z)
  const along = above ? 0 : coast(x, z + 0.25) - coast(x, z - 0.25)
  const heading = Math.atan2(normal, along)
  // At a bridgehead a perpendicular throw can land back on the bank.
  // Fan out over the water, first at normal reach, then on a longer line.
  const preferred = above ? above.half - Math.abs(x - above.x) + 5.4 : 6.69
  for (const span of [preferred, 9.86, 12.14])
    for (const off of [
      0, 0.25, -0.25, 0.48, -0.48, 0.69, -0.69, 0.89, -0.89, 1.07, -1.07, 1.31, -1.31, 1.56, -1.56,
    ]) {
      const angle = heading + off
      const tx = x + Math.sin(angle) * span,
        tz = z + Math.cos(angle) * span
      if (
        coast(tx, tz) < 1.36 ||
        onLand(tx, tz) ||
        decks.some((d) => tz <= d.start + 0.33 && tz >= d.end - 0.33 && Math.abs(tx - d.x) < d.half + 0.85)
      )
        continue
      return {
        angle,
        span,
        raised: !!above,
        depth: seaLevel + 0.045,
        side: 0,
        water: Math.abs(tz - river.z) < river.half ? 'Sông Ngân' : 'Vịnh Bông',
      }
    }
}
// Pick a clear shoulder once, before casting. Do not hide scenery or
// re-aim during play. A drag always gives the view back to the player.
function castView(f, spot) {
  const back = spot.angle + Math.PI
  const sweep = spot.raised ? 0.38 : 0.23
  const near = obstacles.filter(
    (o) => o.height > 1.7 && Math.abs(o.x - f.x) < o.w + 15 && Math.abs(o.z - f.z) < o.d + 15
  )
  for (const offset of [sweep, 0.12, 0.04, 0.43, -sweep, -0.1, 0.54, -0.54, 0]) {
    const yaw = back + offset
    const x = Math.sin(yaw),
      z = Math.cos(yaw)
    let clear = true
    for (const o of near) {
      const dx = o.x - f.x,
        dz = o.z - f.z
      const reach = dx * x + dz * z
      const wide = Math.abs(z) * o.halfWidth + Math.abs(x) * o.halfDepth
      const front = reach - Math.abs(x) * o.halfWidth - Math.abs(z) * o.halfDepth
      if (
        reach > 0 &&
        front < 14 &&
        o.height > 1 + Math.max(0, front) * 0.77 &&
        Math.abs(dx * z - dz * x) < wide + 0.93
      ) {
        clear = false
        break
      }
    }
    if (clear) return yaw
  }
  return back + sweep
}
export function cast(plaza) {
  const line = plaza.fishing
  if (!line) {
    if (
      plaza.stowing ||
      plaza.active >= 0 ||
      !plaza.bank ||
      !plaza.hero.on ||
      plaza.hero.punch > 0 ||
      plaza.door
    )
      return
    const spot = plaza.bank
    plaza.stop()
    const f = plaza.hero
    plaza.fishing = {
      ...spot,
      session: {},
      x: f.x,
      z: f.z,
      entry: f.a,
      age: 0,
      weight: 0,
      frame: 0,
      view: plaza.orbit,
      pitch: plaza.pitchGoal,
      viewGoal: castView(f, spot),
      hook: 'wait',
      hookTime: 0,
      rare: Math.random() < 0.23,
      wait: 2.35 + Math.random() * 2.85,
    }
    plaza.sound = 'go'
  } else if (line.hook === 'bite' || line.hook === 'wait') {
    const won = line.hook === 'bite'
    line.hook = won ? 'caught' : 'miss'
    line.hookTime = 0
    if (won) plaza.catchCount++
    plaza.sound = won ? 'goal' : 'miss'
  }
}
// Remain in the same animated/physical rig. The camera and the hand blend
// have separate envelopes so a player can walk while winding in the line.
export function stow(plaza) {
  const line = plaza.fishing
  if (!line) return
  plaza.stowing = {
    ...line,
    elapsed: 0,
    fromWeight: line.weight,
    fromFrame: line.frame,
    returnView: plaza.orbit,
    returnPitch: plaza.pitchGoal,
  }
  plaza.fishing = null
}
export function tickStow(plaza, dt) {
  const l = plaza.stowing
  if (!l) return
  const a = (l.elapsed += dt)
  l.frame = l.fromFrame * (1 - ramp(a, 0, 0.59))
  l.weight = l.fromWeight * (1 - ramp(a, 0.13, 0.58))
  if (!l.manual) {
    plaza.orbit = turn(l.returnView, l.view, ramp(a, 0, 0.54))
    plaza.pitchGoal = l.returnPitch + (l.pitch - l.returnPitch) * ramp(a, 0, 0.54)
  }
  if (a >= 0.6) plaza.stowing = null
}
export function tickLine(plaza, dt) {
  const line = plaza.fishing
  const a = (line.age += dt)
  const hero = plaza.hero
  hero.a = turn(line.entry, line.angle, ramp(a, 0, 0.47))
  gait(hero, 0, 0, dt, 1.118)
  line.weight = ramp(a, 0.035, 0.45)
  line.frame = ramp(a, 0, 0.65)
  if (!line.manual) {
    plaza.orbit = turn(line.view, line.viewGoal, line.frame)
    plaza.pitchGoal = line.pitch + ((line.raised ? 0.47 : 0.346) - line.pitch) * line.frame
  }
  line.hookTime += dt
  if (line.hook === 'wait' && line.hookTime >= line.wait) {
    line.hook = 'bite'
    line.hookTime = 0
    plaza.sound = 'bite'
  } else if (line.hook === 'bite' && line.hookTime > (line.rare ? 0.83 : 1.23)) {
    line.hook = 'miss'
    line.hookTime = 0
    plaza.sound = 'miss'
  } else if ((line.hook === 'caught' || line.hook === 'miss') && line.hookTime > 1.01) plaza.stop()
}
