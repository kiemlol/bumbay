import { Color, Vector3 } from 'three'
const { sin, cos, PI, sqrt, abs, max, min, pow } = Math
const mix = (a, b, t) => a + (b - a) * t
const color = (c) => new Color(c)
const gold = 0xffbd44,
  pearl = 0xfff6ce,
  ink = 0x171129
// Longitudinal sections of the skull at 0, 6, 12, 18, 24 and 30%.
// The three splines are independent: upper silhouette, jaw and half-width.
// Last rows are the orbital centre/radius, mouth corner and opercular fold.
// prettier-ignore
const heads=[
  // Short snout, high domed forehead and full cheeks
  [.09,[-.034,.212,.337,.39,.419,.434],[-.034,-.19,-.258,-.316,-.366,-.404],[0,.142,.206,.242,.25,.242],
    [.119,.127,.092],[.099,-.225],[.268,.058]],
  // Herring: upturned mouth, tapered jaw
  [.14,[.028,.077,.151,.201,.224,.238],[.028,-.078,-.138,-.178,-.199,-.21],[0,.061,.096,.119,.136,.14],
    [.162,.18,.061],[.143,-.29],[.247,.047]],
  // Butterflyfish: a narrow tubular snout and steep, masked brow
  [.21,[-.048,.023,.15,.338,.472,.506],[-.048,-.097,-.164,-.268,-.397,-.489],[0,.04,.083,.139,.176,.192],
    [.191,.248,.074],[.066,.05],[.262,.042]],
  // Trout: long maxilla and a hooked kype
  [.155,[.017,.086,.16,.218,.273,.302],[.017,-.121,-.16,-.194,-.23,-.27],[0,.089,.114,.145,.164,.177],
    [.171,.331,.065],[.215,-.35],[.284,.038]],
  // Sailfish: keeled forehead narrowing into the bill
  [.124,[.029,.09,.153,.212,.247,.272],[.029,-.068,-.123,-.169,-.218,-.247],[0,.052,.092,.131,.154,.166],
    [.177,.13,.068],[.178,-.244],[.252,.046]],
  // Lantern: sloping brow, barrel jaw and large, high-set eyes
  [.117,[.005,.211,.316,.402,.469,.496],[.005,-.296,-.394,-.44,-.475,-.49],[0,.232,.316,.356,.373,.386],
    [.154,.409,.122],[.196,-.425],[.281,.051]],
  // Koi: low, fleshy mouth, broad rounded nose
  [.099,[-.115,.077,.19,.262,.303,.332],[-.115,-.19,-.218,-.253,-.289,-.322],[0,.099,.144,.172,.194,.2],
    [.151,.285,.069],[.107,-.388],[.273,.046]],
  // Lionfish: underbite, raised orbital ridge and spiny gill cover
  [.084,[.071,.183,.321,.404,.42,.441],[.071,-.149,-.274,-.335,-.383,-.419],[0,.133,.173,.212,.242,.247],
    [.143,.373,.082],[.192,-.36],[.256,.066]],
  // Aurora: slender low bill, upswept diadem
  [.173,[-.065,.033,.152,.25,.288,.306],[-.065,-.136,-.159,-.2,-.251,-.282],[0,.064,.104,.151,.173,.166],
    [.171,.214,.071],[.093,-.105],[.244,.064]],
  // Celestial: arowana mouth and flat upper snout
  [.119,[.128,.174,.207,.23,.245,.279],[.128,-.089,-.157,-.228,-.279,-.322],[0,.12,.145,.169,.18,.181],
    [.131,.305,.079],[.182,-.289],[.25,.059]],
]

function spline(values, x) {
  const i = min(4, Math.floor(x)),
    u = min(1, x - i)
  const b = values[i],
    c = values[i + 1]
  return (
    mix(b, c, u * u * (3 - 2 * u)) +
    u * (1 - u) * 0.5 * ((1 - u) * (c - (values[i - 1] ?? b)) - u * ((values[i + 2] ?? c) - b))
  )
}

// Blend the last two sections back into the original body. The first
// section closes on a rounded pole. No separate cap or open lip seam.
export function skull(id, body) {
  const [snout, upper, lower, breadth] = heads[id]
  return (t, a, s = 1, lift = 0) => {
    const p = body(t, a, s, lift)
    if (t >= 0.348) return p
    const u = min(1, t / 0.06)
    const k = t < 0.06 ? sqrt(u) * (0.76 + 0.24 * u) : t / 0.06
    const top = spline(upper, k),
      low = spline(lower, k)
    const center = t < 0.06 ? (spline(upper, u) + spline(lower, u)) * 0.5 : (top + low) * 0.5
    const blend = max(0, (t - 0.255) / 0.093)
    const w = 1 - blend * blend * (3 - 2 * blend)
    const round = 1 - t / 0.348
    const q = sin(a)
    const hook = id === 3 ? 0.044 * min(1, t / 0.028) * max(0, 1 - t / 0.107) ** 2 * min(0, q) : 0
    p[0] -= snout * round * round * (3 - 2 * round) - hook
    p[1] = mix(p[1], center + q * ((top - low) * 0.5 + lift), w)
    p[2] = mix(p[2], s * cos(a) * (spline(breadth, k) + lift), w)
    return p
  }
}

