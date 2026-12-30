import assert from 'node:assert/strict'
export async function challenges(page, touch) {
  const btn = (name, n) =>
    page.locator('[data-action="' + name + '"]' + (n === undefined ? '' : '[data-index="' + n + '"]')).first()
  const choose = async (label, i) => {
    const b = btn(label, i)
    if (touch) await b.tap({ timeout: 6500 })
    else await b.click({ timeout: 6500 })
  }
  const mode = (name) => page.waitForSelector('body[data-mode="' + name + '"]', { timeout: 6500 })
  const snap = async (key) => {
    await page.waitForTimeout(270)
    await page.screenshot({ path: '.test/events-' + (touch ? 'touch-' : '') + key + '.jpg', quality: 95 })
  }
  const size = async (width, height) => page.setViewportSize({ width, height })
  const play = async (i) => {
    await choose('mission', i)
    await mode('play')
    await page.waitForFunction(() => window.inspectGame().game?.challenge)
    const m = await page.evaluate(() => window.inspectGame().game.challenge.id)
    assert.equal(m, ['arsenal', 'signal', 'boss', 'rally'][i])
    await snap(m)
  }
  const pause = async () => {
    if (touch) await page.locator('#touch .pause').tap()
    else await page.keyboard.press('p')
    await mode('pause')
  }
  const exit = async () => {
    await pause()
    await choose('home')
    await mode('home')
  }
  await page.evaluate(() => document.fonts.ready)
  if (touch) await size(390, 844)
  await snap('home')
  await choose('challenges')
  await mode('challenges')
  await snap('list')
  await choose('event-map')
  assert.ok((await btn('event-map').innerText()).toLowerCase().includes('drive-in'))
  await choose('event-map')
  await choose('ride-prev')
  await choose('ride-next')
  for (const [w, h] of [
    [844, 390],
    [390, 844],
    [1024, 768],
    [1440, 810],
  ]) {
    await size(w, h)
    await snap('menu' + w)
    assert.equal(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('.events-page button')).some((el) => {
          const b = el.getBoundingClientRect()
          return b.top < 0 || b.bottom > innerHeight + 0.5 || b.left < 0 || b.right > innerWidth + 0.5
        }),
      ),
      false,
    )
  }
  if (touch) await size(390, 844)
  for (const i of [0, 1, 2, 3]) {
    await play(i)
    if (touch) {
      await size(844, 390)
      await snap('wide' + i)
    }
    if (i === 0) {
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => window.inspectGame().mode), 'play')
      await pause()
      await snap('pause')
      await choose('resume')
      await mode('play')
      await page.evaluate(() => {
        window.inspectGame().game.challenge.seconds = 0.01
      })
      await mode('lost')
      await snap('lost')
      await choose('retry')
      await mode('play')
    }
    if (i === 1) {
      if (touch) await page.locator('#touch .horn[aria-label="Throw decoy"]').tap()
      else await page.keyboard.press('h')
      await page.waitForFunction(() => !!window.inspectGame().game.decoy?.land)
      await snap('decoy')
      await page.evaluate(() => {
        const { game: g } = window.inspectGame()
        Object.assign(g.player, { x: -64, y: 0, z: 51, yaw: 2.236, pitch: 0.139 })
        g.challenge.stage = 3
        g.challenge.inbound = g.time - 7
        g.enemies = []
      })
      await snap('rescue')
    }
    if (i === 3) {
      assert.equal(await page.evaluate(() => window.inspectGame().game.vehicle.armed), true)
      assert.equal(await page.evaluate(() => window.inspectGame().game.time), 0)
      if (touch) {
        assert.ok(await page.locator('#touch .reload[aria-label="U-turn"]').isVisible())
        assert.ok(await page.locator('#touch .jump').isHidden())
      }
      await page.keyboard.down('w')
      await page.waitForFunction(() => window.inspectGame().game.time > 1.3)
      await page.keyboard.up('w')
      await snap('drive')
      await page.evaluate(() => {
        const { game: g } = window.inspectGame()
        Object.assign(g.vehicle, { x: -269, z: 17, yaw: 1.31, speed: 20 })
        Object.assign(g.player, { x: g.vehicle.x, z: g.vehicle.z, yaw: 1.31 })
      })
      await snap('gates')
    }
    await exit()
    if (touch) await size(390, 844)
    await choose('challenges')
  }
  await choose('ride-shop')
  await mode('garage')
  assert.equal(await page.locator('[data-action="club-pick"]').count(), 24)
  await choose('club-pick', 0)
  await choose('club-setup', 2)
  await choose('club-paint', 5)
  await choose('club-choose')
  await mode('challenges')
  assert.match(await btn('ride-shop').innerText(), /comet/i)
  await choose('ride-shop')
  await mode('garage')
  assert.deepEqual(
    await page.evaluate(() => {
      const { club, career } = window.inspectGame()
      return [club.id, club.tune.setup, club.tune.paint, career.tune('car').setup, career.tune('car').paint]
    }),
    ['car', 2, 5, 0, 0],
  )
  await choose('club-pick', await page.evaluate(() => window.inspectGame().club.list.indexOf('marauder')))
  await choose('club-setup', 3)
  await snap('combat')
  await choose('club-trial')
  await mode('play')
  assert.deepEqual(
    await page.evaluate(() => {
      const { career, game: g } = window.inspectGame()
      return [career.credits, career.owned, g.vehicle.kind, g.vehicle.armed]
    }),
    [100, ['car'], 'marauder', true],
  )
  await page.evaluate(() => {
    const { game: g } = window.inspectGame()
    g.challenge.started = true
    g.challenge.gateCount = 5
    g.kills = 37
    g.vehicle.x = -2256
  })
  await mode('won')
  await snap('won')
  await choose('ride-shop')
  await mode('garage')
  await choose('club-return')
  await mode('challenges')
  await snap('record')
  const credits = await page.evaluate(() => window.inspectGame().career.credits)
  assert.equal(credits, 280)
  await page.reload()
  await choose('challenges')
  assert.ok((await btn('mission', 3).innerText()).toLowerCase().includes('best'))
  console.log('Challenge screens, controls, retry, trial, payout and persistence verified.')
}
