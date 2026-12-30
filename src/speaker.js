import * as T from 'three'
import { group, box, oval, cyl, ring, batch, decal, shadow } from './art.js'
import { speaker } from './station.js'
const { PI, sin, cos } = Math
const ink = 0x132641,
  lacquer = 0x124a62,
  teal = 0x16b5b5,
  honey = 0xffb340,
  gilt = 0xffde83,
  jade = 0x56f6d4,
  black = 0x090f22,
  white = 0xfff0ce,
  coral = 0xff4b50
const sides = [-1, 1]

function turned(parent, x, y, profile, color) {
  const geo = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)).reverse(), 44)
  const c = new T.Color(color),
    data = new Float32Array(geo.attributes.position.count * 3)
  for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
  geo.setAttribute('color', new T.BufferAttribute(data, 3))
  const surface = new T.Mesh(geo)
  surface.rotation.x = PI / 2
  surface.position.set(x, y, 0)
  parent.add(surface)
}
function dial(g, x, y, z, r, h, c) {
  const d = cyl(g, c, x, y, z, r, h, r, 32)
  d.rotation.x = PI / 2
}
function driver(body, leds, centers, y0, radius) {
  const mount = (parent) => {
    const frame = group(parent, 0, y0, 0.101)
    frame.scale.set(radius, radius, 1)
    return frame
  }
  const g = mount(body),
    lights = mount(leds),
    cones = mount(centers)
  const x = 0,
    y = 0
  dial(g, x, y, 0.429, 0.483, 0.068, black)
  ring(g, honey, x, y, 0.491, 0.453, 0.026)
  ring(g, white, x, y, 0.507, 0.449, 0.008)
  // Deep turned cone inside a rolled rubber surround and a stepped bezel.
  turned(
    g,
    x,
    y,
    [
      [0.045, 0.47],
      [0.11, 0.486],
      [0.145, 0.477],
      [0.23, 0.497],
      [0.285, 0.531],
      [0.32, 0.555],
      [0.344, 0.552],
      [0.35, 0.478],
    ],
    0x293552
  )
  turned(
    g,
    x,
    y,
    [
      [0.285, 0.52],
      [0.32, 0.57],
      [0.341, 0.593],
      [0.369, 0.589],
      [0.395, 0.564],
      [0.403, 0.507],
    ],
    ink
  )
  ring(g, black, x, y, 0.548, 0.312, 0.01)
  ring(g, 0x65718b, x, y, 0.578, 0.333, 0.005)
  ring(lights, jade, x, y, 0.534, 0.414, 0.015)
  ring(lights, gilt, x, y, 0.56, 0.298, 0.007)
  oval(cones, black, x, y, 0.51, 0.176, 0.176, 0.083)
  oval(cones, honey, x, y, 0.53, 0.135, 0.135, 0.084)
  oval(cones, gilt, x, y, 0.566, 0.095, 0.095, 0.055)
  oval(cones, white, x - 0.035, y + 0.047, 0.617, 0.021, 0.012, 0.006, 10)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8
    dial(g, x + 0.469 * cos(a), y + 0.469 * sin(a), 0.509, 0.013, 0.017, gilt)
  }
}

