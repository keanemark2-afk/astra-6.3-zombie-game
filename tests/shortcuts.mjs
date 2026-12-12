import assert from 'node:assert/strict'

// Exercise actual browser inputs, including the two slots beyond the number keys.
export async function shortcuts(page) {
  const press = (key) => page.keyboard.press(key)
  const menu = (label) => page.locator('[data-action=' + label + ']').first()
  const mode = (name) => page.waitForSelector('body[data-mode=' + name + ']')
  const state = () =>
    page.evaluate(() => {
      const { mode, game: g } = window.inspectGame()
      return { mode, slot: g.slot, ammo: g.ammo.rounds, cap: g.gun.capacity, gun: g.gun.name }
    })
  page.setDefaultTimeout(18000)
  await menu('arsenal').click()
  await press('ArrowRight')
  assert.equal(await page.locator('#detail h3').textContent(), 'High Ace')
  await press('Enter')
  await mode('home')
  await menu('settings').click()
  await page.locator('[data-pref=difficulty]').selectOption('0')
  await page.locator('[data-pref=motion]').uncheck()
  await press('Escape')
  await menu('start').click()
  await mode('play')
  assert.equal((await state()).slot, 1)
  // Measure output from Web Audio in the isolated browser profile.
  await page.evaluate(() => {
    const { sound } = window.inspectGame()
    const analyser = sound.ctx.createAnalyser()
    sound.master.connect(analyser)
    const data = new Float32Array(analyser.fftSize)
    window.peak = () => {
      analyser.getFloatTimeDomainData(data)
      return data.reduce((n, v) => Math.max(n, Math.abs(v)), 0)
    }
  })
  await page.waitForFunction(() => window.peak() > 0.0001)
  await press('m')
  await page.waitForFunction(() => window.inspectGame().prefs.muted && window.peak() < 0.00001)
  await press('m')
  await page.waitForFunction(() => !window.inspectGame().prefs.muted && window.peak() > 0.0001)
  console.log('Verified generated sound, mute and unmute')
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=']
  const weapons = new Set()
  for (const [index, key] of keys.entries()) {
    await press(key)
    await page.waitForFunction((index) => {
      const { game: g } = window.inspectGame()
      return g.slot === index && g.swapLeft === 0
    }, index)
    await press('f')
    await page.waitForFunction(() => {
      const { game: g } = window.inspectGame()
      return g.ammo.rounds < g.gun.capacity
    })
    const s = await state()
    weapons.add(s.gun)
    assert.equal(s.slot, index)
    assert.ok(s.ammo < s.cap)
  }
  assert.equal(weapons.size, 12)
  console.log('Fired all twelve via keyboard', Array.from(weapons).join(', '))
  await press('q')
  assert.equal((await state()).slot, 10)
  await press('Tab')
  await mode('arsenal')
  await press('6')
  await press('Enter')
  await mode('play')
  assert.equal((await state()).slot, 5)
  await page.keyboard.down('z')
  await page.waitForFunction(() => window.inspectGame().game.player.aim > 0.9)
  await page.keyboard.up('z')
  await press('r')
  await page.waitForFunction(() => window.inspectGame().game.reloadLeft > 0)
  await press('Space')
  await page.waitForFunction(() => window.inspectGame().game.player.dashCD > 0)
  await press('p')
  await mode('pause')
  await menu('settings').click()
  assert.ok(await page.locator('[data-pref=difficulty]').isDisabled())
  await press('Escape')
  await menu('home').click()
  await page.reload()
  await menu('settings').click()
  assert.equal(await page.locator('[data-pref=difficulty]').inputValue(), '0')
  assert.ok(!(await page.locator('[data-pref=motion]').isChecked()))
  console.log('Verified keyboard equip, previous, aim, reload, dash and persistent settings')
}
