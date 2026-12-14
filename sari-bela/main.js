import { passenger } from './passenger.js'
import { T, V, scene, clamp, damp } from './common.js'
import { roadAt, pose, limit, mod, lap } from './route.js'
import { fleet } from './traffic.js'
import { startDispatch, findOffer, supply, nearby, settle, decide, close, arrival } from './dispatch.js'
import { setupSky, key, sea } from './sky.js'
import { reflect, buildRoad, parkingZone, mirror } from './road.js'
import { city, animateCity } from './city.js'
import { taxi, backlight } from './cars.js'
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
  pax = passenger(car),
  traffic = fleet()
const bays = [parkingZone(false), parkingZone(false), parkingZone(false)],
  target = parkingZone(true)
const keys = new Set()
let g,
  mode,
  resumeMode,
  worldTime = 0
function setMode(m) {
  mode = m
  keys.clear()
  dialog(g, m)
  sound(0, false, false, false, m !== 'drive')
}
function reset() {
  g = {
    ...startDispatch(),
    d: 0,
    x: 0,
    v: 0,
    lateral: 0,
    turn: 0,
    camX: 0,
    camYaw: 0,
    camPitch: 0,
    hit: 0,
    anim: 0,
    reverse: 0,
    started: false,
  }
  traffic.reset()
  pax.hide()
  setMode('intro')
}
function pause() {
  if (mode === 'intro') return
  if (mode === 'pause') setMode(resumeMode)
  else {
    resumeMode = mode
    setMode('pause')
  }
}
function choose(yes) {
  if (mode !== 'offer' || !decide(g, yes)) return
  g.anim = 0
  setMode(yes ? 'board' : 'drive')
}
function start() {
  unlock()
  if (mode === 'intro') setMode('drive')
}
reset()
el('start').onclick = start
el('pause').onclick = pause
el('sound').onclick = toggle
el('go').onclick = () => {
  unlock()
  pause()
}
el('again').onclick = reset
el('yes').onclick = () => choose(true)
el('no').onclick = () => choose(false)
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code))
    e.preventDefault()
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  unlock()
  if (e.code === 'KeyM') {
    toggle()
    return
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    pause()
    return
  }
  if (mode === 'intro' && ['Enter', 'Space', 'KeyW', 'ArrowUp'].includes(e.code)) start()
  if (e.code === 'KeyE' || e.code === 'KeyR') {
    choose(e.code === 'KeyE')
    return
  }
  if (e.code === 'Enter' && mode === 'pause') {
    pause()
    return
  }
  if (mode === 'drive') keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  if (mode !== 'intro' && mode !== 'pause' && g.started) pause()
})
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    if (mode !== 'drive') return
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
  if (g.ride) g.t += dt
  g.hit = Math.max(0, g.hit - dt)
  const prev = g.v,
    sign = Math.sign(g.v)
  if (hand) g.v = sign * Math.max(0, Math.abs(g.v) - dt * 17)
  else if (brake) {
    if (g.v > 0) g.v = Math.max(0, g.v - dt * 12.5)
    else {
      g.reverse += dt
      if (g.reverse > 0.43) g.v = Math.max(-6, g.v - dt * 4.5)
    }
  } else if (gas) g.v = Math.min(43, g.v + dt * (g.v < 0 ? 10 : 7.4 - 0.125 * g.v))
  else g.v = sign * Math.max(0, Math.abs(g.v) - dt * (0.73 + 0.0018 * g.v * g.v))
  if (!brake) g.reverse = 0
  g.lateral = damp(g.lateral, steer * clamp(g.v * 0.44, -3.8, 7.3) * (hand ? 1.26 : 1), hand ? 3.7 : 7.8, dt)
  if (Math.abs(g.v) < 0.05) g.lateral = 0
  g.x += dt * g.lateral

  const limitSpeed = limit(g.d)
  g.v = clamp(g.v, -limitSpeed, limitSpeed)
  g.d += dt * g.v
  if (Math.abs(g.x) > 4.85) {
    if (Math.abs(g.lateral) > 0.62 && g.hit <= 0) {
      g.v *= 0.73
      hit('Bariyere çarptın')
    }
    g.x = clamp(g.x, -4.85, 4.85)
    g.lateral *= -0.13
  }
  traffic.move(g, dt, hit)
  g.x = clamp(g.x, -4.85, 4.85)
  g.turn = damp(g.turn, Math.atan2(g.lateral, Math.max(10, Math.abs(g.v))) * (hand ? 1 : 0.69), 8, dt)
  car.body.rotation.z = damp(car.body.rotation.z, -g.turn * 0.11, 7, dt)
  car.body.rotation.x = damp(car.body.rotation.x, clamp(((g.v - prev) / dt) * 0.002, -0.037, 0.024), 6, dt)
  car.wheels.forEach((w) => (w.rotation.x -= (dt * g.v) / 0.33))
  const lit = hand || brake
  car.brake.color.set(lit ? '#ff8366' : '#ff3221')
  car.flares.forEach((f) => (f.material.opacity = lit ? 1.35 : 0.41))

  const stopped = g.v === 0 && (!gas || hand || brake)
  if (stopped && g.ride && close(g, arrival(g))) {
    g.hold += dt
    if (g.hold > 0.32) {
      g.turn = 0
      g.anim = 0
      setMode('exit')
    }
  } else if (stopped && !g.ride && !(g.flash?.paid && g.flash.left > 1.1)) {
    g.hold += dt
    if (g.hold > 0.17 && findOffer(g)) {
      g.turn = 0
      setMode('offer')
    }
  } else g.hold = 0
}
function tick(dt) {
  if (mode === 'pause') return
  worldTime += dt
  if (mode === 'intro') {
    traffic.move(g, dt, hit)
    return
  }
  supply(g, dt)
  if (mode === 'drive') move(dt)
  else {
    traffic.move(g, dt, hit)
    if (mode === 'board' || mode === 'exit') {
      g.anim = Math.min(1, g.anim + dt / (mode === 'board' ? 1.75 : 2.16))
      if (g.anim >= 1) {
        if (mode === 'exit') settle(g)
        g.anim = 0
        setMode('drive')
      }
    }
  }
}
function draw(dt) {
  const { d, x, v } = g
  const slow = Math.sin(g.anim * Math.PI) ** 2
  const f = pose(car.root, d, x, g.turn)
  traffic.draw(g)
  const options = nearby(g)
  const local = options.filter((e) => e.delta < 245).slice(0, 3)
  const visible = (mode === 'drive' || mode === 'intro') && !g.ride
  bays.forEach((bay, i) => bay(visible && local[i]?.r.stop))
  target(mode === 'drive' && g.ride?.r.target)
  const people = local.filter((e) => e.delta >= -10)
  if (mode === 'drive' && !g.ride)
    for (const r of g.riders) {
      if (!r.used || r.wait >= 2.6) continue
      const at = g.d + mod(r.stop.d - g.d + lap / 2, lap) - lap / 2
      if (Math.abs(at - g.d) < 25) people.push({ r, at })
    }
  pax.update(g, mode, worldTime, people)
  g.camX = damp(g.camX, x, 6, dt)
  g.camYaw = damp(g.camYaw, roadAt(d + Math.min(5, f.edge * 0.33)).angle, 5.6, dt)
  g.camPitch = damp(g.camPitch, f.grade, 5.8, dt)
  const angle = g.camYaw + slow * 0.41
  const length = 7.44 + 0.016 * v + Math.max(0, 1.28 - camera.aspect) * 4 + slow * 1.55
  const shake = Math.max(0, g.hit - 0.84) * 0.185 * Math.sin(worldTime * 90)
  const p = roadAt(d, g.camX).p
  camera.position.set(
    p.x + Math.sin(angle) * length,
    p.y + 2.82 - length * g.camPitch + shake + 0.69 * slow,
    p.z + Math.cos(angle) * length,
  )
  camera.rotation.set(-0.127 + g.camPitch - 0.115 * slow, angle - g.turn * 0.14, -0.046 * g.turn, 'YXZ')
  camera.fov = damp(camera.fov, 57 + Math.abs(v) * 0.13, 4, dt)
  camera.updateProjectionMatrix()
  key.target.position.copy(roadAt(d + 19).p)
  key.position.copy(key.target.position).add(V(53, 46, -82))
  water.material.uniforms.t.value = worldTime
  animateCity(worldTime)
  backlight(renderer, car, camera)
  reflect(renderer, camera, f)
  renderer.render(scene, camera)
  hud(g, mode, options, camera)
}
let last = performance.now()
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.1)
  last = now
  if (mode !== 'pause') {
    const count = Math.ceil(dt * 100)
    for (let i = 0; i < count; i++) tick(dt / count)
    sound(g.v, down('KeyW', 'ArrowUp'), down('Space'), down('KeyH'), mode !== 'drive')
    draw(dt)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
