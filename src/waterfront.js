import { coast, decks, pond, fountain, river, onLand } from './town.js'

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
        span: distance - 2.16,
        water: p === pond ? 'Hồ cá koi' : 'Đài Cá Voi',
        side: 0.32,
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
        depth: -0.406,
        side: 0,
        water: Math.abs(tz - river.z) < 7.3 ? 'Sông Ngân' : 'Vịnh Bông',
      }
    }
}
export function cast(plaza) {
  const line = plaza.fishing
  if (!line) {
    if (!plaza.bank || !plaza.hero.on || plaza.hero.punch > 0 || plaza.door) return
    const spot = plaza.bank
    plaza.stop()
    const f = plaza.hero
    plaza.orbit = spot.angle + Math.PI + (spot.raised ? 0.84 : 0.51)
    plaza.pitchGoal = spot.raised ? 0.47 : 0.21
    f.a = spot.angle
    f.run = 0
    f.steps = null
    plaza.fishing = {
      ...spot,
      hook: 'wait',
      hookTime: 0,
      rare: Math.random() < 0.23,
      wait: 1.9 + Math.random() * 2.85,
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
export function tickLine(plaza, dt) {
  const line = plaza.fishing
  line.hookTime += dt
  if (line.hook === 'wait' && line.hookTime >= line.wait) {
    line.hook = 'bite'
    line.hookTime = 0
    plaza.sound = 'bite'
  } else if (line.hook === 'bite' && line.hookTime > (line.rare ? 0.83 : 1.23)) {
    line.hook = 'miss'
    line.hookTime = 0
    plaza.sound = 'miss'
  } else if ((line.hook === 'caught' || line.hook === 'miss') && line.hookTime > 1.6) plaza.stop()
}
