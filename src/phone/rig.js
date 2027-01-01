import { flight } from '../balloon.js'
import { remotePose } from '../playmates.js'
import { sleepPose, clearSleep } from '../sleep.js'
import { selfiePass } from './selfie.js'
import * as T from 'three'
import { makePhone } from './handset.js'
import { reach } from '../limbs.js'
import { actor } from '../actors.js'
import { gait, ramp } from '../balance.js'
import { pets } from '../pets.js'
import { Plaza } from '../plaza.js'

const v = (...args) => new T.Vector3(...args)
const { sin, cos, exp, PI } = Math
const up = v(0, 1, 0)
const mix = T.MathUtils.lerp
const wrap = (x) => Math.atan2(sin(x), cos(x))
const fur = [
  0xfff3dd, 0xfcb6c8, 0x393341, 0xfff3d3, 0xfaf2d9, 0xffb665, 0x5b3735, 0x939aa6, 0xe6ba88, 0xa2b1d0,
  0x69bb81,
]
const lensMode = (s) => s.mode === 'selfie' || s.mode === 'rear'

// Use the same shoulder-local IK on the local rig and on visitors.
// +Z is the muzzle direction. The animal's right hand is on its -X side.
function attach(m, side, target, k, elbow) {
  const arm = m.parts['Arm' + side],
    palm = m.parts['Paw' + side]
  const world = m.root.localToWorld(target)
  if (k < 1) world.lerp(palm.getWorldPosition(v()), 1 - k)
  return reach(m, side, arm.parent.worldToLocal(world), undefined, { elbowPole: elbow })
}
const pointGeometry = new T.CapsuleGeometry(0.067, 1, 6, 12)
export function mountPhone() {
  const finger = new T.Mesh(pointGeometry, new T.MeshStandardMaterial({ roughness: 0.89 }))
  let handset,
    origin,
    style,
    opening = 0,
    extension = 0,
    selfie = 0,
    was,
    tapTime = -1
  function hide() {
    if (handset) {
      handset.root.visible = false
      handset.root.removeFromParent()
    }
    finger.visible = false
    finger.removeFromParent()
    opening = extension = selfie = 0
    was = undefined
    tapTime = -1
  }
  function pose(m, s, t, dt) {
    const active = !!s?.mode
    if (!active && !opening) return
    if (origin !== m.root || style !== (s?.finish ?? 0) || !handset?.root.parent) {
      handset?.root.removeFromParent()
      origin = m.root
      const finish = s?.finish ?? 0
      if (!handset || style !== finish) handset = makePhone(finish)
      style = finish
      origin.add(handset.root, finger)
      finger.material.color.setHex(fur[m.id])
      finger.name = 'Fingertip'
      opening = 0
    }
    const { root } = handset
    opening = T.MathUtils.clamp(opening + dt * (active ? 3.8 : -5), 0, 1)
    if (!opening) {
      hide()
      return
    }
    const k = ramp(opening)
    const looking = active && lensMode(s)
    const damp = 1 - exp(-12 * dt)
    extension = mix(extension, looking ? 1 : 0, damp)
    selfie = mix(selfie, s?.mode === 'selfie' ? 1 : 0, damp)
    if (was !== s?.tap) {
      tapTime = t
      was = s?.tap
    }
    const phase = t - tapTime
    const tap = phase < 0.36 ? sin((PI * phase) / 0.36) ** 2 : 0
    const browse = 1 - extension
    const breathing = sin(2.56 * t)
    const angle = Math.atan(s?.tilt || 0) * extension
    const lift = 0.017 * breathing - 0.014 * tap + 0.26 * angle
    // Allow the bill, trunk or the crocodile's upper jaw to pass above
    // the display without changing the animal's silhouette.
    const long = ramp(pets[m.id].snout, 0.7, 1.16)
    const clearance = m.id === 9 ? 0.19 : m.id === 10 ? 0.3 : 0.115 * long + 0.04
    m.pivot.rotation.x += k * (0.044 * browse - 0.042 * extension)
    const handle = v(
      -0.339 - 0.235 * extension - 0.143 * selfie - long * (0.076 + 0.13 * extension),
      1.34 + lift - 0.078 * long * browse + 0.392 * extension + 0.239 * selfie,
      0.808 + 0.222 * extension + clearance + 0.17 * Math.max(0, angle)
    )

    const right = attach(m, -1, handle, k, v(-0.72, -1, -0.06))
    const wrist = origin.worldToLocal(right.getWorldPosition(v()))
    // The phone rests against the lower corner of the paw. Rotate about
    // the actual grip, so raising the camera never leaves the phone behind.
    root.rotation.set(
      0.34 * browse + 0.073 - 0.082 * selfie + 0.012 * breathing - angle * (0.38 - 0.6 * selfie),
      -0.229 * browse - 0.295 * selfie,
      0.083 * browse - 0.047 * selfie + 0.03 * tap,
      'YXZ'
    )
    root.position.copy(wrist).add(v(0.134, 0.247, 0.106).applyQuaternion(root.quaternion))
    root.visible = true
    root.scale.setScalar(k)
    handset.update(s.record ? 'record' : s.mode)
    const press = v(0.037 + 0.096 * sin(t * 2.3), -0.045 + 0.142 * cos(2.19 * t), -0.026 - 0.107 * (1 - tap))
      .multiplyScalar(k)
      .applyQuaternion(root.quaternion)
      .add(root.position)
    const left = attach(m, 1, press.clone().add(v(0.338, -0.142, -0.184)), k * browse, v(0.74, -1, -0.07))
    finger.visible = k * browse > 0.68
    if (finger.visible) {
      const start = origin.worldToLocal(left.getWorldPosition(v()))
      const axis = press.clone().sub(start)
      // A rounded, tapered-looking fabric tip emerges directly from the
      // mitten. The cap touches the display at the peak of each input.
      const length = Math.max(0.01, axis.length() - 0.18)
      axis.normalize()
      finger.position.copy(start).addScaledVector(axis, 0.146 + length / 2)
      finger.quaternion.setFromUnitVectors(up, axis)
      finger.scale.set(1, length, 1).multiplyScalar(ramp(k * browse, 0.68, 1))
    }
    m.parts.Face.rotation.x +=
      k * ((0.234 - 0.136 * long) * browse + 0.037 * extension - 0.078 * selfie - 0.13 * angle)
    m.parts.Face.rotation.y -= k * (0.145 + 0.119 * selfie)
    return root
  }
  return { pose, hide }
}

