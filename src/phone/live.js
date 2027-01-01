import { receiveBlow } from '../playmates.js'
import { motionBuffer, peerFrames } from '../remote.js'

// VM builds use same-origin WebSockets. The page can lose requestAnimationFrame
// immediately on a tab switch, so presence changes never wait for a game frame.
export function realtime(state, tab, pulse) {
  const buffer = motionBuffer()
  const tables = {
    send(cmd) {
      if (sleeping || socket?.readyState !== 1 || socket.bufferedAmount > 16384) return false
      try {
        socket.send(JSON.stringify({ cafe: cmd }))
        return true
      } catch {
        return false
      }
    },
  }
  let socket,
    keepAlive,
    nap,
    resting,
    revision = 0,
    sleeping = document.hidden,
    nextTry = 0,
    failures = 0,
    connecting = 0,
    next = 0,
    lastReceived = 0,
    last = '',
    zone,
    sample
  function stop() {
    clearInterval(keepAlive)
    const old = socket
    socket = null
    old?.close()
    state.bodies = state.peers = []
    state.incoming = null
    state.online = []
    state.population = null
    buffer.clear()
  }
  function packet() {
    return { wire: 2, tab, revision, sleeping, pose: sleeping ? resting : sample(false) }
  }
  function transmit(now, force) {
    if (socket?.readyState !== 1 || socket.bufferedAmount > 16384) return false
    const data = JSON.stringify(packet())
    next = now + 65
    if (force || last !== data) {
      socket.send(data)
      last = data
    }
    return true
  }
  function connect(now) {
    connecting = now
    const url = new URL('/api/live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const s = new WebSocket(url)
    const unpack = peerFrames()
    socket = s
    let suspect = 0
    s.onopen = () => {
      if (socket !== s) return
      lastReceived = Date.now()
      transmit(lastReceived, true)
      tables.resume?.()
      keepAlive = setInterval(() => {
        if (socket !== s || sleeping) return
        const now = Date.now()
        // After a long WebGL frame, drain the queued messages before
        // deciding that a quiet socket is disconnected.
        if (now - lastReceived <= 25000) suspect = 0
        else if (!suspect) suspect = now
        else if (now - suspect >= 2400) {
          stop()
          return
        }
        transmit(now, true)
      }, 2500)
    }
    s.onmessage = (event) => {
      if (socket !== s || sleeping) return
      suspect = 0
      const data = JSON.parse(event.data)
      failures = 0
      lastReceived = Date.now()
      if (data.cafe) {
        tables.receive?.(data.cafe)
        return
      }
      if (data.radio) state.radio = { ...data.radio, now: data.now, received: performance.now() }
      const players = unpack(data)
      if (!data.zone || data.zone === zone) {
        receiveBlow(state, data, zone)
        state.bodies = players.filter((p) => p.zone === zone)
        buffer.push(state.bodies, data.now ?? lastReceived)
      }
      if (data.online) state.online = data.online
      state.population = data.count ?? state.online.length + 1
    }
    s.onclose = () => {
      if (socket !== s) return
      stop()
      tables.lost?.()
      nextTry = sleeping
        ? 0
        : Date.now() + Math.min(30000, 1000 * 2 ** Math.min(5, failures++)) + Math.random() * 500
    }
  }

  function renew() {
    if (!sleeping || !resting) return
    const version = revision
    pulse({ type: 'pulse', ...packet() })
      .then((result) => {
        if (version === revision && result?.expired) clearInterval(nap)
      })
      .catch(() => {})
  }
  function hide() {
    if (sleeping) return
    sleeping = true
    revision++
    if (!sample) return
    resting = sample(true)
    // Send on both paths once. Safari can suspend the socket immediately.
    // A slow keepalive cannot undo a newer wake-up (server checks revision).
    transmit(Date.now(), true)
    renew()
    nap = setInterval(renew, 25000)
  }
  function wake() {
    if (!sleeping || document.hidden) return
    sleeping = false
    resting = undefined
    clearInterval(nap)
    revision++
    nextTry = failures = 0
    buffer.clear()
    state.bodies = state.peers = []
    state.incoming = null
    const now = Date.now()
    // A long suspension can leave a socket OPEN locally but dead upstream.
    if (socket && now - lastReceived > 25000) stop()
    if (sample && !transmit(now, true) && !socket) open(now)
  }
  function open(now) {
    try {
      connect(now)
    } catch {
      nextTry = now + 30000
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : wake()))
  document.addEventListener('freeze', hide)
  document.addEventListener('resume', wake)
  window.addEventListener('pageshow', wake)
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) hide()
    else {
      clearInterval(nap)
      if (sample) pulse({ type: 'pulse', tab, revision: ++revision, leave: true }).catch(() => {})
    }
    stop()
  })
  return {
    stop,
    tables,
    get revision() {
      return revision
    },
    get connected() {
      return socket?.readyState === 1
    },
    send(now, area, makePose) {
      if (sleeping) return true
      const changed = zone !== area
      if (changed) buffer.clear()
      zone = area
      sample = makePose
      if (!socket && now >= nextTry) open(now)
      if (!socket) return false
      if (socket.readyState === 0) {
        if (now - connecting > 30000) stop()
        return now - connecting < 600
      }
      if (!this.connected) return false
      if (changed || now >= next) transmit(now, changed)
      state.peers = buffer.sample()
      return true
    },
  }
}
