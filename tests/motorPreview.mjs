// Scripted shots for the Motor Club preview. The test browser gets its own
// profile. Use the real shop, events, camera, simulation and sound graph.
export async function showroomFrames(page, fps, append) {
  for (let i = 0; i < 6 * fps; i++) {
    await page.evaluate(
      ({ i, fps }) => {
        const { view, club } = window.inspectGame()
        const t = i / fps
        if (i === 0) club.change('club-pick', 7)
        if (t === 1) club.change('club-pick', 9)
        if (t === 2) club.change('club-pick', 4)
        if (t === 3.5) club.change('club-buy')
        if (t === 4) club.change('club-kit', 0)
        if (t === 5) club.change('club-tab', 2)
        const stage = club.stage
        stage.yaw = t < 1 ? 1.16 - t * 0.65 : t < 2 ? 0.54 + (t - 1) * 0.69 : 0.48 + (t - 2) * 0.56
        stage.lift = 0.19 + 0.061 * Math.sin(t * 2)
        club.draw(view.renderer, 0, false)
      },
      { i, fps },
    )
    await append(await page.screenshot({ type: 'jpeg', quality: 96 }))
  }
  await page.evaluate(() => {
    const { sound } = window.inspectGame()
    sound.mix.one('ignition', 0.42, 0.96)
    sound.mix.one('pull', 0.22, 0.99, -0.18, undefined, 1.72)
    for (const t of [1, 2, 5]) sound.mix.one('tap', 0.22, 1.19, 0, undefined, t)
    sound.mix.one('pickup', 0.35, 1.15, 0, undefined, 3.5)
    sound.mix.one('slide', 0.47, 1, 0, undefined, 4)
    sound.mix.one('release', 0.26, 1.05, 0.2, undefined, 4.24)
    document.querySelector('[data-action=club-start]').click()
    if (window.inspectGame().game?.vehicle?.kind !== 'f40') throw new Error('Preview purchase failed')
  })
}

// Runs inside the development build only. Stage two collisions after the
// sprint, using the same input and actual impact physics as normal play.
export function motorRun() {
  const { game: g, view, hud } = window.inspectGame()
  const car = g.vehicle
  const resetRoad = (x, speed) => {
    g.enemies = []
    g.events = []
    g.world.result = g.world.income = undefined
    g.chain = 0
    g.cockpit = false
    view.reset()
    hud.reset(false)
    car.park()
    car.damage.reset()
    Object.assign(car, { x, z: 10.05, yaw: Math.PI / 2, speed, blood: 0, occupied: true })
    Object.assign(g.player, { x, z: 10.05, yaw: car.yaw, pitch: 0, shake: 0 })
  }
  let kills,
    rolled = false
  window.story = (time) => {
    g.cockpit = time >= 5.8 && time < 8.3
    if (time === 13.5) {
      if (g.world.result?.payout !== 205) throw new Error('Missing sprint reward')
      kills = g.kills
      resetRoad(-132, 21)
      g.spawn('drifter', { x: -150.95, z: 9.84 })
      g.spawn('sprinter', { x: -151.15, z: 10.96 })
    }
    if (time === 16.5) {
      if (g.kills < kills + 2) throw new Error('Missing impact')
      resetRoad(-116, 42)
      const cab = g.cars.find((c) => c.kind === 'cab')
      cab.park()
      cab.damage.reset()
      Object.assign(cab, { x: -148, z: 12.52, yaw: 0 })
    }
    if (time > 16.5 && g.cars.some((c) => c.air > 2)) rolled = true
    if (time === 19.5) {
      if (!rolled) throw new Error('Expected rollover')
      if (!car.damage.wear || !g.tow()) throw new Error('Missing tow')
      view.reset()
      hud.reset(false)
    }
    if (time > 14.23 && time < 15.6) return 0.28
    if (time > 17.1 && time < 18.4) return 0.46
    return 1
  }
}
