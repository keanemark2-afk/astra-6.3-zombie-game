import assert from 'node:assert/strict'
export async function freeway(page) {
  page.setDefaultTimeout(35000)
  const key = page.keyboard
  const wait = (fn) => page.waitForFunction(fn)
  for (const name of ['motel', 'cinema']) {
    if (name === 'cinema') await page.locator('[data-action=map]').click()
    await page.locator('[data-action=start]').click()
    await wait(() => window.inspectGame().sound.mix?.loaded && window.inspectGame().game.time > 0)
    await page.evaluate(() => {
      const { game: g, sound } = window.inspectGame()
      g.queue = ['drifter']
      const controls = window.inspectGame().controls
      const poll = controls.poll.bind(controls)
      controls.poll = (game, dt) => {
        const cmd = poll(game, dt)
        if (game.vehicle && cmd.forward) cmd.strafe = window.roadInput(game.vehicle, window.previewTools)
        return cmd
      }
      g.nextSpawn = 600
      g.enemies = []
      const tap = sound.ctx.createAnalyser()
      tap.fftSize = 8192
      sound.master.connect(tap)
      window.tap = tap
    })
    const snap = async (label) => page.screenshot({ path: '.test/' + name + '-' + label + '.jpg', quality: 95 })
    await key.press('e')
    await wait(() => window.inspectGame().sound.mix.driving)
    await snap('newcar')
    await key.down('w')
    await wait(() => window.inspectGame().game.player.x < -67)
    await snap('exit')
    await key.down('Shift')
    await wait(() => window.inspectGame().game.player.x < -104 && window.inspectGame().game.vehicle.boosting)
    await snap('nitro')
    await key.up('Shift')
    await key.press('v')
    await wait(() => window.inspectGame().game.cockpit)
    await wait(() => window.inspectGame().game.player.x < -218)
    await snap('cockpit')
    await key.press('z')
    await key.press('v')
    await wait(() => window.inspectGame().game.player.x < -276)
    await snap('canyon')
    await wait(() => window.inspectGame().game.player.x < -481)
    await snap('bridge')
    const audio = await page.evaluate(() => {
      const { sound } = window.inspectGame()
      const buffer = new Float32Array(window.tap.fftSize)
      window.tap.getFloatTimeDomainData(buffer)
      sound.master.disconnect(window.tap)
      return {
        level: Math.sqrt(buffer.reduce((sum, v) => sum + v * v, 0) / buffer.length),
        clips: sound.mix.clips.size,
        loops: sound.mix.loops.length,
      }
    })
    console.log(name, 'live Web Audio output', audio)
    assert.ok(audio.level > 0.004)
    assert.equal(audio.clips, 35)
    assert.equal(audio.loops, 6)
    await key.press('v')
    await wait(() => window.inspectGame().game.player.x < -545)
    await snap('dash')
    await key.press('v')
    await key.press('h')
    await wait(() => window.inspectGame().game.player.x < -674)
    await snap('valley')
    await wait(() => window.inspectGame().game.player.x < -922)
    await key.up('w')
    await key.down('Space')
    await wait(() => Math.abs(window.inspectGame().game.vehicle.speed) < 0.1)
    await key.up('Space')
    await key.press('Tab')
    await page.waitForSelector('.route-map')
    await page.waitForTimeout(330)
    await snap('roadmap')
    await key.press('Escape')
    await wait(() => window.inspectGame().mode === 'play')
    await key.press('e')
    await wait(() => !window.inspectGame().game.vehicle && !window.inspectGame().sound.mix.driving)
    console.log(name, 'highway, boost, cabin, music and parking passed')
    await key.press('p')
    await page.locator('[data-action=home]').click()
  }
}

export async function cabin(page) {
  await page.evaluate(() => {
    const { career } = window.inspectGame()
    career.credits = 5000
    career.buy('chiron')
    for (let i = 0; i < 3; i++) career.upgrade('chiron', 0)
  })
  await page.locator('[data-action=world]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.inspectGame().game.vehicle)
  await page.keyboard.press('v')
  await page.waitForFunction(() => window.inspectGame().view.cabin)
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
      window.requestAnimationFrame = () => 0
    })
    const { game: g, view, hud } = window.inspectGame()
    g.enemies = []
    g.events = []
    view.reset()
    hud.reset(false)
    g.startJob(0)
    for (let i = 0; i < 435; i++) g.tick(1 / 90, { forward: 1, strafe: 0, boost: false })
    g.events = []
    window.frame(0)
  })
  await page.screenshot({ path: '.test/cockpit-grid.jpg', quality: 96 })
  const result = await page.evaluate(() => {
    const { game: g, view, prefs } = window.inspectGame()
    const { mirror, needles, gear, gears } = view.cabin
    const image = () => {
      const pixels = new Uint8Array(448 * 112 * 4)
      view.renderer.readRenderTargetPixels(mirror.target, 0, 0, 448, 112, pixels)
      return pixels
    }
    const v = g.vehicle
    const behind = g.world.job.rivals[0].car
    const pose = (side) => {
      Object.assign(behind, v.point(side, 8), { yaw: v.yaw })
      g.time += 0.09
      window.frame(0)
    }
    pose(-1.6)
    const first = image()
    pose(1.6)
    const second = image()
    let changed = 0
    for (let i = 0; i < first.length; i += 4) if (Math.abs(first[i] - second[i]) > 22) changed++
    v.speed = 100
    window.frame(0)
    const high = needles[1].rotation.z
    const active = mirror.mount.visible
    const topGear = gear.map === gears.get(v.gear)
    // The gauge should expand past the old 480 km/h face and shrink again at rest.
    v.speed = 300
    window.frame(0)
    const expanded = view.cabin.dial
    const fastNeedle = needles[1].rotation.z
    v.speed = -5
    window.frame(0)
    const reverse = gear.map === gears.get(-1)
    prefs.quality = 0
    view.resize()
    window.frame(0)
    return {
      changed,
      active,
      high,
      topGear,
      expanded,
      fastNeedle,
      reset: view.cabin.dial,
      reverse,
      reduced: !mirror.mount.visible,
    }
  })
  console.log('Live rear view and instruments', result)
  assert.ok(result.changed > 100)
  assert.ok(result.active && result.topGear && result.reverse && result.reduced)
  assert.ok(Math.abs(result.high + 1.178) < 0.01)
  assert.ok(result.expanded >= 1080 && result.reset === 480)
  assert.ok(Math.abs(result.fastNeedle - (2.356 - (1080 / result.expanded) * 4.712)) < 0.01)
}
