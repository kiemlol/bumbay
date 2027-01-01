import * as T from 'three'
import { group, box, oval, cyl, tube, ring, mat } from '../art.js'
import { bar, bead } from '../craft.js'
import { shore, tents, reef, docks, depth } from './lake.js'
import { terrain, landmarks, groveSizes } from './islets.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const { sin, cos, PI } = Math

// These groups are built once, never animated individually. Keep shared
// vertices indexed instead of expanding every plank and petal into triangles.
function bake(group) {
  group.updateMatrixWorld(true)
  const parts = []
  group.traverse((m) => {
    if (!m.isMesh) return
    const g = m.geometry
    g.deleteAttribute('uv')
    if (!g.index)
      g.setIndex(
        new T.BufferAttribute(
          Uint16Array.from({ length: g.attributes.position.count }, (_, i) => i),
          1
        )
      )
    parts.push(g.applyMatrix4(m.matrixWorld))
  })
  const merged = mergeGeometries(parts)
  group.clear()
  return merged
}
const tau = PI * 2
const sand = 0xffd58d,
  cream = 0xffedbb,
  ink = 0x253147,
  rope = 0xeeb969,
  wood = 0x884327
function fabric(g, n, m, fn, tone) {
  const geo = new T.PlaneGeometry(1, 1, n, m),
    p = geo.attributes.position,
    colors = []
  const color = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const u = (i % (n + 1)) / n,
      v = Math.floor(i / (n + 1)) / m
    p.setXYZ(i, ...fn(u, v))
    colors.push(...color.set(typeof tone === 'function' ? tone(u, v) : tone).toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  g.add(new T.Mesh(geo, mat))
}
// Split stone courses with a shared dip, a worn leading edge and a damp
// lower band. The cascade cliff is baked into the background in one draw.
// Keep variation local so the seeded positions of plants and fish stay put.
function ledge(parent, x, y, z, rx, ry, rz, tint, moss = false) {
  const seed = x * 2.56 + z * 1.86 + y
  const n = rx < 0.5 ? 7 : 10
  const pos = [],
    colors = [],
    faces = []
  const base = new T.Color(tint)
  const rows =
    rx < 0.5
      ? [
          [-1, 0.68, 0.66],
          [-0.14, 1, 0.78],
          [0.7, 0.82, 1],
          [1, 0.49, 1.17],
        ]
      : [
          [-1, 0.86, 0.59],
          [-0.66, 1.03, 0.72],
          [0.27, 1, 0.88],
          [0.61, 0.93, 0.92],
          [0.87, 0.85, 1.12],
          [1, 0.69, 1.16],
        ]
  for (const [j, [level, r, light]] of rows.entries()) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.136 * cos(i * 6.73 + seed)) * tau) / n + seed
      const radius = r * (1 + 0.147 * sin(3 * a + seed) + 0.052 * cos(i * 7.41 + level))
      const rise = 0.109 * cos(a + seed) + 0.136 * sin(a * 2.0) + 0.061 * sin(i * 3.5 + j)
      pos.push(rx * (radius * cos(a) + 0.135 * level), ry * (level + rise), rz * radius * sin(a))
      const cap = moss && j >= rows.length - 2
      const tone = cap ? new T.Color(j === rows.length - 1 ? 0x91bf51 : 0x527f4b) : base.clone()
      colors.push(...tone.multiplyScalar(light * (0.94 + 0.078 * cos(i * seed))).toArray())
      if (j) {
        const a = (j - 1) * n + i,
          b = (j - 1) * n + ((i + 1) % n)
        faces.push(a, a + n, b + n, a, b + n, b)
      }
    }
  }
  const top = (rows.length - 1) * n
  for (let i = 1; i < n - 1; i++) faces.push(0, i, i + 1, top, top + i + 1, top + i)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  // Split the larger faces so the light catches the chipped edges.
  if (rx > 0.7) {
    const flat = geo.toNonIndexed()
    flat.computeVertexNormals()
    const normals = flat.attributes.normal
    const smooth = geo.attributes.normal
    const shade = flat.attributes.color
    const v = new T.Vector3(),
      w = new T.Vector3()
    for (let i = 0; i < normals.count; i++) {
      v.fromBufferAttribute(normals, i).lerp(w.fromBufferAttribute(smooth, faces[i]), 0.32).normalize()
      normals.setXYZ(i, v.x, v.y, v.z)
      const value = 0.98 + 0.1 * cos(seed + Math.floor(i / 6) * 4.27)
      shade.setXYZ(i, shade.getX(i) * value, shade.getY(i) * value, shade.getZ(i) * value)
    }
    flat.setIndex(Array.from({ length: normals.count }, (_, i) => i))
    geo.copy(flat)
  }
  const piece = new T.Mesh(geo, mat)
  piece.position.set(x, y, z)
  parent.add(piece)
}

