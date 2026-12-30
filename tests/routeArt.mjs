import { writeFile } from 'node:fs/promises'

// Build the garage previews from the same cameras, lights and meshes used
// in play. Only the world canvas is sampled, never the interface or save data.
export async function routeArt(page) {
  await page.locator('[data-action=track]').click()
  await page.locator('[data-action=club-course][data-index="2"]').click()
  await page.locator('[data-action=club-run][data-index="2"]').click()
  await page.waitForFunction(() => window.inspectGame().game?.vehicle)
  const uri = await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
      window.requestAnimationFrame = () => 0
    })
    const { game: g, view } = window.inspectGame()
    const atlas = document.createElement('canvas')
    const w = 306,
      h = 151
    atlas.width = 3 * w
    atlas.height = 4 * h
    const ctx = atlas.getContext('2d')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const source = view.renderer.domElement
    const scenes = [58, 375, 815, 1101, 1598, 1860, 2134, 2366, 2810, 3157, 3545, 3907]
    for (const [i, d] of scenes.entries()) {
      while (g.strip.distance < d) g.tick(1 / 90, { forward: 1, strafe: 0, boost: true })
      g.events.length = 0
      window.frame(0)
      ctx.drawImage(
        source,
        0,
        0,
        source.width,
        (source.width * h) / w,
        (i % 3) * w,
        Math.floor(i / 3) * h,
        w,
        h,
      )
    }
    return atlas.toDataURL('image/webp', 0.92)
  })
  await writeFile('art/routes.webp', Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'))
}
