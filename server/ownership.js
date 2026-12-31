import { catalog, slots, itemId, freeItems, emptySet, swatches } from '../src/apparel.js'
import { pets } from '../src/pets.js'
import { carPrices, fleetState, purchase } from '../src/fleet.js'

const only = (obj, keys) =>
  obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every((k) => keys.includes(k))
const petId = (n) => Number.isInteger(n) && n >= 0 && n < pets.length
const palette = (n) => Number.isInteger(n) && n >= 0 && n < swatches.length
const ids = catalog.map((group, i) => group.items.map((_, n) => itemId(i, n)))
const starter = new Set(freeItems)
const snapshot = (a) => ({
  me: a.me,
  revision: a.revision,
  pet: a.pet,
  outfits: a.outfits,
  items: [...a.grants],
})
const response = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fleet = (a) => ({ me: a.me, ...a.fleet })

// One VM is the sole writer. All reads, revision checks and mutations below
// run synchronously on that process. Never cache an uncommitted change.
export function createOwnership(db, { log = (row) => console.warn(JSON.stringify(row)) } = {}) {
  const query = (sql) => db.prepare(sql)
  const find = query('SELECT revision,pet,outfits FROM bay_wardrobe WHERE account=?')
  const create = query("INSERT OR IGNORE INTO bay_wardrobe(account,outfits,changed) VALUES(?,'[]',?)")
  const grant = query(
    "INSERT OR IGNORE INTO bay_grants(account,item,source,acquired) SELECT ?,value,'free',? FROM json_each(?)"
  )
  const list = query('SELECT item FROM bay_grants WHERE account=?')
  const save = query(
    'UPDATE bay_wardrobe SET revision=revision+1,pet=?,outfits=?,changed=? WHERE account=? AND revision=?'
  )
  const ledger = query('SELECT revision,doc FROM phone_data WHERE id=?')
  const first = query('INSERT OR IGNORE INTO phone_data(id,revision,changed,doc) VALUES(?,1,?,?)')
  const append = query('UPDATE phone_data SET revision=revision+1,changed=?,doc=? WHERE id=? AND revision=?')
  const cache = new Map()
  function load(me) {
    let a = cache.get(me)
    if (a) {
      if (cache.size > 128) {
        cache.delete(me)
        cache.set(me, a)
      }
      return a
    }
    let [row] = find.bind(me).all().results
    if (!row) {
      const now = Date.now()
      db.batch([create.bind(me, now), grant.bind(me, now, JSON.stringify(freeItems))])
      ;[row] = find.bind(me).all().results
    }
    const grants = new Set(
      list
        .bind(me)
        .all()
        .results.map((r) => r.item)
    )
    const outfits = pets.map(emptySet)
    // Never forward an unknown or revoked item, including after a rollback.
    const stored = JSON.parse(row.outfits)
    outfits.forEach((set, pet) => {
      slots.forEach((_, i) => {
        const n = stored[pet]?.wear?.[i],
          color = stored[pet]?.colors?.[i]
        if (Number.isInteger(n) && grants.has(ids[i][n])) set.wear[i] = n
        if (palette(color) && grants.has('dye:' + color)) set.colors[i] = color
      })
    })
    const [garage] = ledger.bind('garage:' + me).all().results
    const sales = garage ? JSON.parse(garage.doc) : []
    a = {
      me,
      revision: row.revision,
      pet: petId(row.pet) ? row.pet : 0,
      outfits,
      grants,
      sales,
      saleRevision: garage?.revision ?? 0,
      fleet: fleetState(sales),
      reports: new Map(),
    }
    if (cache.size >= 256) cache.delete(cache.keys().next().value)
    cache.set(me, a)
    return a
  }
  function report(a, reason) {
    const now = Date.now()
    const prior = a.reports.get(reason)
    if (prior && now - prior.at < 1000) {
      prior.count++
      return
    }
    log({
      event: 'ownership',
      time: new Date(now).toISOString(),
      account: a.me.slice(0, 10),
      reason,
      suppressed: prior?.count ?? 0,
    })
    a.reports.set(reason, { at: now, count: 0 })
  }
  function wardrobe(me, b, onChange) {
    const a = load(me)
    const fail = (reason, status = 400) => {
      report(a, reason)
      return response(
        {
          ...snapshot(a),
          reason,
          error:
            status === 409 ? 'Trang phục đã thay đổi. Hãy mở lại tủ đồ.' : 'Không thể lưu trang phục này.',
        },
        status
      )
    }
    if (b?.type === 'wardrobe' && only(b, ['type'])) return response(snapshot(a))
    if (!only(b, ['type', 'owner', 'revision', 'pet', 'changes']) || !['equip', 'init'].includes(b.type))
      return fail('outfit-request')
    if (b.owner !== me) return fail('owner', 403)
    if (b.revision !== a.revision || (b.type === 'init') !== (a.revision === 0)) return fail('revision', 409)
    if (!petId(b.pet) || !Array.isArray(b.changes) || b.changes.length > pets.length * slots.length)
      return fail('outfit-shape')
    const outfits = structuredClone(a.outfits)
    const seen = new Set()
    let changed = b.pet !== a.pet || !a.revision
    for (const edit of b.changes) {
      if (!only(edit, ['pet', 'slot', 'item', 'color']) || !petId(edit.pet)) return fail('outfit-shape')
      const { pet, slot, item, color } = edit
      const i = slots.indexOf(slot)
      if (i < 0 || seen.has(pet + slot)) return fail('slot')
      seen.add(pet + slot)
      const n = ids[i].indexOf(item)
      if (n < 0 || !palette(color)) return fail('item-or-dye')
      for (const id of [item, 'dye:' + color]) {
        if (id !== null && (!a.grants.has(id) || (b.type === 'init' && !starter.has(id))))
          return fail('not-owned', 403)
      }
      changed ||= outfits[pet].wear[i] !== n || outfits[pet].colors[i] !== color
      outfits[pet].wear[i] = n
      outfits[pet].colors[i] = color
    }
    if (changed) {
      if (!save.bind(b.pet, JSON.stringify(outfits), Date.now(), me, a.revision).run().meta.changes) {
        cache.delete(me)
        return response({ ...snapshot(load(me)), reason: 'revision', error: 'Hãy mở lại tủ đồ.' }, 409)
      }
      a.revision++
      a.pet = b.pet
      a.outfits = outfits
      onChange?.(me, { revision: a.revision, pet: a.pet, changes: b.changes })
    }
    return response({ me, revision: a.revision, pet: a.pet })
  }
  function garage(me, b, canBuy) {
    const a = load(me)
    const fail = (reason, error, status = 400) => {
      report(a, reason)
      return response({ ...fleet(a), reason, error }, status)
    }
    if (b.owner !== undefined && b.owner !== me) return fail('owner', 'Tài khoản đã thay đổi.', 403)
    if (!only(b, ['type', 'tab', 'kind', 'owner', 'key', 'pet']))
      return fail('sale-fields', 'Yêu cầu kho xe không hợp lệ.')
    if (b.type === 'fleet') return response(fleet(a))
    if (b.type !== 'buyCar' || !Number.isInteger(b.kind) || !Object.hasOwn(carPrices, b.kind))
      return fail('vehicle-id', 'Xe không bán.')
    const next = purchase(a.sales, b.kind)
    if (!next) return fail('funds', 'Không đủ xu.')
    if (next === a.sales) return fail('duplicate', 'Bạn đã có xe này.', 409)
    if (!canBuy?.(me, b)) return fail('stand', 'Hãy đến gần xe trong gara.', 403)
    const id = 'garage:' + me,
      doc = JSON.stringify(next),
      now = Date.now()
    const write = a.saleRevision ? append.bind(now, doc, id, a.saleRevision) : first.bind(id, now, doc)
    if (!write.run().meta.changes) {
      cache.delete(me)
      return response({ ...fleet(load(me)), reason: 'revision', error: 'Kho xe vừa thay đổi.' }, 409)
    }
    a.sales = next
    a.saleRevision++
    a.fleet = fleetState(next)
    return response(fleet(a))
  }
  return {
    wardrobe,
    garage,
    owns: (me, kind) => load(me).fleet.owned.includes(kind),
    snapshot: (me) => snapshot(load(me)),
    fleet: (me) => fleet(load(me)),
    appearance(me) {
      const a = load(me)
      return { pet: a.pet, ...a.outfits[a.pet] }
    },
    revision: (me) => load(me).revision,
    report: (me, reason) => report(load(me), reason),
  }
}
