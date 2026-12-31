const byId = (id) => document.getElementById(id)
const pressed = new Set(),
  edge = new Set()
// Track the physical owners separately. Releasing one thumb must not stop
// another touch (or a keyboard key) that is still holding the same action.
const contacts = new Map()
const keyboard = new Map()
const schemes = [
  [['KeyW'], ['KeyA'], ['KeyS'], ['KeyD'], ['KeyJ'], ['KeyK'], ['Space'], ['ShiftLeft']],
  [
    ['ArrowUp'],
    ['ArrowLeft'],
    ['ArrowDown'],
    ['ArrowRight'],
    ['Comma', 'Numpad1'],
    ['Period', 'Numpad2'],
    ['Slash', 'Numpad3'],
    ['Enter', 'Numpad0'],
  ],
]
// Measure from the actual ring, not the clipped position of the thumb.
const axis = { x: 0, z: 0, sprint: false }
let finger = null
function releaseStick() {
  axis.x = axis.z = 0
  axis.sprint = false
  finger = null
  const stick = byId('stick')
  stick.firstElementChild.style.transform = ''
  stick.classList?.remove('sprinting')
}
function start(code) {
  if (!pressed.has(code)) edge.add(code)
  pressed.add(code)
}
function releaseCode(code, cancel) {
  if (!code) return
  for (const held of keyboard.values()) if (held === code) return
  for (const held of contacts.values()) if (held.code === code) return
  pressed.delete(code)
  // A quick, completed tap must survive until the next physics step.
  if (cancel) edge.delete(code)
}
// WebViews can revoke a pointer while the page is being backgrounded.
// Control state must still be updated even if capture is no longer possible.
function capture(el, id, take) {
  try {
    if (take) el.setPointerCapture(id)
    else if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id)
  } catch (error) {
    if (error.name !== 'NotFoundError' && error.name !== 'InvalidStateError') throw error
  }
}
function release(id, cancel = false) {
  const held = contacts.get(id)
  if (!held) return
  contacts.delete(id)
  if (id === finger) releaseStick()
  else {
    releaseCode(held.code, cancel)
    if (![...contacts.values()].some((other) => other.el === held.el)) held.el.classList.remove('press')
  }
  if (cancel) capture(held.el, id, false)
}
function hold(el, e, code) {
  contacts.set(e.pointerId, { el, type: e.pointerType, code })
  capture(el, e.pointerId, true)
  e.preventDefault?.()
}
export function clearInput() {
  for (const id of contacts.keys()) release(id, true)
  keyboard.clear()
  pressed.clear()
  edge.clear()
  releaseStick()
}
export function readInputs(players) {
  const inputs = schemes.slice(0, players).map((keys, i) => {
    const [up, left, down, right, hit, grab, jump, dash] = keys.map((arr) =>
      arr.some((k) => pressed.has(k) || edge.has(k))
    )
    return {
      x: (!i && axis.x) || Number(right) - Number(left),
      z: (!i && axis.z) || Number(down) - Number(up),
      sprint: !i && axis.sprint,
      tap: keys[4].some((k) => edge.has(k)) || (!i && edge.has('KeyF')),
      hit: hit || (!i && (edge.has('KeyF') || pressed.has('KeyF'))),
      grab,
      jump,
      dash,
    }
  })
  edge.clear()
  return inputs
}
export function initControls(active, onCommand, canSprint = () => true) {
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if (e.repeat && !keyboard.has(e.code)) return
    if (!e.repeat && onCommand(e.code)) {
      e.preventDefault()
      return
    }
    if (!active()) return
    let code = e.code
    if (active() === 1) {
      code =
        {
          ArrowUp: 'KeyW',
          ArrowLeft: 'KeyA',
          ArrowDown: 'KeyS',
          ArrowRight: 'KeyD',
          ShiftRight: 'ShiftLeft',
        }[e.code] || code
    }
    if (schemes.flat(2).includes(code) || (code === 'KeyF' && document.body.classList.contains('plaza'))) {
      keyboard.set(e.code, code)
      start(code)
      e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => {
    const code = keyboard.get(e.code)
    keyboard.delete(e.code)
    releaseCode(code, false)
  })
  const finish = (e) => release(e.pointerId, e.type === 'pointercancel')
  const lost = (e) => {
    if (contacts.get(e.pointerId)?.el === e.target) release(e.pointerId, true)
  }
  // Observe terminal events before a menu, camera or overlay can consume them.
  window.addEventListener('pointerup', finish, true)
  window.addEventListener('pointercancel', finish, true)
  window.addEventListener('lostpointercapture', lost, true)
  window.addEventListener(
    'pointerdown',
    (e) => {
      // A new primary touch means the previous sequence is over, even if
      // switching apps swallowed all of its final events.
      if (e.pointerType === 'touch' && e.isPrimary) {
        for (const [id, held] of contacts) if (held.type === 'touch') release(id, true)
      } else release(e.pointerId, true)
    },
    true
  )
  for (const button of document.querySelectorAll('#mobile [data-act]')) {
    const code = button.dataset.act
    button.onpointerdown = (e) => {
      if (!active() || e.button > 0) return
      hold(button, e, code)
      start(code)
      button.classList.add('press')
    }
    button.onlostpointercapture = (e) => {
      if (contacts.get(e.pointerId)?.el === button) release(e.pointerId, true)
    }
  }
  const stick = byId('stick')
  function drag(e) {
    const rect = stick.getBoundingClientRect()
    const x = e.clientX - rect.x - rect.width / 2,
      y = e.clientY - rect.y - rect.height / 2
    const len = Math.max(Math.hypot(x, y), 1)
    const fraction = Math.min(1, Math.max(0, (len - 7) / Math.max(1, rect.width * 0.31 - 7)))
    axis.x = (fraction * x) / len
    axis.z = (fraction * y) / len
    // The normal walking curve tops out at 62% of the radius. Keep a
    // full-speed band before committing to the faster gait at the rim.
    const radius = (2 * len) / Math.max(1, rect.width)
    const fast = canSprint() && (axis.sprint ? radius > 0.7 : radius >= 0.82)
    if (fast !== axis.sprint) {
      axis.sprint = fast
      stick.classList?.toggle('sprinting', fast)
    }
    const reach = rect.width * 0.31
    const scale =
      Math.min(len, reach) + (canSprint() ? Math.min(Math.max(len - reach, 0) * 0.67, rect.width * 0.067) : 0)
    stick.firstElementChild.style.transform =
      'translate(' + (scale * x) / len + 'px,' + (scale * y) / len + 'px)'
  }
  stick.onpointerdown = (e) => {
    if (!active() || e.button > 0 || (finger !== null && e.pointerId !== finger)) return
    finger = e.pointerId
    hold(stick, e)
    drag(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === finger) drag(e)
  }
  // Keep direct handlers for non-bubbling releases on the stick itself.
  stick.onpointerup = (e) => release(e.pointerId)
  stick.onpointercancel = stick.onlostpointercapture = (e) => {
    if (!e || e.pointerId === finger) release(finger, true)
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!contacts.has(e.pointerId)) return
      if (e.pointerType !== 'touch' && e.buttons === 0) return release(e.pointerId, true)
      if (finger === e.pointerId && !stick.contains(e.target)) drag(e)
    },
    true
  )

  // Touch.identifier and PointerEvent.pointerId are unrelated. Touch.target
  // remains the element where that finger started, including after a drag.
  function reconcile(e) {
    for (const [id, held] of contacts) {
      if (held.type !== 'touch') continue
      let touching = false
      for (const point of e.touches) {
        if (held.el.contains(point.target)) {
          touching = true
          break
        }
      }
      if (!touching) release(id, e.type === 'touchcancel')
    }
  }
  window.addEventListener('touchend', reconcile, { capture: true, passive: true })
  window.addEventListener('touchcancel', reconcile, { capture: true, passive: true })
  for (const name of ['blur', 'pagehide', 'orientationchange']) window.addEventListener(name, clearInput)
  window.screen?.orientation?.addEventListener?.('change', clearInput)
  document.addEventListener?.('freeze', clearInput)
  document.addEventListener?.('visibilitychange', () => {
    if (document.hidden) clearInput()
  })
  guardGestures()
}

// WebKit can ignore the viewport scale limits. Suppress browser gestures
// while keeping the game's own pointer-based camera and photo zoom intact.
function guardGestures() {
  const options = { capture: true, passive: false }
  const prevent = (e) => {
    if (e.cancelable) e.preventDefault()
  }
  for (const name of ['gesturestart', 'gesturechange', 'gestureend'])
    window.addEventListener(name, prevent, options)
  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1 || (e.scale != null && e.scale !== 1)) prevent(e)
    },
    options
  )
  // These controls act on pointerdown, never on click. Don't emit a second
  // tap on the underlying street after a fast drag or a changing overlay.
  const control = (e) => {
    if (e.target.closest?.('#stick,#mobile [data-act]')) prevent(e)
  }
  window.addEventListener('touchstart', control, options)
  window.addEventListener('touchend', control, options)
  window.addEventListener('contextmenu', control, true)
}
