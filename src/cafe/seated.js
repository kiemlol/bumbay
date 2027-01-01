import { remotePose } from '../playmates.js'
import { sleepPose, clearSleep } from '../sleep.js'
import { mountPhone } from '../phone/rig.js'
import { gait } from '../balance.js'
import * as T from 'three'
import { actor, plazaSize } from '../actors.js'
import { sit } from '../motion.js'
import { reach } from '../limbs.js'
import { chair } from './plan.js'
import { antics, faceDust } from './playthings.js'
import { reaction } from './props.js'
import { handFan } from './deal.js'

const { PI, sin, cos, exp } = Math
const { clamp } = T.MathUtils
const necks = new WeakMap()

// The plush head and torso share one skin. Cull only the region above the
// neck seam in the wearer's view. Keep the original skin weights, morphs,
// skeleton and surface attributes. Other guests share the untouched index.
export function belowNeck(geometry) {
  if (necks.has(geometry)) return necks.get(geometry)
  const body = new T.BufferGeometry()
  body.attributes = { ...geometry.attributes }
  body.morphAttributes = geometry.morphAttributes
  body.morphTargetsRelative = geometry.morphTargetsRelative
  const pos = geometry.attributes.position,
    index = geometry.index
  // Round the last few rings into the collar. A hard cut would expose
  // the inside of the torso and the seat at a steep viewing angle.
  const collar = pos.clone(),
    normal = geometry.attributes.normal.clone()
  body.setAttribute('position', collar)
  body.setAttribute('normal', normal)
  const nap = geometry.attributes.nap.clone()
  body.setAttribute('nap', nap)
  const v = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y < 0.545 || y > 0.83) continue
    const k = clamp((y - 0.545) / 0.156, 0, 1)
    const squeeze = cos((k * PI) / 2)
    const x = pos.getX(i) * squeeze,
      z = pos.getZ(i) * squeeze
    const h = 0.545 + 0.13 * sin((k * PI) / 2)
    collar.setXYZ(i, x, h, z)
    nap.setXYZ(i, x, h, z)
    v.set(x, 0.36 + 0.7 * k, z).normalize()
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  const ids = []
  for (let i = 0; i < (index?.count ?? pos.count); i += 3) {
    const a = index ? index.getX(i) : i,
      b = index ? index.getX(i + 1) : i + 1,
      c = index ? index.getX(i + 2) : i + 2
    if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) < 0.765) ids.push(a, b, c)
  }
  body.setIndex(ids)
  necks.set(geometry, body)
  return body
}

