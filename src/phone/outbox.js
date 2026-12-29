import { change, letters, postKey } from './network.js'

// A separate store keeps a queued attachment alive if its gallery entry is
// deleted. Never put large blobs in localStorage or in a polling snapshot.
function journal() {
  let opened
  async function access(write, fn) {
    opened ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('bumphone-outbox', 1)
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore('uploads', { keyPath: ['owner', 'id'] })
        store.createIndex('owner', 'owner')
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const db = await opened
    return new Promise((resolve, reject) => {
      const tx = db.transaction('uploads', write ? 'readwrite' : 'readonly')
      const op = fn(tx.objectStore('uploads'))
      tx.oncomplete = () => resolve(op.result)
      tx.onabort = () => reject(tx.error)
    })
  }
  return {
    any: () => access(false, (s) => s.count()),
    list: (owner) => access(false, (s) => s.index('owner').getAll(owner)),
    put: (item) => access(true, (s) => s.put(item)),
    remove: (item) => access(true, (s) => s.delete([item.owner, item.id])),
  }
}

// The UI reads an overlay on the last server snapshot. Uploads use the same
// ordered mutation queue as likes and edits, so a dependent action cannot
// overtake the creation of the post it targets.
export function outbox({ upload, refresh, online, storage = online ? journal() : null }) {
  const items = new Map()
  let owner,
    confirmed,
    lastTime = 0
  function drop(item) {
    items.delete(item.id)
    storage?.remove(item).catch(() => {})
  }
  function received(item) {
    if (item.action.type === 'send')
      return confirmed.mail.some((m) => m.by === owner && m.tag === item.action.tag)
    return confirmed.hub.posts.some((p) => p.by === owner && p.id === item.id)
  }
  function send(item) {
    item.row.failed = false
    // Storage and HTTP happen off the input path. The in-memory queue still
    // works if IndexedDB is disabled or the device runs out of disk space.
    storage?.put(item).catch(() => {})
    upload(item.action, item.file, () => {
      if (items.get(item.id) === item) drop(item)
    }).catch((error) => {
      if (items.get(item.id) !== item) return
      item.row.failed = true
      item.retryable = !error.status || error.status >= 500 || error.status === 429
      storage?.put(item).catch(() => {})
      refresh()
    })
  }
  async function restore(account) {
    const saved = await storage.list(account).catch(() => [])
    if (owner !== account || !saved.length) return
    for (const item of saved.sort((a, b) => a.row.at - b.row.at)) {
      if (items.has(item.id)) continue
      if (received(item)) {
        drop(item)
        continue
      }
      items.set(item.id, item)
      lastTime = Math.max(lastTime, item.row.at)
      if (!item.row.failed || item.retryable) send(item)
    }
    refresh()
  }
  function accept(data) {
    confirmed = data
    if (owner !== data.me) {
      owner = data.me
      items.clear()
      if (storage) restore(owner)
    }
    // A lost response may be followed by a successful sync in another tab.
    for (const item of items.values()) if (received(item)) drop(item)
  }
  function project() {
    if (!items.size) return confirmed
    const posts = [],
      mail = []
    for (const { action, row } of [...items.values()].sort((a, b) => a.row.at - b.row.at)) {
      if (action.type === 'send') mail.push(row)
      else posts.push(row)
    }
    const { hub } = confirmed
    return {
      ...confirmed,
      hub: posts.length ? { ...hub, posts: posts.reverse().concat(hub.posts) } : hub,
      mail: mail.length ? confirmed.mail.concat(mail) : confirmed.mail,
    }
  }
  function submit(input, file, tag) {
    if (
      file &&
      (!file.blob?.size ||
        file.blob.size > 17 * 1024 * 1024 ||
        !['image/jpeg', 'video/mp4', 'video/webm'].includes(file.blob.type))
    )
      throw Error('Hãy chọn ảnh hoặc video trong thư viện, tối đa 17 MB.')
    const { hub } = project()
    const action = { ...input, tag, owner }
    const at = Math.max(Date.now(), lastTime + 1)
    const id = input.type === 'send' ? tag : postKey(owner, tag)
    const media = file && { id, kind: file.kind, w: file.w, h: file.h, seconds: file.seconds, preview: true }
    // Validate using exactly the same rules as the server. Keep previews
    // separate from row data so signatures never stringify an entire file.
    let row
    if (input.type === 'send') {
      row = letters(hub, owner, input, at, id, media)[0]
      row.read = false
    } else {
      if (!['post', 'share'].includes(input.type)) throw Error('Thao tác không hợp lệ')
      const posts = hub.posts.slice()
      change({ ...hub, posts }, owner, input, at, id, media)
      row = posts[0]
    }
    const item = { id, owner, action, file, row }
    lastTime = at
    items.set(id, item)
    send(item)
    return row
  }
  function resolve(id, retry) {
    const item = items.get(id)
    if (!item?.row.failed) return
    if (retry) send(item)
    else drop(item)
    refresh()
  }
  function reconnect() {
    for (const item of items.values()) if (item.row.failed && item.retryable) send(item)
    refresh()
  }
  return {
    accept,
    project,
    submit,
    resolve,
    reconnect,
    file: (id) => items.get(id)?.file,
    hasSaved: () => storage?.any().catch(() => 0),
  }
}
