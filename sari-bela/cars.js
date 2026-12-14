import { T, V, C, add, matte, basic, box, panel, canvas, glow, scene } from './common.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const rubber = matte('#151522'),
  trim = matte('#14131a', { roughness: 0.36, metalness: 0.4 }),
  rim = matte('#bbbcc6', { roughness: 0.19, metalness: 0.74 })
const black = basic('#121320'),
  red = basic('#f21715'),
  white = basic('#fff6dc')
const cache = new Map()
function rounded(o, m, x, y, z, w, h, d, r) {
  const k = [w, h, d, r].join()
  if (!cache.has(k)) cache.set(k, new RoundedBoxGeometry(w, h, d, 2, r))
  return add(o, cache.get(k), m, x, y, z)
}
function sheet(o, m, pts, idx = [0, 1, 2, 0, 2, 3]) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  m.side = T.DoubleSide
  return add(o, g, m)
}
function pipe(o, m, pts, r) {
  const path = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
  return add(o, new T.TubeGeometry(path, pts.length * 3, r, 7), m)
}
const shadowTex = canvas(256, 512, (c, w, h) => {
  c.filter = 'blur(14px)'
  c.fillStyle = 'black'
  c.fillRect(25, 34, 206, 444)
})
function shadow(o) {
  let mesh = add(
    o,
    new T.PlaneGeometry(2.85, 5.94),
    basic('#ffffff', { map: shadowTex, transparent: true, opacity: 0.84, depthWrite: false }),
    0,
    0.042,
    0,
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 3
}
const check = canvas(1024, 56, (c, w, h) => {
  for (let i = 0; i < 36; i++)
    for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) c.fillRect((i * w) / 36, j * 28, w / 36 + 1, 28)
})
function plateTex(label) {
  return canvas(512, 114, (c, w, h) => {
    c.fillStyle = '#eae9e2'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#003497'
    c.fillRect(0, 0, 55, h)
    c.fillStyle = 'white'
    c.font = 'bold 26px Arial'
    c.fillText('TR', 9, 96)
    c.fillStyle = '#101222'
    c.font = 'bold 91px Arial'
    c.textAlign = 'center'
    c.fillText(label, 282, 89, 421)
    c.lineWidth = 7
    c.strokeStyle = '#171525'
    c.strokeRect(2, 2, w - 4, h - 4)
  })
}
function wheel(o, x, z, detail) {
  const group = new T.Group()
  o.add(group)
  group.position.set(x, 0.332, z)
  const side = Math.sign(x)
  function disc(mat, r, d, dx) {
    let k = [r, d, detail].join()
    if (!cache.has(k)) cache.set(k, new T.CylinderGeometry(r, r, d, detail ? 32 : 14))
    const mesh = add(group, cache.get(k), mat, dx * side, 0, 0)
    mesh.rotation.z = Math.PI / 2
  }
  disc(rubber, 0.33, 0.215, 0)
  disc(rim, 0.228, 0.22, 0.006)
  if (detail) {
    disc(trim, 0.2, 0.23, 0.006)
    disc(rim, 0.075, 0.241, 0.009)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      box(group, rim, 0.126 * side, 0.14 * Math.sin(a), 0.14 * Math.cos(a), 0.018, 0.035, 0.155).rotation.x =
        -a + 0.21
    }
  }
  return group
}
// Reflect the chase camera across the backlight plane. The road and car
// are excluded from this pass so the glass reflects the sky and structures.
const glassView = new T.WebGLRenderTarget(320, 144, { colorSpace: T.SRGBColorSpace })
const glassProj = new T.Matrix4(),
  glassCam = new T.PerspectiveCamera(18, 320 / 144, 5.7, 1600)
