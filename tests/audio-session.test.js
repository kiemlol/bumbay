import { test } from 'node:test'
import assert from 'node:assert/strict'
import { townRadio } from '../src/radio.js'
import { broadcast, stationClock } from '../src/broadcast.js'

const turn = () => new Promise((resolve) => setImmediate(resolve))
class Player extends EventTarget {
  duration = 90
  readyState = 4
  paused = true
  muted = false
  head = 0
  jumps = []
  calls = 0
  allowed = true
  volume = 1
  get currentTime() {
    return this.head
  }
  set currentTime(t) {
    this.jumps.push(Number(t.toFixed(4)))
    this.head = t
    if (this.asyncSeek) this.seeking = true
  }
  set playbackRate(value) {
    assert.fail('The station must not reconfigure the decoder rate: ' + value)
  }
  async play() {
    this.calls++
    if (!this.allowed) throw new DOMException('Tap required', 'NotAllowedError')
    this.paused = false
    queueMicrotask(() => this.dispatchEvent(new Event('playing')))
  }
  pause() {
    this.paused = true
  }
}

function page(t, audio) {
  let ms = 1000
  const started = 1730000000000
  const row = () => ({ track: 'christmas', started, now: started + 10000 + ms })
  t.mock.method(performance, 'now', () => ms)
  t.mock.method(Date, 'now', () => started + ms)
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    getElementById: () => null,
    querySelector: () => ({ content: encodeURIComponent(JSON.stringify(row())) }),
  })
  Object.assign(globalThis, {
    document: doc,
    window: new EventTarget(),
    location: { protocol: 'https:' },
    Audio: class {
      constructor() {
        return audio
      }
    },
  })
  t.after(() => {
    for (const key of ['document', 'window', 'location', 'Audio']) delete globalThis[key]
  })
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json(row()))
  const radio = townRadio()
  return {
    radio,
    request,
    advance(n) {
      ms += n
      if (!audio.paused) audio.head = (audio.head + n / 1000) % 90
    },
    hide(hidden) {
      doc.hidden = hidden
      doc.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event(hidden ? 'pagehide' : 'pageshow'))
    },
  }
}

test('A denied launch waits for a single tap on the speaker, even before the API replies', async (t) => {
  const audio = new Player()
  audio.allowed = false
  const { radio, request, advance } = page(t, audio)
  request.mock.mockImplementation(() => new Promise(() => {}))
  const ready = radio.prime(true)
  await turn()
  audio.dispatchEvent(new Event('loadedmetadata'))
  await ready
  assert.equal(radio.blocked, true)
  assert.equal(audio.calls, 1)
  assert.deepEqual(audio.jumps, [])
  advance(3700)
  audio.allowed = true
  const touch = new Event('pointerdown')
  Object.defineProperty(touch, 'target', { value: { closest: (selector) => selector === '#audio' } })
  document.dispatchEvent(touch)
  assert.equal(audio.calls, 1)
  radio.tick(true, true, 0)
  radio.wake()
  assert.equal(audio.paused, false)
  await turn()
  assert.equal(radio.blocked, false)
  assert.deepEqual(audio.jumps, [14.7])
  assert.equal(audio.calls, 2)
})

test('An ordinary first touch unlocks the station without a dedicated welcome control', async (t) => {
  const audio = new Player()
  audio.allowed = false
  const { radio, advance } = page(t, audio)
  const ready = radio.prime(true)
  await turn()
  audio.dispatchEvent(new Event('loadedmetadata'))
  await ready
  advance(2000)
  audio.allowed = true
  document.dispatchEvent(new Event('touchend'))
  assert.equal(audio.paused, false)
  document.dispatchEvent(new Event('click'))
  await turn()
  assert.equal(radio.blocked, false)
  assert.equal(audio.calls, 2)
  assert.deepEqual(audio.jumps, [13])
})

test('No decoder restart during a short mute, room change, dance or multiple foreground events', async (t) => {
  const audio = new Player()
  const { radio, advance, hide, request } = page(t, audio)
  const ready = radio.prime(true)
  audio.dispatchEvent(new Event('loadedmetadata'))
  await ready
  assert.deepEqual(audio.jumps, [11])
  radio.tick(true, false, 0)
  assert.ok(audio.muted)
  advance(1150)
  radio.tick(true, true, 0)
  radio.wake()
  assert.equal(audio.muted, false)
  radio.tick(false, true, 0)
  assert.ok(audio.muted)
  radio.tick(true, true, 1)
  assert.ok(audio.volume < 0.3)
  radio.tick(true, true, 0)
  assert.equal(audio.volume, 1)
  assert.equal(audio.calls, 1)
  assert.deepEqual(audio.jumps, [11])
  hide(true)
  assert.ok(audio.muted && !audio.paused)
  advance(1500)
  hide(false)
  assert.equal(audio.calls, 1)
  assert.deepEqual(audio.jumps, [11])
  hide(true)
  audio.pause() // Mobile OS suspends the decoder while timers are frozen.
  advance(12000)
  request.mock.mockImplementationOnce(() => new Promise(() => {}))
  hide(false)
  assert.equal(audio.paused, false)
  await turn()
  assert.equal(request.mock.callCount(), 3)
  assert.equal(audio.calls, 2)
  assert.equal(audio.muted, false)
  assert.deepEqual(audio.jumps, [11, 25.65])
  audio.dispatchEvent(new Event('waiting'))
  // A cold range load and a delayed first frame must not trigger the
  // second seek or time-stretcher switch during the first few seconds.
  for (let i = 0; i < 8; i++) {
    advance(1000)
    if (i < 3) audio.head--
    radio.tick(true, true, 0)
  }
  assert.equal(audio.jumps.length, 2)
  radio.tick(true, false, 0)
  advance(10000)
  radio.tick(true, false, 0)
  assert.ok(audio.paused)
})

