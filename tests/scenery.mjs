import assert from 'node:assert/strict'
export async function scenery(page, mobile) {
  const name = mobile ? 'm-' : ''
  const snap = async (state) =>
    page.screenshot({ path: '.test/' + name + 'picker-' + state + '.jpg', quality: 95 })
  const click = async (action, index) => {
    const b = page
      .locator('[data-action=' + action + ']' + (index !== undefined ? '[data-index="' + index + '"]' : ''))
      .first()
    if (mobile) await b.tap({ timeout: 4000 })
    else await b.click({ timeout: 4000 })
  }
  if (mobile) await page.setViewportSize({ width: 390, height: 844 })
  await click('death')
  await page.evaluate(() => document.fonts.ready)
  await snap('entry')
  await click('club-scenery')
  await page.waitForTimeout(170)
  await snap('grid')
  assert.equal(await page.locator('[data-action=club-place]').count(), 12)
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForTimeout(280)
    await snap('wide')
    await click('club-place', 4)
  } else {
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
  }
  await page.waitForSelector('[data-action=club-run]')
  await page.waitForTimeout(220)
  await snap('chosen')
  assert.equal(await page.locator('.scenery-row strong').textContent(), 'Frostline')
  await click('club-run', 3)
  await page.waitForFunction(() => window.inspectGame().game?.strip?.death)
  await snap('alpine')
  const current = () => page.evaluate(() => window.inspectGame().game.strip.route.at(0).zone)
  assert.equal(await current(), 'alpine')
  await page.keyboard.press('r')
  assert.equal(await current(), 'alpine')
  await page.keyboard.press('g')
  await click('club-mix')
  const mixed = await page.locator('.scenery-row strong').textContent()
  assert.notEqual(mixed, 'Frostline')
  await click('club-scenery')
  await click('club-scenery-reset')
  assert.equal(await page.locator('.scenery-row strong').textContent(), 'Maple Heights')
  await click('club-course', 2)
  await click('club-scenery')
  await click('club-place', 3)
  await click('club-run', 2)
  await page.waitForFunction(() => window.inspectGame().game?.strip?.index === 2)
  assert.equal(await current(), 'wood')
  await snap('forest')
}
