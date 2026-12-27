import * as T from 'three'

// Sample the rest surface in all octants once. Use the same sparse support
// points after skinning: a few dozen vertices per contacting part, no
// per-frame reconstruction of the full surface or GPU readback.
const sampled = new WeakMap()
const probe = new T.Vector3(),
  move = new T.Vector3(),
  matrix = new T.Matrix3()
const directions = []
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) directions.push([x, y, z])
function extrema(mesh) {
  const geo = mesh.geometry
  if (sampled.has(geo)) return sampled.get(geo)
  const pos = geo.attributes.position
  // A single convex hull misses the waist, the underside of the chin
  // and rotating sleeves. Use overlapping height bands on the bound body.
  const slices = mesh.parent.name.startsWith('Tummy') ? 5 : mesh.parent.name.startsWith('Ear') ? 2 : 1
  if (!geo.boundingBox) geo.computeBoundingBox()
  const lo = geo.boundingBox.min.y,
    dy = Math.max(0.001, geo.boundingBox.max.y - lo)
  const best = new Float32Array(slices * 26).fill(-Infinity),
    ids = new Uint32Array(slices * 26)
  const step = pos.count > 12500 ? 3 : 1
  for (let k = 0; k < pos.count; k += step) {
    const x = pos.getX(k),
      y = pos.getY(k),
      z = pos.getZ(k)
    const group = Math.min(slices - 1, Math.floor(((y - lo) * slices) / dy)) * 26
    for (let j = 0; j < directions.length; j++) {
      const axis = directions[j]
      const dot = x * axis[0] + y * axis[1] + z * axis[2]
      if (dot > best[group + j]) {
        best[group + j] = dot
        ids[group + j] = k
      }
    }
  }
  const indices = Array.from(new Set(ids))
  sampled.set(geo, indices)
  return indices
}

function clearance(n) {
  const e = n.matrixWorld.elements
  let y = Infinity
  for (const k of extrema(n)) {
    n.getVertexPosition(k, probe)
    y = Math.min(y, probe.x * e[1] + probe.y * e[5] + probe.z * e[9] + e[13])
  }
  return y
}
function liftInParent(bone, h) {
  matrix.setFromMatrix4(bone.parent.matrixWorld).invert()
  bone.position.add(move.set(0, h, 0).applyMatrix3(matrix))
}

export function contactSkin(m) {
  const soft = []
  for (const name of ['Tail', 'Ear1', 'Ear-1', 'Tuft']) {
    const bone = m.parts[name]
    if (bone) soft.push([bone, bone.position.clone()])
  }
  let previous = 0
  return (f, dt) => {
    for (const [bone, pos] of soft) bone.position.copy(pos)
    const p = f.physical
    if (!p || f.y < -0.01 || p.bodies.Tummy.p.y < -0.18) {
      previous = 0
      return
    }
    const pressed = p.limp || p.loose > 0.16 || f.landing > 0.13
    if (!pressed && !previous) return
    let correction = 0
    if (pressed) {
      m.root.updateMatrixWorld(true)
      m.model.traverseVisible((n) => {
        if (!n.isMesh) return
        const bone = n.parent
        const name = bone.name
        const depth = (name.startsWith('Tummy') ? 0.023 : 0.017) + (f.ground || 0) - clearance(n)
        if (depth <= 0) return
        // Contact at an extremity folds the stuffing back towards the
        // attachment. The residual is shared by the entire supported body.
        const capacity = name.startsWith('Leg')
          ? 0.146
          : name.startsWith('Arm')
            ? 0.103
            : name.startsWith('Tail')
              ? 0.202
              : name.startsWith('Ear')
                ? 0.224
                : name.startsWith('Tuft')
                  ? 0.064
                  : 0
        const collapse = Math.min(depth, capacity * p.size)
        if (collapse > 0) liftInParent(bone, collapse)
        correction = Math.max(correction, depth - collapse)
      })
    }
    previous = Math.min(0.232, Math.max(correction, previous * Math.exp(-24 * dt)))
    if (previous < 0.0007) previous = 0
    m.pivot.position.y += previous / p.size
  }
}