test('A frozen or long-hidden phone waits for the new range before resuming exactly once', async (t) => {
  const audio = new Player()
  const { radio, hide, advance } = page(t, audio)
  const ready = radio.prime(true)
  audio.dispatchEvent(new Event('loadedmetadata'))
  await ready
  audio.asyncSeek = true
  hide(true)
  advance(3000)
  audio.head -= 3 // The OS froze the decoder without a pause event.
  hide(false)
  radio.wake()
  assert.ok(audio.paused && audio.seeking)
  assert.equal(audio.calls, 1)
  assert.deepEqual(audio.jumps, [11, 14])
  audio.seeking = false
  audio.dispatchEvent(new Event('seeked'))
  audio.dispatchEvent(new Event('seeked'))
  await turn()
  assert.equal(audio.calls, 2)
  assert.equal(audio.paused, false)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  hide(true)
  advance(8000)
  t.mock.timers.tick(8000)
  assert.ok(audio.paused && audio.muted)
  advance(5500)
  hide(false)
  assert.ok(audio.seeking)
  assert.equal(audio.calls, 2)
  // A browser that never dispatches seeked must not strand the listener.
  advance(300)
  t.mock.timers.tick(300)
  assert.equal(audio.calls, 3)
  advance(1700)
  radio.tick(true, true, 0)
  assert.equal(audio.calls, 3)
  assert.deepEqual(audio.jumps, [11, 14, 27.5])
})

test('A stored mute survives loading and phone sleep until the player explicitly enables sound', async (t) => {
  const audio = new Player()
  const { radio, hide, advance } = page(t, audio)
  await radio.prime(false)
  await turn()
  document.dispatchEvent(new Event('touchend'))
  hide(true)
  advance(18000)
  hide(false)
  radio.tick(true, false, 0)
  assert.ok(audio.muted && audio.paused)
  assert.equal(audio.calls, 0)
  radio.tick(true, true, 0)
  radio.wake()
  audio.dispatchEvent(new Event('loadedmetadata'))
  await turn()
  assert.equal(audio.calls, 1)
  assert.equal(audio.muted, false)
  assert.deepEqual(audio.jumps, [29])
})

test('A long sleep can seek the current recording locally, without interrupting live playback', async (t) => {
  const audio = new Player()
  const { advance, request } = page(t, audio)
  const clock = stationClock()
  clock.sample(11000, null, performance.now())
  const player = broadcast(audio, clock)
  const tick = (enabled) => player.tick(enabled, performance.now())
  const created = t.mock.method(URL, 'createObjectURL', () => 'blob:christmas')
  const revoked = t.mock.method(URL, 'revokeObjectURL', () => {})
  request.mock.mockImplementation(
    async () => new Response('abc', { headers: { 'content-type': 'audio/mp4' } })
  )
  tick(true)
  player.wake()
  player.tune({ started: 0, track: 'christmas' }, '3-1')
  audio.dispatchEvent(new Event('loadedmetadata'))
  await turn()
  assert.equal(request.mock.callCount(), 0)
  advance(5000)
  tick(true)
  await turn()
  assert.equal(created.mock.callCount(), 1)
  assert.equal(audio.src, './radio/christmas.m4a?v=3-1')
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, audio.src)
  assert.equal(options.priority, 'low')
  assert.equal(audio.calls, 1)
  tick(false)
  assert.equal(audio.src, 'blob:christmas')
  audio.dispatchEvent(new Event('loadedmetadata'))
  advance(633000)
  tick(true)
  await turn()
  assert.deepEqual(audio.jumps, [11, 19])
  assert.equal(audio.calls, 2)
  assert.equal(request.mock.callCount(), 1)
  // An offline browser may reject even local URLs. Don't lose the copy
  // or keep restarting the decoder while it is offline.
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
  t.after(() => delete navigator.onLine)
  audio.load = () => {
    audio.error = null
  }
  audio.error = { code: 4 }
  audio.dispatchEvent(new Event('error'))
  advance(3000)
  tick(true)
  assert.equal(audio.calls, 2)
  delete navigator.onLine
  tick(true)
  await turn()
  assert.equal(audio.src, 'blob:christmas')
  assert.equal(audio.calls, 3)
  audio.error = { code: 4 }
  audio.dispatchEvent(new Event('error'))
  assert.equal(audio.src, './radio/christmas.m4a?v=3-1')
  assert.equal(audio.calls, 4)
  assert.equal(revoked.mock.callCount(), 1)
  audio.error = null
  player.tune({ started: 649000, track: 'chill' }, '3-2')
  assert.equal(audio.src, './radio/chill.m4a?v=3-2')
  assert.deepEqual(revoked.mock.calls[0].arguments, ['blob:christmas'])
})

