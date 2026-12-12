import assert from 'node:assert/strict'
export async function exercise(page) {
  page.setDefaultTimeout(25000)
  const snap = async (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  const button = (name) => page.locator('[data-action="' + name + '"]').first()
  const mode = (name) => page.waitForSelector('body[data-mode=' + name + ']')
  const read = () =>
    page.evaluate(() => {
      const { game: g, mode, view } = window.inspectGame()
      return {
        mode,
        slot: g?.slot,
        ammo: g?.ammo,
        score: g?.score,
        time: g?.time,
        hp: g?.player.hp,
        kills: g?.kills,
        lock: !!document.pointerLockElement,
        render: view?.renderer.info.render,
      }
    })
  await page.waitForFunction(() => !!window.inspectGame)
  await page.evaluate(() => document.fonts.ready)
  await snap('menu')
  await button('settings').click()
  await page.waitForTimeout(280)
  await snap('settings')
  await page.keyboard.press('Escape')
  await button('help').click()
  await page.waitForTimeout(280)
  await snap('help')
  await button('back').last().click()
  await button('arsenal').click()
  await mode('arsenal')
  await page.waitForTimeout(220)
  await snap('arsenal')
  const icons = await page.locator('.weapon img').evaluateAll((imgs) => new Set(imgs.map((i) => i.src)).size)
  assert.equal(icons, 12, 'must show distinct weapon thumbnails')
  if (process.argv.includes('--catalog')) return
  assert.equal(await page.locator('.weapon').count(), 12)
  await page.locator('.weapon').nth(7).click()
  await snap('arc')
  await button('equip').click()
  await mode('home')
  await button('start').click()
  await mode('play')
  await page.waitForFunction(() => window.inspectGame().game?.time > 0.05)
  console.log('Started', JSON.stringify(await read()))
  await snap('play')
  await page.mouse.down()
  await page.waitForFunction(() => window.inspectGame().game.kills >= 1)
  await page.mouse.up()
  console.log('Kill', JSON.stringify(await read()))
  await page.keyboard.press('1')
  await page.waitForFunction(() => !window.inspectGame().game.swapLeft)
  await snap('default')
  await page.keyboard.press('p')
  await mode('pause')
  await page.waitForTimeout(260)
  await snap('paused')
  const data = await read()
  console.log('Paused', JSON.stringify(data))
  await button('resume').click()
  await mode('play')
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.inspectGame().game.player.z < 8)
  await page.keyboard.up('w')
  await page.keyboard.press('Tab')
  await mode('arsenal')
  await snap('select')
  await page.locator('.weapon').nth(10).click()
  await button('equip').click()
  await mode('play')
  const next = await read()
  assert.equal(next.slot, 10)
  console.log('Switched', JSON.stringify(next))
  await page.keyboard.press('p')
  await mode('pause')
  await button('home').click()
  await mode('home')
  await page.reload()
  await mode('home')
  assert.equal(await page.evaluate(() => window.inspectGame().prefs.gun), 7)
  await button('start').click()
  await mode('play')
  await page.waitForFunction(() => window.inspectGame().game.time > 0)
  await page.evaluate(() => {
    const g = window.inspectGame().game
    const near = g.enemies[0]
    near.z = g.player.z - 1
    near.cd = 0
    near.yaw = 0
    g.player.hp = 1
  })
  await mode('lost')
  await page.waitForTimeout(220)
  await snap('lost')
  await button('retry').click()
  await mode('play')
  assert.equal((await read()).hp, 100)
  console.log('Retry verified')
}
