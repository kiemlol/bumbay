// Xích Triều has its own muzzle, mandible, orbital planes and double
// crown. All of these surfaces join the same vertex-coloured fish batch.
import { Color, Vector3 } from 'three'
const { PI, sin, cos, min, max, abs } = Math
const turn = PI * 2,
  amber = 0xffab24,
  cream = 0xffedb1,
  ivory = 0xfffbe4
const cinnabar = 0xe6361f,
  garnet = 0x8b1429,
  jade = 0x00c8af,
  pine = 0x07374d
const mix = (a, b, f) => a + (b - a) * f
const dye = (a, b, k) => new Color(a).lerp(new Color(b), Math.min(1, Math.max(k, 0)))
const V = (p) => new Vector3(...p)

// Cardinal curves let the nose bridge sink behind the raised nostrils,
// then rise into the zygoma without changing the shape past the gills.
function curve(nodes, t) {
  const w = (nodes.length - 1) * t
  const i = min(Math.floor(w), nodes.length - 2),
    k = w - i
  const b = nodes[i],
    c = nodes[i + 1],
    a = nodes[i - 1] ?? b,
    d = nodes[i + 2] ?? c
  return b.map(
    (v, j) =>
      mix(v, c[j], k * k * (3 - 2 * k)) + k * (1 - k) * 0.5 * ((1 - k) * (c[j] - a[j]) - k * (d[j] - v))
  )
}
// Rows from the front of the nose to the operculum: X, roof, floor, half breadth.
// prettier-ignore
const face=[
  [-1.498,.032,.032,0],[-1.475,.126,-.022,.115],[-1.402,.172,-.043,.178],
  [-1.306,.149,-.067,.18],[-1.168,.14,-.081,.172],[-1.074,.242,-.104,.221],
  [-.955,.35,-.25,.287],[-.808,.375,-.338,.296],[-.679,.331,-.331,.253],
  [-.548,.316,-.298,.205],
]
function oval(row, a, sign = 1, lift = 0) {
  const [x, top, bottom, w] = row
  const u = sin(a),
    v = cos(a)
  return [
    x,
    (top + bottom) * 0.5 + u * ((top - bottom) * 0.5 + lift) * (1 + 0.117 * v * v),
    sign * v * (w + lift) * (1 + 0.152 * u * u),
  ]
}
export function dragonSkull(body) {
  return (t, a, s = 1, lift = 0) => {
    if (t >= 0.344) return body(t, a, s, lift)
    const p = oval(curve(face, min(1, t / 0.301)), a, s, lift)
    if (t < 0.266) return p
    const q = body(t, a, s, lift)
    const u = (t - 0.266) / 0.078,
      k = u * u * (3 - 2 * u)
    return p.map((v, i) => mix(v, q[i], k))
  }
}

