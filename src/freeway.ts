import * as T from 'three'
import { paint, panel, Shapes, matte, neon } from './geometry'
import { lane, mileage, shoulder } from './highway'
import { countySection, freewaySection, highwayTiles, regions, type Region } from './routes'
import { landscape } from './landscape'
import { WEST } from './west'
import { rng } from './math'

function roadSign(title: string, subtitle: string, accent: string) {
  return paint(1024, 256, (c) => {
    c.fillStyle = '#0b2131'
    c.fillRect(0, 0, 1024, 256)
    c.fillStyle = accent
    c.fillRect(0, 0, 12, 256)
    c.fillRect(1012, 0, 12, 256)
    c.textAlign = 'center'
    c.font = 'bold 40px "IBM Plex Mono", monospace'
    c.fillText(subtitle, 512, 56, 947)
    c.shadowColor = accent
    c.shadowBlur = 20
    c.font = 'italic 900 154px "Barlow Condensed", sans-serif'
    c.fillStyle = '#fff3cf'
    c.fillText(title, 512, 204, 900)
  })
}
// The same navigable ribbon serves the county and closed highway.
// Change its paint, wear and shoulder treatment with the district.
function surface(zone: Region) {
  switch (zone) {
    case 'alpine':
      return 'snow'
    case 'city':
    case 'tunnel':
    case 'bridge':
      return 'night'
    case 'fall':
    case 'farm':
    case 'wood':
    case 'flats':
    case 'canyon':
      return 'rural'
    default:
      return 'town'
  }
}
type Surface = ReturnType<typeof surface>
const highwayPaint = new Map<Surface, T.CanvasTexture>()
function markings(kind: Surface) {
  const cached = highwayPaint.get(kind)
  if (cached) return cached
  const snow = kind === 'snow',
    night = kind === 'night',
    rural = kind === 'rural'
  const r = rng(412)
  const tex = paint(768, 768, (c) => {
    c.scale(0.75, 0.75)
    c.fillStyle = snow ? '#505a69' : night ? '#282537' : rural ? '#4a433f' : '#383948'
    c.fillRect(0, 0, 1024, 1024)
    for (const side of [-1, 1]) {
      const x = (m: number) => 512 + (side * m * 1024) / (2 * shoulder)
      for (const offset of [1.2, 2.8, 5.2, 6.8]) {
        const band = c.createLinearGradient(x(offset - 0.68), 0, x(offset + 0.68), 0)
        band.addColorStop(0, '#0d0f1c00')
        band.addColorStop(0.5, '#1013266e')
        band.addColorStop(1, '#0d0f1c00')
        c.fillStyle = band
        c.fillRect(x(offset) - 43, 0, 86, 1024)
      }
      if (snow) {
        const drift = c.createLinearGradient(x(7.45), 0, x(8.92), 0)
        drift.addColorStop(0, '#b4d6fe00')
        drift.addColorStop(1, '#f1fbffea')
        c.fillStyle = drift
        c.fillRect(x(8.22) - 45, 0, 90, 1024)
      }
      // Two-way road with passing lanes, worn edge paint and milled shoulder grooves.
      c.fillStyle = '#edb649'
      c.fillRect(x(0.13) - 3.7, 0, 7.4, 1024)
      c.fillStyle = snow ? '#ffc44f' : '#e9e6da'
      c.fillRect(x(8.1) - 4, 0, 8, 1024)
      for (let j = 0; j < 3; j++) c.fillRect(x(4) - 4.5, (j * 1024) / 3, 9, 125)
      c.fillStyle = snow ? '#ecf4ff59' : rural ? '#a897724a' : '#16192562'
      c.fillRect(x(8.6) - 23, 0, 46, 1024)
      for (let j = 0; j < 64; j++) {
        c.fillStyle = '#11121e86'
        c.fillRect(x(8.43) - 10, j * 16, 20, 5)
        c.fillStyle = '#ccc7bd4a'
        c.fillRect(x(8.43) - 10, j * 16 + 5, 20, 1.5)
      }
      // Break the paint up in tiny patches rather than darkening the entire stripe.
      for (let j = 0; j < 520; j++) {
        const stripe = [0.13, 4, 8.1][j % 3]
        c.fillStyle = r() < 0.5 ? '#2f303a66' : '#181a253f'
        c.fillRect(x(stripe) + r() * 10 - 6, r() * 1024, r() * 3, 1 + r() * 10)
      }
    }
    for (let j = 0; j < (rural ? 27 : 12); j++) {
      let x = r() * 1024,
        y = r() * 1024
      c.beginPath()
      c.moveTo(x, y)
      for (let k = 0; k < 13; k++) {
        x += r() * 17 - 5
        y += r() * 22 - 12
        c.lineTo(x, y)
      }
      c.strokeStyle = '#190f1a7a'
      c.lineWidth = r() * 2.7 + 0.55
      c.stroke()
    }
    const im = c.getImageData(0, 0, 768, 768)
    for (let i = 0; i < im.data.length; i += 4) {
      const v = (r() - 0.5) * 35
      for (let k = 0; k < 3; k++) im.data[i + k] += v
    }
    c.putImageData(im, 0, 0)
  })
  tex.wrapT = T.RepeatWrapping
  highwayPaint.set(kind, tex)
  return tex
}
// Geometry is indexed by physical route tile. In Open World the connected
// county takes the place of the guardrails and the closed-road scenery.
export function freeway(scene: T.Scene, material: T.MeshStandardMaterial, cinema: boolean) {
  const surfaces = new Map<Surface, T.MeshStandardMaterial>()
  function asphalt(zone: Region) {
    const kind = surface(zone)
    let m = surfaces.get(kind)
    if (!m) {
      m = material.clone()
      m.map = markings(kind)
      m.onBeforeCompile = material.onBeforeCompile
      surfaces.set(kind, m)
    }
    return m
  }
  const home = roadSign(cinema ? 'DRIVE-IN' : 'SUNSET MOTEL', 'EAST    /    CITY LIMITS', '#ffac5f')
  const span = 96
  const build = (i: number, zone: Region) => {
    const group = new T.Group(),
      decor = new T.Group()
    group.add(decor)
    const x0 = WEST.edge - i * span
    const pos: number[] = [],
      uv: number[] = [],
      indices: number[] = []
    for (let j = 0; j <= 48; j++) {
      const x = x0 - 2 * j,
        z = lane(x)
      for (const side of [-1, 1]) {
        pos.push(x, 0, z + side * shoulder)
        uv.push(side < 0 ? 0 : 1, j / 12)
      }
      if (j < 48) indices.push(2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const road = new T.Mesh(geo, asphalt(zone))
    road.receiveShadow = true
    group.add(road)
    scene.add(group)
    return { group, decor, road, x0 }
  }
  const spans = new Map<number, ReturnType<typeof build> & { move?: (time: number) => void }>()
  function populate(decor: T.Group, i: number, x0: number) {
    const section = freewaySection(i, cinema)
    const move = landscape(
      decor,
      { section, x0, axis: lane, seed: 555 + i * 333 + (cinema ? 77 : 0), length: span },
      false,
    )
    if (section.part === 0 && section.zone !== 'bridge' && section.zone !== 'tunnel') {
      const x = x0 - 4,
        z = lane(x)
      const s = Shapes.scenery(),
        t = Shapes.scenery()
      for (const side of [-1, 1]) s.box(x, 5.35, z + side * 9.75, 0.49, 10.7, 0.58, 0x343b52)
      s.box(x, 9.83, z, 0.64, 0.83, 20.16, 0x343b52)
      s.box(x, 9.86, z, 0.7, 3.17, 12.5, 0x102637)
      t.box(x, 8.27, z, 0.76, 0.11, 12.5, regions[section.zone].accent)
      const name = roadSign(
        !i ? 'ROUTE 9' : regions[section.zone].name.toUpperCase(),
        'WEST  /  ' + (!i ? 'OPEN HIGHWAY' : 'ROUTE 9'),
        '#6affef',
      )
      panel(decor, name, x + 0.37, 9.86, z, 12, 3, Math.PI / 2)
      panel(decor, home, x - 0.37, 9.86, z, 12, 3, -Math.PI / 2)
      s.mesh(decor, matte)
      t.mesh(decor, neon, false, false)
    }
    return move
  }
  return {
    update(x: number, open = false, time = 0) {
      for (const { group } of spans.values()) group.visible = false
      const d = mileage(x),
        here = Math.floor(d / span)
      for (let index = Math.max(0, here - 2); index <= here + 2; index++) {
        if (Math.abs(d - (index + 0.5) * span) > 239) continue
        const i = index % highwayTiles
        const zone = (open ? countySection : freewaySection)(i, cinema).zone
        let q = spans.get(i)
        if (!q) {
          q = build(i, zone)
          spans.set(i, q)
        }
        q.road.material = asphalt(zone)
        q.group.visible = true
        q.group.position.x = -(index - i) * span
        q.decor.visible = !open
        if (!open) {
          q.move ??= populate(q.decor, i, q.x0)
          q.move(time)
        }
      }
    },
    hide(hidden: boolean) {
      for (const span of spans.values()) span.road.visible = !hidden
    },
  }
}
