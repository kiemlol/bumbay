import * as T from 'three'

// The model exports a continuous surface from the hips to the crown.
// Use the existing attachment frames as the two bind frames. In particular
// the exact same transform drives the muzzle, the eyes and the top of the skin.
export function fitCoat({ Tummy, Face }) {
  const source = Tummy.children.find((node) => node.isMesh)
  const geo = source.geometry
  if (!geo.hasAttribute('skinWeight')) {
    const p = geo.getAttribute('position')
    const index = new T.Uint16BufferAttribute(new Uint16Array(4 * p.count), 4)
    const weight = new T.Float32BufferAttribute(new Float32Array(4 * p.count), 4)
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + Tummy.position.y
      const w = T.MathUtils.smoothstep(y, 1.469, 1.96)
      index.setXYZW(i, 0, 1, 0, 0)
      weight.setXYZW(i, 1 - w, w, 0, 0)
    }
    geo.setAttribute('skinIndex', index)
    geo.setAttribute('skinWeight', weight)
  }
  const skin = new T.SkinnedMesh(geo, source.material)
  skin.name = source.name
  skin.castShadow = true
  skin.frustumCulled = false
  Tummy.remove(source)
  Tummy.add(skin)
  Tummy.parent.updateWorldMatrix(true, true)
  skin.bind(new T.Skeleton([Tummy, Face]), skin.matrixWorld)
  return skin
}
