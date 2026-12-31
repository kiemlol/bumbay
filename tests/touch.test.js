import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearInput, initControls, readInputs } from '../src/input.js'

function setup(t) {
  const original = { window: globalThis.window, document: globalThis.document }
  const win = (globalThis.window = new EventTarget())
  const doc = (globalThis.document = new EventTarget())
  function control(code) {
    const classes = new Set()
    const captured = new Set()
    const el = Object.assign(new EventTarget(), {
      dataset: { act: code },
      firstElementChild: { style: {} },
      captured,
      contains: (node) => node === el || node === el.firstElementChild,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
        toggle(c, v) {
          if (v) classes.add(c)
          else classes.delete(c)
        },
      },
      setPointerCapture: (id) => captured.add(id),
      releasePointerCapture: (id) => captured.delete(id),
      hasPointerCapture: (id) => captured.has(id),
      getBoundingClientRect: () => ({ width: 100, height: 100, x: 0, y: 0, left: 0, top: 0 }),
    })
    return el
  }
  const stick = control(),
    jump = control('Space'),
    hit = control('KeyJ')
  doc.querySelectorAll = () => [jump, hit]
  doc.getElementById = () => stick
  doc.body = { classList: { contains: () => true } }
  initControls(
    () => 1,
    () => false
  )
  t.after(() => {
    clearInput()
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  const event = (pointerId, options = {}) => ({
    pointerId,
    clientX: 96,
    clientY: 50,
    pointerType: 'touch',
    buttons: 1,
    preventDefault() {},
    ...options,
  })
  const emit = (type, data = {}, on = win) =>
    on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), data))
  const read = () => readInputs(1)[0]
  return { stick, jump, hit, win, doc, read, event, emit }
}

test('Release outside the controls stops sprint even when another finger is holding jump', (t) => {
  const { stick, jump, event, read, emit } = setup(t)
  stick.onpointerdown(event(6))
  jump.onpointerdown(event(7))
  assert.equal(read().x, 1)
  emit('pointerup', event(6))
  assert.equal(read().x, 0)
  assert.equal(read().sprint, false)
  assert.equal(stick.firstElementChild.style.transform, '')
  assert.ok(read().jump)
  emit('pointerup', event(7))
  assert.ok(!read().jump && !jump.classList.contains('press'))
})

test('Missing pointerup falls back to the original touch targets, not the last finger anywhere', (t) => {
  const { stick, jump, event, read, emit } = setup(t)
  stick.onpointerdown(event(11))
  jump.onpointerdown(event(13))
  read()
  emit('touchend', { touches: [{ target: stick.firstElementChild, identifier: 9 }] })
  assert.equal(read().x, 1)
  assert.equal(read().jump, false)
  emit('touchcancel', { touches: [] })
  assert.equal(read().x, 0)
  stick.onpointerdown(event(18))
  assert.ok(read().sprint)
  emit('touchend', { touches: [{ target: jump }] })
  assert.equal(read().x, 0)
})

test('An interrupted gesture can be replaced without letting a second finger steal the stick', (t) => {
  const { stick, event, read, emit } = setup(t)
  stick.onpointerdown(event(4, { isPrimary: true }))
  const next = event(5, { isPrimary: false, clientX: 5 })
  stick.onpointerdown(next)
  assert.equal(read().x, 1)
  const primary = event(7, { isPrimary: true, clientX: 5 })
  emit('pointerdown', primary)
  stick.onpointerdown(primary)
  stick.onlostpointercapture(event(4))
  assert.equal(read().x, -1)
  emit('pointercancel', primary)
  assert.equal(read().x, 0)
})

test('Reset releases captures, highlights, held buttons and queued actions on every interruption', (t) => {
  const { stick, jump, event, read, emit, doc } = setup(t)
  doc.hidden = true
  for (const reset of [
    () => emit('blur'),
    () => emit('orientationchange'),
    () => emit('pagehide'),
    () => emit('visibilitychange', {}, doc),
    clearInput,
  ]) {
    stick.onpointerdown(event(8))
    jump.onpointerdown(event(9))
    reset()
    stick.onpointermove(event(8))
    assert.equal(read().jump, false)
    assert.equal(read().x, 0)
    assert.equal(jump.classList.contains('press'), false)
    assert.equal(stick.captured.size + jump.captured.size, 0)
  }
})

test('One release does not cancel a second thumb or a keyboard key holding the same action', (t) => {
  const { hit, event, read, emit } = setup(t)
  hit.onpointerdown(event(3))
  hit.onpointerdown(event(5))
  assert.ok(read().tap)
  hit.onlostpointercapture(event(5))
  assert.ok(read().hit)
  emit('keydown', { code: 'KeyJ' })
  emit('pointercancel', event(3))
  assert.ok(read().hit)
  emit('keyup', { code: 'KeyJ' })
  assert.equal(read().hit, false)
})

test('Pointer capture failure and an unpressed mouse move never lock the joystick', (t) => {
  const { stick, event, read, emit } = setup(t)
  stick.setPointerCapture = () => {
    throw new DOMException('No active pointer', 'NotFoundError')
  }
  const mouse = event(4, { pointerType: 'mouse' })
  stick.onpointerdown(mouse)
  assert.equal(read().x, 1)
  emit('pointermove', { ...mouse, clientX: 0 })
  assert.equal(read().x, -1)
  emit('pointermove', { ...mouse, buttons: 0 })
  assert.equal(read().x, 0)
})

test('Buttons preserve a quick tap for one frame but discard interrupted taps', (t) => {
  const { jump, event, read, emit } = setup(t)
  jump.onpointerdown(event(3))
  emit('pointerup', event(3))
  assert.equal(read().jump, true)
  assert.equal(read().jump, false)
  jump.onpointerdown(event(4))
  emit('pointercancel', event(4))
  assert.equal(read().jump, false)
})

test('Clearing input survives revoked capture and stale key repeats after losing focus', (t) => {
  const { stick, hit, event, read, emit } = setup(t)
  emit('keydown', { code: 'ArrowUp' })
  stick.onpointerdown(event(1))
  hit.onpointerdown(event(2))
  stick.releasePointerCapture = () => {
    throw new DOMException('Pointer expired', 'NotFoundError')
  }
  clearInput()
  emit('keydown', { code: 'ArrowUp', repeat: true })
  const input = read()
  assert.equal(input.z, 0)
  assert.equal(input.x, 0)
  assert.equal(input.hit, false)
  emit('keydown', { code: 'ArrowUp' })
  assert.equal(read().z, -1)
})

test('Block browser pinch and WebKit scale gestures without cancelling single-finger menu scrolling', (t) => {
  const { emit } = setup(t)
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) assert.equal(emit(type), false)
  assert.equal(emit('touchmove', { touches: [{}, {}] }), false)
  assert.equal(emit('touchmove', { touches: [{}], scale: 1.4 }), false)
  assert.equal(emit('touchmove', { touches: [{}], scale: 1 }), true)
  assert.equal(emit('touchstart', { touches: [{}] }), true)
  assert.equal(emit('touchend', { touches: [] }), true)
})
