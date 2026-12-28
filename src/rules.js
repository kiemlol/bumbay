import {
  advanceChain,
  flipSpeed,
  inKickArc,
  interrupt,
  resetChain,
  startFlip,
  stepFlip,
  wind,
} from './combo.js'
import { aimPalm, gait, withinSwing } from './balance.js'
import { contact, preload, hold, extension, punchDuration, topple, stepTumble } from './impact.js'
// Positions use metres. All modes run on the same fixed 90 Hz simulation clock.
export const modes = [
  {
    id: 'raft',
    name: 'Sinh tồn',
    icon: 'swords',
    time: 60,
    goal: 'Hất đối thủ xuống biển. Trụ lại cuối cùng!',
    tips: 'Mỗi thú có 2 mạng. Bè sẽ thu nhỏ dần. Mỗi 9 giây, vòng sóng vàng đẩy thú ra rìa. Nhảy khi vòng sắp chạm chân. Chạm búa hơi để tăng lực đánh trong 6 giây. Giữ K để túm đối thủ, xoay về phía mép bè và thả K để ném. Nhấn Nhảy khi đang giữ để đặt xuống. Nhảy rồi đánh để tung cú đá. Khi hết giờ, thú gần tâm bè nhất thắng.',
  },
  {
    id: 'soccer',
    name: 'Bóng đá',
    icon: 'goal',
    team: true,
    time: 90,
    goal: 'Đội xanh sút vào gôn đỏ. Ghi 3 bàn để thắng!',
    tips: 'Rê bóng bằng cách chạy sát bóng. Nhấn J để sút, giữ hướng để ngắm. Sút khi lướt để bóng bay nhanh hơn. Hai người chơi sẽ cùng đội xanh và có thể chuyền bóng cho nhau.',
  },
  {
    id: 'gems',
    name: 'Săn kho báu',
    icon: 'gem',
    team: true,
    time: 85,
    goal: 'Đưa ngọc về vòng xanh bên trái để ghi 5 điểm!',
    tips: 'Đến gần ngọc, giữ K để nhặt và mang về vòng của đội mình. Thả K để chuyền. Ngọc hồng ở tâm mỏ trị giá 2 điểm. Đánh đối thủ để cướp ngọc. Cả hai người chơi cùng đội xanh.',
  },
  {
    id: 'run',
    name: 'Vượt sóng',
    icon: 'flag',
    time: 60,
    goal: 'Chạy về phía trên và vượt vạch đích đầu tiên!',
    tips: 'Nhảy qua rào đỏ và những khe nước. Cán mũi tên xanh để bứt tốc. Né phao trượt ngang hoặc nhảy qua chúng. Rơi xuống biển sẽ đưa bạn về đoạn cầu gần nhất.',
  },
  {
    id: 'bomb',
    name: 'Chuyền bom',
    icon: 'bomb',
    time: 45,
    goal: 'Chạm đối thủ để chuyền bom trước khi nổ!',
    tips: 'Cứ 10 giây, người giữ bom bị loại. Tránh người có bom, dùng lướt để bứt tốc. Miệng lò sáng đỏ sẽ phun lửa và hất bạn lên. Nhảy để né. Bom chưa thể chuyền ngược lại trong một giây.',
  },
  {
    id: 'infect',
    name: 'Lây nhiễm',
    icon: 'biohazard',
    time: 22,
    goal: 'Tránh thú có vòng xanh lá đến hết giờ!',
    tips: 'Thú có vòng xanh lá sẽ lây bệnh khi chạm vào bạn. Nếu đã nhiễm, hãy đuổi theo các thú còn khỏe để kết thúc lượt. Chạy qua dấu cộng lam để nhận khiên 3 giây. Thú còn khỏe cuối giờ thắng.',
  },
  {
    id: 'kart',
    name: 'Đua xe',
    icon: 'car-front',
    time: 75,
    goal: 'Hoàn thành 3 vòng trước các tay đua khác!',
    tips: 'Xe tự ôm cua. Giữ W để tăng ga, S để phanh. A vào làn trong, D ra làn ngoài. Cán mũi tên vàng để tăng tốc, tránh vệt dầu. Bám đuôi xe khác để nạp nhanh. Nhấn J khi thanh tăng tốc đầy.',
  },
  {
    id: 'fish',
    name: 'Câu cá',
    icon: 'fish',
    time: 50,
    goal: 'Bấm J thả câu. Khi thấy dấu ! hãy bấm J thật nhanh!',
    tips: 'Đợi cá cắn rồi giật cần trước khi dấu ! biến mất. Giật sớm sẽ làm cá chạy mất. Cá vàng được 2 điểm nếu giật trong 0,35 giây đầu. Ai nhiều điểm nhất sẽ thắng.',
  },
  {
    id: 'crabs',
    name: 'Giữ tiệc',
    icon: 'shield',
    time: 65,
    goal: 'Cùng bảo vệ bánh khỏi 3 đợt cua biển!',
    tips: 'Cả nhóm hợp sức đánh bật cua trước khi chúng tới bánh ở giữa đảo. Cua to cần hai đòn. Nhặt dâu ở hai góc để hồi một phần bánh. Nếu bánh hết 6 phần, cả nhóm thua.',
  },
]
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const { PI, hypot, sin, cos, atan2, abs, random } = Math
export const tau = PI * 2,
  dt = 1 / 90
