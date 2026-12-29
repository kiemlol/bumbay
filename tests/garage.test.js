import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { localCafe } from '../server/local.js'
import { phoneEndpoint } from '../server/phone.js'
import { carPrices, fleetState, purchase } from '../src/fleet.js'
import { garageModels, isCar, mount, bikeFits } from '../src/scooter.js'
import { garagePlace, garageStop, sites } from '../src/town.js'
import { decodeTown } from '../src/scenery.js'
import { Plaza } from '../src/plaza.js'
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
  for (let t = 0; t < 30 && plaza.active === -1; t += dt) plaza.step({ x: 0, z: 0 }, dt)
  assert.equal(plaza.active, garagePlace)
  plaza.stop()
  for (const id of Object.keys(carPrices)) {
    assert(garageModels[+id].car && isCar(+id))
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
  for (const bad of [null, -1, 0, 4, '5', 6.5, 7, '__proto__']) await get('A', bad, 400)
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
