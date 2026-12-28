import * as T from 'three'
import { group, box, oval, batch, cyl, tube, ring, mat } from '../art.js'
import { bar, bead } from '../craft.js'
import { shore, tents, reef } from './lake.js'
const { sin, cos, PI } = Math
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
function pine(far = false) {
  const g = group()
  bar(g, wood, [0, 0, 0], [0, 6, 0], 0.28, 0.097, 9)
  for (let i = 0; i < 5; i++) {
    const r = 1.982 - i * 0.304
    const pal = [0x104e50, 0x146053, 0x1e7661, 0x369267, 0x5bb968]
    fabric(
      g,
      far ? 22 : 40,
      far ? 2 : 5,
      (u, v) => {
        const a = u * tau + i,
          w = r * (1 - v * 0.996) ** 1.35 * (0.9 + 0.103 * cos(a * 9) + 0.029 * sin(24 * a))
        return [w * cos(a), 1.569 + i * 1.059 + v * 2.35 + (1 - v) * 0.194 * sin(11 * a), w * sin(a)]
      },
      (u, v) => new T.Color(pal[i]).multiplyScalar((0.64 + 0.4 * v) * (0.94 + 0.157 * sin(u * 58.5)))
    )
    cyl(g, 0x174940, 0, 1.71 + i * 1.06, 0, r * 0.689, 0.39, r * 0.492, 10)
  }
  return batch(g).children[0]
}
function repeated(scene, obj, poses, shadow = true) {
  const m = new T.InstancedMesh(obj.geometry, obj.material, poses.length),
    o = new T.Object3D()
  poses.forEach(([x, y, z, s, a = 0], i) => {
    o.position.set(x, y, z)
    o.rotation.y = a
    o.scale.setScalar(s)
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
  })
  scene.add(m)
  m.castShadow = m.receiveShadow = shadow
}
function lake(scene) {
  const uniforms = {
    time: { value: 0 },
    glow: { value: 1 },
    surge: { value: 0 },
    mist: { value: new T.Color() },
    floatAt: { value: new T.Vector2() },
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 W;
      uniform float time;
      void main(){W=(modelMatrix*vec4(position,1.)).xyz;
        W.y+=.023*sin(W.x*1.21+time*2.4)+.018*cos(W.z*1.42+time*1.7);
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
    fragmentShader: `
      varying vec3 W;
      uniform vec3 mist;
      uniform vec2 floatAt;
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
        float depth=1.9*cos(.19*p.x)-.01*p.x*p.x+.48*sin(.54*p.x)-p.y;
        vec3 c=mix(vec3(.083,.805,.64),vec3(.013,.28,.49),smoothstep(0.,15.,depth));
        float band=abs(depth+.09+.09*sin(2.*p.x+t)+.21*sw);
        float gleam=smoothstep(.79,.94,sw*.55+fine*.45);
        c+=vec3(.08,.18,.154)*(sw+fine-.91)+vec3(.52,.58,.49)*gleam;
        c+=.34*(1.-smoothstep(.02,.11,band))+.52*wake;
        if(rip<2.8 && surge>0.){
          float a=t*2.4+.27*sin(5.*t);
          vec2 fish=mat2(cos(a),sin(a),-sin(a),cos(a))*(p-floatAt);
          fish.y-=.42+.12*sin(7.*fish.x-9.*t);
          float body=1.-smoothstep(.72,1.22,length(fish*vec2(1.43,4.)));
          float tail=1.-smoothstep(.11,.32,length((fish+vec2(.7,0.))*vec2(1.4,1.)));
          c*=1.-.63*max(body,tail)*surge;
          c+=.28*surge*max(0.,sin(17.*rip-9.*t))*exp(-rip*.93);
        }
        c*=glow;
        c=mix(c,mist,smoothstep(25.,67.,D)*.72);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(160, 104, 136, 92), shader)
  m.rotation.x = -PI / 2
  m.position.set(0, -0.48, -33)
  scene.add(m)
  return uniforms
}
export function trail(scene) {
  let seed = 183
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const lights = []
  const trees = [],
    bg = group(scene),
    land = group(scene),
    timber = group(scene)
  for (let i = 0; i < 96; i++) {
    const x = (rand() - 0.5) * 92
    trees.push([x, -0.3, 29 + rand() * 13, 0.89 + rand() * 1.41, i])
    trees.push([x, -0.42, -33 - rand() * 8, 0.53 + rand() * 1.31, i])
    if (i < 41)
      trees.push([(i % 2 ? 1 : -1) * (34 + rand() * 8), -0.7, -4 + rand() * 24, 0.77 + rand() * 0.97, i])
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++)
      trees.push([s * (11.8 + i * 6), -0.31, 12 + rand() * 4, 0.85 + rand() * 0.22, i])
  repeated(scene, pine(true), trees.slice(0, -6), false)
  repeated(scene, pine(), trees.slice(-6))
  for (let i = 0; i < 30; i++) {
    const a = (tau * i) / 30,
      x = 64 * cos(a),
      z = 60 * sin(a),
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
    oval(bg, 0x578467, 3.56 * i, -1, -35 - rand() * 4, 7, 2 + rand() * 1.58, 6, 10)
    if (i % 2 === 0)
      for (let k = -2; k <= 2; k++)
        oval(bg, 0xfff5da, 4 * i + k * 1.849, 10 + sin(i) * 4, -40, 3.8, 1.65 - 0.38 * Math.abs(k), 1.6, 10)
  }
  // A stepped basalt ledge. The height profile continues into the water,
  // so the cascade and its moss beds read as part of the island.
  for (let i = 0; i < 34; i++) {
    const x = -5 + (i - 17) * 1.62
    const h = 0.51 + rand() * 1.55
    oval(bg, i % 2 ? 0x6b9895 : 0x567486, x, -0.55, -31 - rand() * 1.67, 2.415, h + 0.32, 2.66, 8)
  }
  const falls = group(scene)
  for (let i = -4; i <= 4; i++) {
    const h = 4.46 - Math.abs(i) * 0.59 + rand()
    const x = i * 2.1 - 5
    for (let k = 0; k < 4; k++) {
      const r = 1.67 - k * 0.118,
        y = h * (0.12 + k * 0.258) - 0.39,
        z = -28.364 - k * 0.34
      const m = cyl(bg, [0x39526c, 0x536883, 0x627783, 0x61817c][k], x, y, z, r, h * 0.365, r * 1.156, 7)
      m.rotation.y = i * 0.34
      if (k === 3) {
        const turf = cyl(bg, 0x73a741, x, y + h * 0.2, z, r * 0.981, 0.387, r * 1.061, 7)
        turf.rotation.y = m.rotation.y
        for (let j = 0; j < 4; j++)
          oval(bg, 0x77be65, x + rand() - 0.5, y + h * 0.224, z + rand() * 0.97, 0.62, 0.36, 0.629, 7)
      }
    }
    if (Math.abs(i) > 1) {
      for (let k = 0; k < 5; k++)
        oval(
          bg,
          k % 2 ? 0x69a249 : 0x457f50,
          x + rand() * 1.7,
          0.203,
          -26.58 + rand() * 0.36,
          0.65,
          0.97,
          0.76,
          8
        )
    }
  }
  const waterLevel = { value: 1 }
  const cascade = group(scene)
  fabric(
    cascade,
    44,
    25,
    (u, v) => [
      -5 + (u - 0.5) * (3.77 + 1.66 * v),
      5.89 - 6.48 * v * v,
      -29 + 3.38 * (1 - Math.exp(-9 * v)) + v * v + 0.13 * sin(u * 49),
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
  for (let i = 0; i < 106; i++)
    bead(falls, 0xe1ffff, -5 + rand() * 5.91 - 2.95, 0, -25.13 + rand() * 1.83, 0.092 + rand() * 0.24)
  for (let j = 0; j < 3; j++) {
    const foam = ring(bg, 0xa7f6ed, -5, -0.411, -24.71, 2.698 + j * 0.406, 0.037)
    foam.rotation.x = PI / 2
    foam.scale.y = 0.56
  }
  batch(bg)
  bg.children[0].castShadow = false
  fabric(
    land,
    230,
    14,
    (u, v) => {
      const x = 110 * (u - 0.5),
        h = shore(x),
        j = Math.round(v * 14)
      return [
        x,
        j === 0 ? -1.1 : j === 1 ? -0.33 : j === 2 ? -0.064 : 0,
        h + (j < 3 ? [-0.8, -0.194, 0][j] : (j - 3) * 5.88),
      ]
    },
    (u, v) =>
      new T.Color(v < 0.12 ? 0xcf9155 : v < 0.27 ? 0xffde9a : v < 0.35 ? 0xb4d462 : 0x89bc54).multiplyScalar(
        0.91 + 0.09 * rand()
      )
  )
  for (let i = 0; i < 48; i++) {
    const x = rand() * 48 - 24,
      z = shore(x) + 0.075 + rand() * 0.607
    if (Math.abs(x) > 2.1)
      oval(land, i % 2 ? 0xe3ad72 : 0xb99272, x, -0.016, z, 0.074 + 0.163 * rand(), 0.066, 0.117, 7)
  }
  for (let j = 0; j < 4; j++) {
    const [x, z] = tents[j],
      g = group(land, x, 0, z)
    g.rotation.y = x > 0 ? -2.37 : 2.207
    pitch(g, [0xe8592e, 0x249f97, 0xe2a12d, 0x427ab0][j])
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
    oval(fire, i % 3 ? 0x655954 : 0x897668, cos(a) * 0.974, 0.143, sin(a) * 0.974, 0.312, 0.218, 0.301, 8)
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
  batch(timber)
  for (const [x, z, h] of reef) oval(land, 0x5f7874, x, -1.063, z, 1.41, h, 1.16, 9)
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
  repeated(
    scene,
    batch(grass).children[0],
    Array.from({ length: 235 }, (_, i) => {
      const x = (3 + rand() * 22) * (i % 2 ? 1 : -1)
      return [x, 0, shore(x) + (i % 5 === 1 ? 0.18 : 4.1 + rand() * 15), rand() * 0.61 + 0.314, i]
    })
  )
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
  batch(land)
  const surface = mat.clone()
  surface.side = T.DoubleSide
  land.children[0].material = bg.children[0].material = surface
  const water = lake(scene)
  const key = new T.DirectionalLight(0xffefcf, 2.33)
  key.position.set(13, 26, -12)
  key.shadow.mapSize.setScalar(1536)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, far: 82 })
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
  return (time, climate, mark, dt, surge) => {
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
    falls.children.forEach((m, i) => {
      m.position.y = -0.421 + 0.34 * Math.pow(0.5 + 0.5 * cos(time * 5 + i * 4.3), 3)
    })
    glow.intensity = 21 + sin(time * 7.2) * 3
    sparks.children.forEach((m, i) => {
      const t = (time * (i % 3 ? 0.936 : 0.613) + i * 0.207) % 1
      m.position.y = 0.131 + t * 1.32
      m.scale.setScalar(1 - t * 0.992)
    })
  }
}
