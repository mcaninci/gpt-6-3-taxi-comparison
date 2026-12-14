import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  timeout: 18000,
  args: ['--enable-unsafe-swiftshader', '--no-first-run', '--disable-extensions'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  let errors = []
  page.on('pageerror', (err) => console.error(err))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 400))
  })
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const real = AudioContext
    window.AudioContext = class extends real {
      constructor() {
        super()
        window.ac = this
        window.probe = this.createAnalyser()
      }
      createGain() {
        const g = super.createGain()
        if (!window.observed) {
          g.connect(window.probe)
          window.observed = true
        }
        return g
      }
    }
    window.volume = () => {
      const a = new Float32Array(probe.fftSize)
      probe.getFloatTimeDomainData(a)
      return Math.max(...a.map(Math.abs))
    }
  })
  await page.goto('http://127.0.0.1:5187')
  await page.waitForTimeout(1700)
  const snap = (name) => page.screenshot({ path: 'qa/' + name + '.jpg', quality: 94 })
  await snap('start')
  const down = (k) => page.keyboard.down(k),
    up = (k) => page.keyboard.up(k)
  await down('ArrowUp')
  const run = page.evaluate(
    () =>
      new Promise((r) => {
        let start = performance.now(),
          total = 0
        function loop(now) {
          total++
          if (now - start > 6000)
            r([(total * 1000) / (now - start), document.querySelector('#speed').innerText])
          else requestAnimationFrame(loop)
        }
        requestAnimationFrame(loop)
      }),
  )
  await page.waitForTimeout(900)
  let engine = await page.evaluate(() => volume())
  await down('h')
  await page.waitForTimeout(380)
  let horn = await page.evaluate(() => volume())
  await up('h')
  await page.keyboard.press('m')
  await page.waitForTimeout(400)
  let mute = await page.evaluate(() => volume())
  console.log({ engine, horn, mute })
  assert(engine > 0 && horn > engine && mute < 0.001)
  await page.keyboard.press('m')
  await down('a')
  await page.waitForTimeout(400)
  await up('a')
  await snap('drive')
  console.log('fps, speed', await run)
  await up('ArrowUp')
  await down('Space')
  await page.waitForTimeout(2200)
  await up('Space')
  assert.equal(await page.locator('#speed').innerText(), '0')
  console.log('stopped', await page.locator('#speed').innerText())
  await page.click('#pause')
  await page.click('#again')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(320)
  await snap('laptop')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(570)
  await snap('portrait')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
