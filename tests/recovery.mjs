import assert from 'node:assert/strict'

// Simulate an exhausted multisample allocation without changing the host
// browser or throttling the graphics device. Later block all new contexts
// to exercise the manual retry when the browser never restores a lost one.
export function limitGraphics() {
  const create = HTMLCanvasElement.prototype.getContext
  window.denials = 0
  HTMLCanvasElement.prototype.getContext = function (name, config) {
    if (this.id === 'world' && name === 'webgl2' && (!window.denials || window.rejectAll)) {
      window.denials++
      return null
    }
    return create.apply(this, arguments)
  }
}
export async function recovery(page) {
  page.setDefaultTimeout(17000)
  const click = (action) =>
    page
      .locator('[data-action=' + action + ']')
      .first()
      .click()
  const wait = (fn) => page.waitForFunction(fn)
  const state = () =>
    page.evaluate(() => {
      const { game: g } = window.inspectGame()
      return [g.time, g.challenge.seconds, g.player.hp, g.slot, g.weapons[g.slot].rounds, g.player.z]
    })
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => window.inspectGame().view), undefined)
  await click('challenges')
  await page.locator('[data-action=mission][data-index="1"]').click()
  await wait(() => window.inspectGame().game.time > 0.25)
  assert.deepEqual(
    await page.evaluate(() => {
      const { view, prefs } = window.inspectGame()
      return [
        window.denials,
        view.quality,
        prefs.quality,
        view.renderer.getContext().getContextAttributes().antialias,
      ]
    }),
    [1, 0, 1, false],
  )
  for (const manual of [false, true]) {
    const lost = await page.evaluate((manual) => {
      const { game, view } = window.inspectGame()
      const lost = view.renderer.getContext().getExtension('WEBGL_lose_context')
      if (!lost) return false
      window.savedGame = game
      window.oldSurface = view.renderer.domElement
      window.rejectAll = manual
      lost.loseContext()
      return true
    }, manual)
    if (!lost) {
      console.log('WebGL context loss extension unavailable')
      return
    }
    await wait(() => window.inspectGame().mode === 'pause')
    const before = await state()
    if (manual) {
      const retry = page.locator('#graphics-notice button')
      await retry.click()
      await wait(() => window.denials > 1)
      await page.evaluate(() => {
        window.rejectAll = false
      })
      await retry.click()
    }
    await wait(() => window.oldSurface !== document.getElementById('world'))
    await wait(() => /restored/i.test(document.querySelector('#graphics-notice').textContent))
    assert.deepEqual(await state(), before)
    assert.deepEqual(
      await page.evaluate(() => {
        const { game, view, mode, prefs } = window.inspectGame()
        return [
          mode,
          game === window.savedGame,
          view.renderer.domElement === document.querySelector('#world'),
          view.renderer.getContext().isContextLost(),
          view.renderer.info.memory.textures > 5,
          view.quality,
          prefs.quality,
        ]
      }),
      ['pause', true, true, false, true, 0, 1],
    )
    await click('resume')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.inspectGame().game.player.z < z - 0.35, before[5])
    await page.keyboard.up('w')
    assert.ok((await state())[1] < before[1])
  }
  await page.screenshot({ path: '.test/recovery.jpg', quality: 92 })
  await page.keyboard.press('p')
  await click('home')
  assert.deepEqual(
    await page.evaluate(() => {
      const { view } = window.inspectGame()
      const gl = view.renderer.getContext()
      const size = [gl.drawingBufferWidth, gl.drawingBufferHeight]
      gl.getExtension('WEBGL_lose_context').loseContext()
      return [...size, [...view.stages.values()].some(({ environment }) => environment.ground.loaded)]
    }),
    [1, 1, false],
  )
  await wait(() => /restoring/i.test(document.querySelector('#graphics-notice').textContent))
  await click('settings')
  await page.locator('[data-pref=footsteps]').fill('0.6')
  await click('back')
  await click('challenges')
  await page.locator('[data-action=mission][data-index="3"]').click()
  await wait(() => window.inspectGame().mode === 'play' && window.inspectGame().game?.vehicle)
  assert.deepEqual(
    await page.evaluate(() => {
      const { view, prefs, game } = window.inspectGame()
      return [view.renderer.getContext().drawingBufferWidth, prefs.footsteps, game.challenge.id]
    }),
    [Math.floor(1440 * 0.8 * Math.sqrt(980000 / (1440 * 810))), 0.6, 'rally'],
  )
  console.log(
    'Lower-memory startup, automatic recovery, manual retry, run state and control after resume verified',
  )
}
