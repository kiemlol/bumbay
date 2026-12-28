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
// The inside of another player's fan is public stage art. Draw a little
// carnival jester, with matching miniature portraits in both index corners.
function jester(g) {
  const ink = '#302046',
    gold = '#ffbe32',
    red = '#ed3159',
    teal = '#098f9a'
  const dot = (x, y, r, fill, stroke, weight = 2) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = weight
      g.stroke()
    }
  }
  const detail = (d, fill, stroke = ink, w = 2.5) => {
    const path = new Path2D(d)
    g.lineJoin = g.lineCap = 'round'
    if (fill) {
      g.fillStyle = fill
      g.fill(path)
    }
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = w
      g.stroke(path)
    }
  }
  rounded(g, 1, 1, 126, 178, 12, gradient(g, 180, '#fff8db', '#fffef9', '#ffe9bd'), '#c97644', 2)
  rounded(g, 6, 6, 116, 168, 8, '#fffcf4', '#e7b569', 1.6)
  for (let i = 0; i < 2; i++) {
    g.save()
    if (i) {
      g.translate(128, 180)
      g.rotate(Math.PI)
    }
    star(g, 99, 34, 8, gold)
    star(g, 112, 20, 4, teal)
    star(g, 96, 17, 3, red)
    star(g, 43, 27, 3, red)
    for (const x of [14, 114]) star(g, x, 61, 3, teal)
    g.restore()
  }
  function portrait() {
    detail('M0 24 Q-5 50 -28 41 L-34 25 Q-37 18 -19 20 Z', teal)
    detail('M0 24 Q6 50 27 41 L34 25 Q36 18 19 20 Z', red)
    dot(0, 31, 7, gold, ink)
    for (const s of [-1, 1]) {
      g.save()
      g.scale(s, 1)
      for (const [x, y] of [
        [27, -9],
        [34, 1],
        [31, 14],
        [21, 18],
      ]) {
        dot(x, y, 10, red, ink)
        dot(x - 2, y - 3, 4, '#ff8686')
      }
      g.restore()
    }
    dot(0, 3, 26, '#ffd994', ink, 3)
    dot(0, 1, 24, '#fff9e4')
    detail('M-22 -10 Q-35 -43 -10 -44 Q-7 -58 3 -42 Q27 -49 39 -22 Q20 -34 17 -10 Z', red)
    detail('M-21 -12 Q-22 -37 -41 -22 Q-29 -53 -4 -40 Q6 -29 -1 -14 Z', teal)
    detail('M-7 -15 L0 -31 L8 -15 Z', gold, ink, 1.3)
    detail('M-24 -14 Q-2 -25 24 -14 L22 -7 Q-3 -15 -23 -7 Z', gold)
    for (const s of [-1, 1]) {
      dot(s * 39, -21, 5, gold, ink)
      dot(s * 39 - 1, -23, 1.9, '#fffcd4')
      dot(s * 10, -1, 3.35, ink)
      dot(s * 10 - 1, -2, 1, 'white')
      dot(s * 17, 7, 4, '#ffaca1')
    }
    detail('M-12 11 Q0 17 12 11 Q0 31 -12 11 Z', red)
    dot(0, 5, 6.8, red, ink, 1.7)
    dot(-2, 3, 2.2, '#fff6e0')
  }
  for (const [x, y, k] of [
    [64, 91, 1],
    [23, 25, 0.31],
    [105, 155, -0.31],
  ]) {
    g.save()
    g.translate(x, y)
    g.scale(k, k)
    portrait()
    g.restore()
  }
}

