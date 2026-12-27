import * as T from 'three'
import { rackModel, setupLight } from '../src/arms'
import { weapon } from '../src/handtools'
import { GUNS } from '../src/content'
import { meleeWeapons } from '../src/melee'

// Render the same gun and melee meshes the player holds, once at asset
// build time. Opening the map or shopping in a running game is DOM-only.
function render() {
  const renderer = new T.WebGLRenderer()
  renderer.autoClear = false
  const masks: Record<string, string> = {}
  const scene = new T.Scene()
  setupLight(scene)
  const cam = new T.OrthographicCamera(-0.59, 0.59, 0.238, -0.238, 0.01, 8)
  const w = 520,
    h = 210
  const target = new T.WebGLRenderTarget(w, h, { samples: 4 })
  target.texture.colorSpace = T.SRGBColorSpace
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!

  renderer.setClearColor(0, 0)
  for (const i of [-1, -2, ...GUNS.keys()]) {
    const id = i < 0 ? meleeWeapons[-1 - i].kind : GUNS[i].id
    const m = i < 0 ? weapon(i === -2) : rackModel(GUNS[i].id)
    if (i < 0) m.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'ZXY')
    scene.add(m)
    const bounds = new T.Box3().setFromObject(m),
      center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3())
    cam.position.copy(center).add(new T.Vector3(-2.16, 0.68, 0.75))
    cam.lookAt(center)
    cam.zoom = Math.min(1.16 / size.z, 0.405 / (size.y + 0.15 * size.x))
    cam.updateProjectionMatrix()
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, cam)
    renderer.setRenderTarget(null)
    const buffer = new Uint8Array(w * h * 4)
    renderer.readRenderTargetPixels(target, 0, 0, w, h, buffer)
    const im = ctx.createImageData(w, h)
    for (let j = 0; j < h; j++) im.data.set(buffer.subarray(j * w * 4, (j + 1) * w * 4), (h - 1 - j) * w * 4)
    ctx.putImageData(im, 0, 0)

    if (renderer.getContext().isContextLost() || !buffer.some((v) => v))
      throw new Error('Failed to render ' + id)
    masks[id] = canvas.toDataURL('image/webp', 0.96)
    scene.remove(m)
    m.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
  }
  target.dispose()
  renderer.dispose()
  return masks
}
Object.assign(window, { renderWeapons: render })
