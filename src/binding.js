import { pets } from './pets.js'
// The web asset preserves the v5 vertex order. _FURWEIGHTS and _FURJOINTS
// are baked by the same Blender pass as the armature and interchange GLB.
import * as T from 'three'
const v = new T.Vector3()
const S = [-1, 1]
const clamp = T.MathUtils.clamp
const zones = [
  [0, 1.04, 0.62, 0.525],
  [0, 0.94, -0.585, 0.504],
  [-0.609, 1.07, 0.05, 0.481],
  [0.609, 1.07, 0.05, 0.481],
  [-0.454, 2.116, 0.551, 0.29],
  [0.454, 2.116, 0.551, 0.29],
  [0, 2.231, -0.632, 0.549],
  [0, 0.211, 0, 0.508],
]
function sculpt(geometry) {
  if (geometry.morphAttributes.position) return
  const pos = geometry.attributes.position
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = zones.map(([x, y, z, r], i) => {
    const normal = new T.Vector3(x, i === 7 ? -1 : 0, z).normalize()
    const deltas = new Float32Array(pos.count * 3)
    for (let n = 0; n < pos.count; n++) {
      const dx = pos.getX(n) - x,
        dy = pos.getY(n) + 1.05 - y,
        dz = pos.getZ(n) - z
      const distance = (dx * dx + dy * dy + dz * dz) / (r * r)
      if (distance > 2.45) continue
      const weight = Math.exp(-distance * 2.7)
      // A broad shoulder around the indentation returns some displaced volume.
      const dent = weight * (i === 4 || i === 5 ? 0.041 : 0.088)
      const bulge = 0.081 * weight
      deltas[3 * n] = dx * bulge - normal.x * dent
      deltas[3 * n + 1] = dy * bulge - normal.y * dent
      deltas[3 * n + 2] = dz * bulge - normal.z * dent
    }
    return new T.BufferAttribute(deltas, 3)
  })
}
function mount(model, parts, key, on) {
  const point = model.userData.anchors[key]
  if (!point) return
  const frame = new T.Bone()
  frame.name = key
  const parent = on ? parts[on] : model
  model.updateWorldMatrix(true, true)
  frame.position.fromArray(point)
  parent.worldToLocal(model.localToWorld(frame.position))
  frame.userData.rest = frame.position.clone()
  parent.add(frame)
  parts[key] = frame
}
export function bindRig(model, parts) {
  if (!model.userData.anchors) return false
  // The compact GLB keeps authored pivots as nodes so a rigid bill and
  // skinned lips can share the same jaw in the live skeleton.
  for (const key of ['Jaw', 'Tongue']) {
    const node = parts[key]
    if (!node || node.isBone) continue
    const bone = new T.Bone().copy(node, false)
    node.parent.add(bone)
    node.removeFromParent()
    for (const child of [...node.children]) bone.add(child)
    parts[key] = bone
  }
  mount(model, parts, 'Pelvis')
  mount(model, parts, 'Waist')
  mount(model, parts, 'Chest')
  mount(model, parts, 'Neck')
  mount(model, parts, 'Belly', parts.Waist ? 'Waist' : 'Tummy')
  mount(model, parts, 'TailTip', 'Tail')
  mount(model, parts, 'TuftTip', 'Tuft')
  for (const s of S) {
    mount(model, parts, 'Cheek' + s, 'Face')
    mount(model, parts, 'Pad' + s, 'Leg' + s)
    mount(model, parts, 'EarTip' + s, 'Ear' + s)
  }
  const skins = []
  model.traverse((n) => {
    if (n.isMesh && n.userData.plushBones) skins.push(n)
  })
  let body
  for (const original of skins) {
    const keys = original.userData.plushBones
    const geo = keys.some((k) => k.startsWith('Arm')) ? original.geometry.clone() : original.geometry
    const parent = original.parent
    if (parent === parts.Tummy) sculpt(geo)
    geo.setAttribute('skinIndex', geo.getAttribute('_furjoints'))
    geo.setAttribute('skinWeight', geo.getAttribute('_furweights'))
    const skin = new T.SkinnedMesh(geo, original.material)
    skin.castShadow = true
    skin.frustumCulled = false
    skin.name = original.name
    const index = parent.children.indexOf(original)
    parent.remove(original)
    parent.add(skin)
    parent.children.splice(index, 0, parent.children.pop())
    model.updateWorldMatrix(true, true)
    const bones = keys.map((k) => parts[k])
    if (bones.some((k) => !k)) throw new Error('Missing rest transform ' + keys.join(' '))
    skin.bind(new T.Skeleton(bones), skin.matrixWorld)
    if (parent === parts.Tummy) body = skin
  }
  return body
}
// Each compliant degree of freedom is driven by acceleration or contact,
// including twitch-free projection onto a bounded angle/offset.
function spring(a, target, k, c, h, bound) {
  a.v += ((target - a.x) * k - c * a.v) * h
  a.x = clamp(a.x + a.v * h, -bound, bound)
  if (Math.abs(a.x) >= bound) a.v *= 0.25
  return a.x
}
export function flexSurface(actor, body) {
  const { parts: p } = actor
  const state = Array.from({ length: 17 }, () => ({ x: 0, v: 0 }))
  let last = -1,
    sequence = -1,
    prevYaw = 0,
    prevVy = 0
  return (f, t, dt) => {
    const d = actor.inertia
    const physical = f.physical
    const sense = physical?.senses
    if (last < 0 || t < last || t - last > 0.42) {
      for (const a of state) a.x = a.v = 0
      prevYaw = actor.root.rotation.y
      prevVy = f.vy || 0
      sequence = -1
    }
    const delta = t === last ? 0 : Math.min(0.1, dt)
    last = t
    const pitch = d.tip || 0,
      bank = d.bank || 0
    const vy = f.vy || 0
    const dv = clamp(vy - prevVy, -9, 9)
    const yaw = actor.root.rotation.y
    const spin = clamp(
      Math.atan2(Math.sin(yaw - prevYaw), Math.cos(yaw - prevYaw)) / Math.max(1 / 90, dt),
      -11,
      11
    )
    prevYaw = yaw
    prevVy = vy
    if (sense && sense.sequence !== sequence) {
      sequence = sense.sequence
      sense.read = true
      for (let j = 0; j < 8; j++) state[j].v += sense.energy[j] * 16
      state[9].v += sense.kickX * 0.136
      state[10].v += sense.kickZ * 0.172
      state[11].v += sense.kickX * 0.218
      state[12].v += sense.kickZ * 0.231
      state[13].v += sense.kickX * 0.37
      state[14].v += sense.kickZ * 0.33
    }
    if (delta) state[8].v -= dv * 0.147
    const n = Math.max(1, Math.ceil(delta * 120))
    const h = delta / n
    const { heft } = pets[actor.id]
    const turn = d.turn || 0
    const brisk = d.surge || 0
    const angular = physical?.angular
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 8; j++) spring(state[j], 0, 523, 26, h, 0.96)
      spring(state[8], -0.321 * d.land - 0.008 * (f.preload || 0), 307 / heft, 18, h, 0.059)
      spring(state[9], -0.047 * spin * 0.078 + 0.16 * bank, 267 / heft, 17, h, 0.054)
      spring(state[10], -0.176 * pitch + 0.29 * d.land, 338 / heft, 19, h, 0.061)
      spring(state[11], -0.061 * turn + 0.156 * d.roll, 466, 25, h, 0.047)
      spring(state[12], 0.119 * d.pitch + 0.136 * state[8].x, 466, 25, h, 0.043)
      spring(state[13], -0.029 * spin + 0.041 * (angular?.z || 0), 197 / heft, 13, h, 0.52)
      spring(state[14], 0.046 * vy + 0.92 * pitch - 0.024 * (angular?.x || 0), 223 / heft, 14, h, 0.52)
      spring(state[15], -1.32 * d.land + 0.082 * brisk + 0.28 * state[14].x, 288, 18, h, 0.26)
      spring(state[16], 0.051 * (angular?.y || 0) + 0.88 * d.sway, 273, 18, h, 0.322)
    }
    const [, , , , , , , , belly, bx, bz, cx, cy, tx, tz, pad, whip] = state
    p.Belly.position.copy(p.Belly.userData.rest).add(v.set(bx.x, belly.x, bz.x))
    if (p.Waist) {
      p.Waist.quaternion.slerp(p.Pelvis.quaternion, physical?.limp ? 0.53 : 0.183)
      p.Waist.rotation.x += 0.93 * bz.x
      p.Waist.rotation.z -= 0.85 * bx.x
      p.Chest.rotation.y -= 0.071 * whip.x
    }
    p.Neck.quaternion.slerpQuaternions((p.Chest || p.Tummy).quaternion, p.Face.quaternion, 0.49)
    p.Neck.position.copy(p.Neck.userData.rest).add(v.set(cx.x * 0.16, belly.x * 0.24, bz.x * 0.12))
    p.TailTip.rotation.set(-tz.x * 0.61, tx.x * 0.734, whip.x * 0.33)
    p.Tail.rotation.y += tx.x * 0.44
    p.Tail.rotation.x -= tz.x * 0.37
    if (p.TuftTip) p.TuftTip.rotation.set(-tz.x * 0.52, 0, tx.x * 0.47)
    for (const s of S) {
      const cheek = p['Cheek' + s],
        padBone = p['Pad' + s],
        ear = p['EarTip' + s]
      cheek.position.copy(cheek.userData.rest).add(v.set(cx.x, cy.x, 0.37 * bz.x))
      if (ear) ear.rotation.set(-tz.x * 0.46, whip.x * 0.18, tx.x * 0.51 + whip.x * 0.41)
      padBone.rotation.x = pad.x
      padBone.position.copy(padBone.userData.rest)
      padBone.position.y += Math.max(0, d.land) * 0.19
    }
    for (let i = 0; i < 8; i++) body.morphTargetInfluences[i] = Math.max(0, state[i].x)
  }
}

