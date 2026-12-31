// Both sheets use a 3 x 2 grid. Bounds are the inner edges of the foil
// frame, excluding the felt between cards. The last row is a little shorter.
const rows = [
  ['bomb', 'defuse', 'pan'],
  ['reverse', 'oracle', 'shuffle'],
  ['skip', 'peek', 'steal'],
  ['swap', 'bottom', 'back'],
]
const prints = new Map()
let preparing

async function sheet(src, firstRow) {
  const image = new Image()
  image.src = src
  await image.decode()
  for (let row = firstRow; row < firstRow + 2; row++) {
    const y = row % 2 ? 608 : 9
    const h = [581, 578, 580, 562][row]
    for (const [i, key] of rows[row].entries()) {
      const page = document.createElement('canvas')
      page.width = 288
      page.height = 405
      const g = page.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.beginPath()
      g.roundRect(0, 0, page.width, page.height, 21)
      g.clip()
      g.drawImage(image, 18 + i * 427, y, 408, h, 0, 0, page.width, page.height)
      prints.set(key, page)
    }
  }
}

// Decode once while entering the building. Only the individual faces and
// the anonymous back remain referenced after the larger sheets are decoded.
export function prepareCatArt() {
  return (preparing ??= Promise.all([
    sheet('./cats-first.webp?v=1', 0),
    sheet('./cats-second.webp?v=1', 2),
  ]).catch((error) => {
    preparing = null
    throw error
  }))
}

export function catPrint(key) {
  return prints.get(key)
}

// Each action travels as the same gold badge seen at the corner of its card.
export function paintAction(g, info) {
  const source = catPrint(info.key)
  const cx = 54,
    cy = ['bottom', 'swap'].includes(info.key) ? 53 : 50
  const r = 40
  g.save()
  g.beginPath()
  g.arc(48, 48, 46, 0, 2 * Math.PI)
  g.clip()
  g.drawImage(source, cx - r, cy - r, 2 * r, 2 * r, 2, 2, 92, 92)
  g.lineWidth = 4
  g.strokeStyle = '#ffe99d'
  g.stroke()
  g.restore()
}
