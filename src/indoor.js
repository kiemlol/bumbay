import { clearPath, socialStep } from './playmates.js'
import { Plaza } from './plaza.js'
import { interrupt } from './combo.js'
import { sound } from './effects.js'

// Share the town's gesture clock, punch chain and jump physics. The room
// owns its path and collisions. Only roaming avatars participate in sparring.
export function indoorActions({ zone, yaw, roaming, cancel, phone, collide }) {
  const field = new Plaza()
  field.friends.length = 0
  field.phone = phone
  field.clearLine = (a, b) =>
    clearPath(a, b, (x, z) => {
      const q = collide({ x, z })
      return Math.hypot(q.x - x, q.z - z) < 0.035
    })
  const hero = field.hero
  function stop() {
    cancel()
    hero.approach = hero.balloon = hero.dance = null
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
    dance(air) {
      if (!roaming()) return
      cancel()
      field.viewAngle = yaw()
      field.dance(air)
    },
    animate(input, dt, ox = hero.x, oz = hero.z, auto = false) {
      if (!roaming()) {
        hero.approach = hero.balloon = hero.dance = null
        interrupt(hero)
        field.queued = 0
      } else {
        const flying = !!hero.balloon
        field.spar(input, dt)
        if (flying) return
        if (hero.roam) {
          if (hero.stun || hero.tumble) {
            hero.x = ox
            hero.z = oz
          }
          socialStep(field, ox, oz, dt, auto)
          collide(hero)
        }
        if (field.sound) {
          sound(field.sound)
          field.sound = null
        }
        if (input.jump && hero.on && !hero.flip && !hero.stun && !hero.tumble) {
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
