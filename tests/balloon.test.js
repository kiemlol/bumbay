import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Vector3, PerspectiveCamera } from 'three'
import { harness } from '../tools/headless.mjs'
import { actor, friends, names } from '../src/actors.js'
import { airCamera } from '../src/air-art.js'
import { flight, tickBalloon } from '../src/balloon.js'
import { remotePose, actions } from '../src/playmates.js'

const { scene, dt, Plaza, physics } = await harness()
scene.add(await friends(readFileSync('public/friends.bin')))
test('Each dressed animal inflates only its torso, with no drift at the shoulders or residual effects', () => {
  for (const [id, name] of names.entries()) {
    const m = actor(scene, new Group(), id)
    const g = new Plaza()
    const h = g.hero
    const sizeKeys = [
      'Face',
      'Neck',
      'Arm1',
      'Arm-1',
      'Leg1',
      'Leg-1',
      'Elbow1',
      'Elbow-1',
      'Paw1',
      'Paw-1',
      'Tail',
    ]
    const size = () => sizeKeys.map((k) => m.parts[k].scale.toArray())
    const pos = (k) => m.parts[k].getWorldPosition(new Vector3())
    const armSpan = () => pos('Arm1').distanceTo(pos('Elbow1')) + pos('Elbow1').distanceTo(pos('Paw1'))
    const frame = (age, release = -1) => {
      h.balloon = age === null ? null : { age, release }
      m.pose(h, 1.1, dt, true, { wear: [0, 5, 0, 0], colors: [0, 1, 2, 3] })
      const scales = size()
      const span = armSpan()
      m.skin()
      m.root.updateMatrixWorld(true)
      m.root.traverseVisible((o) => o.skeleton?.update())
      assert.deepEqual(size(), scales, name)
      assert.ok(Math.abs(armSpan() - span) < 0.004, name + ' changes arm length')
    }
    frame(null)
    const shoulder = m.parts.Arm1.position.clone()
    const waist = m.parts.Waist.scale.x
    frame(1.5)
    assert.ok(m.parts.Jaw.rotation.x > 0.12 && m.air.wind.visible, name)
    assert.ok(m.parts.Waist.scale.x > waist * 1.2)
    frame(2.1)
    assert.ok(m.parts.Jaw.rotation.x === 0 && !m.air.wind.visible)
    for (let k = 0; k < 16; k++) frame(5 + dt * k)
    assert.ok(m.parts.Arm1.position.distanceTo(shoulder) < 0.06, name + ' drifting shoulder')
    assert.ok(Math.abs(m.root.position.y - h.y - 6) < 0.23)
    const inflated = m.parts.Waist.scale.x
    frame(6, 0.7)
    assert.ok(m.air.wind.visible && m.parts.Waist.scale.x < inflated)
    frame(6, 1.56)
    assert.ok(!m.root.visible && !m.shade.visible)
    frame(null)
    assert.ok(m.root.visible && !m.air.wind.visible && m.parts.Jaw.rotation.x < 0.2)
    assert.equal(m.parts.Waist.scale.x, waist)
    assert.ok(m.parts.Arm1.position.distanceTo(shoulder) < 0.001, name + ' non-resting arm')
  }
})
test('Balloon stays three tiles high until stop, then jets upward and returns to its original spot in two seconds', () => {
  const g = new Plaza()
  const h = g.hero
  Object.assign(h, { x: -22, z: 31, roam: true })
  g.dance(true)
  for (let i = 0; i < 455; i++) g.step({ x: 1, z: 1, jump: true }, dt)
  assert.ok(h.balloon && !h.dance)
  const observer = {}
  remotePose(observer, actions(h), dt)
  assert.deepEqual(flight(observer.balloon), flight(h.balloon))
  assert.ok(Math.abs(flight(h.balloon).lift - 6) < 0.21)
  g.dance()
  let invisible = false,
    peak = 0
  for (let i = 0; i < 180; i++) {
    const p = flight(h.balloon)
    if (p.vanish) invisible = true
    else peak = Math.max(peak, p.lift)
    g.step({ x: 1, tap: true }, dt)
  }
  assert.ok(invisible && peak > 20)
  assert.equal(h.balloon, null)
  assert.deepEqual([h.x, h.z, h.y, h.on, h.punch], [-22, 31, 0, true, 0])
  g.step({ x: 1 }, dt)
  assert.ok(h.x > -22)
  g.dance(true)
  g.dance()
  tickBalloon(h, 2.1)
  assert.equal(h.balloon, null)
})
test('Only the performer frames the upward flight and the original camera is restored', () => {
  const g = new Plaza()
  const cam = new PerspectiveCamera(50, 0.5, 0.1, 100)
  cam.position.set(1, 5, 15)
  const base = cam.clone()
  g.dance(true)
  tickBalloon(g.hero, 4.5)
  g.dance()
  tickBalloon(g.hero, 1.2)
  airCamera(cam, new Plaza().hero)
  assert.ok(cam.position.equals(base.position) && cam.quaternion.equals(base.quaternion))
  airCamera(cam, g.hero)
  assert.ok(cam.getWorldDirection(new Vector3()).y > 0.78)
  tickBalloon(g.hero, 0.77)
  airCamera(base, g.hero)
  assert.deepEqual(base.position.toArray(), [1, 5, 15])
  assert.equal(base.fov, 50)
})
test('Physical contact can topple the local hero and the player resumes walking after recovering', () => {
  const g = new Plaza()
  Object.assign(g.hero, { x: -22, z: 31, roam: true })
  g.phone = { bodies: [] }
  const step = (input = {}) => {
    g.step(input, dt)
    physics.step(g, [0, 1, 2, 3], dt, true)
  }
  for (let i = 0; i < 28; i++) step()
  g.phone.incoming = { angle: 1, hand: 1, power: 4, until: performance.now() + 400 }
  step()
  assert.ok(g.hero.tumble)
  for (let i = 0; i < 385; i++) step()
  assert.ok(g.hero.on && !g.hero.tumble)
  const z = g.hero.z
  for (let i = 0; i < 20; i++) step({ z: -1 })
  assert.ok(g.hero.z < z - 0.4)
  g.dance(true)
  step()
  assert.ok(g.hero.balloon && !g.hero.physical?.active)
  g.dance()
  for (let i = 0; i < 185; i++) step()
  assert.ok(g.hero.physical?.active && !g.hero.balloon)
  physics.clear()
})
