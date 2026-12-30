import { motionBuffer, peerFrames } from '../remote.js'
// VM builds use same-origin WebSockets. Keep session setup and heartbeats
// independent from the duration of any one WebGL frame.
export function realtime(state, tab) {
  const buffer = motionBuffer()
  let socket,
    keepAlive,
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
    state.peers = []
    state.online = []
    state.population = null
    buffer.clear()
  }
  function transmit(now, force) {
    if (socket?.readyState !== 1 || socket.bufferedAmount > 16384) return
    const data = JSON.stringify({ wire: 2, tab, pose: sample() })
    next = now + 65
    if (force || last !== data) {
      socket.send(data)
      last = data
    }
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
      keepAlive = setInterval(() => {
        if (socket !== s) return
        const now = Date.now()
        // After a long WebGL frame, drain the queued messages before
        // deciding that a quiet socket is disconnected.
        if (now - lastReceived > 25000 && !suspect) suspect = now
        if (document.hidden || (suspect && now - suspect >= 2400)) {
          stop()
          return
        }
        transmit(now, true)
      }, 2500)
    }
    s.onmessage = (event) => {
      if (socket !== s) return
      suspect = 0
      const data = JSON.parse(event.data)
      failures = 0
      lastReceived = Date.now()
      if (data.radio) state.radio = { ...data.radio, now: data.now, received: performance.now() }
      const players = unpack(data)
      if (!data.zone || data.zone === zone)
        buffer.push(
          players.filter((p) => p.zone === zone),
          data.now ?? lastReceived
        )
      if (data.online) state.online = data.online
      state.population = data.count ?? state.online.length + 1
    }
    s.onclose = () => {
      if (socket !== s) return
      stop()
      nextTry = Date.now() + Math.min(30000, 1000 * 2 ** Math.min(5, failures++)) + Math.random() * 500
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  window.addEventListener('pagehide', stop)
  return {
    stop,
    get connected() {
      return socket?.readyState === 1
    },
    send(now, area, makePose) {
      const changed = zone !== area
      if (changed) buffer.clear()
      zone = area
      sample = makePose
      if (!socket && now >= nextTry) {
        try {
          connect(now)
        } catch {
          nextTry = now + 30000
        }
      }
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