export function dragonHead({ patch, detail, filament }) {
  // Closed cross-sections swept through a varying height and breadth.
  // Frame transport prevents a curled whisker or a tine turning inside out.
  function plume(s, knots, from, to, n = 14, sides = 8, flutes = 0) {
    knots = knots.map(([x, y, z, h, d = h]) => [x, y, z, h, d])
    const rows = []
    let B = new Vector3(0, 0, 1)
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const [x, y, z, h, d] = curve(knots, t)
      const T = V(curve(knots, min(1, t + 0.001)))
        .sub(V(curve(knots, max(0, t - 0.001))))
        .normalize()
      if (!j && abs(T.z) > 0.95) B.set(0, 1, 0)
      const N = new Vector3().crossVectors(B, T).normalize()
      B = new Vector3().crossVectors(T, N).normalize()
      rows.push([
        new Vector3(x, y, z),
        N.multiplyScalar(max(0.0004, h)),
        B.clone().multiplyScalar(max(0.0004, d)),
      ])
    }
    patch(
      sides,
      n,
      (u, v) => {
        const [p, N, B] = rows[Math.round(v * n)]
        const a = u * turn,
          f = 1 + flutes * cos(4 * a + v * 5)
        const q = p
          .clone()
          .addScaledVector(N, cos(a) * f)
          .addScaledVector(B, sin(a) * f)
        return [q.x, q.y, s * q.z]
      },
      (u, v) => {
        const f = (1 - cos(PI * v)) * 0.5
        return dye(from, to, f).multiplyScalar(
          0.836 + 0.136 * cos(turn * u) + flutes * 0.81 * cos(4 * turn * u + v * 5)
        )
      },
      true
    )
  }
  // Recessed wine-red mouth, then a separate raised pearl jaw. The gap
  // opens under the muzzle and closes at the cheek in a soft smile.
  function jaw(rows, shade) {
    patch(24, 19, (u, v) => oval(curve(rows, v), turn * u), shade, true)
  }
  jaw(
    [
      [-1.451, -0.046, -0.046, 0],
      [-1.392, 0.027, -0.122, 0.122],
      [-1.279, 0.01, -0.177, 0.161],
      [-1.136, 0.021, -0.191, 0.164],
      [-1.021, 0.037, -0.184, 0.197],
      [-0.885, -0.155, -0.155, 0],
    ],
    (u, v) => dye(0x4a1120, 0xa21a3e, max(0, -sin(turn * u)) * 0.86)
  )
  jaw(
    [
      [-1.453, -0.108, -0.108, 0],
      [-1.414, -0.084, -0.167, 0.136],
      [-1.314, -0.122, -0.236, 0.175],
      [-1.15, -0.147, -0.293, 0.211],
      [-0.985, -0.118, -0.335, 0.25],
      [-0.828, -0.161, -0.339, 0.231],
      [-0.637, -0.222, -0.222, 0],
    ],
    (u, v) => dye(0xffba6b, 0xfff0c5, 0.61 - 0.36 * sin(turn * u) + 0.16 * cos(v * 17))
  )
  // Midline flame and a cut jade forehead scale, with a gold setting.
  plume(
    1,
    [
      [-1.018, 0.266, 0, 0.001, 0.001],
      [-0.916, 0.361, 0, 0.051, 0.091],
      [-0.81, 0.427, 0, 0.064, 0.074],
      [-0.68, 0.472, 0, 0.041, 0.048],
      [-0.553, 0.582, 0, 0, 0],
    ],
    garnet,
    amber,
    14,
    10,
    0.12
  )
  for (const [size, tint, offset] of [
    [1, amber, 0],
    [0.71, jade, 0.034],
  ]) {
    patch(
      8,
      6,
      (u, v) => {
        const t = (v - 0.5) * 0.242 * size
        const r = (1 - abs(2 * v - 1)) * 0.074 * size
        return [
          -1.031 + t * 0.58 - 0.81 * (offset + r * 0.68 * cos(turn * u)),
          0.283 + t * 0.81 + 0.58 * (offset + r * 0.68 * cos(turn * u)),
          r * sin(turn * u),
        ]
      },
      (u, v) =>
        dye(tint, tint === jade ? pine : 0xf76800, 0.54 * (1 - v)).lerp(
          new Color(ivory),
          max(0, 0.54 * sin(turn * u) * v)
        ),
      true
    )
  }
  // Sweep the entire lip across the tip of the nose to avoid a seam on axis.
  const smile = [
    [-1.503, -0.001, 0, 0.016],
    [-1.427, -0.016, 0.137, 0.019],
    [-1.264, -0.043, 0.175, 0.021],
    [-1.12, -0.056, 0.193, 0.018],
    [-0.974, -0.129, 0.256, 0.012],
    [-0.845, -0.097, 0.293, 0],
  ]
  const mirror = smile
    .slice(1)
    .reverse()
    .map(([x, y, z, r]) => [x, y, -z, r])
  plume(1, [...mirror, ...smile], 0xffc853, 0xffc853, 40, 8)
  for (const s of [-1, 1]) {
    const P = (x, y, z) => [x, y, z * s]
    // Flared nostril with an inset opening on a tilted dorsal plane.
    const bands = [
      [1.32, -0.041],
      [1.21, 0.004],
      [0.97, 0.026],
      [0.74, 0.022],
      [0.54, 0.013],
      [0.34, 0.01],
      [0, 0.009],
    ]
    patch(
      16,
      6,
      (u, v) => {
        const [r, d] = bands[Math.round(v * 6)]
        const a = turn * u,
          dx = 0.076 * r * cos(a),
          z = 0.052 * r * sin(a)
        return P(
          -1.401 + 0.81 * dx - 0.526 * d,
          0.142 + 0.467 * dx - 0.38 * z + 0.818 * d,
          0.105 + 0.92 * z + 0.332 * d
        )
      },
      (u, v) => (v > 0.54 ? 0x2f1223 : dye(cinnabar, 0xffad47, sin(v * PI * 1.66)))
    )
    // Gold lower eyelid, shaded tapered socket and luminous vertical iris.
    // Both eyes turn inward at the bridge so both are readable from ahead.
    function orbit(x, y, z) {
      return P(-1.024 + 0.733 * x - 0.684 * z, 0.1 + y + 0.242 * x, 0.236 + 0.684 * x + 0.733 * z)
    }
    const rings = [
      [1.39, -0.062, garnet],
      [1.26, -0.003, 0xa5201d],
      [1.143, 0.025, 0x421023],
      [1.039, 0.039, 0x1b1226],
      [0.97, 0.048, cream],
      [0.854, 0.063, 0x159a91],
      [0.644, 0.078, 0x58ffda],
      [0.58, 0.084, 0x061025],
      [0.37, 0.096, 0x101a36],
      [0, 0.101, 0x051321],
    ]
    patch(
      24,
      9,
      (u, v) => {
        const [r, z] = rings[Math.round(v * 9)]
        const pupil = r <= 0.58
        const x = cos(u * turn),
          y = sin(u * turn)
        return orbit(
          0.134 * r * x * (pupil ? 0.59 : 1) - (pupil ? 0.025 : 0),
          0.108 * r * y * (pupil ? 1.32 : 1 - 0.22 * x * x),
          z
        )
      },
      (u, v) => {
        const [r, , c] = rings[Math.round(v * 9)]
        return r > 0.59 && r < 0.97 ? dye(c, 0x083152, 0.54 + 0.46 * sin(turn * u)) : c
      },
      true
    )
    detail(orbit(-0.052, 0.041, 0.092), [0.022, 0.022, 0.021], 0xffffff, 9, 6)
    detail(orbit(0.008, -0.028, 0.098), [0.008, 0.009, 0.009], 0xcbffff, 8, 4)
    // Recurved flame brows, a smaller temple crest and soft cheek ridges.
    plume(
      s,
      [
        [-1.185, 0.113, 0.112, 0.009, 0.014],
        [-1.142, 0.175, 0.202, 0.049, 0.044],
        [-1.029, 0.239, 0.284, 0.072, 0.046],
        [-0.867, 0.287, 0.321, 0.051, 0.032],
        [-0.704, 0.39, 0.334, 0, 0],
      ],
      0xfa7022,
      ivory,
      18,
      10,
      0.11
    )
    plume(
      s,
      [
        [-1.118, 0.174, 0.203, 0.006],
        [-1.025, 0.255, 0.261, 0.039, 0.027],
        [-0.962, 0.336, 0.252, 0.043, 0.026],
        [-0.875, 0.421, 0.264, 0],
      ],
      0xffc335,
      cream,
      12,
      7
    )
    plume(
      s,
      [
        [-1.15, -0.018, 0.149, 0.016],
        [-1.009, -0.051, 0.251, 0.03, 0.031],
        [-0.9, -0.066, 0.295, 0.029, 0.019],
        [-0.732, -0.011, 0.286, 0],
      ],
      0xffc646,
      cream,
      14,
      7
    )
    // Offset the fin under the ear so the ridges stay visible in profile.
    plume(
      s,
      [
        [-0.984, 0.189, 0.161, 0.009],
        [-0.873, 0.282, 0.221, 0.046, 0.036],
        [-0.749, 0.347, 0.266, 0.034, 0.029],
        [-0.634, 0.447, 0.315, 0],
      ],
      0x9c1022,
      amber,
      12,
      8,
      0.1
    )
    // Crown grows in two branches from each temple, edged in warm ivory.
    const antler = [
      [-0.879, 0.235, 0.145, 0.102],
      [-0.86, 0.388, 0.159, 0.086],
      [-0.795, 0.542, 0.2, 0.064],
      [-0.639, 0.65, 0.26, 0.053],
      [-0.513, 0.712, 0.313, 0.033],
      [-0.394, 0.837, 0.381, 0],
    ]
    plume(s, antler, 0xdb5d18, ivory, 20, 12, 0.088)
    plume(
      s,
      [
        [-0.814, 0.477, 0.191, 0.041],
        [-0.78, 0.559, 0.203, 0.05],
        [-0.797, 0.672, 0.18, 0.033],
        [-0.77, 0.793, 0.149, 0],
      ],
      amber,
      ivory,
      13,
      8,
      0.061
    )
    plume(
      s,
      [
        [-0.667, 0.625, 0.241, 0.04],
        [-0.586, 0.636, 0.279, 0.034],
        [-0.486, 0.613, 0.348, 0.02],
        [-0.386, 0.63, 0.38, 0],
      ],
      amber,
      cream,
      10,
      7
    )
    for (let j = 0; j < 3; j++) {
      const [x, y, z, r] = curve(antler, 0.162 + j * 0.062)
      filament(
        (u) => P(x + r * 1.035 * cos(turn * u), y - 0.163 * r * cos(turn * u), z + r * 1.043 * sin(turn * u)),
        0.008,
        j === 1 ? garnet : amber,
        14,
        5,
        1
      )
    }
    // Folded ears, gold rim, streamers of the mane swept back over the
    // gill slit. Each lock has rounded shoulders and a pointed return.
    plume(
      s,
      [
        [-0.866, 0.124, 0.19, 0.026, 0.039],
        [-0.753, 0.2, 0.286, 0.091, 0.054],
        [-0.585, 0.319, 0.373, 0.08, 0.049],
        [-0.431, 0.476, 0.464, 0, 0],
      ],
      garnet,
      amber,
      15,
      9
    )
    plume(
      s,
      [
        [-0.843, 0.164, 0.252, 0.011],
        [-0.743, 0.226, 0.333, 0.059, 0.019],
        [-0.569, 0.345, 0.412, 0.044, 0.018],
        [-0.456, 0.458, 0.46, 0.001],
      ],
      pine,
      0x5affe0,
      14,
      7
    )
    const locks = [
      [
        [-0.909, 0.142, 0.238],
        [-0.718, 0.192, 0.283],
        [-0.515, 0.234, 0.274],
        [-0.306, 0.368, 0.264],
      ],
      [
        [-0.903, 0.079, 0.239],
        [-0.76, 0.087, 0.307],
        [-0.564, 0.059, 0.339],
        [-0.297, 0.166, 0.353],
      ],
      [
        [-0.965, -0.045, 0.221],
        [-0.787, -0.044, 0.294],
        [-0.614, -0.09, 0.351],
        [-0.362, -0.074, 0.403],
      ],
      [
        [-1.011, -0.142, 0.188],
        [-0.846, -0.169, 0.261],
        [-0.657, -0.245, 0.306],
        [-0.472, -0.248, 0.339],
      ],
      [
        [-1.075, -0.214, 0.131],
        [-0.928, -0.255, 0.2],
        [-0.791, -0.356, 0.233],
        [-0.621, -0.418, 0.239],
      ],
    ]
    for (const [i, path] of locks.entries()) {
      const a = path.map((p, k) => [...p, [0.052, 0.103, 0.069, 0][k], [0.028, 0.068, 0.048, 0][k]])
      plume(s, a, i === 0 ? garnet : pine, i === 0 ? 0xff9f24 : i === 4 ? 0xffd885 : jade, 13, 8, 0.1)
      const stripe = path.map(([x, y, z], k) => [
        x,
        y + 0.013,
        z + [0.016, 0.066, 0.047, 0.001][k],
        [0.002, 0.013, 0.008, 0][k],
      ])
      plume(s, stripe, amber, cream, 10, 5)
    }
    // Ivory fangs and a small chin tuft.
    for (const [x, y, z, l] of [
      [-1.373, -0.019, 0.141, 0.13],
      [-1.258, -0.053, 0.152, 0.064],
      [-1.18, -0.062, 0.152, 0.051],
    ]) {
      const w = l * 0.239
      plume(
        s,
        [
          [x, y, z, w],
          [x - 0.004, y - l * 0.42, z + 0.009, w * 0.87],
          [x + l * 0.24, y - l, z + 0.021, 0.001],
        ],
        0xffcc81,
        ivory,
        8,
        7
      )
    }
    plume(
      s,
      [
        [-1.236, -0.183, 0.074, 0.032],
        [-1.195, -0.298, 0.082, 0.058, 0.052],
        [-1.13, -0.376, 0.091, 0.038, 0.036],
        [-1.099, -0.485, 0.116, 0],
      ],
      0xffb643,
      ivory,
      12,
      7
    )
    // A swept S-shaped moustache on the upper lip, widening into a curl.
    plume(
      s,
      [
        [-1.39, 0.017, 0.132, 0.037],
        [-1.518, 0.031, 0.219, 0.029],
        [-1.636, 0.143, 0.332, 0.022],
        [-1.703, 0.095, 0.433, 0.02],
        [-1.644, -0.047, 0.517, 0.019],
        [-1.468, -0.227, 0.582, 0.017],
        [-1.201, -0.291, 0.586, 0.015],
        [-0.975, -0.235, 0.542, 0.012],
        [-0.812, -0.265, 0.529, 0.009],
        [-0.791, -0.342, 0.519, 0],
      ],
      amber,
      cream,
      38,
      7
    )
    for (let i = 0; i < 3; i++) {
      detail(P(-1.28 + 0.045 * i, 0.025 + 0.029 * (i % 2), 0.182), [0.011, 0.012, 0.009], cream, 7, 4)
    }
  }
}
