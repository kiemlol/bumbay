import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { dt } from '../src/rules.js'
import { Plaza, pads } from '../src/plaza.js'
import {
  bridges,
  wharf,
  decks,
  overDeck,
  deckPoint,
  crossings,
  coast,
  blocked,
  fountain,
  sites,
  bounds,
} from '../src/town.js'
import { fishingSpot, townWaters } from '../src/waterfront.js'
import { skyTime, dayLength } from '../src/season.js'
import { decodeTown, instances } from '../src/scenery.js'
import { groveSizes, landmarks } from '../src/camp/islets.js'

const tick = (g, n, input = {}) => {
  for (let i = 0; i < n; i++) assert.equal(g.step(input, dt), -1)
}
test('The door requires a continuous two-second stop, then opens before crossing. Return is through the same door', () => {
  for (const [i, p] of pads.entries()) {
    const g = new Plaza()
    g.hero.x = p.x
    g.hero.z = p.z
    tick(g, 179)
    assert(!g.door)
    assert(g.progress > 0.99)
    tick(g, 1, { x: 1 })
    assert.equal(g.progress, 0)
    g.reset()
    g.hero.x = p.x
    g.hero.z = p.z
    tick(g, 180)
    assert.equal(g.door.i, i)
    assert.equal(g.door.open, 0)
    tick(g, 54)
    assert.equal(g.door.open, 1)
    assert((g.hero.z - p.doorZ) * p.front > 0)
    tick(g, 54)
    assert((g.hero.z - p.doorZ) * p.front < 0)
    let next = -1
    for (let j = 0; j < 70 && next < 0; j++) next = g.step({}, dt)
    assert.equal(next, i)
    const z = g.hero.z
    g.leaveHall(i)
    assert.equal(g.hero.z, z)
    assert.equal(g.door.open, 1)
    tick(g, 101)
    assert((g.hero.z - p.doorZ) * p.front > 0)
    tick(g, 420)
    assert(!g.door)
    assert(!blocked(g.hero.x, g.hero.z))
    assert.equal(g.near, -1)
    assert.equal(g.progress, 0)
  }
})
test('A quarter-turn rotates the movement axes. Orbit alone never moves the hero', () => {
  const g = new Plaza()
  g.orbit = Math.PI / 2
  tick(g, 81)
  assert.equal(g.hero.x, 0)
  assert.equal(g.hero.z, 5)
  tick(g, 40, { z: -1 })
  assert(Math.abs(g.hero.z - 5) < 0.001 && g.hero.x < -2)
  g.reset()
  g.orbit = (5 * Math.PI) / 2
  tick(g, 81)
  tick(g, 40, { x: 1 })
  assert(Math.abs(g.hero.x) < 0.001 && g.hero.z < 3)
})
test('Crossings and central walking lanes stay clear with side margins', () => {
  for (const b of crossings)
    for (let t = b.start; t >= b.end; t -= 0.2) {
      assert(coast(b.x, b.z) > 1)
      for (const offset of [-1.8, 0, 1.8]) assert(!blocked(...deckPoint(b, t, offset), 0.21))
      for (const side of [-1, 1]) assert(blocked(...deckPoint(b, t, side * b.half)))
    }
  for (const [left, z, right] of [
    [-64, -10, -5],
    [5, -10, 64],
    [-36, -46, 36],
    [-64, 31.5, 63],
  ])
    for (let x = left; x <= right; x += 0.25) assert(!blocked(x, z, 0.35), [x, z].join())
  for (const x of [-2, -1, 0, 1, 2])
    for (let z = -107; z <= 50; z += 0.25) {
      if (Math.abs(z - fountain.z) >= 5) assert(!blocked(x, z, 0.35), [x, z].join())
    }
  for (const r of [5, 6.4, 7.5])
    for (let j = 0; j < 360; j++)
      assert(!blocked(fountain.x + r * Math.sin(j), fountain.z + r * Math.cos(j), 0.35))
})
test('Banks, wharf and coast have wet targets, bridges and the fountain do not offer fishing', (t) => {
  let count = 0,
    excluded = 0
  for (let x = -bounds.x; x <= bounds.x; x += 0.5)
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 0.5) {
      if (blocked(x, z) || coast(x, z) < -3.85) continue
      const spot = fishingSpot(x, z)
      if (bridges.some((b) => overDeck(b, x, z)) || Math.hypot(x - fountain.x, z - fountain.z) < 5.69) {
        assert(!spot)
        excluded++
        continue
      }
      assert(spot, [x, z].join())
      count++
      assert(spot.depth < 0)
      const waters = townWaters(spot)
      assert(waters.target({ x, z }, spot.angle, 0.97, { range: 11 }))
      const tx = x + Math.sin(spot.angle) * spot.span,
        tz = z + Math.cos(spot.angle) * spot.span
      assert(coast(tx, tz) > 1.35)
      assert(!decks.some((d) => overDeck(d, tx, tz)))
    }
  t.diagnostic(count + ' shoreline and deck points at 0.5 m resolution')
  // Survey the four enclosed basins and the outer shore.
  assert(count + excluded >= 7892 && excluded > 0)
  for (const x of [-76, -75.5]) assert(!blocked(x, 32) && fishingSpot(x, 32))
  assert.equal(fishingSpot(0, 5), undefined)
  assert.equal(fishingSpot(41, 23), undefined)
  assert(!fishingSpot(fountain.x + 5, fountain.z))
  assert.equal(fishingSpot(-19, 20.65).water, 'Sông Ngân')
  for (const d of [...bridges, fountain]) {
    const g = new Plaza()
    g.bag.equip(1)
    Object.assign(g.hero, { x: d.x, z: d.z + (d === fountain ? 5 : 0) })
    tick(g, 3)
    if (d !== fountain) assert(g.shore)
    assert(!g.bank)
    g.cast()
    assert(!g.fishing)
    g.use()
    assert(!g.fishing)
  }
  assert(fishingSpot(wharf.x, -68).raised)
})
test('Town angling uses charge, strike, line tension, recast, timeout and stow at the same position', () => {
  const g = new Plaza()
  g.cast()
  assert(!g.fishing)
  Object.assign(g.hero, { x: -19, z: 20.65 })
  tick(g, 1)
  g.cast()
  assert(!g.fishing)
  g.bag.equip(0)
  g.cast()
  const l = g.fishing
  l.random = () => 0.99
  const cast = () => {
    assert.equal(l.state, 'ready')
    l.down(g.hero)
    tick(g, 118)
    assert(l.power > 0.9)
    l.up(g.hero, { period: 2, sky: 2 })
    assert.equal(l.state, 'wait')
  }
  cast()
  tick(g, 145)
  l.down(g.hero)
  assert.equal(l.state, 'miss')
  tick(g, 153)
  assert.equal(g.catchCount, 0)
  cast()
  tick(g, Math.ceil(l.wait / dt) + 1)
  assert.equal(l.state, 'bite')
  l.down(g.hero)
  assert.equal(l.state, 'fight')
  assert.equal(l.prize.fish.id, 10)
  for (let i = 0; i < 3000 && l.state === 'fight'; i++) {
    if (l.strain > 0.64) l.up()
    if (l.strain < 0.28) l.down(g.hero)
    tick(g, 1)
    assert(l.waters.openWater(l.bob.x, l.bob.z))
  }
  assert.equal(l.state, 'caught')
  tick(g, 157)
  assert.equal(l.state, 'show')
  assert.equal(g.catchCount, 1)
  l.again()
  cast()
  tick(g, Math.ceil(l.wait / dt) + 170)
  assert.equal(l.state, 'miss')
  tick(g, 1, { x: 1 })
  assert(!g.fishing)
  assert.equal(g.catchCount, 1)
})
test('Spans adapt to wharf and coastal water', () => {
  for (const p of [
    { x: -19, z: 20.65 },
    { x: -76, z: 32 },
    { x: wharf.x, z: -71 },
  ]) {
    const spot = fishingSpot(p.x, p.z)
    const waters = townWaters(spot)
    for (const range of [11, 16]) {
      let previous = 0
      for (const power of [0, 0.3, 1]) {
        const mark = waters.target(p, spot.angle, power, { range })
        assert(mark && mark.span > previous && mark.span <= range, JSON.stringify({ p, mark }))
        previous = mark.span
        for (let d = mark.landing; d <= mark.span; d += 0.02)
          assert(waters.openWater(p.x + Math.sin(mark.angle) * d, p.z + Math.cos(mark.angle) * d))
      }
    }
  }
})
test('Cycle repeats, lights crossfade at twilight, pinned day and night are stable', () => {
  assert.deepEqual(skyTime(0), skyTime(dayLength))
  assert.equal(skyTime(517, 1).glow, 0)
  assert.equal(skyTime(112, 3).glow, 1)
  const sunset = skyTime(dayLength / 8)
  assert(sunset.glow > 0 && sunset.glow < 1 && sunset.sunset > 0.99)
})
test('Scene keeps full geometry between camera and hero, and only drops a distant hall after complete fog', () => {
  const lib = decodeTown(new Uint8Array(readFileSync(new URL('../public/bay.bin', import.meta.url))))
  Object.assign(lib, decodeTown(readFileSync('public/marina.bin')))
  for (const key of ['Solstice', 'Lamp', 'Aurora', ...pads.map((p) => p.model)]) {
    const g = lib[key]
    assert.equal(g.attributes.fixture.count, g.attributes.position.count)
    assert(g.attributes.fixture.array.includes(1), key)
    if (pads.some((p) => p.model === key)) {
      const { fixture, position } = g.attributes
      for (const type of [5, 6, 7, 8]) assert(fixture.array.includes(type), key + ' fixture ' + type)
      // If validation drops duplicate faces before assigning corner colours,
      // LED emitter paint can bleed onto the entire enamel backing.
      let face = 0,
        letters = 0
      for (let i = 0; i < fixture.count; i++) {
        if (fixture.getX(i) === 8) {
          // Opal letters stand proud of the backing and clear both end stars.
          assert(position.getZ(i) > 1.17 && Math.abs(position.getX(i)) < 4.56, key)
          letters++
        }
        if (Math.abs(position.getZ(i) - 0.903) > 0.001 || Math.abs(position.getX(i)) < 5.3) continue
        assert.equal(fixture.getX(i), 7, key)
        face++
      }
      assert(face >= 4 && letters > 0, key)
      assert(lib[key + '_LOD'].index.count < g.index.count / 4, key)
    }
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(70, 1.4, 0.15, 110)
  scene.fog = new T.Fog(0xabcdee, 25, 59)
  const m = new T.MeshBasicMaterial()
  const draw = instances(scene, lib, m, m)
  function see(x, z, heroZ, winter = true) {
    camera.position.set(x, 6, z)
    camera.lookAt(x, 1.6, heroZ)
    camera.updateMatrixWorld()
    return draw(camera, { x, z: heroZ }, false, winter)
  }
  const visible = (k) => scene.children.some((o) => o.geometry === lib[k] && o.visible && o.count > 0)
  assert(see(pads[8].x, 46, 25).has(8))
  assert(visible('BakeryHall'))
  const fir = sites.find((s) => s.model === 'Solstice')
  see(fir.x, fir.z + 10, fir.z - 5)
  assert(visible('Solstice'))
  see(fir.x, fir.z + 10, fir.z - 5, false)
  assert(!visible('Solstice'))
  assert(see(pads[0].x, 18, 25).has(0))
  assert(visible('Harbour') && !visible('Harbour_LOD'))
  assert(!see(pads[0].x, -39, -21).has(0))
  assert(!visible('Harbour') && !visible('Harbour_LOD'))
  // A blocking building stays visible through its translucent outer skin.
  function behind(x, z, subjectZ) {
    const focus = new T.Vector3(x, 1.5, subjectZ)
    camera.position.set(x, 6, z)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    return draw(camera, focus, false, true, focus)
  }
  // Inspect the exact instance. A nearer tree of the same species can otherwise
  // mask switching the tree under test to a cheaper mesh.
  function renderedAt(key, x, z) {
    const matrix = new T.Matrix4()
    return scene.children.some((m) => {
      if (!m.visible || !m.isInstancedMesh || m.geometry !== lib[key]) return false
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, matrix)
        if (Math.hypot(matrix.elements[12] - x, matrix.elements[14] - z) < 0.01) return true
      }
      return false
    })
  }
  for (const key of [
    'BakeryHall',
    'Hotel',
    'Bistro',
    'Rotunda',
    'Palm',
    'Blossom',
    'Solstice',
    'Noel',
    'Cypress',
    'Garland',
    'Hedge',
    'Fountain',
    'Reef',
    'Outcrop',
    'Pebbles',
  ]) {
    const { x, z } = sites.find((p) => p.model === (key === 'Cypress' ? 'Noel' : key))
    const winter = key !== 'Cypress'
    for (const d of [12, 31, 36, 48, 54, 32, 12]) {
      camera.position.set(x, 5, z + d)
      camera.lookAt(x, 1.5, z)
      camera.updateMatrixWorld()
      const hero = { x, z: z + d - 14 }
      if (d === 48 && key === 'Palm') {
        draw(camera, hero, true, winter)
        assert(renderedAt('Palm_LOD', x, z))
      }
      draw(camera, hero, false, winter)
      assert(renderedAt(key, x, z), key + ' at ' + d)
      assert(!renderedAt(key + '_LOD', x, z), key + ' at ' + d)
    }
  }
  const tinted = (k) =>
    scene.children.some(
      (o) =>
        o.visible &&
        o.geometry === lib[k] &&
        o.children.some((s) => s.material.transparent && s.material.opacity > 0 && s.material.opacity < 0.5)
    )
  const hotel = sites.find((p) => p.model === 'Hotel')
  behind(hotel.x, hotel.z + 8, hotel.z - 7)
  assert(tinted('Hotel'))
  behind(hotel.x, hotel.z - 11, hotel.z - 7)
  assert(visible('Hotel') && !tinted('Hotel'))
  assert.equal(behind(pads[0].x, 46, 35).opacity.get(0), 0.24)
  assert(tinted('Harbour') && tinted('RoseRoof'))
  assert(behind(pads[0].x, 22, 35).has(0))
  assert(!tinted('Harbour') && visible('Harbour'))
  for (const key of [
    'Blossom',
    'Lamp',
    'Palm',
    'Fountain',
    'Hedge',
    'Solstice',
    'Parasol',
    'Regatta',
    'Rotunda',
    'Stage',
    'Clock',
    'Light',
  ]) {
    const { x, z } = sites.find((p) => p.model === key)
    behind(x, z + 6, z - 3)
    assert(renderedAt(key, x, z), key)
    assert(!tinted(key))
  }
})

test('Camp keeps island detail as the camera moves and still cuts away intervening trees', () => {
  const lib = decodeTown(readFileSync('public/lake.bin'))
  const scene = new T.Scene(),
    lights = []
  const draw = landmarks(
    scene,
    lib,
    lights,
    groveSizes(() => 0.5)
  )
  const halo = new T.Float32BufferAttribute(lights, 3)
  for (const key of ['Maple', 'Cherry', 'Beacon']) {
    const tree = scene.children.find((m) => m.geometry === lib[key])
    const { x, z } = tree.position
    for (const d of [10, 23, 38, 17]) {
      draw({ x, z: z + 4 }, { x, y: 5, z: z + d }, 0, 0, halo)
      assert(tree.visible)
      assert(tree.geometry === lib[key], key + ' at ' + d)
    }
    draw({ x, z: z - 3 }, { x, y: 5, z: z + 8 }, 0, 0, halo)
    assert(!tree.visible)
    draw({ x, z: z - 3 }, { x, y: 5, z: z - 12 }, 0, 0, halo)
    assert(tree.visible)
  }
})
