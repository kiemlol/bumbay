import { pets } from './pets.js'
import { jetTee, jetCap, jetSleeve } from './jet.js'
import { bindGarment } from './binding.js'
import * as T from 'three'
import { box, oval, ring, batch, cyl, tube, group, white, blue, navy, sun, red } from './art.js'
import { bar, bead, disc, brass, crest, ink } from './craft.js'
export const catalog = [
  {
    name: 'Mũ',
    icon: 'crown',
    items: ['Để trống', 'Lưỡi trai', 'Mũ rơm', 'Vương miện', 'Mũ len', 'Jet Jet'],
  },
  {
    name: 'Áo',
    icon: 'shirt',
    items: ['Để trống', 'Đồng phục', 'Áo lễ hội', 'Thủy thủ', 'Áo len', 'Jet Jet'],
  },
  { name: 'Khăn', icon: 'ribbon', items: ['Để trống', 'Hoa anh đào', 'Khăn sọc', 'Nơ bướm', 'Khăn chuông'] },
  { name: 'Kính', icon: 'glasses', items: ['Để trống', 'Gọng tròn', 'Kính mát', 'Mắt mèo', 'Phi công'] },
]
export const swatches = [
  '#ed3847',
  '#166ddd',
  '#049b83',
  '#ff75a2',
  '#7950cc',
  '#fbaf13',
  '#223147',
  '#ffedcf',
]
export const emptySet = () => ({ wear: [0, 0, 0, 0], colors: [1, 0, 2, 6] })
export const clothes = pets.map(emptySet)
try {
  const saved = JSON.parse(localStorage.getItem('BumpBay.Costumes'))
  for (let i = 0; i < clothes.length; i++) {
    const item = saved?.[i]
    if (catalog.every((g, j) => g.items[item?.wear?.[j]] && swatches[item?.colors?.[j]])) clothes[i] = item
  }
} catch {}
export function applySet(id, set) {
  clothes[id] = set
  try {
    localStorage.setItem('BumpBay.Costumes', JSON.stringify(clothes))
  } catch {}
}
// Dress in the local axes of the head, not in camera space. Shapes follow
// the elliptical crown, which is deeper on the sides than front-to-back.
function cloth(g, profile, color, depth, z = 0) {
  const geo = new T.LatheGeometry(
    profile.map(([radius, y]) => new T.Vector2(radius, y)),
    56
  )
  const colors = new Float32Array(geo.attributes.position.count * 3)
  for (let i = 0; i < colors.length / 3; i++) {
    const [, , tone = color] = profile[i % profile.length]
    new T.Color(tone).toArray(colors, i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const m = new T.Mesh(geo)
  m.scale.z = depth
  m.position.z = z
  g.add(m)
  return m
}

function hat(g, h, c, id) {
  const a = group(g, 0, 0, id === 3 ? -0.016 : -0.021)
  const trim = new T.Color(c).multiplyScalar(0.72)
  if (h === 1) {
    cloth(
      a,
      [
        [0.604, 0.847, trim],
        [0.775, 0.874, trim],
        [0.793, 0.912],
        [0.774, 1.012],
        [0.713, 1.137],
        [0.613, 1.22],
        [0.456, 1.298],
        [0.23, 1.343],
        [0.001, 1.358],
      ],
      c,
      0.894
    )
    oval(a, white, 0, 0.875, 0.666, 0.68, 0.056, 0.503, 36)
    oval(a, c, 0, 0.908, 0.662, 0.697, 0.059, 0.514, 36)
    oval(a, c, 0, 1.355, 0, 0.089, 0.055, 0.089, 20)
    crest(a, 0, 1.084, 0.669, 0.142)
    for (const s of [-1, 1]) {
      tube(
        a,
        trim,
        [
          [0, 1.362, 0],
          [0.31 * s, 1.312, 0.238],
          [0.513 * s, 1.144, 0.432],
          [0.551 * s, 0.945, 0.513],
        ],
        0.013
      )
      for (const z of [-0.218, 0.123]) oval(a, trim, 0.744 * s, 1.003, z, 0.018, 0.031, 0.033, 14)
    }
    tube(
      a,
      trim,
      [
        [-0.306, 0.932, -0.642],
        [0, 0.911, -0.702],
        [0.306, 0.932, -0.642],
      ],
      0.041
    )
    box(a, brass, 0.172, 0.932, -0.699, 0.11, 0.095, 0.034, 0.014)
  } else if (h === 2) {
    // Shallow curved woven brim with a shadowed underside and a fitted inner band.
    cloth(
      a,
      [
        [0.002, 0.829, 0x9e592a],
        [0.69, 0.835, 0xae6227],
        [0.815, 0.839, 0xda8730],
        [1.166, 0.777, 0xd48636],
        [1.209, 0.79, 0xf4ab44],
        [1.213, 0.829, 0xffca69],
        [1.171, 0.852, 0xffda86],
        [0.854, 1.01, 0xf1a846],
        [0.509, 1.227, 0xffc663],
        [0.205, 1.399, 0xffd67d],
        [0.002, 1.414],
      ],
      0xffc65a,
      0.93
    )
    for (let i = 0; i < 10; i++) {
      const r = 1.166 - i * 0.105,
        y = 0.849 + 0.056 * i
      const rim = ring(a, i % 2 ? 0xffe3a5 : 0xf9c569, 0, y, 0, r, 0.013)
      rim.rotation.x = Math.PI / 2
      rim.scale.y = 0.93
    }
    cloth(
      a,
      [
        [0.568, 1.199, trim],
        [0.562, 1.212],
        [0.416, 1.308],
        [0.387, 1.308, trim],
      ],
      c,
      0.943
    )
    oval(a, brass, 0, 1.42, 0, 0.118, 0.064, 0.116, 18)
    crest(a, 0.03, 1.235, 0.501, 0.074, white)
  } else if (h === 3) {
    a.position.y = 1.112
    disc(a, brass, 0, 0.051, 0, 0.487, 0.258, 0.457, 40)
    disc(a, c, 0, 0.069, 0, 0.494, 0.133, 0.487, 40)
    for (let i = 0; i < 7; i++) {
      const p = group(a)
      p.rotation.y = (i * 2 * Math.PI) / 7
      disc(p, brass, 0, 0.301, 0.418, 0.018, 0.345, 0.174, 5)
      oval(p, white, 0, 0.472, 0.411, 0.064, 0.064, 0.064, 14)
      oval(p, i % 2 ? 0x52d5ff : 0xf23864, 0, 0.065, 0.499, 0.073, 0.092, 0.043, 14)
    }
  } else if (h === 4) {
    cloth(
      a,
      [
        [0.63, 0.804, trim],
        [0.797, 0.853],
        [0.799, 0.977],
        [0.749, 1.11],
        [0.663, 1.219],
        [0.52, 1.308],
        [0.307, 1.387],
        [0.084, 1.427],
        [0.001, 1.43],
      ],
      c,
      0.875
    )
    cloth(
      a,
      [
        [0.745, 0.777, trim],
        [0.828, 0.788],
        [0.857, 0.824],
        [0.854, 0.904],
        [0.829, 0.977],
        [0.782, 1.003],
        [0.73, 0.974, trim],
      ],
      c,
      0.876
    )
    for (let i = 0; i < 52; i++) {
      const phi = (i * Math.PI) / 26
      const stitch = oval(a, c, 0.835 * Math.sin(phi), 0.882, 0.732 * Math.cos(phi), 0.035, 0.103, 0.035, 10)
      stitch.rotation.set(0, phi, -0.128, 'YXZ')
    }
    oval(a, white, 0, 1.534, 0, 0.192, 0.198, 0.192, 26)
    crest(a, 0, 1.097, 0.672, 0.108, white)
  }
}
function sweater(g, h, c) {
  const trim = new T.Color(c).multiplyScalar(0.8)
  const edging = h === 2 ? brass : h === 1 || h === 4 ? white : navy
  const stripe = h === 3 ? white : c
  // The back now clears the widest part of the nape all the way into
  // the head. The inner lip is turned down to close the neck opening.
  cloth(
    g,
    [
      [0.548, 0.596, trim],
      [0.665, 0.606, trim],
      [0.741, 0.657],
      [0.764, 0.686, edging],
      [0.771, 0.704, edging],
      [0.775, 0.719],
      [0.78, 0.81],
      [0.784, 0.828, stripe],
      [0.785, 0.901, stripe],
      [0.785, 0.916],
      [0.773, 1.029],
      [0.771, 1.043, stripe],
      [0.762, 1.123, stripe],
      [0.76, 1.14],
      [0.737, 1.259],
      [0.734, 1.274, stripe],
      [0.713, 1.355, stripe],
      [0.708, 1.37],
      [0.678, 1.477],
      [0.634, 1.575],
      [0.588, 1.65],
      [0.563, 1.707],
      [0.526, 1.782],
      [0.471, 1.869],
      [0.394, 1.94],
      [0.23, 1.983],
      [0.001, 1.977],
    ],
    c,
    0.944,
    0.008
  )
  cloth(
    g,
    [
      [0.53, 1.629, trim],
      [0.594, 1.643],
      [0.595, 1.669],
      [0.57, 1.723],
      [0.542, 1.764],
      [0.485, 1.746, trim],
    ],
    h === 3 ? navy : c,
    0.953
  )
  if (h === 1) {
    oval(g, white, 0, 1.087, 0.73, 0.237, 0.241, 0.049, 16)
    crest(g, 0, 1.093, 0.786, 0.186, c)
    for (let i = 0; i < 4; i++) bead(g, white, (i - 1.5) * 0.119, 0.772, 0.739, 0.037)
  } else if (h === 2) {
    for (let s of [-1, 1]) {
      tube(
        g,
        ink,
        [
          [s * 0.501, 1.685, 0.24],
          [s * 0.317, 1.424, 0.543],
          [0, 1.162, 0.724],
          [-s * 0.214, 0.96, 0.725],
        ],
        0.061
      )
      for (let j = 0; j < 3; j++)
        crest(g, s * (0.408 + 0.065 * (j % 2)), 1.322 - j * 0.229, 0.581 + j * 0.025, 0.089, white)
    }
    oval(g, brass, 0, 0.864, 0.733, 0.167, 0.116, 0.068)
  } else if (h === 3) {
    for (let s of [-1, 1])
      tube(
        g,
        navy,
        [
          [s * 0.521, 1.573, 0.315],
          [s * 0.316, 1.42, 0.56],
          [0, 1.164, 0.703],
        ],
        0.104
      )
    for (let s of [-1, 1])
      oval(g, red, s * 0.069, 1.058, 0.742, 0.067, 0.185, 0.056, 14).rotation.z = 0.383 * s
    bead(g, red, 0, 1.201, 0.748, 0.094)
  } else {
    for (let j = -2; j <= 2; j++)
      box(g, white, j * 0.168, 1.07, 0.741 - j * j * 0.019, 0.124, 0.124, 0.029, 0.008).rotation.z = 0.785
  }
}
function scarf(g, h, c) {
  if (h === 3) {
    for (let s of [-1, 1]) box(g, c, s * 0.197, 1.5, 0.65, 0.358, 0.281, 0.159, 0.078).rotation.z = s * 0.254
    oval(g, brass, 0, 1.49, 0.746, 0.099, 0.105, 0.064)
    return
  }
  oval(g, c, 0, 1.568, 0, 0.738, 0.19, 0.712, 28)
  oval(g, c, 0.021, 1.459, 0.042, 0.741, 0.148, 0.693, 28)
  const tip = group(g, 0.444, 1.277, 0.554)
  tip.rotation.z = 0.372
  box(tip, c, 0, -0.14, 0, 0.267, 0.638, 0.191, 0.073)
  if (h === 1) {
    for (let i = -2; i <= 2; i++)
      crest(g, i * 0.236, 1.526, 0.755 - i * i * 0.038, 0.094, i % 2 ? white : brass)
    crest(tip, 0, -0.312, 0.112, 0.097, white)
  } else if (h === 2) {
    for (let i = 0; i < 3; i++) box(tip, white, 0, -0.381 + i * 0.106, 0.003, 0.276, 0.056, 0.198, 0.017)
    oval(g, white, 0, 1.53, 0.073, 0.732, 0.065, 0.691, 28)
  } else {
    oval(g, brass, 0, 1.336, 0.721, 0.143, 0.143, 0.146)
    bead(g, ink, 0, 1.286, 0.853, 0.038)
    bead(g, white, -0.032, 1.388, 0.842, 0.033)
  }
  for (let j = -2; j <= 2; j++) bead(tip, c, j * 0.048, -0.455, 0, 0.024, 0.067, 0.026)
}
function glasses(g, h, c, id) {
  const [x, y, z] = g.parent.userData.optical ?? [0.386, 0.615, id === 0 ? 0.847 : 0.82]
  const bridge = x - 0.211
  for (let s of [-1, 1]) {
    const p = group(g, x * s, y, z)
    p.rotation.y = s * 0.224
    if (h === 1 || h === 3) {
      ring(p, c, 0, 0, 0, 0.266, 0.029).scale.y = h === 3 ? 0.788 : 1
      if (h === 3) {
        bar(p, c, [s * 0.26, 0, 0], [s * 0.347, 0.228, 0], 0.051, 0.022)
        bar(p, c, [s * 0.092, 0.196, 0], [s * 0.347, 0.228, 0], 0.038, 0.023)
      }
    } else {
      const lens = h === 4 ? 0x317494 : 0x1b1f3b
      oval(p, c, 0, 0, 0, 0.323, 0.251, 0.063)
      oval(p, lens, 0, 0.005, 0.048, 0.286, 0.214, 0.054)
      oval(p, 0x90ddf7, -0.095, 0.084, 0.09, 0.034, 0.097, 0.012, 12).rotation.z = -0.712
      bead(p, white, 0.025, 0.141, 0.091, 0.023)
    }
    tube(
      g,
      c,
      [
        [s * (x + 0.236), y, z - 0.04],
        [s * 0.834, y, 0.539],
        [s * 0.849, y, 0.088],
      ],
      0.034
    )
  }
  tube(
    g,
    c,
    [
      [-bridge, y + 0.02, z + 0.039],
      [0, y + 0.109, z + 0.064],
      [bridge, y + 0.02, z + 0.039],
    ],
    0.029
  )
}
// Fit the complete cut (including piping, emblems and the Jet Jet UVs)
// once, before skinning. Same smooth hip-to-shoulder curve as in Blender.
function tailor(geometry, cut) {
  if (!cut) return
  const [hip, shoulder, belly, chest] = cut
  const { position, normal } = geometry.attributes
  const n = new T.Vector3()
  const smooth = T.MathUtils.smoothstep
  const gradient = (h, a, b) => (h <= a || h >= b ? 0 : (6 * (h - a) * (b - h)) / (b - a) ** 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      h = position.getY(i),
      z = position.getZ(i)
    const t = smooth(h, 0.68, 1.465),
      dt = gradient(h, 0.68, 1.465)
    const fade = 1 - smooth(h, 1.575, 1.734),
      df = -gradient(h, 1.575, 1.734)
    const w = hip - 1 + t * (shoulder - hip),
      d = belly - 1 + t * (chest - belly)
    const sx = 1 + fade * w,
      sz = 1 + fade * d
    position.setXYZ(i, x * sx, h, z * sz)
    // Transform normals by the inverse transpose of this nonuniform fit.
    // Re-averaging would split the shading at the side seam of the shirt.
    n.fromBufferAttribute(normal, i)
    n.x /= sx
    n.z /= sz
    n.y -=
      n.x * x * (df * w + fade * dt * (shoulder - hip)) + n.z * z * (df * d + fade * dt * (chest - belly))
    n.normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  geometry.computeBoundingSphere()
}
export function outfitter(parts, id) {
  let last = null
  const sockets = [
    group(parts.Face),
    group(parts.Tummy, 0, -1.05, 0),
    group(parts.Tummy, 0, -1.05, 0),
    group(parts.Face),
  ]
  const [w, d] = parts.Face.userData.hatFit ?? [1, 1]
  sockets[0].scale.set(w, 1, d)
  // Forehead height and cheek width vary independently. Keep the lenses
  // round in world space by compensating around the eye line.
  const optics = parts.Face.userData.optical
  if (optics) {
    const aspect = parts.Face.scale.x / parts.Face.scale.y
    sockets[3].scale.y = aspect
    sockets[3].position.y = optics[1] * (1 - aspect)
  }
  const arms = [-1, 1].map((s) => {
    const armMesh = parts['Arm' + s].children.find((m) => m.isMesh)
    const geo = armMesh.geometry
    return {
      geo,
      armMesh,
      cloth: armMesh.material,
      base: geo.attributes.color.clone(),
      rest: geo.attributes.position.clone(),
    }
  })
  return (set = clothes[id]) => {
    if (set === last) return set.wear[0]
    if (parts.Bow) parts.Bow.visible = !set.wear[0]
    if (parts.Tuft) parts.Tuft.visible = !set.wear[0]
    for (let j = 0; j < 4; j++) {
      const style = set.wear[j],
        color = swatches[set.colors[j]]
      if (last?.wear[j] === style && last.colors[j] === set.colors[j]) continue
      const slot = sockets[j]
      slot.traverse((n) => n.geometry?.dispose())
      slot.clear()
      if (style) {
        if (style === 5 && j <= 1) (j === 0 ? jetCap : jetTee)(slot)
        else {
          ;[hat, sweater, scarf, glasses][j](slot, style, color, id)
          batch(slot)
        }
        if (j === 1 || j === 2) {
          tailor(slot.children[0].geometry, parts.Tummy.userData.tailoring)
          bindGarment(slot, parts)
        }
      }
      if (j === 1)
        for (const { geo, armMesh, cloth, base, rest } of arms) {
          armMesh.material = style === 5 ? jetSleeve(cloth) : cloth
          const a = geo.attributes.color,
            b = rest,
            tint = new T.Color(color)
          const nap = geo.attributes.nap
          a.copyArray(base.array)
          if (nap) for (let k = 0; k < nap.count; k++) nap.setW(k, 1)
          if (style)
            for (let k = 0; k < b.count; k++) {
              const y = -b.getY(k)
              if (y < (style === 4 ? 0.793 : 0.445)) {
                nap?.setW(k, 0.065)
                if (style === 5) {
                  a.setXYZ(k, 0.015, 0.016, 0.022)
                  continue
                }
                const stripe = y > (style === 4 ? 0.69 : 0.34)
                a.setXYZ(k, stripe ? 1 : tint.r, stripe ? 0.87 : tint.g, stripe ? 0.72 : tint.b)
              }
            }
          if (nap) nap.needsUpdate = true
          a.needsUpdate = true
        }
    }
    last = set
    return set.wear[0]
  }
}
