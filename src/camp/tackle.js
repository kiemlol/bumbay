import * as T from 'three'
import { group, oval, ring, cyl, batch, tube } from '../art.js'
import { bar } from '../craft.js'
import { rods } from './lake.js'
const { PI, sin, cos } = Math
const accents = [
  [0x075154, 0x43ce9a, 0xffcb57, 0xfee7a1],
  [0xb52548, 0xff762b, 0xffcd44, 0x54edf3],
  [0x113d83, 0x11b4dd, 0xb2e6ff, 0xffd454],
  [0x301355, 0x922fd9, 0xffac28, 0x47fff4],
]
const polished = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.29,
  metalness: 0.24,
  side: T.DoubleSide,
})
// Sculpt a double convex blade or feather on two ribs tapering to one tip.
function petal(g, x, y, z, a, l, w, c, d) {
  const N = 12,
    M = 12,
    geo = new T.SphereGeometry(1, N, M),
    p = geo.attributes.position,
    shade = []
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) * 0.5,
      dx = p.getX(i) * w * (0.46 + 0.79 * t) + t * t * w * 0.83
    p.setXYZ(
      i,
      x + dx * cos(a) - t * l * sin(a),
      y + p.getZ(i) * w * 0.28 + 0.038 * sin(PI * t),
      z + dx * sin(a) + l * t * cos(a)
    )
    shade.push(...new T.Color(c).lerp(new T.Color(d), t * t).toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo, polished))
}
// Keep the wrist at the middle of the rear handle. All components share
// this datum, from the reel's axle to the flexing blank and line guides.
const butt = -0.602
const spool = 0.066
const offset = -(butt + spool) / 2
const blankStart = 0.363 + offset

