import * as T from 'three'
import { batch, box, cyl, group, oval, ring } from '../art.js'

// Millimetres. The broad back is +Z and the display faces the player's eyes.
export const finishes = [
  [0xe17537, 0xff984c, 0xf69155, 0x933d1c],
  [0x243353, 0x536280, 0x344568, 0x131f36],
  [0xc6c6ca, 0xf9faf7, 0xe6e6eb, 0x75787f],
]
const alloy = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.27 })
const optics = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.16 })
const templates = []
function slab(g, c, x, y, z, w, h, d, r, bevel = 0.34) {
  const path = new T.Shape(),
    a = w / 2 - bevel,
    b = h / 2 - bevel
  path.moveTo(-a + r, -b)
  path.lineTo(a - r, -b)
  path.absarc(a - r, -b + r, r, -Math.PI / 2, 0)
  path.lineTo(a, b - r)
  path.absarc(a - r, b - r, r, 0, Math.PI / 2)
  path.lineTo(-a + r, b)
  path.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI)
  path.lineTo(-a, -b + r)
  path.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5)
  path.closePath()
  const geo = new T.ExtrudeGeometry(path, {
    depth: d - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 7,
  })
  const p = geo.attributes.position,
    colors = new Float32Array(p.count * 3),
    color = new T.Color(c)
  for (let i = 0; i < p.count; i++) color.toArray(colors, i * 3)
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const m = new T.Mesh(geo, alloy)
  m.position.set(x, y, z - d * 0.5 + bevel)
  g.add(m)
}
function frame(id) {
  const [base, edge, panel, dark] = finishes[id]
  const phone = group(),
    body = group(phone),
    glass = group(phone)
  const disk = (g, c, x, y, z, r, d) => {
    const a = cyl(g, c, x, y, z, r, d, r, 28)
    a.rotation.x = Math.PI * 0.5
  }
  slab(body, base, 0, 0, 0, 78, 163.4, 8.75, 13.6, 1.65)
  slab(body, edge, 0, -24.3, 4.19, 70.9, 107.2, 0.88, 10.2)
  slab(body, panel, 0, -24.3, 4.55, 70.2, 106.5, 0.49, 10, 0.2)
  // Satin glass inset with a small polished paw in the Bump Bay edition.
  oval(body, base, 0, -25, 4.85, 5, 3.92, 0.14)
  for (let i = 0; i < 4; i++)
    oval(body, base, (i - 1.5) * 3.32, -18.5 - (i === 0 || i === 3 ? 2 : 0), 4.85, 1.47, 2.05, 0.14)
  slab(body, base, 0, 56, 5.08, 71, 44.7, 3.3, 10, 1.37)
  slab(body, edge, 0, 56, 6.52, 69.5, 43.05, 0.59, 9.6, 0.23)
  slab(body, base, 0, 56, 6.8, 68.86, 42.38, 0.32, 9.4, 0.12)
  for (const [x, y] of [
    [-22.7, 66.2],
    [-22.7, 45.4],
    [-4.2, 55.8],
  ]) {
    disk(body, dark, x, y, 7.38, 9.62, 1.26)
    disk(body, edge, x, y, 8.4, 9.15, 2.02)
    ring(body, base, x, y, 9.28, 8.74, 0.48)
    disk(glass, 0x100f1a, x, y, 9.49, 8.4, 0.7)
    ring(glass, 0x313443, x, y, 9.9, 7.81, 0.29)
    disk(glass, 0x19223e, x, y, 9.9, 4.94, 0.34)
    disk(glass, 0x090c1d, x, y, 10.12, 3.45, 0.28)
    oval(glass, 0x374988, x - 0.68, y + 0.73, 10.32, 1.39, 1.68, 0.28)
    oval(glass, 0xc5f4ff, x - 1.33, y + 1.61, 10.63, 0.53, 0.4, 0.09)
    oval(glass, 0x642e72, x + 1.62, y - 1.54, 10.45, 0.71, 0.58, 0.17)
  }
  disk(glass, 0x111525, 24.2, 44.95, 7.12, 3.86, 0.5)
  disk(glass, 0x333246, 24.2, 44.95, 7.45, 2.32, 0.22)
  disk(glass, dark, 24.2, 56, 7.16, 0.68, 0.41)
  disk(body, edge, 24.2, 67, 7.19, 4.25, 0.52)
  disk(body, 0xfff8dc, 24.2, 67, 7.6, 3.64, 0.38)
  ring(body, 0xffcf87, 24.2, 67, 7.86, 2.41, 0.18)
  for (const [s, y, h] of [
    [1, 43, 7],
    [1, 27, 13],
    [1, 10, 13],
    [-1, 19, 19],
    [-1, -44, 17],
  ]) {
    box(body, dark, 39 * s, y, 0, 0.81, h + 1, 3, 0.4)
    box(body, y === -44 ? dark : edge, 39.35 * s, y, 0, 1.16, h, 2.7, 0.54)
  }
  for (const s of [-1, 1]) {
    for (const y of [-64, 64]) box(body, dark, 38.98 * s, y, 0, 0.1, 1.4, 6)
    for (let j = 0; j < 5; j++) cyl(glass, 0x131523, (12 + j * 2.52) * s, -81.73, 0, 0.82, 0.24)
  }
  box(glass, 0x17121b, 0, -81.69, 0, 9.7, 0.25, 3.2, 0.1)
  slab(glass, 0x090e17, 0, 0, -4.28, 76.4, 161.9, 0.96, 12.77)
  batch(body)
  body.children[0].material = alloy
  batch(glass)
  glass.children[0].material = optics
  return phone
}

