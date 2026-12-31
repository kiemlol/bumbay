import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openBayDatabase } from '../server/database.js'
import { createOwnership } from '../server/ownership.js'
import { onlineWardrobe } from '../src/online-wardrobe.js'
import { catalog, freeItems, swatches, slots, emptySet, edits } from '../src/apparel.js'
import { pets } from '../src/pets.js'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'bay-owner-'))
  const filename = join(root, 'game.sqlite')
  let db
  const logs = [],
    stats = { reads: 0, writes: 0 }
  t.after(() => {
    db?.close()
    rmSync(root, { recursive: true, force: true })
  })
  function open() {
    db?.close()
    db = openBayDatabase(filename, stats)
    const api = createOwnership(db, { log: (row) => logs.push(row) })
    return { ...api, db, open, logs, stats }
  }
  return open()
}
const me = 'a'.repeat(32)
const hat = { pet: 10, slot: 'hat', item: 'hat:5', color: 7 }
const init = { type: 'init', owner: me, revision: 0, pet: 10, changes: [hat] }
const equip = { ...init, type: 'equip', revision: 1 }
test('legacy selection, all free accessories and colors survive reload, without replaying local changes', async (t) => {
  const first = fixture(t)
  const before = first.snapshot(me)
  assert.deepEqual(before.items.sort(), freeItems.slice().sort())
  assert.equal(before.items.length, 26)
  const sets = pets.map((_, pet) => ({
    wear: catalog.map((group) => pet % group.items.length),
    colors: slots.map((_, i) => (i + pet) % swatches.length),
  }))
  const changed = edits([], sets)
  assert.equal(new Set(changed.map((x) => x.item).filter(Boolean)).size, 18)
  const storage = { getItem: (key) => (key === 'BumpBay.Costumes' ? JSON.stringify(sets) : null) }
  let calls = 0,
    display
  const send = async (data) => {
    calls++
    return first.wardrobe(me, data).json()
  }
  const show = (pet, outfits) => (display = { pet, outfits })
  const state = {}
  await onlineWardrobe(state, show, send).start(encodeURIComponent(JSON.stringify(before)), storage, 10)
  assert.deepEqual(display, { pet: 10, outfits: sets })
  assert.equal(calls, 1)
  assert.equal(state.wardrobeRevision, 1)
  const fresh = first.open()
  assert.deepEqual(fresh.snapshot(me).outfits, sets)
  let reads = 0
  await onlineWardrobe({}, show).start(
    encodeURIComponent(JSON.stringify(fresh.snapshot(me))),
    {
      getItem() {
        reads++
        return '[]'
      },
    },
    0
  )
  assert.equal(reads, 0)
  assert.equal(display.pet, 10)
  assert.equal(fresh.wardrobe(me, init).status, 409)
  assert.deepEqual(fresh.snapshot(me).outfits, sets)
  assert.equal(fresh.wardrobe(me, { ...equip, changes: [{ ...hat, item: null }] }).status, 200)
  assert.equal(fresh.open().snapshot(me).outfits[10].wear[0], 0)
})
test('missing grants, cross-slot ids, invalid colors, stale revisions and foreign owners fail atomically', async (t) => {
  const first = fixture(t)
  first.snapshot(me)
  // An account lacking a grant, without changing the free catalogue.
  first.db.prepare("DELETE FROM bay_grants WHERE account=? AND item IN ('hat:5','dye:4')").bind(me).run()
  const s = first.open()
  assert.equal(s.wardrobe(me, init).status, 403)
  const shirt = { ...hat, slot: 'shirt', item: 'shirt:2' }
  assert.equal(s.wardrobe(me, { ...init, changes: [shirt] }).status, 200)
  const before = s.snapshot(me)
  for (const illegal of [
    hat,
    { ...hat, item: 'hat:4', color: 4 },
    { ...hat, slot: 'scarf' },
    { ...hat, color: -1 },
    { ...hat, color: '2' },
    { ...hat, item: 'hat:999' },
    { ...hat, pet: 11 },
    { ...hat, slot: '__proto__' },
    null,
    shirt,
  ]) {
    const res = s.wardrobe(me, { ...equip, changes: [{ ...shirt, item: null }, illegal] })
    assert.ok([400, 403].includes(res.status))
    assert.deepEqual((await res.json()).outfits, before.outfits)
  }
  assert.equal(s.wardrobe(me, { ...equip, owned: ['hat:5'] }).status, 400)
  assert.equal(s.wardrobe(me, { ...equip, owner: 'b'.repeat(32) }).status, 403)
  assert.deepEqual(s.snapshot(me), before)
  assert.equal(s.wardrobe(me, { ...equip, changes: [], pet: 1 }).status, 200)
  assert.equal(s.wardrobe(me, equip).status, 409)
  assert.ok(s.logs.some((e) => e.reason === 'not-owned' && e.time))
  const next = s.open().snapshot(me)
  assert.deepEqual(next.outfits, before.outfits)
  assert.equal(next.pet, 1)
  assert.ok(!next.items.includes('hat:5'))
})
test('old sale prices, insufficient funds, stale cache and duplicate requests never create a second sale', async (t) => {
  const s = fixture(t)
  const row = 'garage:' + me
  const old = [{ kind: 5, price: 11500 }]
  s.db.prepare('INSERT INTO phone_data VALUES(?,1,1,?)').bind(row, JSON.stringify(old)).run()
  const buy = (kind) => s.garage(me, { type: 'buyCar', kind }, () => true)
  assert.equal(s.fleet(me).coins, 8500)
  assert.equal((await buy(6).json()).reason, 'funds')
  assert.equal((await buy(5).json()).reason, 'duplicate')
  const alt = createOwnership(s.db)
  alt.fleet(me)
  assert.equal(buy(7).status, 200)
  assert.equal(alt.garage(me, { type: 'buyCar', kind: 7 }, () => true).status, 409)
  assert.equal(alt.fleet(me).coins, 8410)
  assert.equal(buy(7).status, 409)
  const count = { ...s.stats }
  for (let n = 0; n < 500; n++) {
    assert.ok(s.owns(me, 7))
    assert.deepEqual(s.appearance(me), { pet: 0, ...emptySet() })
  }
  assert.deepEqual(s.stats, count)
  const fresh = s.open()
  assert.equal(fresh.fleet(me).coins, 8410)
  assert.deepEqual(
    JSON.parse(fresh.db.prepare('SELECT doc FROM phone_data WHERE id=?').bind(row).all().results[0].doc),
    [...old, { kind: 7, price: 90 }]
  )
  assert.equal(fresh.db.prepare('PRAGMA integrity_check').bind().all().results[0].integrity_check, 'ok')
})
