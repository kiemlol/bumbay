import * as T from 'three'
import { species } from './lake.js'
const { PI, sin, cos, sqrt, pow, abs, max, min } = Math
const tau = 2 * PI,
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (t) => min(1, max(0, t))
const color = (c) => new T.Color(c)
const pearl = 0xfff5d1,
  black = 0x10122a,
  gold = 0xffbf39
// Body profiles are longitudinal stations, measured from the upper lip to
// the caudal peduncle. Fins, lateral lines, scales and gill covers all use
// the same surface coordinates. Positive Z is the display side.
const types = [
  // contour, girth, back, flank, belly, fin root, fin edge, iris
  [
    [0.13, 0.34, 0.42, 0.4, 0.31, 0.18, 0.087],
    0.24,
    0xc93635,
    0xff9330,
    0xffefd9,
    0xeb3a24,
    0xffd553,
    0x6b3014,
  ],
  [
    [0.066, 0.187, 0.223, 0.211, 0.179, 0.123, 0.048],
    0.136,
    0x124566,
    0x2abbba,
    0xebfff8,
    0x127d94,
    0x8cfacf,
    0x2ea39b,
  ],
  [
    [0.068, 0.263, 0.513, 0.572, 0.482, 0.271, 0.091],
    0.195,
    0x8c315b,
    0xff698a,
    0xffedce,
    0xdb255b,
    0xffb249,
    0x9b2b55,
  ],
  [
    [0.069, 0.228, 0.3, 0.316, 0.261, 0.186, 0.081],
    0.18,
    0x233655,
    0x839f94,
    0xf7dab2,
    0xdc4626,
    0xffca97,
    0xef8834,
  ],
  [
    [0.054, 0.19, 0.27, 0.229, 0.174, 0.088, 0.039],
    0.168,
    0x152459,
    0x1871c5,
    0xd9fff9,
    0x132c80,
    0x19edff,
    0xdcab2a,
  ],
  [
    [0.166, 0.394, 0.497, 0.488, 0.319, 0.119, 0.061],
    0.38,
    0x401452,
    0x7040ad,
    0xffbda4,
    0x273796,
    0xff75d0,
    0x4cffee,
  ],
  [
    [0.102, 0.268, 0.324, 0.335, 0.266, 0.146, 0.094],
    0.194,
    0xf4ae57,
    0xffefd0,
    0xffffff,
    0xf99443,
    0xffffe9,
    0x913329,
  ],
  [
    [0.101, 0.339, 0.427, 0.401, 0.316, 0.185, 0.069],
    0.237,
    0x981637,
    0xff6a36,
    0xffdc8f,
    0xa51b3e,
    0xffb036,
    0xdc4520,
  ],
  [
    [0.064, 0.21, 0.295, 0.298, 0.229, 0.131, 0.059],
    0.168,
    0x312091,
    0x1780ab,
    0xbffff5,
    0x0a598d,
    0xfd5fe7,
    0x68ffea,
  ],
  [
    [0.128, 0.224, 0.293, 0.288, 0.231, 0.168, 0.091],
    0.176,
    0x171148,
    0x155591,
    0xd398e9,
    0x4b1c91,
    0x1fecea,
    0xffb521,
  ],
]
const skin = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.35,
  metalness: 0.09,
})
// Indexed patches share normals, apart from real seams (rays, iris and scales).
function sculpt() {
  const positions = [],
    triangles = [],
    tints = [],
    uv = []
  function patch(n, m, at, shade, loop = false) {
    const first = positions.length / 3
    const w = n + (loop ? 0 : 1)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < w; i++) {
        const u = i / n,
          v = j / m
        positions.push(...at(u, v))
        uv.push(u, v)
        const c = typeof shade === 'function' ? shade(u, v) : shade
        tints.push(...(c?.isColor ? c : color(c)).toArray())
        if (j && i < n) {
          const b = first + j * w + i,
            a = b - w,
            d = b + (i + 1 === w ? 1 - w : 1),
            c = d - w
          triangles.push(a, c, b, c, d, b)
        }
      }
  }
  function detail(p, r, c, n = 10, m = 7) {
    patch(
      n,
      m,
      (u, v) => {
        let a = u * tau,
          b = PI * (v - 0.5)
        return [p[0] + r[0] * cos(a) * cos(b), p[1] + r[1] * sin(b), p[2] + r[2] * sin(a) * cos(b)]
      },
      c,
      true
    )
  }
  function filament(path, width, shade, steps = 9, sides = 5, end = 0.09) {
    const rows = []
    const vec = (t) => new T.Vector3(...path(clamp(t)))
    let N = new T.Vector3(0.1, 0.27, 1)
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        d = vec(t + 0.001)
          .sub(vec(t - 0.001))
          .normalize()
      let B = new T.Vector3().crossVectors(d, N).normalize()
      N = new T.Vector3().crossVectors(B, d).normalize()
      const r = width * mix(1, end, t)
      rows.push([vec(t), N.clone().multiplyScalar(r), B.multiplyScalar(r)])
    }
    patch(
      sides,
      steps,
      (u, v) => {
        const [p, n, b] = rows[Math.round(v * steps)]
        return p
          .clone()
          .addScaledVector(n, cos(tau * u))
          .addScaledVector(b, sin(tau * u))
          .toArray()
      },
      shade,
      true
    )
  }
  function finish() {
    const g = new T.BufferGeometry()
    for (const [name, a, n] of [
      ['position', positions, 3],
      ['color', tints, 3],
      ['uv', uv, 2],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(a, n))
    g.setIndex(triangles)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  return { patch, detail, filament, finish }
}
export function carve(id) {
  const [profile, width, back, flank, belly, root, edge, iris] = types[id]
  const { patch, detail, filament, finish } = sculpt()
  const height = max(...profile)
  const royal = id >= 8
  const X = (t) => -1.1 + t * 1.83
  const Y = (t) => 0.023 * sin(2 * PI * t) + (id === 5 ? -0.045 : id === 9 ? 0.061 : 0) * cos(tau * t)
  const radius = (t) => {
    const i = min(5, Math.floor(t * 6)),
      a = t * 6 - i
    const b = profile[i],
      c = profile[i + 1]
    return (
      mix(b, c, a * a * (3 - 2 * a)) +
      0.5 * a * (1 - a) * ((1 - a) * (c - (profile[i - 1] ?? b)) - a * ((profile[i + 2] ?? c) - b))
    )
  }
  function side(t, a, s = 1, lift = 0) {
    const h = radius(t),
      u = sin(a)
    return [
      X(t),
      Y(t) + (h + lift) * u * (1 - 0.057 * u),
      s * cos(a) * (width * pow(h / height, 0.806) + lift),
    ]
  }
  function tint(t, y) {
    const c = color(flank)
      .lerp(color(back), clamp(y * 0.93))
      .lerp(color(belly), clamp(-y * 1.48 - 0.1))
    if (id === 0 && t > 0.262 && t < 0.78 && cos(21 * t + 1.1 * y) > 0.35) c.lerp(color(0xe34a21), 0.56)
    if (id === 1 && abs(y - 0.13) < 0.12) c.lerp(color(pearl), 0.82)
    if (id === 2 && cos(22 * t + 0.86 * y * y) > 0.07) c.lerp(color(y > 0.25 ? 0xf63367 : 0xffbd6f), 0.83)
    if (id === 3 && abs(y + 0.06) < 0.24) c.lerp(color(0xff705b), 0.67)
    if (id === 4 && cos(42 * t + 1.27 * y) > 0.62 && y > 0) c.lerp(color(edge), 0.45)
    if (id === 6) {
      if (sin(t * 21 + 2 * y) + cos(6 * y - 4 * t) > 0.37) c.lerp(color(0xed3719), 0.99)
      else if (cos(t * 26 - 3 * y) > 0.45 && y > 0.06) c.lerp(color(0x252340), 0.94)
    }
    if (id === 7 && cos(43 * t - 1.7 * y) > 0.02) c.lerp(color(pearl), 0.9)
    if (royal) c.lerp(color(id === 9 ? 0x13dbe3 : 0xd077ff), 0.46 * pow(0.5 + 0.5 * cos(10 * t + 3 * y), 2))
    return c
  }
  patch(
    40,
    76,
    (u, t) => side(t, u * tau),
    (u, t) => tint(t, sin(u * tau)),
    true
  )
  patch(
    28,
    6,
    (u, v) => {
      const p = side(0, u * tau)
      return [p[0] - profile[0] * 0.88 * sin(v * 1.57), mix(p[1], Y(0), v), p[2] * (1 - v)]
    },
    (u, v) => tint(0, sin(u * tau) * (1 - v)),
    true
  )
  const lip = profile[0],
    snout = -1.1 - lip * 0.85
  const mouth = (u) => [
    snout + 0.053 * (2 * u - 1) ** 2,
    Y(0) - lip * 0.24 + 0.011 * cos(u * tau),
    width * pow(lip / height, 0.806) * (u * 2 - 1) * 0.82,
  ]
  filament(mouth, 0.012, black, 15, 6, 0.85)
  filament(
    (u) => {
      let p = mouth(u)
      p[1] -= 0.019
      return p
    },
    0.015,
    0xffa575,
    15,
    6,
    0.83
  )
  // Fin membranes with rippled edges and individual tapered lepidotrichia.
  function fin(fn, n, scale = 1, tip = edge, base = root) {
    const web = (u, v) => fn(u, v * (1 - 0.069 * v * sin(n * PI * u) ** 2))
    patch(n * 4, 9, web, (u, v) => {
      const c = color(base).lerp(color(tip), pow(v, 0.78))
      if (id === 7 && v > 0.6 && v < 0.78) c.lerp(color(pearl), 0.66)
      if (royal) c.lerp(color(0xf368db), 0.7 * pow(sin(v * 5 + u * 1.7), 4))
      return c.multiplyScalar(0.78 + 0.22 * cos(n * tau * u) ** 2)
    })
    for (let i = 0; i <= n; i++)
      filament(
        (v) => fn(i / n, v),
        0.011 * scale,
        (u, v) => color(base).lerp(color(royal ? gold : pearl), 0.28 + v * 0.66),
        9,
        5,
        0.27
      )
    filament((u) => web(u, 1), 0.007 * scale, royal ? gold : tip, n * 4, 5, 0.8)
  }
  // Fork angle, aspect ratio and outer pennants differ by species.
  const tail = [0.332, 0.292, 0.409, 0.325, 0.607, 0.235, 0.471, 0.387, 0.701, 0.55][id]
  fin(
    (u, v) => {
      const f = 2 * u - 1,
        a = abs(f),
        delta =
          ([0.38, 0.25, 0.41, 0.33, 0.144, 0.32, 0.435, 0.48, 0.52, 0.5][id] +
            [0.23, 0.238, 0.051, 0.211, 0.417, -0.09, 0.29, -0.11, 0.56, 0.42][id] * a * a) *
          v
      return [
        0.679 + delta,
        Y(1) + f * mix(profile.at(-1) * 1.076, tail, v) + 0.035 * sin(v * 3 + u * 2),
        0.045 * sin(6 * v) * v + 0.08 * v * sin(u * PI * 3),
      ]
    },
    royal ? 18 : 12,
    1.2
  )
  for (const s of [-1, 1]) {
    const sh = (t, a, k) => side(t, a, s, k)
    // Domed operculum, rim, mouth commissure and two colour iris.
    patch(
      13,
      16,
      (u, v) =>
        sh(
          0.119 + u * (0.176 + 0.033 * sin(v * PI)),
          mix(-0.968, 1.13, v),
          0.014 + 0.027 * sin(PI * u) * sin(PI * v)
        ),
      (u, v) => tint(0.215, sin(mix(-0.968, 1.13, v))).lerp(color(root), 0.19 * sin(u * PI))
    )
    filament(
      (v) => sh(0.296 + 0.033 * sin(v * PI), mix(-0.968, 1.13, v), 0.023),
      0.016,
      id >= 6 ? gold : back,
      15,
      6,
      0.49
    )
    filament((v) => sh(0.259 + 0.037 * sin(v * PI), mix(-0.74, 0.84, v), 0.044), 0.009, pearl, 13, 5, 0.48)
    const eye = sh(0.143, 0.223, 0.055),
      r = id === 5 ? 0.137 : id === 1 ? 0.073 : 0.091
    detail(sh(0.143, 0.223, 0.009), [r * 1.47, r * 1.43, 0.065], tint(0.143, 0.273), 18, 10)
    for (const [k, b, c] of [
      [-0.036, 1.34, back],
      [-0.012, 1.15, gold],
      [0.008, 1, iris],
      [0.032, 0.809, black],
    ]) {
      detail([eye[0], eye[1], eye[2] + s * k], [r * b, r * b, 0.038], c, 18, 10)
    }
    for (const [x, y, t] of [
      [-0.273, 0.316, 0.244],
      [0.32, -0.26, 0.102],
    ])
      detail([eye[0] + x * r, eye[1] + y * r, eye[2] + s * 0.068], [r * t, r * t, 0.009], 0xffffff)
    filament((u) => sh(0.008 + u * 0.12, -0.39 + 0.22 * u, 0.009), 0.012, black, 9, 5, 0.34)
    filament((u) => sh(0.001 + u * 0.084, -0.57 + 0.164 * u, 0.017), 0.018, id === 4 ? edge : 0xff9072)
    // Overlapping scallops attached to the actual curved flank, not flat stripes.
    const rows = royal ? 8 : 6
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 13; i++) {
        const t = 0.324 + 0.048 * i + 0.023 * (j % 2),
          a = -0.65 + (j * 1.64) / rows
        patch(
          6,
          3,
          (u, v) => sh(t + (0.026 + 0.015 * sin(PI * u)) * v, a + (u * 1.64) / rows, 0.003 + 0.006 * v),
          (u, v) =>
            tint(t, sin(a + (u * 1.64) / rows)).lerp(
              color(royal ? (j % 3 ? edge : gold) : pearl),
              v ** 5 * (royal ? 0.71 : 0.25)
            )
        )
      }
    if ([0, 3, 5, 7, 8, 9].includes(id))
      for (let j = 0; j < (royal ? 23 : 15); j++) {
        const t = 0.36 + (j % 8) * 0.073,
          a = (id === 5 ? -0.41 : 0.51) + sin(j * 8.45) * 0.314 - 0.42 * Math.floor(j / 8)
        const q = sh(t, a, 0.014),
          r = (0.013 + 0.015 * (0.5 + 0.5 * sin(j * 3.8))) * (1.12 - t * 0.36)
        detail(q, [r, r, 0.013], id === 3 ? 0x4d2944 : id === 5 ? 0x74fff8 : royal ? gold : pearl, 8, 5)
      }
    const cape = [0.255, 0.182, 0.215, 0.235, 0.296, 0.227, 0.317, 0.587, 0.54, 0.458][id]
    fin(
      (u, v) => {
        const p = sh(0.305 + u * 0.103, -0.13 - u * 0.37, 0.005)
        return [
          p[0] + v * (cape * (1.61 - 0.73 * u) + 0.143 * sin(PI * u)),
          p[1] +
            v * cape * (0.43 - 1.39 * u) +
            0.077 * sin(v * PI) +
            (id === 8 ? v * v * 0.31 : id === 9 ? -0.16 * sin(v * PI) * u : 0),
          p[2] + s * (v * cape * (1.03 - 0.31 * u) + 0.047 * sin(v * PI)),
        ]
      },
      id >= 7 ? 11 : 7,
      1
    )
    fin(
      (u, v) => {
        const p = sh(0.53 + 0.133 * u, -1.098, 0)
        return [p[0] + v * 0.244, p[1] - v * (0.204 - 0.139 * u), p[2] + s * 0.098 * v]
      },
      5,
      0.71
    )
    if (id === 6 || id === 9)
      for (let k = 0; k < 2; k++)
        filament(
          (t) => [
            -1.075 + t * (royal ? 1.082 : 0.469) - 0.27 * sin(t * 3.14),
            Y(0) - 0.074 - 0.203 * sin(t * 3.1) - 0.139 * k * t,
            s * (0.082 + t * (0.356 + k * 0.159)),
          ],
          0.019,
          royal ? gold : root,
          20
        )
    if (royal) {
      for (let j = 0; j < 3; j++) {
        const fly = (t) => [
          0.12 + t * (1.62 - j * 0.144),
          0.163 + 0.115 * sin(7 * t) + t * (id === 8 ? 0.72 - j * 0.34 : 0.42 - j * 0.64),
          s * (0.076 + 0.278 * sin(t * 2.9 + j * 0.8)),
        ]
        fin(
          (u, v) => {
            const p = fly(v)
            p[1] += (u - 0.5) * (id === 8 ? 0.19 : 0.087) * sin(PI * v)
            return p
          },
          3,
          0.42
        )
        detail(fly(0.98), [0.062, 0.028, 0.024], gold)
      }
    }
    if (id === 9) {
      // Branched moonstone antlers and golden brows.
      filament((t) => sh(0.084 + 0.185 * t, 0.55 + 0.36 * t, 0.049), 0.034, gold)
      for (let j = 0; j < 3; j++) {
        const twig = (t) => [
          -0.822 + 0.503 * t,
          0.193 + 0.42 * t + 0.088 * sin(t * 3.14) + j * 0.063 * sin(t * PI),
          s * (0.113 + 0.172 * t + 0.046 * j * t),
        ]
        filament(
          (t) => twig(t * (1 - j * 0.159)),
          0.043,
          (u, v) => color(gold).lerp(color(pearl), v),
          14,
          7
        )
      }
    }
  }
  const high = [0.211, 0.139, 0.373, 0.213, 0.551, 0.174, 0.259, 0.449, 0.371, 0.312][id]
  fin(
    (u, v) => {
      const t = 0.231 + 0.689 * u,
        h = high * (0.22 + 0.77 * pow(1 - u, 0.63) + 0.197 * sin(u * PI))
      const spike = id === 7 ? 0.289 * v * v * (0.5 + 0.5 * cos(u * 24 * PI)) : 0
      return [
        X(t) + (0.237 + 0.106 * sin(u * PI)) * v + (id === 8 ? 0.373 * v * v : 0),
        Y(t) + radius(t) * 0.836 + v * h + spike,
        0.029 * sin(PI * 3 * u) * v,
      ]
    },
    id === 7 ? 12 : 14,
    1.15
  )
  if (id === 4) filament((u) => [-1.043 - 0.439 * u, 0.009 + 0.079 * u, 0], 0.049, back, 12, 10)
  if (id === 5) {
    filament(
      (t) => [-0.661 - 0.663 * t, 0.321 + 0.242 * t + 0.24 * sin(t * PI), 0],
      0.027,
      0x3e1661,
      18,
      7,
      0.62
    )
    detail([-1.327, 0.517, 0], [0.111, 0.128, 0.107], 0x28e5ed, 16, 12)
    detail([-1.338, 0.513, 0.043], [0.079, 0.087, 0.079], pearl, 12, 7)
  }
  return finish()
}
const cache = new Map()
export function specimen(id) {
  if (!cache.has(id)) cache.set(id, carve(id))
  const m = new T.Mesh(cache.get(id), skin)
  m.name = species[id].name
  m.castShadow = true
  return m
}
export function liveFish(id) {
  const m = specimen(id),
    sheen = { value: 0 },
    phase = { value: 0 }
  m.material = skin.clone()
  m.material.onBeforeCompile = (s) => {
    s.uniforms.swim = phase
    s.uniforms.sheen = sheen
    s.fragmentShader =
      'uniform float swim, sheen;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float iridescence=pow(max(0.,sin(3.7*vViewPosition.x+2.5*vViewPosition.y+swim*.38)),12.);
      outgoingLight+=diffuseColor.rgb*sheen*(.82+.49*iridescence);
      #include <opaque_fragment>
    `
      )
    s.vertexShader =
      'uniform float swim;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float wave = smoothstep(-.57,1.57,position.x);
      transformed.z+=.23*wave*sin(swim-position.x*3.4);
      transformed.y+=.026*wave*cos(swim*1.3-position.x*3.1);
    `
      )
  }
  m.userData.sheen = sheen
  m.userData.swim = phase
  return m
}
