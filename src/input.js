const byId = (id) => document.getElementById(id)
const pressed = new Set(),
  edge = new Set()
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
export function clearInput() {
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
      start(code)
      e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => {
    pressed.delete(e.code)
    if (active() === 1)
      pressed.delete(
        {
          ArrowUp: 'KeyW',
          ArrowLeft: 'KeyA',
          ArrowDown: 'KeyS',
          ArrowRight: 'KeyD',
          ShiftRight: 'ShiftLeft',
        }[e.code]
      )
  })
  for (const button of document.querySelectorAll('[data-act]')) {
    const code = button.dataset.act
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId)
      start(code)
      button.classList.add('press')
      e.preventDefault()
    }
    button.onlostpointercapture = () => {
      pressed.delete(code)
      button.classList.remove('press')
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
    if (!active() || (finger !== null && e.pointerId !== finger)) return
    finger = e.pointerId
    stick.setPointerCapture(finger)
    drag(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === finger) drag(e)
  }
  const finish = (e) => {
    if (!e || e.pointerId === finger) releaseStick()
  }
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = finish
}
