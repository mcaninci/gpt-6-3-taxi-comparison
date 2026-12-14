import * as T from 'three'
export { T }
export const scene = new T.Scene(),
  V = (x, y, z) => new T.Vector3(x, y, z),
  C = (c) => new T.Color(c)
export const clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp,
  damp = T.MathUtils.damp
let seed = 1249
export const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const rand = (a, b) => mix(a, b, random()),
  pick = (a) => a[Math.floor(random() * a.length)]

// Integrate eased road gradients to keep road, camera and wheel alignment continuous.
function ramp(s, a, b) {
  const t = clamp((s - a) / (b - a), 0, 1)
  return (b - a) * (t * t * t - 0.5 * t * t * t * t) + Math.max(s - b, 0)
}
export const X = (s) =>
  -0.225 * ramp(s, 22, 153) +
  0.57 * ramp(s, 1120, 1350) -
  0.53 * ramp(s, 1390, 1590) +
  0.185 * ramp(s, 1740, 1796)
export const Y = (s) =>
  7 +
  0.038 * s +
  0.038 * ramp(-s, 20, 76) -
  0.038 * ramp(s, 138, 540) -
  0.045 * ramp(s, 735, 1170) +
  0.045 * ramp(s, 1170, 1430)
export const yaw = (s) => -Math.atan((X(s + 0.1) - X(s - 0.1)) * 5)
export const slope = (s) => Math.atan((Y(s + 0.2) - Y(s - 0.2)) * 2.5 * Math.cos(yaw(s)))
export const at = (s, x = 0, h = 0) => V(X(s) + x, Y(s) + h, -s)
export function align(o, s, x = 0, h = 0, angle = 0) {
  o.position.copy(at(s, x, h))
  o.rotation.set(slope(s), yaw(s) + angle, 0, 'YXZ')
  return o
}
export function canvas(w, h, draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export const basic = (color, opts = {}) => new T.MeshBasicMaterial({ color, ...opts })
export const matte = (color, opts = {}) => new T.MeshStandardMaterial({ color, ...opts })
export function add(root, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  root.add(m)
  return m
}
const unitBox = new T.BoxGeometry(),
  cyl = new T.CylinderGeometry(1, 1, 1, 8),
  ball = new T.SphereGeometry(1, 12, 8),
  cone = new T.ConeGeometry(1, 1, 9),
  bush = new T.DodecahedronGeometry(1, 0)
export const box = (o, m, x, y, z, w, h, d) => {
  const b = add(o, unitBox, m, x, y, z)
  b.scale.set(w, h, d)
  return b
}
export function panel(root, tex, w, h, pos, angle = 0, lit = false) {
  const m = (lit ? basic : matte)(0xffffff, {
    map: tex,
    side: T.DoubleSide,
    transparent: true,
    alphaTest: 0.25,
  })
  const p = add(root, new T.PlaneGeometry(w, h), m)
  p.position.copy(pos)
  p.rotation.y = angle
  return p
}
const solid = new T.MeshLambertMaterial(),
  unlit = basic(0xffffff)
const up = V(0, 1, 0),
  matrix = new T.Matrix4(),
  quat = new T.Quaternion(),
  color = new T.Color()
export class Batch {
  constructor() {
    this.groups = new Map()
  }
  push(form, c, p, w, h, d, q) {
    const mat = typeof c === 'string' && c.startsWith('!') ? unlit : solid
    const geom = { box: unitBox, rod: cyl, ball, cone, bush }[form]
    const id = geom.id + '-' + mat.id
    if (!this.groups.has(id)) this.groups.set(id, { geom, mat, points: [], colors: [] })
    let { points, colors } = this.groups.get(id)
    if (typeof q === 'number') quat.setFromAxisAngle(up, q)
    else if (q) quat.copy(q)
    else quat.identity()
    matrix.compose(p, quat, V(w, h, d))
    points.push(...matrix.elements)
    color.set(mat === solid ? c : c.slice(1))
    colors.push(color.r, color.g, color.b)
  }
  block(c, p, w, h, d, a = 0) {
    this.push('box', c, p, w, h, d, a)
  }
  pole(c, a, b, r, square = false, d = r) {
    const dif = b.clone().sub(a),
      l = dif.length()
    const q = new T.Quaternion()
    if (square) q.setFromEuler(new T.Euler(-Math.acos(dif.y / l), Math.atan2(-dif.x, -dif.z), 0, 'YXZ'))
    else q.setFromUnitVectors(up, dif.normalize())
    this.push(square ? 'box' : 'rod', c, a.clone().lerp(b, 0.5), r, l, d, q)
  }
  finish(shadow = true, reflect = true) {
    for (let { geom, mat, points, colors } of this.groups.values()) {
      let mesh = new T.InstancedMesh(geom, mat, points.length / 16)
      mesh.instanceMatrix.array.set(points)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(colors), 3)
      mesh.castShadow = mesh.receiveShadow = shadow && mat === solid
      if (reflect) mesh.layers.enable(1)
      scene.add(mesh)
    }
    this.groups.clear()
  }
}
let glowMap
const makeGlowMap = () =>
  canvas(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (let [t, v] of [
      [0, 1],
      [0.08, 0.65],
      [0.27, 0.19],
      [0.6, 0.055],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
export function glow(root, p, c, w, h = w, strength = 0.7) {
  const m = new T.SpriteMaterial({
    map: (glowMap ??= makeGlowMap()),
    color: c,
    transparent: true,
    opacity: strength,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  let o = new T.Sprite(m)
  o.position.copy(p)
  o.scale.set(w, h, 1)
  root.add(o)
  return o
}