export function tackle(grip, id) {
  const [dark, c, gold, gem] = accents[id]
  const g = group(grip)
  g.name = rods[id].name
  function rod(c, z, length, r, r2 = r) {
    bar(g, c, [0, 0, z], [0, 0, z + length], r, r2, 14)
  }
  rod(dark, butt, 1.06, 0.092, 0.067)
  for (let j = 0; j < 18; j++) {
    const z = -0.517 + j * 0.049
    rod(j % 3 === 0 ? gold : c, z, 0.036, 0.094 - j * 0.0013)
  }
  for (let z of [-0.587, -0.361, 0.211, 0.391]) rod(gold, z, 0.053, 0.108, 0.096)
  oval(g, gem, 0, 0, -0.624, 0.092, 0.092, 0.136)
  // Double flange machined reel and counterweight.
  bar(g, dark, [0, 0.012, 0.246], [0, -0.275, spool], 0.066, 0.049)
  function axle(tone, x, b, r) {
    bar(g, tone, [x, -0.263, spool], [b, -0.263, spool], r, r, 24)
  }
  axle(dark, -0.148, 0.148, 0.151)
  for (let i = -4; i <= 4; i++) axle(i % 2 ? gem : c, 0.026 * i, 0.026 * i + 0.016, 0.152)
  for (const s of [-1, 1]) {
    axle(gold, 0.126 * s, 0.157 * s, 0.216)
    axle(dark, 0.156 * s, 0.17 * s, 0.187)
    axle(c, 0.171 * s, 0.18 * s, 0.113)
    oval(g, gem, s * 0.184, -0.263, spool, 0.032, 0.086, 0.086)
    for (let j = 0; j < 10; j++) {
      const a = (j * PI) / 5
      oval(g, gold, s * 0.174, -0.263 + 0.146 * cos(a), spool + 0.146 * sin(a), 0.016, 0.017, 0.017, 7)
    }
    if (id === 0) {
      for (let j = 0; j < 3; j++)
        petal(g, 0, 0.027, 0.286, s * (0.271 + j * 0.431), 0.506 - j * 0.081, 0.076, dark, j % 2 ? gold : gem)
    } else if (id === 1) {
      for (let j = 0; j < 2; j++) {
        const a = s * (0.935 + j * 0.853)
        petal(g, 0, 0.022, 0.361, a, 0.598 - j * 0.177, 0.139, dark, gold)
        petal(g, 0, 0.063, 0.361, a, 0.526 - j * 0.182, 0.084, c, gem)
      }
    } else if (id === 2) {
      petal(g, 0, 0.037, 0.252, s * 0.56, 0.626, 0.147, c, gold)
      for (let j = 0; j < 3; j++) {
        const curve = Array.from({ length: 11 }, (_, k) => {
          const t = k / 10
          return [
            s * (0.152 + 0.164 * t - 0.086 * cos(PI * 1.83 * t)),
            0.062,
            0.271 + 0.102 * j + 0.147 * sin(PI * 1.77 * t),
          ]
        })
        tube(g, j % 2 ? gold : c, curve, 0.023, 14, 6)
      }
    } else {
      const arc = ring(g, gold, 0.093 * s, 0.064, 0.443, 0.204, 0.031, PI * 1.26)
      arc.rotation.order = 'YXZ'
      arc.rotation.set(PI / 2, s * 1.41, 0)
      for (let j = 0; j < 4; j++)
        petal(g, 0.123 * s, 0.083, 0.413, s * (0.196 + j * 0.35), 0.529 - j * 0.076, 0.044, c, gem)
    }
  }
  oval(g, gold, 0, 0.087, 0.399, 0.106, 0.083, 0.152)
  oval(g, gem, 0, 0.143, 0.394, 0.084, 0.069, 0.113)
  // A different silhouette in profile, including an exposed turbine and
  // crescent counterweight. These remain behind the blank guides.
  if (id === 0) {
    for (let j = 0; j < 4; j++)
      oval(g, j % 2 ? gold : gem, 0, 0.156 + 0.086 * j, 0.378 + 0.05 * j, 0.049, 0.069, 0.068)
  } else if (id === 1) {
    for (let s of [-1, 1])
      for (let j = 0; j < 2; j++) {
        const wing = group(g, s * 0.078, 0.147, 0.349)
        wing.rotation.z = s * 1.14
        petal(wing, 0, 0, 0, -s * (1.02 + j * 0.832), 0.53 - j * 0.154, 0.122, c, gem)
        petal(wing, 0, 0.034, 0, -s * (1.02 + j * 0.832), 0.427 - j * 0.154, 0.054, dark, gold)
      }
  } else if (id === 2) {
    for (let s of [-1, 1]) {
      const turbine = group(g, s * 0.096, 0.228, 0.359)
      turbine.rotation.y = PI / 2
      ring(turbine, gold, 0, 0, 0, 0.186, 0.023)
      oval(turbine, c, 0, 0, 0, 0.127, 0.127, 0.088)
      for (let i = 0; i < 7; i++) {
        const a = (i * PI * 2) / 7
        oval(turbine, gem, 0.12 * sin(a), 0.12 * cos(a), s * 0.032, 0.028, 0.068, 0.027, 8).rotation.z =
          -a + 0.522
      }
    }
  } else {
    const moon = group(g, 0, 0.326, 0.344)
    moon.rotation.y = PI / 2
    const path = (t) => [-0.203 * cos(t), 0.203 * sin(t), 0]
    for (let j = 0; j < 20; j++)
      bar(
        moon,
        gold,
        path(0.275 + j * 0.25),
        path(0.275 + (j + 1) * 0.25),
        0.013 + 0.037 * sin((j * PI) / 20),
        0.013 + 0.037 * sin(((j + 1) * PI) / 20)
      )
    for (let a of [0, 1, 2, 3]) oval(moon, gem, 0, 0, 0, 0.027, 0.12, 0.042, 8).rotation.z = a * 0.7854
  }
  batch(g)
  g.position.z = offset
  g.children[0].material = polished
  const blank = [],
    eyes = []
  for (let n = 0; n < 11; n++) {
    const radius = 0.065 - 0.0039 * n
    const cell = group(grip)
    cyl(cell, (n + id) % 3 ? dark : c, 0, 0, 0, radius - 0.004, 1, radius, 10)
    cyl(cell, n % 3 === 0 ? gem : gold, 0, -0.422, 0, radius + 0.008, 0.119, radius + 0.009, 10)
    cyl(cell, c, 0, 0.266, 0, radius + 0.002, 0.206, radius + 0.002, 10)
    batch(cell)
    cell.children[0].material = polished
    cell.position.z = blankStart + (n + 0.5) * 0.29
    cell.rotation.x = PI / 2
    cell.scale.y = 0.29
    blank.push(cell)
    if (!(n % 2)) {
      const eye = ring(grip, gold, 0, -0.052, blankStart + (n + 1) * 0.29, 0.052, 0.012)
      eyes.push(eye)
    }
  }
  eyes.at(-1).name = 'Rod tip'
  const crank = group(grip, 0, -0.263, spool + offset)
  crank.name = 'Reel crank'
  bar(crank, dark, [0.166, 0, 0], [0.239, 0, 0], 0.054)
  bar(crank, gold, [0.239, 0, 0], [0.239, 0, -0.139], 0.031)
  bar(crank, dark, [0.237, 0, -0.139], [0.487, 0, -0.139], 0.064)
  oval(crank, c, 0.492, 0, -0.139, 0.061, 0.089, 0.082)
  batch(crank)
  return { blank, eyes, crank, blankStart }
}
