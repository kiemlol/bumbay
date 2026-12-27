import * as T from 'three'
import { coast, sites } from './town.js'
import { group, batch, oval } from './art.js'

const tau = Math.PI * 2
let seed = 1145
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
function canvas(n) {
  const el = document.createElement('canvas')
  el.width = el.height = n
  return el.getContext('2d')
}
// Four repeating material swatches in one draw: ceramic setts, limestone,
// dune ripples and brushed plaster. Margins keep the filtering inside a tile.
export function surfaceAtlas() {
  const n = 512,
    ctx = canvas(n * 2)
  function tile(x, y, paint) {
    ctx.save()
    ctx.translate(x * n, y * n)
    ctx.beginPath()
    ctx.rect(0, 0, n, n)
    ctx.clip()
    paint()
    ctx.restore()
  }
  function paving(w, h) {
    ctx.fillStyle = '#ac987c'
    ctx.fillRect(0, 0, n, n)
    for (let j = 0; j < n / h; j++)
      for (let i = -1; i < n / w; i++) {
        const x = (i + (j % 2) * 0.5) * w,
          y = j * h
        const a = 225 + random() * 30
        ctx.fillStyle = 'rgb(' + a + ',' + a + ',' + (a - 2) + ')'
        ctx.beginPath()
        ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 4)
        ctx.fill()
        ctx.fillStyle = '#ffffff91'
        ctx.fillRect(x + 4, y + 1, w - 8, 2)
        ctx.fillStyle = '#ad83603b'
        ctx.fillRect(x + 5, y + h - 3, w - 10, 2)
      }
  }
  tile(0, 0, () => paving(128, 64))
  tile(1, 0, () => paving(64, 32))
  tile(0, 1, () => {
    ctx.fillStyle = '#ededed'
    ctx.fillRect(0, 0, n, n)
    for (let k = -1; k < 17; k++) {
      ctx.beginPath()
      for (let i = 0; i <= 128; i++) {
        ctx.lineTo(i * 4, k * 32 + 9 * Math.sin((i * tau) / 64 + k * 0.7854) + 3 * Math.sin((i * tau) / 32))
      }
      ctx.strokeStyle = '#d9cbb75a'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.translate(0, -3)
      ctx.lineWidth = 2
      ctx.strokeStyle = '#ffffffa1'
      ctx.stroke()
      ctx.translate(0, 3)
    }
  })
  tile(1, 1, () => {
    ctx.fillStyle = '#f8f8f8'
    ctx.fillRect(0, 0, n, n)
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = random() < 0.5 ? '#ffffff70' : '#c7aa900d'
      ctx.fillRect(random() * n, random() * n, random() * 27, 0.6 + random() * 3)
    }
  })
  const im = ctx.getImageData(0, 0, n * 2, n * 2)
  for (let j = 0; j < im.data.length; j += 4) {
    const f = (random() - 0.5) * (j < 8 * n * n ? 14 : 30)
    for (let k = 0; k < 3; k++) im.data[j + k] += f
  }
  ctx.putImageData(im, 0, 0)
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.flipY = false
  tex.anisotropy = 4
  return tex
}
// Painted zoning atlas in world metres. Alpha is the seam between a
// softer grassy garden path and paving. Reducing the map for the navigator
// preserves exact street and pier alignment.
export function streetPlan(n = 2048) {
  const c = canvas(n)
  c.scale(n / 192, n / 192)
  c.translate(96, 133)
  const lawn = '#99d477',
    tile = '#ffe0b3'
  function path(x, z, w, h, r, color) {
    c.beginPath()
    c.roundRect(x - w / 2, z - h / 2, w, h, r)
    c.fillStyle = color
    c.fill()
  }
  function circle(x, z, r, color) {
    c.beginPath()
    c.arc(x, z, r, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  c.fillStyle = lawn
  c.fillRect(-96, -133, 192, 192)
  for (let j = 0; j < 3400; j++)
    circle(
      random() * 160 - 80,
      random() * 186 - 130,
      random() * 1.4,
      random() > 0.5 ? '#528c4114' : '#ffffdd16'
    )
  path(0, -1, 126, 74, 10, '#b7d979')
  // Dense blocks with transverse alleys and waterside arcades.
  for (const [x, z, w, h] of [
    [-39, -10, 49, 21],
    [-54, -29, 20, 17],
    [0, -16, 32, 34],
    [42, -21, 48, 31],
    [-54, 21, 22, 30],
    [3, 24, 57, 14],
    [47, 10, 22, 21],
    [-28, -30, 23, 17],
  ]) {
    path(x, z, w, h, 3, '#c69479')
    path(x, z, w - 0.52, h - 0.52, 2.8, '#ffdab4')
  }
  function road(x, z, w, h) {
    path(x, z, w, h, 3, '#f3c49c')
    path(x, z, w - 0.52, h - 0.52, 2.72, '#ffefcc')
    path(x, z, w - 1.66, h - 1.66, 2.36, '#cc9571')
    path(x, z, w - 2, h - 2, 2.14, '#eeb58d')
  }
  for (const args of [
    [0, 4.8, 131, 10.3],
    [0, -38, 126, 7.3],
    [0, 31, 121, 6],
    [-34, -11, 7, 87],
    [0, -14, 9, 75],
    [16, -18, 7.5, 75],
    [41, -3, 8, 64],
    [-38, -21, 53, 5],
    [49, -9.9, 32, 6],
    [53, 22, 23, 7],
    [-16, 11, 49, 5.5],
    [-35, -97, 5.4, 28],
    [-34, -100, 27, 5.7],
  ])
    road(...args)
  for (const [x, z, r] of [
    [-35, -103, 6.4],
    [27.65, -21, 11],
    [50, 12, 9],
    [-42, -30, 5],
    [0, -12.1, 9.1],
    [0, 4.95, 11.4],
  ]) {
    for (const [d, t] of [
      [0, '#c98062'],
      [0.25, '#fff1c9'],
      [0.59, '#e58764'],
      [0.88, tile],
    ])
      circle(x, z, r - d, t)
  }
  for (const [x, z, r] of [
    [0, 5, 6.4],
    [0, -12.1, 6.8],
    [50, 12, 7.8],
    [-35, -103, 5.28],
  ]) {
    c.save()
    c.translate(x, z)
    circle(0, 0, r, '#d78e51')
    circle(0, 0, r - 0.12, '#fff2ca')
    circle(0, 0, r - 0.34, '#268d9a')
    circle(0, 0, r - 0.96, '#ffefcf')
    circle(0, 0, r - 1.08, '#ffcf89')
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24)
      circle(0, r - 0.65, 0.133, '#ffefb2')
      if (!(i % 3)) {
        c.beginPath()
        c.moveTo(0, r - 1.16)
        c.lineTo(-0.6, 1.5)
        c.lineTo(0.6, 1.5)
        c.fillStyle = '#fff4d3'
        c.fill()
      }
    }
    circle(0, 0, 2.08, '#ed956d')
    circle(0, 0, 1.93, '#ffedc5')
    circle(0, 0.36, 0.745, '#f8b566')
    for (let j = -1; j <= 1; j++) circle(0.81 * j, -0.64 + 0.315 * Math.abs(j), 0.327, '#f8b566')
    c.restore()
  }
  // Worn trail along the north beach, island paths and surf path.
  for (const [x, z] of [
    [-35, -86],
    [-35, -52],
    [16, -52],
    [32, -42],
    [-55, -39],
    [0, -39],
  ]) {
    for (let k = -3; k < 4; k++)
      path(x + 0.11 * Math.sin(k * 3), z + k * 0.87, 3.76, 0.73, 0.07, k % 2 ? '#bc7946' : '#d39859')
  }
  for (const p of sites) {
    if (
      ![
        'Cafe',
        'Bakery',
        'Gelato',
        'Boutique',
        'Bistro',
        'Hotel',
        'Villa',
        'VillaSea',
        'VillaRose',
        'Shade',
        'Palm',
        'Clock',
        'Lamp',
        'Blossom',
        'Terrace',
        'Stadium',
        'Trestle',
        'Stage',
        'Light',
        'Picnic',
        'Hedge',
        'Cypress',
        'Parasol',
      ].includes(p.model)
    )
      continue
    c.save()
    c.translate(p.x, p.z)
    const s = [
      'Cafe',
      'Bakery',
      'Gelato',
      'Boutique',
      'Bistro',
      'Villa',
      'VillaSea',
      'VillaRose',
      'Clock',
      'Light',
      'Stage',
    ].includes(p.model)
      ? 6.3
      : p.model === 'Hotel' || p.model === 'Stadium'
        ? 11
        : 2.1
    c.scale(s, s * 0.82)
    const g = c.createRadialGradient(0, 0, 0.14, 0, 0, 1)
    g.addColorStop(0, '#53242e72')
    g.addColorStop(0.68, '#65334232')
    g.addColorStop(1, '#89505b00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  return c.canvas
}
const sampleAtlas = `
vec3 cloth(vec2 p,vec2 tile){
 vec2 dx=dFdx(p),dy=dFdy(p);
 return textureGrad(fabric,tile*.5+.0015+fract(p)*.497,dx*.497,dy*.497).rgb;
}
`
export function terrain(scene, atlas) {
  const plan = new T.CanvasTexture(streetPlan())
  plan.flipY = false
  plan.colorSpace = T.SRGBColorSpace
  plan.anisotropy = 4
  const ground = new T.PlaneGeometry(164, 184, 114, 130).rotateX(-Math.PI / 2).translate(0, 0, -39)
  const pos = ground.attributes.position,
    depth = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      d = coast(x, z)
    depth.push(d)
    pos.setY(i, -0.008 - Math.max(0, d + 0.97) * 0.29)
  }
  ground.setAttribute('shore', new T.Float32BufferAttribute(depth, 1))
  ground.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.plan = { value: plan }
    s.uniforms.fabric = { value: atlas }
    s.vertexShader =
      'attribute float shore; varying vec3 survey;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n survey=vec3(position.xz,shore);'
      )
    s.fragmentShader =
      'varying vec3 survey; uniform sampler2D plan,fabric;\n' +
      sampleAtlas +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p=survey.xy;
      vec3 dye=texture2D(plan,(p+vec2(96.,133.))/192.).rgb;
      float grass=smoothstep(.04,.18,dye.g-dye.r);
      vec3 cobble=mix(cloth(p/6.,vec2(0)),cloth(p/6.,vec2(1,0)),smoothstep(.18,.51,dye.r-dye.g));
      vec3 lawn=cloth(p/2.1,vec2(1))*(.91+.07*sin(p.x*2.6+cos(p.y*3.))+.07*cos(p.y*3.9+p.x));
      vec3 base=dye*mix(cobble,lawn,grass);
      float d=survey.z;
      float beach=smoothstep(-9.1,-5.2,d+sin(p.x*1.7)*.27+sin(p.y*.8)*.57);
      float wet=smoothstep(-2.3,1.25,d+sin(p.x*2.5+p.y*.72)*.15);
      vec3 sand=mix(vec3(1.,.784,.463),vec3(.69,.415,.235),wet)*cloth(p/5.5,vec2(0,1));
      diffuseColor.rgb=mix(base,sand,beach);
    `
      )
  }
  const land = new T.Mesh(ground, mat)
  land.receiveShadow = true
  scene.add(land)
  return plan.image
}

function noiseMap() {
  // Seamless noise packed at three scales for both atmosphere and surf.
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let j = 0; j < 4; j++) {
    const m = [8, 16, 32, 64][j],
      p = Float32Array.from({ length: m * m }, () => random() * 255)
    const v = (x, y) => p[(x % m) + m * (y % m)]
    const smooth = (f) => f * f * (3 - 2 * f)
    for (let i = 0; i < n * n; i++) {
      const a = ((i % n) * m) / n,
        b = (Math.floor(i / n) * m) / n,
        x = Math.floor(a),
        y = Math.floor(b)
      const l = smooth(a - x),
        h = smooth(b - y)
      pixels[i * 4 + j] =
        (v(x, y) * (1 - l) + v(x + 1, y) * l) * (1 - h) + (v(x, y + 1) * (1 - l) + v(x + 1, y + 1) * l) * h
    }
  }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const lightGL = `
uniform sampler2D swell;
uniform float t;
vec3 sun=normalize(vec3(-.55,.46,-.91));
float density(vec2 p){
  vec4 v=texture2D(swell,p);
  return dot(v,vec4(.51,.24,.16,.09));
}
vec3 sky(vec3 d){
 float height=smoothstep(-.04,.59,d.y);
 float g=max(0.,dot(d,sun));
 vec3 s=mix(vec3(.96,.897,.735),vec3(.18,.663,.98),smoothstep(-.051,.18,d.y));
 s=mix(s,vec3(.038,.351,.835),height);
 return s+vec3(.81,.546,.272)*pow(g,13.)+vec3(1.,.94,.74)*smoothstep(.9975,.9993,g);
}
`
function atmosphere(scene, uniforms, library) {
  const dome = new T.Mesh(
    new T.SphereGeometry(338, 44, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;void main(){
      ray=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      gl_Position.z=gl_Position.w*.999998;}`,
      fragmentShader:
        lightGL +
        `
    varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);vec3 color=sky(d);
      if(d.y>.014){
        vec2 p=d.xz/(.078+d.y)*.087;
        float high=smoothstep(.39,.79,density(p*vec2(.6,1.7)+t*.00048));
        color=mix(color,vec3(1.,.973,.936),.39*high);
        vec2 q=p+vec2(.702+t*.0013,.234);
        float f=density(q)+.087*density(q*3.56);
        float shadow=density(q+vec2(.016,.032));
        float depth=smoothstep(.524,.678,f);
        vec3 cloud=mix(vec3(1.,.99,.954),vec3(.59,.784,.896),smoothstep(.46,.77,shadow));
        cloud+=.35*smoothstep(.04,.19,f-shadow);
        color=mix(color,cloud,depth*smoothstep(.022,.103,d.y));
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
    })
  )
  dome.frustumCulled = false
  dome.renderOrder = 100
  dome.layers.enable(2)
  scene.add(dome)
  // Sculpt stepped rock shelves and wooded ridges around a navigable bay.
  // The outer islands share their height function with the settlements
  // growing out of the rock. A different haze ramp from the playable set
  // keeps their silhouettes readable past the end of the street fog.
  const ridges = group(scene)
  const farPaint = new T.MeshLambertMaterial({ vertexColors: true, fog: false })
  farPaint.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float mist=smoothstep(28.,270.,length(vViewPosition))*.56+.086;
      outgoingLight=mix(outgoingLight,vec3(.56,.799,.958),mist);
      #include <opaque_fragment>
    `
    )
  }
  const village = new T.InstancedMesh(library.Villa_LOD, farPaint, 64)
  const cypress = new T.InstancedMesh(library.Cypress_LOD, farPaint, 125)
  scene.add(village, cypress)
  const horizonItems = []
  const frustum = new T.Frustum(),
    vp = new T.Matrix4()
  village.frustumCulled = cypress.frustumCulled = false
  const o = new T.Object3D()
  for (let k = 0; k < 23; k++) {
    const a = (tau * k) / 23,
      r = 184 + random() * 84,
      x = r * Math.cos(a),
      z = -32 + r * Math.sin(a)
    const w = 19 + random() * 39,
      h = 14 + random() * 20
    const geo = new T.SphereGeometry(1, 40, 18),
      attr = geo.attributes.position
    const colors = []
    const peak = (u, q) =>
      h *
      (0.64 + 0.14 * Math.sin(6 * u + a * 17) + 0.13 * Math.sin(q * 8 + a) + 0.073 * Math.cos(u * 16 + q * 4))
    for (let i = 0; i < attr.count; i++) {
      const u = attr.getX(i),
        v = attr.getY(i),
        q = attr.getZ(i)
      const y = v * peak(u, q)
      const scale = 1 + 0.07 * Math.cos(u * 11 + q * 8)
      attr.setXYZ(i, x + u * w * scale, y - 1, z + q * w * 0.68 * scale)
      const tone = new T.Color(y < 2.6 ? 0xfcd597 : y < 4.6 ? 0xa7927c : y < 6 ? 0x619889 : 0x508473).lerp(
        new T.Color(0x85c984),
        random() * 0.37
      )
      colors.push(tone.r, tone.g, tone.b)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    ridges.add(new T.Mesh(geo))
    if (k % 3 === 1) continue
    for (let j = 0; j < 10; j++) {
      const u = j < 4 ? (j - 1.5) * 0.22 : random() * 1.49 - 0.745,
        q = j < 4 ? 0.42 : random() * 0.79 - 0.48
      const scale = 1 + 0.07 * Math.cos(u * 11 + q * 8)
      o.position.set(
        x + u * w * scale,
        Math.sqrt(Math.max(0, 1 - u * u - q * q)) * peak(u, q) - 2.1,
        z + q * w * 0.68 * scale
      )
      o.scale.setScalar(j < 4 ? 0.39 + random() * 0.18 : 0.68 + random() * 0.43)
      o.rotation.y = random() * 0.4 - 0.2
      o.updateMatrix()
      const set = j < 4 ? village : cypress
      horizonItems.push({ set, matrix: o.matrix.clone(), sphere: new T.Sphere(o.position.clone(), 7) })
    }
  }
  batch(ridges)
  ridges.children[0].material = farPaint
  ridges.children[0].castShadow = ridges.children[0].receiveShadow = false
  ridges.children[0].layers.enable(2)
  const birds = []
  for (let i = 0; i < 17; i++) {
    const b = group(scene)
    oval(b, 0xfff8e8, 0, 0, 0, 0.407, 0.172, 0.173, 9)
    oval(b, 0xffbc41, 0.429, 0, 0, 0.136, 0.051, 0.054, 7)
    const wings = [-1, 1].map((s) => {
      const wing = group(b)
      oval(wing, 0xffffed, 0, 0, 0.53 * s, 0.26, 0.055, 0.65, 8)
      oval(wing, 0x374962, -0.09, -0.05, 1.08 * s, 0.131, 0.042, 0.315, 7).rotation.x = 0.24 * s
      return batch(wing)
    })
    batchBody(b)
    birds.push({ b, wings })
  }
  function batchBody(b) {
    const body = group(b)
    body.add(b.children[0], b.children[1])
    batch(body)
    b.traverse((m) => (m.castShadow = false))
  }
  return (t, camera) => {
    ridges.visible = village.visible = cypress.visible = camera.position.y < 75
    if (ridges.visible) {
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      village.count = cypress.count = 0
      for (const { set, matrix, sphere } of horizonItems) {
        if (frustum.intersectsSphere(sphere)) set.setMatrixAt(set.count++, matrix)
      }
      village.instanceMatrix.needsUpdate = cypress.instanceMatrix.needsUpdate = true
    }
    birds.forEach(({ b, wings }, i) => {
      const k = t * 0.156 + i * 0.273,
        rx = i < 9 ? -27 : 37
      b.position.set(
        rx + Math.sin(k) * 23,
        9 + (i % 5) + Math.cos(k * 4),
        -53 + Math.cos(k) * 18 + (i % 4) * 2
      )
      b.rotation.y = k
      const d = b.position.distanceTo(camera.position)
      b.visible = d < 85
      wings[0].rotation.x = 0.24 + Math.sin(t * 4 + i) * 0.52
      wings[1].rotation.x = -wings[0].rotation.x
    })
  }
}
export function bay(scene, renderer, library) {
  const uniforms = {
    t: { value: 0 },
    swell: { value: noiseMap() },
    mirror: { value: new T.Matrix4() },
    reflection: { value: null },
    reflected: { value: 0 },
  }
  const birds = atmosphere(scene, uniforms, library)
  // Keep a fine mesh on the tidal flats. Stretch the outermost rings
  // beyond the headlands instead of tessellating open ocean uniformly.
  const g = new T.PlaneGeometry(144, 158, 144, 158).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  const distance = []
  const expand = (v) => v * 1.61 + Math.sign(v) * Math.max(0, Math.abs(v) - 58) ** 2 * 0.96
  for (let i = 0; i < p.count; i++) {
    const x = expand(p.getX(i)),
      z = expand(p.getZ(i)) - 36
    p.setXYZ(i, x, 0, z)
    distance.push(coast(x, z))
  }
  g.setAttribute('shore', new T.Float32BufferAttribute(distance, 1))
  const water = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute float shore;uniform float t;uniform mat4 mirror;
      varying vec4 projected,sea;
      void main(){
        vec3 v=position;
        float wave=sin(t*1.56+v.x*.65+v.z*.78)*.062+sin(v.z*1.31-v.x*.47-t*1.115)*.067;
        v.y=-.43+wave+.092*sin(shore*1.51+t*1.61)*exp(-abs(shore)*.114);
        sea=vec4(v,shore);projected=mirror*vec4(v,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
      fragmentShader:
        lightGL +
        `
      uniform sampler2D reflection;
      uniform float reflected;
      varying vec4 sea,projected;
      void main(){
        vec2 p=sea.xz;
        vec4 a=texture2D(swell,p*vec2(.025,.057)+t*vec2(.009,-.007));
        vec4 b=texture2D(swell,p*vec2(.039,.072)-t*vec2(.003,.012)+a.r*.035);
        vec2 bump=(a.gb+b.ra-1.)*.185;
        vec3 n=normalize(vec3(bump.x,1.,bump.y));
        vec3 view=normalize(cameraPosition-sea.xyz);
        float fresnel=.105+.84*pow(1.-max(0.,dot(n,view)),3.);
        float d=sea.w-.41+.91*(a.r-.5);
        float deep=smoothstep(0.,19.,d+.86*b.g);
        vec3 base=mix(vec3(.064,.841,.705),vec3(.006,.267,.653),deep);
        float shafts=pow(1.-abs(b.r-a.g),14.);
        base+=vec3(.28,.22,.146)*shafts*(1.-deep)+.063*(a.r+b.g-1.);
        vec2 uv=projected.xy/max(.001,projected.w)*.5+.5+bump*.156;
        vec3 env=sky(reflect(-view,n));
        float ok=reflected*step(.0,projected.w)*smoothstep(.0,.079,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        env=mix(env,texture2D(reflection,uv).rgb,.83*ok);
        vec3 color=mix(base,env,fresnel);
        float glitter=pow(max(0.,dot(normalize(view+sun),n)),185.);
        color+=vec3(1.,.83,.56)*glitter*1.66;
        float crest=sin(d*3.4+t*1.75+2.*a.b)*.5+.5;
        float foam=(1.-smoothstep(.04,.46,abs(d-.16-.38*sin(t*1.82+a.g*4.))))+
                    (1.-smoothstep(.48,3.8,d))*smoothstep(.68,.89,crest)*smoothstep(.32,.8,b.g+a.a*.45);
        color=mix(color,vec3(.91,1.,.936),clamp(foam+smoothstep(1.62,1.83,b.b+a.b),0.,.93));
        color=mix(color,vec3(.61,.85,.92),smoothstep(80.,236.,length(cameraPosition.xz-sea.xz)*mix(1.,.36,smoothstep(32.,110.,cameraPosition.y))));
        gl_FragColor=vec4(color,mix(.42,.985,smoothstep(-.5,4.,d))+.31*foam);
        #include <colorspace_fragment>
      }`,
    })
  )
  water.renderOrder = -2
  scene.add(water)
  // A small reflection pass limited to sky, boats, terrain silhouettes and
  // architecture. Hold the matching projection between updates.
  const target = new T.WebGLRenderTarget(320, 192)
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(2)
  const dir = new T.Vector3(),
    prev = new T.Vector3(1000, 0, 0)
  let last = -2
  uniforms.reflection.value = target.texture
  return (t, camera) => {
    uniforms.t.value = t
    birds(t, camera)
    const p = camera.position
    const skip = p.y > 75 || (coast(p.x, p.z) < -28 && p.y < 15)
    uniforms.reflected.value = skip ? 0 : 1
    if (skip || (t - last >= 0 && t - last < 0.098 && prev.distanceTo(p) < 1.8)) return
    last = t
    prev.copy(p)
    camera.getWorldDirection(dir)
    dir.y *= -1
    mirror.position.set(p.x, -p.y - 0.86, p.z)
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    uniforms.mirror.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const old = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(old)
    renderer.shadowMap.autoUpdate = shadows
  }
}

