import { approach, assistRange, clearPath, playerTarget, reach, socialStep } from './playmates.js'
import { tickBalloon } from './balloon.js'
import { journal } from './camp/lake.js'
import {
  advanceChain,
  flipSpeed,
  inKickArc,
  interrupt,
  punchDuration,
  resetChain,
  startFlip,
  stepFlip,
  wind,
} from './combo.js'
import { danceDuration, danceFade } from './dance.js'
import { launch, returnToLand, swimStep } from './swim.js'
import { drive, dismount } from './scooter.js'
import { cast, tickLine, shoreline, stow, tickStow } from './waterfront.js'
import { beginPassage, passage, waitAtDoor } from './door.js'
import { aimPalm, gait, withinSwing } from './balance.js'
import { contact, preload, extension, topple, stepTumble } from './impact.js'
import {
  pads,
  places,
  bounds,
  blocked,
  obstruction,
  deckHeight,
  entrances,
  cafePlace,
  garagePlace,
} from './town.js'
import { route } from './walk.js'
export { pads, places, bounds, obstacles } from './town.js'
export const limit = (v, a, b) => Math.min(b, Math.max(a, v))
const clampX = (x) => limit(x, -bounds.x, bounds.x)
const clampZ = (z) => limit(z, bounds.minZ, bounds.maxZ)
const length = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const angle = (n) => Math.atan2(Math.sin(n), Math.cos(n))
let serial = 0
export const blank = () => ({
  balloon: null,
  shove: null,
  strike: null,
  approach: null,
  roam: false,
  tumble: null,
  hit: 0,
  stun: 0,
  down: 0,
  heavy: false,
  hand: -1,
  contacts: [],
  jumpDelay: 0,
  preload: 0,
  stagger: 0,
  punch: 0,
  chain: 0,
  pending: 0,
  chainTime: 0,
  flip: null,
  dance: null,
  x: 0,
  z: 5,
  y: 0,
  ground: 0,
  a: 0,
  i: 0,
  vx: 0,
  vz: 0,
  vy: 0,
  walk: 0,
  steps: null,
  palm: null,
  reaction: null,
  glance: 0,
  run: 0,
  sprinting: false,
  wallX: 0,
  wallZ: 0,
  on: true,
})
export class Plaza {
  constructor(bag = journal()) {
    this.bag = bag
    this.hero = blank()
    this.clearLine = (a, b) => clearPath(a, b, (x, z) => !blocked(x, z))
    this.catchCount = 0
    this.dayMode = 0
    this.winter = true
    this.reset()
  }
  reset(pad = -1) {
    const p = pads[pad]
    Object.assign(this.hero, blank(), p ? { x: p.x, z: p.z + 2.56 * p.front } : null)
    this.prevCamX = this.camX = this.hero.x
    this.prevCamZ = this.camZ = this.hero.z
    this.viewAngle = this.orbit = this.pitch = this.pitchGoal = 0
    this.swim = this.bike = this.shore = this.bank = this.door = null
    this.angling = this.fishing = this.stowing = null
    this.near = -1
    this.route = []
    this.progress = 0
    this.destination = -1
    this.moved = this.overview = false
    this.active = this.tour = this.spot = -1
    this.elapsed = 0
    this.serial = 0
    this.welcome = null
    this.exitSeat = -1
    this.exitTime = 0
    this.time = this.nextPunch = 0
    this.queued = 0
    this.contact = this.sound = null
    this.friends = [-1, 1, 1].map((side, i) => ({
      ...blank(),
      i: i + 1,
      x: side * (i === 2 ? 10 : 3.35),
      z: i === 0 ? 3.83 : i === 1 ? 4.34 : -5,
      a: -side * 1.14,
      offsetX: 0,
      offsetZ: 0,
      pause: 0,
      combo: 0,
      lastHit: -1,
      cycle: (i + 1) * 1.57,
    }))
  }
  leaveHall(i) {
    this.reset()
    beginPassage(this, i, true)
  }
  canDance() {
    const f = this.hero
    return (
      !this.swim &&
      !this.bike &&
      !this.door &&
      !this.overview &&
      !this.fishing &&
      !this.stowing &&
      !this.exitTime &&
      !this.route.length &&
      this.active < 0 &&
      this.near < 0 &&
      !f.stun &&
      !f.balloon &&
      !f.flip &&
      !f.punch &&
      !f.preload &&
      !f.tumble &&
      f.on
    )
  }
  dance(balloon = false) {
    const h = this.hero
    if (h.balloon) {
      if (h.balloon.release < 0) {
        h.balloon.release = 0
        if (this.townView && h.balloon.obstructed) this.orbit = h.a
      }
      return
    }
    if (h.dance) {
      h.dance.stopping = true
      return
    }
    if (!this.canDance()) return
    this.stop()
    this.moved = true
    this.queued = 0
    this.contact = null
    interrupt(h)
    h.a = this.viewAngle
    if (balloon) {
      // Pick a clear sight line before takeoff. Never turn a spectator's camera.
      let obstructed = false
      if (this.townView) {
        for (const offset of [0, 0.46, -0.46, 0.94, -0.94, 1.52, -1.52, 2.13, -2.13, Math.PI]) {
          const a = this.viewAngle + offset
          const eye = { x: h.x + 16.5 * Math.sin(a), z: h.z + 16.5 * Math.cos(a) }
          if (clearPath(h, eye, (x, z) => !obstruction(x, z, 0.38, 1.85))) {
            obstructed = offset !== 0
            h.a = a
            break
          }
        }
      }
      h.balloon = { age: 0, release: -1, obstructed }
      h.approach = h.shove = null
      h.walk = h.run = h.vy = 0
      h.steps = null
    } else h.dance = { age: 0, weight: 0, stopping: false }
  }
  canCast() {
    const h = this.hero
    return !!(
      this.bag.held?.rod &&
      this.bank &&
      h.on &&
      !this.route.length &&
      !this.bike &&
      !this.swim &&
      !this.overview &&
      !this.door &&
      !this.fishing &&
      !this.stowing &&
      !this.exitTime &&
      !h.flip &&
      !h.punch &&
      !h.tumble &&
      !h.dance &&
      this.active < 0 &&
      this.near < 0
    )
  }
  cast() {
    if (this.canCast()) cast(this)
  }
  explore(i) {
    if (this.swim) return returnToLand(this, () => this.explore(i))
    if (this.door) return
    const p = places[i]
    this.walkTo(p.at.x, p.at.z)
    this.tour = this.route.length ? i : -1
  }
  neighbour() {
    if (this.bike || this.route.length || this.active >= 0 || this.spot >= 0 || this.overview) return
    return this.friends.find((f) => !f.tumble && length(f, this.hero) < 2.97)
  }
  use() {
    if (this.hero.flip || this.hero.dance) return
    if (this.swim) return returnToLand(this)
    if (this.door) return
    if (this.bike) return this.stop()
    if (this.fishing || (this.spot < 0 && this.canCast())) {
      this.cast()
      return
    }
    if (this.active >= 0) {
      this.stop()
      return
    }
    if (this.spot >= 0) this.explore(this.spot)
    else {
      const friend = this.neighbour()
      if (!friend) return
      this.welcome = { friend, until: this.time + 3.2 }
      this.hero.a = Math.atan2(friend.x - this.hero.x, friend.z - this.hero.z)
      this.sound = 'click'
    }
  }
  stop() {
    if (this.door) return
    this.hero.balloon = this.hero.approach = this.hero.dance = null
    resetChain(this.hero)
    if (this.bike) dismount(this)
    stow(this)
    const activity = places[this.active]?.id
    if (activity === 'bench' || activity === 'spray') {
      this.exitElapsed = this.elapsed
      this.exitSeat = this.active
      this.exitTime = 0.42 * Math.min(1, this.elapsed / (activity === 'spray' ? 0.55 : 0.46))
    }
    this.welcome = null
    this.active = this.tour = -1
    this.elapsed = 0
    this.route = []
    this.destination = -1
    this.hero.vx = this.hero.vz = 0
    this.hero.sprinting = false
    this.progress = 0
    this.near = -1
  }
  walkTo(x, z, target = -1) {
    if (this.swim) return returnToLand(this, () => this.walkTo(x, z, target))
    if (this.door || this.hero.balloon) return
    this.stop()
    this.destination = target
    this.route = route(this.hero, { x: clampX(x), z: clampZ(z) })
  }
  visit(i) {
    this.walkTo(pads[i].x, pads[i].z, i)
  }
  // Keep at most one four-punch sequence, including the swing in progress.
  spar(input, dt) {
    const h = this.hero
    this.time += dt
    for (const f of [h, ...this.friends]) f.contacts.length = 0
    stepTumble(h, dt)
    h.hit = Math.max(0, h.hit - dt * 4.8)
    h.stun = Math.max(0, h.stun - dt)
    h.down = h.heavy && h.tumble ? Math.min(1, h.tumble.age * 5) * (1 - h.tumble.progress) : h.hit * 0.22
    const received = this.phone?.incoming
    if (received && h.roam) {
      this.phone.incoming = null
      if (!h.balloon && received.until > performance.now()) {
        interrupt(h)
        h.dance = h.approach = this.contact = this.welcome = null
        this.queued = 0
        this.impact(h, received.power === 4, received.hand, false, received)
      }
    }
    const flying = tickBalloon(h, dt)
    const active =
      flying ||
      h.tumble ||
      h.stun > 0 ||
      this.door ||
      this.swim ||
      this.fishing ||
      this.active >= 0 ||
      this.tour >= 0 ||
      this.destination >= 0 ||
      this.exitTime > 0
    if (active) {
      interrupt(h)
      this.queued = 0
      this.contact = null
    }
    const dance = h.dance
    if (dance) {
      dance.age += dt
      if (input.jump || input.hit || input.tap || dance.age >= danceDuration) dance.stopping = true
      dance.weight = limit(dance.weight + dt * (dance.stopping ? -1 / danceFade : 8), 0, 1)
      if (!dance.weight) h.dance = null
    }
    if (this.contact) aimPalm(h, this.contact)
    if (!h.punch) h.palm = null
    const before = h.punch
    h.punch = Math.max(0, h.punch - dt / punchDuration)
    if (h.punch < 1e-7) h.punch = 0
    advanceChain(h, input.tap, dt)
    if (h.chain === 4 && !h.punch && h.on) {
      this.queued = 0
      startFlip(h)
    }
    if (h.flip)
      stepFlip(
        h,
        dt,
        23,
        () => {
          this.sound = 'jump'
        },
        (move) => {
          const remote = playerTarget(this, null, (p) => inKickArc(h, p, 2.36))
          if (remote) {
            this.strike(remote, move.side, false)
            return true
          }
          const target = this.friends
            .filter((f) => inKickArc(h, f, 2.36))
            .sort((a, b) => length(h, a) - length(h, b))[0]
          if (!target) return false
          this.impact(target, true, move.side)
          return true
        }
      )
    if (this.contact && before > 1 - extension && h.punch <= 1 - extension) {
      const f = this.contact.peer
        ? playerTarget(this, this.contact.peer, (p) => {
            const a = Math.atan2(p.x - h.x, p.z - h.z)
            return Math.cos(a - h.a) >= 0.36 && Math.abs(h.y - p.y) < 1.48
          })
        : this.contact
      this.contact = null
      if (f && Math.hypot(f.x - h.x, f.z - h.z) < 2.34 && h.y - h.ground < 1.16 && withinSwing(h, h.palm)) {
        const keep = !!(input.hit || input.tap || h.pending)
        if (f.id) this.strike(f, h.hand, keep)
        else this.impact(f, false, h.hand, keep)
      }
    }
    let near,
      companion,
      range = 2.23
    for (const f of this.friends) {
      // Finish the exchange in place, then resume the interrupted stroll.
      stepTumble(f, dt)
      f.spin = (f.spin || 0) * Math.exp(-dt * 12)
      f.pause = Math.max(0, f.pause - dt)
      const oldX = f.x,
        oldZ = f.z
      if (!f.pause && !f.tumble) f.cycle += dt * 0.51
      const side = f.i === 1 ? -1 : 1,
        cycle = f.cycle
      f.hit = Math.max(0, f.hit - dt * 4.8)
      f.stun = Math.max(0, f.stun - dt)
      f.down += (Number(f.stun > 0.144) * 0.5 - f.down) * Math.min(1, dt * 18)
      const drag = Math.exp(-dt * (f.tumble && f.physical ? (f.on ? 4 : 0.14) : 8))
      f.vx *= drag
      f.vz *= drag
      f.offsetX = (f.offsetX + f.vx * dt) * Math.exp(-dt * 9.0)
      f.offsetZ = (f.offsetZ + f.vz * dt) * Math.exp(-dt * 9.0)
      f.vy -= dt * 19
      f.y = Math.max(f.ground, f.y + dt * f.vy)
      f.on = f.y === f.ground
      if (f.on && f.vy < -1.7) contact(f, 'floor', 0, -f.vy, 0.1, 0, 20)
      if (f.on) f.vy = 0
      const x = (f.stroll?.x ?? side * (f.i === 3 ? 10 : 3.66)) + 0.65 * Math.sin(cycle)
      const z = (f.stroll?.z ?? (f.i === 1 ? 3.79 : f.i === 2 ? 4.37 : -5)) + 0.5 * Math.cos(cycle)
      const dx = x - h.x,
        dz = z - h.z,
        d = Math.hypot(dx, dz)
      // A visitor pushed past the centre of its patrol must pass around
      // the runner. Projecting the patrol radius through zero used to flip
      // the goal by 4.2 m in a single tick, right through both dolls.
      const rx = f.x - h.x,
        rz = f.z - h.z
      const span = Math.hypot(rx, rz)
      let tx = x,
        tz = z
      if (d < 2.103 || span < 2.103) {
        const current = Math.atan2(rx, rz)
        const target = d > 0.001 ? Math.atan2(dx, dz) : current
        const around = angle(target - current)
        const speed = Math.hypot(h.vx, h.vz)
        const closing = (h.vx * rx + h.vz * rz) / Math.max(0.001, span)
        // Let a light contact land. When the player keeps running, take a
        // sidestep and keep that side while the two centres pass each other.
        if (!f.passSide && closing > 3.4 && span < 2.04) {
          f.passSide = Math.sign(rx * h.vz - rz * h.vx) || side
        }
        if (speed < 1 || span > 2.3) f.passSide = 0
        const turn =
          f.passSide && closing > 0 ? f.passSide * Math.min(0.86, 0.114 * speed) : limit(around, -0.56, 0.56)
        const a = current + turn
        const range = Math.max(d, 2.103)
        tx = h.x + Math.sin(a) * range
        tz = h.z + Math.cos(a) * range
      } else f.passSide = 0
      const weight = 1 - Math.exp(-dt * 12)
      if (f.tumble && f.physical) {
        // Keep the patrol and player-separation attractors off the fallen body.
        f.x += f.vx * dt
        f.z += f.vz * dt
        f.returning = true
        f.offsetX = f.offsetZ = 0
      } else {
        const ex = tx + f.offsetX - f.x,
          ez = tz + f.offsetZ - f.z
        const follow = f.returning
          ? Math.min(weight, (2.92 * dt) / Math.max(0.001, Math.hypot(ex, ez)))
          : weight
        const rate = Math.min(follow, (8.7 * dt) / Math.max(0.001, Math.hypot(ex, ez)))
        f.x += ex * rate
        f.z += ez * rate
        if (Math.hypot(ex, ez) < 0.09) f.returning = false
        // If a shoulder check blocks this step, shorten the patrol command
        // at the actual centre of support. Never drive the visitor through
        // the player to reach the other side of the patrol circle.
        if (f.physical?.active && !f.pause && !f.hit && !f.returning) {
          const { Tummy, Pelvis } = f.physical.bodies
          const px = f.x - (0.47 * Tummy.p.x + 0.53 * Pelvis.p.x)
          const pz = f.z - (0.47 * Tummy.p.z + 0.53 * Pelvis.p.z)
          const gap = Math.hypot(px, pz)
          if (gap > 0.34) {
            const back = Math.min(gap - 0.34, dt * 11) / gap
            f.x -= px * back
            f.z -= pz * back
          }
        }
      }
      if (f.stroll) {
        if (blocked(f.x, f.z)) {
          f.x = oldX
          f.z = oldZ
        }
        f.ground = deckHeight(f.x, f.z)
        if (f.on) f.y = f.ground
      }
      gait(f, f.x - oldX, f.z - oldZ, dt, 0.94)
      const glance = angle(Math.atan2(h.x - f.x, h.z - f.z) - f.a)
      const lookAtPlayer = d < 5.35 && d > 2.66 && Math.abs(glance) < 1.47
      f.glance += ((lookAtPlayer ? glance * 0.39 : 0) - f.glance) * weight
      if (!f.tumble)
        f.a = f.returning
          ? Math.atan2(f.x - oldX, f.z - oldZ)
          : d < 2.66
            ? Math.atan2(h.x - f.x, h.z - f.z)
            : -side * 0.91 + Math.sin(cycle) * 0.22
      const gap = Math.hypot(f.x - h.x, f.z - h.z)
      if (!f.tumble && gap <= assistRange && (!companion || length(companion, h) > gap)) companion = f
      if (gap < range) {
        range = gap
        near = f
      }
    }
    if (active || h.flip || (dance && !dance.stopping)) {
      h.approach = null
      return
    }
    const chasing = approach(this, input)
    if (chasing) {
      Object.assign(h.approach, { x: chasing.x, z: chasing.z })
      return
    }
    if (input.jump || !h.on) resetChain(h)
    this.queued = input.tap ? 0.17 : Math.max(0, this.queued - dt)
    if ((input.hit || this.queued || h.pending) && this.time + 1e-7 >= this.nextPunch) {
      const peer = playerTarget(this, null, (p) => Math.abs(h.y - p.y) < 1.35)
      if (peer && length(peer, h) <= reach) near = { peer: peer.id, x: peer.x, z: peer.z }
      else if (
        h.roam &&
        h.on &&
        !input.jump &&
        !this.route.length &&
        Math.hypot(input.x || 0, input.z || 0) < 0.26
      ) {
        const target = peer || (!near && companion && this.clearLine(h, companion) ? companion : null)
        if (target) {
          this.queued = 0
          h.approach = {
            taps: 0,
            id: peer?.id,
            friend: peer ? null : companion,
            until: this.time + 0.59,
            x: target.x,
            z: target.z,
          }
          h.a = Math.atan2(target.x - h.x, target.z - h.z)
          h.vx = h.vz = 0
          this.welcome = null
          return
        }
      }
      this.nextPunch = this.time + punchDuration
      this.queued = 0
      wind(h)
      if (!h.on || input.jump) resetChain(h)
      this.contact = near
      h.palm = null
      aimPalm(h, near)
      if (near) {
        h.a = Math.atan2(near.x - h.x, near.z - h.z)
        if (!near.peer) near.pause = Math.max(near.pause, 0.31)
      } else this.sound = 'miss'
    }
  }
  strike(target, hand, keep) {
    const h = this.hero
    const angle = Math.atan2(target.x - h.x, target.z - h.z)
    h.strike = { id: ++serial, target: target.id, keep, until: performance.now() + 360 }
    contact(h, 'recoil', angle + Math.PI, h.flip ? 1.67 : 1, 1.46, hand)
    this.sound = 'hit'
  }
  impact(f, kick, hand, continuing = false, received) {
    const h = this.hero
    const angle = received?.angle ?? Math.atan2(f.x - h.x, f.z - h.z)
    f.impactAngle = angle
    f.combo = received ? Math.floor(received.power) : this.time - f.lastHit < 0.56 ? (f.combo % 3) + 1 : 1
    f.lastHit = this.time
    // In a committed flurry keep the third blow as a stagger so the
    // airborne finisher can still meet a standing target.
    const stagger = received?.power === 2.5 || (f.combo === 3 && continuing && h.chain === 3)
    f.heavy = kick || (f.combo === 3 && !stagger)
    if (f.heavy || f.tumble) topple(f, false, f.heavy ? 0.86 : 0.43)
    contact(
      f,
      kick ? 'kick' : 'punch',
      angle,
      kick ? 7.55 : stagger ? 5.13 : f.heavy ? 6.34 : f.combo === 2 ? 4.29 : 3.29,
      kick ? Math.min(2, h.y - h.ground + 1.055) : 1.455 + 0.117 * hand,
      hand,
      kick ? 0.37 : 0.16,
      kick ? null : h.palm
    )
    if (!received) contact(h, 'recoil', angle + Math.PI, f.heavy ? 1.67 : 1, 1.46, hand)
    f.spin = hand * (f.heavy ? 0.23 : 0.128)
    f.pause = f.heavy ? 0.82 : 0.61
    const shove = kick ? 4.4 : f.heavy ? 2.53 : f.combo === 2 ? 3.27 : 2.58
    if (received) {
      f.shove = { speed: shove, drag: kick ? 2.35 : f.heavy ? 3.48 : 10.8, angle }
      f.vx = f.vz = 0
    } else {
      f.vx = Math.sin(angle) * shove
      f.vz = Math.cos(angle) * shove
    }
    f.vy = kick ? 5.08 : stagger ? 2.03 : f.heavy ? 4.03 : f.combo === 2 ? 1.85 : 0.92
    f.on = false
    f.hit = 1
    f.stun = 0.241
    this.sound = 'hit'
  }
  cameraAt(alpha = 1) {
    return [
      this.prevCamX + alpha * (this.camX - this.prevCamX),
      this.prevCamZ + alpha * (this.camZ - this.prevCamZ),
    ]
  }
  step(input, dt) {
    this.prevCamX = this.camX
    this.prevCamZ = this.camZ
    const h = this.hero
    if (this.door) {
      this.spar({}, dt)
      return passage(this, dt)
    }
    if (this.bike) {
      drive(this, input, dt)
      return -1
    }
    tickStow(this, dt)
    const damping = 1 - Math.exp(-dt * 18)
    if (this.near >= 0 && this.progress > 0.09 && !input.x && !input.z) {
      this.orbit = entrances[this.near].yaw
      this.pitchGoal = 0
    }
    const sitting = places[this.active]?.id === 'bench'
    this.viewAngle += angle(this.orbit - this.viewAngle) * (sitting ? 1 - Math.exp(-dt * 8) : damping)
    this.pitch += (this.pitchGoal - this.pitch) * damping
    const c = Math.cos(this.viewAngle),
      s = Math.sin(this.viewAngle)
    const right = input.x || 0,
      down = input.z || 0
    let dx = right * c + down * s,
      dz = down * c - right * s
    if (this.swim) {
      this.spar({}, dt)
      return swimStep(this, dx, dz, input, dt)
    }
    if (this.fishing) {
      if (dx || dz || input.jump) this.stop()
      else {
        this.spar({}, dt)
        tickLine(this, dt)
        this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 8))
        this.camZ += (h.z - this.camZ) * (1 - Math.exp(-dt * 7))
        return -1
      }
    }
    if ((dx || dz || input.jump) && (this.route.length || this.active >= 0 || this.destination >= 0))
      this.stop()
    this.exitTime = Math.max(0, this.exitTime - dt)
    const floating = !!h.balloon
    this.spar(this.stowing ? {} : input, dt)
    if (floating) return -1
    if (h.tumble || h.stun) {
      dx = dz = 0
      input = {}
      this.route = []
      this.destination = this.tour = -1
    }
    if (
      this.welcome &&
      (this.time >= this.welcome.until || dx || dz || input.jump || h.punch || this.route.length)
    )
      this.welcome = null
    if (this.active >= 0) {
      this.elapsed += dt
      this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 9))
      this.camZ += (h.z - this.camZ) * (1 - Math.exp(-dt * 9))
      const p = places[this.active]
      h.a = p.id === 'bench' ? p.yaw : p.id === 'ride' ? 0 : Math.atan2(-p.offsetX, -p.offset)
      h.run = 0
      const duration = p.id === 'show' ? danceDuration + danceFade : 5.7
      if (this.elapsed > duration && !['ride', 'bench', 'wheel', 'look', 'sail'].includes(p.id)) this.stop()
      return -1
    }
    while (this.route.length) {
      const dest = this.route[0]
      dx = dest.x - h.x
      dz = dest.z - h.z
      if (Math.hypot(dx, dz) > 0.012) break
      if (this.route.length === 1 && !h.on) {
        dx = dz = 0
        break
      }
      this.route.shift()
      if (!this.route.length) h.vx = h.vz = 0
      dx = dz = 0
      if (!this.route.length && this.tour !== -1 && h.on) {
        // Use the walking camera throughout the sit. Yaw describes the eye,
        // while the bench yaw describes the direction the animal faces.
        const seat = places[this.tour]
        if (seat?.id === 'bench') this.orbit = seat.yaw + Math.PI
        this.active = this.tour === cafePlace || this.tour === garagePlace ? -1 : this.tour
        this.serial++
        this.tour = -1
        this.elapsed = 0
        h.vx = h.vz = 0
      }
    }
    const d = Math.hypot(dx, dz)
    h.sprinting = !this.route.length && d > 0.04 && !!(input.sprint || input.dash) && (h.on || h.sprinting)
    const speed = this.route.length
      ? Math.min(13.5, 7.8 + d * 2.1, d / dt)
      : (h.sprinting ? 9 : 6.4) * Math.min(1, d)
    if (d) {
      this.moved = true
      if (!this.contact && !h.approach && !h.flip && !h.dance && h.punch < 0.39)
        h.a += angle(Math.atan2(dx, dz) - h.a) * (1 - Math.exp(-dt * 17))
    }
    const cutting = dx * h.vx + dz * h.vz < -0.35
    const response = !h.on ? 8.37 : cutting ? 10.6 : d ? 13.45 : 13.97
    const accel = this.route.length || this.tour >= 0 ? 1 : 1 - Math.exp(-dt * response)
    h.vx += ((d ? (dx * speed) / d : 0) - h.vx) * accel
    h.vz += ((d ? (dz * speed) / d : 0) - h.vz) * accel
    if (h.flip) {
      const forward = flipSpeed(h)
      h.vx = forward * Math.sin(h.flip.heading)
      h.vz = forward * Math.cos(h.flip.heading)
      h.sprinting = false
    }
    if (Math.abs(h.vx) < 0.006) h.vx = 0
    if (Math.abs(h.vz) < 0.006) h.vz = 0
    const ox = h.x,
      oz = h.z
    let x = clampX(h.x + h.vx * dt),
      z = clampZ(h.z + h.vz * dt)
    // Keep steering live along the tangent and back out of a contact. If
    // the physical centre cannot follow (e.g. a pin in a corner), don't
    // let the stick, foot targets and camera keep advancing through it.
    let constrained = false
    if (!this.route.length && h.physical?.active && h.on && !h.punch) {
      const { Tummy, Pelvis } = h.physical.bodies
      const rx = ox - (Tummy.p.x * 0.47 + Pelvis.p.x * 0.53)
      const rz = oz - (Tummy.p.z * 0.47 + Pelvis.p.z * 0.53)
      const gap = Math.hypot(rx, rz)
      const limit = 0.64 * h.physical.size
      if (gap > limit - 0.16) {
        const outward = ((x - ox) * rx + (z - oz) * rz) / gap
        const blockedStep = Math.max(0, outward - Math.max(0, limit - gap))
        if (blockedStep > 0) {
          x = clampX(x - (rx * blockedStep) / gap)
          z = clampZ(z - (rz * blockedStep) / gap)
          constrained = true
        }
      }
    }
    if (!blocked(x, z)) {
      h.x = x
      h.z = z
    } else if (!blocked(x, h.z)) h.x = x
    else if (!blocked(h.x, z)) h.z = z
    if (h.roam || h.shove) {
      const px = h.x,
        pz = h.z
      socialStep(this, ox, oz, dt, this.route.length)
      h.x = clampX(h.x)
      h.z = clampZ(h.z)
      if (blocked(h.x, h.z)) {
        h.x = px
        h.z = pz
        h.approach = null
      }
    }
    this.shore = !this.route.length && this.active < 0 && h.on ? shoreline(h.x, h.z) : null
    this.bank = this.shore?.bridge ? null : this.shore
    this.spot = places.findIndex((p) => length(h, p.at) < 2.38)
    gait(h, h.x - ox, h.z - oz, dt, 1.118)
    // Transfer only the blocked component, once per impact. Continuous
    // stick pressure must not feed the tangential speed back into the wall.
    const wallX = !constrained && !this.route.length && ox === h.x ? Math.sign(h.vx) : 0
    const wallZ = !constrained && !this.route.length && oz === h.z ? Math.sign(h.vz) : 0
    const nx = wallX && wallX !== h.wallX ? -h.vx : 0
    const nz = wallZ && wallZ !== h.wallZ ? -h.vz : 0
    const incoming = Math.hypot(nx, nz)
    if (incoming > 1.3) contact(h, 'wall', Math.atan2(nx, nz), incoming, 1.39)
    if (wallX) h.vx = 0
    if (wallZ) h.vz = 0
    // The rejected trial can leave up to one sprint tick of clearance.
    // Moving into that last sliver isn't a second impact. Re-arm only
    // after actually clearing the side, including sliding past a corner.
    const edgeX = h.x + 0.112 * h.wallX
    const edgeZ = h.z + 0.112 * h.wallZ
    h.wallX = wallX || (h.wallX && (blocked(edgeX, h.z) || edgeX !== clampX(edgeX)) ? h.wallX : 0)
    h.wallZ = wallZ || (h.wallZ && (blocked(h.x, edgeZ) || edgeZ !== clampZ(edgeZ)) ? h.wallZ : 0)
    h.ground = deckHeight(h.x, h.z)
    if (h.on) h.y = h.ground
    if (
      input.jump &&
      !h.flip &&
      h.on &&
      this.shore &&
      d > 0.14 &&
      dx * Math.sin(this.shore.angle) + dz * Math.cos(this.shore.angle) > 0.45 * d &&
      launch(this)
    )
      return -1
    if (preload(h, input.jump && h.on && !h.flip, dt)) {
      h.vy = 8.4
      h.on = false
    }
    h.vy -= dt * 23
    h.y = Math.max(h.ground, h.y + h.vy * dt)
    if (h.y === h.ground) {
      if (h.vy < -1.6) contact(h, 'floor', 0, -h.vy, 0.1, 0, 20)
      h.vy = 0
      h.on = true
    }
    this.camX += (h.x - this.camX) * (1 - Math.exp(-dt * 8))
    this.camZ += (h.z - this.camZ) * (1 - Math.exp(-dt * 7))
    const near = this.phone?.mode
      ? -1
      : entrances.findIndex(
          (p, i) =>
            this.tour < 0 &&
            this.active < 0 &&
            !this.route.length &&
            (this.destination < 0 || this.destination === i) &&
            (p.side
              ? Math.abs(h.z - p.z) < 1.18 && h.x <= p.doorX && h.x > p.x - 1.1
              : Math.abs(h.x - p.x) < 1.38 && (h.z - p.doorZ) * p.front >= 0 && (h.z - p.z) * p.front < 1.25)
        )
    if (near < 0 && !this.route.length) this.destination = -1
    if (near !== this.near) {
      this.near = near
      this.progress = 0
    }
    if (
      near !== -1 &&
      h.on &&
      !h.preload &&
      !h.punch &&
      !h.flip &&
      !h.dance &&
      Math.hypot(h.x - ox, h.z - oz) < dt * 0.42
    ) {
      this.progress = Math.min(1, this.progress + dt / waitAtDoor)
      h.a += angle(Math.PI + entrances[near].yaw - h.a) * (1 - Math.exp(-dt * 8))
      if (this.progress >= 1 - 1e-8) beginPassage(this, near, false)
    } else this.progress = 0
    return -1
  }
}
