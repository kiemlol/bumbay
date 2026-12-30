import { readBytes } from './load-bytes.js'
import { pets } from './pets.js'
import { seatLegs } from './leg.js'
import { framePosition } from './display.js'
import { contactSkin } from './support.js'
import { bindRig, flexSurface } from './binding.js'
import { fitCoat } from './coat.js'
import * as T from 'three'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { animate, lift } from './motion.js'
import { plush, bindFibres } from './plush.js'
import { outfitter, clothes } from './wardrobe.js'
import { group, shadow } from './art.js'
export const names = pets.map((p) => p.model)
export const nick = pets.map((p) => p.nick)
// Local offsets to show the embroidery. Short tails and the tiger's
// outboard curl already clear it. Leave the inertial motion intact.
const hem = {
  Corgi: [-0.258, 0, 0],
  Chirp: [-0.516, 0, 0],
  Calico: [-0.72, -0.08, -0.18],
  Firefox: [-0.28, -0.096, -0.187],
}
export const style = { legs: 0 }
export const plazaSize = (companion) => (companion ? 0.94 : 1.118)
const bill = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.59 })
const eyes = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31 })
export async function friends(bytes) {
  const raw = bytes[0] === 31 ? gunzipSync(bytes) : bytes
  return (
    await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), '')
  ).scene
}
export async function loadCrew(progress = () => {}) {
  const portions = [0, 0]
  const loaded = (i, value) => {
    portions[i] = value
    progress((portions[0] + portions[1]) / 2)
  }
  const [crew, added] = await Promise.all([
    new GLTFLoader()
      .loadAsync('./crew.glb?v=lagoon3', (e) => {
        if (e.total) loaded(0, 0.85 * Math.min(1, e.loaded / e.total))
      })
      .then((model) => {
        loaded(0, 1)
        return model
      }),
    fetch('./friends.bin?v=lagoon3')
      .then((r) => {
        if (!r.ok) throw Error('Không tải được nhân vật')
        return readBytes(r, (part) => loaded(1, 0.85 * part))
      })
      .then(friends)
      .then((model) => {
        loaded(1, 1)
        return model
      }),
  ])
  crew.scene.add(added)
  return crew.scene
}
// Keep a four-slot party. Only allocate the skinned meshes for animals
// actually selected in this scene. Never leave a former player on screen.
export function party(crew, scene) {
  const cache = new Map()
  let active = []
  return (order) => {
    if (active.every((m, i) => m.id === order[i]) && active.length === order.length) return active
    for (const a of active) if (!order.includes(a.id)) a.hide()
    active = order.map((id) => {
      if (!cache.has(id)) cache.set(id, actor(crew, scene, id))
      return cache.get(id)
    })
    return active
  }
}
// Pose a single, unbroken surface per arm. Blend the forearm rotation at the
// elbow and preserve the circular cross-section when the joint bends.
function flex(parts, s) {
  const arm = parts['Arm' + s],
    hinge = parts['Elbow' + s]
  const m = arm.children.find((o) => o.isMesh)
  const base = m.geometry
  m.geometry = base.clone()
  m.frustumCulled = false
  const src = base.attributes.position,
    normals = base.attributes.normal
  const dst = m.geometry.attributes.position,
    ns = m.geometry.attributes.normal
  dst.setUsage(T.DynamicDrawUsage)
  ns.setUsage(T.DynamicDrawUsage)
  const v = new T.Vector3(),
    q = new T.Quaternion()
  const blends = Array.from({ length: src.count }, (_, i) =>
    T.MathUtils.smoothstep(-src.getY(i), 0.298, 0.735)
  )
  return () => {
    for (let j = 0; j < src.count; j++) {
      if (blends[j] === 0) continue
      q.identity().slerp(hinge.quaternion, blends[j])
      v.fromBufferAttribute(src, j).sub(hinge.position).applyQuaternion(q).add(hinge.position)
      dst.setXYZ(j, v.x, v.y, v.z)
      v.fromBufferAttribute(normals, j).applyQuaternion(q)
      ns.setXYZ(j, v.x, v.y, v.z)
    }
    dst.needsUpdate = ns.needsUpdate = true
  }
}

