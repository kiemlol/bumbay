import { dragonHead, dragonSkull } from './dragon.js'
import { skull, features } from './heads.js'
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
  [
    [0.105, 0.32, 0.311, 0.304, 0.247, 0.149, 0.075],
    0.203,
    0x401635,
    0xea4321,
    0xffdeb2,
    0x931031,
    0xffb032,
    0x06dfc6,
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
  const dragon = id === 10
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
  function section(t, a, s = 1, lift = 0) {
    const h = radius(t),
      u = sin(a)
    return [
      X(t),
      Y(t) + (h + lift) * u * (1 - 0.057 * u),
      s * cos(a) * (width * pow(h / height, 0.806) + lift),
    ]
  }
  const side = dragon ? dragonSkull(section) : skull(id, section)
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
    if (dragon) {
      const fleck = 0.5 + 0.5 * cos(14 * t - 4 * y)
      c.lerp(color(0xff7c23), 0.36 * fleck * fleck)
      if (y > 0.51) c.lerp(color(t < 0.272 ? 0xb3142d : 0x082b42), 0.76 * clamp((y - 0.51) * 3.14))
      if (y < -0.16) c.lerp(color(0xffce79), 0.72 * clamp((-y - 0.16) * 1.92))
    } else if (royal)
      c.lerp(color(id === 9 ? 0x13dbe3 : 0xd077ff), 0.46 * pow(0.5 + 0.5 * cos(10 * t + 3 * y), 2))
    return c
  }
  // Concentrate longitudinal rings at the lip and orbital ridge.
  const station = (v) => (v < 0.45 ? 0.345 * (v / 0.45) ** 1.56 : 0.345 + (0.655 * (v - 0.45)) / 0.55)
  patch(
    40,
    88,
    (u, t) => side(station(t), u * tau),
    (u, t) => tint(station(t), sin(u * tau)),
    true
  )
  if (dragon) dragonHead({ patch, detail, filament })
  // Fin membranes with rippled edges and individual tapered lepidotrichia.
  function fin(fn, n, scale = 1, tip = edge, base = root) {
    const web = (u, v) => fn(u, v * (1 - 0.069 * v * sin(n * PI * u) ** 2))
    patch(n * 4, 9, web, (u, v) => {
      let c = color(base).lerp(color(tip), pow(v, 0.78))
      if (id === 7 && v > 0.6 && v < 0.78) c.lerp(color(pearl), 0.66)
      if (dragon) {
        if (tip === edge) {
          c = color(0x111a41)
            .lerp(color(0x0b999c), clamp(v * 1.37))
            .lerp(color(0xa0ffd8), clamp((v - 0.69) * 3.7))
        } else c = color(base).lerp(color(tip), v * 0.88)
        const rim = 0.81 + 0.037 * sin(u * PI * n * 2)
        if (v >= rim) c.lerp(color(gold), clamp(8 * (v - rim)))
        c.lerp(color(pearl), 0.67 * pow(sin(PI * n * u), 6) * Math.exp(-(((v - 0.68) / 0.074) ** 2)))
      } else if (royal) c.lerp(color(0xf368db), 0.7 * pow(sin(v * 5 + u * 1.7), 4))
      return c.multiplyScalar(0.78 + 0.22 * cos(n * tau * u) ** 2)
    })
    for (let i = 0; i <= n; i++)
      filament(
        (v) => fn(i / n, v),
        0.011 * scale,
        (u, v) => color(base).lerp(color(royal ? gold : pearl), 0.28 + v * 0.66),
        dragon ? 12 : 9,
        5,
        0.27
      )
    filament((u) => web(u, 1), 0.007 * scale, royal ? gold : tip, n * 4, 5, 0.8)
  }
  // Fork angle, aspect ratio and outer pennants differ by species.
  const tail = [0.332, 0.292, 0.409, 0.325, 0.607, 0.235, 0.471, 0.387, 0.701, 0.55, 0.632][id]
  fin(
    (u, v) => {
      const f = 2 * u - 1,
        a = abs(f),
        delta =
          ([0.38, 0.25, 0.41, 0.33, 0.144, 0.32, 0.435, 0.48, 0.52, 0.5, 0.382][id] +
            [0.23, 0.238, 0.051, 0.211, 0.417, -0.09, 0.29, -0.11, 0.56, 0.42, 0.461][id] * a * a) *
          v
      if (dragon) {
        const lobe = 0.36 + 0.36 * sin(PI * a) ** 2 + 0.228 * a + 0.108 * f
        const shift = f * 0.124 * sin(PI * v)
        return [
          0.679 + v * lobe + shift,
          Y(1) + f * mix(0.083, 0.68, v) + 0.105 * v * sin(PI * (v + u)),
          0.11 * v * sin(5 * v + PI * u),
        ]
      }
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
    if (!dragon) features(id, sh, s, { patch, detail, filament, tint, back, root, edge, fin, iris })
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
    if ([0, 3, 5, 7, 8, 9, 10].includes(id))
      for (let j = 0; j < (royal ? 23 : 15); j++) {
        const t = 0.36 + (j % 8) * 0.073,
          a = (id === 5 ? -0.41 : 0.51) + sin(j * 8.45) * 0.314 - 0.42 * Math.floor(j / 8)
        const q = sh(t, a, 0.014),
          r = (0.013 + 0.015 * (0.5 + 0.5 * sin(j * 3.8))) * (1.12 - t * 0.36)
        detail(q, [r, r, 0.013], id === 3 ? 0x4d2944 : id === 5 ? 0x74fff8 : royal ? gold : pearl, 8, 5)
      }
    const cape = [0.255, 0.182, 0.215, 0.235, 0.296, 0.227, 0.317, 0.587, 0.54, 0.458, 0.339][id]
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
      for (let k = 0; k < 2; k++) {
        const anchor = sh(0.035 + 0.017 * k, -0.298, 0.002)
        filament(
          (t) => [
            anchor[0] + t * (royal ? 1.082 : 0.469) - 0.255 * sin(t * PI),
            anchor[1] - 0.203 * sin(t * 3.1) - 0.139 * k * t,
            anchor[2] + s * (t * (0.356 + k * 0.159)),
          ],
          0.019,
          royal ? gold : root,
          20
        )
      }
    if (dragon) {
      // Lower pennants and gilded flame tips curve around the forked tail.
      for (let j = 0; j < 2; j++) {
        const start = sh(0.38 + 0.088 * j, -0.847, 0.004)
        const flame = (u, v) => [
          start[0] + (1.63 - 0.43 * j) * v + v * 0.063 * sin(PI * u),
          start[1] -
            0.194 * v -
            0.182 * sin(2.61 * PI * v) * v -
            0.103 * j * v +
            (u - 0.5) * (0.158 - 0.043 * j) * sin(PI * v),
          start[2] + s * (0.293 * sin(2.86 * v) + 0.09 * v),
        ]
        fin(flame, 4, 0.58, j ? gold : 0xff903b, j ? 0x961529 : 0xc62226)
      }
    } else if (royal) {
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
      filament(
        (t) => sh(0.078 + 0.192 * t, 0.763 + 0.196 * sin(PI * t), 0.029 * sin(PI * t)),
        0.016,
        gold,
        19,
        8
      )
      for (let i = 0; i < 3; i++)
        detail(sh(0.172 + 0.026 * i, -0.279 - 0.117 * i, 0.024), [0.014, 0.012, 0.011], 0x7bffff, 8, 5)
      for (let j = 0; j < 3; j++) {
        const twig = (t) => {
          const p = sh(0.195, 1.013, -0.031)
          const k = max(0, t - 0.131 * j)
          return [
            p[0] + 0.581 * t - 0.16 * j * k,
            p[1] + 0.437 * t + 0.063 * sin(t * PI) + j * 0.154 * k,
            p[2] + s * (0.207 * t + 0.19 * j * k),
          ]
        }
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
  const high = [0.211, 0.139, 0.373, 0.213, 0.551, 0.174, 0.259, 0.449, 0.371, 0.312, 0.229][id]
  fin(
    (u, v) => {
      const t = dragon ? 0.311 + 0.61 * u : 0.231 + 0.689 * u,
        h = high * (0.22 + 0.77 * pow(1 - u, 0.63) + 0.197 * sin(u * PI))
      const spike = dragon
        ? 0.115 * v * v * (0.5 + 0.5 * cos(PI * 18 * u))
        : id === 7
          ? 0.289 * v * v * (0.5 + 0.5 * cos(u * 24 * PI))
          : 0
      return [
        X(t) + (0.237 + 0.106 * sin(u * PI)) * v + (id === 8 ? 0.373 * v * v : 0),
        side(t, PI / 2)[1] - radius(t) * 0.091 + v * h + spike,
        0.029 * sin(PI * 3 * u) * v,
      ]
    },
    id === 7 ? 12 : 14,
    1.15,
    dragon ? 0xff4c18 : edge
  )
  if (id === 4) {
    filament(
      (u) => [-0.988 - 0.59 * u, 0.043 + 0.049 * u, 0],
      0.053,
      (u, v) => color(back).lerp(color(0x189cc4), v),
      18,
      10
    )
    filament((u) => [-1.072 - 0.478 * u, 0.093 + 0.006 * u, 0], 0.009, edge, 14, 6)
  }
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
  if (id === 10) m.material.defines.XICH_TRIEU = 1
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
      #ifdef XICH_TRIEU
        // Only the trailing curves clear the cheek here. UV.y follows the
        // whisker out from the lip, so the root stays fixed during a flick.
        if (position.x < -.75 && abs(position.z) > .40) {
          float loose = smoothstep(.40,.508,abs(position.z))*uv.y;
          float lag = swim*.83 - uv.y*4.2 + .49*sign(position.z);
          transformed.y += .053*loose*sin(lag);
          transformed.z += .036*loose*cos(lag*.87);
        }
      #endif
    `
      )
  }
  m.userData.sheen = sheen
  m.userData.swim = phase
  return m
}
