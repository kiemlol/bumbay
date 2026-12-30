import { Plaza } from './plaza.js'
import { interrupt } from './combo.js'
import { sound } from './effects.js'

// Share the town's gesture clock, punch chain and jump physics. The room
// owns its path and collisions. Online guests are never sparring NPCs.
export function indoorActions({ zone, yaw, roaming, cancel }) {
  const field = new Plaza()
  field.friends.length = 0
  const hero = field.hero
  function stop() {
    cancel()
    hero.dance = null
    interrupt(hero)
    hero.vx = hero.vz = field.queued = 0
  }
  const presence = () => ({ zone: zone(), hero })
  return {
    indoor: true,
    hero,
    presence,
    get roaming() {
      return roaming()
    },
    get yaw() {
      return yaw()
    },
    phoneArea: () => (roaming() ? { ...presence(), yaw: yaw(), stop } : null),
    dance() {
      if (!roaming()) return
      cancel()
      field.viewAngle = yaw()
      field.dance()
    },
    animate(input, dt) {
      if (!roaming()) {
        hero.dance = null
        interrupt(hero)
        field.queued = 0
      } else {
        field.spar(input, dt)
        if (field.sound) {
          sound(field.sound)
          field.sound = null
        }
        if (input.jump && hero.on && !hero.flip) {
          hero.vy = 8.4
          hero.on = false
          sound('jump')
        }
      }
      hero.vy -= 23 * dt
      hero.y = Math.max(0, hero.y + hero.vy * dt)
      if (!hero.y) {
        hero.vy = 0
        hero.on = true
      }
    },
  }
}