function frame(camera, m, phone, s) {
  const a = m.root.rotation.y
  const target = v(0, 1.91, 0)
  if (s.inspect || !lensMode(s)) {
    const angle = a + s.orbit
    const radius = (camera.aspect < 0.86 ? 6.29 : 6.02) * (s.inspect ? s.dolly : 1)
    camera.fov = camera.aspect < 0.86 ? 54 : 43
    camera.position
      .copy(m.root.position)
      .add(v(sin(angle) * radius, 2.39 + (s.inspect ? s.elevation : 0), cos(angle) * radius))
    target.add(m.root.position)
    if (!s.inspect && camera.aspect > 1.25) target.add(v(cos(angle) * 1.29, 0, -sin(angle) * 1.29))
    camera.lookAt(target)
    return
  }
  const self = s.mode === 'selfie'
  phone.visible = false
  // Start on the matching physical lens. A virtual extension gives a usable
  // selfie framing around short arms, large muzzles and tall ears.
  const loc = phone.localToWorld(self ? v(0, 0.38, -0.033) : v(-0.133, 0.375, 0.065))
  const bump = pets[m.id].snout
  if (self) {
    const portrait = T.MathUtils.clamp((0.96 - camera.aspect) * 2, 0, 1)
    // Leave room for lateral ears on narrow viewports and upright ears
    // in landscape. Keep the lens on the same side as the physical grip.
    const ears = pets[m.id]
    const breadth =
      T.MathUtils.smoothstep(ears.earX, 0.55, 0.74) * (1 - T.MathUtils.smoothstep(camera.aspect, 1, 1.3))
    const height = T.MathUtils.smoothstep(ears.earY, 0.65, 0.93) * (1 - portrait)
    camera.fov = 52 + 20 * portrait + 7 * breadth + 9 * height
    target.set(
      0.028 - 0.06 * portrait - 0.135 * breadth,
      2.21 + 0.2 * portrait + 0.19 * height + s.tilt * 0.34,
      0.08
    )
    m.root.localToWorld(target)
    camera.position.copy(loc).add(v(sin(a), 0, cos(a)).multiplyScalar(1.13 + 0.82 * portrait + 0.56 * bump))
    camera.position.y += 0.43 + s.tilt * 1.34
    camera.lookAt(target)
  } else {
    camera.fov = camera.aspect < 0.85 ? 75 : 54
    camera.position.copy(loc)
    camera.lookAt(loc.clone().add(v(sin(a), s.tilt - 0.084, cos(a))))
  }
  camera.fov = (2 * Math.atan(Math.tan((camera.fov * PI) / 360) / s.zoom) * 180) / PI
}
// Match the same camera-space fog cutoff as the town. Keep a margin around
// hats, raised arms and tails, even when two players share a position.
export function visitorView() {
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    sphere = new T.Sphere(new T.Vector3(), 2.6)
  return (camera, fog, peers) => {
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (fog?.isFog && fog.far < camera.far) frustum.planes[4].constant -= camera.far - fog.far
    return peers.filter((p) => {
      sphere.center.set(p.x, p.y + 1.7, p.z)
      if (p.trick?.[0] === 1) {
        const { x, z, lift } = flight({ age: p.trick[1], release: p.trick[2] })
        sphere.center.x += x * cos(p.a) + z * sin(p.a)
        sphere.center.z += z * cos(p.a) - x * sin(p.a)
        sphere.center.y += lift
      }
      return frustum.intersectsSphere(sphere)
    })
  }
}
export function phoneRig(
  scene,
  crew,
  buildsPerFrame = globalThis.navigator?.maxTouchPoints > 0 ? 2 : Infinity,
  indoor = false
) {
  const inView = visitorView()
  const local = mountPhone()
  const selfie = selfiePass(scene)
  let localActor, phone
  // Rendering is culled by the camera. Contacts use the full room roster.
  const roster = new Map(),
    pool = new Map()
  function retire(id, g) {
    g.mount.hide()
    clearSleep(g.model)
    g.model.hide()
    const reuse = pool.get(g.model.id) ?? []
    reuse.push(g)
    pool.set(g.model.id, reuse)
    roster.delete(id)
  }
  function visitors(camera, s, t, dt) {
    const visible = indoor ? s?.peers || [] : inView(camera, scene.fog, s?.peers || [])
    for (const [id, g] of roster) if (!visible.some((p) => p.id === id && p.pet === g.model.id)) retire(id, g)
    // Joining a busy plaza must not clone and skin the whole crowd on the
    // phone's first frame. Keep existing actors, pooled rigs and sound live.
    let remaining = buildsPerFrame
    if (visible.length - roster.size > remaining) {
      const distance = (p) => (camera.position.x - p.x) ** 2 + (camera.position.z - p.z) ** 2
      visible.sort((a, b) => distance(a) - distance(b))
    }
    for (const p of visible) {
      let g = roster.get(p.id)
      if (!g) {
        g = pool.get(p.pet)?.pop()
        if (!g) {
          if (remaining <= 0) continue
          remaining--
          g = { model: actor(crew, scene, p.pet), mount: mountPhone() }
        }
        g.h = Object.assign(new Plaza().hero, { x: p.x, z: p.z, y: p.y, a: p.a })
        g.skinAge = Infinity
        roster.set(p.id, g)
      }
      g.plate = p.plate
      g.user = p.user
      const { h, model } = g
      const live = p.on !== undefined
      const k = 1 - exp(-dt * (live ? 22 : 8))
      if (live) {
        h.on = p.on
        h.sprinting = p.sprinting
        h.punch = p.punch
        h.hand = p.hand
        h.vy = p.vy
        h.dance = p.dance ? { age: p.dance[0], weight: p.dance[1] } : null
        if (p.on) h.ground = p.y
      }
      remotePose(h, p, dt)
      const dx = (p.x - h.x) * k,
        dz = (p.z - h.z) * k
      h.x += dx
      h.z += dz
      h.y = mix(h.y, p.y, k)
      h.a += wrap(p.a - h.a) * k
      h.vx = dx / Math.max(0.01, dt)
      h.vz = dz / Math.max(0.01, dt)
      h.run = Math.min(1, Math.hypot(h.vx, h.vz) / 6)
      gait(h, dx, dz, Math.max(0.001, dt), 1.118)
      // Keep tracking movement every frame. Update costly soft deformation
      // less often for small silhouettes in the mist, with no population cap.
      const size = p.zone === 'lake' ? 1.092 : 1.118
      const distance = model.root.position.distanceTo(camera.position)
      const interval = indoor ? 0 : distance > 51 ? 1 / 12 : distance > 32 ? 1 / 24 : 0
      g.skinAge += dt
      if (g.skinAge >= interval || g.mode !== p.mode || h.balloon || model.air?.active) {
        const elapsed = Number.isFinite(g.skinAge) ? Math.min(0.15, g.skinAge) : dt
        g.skinAge = 0
        g.mode = p.mode
        model.pose(h, t, elapsed, !h.run, p)
        model.root.scale.setScalar(size)
        g.mount.pose(model, p, t, elapsed)
        sleepPose(model, p.sleeping, elapsed)
        model.skin()
      } else {
        model.root.position.set(h.x, h.y, h.z)
        model.root.rotation.y = h.a
        for (const shadow of [model.shade, model.shoe]) {
          shadow.position.x = h.x
          shadow.position.z = h.z
        }
      }
    }
  }
  return {
    pose(m, s, t, dt) {
      if (s?.mode) m.root.rotation.y = s.heading
      if (localActor !== m) {
        local.hide()
        localActor = m
      }
      phone = local.pose(m, s, t, dt)
    },
    draw(camera, s) {
      if (phone && s?.mode) frame(camera, localActor, phone, s)
    },
    render(renderer, camera, s, t, dt, viewer) {
      // The camera, phone lens and this frame's fog have all been set.
      visitors(camera, s, t, dt)
      s?.plates?.(roster, camera, scene.fog, s.user, viewer)
      if (phone && s?.mode === 'selfie' && !s.inspect) selfie(renderer, camera, localActor, s.zoom)
      else renderer.render(scene, camera)
    },
    clear() {
      local.hide()
      phone = null
    },
  }
}
