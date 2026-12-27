// Offline only. Cast from inside the stuffed belly through the nearest
// vertex of each *visible, deformed* leg. Positive depth means that
// vertex is underneath the actual skinned torso surface. Units are local.
import { Vector3, Matrix4, Ray } from 'three'
const point = new Vector3(),
  result = new Vector3(),
  target = new Vector3()
const bodyInv = new Matrix4(),
  transform = new Matrix4(),
  ray = new Ray()
const lower = new WeakMap(),
  full = new WeakMap()
function surface(m, all = false) {
  const cache = all ? full : lower
  if (cache.has(m)) return cache.get(m)
  const pos = m.geometry.attributes.position
  const indices = m.geometry.index.array
  const vertices = [],
    faces = [],
    seen = new Map()
  for (let i = 0; i < indices.length; i += 3) {
    if (
      !all &&
      pos.getY(indices[i]) > 0.03 &&
      pos.getY(indices[i + 1]) > 0.03 &&
      pos.getY(indices[i + 2]) > 0.03
    )
      continue
    for (let j = i; j < i + 3; j++) {
      const k = indices[j]
      if (!seen.has(k)) {
        const v = new Vector3()
        seen.set(k, v)
        vertices.push({ k, v })
      }
      faces.push(seen.get(k))
    }
  }
  cache.set(m, { vertices, faces })
  return cache.get(m)
}
export function overlap(actor) {
  const body = actor.parts.Tummy.children.find((c) => c.isSkinnedMesh)
  const { vertices, faces } = surface(body)
  bodyInv.copy(body.matrixWorld).invert()
  for (const { k, v } of vertices) body.getVertexPosition(k, v)
  return [-1, 1].map((side) => {
    const leg = actor.parts['Leg' + side].children.find((c) => c.isMesh && c.visible)
    const pos = leg.geometry.attributes.position
    transform.multiplyMatrices(bodyInv, leg.matrixWorld)
    ray.origin.set(0, -0.264, 0)
    let length = Infinity
    for (let i = 0; i < pos.count; i++) {
      if (actor.classic && pos.getY(i) < -0.25) continue
      leg.getVertexPosition(i, point).applyMatrix4(transform)
      const d = ray.origin.distanceToSquared(point)
      if (d < length) {
        target.copy(point)
        length = d
      }
    }
    ray.direction.copy(target).sub(ray.origin).normalize()
    let nearest = Infinity
    for (let i = 0; i < faces.length; i += 3) {
      if (ray.intersectTriangle(faces[i], faces[i + 1], faces[i + 2], false, result))
        nearest = Math.min(nearest, result.distanceTo(ray.origin))
    }
    if (!Number.isFinite(nearest)) {
      const fullMesh = surface(body, true)
      for (const { k, v } of fullMesh.vertices) body.getVertexPosition(k, v)
      const tris = fullMesh.faces
      for (let i = 0; i < tris.length; i += 3)
        if (ray.intersectTriangle(tris[i], tris[i + 1], tris[i + 2], false, result))
          nearest = Math.min(nearest, result.distanceTo(ray.origin))
    }
    if (!Number.isFinite(nearest)) throw Error('No hit on belly: ' + ray.direction.toArray())
    return nearest - Math.sqrt(length)
  })
}