// Shared dimensions for collision, venue dressing, HUD and the tracking camera.
export const finishLine = -66
export const arenas = {
  raft: { name: 'Võ đài thủy triều', size: [9.3, 6.25] },
  soccer: { name: 'Sân vận động Hikari', size: [11.6, 7.15] },
  gems: { name: 'Mỏ pha lê', size: [10.7, 7] },
  run: { name: 'Công viên sóng', size: [7.15, 36.5] },
  bomb: { name: 'Lò rèn núi lửa', size: [10.25, 6.9] },
  infect: { name: 'Trạm cách ly', size: [10.8, 7.25] },
  kart: { name: 'Đường đua Neon', size: [13.25, 10] },
  fish: { name: 'Hồ lá phong', size: [10.4, 4.5] },
  crabs: { name: 'Đảo bánh kem', size: [9.45, 6.45] },
}
export const specials = {
  bomb: [
    [-5.3, 0],
    [0, -3.7],
    [5.3, 0],
    [0, 3.7],
  ],
  infect: [
    [-7, -4.8],
    [7, 4.8],
    [0, 0],
  ],
  crabs: [
    [-7, 4.4],
    [7, -4.4],
  ],
  run: [
    [0, -11.7],
    [-3, -23],
    [3, -34],
    [0, -49],
    [-2, -60],
  ],
}
export const ventPhase = (time, i) => (time + i * 1.5) % 6
export const piers = [
  [5, -8],
  [-10, -19],
  [-21, -30],
  [-32, -42],
  [-44, -55],
  [-57, -69],
]
export const hurdles = [-4, -14, -24, -36, -39, -46, -52, -62]
export const sliders = [-6.7, -16.7, -26.9, -33.1, -49, -59.1, -64.2]
export const gates = [
  [0.45, -1.05, 1],
  [0.96, 0.8, 0],
  [1.64, -0.42, 0],
  [2.2, 1, 1],
  [2.83, -0.49, 0],
  [3.21, -1, 1],
  [3.79, 1.14, 0],
  [4.42, -0.2, 1],
  [5.13, -0.88, 0],
  [5.74, 1.08, 1],
]
// Offset the road mesh and car lanes from the same undulating centre line.
export const lanePoint = (a, l) => ({
  x: (10.35 + l) * sin(a) + 0.58 * sin(2 * a),
  z: (7.1 + l) * cos(a) + 1.27 * sin(2 * a) - 0.51 * cos(3 * a),
})
export const heading = (a, l) =>
  atan2((10.35 + l) * cos(a) + 1.16 * cos(2 * a), -(7.1 + l) * sin(a) + 2.54 * cos(2 * a) + 1.53 * sin(3 * a))
