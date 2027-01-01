import { readFileSync as read, writeFileSync as write } from 'node:fs'
import { strict as assert } from 'node:assert'
const data = (p, type) => 'data:' + type + ';base64,' + read(p).toString('base64')
let page = read('dist/index.html', 'utf8')
const font = (file) => data('dist' + file, 'font/woff2')
const svg = data('dist/mark.svg', 'image/svg+xml')
const lake = data('dist/lake.bin', 'application/octet-stream')
const palace = data('dist/palace.bin', 'application/octet-stream')
const cafe = data('dist/cafe.bin', 'application/octet-stream')
const marina = data('dist/marina.bin', 'application/octet-stream')
const town = data('dist/bay.bin', 'application/octet-stream')
const roadster = data('dist/roadster.bin', 'application/octet-stream')
const safari = data('dist/safari.bin', 'application/octet-stream')
const salon = data('dist/salon.bin', 'application/octet-stream')
const manta = data('dist/manta.bin', 'application/octet-stream')
const satria = data('dist/satria.bin', 'application/octet-stream')
const lime = data('dist/lime.bin', 'application/octet-stream')
const dream = data('dist/dream.bin', 'application/octet-stream')
const bike = data('dist/sh.bin', 'application/octet-stream')
const friends = data('dist/friends.bin', 'application/octet-stream')
const model = data('dist/crew.glb', 'model/gltf-binary')
page = page
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, link) => {
    const css = read('dist' + link, 'utf8').replace(
      /url\((\/assets\/[^)]+\.woff2)\)/g,
      (_, file) => 'url(' + font(file) + ')'
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, (_, link) => {
    const js = read('dist' + link, 'utf8')
      .replaceAll('./friends.bin?v=jaw1', friends)
      .replaceAll('./crew.glb?v=jaw1', model)
      .replaceAll('./roadster.bin?v=bay1', roadster)
      .replaceAll('./safari.bin?v=bay1', safari)
      .replaceAll('./salon.bin?v=motors2', salon)
      .replaceAll('./manta.bin?v=sport1', manta)
      .replaceAll('./satria.bin?v=sport1', satria)
      .replaceAll('./lime.bin?v=sport1', lime)
      .replaceAll('./dream.bin?v=dream1', dream)
      .replaceAll('./sh.bin?v=10-ride', bike)
      .replaceAll('./lake.bin?v=islets1', lake)
      .replaceAll('./palace.bin?v=royal1', palace)
      .replaceAll('./cafe.bin?v=royal2', cafe)
      .replaceAll('./cats-first.webp?v=1', data('dist/cats-first.webp', 'image/webp'))
      .replaceAll('./cats-second.webp?v=1', data('dist/cats-second.webp', 'image/webp'))
      .replaceAll('./bay.bin?v=motors2', town)
      .replaceAll('./marina.bin?v=compass1', marina)
      .replaceAll('</script', '<\\/script')
    return '<script type="module">' + js + '</script>'
  })
  .replaceAll('./mark.svg', svg)
  .replaceAll('./bay-welcome.webp', data('dist/bay-welcome.webp', 'image/webp'))
  .replaceAll('./bay-welcome-wide.webp', data('dist/bay-welcome-wide.webp', 'image/webp'))
const licenses = [
  'three',
  '@dimforge/rapier3d-compat',
  'lucide',
  '@fontsource/nunito',
  '@fontsource/lilita-one',
  '@fontsource/baloo-2',
]
  .map((name) => name + '\n' + read('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
page = page.replace(
  '</body>',
  () => '<script type="text/plain" id="credits">' + licenses + '</script>\n</body>'
)
assert(page.includes(friends))
assert(page.includes(model))
assert(page.includes(town))
assert(page.includes(cafe))
assert(!page.includes('./cats-first.webp') && !page.includes('./cats-second.webp'))
assert(page.includes(palace))
assert(page.includes(marina))
assert(page.includes(lake))
assert(page.includes(manta))
assert(page.includes(roadster) && page.includes(safari) && page.includes(salon))
assert(page.includes(satria))
assert(page.includes(lime))
assert(page.includes(dream))
assert(page.includes(bike))
assert(!page.includes('url(/assets'))
assert(!page.includes('./bay-welcome'))
write('dist/BumpBay.html', page)
console.log('Offline game packed into dist/BumpBay.html')
