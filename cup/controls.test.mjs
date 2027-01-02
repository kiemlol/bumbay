import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindRaceControls } from './controls.js'

function setup(t) {
  const win = new EventTarget()
  const doc = new EventTarget()
  for (const [name, value] of Object.entries({ window: win, document: doc })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    globalThis[name] = value
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else delete globalThis[name]
    })
  }
  const captured = new Map()
  const pad = new EventTarget()
  const held = new Set()
  const pressed = []
  let paused = 0
  const key = (code) => ({
    dataset: { key: code },
    closest() {
      return this
    },
    contains(node) {
      return node === this || node === this.icon
    },
    icon: {},
    setPointerCapture(id) {
      captured.set(id, this)
    },
    hasPointerCapture(id) {
      return captured.get(id) === this
    },
    releasePointerCapture(id) {
      captured.delete(id)
    },
  })
  const gas = key('KeyW'),
    left = key('KeyA'),
    right = key('KeyD'),
    drift = key('ShiftLeft')
  drift.classList = {
    contains: () => drift.lit,
    toggle: (_, active) => {
      drift.lit = active
    },
  }
  drift.lit = false
  const buttons = [gas, left, right, drift]
  pad.contains = (node) => buttons.includes(node)
  doc.getElementById = (id) => (id === 'touch' ? pad : drift)
  doc.elementFromPoint = (x) => buttons[x]
  const clear = bindRaceControls({
    press(code) {
      held.add(code)
      pressed.push(code)
    },
    release: (code) => held.delete(code),
    racing: () => true,
    pause: () => paused++,
  })
  function fire(type, target, opts = {}, receiver = win) {
    const event = Object.assign(new Event(type, { cancelable: true }), opts)
    Object.defineProperty(event, 'target', { value: target })
    receiver.dispatchEvent(event)
    return event.defaultPrevented
  }
  const pointer = (type, target, pointerId, opts) =>
    fire('pointer' + type, target, { pointerId, pointerType: 'touch', buttons: 1, ...opts })
  const check = (...codes) => {
    assert.deepEqual(held, new Set(codes))
    assert.equal(drift.lit, held.has('TouchSlide'))
    if (!codes.length) assert.equal(captured.size, 0)
  }
  return {
    win,
    doc,
    pad,
    gas,
    left,
    right,
    drift,
    pointer,
    fire,
    check,
    clear,
    pressed,
    pauses: () => paused,
  }
}

test('race buttons block selection, native long press and zoom while menus retain taps', (t) => {
  const { pad, gas, doc, fire, pointer, check } = setup(t)
  for (const type of ['touchstart', 'touchend']) {
    assert.equal(fire(type, gas, {}, pad), true)
    assert.equal(fire(type, {}, { touches: [] }), false)
  }
  for (const type of ['contextmenu', 'dragstart', 'selectstart', 'gesturestart'])
    assert.equal(fire(type, gas), true)
  assert.equal(pointer('down', gas, 1), true)
  assert.equal(pointer('down', {}, 2), false)
  let cleared = false
  doc.getSelection = () => ({
    isCollapsed: false,
    containsNode: (el) => el === pad,
    removeAllRanges: () => (cleared = true),
  })
  fire('selectionchange', doc, {}, doc)
  assert.equal(cleared, true)
  check('KeyW')
  pointer('up', {}, 1)
  check()
})

test('GAS can slide to DRIFT while steering, and lifting either finger releases only its actions', (t) => {
  const { gas, left, right, drift, pointer, check, pressed } = setup(t)
  pointer('down', gas, 1, { isPrimary: true })
  pointer('down', left, 2)
  pointer('move', gas, 1, { clientX: 3 })
  pointer('move', gas, 1, { clientX: 3 })
  check('KeyW', 'KeyA', 'TouchSlide')
  assert.deepEqual(pressed, ['KeyW', 'KeyA', 'TouchSlide'])
  pointer('up', {}, 2)
  check('KeyW', 'TouchSlide')
  pointer('down', right, 3)
  pointer('move', gas, 1, { clientX: 0 })
  check('KeyW', 'KeyD')
  pointer('cancel', {}, 1)
  check('KeyD')
  pointer('up', {}, 3)
  pointer('down', drift, 4)
  pointer('move', drift, 4, { clientX: 0 })
  check('KeyW')
  pointer('up', {}, 4)
  check()
})

test('outside release, refused capture, lost capture and mouse with no buttons all end the hold', (t) => {
  const { left, right, pointer, fire, check } = setup(t)
  left.setPointerCapture = () => {
    throw new Error('capture refused')
  }
  pointer('down', left, 7)
  check('KeyA')
  pointer('up', {}, 7)
  check()
  pointer('down', right, 8)
  fire('lostpointercapture', right, { pointerId: 8 })
  check()
  pointer('down', left, 9, { pointerType: 'mouse' })
  pointer('move', {}, 9, { pointerType: 'mouse', buttons: 0 })
  check()
})

test('touch-only release matches original targets, never guesses a pointer ID', (t) => {
  const { gas, left, pointer, fire, check } = setup(t)
  pointer('down', gas, 11)
  pointer('down', left, 23)
  pointer('move', gas, 11, { clientX: 3 })
  fire('touchend', gas, { touches: [{ identifier: 11, target: left.icon }] })
  check('KeyA')
  fire('touchcancel', left, { touches: [] })
  check()
  pointer('down', gas, 42)
  pointer('down', left, 43, { isPrimary: true })
  check('KeyA')
  pointer('up', left, 43)
  check()
})

test('two touches and a keyboard can hold the same key independently', (t) => {
  const { gas, pointer, fire, check } = setup(t)
  pointer('down', gas, 1)
  pointer('down', gas, 2)
  pointer('up', gas, 1)
  check('KeyW')
  fire('keydown', {}, { code: 'KeyW' })
  pointer('up', gas, 2)
  check('KeyW')
  pointer('down', gas, 3)
  fire('keyup', {}, { code: 'KeyW' })
  check('KeyW')
  pointer('up', gas, 3)
  check()
})

test('pause, background, focus loss, rotation and restart leave no stuck input', (t) => {
  const { gas, left, doc, pointer, fire, check, clear, pauses } = setup(t)
  const hold = () => {
    pointer('down', gas, 71)
    pointer('down', left, 82)
    pointer('move', gas, 71, { clientX: 3 })
    fire('keydown', {}, { code: 'ArrowUp' })
    check('KeyW', 'KeyA', 'TouchSlide', 'ArrowUp')
  }
  for (const type of ['blur', 'pagehide', 'orientationchange']) {
    hold()
    fire(type, {})
    check()
  }
  hold()
  doc.hidden = true
  fire('visibilitychange', doc, {}, doc)
  check()
  assert.equal(pauses(), 3)
  hold()
  clear()
  check()
})