export function guest(crew, scene, id, shop) {
  const a = actor(crew, scene, id)
  const handset = mountPhone()
  const lightning = new T.Sprite(shop.flash)
  lightning.position.set(0, 1.65, 0)
  a.root.add(lightning)
  const fan = handFan(a.root, shop)
  const skin = a.parts.Tummy.children.find((m) => m.isMesh),
    whole = skin.geometry
  const f = { x: 0, y: 0, z: 0, a: 0, i: id, vx: 0, vz: 0, walk: 0, run: 0, punch: 0 }
  const target = new T.Vector3(),
    tossTo = new T.Vector3(),
    head = new T.Vector3()
  const dust = faceDust(skin)
  const right = new T.Vector3(),
    left = new T.Vector3()
  let walking = false
  let yaw = 0,
    pitch = 0,
    ocular = 0,
    anticipation = 0
  function pose(p, idx, t, time, dt, now, self, gaze, motion, selected, page, local) {
    const seated = idx >= 0,
      pos = seated ? chair(idx, p.chair) : p
    const moving = !seated && walking && a.root.visible && dt > 0
    const k = self || !moving ? 1 : 1 - exp(-dt * 24)
    walking = !seated
    const x = f.x,
      z = f.z
    f.x += (pos.x - f.x) * k
    f.z += (pos.z - f.z) * k
    f.a += Math.atan2(sin(pos.a - f.a), cos(pos.a - f.a)) * k
    const lastY = f.y
    f.y = seated ? 0.606 : pos.y || 0
    f.vy = moving ? clamp((f.y - lastY) / dt, -10, 10) : 0
    f.vx = moving ? clamp((f.x - x) / dt, -8, 8) : 0
    f.vz = moving ? clamp((f.z - z) / dt, -8, 8) : 0
    f.on = seated || f.y === 0
    if (!moving) {
      f.steps = null
      f.run = f.walk = 0
    } else {
      f.sprinting = Math.hypot(f.vx, f.vz) > 7.5
      gait(f, f.x - x, f.z - z, dt, plazaSize(false))
    }
    const poseState = seated && reaction(t, p, now)
    const fp = seated && self && t.phase !== 'choose' && !poseState.watch && !local?.overview
    const action = (!seated && p.swing) || 0
    f.punch = Math.abs(action)
    f.hand = action < 0 ? -1 : 1
    if (local && !seated) {
      for (const key of ['flip', 'balloon', 'reaction', 'down', 'heavy', 'hit', 'impactAngle'])
        f[key] = local.hero[key]
    } else remotePose(f, seated ? null : p, dt)
    f.dance = seated ? null : local?.hero?.dance || (p.dance ? { age: p.dance[0], weight: p.dance[1] } : null)
    a.pose(f, time, dt, true, p)
    a.root.scale.setScalar(plazaSize(false))
    const trick = seated && antics(t, p, now)
    dust(trick)
    a.parts.Face.visible = !fp
    skin.geometry = fp ? belowNeck(whole) : whole
    lightning.visible = false
    a.model.visible = true
    if (seated) {
      a.shade.visible = a.shoe.visible = false
      sit(a, time)
      const { toss, catchCard, age, kind } = motion
      anticipation += ((t.preparing?.id === p.id ? 0.41 : 0) - anticipation) * (1 - exp(-dt * 14))
      const lift = Math.max(anticipation, motion.lift)
      const { slump, recoil, lift: holding, snip, focus, age: seconds, since } = poseState
      const pan =
        t.pan?.target === p.id ? Math.max(0, 1 - Math.abs((now - t.pan.at) * 0.001 - 0.74) * 4.6) : 0
      const daze = (!fp && trick?.daze) || 0
      const spin = (trick?.age || 0) * 8.4
      const shock = kind === 'shock' && age < 1.26 ? sin(age * 47) * 0.11 : 0
      const wave = t.wave?.id === p.id ? sin(PI * clamp((now - t.wave.at) / 1150, 0, 1)) : 0
      if (shock) {
        lightning.visible = !fp
        const size = 4.1 + 0.3 * cos(age * 32)
        lightning.scale.set(size * (sin(age * 17) > 0 ? 1 : -1), size, 1)
      }
      if (kind === 'cloak' && !fp) a.model.visible = age > 0.96 || age < 0.25
      const blend = 1 - exp(-dt * (self ? 39 : 9))
      const cutter = focus && t.seats.find((q) => q.id === focus)
      const relative = cutter ? (cutter.chair - p.chair + 6) % 6 : 0
      // Keep eye contact when the server changes from the reveal to the cut.
      const watching =
        relative && !p.out
          ? t.stage === 'wire'
            ? T.MathUtils.smoothstep(seconds, 0.8, 1.65)
            : 1 - T.MathUtils.smoothstep(seconds, 2.9, 3.77)
          : 0
      const attention = holding || watching
      const glance = holding ? -0.02 : ((relative - 3) * PI) / 6
      yaw += (T.MathUtils.lerp(gaze?.look || 0, glance, attention) - yaw) * blend
      pitch += (T.MathUtils.lerp(gaze?.tilt || 0, holding ? 0.1 : -0.245, attention) - pitch) * blend
      if (p.out) yaw = pitch = 0
      // Turn at the neck. Let the eyes travel the remainder of a downward
      // glance without folding the muzzle all the way through the chest.
      const nod = pitch * 0.34
      const fall = slump + 0.27 * recoil
      const rebound = since > 0 ? Math.sin(12 * since) * Math.exp(-since * 3.3) : 0
      a.pivot.rotation.set(
        -0.223 +
          0.035 * toss +
          0.08 * holding -
          0.53 * fall -
          0.41 * recoil +
          0.09 * rebound +
          0.17 * pan -
          (fp ? 0 : 0.19 * (trick?.kick || 0)),
        0.08 * slump,
        (fp ? 0 : shock - 0.1 * wave) - 0.13 * slump + 0.12 * rebound
      )
      a.pivot.position.y += 0.1 * recoil - 0.11 * slump - 0.085 * pan
      a.pivot.position.z += 0.33 * slump
      // Counter the seated lean before yaw, so turning to a neighbour
      // rotates about the room's vertical axis and keeps the horizon level.
      a.parts.Face.rotation.set(0.223, yaw, 0, 'XYZ')
      a.parts.Face.rotateX(nod - 0.43 * slump - 0.23 * recoil + 0.26 * pan)
      a.parts.Face.rotation.z -= 0.32 * slump
      if (daze) {
        a.parts.Face.rotateY(0.39 * daze * sin(spin))
        a.parts.Face.rotateX(0.22 * daze * cos(spin))
        a.parts.Face.rotateZ(0.31 * daze * sin(spin + 0.67))
      }
      ocular = 0.622 + pitch - nod
      const playing = p.count > 0 || toss || lift || catchCard
      const lap = T.MathUtils.smoothstep(pitch, 0.41, 1.02)
      for (const s of [-1, 1]) {
        const throwing = s === -1 ? toss : 0,
          windup = s === -1 ? lift : 0,
          greet = s === 1 ? wave : 0
        const span = p.count <= 1 ? 0.314 : 0.38 + 0.061 * Math.min(3, p.count - 2)
        target.set(
          s *
            (span +
              0.075 * lap +
              0.25 * greet -
              0.2 * throwing -
              (span - 0.22) * windup +
              (s === 1 ? 0.085 * (toss + lift) : 0)),
          0.817 + 0.16 * lap + 0.54 * throwing + 0.31 * windup + 1.06 * greet + 0.145 * catchCard,
          0.719 + 0.32 * throwing - 0.035 * windup - 0.4 * greet - 0.06 * catchCard
        )
        if (!playing && !greet) target.set(s * 0.746, 0.58, 0.46)
        if (s === -1 && trick?.take) {
          const { load, pitch, aim, take } = trick
          // Present the toy over the rim, wind up, then release towards
          // the chosen chair. Both cameras use the same arm and grip.
          tossTo.set(-0.33 - 0.43 * load, 1.08 + 0.59 * load, 1.08 - 1.16 * load)
          tossTo.x += pitch * (0.51 + 0.86 * sin(aim))
          tossTo.y -= 0.42 * pitch
          tossTo.z += pitch * (0.35 + 0.89 * cos(aim))
          target.lerp(tossTo, take)
        }
        if (holding) {
          const tool = s === 1
          target.x += ((tool ? 0.52 - 0.13 * snip : -0.335) - target.x) * holding
          target.y += ((tool ? 1.068 - 0.08 * snip : 1) - target.y) * holding
          target.z += ((tool ? 0.85 + 0.09 * snip : 0.94) - target.z) * holding
        }
        if (since >= 0) {
          const release = T.MathUtils.smoothstep(since, 0.12, 0.83)
          target.set(
            s * (0.69 + 0.21 * recoil),
            0.72 + 1.11 * recoil - 0.59 * release,
            0.7 - 1.19 * release + 0.06 * s
          )
        }
        reach(a, s, target, undefined, { fixedShoulder: true })
        // Bring the shoulder socket forward in its seam as the forearm
        // rests on the wooden rim. Both links keep their original lengths.
        if (playing || holding) {
          const socket = a.parts['Arm' + s].position
          socket.z += 0.15 * (1 - 0.75 * greet)
          socket.y -= 0.025 * (1 - greet)
        }
        const leg = a.parts['Leg' + s]
        leg.rotation.x += 0.92 * slump - recoil * (s > 0 ? 0.66 : 0.29)
        leg.rotation.y += s * (0.21 + 0.16 * slump)
        leg.position.z += 0.12
        leg.position.y += 0.045
      }
    } else anticipation = yaw = pitch = 0
    if (seated) {
      handset.hide()
      local?.device.clear()
    } else if (local) local.device.pose(a, local.phone, time, dt)
    else handset.pose(a, p, time, dt)
    sleepPose(a, !self && gaze?.sleeping, dt, seated)
    a.skin()
    if (seated) {
      a.parts.Eyes.getWorldPosition(head)
      head.x -= sin(f.a) * 0.52
      head.z -= cos(f.a) * 0.52
      a.parts['Paw-1'].getWorldPosition(right)
      a.parts.Paw1.getWorldPosition(left)
      if (poseState.lift > 0.08 || p.out) fan.hide()
      else fan.arrange(p, t, fp, selected, page, motion, right, left, dt, trick?.take)
    } else fan.hide()
    return f
  }
  function eyes(camera) {
    a.parts.Eyes.getWorldPosition(camera.position)
    // The seated plush squashes along one axis. Compose the rotations
    // without the shear this introduces into the skinned world matrix.
    camera.quaternion.identity()
    for (let node = a.parts.Face; node; node = node.parent) camera.quaternion.premultiply(node.quaternion)
    camera.rotateX(ocular)
    camera.rotateY(PI)
  }
  return {
    id,
    pose,
    eyes,
    actor: a,
    head,
    right,
    left,
    fan,
    hide: () => {
      dust(null)
      handset.hide()
      clearSleep(a)
      a.hide()
    },
  }
}
