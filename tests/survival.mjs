import assert from 'node:assert/strict'
// Play through normal combat with a deterministic aim script. The only substitutions
// are time scaling and local inputs. No enemy, ammo, health, or score overrides.
export async function survival(page) {
  await page.setViewportSize({ width: 1120, height: 700 })
  await page.waitForFunction(() => !!window.inspectGame)
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => {
    const state = window.inspectGame()
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    const base = state.controls.poll.bind(state.controls)
    state.controls.poll = (game, dt) => {
      const cmd = base(game, dt),
        p = game.player,
        o = game.eye
      const z = game.enemies
        .filter((z) => z.hp > 0 && game.arena.clear(o, z, 0, 1.59))
        .sort((a, b) => distance(a, p) - distance(b, p))[0]
      if (z) {
        const x = z.x + Math.sin(z.yaw) * 0.218 * z.size
        const y = 1.62 * z.size
        const zz = z.z + Math.cos(z.yaw) * 0.218 * z.size
        const yaw = Math.atan2(o.x - x, o.z - zz)
        const pitch = Math.atan2(y - o.y, distance(o, { x, z: zz }))
        const mag = 1 + (game.gun.zoom - 1) * p.aim
        game.look((p.yaw - yaw) * mag, (p.pitch - pitch) * mag)
      }
      if (!game.swapLeft && game.ammo.rounds === 0) {
        const next = [0, 4, 5, 6, 7, 1, 3, 2].find((i) => game.weapons[i].rounds > 0)
        if (next !== undefined) game.equip(next)
        else cmd.reload = true
      }
      cmd.fire = !!z
      cmd.aim = !!z
      cmd.strafe = z && distance(p, z) < 3 ? 0.85 : 0
      cmd.forward = !z ? 0.45 : distance(p, z) < 3 ? -0.68 : 0
      return cmd
    }
    const play = () => {
      if (window.inspectGame().mode === 'play') window.frame(0.123)
      requestAnimationFrame(play)
    }
    requestAnimationFrame(play)
  })
  const check = async (expected) => {
    await page.waitForFunction(() => ['draft', 'won', 'lost'].includes(window.inspectGame().mode), null, {
      timeout: 90000,
    })
    const data = await page.evaluate(() => {
      const { mode, game } = window.inspectGame()
      return {
        mode,
        map: game.arena.name,
        wave: game.wave,
        kills: game.kills,
        heads: game.headshots,
        score: game.score,
        hp: game.player.hp,
        time: Math.round(game.time),
        index: Math.max(
          0,
          game.choices.findIndex((c) => ['power', 'heart', 'haste'].includes(c.id)),
        ),
      }
    })
    console.log(JSON.stringify(data))
    assert.equal(data.mode, expected)
    return data
  }
  for (let i = 0; i < 2; i++) {
    if (i) await page.locator('[data-action=map]').click()
    await page.locator('[data-action=start]').click()
    for (let j = 1; j <= 5; j++) {
      const s = await check('draft')
      assert.equal(s.wave, j)
      if (j === 1) {
        await page.waitForTimeout(240)
        await page.screenshot({ path: '.test/draft' + i + '.jpg', quality: 94 })
      }
      await page.locator('[data-action=perk]').nth(s.index).click()
    }
    const win = await check('won')
    assert.equal(win.kills, 135)
    await page.waitForTimeout(280)
    await page.screenshot({ path: '.test/win' + i + '.jpg', quality: 94 })
    await page.locator('[data-action=endless]').click()
    await page.locator('[data-action=perk]').nth(0).click()
    await page.waitForFunction(() => window.inspectGame().game.wave === 7)
    await page.keyboard.press('p')
    await page.locator('[data-action=home]').click()
  }
  await page.reload()
  assert.equal(await page.evaluate(() => window.inspectGame().prefs.location), 1)
  assert.ok(await page.evaluate(() => window.inspectGame().best > 18000))
}
