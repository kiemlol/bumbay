import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Angler,
  bank,
  walkable,
  approach,
  passable,
  boats,
  groves,
  picnic,
  depth,
  islands,
  docks,
  shore,
  zone,
  journal,
  weather,
  shoal,
  target,
  rods,
  species,
  wet,
  retrieve,
  openWater,
} from '../src/camp/lake.js'
import { carve, liveFish } from '../src/camp/aquarium.js'
import { dragonSkull } from '../src/camp/dragon.js'
const dt = 1 / 90
const player = { x: 0, z: -6 }
function cast(dice = 0.9) {
  const line = new Angler(() => dice)
  line.down(player)
  while (line.time < 1.33) line.tick(dt)
  line.up(player, weather(145))
  assert.equal(line.state, 'wait')
  return line
}
function bite(l) {
  for (let i = 0; i < 700 && l.state === 'wait'; i++) l.tick(dt)
  assert.equal(l.state, 'bite')
  l.down(player)
  assert.equal(l.state, 'fight')
}
test('Camp has continuous paths to the end of the pier, sand, lily pads and rocks', () => {
  for (let z = 9; z > -7.44; z -= 0.1) assert(walkable(0, z))
  assert(!walkable(0, -7.6))
  const sites = [
    { x: 5, z: shore(5) + 1 },
    { x: -13, z: shore(-13) + 1 },
    { x: 14, z: shore(14) + 1 },
    player,
  ]
  sites.forEach((p, i) => {
    assert(bank(p) && walkable(p.x, p.z))
    const m = target(p, Math.PI, i === 3 ? 1 : 0.14, rods[0])
    assert(wet(m.x, m.z))
    assert.equal(m.area, i)
  })
  assert(!target({ x: 4, z: 1 }, Math.PI * 1.45, 0.14, rods[0]))
  assert(!walkable(4.7, 5.8))
})
test('The float clears both jetty widths and the rock garden during a fight', () => {
  assert(!bank({ x: 0, z: 3.6 }))
  assert(!target({ x: -19.5, z: -4 }, Math.PI, 1, rods[2]))
  for (const z of [2.59, 0, -3.8, -6, -7.5]) {
    for (const power of [0, 0.5, 1]) {
      const p = { x: 0, z }
      const mark = target(p, Math.PI, power, rods[0])
      assert(mark)
      for (let t = 0; t < 1; t += 0.01) {
        const bob = retrieve(p, mark, t, Math.sin(10 * t))
        assert(openWater(bob.x, bob.z))
      }
    }
  }
})
test('Each species can bite and land with every rod, including the legendary fish', () => {
  for (const rod of rods) {
    const reached = new Set()
    for (const [x, z] of [
      [5, -4],
      [-12, -5],
      [12, -5],
      [0, -14],
    ]) {
      for (let i = 0; i < 1000; i++) {
        const result = shoal(x, z, weather(177), rod, () => i / 1000)
        assert(result.fish.areas.includes(zone(x, z)))
        reached.add(result.fish.id)
      }
    }
    assert.equal(reached.size, species.length)
    for (const fish of species) {
      const l = cast(0.97)
      l.prize.fish = fish
      l.rod = rod
      bite(l)
      for (let i = 0; i < 3000 && l.state === 'fight'; i++) {
        if (l.strain > 0.685) l.up()
        if (l.strain < 0.32) l.down(player)
        l.tick(dt)
      }
      assert.equal(l.state, 'caught', rod.name + fish.name)
      for (let i = 0; i < 100; i++) l.tick(dt)
      assert.equal(l.state, 'show')
      l.cancel()
      for (let i = 0; i < 55; i++) l.tick(dt)
      assert.equal(l.state, 'roam')
    }
  }
})
test('A missed strike, early hook, slack and break are distinct failures', () => {
  for (const failure of ['nhả mồi', 'sớm', 'chùng', 'Đứt']) {
    const l = cast(0.999)
    if (failure === 'chùng' || failure === 'Đứt') {
      bite(l)
      if (failure === 'chùng') l.up()
    }
    if (failure === 'sớm') {
      while (l.time < 2) l.tick(dt)
      l.down(player)
    }
    for (let i = 0; i < 1200 && l.state !== 'miss'; i++) l.tick(dt)
    assert.equal(l.state, 'miss')
    assert(l.note.toLowerCase().includes(failure.toLowerCase()), l.note)
  }
})
test('Rod, counts and largest catch persist. Storage failures are safe.', () => {
  let value
  const store = { setItem: (k, v) => (value = v), getItem: () => value }
  const a = journal(store)
  a.equip(3)
  assert(a.land({ fish: species[5], cm: 45, kg: 1.7 }))
  assert(!a.land({ fish: species[5], cm: 30, kg: 0.76 }))
  const { book } = journal(store)
  assert.deepEqual(book.fish[5], { count: 2, cm: 45, kg: 1.7 })
  assert.equal(book.rod, 3)
  assert.doesNotThrow(() => journal().equip(2))
})
test('All eleven model surfaces, eyes, rays and scales batch to one indexed geometry each', () => {
  for (const { id } of species) {
    const m = carve(id)
    for (const a of Object.values(m.attributes)) assert(a.array.every(Number.isFinite))
    assert(m.index.count > 20000 && m.attributes.position.count < 35000)
    assert(m.boundingSphere.radius < 2.1)
    m.dispose()
  }
})

