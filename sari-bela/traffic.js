import { trafficCar } from './cars.js'
import { clamp } from './common.js'
import { roadAt, lap, arc, north, mod, metres, limit, pose } from './route.js'
const opposite = 2 * metres(north) + arc
const gap = (a, b) => mod(a - b + lap / 2, lap) - lap / 2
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
export function fleet() {
  const cars = Array.from({ length: 92 }, (_, i) => ({ lane: i % 2, right: i % 4 === 1 }))
  const pool = Array.from({ length: 36 }, (_, i) => trafficCar(colors[i % colors.length], i % 4 === 1))
  function reset() {
    cars.forEach((a, i) => {
      if (a.obj) {
        a.obj.visible = false
        pool.push(a.obj)
        a.obj = null
      }
      a.d = (a.lane ? 33 : 17) + (Math.floor(i / 2) * lap) / 46
      a.x = a.lane ? 0 : -3.6
      a.follow = false
    })
  }
  function move(g, dt, hit) {
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i]
      const front = cars[(i + 2) % cars.length]
      const s = roadAt(a.d).s
      // The outside lane is reserved at stops. Traffic uses it on the bridge.
      const blend = clamp(Math.min((s - 209) / 70, (1240 - s) / 70), 0, 1)
      a.x = a.lane ? (a.right ? 3.6 * blend * blend * (3 - 2 * blend) : 0) : -3.6
      const headway = mod(front.d - a.d, lap)
      const speed = Math.min(a.lane ? 15.4 : 17.5, limit(a.d), Math.max(0, (headway - 5) * 1.8))

      if (g.started || Math.abs(gap(a.d, opposite - g.d)) < 720) a.d += speed * dt
      const ds = gap(a.d, g.d),
        dx = a.x - g.x
      if (Math.abs(ds) > 15 || Math.abs(dx) > 2.03 || ds < 0) a.follow = false
      if (Math.abs(ds) > 16) continue
      if (a.follow && ds > 0 && Math.abs(dx) < 1.96 && g.v > 0)
        g.v = Math.min(g.v, Math.max(0, speed + clamp((ds - 7) * 1.2, -3, 5)))
      if (Math.abs(ds) < 4.58 && Math.abs(dx) < 1.91) {
        const outer = Math.abs(g.x) > Math.abs(a.x) && Math.abs(a.x) > 3
        if ((Math.abs(ds) > 4.28 || outer) && ds > 0) {
          const impact = g.v - speed > 2.8
          if (impact) hit('Trafiğe dikkat')
          a.follow = true
          g.v = Math.min(g.v, speed * (impact ? 0.67 : 1))
          g.d += ds - 4.59
        } else if (ds < -4.28 || outer) {
          a.d -= ds + 4.61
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
  function draw(g) {
    for (const a of cars) {
      const ds = gap(a.d, g.d),
        across = gap(a.d, opposite - g.d)
      const near = (ds >= -12 && ds < 465) || (across >= -465 && across < 12)
      const behind = ds < -2.5 && Math.abs(a.x - g.x) < 2.1 && Math.abs(ds) < 14
      if (!near && a.obj) {
        a.obj.visible = false
        pool.push(a.obj)
        a.obj = null
      }
      if (!near) continue
      a.obj ??= pool.pop()
      if (!a.obj) continue
      a.obj.visible = !behind
      pose(a.obj, a.d, a.x)
    }
  }
  for (const o of pool) o.visible = false
  return { reset, move, draw }
}
