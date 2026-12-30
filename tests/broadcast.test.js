import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stationClock, broadcast, phaseError } from '../src/broadcast.js'
import { audibility, dancers, danceMixer } from '../src/dance-sound.js'

class Stream extends EventTarget {
  duration = 90
  readyState = 4
  paused = true
  playbackRate = 1
  head = 0
  jumps = []
  get currentTime() {
    return this.head
  }
  set currentTime(value) {
    this.head = value
    this.jumps.push(value)
  }
  async play() {
    this.paused = false
  }
  pause() {
    this.paused = true
  }
  emit(name) {
    this.dispatchEvent(new Event(name))
  }
}
const started = 1770000000000
function listen(now, elapsed) {
  const clock = stationClock()
  clock.sample(started + elapsed, now - 40, now + 40)
  const audio = new Stream()
  const radio = broadcast(audio, clock)
  radio.tune({ started, track: 'chill' })
  radio.tick(true, now)
  assert.ok(audio.paused)
  radio.wake()
  audio.emit('loadedmetadata')
  return { audio, radio, clock }
}

test('Shared broadcast uses the server epoch across late joins, sleep and a changed track', async (t) => {
  let now = 6000
  t.mock.method(performance, 'now', () => now)
  const a = listen(now, 326000)
  now = 280
  const b = listen(now, 332000)
  assert.equal(a.audio.currentTime + 6, b.audio.currentTime)
  assert.equal(b.audio.currentTime, 62)
  await new Promise((resolve) => setImmediate(resolve))
  b.radio.tick(false, now)
  b.clock.reset()
  b.radio.tick(true, now)
  assert.ok(b.audio.paused)
  b.clock.sample(started + 456000, null, now)
  b.radio.tick(true, now)
  assert.equal(b.audio.currentTime, 6)
  assert.equal(b.audio.paused, false)
  await new Promise((resolve) => setImmediate(resolve))
  b.radio.tune({ track: 'christmas', started: started + 455000 })
  assert.equal(b.audio.jumps.length, 2)
  b.audio.emit('loadedmetadata')
  assert.equal(b.audio.currentTime, 1)
  assert.equal(b.audio.src, './radio/christmas.m4a')
})
test('No seeks on heartbeats, noisy timings or playing events, including across a loop', (t) => {
  let now = 5000
  t.mock.method(performance, 'now', () => now)
  const { radio, audio, clock } = listen(now, 88000)
  assert.ok(Math.abs(phaseError(0.09, 89.97, 90) - 0.12) < 0.0001)
  for (let i = 0; i < 90; i++) {
    now += 1000
    audio.head = (89 + i + Math.sin(i) * 0.56) % 90
    clock.sample(started + 89000 + i * 1000, now - 3700, now)
    audio.emit('playing')
    audio.emit('loadedmetadata')
    radio.tick(true, now)
    assert.ok(Math.abs(audio.playbackRate - 1) < 0.023)
  }
  assert.deepEqual(audio.jumps, [88])
  // Only a genuine long buffer underrun can skip forward, once per recovery.
  audio.emit('waiting')
  now += 5000
  radio.tick(true, now)
  assert.deepEqual(audio.jumps, [88, 3])
  audio.emit('waiting')
  now += 5000
  radio.tick(true, now)
  assert.equal(audio.jumps.length, 2)
})
test('Positional dance follows the listener and the performer, not the zoom or another room', () => {
  const hero = { x: 0, y: 1, z: 0 }
  const peer = { id: 'cat', x: 1, y: 1, z: 0, zone: 'port', dance: [1.21, 1] }
  const hear = (x, yaw = 0) => dancers(null, hero, [{ ...peer, x }], 'port', yaw)[0]
  assert.equal(audibility(0), audibility(2.5))
  for (let d = 3; d <= 21; d++) assert.ok(audibility(d) < audibility(d - 1))
  assert.equal(hear(21), undefined)
  assert.ok(hear(6).pan > 0 && hear(-6).pan < 0 && hear(6, Math.PI).pan < 0)
  assert.equal(hear(6).gain, hear(6, Math.PI).gain)
  assert.deepEqual(dancers(null, hero, [peer], 'lake', 0), [])
  const crowd = Array.from({ length: 39 }, (_, i) => ({ ...peer, id: 'p' + i, x: 41 - i }))
  assert.deepEqual(
    dancers({ age: 1 }, hero, crowd, 'port', 0).map((v) => v.id),
    [null, 'p38', 'p37']
  )
})
test('A moving peer keeps a single decoder and fades away on leaving earshot', () => {
  const offsets = [],
    stops = []
  const param = { setTargetAtTime() {} }
  const context = {
    currentTime: 12,
    createGain: () => ({
      gain: { ...param },
      connect(n) {
        return n
      },
    }),
    createStereoPanner: () => ({ pan: param, connect() {} }),
    createBufferSource: () => ({
      connect() {},
      start(_, offset) {
        offsets.push(offset)
      },
      stop(t) {
        stops.push(t)
      },
    }),
  }
  const mix = danceMixer()
  const move = (x, age) =>
    mix.mix(
      context,
      { duration: 14 },
      dancers(null, { x: 0, z: 0 }, [{ id: 'pet', x, z: 2, zone: 'lake', dance: [age, 1] }], 'lake', 0)
    )
  assert.ok(move(7, 4) > 0)
  assert.ok(move(3, 4.2) > move(12, 4.7))
  assert.deepEqual(offsets, [4])
  assert.equal(move(22, 5), 0)
  assert.deepEqual(stops, [12.15])
  move(10, 6)
  assert.deepEqual(offsets, [4, 6])
})

