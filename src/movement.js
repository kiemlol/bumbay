import { entrances, places, deckHeight } from './town.js'
import { dismount } from './scooter.js'

const xy = (p) => ({ x: p.x, z: p.z })
// Send the physical pivot for private rigs, not the rendered rider, camera,
// seated player or stage projection. Hiding never resets the world anchor.
export function describePose(p, plaza, area, hidden) {
  if (p.zone !== 'port') return { ...p, private: hidden, intent: { leave: area?.departing?.() } }
  const { hero, bike, swim, route, door } = plaza
  const stage = places[plaza.active]?.id === 'show'
  const intent = { stage }
  if (stage) Object.assign(p, xy(hero), { y: hero.y })
  if (bike) Object.assign(intent, { kind: bike.kind, tandem: !!bike.passenger })
  if (swim && ['enter', 'exit'].includes(swim.state)) intent.aim = xy(swim.aim)
  if (route.length) intent.goal = xy(route[0])
  if (door) {
    const d = entrances[door.i]
    // The door animation clips into a closed mesh. The physical anchor
    // remains just outside, and the next zone must pass the server gate.
    if (!door.exit) {
      intent.door = door.i
      p.x = door.fromX
      p.z = door.fromZ
    } else {
      p.x = (d.doorX ?? d.x) + 4.41 * (d.side || 0)
      p.z = (d.doorZ ?? d.z) + 4.41 * d.front
    }
    p.y = 0
  }
  return { ...p, private: hidden, intent }
}

export function attachMovement(state, plaza, world, room, drivingUI, reset) {
  let pending,
    blend,
    recover = false,
    last = -1,
    notice,
    timeout
  function tell(text) {
    if (!notice) {
      notice = document.createElement('div')
      notice.setAttribute('role', 'status')
      notice.style.cssText =
        'position:fixed;left:50%;top:18%;transform:translateX(-50%);width:max-content;max-width:85%;pointer-events:none;border-radius:20px;padding:8px 16px;background:#172c45ef;color:#fff;font-weight:bold;z-index:99999;text-align:center'
      document.body.append(notice)
    }
    notice.textContent = text
    notice.hidden = false
    clearTimeout(timeout)
    timeout = setTimeout(() => {
      notice.hidden = true
    }, 4500)
  }
  state.motion = (raw, hidden) => {
    const p = describePose(raw, plaza, room(), hidden)
    if (recover) {
      p.intent.recover = true
      recover = false
    }
    // Only x/z are in the visual blend. The corrected vertical physics
    // continues to run, so do not report a frozen height and then a jump.
    if (blend?.to.zone === p.zone) Object.assign(p, xy(blend.to))
    return p
  }
  state.correct = (c) => {
    if (c.seq < last) return
    last = c.seq
    if (c.reason === 'map-version') return tell('Bản đồ đã thay đổi. Hãy tải lại game.')
    if (c.warn) tell('Di chuyển bất thường. Vị trí đã được hiệu chỉnh.')
    pending = c
  }
  return (dt) => {
    const scene = world()
    if (!scene) return
    const to = pending
    if (to) {
      pending = blend = undefined
      if (scene.zone !== to.zone) {
        if (to.zone !== 'port') {
          recover = to.reason === 'portal'
          return
        }
        reset()
        scene.hero = plaza.hero
      }
      const h = scene.hero
      if (to.zone === 'port') {
        if (plaza.bike && plaza.bike.kind !== to.vehicle) {
          dismount(plaza)
          drivingUI(false)
        }
        if (plaza.bike) plaza.bike.speed = 0
        if (!to.water) plaza.swim = null
        plaza.route = []
        plaza.door = null
        plaza.destination = plaza.tour = -1
        h.ground = deckHeight(to.x, to.z)
      }
      const from = xy(h)
      Object.assign(h, {
        vx: 0,
        vz: 0,
        vy: to.vy,
        a: to.a,
        y: to.y,
        on: Math.abs(to.y - (h.ground || 0)) < 0.06,
      })
      if (room()?.indoor) Object.assign(room().hero, { y: to.y, vy: to.vy, on: h.on })
      // Keep predicting locally. Blend small planar errors over 135 ms,
      // snap large errors instead of replaying a path through a wall.
      if (Math.hypot(from.x - to.x, from.z - to.z) > 1.9 || plaza.bike) Object.assign(h, xy(to))
      else blend = { from, to, h, time: 0 }
    }
    if (!blend) return
    const { from, to: target, h } = blend
    const k = Math.min(1, (blend.time += dt) / 0.135),
      ease = 1 - (1 - k) ** 3
    h.x = from.x + (target.x - from.x) * ease
    h.z = from.z + (target.z - from.z) * ease
    if (k === 1 || scene.hero !== h) blend = undefined
  }
}
