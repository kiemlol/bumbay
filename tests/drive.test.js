import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Quaternion, AnimationMixer } from 'three'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { harness } from '../tools/headless.mjs'
import { withinSwing } from '../src/balance.js'
const { Match, Plaza, physics, draw, dt } = await harness()
after(() => physics.clear())
const order = [3, 0, 1, 2]
const commands = []
for (let i = 0; i < 262; i++) commands.push({ x: i < 70 ? 0.36 : i < 158 ? 1 : i < 211 ? -1 : 0 })

test('A planted paw stays put, releases continuously into a reversal, then settles on both feet', () => {
  const g = new Plaza(),
    f = g.hero
  Object.assign(f, { x: -8, z: 31.5, a: Math.PI / 2 })
  let speed = 0,
    contacts = 0,
    lag = 0,
    roll = 0,
    twist = 0,
    lateSlope = 0
  const foot = new Vector3(),
    old = new Vector3(),
    up = new Vector3(),
    q = new Quaternion()
  let locked = false
  for (let i = -34; i < commands.length; i++) {
    g.step(commands[i] || {}, dt)
    physics.step(g, order, dt, true)
    const a = draw(f, 3, g.time)
    const state = f.physical.feet[1]
    a.parts.Leg1.localToWorld(foot.set(0.017, -0.477, 0.107))
    if (i >= 158 && i < 232) {
      speed = Math.max(speed, foot.distanceTo(old) / dt)
      lag = Math.max(lag, a.parts.Face.quaternion.angleTo(new Quaternion()))
      const axis = up.set(0, 1, 0).applyQuaternion(a.pivot.getWorldQuaternion(q))
      roll = Math.max(roll, Math.abs(axis.z))
      twist = Math.max(twist, a.parts.Pelvis.quaternion.angleTo(new Quaternion()))
    }
    if (i > 98 && i < 158 && locked && state.fixed) {
      contacts++
      assert(foot.distanceTo(old) < 0.006)
    }
    if (i > 254) lateSlope = Math.max(lateSlope, Math.abs(f.vx))
    locked = state.fixed
    old.copy(foot)
  }
  assert(contacts >= 10 && speed < 17.7)
  assert(roll > 0.054 && lag > 0.192 && twist > 0.18)
  assert(lateSlope < 0.045)
})

function ring() {
  const game = new Match(0, 4)
  game.fighters[2].out = game.fighters[3].out = true
  const [p, q] = game.fighters
  Object.assign(p, { x: 0, z: 0, a: Math.PI })
  Object.assign(q, { x: 7, z: 0, a: -Math.PI / 2 })
  return game
}
test('A medium blow yields the trunk motor and turns the physical torso before catching balance', () => {
  const g = ring(),
    p = g.fighters[0]
  let minGain = 1,
    minUp = 1,
    angle = 0
  for (let i = -45; i < 137; i++) {
    g.step([])
    if (i === 0) g.knock(p, Math.PI, 5.1, false, 'punch', 1)
    physics.step(g, order)
    const b = p.physical
    minUp = Math.min(minUp, b.support.up)
    minGain = Math.min(minGain, b.gain)
    angle = Math.max(angle, b.bodies.Face.q.angleTo(b.bodies.Tummy.q))
    assert(!p.tumble)
  }
  assert(minGain < 0.34 && minUp < 0.82 && angle > 0.25)
  assert(p.physical.gain > 0.99 && p.physical.support.up > 0.98)
})

test('A full-speed two-body collision separates the centres, lifts the trunk and loses energy on landing', () => {
  const g = ring(),
    [p, q] = g.fighters
  Object.assign(p, { x: -3.52, a: Math.PI / 2 })
  Object.assign(q, { x: 2.94 })
  let maxY = -1,
    low = 1,
    launched = false,
    landed = false,
    released = false,
    standing = false
  let before = 0,
    after = 0
  for (let i = -45; i < 430; i++) {
    const x = i >= 21 && i < 60 ? 1 : 0
    g.step([
      { x, dash: i === 21 },
      { x: -x, dash: i === 21 },
    ])
    physics.step(g, order)
    const b = p.physical
    if (i === 0) before = b.bodies.Tummy.p.y
    if (p.tumble) {
      if (!launched) {
        launched = true
        assert(q.tumble && b.gain === 0)
      }
      maxY = Math.max(maxY, b.bodies.Tummy.p.y - before)
      if (b.support.contact && p.tumble.age > 0.17) landed = true
      if (b.drive.reboundTime > 0) {
        assert(landed)
        released = true
      }
      low = Math.min(low, b.support.up)
      if (p.tumble.phase === 'rest') after = Math.max(after, b.support.speed)
    } else if (landed) standing = true
    assert(b.support.spin < 26)
  }
  assert(maxY > 0.14 && maxY < 0.7 && low < 0.36)
  assert(standing && released && after < 1.4)
  assert(p.x < q.x && p.physical.support.up > 0.95)
})

test('Contact gate uses both live reach and direction, even when the logical centres overlap', () => {
  const g = ring(),
    [f] = g.fighters
  physics.step(g, order)
  f.hand = 1
  const p = f.physical.bodies.Elbow1.p
  assert(withinSwing(f, { px: p.x, py: p.y, pz: p.z }))
  assert(!withinSwing(f, { px: p.x, py: p.y + 2.8, pz: p.z }))
  const v = f.physical.bodies.Elbow1.v
  const edge = { px: p.x, py: p.y, pz: p.z + 0.86 }
  v.set(0, 0, -9)
  assert(!withinSwing(f, edge))
  v.set(0, 0, 9)
  assert(withinSwing(f, edge))
})

test('All 28 V9 physics takes use the correct armature and play through in Three.js', async () => {
  const data = readFileSync(new URL('../models/BayMotion-V9.glb', import.meta.url))
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '')
  const mixer = new AnimationMixer(scene)
  assert.equal(animations.length, 28)
  assert.equal(scene.children.length, 4)
  for (const root of scene.children) {
    for (const name of [
      'StrideTurn',
      'Sprint',
      'TreeGlance',
      'BodyContact',
      'Combo',
      'StumbleRise',
      'CarryThrow',
    ]) {
      const clip = animations.find((a) => a.name === root.name.replace(/Rig$/, '_V9_') + name)
      assert(clip && clip.duration >= 1.8 && clip.duration <= 4.6)
      const bones = new Set()
      root.traverse((o) => {
        if (o.isBone) bones.add(o.name)
      })
      assert(bones.size >= 28 && clip.tracks.length === bones.size * 3)
      for (const track of clip.tracks) {
        const [bone, prop] = track.name.split('.')
        assert(bones.has(bone), track.name)
        assert(track.times.every((t, i) => Number.isFinite(t) && (!i || track.times[i - 1] < t)))
        assert(track.values.every(Number.isFinite))
        if (prop === 'quaternion') {
          const q = new Quaternion()
          for (let i = 0; i < track.values.length; i += 4)
            assert(Math.abs(q.fromArray(track.values, i).length() - 1) < 0.0001)
        }
      }
      mixer.clipAction(clip).play()
      for (let i = 0; i <= 20; i++) {
        mixer.setTime((clip.duration * i) / 21)
        root.updateMatrixWorld(true)
        root.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)))
      }
      mixer.stopAllAction()
    }
  }
})
