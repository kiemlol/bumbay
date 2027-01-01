import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { harness } from '../tools/headless.mjs'
import { phoneRig } from '../src/phone/rig.js'
import { garageModels, mount } from '../src/scooter.js'
import { parseBike, releaseRider, scooter } from '../src/riders.js'
import { actor } from '../src/actors.js'

test('The garage releases the entire phone grip before driving every garage model, and the phone reopens', async (t) => {
  const { scene: crew, Plaza, physics } = await harness()
  t.after(() => physics.clear())
  const scene = new T.Scene()
  const rig = phoneRig(scene, crew)
  const m = actor(crew, scene, 3)
  const state = { mode: 'social', heading: 0, finish: 0, tilt: 0, tap: 1 }
  for (const [kind, car] of garageModels.entries()) {
    const model = await parseBike(readFileSync('public/' + car.file.slice(2).split('?')[0]))
    const vehicle = scooter(scene, model, kind)
    const town = new Plaza()
    releaseRider(m)
    for (let i = 0; i < 4; i++) {
      m.pose(town.hero, i / 10, 0.1, true)
      rig.pose(m, state, i / 10, 0.1)
      m.skin()
    }
    const handset = m.root.getObjectByName('Bump Bay · 17 Pro Max')
    const finger = m.root.getObjectByName('Fingertip')
    assert.ok(handset?.visible && finger?.visible, car.name)
    assert.ok(mount(town, 0, kind))
    rig.clear()
    vehicle.place(town, 0)
    m.pose(town.hero, 0.5, 0.016, true)
    vehicle.rider(m, town.bike, false, 0.5)
    for (const item of [handset, finger]) {
      assert.equal(item.parent, null, car.name)
      assert.equal(item.visible, false, car.name)
      assert.equal(m.root.getObjectByName(item.name), undefined, car.name)
    }
  }
})
test('The town actually draws the sixth player and co-located visitors, then reuses their models', async (t) => {
  const { scene: crew, physics } = await harness()
  t.after(() => physics.clear())
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 28, 77)
  const camera = new T.PerspectiveCamera(60, 1, 0.18, 106)
  camera.position.set(0, 1.7, 15)
  camera.updateMatrixWorld()
  const rig = phoneRig(scene, crew)
  const peers = Array.from({ length: 9 }, (_, i) => ({
    id: String(i),
    pet: i % 4,
    x: 0,
    y: 0,
    z: [0, -0.01, -3, -5, -12, -17, -24, -42, -52][i],
    a: 0,
    mode: '',
    zone: 'port',
    wear: [0, 0, 0, 0],
    colors: [0, 0, 0, 0],
    on: true,
    punch: 0,
    hand: 1,
    vy: 0,
  }))
  function draw(peers) {
    rig.render({ render() {} }, camera, { peers }, 1, 1 / 60)
    return scene.children.filter((g) => g.isGroup && g.visible)
  }
  const first = draw(peers)
  assert.equal(first.length, 9)
  assert.equal(draw([]).length, 0)
  assert.equal(draw(peers).length, 9)
  assert.equal(scene.children.filter((g) => g.isGroup).length, 9)

  // The indoor visitor pool stays alive even when the camera turns away.
  const hall = new T.Scene()
  const roomRig = phoneRig(hall, crew, Infinity, true)
  const roomPeers = peers.map((p, i) => ({ ...p, zone: 'garage', x: i % 2 ? 15 : -15, z: i % 3 ? 14 : -14 }))
  for (const yaw of [0, Math.PI, Math.PI / 2, 0]) {
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    roomRig.render({ render() {} }, camera, { peers: roomPeers }, 1, 1 / 60)
    assert.equal(hall.children.filter((g) => g.isGroup && g.visible).length, roomPeers.length)
  }
  const mobile = new T.Scene()
  const paced = phoneRig(mobile, crew, 2)
  for (const count of [2, 4, 6, 8, 9, 9]) {
    paced.render({ render() {} }, camera, { peers }, 1, 1 / 60)
    assert.equal(mobile.children.filter((g) => g.isGroup && g.visible).length, count)
  }
})

test('Sleep letters float up the right side of every head in camera space and reset on reuse', async (t) => {
  const { scene, Plaza, physics } = await harness()
  t.after(() => physics.clear())
  const { friends, names } = await import('../src/actors.js')
  scene.add(await friends(readFileSync('public/friends.bin')))
  const { sleepPose, clearSleep } = await import('../src/sleep.js')
  const hero = new Plaza().hero
  const group = new T.Scene()
  let texture
  for (const [id, name] of names.entries()) {
    const pet = actor(scene, group, id)
    const style = { wear: [id % 6, 0, 0, 0], colors: [0, 0, 0, 0] }
    function pose(frame, asleep) {
      pet.pose(hero, frame / 20, 0.05, true, style)
      sleepPose(pet, asleep, 0.05)
    }
    for (let i = 0; i < 9; i++) pose(i, true)
    assert.equal(pet.parts.Lids.visible, true, name)
    assert.equal(pet.parts.Eyes.visible, false, name)
    assert.ok(pet.parts.Face.rotation.x > 0, name)
    const marks = pet.nap.signs
    texture ??= marks[0].material.map
    assert.ok(marks.every((s) => s.visible && s.material.map === texture))
    const offsets = () =>
      marks
        .map(({ position, center, scale }) => ({
          x: (0.5 - center.x) * scale.x,
          y: position.y + (0.5 - center.y) * scale.y,
        }))
        .sort((a, b) => a.x - b.x)
    const row = offsets()
    assert.ok(row[0].x > 1 && row[0].y < 2.6, name)
    assert.ok(row.at(-1).x > 2.3 && row.at(-1).y > 3.5, name)
    for (let i = 1; i < row.length; i++) assert.ok(row[i].y > row[i - 1].y, name)
    // The curve starts nearly horizontal and finishes nearly vertical.
    assert.ok(row[1].x - row[0].x > row[1].y - row[0].y)
    assert.ok(row[4].x - row[3].x < row[4].y - row[3].y)
    pet.root.rotation.y = Math.PI
    assert.deepEqual(offsets(), row)
    pose(10, true)
    assert.notDeepEqual(offsets(), row)
    pose(24, false)
    assert.ok(marks.every((s) => !s.visible))
    for (let i = 25; i < 31; i++) pose(i, false)
    assert.equal(pet.nap.blend, 0)
    pose(31, true)
    clearSleep(pet)
    assert.ok(marks.every((s) => !s.visible))
    assert.equal(pet.nap.age, 0)
  }
})