// The iris and pupil are coloured latitudes of one lens. Align the dome
// with the local skin normal so the rim also sits flush in a front view.
function lens(id, sh, s, art) {
  const { patch, detail, iris, back } = art
  const [t, a, r] = heads[id][4]
  const V = (u, v) => new Vector3(...sh(u, v))
  const center = V(t, a)
  const n = V(t + 0.001, a)
    .sub(V(t - 0.001, a))
    .cross(V(t, a + 0.001).sub(V(t, a - 0.001)))
    .normalize()
    .multiplyScalar(s)
  n.x -= 0.082
  n.normalize()
  const x = new Vector3(0, 1, 0).cross(n).normalize().multiplyScalar(s)
  const y = n.clone().cross(x).multiplyScalar(s)
  function at(u, v, h) {
    return center
      .clone()
      .addScaledVector(x, r * u)
      .addScaledVector(y, r * v)
      .addScaledVector(n, r * h)
      .toArray()
  }
  const bands = [
    [1.31, -0.59, back],
    [1.254, -0.02, back],
    [1.151, 0.122, back],
    [1.066, 0.19, id === 8 ? 0x93ffff : gold],
    [1, 0.225, pearl],
    [0.98, 0.261, iris],
    [0.835, 0.364, iris],
    [0.802, 0.38, ink],
    [0.728, 0.448, 0x080b1d],
    [0.42, 0.566, 0x111227],
    [0, 0.637, 0x1a2139],
  ]
  patch(
    32,
    bands.length - 1,
    (u, v) => {
      const [rad, h] = bands[Math.round(v * (bands.length - 1))]
      const ir = rad < 0.83 ? 1 : 0
      return at(rad * cos(u * 2 * PI) - ir * 0.039, rad * sin(u * 2 * PI) + ir * 0.028, h)
    },
    (u, v) => {
      const [rad, , tint] = bands[Math.round(v * (bands.length - 1))]
      const light = sin(2 * PI * u)
      if (rad > 0.81 && rad < 1.02)
        return color(tint).lerp(color(pearl), 0.53 * max(0, -light) + 0.098 * cos(PI * 28 * u) ** 2)
      return color(tint).lerp(color(0x305679), 0.52 * max(0, light) * (rad < 0.8 ? 1 : 0))
    },
    true
  )
  detail(at(-0.235, 0.29, 0.601), [0.201 * r, 0.213 * r, 0.184 * r], 0xffffff, 12, 8)
  detail(at(0.305, -0.24, 0.6), [0.089 * r, 0.095 * r, 0.081 * r], 0xb9ffff, 8, 5)
}

