import assert from 'node:assert/strict'

export async function overdrive(page) {
  page.setDefaultTimeout(30000)
  const action = (id) => page.locator('[data-action=' + id + ']').click()
  const snap = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  const wait = (fn) => page.waitForFunction(fn)
  await page.evaluate(() => document.fonts.ready)
  await snap('race-menu')
  for (const map of ['sunset', 'midnight']) {
    if (map === 'midnight') await action('map')
    await action('overdrive')
    await wait(() => window.inspectGame().game?.time > 0.05)
    await snap(map + '-race')
    await wait(() => window.inspectGame().game.time > 2.34)
    await snap(map + '-ramp')
    await wait(() => window.inspectGame().game.vehicle.air > 2)
    await snap(map + '-fly')
    await page.keyboard.down('d')
    await wait(() => window.inspectGame().game.vehicle.steer > 0.18)
    await page.keyboard.up('d')
    await page.keyboard.press('Tab')
    await page.keyboard.press('e')
    await page.keyboard.down('Shift')
    await wait(() => window.inspectGame().game.vehicle.boosting)
    await snap(map + '-boost')
    await page.keyboard.up('Shift')
    await page.keyboard.press('v')
    await wait(() => window.inspectGame().game.cockpit)
    await snap(map + '-inside')
    await page.keyboard.press('p')
    await wait(() => window.inspectGame().mode === 'pause')
    await page.waitForTimeout(290)
    await snap(map + '-racepause')
    const remaining = await page.evaluate(() => window.inspectGame().game.race.seconds)
    await action('help')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => window.inspectGame().game.race.seconds), remaining)
    await action('resume')
    await page.keyboard.press('v')
    await page.evaluate(() => {
      const { game: g } = window.inspectGame()
      for (let i = 0; i < 7000 && g.phase === 'fight'; i++) {
        const r = g.race,
          c = g.vehicle
        const next = r.markers.find((m) => !m.passed && m.kind !== 'wall')
        const enemy = g.enemies.find((z) => z.hp && z.x < c.x && (!next || z.x > next.x))
        const offset = enemy ? enemy.z - window.previewTools.lane(enemy.x) : next ? 6 - next.index * 4 : 0
        g.tick(1 / 90, {
          strafe: window.roadInput(c, window.previewTools, offset),
          forward: 1,
          boost: false,
        })
        g.events.length = 0
      }
    })
    await wait(() => window.inspectGame().mode === 'won')
    await page.waitForTimeout(290)
    await snap(map + '-raceend')
    const result = await page.evaluate(() => {
      const { game: g, best } = window.inspectGame()
      const saved = JSON.parse(localStorage.getItem('deadShift.1'))
      return { score: g.score, best, record: saved.raceBest, kills: g.kills, jumps: g.race.jumps }
    })
    console.log(map, result)
    assert.equal(result.best, 0)
    assert.ok(result.record >= result.score && result.score > 25000 && result.kills && result.jumps)
    await action('retry')
    await wait(() => window.inspectGame().game.time > 0.45)
    assert.ok(await page.evaluate(() => window.inspectGame().game.vehicle.neonKit))
    await snap(map + '-kit')
    await page.keyboard.press('p')
    await action('home')
  }
  await page.reload()
  await action('start')
  await wait(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await wait(() => !!window.inspectGame().game.vehicle)
  assert.ok(await page.evaluate(() => window.inspectGame().game.vehicle.neonKit))
  await page.keyboard.press('h')
  await wait(() => window.inspectGame().game.pulseReady > 0)
  await snap('sonic')
  await page.keyboard.press('e')
  await wait(() => !window.inspectGame().game.vehicle)
  await page.evaluate(() => {
    const g = window.inspectGame().game
    g.nextSpawn = 600
    g.meleeCharge = 5
    for (const z of g.enemies) z.speed = 0
  })
  for (const kind of ['bat', 'axe']) {
    await page.keyboard.press('c')
    await page.waitForFunction((kind) => {
      const g = window.inspectGame().game
      return g.melee?.kind === kind && !g.swapLeft && !g.swing
    }, kind)
    await snap('charged-' + kind)
    await page.evaluate(() => {
      const g = window.inspectGame().game,
        p = g.player
      Object.assign(p, { x: -142, z: 10, yaw: Math.PI / 2, pitch: 0 })
      g.meleeCharge = 5
      for (const [i, z] of g.enemies.entries())
        Object.assign(z, { x: p.x - 1.6 - i * 2, z: 10, hp: 500, max: 500, stun: 2, death: 0, speed: 0 })
    })
    await page.keyboard.down('z')
    await wait(() => !window.inspectGame().game.charged)
    await page.keyboard.up('z')
    await snap('strike-' + kind)
    assert.ok(await page.evaluate(() => window.inspectGame().game.enemies[1].hp < 500))
  }
}