// One small emissive screen per app, shared by visitors. Never display real
// private posts or the contents of messages to nearby players.
const screens = new Map()
function display(mode) {
  if (screens.has(mode)) return screens.get(mode)
  const canvas = document.createElement('canvas')
  canvas.width = 444
  canvas.height = 948
  const c = canvas.getContext('2d')
  c.scale(3, 3)
  function rect(x, y, w, h, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  const shade = c.createLinearGradient(0, 0, 130, 316)
  shade.addColorStop(0, '#172049')
  shade.addColorStop(0.44, '#fc783b')
  shade.addColorStop(0.65, '#a62d20')
  shade.addColorStop(1, '#140e29')
  const camera = ['selfie', 'rear', 'record'].includes(mode)
  rect(0, 0, 148, 316, 23, camera ? '#101122' : mode === 'home' ? shade : '#e7f4ff')
  if (camera) {
    rect(0, 43, 148, 202, 0, '#8bddfe')
    rect(0, 174, 148, 71, 0, '#4dbaa6')
    if (mode === 'selfie') {
      rect(28, 83, 92, 95, 46, '#ffca93')
      rect(42, 160, 64, 77, 29, '#f19457')
    }
    rect(56, 257, 36, 36, 18, mode === 'record' ? '#ff3521' : 'white')
  } else if (mode === 'home') {
    c.save()
    c.beginPath()
    c.roundRect(0, 0, 148, 316, 23)
    c.clip()
    c.save()
    c.translate(74, 159)
    c.rotate(0.55)
    const ocean = c.createLinearGradient(18, 0, 103, 0)
    ocean.addColorStop(0, '#ffd0a4')
    ocean.addColorStop(0.044, '#7c6d98')
    ocean.addColorStop(0.15, '#213969')
    ocean.addColorStop(1, '#070a20')
    rect(18, -126, 147, 389, 70, ocean)
    c.restore()
    c.font = 'bold 34px sans-serif'
    c.textAlign = 'center'
    c.fillStyle = 'white'
    c.fillText('9:41', 74, 84)
    c.font = 'bold 6px sans-serif'
    c.fillText('Vịnh Bông', 74, 51)
    c.font = 'bold 5px sans-serif'
    c.fillText('9:41', 26, 14)
    for (let i = 0; i < 4; i++) rect(108 + i * 2, 14 - i, 1.25, 1.5 + i, 0.5, 'white')
    rect(119, 11, 9, 4, 1, 'white')
    for (let j = 0; j < 4; j++) {
      const x = 10 + j * 34
      rect(x, 109, 25, 25, 7, ['#ced5e1', '#fffdf9', '#1676ff', '#9947f6'][j])
      c.fillStyle = 'white'
      c.fillText(['Camera', 'Ảnh', 'Bumbook', 'BumChat'][j], x + 12, 142)
    }
    rect(14, 116, 17, 12, 3, '#121622')
    rect(19, 118, 8, 8, 4, '#dadee5')
    rect(20, 119, 6, 6, 3, '#171d34')
    for (let j = 0; j < 8; j++)
      rect(
        53 + Math.sin(j * 0.785) * 6,
        118 + Math.cos(j * 0.785) * 6,
        7,
        7,
        3.5,
        'hsl(' + 45 * j + ',92%,59%)'
      )
    c.font = 'bold 24px sans-serif'
    c.fillStyle = '#fff'
    c.fillText('b', 90, 131)
    rect(116, 114, 17, 15, 7, 'white')
    rect(118, 125, 4, 5, 2, 'white')
    rect(38, 229, 72, 13, 6.5, '#ffffff40')
    c.font = 'bold 6px sans-serif'
    c.fillStyle = 'white'
    c.fillText('Xem nhân vật', 74, 238)
    rect(8, 251, 132, 43, 16, '#ffffff4f')
    for (let j = 0; j < 3; j++) rect(23 + j * 38, 259, 26, 26, 8, ['#abb4c9', '#ff5540', '#151c2f'][j])
    c.font = 'bold 18px sans-serif'
    c.fillStyle = 'white'
    c.fillText('×', 74, 278)
    c.strokeStyle = '#f7f9ff'
    c.lineWidth = 1.8
    for (const r of [4, 8]) {
      c.beginPath()
      c.arc(36, 272, r, 0, Math.PI * 2)
      c.stroke()
    }
    c.beginPath()
    c.roundRect(104, 266, 16, 12, 3)
    c.stroke()
    c.beginPath()
    c.arc(112, 272, 3, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  } else {
    rect(10, 26, 128, 26, 9, '#2474f6')
    for (let i = 0; i < 6; i++) rect(i % 2 ? 52 : 12, 66 + 34 * i, 82, 26, 12, i % 2 ? '#6e53ff' : '#bad3ec')
  }
  rect(52, 5, 44, 11, 6, '#060813')
  rect(86, 8, 5, 5, 2.5, '#152445')
  rect(47, 307, 54, 3, 1.5, '#ffffff')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true })
  screens.set(mode, mat)
  return mat
}
const panelGeometry = new T.PlaneGeometry(73.7, 158.4)
export function makePhone(finish = 0) {
  const root = group()
  root.name = 'Bump Bay · 17 Pro Max'
  const body = (templates[finish] ??= frame(finish)).clone()
  const screen = new T.Mesh(panelGeometry, display('home'))
  screen.position.z = -4.83
  screen.rotation.y = Math.PI
  body.add(screen)
  root.add(body)
  body.scale.setScalar(0.00575)
  return {
    root,
    screen,
    update(mode) {
      screen.material = display(mode)
    },
  }
}

// Inspect the same mesh used by the characters. Render only when the user
// changes the finish or turns the phone, with the game's shared thumbnail target.
export function phoneStudio() {
  const stage = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 1, 0.1, 12)
  camera.position.set(0, 0, 2.63)
  const key = new T.DirectionalLight(0xfff9f4, 2.28)
  key.position.set(-3, 4, 6)
  const rim = new T.DirectionalLight(0xffece0, 2.05)
  rim.position.set(4, 1, -1)
  stage.add(new T.HemisphereLight(0xffffff, 0xd7deff, 1.66), key, rim)
  const models = []
  return (finish, angle, pitch) => {
    const phone = (models[finish] ??= makePhone(finish).root)
    for (const m of models) if (m) m.visible = m === phone
    if (!phone.parent) stage.add(phone)
    phone.rotation.set(pitch, angle, -0.08, 'ZXY')
    return { stage, camera }
  }
}
