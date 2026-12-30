import assert from 'node:assert/strict'
export async function stability(page) {
  page.setDefaultTimeout(20000)
  const act = (name) =>
    page
      .locator('[data-action=' + name + ']')
      .first()
      .click()
  const mode = (name) => page.waitForSelector('body[data-mode=' + name + ']')
  await mode('home')
  await page.evaluate(() =>
    localStorage.setItem(
      'deadShift.1',
      JSON.stringify({
        best: -45,
        options: {
          fov: 2000,
          sensitivity: -123,
          music: -3,
          quality: 7,
          lights: -3,
          footsteps: 2000,
          gun: 29,
          location: -1,
          difficulty: -42,
        },
      }),
    ),
  )
  await page.reload()
  await mode('home')
  assert.deepEqual(
    await page.evaluate(() => {
      const { prefs: p, best } = window.inspectGame()
      return [p.fov, p.sensitivity, p.music, p.quality, p.location, p.difficulty, best, p.lights, p.footsteps]
    }),
    [96, 0.15, 0, 1, 0, 1, 0, 0, 1],
  )
  await act('settings')
  await act('defaults')
  await act('back')
  await page.setViewportSize({ width: 1024, height: 640 })
  const frames = []
  for (let i = 0; i < 6; i++) {
    if (i) await act('map')
    await act('start')
    await mode('play')
    await page.waitForFunction(() => window.inspectGame().game.time > 0.2)
    frames.push(
      await page.evaluate(() => {
        const { view } = window.inspectGame()
        return { ...view.renderer.info.memory, programs: view.renderer.info.programs.length }
      }),
    )
    if (i === 5) break
    await page.keyboard.press('p')
    await mode('pause')
    await act('home')
  }
  assert.deepEqual(frames[5], frames[3])
  const targets = () =>
    page.evaluate(() => {
      const { view, prefs } = window.inspectGame()
      const stages = [...view.stages.values()]
      const shared = new Set(stages.map((s) => s.environment.sun.shadow.map))
      const atlas = stages.map((s) => s.environment.ground.surface.material.map?.image.width ?? 0)
      return [shared.size, view.env.sun.shadow.map.width, ...atlas, prefs.quality]
    })
  assert.deepEqual(await targets(), [1, 1536, 0, 2240, 1])
  console.log('Stable GPU resource counts on repeated map changes', JSON.stringify(frames))
  await page.mouse.wheel(0, 135)
  await page.waitForFunction(() => window.inspectGame().game.slot === 12)
  await page.keyboard.press('p')
  for (const q of [0, 2, 1]) {
    console.log('Switching graphics quality to', q)
    await act('settings')
    await page.locator('[data-pref=quality]').selectOption(String(q))
    await act('back')
    await act('resume')
    await page.waitForFunction((q) => window.inspectGame().view.renderer.shadowMap.enabled === q > 0, q)
    const width = [1344, 2240, 3584][q]
    assert.deepEqual(await targets(), [1, [1, 1536, 2048][q], 0, width, q])
    await page.keyboard.press('p')
    await mode('pause')
    const time = await page.evaluate(() => window.inspectGame().game.time)
    await page.setViewportSize({ width: 1024 + q * 128, height: 650 + q * 72 })
    assert.equal(await page.evaluate(() => window.inspectGame().game.time), time)
  }
  await act('resume')
  assert.equal(
    await page.evaluate(() => window.inspectGame().view.renderer.getContext().isContextLost()),
    false,
  )
  const supported = await page.evaluate(() => {
    const ext = window.inspectGame().view.renderer.getContext().getExtension('WEBGL_lose_context')
    if (!ext) return false
    window.restoreGameContext = () => ext.restoreContext()
    ext.loseContext()
    return true
  })
  if (supported) {
    await mode('pause')
    await page.keyboard.press('p')
    assert.equal(await page.getAttribute('body', 'data-mode'), 'pause')
    assert.match(await page.locator('#graphics-notice').textContent(), /restoring/i)
    await page.evaluate(() => window.restoreGameContext())
    await page.waitForFunction(() => !window.inspectGame().view.renderer.getContext().isContextLost())
    await page.waitForFunction(() => window.inspectGame().view.quality === 0)
    assert.match(await page.locator('#graphics-notice').textContent(), /performance/i)
    await act('resume')
    await mode('play')
    await page.waitForTimeout(400)
    await page.screenshot({ path: '.test/restored.jpg', quality: 95 })
    const memory = await page.evaluate(() => ({ ...window.inspectGame().view.renderer.info.memory }))
    assert.ok(memory.geometries > 8 && memory.textures > 5)
    assert.deepEqual(await targets(), [1, 1, 0, 1344, 1])
    assert.equal(await page.evaluate(() => window.inspectGame().view.renderer.shadowMap.enabled), false)
    console.log('Recovered WebGL context and resumed', JSON.stringify(memory))
  }
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await mode('pause')
  console.log('Validated corrupt settings recovery, mouse wheel, quality modes, resize while paused and blur')
}
