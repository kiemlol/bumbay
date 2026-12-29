import * as T from 'three'
import { beachHeight, beaches, promenade, tideline } from './coast.js'

// Little pockets of sea oats at the ends of the rail. Leave the three
// paths to the water open. The whole strand shares one indexed mesh.
export function strandDetails(scene, u) {
  const xyz = [],
    colors = [],
    flex = [],
    faces = []
  const { sin, cos, PI } = Math
  let seed = 81
  const pick = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function vertex(x, y, z, c, f = 0) {
    xyz.push(x, y, z)
    colors.push(c.r, c.g, c.b)
    flex.push(f)
  }
  function strip(i, stride) {
    faces.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1)
  }

  function tuft(x, z, size) {
    const y = beachHeight(x, z) - 0.037
    for (let j = 0; j < 25; j++) {
      const a = 2.4 * j,
        radius = pick() * 0.38,
        height = size * (0.79 - radius) * (0.68 + 0.68 * pick())
      const bend = size * (radius + 0.06)
      const w = (0.032 + 0.033 * pick()) * size
      const gold = j % 6 === 0
      const base = new T.Color(gold ? 0x96754b : 0x457360)
      const tip = new T.Color(gold ? 0xffdc92 : pick() < 0.5 ? 0xb8cb7d : 0x76b097)
      const start = xyz.length / 3
      for (let k = 0; k < 5; k++) {
        const t = k / 4,
          r = radius + bend * t * t,
          h = t * height * (1 - t * radius * 0.58)
        for (const s of [-1, 0, 1]) {
          const side = s * w * (1 - t ** 2)
          vertex(
            x + r * cos(a) + side * sin(a),
            y + h + (!s ? 0.018 * (1 - t) : 0),
            z + r * sin(a) - side * cos(a),
            base
              .clone()
              .lerp(tip, t)
              .multiplyScalar(s > 0 ? 0.84 : 1),
            t * t
          )
        }
        if (k < 4) for (let l = 0; l < 2; l++) strip(start + k * 3 + l, 3)
      }
    }
  }
  // Sculpt five rounded rays on the sloping foreshore, with a raised centre,
  // pale ridge along each arm and a darker skirt inset into the sand.
  function seaStar(x, z, r) {
    const start = xyz.length / 3,
      phase = pick() * 2 * PI
    const coral = new T.Color(pick() < 0.5 ? 0xea643e : 0xf59447)
    const cream = new T.Color(0xffdda1)
    const steps = 60
    for (let j = 0; j <= steps; j++) {
      const a = (2 * PI * j) / steps,
        lobe = Math.pow((1 + cos(5 * a)) * 0.5, 2.25)
      for (let k = 0; k <= 6; k++) {
        const t = k / 6,
          radius = r * t * (0.39 + 0.61 * lobe)
        const theta = a + phase + 0.11 * t * t
        const px = x + cos(theta) * radius,
          pz = z + sin(theta) * radius
        const h = r * ((0.25 - 0.18 * t) * (1 - t ** 6) + 0.05 * lobe) - 0.015
        const color = coral.clone().lerp(cream, k === 0 || (k % 2 && j % 12 === 0) ? 0.8 : 0.19 * (1 - t))
        vertex(px, beachHeight(px, pz) + h, pz, color.multiplyScalar(k === 6 ? 0.48 : 1))
        if (j < steps && k < 6) strip(start + j * 7 + k, 7)
      }
    }
  }
  for (const bay of beaches) {
    for (const [a, b] of bay.gates) {
      for (const edge of [a - 1.65, b + 1.65]) {
        for (let j = 0; j < 4; j++)
          tuft(edge + cos(j * 2.15) * j * 0.38, promenade - 0.97 - j * 0.27, 1.33 - j * 0.184)
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = bay.left + 3 + ((i + 0.42 + pick() * 0.31) * (bay.right - bay.left - 6)) / 6
      seaStar(x, tideline(x) + 1.32 + pick() * 2.6, 0.23 + 0.17 * pick())
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('flex', new T.Float32BufferAttribute(flex, 1))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.86 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.seconds = u.seconds
    shader.vertexShader =
      'attribute float flex; uniform float seconds;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=.083*flex*sin(seconds*1.91+position.x*.8+position.z*.61);
    `
      )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  mesh.name = 'Sao Mai • Sea oats and sea stars'
  scene.add(mesh)
}
