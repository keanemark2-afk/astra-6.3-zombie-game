import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

export async function motel(page) {
  await page.setViewportSize({ width: 1152, height: 648 })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('[data-action=start]').click()
  await page.waitForFunction(() => window.inspectGame().game.time > 0 && window.inspectGame().sound.shots)
  await page.keyboard.press('p')
  await page.waitForSelector('[data-mode=pause]')
  const views = await page.evaluate(() => {
    const { game: g, view, hud, sound } = window.inspectGame()
    const shots = sound.shots
    const peaks = shots.map((shot) =>
      shot.getChannelData(0).reduce((peak, v) => Math.max(peak, Math.abs(v)), 0),
    )
    const sheet = document.createElement('canvas')
    sheet.width = innerWidth
    sheet.height = innerHeight
    const ctx = sheet.getContext('2d')
    const images = {}
    function snap(name, yaw = 0, pitch = 0) {
      Object.assign(g.player, { yaw, pitch })
      view.draw(g, 0, [])
      hud.draw(g, view.cam, [], 0, false, false)
      ctx.drawImage(view.renderer.domElement, 0, 0, innerWidth, innerHeight)
      ctx.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
      images[name] = sheet.toDataURL('image/jpeg', 0.94).split(',')[1]
    }
    const route = []
    function move(dx, dz) {
      const n = Math.ceil(Math.hypot(dx, dz) / 0.07)
      for (let i = 0; i < n; i++) {
        for (const door of g.panels) door.update(1 / 90, g.player, g.enemies)
        g.arena.slide(g.player, dx / n, dz / n, 0.34)
      }
      route.push([g.player.x, g.player.y, g.player.z].map((x) => +x.toFixed(2)))
    }
    snap('courtyard')
    g.enemies = []
    g.queue = []
    hud.reset(false)
    move(0, -21)
    snap('facade', 0, 0.18)
    move(0, -8.1)
    snap('steps', 0, 0.38)
    move(0, -5.6)
    snap('landing', -0.5, 0)
    move(2.5, 0)
    move(0, 7.35)
    snap('walkway', Math.PI / 2, 0)
    move(-7.55, 0)
    move(0, -4)
    snap('suite', -0.38, -0.11)
    move(0, 4)
    move(7.55, 0)
    move(0, -7.35)
    move(2.5, 0)
    snap('return-flight', Math.PI, 0.35)
    move(0, 7.45)
    move(-5, 0)
    snap('terrace', Math.PI, -0.25)
    move(-5, -4)
    snap('roof', -1.98, -0.12)
    const tick = (dash = false) => g.tick(1 / 90, { forward: 0, strafe: 0, dash })
    const step = (n) => {
      for (let i = 0; i < n; i++) tick()
    }
    step(150)
    Object.assign(g.player, { x: -10.48, y: 0, z: -14.67 })
    snap('doors', 0, 0.04)
    Object.assign(g.player, { x: -8.5, z: -14.13 })
    snap('ladder', 0, 0.61)
    g.player.z = -15.56
    tick(true)
    step(174)
    const up = g.player.y
    snap('ladder-top', Math.PI, -0.73)
    Object.assign(g.player, { x: 21.75, z: -21.86 })
    snap('jump', Math.PI, -0.43)
    tick(true)
    step(36)
    snap('midair', Math.PI, -0.62)
    const air = g.player.y
    step(40)
    const landing = g.player.z
    snap('jump-back', 0, -0.5)
    Object.assign(g.player, { x: 21.68, z: -8.75 })
    tick(true)
    step(170)
    g.events = []
    return { images, route, peaks, up, air, landing, down: g.player.y }
  })
  for (const [name, data] of Object.entries(views.images))
    await writeFile('.test/' + name + '.jpg', Buffer.from(data, 'base64'))
  console.log('Motel traversal', views.route, views.peaks)
  assert.equal(views.up, 6.8)
  assert.ok(views.air > 8.3 && views.landing > -16.5)
  assert.equal(views.down, 0)
  assert.equal(views.peaks.length, 31)
  assert.ok(views.peaks.every((p) => p > 0.2 && p < 1))
  // Check the real bindings as well as the fixed-step route above.
  await page.keyboard.press('p')
  await page.waitForSelector('[data-mode=play]')
  await page.keyboard.press('e')
  await page.waitForFunction(() => {
    const g = window.inspectGame().game
    return !g.trip && g.player.y === 6.8
  })
  await page.evaluate(() => Object.assign(window.inspectGame().game.player, { x: 21.75, z: -14.9 }))
  await page.keyboard.press('Space')
  await page.waitForFunction(() => {
    const g = window.inspectGame().game
    return !g.trip && g.player.y === 6.8 && g.player.z < -19
  })
  assert.deepEqual(
    views.route.map((p) => p[1]),
    [0, 0.408, 3.4, 3.4, 3.4, 3.4, 3.4, 3.4, 3.4, 3.4, 3.4, 6.8, 6.8, 6.8].map((y) => +y.toFixed(2)),
  )
}
