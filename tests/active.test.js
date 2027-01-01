import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import { harness } from '../tools/headless.mjs'
import { contact } from '../src/impact.js'
import { clothes, emptySet } from '../src/wardrobe.js'
import { modes } from '../src/rules.js'
import { steerKart } from '../src/motion.js'
const { physics, draw, actors, Match, dt, style, Plaza } = await harness()
const order = [3, 0, 1, 2],
  v = new T.Vector3(),
  w = new T.Vector3()
const load = async (file) =>
  new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(new URL(file, import.meta.url))).buffer, '')
test('Rigging preserves the authored vertex, colour, normal and index arrays. Weights are normalized on all web skins', async () => {
  const old = (await load('../models/rest.glb')).scene
  const fresh = (await load('../public/crew.glb')).scene
  let count = 0,
    skins = 0
  fresh.traverse((n) => {
    if (!n.isMesh) return
    const prev = old.getObjectByName(n.name)
    const g = n.geometry
    for (const key of ['position', 'normal', 'color'])
      assert.deepEqual(g.attributes[key].array, prev.geometry.attributes[key].array)
    assert.deepEqual(g.index?.array, prev.geometry.index?.array)
    count++
    const wt = g.attributes._furweights
    if (!wt) return
    skins++
    const ix = g.attributes._furjoints
    for (let i = 0; i < wt.count; i++) {
      assert(Math.abs(wt.getX(i) + wt.getY(i) + wt.getZ(i) + wt.getW(i) - 1) < 1e-6)
      for (let k = 0; k < 4; k++) assert(ix.getComponent(i, k) < n.userData.plushBones.length)
    }
  })
  assert.equal(count, 56) // The panda now has its own skinned cowlick.
  assert(
    fresh
      .getObjectByName('Panda')
      .children.some((n) => n.name.startsWith('Face') && n.children.some((k) => k.name.startsWith('Tuft')))
  )
  assert(skins >= 30)
})
test('Portable GLB contains four skinned armatures and 12 independently playable actions for each', async () => {
  const { scene, animations } = await load('../models/BayRig.glb')
  assert.equal(scene.children.length, 4)
  assert.equal(animations.length, 48)
  for (const root of scene.children) {
    const clips = animations.filter((c) => c.name.startsWith(root.name.replace('Rig', '') + '_'))
    assert.equal(clips.length, 12)
    let meshes = 0
    root.traverse((o) => {
      if (o.isSkinnedMesh) {
        meshes++
        assert(o.skeleton.bones.length > 20)
      }
    })
    assert(meshes >= 9)
    const mixer = new T.AnimationMixer(scene)
    for (const clip of clips) {
      assert(clip.duration > 0.2)
      assert(
        clip.tracks.some((tr) =>
          tr.values.some(
            (v, i) => i >= tr.getValueSize() && Math.abs(v - tr.values[i % tr.getValueSize()]) > 0.001
          )
        )
      )
      mixer.clipAction(clip).play()
      mixer.update(0.177)
      mixer.stopAllAction()
    }
  }
})
function ring() {
  const m = new Match(0, 4)
  const [p, q, c, d] = m.fighters
  c.out = d.out = true
  Object.assign(p, { x: -3.45, z: 0, a: Math.PI / 2 })
  Object.assign(q, { x: -2.16, z: 0, a: -Math.PI / 2 })
  return m
}
test('Free flight responds to impulse direction, point and size, then settles on support', () => {
  function run(angle, force, y) {
    const m = ring(),
      [p, q] = m.fighters
    Object.assign(p, { x: 0, z: 0, a: 0 })
    Object.assign(q, { x: -7, z: 4 })
    let kick,
      low = 1,
      roll = 0
    for (let tick = -28; tick <= 430; tick++) {
      m.step([])
      if (tick === 0) {
        m.knock(p, angle, force, force >= 7)
        p.contacts.length = 0
        contact(p, 'punch', angle, force, y, 1, 0.18)
      }
      physics.step(m, order)
      const a = p.physical
      const b = a.bodies.Tummy
      v.set(0, 1, 0).applyQuaternion(b.q)
      if (tick === 20) kick = { x: v.x, z: v.z, travel: Math.hypot(b.p.x, b.p.z) }
      low = Math.min(low, v.y)
      if (a.gain === 0) roll++
      assert(Number.isFinite(v.y))
    }
    assert(!p.tumble && v.y > 0.984 && p.physical.angular.length() < 0.48)
    return { ...kick, low, roll }
  }
  const light = run(0, 3.2, 1.33),
    front = run(0, 8, 1.33),
    back = run(Math.PI, 8, 1.33)
  const left = run(-Math.PI / 2, 8, 1.33),
    right = run(Math.PI / 2, 8, 1.33)
  const high = run(Math.PI / 2, 8, 2.16),
    low = run(Math.PI / 2, 8, 0.48)
  assert(
    light.roll === 0 && light.low > 0.8 && front.roll > 24 && front.low < 0.25 && light.travel < front.travel
  )
  assert(front.z > 0.4 && back.z < -0.4 && left.x < -0.35 && right.x > 0.35)
  assert(high.x > low.x + 0.26 && high.low < low.low - 0.33)
})
test('Dynamic grab follows the palms, carries mass and releases two joints on drop or throw', () => {
  for (const drop of [false, true]) {
    const g = ring(),
      [p, q] = g.fighters
    let top = 0,
      gap = 0,
      thrown = false,
      fullyLoose = false
    for (let i = 0; i < 525; i++) {
      g.step([{ grab: i >= 18 && i < 94, jump: i === 94 && drop }])
      physics.step(g, order)
      const a = draw(p, 3, g.t)
      const other = draw(q, 0, g.t)
      assert.equal(physics.world.bodies.len(), 36)
      if (i > 50 && i < 94) {
        assert.equal(physics.world.impulseJoints.len(), 34)
        assert(q.by === p && p.held === q)
        top = Math.max(top, q.y)
        for (const s of [-1, 1]) {
          const handle = s === 1 ? p.grip.right : p.grip.left
          gap = Math.max(gap, a.parts['Paw' + s].getWorldPosition(v).distanceTo(handle))
        }
        fullyLoose ||= q.physical.gain < 0.1 && q.physical.limp > 0.85
      }
      if (i === 94) {
        assert(!q.by && !p.held && !p.grip && !p.jumpDelay)
        assert.equal(physics.world.impulseJoints.len(), 32)
        thrown = !!q.tumble?.thrown
        assert(drop ? Math.abs(q.vx) < 2.6 : q.vx > 5.6)
      }
      for (const b of q.physical.list) {
        if (!b.parent) continue
        v.copy(b.socket).applyQuaternion(b.parent.q).add(b.parent.p)
        w.copy(b.pin).applyQuaternion(b.q).add(b.p)
        assert(v.distanceTo(w) < 0.137)
        assert(b.v.length() < 24.01)
      }
      assert(Number.isFinite(other.pivot.position.y))
    }
    assert.equal(thrown, !drop)
    assert(fullyLoose && top > 1.2 && gap < 0.14)
    assert(!q.tumble && q.on && q.physical.gain === 1)
  }
})
test('Both foot shapes remain planted through travel and release on takeoff. Turn, stop and land reset the controller', () => {
  for (const leg of [0, 1]) {
    const g = new Plaza(),
      p = g.hero
    style.legs = leg
    Object.assign(p, { x: -10, z: 31.5 })
    let was = false,
      contacts = 0,
      slip = 0,
      load = false,
      flight = false,
      land = false
    for (let i = 0; i < 360; i++) {
      g.step({ x: i < 176 ? 1 : i < 204 ? -1 : 0, jump: i === 219 }, dt)
      physics.step(g, order, dt, !leg)
      const a = draw(p, 3, g.time)
      const plant = p.physical.feet[1]
      const tip = a.parts.Leg1.localToWorld(v.set(leg ? 0 : 0.017, leg ? -0.216 : -0.477, leg ? 0 : 0.107))
      if (was && plant.fixed && i > 25 && i < 176) {
        contacts++
        slip += Math.hypot(tip.x - w.x, tip.z - w.z) / dt
      }
      was = plant.fixed
      w.copy(tip)
      if (p.preload && p.on) load = true
      if (!p.on) {
        flight = true
        assert(!plant.fixed)
      }
      if (flight && p.on && a.inertia.land > 0.015) land = true
      const scale = a.pivot.scale
      assert(Math.abs(scale.x * scale.y * scale.z - 1) < 0.03)
    }
    assert(load && flight && land && contacts > 25 && slip / contacts < 0.65)
    assert(Math.abs(p.vx) < 0.1 && Math.abs(p.vy) < 0.1)
  }
  style.legs = 0
})
test('Pose samples interpolate rigid transforms. Contacts deform, decay and do not move head attachments off their sockets', () => {
  const g = ring(),
    p = g.fighters[0]
  let peak = 0
  clothes[3] = { wear: [2, 3, 1, 1], colors: [1, 0, 1, 1] }
  const a = actors[3]
  for (let i = 0; i < 145; i++) {
    g.step([{ x: i < 28 ? 1 : 0 }])
    if (i === 31) contact(p, 'body', Math.PI * 0.5, 5, 1.18)
    physics.step(g, order)
    physics.interpolate(0.5)
    draw(p, 3, g.t)
    const r = p.physical
    assert(a.root.position.distanceTo(v.lerpVectors(r.previous, r.base, 0.5)) < 1e-7)
    const face = a.parts.Face
    assert.equal(a.hat, 2)
    assert(face.children.some((c) => c.isGroup && c.children.length))
    const skin = a.parts.Tummy.children.find((n) => n.isSkinnedMesh)
    assert.equal(skin.morphTargetInfluences.length, 8)
    peak = Math.max(peak, ...skin.morphTargetInfluences)
    if (i === 144) assert(Math.max(...skin.morphTargetInfluences) < 0.002)
  }
  assert(peak > 0.1 && peak < 1)
  clothes[3] = emptySet()
})
test('All eight timed modes survive repeated world changes, with finite positions for all four dressed actors', () => {
  for (let id = 0; id < modes.length; id++) {
    if (modes[id].free) continue
    const g = new Match(id, 4)
    for (let i = 0; i < 4; i++) clothes[i] = { wear: [1 + i, 1 + i, 1 + i, 1 + i], colors: [2, 1, 3, 7] }
    for (let j = 0; j < 125; j++) {
      g.step(
        order.map((id, n) => ({
          x: Math.sin(0.045 * j + n),
          z: -1,
          jump: j === 29,
          hit: j % 43 === 0,
          grab: j >= 13 && j < 61,
        }))
      )
      physics.step(g, order)
      if (j % 3 === 0)
        for (const f of g.fighters) {
          if (f.out) continue
          const a = draw(f, order[f.i], g.t, dt * 3)
          if (g.id === 'kart') steerKart(a, f, dt * 3)
          a.root.updateMatrixWorld(true)
          assert(a.root.matrixWorld.elements.every(Number.isFinite))
          for (const b of Object.values(a.parts))
            assert(
              b.matrixWorld.elements.every(Number.isFinite),
              [g.id, j, f.i, b.name, ...b.matrixWorld.elements].join(',')
            )
          assert.equal(!!f.physical, g.id !== 'kart')
        }
    }
  }
  for (let i = 0; i < 4; i++) clothes[i] = emptySet()
  physics.clear()
})
