import { passenger } from './passenger.js'
import { T, V, scene, at, X, Y, align, slope, yaw, goal, clamp, damp } from './common.js'
import { setupSky, key, sea } from './sky.js'
import { reflect, buildRoad, destination, mirror } from './road.js'
import { city, animateCity } from './city.js'
import { taxi, trafficCar, backlight } from './cars.js'
import { el, hud, dialog } from './ui.js'
import { unlock, toggle, crash, sound } from './audio.js'
const renderer = new T.WebGLRenderer({
  canvas: el('view'),
  antialias: true,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const camera = new T.PerspectiveCamera(57, 1, 0.12, 2450)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio, Math.sqrt(2900000 / (innerWidth * innerHeight))))
  renderer.setSize(innerWidth, innerHeight, false)
  mirror.setSize(Math.round(innerWidth * 0.52), Math.round(innerHeight * 0.52))
}
resize()
addEventListener('resize', resize)
setupSky(renderer)
const water = sea()
buildRoad()
city()
const car = taxi(),
  target = destination(),
  traffic = []
const colors = [
  '#174777',
  '#e5e2df',
  '#ae3529',
  '#344054',
  '#758695',
  '#ddd7c9',
  '#24242c',
  '#88969d',
  '#e6c497',
]
for (let i = 0; i < 25; i++)
  traffic.push({ object: trafficCar(colors[i % colors.length], i % 4 === 1), oncoming: i >= 14 })
const pax = passenger(car)
let g,
  mode,
  keys = new Set(),
  worldTime = 0