export const lerp = (a, b, t) => a + (b - a) * t
const pick = (arr) => arr[Math.floor(random() * arr.length)]
function nearest(f, arr, condition = () => true) {
  let d = Infinity,
    res
  for (const p of arr) {
    if (p === f || p.out || !condition(p)) continue
    const r = dist(f, p)
    if (r < d) {
      res = p
      d = r
    }
  }
  return res
}
function fresh(x, z) {
  return {
    x,
    z,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    on: true,
    run: 0,
    sprinting: false,
    walk: 0,
    steps: null,
    palm: null,
    reaction: null,
    spin: 0,
    down: 0,
    hit: 0,
    punch: 0,
    chain: 0,
    chainTime: 0,
    pending: 0,
    flip: null,
    buffered: 0,
    windup: null,
    contacts: [],
    grip: null,
    stagger: 0,
    preload: 0,
    jumpDelay: 0,
    landing: 0,
    tumble: null,
    toss: 0,
    impactAngle: undefined,
    hand: -1,
    heavy: false,
    kick: 0,
    hold: 0,
    stun: 0,
    cd: 0,
    dash: 0,
    dashCD: 0,
    jumpCD: 0,
    held: null,
    by: null,
    grace: 0,
    charge: 0,
    surge: 0,
    shield: 0,
  }
}
const lobby = [
  [-1.46, 2.59, 0.29],
  [-4.13, -0.86, 0.57],
  [4.08, 1.02, -0.61],
  [1.23, -2.32, -0.39],
]
const team = [
  [-2.87, 2.31, 0.64],
  [-4.73, -1.69, 1.03],
  [2.87, 2.31, -0.68],
  [4.73, -1.69, -1.03],
]
export class Match {
  constructor(index = 0, players = 1, level = 1) {
    this.index = index
    this.rules = modes[index]
    this.id = this.rules.id
    this.players = players
    this.level = level
    this.t = 0
    this.remaining = this.rules.time
    this.events = []
    this.result = null
    ;[this.w, this.d] = arenas[this.id].size
    this.pads = specials[this.id]?.map(([x, z]) => ({ x, z, cool: 0 })) || []
    this.hammerAt = 4
    this.hammer = null
    this.score = [0, 0]
    this.resetTime = 0
    this.clock = 10
    this.bomb = 2
    this.lock = 0.85
    this.fighters = Array.from({ length: 4 }, (_, i) => {
      let [x, z, a] = this.rules.team ? team[i] : lobby[i]
      if (this.id === 'fish') {
        x = -5.55 + i * 3.7
        z = 1.11
        a = 0
      }
      if (this.id === 'run') {
        x = -3.75 + i * 2.5
        z = 2.5
        a = PI
      }
      const lane = -1.38 + i * 0.92
      const progress = i % 2 ? -0.235 : 0
      if (this.id === 'kart') {
        ;({ x, z } = lanePoint(progress, lane))
        a = heading(progress, lane)
      }
      return {
        i,
        ...fresh(x, z),
        a,
        out: false,
        lives: 2,
        hammer: 0,
        points: 0,
        team: i < 2 ? 0 : 1,
        think: 0.4 + i * 0.07,
        intent: {},
        infected: this.id === 'infect' && i === 3,
        lane,
        progress,
        speed: 0,
        boost: 0,
        oil: 0,
        turbo: 1,
        hookTime: 0,
        rare: false,
        award: 1,
        hook: 'idle',
        wait: 0.24 + i * 0.26,
      }
    })
    this.ball = { ...fresh(0, 0), rx: 0, rz: 0 }
    this.gems = [-4.47, 0, 4.47].map((z, i) => ({
      ...fresh(0, z),
      home: z,
      y: 0.45,
      delay: 0,
      idx: i,
      value: i === 1 ? 2 : 1,
    }))
    this.crabs = []
    this.health = 6
    this.wave = 1
    this.spawnAt = 0
    this.spawned = 0
    this.slide = sliders.map((z, i) => ({ x: sin(i * 2.2) * 3.8, z }))
  }
  emit(type, actor = {}, extra = '') {
    this.events.push({ type, x: actor.x || 0, z: actor.z || 0, y: actor.y || 0, extra })
  }
  note(s) {
    this.emit('note', {}, s)
  }
  finish(winners, caption) {
    if (this.result) return
    this.result = { winners, caption }
    this.emit('end')
  }
  get alive() {
    return this.fighters.filter((f) => !f.out)
  }
  get leader() {
    return this.alive.slice().sort((a, b) => (this.id === 'kart' ? b.progress - a.progress : a.z - b.z))[0]
  }
  get radius() {
    return this.id === 'raft' ? 1 - 0.68 * clamp((this.t - 12) / 46, 0, 1) : 1
  }
  step(inputs = []) {
    if (this.result) return
    for (const f of this.fighters) f.contacts.length = 0
    this.t += dt
    this.remaining = Math.max(0, this.rules.time - this.t)
    if (this.resetTime > 0) {
      this.resetTime -= dt
      if (this.resetTime <= 0) {
        Object.assign(this.ball, fresh(0, 0))
        this.fighters.forEach((f, i) => Object.assign(f, fresh(team[i][0], team[i][1]), { a: team[i][2] }))
      }
      return
    }
    this.pads.forEach((p) => (p.cool = Math.max(0, p.cool - dt)))
    this.slide.forEach((s, i) => (s.x = sin(this.t * (1.75 + 0.16 * i) + i * 2.2) * 5.17))
    for (const f of this.fighters) {
      if (f.out) continue
      const bot = f.i >= this.players
      if (this.id === 'fish') {
        this.fish(f, inputs[f.i] || {}, bot)
        continue
      }
      if (this.id === 'kart') {
        this.drive(f, inputs[f.i] || {}, bot)
        continue
      }
      const keys = bot ? this.bot(f) : inputs[f.i] || {}
      this.move(f, keys, bot)
      if (!f.out) this.special(f)
    }
    if (this.id !== 'kart' && this.id !== 'fish') {
      this.lock -= dt
      this.collide()
      for (const f of this.alive) if (f.held) this.carry(f)
      if (this.id === 'raft') this.powerup()
      if (this.id === 'soccer') this.football()
      if (this.id === 'gems') this.treasure()
      if (this.id === 'bomb') this.fuse()
      if (this.id === 'crabs') this.defend()
    }
    this.check()
  }
  check() {
    const alive = this.alive,
      over = this.remaining <= 0
    if (this.id === 'raft' || this.id === 'bomb') {
      if (alive.length <= 1 || over) {
        const win = alive.sort((a, b) => hypot(a.x, a.z) - hypot(b.x, b.z))[0]
        this.finish(win ? [win.i] : [], over ? 'Gần tâm bè nhất' : 'Trụ lại cuối cùng')
      }
    } else if (this.rules.team) {
      const [a, b] = this.score
      if (over || Math.max(a, b) >= (this.id === 'soccer' ? 3 : 5))
        this.finish(a === b ? [] : a > b ? [0, 1] : [2, 3], 'Đội xanh  ' + a + ' – ' + b + '  Đội đỏ')
    } else if (this.id === 'infect') {
      const safe = alive.filter((f) => !f.infected)
      if (!safe.length || over)
        this.finish(
          safe.length ? safe.map((f) => f.i) : [3],
          safe.length ? safe.length + ' thú thoát lây nhiễm' : 'Cả trạm đã nhiễm bệnh'
        )
    } else if (this.id === 'fish' && over) {
      const best = Math.max(...alive.map((f) => f.points))
      this.finish(
        best ? alive.filter((f) => f.points === best).map((f) => f.i) : [],
        best ? 'Kỷ lục lượt này • ' + best + ' điểm' : 'Chưa câu được cá'
      )
    } else if (this.id === 'crabs') {
      if (this.health <= 0) this.finish([], 'Đàn cua đã ăn hết bánh!')
      else if ((this.spawned === 30 && !this.crabs.length) || over)
        this.finish([0, 1, 2, 3], 'Còn ' + this.health + ' phần bánh')
    } else if (this.id === 'run' || this.id === 'kart') {
      const top = this.leader
      if (over || (this.id === 'run' && top.z <= finishLine) || top.progress >= tau * 3)
        this.finish([top.i], over ? 'Dẫn đầu khi hết giờ' : 'Về đích sau ' + this.t.toFixed(1) + ' giây')
    }
  }
  special(f) {
    if (this.id === 'raft') {
      const wave = ((this.t % 9) - 6) * 4.1
      if (wave >= 0 && f.on && !f.by && !f.grace && abs(hypot(f.x, f.z) - wave) < 0.29) {
        this.knock(f, atan2(f.x, f.z), 3.7, false)
      }
    }
    for (const [i, p] of this.pads.entries()) {
      if (p.cool || !f.on || dist(f, p) > (this.id === 'bomb' ? 1.53 : 1.21)) continue
      if (this.id === 'bomb') {
        if (ventPhase(this.t, i) > 5.18 && !f.grace) {
          this.knock(f, atan2(f.x - p.x, f.z - p.z), 5.5, false)
          f.vy = 8.43
          f.grace = 1
        }
        continue
      }
      if (this.id === 'infect') {
        if (f.infected || f.shield) continue
        f.shield = 3
        p.cool = 8
        if (f.i < this.players) this.note('Khiên bảo vệ · 3 giây')
      } else if (this.id === 'run') {
        if (f.surge) continue
        f.surge = 0.8
      } else if (this.id === 'crabs') {
        if (this.health >= 6 || this.health === 0) continue
        this.health++
        p.cool = 17
        this.note('Hồi 1 phần bánh!')
      }
      this.emit('dash', f)
    }
  }
  powerup() {
    if (this.t >= this.hammerAt && !this.hammer) {
      this.hammer = { x: 0, z: 0 }
    }
    if (!this.hammer) return
    const f = nearest(this.hammer, this.alive, (q) => q.on && !q.held && !q.by && !q.stun)
    if (f && dist(f, this.hammer) < 1.02) {
      f.hammer = 6
      this.hammer = null
      this.hammerAt = this.t + 12
      this.emit('goal', f)
      if (f.i < this.players) this.note('Búa hơi! Tăng lực đánh')
    }
  }
  bot(f) {
    f.think -= dt
    if (f.think > 0) return f.intent
    f.think = (0.2 + random() * 0.12) * [1.34, 0.86, 0.53][this.level]
    const k = (f.intent = { x: 0, z: 0 }),
      id = this.id,
      fs = this.alive
    const team = this.rules.team,
      dir = f.team ? -1 : 1
    const rivals = fs.filter((p) => p !== f && (!team || p.team !== f.team))
    const p = nearest(f, rivals)
    let x = 0,
      z = 0
    if (!p && !['crabs', 'run'].includes(id)) return k
    const d = p ? dist(f, p) : 20
    if (id === 'soccer') {
      const b = this.ball,
        goal = dir * this.w
      const att = nearest(b, fs, (m) => m.team === f.team)
      if (att === f || dir * b.x < -this.w * 0.53) {
        x = b.x - dir * 0.9
        z = b.z * 0.92
        if (
          dist(f, b) < 1.88 &&
          (dir * (b.x - f.x) > 0.14 || abs(b.z) > this.d - 1.26 || abs(b.x) > this.w - 1.3)
        ) {
          x = goal
          z = 0
          k.hit = true
        } else if ((b.x - f.x) * dir < -0.1 && Math.abs(f.z - b.z) < 0.98) z += f.z > 0 ? 1.48 : -1.48
      } else {
        x = -dir * (this.w - 2.6)
        z = clamp(b.z * 0.7, -1.8, 1.8)
        k.hit = dist(f, b) < 1.66
      }
    } else if (id === 'gems') {
      const g = nearest(f, this.gems, (o) => !o.by && o.delay <= 0)
      if (f.held) {
        x = -dir * (this.w - 1.8)
        z = 0
        k.grab = true
      } else if (g) {
        x = g.x
        z = g.z
        k.grab = dist(f, g) < 1.73
        k.hit = d < 1.47 && !k.grab
      } else {
        const foe = nearest(f, rivals, (q) => q.held) || p
        x = foe.x
        z = foe.z
        k.hit = d < 1.84
      }
    } else if (id === 'raft') {
      if (!f.held && this.hammer && d > 1.8) {
        x = 0
        z = 0
      } else if (f.held) {
        if (abs(f.x) / this.w > abs(f.z) / this.d) x = Math.sign(f.x) * 10
        else z = Math.sign(f.z || 1) * 9
        k.grab = f.charge < 0.39
      } else if (abs(f.x) < this.w * this.radius - 0.54 && abs(f.z) < this.d * this.radius - 0.43) {
        x = p.x
        z = p.z
        if (d < 1.84 && random() < 0.31 + this.level * 0.14) {
          k.grab = d < 1.56 && random() < 0.135
          k.hit = !k.grab
        }
        k.dash = d > 3 && d < 5 && random() < 0.065
        k.jump = d < 2.35 && random() < 0.094
      }
    } else if (id === 'infect' || id === 'bomb') {
      const threat = (q) => (id === 'infect' ? q.infected : q.i === this.bomb)
      if (threat(f)) {
        const mark = nearest(f, rivals, (q) => !threat(q))
        if (mark) {
          x = mark.x + mark.vx * 0.11
          z = mark.z + mark.vz * 0.11
        }
        k.dash = random() < 0.19
      } else {
        const mark = nearest(f, rivals, threat)
        if (mark) {
          const options = [
            [-6, -3],
            [6, -3],
            [-6, 3],
            [6, 3],
            [0, 3.3],
            [0, -3.3],
            [-6, 0],
            [6, 0],
          ]
          let max = -100
          for (const [px, pz] of options) {
            const r = hypot(f.x - px, f.z - pz) + 0.01
            const score =
              ((f.x - mark.x) * (px - f.x) + (f.z - mark.z) * (pz - f.z)) / r +
              Math.min(4, r) * 0.57 -
              0.1 * r
            if (score > max) {
              max = score
              x = px * 1.42
              z = pz * 1.61
            }
          }
          k.dash = dist(mark, f) < 2.59 && random() < 0.32
        }
      }
    } else if (id === 'run') {
      x = -3.75 + f.i * 2.5
      z = finishLine - 5
      const obs = [
        ...hurdles,
        ...piers.slice(0, -1).map((p) => p[1]),
        ...this.slide.filter((s) => abs(f.x - s.x) < 2.45).map((s) => s.z),
      ]
      k.jump = obs.some((pos) => f.z - pos > 0 && f.z - pos < 2.3) && random() > 0.06
      if (this.level > 0) f.think = 0.09 + random() * 0.05
      k.dash = !k.jump && random() < 0.027 * this.level
    } else if (id === 'crabs') {
      const zone = this.crabs.filter((c) =>
        f.i === 1 ? c.x < 0 && c.z < 0 : f.i === 2 ? c.x >= 0 && c.z >= 0 : c.z < 0 && c.x >= 0
      )
      const cr = nearest(f, zone)
      if (cr) {
        x = cr.x
        z = cr.z
        k.hit = dist(f, cr) < 1.83 && random() < 0.39
      } else {
        x = lobby[f.i][0]
        z = lobby[f.i][1]
      }
    }
    k.x = x - f.x
    k.z = z - f.z
    if (hypot(k.x, k.z) < 0.24) k.x = k.z = 0
    return k
  }
  move(f, k, bot) {
    for (const key of ['hammer', 'cd', 'dash', 'dashCD', 'jumpCD', 'stun', 'grace', 'surge', 'shield'])
      f[key] = Math.max(0, f[key] - dt)
    f.hit = Math.max(0, f.hit - dt * 4)
    f.punch = Math.max(0, f.punch - dt / punchDuration)
    if (f.punch < 1e-7) f.punch = 0
    if (f.cd < 1e-7) f.cd = 0
    f.toss = Math.max(0, f.toss - dt / 0.376)
    stepTumble(f, dt)
    if (f.stun || f.by || f.tumble || f.held || f.y < 0) interrupt(f)
    else {
      advanceChain(f, k.tap, dt)
      if (f.chain === 4 && !f.punch && f.on) startFlip(f)
      if (f.flip)
        stepFlip(
          f,
          dt,
          24,
          () => this.emit('jump', f),
          () => this.finishKick(f)
        )
      else if (!f.on) resetChain(f)
    }
    if (f.windup?.target && !f.windup.hammer) aimPalm(f, f.windup.target)
    if (!f.punch) f.palm = null
    if (f.windup && f.punch <= 1 - extension) {
      if (f.windup.crabs) this.repel(f, false)
      else this.connect(f, f.windup)
      f.windup = null
    }
    f.kick = Math.max(0, f.kick - dt * 3.4)
    f.buffered = k.tap && !f.flip && !f.held && !f.stun && !f.tumble ? 0.154 : Math.max(0, f.buffered - dt)
    f.down = lerp(f.down, f.stun > 0.18 ? 1 : 0, dt * 11)
    f.spin = f.by ? 0 : f.spin * (1 - dt * 12)
    f.hold = lerp(f.hold, f.held ? 1 : 0, dt * 19)
    const wasSprinting = f.sprinting
    f.sprinting = false
    if (f.by) return
    const id = this.id,
      run = id === 'run',
      free = id === 'raft' || run
    const mag = hypot(k.x || 0, k.z || 0),
      denom = bot ? mag || 1 : Math.max(1, mag),
      mx = (k.x || 0) / denom,
      mz = (k.z || 0) / denom
    const can = !f.stun && f.y >= 0 && !f.tumble
    if (can && f.flip) {
      f.vx = sin(f.flip.heading) * flipSpeed(f)
      f.vz = cos(f.flip.heading) * flipSpeed(f)
    } else if (can) {
      if (mag > 0.04 && f.dash === 0 && !f.windup) f.a = atan2(mx, mz)
      const drop = f.held && id === 'raft' && k.jump
      if (f.held) {
        f.charge += dt
        if (drop) this.release(f, false)
        else if (!k.grab || (id === 'raft' && f.charge > 1.5)) this.release(f, true)
      }
      if (
        preload(
          f,
          !drop && k.jump && f.on && !f.jumpCD && !f.held,
          dt,
          id === 'bomb' ? dt : run ? 0.034 : 0.061
        )
      ) {
        f.vy = 9.6
        f.jumpCD = 0.5
        f.on = false
        this.emit('jump', f)
      }
      if (k.dash && !f.dashCD && !f.held) {
        f.dash = 0.146
        f.dashCD = 1.84
        this.emit('dash', f)
      }
      if (k.grab && !f.held && !f.cd && (id === 'raft' || id === 'gems')) {
        const target =
          id === 'raft'
            ? nearest(f, this.alive, (q) => !q.by && !q.held && !q.grace && abs(q.y - f.y) < 1.18 && q.y >= 0)
            : nearest(f, this.gems, (q) => !q.by && q.delay <= 0)
        if (target && dist(f, target) < 1.69) {
          if (!mag) f.a = atan2(target.x - f.x, target.z - f.z)
          f.held = target
          target.by = f
          resetChain(f)
          interrupt(target)
          target.punch = target.kick = target.buffered = 0
          f.charge = 0
          this.emit('grab', f)
        }
      }
      if ((k.hit || f.buffered || f.pending) && !f.cd && !f.held && !['infect', 'bomb', 'run'].includes(id))
        this.strike(f, k)
      // This is sustained locomotion. Dash, pads and carrying keep their own rules.
      f.sprinting =
        !bot && !!k.sprint && mag > 0.04 && !f.dash && !f.surge && !f.held && (f.on || wasSprinting)
      const threat = (id === 'infect' && f.infected) || (id === 'bomb' && f.i === this.bomb)
      const speed =
        (run ? (f.surge ? 10.28 : 6.85) : id === 'gems' ? 5.64 : id === 'soccer' ? 6.9 : 6.23) *
        (threat ? (id === 'infect' ? 0.97 : 1.16) : 1) *
        (f.held ? 0.795 - 0.112 * (f.grip?.load || 0.64) : 1) *
        (bot ? [0.7, 0.89, 1.025][this.level] : f.sprinting ? 1.25 : 1)
      const cutting = f.vx * mx + f.vz * mz < -0.42
      const accel = 1 - Math.exp(-dt * (!f.on ? 6 : run ? 15 : cutting ? 10.85 : mag < 0.04 ? 13.2 : 13.94))
      if (f.dash) {
        f.vx = sin(f.a) * 12.5
        f.vz = cos(f.a) * 12.5
      } else {
        f.vx = lerp(f.vx, mx * speed, accel)
        f.vz = lerp(f.vz, mz * speed, accel)
      }
    } else if (f.on) {
      f.vx *= 0.975
      f.vz *= 0.975
    }
    const fromX = f.x,
      fromZ = f.z
    f.x += f.vx * dt
    f.z += f.vz * dt
    const trialX = f.x,
      trialZ = f.z
    if (!free || run) {
      const w = this.w - 0.52
      f.x = clamp(f.x, -w, w)
      f.z = clamp(f.z, run ? finishLine - 2 : -this.d + 0.58, run ? 4.5 : this.d - 0.58)
    }
    if (f.x !== trialX && abs(f.vx) > 1) {
      contact(f, 'wall', f.vx > 0 ? -PI / 2 : PI / 2, abs(f.vx), 1.22)
      f.vx *= -0.21
    }
    if (f.z !== trialZ && abs(f.vz) > 1) {
      contact(f, 'wall', f.vz > 0 ? PI : 0, abs(f.vz), 1.22)
      f.vz *= -0.21
    }
    if (run) this.obstacles(f)
    if (id === 'crabs') {
      const r = hypot(f.x, f.z)
      if (r < 1.25) {
        f.x = sin(atan2(f.x, f.z)) * 1.26
        f.z = cos(atan2(f.x, f.z)) * 1.26
      }
    }
    gait(f, f.x - fromX, f.z - fromZ, dt, run ? 0.876 : 0.939)
    const solid = run
      ? piers.some(([a, b]) => f.z <= a && f.z >= b)
      : abs(f.x) <= this.w * this.radius + 0.085 && abs(f.z) <= this.d * this.radius + 0.085
    f.vy -= 24 * dt
    f.y += f.vy * dt
    f.on = solid && f.y <= 0 && f.y >= -0.19 && f.vy <= 0
    if (f.on) {
      if (f.vy < -1.3) contact(f, 'floor', 0, -f.vy, 0.095, 0, 20)
      f.y = 0
      f.vy = 0
    }
    if (f.y < -0.94) {
      this.emit('splash', f)
      this.release(f, false)
      if (id === 'raft' && --f.lives > 0) {
        Object.assign(f, fresh((f.i % 2 ? 1 : -1) * this.radius, 0.52 * this.radius))
        f.hammer = 0
        f.y = 3.21
        f.on = false
        f.grace = 1.33
        if (f.i < this.players) this.note('Còn 1 mạng!')
      } else if (run) {
        const part = piers.find(([, b]) => f.z >= b - 2.18) || piers[0]
        Object.assign(f, fresh(f.x, part[1] + 2.32))
        f.stun = 0.36
      } else f.out = true
    }
  }
  obstacles(f) {
    if (f.y > 0.79 || f.grace > 0 || f.y < 0) return
    if (
      hurdles.some((z) => abs(f.z - z) < 0.48) ||
      this.slide.some((s) => abs(s.z - f.z) < 0.78 && abs(s.x - f.x) < 1.79)
    ) {
      f.vz = 6.95
      f.vy = 3
      f.stun = 0.44
      contact(f, 'obstacle', 0, 6.95, 1.08)
      f.hit = 1
      f.grace = 0.7
      this.emit('hit', f)
    }
  }
  strike(f, k) {
    const id = this.id,
      air = f.y > 0.21
    f.cd = f.i >= this.players ? 0.81 : air ? 0.66 : punchDuration
    f.buffered = 0
    if (air || f.hammer) {
      resetChain(f)
      f.hand = f.hammer || f.hand !== 1 ? 1 : -1
      if (f.hammer) f.punch = 1
      else f.kick = 1
    } else wind(f)
    const b = this.ball
    if (id === 'soccer' && dist(f, b) < 1.93 && b.y < 1.8) {
      resetChain(f)
      if (!air && f.i < this.players) f.cd = 0.43
      f.kick = 1
      f.punch = 0
      const dir = f.team ? -1 : 1,
        bot = f.i >= this.players
      let dx = bot || (!k.x && !k.z) ? dir * this.w - b.x : k.x,
        dz = bot || (!k.x && !k.z) ? -b.z : k.z
      if (!bot && k.x === dir && !k.z && abs(b.z) < 2.9) dz = -b.z / (abs(dir * this.w - b.x) + 0.12)
      const a = atan2(dz, dx)
      const force = f.dash ? 25.8 : 17.85
      contact(f, 'recoil', atan2(-cos(a), -sin(a)), force * 0.104, 0.64, f.hand)
      b.vx = cos(a) * force
      b.vz = sin(a) * force
      if (f.dash) this.note('Sút cực mạnh!')
      b.vy = air ? 6 : 3.9
      f.a = atan2(b.vx, b.vz)
      this.emit('hit', b)
      return
    }
    if (id === 'crabs') {
      if (air) this.repel(f, true)
      else {
        const c = nearest(f, this.crabs, (c) => c.delay <= 0 && dist(f, c) < 2.04)
        if (c) f.a = atan2(c.x - f.x, c.z - f.z)
        f.windup = { crabs: true }
      }
      return
    }
    const swing = {
      air,
      hammer: !!f.hammer,
      dash: !!f.dash,
      reach: f.hammer ? 2.48 : air ? 2.21 : 1.94,
    }
    const target = this.inReach(f, swing.reach)
    swing.target = target
    f.palm = null
    if (!air && !swing.hammer) aimPalm(f, target)
    if (target) f.a = atan2(target.x - f.x, target.z - f.z)
    // A flying kick already has its leg out. For a punch or hammer swing,
    // recheck range at full extension so a retreat can actually dodge it.
    if (air && !f.hammer) this.connect(f, swing)
    else f.windup = swing
  }
  repel(f, air, flip = false) {
    let hit = false
    for (const c of this.crabs) {
      if (c.delay > 0 || dist(f, c) > 2.04 || (flip && !inKickArc(f, c, 2.04))) continue
      const angle = atan2(c.x - f.x, c.z - f.z)
      if (!flip) f.a = angle
      contact(f, 'recoil', angle + PI, c.big ? 2.01 : 1.19, air ? 0.75 : 1.33, f.flip?.side ?? f.hand)
      c.hp -= air ? 2 : 1
      c.delay = 0.24
      c.x *= 1.29
      c.z *= 1.29
      this.emit('hit', c)
      hit = true
    }
    if (!hit && !flip) this.emit('miss', f)
    return hit
  }
  finishKick(f) {
    if (this.id === 'crabs') return this.repel(f, true, true)
    const reach = 2.21
    const p = this.inReach(f, reach, true)
    if (!p) return false
    return this.connect(f, { air: true, hammer: false, dash: false, reach, finisher: p })
  }
  inReach(f, reach, flip = false) {
    return nearest(
      f,
      this.alive,
      (q) =>
        !q.by &&
        !q.grace &&
        q.y >= 0 &&
        abs(f.y - q.y) < 1.99 &&
        (!this.rules.team || q.team !== f.team) &&
        dist(f, q) <= reach &&
        (!flip || inKickArc(f, q, reach))
    )
  }
  connect(f, { air, hammer, dash, reach, finisher }) {
    const p = finisher || this.inReach(f, reach)
    const touch = hammer || air ? null : aimPalm(f, p)
    if (!p || !withinSwing(f, touch)) {
      this.emit('miss', f)
      return
    }
    const angle = atan2(p.x - f.x, p.z - f.z)
    if (!finisher) f.a = angle
    const side = f.flip?.side ?? f.hand
    const power = this.id === 'raft' ? (hammer ? 10.37 : air || dash ? 7.55 : 4.95) : 5.69
    const gain = clamp((f.vx * sin(angle) + f.vz * cos(angle)) * 0.071, -0.28, 0.6)
    const impulse = (power + gain) / Math.sqrt(p.mass || 1)
    this.knock(
      p,
      angle,
      impulse,
      air || dash || hammer,
      hammer ? 'hammer' : air ? 'kick' : 'punch',
      side,
      touch
    )
    contact(f, 'recoil', angle + PI, impulse * 0.26, finisher ? 0.78 : 1.535, side)
    f.vx -= sin(angle) * impulse * 0.139
    f.vz -= cos(angle) * impulse * 0.139
    return true
  }
  knock(p, a, power, heavy, type = 'shock', side = 0, touch = null) {
    this.release(p, false)
    p.jumpDelay = p.preload = 0
    contact(
      p,
      type,
      a,
      power,
      type === 'hammer' ? 2.09 : type === 'kick' ? 1.12 : type === 'punch' ? 1.62 : 0.79,
      side,
      0.19,
      touch
    )
    p.vx = sin(a) * power
    p.vz = cos(a) * power
    p.vy = heavy ? 4.32 + power * 0.104 : 2.69 + power * 0.144
    p.on = false
    p.hit = 1
    p.impactAngle = a
    p.heavy = heavy
    interrupt(p)
    p.toss = 0
    if (heavy || p.tumble) topple(p, false, power / 8.7)
    p.buffered = p.punch = p.kick = 0
    p.dash = 0
    p.stun = heavy ? 0.59 : 0.34
    p.grace = p.stun + 0.19
    p.spin = (heavy ? 0.39 : 0.19) * Math.sin(a - p.a + 0.26)
    this.emit('hit', p)
  }
  carry(f) {
    const o = f.held
    if (this.id === 'raft') {
      if (!hold(f, o, dt)) this.release(f, false)
    } else {
      o.x = f.x + sin(f.a) * 0.81
      o.z = f.z + cos(f.a) * 0.81
      o.y = f.y + 1.29
    }
  }
  release(f, launch) {
    if (!f.held) return
    const o = f.held
    f.held = null
    const load = f.grip?.load || 1
    f.grip = null
    o.by = null
    f.cd = 0.38
    if (this.id === 'raft') {
      const ribs = o.physical?.bodies.Tummy.v
      const inherited = {
        x: 0.62 * o.vx + 0.38 * (ribs?.x ?? o.vx),
        z: 0.62 * o.vz + 0.38 * (ribs?.z ?? o.vz),
        y: 0.62 * o.vy + 0.38 * (ribs?.y ?? o.vy),
      }
      const force = launch ? (7.31 + 0.769 * Math.min(f.charge, 1)) / load : 1.26
      this.knock(o, f.a, force, false, 'throw', f.hand)
      o.vx += 0.53 * f.vx + 0.24 * inherited.x
      o.vz += 0.53 * f.vz + 0.24 * inherited.z
      o.vy = (launch ? 3.42 : 0.16) + 0.4 * f.vy + 0.23 * inherited.y
      if (!launch) topple(o, false, 0.32)
      if (launch) {
        f.vx -= sin(f.a) * load * 0.94
        f.vz -= cos(f.a) * load * 0.94
        contact(f, 'recoil', f.a + PI, 2.54, 1.71)
      }
      o.stun = 0.71
      o.grace = 0.91
    } else {
      o.vx = sin(f.a) * (launch ? 8.5 : 1)
      o.vz = cos(f.a) * (launch ? 8.5 : 1)
      o.vy = 3
    }
    if (launch) {
      f.toss = 1
      if (this.id === 'raft') topple(o, true)
      this.emit('dash', o)
    }
  }
  collide() {
    const fs = this.alive.filter((f) => !f.by && f.y >= 0)
    for (const f of fs)
      for (const q of fs) {
        if (q.i <= f.i || abs(f.y - q.y) > 1.45) continue
        const d = dist(f, q)
        if (d < 1.36 && this.id === 'bomb' && this.lock <= 0 && [f.i, q.i].includes(this.bomb)) {
          this.bomb = this.bomb === f.i ? q.i : f.i
          this.lock = 1
          this.emit('grab', this.fighters[this.bomb])
        }
        if (
          d < 1.29 &&
          this.id === 'infect' &&
          f.infected !== q.infected &&
          !f.shield &&
          !q.shield &&
          !f.grace &&
          !q.grace
        ) {
          const victim = f.infected ? q : f
          victim.infected = true
          victim.stun = 1.58
          victim.grace = 2.27
          this.emit('infect', victim)
          if (victim.i < this.players) this.note('Đã nhiễm! Đuổi theo thú còn khỏe!')
        }
        if (d >= 1.14) continue
        const push = (1.14 - d) * 0.5,
          a = atan2(f.x - q.x, f.z - q.z)
        const nx = sin(a),
          nz = cos(a)
        const relative = (q.vx - f.vx) * nx + (q.vz - f.vz) * nz
        if (relative > 1.2) {
          const exchange = (1.08 * relative) / (1 / (f.mass || 1) + 1 / (q.mass || 1))
          for (const u of [f, q]) {
            const dir = u === f ? 1 : -1
            const impulse = exchange / (u.mass || 1)
            u.vx += impulse * nx * dir
            u.vz += impulse * nz * dir
            contact(u, 'body', dir === 1 ? a : a + PI, impulse, 1.16)
            if (impulse > 7.68 && !u.grace && !u.held) {
              // Convert part of the closing energy into a small upward
              // separation when the two bodies lose their base of support.
              u.vy = Math.max(u.vy, Math.min(4.39, 0.437 * impulse))
              u.on = false
              u.stun = 0.39
              u.grace = 0.91
              topple(u, false, 0.75)
            }
          }
        }
        f.x += sin(a) * push
        f.z += cos(a) * push
        q.x -= sin(a) * push
        q.z -= cos(a) * push
      }
  }
  football() {
    const b = this.ball
    for (const f of this.fighters) {
      if (f.y > b.y + 1.11 || b.y > f.y + 2 || dist(f, b) > 1.23) continue
      const a = atan2(b.x - f.x, b.z - f.z)
      const x = sin(a),
        z = cos(a),
        imp = (f.vx - b.vx) * x + (f.vz - b.vz) * z
      if (imp > 0) {
        if (imp > 3) contact(f, 'ball', a + PI, Math.min(4, imp * 0.251), b.y + 0.63)
        b.vx += x * imp * 1.4
        b.vz += z * imp * 1.4
      }
      b.x = f.x + x * 1.23
      b.z = f.z + z * 1.23
    }
    b.vx *= 0.989
    b.vz *= 0.989
    b.vy -= 18 * dt
    b.x += b.vx * dt
    b.z += b.vz * dt
    b.y += b.vy * dt
    b.rx += (b.vz * dt) / 0.64
    b.rz -= (b.vx * dt) / 0.64
    if (b.y < 0) {
      b.y = 0
      b.vy = -b.vy * 0.51
    }
    if (abs(b.z) > this.d - 0.46) {
      b.z = Math.sign(b.z) * (this.d - 0.46)
      b.vz *= -0.86
    }
    if (abs(b.x) > this.w - 0.39) {
      if (abs(b.z) < 1.78 && b.y < 1.84) {
        const side = b.x > 0 ? 0 : 1
        this.score[side]++
        this.resetTime = 1.16
        this.emit('goal', b)
        this.note(side ? 'Đội đỏ ghi bàn!' : 'Đội xanh ghi bàn!')
      } else {
        b.x = Math.sign(b.x) * (this.w - 0.39)
        b.vx *= -0.86
      }
    }
  }
  treasure() {
    for (const o of this.gems) {
      if (o.delay > 0) {
        o.delay -= dt
        continue
      }
      if (o.by) {
        const f = o.by
        if (hypot(f.x - (f.team ? 1 : -1) * (this.w - 1.8), f.z) < 1.53) {
          this.score[f.team] += o.value
          f.held = null
          f.cd = 0.24
          this.emit('goal', f)
          Object.assign(o, fresh(0, o.home), { y: 0.45, delay: 2.5 })
        }
      } else {
        o.x += o.vx * dt
        o.z += o.vz * dt
        o.vy -= 18 * dt
        o.y += o.vy * dt
        o.vx *= 0.981
        o.vz *= 0.981
        if (abs(o.x) > this.w - 0.42) {
          o.vx *= -0.69
          o.x = clamp(o.x, -(this.w - 0.42), this.w - 0.42)
        }
        if (abs(o.z) > this.d - 0.52) {
          o.vz *= -0.69
          o.z = clamp(o.z, -(this.d - 0.52), this.d - 0.52)
        }
        if (o.y < 0.45) {
          o.y = 0.45
          o.vy *= -0.32
        }
      }
    }
  }
  fuse() {
    this.clock -= dt
    if (this.clock <= 0) {
      const f = this.fighters[this.bomb]
      f.out = true
      this.emit('explode', f)
      this.clock = 10
      this.bomb = pick(this.alive).i
      this.lock = 0.64
    }
  }
  drive(f, k, bot) {
    const a = f.progress % tau
    f.boost = Math.max(0, f.boost - dt)
    f.oil = Math.max(0, f.oil - dt)
    f.draft = this.fighters.some(
      (g) => g !== f && abs(g.lane - f.lane) < 0.59 && (g.progress - f.progress + tau * 5) % tau < 0.41
    )
    f.turbo = Math.min(1, f.turbo + dt / (f.draft ? 2.36 : 5.54))
    let steer = k.x || 0,
      gas = -(k.z || 0),
      boost = k.hit
    if (bot) {
      const goal = gates.find(([pos]) => pos > a + 0.14) || gates[0]
      steer = clamp(((goal[2] ? goal[1] : -goal[1]) - f.lane) * 2, -1, 1)
      gas = 1
      boost = random() < 0.013 * this.level
    }
    if (boost && f.turbo >= 1) {
      f.boost = 1.09
      f.turbo = 0
      this.emit('dash', f)
    }
    f.lane = clamp(f.lane + steer * dt * 3.63, -1.49, 1.49)
    let max = gas > 0 ? 1.01 : gas < 0 ? 0 : 0.42
    if (bot) max *= [0.67, 0.84, 0.966][this.level]
    f.speed = lerp(f.speed, f.oil ? 0.31 : max + (f.boost ? 0.59 : 0), dt * 2.32)
    const next = a + dt * f.speed
    for (const [pos, lane, fast] of gates) {
      if (a < pos && next >= pos && abs(f.lane - lane) < 0.81) {
        if (fast) {
          f.boost = 0.84
          this.emit('dash', f)
        } else {
          f.oil = 0.96
          f.speed *= 0.41
          this.emit('hit', f)
        }
      }
    }
    f.progress += dt * f.speed
    Object.assign(f, lanePoint(f.progress, f.lane))
    f.a = heading(f.progress, f.lane) + f.oil * tau
    for (const g of this.fighters)
      if (f !== g && dist(f, g) < 1.04) {
        const s = f.lane === g.lane ? Math.sign(f.i - g.i) : Math.sign(f.lane - g.lane)
        f.lane = clamp(f.lane + s * dt * 1.93, -1.49, 1.49)
      }
  }
  fish(f, k, bot) {
    f.wait -= dt
    f.hookTime += dt
    const last = f.hook
    const tap = bot
      ? (f.wait <= 0.37 && f.hook === 'bite' && f.biteAI) || (f.hook === 'idle' && f.wait <= 0)
      : k.tap
    if (f.hook === 'wait' && f.wait <= 0) {
      f.hook = 'bite'
      f.wait = 0.94
      f.biteAI = random() < [0.35, 0.64, 0.85][this.level]
      this.emit('bite', f)
    } else if (f.hook === 'idle' && tap) {
      f.hook = 'wait'
      f.rare = random() < 0.3
      f.wait = 1.32 + random() * 2.26
      this.emit('jump', f)
    } else if ((f.hook === 'bite' && (tap || f.wait <= 0)) || (f.hook === 'wait' && tap)) {
      if (f.hook === 'bite' && tap) {
        f.award = f.rare && f.wait >= 0.59 ? 2 : 1
        f.points += f.award
        f.hook = 'caught'
        this.emit('goal', f)
      } else {
        f.hook = 'miss'
        this.emit('miss', f)
      }
      f.wait = 0.84
    } else if ((f.hook === 'caught' || f.hook === 'miss') && f.wait <= 0) {
      f.hook = 'idle'
      f.wait = random() * 0.72
    }
    if (last !== f.hook) f.hookTime = 0
    f.hold = f.hook === 'idle' ? 0.2 : 0.72
  }
  defend() {
    if (this.spawned < 30 && this.t >= this.spawnAt) {
      const a = random() * tau,
        r = Math.min((this.w - 0.35) / abs(sin(a)), (this.d - 0.23) / abs(cos(a)))
      const big = this.spawned % 4 === 3
      this.crabs.push({ x: r * sin(a), z: r * cos(a), a: a + PI, hp: big ? 2 : 1, big, delay: 0 })
      this.spawned++
      this.wave = Math.ceil(this.spawned / 10)
      this.spawnAt = this.t + (this.spawned % 10 ? 1.14 - 0.23 * this.wave : 4.5)
      if (this.spawned % 10 === 1) this.note('Đợt cua ' + this.wave + ' / 3')
    }
    this.crabs = this.crabs.filter((c) => {
      if (c.hp <= 0) return false
      c.delay = Math.max(0, c.delay - dt)
      const step = dt * (1.29 + 0.28 * this.wave) * (c.big ? 0.74 : 1)
      c.x += sin(c.a) * step
      c.z += cos(c.a) * step
      if (hypot(c.x, c.z) < 1.18) {
        this.health = Math.max(0, this.health - 1)
        this.emit('explode', c)
        return false
      }
      return true
    })
  }
}
