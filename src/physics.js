import { beaches, beachGrid, beachShelf, promenade } from './coast.js'
import { clothes } from './wardrobe.js'
import R from '@dimforge/rapier3d-compat'
import { Vector3, Quaternion } from 'three'
import { Puppet } from './puppet.js'
import { dt, piers, hurdles } from './rules.js'
import { bounds, obstacles, bridges, deckPoint, crown } from './town.js'

let ready
export function initPhysics() {
  return (ready ??= R.init())
}
const surface = (16 << 16) | 15
const mask = (index, ignore = 0) => ((1 << index) << 16) | (31 ^ (1 << index) ^ ignore)
const point = new Vector3(),
  q = new Quaternion()
function setMask(puppet, bits) {
  for (const b of puppet.list) b.collider.setCollisionGroups(bits)
}
export class PhysicsWorld {
  puppets = []
  links = []
  clear() {
    for (const p of this.puppets) {
      if (p.f.physical === p) {
        p.f.physical = null
        p.f.rigContacts = null
      }
    }
    this.puppets = []
    this.links = []
    this.sliders = null
    this.world?.free()
    this.world = null
    this.game = null
  }
  setup(game, roster, order) {
    this.clear()
    const world = (this.world = new R.World({ x: 0, y: -23.85, z: 0 }))
    world.timestep = dt
    world.numSolverIterations = 7
    this.game = game
    const slab = (x, y, z, w, h, d) =>
      world.createCollider(
        R.ColliderDesc.cuboid(w, h, d)
          .setTranslation(x, y, z)
          .setFriction(0.435)
          .setRestitution(0.175)
          .setCollisionGroups(surface)
      )
    if (game.hero) {
      // The flat floor must stop at the beach. A slab underneath the
      // whole map would hold the active rig above the sloping sand.
      const floor = (left, right, top, bottom) =>
        slab((left + right) / 2, -0.32, (top + bottom) / 2, (right - left) / 2, 0.32, (bottom - top) / 2)
      const edge = bounds.x + 2
      floor(-edge, edge, bounds.minZ - 2, beachShelf)
      floor(-edge, edge, promenade, bounds.maxZ + 2)
      function surfaceMesh(points, faces) {
        world.createCollider(
          R.ColliderDesc.trimesh(points, faces, R.TriMeshFlags.FIX_INTERNAL_EDGES)
            .setFriction(0.435)
            .setRestitution(0.175)
            .setCollisionGroups(surface)
        )
      }
      let left = -edge
      for (const bay of beaches) {
        floor(left, bay.left, beachShelf, promenade)
        const grid = beachGrid(bay)
        surfaceMesh(grid.points, grid.faces)
        left = bay.right
      }
      floor(left, edge, beachShelf, promenade)
      // A single strip per span avoids a row of box edges under a moving foot.
      for (const d of bridges) {
        const points = [],
          triangles = []
        for (let i = 0; i <= d.length * 2; i++) {
          const z = d.end + i / 2
          for (const side of [-1, 1]) {
            const [px, pz] = deckPoint(d, z, d.half * side)
            points.push(px, crown(d, z), pz)
          }
          if (i) {
            const k = 2 * i
            triangles.push(k - 2, k, k - 1, k - 1, k, k + 1)
          }
        }
        surfaceMesh(new Float32Array(points), new Uint32Array(triangles))
      }
      for (const o of obstacles) {
        if (o.deck?.crown) {
          const d = o.deck
          const n = Math.ceil(d.length / 1.64)
          for (let i = 0; i < n; i++) {
            const z = d.end + ((i + 0.5) * d.length) / n
            const half = (o.height + crown(d, z)) / 2,
              step = d.length / (2 * n)
            if (d.east) slab(z, half, o.z, step, half, o.halfDepth).setFriction(0.119)
            else slab(o.x, half, z, o.halfWidth, half, step).setFriction(0.119)
          }
          continue
        }
        // Plush slides against an upright wall. Preserve the traction on
        // the ground, particularly when both arms graze a narrow passage.
        const half = o.height / 2
        if (!o.round) {
          const body = slab(o.x, half, o.z, o.halfWidth, half, o.halfDepth)
          body.setFriction(0.119)
          if (o.yaw) body.setRotation({ x: 0, y: Math.sin(o.yaw / 2), z: 0, w: Math.cos(o.yaw / 2) })
        } else {
          // The fountain and planters have round rims.
          const points = []
          for (let i = 0; i < 24; i++) {
            const a = (i * Math.PI) / 12
            for (const side of [-1, 1])
              points.push(Math.sin(a) * o.halfWidth, side * half, Math.cos(a) * o.halfDepth)
          }
          world.createCollider(
            R.ColliderDesc.convexHull(new Float32Array(points))
              .setTranslation(o.x, half, o.z)
              .setFriction(0.119)
              .setCollisionGroups(surface)
          )
        }
      }
    } else {
      if (game.id === 'run') {
        for (const [a, b] of piers) slab(0, -0.32, (a + b) * 0.5, game.w, 0.32, (a - b) * 0.5)
        for (const z of hurdles) slab(0, 0.222, z, game.w, 0.222, 0.113)
        this.sliders = game.slide.map((s) => {
          const rb = world.createRigidBody(
            R.RigidBodyDesc.kinematicPositionBased().setTranslation(s.x, 0.395, s.z)
          )
          world.createCollider(R.ColliderDesc.cuboid(1.248, 0.395, 0.223).setCollisionGroups(surface), rb)
          return rb
        })
      } else this.floor = slab(0, -0.32, 0, game.w, 0.32, game.d)
      if (game.id !== 'raft') {
        for (const s of [-1, 1]) {
          slab(s * (game.w + 0.4), 1.5, game.id === 'run' ? -31 : 0, 0.4, 1.5, game.d + 0.4)
          if (game.id !== 'run') slab(0, 1.5, s * (game.d + 0.4), game.w, 1.5, 0.4)
        }
      }
    }
    this.puppets = roster.map(
      (f, i) =>
        new Puppet(
          world,
          f,
          order[i],
          game.hero ? (i ? 0.94 : 1.118) : game.id === 'run' ? 0.876 : 0.939,
          mask(i)
        )
    )
  }
  grip(p) {
    const f = p.f
    const current = this.links[f.i]
    if (current && f.held === current.o && f.grip) {
      // Bounded extension limits both stretch and the spring force. The
      // game also checks the centre constraint before reaching this point.
      for (let i = 0; i < 2; i++) {
        const wrist = p.bodies['Elbow' + (i ? 1 : -1)]
        const joint = current.joints[i]
        const trunk = current.other.bodies.Tummy
        const gap = point
          .copy(joint.anchor1())
          .applyQuaternion(wrist.q)
          .add(wrist.p)
          .sub(trunk.p)
          .applyQuaternion(q.copy(trunk.q).invert())
          .distanceTo(joint.anchor2())
        if (gap > 1.62) {
          this.game.release(f, false)
          break
        }
      }
    }
    if (current && (!f.grip || !f.held || f.held !== current.o || f.out || f.held.out)) {
      for (const j of current.joints) this.world.removeImpulseJoint(j, true)
      this.links[f.i] = null
      setMask(p, mask(f.i))
      setMask(current.other, mask(current.other.f.i))
    }
    if (this.links[f.i]) {
      // Slide the grip underneath the chest as it rolls into both paws.
      const body = current.other.bodies.Tummy
      for (let i = 0; i < 2; i++) {
        const handle = i ? f.grip.right : f.grip.left
        const local = point
          .copy(handle)
          .sub(body.p)
          .applyQuaternion(q.copy(body.q).invert())
          .clampLength(0.29, 0.582)
        const joint = current.joints[i]
        const rest = joint.anchor2()
        local.lerp(rest, 0.79)
        joint.setAnchor2(local)
      }
      return
    }
    if (!f.grip || !f.held || this.links[f.i] || f.out || f.held.out) return
    const other = this.puppets[f.held.i]
    const pair = (this.links[f.i] = { o: f.held, other, joints: [] })
    const body = other.bodies.Tummy
    setMask(p, mask(f.i, 1 << other.f.i))
    setMask(other, mask(other.f.i, 1 << f.i))
    for (const s of [-1, 1]) {
      const wrist = p.bodies['Elbow' + s]
      const touch = point
        .copy(s < 0 ? f.grip.left : f.grip.right)
        .sub(body.p)
        .applyQuaternion(q.copy(body.q).invert())
        .clampLength(0.31, 0.578)
      const palm = { x: 0, y: -0.24 * p.size, z: 0 }
      const spring = R.JointData.spring(0.035, 221, 18, palm, touch)
      const joint = this.world.createImpulseJoint(spring, wrist.rb, body.rb, true)
      joint.setContactsEnabled(false)
      pair.joints.push(joint)
    }
  }
  sense(p, b, collider = b.collider) {
    const w = this.world
    w.contactPairsWith(collider, (c) => {
      w.contactPair(collider, c, (manifold, flipped) => {
        let total = 0
        for (let k = 0; k < manifold.numContacts(); k++) total += manifold.contactImpulse(k)
        if (p.f.tumble && total > 0.00003) {
          const vertical = manifold.normal().y * (flipped ? 1 : -1)
          if (vertical > 0.43) {
            if (c.collisionGroups() >>> 16 === 16) p.support.contact = true
            else p.support.stacked = true
            p.support.impulse += total
            if (b.name.startsWith('Elbow')) p.support.paws++
          }
        }
        const strength = total / b.mass
        if (strength < 1.09) return
        const dir = manifold.normal()
        // Rapier has already resolved the collision, only the surface
        // response is consumed here to avoid applying its impulse twice.
        const n = flipped ? 1 : -1
        p.drive.pressure(p, b, dir.y * n, strength)
        const x = dir.x * n,
          z = dir.z * n
        const lateral = x * Math.cos(p.heading) - z * Math.sin(p.heading)
        const along = x * Math.sin(p.heading) + z * Math.cos(p.heading)
        const zone =
          dir.y * n > 0.8
            ? 7
            : b.name === 'Face'
              ? along > 0.45
                ? 6
                : lateral > 0
                  ? 4
                  : 5
              : Math.abs(lateral) > Math.abs(along)
                ? lateral > 0
                  ? 2
                  : 3
                : along > 0
                  ? 1
                  : 0
        const a = p.senses
        const power = Math.min(strength, 9)
        a.energy[zone] = Math.min(1, a.energy[zone] + 0.095 * power)
        a.kickX += lateral * power * 0.31
        a.kickZ += along * power * 0.31
      })
    })
  }
  step(game, order, h = dt, classic = true) {
    // The driver follows the moving kart seat.
    if (game.id === 'kart') {
      if (this.world) this.clear()
      return
    }
    const roster = game.hero ? [game.hero, ...game.friends] : game.fighters
    if (game !== this.game || this.puppets.some((p, i) => p.id !== order[i] || p.f !== roster[i]))
      this.setup(game, roster, order)
    if (game.id === 'raft')
      this.floor.setHalfExtents({ x: game.w * game.radius, y: 0.32, z: game.d * game.radius })
    if (this.sliders)
      for (let i = 0; i < this.sliders.length; i++) {
        const s = game.slide[i]
        this.sliders[i].setNextKinematicTranslation({ x: s.x, y: 0.395, z: s.z })
      }
    for (const p of this.puppets) {
      const f = p.f
      p.plaza = !!game.hero
      if (game.id === 'gems' && f.held) p.gemIndex = game.gems.indexOf(f.held)
      const aboard = game.bike && (f === game.hero || f.i === game.bike.passenger)
      const active =
        !f.balloon &&
        !(game.swim && f === game.hero) &&
        !aboard &&
        !f.out &&
        !(game.hero === f && (game.active >= 0 || game.exitTime > 0 || game.door))
      if (active !== p.active) {
        p.active = active
        for (const b of p.list) b.rb.setEnabled(active)
        if (active) p.reset(f)
        else f.physical = null
      }
      const hat = clothes[p.id].wear[0]
      if (p.hat !== hat) {
        p.hat = hat
        p.hatSupport.setEnabled(Boolean(hat))
        if (hat) p.hatSupport.setRadius([0, 0.391, 0.397, 0.449, 0.538, 0.408][hat] * p.size)
      }
      if (active) p.prepare(f, game.t ?? game.time, h, classic)
      if (game.id === 'raft') this.grip(p)
    }
    this.world.step()
    for (const p of this.puppets) {
      if (!p.active) continue
      p.sample(h)
      p.support.stacked = p.support.contact = false
      p.support.impulse = p.support.paws = 0
      for (const b of p.list) if (b.v.lengthSq() > 1 || p.f.tumble || p.limp || p.f.landing) this.sense(p, b)
      if (p.limp || p.f.tumble) for (const a of p.supports) this.sense(p, a.b, a.collider)
      p.drive.finish(p)
    }
  }
  interpolate(a) {
    if (this.game?.swim) this.game.swim.alpha = a
    for (const p of this.puppets) p.alpha = Math.max(0, Math.min(1, a))
  }
}
