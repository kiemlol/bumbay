import { worldFiles } from '../server/collision-version.js'
import { build } from 'vite'
import { cp, readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { brotliCompressSync, constants } from 'node:zlib'
import { join } from 'node:path'
const dest = 'dist/vm'
await build({ mode: 'vm', build: { outDir: dest + '/client', emptyOutDir: true } })
// Fetch the game in parallel with the starter. Its evaluation (including
// WebGL construction) waits briefly for the radio, never its download.
const game = (await readdir(dest + '/client/assets')).find((f) => /^main-[\w-]+\.js$/.test(f))
if (game) {
  const index = dest + '/client/index.html'
  const preload = '<link rel="modulepreload" crossorigin fetchpriority="low" href="/assets/' + game + '">'
  await writeFile(index, (await readFile(index, 'utf8')).replace('</head>', preload + '\n  </head>'))
}
await mkdir(dest + '/server', { recursive: true })
for (const path of [
  'server/vm.js',
  'server/database.js',
  'server/ownership.js',
  'server/guard-lab.js',
  'server/fishing.js',
  'server/fish-book.js',
  'src/camp/lake.js',
  'src/waterfront.js',
  'src/daylight.js',
  'drizzle/0003_fishing.sql',
  'src/apparel.js',
  'server/phone.js',
  'server/cafe.js',
  'server/playback.js',
  'server/live.js',
  'server/radio.js',
  'server/collision-version.js',
  'server/movement.js',
  'server/sweep.js',
  ...worldFiles,
  'src/pets.js',
  'src/remote.js',
  'src/phone/network.js',
  'src/fleet.js',
  'src/cafe/cards.js',
  'src/cafe/room.js',
  'src/cafe/survival.js',
  'drizzle/0000_cafe.sql',
  'drizzle/0001_phone.sql',
  'drizzle/0002_ownership.sql',
  'node_modules/ws',
  'deploy/bump-bay.service',
  'tools/check-vm.mjs',
  'tools/backup-bumpanti.py',
]) {
  await cp(path, join(dest, path), { recursive: true })
}
await writeFile(dest + '/package.json', JSON.stringify({ type: 'module', private: true }))
await cp('THIRD-PARTY.txt', dest + '/client/THIRD-PARTY.txt')
const url = async (file, type) => 'data:' + type + ';base64,' + (await readFile(file)).toString('base64')
const logo = (await readFile('index.html', 'utf8'))
  .match(/<svg viewBox="0 0 380 115"[\s\S]+?<\/svg>/)[0]
  .replace('<svg ', '<svg class="logo" ')
let fonts = ''
for (const [font, family, weight, subset] of [
  ['lilita-one', 'Lilita One', 400, 'latin'],
  ['baloo-2', 'Baloo 2', 800, 'latin'],
  ['baloo-2', 'Baloo 2', 800, 'vietnamese'],
]) {
  const file =
    'node_modules/@fontsource/' + font + '/files/' + font + '-' + subset + '-' + weight + '-normal.woff2'
  fonts +=
    '@font-face{font-family:"' +
    family +
    '";font-weight:' +
    weight +
    ';src:url("' +
    (await url(file, 'font/woff2')) +
    '") format("woff2");' +
    (subset === 'vietnamese'
      ? 'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;'
      : '') +
    '}'
}
const gate = (await readFile('server/join.html', 'utf8'))
  .replace('<!-- LOGO -->', logo)
  .replace('/* FONTS */', fonts)
  .replace('AVATAR', await url('src/menu/pet0.webp', 'image/webp'))
await writeFile(dest + '/server/join.html', gate)
for (const name of await readdir(dest + '/client', { recursive: true })) {
  if (!/\.(?:js|css|svg|txt|html|glb)$/.test(name)) continue
  const path = join(dest, 'client', name)
  const bytes = await readFile(path)
  if (bytes.length > 1024)
    await writeFile(
      path + '.br',
      brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
    )
}
console.log('Bump Bay VM ready in ' + dest)
