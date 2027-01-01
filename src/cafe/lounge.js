import { plateArt } from '../plate-art.js'
import {
  createElement,
  Crown,
  ArrowUpDown,
  LogOut,
  Armchair,
  HelpCircle,
  DoorOpen,
  Heart,
  Flower2,
  Grid2x2,
  ChevronLeft,
  X,
  Play,
  Bot,
  UserRound,
  ArrowDown,
  ScanEye,
  Eye,
  Bomb,
  Banana,
  Gem,
  CakeSlice,
  Crosshair,
  Magnet,
  Timer,
  LockKeyhole,
  Shuffle,
  ArrowUpToLine,
  ArrowDownToLine,
} from 'lucide'
import { sound, paperSound } from '../effects.js'
import { indoorActions } from '../indoor.js'
import { clearInput } from '../input.js'
import { pageSize } from './deal.js'
import { connect, preview, tableClock } from './connection.js'
import { dist, collide, route, layout, nearest } from './plan.js'
import { dragOrbit } from './orbit.js'
import { atTable, canPay, stakes, toys, canThrow, throwInterval } from './room.js'
import {
  games,
  accepts,
  beats,
  suggestion,
  points,
  face,
  colors,
  hues,
  symbols,
  catFace,
  catFaces,
  bombFace,
} from './cards.js'
import { theatre } from './theatre.js'
import { canTargetCat, mustChallenge, survivors, wireColors, wireDelay, blastDelay } from './survival.js'
import './lounge.css'

const toyIcons = { bomb: Bomb, banana: Banana, stone: Gem, pie: CakeSlice }
const icons = new Map()
function icon(shape) {
  if (!icons.has(shape)) icons.set(shape, createElement(shape).outerHTML)
  return icons.get(shape)
}
const btn = (id, title, kind = '', disabled = false) =>
  '<button type="button" class="mayBtn ' +
  kind +
  '" data-may="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  title +
  '</button>'
const round = (id, text, shape) =>
  '<button type="button" class="mayCircle" data-may="' +
  id +
  '" aria-label="' +
  text +
  '" title="' +
  text +
  '">' +
  icon(shape) +
  '</button>'
const cap = (t) => games[t?.game]?.max || 0
const full = (t) => t?.seats.length >= cap(t)
const title = (t) => games[t?.game]?.title || 'Chọn trò'
const badge = (t) =>
  t ? (t.game ? title(t) + ' · ' + t.seats.length + '/' + cap(t) : 'Đang chọn trò') : 'Bàn trống'
const coin = (amount) => '<span class="mayCoin">★</span> ' + amount
const turnCommands = new Set(['play', 'pass', 'draw', 'challenge', 'give', 'defuse', 'bury'])
const isTurn = (cmd) => turnCommands.has(cmd.type)
const hints = {
  bluff:
    'Mỗi vòng có một bài chủ. Bộ 20 lá gồm 6 Mặt trời, 6 Mặt trăng, 6 Ngôi sao và 2 Phép thuật thay được mọi chủ. Chọn 1–3 lá bất kỳ để úp xuống, coi như tất cả đều là bài chủ. Bạn có thể đánh thật hoặc nói dối.',
  cats: 'Trụ lại cuối cùng để thắng. Mỗi người có 4 lá hành động và 1 Gỡ bom. Bạn được đánh từng lá tùy ý trước khi rút. Hết bài trên tay vẫn phải rút. Số bom ban đầu ít hơn số người một quả.',
  uno: 'Đánh cùng màu hoặc cùng ký hiệu. Có thể chọn nhiều lá giống số hoặc ký hiệu, lá cuối quyết định màu. ✦ và +4 cho chọn màu. +2 và +4 cộng dồn. ⚡ phạt rút 3. Dùng ◌ để tàng hình chuyển phạt, hoặc ↺ để đảo chiều. Nếu chưa bị phạt, ◌ bỏ qua người kế tiếp. Rút bài sẽ kết thúc lượt. Còn một lá sẽ tự hô UNO!',
  tien: 'Đánh hết 13 lá trước để thắng. Ván mở bằng lá nhỏ nhất đã chia. Chặn bằng bộ cùng kiểu lớn hơn. Sảnh từ ba lá, không chứa 2. Ba đôi thông chặt một 2, tứ quý chặt cả đôi 2, bốn đôi thông chặt tứ quý. Bỏ lượt phải chờ vòng mới.',
  xi: 'Rút thêm hoặc dằn từ 16 điểm, nhà cái từ 15. Quá 21 là quắc. Xì bàng, xì dách và ngũ linh thắng điểm thường. Mỗi người so riêng với nhà cái. Bài được lật khi nhà cái kết thúc lượt. Ghế nhà cái luân phiên theo ván.',
}
const setHTML = (el, s) => {
  if (el.lastHtml !== s) {
    el.innerHTML = s
    el.lastHtml = s
  }
}

