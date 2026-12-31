import { carPrices } from '../src/fleet.js'

// Test host only. Use the caller's own live account and the normal validators.
// No arbitrary commands, target accounts, grants, position writes or bypasses.
export async function runProbe(me, input, ownership, lobby) {
  const { tab, action } = input ?? {}
  if (
    typeof tab !== 'string' ||
    !/^[a-f0-9]{24}$/.test(tab) ||
    typeof action !== 'string' ||
    Object.keys(input).some((k) => k !== 'action' && k !== 'tab')
  )
    return Response.json(null, { status: 400 })
  const { coins, owned } = ownership.fleet(me)
  const missing = Object.keys(carPrices)
    .map(Number)
    .find((id) => !owned.includes(id))
  const purchased = owned.find((id) => Object.hasOwn(carPrices, id))
  const skip = (reason) => Response.json({ skipped: true, reason })
  let result
  if (['warp', 'fly', 'wall', 'speed', 'ride'].includes(action)) {
    if (action === 'ride' && missing === undefined) return skip('all-owned')
    result = lobby.probe(me, tab, action, missing)
    if (!result) return skip('ground')
    ownership.report(me, 'probe-' + action)
  } else if (['giant', 'legend', 'instant', 'journal'].includes(action)) {
    const tests = {
      giant: { op: 'cast', turn: 1, offset: 0, cm: 999, kg: 999 },
      legend: { op: 'aim', turn: 1, rod: 0, species: 10 },
      instant: { op: 'pull', turn: 1, id: 'invalid', seq: 1, progress: 1, strain: 0 },
      journal: { op: 'land', turn: 1, count: 999 },
    }
    result = lobby.fishProbe(me, tests[action])
  } else {
    let reply
    if (['slot', 'item', 'dye'].includes(action)) {
      const { revision, pet } = ownership.snapshot(me)
      if (!revision) return skip('init')
      const edit = {
        pet,
        slot: 'hat',
        item: action === 'slot' ? 'shirt:1' : action === 'item' ? 'hat:999' : 'hat:1',
        color: action === 'dye' ? 100 : 1,
      }
      reply = ownership.wardrobe(
        me,
        { type: 'equip', owner: me, revision, pet, changes: [edit] },
        lobby.dressed
      )
    } else if (['price', 'coins', 'owned', 'duplicate'].includes(action)) {
      if (action === 'duplicate' && purchased === undefined) return skip('no-sale')
      const fields = {
        price: { price: 0 },
        coins: { coins: coins + 100000 },
        owned: { owned: [5, 6, 7, 8] },
        duplicate: {},
      }
      reply = ownership.garage(
        me,
        {
          type: 'buyCar',
          tab,
          owner: me,
          kind: action === 'duplicate' ? purchased : (missing ?? 5),
          ...fields[action],
        },
        lobby.canBuy
      )
    } else return Response.json(null, { status: 400 })
    const { reason } = await reply.json()
    result = { blocked: !reply.ok, reason }
  }
  const after = ownership.fleet(me)
  return Response.json({ ...result, coins: after.coins, vehicles: after.owned.length })
}
