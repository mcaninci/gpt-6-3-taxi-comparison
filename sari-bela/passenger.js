import { pose, curb, roadAt } from './route.js'
import { T, scene, add, matte, box, clamp, V } from './common.js'

function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
export function passenger(car) {
  const person = group(scene)
  const jacket = matte('#1b5861'),
    pants = matte('#262339'),
    skin = matte('#c8885c'),
    hair = matte('#30202b')
  const shoe = matte('#442f2f'),
    sole = matte('#ddd0b9'),
    pack = matte('#b66534')
  const blob = (o, m, x, y, z, w, h, d) => {
    const p = add(o, new T.SphereGeometry(1, 12, 9), m, x, y, z)
    p.scale.set(w, h, d)
    return p
  }
  const body = group(person, 0, 0.85)
  blob(body, jacket, 0, 0.28, 0, 0.223, 0.366, 0.146)
  blob(body, pants, 0, 0.011, 0, 0.187, 0.115, 0.125)
  blob(body, jacket, 0, 0.488, 0, 0.232, 0.135, 0.142)
  blob(body, skin, 0, 0.617, 0, 0.08, 0.098, 0.08)
  blob(body, skin, 0, 0.76, -0.019, 0.132, 0.167, 0.142)
  blob(body, skin, 0, 0.743, -0.151, 0.031, 0.036, 0.035)
  blob(body, hair, 0, 0.816, 0.018, 0.144, 0.14, 0.151)
  blob(body, hair, 0, 0.885, -0.056, 0.143, 0.086, 0.116)
  blob(body, pack, 0, 0.296, 0.148, 0.175, 0.248, 0.104)
  box(body, shoe, 0, 0.256, 0.24, 0.21, 0.033, 0.027)
  const legs = [],
    arms = [],
    shins = []
  for (let a of [-1, 1]) {
    blob(body, skin, a * 0.13, 0.745, 0, 0.027, 0.037, 0.025)
    blob(body, hair, a * 0.05, 0.779, -0.154, 0.014, 0.014, 0.01)
    const arm = group(body, a * 0.204, 0.501)
    arm.rotation.z = a * 0.11
    blob(arm, jacket, 0, -0.13, 0, 0.078, 0.196, 0.083)
    blob(arm, jacket, 0, -0.378, -0.045, 0.065, 0.185, 0.068).rotation.x = 0.27
    blob(arm, skin, 0, -0.55, -0.098, 0.052, 0.076, 0.05)
    arms.push(arm)
    const leg = group(body, a * 0.099, 0.02)
    blob(leg, pants, 0, -0.2, 0, 0.093, 0.275, 0.106)
    const shin = group(leg, 0, -0.406)
    blob(shin, pants, 0, -0.194, 0, 0.072, 0.255, 0.081)
    blob(shin, shoe, 0, -0.387, -0.043, 0.088, 0.074, 0.149)
    blob(shin, sole, 0, -0.436, -0.043, 0.091, 0.023, 0.15)
    legs.push(leg)
    shins.push(shin)
  }
  const door = group(car.root)
  const gold = matte('#ffba00'),
    frame = matte('#201f28'),
    window = matte('#324055', { roughness: 0.2, metalness: 0.5 })
  box(door, gold, 0, 0.668, 0.509, 0.085, 0.701, 1.018)
  box(door, window, 0, 1.218, 0.458, 0.045, 0.381, 0.916)
  for (let z of [0, 0.93]) box(door, frame, 0, 1.206, z, 0.062, 0.421, 0.042)
  box(door, gold, 0, 1.419, 0.46, 0.08, 0.036, 0.97)
  box(door, frame, 0, 0.786, 0.515, 0.094, 0.061, 1)
  box(door, frame, 0, 0.911, 0.802, 0.109, 0.04, 0.176)
  for (let obj of [door, person])
    obj.traverse((o) => {
      o.castShadow = true
      o.layers.enable(1)
    })
  function hide() {
    person.visible = door.visible = false
  }
  hide()
  const colors = ['#187c79', '#ae503b', '#2a5171', '#8c4c66', '#ca8c38']
  arms[0].name = 'wave'
  legs[0].name = 'left'
  legs[1].name = 'right'
  const waiting = Array.from({ length: 7 }, () => {
    const human = person.clone()
    const coat = jacket.clone()
    human.traverse((o) => {
      if (o.material === jacket) o.material = coat
    })
    scene.add(human)
    const arm = human.getObjectByName('wave')
    return { human, coat, arm, left: human.getObjectByName('left'), right: human.getObjectByName('right') }
  })
  function update(g, mode, time, items) {
    hide()
    waiting.forEach(({ human, coat, arm, left, right }, i) => {
      const item = items[i]
      human.visible = !!item
      if (!item) return
      const { r, at } = item
      const leaving = r.used ? r.wait / 2.6 : 0
      coat.color.set(colors[(r.stop.id + r.serial) % colors.length])
      pose(human, at + leaving * 4, curb + leaving * 0.36, leaving ? 0 : -1.86, 0.15)
      arm.rotation.z = leaving ? -0.14 : -2.27 + Math.sin(time * 3.1 + i) * 0.24
      left.rotation.x = leaving ? 0.37 * Math.sin(27 * leaving) : 0
      right.rotation.x = -left.rotation.x
    })
    if (mode !== 'exit' && mode !== 'board') return
    const entering = mode === 'board'
    const t = entering ? 1 - g.anim : g.anim
    const r = g.ride.r
    jacket.color.set(colors[(r.stop.id + r.serial) % colors.length])
    const step = clamp((t - 0.085) / 0.89, 0, 1)
    const wave = Math.sin(step * Math.PI * 8)
    door.visible = t < 0.8
    person.visible = t > 0.09
    door.position.set(0.93, 0, 0.143)
    door.rotation.y = 1.16 * clamp(Math.min(t / 0.15, (0.8 - t) / 0.23), 0, 1)
    const from = car.root.localToWorld(V(0.75, 0.025, 1.28))
    const to = roadAt(entering ? g.ride.at : g.d - 1.2, curb).p
    to.y += 0.15
    const edge = car.root.localToWorld(V(1.59, 0.03, 1.42))
    person.position.copy(step < 0.23 ? from.lerp(edge, step / 0.23) : edge.lerp(to, (step - 0.23) / 0.77))
    person.rotation.set(0, roadAt(g.d).angle + (entering ? 1 : -1) * 1.4, 0)
    body.position.y = 0.85 + 0.042 * Math.abs(wave) - 0.23 * clamp(1 - step * 6, 0, 1)
    body.rotation.x = -0.23 * clamp(1 - step * 6, 0, 1)
    for (let i = 0; i < 2; i++) {
      const stride = i ? wave : -wave
      legs[i].rotation.x = 0.347 * stride
      arms[i].rotation.x = -0.35 * stride
      shins[i].rotation.x = -0.31 * Math.max(0, Math.cos(step * Math.PI * 8) * (i ? 1 : -1))
    }
  }
  return { hide, update }
}