test('Late or incomplete recording downloads never replace another song or the live source', async (t) => {
  const audio = new Player()
  const { advance, request } = page(t, audio)
  const clock = stationClock()
  clock.sample(11000, null, performance.now())
  const player = broadcast(audio, clock)
  const created = t.mock.method(URL, 'createObjectURL', () => 'blob:invalid')
  const pending = Promise.withResolvers()
  request.mock.mockImplementationOnce(() => pending.promise)
  const start = (track) => {
    player.tune({ started: 0, track }, '3-1')
    audio.dispatchEvent(new Event('loadedmetadata'))
    advance(5000)
    player.tick(true, performance.now())
  }
  player.tick(true, performance.now())
  player.wake()
  start('christmas')
  const recording = (str) => new Response(str, { headers: { 'content-type': 'audio/mp4' } })
  request.mock.mockImplementation(async () => recording('ab'))
  start('chill')
  assert.ok(request.mock.calls[0].arguments[1].signal.aborted)
  pending.resolve(recording('abc'))
  await turn()
  player.tick(false, performance.now())
  assert.equal(created.mock.callCount(), 0)
  assert.equal(audio.src, './radio/chill.m4a?v=3-1')
})

test('A cancelled play promise cannot block the next track or a later resume', async (t) => {
  const audio = new Player(),
    clock = stationClock()
  const denied = t.mock.fn()
  clock.sample(15000, null, performance.now())
  const radio = broadcast(audio, clock, denied)
  const first = Promise.withResolvers()
  t.mock.method(audio, 'play').mock.mockImplementationOnce(() => first.promise)
  radio.tick(true, performance.now())
  radio.wake()
  radio.tune({ started: 0, track: 'christmas' })
  radio.tune({ started: 13000, track: 'chill' })
  first.reject(new DOMException('Late', 'NotAllowedError'))
  await turn()
  assert.equal(denied.mock.callCount(), 0)
  assert.equal(audio.paused, false)
  assert.equal(audio.src, './radio/chill.m4a')
})

test('The dance is decoded before a gesture and plays even without a town stream', async (t) => {
  const { prepareDance, danceAudio, unlock, soundOn, audioVisibility } = await import('../src/effects.js')
  const starts = []
  const stops = []
  let context
  class Context {
    state = 'running'
    currentTime = 0
    constructor() {
      context = this
    }
    async resume() {
      this.state = 'running'
    }
    createBufferSource() {
      return {
        connect() {},
        start(_, time) {
          starts.push(time)
        },
        stop() {
          stops.push(true)
        },
      }
    }
    createGain() {
      return { connect() {}, gain: { setTargetAtTime() {} } }
    }
  }
  const audio = new Player()
  const { request } = page(t, audio)
  window.AudioContext = Context
  window.OfflineAudioContext = class {
    async decodeAudioData() {
      return { duration: 14.517 }
    }
  }
  prepareDance()
  await turn()
  assert.deepEqual(
    request.mock.calls.map((c) => c.arguments[0]),
    ['./radio/dance.m4a']
  )
  unlock()
  const move = { age: 0 }
  assert.equal(danceAudio(move), 1)
  assert.deepEqual(starts, [0])
  move.age = 1.2
  danceAudio(move)
  assert.equal(starts.length, 1)
  context.state = 'interrupted'
  document.hidden = true
  audioVisibility()
  assert.equal(stops.length, 1)
  document.hidden = false
  audioVisibility()
  danceAudio(move)
  assert.deepEqual(starts, [0, 1.2])
  soundOn(false)
  assert.equal(danceAudio(move), 0)
  assert.equal(stops.length, 2)
  assert.equal(audio.calls, 0)
  // An interrupted context can still play the local clip natively. One
  // move owns the player until the animation stops, regardless of frames.
  soundOn(true)
  context.state = 'interrupted'
  danceAudio(move)
  danceAudio(move)
  assert.equal(audio.calls, 1)
  assert.deepEqual(audio.jumps, [1.2])
  move.stopping = true
  danceAudio(move)
  assert.equal(audio.paused, true)
})