function card(g, id, game) {
  const back = id === -1
  const { value, suit, color } = back ? {} : face(id, game)
  const uno = game === 'uno'
  rounded(g, 1, 1, 126, 178, 13, gradient(g, 180, '#fff7e0', '#fffffc', '#fff8e6'), '#b47145', 2)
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
  } else {
    // Linen border and a blind-stamped pip remain visible on the sliver
    // of paper below the rank, even in the full thirteen-card fan.
    const light = color === '#d92745' ? '#f4b7a8' : '#c2cddd'
    rounded(g, 6, 6, 116, 168, 9, '#ffffff20', light, 1.2)
    for (const side of [-1, 1]) {
      const x = 64 + side * 45
      star(g, x, 90, 4, light)
      for (const y of [71, 109]) star(g, x, y, 2, light)
    }
    g.save()
    g.translate(64, 90)
    g.rotate(-0.12)
    g.globalAlpha = 0.07
    g.fillStyle = color
    g.beginPath()
    g.ellipse(0, 0, 39, 49, 0, 0, 2 * Math.PI)
    g.fill()
    g.restore()
    const court = 'JQK'.includes(value)
    type(g, suit, 64, court ? 105 : 95, court ? 67 : 78, light)
    type(g, suit, 64, court ? 101 : 91, court ? 67 : 78, color)
    if (court) {
      g.beginPath()
      g.moveTo(50, 61)
      for (const [x, y] of [
        [46, 44],
        [58, 52],
        [64, 39],
        [70, 52],
        [82, 44],
        [78, 61],
      ])
        g.lineTo(x, y)
      g.closePath()
      g.fillStyle = '#ffbf36'
      g.fill()
      g.strokeStyle = '#b56129'
      g.lineWidth = 1.8
      g.stroke()
      star(g, 64, 54, 4, '#fff8de')
    }
  }
  for (let i = 0; i < 2; i++) {
    g.save()
    if (i) {
      g.translate(128, 180)
      g.rotate(Math.PI)
    }
    type(
      g,
      value,
      value.length > 1 ? 22 : 19,
      23,
      value.length > 1 ? 23 : 30,
      uno ? 'white' : color,
      uno ? '#352449' : null,
      2
    )
    if (!uno) type(g, suit, 19, 50, 29, color)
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
  type(g, 'CASINO', 0, 18, 72, '#ffe5a1')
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
    if (key === 'guest') {
      // One texture and one draw per leaf, regardless of viewing side.
      page.width = 512
      page.height = 360
      g.scale(2, 2)
      jester(g)
      g.translate(128, 0)
      card(g, -1, 'back')
    } else if (key === 'gold') {
      rounded(g, 1, 1, 126, 178, 14, gradient(g, 180, '#fff894', '#ffb813', '#ff741b'), '#f59000', 2)
    } else if (key === 'gleam') {
      const r = g.createRadialGradient(64, 90, 2, 64, 90, 62)
      r.addColorStop(0, '#fff6b0')
      r.addColorStop(0.32, '#ffc24379')
      r.addColorStop(1, '#ffb83300')
      g.fillStyle = r
      g.fillRect(0, 0, 128, 180)
      star(g, 64, 90, 61, '#ffcd67')
      star(g, 64, 90, 45, '#fffde9')
    } else if (key === 'shadow') {
      const gradient = g.createRadialGradient(64, 90, 0, 64, 90, 66)
      gradient.addColorStop(0, '#4c0e25a1')
      gradient.addColorStop(1, '#4c0e2500')
      g.fillStyle = gradient
      g.fillRect(0, 0, 128, 180)
    } else if (isTile) tile(g, key)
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
      depthWrite: key !== 'shadow',
      alphaTest: key === 'shadow' ? 0 : 0.3,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    if (key === 'guest') {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          float x=gl_FrontFacing ? vMapUv.x*.5 : 1.-vMapUv.x*.5;
          diffuseColor *= texture2D(map, vec2(x,vMapUv.y));
        `
        )
      }
    }
    if (key === 'gleam') {
      mat.depthWrite = false
      mat.blending = T.AdditiveBlending
      mat.alphaTest = 0
    }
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
  function image(key) {
    return stock(key).map.image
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
