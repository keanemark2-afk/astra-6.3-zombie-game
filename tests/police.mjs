import assert from 'node:assert/strict'

export async function police(page, mobile) {
  if (mobile) await page.setViewportSize({ width: 844, height: 390 })
  const play = page.locator('[data-action=world]')
  if (mobile) await play.tap()
  else await play.click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(requestAnimationFrame)
    window.requestAnimationFrame = () => 0
    const { game: g, hud, view, controls, sound, prefs } = window.inspectGame()
    prefs.muted = false
    g.time = 14
    g.enemies = []
    hud.reset(false)
    const w = g.world,
      p = g.player,
      L = w.here.neighbours
    const x = -148
    Object.assign(p, { x, z: 10, yaw: 0, pitch: -0.11, invuln: 60 })
    const [a, b] = L.people
    for (const [i, m] of [a, b].entries()) {
      const q = { x: x + i * 3, z: 8.62 }
      Object.assign(m, q, { territory: q, goal: q, home: q, wait: 12 })
    }
    L.tick(g, 1 / 90)
    window.advance = (phase) => {
      const police = w.police
      for (let i = 0; i < 1800; i++) {
        g.enemies = []
        g.tick(1 / 90, controls.poll(g, 1 / 90))
        if (phase === 'report' && police.call && police.call.delay < 2) break
        if (phase === 'pursuit' && police.seen && Math.abs(police.units[0].car.x - p.x) < 21) break
        if (
          phase === 'officer' &&
          police.units[0]?.officer &&
          Math.hypot(police.units[0].officer.x - p.x, police.units[0].officer.z - p.z) < 3.7
        )
          break
        if (phase === 'arrest' && police.arrest > 0.51) break
        if (phase === 'release' && !police.active) break
      }
      const u = police.units[0],
        target = phase === 'report' ? b : (u?.officer ?? u?.car)
      if (target) {
        p.yaw = Math.atan2(p.x - target.x, p.z - target.z)
        p.pitch = phase === 'arrest' ? -0.21 : -0.09
      }
      sound.engine(g.vehicle, g)
      const events = g.events.splice(0)
      view.draw(g, 0.055, events)
      hud.draw(g, view.cam, events, 0.055, navigator.maxTouchPoints > 0, false, false, true, true)
      return {
        status: police.phase,
        level: police.level,
        credits: g.shop.credits,
        siren: !!sound.mix.siren,
        officer: !!u?.officer,
        reporting: b.calling,
      }
    }
  })
  if (mobile) {
    await page.locator('[data-input=fists]').tap()
    await page.locator('[data-input=fire]').tap()
  } else await page.keyboard.press('x')
  for (const [name, expected] of [
    ['report', 'Reporting'],
    ['pursuit', 'Pursuit'],
    ['officer', 'Pursuit'],
    ['arrest', 'Arresting'],
    ['release', 'Clear'],
  ]) {
    const state = await page.evaluate((n) => window.advance(n), name)
    console.log(name, state)
    await page.screenshot({
      path: '.test/' + (mobile ? 'mobile-' : '') + 'police-' + name + '.jpg',
      quality: 94,
    })
    assert.equal(state.status, expected)
    assert.equal(state.siren, name === 'pursuit')
    if (name === 'officer') assert(state.officer)
    if (name === 'report') assert(state.reporting)
    assert.equal(state.credits, name === 'release' ? 75 : 100)
  }
  // Find a real driver on the westbound loop. Keep a bystander near the door,
  // then steer the stolen car through the bends and check the rear camera.
  const ready = await page.evaluate(() => {
    const { game: g } = window.inspectGame(),
      { lane } = window.previewTools
    const p = g.player,
      w = g.world
    Object.assign(p, { x: -394, z: lane(-394) })
    g.tick(1 / 90, { forward: 0, strafe: 0 })
    for (const c of w.traffic.nearby) {
      if (c.speed < 8 || Math.sin(c.yaw) < 0.95 || Math.abs(c.z - lane(c.x)) > 7 || c.x > -235) continue
      const at = c.point(c.w + 0.94, 0)
      if (!g.arena.free(at, 0.4)) continue
      Object.assign(p, at, { yaw: c.yaw + Math.PI / 2 })
      if (g.nearbyCar !== c) continue
      const witness = w.here.neighbours.people[3]
      Object.assign(witness, c.point(c.w + 2.8, 0))
      w.here.neighbours.tick(g, 1 / 90)
      return true
    }
    return false
  })
  assert(ready)
  if (mobile) await page.locator('[data-input=jump]').tap()
  else await page.keyboard.press('e')
  const chase = await page.evaluate(() => {
    const { game: g, controls, hud, view, sound } = window.inspectGame(),
      police = g.world.police
    g.tick(1 / 90, controls.poll(g, 1 / 90))
    const v = g.vehicle,
      crime = police.call?.crime
    if (!v) return
    for (let i = 0; i < 1750; i++) {
      g.enemies = []
      // Don't replay old notifications when rendering the rear-view frame.
      g.events.length = 0
      g.tick(1 / 90, {
        forward: v.speed < 23 ? 1 : 0,
        strafe: window.roadInput(v, window.previewTools),
        aim: true,
      })
      if (
        police.seen &&
        police.units.some((u) => {
          const rel = v.local(u.car)
          return rel.z > 9 && rel.z < 17 && Math.abs(rel.x) < 4 && u.car.speed > 15
        })
      )
        break
    }
    sound.engine(v, g)
    hud.reset(false)
    const events = g.events.splice(0)
    view.draw(g, 0.05, events)
    hud.draw(g, view.cam, events, 0.05, navigator.maxTouchPoints > 0, false, false, true, true)
    return { crime, speed: v.speed, status: police.phase, level: police.level, units: police.units.length }
  })
  console.log('Road chase', chase)
  await page.screenshot({ path: '.test/' + (mobile ? 'mobile-' : '') + 'police-chase.jpg', quality: 94 })
  assert.equal(chase?.crime, 'Hijacking')
  assert.equal(chase.status, 'Pursuit')
  assert(chase.level >= 2 && chase.speed > 10)
}
