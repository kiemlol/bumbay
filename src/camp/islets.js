import * as T from 'three'
import { mat } from '../art.js'
import { depth, groves, boats, picnic } from './geography.js'
import { ramp } from '../balance.js'
const { cos, sin, hypot } = Math

// Subdivide only along banks. The water and terrain share the same signed
// distances, including the narrow inlets underneath each landing.
export function terrain(rand) {
  const rows = []
  for (let i = -85; i <= 85; i += 5) rows.push(i)
  const axis = (lo, hi) => [
    ...rows.filter((a) => a < lo),
    ...Array.from({ length: (hi - lo) * 4 + 1 }, (_, i) => lo + i / 4),
    ...rows.filter((a) => a > hi),
  ]
  const X = axis(-34, 34),
    Z = axis(-43, 4)
  const geom = new T.BufferGeometry(),
    pos = [],
    colors = [],
    faces = []
  const sand = new T.Color(0xffda92),
    wet = new T.Color(0xb47548),
    grass = new T.Color(0x94bf50)
  const tint = new T.Color()
  for (const [i, z] of Z.entries())
    for (const [j, x] of X.entries()) {
      const d = depth(x, z),
        n = sin(0.97 * x + 0.35 * z) * cos(1.6 * z) + 0.45 * sin(x * 1.88 + z)
      const path = Math.abs(x + sin(z * 0.53) * 0.48)
      const verge = ramp(-d + 0.44 * n, 0.8, 2.25) * (z < 1 ? 1 : ramp(path, 1, 2.55))
      const y = -1.02 * ramp(d, -0.18, 0.36)
      tint
        .copy(wet)
        .lerp(sand, ramp(-d, -0.13, 0.5))
        .lerp(grass, verge)
        .multiplyScalar(0.95 + rand() * 0.07 + n * 0.045)
      pos.push(x, y, z)
      colors.push(tint.r, tint.g, tint.b)
      if (i && j) {
        const k = pos.length / 3 - 1,
          w = X.length
        if (
          y > -0.96 ||
          pos[(k - 1) * 3 + 1] > -0.96 ||
          pos[(k - w) * 3 + 1] > -0.96 ||
          pos[(k - w - 1) * 3 + 1] > -0.96
        )
          faces.push(k - w - 1, k - 1, k, k - w - 1, k, k - w)
      }
    }
  geom.setIndex(faces)
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geom.computeVertexNormals()
  return geom
}

export function groveSizes(rand) {
  return {
    tree: groves.map((_, i) => (i > 2 ? 1.11 + rand() * 0.22 : 1)),
    flower: Array.from({ length: 96 }, () => [0.61 + rand() * 0.88, 0.6 + rand() * 0.58]),
  }
}

export function landmarks(scene, library, lights, sizes) {
  const night = { value: 0 }
  const enamel = mat.clone()
  enamel.side = T.DoubleSide
  enamel.onBeforeCompile = (s) => {
    s.uniforms.lit = night
    s.vertexShader =
      'attribute float fixture; varying float lamp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlamp=fixture;')
    s.fragmentShader =
      'varying float lamp; uniform float lit;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.,.55,.14)*lamp*lit;'
      )
  }
  const skiffs = boats.map(([x, z, yaw, k]) => {
    const m = new T.Mesh(library.Skiff, enamel)
    m.position.set(x, -0.49, z)
    m.rotation.y = yaw
    m.scale.setScalar(k)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return m
  })
  for (const [x, z] of picnic) {
    const m = new T.Mesh(library.Picnic, enamel)
    m.position.set(x, 0, z)
    m.rotation.y = x
    m.scale.setScalar(0.71)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  const clusters = []
  for (const [i, [x, z]] of groves.entries()) {
    const name = i === 2 ? 'Beacon' : i % 2 === 0 ? 'Maple' : 'Cherry'
    const m = new T.Mesh(library[name], enamel)
    m.rotation.y = i * 2.4
    m.position.set(x, 0, z)
    m.castShadow = m.receiveShadow = true
    m.scale.setScalar(sizes.tree[i])
    scene.add(m)
    clusters.push({ m, name, first: lights.length / 3 })
    if (name === 'Beacon') {
      for (let j = 0; j < 6; j++) lights.push(x + 0.81 * sin(j * 1.047), 2.24, z + 0.81 * cos(j * 1.047))
    } else
      for (let j = 0; j < 5; j++) {
        const a = 2.4 * j + m.rotation.y + (name === 'Maple' ? 5 : 2)
        lights.push(
          x + (1.91 - 0.131 * j) * sin(a) * m.scale.x,
          (1.75 + j * 0.21) * m.scale.y,
          z + (1.91 - 0.131 * j) * cos(a) * m.scale.x
        )
      }
  }
  const flowers = new T.InstancedMesh(library.Fireweed, enamel, sizes.flower.length)
  const o = new T.Object3D()
  for (let i = 0; i < flowers.count; i++) {
    const [x, z, r] = groves[i % groves.length]
    const a = i * 2.4,
      d = r * sizes.flower[i][0]
    o.position.set(x + d * sin(a), 0, z + d * cos(a))
    o.rotation.y = a
    o.scale.setScalar(sizes.flower[i][1])
    o.updateMatrix()
    flowers.setMatrixAt(i, o.matrix)
  }
  flowers.receiveShadow = true
  scene.add(flowers)
  return (hero, camera, light, time, halo) => {
    skiffs.forEach((m, i) => {
      m.position.y = -0.47 + 0.048 * sin(2.63 * time + i)
      m.rotation.z = 0.041 * sin(2 * time + i)
      m.rotation.x = 0.036 * cos(1.73 * time + i)
    })
    night.value = light
    const vx = camera.x - hero.x,
      vz = camera.z - hero.z
    for (const { m, name, first } of clusters) {
      const dx = m.position.x - hero.x,
        dz = m.position.z - hero.z
      const k = (vx * dx + vz * dz) / (vx * vx + vz * vz + 0.001)
      const near = hypot(dx - vx * k, dz - vz * k)
      // Cut away only a tree/beacon between the eye and the player.
      const visible = !(
        k > 0 &&
        k < 1.27 &&
        near < (name === 'Beacon' ? 1.92 : 3.17) * m.scale.x &&
        camera.y * k < 6.37 * m.scale.y
      )
      if (m.visible !== visible) {
        m.visible = visible
        for (let i = first; i < first + (name === 'Beacon' ? 6 : 5); i++)
          halo.setX(i, visible ? lights[3 * i] : 1000)
        halo.needsUpdate = true
      }
      const dist = hypot(m.position.x - camera.x, m.position.z - camera.z)
      m.geometry = library[name + (dist > 21 ? '_LOD' : '')]
      m.castShadow = dist < 31
    }
  }
}