function setMode(m) {
  mode = m
  keys.clear()
  dialog(g, mode)
  sound(0, false, false, false, mode !== 'drive')
}
function reset() {
  g = {
    s: 0,
    x: 0,
    v: 0,
    lateral: 0,
    turn: 0,
    camX: 0,
    camYaw: 0,
    camPitch: 0,
    t: 0,
    hit: 0,
    exit: 0,
    hold: 0,
    end: false,
    reverse: 0,
    started: false,
  }
  traffic.forEach((a, i) => {
    a.x = a.oncoming ? -8.6 - (i % 3) * 3.6 : [-3.6, 3.6, 0][i % 3]
    a.s = a.oncoming
      ? 19 + (i - 14) * 40
      : [17, 30, 54, 77, 106, 143, 171, 202, 236, 275, 320, 361, 396, 445][i]
    a.follow = false
    a.speed = a.oncoming ? -[23.5, 20, 18][i % 3] : [17.5, 12.5, 15.4][i % 3]
  })
  target.group.visible = true
  pax.hide()
  setMode('drive')
}
function pause() {
  if (mode === 'drive') setMode('pause')
  else if (mode === 'pause') setMode('drive')
}
reset()
el('pause').onclick = pause
el('sound').onclick = toggle
el('go').onclick = () => {
  unlock()
  if (mode === 'done') reset()
  else pause()
}
el('again').onclick = reset
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  unlock()
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyM') toggle()
  if (e.code === 'Enter' && mode === 'done') reset()
  if (mode === 'drive') keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  if (mode === 'drive' && g.started) pause()
})
for (let b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    unlock()
    b.setPointerCapture(e.pointerId)
    keys.add(b.dataset.key)
  }
  b.onlostpointercapture = () => keys.delete(b.dataset.key)
}
const down = (...codes) => codes.some((k) => keys.has(k))
function hit(message) {
  if (g.hit <= 0) {
    crash()
    g.hit = 1.1
    g.cause = message
  }
}
function move(dt) {
  const gas = down('ArrowUp', 'KeyW'),
    brake = down('ArrowDown', 'KeyS'),
    hand = down('Space')
  const steer = Number(down('ArrowRight', 'KeyD')) - Number(down('ArrowLeft', 'KeyA'))
  if (gas || brake) g.started = true
  if (g.started) g.t += dt
  g.hit = Math.max(0, g.hit - dt)
  const prev = g.v,
    sign = Math.sign(g.v)
  if (hand) g.v = sign * Math.max(0, Math.abs(g.v) - dt * 17)
  else if (brake) {
    if (g.v > 0) g.v = Math.max(0, g.v - dt * 12.5)
    else if (g.s > 0 && g.s < goal - 16) {
      g.reverse += dt
      if (g.reverse > 0.43) g.v = Math.max(-6, g.v - dt * 4.5)
    }
  } else if (gas) g.v = Math.min(43, g.v + dt * (g.v < 0 ? 10 : 7.4 - 0.125 * g.v))
  else g.v = sign * Math.max(0, Math.abs(g.v) - dt * (0.73 + 0.0018 * g.v * g.v))
  if (!brake) g.reverse = 0
  g.lateral = damp(g.lateral, steer * clamp(g.v * 0.44, -3.8, 7.3) * (hand ? 1.26 : 1), hand ? 3.7 : 7.8, dt)
  if (Math.abs(g.v) < 0.05) g.lateral = 0
  g.x += dt * g.lateral
  g.s += dt * g.v * Math.cos(yaw(g.s))
  if (g.s <= 0 && g.v < 0) {
    g.s = 0
    g.v = 0
    g.lateral = 0
  }
  if (g.s > goal + 12) {
    g.s = goal + 12
    g.v = 0
    g.lateral = 0
  }
  if (Math.abs(g.x) > 4.85) {
    if (Math.abs(g.lateral) > 0.62 && g.hit <= 0) {
      g.v *= 0.73
      hit('Bariyere çarptın')
    }
    g.x = clamp(g.x, -4.85, 4.85)
    g.lateral *= -0.13
  }
  for (let a of traffic) {
    if (a.oncoming || g.started) a.s += a.speed * dt
    if (a.oncoming && a.s < g.s - 45) a.s += 455
    if (!a.oncoming) {
      if (a.s < g.s - 62) a.s += 495
      if (a.s > g.s + 469) a.s -= 505
      const ds = a.s - g.s,
        dx = a.x - g.x
      if (Math.abs(dx) > 2.03 || ds > 14 || ds < 0) a.follow = false
      if (a.follow && ds > 0 && Math.abs(dx) < 1.96)
        g.v = Math.min(g.v, a.speed + clamp((ds - 7) * 1.2, -3, 5))
      if (Math.abs(ds) < 4.58 && Math.abs(dx) < 1.91) {
        if ((Math.abs(ds) > 4.28 || (Math.abs(g.x) > Math.abs(a.x) && Math.abs(a.x) > 3)) && ds > 0) {
          const impact = g.v - a.speed > 2.8
          if (impact) hit('Trafiğe dikkat')
          a.follow = true
          g.v = Math.min(g.v, a.speed * (impact ? 0.67 : 1))
          g.s = a.s - 4.59
        } else if (ds < -4.28 || (Math.abs(g.x) > Math.abs(a.x) && Math.abs(a.x) > 3)) {
          a.s = g.s - 4.61
        } else {
          g.x = a.x - Math.sign(dx || 1) * 1.93
          g.lateral = 0
          if (g.hit <= 0) {
            g.v *= 0.74
            hit('Trafiğe dikkat')
          }
        }
      }
    }
  }
  g.x = clamp(g.x, -4.85, 4.85)
  g.turn = damp(g.turn, Math.atan2(g.lateral, Math.max(10, Math.abs(g.v))) * (hand ? 1 : 0.69), 8, dt)
  car.body.rotation.z = damp(car.body.rotation.z, -g.turn * 0.11, 7, dt)
  car.body.rotation.x = damp(car.body.rotation.x, clamp(((g.v - prev) / dt) * 0.002, -0.037, 0.024), 6, dt)
  car.wheels.forEach((w) => (w.rotation.x -= (dt * g.v) / 0.33))
  const lit = hand || brake
  car.brake.color.set(lit ? '#ff8366' : '#ff3221')
  car.flares.forEach((f) => (f.material.opacity = lit ? 1.35 : 0.41))
  g.hold = g.s >= goal - 16 && Math.abs(g.v) < 0.15 && (!gas || hand || brake) ? g.hold + dt : 0
  if (g.hold > 0.52) {
    g.end = true
    g.v = 0
    g.turn = 0
    target.group.visible = false
    setMode('exit')
  }
}
function draw(dt) {
  const { s, x, v } = g
  const exit = clamp(g.exit / 2.65, 0, 1),
    slow = exit * exit * (3 - 2 * exit)
  align(car.root, s, x, 0, -g.turn)
  for (let a of traffic) {
    align(a.object, a.s, a.x)
    if (a.oncoming) a.object.rotateY(Math.PI)
    a.object.visible =
      (!g.end || a.s > s + 8 || a.oncoming) &&
      (a.s >= g.s - 2.5 || Math.abs(a.x - x) > 2.1) &&
      a.s > g.s - 12 &&
      a.s < g.s + 465 &&
      a.s < 1880
  }
  if (g.end) pax.exit(g)
  target.marker.visible = s > goal - 250
  target.marker.position.y = Y(goal + 16) + 4.37 + 0.29 * Math.sin(worldTime * 3)
  target.marker.scale.setScalar(clamp((goal + 20 - s) * 0.068, 1.78, 13))
  target.marker.scale.y *= 1.2
  g.camX = damp(g.camX, x, 6, dt)
  g.camYaw = damp(g.camYaw, yaw(s + 5), 5.6, dt)
  g.camPitch = damp(g.camPitch, slope(s), 5.8, dt)
  const angle = g.camYaw + slow * (x > 2.15 ? -0.54 : 0.54)
  const length = 7.44 + 0.016 * v + Math.max(0, 1.28 - camera.aspect) * 4 + slow * 1.55
  let shake = Math.max(0, g.hit - 0.84) * 0.185 * Math.sin(worldTime * 90)
  camera.position.set(
    X(s) + g.camX + Math.sin(angle) * length,
    Y(s) + 2.82 - length * g.camPitch + shake + 0.69 * slow,
    -s + Math.cos(angle) * length,
  )
  camera.rotation.set(-0.127 + g.camPitch - 0.115 * slow, angle - g.turn * 0.14, -0.046 * g.turn, 'YXZ')
  camera.fov = damp(camera.fov, 57 + Math.abs(v) * 0.13, 4, dt)
  camera.updateProjectionMatrix()
  key.target.position.copy(at(s + 19))
  key.position.copy(key.target.position).add(V(53, 46, -82))
  water.material.uniforms.t.value = worldTime
  animateCity(worldTime)
  backlight(renderer, car, camera)
  reflect(renderer, camera, g.s)
  renderer.render(scene, camera)
  hud(g)
}
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (mode === 'drive' || mode === 'exit') {
    worldTime += dt
    const count = Math.ceil(dt * 100)
    for (let i = 0; i < count && mode === 'drive'; i++) move(dt / count)
    if (mode === 'exit') {
      g.exit += dt
      if (g.exit > 2.75) setMode('done')
    }
    sound(g.v, down('KeyW', 'ArrowUp'), down('Space'), down('KeyH'), mode !== 'drive')
    draw(dt)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
