import {
  createElement,
  ArrowLeft,
  Check,
  FishingRod,
  Sun,
  Sunset,
  Moon,
  Sunrise,
  HelpCircle,
  Footprints,
  TentTree,
  X,
  Waves,
} from 'lucide'
import {
  Angler,
  biomes,
  periods,
  skies,
  grades,
  gradeInks,
  passable,
  pier,
  depth,
  approach,
  islands,
  weather,
  bank,
} from './lake.js'
import { townClimate } from '../daylight.js'
import { lakeRoute } from './map.js'
import { interrupt } from '../combo.js'
import { Plaza } from '../plaza.js'
import { clearInput } from '../input.js'
import { gait } from '../balance.js'
import { sound } from '../effects.js'
import './camp.css'
const { PI, sin, cos, hypot, min, max } = Math
const icon = (s) => createElement(s).outerHTML
const labels = ['Giữ để ném', 'Nhả để ném', 'Chờ cá…', 'Giật cần!', 'Giữ để thu', 'Đang kéo', 'Câu tiếp']
const pct = (n) => Math.round(n * 100) + '%'
const states = ['roam', 'aim', 'wait', 'bite', 'fight', 'caught', 'show']
const sizes = (p) => p.cm + ' cm · ' + p.kg.toLocaleString('vi-VN', { minimumFractionDigits: 2 }) + ' kg'

