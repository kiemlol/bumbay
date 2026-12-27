// Run the exact same workload as bench.mjs using Chromium's JS/WASM runtime.
// Keep the model, initialisation and shader compilation out of the timing loop.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
const dest = resolve(process.argv[3] ?? 'tmp-benchmark')
mkdirSync(dest, { recursive: true })
for (const [name, dir] of [
  ['v8', process.argv[2] || '../BumpBay-8'],
  ['v9', '.'],
]) {
  const raw = readFileSync(resolve(dir, 'public/crew.glb'))
  const runner = readFileSync('tools/bench.mjs', 'utf8')
  const head = readFileSync('tools/headless.mjs', 'utf8')
  const code = `
import {Match,dt} from './src/rules.js'
import {initPhysics,PhysicsWorld} from './src/physics.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {actor} from './src/actors.js'
await initPhysics()
const physics=new PhysicsWorld()
const raw = Uint8Array.from(atob('${raw.toString('base64')}'),c=>c.charCodeAt(0))
const bytes=raw.length
${head.slice(head.indexOf('const { scene }'), head.indexOf('return { draw,'))}
${runner
  .slice(runner.indexOf('const order ='))
  .replace('console.log(', 'window.benchResult=(')
  .replace('process.version', 'navigator.userAgent')
  .replace('process.argv[2]', String(name === 'v8'))}
`
  const r = await build({
    stdin: { contents: code, resolveDir: resolve(dir) },
    write: false,
    bundle: true,
    format: 'esm',
    minify: true,
  })
  writeFileSync(
    resolve(dest, name + '.html'),
    '<meta charset="utf-8"><script type="module">' +
      r.outputFiles[0].text.replaceAll('</script', '<\\/script') +
      '</script>'
  )
}