// Radial sprays of arched leaves rooted in the moss above the falls.
function fern(parent, x, y, z, size) {
  const geo = new T.BufferGeometry()
  const pos = [],
    faces = [],
    colors = []
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + x + z
    const reach = size * (0.8 + 0.23 * cos(i * 2.86))
    const h = size * (0.96 + 0.5 * sin(a))
    const w = 0.16 * size
    const n = pos.length / 3
    const point = (d, v, t, c) => {
      pos.push(x + reach * d * cos(a) - w * t * sin(a), y + v * h, z + reach * d * sin(a) + w * t * cos(a))
      colors.push(...new T.Color(c).toArray())
    }
    point(0, 0, 0, 0x25563f)
    point(0.43, 0.76, -1, 0x62a748)
    point(0.44, 0.88, 0, 0x85cb5e)
    point(0.43, 0.76, 1, 0x447f3d)
    point(1, 0.46 + 0.12 * sin(i), 0, 0xafcc58)
    for (const v of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) faces.push(n + v)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  parent.add(new T.Mesh(geo, mat))
}

function pitch(g, c) {
  const dark = new T.Color(c).multiplyScalar(0.51)
  for (let s of [-1, 1]) {
    const at = (u, v) => [
      s * (0.014 + u * 2.32),
      3.21 * (1 - u) + 0.14 - 0.171 * sin(u * PI) - 0.174 * sin(v * PI),
      4.32 * (v - 0.5),
    ]
    fabric(g, 18, 10, at, (u, v) => (v < 0.13 || v > 0.87 || u > 0.84 ? dark : u < 0.16 ? cream : c))
    for (let r of [0, 0.52, 1]) {
      tube(
        g,
        cream,
        Array.from({ length: 10 }, (_, i) => at(i / 9, r)),
        0.035,
        10,
        5
      )
    }
    for (let j of [-1, 1]) {
      bar(g, wood, [s * 2.44, 0, 2.26 * j], [-s * 0.2, 3.66, 2.26 * j], 0.061, 0.055)
      bar(g, rope, [s * 1.623, 1.07, 1.991 * j], [s * 2.911, 0.039, 2.326 * j], 0.016)
      bar(g, ink, [s * 2.911, 0.014, 2.326 * j], [s * 2.984, 0.224, 2.32 * j], 0.044)
      fabric(g, 9, 7, (u, v) => [2.275 * u * s * v, 3.26 * (1 - v), -2.128 * j], j > 0 ? dark : 0x452b31)
    }
    fabric(
      g,
      9,
      11,
      (u, v) => [
        s * v * (2.31 - u * (0.49 + 0.496 * v) - 0.14 * sin(4 * v)),
        3.26 * (1 - v),
        2.16 + 0.076 * sin(u * 4 * PI),
      ],
      (u) => (u > 0.84 ? cream : c)
    )
    box(g, cream, s * 0.71, 0.242, 1.692, 1.051, 0.371, 0.696, 0.17)
    box(g, c, s * 0.71, 0.405, 1.55, 0.88, 0.153, 0.57, 0.064)
  }
  bar(g, wood, [0, 3.347, -2.59], [0, 3.347, 2.59], 0.063)
  bar(g, rope, [0, 3.31, 2.405], [0, 2.864, 2.405], 0.016)
  box(g, dark, 0, 0.043, 2.17, 2.973, 0.072, 1.5)
  for (let i = 0; i < 7; i++) box(g, cream, 0, 0.085, 2.512 + 0.056 * i, 2.972, 0.01, 0.024, 0)
  lantern(g, 0, 2.56, 2.406)
}
function lantern(g, x, y, z) {
  const a = group(g, x, y, z)
  cyl(a, 0xffe16f, 0, 0, 0, 0.145, 0.386, 0.159, 10)
  for (let i = 0; i < 4; i++)
    bar(
      a,
      ink,
      [0.166 * cos(i * 1.57), -0.226, 0.166 * sin(i * 1.57)],
      [0.166 * cos(i * 1.57), 0.223, 0.166 * sin(i * 1.57)],
      0.015
    )
  for (let s of [-1, 1]) cyl(a, ink, 0, s * 0.214, 0, 0.142, 0.088, 0.201, 12)
  cyl(a, wood, 0, 0.264, 0, 0.061, 0.083, 0.202)
  ring(a, rope, 0, 0.358, 0, 0.098, 0.021)
}
function repeated(scene, obj, poses, shadow = true) {
  const m = new T.InstancedMesh(obj.geometry, obj.material, poses.length),
    o = new T.Object3D()
  if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere()
  const instances = poses.map(([x, y, z, s, a = 0]) => {
    o.position.set(x, y, z)
    o.rotation.y = a
    o.scale.setScalar(s)
    o.updateMatrix()
    return { matrix: o.matrix.clone(), sphere: obj.geometry.boundingSphere.clone().applyMatrix4(o.matrix) }
  })
  scene.add(m)
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.castShadow = m.receiveShadow = shadow
  return (frustum, eye) => {
    m.count = 0
    for (const { matrix, sphere } of instances) {
      if (!frustum.intersectsSphere(sphere) && !(shadow && sphere.center.distanceToSquared(eye) < 100))
        continue
      m.setMatrixAt(m.count++, matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }
}
function lake(scene, surface) {
  const uniforms = {
    time: { value: 0 },
    glow: { value: 1 },
    surge: { value: 0 },
    mist: { value: new T.Color() },
    bearing: { value: 0 },
    swimmer: { value: new T.Vector4() },
    floatAt: { value: new T.Vector2() },
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 W; varying float depth;
      attribute float toBank; uniform float time;
      void main(){depth=toBank; W=(modelMatrix*vec4(position,1.)).xyz;
        W.y+=.023*sin(W.x*1.21+time*2.4)+.018*cos(W.z*1.42+time*1.7);
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
    fragmentShader: `
      varying vec3 W; varying float depth;
      uniform vec3 mist;
      uniform vec2 floatAt; uniform vec4 swimmer; uniform float bearing;
      uniform float glow,time,surge;
      float hash(vec2 p){return fract(sin(dot(p,vec2(47.2,67.49)))*4153.216);}
      float noise(vec2 p){vec2 f=fract(p); f=f*f*(3.-2.*f);vec2 i=floor(p);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){
        vec2 p=W.xz; float t=time;
        float D=length(cameraPosition-W);
        float rip=length(p-floatAt);
        float wake=sin(14.*rip-t*6.)*exp(-rip*1.36);
        float sw=noise(p*vec2(.93,3.)+vec2(t*.43,t*.46))+.1*wake;
        float fine=noise(p*vec2(1.4,5.1)+vec2(-t*.2,t*.62));
        vec3 view=normalize(cameraPosition-W);
        float fresnel=pow(1.-max(.01,view.y),3.);
        vec2 q=p-swimmer.xy;
        float radius=length(q);
        float stroke=dot(q,vec2(sin(swimmer.w),cos(swimmer.w)));
        float foam=sin(13.*radius+stroke*3.-t*7.+fine)*exp(-radius*.94)*swimmer.z;
        vec3 c=mix(vec3(.083,.805,.64),vec3(.013,.28,.49),smoothstep(0.,7.1,depth));
        float band=abs(depth-.32+.15*sin(2.*p.x+t)+.26*sw);
        c=mix(c,mist,min(.74,fresnel+.033+sw*.067));
        c=mix(vec3(.78,.76,.48),c,smoothstep(-.26,.87,depth));
        c+=vec3(.09,.15,.12)*(1.-smoothstep(.01,.075,abs(sw-fine)))*(1.-smoothstep(.33,2.24,depth));
        c+=vec3(.74,.91,.97)*max(0.,foam)*1.36;
        c+=vec3(1.,.9,.67)*pow(max(0.,dot(reflect(-view,normalize(vec3((sw-.5)*.42,1.,(fine-.5)*.45))),normalize(vec3(.4,.71,-.5)))),91.)*.65;
        float gleam=smoothstep(.79,.94,sw*.55+fine*.45);
        c+=vec3(.08,.18,.154)*(sw+fine-.91)+vec3(.52,.58,.49)*gleam;
        c+=.34*(1.-smoothstep(.02,.11,band))+.52*wake;
        if(rip<2.8 && surge>0.){
          float a=-bearing+.17*sin(6.*t);
          vec2 fish=mat2(cos(a),sin(a),-sin(a),cos(a))*(p-floatAt);
          fish.x-=.36; fish.y-=.12*sin(7.*fish.x-9.*t);
          float body=1.-smoothstep(.72,1.22,length(fish*vec2(1.43,4.)));
          float tail=1.-smoothstep(.11,.32,length((fish+vec2(.7,0.))*vec2(1.4,1.)));
          c*=1.-.63*max(body,tail)*surge;
          c+=.28*surge*max(0.,sin(17.*rip-9.*t))*exp(-rip*.93);
        }
        // Broken reflections of the three landmarks in the wave field.
        vec2 ray=normalize(view.xz+vec2(.0001));
        for(int j=0;j<3;j++){
          vec2 delta=p-(j==0?vec2(-12.8,-21.1):j==1?vec2(13.8,-17.9):vec2(3.6,-30.4));
          float h=dot(delta,ray)*view.y/max(.01,length(view.xz));
          float across=dot(delta,vec2(-ray.y,ray.x))+(sw+fine-1.)*.86;
          float r=length(vec2(across,h-3.73)*vec2(j==2?.75:.39,.51));
          vec3 reflected=j==0?vec3(.6,.255,.04):j==1?vec3(.91,.4,.48):vec3(.14,.27,.23);
          c=mix(c,reflected,(.34+.3*fresnel)*(1.-smoothstep(.76,1.15,r)));
          if(j==2)c+=vec3(.72,.41,.053)*max(0.,1.-length(vec2(across*1.4,h-2.7)))*fine;
        }
        c*=glow;
        c=mix(c,mist,smoothstep(25.,67.,D)*.72);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const m = new T.Mesh(surface, shader)
  m.rotation.x = -PI / 2
  m.position.set(0, -0.48, -20)
  scene.add(m)
  return uniforms
}
// Pure CPU work for the loading worker. Only the returned typed arrays
// and placement data survive. No renderer, DOM or live actors in this pass.
export function bakeTrail(reefGeometry, report = () => {}) {
  let seed = 183
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const lights = []
  const trees = [],
    bg = group(),
    land = group(),
    timber = group()
  for (let i = 0; i < 96; i++) {
    const x = (rand() - 0.5) * 92
    trees.push([x, -0.3, 19 + rand() * 16, 0.89 + rand() * 1.41, i])
    trees.push([x, -0.42, -48 - rand() * 8, 0.53 + rand() * 1.31, i])
    if (i < 74)
      trees.push([(i % 2 ? 1 : -1) * (38 + rand() * 8), -0.34, -48 + rand() * 72, 0.77 + rand() * 0.97, i])
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++)
      trees.push([s * (11.8 + i * 6), -0.31, 17 + rand() * 3, 0.85 + rand() * 0.22, i])
  for (let i = 0; i < 30; i++) {
    const a = (tau * i) / 30,
      x = 64 * cos(a),
      z = -14 + 64 * sin(a),
      h = 13 + rand() * 13
    const r = 7 + 10 * rand()
    fabric(
      bg,
      28,
      10,
      (u, v) => {
        const k = tau * u,
          w = r * (1 - v * 0.991) ** 0.76 * (0.83 + 0.09 * sin(k * 6) + 0.123 * cos(k * 4))
        return [x + w * cos(k), h * v - 2 + 1.23 * sin(7 * k) * (1 - v), z + w * sin(k)]
      },
      (u, v) => (v > 0.71 + 0.124 * sin(tau * 5 * u) ? 0xf2fdff : v > 0.45 ? 0x66839b : 0x426786)
    )
  }
  for (let i = -12; i <= 12; i++) {
    oval(bg, 0x578467, 3.56 * i, -1, -53 - rand() * 4, 7, 2 + rand() * 1.58, 6, 10)
    if (i % 2 === 0)
      for (let k = -2; k <= 2; k++)
        oval(bg, 0xfff5da, 4 * i + k * 1.849, 10 + sin(i) * 4, -55, 3.8, 1.65 - 0.38 * Math.abs(k), 1.6, 10)
  }
  // A stepped basalt ledge. The height profile continues into the water,
  // so the cascade and its moss beds read as part of the island.
  for (let i = 0; i < 34; i++) {
    const x = -5 + (i - 17) * 1.62
    const h = 0.51 + rand() * 1.55
    ledge(bg, x, -0.55, -48 - rand() * 1.67, 2.415, h + 0.32, 2.66, i % 2 ? 0x6b9895 : 0x567486, true)
  }
  for (let i = -4; i <= 4; i++) {
    const h = 4.46 - Math.abs(i) * 0.59 + rand()
    const x = i * 2.1 - 5
    for (let k = 0; k < 4; k++) {
      const r = 1.67 - k * 0.118,
        y = h * (0.12 + k * 0.258) - 0.39,
        z = -41.864 - k * 0.34
      const lean = sin(i * 3.1 + k * 2.46)
      ledge(
        bg,
        x + lean * 0.37,
        y + 0.21 * sin(i + k),
        z + 0.34 * cos(k + i * 3.72),
        r * 1.16,
        h * (0.216 + 0.053 * lean),
        r * 1.023,
        [0x3c5773, 0x566985, 0x637987, 0x84918a][k],
        k === 3
      )
      if (k === 3) {
        for (let j = 0; j < 4; j++)
          fern(bg, x + rand() - 0.5, y + h * 0.158, z + rand() * 0.97, 0.45 + 0.19 * cos(i + j))
      }
    }
    if (Math.abs(i) > 1) {
      for (let k = 0; k < 5; k++) {
        const x0 = x + rand() * 1.7,
          z0 = -40.08 + rand() * 0.36
        const h0 = 0.73 + 0.55 * sin(i * 4.21 + k * 1.37)
        ledge(bg, x0, -0.13, z0, 0.83, h0, 0.938, k % 2 ? 0x626676 : 0x718886, true)
        fern(bg, x0, h0 * 0.83 - 0.122, z0 + 0.219, 0.413 + 0.113 * cos(i + k))
      }
    }
  }
  const spray = Array.from({ length: 106 }, () => [
    -5 + rand() * 5.91 - 2.95,
    -38.63 + rand() * 1.83,
    0.092 + rand() * 0.24,
  ])
  for (let j = 0; j < 3; j++) {
    const foam = ring(bg, 0xa7f6ed, -5, -0.411, -38.21, 2.698 + j * 0.406, 0.037)
    foam.rotation.x = PI / 2
    foam.scale.y = 0.56
  }
  const shapes = { sky: bake(bg), terrain: terrain(rand) }
  const sizes = groveSizes(rand)
  report(60)
  for (let i = 0; i < 5300; i++) {
    const x = rand() * 66 - 33,
      z = rand() * 45 - 42,
      d = depth(x, z)
    if (Math.abs(d) > 0.32 || Math.abs(x) < 2.1) continue
    const size = rand() * 0.21 + 0.056
    ledge(land, x, -0.46 - d, z, size, size * 0.57, size * 0.86, i % 2 ? 0xd4a481 : 0x9c8678)
  }
  const pebbles = [],
    rocks = []
  // Glacial outcrops on the far shore, with small fans of shingle, ferns and
  // rushes in the sheltered coves. Leave the promenades and pier tips open.
  for (let i = 0; i < 7000; i++) {
    const x = rand() * 68 - 34,
      z = rand() * 46 - 43,
      d = depth(x, z)
    if (d > -0.2 || d < -2.46 || Math.abs(x) < 2.84 || z > 0) continue
    if (i % 4 === 1) pebbles.push([x, -0.014, z, 0.61 + rand() * 0.76, rand() * tau])
    if (z < -9 && sin(x * 1.46 + z * 0.45) > 0.27 && d > -0.92 && i % 3 === 0) {
      for (let j = 0; j < 4; j++) {
        const y = 0.19 + rand() * 0.45
        bar(
          land,
          j % 2 ? 0xb5b936 : 0x62912b,
          [x, 0, z],
          [x + 0.33 * cos(j * 2.4), y, z + 0.32 * sin(j * 2.4)],
          0.056,
          0.004,
          4
        )
      }
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = (i % 2 ? 1 : -1) * (37.8 + rand() * 2.6)
    rocks.push([x, -0.31, -43 + rand() * 53, 0.5 + rand() * 0.94, rand() * tau])
    if (i % 2 === 0)
      rocks.push([rand() * 60 - 30, -0.39, -46.7 - rand() * 0.83, 0.56 + rand() * 0.57, rand() * tau])
  }
  for (let j = 0; j < 4; j++) {
    const g = group()
    pitch(g, [0xe8592e, 0x249f97, 0xe2a12d, 0x427ab0][j])
    shapes['tent' + j] = bake(g)
  }
  for (const [x, z, a] of docks) {
    const g = group(timber, x, 0, z)
    g.rotation.y = a
    for (let j = 0; j < 20; j++) {
      const d = -4.275 + j * 0.45
      box(g, [0xc68153, 0xdb985d, 0xe6a564][j % 3], 0, -0.064, d, 2.72, 0.168, 0.444, 0.025)
      for (const s of [-1, 1]) {
        cyl(g, ink, s * 1.08, 0.024, d, 0.027, 0.012, 0.029, 7)
        oval(g, 0xaf7143, s * rand() * 0.85, 0.022, d + 0.08 * rand(), 0.32 * rand(), 0.003, 0.014, 6)
      }
    }
    for (const s of [-1, 1]) {
      box(g, wood, s * 1.12, -0.23, 0, 0.29, 0.26, 8.94, 0.035)
      for (const d of [-4.2, 3.8]) {
        const u = s * 1.26
        cyl(g, wood, u, -0.22, d, 0.147, 1.62, 0.192, 10)
        for (let j = 0; j < 3; j++) ring(g, rope, u, 0.25 + j * 0.071, d, 0.16, 0.034).rotation.x = PI / 2
        cyl(g, cream, u, 0.59, d, 0.16, 0.038, 0.16, 12)
        lantern(g, u, 0.91, d)
        lights.push(x + u * cos(a) + d * sin(a), 0.9, z + d * cos(a) - u * sin(a))
      }
    }
  }
  // Wooden pier with dowelled cross boards, rope lashings and mooring rings.
  for (let j = 0; j < 23; j++) {
    const z = -7.31 + j * 0.445,
      w = z < -4.66 ? 5.32 : 2.94
    box(timber, [0xbc7847, 0xd88f52, 0xe5aa65][j % 3], 0, -0.066, z, w, 0.188, 0.436, 0.032)
    for (let s of [-1, 1]) cyl(timber, ink, s * (w / 2 - 0.212), 0.031, z, 0.032, 0.013, 0.032, 8)
    for (let k = 0; k < 3; k++)
      oval(
        timber,
        0xae693a,
        (rand() - 0.5) * w * 0.55,
        0.03,
        z + (rand() - 0.5) * 0.284,
        0.36 * rand(),
        0.003,
        0.014,
        7
      )
  }
  for (let s of [-1, 1])
    for (let z of [-7.22, -4.97, -2.4, 0.76]) {
      const x = (z < -4 ? 2.539 : 1.46) * s
      cyl(timber, wood, x, -0.179, z, 0.147, 1.577, 0.176, 10)
      cyl(timber, sand, x, 0.611, z, 0.147, 0.032, 0.147, 12)
      for (let j = 0; j < 3; j++)
        ring(timber, rope, x, 0.157 + j * 0.063, z, 0.161, 0.034).rotation.x = PI / 2
      if (z === -4.97 || z === 0.76) lantern(timber, x, 0.902, z)
    }
  for (let s of [-1, 1]) {
    const sag = (u) => [s * (2.721 + u * 7.16), 4.461 - 1.291 * sin(PI * u), 1.956 + u * 1.964]
    tube(
      timber,
      ink,
      Array.from({ length: 20 }, (_, i) => sag(i / 19)),
      0.024,
      22,
      5
    )
    for (let i of [0, 1]) {
      const [x, y, z] = sag(i)
      bar(timber, wood, [x, 0, z], [x, y + 0.18, z], 0.083, 0.066)
    }
    for (let j = 0; j < 11; j++) {
      const [x, y, z] = sag(j / 10)
      lights.push(x, y - 0.203, z)
      cyl(timber, ink, x, y - 0.081, z, 0.041, 0.174)
      bead(timber, j % 3 === 0 ? 0xff903d : 0xffed8f, x, y - 0.209, z, 0.108, 0.136, 0.108)
    }
  }
  // Hearth, split logs, tea kettle, enamel plates and two low stools.
  const fire = group(timber, 4.7, 0, 5.8)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    ledge(fire, cos(a) * 0.974, 0.143, sin(a) * 0.974, 0.312, 0.218, 0.301, i % 3 ? 0x655954 : 0x897668)
    if (i % 2 === 0) bar(fire, wood, [0.71 * cos(a), 0.179, 0.71 * sin(a)], [0, 0.704, 0], 0.156, 0.14)
  }
  for (let j = -1; j <= 1; j++) {
    const g = group(timber, -4.6 + j * 0.713, 0, 7)
    cyl(g, wood, 0, 0.388, 0, 0.59, 0.742, 0.617, 12)
    cyl(g, 0xeeb976, 0, 0.764, 0, 0.568, 0.039)
    if (j === 0) {
      oval(g, ink, 0, 1.102, 0, 0.381, 0.307, 0.379)
      ring(g, ink, 0, 1.344, 0, 0.3, 0.035)
      bar(g, ink, [-0.265, 1.083, 0], [-0.576, 1.363, 0], 0.161, 0.074)
      cyl(g, 0xc74626, 0, 1.392, 0, 0.087, 0.137)
    } else lantern(g, 0, 1.072, 0)
  }
  // A single batch for the warm halos. They still depth-test behind the angler.
  for (const side of [-1, 1]) {
    lights.push(side * 2.539, 0.913, -4.97, side * 1.46, 0.913, 0.76, -4.6 + side * 0.713, 1.083, 7)
  }
  shapes.timber = bake(timber)
  report(67)
  for (const [x, z, h] of reef) {
    const m = new T.Mesh(reefGeometry.clone(), mat)
    m.scale.set(0.54, h * 0.41, 0.48)
    m.position.set(x, -0.666, z)
    m.rotation.y = x * 0.67
    // Match the normalized colours from the asset kit to the landscape batch.
    const rgb = m.geometry.attributes.color
    m.geometry.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        Float32Array.from(m.geometry.attributes.normal.array, (v) => v / 127),
        3
      )
    )
    m.geometry.setAttribute(
      'color',
      new T.Float32BufferAttribute(
        Float32Array.from(rgb.array, (v) => v / 255),
        3
      )
    )
    m.geometry.deleteAttribute('fixture')
    land.add(m)
  }
  for (let j = 0; j < 36; j++) {
    const g = group(land, 10 + rand() * 11, -0.41, -7 - rand() * 3)
    cyl(g, 0x54a949, 0, 0, 0, 0.431, 0.042, 0.391, 11)
    if (j % 3 === 1)
      for (let k = 0; k < 7; k++) {
        let a = (k * tau) / 7
        oval(g, k % 2 ? 0xff91b2 : 0xffd4d7, 0.145 * cos(a), 0.129, 0.145 * sin(a), 0.114, 0.146, 0.109, 8)
        if (k === 0) bead(g, 0xffc952, 0, 0.159, 0, 0.102)
      }
  }
  const grass = group()
  for (let i = 0; i < 7; i++)
    bar(
      grass,
      i % 2 ? 0x739f36 : 0x96b743,
      [0, -0.01, 0],
      [rand() - 0.5, 0.323 + rand() * 0.411, rand() - 0.5],
      0.066,
      0.006,
      4
    )
  bar(grass, 0x477c36, [0, 0, 0], [0, 0.893, 0], 0.028)
  bead(grass, 0xffc842, 0, 0.875, 0, 0.094)
  for (let j = 0; j < 5; j++)
    bead(grass, cream, 0.117 * cos((j * tau) / 5), 0.866, 0.113 * sin((j * tau) / 5), 0.083)
  shapes.grass = bake(grass)
  const flowers = Array.from({ length: 235 }, (_, i) => {
    const x = (3 + rand() * 22) * (i % 2 ? 1 : -1)
    return [x, 0, shore(x) + (i % 5 === 1 ? 0.18 : 4.1 + rand() * 15), rand() * 0.61 + 0.314, i]
  })
  // Shore plants mark the rock and lotus fishing grounds.
  for (let j = 0; j < 70; j++) {
    const x = (8.56 + rand() * 14.4) * (j % 2 ? 1 : -1),
      z = shore(x) - rand() * 0.92
    for (let i = -1; i <= 1; i++) {
      const y = 0.01 + rand() * 0.689
      bar(land, i ? 0x739939 : 0x418057, [x, -0.603, z], [x + i * 0.261, y, z + 0.148], 0.058, 0.009, 5)
      if (i === 0) bead(land, 0x9b5326, x, y, z + 0.148, 0.051, 0.166, 0.051)
    }
  }
  shapes.land = bake(land)
  const surface = new T.PlaneGeometry(69, 48, 164, 114)
  const pos = surface.attributes.position
  surface.setAttribute(
    'toBank',
    new T.BufferAttribute(
      Float32Array.from({ length: pos.count }, (_, i) => depth(pos.getX(i), -pos.getY(i) - 20)),
      1
    )
  )
  shapes.water = surface
  for (const g of Object.values(shapes)) g.computeBoundingSphere()
  return { shapes, trees, sizes, flowers, pebbles, rocks, lights, spray, seed }
}

export function trail(scene, library, kit = bakeTrail(library.Reef)) {
  const { shapes, trees, sizes, flowers, pebbles, rocks, spray } = kit
  let seed = kit.seed
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const surface = mat.clone()
  surface.side = T.DoubleSide
  function place(geometry, material, cast = true) {
    const m = new T.Mesh(geometry, material)
    m.castShadow = cast
    m.receiveShadow = true
    scene.add(m)
    return m
  }
  place(shapes.sky, surface, false)
  place(shapes.land, surface)
  place(shapes.timber, mat)
  place(shapes.terrain, mat, false)
  const screens = tents.slice(0, 4).map(([x, z], j) => {
    const m = place(shapes['tent' + j], surface)
    m.position.set(x, 0, z)
    m.rotation.y = x > 0 ? -2.37 : 2.207
    return m
  })
  const lights = []
  const foliage = landmarks(scene, library, lights, sizes)
  lights.push(...kit.lights)
  const needles = mat.clone()
  needles.side = T.DoubleSide
  const drawPines = repeated(scene, new T.Mesh(library.Fir_LOD, needles), trees.slice(0, -6), false)
  const drawNear = repeated(scene, new T.Mesh(library.Fir, needles), trees.slice(-6))
  const frustum = new T.Frustum(),
    projection = new T.Matrix4()
  const drawShore = repeated(scene, new T.Mesh(library.Pebbles, mat), pebbles, false)
  const drawStones = repeated(scene, new T.Mesh(library.Reef, mat), rocks, false)
  const drawGrass = repeated(scene, new T.Mesh(shapes.grass, mat), flowers)
  const foam = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshLambertMaterial({ color: 0xe1ffff }),
    106
  )
  const foamPose = new T.Object3D()
  scene.add(foam)
  const waterLevel = { value: 1 }
  const cascade = group(scene)
  fabric(
    cascade,
    44,
    25,
    (u, v) => [
      -5 + (u - 0.5) * (3.77 + 1.66 * v),
      5.89 - 6.48 * v * v,
      -42.5 + 3.38 * (1 - Math.exp(-9 * v)) + v * v + 0.13 * sin(u * 49),
    ],
    0xffffff
  )
  const fallTime = { value: 0 }
  cascade.children[0].material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: fallTime, light: waterLevel },
    vertexShader:
      'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 coord;uniform float t,light;void main(){
      float x=coord.x, v=coord.y;
      float a=sin(x*25.+sin(x*18.))*.3+cos(x*119.)*.04;
      float r=sin(x*92.+t*.61)+sin(21.*x-t*1.32);
      float fleck=sin(v*13.+sin(floor(x*55.))*12.+t*6.+a);
      vec3 c=mix(vec3(.025,.39,.589),vec3(.79,1.,1.),.47+.216*r+.213*smoothstep(.56,1.,fleck));
      c=mix(c,vec3(.98),max(1.-smoothstep(.0,.198,v),smoothstep(.69,.943,v)));
      gl_FragColor=vec4(light*c,1.);
      #include <colorspace_fragment>
    }`,
  })
  const halos = new T.BufferGeometry()
  halos.setAttribute('position', new T.Float32BufferAttribute(lights, 3))
  const intensity = { value: 0 }
  scene.add(
    new T.Points(
      halos,
      new T.ShaderMaterial({
        uniforms: { intensity },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_PointSize=min(175.,1330./max(1.,-eye.z));
      eye.z+=.16;
      gl_Position=projectionMatrix*eye;
    }`,
        fragmentShader: `uniform float intensity;
      void main(){
        float r=length(gl_PointCoord-.5);
        float power=(exp(-r*13.)+.81*exp(-r*42.))*(1.-smoothstep(.24,.5,r));
        gl_FragColor=vec4(1.,.63,.25,power*intensity);
      }`,
      })
    )
  )
  const water = lake(scene, shapes.water)
  const key = new T.DirectionalLight(0xffefcf, 2.33)
  key.position.set(13, 30, -27)
  key.target.position.set(0, 0, -15)
  scene.add(key.target)
  key.shadow.mapSize.setScalar(globalThis.navigator?.maxTouchPoints > 0 ? 1024 : 1536)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, far: 82 })
  key.shadow.bias = -0.00041
  key.shadow.normalBias = 0.026
  const fill = new T.HemisphereLight(0xfffaff, 0xffdbb2, 1.62)
  const glow = new T.PointLight(0xff912f, 15, 8)
  glow.position.set(4.7, 1.114, 5.8)
  scene.add(key, fill, glow)
  const sparks = group(scene, 4.7, 0.38, 5.8)
  for (let i = 0; i < 17; i++) {
    const m = bead(
      sparks,
      i % 2 ? 0xffb91c : 0xff5621,
      0.317 * cos(i * 2.4),
      0.39,
      0.322 * sin(i * 2.4),
      0.19,
      0.431,
      0.173
    )
    m.material = new T.MeshBasicMaterial({ vertexColors: true })
  }
  const drops = new T.BufferGeometry(),
    p = []
  for (let i = 0; i < 1560; i++) p.push((rand() - 0.5) * 60, rand() * 17, rand() * 39 - 19)
  drops.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const mist = new T.Points(
    drops,
    new T.PointsMaterial({ size: 0.067, color: 0xf7fbff, transparent: true, opacity: 0.68 })
  )
  scene.add(mist)
  scene.fog = new T.Fog(0xafdeef, 24, 68)
  scene.background = scene.fog.color
  let lastTime = -10
  return (time, climate, mark, dt, surge, hero, view, bearing) => {
    const camera = view.position
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    )
    drawPines(frustum, camera)
    drawNear(frustum, camera)
    drawGrass(frustum, camera)
    drawStones(frustum, camera)
    drawShore(frustum, camera)
    water.swimmer.value.set(hero.x, hero.z, hero.swim, hero.a)
    water.bearing.value = bearing || 0
    mist.position.x = hero.x
    mist.position.z = hero.z
    foliage(hero, camera, intensity.value, time, halos.attributes.position)
    const vx = camera.x - hero.x,
      vz = camera.z - hero.z
    for (const m of screens) {
      const dx = m.position.x - hero.x,
        dz = m.position.z - hero.z
      const k = (vx * dx + vz * dz) / (vx * vx + vz * vz + 0.001)
      m.visible = !(k > 0 && k < 1.34 && Math.hypot(dx - vx * k, dz - vz * k) < 3.64 && camera.y * k < 4)
    }
    const { period, sky } = climate
    const rate = Math.abs(time - lastTime) > 5 ? 1 : 1 - Math.exp(-dt * 0.93)
    lastTime = time
    water.surge.value = surge
    intensity.value += ([0.63, 0.16, 1.13, 1.96][period] - intensity.value) * rate
    scene.fog.color.lerp(new T.Color([0xffe9cc, 0x94ddff, 0xffbc99, 0x253667][period]), rate)
    key.color.lerp(new T.Color([0xffeac3, 0xfff5e5, 0xffa166, 0x8599ff][period]), rate)
    key.intensity += ([2.19, 2.58, 2.16, 0.97][period] - key.intensity) * rate
    fill.intensity += ((period === 3 ? 0.77 : 1.76) - fill.intensity) * rate
    fallTime.value = water.time.value = time
    waterLevel.value = water.glow.value = 0.17 * key.intensity ** 1.8 + 0.081
    water.mist.value.copy(scene.fog.color)
    water.floatAt.value.set(mark?.x ?? 100, mark?.z ?? 100)
    scene.fog.far += ((sky === 2 ? 52 : 72) - scene.fog.far) * rate
    mist.visible = sky === 1
    mist.position.y = -((time * 9) % 5)
    spray.forEach(([x, z, r], i) => {
      foamPose.position.set(x, -0.421 + 0.34 * (0.5 + 0.5 * cos(time * 5 + i * 4.3)) ** 3, z)
      foamPose.scale.setScalar(r)
      foamPose.updateMatrix()
      foam.setMatrixAt(i, foamPose.matrix)
    })
    foam.instanceMatrix.needsUpdate = true
    glow.intensity = 21 + sin(time * 7.2) * 3
    sparks.children.forEach((m, i) => {
      const t = (time * (i % 3 ? 0.936 : 0.613) + i * 0.207) % 1
      m.position.y = 0.131 + t * 1.32
      m.scale.setScalar(1 - t * 0.992)
    })
  }
}
