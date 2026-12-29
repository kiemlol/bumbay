import { blank, change, letters } from './network.js'
import { encode } from './media.js'

function random(n) {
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
    busy = false,
    pulsing = false,
    nextPulse = 0,
    nextSocial = 0,
    last = '',
    failures = 0
  const urls = new Map()
  let running, area
  function freeMedia() {
    for (const job of urls.values()) job.then((url) => URL.revokeObjectURL(url)).catch(() => {})
    urls.clear()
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
    const id = random(16)
    if (b.type === 'send') data.mail.push(...letters(data.hub, me, b, Date.now(), id, b.media))
    else if (b.type === 'read') {
      for (const m of data.mail) if (m.by === b.to && m.to === me) m.read = true
    } else if (b.type !== 'sync') change(data.hub, me, b, Date.now(), id, b.media)
    try {
      localStorage.setItem('bumbook.local', JSON.stringify(data))
    } catch {}
    return data
  }
  async function request(b) {
    if (offline) return local(b)
    const control = new AbortController(),
      timer = setTimeout(() => control.abort(), b.file ? 90000 : 11000)
    try {
      const r = await fetch('/api/phone', {
        method: 'POST',
        body: JSON.stringify({ key: session, pet: pet(), ...b }),
        headers: { 'Content-Type': 'application/json' },
        signal: control.signal,
      })
      const d = await r.json().catch(() => null)
      if (!r.ok || !d) throw Error(d?.error || 'Không kết nối được với Vịnh Bông.')
      return d
    } finally {
      clearTimeout(timer)
    }
  }
  function sync(b = { type: 'sync' }, file) {
    if (busy && b.type === 'sync') return running
    running = send(b, file)
    return running
  }
  async function send(b, file) {
    const n = ++sync.seq
    busy = true
    try {
      if (file) {
        if (offline) b.media = { id: file.id, kind: file.kind }
        else b.file = await encode(file)
      }
      const next = await request(b)
      if (n === sync.seq) {
        data = next
        nextSocial = Date.now() + (state.mode ? 2600 : 13000)
        notify(data)
      }
      return next
    } finally {
      if (n === sync.seq) busy = false
    }
  }
  sync.seq = 0
  async function media(id) {
    if (!urls.has(id)) {
      const job = (async () => {
        const blob = offline
          ? (await save.list()).find((m) => m.id === id)?.blob
          : await fetch((await request({ type: 'media', id })).url).then((r) => r.blob())
        if (!blob) throw Error('Tệp đã xóa')
        return URL.createObjectURL(blob)
      })()
      urls.set(id, job)
      job.catch(() => {
        if (urls.get(id) === job) urls.delete(id)
      })
    }
    return urls.get(id)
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
  return {
    sync,
    media,
    freeMedia,
    update,
    get data() {
      return data
    },
    offline,
  }
}