export function backlight(renderer, car, camera) {
  const point = car.body.localToWorld(V(0, 1.31, 1.16))
  const n = V(0, 0.916, 0.4).transformDirection(car.body.matrixWorld)
  const offset = camera.position.clone().sub(point).reflect(n)
  glassCam.position.copy(point).add(offset)
  glassCam.up.copy(V(0, 1, 0).reflect(n))
  glassCam.lookAt(point)
  glassCam.updateMatrixWorld()
  glassCam.layers.set(1)
  glassProj.multiplyMatrices(glassCam.projectionMatrix, glassCam.matrixWorldInverse)
  car.root.visible = false
  renderer.shadowMap.autoUpdate = false
  renderer.setRenderTarget(glassView)
  renderer.render(scene, glassCam)
  renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate = true
  car.root.visible = true
}
export function taxi() {
  const root = new T.Group(),
    o = new T.Group()
  root.add(o)
  shadow(root)
  const paint = new T.MeshPhysicalMaterial({
    color: '#ffbf00',
    emissive: '#ffae00',
    emissiveIntensity: 0.205,
    metalness: 0.23,
    roughness: 0.23,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.36,
  })
  const glass = matte('#19253d', { metalness: 0.48, roughness: 0.13, envMapIntensity: 1.52 })
  const rearGlass = glass.clone()
  rearGlass.onBeforeCompile = (prog) => {
    prog.uniforms.refWindow = { value: glassView.texture }
    prog.uniforms.viewProj = { value: glassProj }
    prog.vertexShader =
      'uniform mat4 viewProj;varying vec4 rearUV;varying float tint;\n' +
      prog.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   rearUV=viewProj*modelMatrix*vec4(position,1.);
   tint=smoothstep(1.09,1.53,position.y);`,
      )
    prog.fragmentShader =
      'uniform sampler2D refWindow;varying vec4 rearUV;varying float tint;\n' +
      prog.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   vec2 pos=rearUV.xy/rearUV.w*.5+.5;
   vec3 reflection=texture2D(refWindow,pos).rgb;
   outgoingLight+=reflection*mix(.16,.73,tint);
   #include <opaque_fragment>`,
      )
  }
  const brake = basic('#ff3424'),
    lens = matte('#780609', { metalness: 0.3, roughness: 0.22 })
  const wheels = [],
    flares = []
  // Each transverse section describes sill, belt and crown of the sheet metal.
  const stations = [
    [-2.25, 0.74, 0.7],
    [-2.16, 0.89, 0.82],
    [-1.87, 0.94, 0.91],
    [-1.38, 0.96, 0.98],
    [-0.86, 0.945, 1.005],
    [0, 0.94, 1.015],
    [1.25, 0.962, 1.065],
    [1.81, 0.95, 1.073],
    [2.12, 0.927, 1.042],
    [2.23, 0.846, 1.008],
  ]
  let verts = [],
    faces = []
  stations.forEach(([z, w, y], i) => {
    const pts = [
      [-w * 0.92, 0.24],
      [-w, 0.4],
      [-w, y - 0.178],
      [-w * 0.967, y - 0.044],
      [-w * 0.85, y],
      [0, y + 0.029],
      [w * 0.85, y],
      [w * 0.967, y - 0.044],
      [w, y - 0.178],
      [w, 0.4],
      [w * 0.92, 0.24],
    ]
    pts.forEach(([x, h], j) => {
      let k = i * 11 + j
      verts.push([x, h, z])
      if (i && j) faces.push(k - 12, k - 1, k, k - 12, k, k - 11)
    })
  })
  sheet(o, paint, verts, faces)
  rounded(o, paint, 0, 0.63, 2.102, 1.82, 0.75, 0.32, 0.137)
  rounded(o, paint, 0, 0.536, -2.07, 1.78, 0.55, 0.38, 0.12)
  rounded(o, trim, 0, 0.289, 2.139, 1.75, 0.185, 0.243, 0.078)
  rounded(o, paint, 0, 0.441, 2.152, 1.862, 0.213, 0.286, 0.09)
  rounded(o, paint, 0, 1.021, 2.041, 1.76, 0.072, 0.393, 0.034)
  rounded(o, paint, 0, 1.486, 0.043, 1.39, 0.097, 1.37, 0.048)
  // Curved panoramic rear glass and painted pillars
  function screen(rear) {
    let p = [],
      idx = []
    for (let j = 0; j <= 8; j++)
      for (let i = 0; i <= 20; i++) {
        const t = j / 8,
          u = i / 10 - 1
        p.push([
          u * (0.658 + 0.115 * t),
          1.481 - (rear ? 0.389 : 0.46) * t + 0.037 * (1 - u * u) + 0.029 * Math.sin(t * Math.PI),
          (rear ? 0.664 : -0.617) + (rear ? 1 : -1) * (t * (rear ? 0.89 : 0.77) + 0.085 * (1 - u * u)),
        ])
        const k = j * 21 + i
        if (i && j) idx.push(k - 22, k - 1, k, k, k - 21, k - 22)
      }
    sheet(o, rear ? rearGlass : glass, p, idx)
    for (let i of [0, 20]) {
      let a = p.filter((_, n) => n % 21 === i)
      pipe(o, trim, a, 0.028)
      pipe(
        o,
        paint,
        a.map(([x, y, z]) => [x + Math.sign(x) * 0.048, y - 0.033, z]),
        rear ? 0.063 : 0.048,
      )
    }
    if (rear)
      for (let i = 1; i < 8; i++)
        pipe(
          o,
          trim,
          p.slice(i * 21, i * 21 + 21).map(([x, y, z]) => [x, y + 0.001, z + 0.002]),
          0.002,
        )
  }
  screen(true)
  screen(false)
  for (let a of [-1, 1]) {
    const p = (x, y, z) => [a * x, y, z]
    sheet(o, paint, [
      p(0.65, 1.49, -0.64),
      p(0.65, 1.49, 0.71),
      p(0.877, 1.017, 1.68),
      p(0.894, 0.944, -1.47),
    ])
    sheet(o, glass, [p(0.706, 1.43, -0.6), p(0.707, 1.43, 0.65), p(0.883, 1.055, 1.3), p(0.9, 1, -1.265)])
    pipe(o, trim, [p(0.71, 1.44, 0.13), p(0.899, 1.02, 0.155)], 0.044)
    pipe(o, rim, [p(0.882, 0.976, -1.31), p(0.923, 1.005, 0), p(0.881, 1.043, 1.35)], 0.013)
    pipe(o, trim, [p(0.912, 0.994, -0.92), p(1.043, 1.052, -0.917)], 0.039)
    rounded(o, paint, 1.067 * a, 1.091, -0.94, 0.236, 0.138, 0.182, 0.058)
    rounded(o, trim, 1.067 * a, 1.086, -0.857, 0.211, 0.123, 0.048, 0.021)
    rounded(o, rim, 1.067 * a, 1.088, -0.832, 0.181, 0.092, 0.011, 0.005)
    for (let z of [-1.43, 1.435]) {
      wheels.push(wheel(root, 0.865 * a, z, true))
      const pts = []
      for (let i = 0; i < 17; i++)
        pts.push(
          p(0.961, 0.32 + 0.357 * Math.sin((i * Math.PI) / 16), z + 0.365 * Math.cos((i * Math.PI) / 16)),
        )
      pipe(o, trim, pts, 0.014)
    }
    panel(o, check, 2.61, 0.074, V(0.963 * a, 0.777, 0), (a * Math.PI) / 2, true)
    for (let z of [-0.13, 1.017]) rounded(o, paint, 0.951 * a, 0.889, z, 0.033, 0.041, 0.203, 0.016)
    // Faceted wraparound lamp housing, two inset LED strips
    const lamp = [
      p(0.351, 0.897, 2.28),
      p(0.865, 0.934, 2.266),
      p(0.902, 0.769, 2.266),
      p(0.494, 0.757, 2.28),
    ]
    sheet(o, lens, lamp)
    sheet(o, lens, [lamp[1], p(0.951, 0.949, 1.86), p(0.96, 0.79, 1.87), lamp[2]])
    pipe(
      o,
      brake,
      [
        p(0.404, 0.872, 2.291),
        p(0.649, 0.894, 2.289),
        p(0.846, 0.899, 2.282),
        p(0.853, 0.802, 2.28),
        p(0.554, 0.794, 2.294),
      ],
      0.016,
    )
    pipe(o, brake, [p(0.882, 0.899, 2.26), p(0.928, 0.9, 2.072), p(0.952, 0.91, 1.89)], 0.014)
    pipe(o, white, [p(0.51, 0.843, 2.296), p(0.659, 0.845, 2.29)], 0.01)
    flares.push(glow(o, V(0.717 * a, 0.844, 2.314), '#ff1510', 0.88, 0.45, 0.34))
    rounded(o, red, 0.726 * a, 0.392, 2.292, 0.216, 0.043, 0.017, 0.008)
    rounded(o, trim, 0.66 * a, 0.247, 2.254, 0.28, 0.112, 0.065, 0.029)
    rounded(o, rim, 0.66 * a, 0.248, 2.288, 0.226, 0.087, 0.032, 0.015)
    rounded(o, black, 0.66 * a, 0.248, 2.306, 0.195, 0.061, 0.015, 0.007)
    rounded(o, white, 0.64 * a, 0.723, -2.251, 0.394, 0.113, 0.039, 0.019)
  }
  rounded(o, trim, 0, 0.659, 2.273, 0.713, 0.195, 0.044, 0.021)
  panel(o, plateTex('34 TKS 34'), 0.646, 0.146, V(0, 0.659, 2.299), 0, true)
  panel(o, check, 1.72, 0.088, V(0, 0.963, 2.275), 0, true)
  pipe(
    o,
    rim,
    [
      [-0.48, 0.758, 2.286],
      [0, 0.786, 2.293],
      [0.48, 0.758, 2.286],
    ],
    0.009,
  )
  const badge = add(o, new T.TorusGeometry(0.048, 0.011, 6, 4), rim, 0, 0.849, 2.29)
  badge.scale.x = 1.4
  rounded(o, brake, 0, 1.156, 1.603, 0.39, 0.022, 0.028, 0.009)
  rounded(o, trim, 0, 1.55, 0.098, 0.86, 0.065, 0.389, 0.03)
  rounded(
    o,
    matte('#ffbc06', { emissive: '#eb7400', emissiveIntensity: 0.36 }),
    0,
    1.674,
    0.097,
    0.8,
    0.249,
    0.342,
    0.049,
  )
  const roof = canvas(512, 152, (c) => {
    c.fillStyle = '#ffc421'
    c.fillRect(0, 0, 512, 152)
    c.fillStyle = '#13121a'
    c.textAlign = 'center'
    c.font = '900 131px Arial'
    c.fillText('TAKSİ', 256, 127, 463)
  })
  for (let a of [1, -1])
    panel(o, roof, 0.723, 0.206, V(0, 1.674, 0.097 + a * 0.172), a > 0 ? 0 : Math.PI, true)
  root.traverse((m) => {
    if (m.isMesh && !m.material.transparent) {
      m.castShadow = true
      m.layers.enable(1)
    }
  })
  scene.add(root)
  return { root, body: o, wheels, brake, flares }
}
export function trafficCar(color, suv) {
  const o = new T.Group(),
    paint = matte(color, { roughness: 0.29, metalness: 0.36 })
  const glass = matte('#273047', { metalness: 0.42, roughness: 0.18, envMapIntensity: 1.28 })
  shadow(o)
  rounded(o, paint, 0, 0.645, 0, 1.88, 0.817, 4.42, 0.196)
  rounded(o, paint, 0, 1.185, suv ? 0.369 : 0.165, 1.646, suv ? 0.99 : 0.724, suv ? 3.37 : 2.68, 0.306)
  rounded(o, glass, 0, 1.231, suv ? 0.37 : 0.157, 1.656, suv ? 0.735 : 0.512, suv ? 3.394 : 2.72, 0.21)
  rounded(o, trim, 0, 0.327, 0, 1.842, 0.208, 4.435, 0.087)
  for (let a of [1, -1]) {
    for (let z of [-1.4, 1.4]) wheel(o, 0.85 * a, z, false)
    box(o, trim, 0.83 * a, 1.23, 0, 0.032, 0.47, 0.131)
    box(o, paint, 0.936 * a, 1.066, -0.847, 0.276, 0.135, 0.182)
    rounded(o, red, 0.669 * a, 0.842, 2.197, 0.445, 0.138, 0.079, 0.038)
    box(o, white, 0.59 * a, 0.841, 2.241, 0.145, 0.028, 0.01)
    box(o, red, 0.72 * a, 0.405, 2.197, 0.18, 0.047, 0.09)
    box(o, white, 0.643 * a, 0.766, -2.21, 0.463, 0.133, 0.051)
    glow(o, V(0.677 * a, 0.842, 2.25), '#ff2323', 1.23, 0.58, 0.65)
    glow(o, V(0.64 * a, 0.77, -2.26), '#ffda98', 2, 1.12, 0.86)
  }
  box(o, trim, 0, 0.639, -2.211, 0.803, 0.328, 0.045)
  box(o, trim, 0, 0.606, 2.216, 0.55, 0.152, 0.02)
  box(o, white, 0, 0.606, 2.229, 0.485, 0.123, 0.018)
  box(o, rim, 0, 0.796, 2.216, 0.64, 0.035, 0.017)
  box(o, red, 0, suv ? 1.473 : 1.375, suv ? 2.065 : 1.535, 0.38, 0.033, 0.038)
  if (suv) box(o, trim, 0, 1.59, 1.991, 1.56, 0.047, 0.308)
  o.traverse((m) => {
    if (m.isMesh && !m.material.transparent) {
      m.castShadow = true
      m.layers.enable(1)
    }
  })
  scene.add(o)
  return o
}
