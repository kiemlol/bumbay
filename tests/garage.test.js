import '../tools/headless.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { localCafe } from '../server/local.js'
import { phoneEndpoint } from '../server/phone.js'
import { carPrices, fleetState, purchase } from '../src/fleet.js'
import { garageModels, isCar, mount, bikeFits } from '../src/scooter.js'
import { garagePad, garagePlace, garageStop, sites } from '../src/town.js'
import { decodeTown } from '../src/scenery.js'
import { Plaza } from '../src/plaza.js'
import { stands, gate, nearest, collide, route, clearPath, distance } from '../src/dealer/plan.js'
import { editionModel, parseBike } from '../src/riders.js'
import { dt } from '../src/rules.js'

function account() {
  const db = localCafe()
  return async (user, kind, code = 200, fields = {}) => {
    const headers = { 'content-type': 'application/json', 'oai-authenticated-user-id': user }
    const body = JSON.stringify({ type: kind === undefined ? 'fleet' : 'buyCar', kind, ...fields })
    const res = await phoneEndpoint(
      new Request('https://bay.test/api/phone', { method: 'POST', headers, body }),
      db
    )
    assert.equal(res.status, code)
    return res.json()
  }
}
test('Garage in the shopping row • walking tour, facade, streaming room and working lineup', () => {
  assert.equal(garageStop.id, 'Garage')
  assert.equal(garageStop.z, 15.35)
  assert(!sites.some((p) => p.model === 'Bakery'))
  assert.equal(sites.filter((p) => p.model === 'Garage').length, 1)
  const { Salon } = decodeTown(new Uint8Array(readFileSync('public/salon.bin')))
  assert(Salon.index.count > 30000)
  const plaza = new Plaza()
  plaza.explore(garagePlace)
  let entry = -1,
    open = false
  for (let t = 0; t < 30 && entry < 0; t += dt) {
    entry = plaza.step({ x: 0, z: 0 }, dt)
    if (plaza.door?.open === 1) open = true
  }
  assert(open)
  assert.equal(entry, garagePad)
  assert.equal(plaza.active, -1)
  plaza.leaveHall(entry)
  for (let i = 0; i < 210; i++) plaza.step({}, dt)
  assert.equal(plaza.door, null)
  assert.equal(plaza.near, -1)
  assert.equal(plaza.hero.z, garageStop.z)
  assert(plaza.hero.x < garageStop.at.x)
  assert(mount(plaza, 0, 5))
  plaza.stop()
  for (const id of Object.keys(carPrices)) {
    assert.equal(isCar(+id), +id === 5 || +id === 6)
    Object.assign(plaza.hero, garageStop.at)
    assert(mount(plaza, 0, +id))
    const { x, z, a } = plaza.hero
    assert(garageStop.at.x - x >= 3)
    assert(bikeFits(x, z, a, false, +id))
    plaza.stop()
  }
})
test('Server prices, no overwrite of old vehicles, no charge on an ambiguous retry', async () => {
  const get = account()
  const initial = await get('A')
  assert.deepEqual(initial.owned, [0, 1, 2, 3, 4])
  assert.equal(initial.coins, 20000)
  const first = await get('A', 5, 200, { price: 0, coins: 999999, owned: [5, 6] })
  assert.equal(first.coins, 12100)
  assert.deepEqual(first.owned, [0, 1, 2, 3, 4, 5])
  assert.deepEqual(await get('A', 5), first)
  assert.deepEqual(await get('A'), first)
  assert.deepEqual((await get('B')).owned, initial.owned)
  await get('B', 6, 403, { owner: first.me })
  for (const bad of [null, -1, 0, 4, '5', 6.5, garageModels.length, '__proto__']) await get('A', bad, 400)
  assert.deepEqual(await get('A'), first)
})
test('Two concurrent garage clients never buy one car twice or lose the other purchase', async () => {
  const get = account()
  await Promise.all([5, 6, 5, 6].map((kind) => get('A', kind)))
  const result = await get('A')
  assert.equal(result.coins, 200)
  assert.deepEqual(result.owned.sort(), [0, 1, 2, 3, 4, 5, 6])
  const sales = [{ kind: 5, price: 11500 }]
  assert.equal(fleetState(sales).coins, 8500)
  assert.equal(purchase(sales, 6), null)
  assert.equal(purchase(sales, 5), sales)
})

test('Shop floor • all vehicles, approaches, direct paths and automatic exit stay clear', () => {
  assert.deepEqual(stands.flatMap((p) => p.kinds).sort(), [...garageModels.keys()])
  const starts = [gate]
  for (const stand of stands) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const p = collide({ x: stand.x + Math.cos(a), z: stand.z + Math.sin(a) })
      assert(distance(p, stand) > stand.r + 0.6)
      assert.equal(nearest(p), stand)
      starts.push(p)
    }
  }
  for (const start of starts)
    for (const dest of [...stands, gate]) {
      let from = start
      const path = route(start, dest)
      assert(path.length > 0)
      for (const to of path) {
        assert(clearPath(from, to))
        from = to
      }
      if (dest === gate) assert.equal(distance(from, dest), 0)
      else assert.equal(nearest(from), dest)
    }
})
test('Sales of bike editions preserve originals and keep both seats and separate paint', async () => {
  const get = account()
  await get('R', 5)
  await get('R', 6)
  for (const kind of [7, 8]) {
    const invoice = await get('R', kind)
    assert.deepEqual(await get('R', kind), invoice)
    assert.ok(invoice.owned.includes(kind))
    const base = await parseBike(readFileSync('public/' + garageModels[kind].file.slice(2).split('?')[0]))
    const copy = editionModel(base, kind)
    let count = 0
    const painted = []
    copy.traverse((m) => {
      if (m.isMesh) painted.push(m)
    })
    base.traverse((m) => {
      if (!m.isMesh) return
      const p = painted.shift()
      assert.equal(p.geometry, m.geometry)
      assert.notEqual(p.material, m.material)
      if (p.material.color.getHex() !== m.material.color.getHex()) count++
    })
    assert(count >= 3)
    assert(mount(new Plaza(), 1, kind))
  }
  assert.equal((await get('R')).coins, 0)
  assert.equal((await get('S')).coins, 20000)
})
test('Gallery streams only architecture and uses full game models at all distances', () => {
  const lib = decodeTown(new Uint8Array(readFileSync('public/salon.bin')))
  for (const key of ['Salon', 'MotorClub', 'MotorEntry', 'GrandPrix', 'Touring', 'Sprint'])
    assert.ok(lib[key])
  assert.equal(
    Object.keys(lib).some((n) => n.startsWith('Parked_') || n.endsWith('_LOD')),
    false
  )
})
