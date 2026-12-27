// The CPU-only tests do not render. Stub canvas painting only, and exercise
// the real actor, dressing, pose evaluation, skinning and skeleton matrices.
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
const ctx = new Proxy(
  {},
  {
    get(_, prop) {
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient')
        return () => ({ addColorStop() {} })
      return () => {}
    },
  }
)
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
export async function harness(path = '.') {
  const dir = resolve(path)
  const load = (file) => import(pathToFileURL(resolve(dir, 'src/' + file + '.js')))
  const { Match, dt } = await load('rules')
  const { Plaza } = await load('plaza')
  const { actor, style } = await load('actors')
  let physics = null
  if (existsSync(resolve(dir, 'src/physics.js'))) {
    const { initPhysics, PhysicsWorld } = await load('physics')
    await initPhysics()
    physics = new PhysicsWorld()
  }
  const raw = readFileSync(resolve(dir, 'public/crew.glb'))
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer, '')
  const art = new T.Scene()
  const actors = [0, 1, 2, 3].map((id) => actor(scene, art, id))
  function draw(f, id, t, delta = dt) {
    const m = actors[id]
    m.pose(f, t, delta)
    m.root.scale.setScalar(f.physical?.size || 0.939)
    m.skin()
    m.root.updateMatrixWorld(true)
    m.root.traverseVisible((n) => n.skeleton?.update())
    return m
  }
  return { draw, physics, style, Match, dt, actors, Plaza, scene, bytes: raw.length }
}
