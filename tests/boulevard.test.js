import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { boulevard, headland, hotel, hub, rim } from '../src/coast.js'
import { blocked, coast, fountain, obstacles, sites, places } from '../src/town.js'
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

test('The lake and the coast ship detailed trees and stone with smaller distant meshes', () => {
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