export function openCafe(view, pet, outfit, exit, presence, floor = 1) {
  const root = document.createElement('div')
  root.id = 'may'
  root.classList.toggle('vip', floor === 2)
  root.innerHTML =
    '<button id="mayLift" data-may="lift" hidden></button><div id="mayCurtain"></div><div id="mayTags"></div><div id="mayGames"></div><div id="mayStage"></div><div id="mayTop"></div><div id="mayNote"></div><div id="mayStatus"></div><div id="mayBottom"></div><div id="maySheet" hidden></div>'
  document.body.append(root)
  const get = (id) => root.querySelector('#may' + id)
  const top = get('Top'),
    bottom = get('Bottom'),
    tags = get('Tags'),
    sheet = get('Sheet'),
    buttons = get('Games'),
    note = get('Note'),
    status = get('Status')
  const me = { x: 0, z: 14.94, a: Math.PI, y: 0, pet, ...outfit }
  let state,
    idx = -1,
    watch = -1,
    near = -1,
    game,
    stake = 10,
    modal = '',
    selected = [],
    expires = 0,
    page = 0,
    confirmed
  const pending = []
  const clock = tableClock()
  let angle = 0,
    tilt = 0,
    door = 1,
    entry = 0,
    leaving = false,
    closed = false,
    walking = [],
    destination = -1,
    notice = ''
  const scene = view.cafe()
  scene.reset()
  const effects = theatre(get('Stage'), scene.image)
  let aiming = false,
    orbit = { yaw: 0, pitch: 0 },
    prankTarget
  function resetOrbit() {
    orbit = { yaw: 0, pitch: 0 }
    drag = null
  }
  let drag,
    playback = 0
  const labels = new Map(),
    visible = new Set()
  document.body.classList.remove('passage')
  document.body.classList.add('mayRoom')
  clearInput()
  function table() {
    return state?.tables[idx]
  }
  function seat() {
    return table()?.seats.find((p) => p.id === state.id)
  }
  function now() {
    return clock.read()
  }
  function tell(s) {
    notice = s
    expires = now() + 2400
  }
  function show(m = '') {
    if (aiming) {
      aiming = false
      resetOrbit()
    }
    modal = m
    clearInput()
    draw()
  }
  function command(type, props = {}) {
    if (!confirmed || closed || pending.length >= 10) return
    if (pending.some((c) => isTurn(c) || c.type === 'start')) return
    if (type === 'start') paperSound('shuffle')
    pending.push(clock.intent(type, { stamp: table()?.stamp, ...props }))
    if (!reconcile()) return
    if (pending.length === 1) channel.send(pending[0])
  }
  function receive(next, cmd, rtt) {
    if (closed) return
    confirmed = next
    clock.sync(next, rtt)
    me.id = next.id
    if (cmd.type !== 'sync') pending.shift()
    if (next.error) pending.length = 0
    reconcile()
    if (next.error) tell(next.error)
    if (pending.length && cmd.type !== 'sync') channel.send(pending[0])
  }
  function reconcile() {
    const old = table(),
      last = idx
    let error
    try {
      state = preview(confirmed, me, pending, now())
    } catch (e) {
      error = e.message
      pending.length = 0
      state = confirmed
    }
    idx = atTable(state.tables, state.id)
    // A restored seat skips the entrance walk, which otherwise blocks dragging
    // and tapping characters until the player stands up.
    if (idx >= 0 && entry < 1) {
      entry = 1
      door = 0
      me.z = 11.83
    }
    if (last !== idx || (watch >= 0 && !state.tables[watch])) {
      watch = -1
      aiming = false
      resetOrbit()
      clearInput()
      angle = tilt = me.look = me.tilt = 0
      drag = null
      walking = []
      destination = -1
      game = null
      modal = ''
      expires = 0
      sound('bell')
    }
    const t = table()
    const wasOut = old?.seats.find((p) => p.id === state.id)?.out
    if (!!seat()?.out !== !!wasOut) {
      resetOrbit()
      if (seat()?.out) angle = tilt = me.look = me.tilt = 0
    }
    if (
      modal === 'prank' &&
      (!canThrow(t, seat()) ||
        !canThrow(
          t,
          t?.seats.find((p) => p.id === prankTarget)
        ))
    )
      modal = ''
    if (t?.stamp !== old?.stamp || t?.phase !== old?.phase) {
      if (aiming) {
        aiming = false
        drag = null
      }
      if (t?.phase === 'end' && old?.phase !== 'end') sound('goal')
      else if (t?.turn === state.id && old?.turn !== state.id) sound('count')
      selected = []
      if (t?.phase !== old?.phase) page = 0
      else page = Math.min(page, Math.max(0, Math.ceil((seat()?.count || 0) / pageSize(t.game)) - 1))
      if (
        modal !== 'help' &&
        modal !== 'confirm' &&
        modal !== 'prank' &&
        !(modal === 'bet' && t?.phase === 'choose')
      )
        modal = ''
      if ((t?.peek || t?.oracle) && !modal) modal = 'peek'
      if (t?.stage === 'fuse' && t.turn === state.id && modal === 'help') modal = ''
      if (t?.phase === 'play' && t.stage === 'bury' && t.turn === state.id) {
        modal = 'bury'
        drag = null
        clearInput()
      }
      if (t?.stage === 'wire') angle = tilt = 0
      if (t?.phase === 'starting') angle = tilt = 0
    }
    draw()
    if (error) tell(error)
    return !error
  }
  let riding = 0,
    toLift = false
  const actions = indoorActions({
    phone: presence,
    collide,
    zone: () => 'casino' + floor,
    yaw: () => angle,
    roaming: () => !closed && !leaving && !riding && entry >= 1 && idx < 0 && watch < 0 && !modal,
    cancel: () => {
      walking = []
      destination = -1
      toLift = false
      draw()
    },
  })
  const hero = actions.hero
  function joinFloor() {
    return connect(
      me,
      receive,
      (msg, failed) => {
        if (failed && pending.length) {
          pending.length = 0
          reconcile()
        }
        status.textContent = msg
      },
      floor,
      presence?.tableLink,
      presence?.devToken
    )
  }
  // Keep the first table sync out of the GPU upload. The first frame can
  // already draw the room and our arrival without any remote visitors.
  let channel
  function arrive() {
    if (!closed) channel ??= joinFloor()
  }
  function lift() {
    if (
      closed ||
      leaving ||
      entry < 1 ||
      idx >= 0 ||
      watch >= 0 ||
      modal ||
      riding ||
      !state ||
      pending.length
    )
      return
    clearInput()
    destination = -1
    walking = route(me, { x: 0, z: -10.89 })
    toLift = !!walking.length
    angle = tilt = 0
    draw()
  }
  function elevator(dt) {
    const last = riding
    riding += dt
    if (last < 0.57 && riding >= 0.57) {
      channel.close()
      floor = 3 - floor
      root.classList.toggle('vip', floor === 2)
      near = -1
      state = confirmed = undefined
      pending.length = 0
      labels.forEach((el) => (el.hidden = true))
      me.a = 0
      angle = Math.PI
      scene.reset()
      channel = joinFloor()
      sound('go')
    }
    if (riding >= 1.22) {
      riding = 0
      root.classList.remove('riding')
      clearInput()
      draw()
    }
  }
  function finish() {
    if (closed) return
    closed = true
    channel?.close()
    root.remove()
    document.body.classList.remove('mayRoom', 'mayFixed')
    exit()
  }
  function visit(i) {
    if (!state || idx >= 0 || i < 0 || leaving || entry < 1) return
    toLift = false
    const t = state.tables[i]
    if (dist(me, layout[i]) > 5.48) {
      walking = route(me, layout[i], true)
      destination = i
      if (!walking.length) tell('Hãy đến gần bàn hơn')
      return
    }
    walking = []
    destination = -1
    near = i
    if (!t) command('sit', { table: i })
    else if (!t.game || full(t)) tell(t.game ? 'Bàn đã đủ người' : 'Chủ bàn đang chọn trò')
    else command('join', { game: t.game, stake: t.stake, table: i })
  }
  function askExit() {
    if (watch >= 0) {
      watch = -1
      angle = tilt = 0
      clearInput()
      draw()
    } else if (idx >= 0) {
      if (table().phase === 'play' && !seat().wait && !seat().out) show('confirm')
      else command('leave')
    } else {
      toLift = false
      clearInput()
      leaving = true
      destination = -1
      draw()
      walking = route(me, { x: 0, z: 12.5 })
      if (!walking.length) walking = [{ x: 0, z: 12.5 }]
    }
  }
  function labelsFor(p, at, t, i, overview = false, plate) {
    if (p && p.id === state?.id) return
    const player = p && !p.bot
    const watchingRoom = idx < 0 && watch < 0
    if (aiming && !canTargetCat(aiming, state.id, p)) return
    if (watch >= 0 && (i !== watch || !p)) return
    // Leave space for the turn clock as the far player's head bobs.
    if (aiming && overview) at.y = Math.max(at.y, 62)
    if (!at.visible || at.x < 8 || at.x > innerWidth - 8 || at.y < 58 || at.y > innerHeight - 70) return
    const margin = overview ? 35 : t?.game === 'bluff' && !p ? 92 : t?.game ? 69 : 34
    at.x = Math.min(innerWidth - margin, Math.max(margin, at.x))
    if (p && idx >= 0 && i >= 0 && i !== idx) return
    const key = p?.id ?? i
    let el = labels.get(key)
    if (!el) {
      el = document.createElement(p ? 'div' : 'button')
      if (!p) el.dataset.may = 'table-' + i
      labels.set(key, el)
      tags.append(el)
    }
    const wave = t?.wave?.id === p?.id && t?.wave && now() - t.wave.at < 1450
    const event = p && t?.event?.id === p.id && now() - t.event.at < 1650
    const turn = p && p.id === t?.turn
    if (!player && !event && !wave) {
      if (p && i >= 0 && idx < 0 && watch < 0) return
    }
    if (t?.game === 'bluff' && t.stage === 'pause' && now() - t.event.at < blastDelay && p?.id === t.event.id)
      return
    if (!overview && p && idx >= 0 && at.y < (innerHeight < 520 ? 68 : 141)) return
    visible.add(key)
    el.className = 'mayTag ' + (p ? 'guest' : 'desk ' + (t?.game || '')) + (turn ? ' current' : '')
    if (player) {
      el.classList.add('playerPlate')
      if (i >= 0) el.classList.add('seatedPlate')
    }
    if (overview) {
      el.classList.add('orbitTag')
      if (aiming) el.classList.add('aimTag')
      if (aiming) el.dataset.may = 'aim-' + p.chair
      else delete el.dataset.may
    } else delete el.dataset.may
    const waveIcon = wave ? (t.wave.icon === 'heart' ? '♥ ' : '🌸 ') : ''
    const info =
      p && !overview
        ? [
            p.away && 'Máy đánh thay',
            t?.dealer === p.id && 'Cái',
            t?.phase === 'play' &&
              (p.wait
                ? 'Chờ'
                : p.out
                  ? 'Đã loại'
                  : p.passed
                    ? 'Bỏ lượt'
                    : p.done
                      ? 'Dằn'
                      : p.count + ' lá' + (p.cut ? ' · ' + (wireColors.length - p.cut.length) + ' dây' : '')),
          ]
            .filter(Boolean)
            .join(' · ')
        : ''
    const target = aiming && overview ? icon(aiming === 'steal' ? Magnet : Crosshair) : ''
    const short = overview && !aiming && t.phase === 'play' ? (p.out ? 'Loại' : p.wait ? 'Chờ' : p.count) : ''
    const bubble =
      event && !overview ? '<b class="mayBubble ' + t.event.kind + '">' + t.event.message + '</b>' : ''
    let words
    if (player) {
      const current = plate ?? { name: p.name }
      if (el.plate !== current) {
        el.art = plateArt(current)
        el.plate = current
      }
      const detail = target || (overview ? short : waveIcon + (watchingRoom ? '' : info))
      words = el.art + (detail !== '' ? '<span class="seatDetail">' + detail + '</span>' : '')
    } else if (p) {
      words = overview
        ? target + p.name.split(' ')[0] + (short !== '' ? ' · ' + short : '')
        : waveIcon + p.name + (info ? ' · ' + info : '')
    } else words = 'Bàn ' + (i + 1) + (t ? ' · ' + badge(t) : '')
    setHTML(el, bubble + words)
    el.style.transform = 'translate(-50%,-100%) translate(' + at.x + 'px,' + at.y + 'px)'
    el.hidden = false
  }
  function gameButton(game, a, b) {
    const button = buttons.querySelector('[data-may="pick-' + game + '"]')
    if (!button) return
    Object.assign(button.style, {
      left: a.x + 'px',
      top: a.y + 'px',
      width: b.x - a.x + 'px',
      height: b.y - a.y + 'px',
    })
  }
  function chooseCard(c) {
    if (
      table()?.phase !== 'play' ||
      seat()?.wait ||
      seat()?.out ||
      (table()?.stage && !['play', 'give'].includes(table().stage)) ||
      pending.some(isTurn)
    )
      return
    paperSound('pick')
    if (selected.includes(c)) selected = selected.filter((k) => k !== c)
    else if (table().game === 'cats') selected = [c]
    else if (table().game === 'bluff' && selected.length === 3) tell('Mỗi lượt được úp tối đa 3 lá')
    else if (
      table().game === 'uno' &&
      selected.length &&
      face(selected[0], 'uno').value !== face(c, 'uno').value
    )
      selected = [c]
    else selected.push(c)
  }
  function tapPlayer(id) {
    const t = table(),
      p = t?.seats.find((q) => q.id === id)
    if (!p || p.wait || p.out) return
    if (aiming) {
      if (
        t.turn === state.id &&
        t.stage === 'play' &&
        catFace(selected[0])?.key === aiming &&
        canTargetCat(aiming, state.id, p) &&
        !pending.some(isTurn)
      )
        command('play', { cards: selected, target: id })
      return
    }
    if (id === state.id || !canThrow(t, seat()) || !canThrow(t, p) || pending.some(isTurn)) return
    const last = t.pranks?.find((e) => e.id === state.id)
    const remaining = last && throwInterval - now() + (last.serverAt ?? last.at)
    if (remaining > 0) return tell('Chờ ' + Math.ceil(remaining / 1000) + ' giây để ném tiếp')
    prankTarget = id
    show('prank')
  }
  function play() {
    const key = table().game === 'cats' && catFace(selected[0])?.key
    if (key === 'pan' || key === 'steal') {
      aiming = key
      resetOrbit()
      clearInput()
    } else if (key === 'swap') show('target')
    else if (table().game === 'uno' && face(selected.at(-1), 'uno').hue === -1) show('color')
    else command('play', { cards: selected })
  }
  function action(key) {
    if (riding) return
    if (key === 'lift') return lift()
    const [type, n] = key.split('-')
    const t = table()
    switch (type) {
      case 'exit':
        askExit()
        break
      case 'watch': {
        if (idx >= 0 || !state.tables[near]?.game) return
        modal = ''
        const c = layout[near]
        watch = near
        resetOrbit()
        walking = []
        destination = -1
        angle = Math.atan2(me.x - c.x, me.z - c.z)
        clearInput()
        break
      }
      case 'leave':
        command('leave')
        break
      case 'aim':
        if (aiming) tapPlayer(t.seats.find((p) => p.chair === +n)?.id)
        break
      case 'throw':
        if (modal === 'prank') {
          modal = ''
          command('prank', { target: prankTarget, item: n, round: t.round })
        }
        break
      case 'cancel':
        if (aiming) {
          aiming = false
          resetOrbit()
        }
        modal = ''
        break
      case 'table':
        visit(+n)
        break
      case 'list':
        show('list')
        break
      case 'go':
        modal = ''
        walking = route(me, layout[+n], true)
        destination = +n
        break
      case 'pick':
        sound('click')
        game = n
        show('bet')
        break
      case 'stake':
        sound('click')
        stake = +n
        break
      case 'create':
        command('create', { game, stake })
        break
      case 'start':
      case 'bot':
      case 'draw':
      case 'pass':
      case 'challenge':
      case 'defuse':
        command(type)
        break
      case 'give':
        command('give', { card: selected[0] })
        break
      case 'depth':
        if (modal === 'bury' && t?.stage === 'bury' && t.turn === state.id)
          command('bury', { position: n === 'top' ? 1 : n === 'bottom' ? t.stock + 1 : Number(n) })
        break
      case 'bury':
      case 'peek':
        show(type)
        break
      case 'target':
        command('play', { cards: selected, target: t.seats.find((p) => p.chair === +n)?.id })
        break
      case 'play':
        play()
        break
      case 'color':
        command('play', { cards: selected, hue: +n })
        break
      case 'card':
        chooseCard(+n)
        break
      case 'help':
        show('help')
        break
      case 'flower':
      case 'heart':
        command('wave', { icon: type })
        break
      case 'hint':
        selected = suggestion(seat().hand, t.pile, t.opening) || []
        if (!selected.length) tell('Không thể chặn • Bỏ lượt')
        break
      case 'page':
        page = (page + 1) % Math.ceil(seat().count / pageSize(t.game))
        break
      case 'reset':
        resetOrbit()
        angle = tilt = 0
        break
    }
    draw()
  }
  // On touch screens the synthetic click may land on the sheet just
  // opened by pointerup. Only a new gesture may choose or dismiss it.
  let openedOnRelease = false
  root.addEventListener('click', (e) => {
    if (openedOnRelease && e.detail > 0) return
    const b = e.target.closest('[data-may]')
    if (b && !b.disabled) action(b.dataset.may)
    else if (e.target === sheet) show()
  })
  root.addEventListener('pointerdown', (e) => {
    openedOnRelease = false
    if (
      entry < 1 ||
      modal ||
      leaving ||
      riding ||
      e.target.closest('[data-may]') ||
      table()?.phase === 'choose' ||
      drag
    )
      return
    const around = aiming || seat()?.out || watch >= 0
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle, tilt, orbit: around ? orbit : null }
    root.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) < 7 && !drag.moved) return
    drag.moved = true
    if (drag.orbit) {
      orbit = dragOrbit(drag.orbit, dx, dy, innerWidth, innerHeight)
      return
    }
    angle = drag.angle - (dx * 3.8) / innerWidth
    if (idx >= 0) {
      angle = Math.max(-1.53, Math.min(1.53, drag.angle + (dx * 2.7) / innerWidth))
      tilt = Math.max(-0.96, Math.min(1.35, drag.tilt - (dy * 2.35) / innerHeight))
    } else {
      angle = Math.atan2(Math.sin(angle), Math.cos(angle))
      tilt = Math.min(3.05, Math.max(-1.48, drag.tilt + (dy * 3.4) / innerHeight))
    }
  })
  root.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && idx >= 0 && !modal) {
      const hit = scene.hit(e.clientX, e.clientY)
      if (!aiming && hit?.card != null && seat()?.hand?.includes(hit.card)) action('card-' + hit.card)
      else if (hit?.player != null) {
        tapPlayer(hit.player)
        openedOnRelease = modal === 'prank'
      }
    } else if (!drag.moved && idx < 0 && watch < 0) {
      const p = scene.hit(e.clientX, e.clientY)
      if (p?.i != null) visit(p.i)
      else if (p) {
        toLift = false
        if (Math.abs(p.x) < 2.7 && p.z < -9.5) lift()
        else if (Math.abs(p.x) < 2 && p.z >= 13) askExit()
        else {
          destination = -1
          walking = route(me, p)
        }
      }
    }
    drag = null
  })
  root.addEventListener('lostpointercapture', () => {
    drag = null
  })
  function key(code) {
    if (riding) return true
    if (code === 'KeyV') {
      lift()
      return true
    }
    if (code === 'Escape') {
      if (modal || aiming) show()
      else if (!leaving) askExit()
    } else if (!modal && code === 'KeyE' && idx < 0) visit(near)
    else if (!modal && code === 'KeyR') action('reset')
    else if (!modal && code === 'KeyM' && idx < 0 && watch < 0) show('list')
    else return false
    return true
  }
  function sheetHtml(t) {
    if (!modal) return ''
    const close = round('cancel', 'Đóng', X)
    let heading = '',
      body = ''
    if (modal === 'prank') {
      const target = t.seats.find((p) => p.id === prankTarget)
      heading = 'Trêu ' + target.name
      body =
        '<div class="mayToys">' +
        Object.entries(toys)
          .map(([id, title]) =>
            btn('throw-' + id, '<span>' + icon(toyIcons[id]) + '</span>' + title, 'toy ' + id)
          )
          .join('') +
        '</div>'
    } else if (modal === 'target') {
      const card = catFace(selected[0])
      heading = card.value + ' với ai?'
      body =
        '<div class="mayTargets">' +
        t.seats
          .filter((p) => canTargetCat(card.key, state.id, p))
          .map((p) =>
            btn('target-' + p.chair, icon(UserRound) + p.name + ' · ' + p.count + ' lá', 'plain wide')
          )
          .join('') +
        '</div>'
    } else if (modal === 'bury') {
      const count = t.stock + 1
      heading = 'Đặt lại Mèo nổ'
      body =
        '<div class="mayBuryInfo"><span data-face="' +
        bombFace +
        '"></span><div><b>' +
        icon(LockKeyhole) +
        'Chỉ bạn thấy vị trí</b><p>Lá số 1 sẽ được bốc tiếp theo.</p></div></div>' +
        '<div class="mayBuryQuick">' +
        btn('depth-top', icon(ArrowUpToLine) + 'Trên cùng', 'gold') +
        btn('depth-bottom', icon(ArrowDownToLine) + 'Dưới đáy', 'blue') +
        btn('depth-0', icon(Shuffle) + 'Ngẫu nhiên', 'mix') +
        '</div>' +
        '<div class="mayDepths" role="group" aria-label="Vị trí từ trên xuống">' +
        Array.from({ length: count }, (_, i) => btn('depth-' + (i + 1), i + 1, 'cream')).join('') +
        '</div><small>Hết giờ, máy sẽ đặt bom ngẫu nhiên.</small>'
    } else if (modal === 'peek' && t.oracle) {
      heading = 'Lời tiên tri'
      body =
        '<div class="mayOracle"><span data-face="108"></span><b>Bom ở lá thứ ' +
        t.oracle +
        '</b></div><p>Tính từ trên xuống · Chỉ mình bạn thấy</p>' +
        btn('cancel', 'Đã hiểu', 'gold wide')
    } else if (modal === 'peek' && t.peek) {
      heading = 'Luật xa gần · Chỉ mình bạn thấy'
      body =
        '<p>Thứ tự rút từ trái sang phải.</p><div class="mayPeek">' +
        t.peek
          .map(
            (c, i) =>
              '<div><span data-face="' + c + '"></span><b>' + (i + 1) + '. ' + catFace(c).value + '</b></div>'
          )
          .join('') +
        '</div>' +
        btn('cancel', 'Tiếp tục', 'gold wide')
    } else if (modal === 'bet') {
      heading = games[game].title + ' · Bàn ' + (idx + 1)
      body =
        '<div class="mayBet"><div><b>2–' +
        games[game].max +
        ' người</b><br>' +
        games[game].deal +
        ' lá mỗi người</div></div><h3>Chọn mức cược mỗi ván</h3><div class="mayRow">' +
        stakes.map((n) => btn('stake-' + n, coin(n), stake === n ? 'gold chosen' : 'plain')).join('') +
        '</div>' +
        (games[game].survival ? '<p>' + hints[game] + '</p>' : '') +
        '<p>Bạn có 500 xu ảo khi ngồi vào bàn. Xu chỉ dùng tại bàn này và không quy đổi ra tiền.</p>' +
        btn('create', 'Mở bàn · ' + stake + ' xu', 'gold wide')
    } else if (modal === 'list') {
      heading = floor === 1 ? 'Tầng 1 · Sảnh thường' : 'Tầng 2 · Phòng VIP'
      body =
        (state.tables[near]?.game ? btn('watch', 'Xem bàn ' + (near + 1), 'gold wide') : '') +
        '<div class="mayList">' +
        state.tables
          .map((q, i) =>
            btn(
              'go-' + i,
              '<b>Bàn ' +
                (i + 1) +
                '</b><small>' +
                badge(q) +
                '</small><small>' +
                (q?.game
                  ? full(q)
                    ? 'Đã đầy'
                    : q.stake + ' xu · ' + (q.phase === 'play' ? 'Đang chơi' : 'Chờ chơi')
                  : 'Đi đến bàn') +
                '</small>',
              q?.game || 'plain'
            )
          )
          .join('') +
        '</div>'
    } else if (modal === 'color') {
      heading = 'Chọn màu tiếp theo'
      body =
        '<div class="mayRow">' +
        colors
          .map(
            (c, i) =>
              '<button class="mayBtn" style="background:' +
              c +
              '" data-may="color-' +
              i +
              '">' +
              hues[i] +
              '</button>'
          )
          .join('') +
        '</div>'
    } else if (modal === 'confirm') {
      heading = 'Rời ván đang chơi?'
      body =
        '<p>Cược của ván này sẽ ở lại bàn. Khi ngồi lại bạn sẽ phải chờ lượt chia tiếp theo.</p><div class="mayRow">' +
        btn('cancel', 'Chơi tiếp', 'gold') +
        btn('leave', 'Rời bàn') +
        '</div>'
    } else if (modal === 'help') {
      heading = t?.game ? 'Cách chơi ' + title(t) : 'Trong Casino'
      body =
        '<p>' +
        (hints[t?.game] ||
          'Chạm vào bàn để đi tới. Khi ở gần, chạm bàn trống để ngồi, chọn trò và đặt cược. Bàn đang chơi còn ghế sẽ nhận bạn vào chờ ván sau. Vuốt nền để xoay camera.') +
        '</p>' +
        (t?.game === 'bluff'
          ? '<p><b>Nghi ngờ</b> để lật lượt úp gần nhất. Chỉ cần 1 lá sai, người vừa đánh phải cắt dây. Nếu đúng hết, bạn cắt. Hết bài thì chờ vòng sau. Người cuối còn bài phải lật.</p><p>Thú tự cắt ngẫu nhiên 1 trong 3 dây còn nguyên. Có đúng 1 dây gây nổ. Bài lật xanh là đúng, đỏ là nói dối. Dây an toàn đã cắt sẽ mất đi. Sau mỗi lần cắt, người còn lại nhận bài mới. Người trụ cuối cùng thắng cả bàn.</p>'
          : t?.game === 'cats'
            ? '<p>Gặp Mèo nổ, nhấn Gỡ trước khi ngòi cháy hết. Sau khi dùng xẻng, bạn có 5 giây để đặt lại bom. Số 1 là lá trên cùng. Hết giờ máy chọn ngẫu nhiên. Nếu không gỡ kịp, bạn bị loại. Sau khi bị loại, vuốt ngang để xoay quanh bàn, vuốt dọc để đổi độ cao.</p><p>Ra lá Úp chảo rồi chạm vào thú muốn chọn, kể cả chính bạn. Với lá Yêu cầu (nam châm), chạm vào một thú khác còn bài. Thú đó chọn một lá để đưa cho bạn.</p><p>Nhất nhận thêm một mức cược, chót mất một mức. Từ 4 người, hạng nhì được thêm nửa mức, áp chót mất nửa mức (làm tròn xuống). Các hạng khác hòa.</p><div class="mayLegend">' +
              catFaces
                .map(
                  (f) =>
                    '<div><span data-face="' +
                    catFaces.indexOf(f) * 12 +
                    '"></span><div><b>' +
                    f.value +
                    '</b><br>' +
                    f.tip +
                    '</div></div>'
                )
                .join('') +
              '</div>'
            : '') +
        '<p>Chạm vào thú khác cùng bàn để ném đồ trêu bạn. Mỗi lần ném cách nhau 4,5 giây và không ảnh hưởng ván bài.</p><p>Chạm lá bài trên tay để chọn. Vuốt để quay đầu và nhìn lên xuống. Bấm biểu tượng mắt hoặc phím R để nhìn về bàn.</p><p>Chủ bàn có thể thêm bạn máy hoặc chờ người thật rồi bấm Bắt đầu. Lượt thường kéo dài 20 giây, riêng Ăn gian nói dối là 30 giây. Khi bạn chuyển tab hoặc đóng trình duyệt giữa ván, máy đánh thay đến khi bạn trở lại. Hết ván, ghế trống được trả lại cho bàn. Xì dách so với nhà cái, Mèo nổ tính theo hạng, các trò còn lại người thắng nhận tổng cược.</p><p>500 xu ảo mỗi lần ngồi, không quy đổi. Bài riêng chỉ mình bạn thấy trong ván.</p>'
    }
    return (
      '<section role="dialog" aria-modal="true"' +
      (modal === 'bury' ? ' class="mayBury"' : '') +
      '><header><h2>' +
      heading +
      '</h2>' +
      (modal === 'bury'
        ? '<b class="mayBuryClock">' + icon(Timer) + '<span id="mayBuryTime" role="timer"></span></b>'
        : '') +
      close +
      '</header>' +
      body +
      '</section>'
    )
  }
  function survivalControls(t, p, mine, sending) {
    const disabled = !mine || sending
    const actor = t.seats.find((q) => q.id === t.turn)
    if (t.stage === 'pause')
      return [t.game === 'cats' ? (p.out ? 'Bạn đã bị loại · Hạng ' + p.rank : t.event.message) : '', '']
    if (p.out)
      return [
        (p.rank ? 'Hạng ' + p.rank : 'Đã bị loại') + ' · Còn ' + survivors(t).length + ' người',
        btn('exit', 'Đứng dậy', 'plain'),
      ]
    if (t.game === 'cats') {
      const card = catFace(selected[0])
      if (t.stage === 'bury')
        return [
          mine ? 'Chọn vị trí đặt lại bom' : actor.name + ' đang đặt lại bom',
          mine ? btn('bury', icon(Bomb) + 'Đặt lại bom', 'gold', sending) : '',
        ]
      if (t.stage === 'fuse') {
        const armed = p.hand.some((c) => catFace(c).key === 'defuse')
        return [
          mine
            ? armed
              ? 'Gỡ ngay trước khi hết giờ'
              : 'Bạn không còn lá Gỡ'
            : actor.name + ' bốc trúng bom',
          mine ? btn('defuse', icon(Bomb) + 'Gỡ', 'gold', sending || !armed) : '',
        ]
      }
      if (t.stage === 'give')
        return [
          mine
            ? 'Chọn 1 lá đưa cho ' + t.seats.find((q) => q.id === t.event.id)?.name
            : actor.name + ' đang chọn bài để đưa',
          mine ? btn('give', card ? 'Đưa ' + card.value : 'Đưa bài', 'gold', sending || !card) : '',
        ]
      const possible =
        card &&
        card.key !== 'defuse' &&
        (card.key !== 'steal' || t.seats.some((q) => canTargetCat(card.key, p.id, q)))
      return [
        card?.value || (p.count ? '' : 'Hết bài trên tay · Hãy bốc bài'),
        (t.peek || t.oracle ? btn('peek', icon(Eye), 'plain', sending) : '') +
          btn('play', 'Ra bài', 'blue', disabled || !possible) +
          btn('draw', icon(ArrowDown) + 'Bốc bài', 'gold', disabled),
      ]
    }
    const theme = symbols[t.theme].value
    if (t.stage === 'wire') return ['', '']
    const forced = mustChallenge(t)
    const message = !p.count
      ? 'Đã hết bài · Chờ lật bài'
      : forced && mine
        ? 'Chỉ còn bạn có bài · Hãy lật bài'
        : selected.length
          ? selected.map((c) => face(c, 'bluff').value).join(' · ')
          : t.lead
            ? 'Vừa úp ' + t.pile.length + ' lá ' + theme
            : 'Úp 1–3 lá, có thể nói dối'
    return [
      message,
      btn('challenge', icon(Eye) + 'Nghi ngờ', 'bluff', disabled || !t.lead) +
        btn('play', 'Úp ' + (selected.length || 'bài'), 'gold', disabled || !selected.length || forced),
    ]
  }
  function survivalBadge(t) {
    if (t?.phase !== 'play' || !games[t.game].survival) return ''
    if (t.game === 'bluff') {
      const theme = symbols[t.theme]
      return (
        '<div class="mayGauge theme"><i style="background:' +
        theme.color +
        '">' +
        ['☀', '☾', '★'][t.theme] +
        '</i>Bài chủ · ' +
        theme.value +
        (seat()?.cut && !seat().out && t.stage === 'play'
          ? '<b>' + (wireColors.length - seat().cut.length) + '/3 dây</b>'
          : '') +
        '</div>'
      )
    }
    const odds = t.stock ? Math.round((t.bombs * 100) / t.stock) : 0
    return (
      '<div class="mayGauge ' +
      (odds >= 35 ? 'risk' : '') +
      '">' +
      (t.direction === 1 ? '↻' : '↺') +
      ' ' +
      t.stock +
      ' lá <b>' +
      icon(Bomb) +
      ' ' +
      t.bombs +
      ' · ' +
      odds +
      '%</b></div>'
    )
  }
  function playing(t, p) {
    const mine = t.turn === state.id
    const xi = t.game === 'xi',
      uno = t.game === 'uno'
    const sending = pending.some(isTurn)
    const special = games[t.game].survival && survivalControls(t, p, mine, sending)
    const hand = p.hand,
      allowed = mine && (uno ? accepts(t, selected) : t.game === 'tien' && beats(selected, t.pile, t.opening))
    const extra = xi ? points(hand) : null
    const valid = xi && (t.dealer === state.id ? 15 : 16)
    const message = special
      ? special[0]
      : xi
        ? extra.label +
          (extra.best < valid ? ' · Từ ' + valid + ' để dằn' : '') +
          (t.dealer === state.id ? ' · Nhà cái' : '')
        : uno
          ? '<b style="color:' +
            colors[t.hue] +
            '">●</b> ' +
            hues[t.hue] +
            (t.debt ? ' · Cộng dồn +' + t.debt : t.shock ? ' · Điện giật +' + t.shock : '') +
            (t.direction === 1 ? ' ↻' : ' ↺')
          : t.opening != null
            ? 'Mở vòng bằng ' + face(t.opening, 'tien').value + face(t.opening, 'tien').suit
            : t.pile.length
              ? 'Chặn bộ trên bàn'
              : 'Mở vòng mới'
    const cards = hand
      .map((c) => {
        const info = face(c, t.game)
        const raised = selected.includes(c)
        return (
          '<button data-may="card-' +
          c +
          '" aria-label="' +
          info.value +
          ' ' +
          (info.key ? '' : info.suit || hues[info.hue] || 'Tự chọn') +
          '" aria-pressed="' +
          raised +
          '"></button>'
        )
      })
      .join('')
    const draw = btn(
      'draw',
      icon(ArrowDown) + 'Rút' + (t.debt || t.shock ? ' ' + (t.debt || t.shock) : ''),
      'gold',
      !mine || sending
    )
    const actions = special
      ? special[1]
      : (uno || xi ? draw : btn('hint', 'Gợi ý', 'plain', !mine || sending)) +
        (!uno
          ? btn(
              'pass',
              xi ? 'Dằn' : 'Bỏ lượt',
              'blue',
              sending || !mine || (xi ? extra.best < valid : !t.pile.length)
            )
          : '') +
        (!xi
          ? btn('play', 'Đánh' + (selected.length ? '  ' + selected.length : ''), 'gold', sending || !allowed)
          : '')
    return (
      '<div class="mayPrompt">' +
      message +
      '</div><div class="mayHand">' +
      cards +
      '</div>' +
      (hand.length > pageSize(t.game)
        ? btn('page', 'Bài ' + (page + 1) + ' / ' + Math.ceil(hand.length / pageSize(t.game)), 'plain pages')
        : '') +
      '<div class="mayRow">' +
      actions +
      '</div>'
    )
  }
  function draw() {
    if (!state || closed) return
    const t = table(),
      p = seat(),
      q = state.tables[near],
      host = t?.host === state.id
    const chooser = t?.phase === 'choose',
      active = t?.phase === 'play'
    const controlled = !!(t || watch >= 0 || modal || leaving || entry < 1)
    document.body.classList.toggle('mayFixed', controlled)
    const count = t
      ? '<span>' + coin(p.coins) + '</span>'
      : '<span>' + icon(UserRound) + state.visitors.length + '</span>'
    const intro =
      watch >= 0
        ? 'Xem bàn ' + (watch + 1)
        : t
          ? 'Bàn ' + (idx + 1) + (t.game ? ' · ' + title(t) : '')
          : 'Casino Vịnh Bông'
    const subhead =
      watch >= 0
        ? badge(state.tables[watch])
        : t?.game
          ? t.stake + ' xu · ' + t.seats.length + '/' + cap(t) + ' người'
          : t
            ? 'Chọn trò trên mặt bàn'
            : floor === 1
              ? 'Tầng 1 · Sảnh thường'
              : 'Tầng 2 · Phòng VIP'
    setHTML(
      top,
      '<div class="mayBrand">' +
        icon(Crown) +
        '<div>' +
        intro +
        '<small>' +
        subhead +
        '</small></div>' +
        count +
        '</div><div class="mayTools">' +
        (idx < 0 && watch < 0 ? round('list', 'Xem tám bàn', Grid2x2) : '') +
        round('help', 'Cách chơi', HelpCircle) +
        round(
          'exit',
          watch >= 0 ? 'Dừng xem' : t ? 'Đứng dậy' : 'Ra phố',
          watch >= 0 ? X : t ? LogOut : DoorOpen
        ) +
        '</div>'
    )
    let content = ''
    if (idx < 0) {
      if (leaving) content = '<div class="mayPrompt">Đang ra cửa…</div>'
      else if (entry >= 1 && near >= 0) {
        const disabled = !!q && (!q.game || full(q))
        const number = near + 1
        const label = !q
          ? 'Vào bàn ' + number
          : !q.game
            ? 'Bàn ' + number + ' đang mở'
            : full(q)
              ? 'Bàn ' + number + ' đã đầy'
              : 'Tham gia bàn ' + number
        content = btn(
          'table-' + near,
          icon(Armchair) +
            '<div>' +
            label +
            '<small>' +
            (q?.game
              ? title(q) +
                ' · ' +
                q.stake +
                ' xu · ' +
                (q.phase === 'play' && !full(q) ? 'Chờ ván sau' : q.seats.length + '/' + cap(q))
              : q
                ? 'Chủ bàn đang chọn'
                : 'Chọn trò') +
            '</small></div>',
          'gold sit',
          disabled
        )
      }
    } else if (chooser) content = btn('exit', icon(ChevronLeft) + 'Đứng dậy', 'blue')
    else if (t.phase === 'starting') content = '<div class="mayPrompt">Đang chia bài…</div>'
    else if (active && !p.wait) {
      content = aiming
        ? '<div class="mayAim">' +
          icon(aiming === 'steal' ? Magnet : Crosshair) +
          '<span>' +
          (aiming === 'steal' ? 'Chạm vào thú để lấy 1 lá' : 'Chạm vào thú để Úp chảo') +
          '</span>' +
          btn('cancel', 'Hủy', 'plain', pending.some(isTurn)) +
          '</div>'
        : playing(t, p)
    } else {
      const finished = t.phase === 'end'
      let heading = p.wait
        ? 'Đã giữ ghế cho ván sau'
        : finished
          ? t.result.title
          : t.seats.length < 2
            ? 'Đang chờ thêm người'
            : host
              ? 'Sẵn sàng lên bài'
              : 'Chờ chủ bàn bắt đầu'
      let summary = ''
      if (finished) {
        for (const l of t.result.lines) {
          summary +=
            '<div class="mayLine"><b>' +
            l.name +
            '</b><span>' +
            (l.cards || [])
              .map((c) => {
                const { suit, value, color } = face(c, 'xi')
                return '<i style="color:' + color + '">' + value + suit + '</i>'
              })
              .join('') +
            '</span><span>' +
            l.label +
            '</span><strong class="' +
            (l.delta < 0 ? 'loss' : '') +
            '">' +
            (l.delta > 0 ? '+' : '') +
            l.delta +
            '</strong></div>'
        }
      }
      const hostKeys =
        host && !active
          ? (full(t) ? '' : btn('bot', icon(Bot) + 'Thêm máy', 'plain')) +
            btn(
              'start',
              icon(Play) + (finished ? 'Ván mới' : 'Bắt đầu'),
              'gold',
              t.seats.length < 2 || !canPay(t)
            )
          : ''
      content =
        '<div class="mayWait"><h3>' +
        heading +
        '</h3>' +
        summary +
        (host && !active && !canPay(t) ? '<p>Không đủ xu. Hãy rời bàn để nhận lại 500 xu.</p>' : '') +
        '<div class="mayRow">' +
        hostKeys +
        btn('exit', 'Đứng dậy', 'blue') +
        '</div></div>'
    }
    const emotes =
      t && !chooser && !(t.game === 'bluff' && t.phase === 'play' && t.stage !== 'play')
        ? '<div class="mayEmotes">' +
          round('reset', 'Nhìn về bàn', ScanEye) +
          round('heart', 'Thả tim', Heart) +
          round('flower', 'Tặng hoa', Flower2) +
          '</div>'
        : ''
    root.classList.toggle('aiming', aiming)
    setHTML(bottom, aiming ? content : content + emotes + survivalBadge(t || state.tables[watch]))
    setHTML(
      buttons,
      chooser
        ? Object.entries(games)
            .map(
              ([id, g]) => '<button data-may="pick-' + id + '" aria-label="Chọn ' + g.title + '"></button>'
            )
            .join('')
        : ''
    )
    sheet.hidden = !modal
    if (modal || sheet.lastHtml) setHTML(sheet, sheetHtml(t))
    if (modal === 'bet') {
      const bet = sheet.querySelector('.mayBet')
      if (!bet.querySelector('canvas')) bet.prepend(scene.image(game))
    }
    if (modal === 'peek' || modal === 'help' || modal === 'bury')
      for (const slot of sheet.querySelectorAll('[data-face]:empty')) {
        const original = scene.image('cats/' + slot.dataset.face)
        const copy = original.cloneNode()
        copy.getContext('2d').drawImage(original, 0, 0)
        slot.append(copy)
      }
    if (modal === 'bury') {
      // Keep the sheet mounted while waiting for the server to avoid replaying its entrance.
      const sending = pending.some(isTurn)
      for (const button of sheet.querySelectorAll('[data-may^="depth-"]')) {
        if (button.disabled !== sending) button.disabled = sending
      }
      buryClock(t)
    }
    get('Lift').hidden = controlled
    get('Lift').innerHTML =
      icon(ArrowUpDown) + (toLift ? 'Đến thang máy…' : floor === 1 ? 'Lên VIP' : 'Xuống tầng 1')
    top.hidden = leaving
  }
  function buryClock(t) {
    const seconds = Math.max(0, Math.ceil((t.until - now()) / 1000))
    const timer = get('BuryTime')
    const label = seconds + ' s'
    if (timer.textContent !== label) timer.textContent = label
    timer.parentElement.classList.toggle('urgent', seconds <= 2)
  }
  function step(input, time, dt) {
    if (hero.balloon) input = { x: 0, z: 0 }
    const ox = me.x,
      oz = me.z
    if (riding) {
      actions.animate({}, dt)
      elevator(dt)
      return
    }
    const t = table()
    if (idx < 0 && watch < 0 && !modal && !hero.balloon) {
      const old = { x: me.x, z: me.z }
      if (entry < 1 && entry + dt >= 1) {
        entry = 1
        draw()
      } else entry = Math.min(1, entry + dt)
      if (entry < 1) {
        me.z = 15.28 - entry * 3.45
        door = 1 - Math.max(0, entry - 0.46) / 0.54
      } else {
        door = Math.max(0, door - dt * 2.2)
        let x = input.x * Math.cos(angle) + input.z * Math.sin(angle),
          z = input.z * Math.cos(angle) - input.x * Math.sin(angle)
        if (!leaving && (input.x || input.z || input.jump)) {
          if (toLift) {
            toLift = false
            draw()
          }
          walking = []
          destination = -1
        }
        let speed = input.dash || input.sprint ? 9 : 6.8
        if (walking.length) {
          const next = walking[0]
          x = next.x - me.x
          z = next.z - me.z
          speed = Math.min(leaving ? 12 : 8.4, Math.hypot(x, z) / dt)
          if (dist(me, next) < 0.12) {
            walking.shift()
            if (!walking.length && destination >= 0) {
              near = destination
              destination = -1
            }
          }
        } else if (leaving) {
          playback += dt
          me.x = 0
          me.z = 12.5 + 3.94 * Math.max(0, playback - 0.3)
          me.a = 0
          door = Math.min(1, playback * 2.2)
          angle = Math.PI
          if (playback >= 1.2) finish()
          x = z = 0
        }
        const magnitude = Math.hypot(x, z)
        if (magnitude > 0.01) {
          const step = (speed * dt) / (walking.length ? magnitude : Math.max(1, magnitude))
          me.x += x * step
          me.z += z * step
          if (!hero.punch && !hero.flip) me.a = Math.atan2(x, z)
          collide(me)
        }
        if (near !== nearest(me)) {
          near = nearest(me)
          draw()
        }
        if (!leaving && !walking.length && Math.abs(me.x) < 1.25 && me.z < -10.68 && (toLift || z < 0)) {
          toLift = false
          riding = 0.001
          get('Curtain').textContent = floor === 1 ? '♛   2   ·   VIP' : '♠   1   ·   CASINO'
          root.classList.add('riding')
          document.body.classList.add('mayFixed')
          clearInput()
        }
        if (!leaving && me.z > 14 && Math.abs(me.x) < 1.2) askExit()
      }
      if (dist(old, me) > 0.01 || me.y) channel?.moved()
    }
    if (closed) return
    if (idx >= 0 && !seat()?.out && (me.look !== angle || me.tilt !== tilt)) {
      me.look = angle
      me.tilt = tilt
      channel.moved()
    }
    if ((hero.dance || hero.balloon) && !walking.length && !input.x && !input.z) me.a = hero.a
    Object.assign(hero, { x: me.x, z: me.z, a: me.a })
    actions.animate(input, dt, ox, oz, !!walking.length)
    me.x = hero.x
    me.z = hero.z
    const dance = hero.dance
    me.dance = dance && !dance.stopping ? [dance.age, dance.weight] : null
    me.swing = hero.punch * (hero.hand || 1)
    me.a = hero.a
    me.y = hero.y
    const watching = state?.tables[watch]
    if (modal === 'bury') buryClock(t)
    const inCut = t?.stage === 'pause' && t.game === 'bluff' && t.phase === 'play'
    const suspense = inCut && now() - t.event.at < blastDelay
    const wire = t?.stage === 'wire' && t.phase === 'play'
    const cutter = wire && t.seats.find((q) => q.id === t.turn)
    const recent =
      t?.event && now() - t.event.at < (['boom', 'safe', 'reveal'].includes(t.event.kind) ? 2050 : 1050)
    const myEvent = recent && t.event.id === state.id
    const actor = recent && t.seats.find((p) => p.id === t.event.id)
    const target = recent && t.event.target && t.seats.find((p) => p.id === t.event.target)
    const actionLabel =
      recent &&
      t.event.message +
        (target && t.event.kind !== 'reveal'
          ? ' → ' + (target.id === state.id ? 'bạn' : target.name.split(' ')[0])
          : '')
    const reaction = actor && !myEvent ? actor.name.split(' ')[0] + ' · ' + actionLabel : ''
    const hint = wire
      ? now() - t.event.at < wireDelay
        ? t.event.message
        : (cutter?.id === state.id ? 'Bạn' : cutter?.name) + ' tự cắt dây'
      : suspense
        ? 'Đang cắt dây…'
        : inCut
          ? t.event.message
          : pending.some((cmd) => isTurn(cmd) && now() - cmd.startedAt > 1200)
            ? 'Đang đồng bộ lượt…'
            : now() < expires
              ? notice
              : watching?.phase === 'play' && watching.event && now() - watching.event.at < 1450
                ? watching.event.message
                : watching?.phase === 'play'
                  ? 'Lượt ' +
                    watching.seats.find((p) => p.id === watching.turn)?.name +
                    ' · ' +
                    Math.max(0, Math.ceil((watching.until - now()) / 1000)) +
                    ' s'
                  : recent
                    ? myEvent
                      ? actionLabel
                      : reaction
                    : t?.phase === 'play'
                      ? (t.turn === state.id
                          ? 'Lượt của bạn'
                          : 'Lượt ' + t.seats.find((p) => p.id === t.turn)?.name) +
                        ' · ' +
                        Math.max(0, Math.ceil((t.until - now()) / 1000)) +
                        ' s'
                      : idx < 0 && entry >= 1 && destination >= 0
                        ? 'Đi đến bàn ' + (destination + 1)
                        : ''
    if (note.textContent !== hint) note.textContent = hint
    note.classList.toggle('zap', !!myEvent && ['shock', 'boom'].includes(t.event.kind))
    note.classList.toggle('mine', !recent && !!t && t.turn === state.id)
    visible.clear()
    scene.render({
      me,
      floor,
      state,
      visitors: channel?.visitors(presence?.peers),
      phone: presence,
      hero,
      idx,
      watch,
      orbit,
      aiming,
      selected,
      page,
      door,
      now: now(),
      time,
      dt,
      tag: labelsFor,
      gameButton,
      angle,
      tilt,
    })
    effects(t || watching, state?.id, now(), scene, idx >= 0 ? idx : watch)
    for (const [id, el] of labels) if (!visible.has(id)) el.hidden = true
  }
  draw()
  return Object.assign(actions, {
    step,
    key,
    arrive,
    stop: finish,
    depart: askExit,
    setPet(id, clothes) {
      Object.assign(me, { pet: id }, clothes)
      channel?.moved()
    },
    redraw: (t) => step({ x: 0, z: 0 }, t, 0.00001),
    help: () => show('help'),
    presence: () => ({ zone: 'casino' + floor, hero: me }),
  })
}
