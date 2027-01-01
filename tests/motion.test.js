import { initPhysics, PhysicsWorld } from '../src/physics.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fitCoat } from '../src/coat.js'
import { animate, sit, lift } from '../src/motion.js'
import { outfitter, emptySet } from '../src/wardrobe.js'
import { Plaza, places } from '../src/plaza.js'
import { dt, Match } from '../src/rules.js'

await initPhysics()
const bytes = readFileSync(new URL('../public/crew.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')
const names = ['Corgi', 'Mochi', 'Panda', 'Chirp']
function rig(id, classic = false) {
  const body = scene.getObjectByName(names[id]).clone()
  const pivot = new T.Group(),
    parts = {}
  body.position.set(0, lift - 1, 0)
  pivot.add(body)
  body.traverse((m) => {
    if (!m.isMesh) parts[m.name.replace(/00[123]$/, '')] = m
  })
  // Select the same skin as actors.js before measuring the real mesh.
  for (const s of [-1, 1]) {
    const leg = parts['Leg' + s]
    assert.deepEqual(leg.children.map((o) => o.name.replace(/\d+$/, '')).sort(), ['Classic', 'Puff'])
    leg.remove(leg.children.find((o) => o.name.startsWith(classic ? 'Puff' : 'Classic')))
  }
  const m = { id, body, pivot, parts, classic, shoe: {}, shade: {} }
  m.pose = (extra, t = 1.2) => {
    animate(m, { i: 0, on: true, ...extra }, t, dt, 0, 0, false)
    pivot.updateMatrixWorld(true)
  }
  m.at = (key) => parts[key].getWorldPosition(new T.Vector3())
  m.center = (s) =>
    parts['Leg' + s].localToWorld(
      classic ? new T.Vector3(s * 0.017, -0.477, 0.107) : new T.Vector3(0, -0.216, 0)
    )
  return m
}

test('Every Blender leg is one rounded piece at the hip, with no articulated foot or toes', () => {
  for (const id of names.keys()) {
    const r = rig(id)
    r.pose({})
    assert(!Object.keys(r.parts).some((k) => /Knee|Ankle|Toe|Foot/.test(k)))
    for (const s of [-1, 1]) {
      const leg = r.parts['Leg' + s]
      assert.equal(leg.children.length, 1)
      assert(leg.children[0].isMesh)
      const b = new T.Box3().setFromObject(leg, true)
      assert(Math.abs(b.min.y) < 0.014)
      assert(b.max.y < 0.54)
      const size = b.getSize(new T.Vector3())
      assert(Math.abs(size.z - size.y) < 0.035)
    }
  }
})

test('Paw, shoulder, lean and stepping leg swap sides together at contact', () => {
  for (const id of names.keys()) {
    const r = rig(id)
    for (const s of [-1, 1]) {
      r.pose({ hand: s, punch: 0.5 })
      assert(r.pivot.rotation.z * s < -0.12)
      assert(r.at('Arm' + s).z > r.at('Arm' + -s).z + 0.3)
      assert(r.at('Paw' + s).z > 1.18)
      assert(r.at('Paw' + -s).z < 0.46)
      assert(r.center(s).z > r.center(-s).z + 0.18)
      assert(Math.abs(r.center(s).y - 0.26) < 0.01)
    }
    r.pose({ hit: 1, impactAngle: Math.PI / 2 })
    assert(r.pivot.rotation.z < -0.15)
    assert(r.parts.Eyes.scale.y < 0.1)
    r.pose({ hit: 1, impactAngle: -Math.PI / 2 })
    assert(r.pivot.rotation.z > 0.15)
    r.pose({})
    assert(r.parts.Eyes.scale.y > 0.9)
  }
})

test('Seated legs rock in front of the cushion, below the paws and away from the belly', () => {
  for (const id of names.keys()) {
    const r = rig(id)
    let min = 1,
      max = -1
    for (let tick = 0; tick <= 90; tick++) {
      const t = tick / 30
      r.pose({}, t)
      sit(r, t)
      for (const s of [-1, 1]) {
        const at = r.center(s),
          hand = r.at('Paw' + s)
        assert(at.z > 0.54 && at.z < 0.71)
        assert(at.y > 0.29 && at.y < 0.49)
        assert(hand.y - at.y > 0.08)
        assert((hand.x - at.x) * s > 0.38)
        min = Math.min(min, at.y)
        max = Math.max(max, at.y)
      }
    }
    assert(max - min > 0.045)
  }
})

test('A rapid burst and a held button alternate cleanly with one recoil per contact', () => {
  for (const held of [false, true]) {
    const p = new Plaza()
    Object.assign(p.hero, { x: -1.82, z: 4.35 })
    const target = p.friends[0],
      hands = []
    let hits = 0
    for (let i = 0; i < 278; i++) {
      p.step({ hit: held, tap: !held && [0, 7, 14, 21].includes(i) }, dt)
      if (p.hero.punch === 1) hands.push(p.hero.hand)
      if (p.sound === 'hit') {
        assert(p.hero.punch <= 0.71)
        assert(target.hit > 0.9 && target.stun > 0 && !target.on && target.y > 0)
        assert(target.vx < 0)
        hits++
      }
      assert.notEqual(p.sound, 'miss')
      p.sound = null
    }
    assert.equal(hits, 5)
    assert.deepEqual(hands, [1, -1, 1, -1])
    assert(p.hero.flip && p.hero.flip.hit && p.hero.on)
    for (let i = 0; i < 150; i++) {
      p.step({}, dt)
      assert(!p.hero.punch && p.sound === null)
      p.sound = null
    }
    assert(target.on && target.y === 0 && !target.hit && !target.stun && !target.pause)
  }
})

test('Punching from afar misses, sitting cancels queued strikes and walking stands up', () => {
  const p = new Plaza()
  p.step({ tap: true }, dt)
  assert.equal(p.sound, 'miss')
  const bench = places.findIndex((q) => q.id === 'bench' && q.x === 21 && q.z > 0)
  Object.assign(p.hero, { x: 21, z: 26.1 })
  p.explore(bench)
  for (let n = 0; n < 360; n++) p.step({ hit: true, tap: true }, dt)
  assert.equal(p.active, bench)
  assert(!p.hero.punch && !p.queued && !p.contact)
  assert(p.friends.every((f) => !f.hit))
  p.step({ x: 1 }, dt)
  assert.equal(p.active, -1)
  assert(p.exitTime > 0)
  for (let n = 0; n < 48; n++) p.step({}, dt)
  assert.equal(p.exitTime, 0)
})

test('Match attacks respect cooldown, tap buffer, knock direction and recovery', () => {
  const match = new Match(0, 4)
  const [a, b] = match.fighters
  Object.assign(a, { x: -0.74, z: 0 })
  Object.assign(b, { x: 0.74, z: 0 })
  match.step([{ tap: true }])
  assert(a.hand === 1 && !b.stun && !b.hit)
  for (let n = 0; n < 22; n++) {
    match.step()
    assert(!b.hit && !b.vx && a.punch > 0.503)
  }
  match.step()
  assert(a.punch <= 0.503 && b.stun > 0 && b.vx > 0 && b.hit > 0)
  assert(Math.abs(b.impactAngle - Math.PI / 2) < 0.001)
  for (let n = 23; n < 44; n++) match.step([{ tap: n === 37 }])
  assert.equal(a.hand, 1)
  for (let n = 0; n < 5; n++) match.step()
  assert.equal(a.hand, -1)
  for (let n = 0; n < 6; n++) match.step()
  assert(!b.stun)
})

test('All four shirt collars cover the back of the neck and hats follow the head', () => {
  for (const id of names.keys()) {
    const r = rig(id)
    const { Face, Tummy } = r.parts
    const hatSlot = Face.children.length,
      shirtSlot = Tummy.children.length
    const dress = outfitter(r.parts, id)
    for (let j = 1; j <= 4; j++) {
      const outfit = emptySet()
      outfit.wear[0] = outfit.wear[1] = j
      dress(outfit)
      const hats = Face.children[hatSlot],
        shirt = Tummy.children[shirtSlot]
      r.pivot.updateMatrixWorld(true)
      const ray = new T.Raycaster(new T.Vector3(0, 1.675 + lift - 1, -2), new T.Vector3(0, 0, 1))
      const clothing = ray.intersectObject(shirt)[0],
        base = ray.intersectObject(Tummy.children[0])[0]
      assert(clothing && (!base || clothing.distance < base.distance))
      if (j !== 1) {
        const center = new T.Box3().setFromObject(hats, true).getCenter(new T.Vector3())
        assert(Math.abs(Face.worldToLocal(center).z) < 0.058)
      }
      if (r.parts.Tuft) assert(!r.parts.Tuft.visible)
      if (r.parts.Bow) assert(!r.parts.Bow.visible)
    }
    dress(emptySet())
    assert(!Face.children[hatSlot].children.length && !Tummy.children[shirtSlot].children.length)
    if (r.parts.Tuft) assert(r.parts.Tuft.visible)
    if (r.parts.Bow) assert(r.parts.Bow.visible)
  }
})

test('Classic keeps its original width and toe spacing with a slightly longer unjointed leg', () => {
  for (const id of names.keys()) {
    const r = rig(id, true)
    r.pose({})
    for (const s of [-1, 1]) {
      const leg = r.parts['Leg' + s]
      assert.equal(leg.children.length, 1)
      assert(leg.children[0].isMesh)
      const box = new T.Box3().setFromObject(leg, true)
      assert(Math.abs(box.min.y) < 0.014)
      const size = box.getSize(new T.Vector3())
      assert(size.x > 0.55 && size.x < 0.616)
      assert(size.z > 0.74 && size.z < 0.85)
      const extension = (r.at('Leg' + s).y - box.min.y) / 0.649
      assert(extension > 1.04 && extension < 1.09)
      r.pose({ hand: s, punch: 0.5 })
      assert(r.center(s).z > r.center(-s).z + 0.19)
      r.pose({})
    }
  }
})

test('Both leg styles remain attached while their ends clear the belly and the bench lip throughout the sway', () => {
  const v = new T.Vector3()
  for (const classic of [false, true])
    for (const id of names.keys()) {
      const r = rig(id, classic)
      const belly = r.parts.Tummy.children[0]
      const points = belly.geometry.attributes.position
      for (let tick = 0; tick <= 48; tick++) {
        const t = tick / 15
        r.pose({}, t)
        sit(r, t)
        for (const s of [-1, 1]) {
          const leg = r.parts['Leg' + s]
          const end = r.center(s)
          const hand = r.at('Paw' + s)
          assert(end.z > (classic ? 0.65 : 0.54))
          assert(end.y < hand.y - 0.08)
          assert(end.x * s > 0.25)
          assert(0.312 + end.z * 1.118 > 0.704 + 0.2)
          const center = leg.localToWorld(
            classic ? new T.Vector3(0.01 * s, -0.246, -0.021) : new T.Vector3(0, -0.216, 0)
          )
          const local = belly.worldToLocal(center)
          let nearest = Infinity
          for (let i = 0; i < points.count; i++)
            nearest = Math.min(nearest, v.fromBufferAttribute(points, i).distanceToSquared(local))
          assert(nearest < (classic ? 0.29 : 0.251) ** 2, names[id] + ' leg is detached')
          const bounds = new T.Box3().setFromObject(leg, true)
          assert(bounds.min.y < 0.23)
          assert(bounds.max.z > (classic ? 1 : 0.8))
        }
      }
    }
})

test('A retreat dodges a committed punch and a hit interrupts its wind-up', () => {
  for (const dodge of [true, false]) {
    const match = new Match(0, 4)
    const [p, q] = match.fighters
    Object.assign(p, { x: 0, z: 0 })
    Object.assign(q, { x: 1.788, z: 0 })
    match.step([{ tap: true }])
    assert(p.windup && !q.hit)
    if (!dodge) match.knock(p, -Math.PI / 2, 1, false)
    for (let i = 0; i < 25; i++) {
      match.step([{}, dodge ? { x: 1 } : {}])
      assert(!q.hit)
    }
    assert(!p.windup && !q.stun)
    if (dodge) assert(match.events.some((e) => e.type === 'miss'))
  }
})

test('Soft neck keeps the crown in the face frame, the belly fixed and blends continuously between them', () => {
  const v = new T.Vector3()
  for (let i = 0; i < 4; i++) {
    const a = rig(i)
    const skin = fitCoat(a.parts)
    const { Face } = a.parts
    const initial = Face.matrixWorld.clone().invert()
    const chest = skin.matrixWorld.clone()
    a.parts.Face.rotation.set(0.44, -0.57, 0.31)
    a.pivot.updateMatrixWorld(true)
    skin.skeleton.update()
    const head = Face.matrixWorld.clone().multiply(initial)
    const geo = skin.geometry
    const p = geo.attributes.position
    let fixed = 0,
      transition = 0,
      following = 0
    for (let j = 0; j < p.count; j += 7) {
      const y = p.getY(j) + 1.05
      const pos = v.fromBufferAttribute(p, j)
      const world = pos.clone().applyMatrix4(chest)
      const expected = world.clone().applyMatrix4(head)
      const bent = skin.applyBoneTransform(j, pos).applyMatrix4(skin.matrixWorld)
      if (y > 1.96) {
        following++
        assert(bent.distanceTo(expected) < 0.00001)
      } else if (y < 1.469) {
        fixed++
        assert(bent.distanceTo(world) < 0.00001)
      } else if (y > 1.57 && y < 1.86) {
        transition++
        assert(bent.distanceTo(world) < world.distanceTo(expected))
        assert(bent.distanceTo(expected) < world.distanceTo(expected))
      }
    }
    assert(fixed > 100 && following > 100 && transition > 60)
  }
})

test('The third plaza hit produces a fall, ground contact and a full recovery with no residual lean', () => {
  const physical = new PhysicsWorld(),
    p = new Plaza(),
    a = rig(1, true)
  Object.assign(p.hero, { x: -1.82, z: 4.35 })
  const f = p.friends[0]
  let hits = 0,
    grounded = false,
    flat = false
  for (let i = 0; i < 492; i++) {
    p.step({ tap: i === 0 || i === 28 || i === 56 }, dt)
    if (p.sound === 'hit') {
      hits++
      assert.equal(!!f.tumble, hits === 3)
    }
    p.sound = null
    physical.step(p, [3, 1, 2, 0])
    animate(a, f, i * dt, dt, f.a, 0, false)
    f.physical.pose(a)
    a.pivot.updateMatrixWorld(true)
    if (f.tumble?.grounded >= 0) {
      grounded = true
      const up = new T.Vector3(0, 1, 0).applyQuaternion(a.pivot.quaternion)
      if (up.y < 0.32) flat = true
      // Support points follow the rolling trunk, not a fixed upright height.
      for (const name of ['Tummy', 'Face', 'Pelvis']) {
        const b = f.physical.bodies[name]
        assert(b.p.y > b.r - 0.046)
      }
    }
  }
  physical.clear()
  assert(hits === 3 && flat && grounded)
  assert(!f.tumble && !f.stun && a.parts.Eyes.visible)
  assert(Math.abs(a.pivot.rotation.x) < 0.08)
})

test('Momentum decays after braking, landing compresses the body at both phone and desktop frame rates', () => {
  for (const hz of [30, 60, 120]) {
    const a = rig(0, true)
    let landing = 0,
      advance = 0,
      brake = 0,
      response = 0
    for (let i = 0; i < hz * 3; i++) {
      const t = i / hz,
        vz = t > 0.12 && t < 0.68 ? 6 : 0
      const air = t >= 1 && t < 1.68
      const f = {
        i: 0,
        on: !air,
        vy: air ? 8 - 24 * (t - 1) : 0,
        vx: 0,
        vz,
        x: 0,
        z: 0,
        y: air ? 0.56 : 0,
        run: vz ? 1 : 0,
        walk: t * 6,
      }
      animate(a, f, t, 1 / hz, 0, 0, false)
      const d = a.inertia
      if (t < 0.5) advance = Math.max(advance, d.tip)
      if (t > 0.66 && t < 1) brake = Math.min(brake, d.tip)
      if (t > 1.66) landing = Math.max(landing, d.land)
      response = Math.max(response, Math.abs(d.flop))
      assert(a.pivot.scale.y > 0.81 && Number.isFinite(a.parts.Face.rotation.x))
    }
    assert(landing > 0.062 && landing < 0.124)
    assert(advance > 0.09 && brake < -0.09 && response > 0.055)
    assert(Math.abs(a.inertia.land) < 0.001 && Math.abs(a.inertia.tip) < 0.001)
  }
})

test('Carrying, throwing and landing preserve the throw direction and clear all temporary states', () => {
  const m = new Match(0, 4),
    a = rig(0, true),
    b = rig(2, true)
  const [p, q] = m.fighters
  Object.assign(p, { x: -2.96, z: 0 })
  Object.assign(q, { x: -1.78, z: 0 })
  const world = new PhysicsWorld()
  let thrown = false,
    grounded = false
  for (let i = 0; i < 540; i++) {
    m.step([{ grab: i < 70 }])
    world.step(m, [0, 2, 1, 3])
    animate(a, p, i * dt, dt, p.a, 0, false)
    animate(b, q, i * dt, dt, q.a, 0, false)
    p.physical.pose(a)
    q.physical.pose(b)
    if (i === 64) {
      assert(q.by === p && p.held === q)
      assert(a.at('Paw1').y > 1.91)
      assert(Math.abs(new T.Vector3(0, 1, 0).applyQuaternion(b.pivot.quaternion).y) < 0.46)
      assert.equal(world.links[0].joints.length, 2)
      assert(q.physical.bodies.Pelvis.p.y > 1.93)
    }
    if (q.tumble?.thrown && q.vx > 0) thrown = true
    if (q.tumble?.grounded >= 0) grounded = true
  }
  assert(!world.links[0])
  world.clear()
  assert(thrown && grounded && !p.toss && !q.by && !q.tumble && q.on)
})