export function openCamp(view, pet, diary, bagUI, exit, town, phone) {
  const plaza = town?.plaza
  const scene = town ? view.waterfront() : view.camp()
  scene.reset()
  const root = document.createElement('div')
  root.id = 'camp'
  document.body.append(root)
  document.body.classList.add('camping')
  document.body.classList.remove('passage')
  clearInput()
  const field = town ? null : new Plaza(diary)
  if (field) field.friends = []
  const p = (plaza ?? field).hero
  if (!town) Object.assign(p, { x: 0, z: 8.22, a: PI, swim: 0, phase: 0, pace: 0 })
  const l = plaza?.fishing ?? new Angler()
  diary.attach?.(l, p)
  if (diary.held?.rod) l.rod = diary.held.rod
  const state = {
    phone,
    pet,
    hero: p,
    line: l,
    orbit: l.viewGoal ?? 0,
    pitch: town ? 1.2 : 0,
    clock: 0,
    climate: weather(0),
    modal: '',
    bag: diary,
  }
  if (town) plaza.angling = state
  let closed = false,
    carry = 0,
    drag,
    clockKey = '',
    last = '',
    record = false,
    auto = false,
    finger,
    previous = false
  root.innerHTML = `
    <div class="campTop">
      <button data-act="back" aria-label="Về sảnh">${icon(ArrowLeft)}</button>
      <div class="campTitle">${icon(town ? Waves : TentTree)}<span>${town ? l.water : 'Trại Hồ Thông'}<small id="skyName"></small></span></div>
      <button data-act="help" aria-label="Cách câu cá">${icon(HelpCircle)}</button>
    </div>
    <div id="castInfo"></div>
    <div id="castMeter">
      <div id="gaugeText"></div>
      <div id="strain"><b></b></div>
      <div id="retrieve"><b></b></div>
    </div>
    <button data-act="cancel">${icon(X)} Cất cần</button>
    <button data-act="showFish" hidden>${icon(Check)}Khoe</button>
    <button id="campCast"></button>
    <div id="campCard"></div>
    <div id="campHelpPanel" hidden></div>
  `
  const find = (s) => root.querySelector(s)
  const go = find('#campCast'),
    info = find('#castInfo'),
    meter = find('#castMeter'),
    card = find('#campCard'),
    panel = find('#campHelpPanel')
  const jump = document.getElementById('up')
  const get = (k) => find('[data-act="' + k + '"]')
  const update = (e, v) => {
    if (e.textContent !== v) e.textContent = v
  }
  const conditions = () => {
    const { period, sky } =
      (l.remote && ['wait', 'bite', 'fight', 'caught', 'show'].includes(l.state) && l.climate) ||
      state.climate
    const key = period + ':' + sky
    if (key === clockKey) return
    clockKey = key
    find('#skyName').innerHTML =
      icon([Sunrise, Sun, Sunset, Moon][period]) +
      periods[period] +
      ' · ' +
      (town && sky === 2 ? 'Tuyết nhẹ' : skies[sky])
  }
  function stop(keepWalking = false) {
    if (closed) return
    closed = true
    l.remote?.dispose()
    document.body.classList.remove('camping', 'campLock', 'campPanel', 'campRoam')
    window.removeEventListener('blur', release)
    window.removeEventListener('keyup', keyboardRelease)
    if (!keepWalking) clearInput()
    bagUI.sync(false)
    root.remove()
    exit()
  }
  function menu(type = '') {
    if (type && l.state !== 'roam' && l.state !== 'ready') return
    clearInput()
    drag = null
    auto = false
    previous = false
    state.modal = type
    if (type) {
      document.body.classList.remove('campRoam')
      bagUI.sync(false)
    }
    panel.hidden = !type
    document.body.classList.toggle('campPanel', !!type)
    if (!type) {
      panel.replaceChildren()
      last = ''
      return
    }
    if (type === 'help') {
      panel.innerHTML = `<section class="campHelp"><button data-act="close" aria-label="Đóng">${icon(X)}</button>
      <h2>Câu cá ở ${town ? l.water : 'Hồ Thông'}</h2>
      <p><b>1. Chọn chỗ.</b> ${town ? 'Di chuyển để thu dây và đổi chỗ, cần vẫn nằm trên tay. Chọn Câu cá ở vị trí mới. Vuốt để xoay góc nhìn.' : 'Vào Túi đồ (I), chọn Cầm cần. Đi bằng cần ảo hoặc WASD. Vuốt để xoay góc nhìn. Đi xuống nước để bơi ra đảo, giữ nút bơi hoặc phím cách để tăng tốc. Lên bờ hoặc đứng trên bến gỗ rồi quay mặt về chỗ muốn thả mồi.'}</p>
      <p><b>2. Ném mồi.</b> Giữ nút câu hoặc J để lấy đà, rê ngang hoặc dùng A và D để ngắm. Nhả khi vòng vàng tới chỗ muốn câu. Vòng đỏ báo vướng bờ hoặc đá. Vuốt ngoài nút câu để xem xung quanh.</p>
      <p><b>3. Giật và thu dây.</b> Khi phao chìm và hiện dấu !, giữ nút câu. Cá có thể kéo phao ra xa và giật ngang. Nhả khi kim vào vùng vàng, rồi giữ lại khi cá dịu xuống. Dây đứt nếu quá căng, cá tuột nếu chùng quá lâu.</p>
      <p><b>4. Tìm cá quý.</b> Thả phao ở nhiều vùng nước khác nhau. Mỗi con câu được sẽ vào Túi đồ. Chọn một con rồi bấm Khoe để mang đi. ${town ? 'Túi đồ dùng chung với Trại Hồ Thông.' : 'Mỗi ngày ở hồ dài 3 phút.'} ${l.remote ? 'Sổ cá online lưu theo tài khoản. Sổ cũ vẫn được giữ trên thiết bị.' : 'Kỷ lục được lưu trên trình duyệt này.'}</p>
      <button data-act="close" class="sunny">Đã hiểu</button></section>`
      return
    }
  }
  function cancel(store = false) {
    if (state.modal) return menu()
    if (store) diary.putAway()
    if (town) return stop()
    l.remote?.cancel()
    if (l.state !== 'roam') l.cancel()
    auto = false
  }
  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act
    if (!act) return
    sound('click')
    if (act === 'back') stop()
    else if (act === 'showFish' && l.state === 'show') {
      diary.show(l.remote ? l.prize : diary.catches.at(-1))
      if (town) return stop()
      l.again()
      l.set('roam')
    } else if (act === 'close' || act === 'cancel') cancel(act === 'cancel')
    else if (act === 'help') menu('help')
  }
  function press() {
    if (state.modal) return
    if (l.state === 'show') {
      l.again()
      if (!town) l.set('roam')
      drag = null
      return
    }
    if (l.state === 'roam' && (auto || !bank(p))) {
      auto = auto ? false : approach(p)
      return
    }
    if (!p.on || !diary.held?.rod || p.dance || p.flip) return
    l.rod = diary.held.rod
    if (l.remote) l.remote.press()
    else l.down(p)
  }
  function release() {
    if (l.state === 'aim') p.a = l.angle
    if (l.remote) l.remote.release()
    else l.up(p, state.climate)
    finger = undefined
  }
  go.onpointerdown = (e) => {
    if (finger != null) return
    e.preventDefault()
    finger = e.pointerId
    go.setPointerCapture(finger)
    go.dataset.start = e.clientX
    press()
  }
  go.onpointermove = (e) => {
    if (finger === e.pointerId && l.state === 'aim')
      l.angle = l.heading - max(-1.34, min(1.34, (e.clientX - Number(go.dataset.start)) * 0.009))
  }
  go.onpointerup = (e) => {
    if (e.pointerId === finger) release()
  }
  go.onpointercancel = go.onlostpointercapture = (e) => {
    if (e.pointerId !== finger) return
    if (l.state === 'aim') cancel()
    release()
  }
  function keyboardRelease(event) {
    if (event.code === finger) release()
  }
  if (l.remote) {
    window.addEventListener('keyup', keyboardRelease)
    l.remote.signal = (stage) => {
      if (stage === 'bite') sound('bite')
      if (!closed && !state.modal) paint()
    }
  }
  window.addEventListener('blur', release)
  root.onpointerdown = (e) => {
    if (drag || e.target.closest('button,section')) return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: state.orbit,
      pitch: state.pitch,
      close: state.closeOrbit || 0,
    }
    root.setPointerCapture(e.pointerId)
  }
  root.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const x = ((e.clientX - drag.x) * 4.38) / innerWidth
    if (state.modal) return
    if (l.state === 'show') state.closeOrbit = drag.close - x
    else {
      state.orbit = drag.yaw - x
      state.pitch = min(5, max(-2.55, drag.pitch + ((e.clientY - drag.y) * 8) / innerHeight))
      if (plaza) {
        l.manual = true
        plaza.orbit = state.orbit
        plaza.pitchGoal = min(0.51, max(-0.14, state.pitch * 0.19))
      }
    }
  }
  root.onlostpointercapture = root.onpointercancel = (e) => {
    if (e.pointerId === drag?.id) drag = null
  }
  function key(code) {
    if (code === 'Escape') {
      if (state.modal || l.state !== 'roam' || auto) cancel()
      else stop()
      return true
    }
    if (state.modal) return true
    if (l.remote && (code === 'KeyJ' || code === 'KeyF')) {
      if (finger == null && !go.hidden && !go.disabled) {
        finger = code
        press()
      }
      return true
    }
    if (code === 'KeyH') menu('help')
    else if (code === 'KeyX') cancel(true)
    else return false
    return true
  }
  function paint() {
    const h = l.state,
      free = h === 'roam',
      near = !auto && l.waters.bank(p) && p.on && !p.swim,
      aim = h === 'aim',
      fight = h === 'fight',
      show = h === 'show'
    const hasRod = !!diary.held?.rod
    const showing = !!diary.held?.prize
    const roaming = !town && free && !state.modal
    document.body.classList.toggle('campRoam', roaming)
    bagUI.sync(roaming)
    if (roaming) {
      const dance = document.getElementById('dance')
      const performing = !!p.dance
      const label = performing ? 'Dừng' : 'Nhảy múa'
      const freeHands = !diary.held && !p.swim && !auto
      dance.hidden = !performing && !freeHands
      dance.disabled = !performing && !field.canDance()
      if (dance.getAttribute('aria-pressed') !== String(performing)) {
        dance.setAttribute('aria-pressed', String(performing))
        dance.setAttribute('aria-label', label)
        update(dance.querySelector('span'), label)
      }
      document.getElementById('strike').hidden = !freeHands
    }
    conditions()
    // The trophy and its label must always refer to the same catch.
    const id = show
      ? l.prize
      : h +
        near +
        !!auto +
        !!p.on +
        (p.swim > 0.2) +
        (l.held ? 'hold' : '') +
        hasRod +
        showing +
        !!p.dance +
        !!p.flip
    if (last !== id) {
      last = id
      root.dataset.stage = h
      const jumpLabel = jump?.querySelector('span')
      if (jumpLabel) {
        update(jumpLabel, p.swim > 0.2 ? 'Bơi nhanh' : 'Nhảy')
        jump.setAttribute('aria-label', jumpLabel.textContent)
      }
      document.body.classList.toggle('campLock', aim || show || h === 'caught')
      get('help').hidden = h !== 'ready'
      go.hidden =
        free &&
        !auto &&
        (!(hasRod || p.swim) || (showing && !p.swim) || (!p.on && !p.swim) || !!p.dance || !!p.flip)
      get('showFish').hidden = !show
      get('cancel').hidden = free || show || h === 'stow' || h === 'miss' || h === 'caught'
      meter.hidden = !aim && !fight
      find('#retrieve').hidden = !fight
      info.hidden = show || h === 'stow' || aim || fight || (free && showing)
      go.disabled = ['stow', 'miss', 'caught', 'ground'].includes(h)
      go.innerHTML =
        icon(!near && free ? (p.swim > 0.2 ? Waves : Footprints) : show ? Check : FishingRod) +
        (!near && free
          ? auto
            ? 'Dừng lại'
            : 'Tới bờ'
          : free
            ? 'Câu cá'
            : fight && l.held
              ? 'Đang thu'
              : h === 'ready'
                ? 'Giữ để ném'
                : h === 'ground'
                  ? 'Đang ném…'
                  : labels[states.indexOf(h)] || 'Đang thu…')
      card.hidden = !show
      if (show) {
        const { fish } = l.prize
        card.innerHTML =
          '<small style="color:' +
          gradeInks[fish.grade] +
          '">' +
          grades[fish.grade] +
          (record ? ' · Kỷ lục mới' : '') +
          '</small><strong>' +
          fish.name +
          '</strong><b>' +
          sizes(l.prize) +
          '</b>'
      }
    }
    if (free || h === 'ready') {
      const island = !town && islands.find(([x, z, w]) => hypot(p.x - x, p.z - z) < w + 1.2)
      update(
        info,
        auto
          ? 'Đang tới bờ…'
          : !hasRod && !p.swim
            ? 'Mở Túi đồ để cầm cần'
            : near
              ? island
                ? island[4] + ' · Giữ để ném'
                : 'Giữ để ném · Rê ngang để ngắm'
              : p.swim > 0.2
                ? 'Bơi lên bờ hoặc ra đảo để câu'
                : island
                  ? island[4] + ' · Tiến ra mép nước'
                  : 'Ra bến gỗ hoặc bơi đến các đảo'
      )
    }
    if (aim || fight) {
      const mark = aim ? l.waters.target(p, l.angle, l.power, l.rod) : l.mark
      const k = fight ? (l.remote?.tension ?? l.strain) : l.power
      const warn = k > 0.72
      update(
        find('#gaugeText'),
        aim
          ? mark
            ? (mark.water ?? biomes[mark.area]) + ' · ' + mark.span.toFixed(1) + ' m'
            : 'Vướng bờ hoặc đá · Đổi hướng'
          : (warn
              ? 'Nhả tay!'
              : l.slack
                ? 'Thu ngay!'
                : l.pull > 0.57
                  ? 'Cá đang vùng!'
                  : l.held
                    ? 'Đang thu'
                    : 'Giữ để thu') +
              ' · ' +
              hypot(l.bob.span, l.bob.side).toFixed(1) +
              ' m'
      )
      find('#strain b').style.left = pct(k)
      find('#retrieve b').style.width = pct(l.progress)
      meter.classList.toggle('danger', fight && (warn || l.slack > 0))
    } else if (h === 'ground') update(info, 'Mồi đang bay…')
    else if (h === 'wait')
      update(
        info,
        l.time < 1.43 ? 'Đang thả mồi' : (l.mark.water ?? biomes[l.mark.area]) + ' · Chờ phao chìm'
      )
    else if (h === 'bite') update(info, '!  Cá cắn câu')
    else if (h === 'miss') update(info, l.note)
    else if (h === 'caught') update(info, 'Câu được rồi!')
  }
  function move(k, dt) {
    const free = l.state === 'roam' || l.state === 'stow'
    if (k.x || k.z || k.jump) auto = false
    if (field) {
      if (!free || p.swim || diary.held || phone?.mode || auto) {
        if (p.dance || p.punch || p.flip) {
          interrupt(p)
          p.dance = null
        }
        field.spar({}, dt)
      } else field.spar(k, dt)
      if (field.sound) {
        sound(field.sound)
        field.sound = null
      }
    }
    let x = k.x * cos(state.orbit) + k.z * sin(state.orbit),
      z = k.z * cos(state.orbit) - k.x * sin(state.orbit)
    if (auto) {
      const dx = auto.x - p.x,
        dz = auto.z - p.z
      const dist = hypot(dx, dz)
      if (dist < 0.14) {
        if (auto.a != null) p.a = auto.a
        p.vx = p.vz = x = z = 0
        auto = auto.next || false
      } else {
        x = dx / max(1, dist)
        z = dz / max(1, dist)
      }
    }
    if (!free) {
      x = z = p.vx = p.vz = 0
      if (l.state === 'aim') l.angle = max(l.heading - 1.35, min(l.heading + 1.35, l.angle - dt * k.x * 1.62))
    }
    if (town) {
      town.step(dt)
      return
    }
    const u = hypot(x, z),
      speed =
        ((k.sprint || k.dash || (p.swim > 0.2 && k.jump) ? 9.25 : 6.37) * (1 - 0.36 * p.swim)) / max(1, u)
    const f = 1 - Math.exp(-dt * 16)
    p.vx += (x * speed - p.vx) * f
    p.vz += (z * speed - p.vz) * f
    const ox = p.x,
      oz = p.z
    if (passable(ox + p.vx * dt, oz)) p.x += p.vx * dt
    if (passable(p.x, oz + p.vz * dt)) p.z += p.vz * dt
    if (auto && u > 0 && p.x === ox && p.z === oz) auto = false
    p.sprinting = k.sprint || k.dash
    const turn = free && !p.dance && !p.flip && u > 0.032 ? Math.atan2(x, z) - p.a : 0
    p.a = free ? p.a + Math.atan2(sin(turn), cos(turn)) * f : l.angle
    const d = pier(p.x, p.z) ? -1 : depth(p.x, p.z)
    const water = max(0, min(1, d / 0.94))
    const blend = p.y > 0.05 ? 0 : water
    p.swim += (blend - p.swim) * f
    if (p.swim < 0.002) p.swim = 0
    p.pace += (min(1, hypot(p.x - ox, p.z - oz) / (dt * 4)) - p.pace) * f
    p.phase += dt * (2.65 + p.pace * (k.jump ? 6.39 : 4))
    if (k.jump && free && !p.flip && p.on && !p.cool) {
      p.vy = 7.2
      p.on = false
      p.cool = 0.96
      sound('jump')
    }
    p.cool = max(0, (p.cool || 0) - dt)
    p.vy -= dt * 21
    const surface =
      -0.139 * max(0, min(1, (d + 0.18) / 0.18)) + p.swim * (-1.934 + 0.063 * sin(state.clock * 3.5))
    p.y = max(surface, p.y + p.vy * dt)
    p.on = water === 0 && p.swim < 0.04 && p.y <= 0
    if (p.y <= surface) p.vy = 0
    gait(p, p.x - ox, p.z - oz, dt, 1.092)
  }
  function step(input, t, elapsed) {
    if (closed) return
    if (!state.modal) {
      // When the player walks away, reel in the line, not the equipment.
      if (
        (input.x || input.z || input.jump) &&
        !['roam', 'aim', 'show', 'caught', 'stow'].includes(l.state)
      ) {
        if (town) return stop(true)
        l.remote?.cancel()
        l.cancel()
      }
      if (input.hit && !previous && !go.hidden && (l.state !== 'roam' || diary.held?.rod)) press()
      if (!input.hit && previous) release()
      previous = input.hit
      const command = { ...input }
      carry += elapsed
      const dt = 1 / 90
      while (carry >= dt) {
        state.clock += dt
        state.climate = town ? townClimate(t, plaza.dayMode, plaza.winter) : weather(state.clock)
        const h = l.state
        move(command, dt)
        command.tap = false
        if (!town) l.tick(dt)
        carry -= dt
        if (h !== l.state) {
          if (l.state === 'show') {
            state.closeOrbit = 0
            drag = null
          }
          if (l.state === 'bite') sound('bite')
          if (l.state === 'miss') sound('miss')
          if (l.state === 'caught') {
            record = l.remote ? l.record : diary.land(l.prize)
            sound('goal')
          }
        }
      }
      paint()
    }
    if (town) town.draw(t, elapsed)
    else scene.draw(state, t, elapsed)
  }
  paint()
  return {
    step,
    key,
    lake: !town,
    get yaw() {
      return state.orbit
    },
    hero: p,
    get roaming() {
      return !town && !state.modal && l.state === 'roam'
    },
    setPet(id) {
      state.pet = id
    },
    redraw(t) {
      scene.draw(state, t, 0)
    },
    stop,
    help: () => menu('help'),
    walkTo(x, z, a) {
      const path = lakeRoute(p, x, z, a)
      auto = path.reduceRight((next, target) => ({ ...target, next }), false)
      p.dance = null
    },
    dance() {
      if (!this.roaming || !field || (diary.held && !p.dance)) return
      field.viewAngle = state.orbit
      field.dance()
    },
    phoneArea: () =>
      !town && !state.modal && l.state === 'roam'
        ? {
            zone: 'lake',
            hero: p,
            yaw: state.orbit,
            stop() {
              auto = false
              p.dance = null
              interrupt(p)
              p.vx = p.vz = 0
            },
          }
        : null,
  }
}
