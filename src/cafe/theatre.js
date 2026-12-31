import { impact } from './playthings.js'
import { catFace, catFaces } from './cards.js'
import { paintAction } from './cat-art.js'
import { blastDelay, fuseTime, wireDelay } from './survival.js'
import './theatre.css'

const clamp = (n, a, b) => Math.min(b, Math.max(a, n))

const bombKey = 'cats/' + catFaces.findIndex((f) => f.key === 'bomb') * 12
// The fuse uses the same artwork as the drawn card. The live spark sits at
// the wick and the bar follows the server clock, including after reconnects.
function showFuse(root, image) {
  root.innerHTML =
    '<div class="mayBuoy"><div class="mayFuseCard"><i class="maySpark"></i></div><div class="mayFuse"><i></i></div></div>'
  root.querySelector('.mayFuseCard').prepend(copyFace(image, bombKey))
  return root.querySelector('.mayFuse i')
}

function copyFace(image, key) {
  const source = image(key),
    copy = source.cloneNode()
  copy.getContext('2d').drawImage(source, 0, 0)
  return copy
}
function reveal(root, t, image) {
  root.className = 'verdict ' + (t.event.truth ? 'honest' : 'lie')
  const pack = document.createElement('div')
  pack.className = 'mayEvidence'
  for (const [i, c] of t.pile.entries()) {
    const leaf = copyFace(image, 'bluff/' + c)
    leaf.style.animationDelay = i * 105 + 70 + 'ms'
    pack.append(leaf)
  }
  const caption = document.createElement('strong')
  caption.textContent = t.event.truth ? 'Đúng bài chủ' : 'Nói dối!'
  root.append(pack, caption)
}
function action(root, info, other) {
  root.className = 'ability ' + info.key
  const token = document.createElement('canvas')
  token.width = token.height = 240
  const g = token.getContext('2d')
  g.scale(2.5, 2.5)
  paintAction(g, info)
  const banner = document.createElement('strong')
  banner.textContent = info.value + (other ? ' · ' + other : '')
  root.append(token, banner)
}
const splats = { bomb: 'ném bom khói', stone: 'ném đá', banana: 'ném vỏ chuối', pie: 'ném bánh kem' }
export function theatre(root, image) {
  // Only a short peripheral cue for the recipient. No camera shake, no
  // change to the running turn or to the stage used for the card itself.
  const cue = document.createElement('div')
  cue.id = 'mayImpact'
  cue.innerHTML = '<span>✦</span><span>★</span><span>✦</span><b></b>'
  cue.hidden = true
  root.before(cue)
  let last = '',
    bar,
    hitAt
  return (t, me, now, scene, index) => {
    const hit =
      t &&
      (t.phase === 'wait' || (t.phase === 'play' && (!t.stage || t.stage === 'play'))) &&
      impact(t, me, now)
    if (!hit) cue.hidden = true
    else if (hit.at !== hitAt) {
      hitAt = hit.at
      const sender = t.seats.find((p) => p.id === hit.id)?.name.split(' ')[0]
      cue.hidden = false
      cue.className = hit.item
      cue.lastElementChild.textContent = sender + ' ' + splats[hit.item] + '!'
      cue.getAnimations({ subtree: true }).forEach((anim) => (anim.currentTime = 0))
    }
    const ev = t?.phase === 'play' ? t.event : null
    const age = ev ? now - ev.at : Infinity
    const cat = t?.game === 'cats'
    const mine = ev?.id === me
    const fuse = cat && t.stage === 'fuse' && ev
    let key = ''
    if (fuse && (ev.kind !== 'bottom' || age > 720)) key = 'fuse'
    else if (ev && !cat && ev.kind === 'reveal' && age < wireDelay) key = 'reveal'
    else if (ev && ev.kind === 'boom' && age < (cat ? 1200 : blastDelay + 1320)) key = 'boom'
    else if (ev && ev.kind === 'safe' && age < 2900) key = 'safe'
    else if (ev && cat && ev.kind !== 'pan' && ev.cards?.length && age < 1260) key = 'action'
    const identity = key ? index + '/' + ev.at + '/' + key : ''
    if (last !== identity) {
      last = identity
      root.replaceChildren()
      bar = null
      root.className = ''
      if (!key) return
      const target = t.seats.find((q) => q.id === (ev.target || ev.id))
      const label = target?.id === me ? 'Bạn' : target?.name.split(' ')[0]
      const setLanding = () => {
        const remote = target && target.id !== me && scene.seatPoint(index, target)
        const at = remote?.visible ? remote : { x: innerWidth * 0.5, y: innerHeight * 0.52 }
        root.style.setProperty('--aim-x', clamp(at.x / innerWidth, 0.13, 0.87) * 100 + 'vw')
        root.style.setProperty('--aim-y', clamp(at.y / innerHeight, 0.26, 0.6) * 100 + 'vh')
      }
      if (key === 'reveal') reveal(root, t, image)
      if (key === 'boom' || key === 'safe') {
        const delay = (cat ? 0 : blastDelay) - Math.max(0, age)
        root.style.setProperty('--wait', delay + 'ms')
        root.className = key + (mine ? ' local' : '')
        const result = document.createElement('strong')
        result.textContent = key === 'safe' ? 'An toàn!' : cat && mine ? 'Hạng ' + target?.rank : 'BÙM!'
        root.append(result)
      }
      if (key === 'action') {
        setLanding()
        action(root, catFace(ev.cards[0]), ev.target ? label : '')
      }
      if (key === 'fuse' && mine) {
        root.className = 'danger local'
        bar = showFuse(root, image)
      }
    }
    if (bar) bar.style.transform = 'scaleX(' + clamp((t.until - now) / fuseTime, 0, 1) + ')'
  }
}
