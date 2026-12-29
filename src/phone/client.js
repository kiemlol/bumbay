import { fleetState, purchase } from '../fleet.js'
import { blank, change, letters, postKey } from './network.js'
import { outbox } from './outbox.js'

export function random(n) {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => v.toString(16).padStart(2, '0')).join(
    ''
  )
}
function key() {
  try {
    let k = localStorage.getItem('bumpbay.phone.id')
    if (!k) {
      k = random(24)
      localStorage.setItem('bumpbay.phone.id', k)
    }
    return k
  } catch {
    return random(24)
  }
}
export function connection(state, pet, save, notify) {
  const tab = random(12),
    session = key()
  const offline = !/^https?:$/.test(location.protocol)
  let data,
    view,
    busy = false,
    pulsing = false,
    nextPulse = 0,
    nextSocial = 0,
    last = '',
    failures = 0
  let running, area
  const queue = outbox({ upload: sync, refresh, online: !offline })
  function refresh() {
    view = queue.project()
    if (view) notify(view)
  }
  function submit(input, file) {
    const row = queue.submit(input, file, random(16))
    view = queue.project()
    return row
  }
  if (!offline) {
    // Resume unfinished uploads even when the player returns to the game
    // without reopening the handset. Load only the authenticated owner's jobs.
    const resume = () => {
      if (data) queue.reconnect()
      else if (!busy) sync().catch(() => {})
    }
    queue.hasSaved().then((count) => {
      if (count && !data) resume()
    })
    window.addEventListener('online', resume)
  }
  // Store blobs, not live players or DOM URLs. A view owns its object URL,
  // so eviction and navigation cannot interrupt active playback.
  const files = new Map(),
    inflight = new Map()
  let used = 0,
    generation = 0
  function cache(key, value) {
    const size = value.size ?? value.length * 2
    used += size - (files.get(key)?.size || 0)
    files.delete(key)
    files.set(key, { value, size })
    while (used > 24 * 1024 * 1024 || files.size > 120) {
      const first = files.keys().next().value
      used -= files.get(first).size
      files.delete(first)
    }
    return value
  }
  function freeMedia() {
    generation++
    used = 0
    files.clear()
    inflight.clear()
  }
  function local(b) {
    const me = 'offline'
    if (!data) {
      let cached
      try {
        cached = JSON.parse(localStorage.getItem('bumbook.local'))
      } catch {}
      data = cached || { me, hub: blank(), mail: [] }
      change(data.hub, me, { type: 'register', pet: pet() })
    }
    const id = b.tag && ['post', 'share'].includes(b.type) ? postKey(me, b.tag) : random(16)
    if (b.type === 'send') data.mail.push(...letters(data.hub, me, b, Date.now(), id, b.media))
    else if (b.type === 'read') {
      for (const m of data.mail) if (m.by === b.to && m.to === me) m.read = true
    } else if (b.type !== 'sync') change(data.hub, me, b, Date.now(), id, b.media)
    if (b.type !== 'sync')
      try {
        localStorage.setItem('bumbook.local', JSON.stringify(data))
      } catch {}
    return data
  }
  async function request(b, file) {
    if (offline) return local(b)
    const control = new AbortController(),
      timer = setTimeout(() => control.abort(), file || (b.binary && !b.preview) ? 90000 : 11000)
    try {
      const payload = { key: session, pet: pet(), ...b }
      const options = { method: 'POST', signal: control.signal }
      if (file) {
        const { blob, thumb, w, h, seconds } = file
        const form = new FormData()
        form.append('message', JSON.stringify({ ...payload, thumb, w, h, seconds }))
        form.append('file', blob, 'capture.' + file.ext)
        options.body = form
      } else {
        options.body = JSON.stringify(payload)
        options.headers = { 'Content-Type': 'application/json' }
      }
      const r = await fetch('/api/phone', options)
      if (b.binary) {
        if (!r.ok || !/^(image|video)\//.test(r.headers.get('Content-Type')))
          throw Error('Không đọc được tệp')
        return await r.blob()
      }
      const d = await r.json().catch(() => null)
      if (!r.ok || !d) {
        const error = Error(d?.error || 'Không kết nối được với Vịnh Bông.')
        error.status = r.status
        throw error
      }
      return d
    } finally {
      clearTimeout(timer)
    }
  }
  // Mutations return snapshots. Commit them in order, even when a photo
  // takes longer to upload than the next message. UI never waits on the queue.
  function sync(b = { type: 'sync' }, file, onSaved) {
    if (busy && b.type === 'sync') return running
    busy = true
    const job = (running || Promise.resolve())
      .catch(() => {})
      .then(async () => {
        if (b.owner && b.owner !== data?.me) throw Error('Tài khoản đã thay đổi.')
        if (file && offline) {
          const { id, kind, w, h, seconds } = file
          b.media = { id, kind, w, h, seconds, preview: true }
        }
        const next = await request({ ...b, version: data?.version }, file)
        if (!next.hub) {
          if (!data || next.me !== data.me) throw Error('Hãy mở lại điện thoại')
          next.hub = data.hub
          if (next.likes) {
            const post = next.hub.posts.find((p) => p.id === b.target)
            if (post) post.likes = next.likes
            next.mail = data.mail
          }
        }
        if (file && next.saved) {
          cache(next.saved, file.blob)
          cache('thumb:' + next.saved, file.thumb)
        }
        data = next
        nextSocial = Date.now() + (state.mode ? 2600 : 13000)
        onSaved?.()
        queue.accept(data)
        refresh()
        return data
      })
      .finally(() => {
        if (running === job) {
          busy = false
          running = null
        }
      })
    running = job
    return job
  }
  function media(id, preview = false) {
    const local = queue.file(id)
    if (local) return Promise.resolve(preview ? local.thumb : local.blob)
    const key = preview ? 'thumb:' + id : id
    const found = files.get(key)
    if (found) {
      files.delete(key)
      files.set(key, found)
      return Promise.resolve(found.value)
    }
    if (inflight.has(key)) return inflight.get(key)
    const epoch = generation
    const job = (
      offline
        ? save.get(id).then((item) => (preview ? item?.thumb : item?.blob))
        : request({ type: 'media', id, preview, binary: true })
    )
      .then((value) => {
        if (!value) throw Error('Tệp đã xóa')
        return generation === epoch ? cache(key, value) : value
      })
      .finally(() => {
        if (inflight.get(key) === job) inflight.delete(key)
      })
    inflight.set(key, job)
    return job
  }
  function update(zone, p, style) {
    if (offline || document.hidden) return
    if (area !== zone) {
      area = zone
      state.peers = []
    }
    const now = Date.now()
    if (!pulsing && zone && (now > nextPulse || last !== zone + state.mode)) {
      pulsing = true
      last = zone + state.mode
      const pose = {
        x: p.x,
        y: p.y,
        z: p.z,
        a: state.mode ? state.heading : p.a,
        zone,
        pet: pet(),
        wear: style.wear,
        colors: style.colors,
        mode: state.mode,
        finish: state.finish,
        tilt: state.tilt,
        tap: state.tap,
        record: state.record,
      }
      request({ type: 'pulse', tab, pose })
        .then((r) => {
          state.peers = zone === area ? r.peers : []
          state.online = r.online
          failures = 0
        })
        .catch(() => {
          failures++
          state.peers = []
          state.online = []
        })
        .finally(() => {
          pulsing = false
          nextPulse = Date.now() + (failures ? 14000 : state.peers.length ? (state.mode ? 320 : 540) : 2600)
        })
    }
    if (data && !busy && now > nextSocial) {
      nextSocial = now + 10000
      sync().catch(() => {
        nextSocial = Date.now() + 11000
      })
    }
  }
  async function fleet(kind, owner) {
    if (!offline) return request({ type: kind === undefined ? 'fleet' : 'buyCar', kind, owner })
    const key = 'bumpbay.garage.v1'
    const sales = JSON.parse(localStorage.getItem(key) || '[]')
    const next = kind === undefined ? sales : purchase(sales, kind)
    if (!next) throw Error('Không thể mua xe này.')
    if (next !== sales) localStorage.setItem(key, JSON.stringify(next))
    return { me: 'offline', ...fleetState(next) }
  }
  return {
    fleet,
    sync,
    submit,
    retry: (id) => queue.resolve(id, true),
    discard: (id) => queue.resolve(id, false),
    thumbnail: (id) => queue.file(id)?.thumb ?? files.get('thumb:' + id)?.value,
    media,
    freeMedia,
    update,
    get data() {
      return view
    },
    offline,
  }
}