export function features(id, sh, s, art) {
  const { patch, detail, filament, tint, back, root, edge, fin } = art
  const [, , , , [eyeT, eyeA], [corner, tilt], [fold, bow]] = heads[id]
  const royal = id >= 8
  const foldAt = (u, v) => mix(eyeT + 0.022, fold + bow * sin(PI * v), u)
  const pitch = (v) => mix(-1.17, 1.19, v)
  const cheek = (u, v) => sh(foldAt(u, v), pitch(v), 0.002 + 0.031 * sin(PI * u) * sin(PI * v))
  patch(15, 20, cheek, (u, v) =>
    tint(foldAt(u, v), sin(pitch(v))).lerp(color(root), 0.21 * sin(PI * u) * sin(PI * v))
  )
  const edgeColor = royal ? gold : id === 1 ? 0x217586 : id === 6 ? 0xca7954 : back
  filament((v) => sh(foldAt(1, v), pitch(v), 0.006), royal ? 0.013 : 0.008, edgeColor, 21, 6, 0.36)
  filament((v) => cheek(0.865, 0.084 + 0.79 * v), royal ? 0.012 : 0.006, pearl, 18, 5, 0.22)
  // Sculpt one continuous smile on the surface from centreline to cheek.
  const thick = [0.019, 0.008, 0.013, 0.012, 0.008, 0.023, 0.021, 0.021, 0.01, 0.018][id]
  const pout = [0.21, 0.24, 0.01, 0.31, 0.28, 0.03, 0.06, 0.073, 0.36, 0.09][id]
  const lip = (u, delta = 0) => {
    const angle = mix(-pout, tilt, u) + sin(u * PI) * (id === 5 ? -0.15 : id === 3 ? 0.108 : -0.086)
    const t = corner * u * u
    const p = sh(t, angle * min(1, u * 2.81), 0.003 * u)
    p[0] -= 0.006 * (1 - u) ** 2
    p[1] += delta * (1 - 0.7 * u)
    return p
  }
  const lipColor = id === 4 || id === 1 ? 0x89e0ee : id === 5 ? 0xe878aa : 0xff9871
  filament((u) => lip(u), thick * 0.78, 0x3c1525, 22, 7, 0.37)
  filament((u) => lip(u, -thick * 1.33), thick, lipColor, 19, 7, 0.23)
  filament((u) => lip(u, thick * 1.15), thick * 0.7, id === 6 ? 0xffcaa1 : lipColor, 17, 6, 0.18)
  if (s > 0) {
    for (const [delta, r, c] of [
      [0, 0.78, 0x3c1525],
      [-1.33, 1, lipColor],
      [1.15, 0.71, id === 6 ? 0xffcaa1 : lipColor],
    ]) {
      const radius = r * thick
      detail(lip(0, thick * delta), [radius, radius, radius], c, 8, 5)
    }
  }
  const nose = sh(eyeT * 0.405, 0.38, 0.003)
  const r = id === 5 ? 0.017 : 0.011
  detail(nose, [r * 1.36, r * 0.82, r], back, 10, 6)
  if (id === 2) {
    // Black eye band edged in cream, curved over the forehead.
    const band = (u, v) => sh(0.122 + 0.08 * u + 0.054 * sin(PI * v) + 0.038 * v, 1.55 - 2.84 * v, 0.012)
    patch(6, 21, band, (u, v) => color(0x451835).lerp(color(0x761341), v))
    for (const i of [0, 1]) filament((v) => band(i, v), 0.009, pearl, 19, 5, 0.46)
  }
  if (id === 0 || id === 3 || id === 6) {
    for (let i = 0; i < (id === 3 ? 13 : 6); i++) {
      const t = 0.196 + 0.024 * (i % 4),
        a = (id === 3 ? 0.71 : -0.34) - 0.19 * Math.floor(i / 4) + 0.088 * sin(3.9 * i)
      if (id === 3 && i % 4 === 0) continue
      const r = 0.009 + 0.009 * (0.5 + 0.5 * cos(i * 8))
      detail(
        sh(t, a, 0.024),
        [r, r * 0.81, r * 0.74],
        id === 3 ? 0x472038 : id === 6 ? 0xf59913 : 0xffdd91,
        7,
        5
      )
    }
  }
  if (id === 1 || id === 4) {
    filament((u) => sh(0.048 + 0.245 * u, 0.49 + 0.24 * sin(PI * u), 0.012), 0.007, edge, 18)
  }
  if (id === 5) {
    for (let i = 0; i < 7; i++) {
      const p = lip(0.15 + i * 0.098, -0.01)
      filament(
        (u) => [
          p[0] + 0.013 * u,
          p[1] - (0.036 + 0.025 * cos(i * 1.72) ** 2) * u,
          p[2] + s * (0.014 + 0.011 * u),
        ],
        0.013,
        pearl,
        6,
        6
      )
      detail(sh(0.071 + i * 0.033, -0.746, 0.017), [0.013, 0.013, 0.014], 0x82fff9, 8, 5)
    }
  }
  if (id === 7 || id === 8) {
    for (let i = 0; i < (id === 7 ? 2 : 3); i++) {
      const cyan = id === 8
      fin(
        (u, v) => {
          const p = sh(eyeT + 0.022 * i + 0.036 * u, 0.744 + 0.35 * u, 0.009)
          return [
            p[0] + v * (cyan ? 0.32 + 0.093 * i : 0.037 + 0.071 * i) + 0.071 * sin(v * PI),
            p[1] + v * (cyan ? 0.23 + 0.086 * i : 0.24 - 0.069 * i) + 0.07 * (u - 0.5) * sin(v * PI),
            p[2] + s * (0.105 * v + 0.022 * sin(PI * v)),
          ]
        },
        3,
        0.53,
        cyan ? (i === 1 ? 0xffc6df : 0x91fff2) : 0xffefb8,
        cyan ? 0xac33cf : root
      )
    }
  }
  if (id === 7)
    for (let i = 0; i < 3; i++)
      filament(
        (u) => {
          const p = sh(0.247, -0.51 + 0.207 * i, 0.016)
          return [p[0] + 0.302 * u, p[1] - (0.126 - 0.042 * i) * u, p[2] + s * 0.179 * u]
        },
        0.033,
        0xfff7c1,
        9
      )
  lens(id, sh, s, art)
}
