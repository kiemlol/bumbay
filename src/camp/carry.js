import { Vector3 } from 'three'
import { reach } from '../limbs.js'

const v = (x, y, z) => new Vector3(x, y, z)
const { cos, sin, PI, min } = Math
export const prizeWidth = (cm) => (cm >= 50 ? 2.23 + min(1, cm / 155) * 1.52 : 0.8 + cm * 0.013)

// Prop anchors are sampled after the walking rig and IK, in the same world
// space as the avatar. Only the arm holding a small prize leaves the gait.
export function carryPrize(actor, hero, pivot, fish, cm, t) {
  const big = cm >= 50
  const { min: lo, max: hi } = fish.geometry.boundingBox
  const scale = prizeWidth(cm) / (hi.x - lo.x)
  const g = hero.steps
  const step = (g?.weight || 0) * sin(g?.phase || 0)
  const breath = 0.028 * sin(t * 2.48)
  const place = (s) => {
    const target = big
      ? v(0.786 * s, 2.746 + breath + 0.034 * step * s, 0.368)
      : v(1.077, 1.964 + breath + 0.047 * step, 0.59 + 0.052 * step)
    const arm = actor.parts['Arm' + s]
    arm.parent.worldToLocal(actor.root.localToWorld(target))
    return reach(actor, s, target, undefined, { elbowPole: v(s, -0.17, 0.2) }).getWorldPosition(v())
  }
  pivot.position.copy(actor.root.position)
  pivot.rotation.y = actor.root.rotation.y
  fish.scale.setScalar(scale)
  const right = pivot.worldToLocal(place(1))
  if (big) {
    const left = pivot.worldToLocal(place(-1))
    const mid = left.clone().lerp(right, 0.5)
    const roll = Math.atan2(right.y - left.y, right.x - left.x)
    fish.rotation.set(0.042 * sin(3.7 * t), 0, roll + 0.021 * cos(3 * t))
    // Seat the belly on the palms. The lower bound includes trailing fins.
    const bottom = v((hi.x + lo.x) * 0.5, lo.y * 0.69, 0)
      .multiplyScalar(scale)
      .applyQuaternion(fish.quaternion)
    mid.y += 0.135
    fish.position.copy(mid).sub(bottom)
  } else {
    fish.rotation.set(0.029 * sin(4.2 * t), 0, -PI / 2 + 0.049 * cos(3.4 * t) + 0.073 * step)
    const cheek = v(-0.81, 0, 0).multiplyScalar(scale).applyQuaternion(fish.quaternion)
    right.z += 0.234 * actor.root.scale.z + min(0.168, hi.z * scale * 0.72)
    fish.position.copy(right).sub(cheek)
  }
}