// Coat panels use the same bind space as the belly even if the user
// changes outfit halfway through a pose. No changes to the cut or colour.
export function bindGarment(slot, parts) {
  const core = parts.Tummy.children.find((o) => o.isSkinnedMesh)
  const panel = slot.children[0]
  if (!parts.Belly || !core || !panel) return
  const geo = panel.geometry,
    pos = geo.attributes.position
  const index = new T.Uint16BufferAttribute(new Uint16Array(pos.count * 4), 4)
  const weights = new T.Float32BufferAttribute(new Float32Array(pos.count * 4), 4)
  const bone = (k) => core.skeleton.bones.indexOf(parts[k])
  const body = bone(parts.Chest ? 'Chest' : 'Tummy'),
    waist = bone(parts.Waist ? 'Waist' : 'Tummy'),
    pelvis = bone('Pelvis'),
    belly = bone('Belly'),
    neck = bone('Neck')
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i),
      z = pos.getZ(i),
      step = T.MathUtils.smoothstep
    const bulge = 0.74 * step(z, 0.049, 0.614) * step(h, 0.36, 0.87) * (1 - step(h, 1.045, 1.425))
    const belt = (1 - step(h, 0.56, 1.29)) * (1 - bulge)
    const collar = 0.82 * step(h, 1.427, 1.86)
    const middle = (1 - belt - bulge) * (1 - step(h, 0.95, 1.427))
    index.setXYZW(i, body, belly, pelvis, h < 1.427 ? waist : neck)
    weights.setXYZW(i, 1 - belt - bulge - collar - middle, bulge, belt, collar + middle)
  }
  geo.setAttribute('skinIndex', index)
  geo.setAttribute('skinWeight', weights)
  const skin = new T.SkinnedMesh(geo, panel.material)
  skin.castShadow = skin.receiveShadow = true
  skin.frustumCulled = false
  skin.bind(core.skeleton, core.bindMatrix.clone().multiply(new T.Matrix4().makeTranslation(0, -1.05, 0)))
  slot.remove(panel)
  slot.add(skin)
}
