import { pets } from './pets.js'

const wrap = (x, n) => ((x % n) + n) % n

// Position and target are unwrapped indices. Crossing the last thumbnail
// should only move the lineup by one slot, in either direction.
export class PetSelection {
  constructor(order) {
    this.team = [...order]
    this.player = 0
    this.count = pets.length
    this.position = this.target = order[0]
    this.outfits = []
    this.photos = []
    this.wave = this.time = this.spin = 0
    this.turnTime = 1
    this.dragging = false
  }
  get id() {
    return wrap(this.target, this.count)
  }
  offset(i) {
    const half = this.count / 2
    return wrap(i - this.position + half, this.count) - half
  }
  seek(x) {
    this.dragging = false
    this.target = Math.round(x)
    this.spin = this.wave = 0
    this.turnTime = 1
  }
  choose(i) {
    this.seek(this.position + this.offset(i))
  }
  assign() {
    const slot = this.team.indexOf(this.id)
    if (slot >= 0) this.team[slot] = this.team[this.player]
    this.team[this.player] = this.id
  }
  pickPlayer(slot) {
    if (this.player === slot) return
    this.assign()
    this.player = slot
    this.choose(this.team[slot])
  }
  turn() {
    if (this.turnTime >= 1) this.turnTime = 0
  }
  tick(dt) {
    this.time += dt
    if (this.dragging) return
    this.position += (this.target - this.position) * (1 - Math.exp(-14 * dt))
    if (Math.abs(this.position - this.target) < 0.003) this.position = this.target
    if (Math.abs(this.position - this.target) < 0.45) this.wave += dt
    const t = (this.turnTime = Math.min(1, this.turnTime + dt / 0.89))
    this.spin = t === 1 ? 0 : Math.PI * 2 * t * t * (3 - 2 * t)
  }
}

// Let ordinary taps reach their buttons. Capture only once the finger
// moves, so a swipe starting on a thumbnail never also selects it.
function swipe(el, state, stride) {
  let drag
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button || e.target.closest('.circle')) return
    drag = {
      pointer: e.pointerId,
      x: e.clientX,
      start: state.position,
      slot: state.target,
      width: stride(),
    }
  }
  el.onpointermove = (e) => {
    if (drag?.pointer !== e.pointerId) return
    const dx = drag.x - e.clientX
    if (!state.dragging) {
      if (Math.abs(dx) < 6) return
      el.setPointerCapture(e.pointerId)
      state.dragging = true
    }
    state.position = drag.start + dx / drag.width
  }
  el.onpointerup = (e) => {
    if (drag?.pointer !== e.pointerId) return
    if (state.dragging) {
      const move = state.position - drag.start
      const end = Math.abs(move) > 0.16 && Math.abs(move) < 1 ? Math.sign(move) : Math.round(move)
      state.seek(Math.round(drag.start) + end)
    } else if (e.target === el && el.id === 'petStage') {
      const x = e.clientX - el.getBoundingClientRect().left - el.clientWidth / 2
      state.seek(drag.start + x / drag.width)
    }
    drag = null
  }
  el.onlostpointercapture = el.onpointercancel = (e) => {
    if (drag?.pointer !== e.pointerId) return
    state.seek(drag.slot)
    drag = null
  }
}

export function bindLineup(dialog, state) {
  const stage = dialog.querySelector('#petStage')
  const strip = dialog.querySelector('#petStrip')
  const buttons = [...strip.children]
  const name = dialog.querySelector('#petName')
  const count = dialog.querySelector('#petCount')
  const slots = [...dialog.querySelectorAll('[data-opt="pickPlayer"]')]
  const orientation = matchMedia('(min-aspect-ratio: 1/1)')
  swipe(stage, state, () => Math.min(stage.clientWidth * 0.56, stage.clientHeight * 0.495))
  swipe(strip, state, () => strip.clientWidth * (orientation.matches ? 0.087 : 0.153))
  dialog.querySelector('#petLeft').onclick = () => state.seek(state.target - 1)
  dialog.querySelector('#petRight').onclick = () => state.seek(state.target + 1)
  dialog.querySelector('#petTurn').onclick = () => state.turn()
  buttons.forEach((b, i) => (b.onclick = () => state.choose(i)))
  slots.forEach((b, i) => (b.onclick = () => state.pickPlayer(i)))
  let lastId, lastPosition, lastPlayer, lastWide
  function update() {
    if (lastId !== state.id || lastPlayer !== state.player) {
      lastId = state.id
      lastPlayer = state.player
      name.textContent = pets[state.id].nick
      count.textContent = String(state.id + 1).padStart(2, '0') + ' / ' + state.count
      slots.forEach((b, i) => b.classList.toggle('selected', i === state.player))
      buttons.forEach((b, i) => {
        b.setAttribute('aria-pressed', i === state.id)
        b.tabIndex = i === state.id ? 0 : -1
        if (slots.length) {
          const own = state.team[1 - state.player] === i && i !== state.id
          b.dataset.owner = i === state.id ? 'P' + (1 + state.player) : own ? 'P' + (2 - state.player) : ''
        }
      })
    }
    const allShown = orientation.matches
    if (lastPosition === state.position && lastWide === allShown) return
    lastWide = allShown
    lastPosition = state.position
    buttons.forEach((b, i) => {
      const offset = state.offset(i)
      b.hidden = !allShown && Math.abs(offset) > 3.8
      if (!b.hidden) b.style.transform = 'translate(' + (offset * (allShown ? 134 : 120) - 50) + '%,-50%)'
    })
  }
  update()
  return { stage, update }
}
