import { hub, island, rim, basin, rimX, beaches, promenade, headland } from './coast.js'

// One traversal per uninterrupted fence. The masonry face is local +Z.
// Splitting arcs by angle keeps the cap stones joined on tight returns.
export function waterfrontRails(bridges, wharf, edge) {
  const { PI, sin, cos, acos, asin, hypot } = Math
  const q = PI / 2
  function run(sign = 1, mirror = 1, origin = 0) {
    let last
    function move(x, z) {
      last = [x * sign, origin + z * mirror]
    }
    function to(x, z) {
      const prev = last
      move(x, z)
      if (prev && hypot(prev[0] - last[0], prev[1] - last[1]) > 0.001) {
        if (sign * mirror === 1) edge(...prev, ...last)
        else edge(...last, ...prev)
      }
    }
    function arc(x, z, r, a, b) {
      const n = Math.max(2, Math.ceil((Math.abs(a - b) * r) / 3.6))
      for (let i = 0; i <= n; i++) {
        const t = a + ((b - a) * i) / n
        to(x + r * cos(t), z + r * sin(t))
      }
    }
    return { move, to, arc }
  }
  // Northern promenade, with three sand ramps, boarding pier and island gate.
  const [west, east, light] = bridges
  const { to, move, arc } = run()
  const r = rim.r - 0.27,
    x = rim.x - rim.r,
    t = rim.top + rim.r,
    b = rim.bottom - rim.r
  move(-light.half, promenade + 0.27)
  for (const [left, right] of beaches[0].gates.slice().reverse()) {
    to(right, promenade + 0.27)
    move(left, promenade + 0.27)
  }
  const corner = beaches[0].left - 0.31
  to(corner, promenade + 0.27)
  // Use short chords where the headland turns back towards the cove.
  for (let i = 0; i <= 26; i++) {
    const u = corner - (corner + x) * (i / 26)
    to(u, headland(u) + 0.27)
  }
  arc(-x, t, r, -q, -PI)
  for (let i = 0; i <= 20; i++) {
    const z = -44 + i * 3.6
    to(0.27 - rimX(z), z)
  }
  arc(-x, b, r, PI, q)
  arc(x, b, r, q, 0)
  for (let i = 20; i >= 0; i--) {
    const z = -44 + i * 3.6
    to(rimX(z) - 0.27, z)
  }
  arc(x, t, r, 0, -q)
  to(wharf.x + wharf.half, rim.top + 0.27)
  move(wharf.x - wharf.half, rim.top + 0.27)
  to(40.3, rim.top + 0.27)
  to(40.3, promenade + 0.27)
  const [[l, h]] = beaches[1].gates
  to(h, promenade + 0.27)
  move(l, promenade + 0.27)
  to(light.half, promenade + 0.27)
  const opening = asin(light.half / (island.r - 0.28))
  const ring = run()
  ring.arc(island.x, island.z, island.r - 0.28, q - opening, -3 * q + opening)
  // Inner arcs stop at each of the four bridgeheads. Both sets of rails
  // are mirrored about the axes through the wind rose.
  const { causeway: w, width: W, depth: D, outer: R, inner: I } = basin
  for (const side of [-1, 1])
    for (const dir of [-1, 1]) {
      const deck = side < 0 ? west : east
      const a = run(side, dir, hub.z)
      const r = hub.r - 0.24
      a.move(W + 0.24, deck.half)
      a.arc(W - R, D - R, R + 0.24, 0, q)
      a.arc(w + I, D - I, I + 0.24, q, PI)
      a.arc(0, 0, r, acos((w - 0.24) / r), asin(deck.half / r))
    }
}
