import assert from 'node:assert/strict'

// Stand in for a browser's standard-mapped controller, with real frame boundaries.
export async function controller(page) {
  await page.waitForFunction(() => !!window.inspectGame)
  await page.bringToFront()
  await page.evaluate(() => {
    window.feedback = []
    const pad = {
      vibrationActuator: { playEffect: async (type, params) => window.feedback.push({ type, ...params }) },
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => (pad.connected ? [pad] : []) })
    window.usePad = async ([pressed, axes, n]) => {
      pad.connected = !!pressed
      if (pressed)
        pad.buttons.forEach((b, i) => {
          b.pressed = pressed.includes(i)
          b.value = Number(b.pressed)
        })
      pad.axes = axes || [0, 0, 0, 0]
      for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done))
    }
  })
  const hold = (buttons, axes, frames = 2) =>
    page.evaluate((state) => window.usePad(state), [buttons, axes, frames])
  const tap = async (i) => {
    await hold([i])
    await hold([])
  }
  const mode = async (name) => assert.equal(await page.getAttribute('body', 'data-mode'), name)
  const snap = async (name) => page.screenshot({ path: '.test/controller' + name + '.jpg', quality: 95 })
  const [A, B, X, Y, LB, RB, LT, RT, , START, , R3, UP, DOWN, LEFT, RIGHT] = Array.from(
    { length: 16 },
    (_, i) => i,
  )
  await hold([], [0.1, 0.05, -0.05, 0.1])
  assert.ok(!(await page.locator('body.using-pad').count()))
  await tap(RIGHT)
  assert.equal(await page.evaluate(() => window.inspectGame().prefs.location), 1)
  await snap('Menu')
  for (let i = 0; i < 7; i++) await tap(DOWN)
  await tap(A)
  await mode('settings')
  await tap(RIGHT)
  assert.equal(await page.evaluate(() => window.inspectGame().prefs.difficulty), 2)
  await tap(LEFT)
  await tap(B)
  await mode('home')
  for (let i = 0; i < 6; i++) await tap(DOWN)
  await tap(A)
  await mode('help')
  assert.ok((await page.locator('.controls').innerText()).includes('RT'))
  await tap(B)
  await mode('home')
  for (let i = 0; i < 5; i++) await tap(DOWN)
  await tap(A)
  await mode('arsenal')
  await tap(RIGHT)
  assert.equal(await page.locator('[data-action=equip]').count(), 0)
  assert.ok(await page.locator('[data-action=audition]').isEnabled())
  await tap(A)
  await mode('arsenal')
  await tap(B)
  await mode('home')
  for (let i = 0; i < 4; i++) await tap(DOWN)
  await tap(A)
  await mode('challenges')
  await tap(DOWN)
  const rallyCar = page.locator('[data-action="ride-shop"]')
  const initialCar = await rallyCar.innerText()
  await tap(RB)
  assert.notEqual(await rallyCar.innerText(), initialCar)
  await tap(LB)
  assert.equal(await rallyCar.innerText(), initialCar)
  assert.equal(await page.locator('[data-action="mission"]:focus').getAttribute('data-index'), '1')
  await tap(A)
  await mode('play')
  assert.equal(await page.evaluate(() => window.inspectGame().game.challenge.id), 'signal')
  await tap(DOWN)
  assert.ok(await page.evaluate(() => !!window.inspectGame().game.decoy))
  await tap(START)
  await tap(UP)
  await tap(A)
  await mode('home')
  for (let i = 0; i < 3; i++) await tap(DOWN)
  await tap(A)
  await mode('play')
  await hold([A], [1, 0, 0, 0], 4)
  assert.ok(
    await page.evaluate(
      () => window.inspectGame().game.vehicle.steer > 0.1 && window.inspectGame().game.vehicle.boosting,
    ),
  )
  await hold([])
  await tap(START)
  await mode('pause')
  await tap(UP)
  await tap(A)
  await mode('home')
  await tap(A)
  await mode('play')
  await tap(RIGHT)
  await page.waitForFunction(() => !!window.inspectGame().game.vehicle)
  await tap(R3)
  await mode('garage')
  await tap(RIGHT)
  await tap(A)
  assert.equal(await page.evaluate(() => window.inspectGame().club.page), 'dealer')
  await tap(RB)
  assert.equal(await page.evaluate(() => window.inspectGame().club.id), 'corvette')
  await hold([], [0, 0, 0.8, 0], 6)
  await snap('Club')
  await tap(B)
  await mode('play')
  await tap(LEFT)
  assert.ok(await page.evaluate(() => Math.sin(window.inspectGame().game.vehicle.yaw) < 0))
  await page.evaluate(() => {
    const { game: g } = window.inspectGame()
    Object.assign(g.vehicle, { x: -117, z: 3.46, yaw: 0, speed: 19 })
    Object.assign(g.player, { x: -117, z: 3.46, yaw: 0 })
  })
  await page.waitForFunction(() => window.feedback.length > 0)
  assert.equal(await page.evaluate(() => window.feedback[0].type), 'dual-rumble')
  await tap(UP)
  await mode('arsenal')
  await tap(DOWN)
  assert.equal(await page.locator('.map-stop:focus').count(), 1)
  await tap(A)
  await mode('play')
  assert.equal(await page.evaluate(() => window.inspectGame().game.world.pin), 0)
  await tap(START)
  await mode('pause')
  await tap(UP)
  await tap(A)
  await mode('home')
  await tap(DOWN)
  await tap(DOWN)
  await tap(A)
  await mode('play')
  assert.ok(!(await page.evaluate(() => document.pointerLockElement)))
  await tap(RIGHT)
  assert.equal(await page.evaluate(() => window.inspectGame().game.vehicle?.kind), 'car')
  await hold([RT], [0.26, 0, 0, 0], 6)
  await page.waitForFunction(() => window.inspectGame().game.vehicle.speed > 1)
  await hold([A, RT])
  await page.waitForFunction(() => window.inspectGame().game.vehicle.boosting)
  await hold([B])
  assert.ok(await page.evaluate(() => window.inspectGame().game.vehicle.braking))
  await tap(Y)
  assert.ok(await page.evaluate(() => window.inspectGame().game.cockpit))
  await tap(Y)
  await hold([X])
  assert.ok(await page.evaluate(() => window.inspectGame().game.rearView))
  await hold([])
  assert.ok(await page.evaluate(() => !window.inspectGame().game.rearView))
  await tap(RIGHT)
  await tap(LEFT)
  assert.equal(await page.evaluate(() => window.inspectGame().game.melee?.kind), 'bat')
  await tap(LT)
  await page.waitForFunction(() => window.inspectGame().game.heavy && window.inspectGame().game.swing > 0)
  await tap(Y)
  await page.evaluate(() => {
    const g = window.inspectGame().game
    Object.assign(g.player, { x: 0, z: 9.5, yaw: 0, pitch: -0.025 })
  })
  await hold([LT, RT], [0.1, -0.94, 0.54, 0.6])
  await page.waitForFunction(
    () => {
      const { game: g } = window.inspectGame()
      return (
        g.player.aim > 0.7 &&
        g.player.z < 9.4 &&
        g.player.yaw < 0 &&
        g.player.pitch < -0.025 &&
        g.ammo.rounds < 12
      )
    },
    null,
    { timeout: 4000 },
  )
  await hold([])
  await tap(X)
  assert.ok(await page.evaluate(() => window.inspectGame().game.reloadLeft > 0))
  await tap(A)
  assert.ok(await page.evaluate(() => window.inspectGame().game.player.dashCD > 0))
  await tap(RB)
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 12)
  await page.evaluate(() => {
    const g = window.inspectGame().game
    Object.assign(g.player, { x: 0, z: 15, dx: 0, dz: 0, dash: 0, vx: 0, vz: 0 })
  })
  await tap(UP)
  await mode('arsenal')
  await tap(A)
  await mode('arsenal')
  const selectRiot = async () => {
    await tap(DOWN)
    await tap(DOWN)
    await tap(RIGHT)
    assert.equal(await page.locator('.weapon:focus').getAttribute('data-index'), '2')
  }
  await selectRiot()
  await tap(A)
  await mode('arsenal')
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 2)
  await tap(B)
  await mode('play')
  await tap(LB)
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 12)
  await tap(Y)
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 2)
  await tap(UP)
  await mode('arsenal')
  await selectRiot()
  await tap(X)
  assert.equal(await page.locator('.wallet').innerText(), '50 CR')
  assert.equal(await page.evaluate(() => window.inspectGame().game.slot), 12)
  await tap(B)
  await mode('play')
  await tap(START)
  await mode('pause')
  await tap(B)
  await mode('play')
  await page.evaluate(() => {
    const g = window.inspectGame().game
    g.enemies = []
    g.queue = []
    const box = g.caches[0]
    Object.assign(g.player, { x: box.x, z: box.z + 1.88, vx: 0, vz: 0, dashCD: 0 })
  })
  await hold([])
  await tap(A)
  assert.ok(
    await page.evaluate(() => {
      const g = window.inspectGame().game
      return g.caches[0].openedAt && g.player.dashCD === 0 && g.shop.credits > 50
    }),
  )
  await tap(R3)
  await mode('draft')
  await tap(RIGHT)
  const perk = await page.evaluate(() => window.inspectGame().game.choices[1].id)
  await tap(A)
  await mode('play')
  assert.equal(await page.evaluate(() => window.inspectGame().game.perks[0]), perk)
  await hold(null)
  await mode('pause')
  await page.locator('[data-action=resume]').click()
  await mode('play')
  assert.ok(!(await page.locator('body.using-pad').count()))
  await page.keyboard.press('p')
  await page.locator('[data-action=home]').click()
  await page.locator('[data-action=death]').click()
  await page.locator('[data-action=club-run][data-index="3"]').click()
  await page.waitForSelector('#touch.death-run', { state: 'attached' })
  await hold([])
  await tap(LB)
  assert.equal(await page.evaluate(() => window.inspectGame().game.vehicle.tune.mount), 2)
  await hold([RT], undefined, 5)
  assert(await page.evaluate(() => window.inspectGame().game.strip.armed))
  await page.evaluate(() => {
    const g = window.inspectGame().game
    for (let i = 0; i < 310; i++) g.tick(1 / 90, { forward: 1, strafe: 0, fire: false })
  })
  await hold([RT, RB], undefined, 8)
  assert(await page.evaluate(() => window.inspectGame().game.vehicle.turret.heat > 0))
  await tap(LEFT)
  assert.equal(await page.evaluate(() => window.inspectGame().game.strip.armed), false)
  await tap(R3)
  await mode('garage')
  console.log(
    'Controller emulation verified Death Race, weapon swapping, maps, challenges, rally car selection, decoys, settings, arsenal, help, movement, aim, firing, reload, dash, weapons, perks, pause, unplug and returning to mouse',
  )
}
