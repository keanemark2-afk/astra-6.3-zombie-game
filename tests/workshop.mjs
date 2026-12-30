import assert from 'node:assert/strict'
export async function workshop(page, mobile) {
  const button = (name, i) =>
    page
      .locator('[data-action="club-' + name + '"]' + (i === undefined ? '' : '[data-index="' + i + '"]'))
      .first()
  const choose = async (name, i) =>
    mobile ? button(name, i).tap({ timeout: 4000 }) : button(name, i).click({ timeout: 4000 })
  const open = async () => {
    await page.locator('[data-action=dealer]').click()
    await choose('tab', 0)
  }
  const read = () =>
    page.evaluate(() => {
      const { career, game } = window.inspectGame()
      return {
        credits: career.credits,
        tune: career.tune('car'),
        owned: career.level('car', 'engine'),
        live: game?.vehicle?.spec,
      }
    })
  const snap = async (name) => {
    await page.waitForTimeout(250)
    await page.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  }
  const size = mobile ? 390 : 1440
  await page.setViewportSize({ width: size, height: mobile ? 844 : 810 })
  await page.evaluate(() => document.fonts.ready)
  await open()
  await snap('parts-main-' + size)
  await choose('workshop')
  assert.equal(await page.locator('.work-grid button').count(), 9)
  assert.equal(await page.locator('.work-stats > div').count(), 4)
  assert.equal(await page.locator('.work-stats .better').count(), 4)
  await choose('install')
  assert.equal((await read()).credits, 35)
  assert(await button('install').isDisabled())
  assert.match(await page.locator('.work-hint').innerText(), /95/)
  await snap('parts-first-' + size)
  await page.evaluate(() => {
    window.inspectGame().career.credits = 4000
  })
  await choose('part', 0)
  for (let i = 2; i <= 6; i++) await choose('install')
  assert.equal((await read()).tune.engine, 6)
  assert.equal((await read()).credits, 2700)
  for (const i of [1, 4, 4, 6, 2, 7, 8, 3, 5, 5]) {
    await choose('part', i)
    assert((await page.locator('.work-stats .better').count()) > 0)
    await choose('install')
  }
  await choose('ratio', 2)
  const state = await read()
  assert.equal(state.tune.ratio, 2)
  assert.equal(state.tune.turbo, 2)
  assert.equal(state.tune.gears, 2)
  assert.equal(state.credits, 2700 - 50 - 165 - 35 - 60 - 30 - 40 - 45 - 210)
  await choose('part', 5)
  await snap('workshop-' + size)
  if (mobile) {
    for (const [width, height] of [
      [360, 640],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      await snap('workshop-' + width)
      const overflow = await page.locator('.tuning aside').evaluate((el) => el.scrollHeight - el.clientHeight)
      assert.ok(overflow <= 1, width + 'px workshop scrolls by ' + overflow + 'px')
    }
  }
  const [width, height] = mobile ? [844, 390] : [1024, 640]
  await page.setViewportSize({ width, height })
  await snap('workshop-' + width)
  await choose('part', 0)
  await choose('stock')
  assert.deepEqual(await read(), state)
  await choose('install')
  assert.equal((await read()).tune.engine, 0)
  await page.reload()
  await page.setViewportSize({ width: size, height: mobile ? 844 : 810 })
  await open()
  assert.equal((await read()).owned, 6)
  assert.equal((await read()).tune.engine, 0)
  await choose('workshop')
  if (mobile) await choose('step', -1)
  else await page.keyboard.press('ArrowLeft')
  await choose('install')
  assert.deepEqual(await read(), state)
  if (mobile) await choose('workshop')
  else await page.keyboard.press('Escape')
  await choose('drive')
  await page.waitForFunction(() => window.inspectGame().game?.vehicle?.personal)
  const base = (await read()).live
  await page.keyboard.press('g')
  if (mobile) await choose('workshop')
  else await page.keyboard.press('t')
  await choose('ratio', 1)
  const short = (await read()).live
  assert(short.speed < base.speed && short.thrust > base.thrust)
  await choose('install')
  const upgraded = await read()
  assert(upgraded.live.thrust > short.thrust && upgraded.live.speed > short.speed)
  assert.equal(upgraded.credits, state.credits - 7 * 65)
  assert.equal(upgraded.tune.engine, 7)
}
