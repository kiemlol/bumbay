// The race runs in its own document. Town gestures and release handlers
// cannot see touches started inside this iframe.
export function bindRaceControls({ press, release, racing, pause }) {
  const pad = document.getElementById('touch')
  const drift = document.getElementById('slideKey')
  const fingers = new Map()
  const keyboard = new Set()
  const prevent = (e) => {
    if (e.cancelable) e.preventDefault()
  }
  const blocking = { capture: true, passive: false }

  // Cancel iOS long-press before it starts. Only the driving pad acts on
  // pointerdown. Menu, item and replay controls still need ordinary clicks.
  pad.addEventListener('touchstart', prevent, blocking)
  pad.addEventListener('touchend', prevent, blocking)
  for (const type of ['selectstart', 'dragstart', 'contextmenu']) {
    window.addEventListener(type, prevent, true)
  }
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    window.addEventListener(
      type,
      (e) => {
        if (fingers.size || pad.contains(e.target)) prevent(e)
      },
      blocking
    )
  }
  document.addEventListener('selectionchange', () => {
    const selection = document.getSelection()
    if (selection && !selection.isCollapsed && selection.containsNode(pad, true)) selection.removeAllRanges()
  })

  function releaseIfFree(key) {
    if (keyboard.has(key)) return
    for (const finger of fingers.values()) if (finger.key === key) return
    release(key)
  }
  function updateSlide() {
    const active = [...fingers.values()].some((f) => f.slide)
    if (active === drift.classList.contains('held')) return
    drift.classList.toggle('held', active)
    if (active) press('TouchSlide')
    else release('TouchSlide')
  }
  function finish(id) {
    const finger = fingers.get(id)
    if (!finger) return
    fingers.delete(id)
    if (finger.slide) updateSlide()
    if (finger.key) releaseIfFree(finger.key)
    if (finger.el.hasPointerCapture?.(id)) finger.el.releasePointerCapture(id)
  }
  function clear() {
    for (const id of fingers.keys()) finish(id)
    for (const key of keyboard) release(key)
    keyboard.clear()
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'Space' || e.code.startsWith('Arrow')) prevent(e)
    if (e.code === 'Enter' && document.activeElement?.matches('button:focus-visible')) return
    if (e.repeat) return
    keyboard.add(e.code)
    press(e.code)
  })
  window.addEventListener('keyup', (e) => {
    keyboard.delete(e.code)
    releaseIfFree(e.code)
  })

  window.addEventListener(
    'pointerdown',
    (e) => {
      // A new primary touch also ends an interrupted sequence with no up/cancel.
      if (e.pointerType === 'touch' && e.isPrimary) {
        for (const [id, finger] of fingers) if (finger.type === 'touch') finish(id)
      }
      finish(e.pointerId)
      const el = e.target.closest?.('[data-key]')
      if (!el || !pad.contains(el) || e.button > 0) return
      prevent(e)
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        // The window listeners below work even if WebKit refused capture.
      }
      const key = el.dataset.key
      const slide = key === 'ShiftLeft'
      fingers.set(e.pointerId, { el, type: e.pointerType, key: slide ? null : key, slide })
      if (slide) updateSlide()
      else press(key)
    },
    true
  )

  // Preserve throttle while sliding the same thumb from GAS to DRIFT and back.
  window.addEventListener(
    'pointermove',
    (e) => {
      const finger = fingers.get(e.pointerId)
      if (!finger) return
      if (finger.type !== 'touch' && !e.buttons) return finish(e.pointerId)
      if (!racing() || (!finger.slide && finger.key !== 'KeyW')) return
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]')?.dataset.key
      if (hit !== 'ShiftLeft' && hit !== 'KeyW') return
      if (hit === 'KeyW' && !finger.key) {
        finger.key = 'KeyW'
        press('KeyW')
      }
      finger.slide = hit === 'ShiftLeft'
      updateSlide()
    },
    true
  )

  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => finish(e.pointerId), true)
  }
  window.addEventListener(
    'lostpointercapture',
    (e) => {
      if (fingers.get(e.pointerId)?.el === e.target) finish(e.pointerId)
    },
    true
  )

  // Safari can deliver touchend without pointerup. Touch identifiers are
  // unrelated to pointer IDs, but each touch keeps its original target.
  function reconcile(e) {
    for (const [id, finger] of fingers) {
      if (finger.type !== 'touch') continue
      if (![...e.touches].some((touch) => finger.el.contains(touch.target))) finish(id)
    }
  }
  for (const type of ['touchend', 'touchcancel']) {
    window.addEventListener(type, reconcile, { capture: true, passive: true })
  }
  function interrupt() {
    clear()
    pause()
  }
  for (const type of ['blur', 'pagehide']) window.addEventListener(type, interrupt)
  window.addEventListener('orientationchange', clear)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interrupt()
  })
  return clear
}
