import assert from 'node:assert/strict'
import { film } from './routePreview.mjs'
import { startOffline, freeze } from './foley.mjs'
export async function neighbours(page, mobile) {
  page.setDefaultTimeout(45000)
  if (mobile) await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => Object.assign(window.inspectGame().prefs, { muted: true, quality: 1, fov: 66 }))
  const world = page.locator('[data-action=world]')
  if (mobile) await world.tap()
  else await world.click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(resolve))
    window.requestAnimationFrame = () => 0
    const { game: g, view, hud } = window.inspectGame()
    g.enemies = []
    g.time = 14
    hud.reset(false)
    window.visit = (x, z, yaw, pitch, frames, third = false) => {
      const p = g.player
      Object.assign(p, { x, z, yaw, pitch, vx: 0, vz: 0, y: 0 })
      g.thirdPerson = third
      const locals = g.world.here.neighbours
      for (let i = 0; i < frames; i++) {
        if (third) g.tick(1 / 90, { forward: 1, strafe: 0, sprint: true })
        else locals.tick(g, 1 / 90)
      }
      const events = g.events.splice(0)
      view.draw(g, 0.06, events)
      hud.draw(g, view.cam, events, 0.06, navigator.maxTouchPoints > 0, false, false, true, true)
      return {
        place: g.neighbour?.name,
        talk: locals.speech?.line,
        people: [...view.people.models.values()].filter((m) => m.body.visible).length,
        tri: view.renderer.info.render.triangles,
      }
    }
  })
  const snap = async (name, fn, arg) => {
    const stats = await page.evaluate(fn, arg)
    console.log(name, stats)
    await page.screenshot({
      path: '.test/' + (mobile ? 'mobile-' : '') + 'local-' + name + '.jpg',
      quality: 95,
    })
    return stats
  }
  const start = await snap('town', () => window.visit(0, 9.5, 0, -0.087, 163))
  assert.ok(start.people >= 3)
  const run = await snap('run', () => {
    const stats = window.visit(-152, 10.05, Math.PI / 2, -0.11, 54, true)
    const { run, vx } = window.inspectGame().game.player
    return { ...stats, run, vx }
  })
  assert.ok(run.run > 0.9 && run.vx < -6.9)
  for (const [key, zone] of [
    ['home', 0],
    ['clock', 0],
    ['city', 1],
    ['hotel', 1],
  ]) {
    await snap(
      key,
      ([key, zone]) => {
        const g = window.inspectGame().game
        if (g.world.index !== zone) {
          g.world.cross()
          g.enterRegion()
        }
        const { rooms } = g.world.here.plan
        const l = (window.building =
          key === 'hotel'
            ? rooms.find((l) => l.room.theme === 'hotel')
            : key === 'clock'
              ? rooms.find((l) => l.kind === 'clock')
              : rooms[0])
        const offset = key === 'home' ? -3.8 : 3
        return window.visit(
          l.x + offset,
          l.z - l.side * (l.d / 2 + 9),
          Math.atan2(offset, -l.side * 10),
          0.114,
          120,
        )
      },
      [key, zone],
    )
    await snap(key + '-room', () => {
      const l = window.building
      return window.visit(l.x, l.z - l.side * (l.d / 2 - 0.5), l.side === 1 ? Math.PI - 0.18 : 0.18, -0.082, 90)
    })
    if (key === 'hotel')
      await snap('lobby', () => {
        const l = window.building
        return window.visit(l.x, l.z, l.side === 1 ? Math.PI : 0, -0.07, 0, true)
      })
    if (key === 'home') {
      const position = await page.evaluate(() => {
        const g = window.inspectGame().game
        const a = g.world.here.neighbours.people.find((a) => a.weapon === 'swift')
        for (let j = 0; j < 24; j++) {
          const yaw = (j * Math.PI) / 12,
            x = a.x + Math.sin(yaw) * 1.88,
            z = a.z + Math.cos(yaw) * 1.88
          if (!g.arena.free({ x, z }, 0.45)) continue
          Object.assign(g.player, { x, z, yaw })
          if (g.neighbour !== a || g.nearbyCar) continue
          return { x, z, yaw }
        }
      })
      assert.ok(position)
      if (mobile) await page.locator('[data-input=jump]').tap({ timeout: 4500 })
      else await page.keyboard.press('e')
      const talk = await snap(
        'talk',
        ({ x, z, yaw }) => {
          const { game: g, controls } = window.inspectGame()
          for (let i = 0; i < 39; i++) g.tick(1 / 90, controls.poll(g, 1 / 90))
          return { ...window.visit(x, z, yaw, -0.127, 0), gun: g.gun.id }
        },
        position,
      )
      assert.equal(talk?.gun, 'swift')
      assert.ok(talk.talk)
    }
  }
  for (const [name, x] of [
    ['downtown', -200],
    ['forest', -1190],
    ['pass', -1340],
  ]) {
    await snap(
      name,
      (x) => {
        const { lane, slope } = window.previewTools
        return window.visit(x, lane(x), Math.PI / 2 - Math.atan(slope(x)), -0.047, 30)
      },
      x,
    )
  }
  const encounter = await snap('street', () => {
    const { game: g } = window.inspectGame()
    const locals = g.world.here.neighbours
    for (const a of locals.people.filter((a) => a.sidewalk)) {
      for (const yaw of [Math.PI / 2, -Math.PI / 2]) {
        const x = a.x + Math.sin(yaw) * 1.46,
          z = a.z
        if (!g.arena.free({ x, z }, 0.4)) continue
        Object.assign(g.player, { x, z, yaw, pitch: -0.15 })
        locals.tick(g, 1 / 90)
        if (g.neighbour !== a || g.nearbyCar || g.nearbyCase) continue
        window.localTarget = a
        return { ...window.visit(x, z, yaw, -0.15, 1), balance: g.shop.credits, cash: a.cash }
      }
    }
  })
  assert(!!encounter)
  const interact = async () => {
    if (mobile) await page.locator('[data-input=jump]').tap({ timeout: 4500 })
    else await page.keyboard.press('e')
  }
  if (mobile) {
    await page.locator('[data-input=fists]').tap({ timeout: 4500 })
    await page.locator('[data-input=fire]').tap({ timeout: 4500 })
  } else await page.keyboard.press('x')
  const hit = await snap('surrender', () => {
    const { game: g, controls } = window.inspectGame(),
      p = g.player
    for (let i = 0; i < 63; i++) g.tick(1 / 90, controls.poll(g, 1 / 90))
    return {
      ...window.visit(p.x, p.z, p.yaw, p.pitch, 0),
      surrender: g.extortionTarget() === window.localTarget,
    }
  })
  assert(hit.surrender)
  await interact()
  const result = await snap('cash', () => {
    const { game: g, controls } = window.inspectGame(),
      p = g.player
    for (let i = 0; i < 26; i++) g.tick(1 / 90, controls.poll(g, 1 / 90))
    return {
      ...window.visit(p.x, p.z, p.yaw, p.pitch, 0),
      credits: g.shop.credits,
      panic: window.localTarget.panic,
    }
  })
  assert.equal(result.credits, encounter.balance + encounter.cash)
  assert(result.panic)
  const rolling = await snap('door', () => {
    const { game: g } = window.inspectGame()
    g.tick(1 / 90, { forward: 0, strafe: 0 })
    for (const car of g.world.traffic.nearby) {
      if (car.speed < 5 || car.recoil) continue
      const at = car.point(-car.w - 1.17, 0)
      if (!g.arena.free(at, 0.38)) continue
      const yaw = car.yaw - Math.PI / 2
      Object.assign(g.player, at, { yaw, pitch: -0.27 })
      if (g.nearbyCar !== car) continue
      window.rolling = car
      return { ...window.visit(at.x, at.z, yaw, -0.27, 1), model: car.kind }
    }
  })
  assert(rolling)
  await interact()
  const takeover = await snap('takeover', () => {
    const { game: g, controls } = window.inspectGame(),
      p = g.player
    g.tick(1 / 90, controls.poll(g, 1 / 90))
    return {
      ...window.visit(p.x, p.z, p.yaw, p.pitch, 0),
      driver: g.vehicle === window.rolling && g.vehicle.speed > 0,
    }
  })
  assert(takeover.driver)
}

