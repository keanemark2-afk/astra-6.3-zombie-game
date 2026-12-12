import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Record the real render and audio mix, with a small input driver that takes
// the place of a player. Both takes start at wave 1 with a normal loadout.
export async function preview(page) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForFunction(() => !!window.inspectGame)
  await page.evaluate(() => document.fonts.ready)
  for (const cinema of [false, true]) {
    if (cinema) {
      await page.locator('[data-action=map]').click()
      await page.locator('[data-action=arsenal]').click()
      await page.locator('.weapon').nth(8).click()
      await page.locator('[data-action=equip]').click()
    }
    await page.locator('[data-action=start]').click()
    await page.waitForFunction(() => window.inspectGame().game.time > 0.04)
    const stats = await page.evaluate(async (cinema) => {
      const { view, game: g, sound, hud, controls } = window.inspectGame()
      const input = controls.poll.bind(controls)
      const draw = hud.draw.bind(hud)
      const composite = document.createElement('canvas')
      composite.width = innerWidth
      composite.height = innerHeight
      const ctx = composite.getContext('2d', { alpha: false })
      const grab = () => {
        ctx.drawImage(view.renderer.domElement, 0, 0, innerWidth, innerHeight)
        ctx.drawImage(hud.canvas, 0, 0, innerWidth, innerHeight)
      }
      // Omit the one-time keyboard tip as in subsequent playthroughs.
      hud.reset(false)
      const stream = composite.captureStream(30)
      const audio = sound.ctx.createMediaStreamDestination()
      const limiter = sound.ctx.createDynamicsCompressor()
      limiter.threshold.value = -16
      limiter.knee.value = 9
      limiter.ratio.value = 6
      limiter.attack.value = 0.004
      limiter.release.value = 0.195
      sound.master.connect(limiter)
      limiter.connect(audio)
      stream.addTrack(audio.stream.getAudioTracks()[0])
      const mimeType = 'video/webm;codecs=vp8,opus'
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 10000000,
        audioBitsPerSecond: 160000,
      })
      const chunks = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      let finish
      const done = new Promise((resolve) => {
        finish = resolve
      })
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: mimeType })
        const reader = new FileReader()
        reader.onloadend = () => {
          window.captureData = reader.result.split(',').pop()
          finish()
        }
        reader.readAsDataURL(blob)
      }
      let target,
        lastKill = 0,
        kills = 0,
        frames = 0
      const cuts = []
      const start = g.time
      const delta = (a) => Math.atan2(Math.sin(a), Math.cos(a))
      const clamp = (a, m) => Math.min(m, Math.max(-m, a))
      const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
      controls.poll = (game, dt) => {
        const cmd = input(game, dt)
        const p = game.player,
          t = game.time - start
        if (game.kills !== kills) {
          lastKill = t
          kills = game.kills
          cuts.push([kills, game.gun.name, t.toFixed(2)])
        }
        const wanted = cinema ? (kills < 1 ? 8 : kills < 4 ? 10 : 11) : kills < 2 ? 0 : kills < 4 ? 2 : 7
        if (game.slot !== wanted && t - lastKill > 0.25) game.equip(wanted)
        const yawTo = (z) => Math.atan2(p.x - z.x, p.z - z.z)
        if (!target || !target.hp || !game.arena.clear(p, target, 0, 1.52)) {
          const priority = (z) => dist(p, z) + Math.abs(delta(p.yaw - yawTo(z))) * 4.5
          target = g.enemies
            .filter((z) => z.hp > 0 && g.arena.clear(p, z, 0, 1.52))
            .sort((a, b) => priority(a) - priority(b))[0]
        }
        if (!target) {
          cmd.forward = 0.4
          return cmd
        }
        const r = dist(p, target)
        const yaw = delta(p.yaw - yawTo(target))
        const headshot = (game.slot === 0 && kills === 0) || game.slot === 7 || game.slot === 11
        const pitch = p.pitch - Math.atan2((headshot ? 1.62 : 1.17) * target.size - game.eye.y, r)
        const turn = clamp(yaw * 6.9, 2.72)
        if (t > 0.38 && (!kills || t - lastKill > 0.16)) {
          game.look((turn + 0.021 * Math.cos(t * 6)) * dt, clamp(pitch * 8, 0.86) * dt)
        }
        cmd.forward = Math.abs(yaw) > 0.6 ? 0 : r > 5.1 ? 0.77 : r < 2.8 ? -0.47 : 0.08
        cmd.strafe = !kills ? 0.025 : Math.sin(t * 1.8) * 0.26
        cmd.fire =
          t > 1.59 &&
          (!kills || t - lastKill > 0.52) &&
          Math.abs(yaw) < 0.18 / Math.max(r / 2.7, 1) &&
          Math.abs(pitch) < 0.09
        return cmd
      }
      hud.draw = (...args) => {
        draw(...args)
        frames++
        grab()
        const elapsed = g.time - start
        if (
          recorder.state === 'recording' &&
          (elapsed > 10.75 || (g.phase === 'cleared' && g.clearTime < 0.68))
        )
          recorder.stop()
      }
      recorder.start(500)
      await done
      sound.master.disconnect(limiter)
      limiter.disconnect()
      for (const track of stream.getTracks()) track.stop()
      controls.poll = input
      hud.draw = draw
      return { cuts, frames, hp: g.player.hp, length: g.time - start, size: window.captureData.length }
    }, cinema)
    console.log(JSON.stringify(stats))
    assert.ok(stats.frames > 180 && stats.cuts.length >= 4 && stats.size > 100000)
    const data = await page.evaluate(() => window.captureData)
    await writeFile('.test/' + (cinema ? 'drive-in' : 'motel') + '.webm', Buffer.from(data, 'base64'))
    await page.keyboard.press('p')
    await page.locator('[data-action=home]').click()
  }
}
