import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { rod } from '../src/angling.js'
import { fishingFrame, fishingSpot } from '../src/framing.js'
test('Both paws stay attached to the grip and crank for a full cast and retrieve, on each Blender rig', async () => {
  const bytes = readFileSync(new URL('../public/crew.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  )
  for (const [i, name] of ['Corgi', 'Mochi', 'Panda', 'Chirp'].entries()) {
    const root = new T.Group(),
      pivot = new T.Group(),
      body = scene.getObjectByName(name)
    const parts = {}
    body.traverse((m) => {
      if (!m.isMesh) parts[m.name.replace(/00[123]$/, '')] = m
    })
    body.position.set(0, 0, 0)
    root.add(pivot)
    pivot.add(body)
    const spot = { x: -5.55 + i * 3.7, z: 1.11 }
    const portrait = fishingSpot(spot, fishingFrame(390 / 844, false).offset)
    const float = () =>
      root.getObjectByName('Fishing float').getWorldPosition(new T.Vector3()).sub(pivot.position)
    pivot.scale.setScalar(1.078)
    const animate = rod(root, i)
    const grip = root.getObjectByName('Rod grip'),
      crank = root.getObjectByName('Reel crank')
    let t = 0
    for (const hook of ['idle', 'wait', 'bite', 'caught', 'idle', 'wait', 'miss']) {
      for (let j = 0; j < (hook === 'wait' ? 140 : 75); j++) {
        t += 1 / 90
        const pose = (position) => {
          pivot.position.set(position.x, 0.039, position.z)
          animate({ pivot, parts }, { hook, hookTime: j / 90, ...position, rare: i === 1 }, t)
          root.updateMatrixWorld(true)
        }
        const tall = j >= 18 && j < 66
        pose(tall ? portrait : spot)
        if (j === 18 || j === 66) {
          const relative = float()
          pose(tall ? spot : portrait)
          assert.ok(relative.distanceTo(float()) < 0.0001, name + ' float moved on rotation during ' + hook)
          pose(tall ? portrait : spot)
        }
        const center = grip.getWorldPosition(new T.Vector3())
        const handle = crank.localToWorld(new T.Vector3(0.424, 0, -0.139))
        const palm = (s) => parts['Paw' + s].getWorldPosition(new T.Vector3())
        assert(palm(-1).distanceTo(center) < 0.0001, name + ' grip ' + hook)
        assert(palm(1).distanceTo(handle) < 0.0001, name + ' crank ' + hook)
      }
    }
  }
})