// Local ripples and moving caustics for the two enclosed pools. The shallow
// rim picks up sunlight, and the plants and plinth still cast real shadows.
export function pool(parent, xRadius, zRadius, y) {
  const clock = { value: 0 }
  const material = new T.MeshLambertMaterial()
  material.onBeforeCompile = (s) => {
    s.uniforms.poolTime = clock
    s.vertexShader =
      'varying vec2 localPool;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalPool=position.xy;')
    s.fragmentShader =
      'varying vec2 localPool; uniform float poolTime;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec2 q=localPool;
      float d=length(q);
      vec2 warp=q*14.+vec2(.66*sin(q.x*14.+poolTime*.66),.51*cos(q.y*10.+poolTime));
      float ripple=sin(warp.x+poolTime*.87)+cos(warp.y-poolTime*.55);
      float light=pow(max(0.,1.-.53*abs(ripple)),5.);
      float ring=sin(d*37.-poolTime*2.4+ripple);
      float edge=smoothstep(.41,1.,d+.026*ring);
      float fresnel=pow(clamp(1.-dot(normalize(vViewPosition),normalize(vNormal)),0.,1.),3.);
      diffuseColor.rgb=mix(vec3(.013,.335,.441),vec3(.108,.754,.617),edge);
      diffuseColor.rgb+=vec3(.15,.28,.25)*light*(.38+.52*edge)+.025*ring;
      diffuseColor.rgb+=.23*smoothstep(.79,1.,ring)*smoothstep(.69,1.,d)+.44*fresnel;
    `
      )
  }
  const surface = new T.Mesh(new T.CircleGeometry(1, 64), material)
  surface.rotation.x = -Math.PI / 2
  surface.scale.set(xRadius, zRadius, 1)
  surface.position.y = y
  surface.receiveShadow = true
  parent.add(surface)
  return (t) => {
    clock.value = t
  }
}
