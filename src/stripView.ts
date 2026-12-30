import { landscape } from './landscape'
import { regions, type Section } from './routes'
import { Atmosphere } from './atmosphere'
import { DeathView } from './deathView'
import * as T from 'three'
import { Shapes, neon, matte, paint, panel, glow } from './geometry'
import { sky } from './sky'
import { motorpool } from './motorpool'
import { rng } from './math'
import type { Strip } from './strip'
import type { Car } from './driving'

const creamRoad = 0xefe4cc
const blue = new T.Color(0x7d9ce8),
  moon = new T.Color(0x95aded),
  night = new T.Color(0x463362)
// Wrap only the roadside scenery. The cars and timing gates use real metres.
function sign(text: string, accent: string) {
  return paint(1024, 144, (c) => {
    c.fillStyle = '#0a1928'
    c.fillRect(0, 0, 1024, 144)
    c.fillStyle = accent
    c.fillRect(0, 0, 1024, 7)
    c.fillRect(0, 137, 1024, 7)
    c.font = 'italic 900 99px "Barlow Condensed",sans-serif'
    c.textAlign = 'center'
    c.fillText(text, 512, 105, 810)
    for (const side of [0, 1])
      for (let i = 0; i < 3; i++) {
        const x = side * 909 + 28 * i
        c.beginPath()
        c.moveTo(x, 127)
        c.lineTo(x + 18, 127)
        c.lineTo(x + 64, 16)
        c.lineTo(x + 46, 16)
        c.fill()
      }
  })
}
function arch(text: string | T.Texture, finish = false) {
  const root = new T.Group(),
    frame = new Shapes(),
    lights = new Shapes()
  for (const s of [-1, 1]) {
    frame.box(s * 9.45, 3.2, 0, 0.54, 6.4, 0.55, 0x172739)
    lights.box(s * 9.45, 3.05, 0.29, 0.18, 5.6, 0.05, finish ? 0xff883e : 0x55ffe2)
  }
  frame.box(0, 6.65, 0, 19.6, 2.24, 0.53, 0x101d29)
  for (let i = 0; i < 38; i++)
    for (let j = 0; j < 2; j++)
      lights.box(i * 0.5 - 9.25, 0.022, j * 0.5, 0.5, 0.012, 0.5, (i + j) % 2 ? 0x112030 : 0xe2f0dc)
  frame.mesh(root, matte)
  lights.mesh(root, neon)
  panel(
    root,
    typeof text === 'string' ? sign(text, finish ? '#ffc467' : '#75fae0') : text,
    0,
    6.65,
    0.29,
    15.2,
    2.12,
  )
  return root
}
function pavement() {
  const tex = paint(512, 1024, (c) => {
    const rand = rng(842)
    c.fillStyle = '#504f58'
    c.fillRect(0, 0, 512, 1024)
    for (let i = 0; i < 46000; i++) {
      c.fillStyle = rand() < 0.5 ? '#161c273b' : '#d7d8cd1c'
      c.fillRect(rand() * 512, rand() * 1024, 1.7, 2.4)
    }
    for (let i = 0; i < 135; i++) {
      c.fillStyle = '#02081c07'
      c.fillRect(rand() * 512, 0, rand() * 8, 1024)
    }
    for (const mid of [121, 204, 308, 391]) {
      const g = c.createLinearGradient(mid - 31, 0, mid + 31, 0)
      g.addColorStop(0, '#080b1900')
      g.addColorStop(0.5, '#080b193c')
      g.addColorStop(1, '#080b1900')
      c.fillStyle = g
      c.fillRect(mid - 31, 0, 62, 1024)
    }
    for (let i = 0; i < 25; i++) {
      let x = rand() * 512,
        y = rand() * 1024
      c.fillStyle = '#20223629'
      c.fillRect(x, y, 32 + rand() * 73, 36 + rand() * 94)
      c.strokeStyle = '#16162170'
      c.lineWidth = 1.2
      c.beginPath()
      c.moveTo(x, y)
      for (let j = 0; j < 13; j++) {
        x += rand() * 15 - 4
        y += rand() * 12 - 6
        c.lineTo(x, y)
      }
      c.stroke()
    }
    const im = c.getImageData(0, 0, 512, 1024)
    for (let i = 0; i < im.data.length; i += 4) {
      const noise = 42 * (rand() - 0.5)
      for (let j = i; j < i + 3; j++) im.data[j] += noise
    }
    c.putImageData(im, 0, 0)
  })
  tex.wrapT = T.RepeatWrapping
  tex.repeat.y = 2
  tex.anisotropy = 4
  return tex
}
export class StripView {
  scene = new T.Scene()
  private battle = new DeathView(this.scene)
  private fleet = motorpool(this.scene, [])
  private sky = sky(this.scene)
  private stage = arch('ROUTE 9    /    SPEED TRIALS')
  private grid = arch(sign('DEATH RACE', '#ff663f'), true)
  private finish = arch('FINISH', true)
  private board = sign('', '#89fce0')
  private marker = arch(this.board)
  private km = 0
  private road = pavement()
  private sections = new Map<string, { group: T.Group; animate: (t: number) => void }>()
  private sun = new T.DirectionalLight(0xffdbac, 3.26)
  private ambient = new T.HemisphereLight(0xe1eeff, 0xbd7680, 2.18)
  private fog = new T.Fog(0xf6ae8d, 43, 308)
  private lights: T.Mesh[] = []
  constructor(private shadowMap: T.WebGLRenderTarget) {
    const sc = this.scene
    sc.background = new T.Color(0xf8ae90)
    sc.fog = this.fog
    this.sun.castShadow = true
    const shadow = this.sun.shadow
    Object.assign(shadow.camera, { left: -61, right: 62, bottom: -48, top: 57, near: 0.1, far: 176 })
    shadow.camera.updateProjectionMatrix()
    shadow.bias = -0.00041
    shadow.normalBias = 0.034
    shadow.map = this.shadowMap
    sc.add(this.marker, this.stage, this.grid, this.finish, this.sun, this.sun.target, this.ambient)
    for (let i = 0; i < 4; i++) {
      const mesh = new T.Mesh(new T.SphereGeometry(0.19, 12, 8), new T.MeshBasicMaterial())
      mesh.position.set(-300, 3.93 - i * 0.52, -9)
      this.lights.push(mesh)
      sc.add(mesh)
      glow(mesh, [0, 0, 0], i === 3 ? 0x69ffd6 : 0xff9e32, 1.35)
    }
  }
  private air = new Atmosphere(this.scene, true)
  private makeSection(section: Section) {
    const { zone, part } = section
    const group = new T.Group()
    const seed = (Object.keys(regions).indexOf(zone) + 1) * 511 + 34 * part
    const animate = landscape(group, { section, x0: 0, length: 100, axis: () => 0, seed }, true)
    const tint = {
      suburb: 0xc8c6ba,
      village: 0xd1b29d,
      farm: 0xe3c29e,
      fall: 0xbb9c85,
      wood: 0x90b4aa,
      alpine: 0xd5eeff,
      tunnel: 0x72889d,
      bridge: 0xb4bfd8,
      city: 0x716c8e,
      coast: 0xe6cfbd,
      flats: 0xe1c4a9,
      canyon: 0xc9957e,
    }[zone]
    const asphalt = new T.Mesh(
      new T.PlaneGeometry(19.8, 100.007),
      new T.MeshStandardMaterial({ map: this.road, roughness: 0.85, color: tint }),
    )
    asphalt.receiveShadow = true
    asphalt.rotation.set(-Math.PI / 2, Math.PI / 2, 0, 'YXZ')
    asphalt.position.x = -50
    group.add(asphalt)
    const line = Shapes.scenery()
    const rural = ['farm', 'wood', 'canyon', 'fall'].includes(zone)
    const town = ['suburb', 'village', 'city'].includes(zone)
    const center = zone === 'city' ? 0x7cf4ef : 0xffc260
    for (const k of [-1, 1]) {
      line.box(-50, 0.012, k * 8.91, 100, 0.012, 0.19, rural ? creamRoad : 0xffb139)
      if (rural || town) line.box(-50, 0.012, k * 0.17, 100, 0.01, 0.1, center)
    }
    for (let i = 0; i < 10; i++) {
      const x = -5 - 10 * i
      if (!rural && !town)
        line.box(
          x,
          0.012,
          0,
          4.83,
          0.012,
          zone === 'flats' ? 0.44 : 0.158,
          zone === 'tunnel' ? 0x7cf4ef : creamRoad,
        )
      for (const k of [-1, 1]) {
        if (zone !== 'flats')
          line.box(x, 0.012, k * 5.62, rural ? 2.82 : town ? 4.72 : 9.99, 0.012, 0.123, creamRoad)
        if (i % 2 === 0)
          for (let j = 0; j < 5; j++)
            line.box(x - j * 1.1, 0.017, k * 9.26, 0.46, 0.01, 0.45, regions[zone].accent)
      }
    }
    if (town && part === 1)
      for (let j = -10; j <= 10; j++) line.box(-32, 0.013, j * 0.82, 3.04, 0.014, 0.41, 0xc7c7b9)
    line.mesh(group, neon, false, false)
    group.rotation.y = -Math.PI / 2
    this.scene.add(group)
    return { group, animate }
  }
  private route(run: Strip, time: number) {
    const here = Math.floor(run.distance / 100)
    for (const q of this.sections.values()) q.group.visible = false
    // Keep four tiles in both directions for the mirror and rear camera.
    // Each distinct tile is built once. Moving the existing group preserves
    // scenery at absolute distances as the camera crosses a tile boundary.
    for (let i = here - 4; i <= here + 4; i++) {
      const section = run.route.at(i)
      // A region can return at the end of the first tour while its previous
      // instance is still in the mirror. Never move a visible tile twice.
      const id = section.zone + section.length + '-' + section.part
      let key = id
      for (let copy = 1; this.sections.get(key)?.group.visible; copy++) key = id + '-' + copy
      let q = this.sections.get(key)
      if (!q) {
        q = this.makeSection(section)
        this.sections.set(key, q)
      }
      q.group.position.set(-300, 0, -i * 100)
      q.group.visible = true
      q.animate(time)
    }
  }
  draw(run: Strip, cars: Car[], cam: T.PerspectiveCamera, t: number) {
    const d = run.distance,
      sc = this.scene
    this.route(run, t)
    this.stage.visible = !run.death
    this.grid.visible = !!run.death
    this.grid.position.set(-300, 0, 0)
    this.stage.position.set(-300, 0, 0)
    this.marker.visible = !run.rival && (!run.death || d < 2450)
    const km = Math.max(1, Math.round(d / 1000))
    if (this.marker.visible && (run.death ? -km : km) !== this.km) {
      this.km = run.death ? -km : km
      const ctx = (this.board.image as HTMLCanvasElement).getContext('2d')!
      ctx.fillStyle = '#0a1928'
      ctx.fillRect(126, 9, 772, 126)
      ctx.fillStyle = '#89fce0'
      ctx.fillText((run.death ? 'PIT GATE     /     ' : 'ROUTE 9     /     ') + km + ' KM', 512, 105, 758)
      this.board.needsUpdate = true
      this.marker.position.set(-300, 0, -km * 1000)
    }
    this.finish.visible = !!run.course.distance
    this.finish.position.set(-300, 0, -run.course.distance)
    this.lights.forEach((m, i) => {
      const lit = run.armed && (i === 3 ? !run.countdown : run.countdown > 0 && run.countdown <= 2.5 - 0.73 * i)
      m.visible = !!run.course.distance
      m.children[0].visible = lit
      ;(m.material as T.MeshBasicMaterial).color.setHex(!lit ? 0x29191b : i === 3 ? 0x83fff2 : 0xff9329)
    })
    this.battle.draw(run.death)
    const dusk = this.air.update(
      cam,
      t,
      d,
      100,
      (i) => run.route.at(i).zone,
      this.fog.color,
      run.death ? 0.18 : 0,
    )
    this.sky(cam, t, dusk, 0, this.air)
    this.sun.color.setHex(0xffe8bf).lerp(blue, dusk)
    const z = -Math.round(d / 2) * 2 + (cam.position.z < run.car.z ? 20 : -26)
    this.sun.shadow.mapSize.set(this.shadowMap.width, this.shadowMap.height)
    this.sun.target.position.set(-300, 0, z)
    this.sun.position.set(-354, 46, z - 29)
    this.sun.intensity = 3.32 - 1.8 * dusk
    this.ambient.color.setHex(0xe3f1ff).lerp(moon, dusk)
    this.ambient.groundColor.setHex(0xb59278).lerp(night, dusk)
    this.fleet(cam.position, cars, false)
    return sc
  }
}
