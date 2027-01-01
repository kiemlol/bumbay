import { Angler } from './camp/lake.js'
import {
  coast,
  decks,
  wharf,
  river,
  onLand,
  seaLevel,
  stationAt,
  obstacles,
  across,
  overDeck,
  riverDistance,
} from './town.js'

import { ramp, gait } from './balance.js'

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k
// Swimming still uses the shoreline normal on the bridges. The low
// harbour wharf remains a fishing location, separate from the crossings.
export function shoreline(x, z) {
  const above = decks.find((d) => overDeck(d, x, z))
  if (!above && coast(x, z) < -3.85) return
  const sign = above && (Math.sign(across(above, x, z)) || 1)
  const normal = above ? (above.east ? 0 : sign) : coast(x + 0.25, z) - coast(x - 0.25, z)
  const along = above ? (above.east ? -sign : 0) : coast(x, z + 0.25) - coast(x, z - 0.25)
  const heading = Math.atan2(normal, along)
  // At a bridgehead a perpendicular throw can land back on the bank.
  // Fan out over the water, first at normal reach, then on a longer line.
  const preferred = above ? above.half - Math.abs(across(above, x, z)) + 5.4 : 6.69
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
        decks.some((d) => {
          const t = stationAt(d, tx, tz)
          return t <= d.start + 0.33 && t >= d.end - 0.33 && Math.abs(across(d, tx, tz)) < d.half + 0.85
        })
      )
        continue
      return {
        bridge: !!above && above !== wharf,
        angle,
        span,
        raised: !!above,
        depth: seaLevel + 0.045,
        side: 0,
        water: riverDistance(tx, tz) > 0 ? 'Sông Ngân' : 'Vịnh Bông',
      }
    }
}
export function fishingSpot(x, z) {
  const spot = shoreline(x, z)
  return spot?.bridge ? undefined : spot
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
        o.height > 1 + Math.max(0, front) * 0.61 &&
        Math.abs(dx * z - dz * x) < wide + 1.91
      ) {
        clear = false
        break
      }
    }
    if (clear) return yaw
  }
  return back + sweep
}
// Find the first unobstructed stretch of water along the chosen bearing.
// Leave clearance to reel back to the shoreline or the edge of the wharf.
export function townWaters(spot) {
  const openWater = (x, z) =>
    coast(x, z) > 0.18 &&
    !decks.some((d) => {
      const t = stationAt(d, x, z)
      return t < d.start + 0.25 && t > d.end - 0.25 && Math.abs(across(d, x, z)) < d.half + 0.34
    })
  let last
  function lane(p, angle, rod) {
    if (last && last.angle === angle && last.rod === rod && last.x === p.x && last.z === p.z) return last
    const dx = Math.sin(angle),
      dz = Math.cos(angle)
    let first, end
    for (let i = 1; i <= rod.range * 20; i++) {
      const d = i / 20
      if (!openWater(p.x + d * dx, p.z + d * dz)) {
        if (first) break
      } else {
        first ??= d
        end = d
      }
    }
    const landing = Math.max(2.56, (first ?? rod.range) + 0.48)
    const start = Math.max(3.25, landing + 0.4)
    const usable = end - start > 0.19
    last = {
      x: p.x,
      z: p.z,
      angle,
      rod,
      usable,
      landing,
      start: usable ? start : 3.25,
      end: usable ? end - 0.09 : rod.range,
    }
    return last
  }
  function toss(p, angle, power, rod) {
    const { start, end } = lane(p, angle, rod)
    const span = start + power * (end - start)
    return { angle, span, x: p.x + span * Math.sin(angle), z: p.z + span * Math.cos(angle) }
  }
  function target(p, angle, power, rod) {
    const path = lane(p, angle, rod)
    if (!path.usable) return null
    const m = toss(p, angle, power, rod)
    const stream = riverDistance(m.x, m.z) > 0
    const area = m.span > 9 ? 3 : !stream ? 1 : m.z < river.z ? 2 : 0
    return { ...m, landing: path.landing, area, water: stream ? 'Sông Ngân' : 'Vịnh Bông' }
  }
  return { bank: () => !spot.bridge, heading: spot.angle, target, toss, openWater, lane }
}

export function cast(plaza) {
  if (!plaza.canCast()) return
  const spot = fishingSpot(plaza.hero.x, plaza.hero.z)
  if (!spot) return
  plaza.stop()
  const f = plaza.hero
  const line = new Angler(Math.random, townWaters(spot))
  Object.assign(line, spot, {
    rod: plaza.bag.held.rod,
    session: {},
    x: f.x,
    z: f.z,
    entry: f.a,
    weight: 0,
    frame: 0,
    view: plaza.orbit,
    pitch: plaza.pitchGoal,
    viewGoal: castView(f, spot),
  })
  line.set('ready')
  plaza.fishing = line
  plaza.sound = 'go'
}
// Remain in the same animated/physical rig. The camera and the hand blend
// have separate envelopes so a player can walk while winding in the line.
export function stow(plaza) {
  const line = plaza.fishing
  if (!line) return
  if (line.state === 'show') {
    plaza.fishing = null
    plaza.angling = null
    return
  }
  line.set('stow')
  plaza.stowing = Object.assign(line, {
    elapsed: 0,
    fromWeight: line.weight,
    fromFrame: line.frame,
    returnView: plaza.orbit,
    returnPitch: plaza.pitchGoal,
  })
  plaza.fishing = null
}
export function tickStow(plaza, dt) {
  const l = plaza.stowing
  if (!l) return
  const a = (l.elapsed += dt)
  l.time = a
  l.frame = l.fromFrame * (1 - ramp(a, 0, 0.59))
  l.weight = l.fromWeight * (1 - ramp(a, 0.13, 0.58))
  if (!l.manual) {
    plaza.orbit = turn(l.returnView, l.view, ramp(a, 0, 0.54))
    plaza.pitchGoal = l.returnPitch + (l.pitch - l.returnPitch) * ramp(a, 0, 0.54)
  }
  if (a >= 0.6) plaza.stowing = plaza.angling = null
}
export function tickLine(plaza, dt) {
  const line = plaza.fishing
  const previous = line.state
  line.tick(dt)
  if (previous !== 'caught' && line.state === 'caught') plaza.catchCount++
  const a = line.age
  const hero = plaza.hero
  hero.a = turn(line.entry, line.angle, ramp(a, 0, 0.73))
  gait(hero, 0, 0, dt, 1.118)
  line.weight = ramp(a, 0.035, 0.55)
  line.frame = ramp(a, 0, 0.65)
  if (!line.manual) {
    plaza.orbit = turn(line.view, line.viewGoal, line.frame)
    plaza.pitchGoal = line.pitch + ((line.raised ? 0.47 : 0.346) - line.pitch) * line.frame
  }
}
