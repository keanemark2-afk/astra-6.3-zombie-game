import { Arms } from '../src/arms'
import { Crowd } from '../src/zombies'
import { Game } from '../src/game'
import * as T from 'three'
import { Environment } from '../src/environment'
import '@fontsource/barlow-condensed/latin-900.css'
import '@fontsource/barlow-condensed/latin-800.css'

async function test() {
  await Promise.all([
    document.fonts.load('900 120px "Barlow Condensed"'),
    document.fonts.load('800 120px "Barlow Condensed"'),
  ])
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  document.body.appendChild(renderer.domElement)
  renderer.setSize(innerWidth, innerHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const env = new Environment(scene)
  const game = new Game(1, 0, 317)
  const crowd = new Crowd(scene)
  crowd.update(game.enemies, 0)
  const arms = new Arms()
  renderer.autoClear = false
  const camera = new T.PerspectiveCamera(74, innerWidth / innerHeight, 0.04, 180)
  function see(x = 0, z = 9.5, yaw = 0, pitch = -0.025, slot = 0) {
    camera.position.set(x, 1.56, z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    env.update(camera, 0)
    env.ground.reflect(renderer, scene, camera, 1)
    renderer.clear()
    renderer.render(scene, camera)
    game.slot = slot
    arms.pose(game, camera.aspect, true, 0.016)
    arms.render(renderer)
    console.log(renderer.info.render)
  }
  see()
  Object.assign(window, { see })
}
test()