export function actor(crew, scene, id) {
  const root = group(scene),
    pivot = group(root, 0, 1.0, 0),
    look = group(pivot, 0, lift - 1, 0)
  const model = crew.getObjectByName(names[id]).clone()
  model.position.set(0, 0, 0)
  const parts = {}
  model.traverse((m) => {
    if (m.isMesh) {
      const name = m.parent.name
      m.material =
        name.startsWith('Eyes') || name.startsWith('Lids') ? eyes : name.startsWith('Bill') ? bill : plush
      if (m.material === plush) bindFibres(m.geometry)
      m.castShadow = true
    } else parts[m.name.replace(/00[1-9]$/, '')] = m
  })
  look.add(model)
  const surface = bindRig(model, parts)
  if (!surface) fitCoat(parts)
  const limbs = surface ? [] : [flex(parts, -1), flex(parts, 1)]
  let deform, correct
  const shade = shadow(scene, 2.65, 1.97, 0.6),
    shoe = shadow(scene, 1.65, 1, 0.52)
  let yaw = 0,
    lean = 0,
    velocity = 0
  const dress = outfitter(parts, id)
  return {
    root,
    model,
    id,
    pivot,
    shade,
    shoe,
    parts,
    dress,
    skin() {
      if (surface && this.current) {
        deform ??= flexSurface(this, surface)
        deform(this.current, this.clock, this.frameTime)
        correct ??= contactSkin(this)
        correct(this.current, this.frameTime)
        if (this.current.physical?.active) seatLegs(this)
      }
      for (const pose of limbs) pose()
    },
    hide() {
      root.visible = shoe.visible = shade.visible = false
      this.guard = 0
      this.inertia = null
      deform = correct = null
    },
    pose(f, t, dt, lobby = false, set) {
      this.current = f
      f = framePosition(f)
      this.clock = t
      this.frameTime = dt
      const classic = style.legs === 0
      if (this.classic !== classic) {
        this.classic = classic
        for (const side of [-1, 1])
          for (const mesh of parts['Leg' + side].children) {
            if (mesh.isMesh) mesh.visible = mesh.name.startsWith(classic ? 'Classic' : 'Puff')
          }
      }
      this.hat = dress(set)
      this.shirt = (set || clothes[id]).wear[1]
      const { x, y, z } = f
      const size = lobby ? 1.065 : 1
      root.position.set(x, y, z)
      root.scale.setScalar(size)
      yaw =
        lobby || !root.visible
          ? f.a
          : yaw + Math.atan2(Math.sin(f.a - yaw), Math.cos(f.a - yaw)) * (1 - Math.exp(-19 * dt))
      if (f.physical?.id === id) yaw = f.physical.display.heading(f.physical)
      root.visible = true
      root.rotation.y = yaw
      // A damped spring follows the lateral velocity, so the head and ears
      // keep moving for a beat after a shove or a sharp turn.
      const impulse = -(f.vx * Math.cos(yaw) - f.vz * Math.sin(yaw)) * 0.051
      const steps = Math.ceil(dt * 90) || 1,
        h = dt / steps
      for (let n = 0; n < steps; n++) {
        velocity += ((impulse - lean) * 121 - velocity * 11) * h
        lean += velocity * h
      }
      animate(this, f, t, dt, yaw, lean, lobby)
      if (f.physical?.id === id) f.physical.pose(this)
      const tuck = hem[names[id]]
      if (tuck && this.shirt === 5) {
        parts.Tail.rotation.x += tuck[0]
        parts.Tail.rotation.y += tuck[1]
        parts.Tail.rotation.z = tuck[2]
      } else parts.Tail.rotation.z = 0
      for (let sh of [shoe, shade]) {
        sh.visible = y > -0.15 && (sh === shade || f.on !== false)
        sh.position.set(root.position.x, sh === shoe ? 0.015 : 0.013, root.position.z)
        sh.material.opacity = Math.max(0, 1 - y * (sh === shoe ? 2 : 0.38))
      }
    },
  }
}
