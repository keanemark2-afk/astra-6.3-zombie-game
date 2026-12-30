import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

export async function infected(page) {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.locator('[data-action=start]').click()
  await page.waitForFunction(() => window.inspectGame().game?.time > 0)
  const light = () => page.evaluate(() => window.inspectGame().view.beam.intensity)
  assert.equal(await light(), 0)
  await page.keyboard.press('l')
  await page.waitForFunction(() => window.inspectGame().view.beam.intensity > 0)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('deadShift.1')).options.lights), 1)
  await page.keyboard.press('l')
  await page.waitForFunction(() => window.inspectGame().view.beam.intensity === 0)
  await page.keyboard.press('l')
  assert.equal(await page.evaluate(() => window.inspectGame().prefs.lights), 0)
  await page.keyboard.press('p')
  await page.waitForSelector('body[data-mode=pause]')
  const { shots, joints, triangles, bytes, vertices } = await page.evaluate(() => {
    const { game: g, view, prefs } = window.inspectGame()
    const canvas = document.querySelector('#world'),
      shots = {}
    view.arms.render = () => {}
    prefs.motion = false
    prefs.quality = 2
    view.resize()
    const draw = (key, fov, pitch) => {
      prefs.fov = fov
      g.player.pitch = pitch
      view.draw(g, 0, [])
      shots[key] = canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
    }
    const base = {
      ...g.enemies[0],
      size: 1,
      x: 0,
      z: 7.87,
      yaw: 0,
      phase: 0.44,
      id: 1,
      cd: 0.3,
      hit: 0,
      moving: 0.8,
    }
    g.enemies = [base]
    g.time = 2.18
    view.crowd.reset()
    draw('face', 29, -0.07)
    g.wave = 5
    g.waveTime = 4
    prefs.lights = 2
    draw('night', 40, -0.09)
    prefs.lights = 0
    draw('flashlight', 40, -0.09)
    if (!view.beam.intensity) throw Error('No automatic flashlight at night')
    g.wave = 1
    const actor = view.crowd.active.get(1)
    const geometry = actor.body.geometry
    const vertices = geometry.attributes.position.count
    const bytes =
      geometry.index.array.byteLength +
      Object.values(geometry.attributes).reduce((sum, a) => sum + a.array.byteLength, 0)
    const weights = geometry.attributes.skinWeight
    let soft = 0
    for (let i = 0; i < weights.count; i++) {
      const w = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)
      if (Math.abs(w - 1) > 1e-5) throw new Error('Joint weights sum to ' + w)
      if (weights.getY(i) > 0) soft++
    }
    if (soft < 400) throw new Error('Lost joint blending')
    const jawAtRest = actor.joints[3].rotation.x
    const joints = actor.joints.length,
      triangles = actor.body.geometry.index.count / 3
    Object.assign(base, { yaw: 1.12, wind: 0.11, delay: 0.42, action: 'bite' })
    draw('profile', 34, -0.14)
    if (actor.joints[3].rotation.x <= jawAtRest) throw new Error('Jaw stayed closed during bite')
    for (const [key, first, types] of [
      ['lot', 1, ['drifter', 'drifter', 'drifter', 'sprinter']],
      ['crew', 4, ['drifter', 'drifter', 'drifter', 'sprinter']],
      ['monsters', 11, ['leaper', 'siren', 'brute', 'bloater']],
      ['hunters', 23, ['skater', 'shade', 'siphon', 'medic', 'shell', 'cinder']],
      ['bosses', 41, ['manager', 'warden', 'headliner', 'conductor', 'keeper', 'usher']],
    ]) {
      g.enemies = types.map((kind, i) => {
        const x = (i - (types.length - 1) * 0.5) * 0.96
        return {
          ...base,
          kind,
          id: first + i,
          x,
          z: 6.62 - (types.length - 4) * 0.5,
          yaw: Math.atan2(-x, 3),
          moving: 1,
          reaching: 0.86,
          phase: i * 1.327 + 0.27,
          wind: 0,
        }
      })
      view.crowd.reset()
      draw(key, 50, -0.18)
      for (const { joints, body } of view.crowd.active.values()) {
        if (!joints.every((j) => j.matrixWorld.elements.every(Number.isFinite)))
          throw new Error(key + ' produced invalid joints')
        if (!body.boundingSphere || !body.frustumCulled) throw new Error(key + ' has unbounded geometry')
      }
    }
    return { shots, joints, triangles, bytes, vertices }
  })
  console.log('Infected geometry', { joints, triangles, vertices, bytes })
  for (const [key, data] of Object.entries(shots))
    await writeFile('.test/infected-' + key + '.jpg', Buffer.from(data, 'base64'))
  assert.equal(joints, 16)
  assert.ok(triangles < 30000)
  assert.ok(bytes < 850000, 'Unexpected duplicate skin buffers')
}