// Staged camera cuts with normal game controls, footfalls and conversation.
// Keep the tour quiet so viewers can see the residents' routine.
async function recordWalk({ fps, seconds }) {
  const { game: g, view, controls, hud, sound } = window.inspectGame()
  const audio = sound.ctx
  const target = document.createElement('canvas')
  target.width = innerWidth
  target.height = innerHeight
  const c = target.getContext('2d', { alpha: false })
  const p = g.player,
    w = g.world
  const home = w.here.plan.rooms[0],
    hall = w.here.plan.rooms.find((l) => l.kind === 'clock')
  const scout = w.here.neighbours.people.find((a) => a.weapon === 'swift')
  let rendered,
    gained,
    local = 0,
    scene = '',
    pressed = false
  const smooth = (v) => {
    const k = Math.max(0, Math.min(1, v))
    return k * k * (3 - 2 * k)
  }
  function cut(key, x, z, yaw, pitch, third = false) {
    scene = key
    console.log('Filming ' + scene)
    Object.assign(p, { x, z, yaw, pitch, vx: 0, vz: 0, y: 0, move: 0, run: 0, sprint: 0 })
    g.thirdPerson = third
    g.enemies.length = 0
    g.events.length = 0
    hud.reset(false)
    g.steps.rest()
  }
  controls.poll = () => {
    const cmd = { forward: 0, strafe: 0, aim: false, sprint: false, dash: false, fire: false, reload: false }
    if (scene === 'motel') {
      p.yaw = 0.31 - 0.61 * smooth(local / 3.1)
      cmd.forward = 0.23
    }
    if (scene === 'run') {
      cmd.forward = 1
      cmd.sprint = local > 0.4
    }
    if (scene === 'porch') {
      cmd.forward = local < 3.07 ? 0.84 : 0
      p.pitch = 0.108 - 0.18 * smooth((local - 0.29) / 2.38)
    }
    if (scene === 'scout' && local > 0.58 && !pressed && g.neighbour === scout) {
      cmd.interact = true
      pressed = true
    }
    if (scene === 'hall' || scene === 'cafe') {
      cmd.forward = 0.73
      p.pitch = 0.23 - 0.28 * smooth(local / 2.52)
    }
    return cmd
  }
  g.time = 14
  for (const region of [0, 1]) for (let i = 0; i < 7; i++) w.encounters.set(region + ' / ' + i, g.time)
  for (let frame = 0; frame < fps * seconds; frame++) {
    const time = frame / fps
    if (time === 0) cut('motel', 0, 9.5, 0.31, -0.052)
    if (time === 3) cut('run', -144, 10.05, Math.PI / 2, -0.088, true)
    if (time === 6) cut('porch', home.x, home.z + home.d / 2 + 10, 0, 0.108)
    if (time === 9.5) {
      let found = false
      for (let j = 0; j < 36; j++) {
        const a = (j * Math.PI) / 18,
          x = scout.x + Math.sin(a) * 2.07,
          z = scout.z + Math.cos(a) * 2.07
        if (!g.arena.free({ x, z }, 0.48)) continue
        Object.assign(p, { x, z, yaw: a })
        if (g.neighbour !== scout) continue
        cut('scout', x, z, a, -0.106)
        found = true
        break
      }
      if (!found) throw Error('Scout beyond reach')
    }
    if (time === 13) {
      gained = g.gun.id
      cut('hall', hall.x, hall.z + hall.d / 2 + 12, 0, 0.23)
    }
    if (time === 15.5) {
      w.cross()
      g.enterRegion()
      const cafe = w.here.plan.rooms[0]
      cut('cafe', cafe.x, cafe.z + cafe.d / 2 + 9, 0, 0.23)
    }
    local = time - [0, 3, 6, 9.5, 13, 15.5].filter((t) => t <= time).at(-1)
    window.frame(1 / fps)
    c.drawImage(view.renderer.domElement, 0, 0, innerWidth, innerHeight)
    c.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
    const fade = Math.min(1, frame / 8, (fps * seconds - frame - 1) / 12)
    if (fade < 1) {
      c.fillStyle = 'rgba(0,0,0,' + (1 - fade) + ')'
      c.fillRect(0, 0, innerWidth, innerHeight)
    }
    const next = frame + 1 < fps * seconds ? audio.suspend((frame + 1) / fps) : null
    if (!rendered) rendered = audio.startRendering()
    else await audio.resume()
    await window.appendFrame(target.toDataURL('image/jpeg', 0.944))
    if (next) await next
  }
  return { pcm: window.readPCM(await rendered), gained }
}
export async function walkingTour(page) {
  const fps = 30,
    seconds = 19
  await page.setViewportSize({ width: 1152, height: 648 })
  await startOffline(page, seconds)
  await page.evaluate(() => Object.assign(window.inspectGame().prefs, { quality: 1, fov: 66 }))
  await page.locator('[data-action=world]').click()
  await freeze(page)
  const result = await film(page, '.test/walking-tour', recordWalk, { fps, seconds })
  assert.equal(result.gained, 'swift')
}
