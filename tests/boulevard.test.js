import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { plazaFrame } from '../src/framing.js'
import { boulevard, headland, hotel, hub, rim } from '../src/coast.js'
import {
  blocked,
  coast,
  fountain,
  obstacles,
  sites,
  places,
  pads,
  shops,
  gate,
  wharf,
  pavilion,
  lamps,
  streetLights,
} from '../src/town.js'
import { bikeFits, manta } from '../src/scooter.js'
import { decodeTown } from '../src/scene-data.js'

test('The hotel has a seaward terrace, both footways and a clear path onto the boulevard', () => {
  const resort = sites.find((s) => s.model === 'Hotel')
  assert.equal(resort.x, hotel.x)
  assert.equal(resort.z, hotel.z)
  assert(resort.z + resort.facade.halfDepth <= rim.top)
  for (let x = hotel.x - 9; x <= hotel.x + 9; x += 0.2) {
    assert(Math.abs(coast(x, headland(x))) < 1e-6)
    assert(coast(x, hotel.z - 5) < -2.5)
  }
  const entrance = places.find((p) => p.id === 'resort').at
  for (let z = entrance.z; z <= boulevard.north; z += 0.25) {
    for (const dx of [-1.5, 0, 1.5]) assert(!blocked(entrance.x + dx, z, 0.35))
  }
  assert.equal(fountain.x, hub.x)
  assert.equal(fountain.z, hub.z)
})

