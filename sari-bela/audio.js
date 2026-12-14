import { el } from './ui.js'
let ctx,
  master,
  engine,
  filter,
  hornGain,
  skid,
  voices = [],
  muted = false
function volume(node, v, t = 0.04) {
  node.gain.setTargetAtTime(v, ctx.currentTime, t)
}
function gain(target, v = 0) {
  let o = ctx.createGain()
  o.connect(target)
  o.gain.value = v
  return o
}
function osc(hz, type, target) {
  let o = ctx.createOscillator()
  o.type = type
  o.frequency.value = hz
  o.connect(target)
  o.start()
  return o
}
export function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = gain(ctx.destination, muted ? 0 : 0.52)
  engine = gain(master)
  filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.connect(engine)
  for (let i of [1, 2, 3.02, 4.01])
    voices.push(osc(33 * i, i === 1 ? 'triangle' : 'sawtooth', gain(filter, 0.35 / i)))
  hornGain = gain(master)
  for (let f of [377, 474]) osc(f, 'sawtooth', gain(hornGain, 0.16))
  const src = ctx.createBufferSource(),
    buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    a = buf.getChannelData(0)
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  src.buffer = buf
  src.loop = true
  src.start()
  skid = gain(master)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1380
  band.Q.value = 3
  src.connect(band)
  band.connect(skid)
}
export function toggle() {
  unlock()
  muted = !muted
  volume(master, muted ? 0 : 0.52)
  el('sound').setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat')
  el('wave').setAttribute('d', muted ? 'M16 9l6 6M16 15l6-6' : 'M15.5 8.5q3.3 3.5 0 7M18.5 5.5q6.5 6.5 0 13')
}
export function crash() {
  if (!ctx) return
  const g = gain(master, 0.57),
    o = osc(125, 'triangle', g)
  o.frequency.exponentialRampToValueAtTime(25, ctx.currentTime + 0.18)
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
  o.stop(ctx.currentTime + 0.32)
}
export function sound(v, gas, hand, horn, paused) {
  if (!ctx) return
  const rpm = 28 + Math.abs(v) * 1.37 + (Math.abs(v) % 10) * 2.52 + (gas ? 11 : 0)
  voices.forEach((o, i) => o.frequency.setTargetAtTime(rpm * [1, 2, 3.02, 4.01][i], ctx.currentTime, 0.09))
  filter.frequency.setTargetAtTime(183 + 5 * Math.abs(v) + (gas ? 168 : 0), ctx.currentTime, 0.12)
  volume(engine, paused ? 0 : gas ? 0.61 : 0.29)
  volume(skid, hand && Math.abs(v) > 3 && !paused ? 0.45 : 0)
  volume(hornGain, horn && !paused ? 1 : 0, 0.015)
}