test('Xích Triều has a distinct snout, paired antlers and trailing whiskers without reshaping the fish behind the gills', () => {
  const body = (t, angle, side, offset) => [t, angle, side * offset]
  const face = dragonSkull(body)
  const roof = (t) => face(t, Math.PI / 2)[1]
  assert(roof(0.067) > roof(0.134) && roof(0.201) > 2 * roof(0.134))
  assert.deepEqual(face(0.36, 0.6, -1, 0.04), body(0.36, 0.6, -1, 0.04))
  const dragon = liveFish(10)
  const sibling = liveFish(9)
  const pos = dragon.geometry.attributes.position
  // The face is assembled in one mesh. A missing side can be hidden in profile.
  for (const side of [-1, 1]) {
    let horn = false,
      whisker = false
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = side * pos.getZ(i)
      if (x < -0.38 && y > 0.78 && z > 0.12) horn = true
      if (x < -0.78 && y < -0.24 && z > 0.5) whisker = true
    }
    assert(horn && whisker)
  }
  assert.equal(dragon.material.defines.XICH_TRIEU, 1)
  assert.equal(sibling.material.defines.XICH_TRIEU, undefined)
  dragon.material.dispose()
  sibling.material.dispose()
})

test('All islands, docks and shores belong to a single walk/swim area, with usable fishing spots', () => {
  const id = (x, z) => x + z * 100
  const seen = new Set(),
    queue = [[0, 8]]
  for (const [x, z] of queue) {
    if (seen.has(id(x, z)) || !passable(x, z)) continue
    seen.add(id(x, z))
    queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1])
  }
  assert(seen.has(id(0, -14)) && wet(0, -14))
  for (const [x, z, r] of [...groves, ...picnic]) {
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      assert(
        depth(x + r * Math.sin(a), z + r * Math.cos(a)) < -0.14,
        'Shore prop over water at ' + x + ', ' + z
      )
    }
  }
  for (const [x, z] of boats) assert(!passable(x, z) && !openWater(x, z))
  for (const [u, v] of [...islands, ...docks]) {
    let casts = 0
    for (let x = Math.round(u) - 4; x <= u + 4; x++)
      for (let z = Math.round(v) - 4; z <= v + 4; z++) {
        const p = { x, z }
        if (!seen.has(id(x, z)) || !bank(p)) continue
        assert(walkable(x, z))
        for (let i = 0; i < 8; i++) if (target(p, (i * Math.PI) / 4, 0.36, rods[0])) casts++
      }
    assert(casts > 8, 'No access to ' + u + ', ' + v)
  }
  for (const [x, z] of [
    [0, 8],
    [4, -11],
    [-4, -21],
    [25, -27],
    [13, -27],
  ]) {
    const spot = approach({ x, z, a: Math.PI })
    assert(spot && bank(spot))
    for (let i = 0; i <= 80; i++) assert(passable(x + ((spot.x - x) * i) / 80, z + ((spot.z - z) * i) / 80))
  }
})
test('Heading and rod session persist across backwards casts, automatic retrieval and another catch', () => {
  const p = { ...player, a: 0 }
  const line = new Angler(() => 0.41)
  line.down(p)
  const session = line.session
  assert.equal(line.angle, 0)
  line.tick(1.4)
  line.up(p, weather(60))
  assert.equal(line.state, 'ground')
  assert(line.mark.z > 0 && !line.prize)
  line.tick(0.84)
  assert.equal(line.state, 'miss')
  assert.match(line.note, /vướng/)
  line.tick(1.61)
  assert.equal(line.state, 'ready')
  assert(!line.mark)
  p.a = Math.PI / 2
  line.down(p)
  assert.equal(line.angle, p.a)
  line.tick(0.66)
  line.up(p, weather(60))
  assert.equal(line.state, 'wait')
  assert(line.mark.x > 4 && Math.abs(line.mark.z - p.z) < 1e-6)
  line.tick(line.wait + 0.02)
  line.down(p)
  for (let i = 0; i < 3000 && line.state === 'fight'; i++) {
    if (line.strain > 0.65) line.up()
    if (line.strain < 0.34) line.down(p)
    line.tick(dt)
    assert(openWater(line.bob.x, line.bob.z))
  }
  assert.equal(line.state, 'caught')
  line.tick(0.96)
  assert.equal(line.state, 'show')
  const age = line.age
  line.again()
  assert.equal(line.state, 'ready')
  line.down(p)
  assert.equal(line.session, session)
  assert.equal(line.age, age)
  assert.equal(line.angle, p.a)
  assert.deepEqual(p, { x: 0, z: -6, a: Math.PI / 2 })
})
test('A hooked fish pays out line and loads the rod without input, then cuts both ways', () => {
  const l = cast(0.999)
  bite(l)
  l.up()
  let high = 0,
    low = 0,
    jerk = false,
    gain = 0
  for (let i = 0; i < 990 && l.state === 'fight'; i++) {
    if (i > 70) {
      if (l.strain > 0.675) l.up()
      if (l.strain < 0.32) l.down(player)
    }
    const previous = l.strain
    l.tick(dt)
    if (!l.held && l.strain > previous && l.pull > 0.8) jerk = true
    if (!l.held) gain = Math.max(gain, l.bob.span - l.mark.span)
    high = Math.max(high, l.bob.side)
    low = Math.min(low, l.bob.side)
    assert(openWater(l.bob.x, l.bob.z))
  }
  assert(jerk)
  assert(gain > 0.47 && high > 0.6 && low < -0.6)
})

test('A grazing cast cannot strand a hooked fish on the eastern corner of the north jetty', () => {
  const p = { x: 27.13025, z: -38.78402 }
  const angle = 5.204263,
    power = (12.72878 - 3.25) / (rods[1].range - 3.25)
  assert(bank(p))
  assert(!target(p, angle, power, rods[1]))
  const clear = target(p, angle + 0.055, power, rods[1])
  assert(clear)
  for (let k = 0; k <= 500; k++) {
    const b = retrieve(p, clear, k / 500, 0)
    assert(b && openWater(b.x, b.z))
  }
})