test('The loop is clear across both traffic lanes, including the four turns', () => {
  const { side, north, south, r, width } = boulevard
  function lane(cx, cz, angle) {
    // Offsets follow the normal of the same rounded rectangle as the artwork.
    for (const offset of [-1.85, 1.85]) {
      const x = cx + offset * Math.cos(angle)
      const z = cz + offset * Math.sin(angle)
      for (const yaw of [-angle, Math.PI - angle]) {
        assert(bikeFits(x, z, yaw, true), 'motorbike ' + [x, z, yaw])
        assert(bikeFits(x, z, yaw, false, manta), 'car ' + [x, z, yaw])
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (let x = -side + r; x <= side - r; x += 0.25) lane(x, sign > 0 ? south : north, (sign * Math.PI) / 2)
    for (let z = north + r; z <= south - r; z += 0.25) lane(sign * side, z, sign > 0 ? 0 : Math.PI)
    for (const end of [-1, 1])
      for (let i = 0; i <= 90; i++) {
        const a = Math.atan2(end * Math.sin((i * Math.PI) / 180), sign * Math.cos((i * Math.PI) / 180))
        lane(sign * (side - r) + r * Math.cos(a), (end > 0 ? south - r : north + r) + r * Math.sin(a), a)
      }
  }
  // Check the physical silhouettes, not only the centres of the pots and seats.
  for (const o of obstacles) {
    if (o.deck || o.yaw !== undefined) continue
    for (let j = 0; j < 96; j++) {
      const a = (j * Math.PI) / 48,
        c = Math.cos(a),
        s = Math.sin(a)
      const f = o.round ? 1 : 1 / Math.max(Math.abs(c), Math.abs(s))
      const u = Math.abs(o.x + o.halfWidth * c * f) - side + r
      const z = o.z + o.halfDepth * s * f
      const v = Math.max(north - z, z - south) + r
      const signed = Math.min(0, Math.max(u, v)) + Math.hypot(Math.max(0, u), Math.max(0, v)) - r
      assert(Math.abs(signed) >= width / 2, 'kerb ' + [o.x, o.z])
    }
  }
})

test('Tree and stone archives include full meshes and valid alternatives for panoramas or static backdrops', () => {
  for (const [file, names] of [
    ['lake', ['Maple', 'Cherry', 'Fir']],
    ['marina', ['Blossom', 'Palm', 'Hedge', 'Garland', 'Cypress', 'Reef', 'Outcrop', 'Pebbles', 'Fountain']],
  ]) {
    const library = decodeTown(readFileSync(new URL('../public/' + file + '.bin', import.meta.url)))
    for (const key of names) {
      const near = library[key],
        far = library[key + '_LOD']
      assert(near.index.count > far.index.count && far.index.count > 0, key)
      for (const g of [near, far]) {
        assert(Number.isFinite(g.boundingSphere.radius), key)
        for (const i of g.index.array) assert(i < g.attributes.position.count, key)
      }
    }
  }
})

test('Posts follow both curbs through the turns and never form tight clusters', () => {
  const { side, north, south, r, width } = boulevard
  for (const [x, z] of streetLights) {
    const u = Math.abs(x) - side + r,
      v = Math.max(north - z, z - south) + r
    const dist = Math.min(0, Math.max(u, v)) + Math.hypot(Math.max(0, u), Math.max(0, v)) - r
    const clearance = Math.abs(dist) - width / 2
    assert(clearance > 0.9 && clearance < 1.2, 'lamp setback ' + [x, z])
  }
  for (const [i, [x, z]] of lamps.entries())
    for (const [a, b] of lamps.slice(i + 1))
      assert(Math.hypot(a - x, b - z) >= 8, 'lamp cluster ' + [x, z, a, b])
})

test('Frontages, wharf, gateway and the diagonal through the pavilion are walkable', () => {
  function path(x1, z1, x2, z2, halfWidth) {
    const dx = x2 - x1,
      dz = z2 - z1,
      length = Math.hypot(dx, dz)
    const steps = Math.ceil(length * 4)
    for (let i = 0; i <= steps; i++)
      for (const side of [-halfWidth, 0, halfWidth]) {
        const x = x1 + (dx * i) / steps - (dz * side) / length
        const z = z1 + (dz * i) / steps + (dx * side) / length
        assert(!blocked(x, z, 0.2), 'obstacle ' + [x, z])
      }
  }
  path(gate.x, boulevard.south, gate.x, gate.z + 7, 3.4)
  path(wharf.x, boulevard.north, wharf.x, wharf.end + 2, 2)
  for (const [id, z] of shops) path(boulevard.side, z, places.find((p) => p.id === id).at.x, z, 1.5)
  for (const p of pads) path(p.x, boulevard.south, p.x, p.z, 1.7)
  const cake = pads.find((p) => p.model === 'BakeryHall')
  path(-49.73, 23.73, cake.x, cake.z, 1)
  path(49.73, -42.53, pavilion.x - 0.4, pavilion.z + 0.4, 0.3)
})

test('Explore keeps one shortcut per bank and every bench can be approached from the front', () => {
  const menu = places.filter((p) => !p.local)
  assert.equal(menu.length, 17)
  assert.deepEqual(
    menu.filter((p) => p.id === 'bench').map((p) => p.name),
    ['Ghế ven sông', 'Ghế ngắm cầu']
  )
  for (const { x, z, at, yaw } of places.filter((p) => p.id === 'bench')) {
    const dx = at.x - x,
      dz = at.z - z
    assert(Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 1e-5)
    assert(dx * Math.sin(yaw) + dz * Math.cos(yaw) > 1.7)
    assert(!blocked(at.x, at.z, 0.2), 'seat entrance ' + [x, z])
    assert(blocked(x + Math.cos(yaw) * 1.95, z - Math.sin(yaw) * 1.95), 'seat end ' + [x, z])
  }
})

test('Trees, banners and lamps leave the main sightlines clear on portrait and landscape screens', (t) => {
  const library = Object.assign(
    decodeTown(readFileSync('public/bay.bin')),
    decodeTown(readFileSync('public/marina.bin'))
  )
  const paint = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const scenery = []
  for (const { model, x, y, z, yaw, scale } of sites) {
    if (!/^(Lamp|Palm|Blossom|Solstice|Noel|Tub|Hedge|Ensign|Terrace|Garland)$/.test(model)) continue
    const mesh = new T.Mesh(library[model], paint)
    mesh.name = model + ' at ' + [x, z]
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    mesh.scale.setScalar(scale)
    mesh.updateMatrixWorld()
    scenery.push(mesh)
  }

  // Sample the head, shoulders and torso, entrance and three points on
  // the marquee. A clear walking line alone does not catch an overhead frond.
  let rays = 0
  for (const aspect of [0.45, 1.55]) {
    const { mobile, distance } = plazaFrame(aspect)
    const pitch = 0.374 + mobile * 0.041
    const radius = distance * Math.cos(pitch)
    function check(x, z, tx, tz) {
      const a = Math.atan2(tx - x, tz - z)
      const c = Math.cos(a),
        s = Math.sin(a)
      const eye = new T.Vector3(x - radius * s, 1.56 + distance * Math.sin(pitch), z - radius * c)
      for (const [px, py, pz] of [
        [x, 1.7, z],
        [x, 2.8, z],
        [x + 0.73 * c, 2.45, z - 0.73 * s],
        [x - 0.73 * c, 2.45, z + 0.73 * s],
        [tx, 1.9, tz],
        [tx, 5.45, tz],
        [tx + 1.6 * c, 4, tz - 1.6 * s],
        [tx - 1.6 * c, 4, tz + 1.6 * s],
      ]) {
        const dir = new T.Vector3(px, py, pz).sub(eye)
        const far = dir.length()
        const ray = new T.Raycaster(eye, dir.normalize(), 0, far)
        const [hit] = ray.intersectObjects(scenery, false)
        if (hit)
          assert.fail(
            hit.object.name + ' obstructs ' + [px, py, pz] + ' from ' + [x, z] + ' at aspect ' + aspect
          )
        rays++
      }
    }
    for (const { x, doorZ } of pads) {
      for (const z of [boulevard.south, 32, 35.5]) check(x, z, x, doorZ)
      if (Math.abs(x) > 37) check(Math.sign(x) * 49.73, 23.73, x, doorZ)
    }
    for (const [, z] of shops) for (const x of [54, 58, 63]) check(x, z, 66, z)
    for (const z of [-43, -46, -50, -55]) check(wharf.x, z, wharf.x, wharf.start - 1)
    check(gate.x, 23, gate.x, gate.z)
    check(hotel.x, -45, hotel.x, hotel.z + 5.5)
    check(49.73, -42.53, pavilion.x, pavilion.z)
    check(-55, -10, -67, -10)
    for (const { x, z, yaw } of places.filter((p) => p.id === 'bench'))
      check(x, z, x + 6 * Math.sin(yaw), z + 6 * Math.cos(yaw))
  }
  t.diagnostic(rays + ' rays through the baked street geometry')
})
