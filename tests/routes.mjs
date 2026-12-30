import assert from 'node:assert/strict'
export async function routes(page, mobile) {
  page.setDefaultTimeout(25000)
  const click = async (name) => {
    const btn = page.locator('[data-action=' + name + ']').first()
    if (mobile) await btn.tap()
    else await btn.click()
  }
  const snap = async (name) =>
    page.screenshot({ path: '.test/' + (mobile ? 'm-' : '') + 'roads-' + name + '.jpg', quality: 95 })
  const takeOver = async () => {
    await page.waitForFunction(() => window.inspectGame().game?.vehicle)
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((r) => {
        requestAnimationFrame(r)
        window.requestAnimationFrame = () => 0
      })
      window.inspectGame().view.reset()
    })
  }
  if (mobile) await page.setViewportSize({ width: 844, height: 390 })
  await click('track')
  await page.locator('[data-action=club-course][data-index="2"]').click()
  await page.locator('[data-action=club-run][data-index="2"]').click()
  await takeOver()
  for (const [d, name, cabin] of [
    [15, 'homes'],
    [97, 'suburb'],
    [278, 'balloons'],
    [393, 'train'],
    [554, 'mill'],
    [739, 'village'],
    [748, 'village-inside', true],
    [1040, 'forest'],
    [1210, 'lookout'],
    [1476, 'ski'],
    [1625, 'summit'],
    [1833, 'tunnel'],
    [2057, 'maples'],
    [2351, 'bridge'],
    [2793, 'coast'],
    [3158, 'neon'],
    [3495, 'city'],
    [3545, 'runway'],
    [3572, 'airshow'],
    [3595, 'flats'],
    [3894, 'canyon'],
    [4302, 'second'],
  ]) {
    const state = await page.evaluate(
      ({ d, cabin }) => {
        const { game: g, view } = window.inspectGame()
        const v = g.vehicle
        const command = { forward: 1, strafe: 0, boost: true }
        for (let i = 0; g.strip.distance < d && i < 2000; i++) g.tick(1 / 90, command)
        g.cockpit = !!cabin
        g.events.length = 0
        window.frame(0)
        const info = view.renderer.info
        return [
          Math.round(g.strip.distance),
          info.render.triangles,
          info.render.calls,
          info.memory.geometries,
          info.memory.textures,
          view.strip.sections.size,
        ]
      },
      { d, cabin },
    )
    assert(state[0] >= d)
    console.log(name, state)
    await snap(name)
  }
  const counts = await page.evaluate(() => {
    const { game: g, view } = window.inspectGame()
    const road = view.strip,
      run = g.strip
    const checkpoints = []
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i <= 1000; i++) {
        const tile = pass ? 1000 - i : i
        run.car.z = -tile * 100
        road.route(run, tile * 1.45)
        const visible = new Set()
        for (const { group } of road.sections.values()) if (group.visible) visible.add(-group.position.z / 100)
        if (visible.size !== 9 || !visible.has(tile - 4) || !visible.has(tile + 4))
          throw Error('Tile missing at ' + tile)
        if ([0, 300, 1000].includes(i)) checkpoints.push(road.sections.size)
      }
    }
    window.frame(0)
    return checkpoints
  })
  console.log('Scenery pool, 100 km out and back', counts)
  assert.equal(counts[0], counts.at(-1))
  assert.equal(counts.at(-1), 46)
  await page.reload()
  await click('world')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await takeOver()
  for (const d of [94, 339, 418, 615, 888, 1128, 1260, 1408, 1461, 1650, 1815, 2120, 2370, 2582, 2884, 3072]) {
    const state = await page.evaluate((d) => {
      const { game: g, view } = window.inspectGame()
      for (let i = 0; i < 8000 && g.world.distance(g.player) < d; i++)
        g.tick(1 / 90, { forward: 1, strafe: window.roadInput(g.vehicle, window.previewTools), boost: true })
      g.events.length = 0
      window.frame(0)
      return [
        Math.round(g.world.distance(g.player)),
        view.renderer.info.render.triangles,
        view.renderer.info.render.calls,
      ]
    }, d)
    console.log('county ' + d, state)
    assert(state[0] >= d)
    await snap('world-' + d)
  }
  await page.reload()
  await click('start')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.keyboard.press('e')
  await takeOver()
  for (const d of [84, 220, 446, 591, 759, 972, 1175, 1341, 1805, 2177, 2423, 2713, 2996, 3301]) {
    const distance = await page.evaluate((d) => {
      const { game: g } = window.inspectGame()
      g.queue = ['drifter']
      g.nextSpawn = 600
      g.enemies = []
      for (let i = 0; i < 4000 && -91 - g.player.x < d; i++)
        g.tick(1 / 90, { forward: 1, strafe: window.roadInput(g.vehicle, window.previewTools), boost: true })
      g.events.length = 0
      window.frame(0)
      return -91 - g.player.x
    }, d)
    assert(distance >= d, 'Lost car before ' + d + ' at ' + distance)
    await snap('freeway-' + d)
  }
}
