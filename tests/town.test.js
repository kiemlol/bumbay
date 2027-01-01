import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Plaza, places, pads } from '../src/plaza.js'
import { dt } from '../src/rules.js'
import { blocked, coast, sites, wheel } from '../src/town.js'
import { decodeTown, flight, gondola } from '../src/scenery.js'

test('The production Blender library contains every prototype, with matching attributes and indexed LODs', () => {
  const data = readFileSync(new URL('../public/bay.bin', import.meta.url))
  const models = Object.assign(
    decodeTown(new Uint8Array(data)),
    decodeTown(readFileSync('public/marina.bin'))
  )
  for (const piece of ['Changing', 'HeavyBag', 'Safety']) {
    const mesh = models[piece]
    assert(mesh && mesh.attributes.position.count > 0)
    assert(mesh.boundingBox.max.y > 4)
    assert(!sites.some((site) => site.model === piece))
  }
  const names = new Set([
    ...sites.map((s) => s.model),
    'Yacht',
    'Skiff',
    'Cabin0',
    'Cabin1',
    'Cabin2',
    'Cabin3',
    'Orbit',
  ])
  for (const name of names) {
    const near = models[name],
      far = models[name + '_LOD']
    assert(near && far, name)
    assert(far.index.count <= near.index.count, name)
    for (const g of [near, far]) {
      const n = g.attributes.position.count
      assert(g.boundingSphere.radius > 0, name)
      for (const key of ['normal', 'color', 'uv']) assert.equal(g.attributes[key].count, n, name + ' ' + key)
      assert.equal(g.index.count % 3, 0)
      for (const i of g.index.array) if (i >= n) assert.fail('Invalid triangle in ' + name)
    }
  }
})
test('The yacht stays offshore and the gondola clears its landing for a full rotation', () => {
  for (let i = 0; i <= 720; i++) {
    const [x, z] = flight((22 * i) / 720)
    assert(coast(x, z) > 1.5, [x, z].join())
    const [cx, cy, cz] = gondola((((Math.PI * 2) / 0.32) * i) / 720)
    assert(cy > 1.71)
    assert(Math.abs(Math.hypot(cx - wheel.x, cy - wheel.hub + wheel.drop, cz - wheel.z) - wheel.r) < 0.001)
  }
})
test('All entrances and return points have space for a character', () => {
  for (const p of places) assert(!blocked(p.at.x, p.at.z), p.name)
  for (const [i, p] of pads.entries()) {
    assert(!blocked(p.x, p.z))
    const g = new Plaza()
    g.reset(i)
    assert(!blocked(g.hero.x, g.hero.z))
    for (let j = 0; j < 36; j++) assert.equal(g.step({}, dt), -1)
  }
})
test('Navigation can leave tight passages by the western halls and the shop terraces', () => {
  for (const [x, z] of [
    [-54, 10],
    [-50.7, 17],
    [-52, 0.2],
    [59, 16.4],
    [-61, 27],
  ]) {
    const p = new Plaza()
    Object.assign(p.hero, { x, z })
    assert(!blocked(x, z))
    p.explore(places.findIndex((q) => q.id === 'picnic'))
    for (let tick = 0; tick < 1650 && p.active < 0; tick++) {
      assert.equal(p.step({}, dt), -1)
      assert(!blocked(p.hero.x, p.hero.z))
    }
    assert.equal(places[p.active]?.id, 'picnic')
  }
})
test('A greeting is local, does not start a tour, and stops on movement', () => {
  const p = new Plaza()
  p.use()
  assert(!p.welcome)
  p.hero.x = 1.9
  p.use()
  assert.equal(p.welcome.friend.i, 2)
  assert.equal(p.tour, -1)
  p.step({ x: -1 }, dt)
  assert(!p.welcome)
})
