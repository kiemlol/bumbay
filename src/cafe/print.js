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

// Artwork in a 128 x 180 design space. Large corner marks stay legible when
// the middle of a card is hidden behind the next leaf of a fan.
function artFace(g, info, night) {
  const { key, value, color } = info
  const gold = '#ffce52',
    cream = '#fff5cf',
    ink = '#211940'
  const circle = (x, y, r, fill, stroke, w = 2) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
    if (stroke) {
      g.lineWidth = w
      g.strokeStyle = stroke
      g.stroke()
    }
  }
  const shape = (path, fill, edge = ink, width = 2) => {
    const d = new Path2D(path)
    g.lineJoin = g.lineCap = 'round'
    if (fill) {
      g.fillStyle = fill
      g.fill(d)
    }
    if (edge) {
      g.strokeStyle = edge
      g.lineWidth = width
      g.stroke(d)
    }
  }
  const rays = (n, r, s, fill, stroke, rotation = -Math.PI / 2) => {
    g.beginPath()
    for (let i = 0; i < 2 * n; i++) {
      const a = rotation + (Math.PI * i) / n,
        d = i % 2 ? s : r
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    }
    g.closePath()
    g.fillStyle = fill
    g.fill()
    g.lineWidth = 2
    g.strokeStyle = stroke
    g.stroke()
  }
  function eyes(y) {
    for (const side of [-1, 1]) {
      circle(11 * side, y, 3.8, ink)
      circle(11 * side - 1, y - 1.2, 1.25, '#fff')
      circle(16 * side, y + 6, 3.8, '#ff9279')
    }
    shape('M-5 5 Q0 11 5 5', null, ink, 2.5)
  }
  // Independent silhouettes for the four suits and nine cat actions.
  function sign() {
    switch (key) {
      case 'sun':
        rays(12, 41, 29, '#ffae32', cream)
        circle(0, 0, 26, '#ffe368', '#a95326')
        shape('M-19 -9 Q-9 -26 9 -19', null, '#fffcba', 4)
        eyes(-1)
        break
      case 'moon':
        shape('M16 -34 C-39 -49 -56 28 -5 36 Q22 40 35 12 Q-5 27 -7 -9 Q-7 -25 16 -34Z', '#fff3b0', cream, 3)
        shape('M-26 -10 Q-21 -6 -16 -11 M-23 0 Q-17 5 -13 0', null, ink, 3)
        circle(-27, -2, 3, '#ffb081')
        star(g, 17, -11, 15, gold)
        star(g, 27, -26, 4, cream)
        break
      case 'star':
        rays(5, 41, 22, '#ffe371', cream)
        eyes(-1)
        break
      case 'wild':
        shape(
          'M-28 25 L-16 20 L-5 -36 Q8 -45 30 -15 L14 -19 L25 16 L36 20 Q14 40 -28 25Z',
          '#7045bb',
          cream,
          3
        )
        shape('M-14 4 Q-3 12 19 0 L23 13 Q7 24 -17 18Z', gold, ink)
        star(g, -1, -12, 9, cream)
        star(g, 30, -30, 9, gold)
        break
      case 'bomb':
        rays(10, 33, 19, '#ff7145', '#ffdd6b')
        circle(0, 4, 20, ink, cream)
        shape('M-5 -16 L-5 -23 L5 -23 L5 -16', ink, cream)
        shape('M0 -23 Q-1 -33 13 -30', null, cream, 3)
        star(g, 15, -29, 8, '#ffed50')
        type(g, '!', 0, 8, 25, cream)
        break
      case 'pan':
        shape('M-6 4 L18 -30 Q24 -36 28 -30 Q31 -26 24 -20 L4 10Z', '#fa9654', cream, 3)
        circle(-7, 6, 23, '#36375a', cream, 3)
        circle(-7, 6, 17, ink, '#8685ab')
        type(g, '×2', -6, 7, 20, gold)
        break
      case 'skip':
        shape('M-24 -20 L5 0 L-24 20Z M5 -20 L32 0 L5 20Z', cream, ink, 3)
        break
      case 'reverse':
        for (let i = 0; i < 2; i++) {
          shape('M-29 2 Q-27 -21 5 -20 L5 -29 L28 -15 L6 1 L6 -9 Q-16 -11 -29 2Z', i ? gold : cream, ink)
          g.rotate(Math.PI)
        }
        break
      case 'swap':
        for (let i = 0; i < 2; i++) {
          rounded(g, -28, -18, 20, 29, 4, i ? gold : cream, ink, 2)
          shape('M-6 -15 L7 -15 L7 -23 L23 -11 L7 0 L7 -6 L-6 -6Z', i ? cream : gold, ink)
          g.rotate(Math.PI)
        }
        break
      case 'shuffle':
        for (let i = -1; i <= 1; i++) {
          g.save()
          g.translate(i * 14, Math.abs(i) * 5)
          g.rotate(i * 0.44)
          rounded(g, -13, -22, 26, 40, 4, i ? cream : gold, ink, 2)
          star(g, 0, -2, 10, color)
          g.restore()
        }
        break
      case 'peek':
        shape('M-33 0 Q0 -40 33 0 Q0 40 -33 0Z', cream, ink, 2)
        circle(0, 0, 14, '#4bcfec', ink)
        circle(0, 0, 9, ink)
        star(g, -4, -4, 5, cream)
        break
      case 'steal':
        for (const [x, y] of [
          [-21, -6],
          [-8, -19],
          [9, -19],
          [22, -5],
        ])
          circle(x, y, 7, gold, ink)
        shape('M-18 10 Q0 -17 18 10 Q27 25 0 19 Q-26 25 -18 10Z', cream, ink)
        break
      case 'defuse':
        shape(
          'M-27 -16 L-13 -30 L2 -14 L-5 -4 L14 15 L24 8 Q35 22 11 32 L-12 8 L-4 1 L-14 -9Z',
          '#ffd04f',
          ink,
          3
        )
        shape('M-23 -15 L-13 -24 L-6 -15 L-14 -9Z', color, ink, 1.8)
        star(g, 18, -17, 11, cream)
    }
  }
  rounded(g, 1, 1, 126, 178, 12, gradient(g, 180, cream, gold, cream), '#be793d', 2)
  rounded(g, 5, 5, 118, 170, 9, gradient(g, 178, color, night ? ink : color, ink), cream, 1.5)
  for (let i = 0; i < 22; i++) {
    const a = (i * Math.PI) / 11
    star(g, 64 + 51 * Math.cos(a), 86 + 50 * Math.sin(a), i % 3 ? 2 : 4, '#ffedb9a0')
  }
  g.save()
  g.translate(64, 84)
  if (night) {
    circle(0, 0, 45, '#ffffff13', '#ffd97699', 1.2)
    sign()
  } else {
    // A sailor kitten in a life ring, holding its action medallion.
    circle(0, 0, 43, '#ffffff24', '#ffe7ac', 2)
    shape(
      'M-32 -18 L-34 -46 Q-33 -53 -11 -37 Q1 -40 11 -37 Q33 -54 34 -46 L32 -18 Q47 19 0 20 Q-44 17 -32 -18Z',
      key === 'bomb' ? '#75658c' : '#fff1cf',
      ink,
      2
    )
    for (const s of [-1, 1]) {
      g.save()
      g.scale(s, 1)
      shape('M20 -34 L29 -41 L29 -27Z', '#ec8e81', null)
      shape('M24 -11 L38 -15 M24 -7 L38 -6', null, ink, 1.3)
      g.restore()
    }
    g.save()
    g.translate(0, -15)
    eyes(0)
    shape('M-3 2 Q0 0 3 2 L0 5Z', '#a7473e', ink, 1)
    g.restore()
    circle(0, 20, 26, color, cream, 2)
    for (const s of [-1, 1]) circle(s * 26, 17, 7, '#fff2d1', ink, 2)
    g.translate(0, 20)
    g.scale(0.7, 0.7)
    sign()
  }
  g.restore()
  for (const [x, y] of [
    [19, 22],
    [109, 158],
  ]) {
    circle(x, y, 15, color, cream)
    g.save()
    g.translate(x, y)
    const size = night ? 0.32 : 0.4
    g.scale(size, size)
    sign()
    g.restore()
  }
  if (!night) type(g, key === 'pan' ? '×2' : key === 'peek' ? '×3' : '', 19, 47, 15, cream, ink, 2)
  else star(g, 106, 21, 9, gold)
  type(g, value, 62, 141, 16.5, cream, ink, 3)
}

function card(g, id, game) {
  if (id !== -1 && games[game]?.survival) return artFace(g, face(id, game), game === 'bluff')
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
    bluff: ['#3276ef', '#212165'],
    cats: ['#ffae43', '#ae3228'],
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
  const cards = {
    uno: [57, 29, 14],
    tien: [36, 41, 46],
    xi: [45, 34, 47],
    bluff: [6, 18, 0],
    cats: [0, 96, 84],
  }[game]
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
  const size = game === 'bluff' ? 49 : 79
  type(g, label, 256, 191, size, '#ffb32d', '#260f36', 20)
  type(g, label, 256, 183, size, '#fff5cc', '#301a31', 10)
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
  function stock(request) {
    if (materials.has(request)) return materials.get(request)
    let key = request
    const [game, id] = key.split('/')
    if (games[game]?.survival && id != null) {
      if (+id === -1) key = 'back/-1'
      else key = game + '/' + face(+id, game).key
      if (materials.has(key)) {
        const shared = materials.get(key)
        materials.set(request, shared)
        return shared
      }
    }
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
      if (games[game]?.survival && +id >= 0) {
        page.width = 256
        page.height = 360
        g.scale(2, 2)
      }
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
    if (request !== key) materials.set(request, mat)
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
