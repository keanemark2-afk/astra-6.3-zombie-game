import assert from 'node:assert/strict'

// Exercise actual browser inputs, including the slots beyond the number keys.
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
  assert.equal(
    await page.locator('.weapon img').evaluateAll(async (images) => {
      await Promise.all(images.map((icon) => icon.decode()))
      return new Set(
        images
          .filter((icon) => icon.naturalWidth === 520 && icon.naturalHeight === 210)
          .map((icon) => icon.src),
      ).size
    }),
    35,
  )
  assert.equal(await page.evaluate(() => window.inspectGame().view?.arms.models.size ?? 0), 0)
  await page.waitForFunction(() => window.inspectGame().sound.shots?.length === 35)
  await page.evaluate(() => {
    const { sound } = window.inspectGame()
    window.previewSlots = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const index = sound.shots.indexOf(this.buffer)
      if (index >= 0) window.previewSlots.push(index)
      return start.apply(this, args)
    }
    window.restoreStart = () => {
      AudioBufferSourceNode.prototype.start = start
    }
  })
  await press('ArrowRight')
  assert.equal(await page.locator('#detail h3').textContent(), 'Rattler')
  await press('Enter')
  assert.equal(await menu('equip').count(), 0)
  const eagle = page.getByRole('button', { name: 'Desert Eagle', exact: true })
  await eagle.click()
  await menu('audition').click()
  await press('m')
  await menu('audition').click()
  await press('m')
  assert.deepEqual(
    await page.evaluate(() => {
      window.restoreStart()
      return window.previewSlots
    }),
    [0, Number(await eagle.getAttribute('data-index'))],
  )
  assert.equal(await page.locator('.wallet').innerText(), '100 CR')
  await press('Escape')
  await mode('home')
  await menu('settings').click()
  await page.locator('[data-pref=difficulty]').selectOption('0')
  await page.locator('[data-pref=motion]').uncheck()
  await press('Escape')
  await menu('start').click()
  await mode('play')
  assert.equal((await state()).slot, 12)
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
  const levels = () =>
    page.evaluate(() => {
      const { sound, prefs, game, mode } = window.inspectGame()
      return {
        state: sound.ctx.state,
        time: sound.ctx.currentTime,
        muted: prefs.muted,
        master: sound.master.gain.value,
        music: sound.music.gain.value,
        peak: window.peak(),
        mode,
        gameTime: game.time,
        tick: sound.tick,
      }
    })
  console.log('Audio at start', await levels())
  try {
    await page.waitForFunction(() => window.peak() > 0.0001)
  } catch (error) {
    console.log('Audio on timeout', await levels())
    throw error
  }
  await press('m')
  await page.waitForFunction(() => window.inspectGame().prefs.muted && window.peak() < 0.00001)
  await press('m')
  await page.waitForFunction(() => !window.inspectGame().prefs.muted && window.peak() > 0.0001)
  console.log('Verified sound, mute and unmute')
  // Buying and previewing 35 guns takes more than one 15-second break.
  // Keep this control test in combat with one delayed spawn, then clear it below.
  await page.evaluate(() => {
    const { game: g } = window.inspectGame()
    g.shop.credits = 20000
    g.enemies = []
    g.queue = ['drifter']
    g.nextSpawn = 300
  })
  await page.keyboard.down('s')
  await page.waitForFunction(() => window.inspectGame().game.atShop)
  await page.keyboard.up('s')
  await press('e')
  await mode('arsenal')
  const card = (i) => page.locator('.weapon[data-index="' + i + '"]')
  const count = await page.evaluate(() => window.inspectGame().game.weapons.length)
  for (let index = 0; index < count; index++) {
    if (index === 12) continue
    await card(index).click()
    await menu('equip').click()
    assert.equal((await state()).slot, index)
  }
  await card(count + 2).click()
  await menu('equip').click()
  assert.equal(await page.evaluate(() => window.inspectGame().game.player.armor), 50)
  assert.ok(await menu('equip').isDisabled())
  await press('Escape')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.inspectGame().game.player.z < 10)
  await page.keyboard.up('w')
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'v']
  const weapons = new Set()
  for (let index = 0; index < count; index++) {
    if (index < keys.length) await press(keys[index])
    else await page.mouse.wheel(0, 120)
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
  assert.equal(weapons.size, 35)
  console.log('Bought and fired the full catalog via keyboard and wheel', Array.from(weapons).join(', '))
  await press('q')
  assert.equal((await state()).slot, count - 2)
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
  await page.evaluate(() => {
    window.inspectGame().game.queue = []
  })
  await page.waitForFunction(() => window.inspectGame().game.onBreak)
  await page.screenshot({ path: '.test/break.jpg' })
  await press('n')
  await mode('draft')
  const perks = await page.locator('.perks').innerText()
  await menu('break').click()
  await mode('play')
  await press('n')
  await mode('draft')
  assert.equal(await page.locator('.perks').innerText(), perks)
  await press('1')
  await mode('play')
  assert.equal(await page.evaluate(() => window.inspectGame().game.wave), 2)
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
