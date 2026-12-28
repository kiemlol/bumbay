import { act, snapshot, tables, tick, visitor } from './room.js'

export function connect(pose, receive, status) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
  const queue = []
  const endpoint = '/api/cafe'
  let offline = ['file:', 'about:'].includes(location.protocol),
    closed = false,
    pending = false,
    timer,
    connected = false
  const local = tables()
  function practice(cmd) {
    const me = visitor(token.slice(0, 8), pose),
      now = Date.now()
    let error
    tick(local, [me], now)
    try {
      act(local, me, cmd, now)
    } catch (e) {
      error = e.message
    }
    return structuredClone(snapshot(local, [me], me.id, now, error))
  }
  function packet(cmd) {
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cmd, token, pose }),
    }
  }
  let lastMove = 0
  async function poll() {
    if (pending || closed) return
    clearTimeout(timer)
    pending = true
    const cmd = queue.shift() || { type: 'sync' }
    let delay = 500
    try {
      let state
      if (!offline) {
        const response = await fetch(endpoint, { ...packet(cmd), signal: AbortSignal.timeout(12000) })
        if (
          !connected &&
          ([404, 405].includes(response.status) ||
            response.headers.get('Content-Type')?.includes('text/html'))
        )
          offline = true
        else if (!response.ok) throw new Error()
        else state = await response.json()
      }
      if (closed) return
      if (offline) state = practice(cmd)
      if (!state.tables) {
        status(state.error)
        return
      }
      connected = true
      status(offline ? 'Chơi ngoại tuyến' : '')
      receive(state, cmd)
      delay = offline
        ? 230
        : performance.now() - lastMove < 1000
          ? 220
          : state.visitors.length > 1
            ? 360
            : 620
    } catch (e) {
      if (!closed) {
        status('Đang nối lại…')
        delay = 1400
        console.warn('Cà phê Mây', e)
      }
    } finally {
      pending = false
      if (!closed) timer = setTimeout(poll, queue.length ? 0 : delay)
    }
  }
  function quit() {
    if (!offline) fetch(endpoint, { ...packet({ type: 'quit' }), keepalive: true }).catch(() => {})
  }
  window.addEventListener('pagehide', quit)
  poll()
  return {
    send(cmd) {
      queue.push(cmd)
      poll()
    },
    moved() {
      if (performance.now() - lastMove > 700) poll()
      lastMove = performance.now()
    },
    close() {
      closed = true
      clearTimeout(timer)
      window.removeEventListener('pagehide', quit)
      quit()
    },
  }
}
