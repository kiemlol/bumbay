import * as T from 'three'

// Artwork is drawn once, in cylindrical UV space. The seam is on the
// wearer's left, keeping both prints uninterrupted in a turn.
const cache = new Map()
function fabric(draw, w = 2048, h = 640) {
  if (!cache.has(draw)) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c = canvas.getContext('2d')
    c.lineJoin = c.lineCap = 'round'
    draw(c)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    cache.set(draw, new T.MeshStandardMaterial({ map, roughness: 0.79, side: T.DoubleSide, alphaTest: 0.45 }))
  }
  return cache.get(draw)
}
function shape(c, fill, outline, width, data) {
  c.beginPath()
  for (const a of data) {
    if (!a.length) c.closePath()
    else if (a.length === 6) c.bezierCurveTo(...a)
    else if (a.length === 4) c.quadraticCurveTo(...a)
    else c.lineTo(...a)
  }
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (outline) {
    c.lineWidth = width
    c.strokeStyle = outline
    c.stroke()
  }
}
function textile(g, profile, depth, material, angle = -Math.PI / 2) {
  const geometry = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    80,
    angle
  )
  geometry.scale(1, 1, depth)
  const { uv, position } = geometry.attributes
  const lo = profile[0][1],
    hi = profile.at(-1)[1]
  for (let i = 0; i < position.count; i++) uv.setY(i, (position.getY(i) - lo) / (hi - lo))
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh)
  return mesh
}
function letter(c, label, y, size, max, top, bottom) {
  c.font = '1000 ' + size + 'px "Nunito", "Arial Black",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 16; i >= 0; i -= 2) {
    c.lineWidth = i === 16 ? 30 : 18
    c.strokeStyle = i === 16 ? '#fff4d9' : i > 10 ? '#4b1568' : i > 5 ? '#a52691' : '#361b68'
    c.strokeText(label, 1536 + i * 0.44, y + i, max)
  }
  const tone = c.createLinearGradient(0, y - size * 0.35, 0, y + size * 0.34)
  tone.addColorStop(0, '#fffde9')
  tone.addColorStop(0.28, top)
  tone.addColorStop(0.66, top)
  tone.addColorStop(1, bottom)
  c.fillStyle = tone
  c.fillText(label, 1536, y, max)
}
function shirt(c) {
  c.fillStyle = '#202129'
  c.fillRect(0, 0, 2048, 640)
  for (let i = 0; i < 640; i += 3) {
    c.fillStyle = 'rgba(255,255,255,.039)'
    c.fillRect(0, i, 2048, 1)
  }
  for (const y of [100, 113, 578, 588]) {
    c.setLineDash([5, 3])
    shape(c, null, '#4b4a54', 2, [
      [0, y],
      [2048, y],
    ])
    c.setLineDash([])
  }
  // Layered vanes with a dark quill and fine fibres at the tips.
  const red = '#e11b38',
    silver = '#e2e5e8'
  function plume(x, y, dx, dy, w, col, tip) {
    const h = Math.hypot(dx, dy)
    c.save()
    c.translate(x, y)
    c.rotate(-Math.atan2(dx, dy))
    c.scale(w / 32, h / 160)
    shape(c, col, '#13141b', 3, [
      [0, 0],
      [43, 50, 30, 96, 2, 160],
      [-1, 136],
      [-11, 148],
      [-4, 116],
      [-18, 133],
      [-35, 92, -25, 40, 0, 0],
      [],
    ])
    shape(c, tip, null, 0, [
      [-22, 92],
      [-6, 108],
      [6, 83],
      [23, 99],
      [2, 160],
      [-1, 136],
      [-11, 148],
      [-4, 116],
      [-18, 133],
      [],
    ])
    for (let j = 18; j < 122; j += 6) {
      const x = 22 * Math.sin(j * 0.021)
      shape(c, null, 'rgba(12,14,30,.42)', 1.6, [
        [-x, j],
        [5, j + 26],
        [x, j + 5],
      ])
    }
    shape(c, null, '#252334', 2.5, [
      [1, 9],
      [13, 54, 4, 135],
    ])
    shape(c, null, '#fffcf09c', 1.3, [
      [3, 9],
      [16, 63, 7, 128],
    ])
    c.restore()
  }
  c.save()
  c.translate(512, 0)
  plume(0, 168, 0, 346, 48, silver, red)
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    for (let i = 0; i < 10; i++)
      plume(
        66 + 40 * i,
        136 - i * 6,
        i * 11 - 21,
        215 - i * 5,
        39 + i * 0.8,
        i % 3 === 0 ? '#aa1c34' : red,
        i % 2 ? silver : '#b3b7c5'
      )
    for (let i = 0; i < 7; i++)
      plume(60 + 49 * i, 69 + 6 * i, 84 + i * 12, 129 - i * 7, 32, '#2d2c33', i % 2 ? red : silver)
    for (let i = 0; i < 5; i++)
      plume(
        15 + i * 29,
        118,
        12 + i * 13,
        221 - i * 21,
        19,
        i % 2 ? '#bfc0ce' : '#363640',
        i % 2 ? '#f5eee8' : red
      )
    for (let i = 0; i < 4; i++)
      plume(9 + i * 32, 168, -5 - i * 25, 265 - 28 * i, 17, i % 2 ? red : silver, i % 2 ? silver : '#aaaabc')
    c.restore()
  }
  c.restore()
  c.save()
  c.translate(1536, 275)
  for (const flip of [-1, 1]) {
    c.scale(flip, 1)
    for (const [x, y, r, color] of [
      [-246, -28, 18, '#ff6e36'],
      [-212, 78, 13, '#ffec4b'],
      [-237, 105, 7, '#64faff'],
    ]) {
      shape(c, color, null, 0, [
        [x, y - r * 1.5],
        [x - r * 0.27, y - r * 0.3],
        [x - r, y],
        [x - r * 0.27, y + r * 0.3],
        [x, y + r * 1.5],
        [x + r * 0.27, y + r * 0.3],
        [x + r, y],
        [x + r * 0.27, y - r * 0.3],
        [],
      ])
    }
    c.scale(flip, 1)
  }
  c.restore()
  letter(c, 'Jet Jet', 230, 142, 426, '#ffed45', '#ff541a')
  letter(c, 'Đẹp Trai', 360, 99, 383, '#60faff', '#4071ff')
}
export function jetTee(g) {
  const mesh = textile(
    g,
    [
      [0.548, 0.596],
      [0.665, 0.606],
      [0.741, 0.657],
      [0.767, 0.693],
      [0.778, 0.74],
      [0.785, 0.828],
      [0.785, 0.916],
      [0.773, 1.029],
      [0.762, 1.123],
      [0.737, 1.259],
      [0.713, 1.355],
      [0.678, 1.477],
      [0.634, 1.575],
      [0.588, 1.65],
      [0.563, 1.707],
      [0.526, 1.782],
      [0.471, 1.869],
      [0.394, 1.94],
      [0.23, 1.973],
      [0.001, 1.982],
    ],
    0.944,
    fabric(shirt)
  )
  mesh.geometry.translate(0, 0, 0.008)
}
// Embroidered tiger in profile. Mirror around the front panel seam.
function tiger(c) {
  const ink = '#211924',
    gold = '#ffcb0c',
    ivory = '#fff9e6'
  const patch = (color, pts, w = 5) => shape(c, color, ink, w, pts)
  patch(ink, [[48, 83], [19, 6, 80, 24], [117, 76], []])
  patch('#ed9862', [[53, 65], [39, 22, 80, 53], [96, 90], []])
  patch(gold, [
    [50, 67],
    [38, 90],
    [9, 84],
    [25, 121],
    [3, 143],
    [21, 150],
    [8, 180],
    [29, 192],
    [19, 228],
    [47, 223],
    [55, 251],
    [88, 232],
    [128, 253],
    [170, 249],
    [208, 229],
    [181, 187],
    [202, 133],
    [228, 133],
    [246, 101],
    [241, 73],
    [192, 56],
    [162, 28],
    [123, 28],
    [105, 14],
    [106, 33],
    [70, 34],
    [],
  ])
  patch(ivory, [
    [93, 128],
    [136, 85, 174, 76, 220, 100],
    [237, 121],
    [208, 148],
    [172, 177],
    [218, 212],
    [189, 242],
    [133, 257],
    [97, 229],
    [93, 246],
    [60, 204],
    [59, 142],
    [],
  ])
  patch(ink, [
    [112, 125],
    [150, 87, 208, 105, 218, 126],
    [170, 138, 149, 188, 208, 195],
    [226, 213, 205, 247, 151, 228],
    [97, 205, 92, 150, 112, 125],
    [],
  ])
  patch(
    '#e92030',
    [
      [121, 149],
      [147, 171, 112, 208, 183, 200],
      [224, 189, 207, 215, 181, 221],
      [131, 219, 119, 198, 121, 149],
      [],
    ],
    3
  )
  for (const x of [136, 155, 170, 183, 196]) {
    const d = x === 136 || x === 196 ? 49 : 19
    patch(ivory, [[x, 111], [x + 14, 111], [x + 12, 117 + d, x, 111 + d], [x - 4, 116], []], 3)
    patch(ivory, [[x, 222], [x + 11, 222], [x + 10, 219 - d * 0.62, x, 222], []], 2)
  }
  patch(ivory, [[133, 50], [155, 29, 182, 48, 193, 78], [146, 72], []])
  patch('#ac6114', [[145, 43], [145, 73, 177, 77, 174, 47], []])
  patch('#ed2430', [[200, 77], [230, 76], [212, 98], []])
  for (const pts of [
    [
      [82, 29],
      [39, 95, 79, 137, 79, 154],
      [65, 82, 108, 58, 97, 34],
      [81, 67],
    ],
    [
      [98, 197],
      [78, 157, 122, 100, 86, 84],
      [95, 127, 61, 134, 98, 197],
    ],
    [
      [142, 28],
      [102, 74, 154, 69, 173, 89],
      [124, 64, 169, 42, 188, 67],
      [177, 39],
    ],
    [
      [39, 68],
      [51, 124],
      [38, 111],
      [56, 183],
      [31, 145],
    ],
    [
      [82, 183],
      [47, 162],
      [68, 188],
      [51, 183],
      [79, 223],
      [74, 197],
      [90, 210],
    ],
    [
      [194, 55],
      [163, 22],
      [131, 20],
      [162, 39],
      [150, 59],
      [161, 62],
      [168, 46],
    ],
    [
      [233, 80],
      [211, 98],
      [239, 91],
      [224, 103],
      [240, 111],
      [224, 111],
      [245, 126],
    ],
  ])
    shape(c, ink, null, 0, pts)
  for (let i = 0; i < 4; i++)
    shape(c, null, ivory, 2, [
      [175, 94 + 5 * i],
      [220, 88 + i * 2, 265, 92 + i * 15],
    ])
  shape(c, null, ivory, 3, [
    [150, 47],
    [153, 50],
  ])
}
function weave(c, w, h) {
  c.fillStyle = '#dfc79d'
  c.fillRect(0, 0, w, h)
  for (let j = 0; j < h + 56; j += 56) {
    for (let i = j % 112 ? 0 : -64; i < w + 65; i += 128) {
      c.setLineDash([4, 4])
      for (const s of [-1, 1])
        shape(c, null, '#855f46', 3.5, [
          [i, j],
          [i + s * 64, j + 56],
        ])
      c.setLineDash([])
      for (const s of [-1, 1]) {
        c.save()
        c.translate(i, j)
        c.scale(s, 1)
        shape(c, null, '#513933', 4, [
          [9, -5],
          [18, -9, 24, 14, 12, 13],
          [-4, 13, -5, -21, 10, -13],
        ])
        c.restore()
      }
    }
  }
  for (let k = -h; k < w; k += 4)
    shape(c, null, '#7656342e', 1, [
      [k, h],
      [k + h, 0],
    ])
}
function crown(c) {
  weave(c, 1024, 512)
  c.fillStyle = '#17161b'
  c.fillRect(1024, 0, 1024, 512)
  c.save()
  c.beginPath()
  c.rect(1024, 0, 1024, 512)
  c.clip()
  for (let i = 670; i < 2500; i += 19) {
    shape(c, null, '#6d676b', 5, [
      [i, 0],
      [i - 370, 512],
    ])
    shape(c, null, '#050309', 4, [
      [i, 0],
      [i + 370, 512],
    ])
  }
  c.restore()
  for (const x of [0, 512, 1024, 1365, 1707, 2048]) {
    shape(c, null, x < 1024 ? '#936e51' : '#100d12', 6, [
      [x, 0],
      [x, 512],
    ])
    c.setLineDash([6, 7])
    shape(c, null, x < 1024 ? '#ffedd3' : '#8b8283', 1.5, [
      [x + 7, 0],
      [x + 7, 512],
    ])
    c.setLineDash([])
  }
  for (const s of [-1, 1]) {
    c.save()
    c.translate(512 + 305 * s, 62)
    c.scale(-1.08 * s, 1.35)
    tiger(c)
    c.restore()
  }
  c.globalCompositeOperation = 'destination-out'
  c.beginPath()
  c.ellipse(1536, 513, 173, 179, 0, Math.PI, Math.PI * 2)
  c.fill()
  c.globalCompositeOperation = 'source-over'
  c.lineWidth = 14
  c.strokeStyle = '#14141a'
  c.stroke()
  c.textAlign = 'center'
  c.font = '900 120px sans-serif'
  c.fillStyle = '#a02018'
  c.fillText('XXV', 1539, 288)
  c.fillStyle = '#fe4022'
  c.fillText('XXV', 1536, 283)
  for (const [y, h, col] of [
    [456, 56, '#005b46'],
    [474, 19, '#d11928'],
  ]) {
    c.fillStyle = col
    c.fillRect(1344, y - 23, 384, h)
  }
}
function bill(c) {
  weave(c, 640, 448)
  c.fillStyle = '#a17b55'
  c.fillRect(0, 435, 640, 13)
  for (let j = 0; j < 3; j++) {
    c.setLineDash([6, 3])
    shape(c, null, '#876a45', 2, [
      [0, 406 + j * 12],
      [640, 406 + j * 12],
    ])
  }
  c.setLineDash([])
}
// The sleeve is the arm's existing skinned surface. Use its bind-space
// coordinates so quills wrap around the arm and do not slide during strokes.
let printedSleeves
export function jetSleeve(plush) {
  if (printedSleeves) return printedSleeves
  const fabric = plush.clone()
  fabric.customProgramCacheKey = () => 'jet-wing-1'
  fabric.onBeforeCompile = (shader, ...args) => {
    plush.onBeforeCompile(shader, ...args)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      if(vNap.w<.25){
        float h=-vNap.y;
        float s=atan(vNap.x,vNap.z)*1.90986+.32*sin(h*7.)+.7*h;
        float axis=abs(fract(s)-.5)*2.;
        float blade=h+.126*axis+.036*cos(3.14159*floor(s));
        vec3 ink=vec3(.015,.016,.022);
        vec3 tip=vec3(.705,.729,.791);
        vec3 vane=mix(vec3(.56,.008,.023),vec3(.817,.021,.06),axis);
        vane=mix(vane,tip,smoothstep(.24,.252,blade));
        vane*=.84+.16*smoothstep(-1.,1.,sin(285.*h-13.*axis));
        float quill=1.-smoothstep(.03,.12,axis);
        float field=(1.-smoothstep(.318,.335,blade))*(1.-smoothstep(.85,1.,axis));
        field*=smoothstep(-.065,.014,h);
        diffuseColor.rgb=mix(ink,vane,field*(1.-quill*.66));
      }`
    )
  }
  printedSleeves = fabric
  return fabric
}
function braid(c) {
  c.fillStyle = '#066a4c'
  c.fillRect(0, 0, 512, 80)
  c.fillStyle = '#ed2632'
  c.fillRect(0, 27, 512, 27)
  for (let i = 0; i < 512; i += 4) {
    shape(c, null, '#180c1638', 1.6, [
      [i, 0],
      [i + 5, 80],
    ])
  }
  for (const x of [32, 458]) {
    shape(c, null, '#48322b', 12, [
      [x, 0],
      [x, 80],
    ])
    shape(c, null, '#d1a776', 6, [
      [x - 2, 0],
      [x - 2, 80],
    ])
  }
}
const buttonThread = new T.MeshStandardMaterial({ color: 0x28232a })
export function jetCap(g) {
  const dome = textile(
    g,
    [
      [0.626, 0.837],
      [0.798, 0.868],
      [0.817, 0.909],
      [0.813, 0.98],
      [0.779, 1.09],
      [0.717, 1.186],
      [0.61, 1.275],
      [0.453, 1.331],
      [0.265, 1.371],
      [0.006, 1.395],
    ],
    0.905,
    fabric(crown, 2048, 512)
  )
  dome.position.z = -0.027
  const adjuster = new T.LatheGeometry(
    [
      new T.Vector2(0.825, 0.843),
      new T.Vector2(0.834, 0.871),
      new T.Vector2(0.833, 0.932),
      new T.Vector2(0.823, 0.941),
    ],
    28,
    Math.PI - 0.61,
    1.22
  )
  adjuster.scale(1, 0.999, 0.919).translate(0, 0, -0.03)
  g.add(new T.Mesh(adjuster, fabric(braid, 512, 80)))
  // Curved peak with stitched top and bound edge.
  const pos = [],
    uv = [],
    tri = []
  const cols = 40,
    rows = 8
  for (let j = 0; j <= rows + 2; j++) {
    const v = Math.min(1, j / rows)
    for (let i = 0; i <= cols; i++) {
      const x = (2 * i) / cols - 1
      pos.push(
        0.74 * x * (0.91 + 0.1 * Math.sin((v * Math.PI) / 1.4)),
        0.917 - 0.093 * x * x - 0.04 * v - 0.021 * Math.max(0, j - rows),
        0.256 - 0.115 * x * x + v * (0.96 - 0.27 * x * x - 0.174 * x ** 8)
      )
      uv.push(i / cols, j > rows ? 0.011 : 1 - v)
      const k = pos.length / 3 - 1
      if (j && i) tri.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  const brim = new T.Mesh(geo, fabric(bill, 640, 448))
  brim.castShadow = brim.receiveShadow = true
  g.add(brim)
  const dot = new T.Mesh(new T.SphereGeometry(0.066, 16, 8), buttonThread)
  dot.position.set(0, 1.392, -0.027)
  dot.scale.y = 0.64
  g.add(dot)
}