function sparkNotes(root) {
  // A single billboard texture also stays legible from the rear.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.shadowColor = '#fff'
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.ellipse(49, 93, 25, 18, -0.46, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(58, 94)
  ctx.lineTo(58, 16)
  ctx.lineTo(70, 16)
  ctx.bezierCurveTo(78, 38, 118, 27, 94, 73)
  ctx.bezierCurveTo(96, 49, 81, 59, 71, 48)
  ctx.lineTo(71, 94)
  ctx.fill()
  const tex = new T.CanvasTexture(canvas)
  return Array.from({ length: 5 }, (_, i) => {
    const note = new T.Sprite(
      new T.SpriteMaterial({
        map: tex,
        color: [0xffdd55, 0x7affef, 0xff7795, 0xffffff, 0x60eaff][i],
        depthWrite: false,
      })
    )
    root.add(note)
    return note
  })
}
export function buildSpeaker(scene) {
  const root = group(scene, speaker.x, 0, speaker.z)
  root.name = 'Loa Vịnh Bông'
  root.rotation.y = speaker.yaw
  const g = group(root),
    lights = group(root),
    cones = group(root)
  const sh = shadow(root, 2.75, 2.36, 0.62)
  sh.position.y = 0.018
  // Upright cabinet, with a separate lacquered front, bright seam and inset back.
  const bodyY = 1.53
  box(g, ink, 0, bodyY, 0, 1.515, 2.864, 1.04, 0.167)
  box(g, teal, 0, bodyY, -0.124, 1.554, 2.899, 0.795, 0.186)
  box(g, gilt, 0, bodyY, 0.102, 1.56, 2.894, 0.146, 0.072)
  box(g, honey, 0, bodyY, 0.284, 1.544, 2.88, 0.495, 0.16)
  box(g, gilt, 0, bodyY, 0.44, 1.48, 2.801, 0.22, 0.106)
  box(g, ink, 0, bodyY, 0.481, 1.427, 2.751, 0.177, 0.086)
  box(g, lacquer, 0, bodyY, 0.522, 1.382, 2.715, 0.115, 0.056)
  box(g, ink, 0, bodyY, -0.492, 1.27, 2.633, 0.114, 0.052)
  box(g, lacquer, 0, bodyY, -0.517, 1.196, 2.569, 0.096, 0.042)

  // Independent diaphragms share the beat. Keep both circular, larger bass below.
  driver(g, lights, cones, 0.839, 1.255)
  driver(g, lights, cones, 1.981, 1.01)
  for (const s of sides) {
    for (const d of sides) {
      box(g, black, s * 0.505, 0.081, d * 0.33, 0.35, 0.16, 0.268, 0.058)
      box(g, honey, s * 0.505, 0.139, d * 0.33, 0.354, 0.066, 0.274, 0.031)
    }
    for (const h of [0.27, 1.457, 2.413, 2.813]) dial(g, s * 0.617, h, 0.578, 0.021, 0.027, gilt)

    // Tweeters framing the display, with horizontal grille slats.
    const u = 0.525 * s
    dial(g, u, 2.653, 0.596, 0.11, 0.044, black)
    ring(g, gilt, u, 2.653, 0.622, 0.098, 0.01)
    oval(g, teal, u, 2.653, 0.612, 0.075, 0.075, 0.021)
    for (let i = -2; i <= 2; i++)
      box(g, ink, u, 2.653 + i * 0.027, 0.632, 0.154 - Math.abs(i) * 0.021, 0.009, 0.013, 0)

    // Short folding handle and top controls, tucked below the grip.
    box(g, ink, s * 0.447, 2.977, -0.13, 0.23, 0.138, 0.304, 0.046)
    box(g, honey, s * 0.447, 3.114, -0.13, 0.124, 0.314, 0.162, 0.052)
    dial(g, ink, s * 0.447, 3.035, -0.039, 0.066, 0.061)
    dial(g, gilt, s * 0.447, 3.035, -0.004, 0.045, 0.029)
    const k = s * 0.529
    cyl(g, ink, k, 2.969, 0.25, 0.114, 0.068, 0.119)
    cyl(g, gilt, k, 3.016, 0.25, 0.101, 0.1)
    cyl(g, s < 0 ? coral : teal, k, 3.067, 0.25, 0.095, 0.041)
    box(g, white, k, 3.09, 0.299, 0.018, 0.012, 0.069, 0)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      box(g, honey, k + sin(a) * 0.103, 3.022, 0.25 + cos(a) * 0.103, 0.011, 0.059, 0.011, 0)
    }
    // Molded side gills, metal side guards and rear inputs.
    for (const h of [0.84, 2.102]) {
      box(g, ink, s * 0.776, h, -0.161, 0.036, 0.733, 0.328, 0.016)
      for (let j = -4; j <= 4; j++) box(g, 0x2c7483, s * 0.797, h + j * 0.071, -0.161, 0.019, 0.026, 0.273, 0)
    }
    box(g, ink, s * 0.775, 1.472, -0.191, 0.034, 0.222, 0.413, 0.017)
    box(g, honey, s * 0.794, 1.482, -0.191, 0.033, 0.05, 0.358, 0.015)
    for (const y of [0.344, 1.461, 2.711]) dial(g, gilt, 0.522 * s, y, -0.57, 0.021, 0.024)
    ring(g, honey, s * 0.177, 0.397, -0.575, 0.063, 0.012)
    dial(g, s > 0 ? white : coral, s * 0.177, 0.397, -0.575, 0.042, 0.032)
  }
  box(g, honey, 0, 3.231, -0.13, 1.015, 0.128, 0.163, 0.063)
  box(g, ink, 0, 3.238, -0.13, 0.683, 0.166, 0.196, 0.081)
  for (let i = -4; i <= 4; i++) box(g, lacquer, i * 0.071, 3.241, -0.13, 0.027, 0.18, 0.204, 0.013)
  for (let i = -2; i <= 2; i++)
    box(g, i === -2 ? coral : white, 0.15 * i, 2.986, 0.264, 0.125, 0.08, 0.185, 0.027)
  box(g, black, 0, 2.653, 0.583, 0.785, 0.331, 0.089, 0.043)
  dial(g, black, 0, 2.192, -0.571, 0.385, 0.037)
  ring(g, teal, 0, 2.192, -0.594, 0.37, 0.027)
  ring(g, gilt, 0, 2.192, -0.601, 0.324, 0.012)
  for (let j = -4; j <= 4; j++)
    box(g, lacquer, 0, 2.192 + j * 0.065, -0.608, 2 * Math.sqrt(0.31 ** 2 - (j * 0.065) ** 2), 0.03, 0.024, 0)
  box(g, ink, 0, 1.106, -0.568, 0.926, 0.98, 0.051, 0.023)
  for (let i = -4; i <= 4; i++) box(g, black, 0, 0.979 + 0.06 * i, -0.603, 0.746, 0.027, 0.021, 0)
  const badge = (x, y, z, dir) => {
    const m = decal(
      root,
      x,
      y,
      z,
      0.718,
      0.174,
      (c, w, h) => {
        c.fillStyle = '#ffe69b'
        c.font = '1000 86px Nunito, sans-serif'
        c.textAlign = 'center'
        c.fillText('BUMP FM', w / 2, 94)
      },
      512,
      124
    )
    m.rotation.set(0, dir, 0)
  }
  badge(0, 2.714, 0.631, 0)
  badge(0, 1.414, -0.602, PI)
  // Fifteen columns of level LEDs beneath the station name.
  const bars = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.014, 0.009), new T.MeshBasicMaterial(), 75)
  root.add(bars)
  bars.frustumCulled = false
  const m = new T.Matrix4(),
    col = new T.Color()
  batch(g)
  batch(lights)
  batch(cones)
  lights.children[0].material = new T.MeshBasicMaterial({ vertexColors: true })
  g.children[0].material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.14,
  })
  const notes = sparkNotes(root)
  const wave = ring(root, 0x41efda, 0, 0.038, 0, 1, 0.014)
  wave.rotation.x = -PI / 2
  wave.material = new T.MeshBasicMaterial({
    color: jade,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  })
  const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let frame = -1
  return (camera, station, overview) => {
    root.visible =
      overview ||
      camera.position.distanceToSquared(root.position) < (Math.min(106, scene.fog?.far ?? 106) + 3) ** 2
    if (!root.visible) return
    const time = station?.time ?? 0,
      sound = station?.energy ?? 0
    const active = !!station && !overview && !reduce
    const tick = Math.floor(time * 24)
    if (tick === frame && wave.visible === active) return
    frame = tick
    const chill = station?.track === 'chill'
    const beat = active ? 0.45 + 0.35 * sin(time * (chill ? 8 : 12)) + 0.4 * sound : 0
    cones.position.z = 0.035 * beat
    lights.children[0].material.color.setScalar(1 + 0.55 * beat)
    let n = 0
    for (let i = 0; i < 15; i++) {
      const h = active
        ? 1 + Math.floor(4 * Math.min(1, 0.34 + 0.31 * sin(i * 2 + time * 6) + sound * 0.58))
        : 1
      for (let j = 0; j < h; j++) {
        bars.setMatrixAt(n, m.makeTranslation((i - 7) * 0.044, 2.534 + j * 0.022, 0.632))
        bars.setColorAt(n++, col.setHex(j >= 4 ? coral : j >= 2 ? gilt : jade))
      }
    }
    bars.count = n
    bars.instanceMatrix.needsUpdate = true
    bars.instanceColor.needsUpdate = true
    for (const [i, note] of notes.entries()) {
      note.visible = active
      const u = (time * (chill ? 0.36 : 0.46) + i / notes.length) % 1
      note.position.set(
        (i % 2 ? -1 : 1) * (0.63 + 0.68 * u) + 0.17 * sin(time * 3 + i),
        2.67 + u * 1.5,
        0.14 * cos(time * 2 + i)
      )
      note.material.rotation = 0.22 * sin(time * 3 + i)
      note.scale.setScalar((0.31 + 0.12 * beat) * Math.sin(PI * u) ** 0.53)
      note.material.opacity = Math.min(1, (1 - u) * 4)
    }
    const cycle = (time * (chill ? 0.69 : 0.96)) % 1
    wave.visible = active
    wave.scale.setScalar(1.05 + 0.86 * cycle)
    wave.material.opacity = 0.74 * (1 - cycle)
    wave.material.color.setHex(chill ? jade : gilt)
  }
}
