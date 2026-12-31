import { slots, catalog, swatches, edits } from './apparel.js'
import { pets } from './pets.js'

// This key was used on the VM before accounts had a wardrobe. Never import
// inventory, prices or offline saves. The server consumes revision zero once.
export function legacyOutfits(storage) {
  const sets = []
  try {
    const saved = JSON.parse(storage?.getItem('BumpBay.Costumes'))
    pets.forEach((_, pet) => {
      const old = saved?.[pet]
      if (
        slots.every(
          (_, i) =>
            Number.isInteger(old?.wear?.[i]) &&
            catalog[i].items[old.wear[i]] &&
            Number.isInteger(old?.colors?.[i]) &&
            swatches[old.colors[i]]
        )
      )
        sets[pet] = { wear: old.wear.slice(0, 4), colors: old.colors.slice(0, 4) }
    })
  } catch {}
  return sets
}
async function request(data) {
  const res = await fetch('/api/wardrobe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(7000),
  })
  const reply = await res.json()
  if (!res.ok && !reply.outfits) throw Error('Không đọc được tủ đồ.')
  return reply
}

export function onlineWardrobe(state, show, send = request) {
  let current, refreshing, pending
  function display(next) {
    if (current && (next.me !== current.me || next.revision < current.revision)) return
    current = next
    state.wardrobeRevision = next.revision
    show(next.pet, next.outfits)
  }
  function refresh() {
    refreshing ??= send({ type: 'wardrobe' })
      .then(display)
      .finally(() => {
        refreshing = null
      })
    return refreshing
  }
  function receive(data) {
    if (data.outfits) return display(data)
    if (!current || data.revision <= current.revision) return
    if (data.revision !== current.revision + 1) return refresh().catch(() => {})
    const outfits = structuredClone(current.outfits)
    for (const { pet, slot, item, color } of data.changes) {
      const i = slots.indexOf(slot)
      outfits[pet].wear[i] = item === null ? 0 : Number(item.split(':')[1])
      outfits[pet].colors[i] = color
    }
    display({ ...current, pet: data.pet, revision: data.revision, outfits })
  }
  state.receiveWardrobe = receive
  async function save(pet, sets, revision = current.revision) {
    if (pending) throw Error('Đang lưu trang phục.')
    if (revision !== current.revision) throw Error('Tủ đồ vừa thay đổi. Hãy mở lại.')
    const changes = edits(current.outfits, sets)
    if (current.revision && !changes.length && pet === current.pet) return
    const command = { type: revision ? 'equip' : 'init', owner: current.me, revision, pet, changes }
    pending = true
    try {
      const reply = await send(command)
      if (reply.me !== current.me) throw Error('Tài khoản đã thay đổi. Hãy tải lại game.')
      receive({ ...reply, changes })
      if (reply.error && !(revision === 0 && reply.revision > 0)) throw Error(reply.error)
    } catch (e) {
      // If only the reply was lost, resolve from SQLite before allowing a retry.
      await refresh().catch(() => {})
      if (current.revision > revision && current.pet === pet && !edits(current.outfits, sets).length) return
      throw e
    } finally {
      pending = false
    }
  }
  return {
    save,
    async start(meta, storage, pet) {
      if (meta) display(JSON.parse(decodeURIComponent(meta)))
      else await refresh()
      if (!current.revision) await save(pet, legacyOutfits(storage))
    },
  }
}
