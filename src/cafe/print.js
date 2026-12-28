import * as T from 'three'
import { games, face, colors } from './cards.js'

function rounded(g, x, y, w, h, r, fill, stroke, l = 1) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = fill
  g.fill()
  if (stroke) {
    g.lineWidth = l
    g.strokeStyle = stroke
    g.stroke()
  }
}
function type(g, text, x, y, size, ink, border, width = 4) {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '1000 ' + size + 'px Nunito, sans-serif'
  g.lineJoin = 'round'
  if (border) {
    g.lineWidth = width
    g.strokeStyle = border
    g.strokeText(text, x, y)
  }
  g.fillStyle = ink
  g.fillText(text, x, y)
}
function star(g, x, y, r, color) {
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4,
      d = i % 2 ? r * 0.32 : r
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  g.fillStyle = color
  g.fill()
}
function gradient(g, h, ...colors) {
  const grad = g.createLinearGradient(0, 0, 0, h)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  return grad
}
function card(g, id, game) {
  const back = id === -1
  const { value, suit, color } = back ? {} : face(id, game)
  const uno = game === 'uno'
  rounded(g, 1, 1, 126, 178, 13, '#fffcf4', '#e6bb7a', 2)
  if (back) {
    rounded(g, 6, 6, 116, 168, 10, gradient(g, 180, '#ffc234', '#f17022', '#c42b3d'), '#9f263e', 2)
    g.save()
    g.clip()
    for (let i = -200; i < 230; i += 15) {
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i + 150, 180)
      g.strokeStyle = '#ffdc7c55'
      g.stroke()
    }
    g.translate(64, 90)
    g.rotate(-0.28)
    g.beginPath()
    g.arc(0, 0, 39, 0, Math.PI * 2)
    g.fillStyle = '#152d46'
    g.fill()
    g.strokeStyle = '#ffd768'
    g.lineWidth = 4
    g.stroke()
    type(g, 'BUMP', 0, -8, 20, 'white')
    type(g, 'BAY', 0, 12, 23, '#ffca36')
    g.restore()
    for (const y of [29, 151]) star(g, 64, y, 11, '#fff79f')
    return
  }
  if (uno) {
    rounded(g, 6, 6, 116, 168, 10, color || '#222144')
    g.save()
    g.clip()
    if (!color) {
      for (let i = 0; i < 4; i++) {
        g.beginPath()
        g.moveTo(64, 90)
        g.arc(64, 90, 125, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2)
        g.fillStyle = colors[i]
        g.fill()
      }
    }
    g.fillStyle = '#ffffff2c'
    g.beginPath()
    g.ellipse(64, 90, 38, 76, 0.5, 0, 2 * Math.PI)
    g.fill()
    g.restore()
    type(g, value, 64, 96, value.length > 1 ? 60 : 84, '#602859', '#602859', 5)
    type(g, value, 64, 91, value.length > 1 ? 60 : 84, '#fffeef', '#24264e', 4)
    star(g, 95, 45, 10, '#fffedb')
    star(g, 36, 135, 7, '#fffedb')
  } else type(g, suit, 64, 95, 85, color)
  for (let i = 0; i < 2; i++) {
    g.save()
    if (i) {
      g.translate(128, 180)
      g.rotate(Math.PI)
    }
    type(g, value, 25, 25, 26, uno ? 'white' : color, uno ? '#352449' : null, 2)
    if (!uno) type(g, suit, 24, 51, 26, color)
    g.restore()
  }
}
function tile(g, game) {
  const [top, bottom] = {
    uno: ['#844dfb', '#461b8f'],
    tien: ['#0bb499', '#02565e'],
    xi: ['#fb4162', '#970f41'],
  }[game]
  rounded(g, 6, 12, 500, 312, 53, '#9b4728')
  rounded(g, 6, 4, 500, 308, 51, gradient(g, 310, '#fff6ae', '#ffac2a', '#ffe48b'))
  rounded(g, 16, 14, 480, 288, 42, gradient(g, 298, top, bottom), '#fffcdf', 4)
  g.save()
  g.clip()
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10
    g.beginPath()
    g.moveTo(256, 160)
    g.arc(256, 160, 330, a, a + 0.14)
    g.fillStyle = '#ffffff14'
    g.fill()
  }
  g.restore()
  for (const x of [56, 456]) {
    star(g, x, 92, 24, '#fff5a1')
    star(g, x, 258, 15, '#ffdf47')
    star(g, x === 56 ? 96 : 416, 55, 9, 'ivory')
  }
  const cards = { uno: [57, 29, 14], tien: [36, 41, 46], xi: [45, 34, 47] }[game]
  cards.forEach((id, j) => {
    g.save()
    g.translate(256 + (j - 1) * 66, 112 + Math.abs(j - 1) * 12)
    g.rotate((j - 1) * 0.32)
    g.scale(0.76, 0.76)
    g.translate(-64, -90)
    g.shadowColor = '#10013688'
    g.shadowBlur = 8
    g.shadowOffsetY = 4
    card(g, id, game)
    g.restore()
  })
  const label = games[game].title.toLocaleUpperCase('vi')
  type(g, label, 256, 191, 79, '#ffb32d', '#260f36', 20)
  type(g, label, 256, 183, 79, '#fff5cc', '#301a31', 10)
  rounded(g, 144, 233, 224, 54, 26, gradient(g, 300, '#fff', '#ffdb48', '#ffb622'), '#fff4ad', 3)
  type(g, '▶  Chọn', 256, 262, 36, '#532339')
}
function seal(g) {
  g.translate(200, 200)
  g.strokeStyle = '#ffe6a4'
  g.lineWidth = 4
  for (const r of [165, 181]) {
    g.beginPath()
    g.arc(0, 0, r, 0, 2 * Math.PI)
    g.stroke()
  }
  for (let j = 0; j < 32; j++) {
    g.rotate(Math.PI / 16)
    star(g, 174, 0, j % 4 ? 3 : 7, '#ffda78')
  }
  g.rotate(-0.11)
  type(g, 'CÀ PHÊ', 0, -60, 34, '#ffd990')
  type(g, 'MÂY', 0, 18, 100, '#ffe5a1')
  for (let j = -1; j <= 1; j++) star(g, 45 * j, 85, j ? 10 : 17, '#ffcf7e')
}
function arrows(g) {
  g.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    g.save()
    g.translate(200, 200)
    g.rotate(i * Math.PI)
    g.strokeStyle = '#ffc770'
    g.lineWidth = 9
    g.beginPath()
    g.arc(0, 0, 171, 0.22, 2.4)
    g.stroke()
    g.lineTo(-121, 92)
    g.moveTo(-126, 115)
    g.lineTo(-99, 124)
    g.stroke()
    g.restore()
  }
}
// Lazily shared print stock. A printed face can be reused on a card in
// flight, on the table and in the private hand without a second rasterizer.
export function printShop() {
  const materials = new Map(),
    geometry = new T.PlaneGeometry(1, 1)
  function stock(key) {
    if (materials.has(key)) return materials.get(key)
    const page = document.createElement('canvas')
    const isTile = Object.hasOwn(games, key)
    page.width = isTile ? 512 : ['seal', 'arrows'].includes(key) ? 400 : 128
    page.height = isTile ? 330 : ['seal', 'arrows'].includes(key) ? 400 : 180
    const g = page.getContext('2d')
    if (isTile) tile(g, key)
    else if (key === 'arrows') arrows(g)
    else if (key === 'seal') seal(g)
    else {
      const [game, id] = key.split('/')
      card(g, +id, game)
    }
    const texture = new T.CanvasTexture(page)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    const mat = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: true,
      alphaTest: 0.3,
      side: T.DoubleSide,
    })
    materials.set(key, mat)
    return mat
  }
  function paper(parent, key, w, h) {
    const mesh = new T.Mesh(geometry, stock(key))
    mesh.scale.set(w, h, 1)
    mesh.rotation.x = -Math.PI / 2
    parent.add(mesh)
    return mesh
  }
  const urls = new Map()
  function image(key) {
    if (!urls.has(key)) urls.set(key, stock(key).map.image.toDataURL())
    return urls.get(key)
  }
  // Two layers of branching arcs wrap the animal on an electric draw.
  const glow = document.createElement('canvas')
  glow.width = glow.height = 256
  const g = glow.getContext('2d')
  g.translate(128, 128)
  g.shadowBlur = 10
  g.shadowColor = '#18bfff'
  for (let i = 0; i < 7; i++) {
    g.rotate((Math.PI * 2) / 7)
    g.beginPath()
    g.moveTo(64, 0)
    g.lineTo(91, -14)
    g.lineTo(83, 6)
    g.lineTo(106, -9)
    g.lineTo(97, 5)
    g.lineTo(118, 2)
    g.moveTo(91, 0)
    g.lineTo(96, 24)
    g.lineTo(109, 27)
    for (const [w, c] of [
      [5, '#25baff'],
      [2, '#ffffe6'],
    ]) {
      g.strokeStyle = c
      g.lineWidth = w
      g.stroke()
    }
  }
  const flash = new T.SpriteMaterial({
    map: new T.CanvasTexture(glow),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  return { paper, stock, image, flash }
}
