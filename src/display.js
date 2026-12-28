// The simulation owns all contacts and the 90 Hz game state. Render two
// adjacent samples on *one* clock, including the parts driven by animation.
// Keep velocity history even on a frame with zero or multiple physics steps.
const lerp = (a, b, u) => a + (b - a) * u
const velocities = ['vx', 'vy', 'vz', 'run']
const gait = ['phase', 'weight', 'run', 'sprint', 'brake', 'speed']
const wrap = 100 * Math.PI
export class PoseClock {
  constructor(f) {
    this.view = Object.create(f)
    this.view.steps = {}
    this.a = {}
    this.b = {}
    this.valid = false
    this.flip = {}
    this.dance = {}
  }
  capture(f, heading) {
    const a = this.b
    const b = this.a
    this.a = a
    this.b = b
    for (const key of velocities) b[key] = f[key] || 0
    b.punch = f.punch || 0
    b.hand = f.hand
    b.flip = f.flip
    b.flight = f.flip?.flight || 0
    b.dance = f.dance
    b.age = f.dance?.age || 0
    b.heading = heading
    b.gait = !!f.steps
    if (f.steps) for (const key of gait) b['g' + key] = f.steps[key] || 0
    if (!this.valid || !a.gait || !b.gait) Object.assign(a, b)
    this.valid = true
  }
  read(p) {
    const { a, b, view } = this
    const u = p.alpha
    if (!this.valid || u >= 1 || !b.gait) return p.f
    view.punch = b.punch && a.hand === b.hand ? lerp(a.punch, b.punch, u) : b.punch
    view.flip = b.flip && Object.assign(this.flip, b.flip, { flight: lerp(a.flight, b.flight, u) })
    view.dance = b.dance && Object.assign(this.dance, b.dance, { age: lerp(a.age, b.age, u) })
    view.x = lerp(p.previous.x, p.base.x, u)
    view.y = lerp(p.previous.y, p.base.y, u)
    view.z = lerp(p.previous.z, p.base.z, u)
    for (const key of velocities) view[key] = lerp(a[key], b[key], u)
    for (const key of gait) view.steps[key] = lerp(a['g' + key], b['g' + key], u)
    if (b.gphase < a.gphase - wrap * 0.5) view.steps.phase += wrap * u
    return view
  }
  heading(p) {
    return !this.valid || p.alpha >= 1 ? p.heading : lerp(this.a.heading, this.b.heading, p.alpha)
  }
}
export function framePosition(f) {
  const p = f.physical
  return p?.active ? p.display.read(p) : f
}
