// The server must confirm the current account and the set of live posts
// before these immutable attachments can be used. Never store chat or drafts.
const capacity = 40 * 1024 * 1024
const lifespan = 3 * 86400000
export function feedCache() {
  let ready
  function open() {
    return (ready ??= new Promise((resolve, reject) => {
      const r = indexedDB.open('bumbook-feed', 1)
      r.onupgradeneeded = () => {
        const store = r.result.createObjectStore('files', { keyPath: 'key' })
        store.createIndex('recent', ['time', 'size'])
      }
      r.onsuccess = () => {
        const db = r.result
        db.onversionchange = () => {
          db.close()
          ready = null
        }
        resolve(db)
      }
      r.onerror = () => reject(r.error)
      r.onblocked = () => reject(Error('Bộ nhớ tạm đang bận'))
    }))
  }
  // Evict by index, never deserialize an entire collection of recordings.
  function trim(store, owner, allowed) {
    let bytes = 0,
      count = 0
    const oldest = Date.now() - lifespan
    const query = store.index('recent').openKeyCursor(null, 'prev')
    query.onsuccess = () => {
      const cursor = query.result
      if (!cursor) return
      const [time, size] = cursor.key
      const [who, id] = cursor.primaryKey
      if (
        time < oldest ||
        (allowed && who === owner && !allowed.has(id)) ||
        count >= 96 ||
        bytes + size > capacity
      )
        store.delete(cursor.primaryKey)
      else {
        bytes += size
        count++
      }
      cursor.continue()
    }
  }
  async function store(mode, action) {
    try {
      const db = await open()
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('files', mode)
        tx.onabort = () => reject(tx.error)
        const op = action(tx.objectStore('files'))
        tx.oncomplete = () => resolve(op?.result)
      })
    } catch {
      // Safari private mode, blocked storage or quota pressure: RAM only.
    }
  }
  return {
    async get(owner, id, poster) {
      const row = await store('readonly', (s) => s.get([owner, id, +poster]))
      if (row && row.time > Date.now() - lifespan) return row.blob
    },
    put(owner, id, poster, blob) {
      if (!(blob instanceof Blob) || !blob.size || blob.size > capacity) return
      return store('readwrite', (s) => {
        s.put({ key: [owner, id, +poster], time: Date.now(), size: blob.size, blob })
        trim(s)
      })
    },
    prune(owner, allowed) {
      return store('readwrite', (s) => trim(s, owner, allowed))
    },
  }
}
