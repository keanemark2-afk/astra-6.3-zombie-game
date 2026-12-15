import assert from 'node:assert/strict'
export async function production(page) {
  page.setDefaultTimeout(20000)
  await page.bringToFront()
  await page.waitForSelector('[data-action=start]')
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => typeof window.inspectGame), 'undefined')
  await page.waitForTimeout(350)
  await page.screenshot({ path: '.test/cover.jpg', quality: 95 })
  await page.locator('[data-action=start]').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'play')
  await page.waitForTimeout(550)
  console.log(
    'production playback',
    JSON.stringify(
      await page.evaluate(() => ({
        locked: !!document.pointerLockElement,
        focused: document.hasFocus(),
        mode: document.body.dataset.mode,
        hasPointer: !!HTMLElement.prototype.requestPointerLock,
      })),
    ),
  )
  await page.screenshot({ path: '.test/production.jpg', quality: 95 })
  if (process.argv.includes('--headed')) {
    assert.equal(await page.evaluate(() => !!document.pointerLockElement), true)
    await page.mouse.move(634, 391)
    await page.keyboard.down('s')
    await page.mouse.down()
    const timings = await page.evaluate(async () => {
      let t = performance.now(),
        times = []
      while (times.length < 42) {
        const n = await new Promise((resolve) => requestAnimationFrame(resolve))
        times.push(n - t)
        t = n
      }
      return times.slice(3).sort((a, b) => a - b)
    })
    console.log(
      'Desktop frame times',
      JSON.stringify({ median: timings[19], p90: timings[35], length: timings.length }),
    )
    await page.mouse.up()
    await page.keyboard.up('s')
    await page.screenshot({ path: '.test/moved.jpg', quality: 95 })
  }
  await page.keyboard.press('p')
  await page.waitForFunction(() => document.body.dataset.mode === 'pause')
  assert.equal(await page.evaluate(() => !!document.pointerLockElement), false)
  await page.locator('[data-action=resume]').click()
  await page.waitForFunction(() => document.body.dataset.mode === 'play')
  await page.waitForTimeout(420)
  await page.keyboard.press('Tab')
  await page.waitForSelector('[data-mode=arsenal]')
  await page.waitForTimeout(290)
  await page.screenshot({ path: '.test/collection.jpg', quality: 95 })
  assert.equal(await page.locator('.weapon').count(), 1)
  assert.equal(await page.locator('#detail h3').textContent(), 'Service')
  await page.keyboard.press('Escape')
  await page.keyboard.down('s')
  await page.waitForTimeout(2200)
  await page.keyboard.up('s')
  await page.keyboard.press('e')
  await page.waitForSelector('[data-mode=arsenal]')
  assert.equal(await page.locator('h2').textContent(), 'Gun shop')
  await page.locator('.weapon[data-index="2"]').click()
  assert.match(await page.locator('[data-action=equip]').innerText(), /buy/i)
  await page.locator('[data-action=equip]').click()
  assert.equal(await page.locator('.wallet').innerText(), '0 CR')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-mode=play]')
  await page.waitForTimeout(500)
  await page.screenshot({ path: '.test/projector.jpg', quality: 95 })
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-mode=pause]')
  await page.locator('[data-action=home]').click()
  await page.locator('[data-action=map]').click()
  assert.equal(await page.locator('[data-action=map] span').textContent(), 'Midnight Drive-In')
  await page.locator('[data-action=start]').click()
  await page.waitForSelector('[data-mode=play]')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: '.test/drive.jpg', quality: 95 })
  await page.keyboard.press('Tab')
  await page.waitForSelector('[data-mode=arsenal]')
  assert.equal(await page.locator('.weapon').count(), 1)
  assert.equal(await page.locator('.wallet').innerText(), '100 CR')
  await page.keyboard.press('Escape')
  await page.keyboard.press('p')
  await page.waitForSelector('[data-mode=pause]')
  assert.ok((await page.locator('.status').innerText()).toLowerCase().includes('midnight drive-in'))
  console.log('Standalone HTML opened both maps, started, paused, resumed and changed weapon offline')
}
