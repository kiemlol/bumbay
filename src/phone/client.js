import { peerFrames } from '../remote.js'
import { realtime } from './live.js'
import { feedCache } from './feed-cache.js'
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
  state.tab = tab
  const offline = import.meta.env?.MODE === 'offline' || !/^https?:$/.test(location.protocol)
  let data,
    view,
    busy = false,
    pulsing = false,
    nextPulse = 0,
    nextSocial = 0,
    last = '',
    failures = 0
  let running, area, inventory, garageRead
  state.receiveFleet = (row) => {
    if (row && row.me === data?.me) inventory = row
  }
  const fallback = peerFrames()
  let frame = 0
  const disk = feedCache()
  const live = import.meta.env?.MODE === 'vm' && !offline ? realtime(state, tab, request) : null
  let published = new Set(),
    canStream = false,
    warmed = ''
  function prime() {
    if (globalThis.document?.hidden) return
    // Revisit the top of the feed even if a long scroll has evicted it.
    warmed = ''
    warmFeed()
    sync()
      .then(() => {
        if (!cachedFleet()) fleet().catch(() => {})
      })
      .catch(() => {})
  }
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
    window.addEventListener('online', () => {
      resume()
      prime()
    })
    globalThis.document?.addEventListener('visibilitychange', prime)
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) prime()
    })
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
    warmed = ''
    pending.clear()
    for (const task of prefetch.values()) task.abort()
    prefetch.clear()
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
  async function request(b, file, cancel) {
    if (offline) return local(b)
    const control = cancel ?? new AbortController(),
      timer = setTimeout(() => control.abort(), file || (b.binary && !b.preview) ? 90000 : 11000)
    try {
      const payload =
        live && ['pulse', 'buyCar', 'fleet'].includes(b.type) ? b : { key: session, pet: pet(), ...b }
      const options = { method: 'POST', signal: control.signal }
      if (b.type === 'pulse' && (b.sleeping || b.leave)) options.keepalive = true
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
        if (b.type === 'buyCar' && d?.owned) state.receiveFleet(d)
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
        const changed = !!next.hub
        if (!next.hub) {
          if (!data || next.me !== data.me) throw Error('Hãy mở lại điện thoại')
          next.hub = data.hub
          if (next.likes) {
            const post = next.hub.posts.find((p) => p.id === b.target)
            if (post) post.likes = next.likes
            next.mail = data.mail
          }
        }
        if (data && data.me !== next.me) {
          freeMedia()
          published = new Set()
        }
        if (next.streaming !== undefined) canStream = next.streaming
        if (changed && !offline) {
          const ids = new Set(next.hub.posts.flatMap((p) => (p.media ? [p.media.id] : [])))
          for (const id of published)
            if (!ids.has(id)) {
              for (const key of [id, 'thumb:' + id]) {
                used -= files.get(key)?.size || 0
                files.delete(key)
              }
            }
          published = ids
          disk.prune(next.me, ids)
        }
        if (file && next.saved) {
          cache(next.saved, file.blob)
          cache('thumb:' + next.saved, file.thumb)
          if (published.has(next.saved)) disk.put(next.me, next.saved, false, file.blob)
        }
        data = next
        nextSocial = Date.now() + (state.mode ? 2600 : 13000)
        onSaved?.()
        queue.accept(data)
        refresh()
        if (changed) warmFeed()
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
  function media(id, preview = false, cancel) {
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
    const epoch = generation,
      owner = data?.me,
      post = published.has(id)
    async function read() {
      let value
      if (offline) {
        const item = await save.get(id)
        value = preview ? item?.thumb : item?.blob
      } else {
        if (post) value = await disk.get(owner, id, preview)
        if (!value) {
          value = await request({ type: 'media', id, preview, binary: true }, undefined, cancel)
          if (post && generation === epoch && published.has(id)) disk.put(owner, id, preview, value)
        }
      }
      if (!value || generation !== epoch || (post && !published.has(id))) throw Error('Tệp đã xóa')
      return cache(key, value)
    }
    const job = read().finally(() => {
      if (inflight.get(key) === job) inflight.delete(key)
    })
    inflight.set(key, job)
    return job
  }
  // Only warm the leading posts and the next visible attachment, never
  // download an entire feed of videos. Normal reads share the same promises.
  const pending = new Map(),
    prefetch = new Map()
  let active = 0
  function pump() {
    if (globalThis.document?.hidden) return
    while (active < 2 && pending.size) {
      const [key, task] = pending.entries().next().value
      pending.delete(key)
      if (!published.has(task.id) || files.has(key)) continue
      active++
      const control = new AbortController()
      prefetch.set(key, control)
      media(task.id, task.poster, control)
        .catch(() => {})
        .finally(() => {
          if (prefetch.get(key) === control) prefetch.delete(key)
          active--
          pump()
        })
    }
  }
  function warmMedia(m, poster = false) {
    if (!published.has(m.id) || !globalThis.document || document.hidden) return
    const network = navigator.connection
    if (network?.saveData || /2g/.test(network?.effectiveType)) return
    if (
      !poster &&
      (m.bytes > 4 * 1024 * 1024 || (m.kind === 'video' && (!m.preview || (!m.bytes && m.seconds > 12))))
    )
      return
    const key = poster ? 'thumb:' + m.id : m.id
    if (!files.has(key) && !inflight.has(key)) {
      if (pending.size >= 6) pending.delete(pending.keys().next().value)
      pending.set(key, { id: m.id, poster })
      pump()
    }
  }
  function warmFeed() {
    if (offline || !data || !globalThis.document || document.hidden) return
    const posts = data.hub.posts
    const first = new Map()
    for (const post of posts.slice(0, 8)) {
      const m = post.media || (post.original && posts.find((p) => p.id === post.original)?.media)
      if (m) first.set(m.id, m)
      if (first.size === 4) break
    }
    const signature = [...first.keys()].join('/')
    if (warmed === signature) return pump()
    warmed = signature
    pending.clear()
    for (const m of first.values()) if (m.preview) warmMedia(m, true)
    let photos = 2,
      videos = 1
    for (const m of first.values()) if (m.kind === 'video' ? videos-- > 0 : photos-- > 0) warmMedia(m)
  }
  function source(m) {
    // Hosted video can start with just a byte range. No authentication
    // material is ever put in a URL. Private messages still use POST.
    if (m.kind === 'video' && canStream && published.has(m.id) && !files.has(m.id) && !queue.file(m.id)) {
      const stream = '/api/phone?video=' + encodeURIComponent(m.id)
      const warming = prefetch.get(m.id)
      const job = inflight.get(m.id)
      if (!job) return stream
      if (warming) {
        // Give an almost-complete local read a chance, then cancel the
        // speculative transfer before handing off to native byte ranges.
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            resolve(stream)
            warming.abort()
          }, 250)
          job.then(resolve, reject).finally(() => clearTimeout(timer))
        })
      }
    }
    return media(m.id)
  }
  function update(room, p, style, sleepOnly = false) {
    const zone = sleepOnly ? 'away' : room
    if (offline || document.hidden) return
    if (area !== zone) {
      area = zone
      state.peers = []
    }
    const now = Date.now()
    const casino = zone === 'casino1' || zone === 'casino2'
    const visualPose = (asleep = false) =>
      zone === 'away' && !(sleepOnly && asleep)
        ? { zone }
        : casino
          ? {
              x: p.x,
              y: p.y,
              z: p.z,
              a: state.mode ? state.heading : p.a,
              zone: room,
              ...(!live && { pet: pet(), wear: style.wear, colors: style.colors }),
              tilt: state.mode ? state.tilt : p.tilt,
              look: p.look,
              swing: p.swing ?? p.punch * (p.hand || 1),
              dance: Array.isArray(p.dance)
                ? p.dance
                : p.dance && !p.dance.stopping
                  ? [p.dance.age, p.dance.weight]
                  : null,
              mode: state.mode,
              finish: state.finish,
              tap: state.tap,
              record: state.record,
            }
          : {
              ...(live && {
                punch: p.punch,
                hand: p.hand,
                sprinting: p.sprinting,
                on: p.on,
                ground: p.on === false ? (p.swim ? p.y : p.ground) : undefined,
                vy: p.vy,
                dance: p.dance && !p.dance.stopping ? [p.dance.age, p.dance.weight] : null,
              }),
              x: p.x,
              y: p.y,
              z: p.z,
              a: state.mode ? state.heading : p.a,
              zone: room,
              ...(!live && { pet: pet(), wear: style.wear, colors: style.colors }),
              mode: state.mode,
              finish: state.finish,
              tilt: state.tilt,
              tap: state.tap,
              record: state.record,
            }
    const makePose = (asleep = false) => {
      const raw = visualPose(asleep || !!(sleepOnly && live))
      if (live && raw.zone === 'away') raw.menu = state.menu?.()
      return live && state.motion && raw.zone !== 'away' ? state.motion(raw, sleepOnly && !asleep) : raw
    }
    if (
      !live?.send(now, zone, makePose) &&
      !pulsing &&
      zone &&
      (now > nextPulse || last !== zone + state.mode)
    ) {
      pulsing = true
      last = zone + state.mode
      const revision = live?.revision
      const pulse = { type: 'pulse', tab, revision, pose: casino && !live ? { zone: 'away' } : makePose() }
      if (live) pulse.frame = frame
      request(live ? live.stamp(pulse) : pulse)
        .then((r) => {
          if (live?.connected || revision !== live?.revision || document.hidden) return
          if (zone !== area) return
          if (r.personal) live?.accept(r.personal)
          if (r.correction) state.correct?.(r.correction)
          state.peers = fallback(r)
          frame = r.frame ?? 0
          if (r.radio) state.radio = r.radio
          state.population = r.count ?? r.online.length + 1
          state.online = r.online
          failures = 0
        })
        .catch(() => {
          if (live?.connected || revision !== live?.revision || document.hidden) return
          failures++
          state.population = null
          state.peers = []
          state.online = []
        })
        .finally(() => {
          pulsing = false
          nextPulse =
            Date.now() +
            (failures ? 14000 : live ? 125 : state.peers.length ? (state.mode ? 320 : 540) : 2600)
        })
    }
    if (data && !busy && now > nextSocial) {
      nextSocial = now + 10000
      sync().catch(() => {
        nextSocial = Date.now() + 11000
      })
    }
  }
  function cachedFleet() {
    return inventory?.me === data?.me ? inventory : undefined
  }
  async function fleet(kind, owner) {
    if (kind === undefined) {
      garageRead ??= account()
        .then((row) => (inventory = row))
        .finally(() => {
          garageRead = undefined
        })
      return garageRead
    }
    return (inventory = await account(kind, owner))
  }
  async function account(kind, owner) {
    if (!offline) return request({ type: kind === undefined ? 'fleet' : 'buyCar', kind, owner, tab })
    const key = 'bumpbay.garage.v1'
    const sales = JSON.parse(localStorage.getItem(key) || '[]')
    const next = kind === undefined ? sales : purchase(sales, kind)
    if (!next) throw Error('Không thể mua xe này.')
    if (next !== sales) localStorage.setItem(key, JSON.stringify(next))
    return { me: 'offline', ...fleetState(next) }
  }
  return {
    fleet,

    cachedFleet,
    sync,
    submit,
    retry: (id) => queue.resolve(id, true),
    discard: (id) => queue.resolve(id, false),
    prime,
    warmMedia,
    source,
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