test('Autoplay starts on the shared verse during loading. The first tap does not seek again', async (t) => {
  let now = 500
  t.mock.method(performance, 'now', () => now)
  const audio = new Stream()
  const play = t.mock.method(audio, 'play')
  const clock = stationClock()
  const radio = broadcast(audio, clock)
  radio.tick(true, now)
  radio.wake()
  assert.equal(audio.preload, 'auto')
  assert.equal(play.mock.callCount(), 0)
  clock.sample(started + 25000, null, now)
  radio.tune({ started, track: 'chill' })
  audio.emit('loadedmetadata')
  assert.equal(play.mock.callCount(), 1)
  assert.equal(audio.paused, false)
  await new Promise((resolve) => setImmediate(resolve))
  now += 3000
  audio.head += 3
  radio.wake()
  radio.wake()
  radio.tick(true, now)
  assert.equal(play.mock.callCount(), 1)
  assert.deepEqual(audio.jumps, [25])
  radio.tick(false, now)
  assert.equal(audio.paused, true)
  assert.equal(audio.preload, 'none')
})

test('Blocked autoplay waits for the gesture and joins the current verse without a retry delay', async (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const audio = new Stream()
  const play = t.mock.method(audio, 'play')
  play.mock.mockImplementationOnce(async () => {
    throw new DOMException('Gesture required', 'NotAllowedError')
  })
  const clock = stationClock()
  clock.sample(started + 102000, null, now)
  const radio = broadcast(audio, clock)
  radio.tick(true, now)
  radio.wake()
  radio.tune({ started, track: 'chill' })
  audio.emit('loadedmetadata')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(audio.preload, 'metadata')
  assert.deepEqual(audio.jumps, [])
  now += 1250
  radio.tick(true, now)
  assert.equal(play.mock.callCount(), 1)
  assert.ok(audio.paused)
  radio.wake()
  assert.deepEqual(audio.jumps, [13.25])
  assert.equal(audio.paused, false)
  assert.equal(play.mock.callCount(), 2)
})

test('A resolved startup wait cannot trigger a corrective seek when the town renders later', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const { radio, audio } = listen(now, 10000)
  audio.emit('waiting')
  now += 120
  audio.emit('playing')
  now += 5000
  radio.tick(true, now)
  assert.deepEqual(audio.jumps, [10])
})
