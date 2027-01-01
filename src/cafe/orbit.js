import * as T from 'three'
import { chair } from './plan.js'
import { canTargetCat } from './survival.js'

const { sin, cos, PI } = Math
const { clamp, lerp } = T.MathUtils

// Spectator coordinates are local to the browser. They are never a pose.
export function dragOrbit(start, dx, dy, width, height) {
  return {
    yaw: start.yaw - (dx * 5.1) / width,
    pitch: clamp(start.pitch + (dy * 2.55) / height, -0.99, 0.3),
  }
}

export function tableView() {
  let bearing = 0,
    elevation = 0
  const focus = new T.Vector3()
  return (camera, center, seat, orbit, mode, dt, enter, zoom = 1) => {
    const yaw = ((seat?.chair || 0) * PI) / 3 + orbit.yaw
    const angle = clamp((mode === 'out' ? 1.255 : 1.05) + orbit.pitch, 0.26, 1.558)
    const k = enter ? 1 : 1 - Math.exp(-dt * 17)
    bearing += Math.atan2(sin(yaw - bearing), cos(yaw - bearing)) * k
    elevation = lerp(elevation, angle, k)
    // Pull back along the arc. Fit both dimensions, including the close
    // players and room for the mobile HUD at the top and bottom.
    const distance = lerp(10.1, 15.6, sin(elevation))
    const radius = distance * cos(elevation)
    const span = Math.max(11.35 / camera.aspect, 14.35)
    focus.set(center.x, 1.91, center.z)
    camera.position.set(
      center.x + radius * sin(bearing),
      focus.y + distance * sin(elevation),
      center.z + radius * cos(bearing)
    )
    camera.lookAt(focus)
    camera.fov = (360 / PI) * Math.atan((span * zoom) / (2 * distance))
  }
}

// Coarse head and torso volumes are stable even with different outfits.
// Use the closest surface, not the order the chairs joined the table.
export function pickPlayer(ray, table, index, guests, self, aiming) {
  const sphere = new T.Sphere(),
    hit = new T.Vector3()
  let nearest = Infinity,
    player
  for (const p of table.seats) {
    if (aiming === 'steal' && !canTargetCat(aiming, self, p)) continue
    if (p.out || p.wait || (!aiming && p.id === self)) continue
    const actor = guests.get(p.id)
    if (!actor) continue
    const seat = chair(index, p.chair)
    for (const head of [true, false]) {
      if (head) sphere.center.copy(actor.head)
      else sphere.center.set(seat.x, 1.88, seat.z)
      sphere.radius = head ? 1.03 : 0.88
      if (ray.intersectSphere(sphere, hit)) {
        const distance = ray.origin.distanceToSquared(hit)
        if (distance < nearest) {
          nearest = distance
          player = p.id
        }
      }
    }
  }
  return player
}
