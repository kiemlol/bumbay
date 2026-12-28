import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
import { rod } from '../src/angling.js'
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
    const portrait = { x: spot.x + 3.7, z: spot.z - 6.3 }
    const float = () =>
      root.getObjectByName('Fishing float').getWorldPosition(new T.Vector3()).sub(pivot.position)
    pivot.scale.setScalar(1.078)
    const animate = rod(root, i, i)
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

test('Camp backswing is reversible with the meter and keeps the grip in the palm', async () => {
  const bytes = readFileSync(new URL('../public/crew.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  )
  const root = new T.Group(),
    pivot = new T.Group(),
    body = scene.getObjectByName('Corgi'),
    parts = {}
  body.traverse((m) => {
    if (!m.isMesh) parts[m.name.replace(/00[123]$/, '')] = m
  })
  body.position.set(0, 0, 0)
  root.add(pivot)
  pivot.add(body)
  const animate = rod(root, 0)
  const f = {
    camp: true,
    session: {},
    hook: 'idle',
    hookTime: 1,
    age: 1,
    x: 0,
    z: 0,
    angle: 0,
    depth: -0.423,
  }
  const grip = root.getObjectByName('Rod grip')
  function sample(power) {
    pivot.position.set(0, 0, 0)
    animate({ pivot, parts }, { ...f, charge: power }, 1)
    root.updateMatrixWorld(true)
    const hand = parts['Paw-1'].getWorldPosition(new T.Vector3())
    assert(hand.distanceTo(grip.getWorldPosition(new T.Vector3())) < 0.0001)
    return [hand, grip.localToWorld(new T.Vector3(0, 0, 3))]
  }
  const start = sample(0),
    middle = sample(0.5),
    back = sample(1),
    returning = sample(0.5)
  assert(back[0].z < start[0].z - 0.65 && back[1].z < -1)
  assert(middle[1].z < start[1].z && middle[1].z > back[1].z)
  for (let i = 0; i < 2; i++) assert(middle[i].distanceTo(returning[i]) < 0.001)
})
