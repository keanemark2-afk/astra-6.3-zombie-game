import { within } from './residences'
import { mounts } from './collection'
import { deathHud } from './deathHud'
import { stripHud } from './stripHud'
import { bay, inBay } from './career'
import { halfRoute, bypass, crossStreets, prize, skidPad } from './county'
import { killsToCharge } from './melee'
import { chargeLimit, feverDuration } from './overdrive'
import { countySection, regions } from './routes'
import { lane, districtAt, mileage } from './highway'
import { gates, gateReward } from './driving'
import { STORE } from './shop'
import { insideBuilding, streetName } from './district'
import { Z } from './arena'
import { deckAt, towerAt, levelNames, top } from './heights'
import { motelArea, storey } from './motel'
import { insideVenue, venueName, VAULT, WEST } from './west'
import * as T from 'three'
import { gateGoal, ladder, rallyGoal, rallyLength, rallyMeters, signalRadius } from './challenges'
import { bossWave, GUNS, isBoss, INFECTION, SHIFT_LENGTH } from './content'
import { Game, type GameEvent, head } from './game'
import { clamp, dist, TAU, rng, type Vec } from './math'
const cream = '#fff4de',
  grey = '#dfdbd0',
  teal = '#55f4db',
  red = '#ff4b28',
  gold = '#ffce71'
const mint = '#74ffb9'
const mono = '"IBM Plex Mono",monospace',
  condensed = '"Barlow Condensed",sans-serif'
export const pad = (t: number, w = 2) => String(t).padStart(w, '0')
export const clock = (t: number) => pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60))
const skull = new Path2D(
  'M3 13 Q0 10 2 6 Q3 1 10 1 Q17 1 19 6 Q21 11 17 14 L16 18 H13 V15 H11 V19 H9 V15 H7 V18 H4 Z M4 8 Q4 14 9 11 L9 9 Z M16 8 L11 9 V11 Q16 14 16 8Z',
)
const dash = new Path2D('M2 1 H7 L14 10 L7 19 H2 L9 10Z M11 1 H16 L23 10 L16 19 H11 L18 10Z')
interface Float {
  p: Vec
  text: string
  credits: number
  life: number
  crit: boolean
}
export class Hud {
  private ctx: CanvasRenderingContext2D
  private pixel = 1
  private scale = 1
  private labels: Float[] = []
  private warning: { life: number; angle: number }[] = []
  private note = { life: 0, text: '', color: teal }
  private edge?: CanvasGradient
  private low?: CanvasGradient
  private pos = new T.Vector3()
  private intro = true
  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
    this.resize()
  }
  resize() {
    this.pixel = Math.min(devicePixelRatio, 1.75)
    const w = innerWidth,
      h = innerHeight
    this.canvas.width = Math.round(w * this.pixel)
    this.canvas.height = Math.round(h * this.pixel)
    this.scale = clamp(Math.min(w / 1420, h / 789), 0.68, 1.54)
    const ctx = this.ctx
    ctx.setTransform(this.pixel, 0, 0, this.pixel, 0, 0)
    this.edge = ctx.createLinearGradient(0, 0, 0, h)
    this.edge.addColorStop(0, 'rgba(0,7,14,.55)')
    this.edge.addColorStop(0.19, 'rgba(0,7,14,0)')
    this.edge.addColorStop(0.71, 'rgba(0,7,14,0)')
    this.edge.addColorStop(1, 'rgba(0,6,11,.74)')
    this.low = ctx.createRadialGradient(w / 2, h / 2, h * 0.21, w / 2, h / 2, Math.hypot(w, h) * 0.54)
    this.low.addColorStop(0, 'rgba(159,0,0,0)')
    this.low.addColorStop(0.67, 'rgba(179,12,5,.36)')
    this.low.addColorStop(1, 'rgba(221,16,3,.94)')
  }
  reset(intro: boolean) {
    this.intro = intro
    this.spray = undefined
    this.warning = []
    this.labels = []
    this.note.life = 0
  }
  notice(text: string, color = cream, life = 1.68) {
    this.note = { life, text, color }
  }
  private text(
    t: string,
    x: number,
    y: number,
    size: number,
    color = cream,
    align: CanvasTextAlign = 'left',
    weight = 800,
    italic = false,
    code = false,
  ) {
    const c = this.ctx
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + (code ? mono : condensed)
    c.fillText(t, x, y)
  }
  private rect(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color
    this.ctx.fillRect(x, y, w, h)
  }
  private line(x: number, y: number, xx: number, yy: number, col: string, width = 1) {
    const c = this.ctx
    c.strokeStyle = col
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(xx, yy)
    c.stroke()
  }
  private overlay(g: Game, w: number, h: number, dt: number) {
    const c = this.ctx,
      p = g.player,
      front = Math.min(1, p.invuln * 2)
    c.fillStyle = this.edge!
    c.fillRect(0, 0, w, h)
    const redGlow =
      (this.warning.length ? front : 0) + (p.hp / p.max < 0.3 ? 0.52 + 0.24 * Math.sin(g.time * 4) : 0)
    if (redGlow > 0) {
      c.globalAlpha = Math.min(1, redGlow)
      c.fillStyle = this.low!
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    if (g.gun.id === 'needle' && p.aim > 0.82) {
      const radius = Math.min(w, h) * 0.422
      c.fillStyle = 'rgba(0,4,10,.94)'
      c.beginPath()
      c.rect(0, 0, w, h)
      c.arc(w * 0.5, h * 0.5, radius, 0, TAU)
      c.fill('evenodd')
      for (let j = 0; j < 4; j++) {
        c.save()
        c.translate(w / 2, h / 2)
        c.rotate(j * Math.PI * 0.5)
        this.line(11, 0, radius, 0, '#0d1419', 2)
        this.line(radius * 0.58, 0, radius, 0, '#0d1419', 7)
        for (let k = 1; k < 6; k++) this.line(k * radius * 0.094, -6, k * radius * 0.094, 6, '#0d1419', 2)
        c.restore()
      }
    }
    for (const warn of this.warning) {
      c.save()
      c.translate(w / 2, h / 2)
      c.rotate(warn.angle + g.cameraYaw)
      c.globalAlpha = clamp(warn.life * 2, 0, 1)
      const r = Math.min(w, h) * 0.218
      c.strokeStyle = '#ff3924'
      c.lineWidth = 6
      c.beginPath()
      c.arc(0, 0, r, -1.971, -1.17)
      c.stroke()
      c.fillStyle = '#ff3924'
      c.beginPath()
      c.moveTo(-9, -r + 3)
      c.lineTo(0, -r - 12)
      c.lineTo(9, -r + 3)
      c.fill()
      c.restore()
      warn.life -= dt
    }
    this.warning = this.warning.filter((d) => d.life > 0)
  }
  private reticle(g: Game, w: number, h: number) {
    const c = this.ctx,
      p = g.player,
      x = w * 0.5,
      y = h * 0.5
    c.save()
    c.translate(x, y)
    c.shadowColor = '#03121a'
    c.shadowBlur = 2
    const space = 5 + p.kick * 7 + Math.min(19, g.gun.spread * 105) * (1 - p.aim * 0.8) + p.move * 3
    if (!g.vehicle && !g.melee && !g.fighting && !g.reloadLeft && !(g.gun.id === 'needle' && p.aim > 0.82)) {
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI * 0.5)
        this.line(space - 1, 0, space + 8, 0, 'rgba(4,12,15,.75)', 3.66)
        this.line(space, 0, space + 7, 0, cream, 1.98)
      }
    }
    c.beginPath()
    if (!g.vehicle) c.arc(0, 0, 2.1, 0, TAU)
    c.fillStyle = cream
    c.fill()
    if (g.hit > 0) {
      if (g.crit) {
        c.strokeStyle = gold
        c.lineWidth = 1.8
        c.globalAlpha = g.hit / 0.132
        c.beginPath()
        c.arc(0, 0, 29 - g.hit * 119, 0, TAU)
        c.stroke()
        c.globalAlpha = 1
      }
      c.rotate(Math.PI * 0.25)
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2)
        this.line(7, 0, 13 + g.hit * 42, 0, g.fatal ? red : g.crit ? gold : cream, g.fatal ? 3.9 : 2.2)
      }
    }
    c.restore()
    c.save()
    c.translate(x, y)
    c.scale(this.scale, this.scale)
    if (g.reloadLeft) {
      c.strokeStyle = gold
      c.lineWidth = 2.6
      c.beginPath()
      c.arc(0, 0, 19, -Math.PI / 2, Math.PI * (1.5 - (2 * g.reloadLeft) / g.reloadTime))
      c.stroke()
      this.text(
        g.gun.pump ? 'LOADING  ' + g.ammo.rounds + ' / ' + g.gun.capacity : 'RELOADING',
        0,
        42,
        16,
        cream,
        'center',
        700,
      )
    } else if (!g.vehicle && !g.melee && !g.ammo.rounds && !g.ammo.stock)
      this.text('EMPTY   /   SWITCH WEAPON', 0, 45, 18, gold, 'center')
    else if (!g.vehicle && !g.melee && g.ammo.rounds <= g.gun.capacity * 0.2 && g.ammo.stock)
      this.text('LOW AMMO', 0, 45, 16, gold, 'center')
    if (this.note.life > 0 && !(g.world?.job?.kind === 'race' && g.world.job.elapsed < 0.8)) {
      c.globalAlpha = Math.min(this.note.life * 3, 1)
      this.text(
        this.note.text.toUpperCase(),
        0,
        g.atShop || g.route || g.canUse || (g.vaultActive && g.vaultTime) ? -66 : 89,
        18,
        this.note.color,
        'center',
        800,
      )
    }
    c.restore()
  }
  private radar(g: Game, x: number, y: number, size: number) {
    const c = this.ctx,
      p = g.player
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    c.fillStyle = 'rgba(0,14,22,.49)'
    c.strokeStyle = 'rgba(255,249,221,.38)'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(0, 0, 54, 0, TAU)
    c.fill()
    c.stroke()
    c.strokeStyle = 'rgba(255,255,255,.16)'
    c.beginPath()
    c.arc(0, 0, 27, 0, TAU)
    c.stroke()
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, 54, -2.39, -0.75)
    c.closePath()
    c.fillStyle = 'rgba(117,248,225,.14)'
    c.fill()
    c.rotate(g.cameraYaw)
    c.save()
    c.beginPath()
    c.arc(0, 0, 53, 0, TAU)
    c.clip()
    c.scale(2.52, 2.52)
    c.translate(-p.x, -p.z)
    c.beginPath()
    if (p.x < WEST.edge + 23) {
      if (g.world) {
        for (const d of crossStreets) this.rect(WEST.edge - d - 6, -77, 12, 174, '#496676')
        for (const k of [-1, 1]) this.rect(WEST.edge - 1440, 10 + k * bypass - 6, 1344, 12, '#496676')
        this.rect(skidPad.x - skidPad.w / 2, skidPad.z - skidPad.d / 2, skidPad.w, skidPad.d, '#456070')
        for (const box of g.world.here.plan.boxes) {
          if (Math.abs(p.x - box.x) > 23 + box.w / 2 || Math.abs(p.z - box.z) > 23 + box.d / 2) continue
          if (box.residence) {
            const l = box.residence
            this.rect(l.x - l.w / 2, l.z - l.d / 2, l.w, l.d, '#253e4d')
            for (const b of l.room.pieces)
              if (b.bottom === 0)
                this.rect(
                  l.x + b.x * l.side - b.w / 2,
                  l.z + b.z * l.side - b.d / 2,
                  b.w,
                  b.d,
                  b.kind === 'wall' ? '#ced6ba' : '#81534c',
                )
          } else if (box.plant) this.rect(box.x - 0.67, box.z - 0.67, 1.34, 1.34, '#72bc98')
          else this.rect(box.x - box.w / 2, box.z - box.d / 2, box.w, box.d, '#7c99a4')
        }
      }
      for (let x = p.x - 26; x <= Math.min(p.x + 25, WEST.edge); x++) c.lineTo(x, lane(x))
      c.lineWidth = 17.8
      c.strokeStyle = '#507a8a83'
      c.stroke()
      c.lineWidth = 0.55
      c.strokeStyle = gold
      c.stroke()
      c.beginPath()
    }
    c.roundRect(-83, -11, 34, 76, 12)
    c.lineWidth = 10.6
    c.strokeStyle = '#badfff21'
    c.stroke()
    c.lineWidth = 0.28
    c.strokeStyle = '#edca7d99'
    c.stroke()
    for (const [i, gate] of gates.entries()) {
      const w = gate.across ? 0.45 : 6.3,
        d = gate.across ? 6.3 : 0.45
      this.rect(gate.x - w, gate.z - d, w * 2, d * 2, g.gates.has(i) ? '#408276' : teal)
    }
    const world = g.world
    if (world) {
      this.rect(bay.x - 7, bay.z - 3, 14, 6, '#ffa122aa')
      this.rect(bay.x - 6, bay.z - 2, 12, 4, '#132640')
      if (world.job?.kind === 'delivery' && world.job.region === world.index) {
        const { x, z } = world.job.target
        this.rect(x - 4, z - 4, 8, 8, '#ffd023cc')
      }
    }
    const rivals = world?.job?.kind === 'race' ? world.job.rivals.map((r) => r.car) : []
    for (const car of world ? [...g.cars, ...world.traffic.nearby, ...rivals] : g.cars) {
      if (car.occupied || dist(car, p) > 24) continue
      c.save()
      c.translate(car.x, car.z)
      c.rotate(-car.yaw)
      this.rect(
        -1,
        -2.2,
        2,
        4.4,
        rivals.includes(car) ? (rivals.indexOf(car) ? '#ff42ae' : gold) : car.speed ? teal : '#c5bee6',
      )
      this.rect(-0.78, -1.3, 1.56, 0.85, '#162138')
      c.restore()
    }
    if (world && p.y === 0)
      for (const a of world.here.neighbours.active) {
        if (dist(a, p) > 20) continue
        const scout = a.weapon && !a.helped
        c.beginPath()
        c.arc(a.x, a.z, scout ? 1.18 : 0.6, 0, TAU)
        c.fillStyle = a.surrender ? red : scout ? gold : mint
        c.fill()
      }
    c.restore()
    for (const box of g.caches) {
      if (box.openedAt !== undefined || Math.abs(box.y - p.y) > 1.5 || dist(box, p) > 19.5) continue
      c.save()
      c.translate((box.x - p.x) * 2.52, (box.z - p.z) * 2.52)
      c.rotate(-g.cameraYaw)
      this.rect(-4, -3, 8, 6, '#0a253b')
      this.rect(-3, -2, 6, 4, '#84deff')
      c.restore()
    }
    if (p.x >= WEST.edge && g.vaultActive && !g.vaultTime) {
      const scale = Math.min(2.52, 48 / dist(VAULT, p))
      c.save()
      c.translate((VAULT.x - p.x) * scale, (VAULT.z - p.z) * scale)
      c.rotate(Math.PI / 4 - g.cameraYaw)
      this.rect(-6, -6, 12, 12, '#09232c')
      this.rect(-5, -5, 10, 10, mint)
      this.rect(-2.5, -2.5, 5, 5, '#09232c')
      c.restore()
    }
    const dx = -p.x,
      dz = STORE.front + 1 - p.z
    if (g.challenge?.signal) {
      const site = g.challenge.signal
      const k = Math.min(2.52, 47 / (dist(p, site) || 1))
      c.save()
      c.translate((site.x - p.x) * k, (site.z - p.z) * k)
      c.rotate(Math.PI / 4)
      this.rect(-7, -7, 14, 14, '#041926')
      this.rect(-5, -5, 10, 10, teal)
      c.restore()
    } else if (!g.atShop && !g.challenge?.locked) {
      const scale = Math.min(2.52, 48 / Math.hypot(dx, dz))
      c.save()
      c.translate(dx * scale, dz * scale)
      c.rotate(-g.cameraYaw)
      this.rect(-6, -6, 12, 12, gold)
      this.text('$', 0, 0, 13, '#132028', 'center', 900)
      c.restore()
    }
    if (g.decoy) {
      const { x, z } = g.decoy.center
      c.beginPath()
      c.arc((x - p.x) * 2.52, (z - p.z) * 2.52, 4 + g.decoy.ping * 5, 0, Math.PI * 2)
      c.strokeStyle = gold
      c.lineWidth = 2
      c.stroke()
    }
    for (const d of g.drops) {
      const x = d.x - p.x,
        y = d.z - p.z
      if (Math.hypot(x, y) > 20 || Math.abs(d.y - p.y) > 1.6) continue
      c.fillStyle = d.type === 'med' ? teal : gold
      c.fillRect(x * 2.52 - 2, y * 2.52 - 2, 4, 4)
    }
    for (const z of g.enemies) {
      if (z.hp <= 0) continue
      const distance = dist(p, z)
      const scale = Math.min(2.52, 50 / (distance || 1))
      c.fillStyle = isBoss(z.kind)
        ? gold
        : z.kind === 'medic'
          ? '#60ff99'
          : z.kind === 'shell'
            ? '#669aff'
            : z.kind === 'skater'
              ? '#ffbb3c'
              : z.kind === 'siren' || z.frenzy > 0
                ? '#ff56b3'
                : z.kind === 'leaper'
                  ? teal
                  : z.kind === 'bloater'
                    ? '#c1ff4e'
                    : '#ff5531'
      if (Math.abs(z.y - p.y) > 1.9) {
        c.save()
        c.translate((z.x - p.x) * scale, (z.z - p.z) * scale)
        c.rotate(-g.cameraYaw)
        const sign = z.y > p.y ? 1 : -1
        c.beginPath()
        c.moveTo(0, -4 * sign)
        c.lineTo(3.7, 3 * sign)
        c.lineTo(-3.7, 3 * sign)
        c.fill()
        c.restore()
        continue
      }
      c.beginPath()
      c.arc(
        (z.x - p.x) * scale,
        (z.z - p.z) * scale,
        isBoss(z.kind) ? 5.2 : distance > 21 ? 2.38 : 3.14,
        0,
        TAU,
      )
      c.fill()
    }
    if (world?.police.active) {
      const blip = (q: { x: number; z: number }, color: string, r: number) => {
        const s = Math.min(2.52, 48 / Math.max(1, dist(q, p)))
        c.beginPath()
        c.arc((q.x - p.x) * s, (q.z - p.z) * s, r, 0, TAU)
        c.fillStyle = color
        c.fill()
        c.lineWidth = 1.3
        c.strokeStyle = cream
        c.stroke()
      }
      if (world.police.call?.region === world.index) blip(world.police.call.witness, gold, 3)
      for (const u of world.police.units) {
        blip(u.car, Math.floor(g.time * 4.5 + u.id) % 2 ? '#268aff' : '#ff2541', 4.6)
        if (u.officer) blip(u.officer, '#55bfff', 3)
      }
    }
    c.rotate(-g.cameraYaw)
    c.fillStyle = cream
    c.beginPath()
    c.moveTo(0, -6)
    c.lineTo(-4, 5)
    c.lineTo(0, 3)
    c.lineTo(4, 5)
    c.closePath()
    c.strokeStyle = '#0c2034'
    c.lineWidth = 1.75
    c.stroke()
    c.fill()
    c.restore()
  }
  private wanted(g: Game) {
    const c = this.ctx,
      police = g.world!.police
    const { level, call, seen, arrest, lost, searchTime } = police
    const color = !level ? gold : seen ? '#ff604f' : '#87caff'
    const stripe = !level ? gold : Math.floor(g.time * 4.5) % 2 ? '#398bff' : '#ff344d'
    this.rect(-220, -3, 220, 71, '#06121fed')
    this.rect(-4, -3, 4, 71, stripe)
    this.text(level ? 'WANTED' : 'WITNESS', -208, 14, 20, cream, 'left', 900, true)
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const theta = (j * Math.PI) / 5,
          r = j % 2 ? 4.7 : 10.5
        c.lineTo(-118 + 24 * i + r * Math.sin(theta), 14 - r * Math.cos(theta))
      }
      c.closePath()
      c.fillStyle = i < level ? gold : '#425163'
      c.fill()
    }
    const phase = arrest ? 'ARREST IN PROGRESS' : call ? 'CALLING POLICE' : police.phase.toUpperCase()
    const detail = arrest
      ? ''
      : call
        ? call.crime
        : seen
          ? police.units.length + (police.units.length === 1 ? ' unit' : ' units')
          : police.units.length
            ? Math.ceil(searchTime - lost) + ' s'
            : police.crimeName
    this.text(phase, -208, 43, 17, color, 'left', 900)
    this.text(detail?.toUpperCase() ?? '', -14, 43, 15, cream, 'right', 800)
    const progress = arrest || (call ? 1 - call.delay / 2.4 : seen ? 1 : 1 - lost / searchTime)
    this.rect(-208, 59, 194, 3, '#425163')
    this.rect(-208, 59, 194 * clamp(progress, 0, 1), 3, color)
  }
  private bars(g: Game, wx: number, hy: number, touch: boolean, controller: boolean) {
    const p = g.player,
      c = this.ctx
    const padX = wx < 720 ? 16 : 34,
      padY = hy < 570 ? 18 : 30
    c.save()
    c.translate(padX, padY)
    c.transform(1, 0, -0.21, 1, 0, 0)
    for (let j = 0; j < 3; j++) this.rect(8 + j * 9, 1, 6, 31, red)
    const mission = g.challenge
    this.text(
      mission
        ? mission.spec.name.toUpperCase()
        : g.world
          ? g.world.job?.kind === 'race'
            ? 'RACING'
            : g.world.job
              ? 'ON JOB'
              : 'FREE ROAM'
          : 'WAVE ' + pad(g.wave),
      43,
      15,
      mission ? (wx < 720 ? 24 : 31) : 35,
      cream,
      'left',
      900,
    )
    if (!mission && !g.endless && !g.world) this.text('/ ' + pad(SHIFT_LENGTH), 165, 18, 22, grey, 'left', 700)
    c.restore()
    c.save()
    c.translate(padX, padY + 44)
    if (mission) {
      const color = mission.seconds < 11 ? red : mission.spec.color
      this.text(clock(Math.ceil(mission.seconds)), 0, 9, 28, color, 'left', 900, true)
      this.text(
        mission.id === 'boss' ? mission.stage + ' / 3 DOWN' : g.kills + ' KILLS',
        83,
        10,
        17,
        cream,
        'left',
        800,
      )
    } else {
      c.fillStyle = cream
      c.fill(skull, 'evenodd')
      this.text(
        g.world?.job?.kind === 'race'
          ? Math.max(g.world.job.elapsed, 0).toFixed(2) +
              ' S   /   ' +
              Math.ceil(Math.max(0, g.world.job.course.length - g.world.job.meters)) +
              ' M LEFT'
          : g.world
            ? g.world.looted.size + ' / 6   SUPPLY STOPS'
            : g.left + ' LEFT',
        29,
        10,
        18,
        cream,
        'left',
        800,
      )
    }
    c.restore()
    c.save()
    c.translate(wx - padX, padY)
    const wanted = g.world?.police.active
    if (wanted) this.wanted(g)
    else {
      this.text(pad(g.score, 6), 0, 16, 39, cream, 'right', 900, true)
      this.text('S C O R E', 0, 53, 15, grey, 'right', 800)
    }
    if (!mission?.locked) this.text(g.shop.credits + ' CR', 0, 82, 21, gold, 'right', 900)
    const income = g.world?.income
    if (income && income.until > g.time) {
      const dy = !g.vehicle && (g.meleeCharge || g.melee) ? 150 : 112
      c.globalAlpha = clamp((income.until - g.time) * 3, 0, 1)
      this.text(income.text.toUpperCase() + '  +' + income.amount + ' CR', 0, dy, 19, mint, 'right', 900, true)
      c.globalAlpha = 1
    }
    if (!g.vehicle && (g.meleeCharge || g.melee)) {
      const color = g.charged ? (g.melee?.color ?? teal) : grey
      const label = g.charged ? (g.melee ? 'HEAVY READY' : 'MELEE READY') : 'MELEE'
      this.text(label, 0, 110, 16, color, 'right', 900)
      for (let i = 0; i < killsToCharge; i++)
        this.rect(-86 + i * 18, 124, 15, 4, i < g.meleeCharge ? color : '#ffffff47')
    }
    if (g.chain >= 2 && !wanted) {
      this.text(
        g.chain + '  STREAK   ×' + Number(g.multiplier.toFixed(2)),
        -79,
        54,
        17,
        gold,
        'right',
        800,
        true,
      )
      this.rect(-165, 69, (86 * g.streakTime) / 3.1, 2, gold)
    }
    c.restore()
    const boss = g.enemies.find((z) => isBoss(z.kind) && z.hp > 0)
    if (boss) {
      // In landscape, leave room for the two touch controls above the boss.
      const y = touch && wx > hy ? hy * 0.018 + 45 / this.scale : padY
      const n = clamp(wx - 450, 118, 400)
      const x = wx < 590 ? wx * 0.57 : wx * 0.5
      this.text(
        INFECTION[boss.kind].name.toUpperCase(),
        x,
        y + 7,
        wx < 590 ? 21 : 24,
        cream,
        'center',
        900,
        true,
      )
      this.rect(x - n / 2, y + 26, n, 8, '#201d25')
      this.rect(x - n / 2, y + 26, (n * boss.hp) / boss.max, 8, red)
    }
    if (mission) this.mission(g, wx, hy, touch)
    const bottom = touch ? hy - 16 : hy - padY
    c.save()
    c.translate(padX, bottom)
    if (touch) c.scale(0.78, 0.78)
    if (p.armor) this.text(p.armor + '  ARMOR', 0, -83, 19, '#89dfff')
    const low = p.hp / p.max < 0.3
    this.rect(1, -46, 31, 10, low ? cream : red)
    this.rect(11.5, -56.5, 10, 31, low ? cream : red)
    this.text(String(p.hp), 45, -45, 52, low ? red : cream, 'left', 900, true)
    const n = wx < 780 ? 151 : 229
    const cell = n / 10
    for (let j = 0; j < 10; j++) {
      this.rect(j * cell, -10, cell - 2, 9, 'rgba(255,254,244,.25)')
      this.rect(j * cell, -10, (cell - 2) * clamp((10 * p.hp) / p.max - j, 0, 1), 9, low ? red : cream)
    }
    c.save()
    c.translate(wx < 780 ? 116 : 135, -46)
    if (!g.vehicle) {
      const dc = p.dashCD > 0 ? '#8da5ae' : teal
      c.fillStyle = dc
      c.fill(dash)
      if (wx >= 780) this.text(p.dashCD > 0 ? p.dashCD.toFixed(1) + 's' : 'DASH', 30, 10, 16, dc)
      this.rect(0, 25, (wx < 780 ? 27 : 71) * (1 - p.dashCD / g.dashTime), 2, teal)
      if (g.canDecoy && !touch) {
        const left = Math.ceil(g.decoyReady - g.time)
        const label = g.decoy
          ? g.decoy.land
            ? 'LURE ' + g.decoy.time.toFixed(1) + 's'
            : 'THROW'
          : left > 0
            ? 'DECOY ' + left + 's'
            : (controller ? '↓' : 'H') + '  DECOY'
        this.text(label, wx < 780 ? -29 : 0, -19, 16, g.decoy || left <= 0 ? gold : grey, 'left', 900)
      }
    } else {
      const remaining = Math.max(0, g.pulseReady - g.time)
      this.text(
        remaining ? 'SONIC  ' + remaining.toFixed(1) + 's' : 'SONIC READY',
        0,
        5,
        17,
        remaining ? grey : teal,
      )
    }
    c.restore()
    c.restore()
    c.save()
    c.translate(wx - padX, bottom)
    if (touch) c.scale(0.78, 0.78)
    if (g.vehicle) {
      const car = g.vehicle
      const rpm = clamp(car.revs + 0.08 - car.shift, 0, 1)
      c.transform(1, 0, -0.13, 1, -13, 0)
      const boost = car.boosting ? '#83fbff' : teal
      this.text(car.model.name.toUpperCase(), 0, -98, 21, cream, 'right', 900)
      if (car.armed) {
        const gun = car.turret
        const color = gun.hot ? red : gold
        c.save()
        // Keep gun status between the touch controls, clear of the brake and trigger.
        if (touch && car.tune.mount) {
          c.transform(1, 0, 0.13, 1, 13, 0)
          c.translate((padX - wx / 2) / 0.78 + 105, 134)
          c.scale(1.1, 1.1)
        }
        if (car.tune.fitted & (car.tune.fitted - 1)) {
          if (!touch) this.text(controller ? 'LB   SWAP' : 'Q   SWAP', -144, -203, 14, teal, 'right', 900)
          for (let i = 1; i <= 3; i++) {
            if (!(car.tune.fitted & (1 << (i - 1)))) continue
            const x = -129 + (i - 1) * 46,
              selected = car.tune.mount === i
            const y = touch ? -177 : -216
            this.rect(x, y, 40, 23, selected ? teal : '#091421e0')
            this.text(
              i + ' ' + ['', 'RKT', 'FIRE', 'SG'][i],
              x + 20,
              y + 13,
              12,
              selected ? '#091421' : cream,
              'center',
              900,
            )
            this.rect(x, y + 24, 40 * (1 - car.barrels[i].heat), 3, car.barrels[i].hot ? red : gold)
          }
        }
        this.text(
          gun.hot
            ? 'COOLING'
            : car.tune.mount
              ? (touch ? '' : controller ? 'RB   ' : 'F   ') + mounts[car.tune.mount - 1].name.toUpperCase()
              : 'TURRET',
          -142,
          -140,
          15,
          color,
          'right',
          900,
        )
        this.rect(-134, -144, 134, 8, '#091421eb')
        this.rect(-134, -144, 134 * (1 - gun.heat), 8, color)
        c.restore()
      }
      if (car.damage.wear > 0.006) {
        const n = car.damage.condition
        this.text('BODY  ' + n + '%', 0, car.armed ? -164 : -150, 17, n < 45 ? red : gold, 'right')
        if (g.world && !g.world.job && n < 60)
          this.text('GARAGE   /   FREE REPAIR', 0, car.armed ? -186 : -173, 16, teal, 'right')
      }
      this.text('BOOST', -142, -120, 15, boost, 'right', 900)
      this.rect(-134, -124, 134, 8, '#09202beb')
      this.rect(-134, -124, 134 * car.boost, 8, boost)
      const speedText = pad(Math.round(Math.abs(car.speed) * 3.6), 3)
      this.text(speedText, -53, -52, 216 / Math.max(3, speedText.length), cream, 'right', 900)
      this.text('KM/H', 0, -38, 17, grey, 'right', 800)
      this.rect(-36, -78, 36, 23, car.braking ? red : teal)
      this.text(
        car.gear < 0 ? 'R' : Math.abs(car.speed) < 0.25 ? 'N' : 'D' + car.gear,
        -18,
        -67,
        18,
        '#0b1925',
        'center',
        900,
      )
      for (let j = 0; j < 22; j++)
        this.rect(-176 + j * 8, -13, 6, 11, j / 22 > rpm ? '#ffffff45' : j > 17 ? red : teal)
      c.restore()
      return
    }
    if (g.fighting || g.brawl.window) {
      const b = g.brawl
      this.text(
        b.phase || b.window ? b.spec.name.toUpperCase() : 'FISTS',
        0,
        -79,
        34,
        cream,
        'right',
        900,
        true,
      )
      this.text(
        b.hits
          ? b.hits + ' HIT   /   ' + b.chain.split('').join('  ')
          : touch
            ? 'PUNCH   /   KICK'
            : controller
              ? 'RT  PUNCH   /   LT  KICK'
              : 'X  PUNCH    K  KICK',
        0,
        -43,
        17,
        teal,
        'right',
      )
      this.rect(-169, -17, 169, 7, '#ffffff45')
      this.rect(-169, -17, 169 * (b.window ? b.window / 1.04 : b.phase), 7, gold)
      c.restore()
      return
    }
    if (g.melee) {
      const weapon = g.melee
      this.text(weapon.name.toUpperCase(), 0, -67, 37, cream, 'right', 900, true)
      this.text(
        g.swing
          ? g.heavy
            ? 'HEAVY SWING'
            : 'SWING'
          : g.charged
            ? weapon.kind === 'bat'
              ? 'CHAIN LIGHTNING'
              : 'FIRESTORM'
            : weapon.kind === 'bat'
              ? 'WIDE SWEEP'
              : 'CLEAVE',
        0,
        -32,
        18,
        weapon.color,
        'right',
      )
      this.rect(-166, -10, 166, 9, '#ffffff52')
      this.rect(-166, -10, 166 * (g.swing || 1), 9, weapon.color)
      c.restore()
      return
    }
    const { rounds, stock } = g.ammo
    const a = rounds <= g.gun.capacity * 0.2 ? gold : cream
    const reserve = stock === Infinity ? '∞' : String(stock)
    this.text(g.gun.name.toUpperCase(), 0, -85, 24, cream, 'right', 900, true)
    const left = reserve.length === 1 ? -29 : reserve.length === 2 ? -42 : -54
    this.text(reserve, 0, -39, stock === Infinity ? 32 : 25, grey, 'right', 700)
    this.line(left, -49, left - 8, -26, g.gun.color, 3)
    this.text(pad(rounds), left - 18, -46, 58, a, 'right', 900, true)
    const ticks = Math.min(g.gun.capacity, 32)
    const step = 166 / ticks
    for (let j = 0; j < ticks; j++) {
      this.rect(
        -166 + j * step,
        -10,
        step - 1.7,
        9,
        j < Math.ceil((rounds * ticks) / g.gun.capacity) ? g.gun.color : 'rgba(248,245,215,.27)',
      )
    }
    c.restore()
  }
  private mission(g: Game, w: number, h: number, touch: boolean) {
    const m = g.challenge!,
      c = this.ctx
    const portrait = w < h
    // Keep the objective clear of the pause and inventory buttons even
    // on tall touchscreens with a scaled HUD.
    const y = touch ? h * (portrait ? 0.08 : 0.018) + 42 / this.scale + 25 : portrait ? 127 : 49
    const color = m.spec.color
    const x = w / 2
    const span = Math.min(420, portrait ? w - 238 : w - 532)
    if (m.id === 'boss' && !m.intermission) return
    c.save()
    c.translate(x, y)
    const width = Math.max(232, span)
    this.rect(-width / 2, -24, width, 49, '#06141fe0')
    let progress = m.progress
    let title = '',
      sub = '',
      bearing: number | undefined
    if (m.id === 'arsenal') {
      title =
        'GUN ' +
        pad(Math.min(m.stage + 1, ladder.length)) +
        ' / ' +
        ladder.length +
        '    ' +
        g.gun.name.toUpperCase()
      sub =
        Math.round(m.progress * 2) +
        ' / 2 KILLS   ·   ' +
        (ladder[m.stage + 1] !== undefined
          ? 'NEXT   ' + GUNS[ladder[m.stage + 1]].name.toUpperCase()
          : 'FINAL WEAPON')
    } else if (m.signal) {
      const site = m.signal,
        d = Math.ceil(dist(g.player, site))
      title = (m.stage >= 3 ? 'EVAC' : 'RADIO ' + (m.stage + 1) + ' / 3') + '    ' + site.name.toUpperCase()
      if (!m.inside) bearing = g.cameraYaw + Math.atan2(site.z - g.player.z, site.x - g.player.x)
      sub = m.inside
        ? (m.stage >= 3 ? (m.arrival(g.time) < 1 ? 'INBOUND' : 'BOARDING') : 'BROADCASTING') +
          '    ' +
          (m.stage >= 3 && m.arrival(g.time) < 1
            ? m.arrivalLeft(g.time)
            : (1 - m.progress) * site.hold
          ).toFixed(1) +
          ' S'
        : (g.vehicle && d <= signalRadius + 3 ? 'EXIT CAR    ' : '') + d + ' M    /    HOLD ON FOOT'
    } else if (m.id === 'boss') {
      title = 'BOSS ' + Math.min(m.stage + 1, 3) + ' / 3'
      sub = 'INCOMING   ' + m.intermission.toFixed(1) + ' S'
      progress = 1 - m.intermission / 2.65
    } else {
      title = g.kills + ' / ' + rallyGoal + ' KILLS     ' + m.gateCount + ' / ' + gateGoal + ' GATES'
      const gate = m.gates.find((gate) => !gate.collected && gate.x < g.player.x)
      const d = Math.ceil(rallyLength - rallyMeters(g.player))
      sub =
        (gate ? 'GATE   ' + Math.ceil(dist(gate, g.player)) + ' M    /    ' : '') +
        'FINISH   ' +
        Math.max(0, d) +
        ' M'
      if (gate) bearing = g.cameraYaw + Math.atan2(gate.z - g.player.z, gate.x - g.player.x)
    }
    const cx = bearing === undefined ? 0 : 14
    this.text(title, cx, -10, width < 285 ? 17 : width < 330 ? 19 : 22, cream, 'center', 900, true)
    this.text(sub, cx, 11, width < 330 ? 14 : 16, color, 'center', 800)
    if (bearing !== undefined) {
      c.save()
      c.translate(-width / 2 + 21, 0)
      c.rotate(bearing)
      c.fillStyle = color
      c.beginPath()
      c.moveTo(13, 0)
      c.lineTo(-9, -9)
      c.lineTo(-5, 0)
      c.lineTo(-9, 9)
      c.fill()
      c.restore()
    }
    this.rect(-width / 2, 24, width, 4, '#20333e')
    this.rect(-width / 2, 24, width * progress, 4, color)
    c.restore()
  }
  private overdrive(g: Game, w: number, h: number, touch: boolean, padInput: boolean) {
    const r = g.race!,
      car = g.vehicle!,
      c = this.ctx
    const edge = w < 700 ? 19 : 36,
      mid = w / 2
    const y = h < 550 ? 34 : 48
    const accent = r.fever ? '#75fffb' : gold
    const timer = r.seconds < 10 ? '#ff683f' : cream
    if (r.fever) {
      c.save()
      c.globalAlpha = 0.32
      c.strokeStyle = teal
      c.lineWidth = 9
      c.strokeRect(0, 0, w, h)
      c.restore()
    }
    this.text('OVERDRIVE', edge, y - 3, w < 700 ? 27 : 34, teal, 'left', 900, true)
    this.text(((mileage(car.x) - 5) / 1000).toFixed(2) + ' KM', edge, y + 26, 18, cream)
    this.text(pad(g.score, 6), w - edge, y, 39, cream, 'right', 900, true)
    this.text('BEST  ' + pad(g.raceBest, 6), w - edge, y + 29, 17, gold, 'right')
    this.rect(mid - 70, y - 28, 140, 57, '#031421e0')
    this.rect(mid - 70, y + 26, 140 * Math.min(1, r.seconds / 60), 4, timer)
    this.text(r.seconds.toFixed(1) + ' S', mid, y, 42, timer, 'center', 900, true)
    if (r.flash) {
      c.save()
      c.globalAlpha = Math.min(1, r.flash * 4)
      this.text(r.message, mid, y + 62, 30 + Math.max(0, r.flash - 0.65) * 32, r.tint, 'center', 900, true)
      c.restore()
    }
    const bottom = touch ? h - 32 : h - 55
    const x = touch ? mid : edge + 97
    this.text('×' + r.multiplier, x - 93, bottom - 42, 47, accent, 'left', 900, true)
    this.text(r.fever ? 'OVERDRIVE' : r.chain + ' CHAIN', x + 90, bottom - 52, 22, accent, 'right', 900, true)
    for (let i = 0; i < chargeLimit; i++) {
      const q = r.fever ? r.fever / feverDuration : r.charge / chargeLimit
      this.rect(x - 90 + i * 15, bottom - 12, 12, 11, i / chargeLimit < q ? accent : '#ffffff42')
    }
    this.rect(x - 14, bottom - 32, 104, 3, '#ffffff42')
    this.rect(x - 14, bottom - 32, (104 * r.comboTime) / 3.5, 3, cream)
    const speedX = touch ? w - edge : w - edge - 2,
      speedY = touch ? y + 68 : bottom - 38
    this.text(Math.round(car.speed * 3.6) + ' KM/H', speedX, speedY, touch ? 23 : 36, cream, 'right', 900, true)
    this.text('BOOST', speedX - 109, speedY + 27, 15, teal, 'right')
    this.rect(speedX - 102, speedY + 23, 102, 8, '#ffffff45')
    this.rect(speedX - 102, speedY + 23, 102 * car.boost, 8, teal)
    if (!touch) {
      const hint = padInput
        ? 'L   STEER      A   BOOST      B   BRAKE      Y   CAM'
        : 'A / D   STEER      SHIFT   BOOST      SPACE   BRAKE      V   CAM'
      this.text(hint, mid, h - 26, w < 800 ? 14 : 18, cream, 'center')
    }
    if (this.note.life > 0) {
      this.text(this.note.text.toUpperCase(), mid, h * 0.73, 22, cream, 'center')
    } else if (g.time < 7 || r.fever > 3.6) {
      const hint = r.fever
        ? 'DOUBLE POINTS   /   FREE BOOST'
        : g.time < 3.6
          ? touch
            ? 'USE THE STICK TO STEER'
            : padInput
              ? 'LEFT STICK TO STEER'
              : 'STEER WITH A AND D'
          : 'BOOST THROUGH RED BARRIERS'
      const row = touch || w < 810 ? h * 0.29 : bottom - 39
      this.rect(mid - 157, row - 17, 314, 34, '#071722dc')
      this.text(hint, mid, row, 20, r.fever ? teal : cream, 'center', 900, true)
    }
  }
  private crash(g: Game, w: number, h: number) {
    const car = g.vehicle
    if (!car || g.race) return
    const d = car.damage,
      c = this.ctx
    if (d.jolt > 0.06) {
      c.save()
      const edge = c.createRadialGradient(0.5 * w, 0.44 * h, 0.23 * h, 0.5 * w, 0.44 * h, 0.61 * w)
      edge.addColorStop(0, 'rgba(255,160,81,0)')
      edge.addColorStop(1, 'rgba(255,146,42,.9)')
      c.fillStyle = edge
      c.globalAlpha = d.jolt * 0.7
      c.fillRect(0, 0, w, h)
      c.restore()
    }
    if (!g.cockpit || g.rearView || d.front < 0.18) return
    const seed = rng(2336)
    c.save()
    const x = (d.right > d.left ? 0.88 : 0.12) * w,
      y = h * 0.22
    const size = Math.min(w, h * 1.73) * clamp(d.front * 0.34, 0.073, 0.29)
    c.translate(x, y)
    c.strokeStyle = '#b8dbed'
    c.lineWidth = 0.91
    c.globalAlpha = 0.56
    for (let i = 0; i < 16; i++) {
      let dx = 0,
        dy = 0
      const a = (i * TAU) / 16
      const length = size * (0.35 + seed() * 0.65)
      c.beginPath()
      c.moveTo(0, 0)
      for (let j = 0; j < 9; j++) {
        const t = a + (seed() - 0.5) * 0.69
        dx += Math.cos(t) * length * 0.115
        dy += Math.sin(t) * length * 0.115
        c.lineTo(dx, dy)
        if (seed() < 0.32) {
          c.lineTo(dx + Math.cos(t + 0.87) * length * 0.132, dy + Math.sin(t + 0.87) * length * 0.132)
          c.moveTo(dx, dy)
        }
      }
      c.stroke()
    }
    c.restore()
  }
  private spray?: { id: number; time: number; side: number }
  private windshield(g: Game, w: number, h: number, motion: boolean) {
    if (!this.spray || !g.vehicle || g.rearView) return
    const { time, side, id } = this.spray
    const t = g.time - time
    if (t > 1.13) return
    const c = this.ctx,
      gen = rng(id * 397 + 121)
    const size = Math.min(w, h * 1.6),
      fade = clamp((1.13 - t) * 1.66, 0, 1)
    const cockpit = g.cockpit
    c.save()
    c.translate(w * 0.5, h * 0.5)
    c.scale(size, size)
    // Keep a clear sight line in the middle. Small rivulets run down
    // the windshield, while the chase camera gets a lighter edge spray.
    for (let j = 0; j < (cockpit ? 8 : 5); j++) {
      const slope = gen() * 1.32 - 1.11
      const x = (j % 3 ? -side : side) * ((cockpit ? 0.19 : 0.29) + gen() * 0.25)
      const y = ((gen() * 0.72 - 0.35) * h) / size
      const sc = (0.68 + gen() * 0.59) * (cockpit ? 1 : 0.8)
      const count = 13 + gen() * 29
      for (let i = 0; i < count; i++) {
        const a = gen() * TAU,
          radius = gen() ** 2
        const r = sc * (i ? 0.0013 + gen() ** 4 * 0.006 : 0.016) * (1 - 0.63 * radius)
        const dx = Math.cos(a) * radius * 0.103
        const dy = Math.sin(a) * radius * 0.053
        const flow = motion ? Math.pow(t, 1.7) * r * 3.6 : 0
        c.globalAlpha = fade * (0.48 + gen() * 0.36)
        c.fillStyle = ['#820c12', '#aa1016', '#620619', '#5d0207'][i % 4]
        c.beginPath()
        c.ellipse(x + dx, y + dy + slope * dx + flow, r * 1.28, r + flow * 0.32, slope, 0, TAU)
        c.fill()
      }
    }
    c.restore()
  }
  private motorClub(g: Game, W: number, H: number, touch: boolean, pad: boolean) {
    const w = g.world!,
      j = w.job,
      c = this.ctx,
      mid = W * 0.5
    const tight = W < 780
    const y = touch ? (W < 720 ? 176 : 111) : tight ? 139 : H < 500 ? 74 : 62
    const icon = pad ? 'R3' : touch ? 'CAR ICON' : 'G'
    const result = w.result
    c.save()
    c.translate(mid, y)
    if (tight) c.scale(0.84, 0.84)
    if (result && g.time - result.time < 4.7) {
      c.globalAlpha = clamp((result.time + 4.7 - g.time) * 2.3, 0, 1)
      const color = result.payout ? gold : red
      this.rect(-177, -27, 354, 72, '#071925f0')
      this.rect(-177, -27, 4, 72, color)
      this.text(result.title.toUpperCase(), -154, -4, 30, cream, 'left', 900, true)
      if (result.payout) this.text('+' + result.payout + ' CR', 151, -4, 28, gold, 'right', 900, true)
      this.text(result.detail.toUpperCase(), -154, 24, 17, color)
    } else if (j?.kind === 'race') {
      const m = j.meters,
        goal = j.course.length,
        progress = (s: number) => -173 + 346 * clamp(s / goal, 0, 1)
      const rank = ['1ST', '2ND', '3RD'][j.rank - 1],
        clr = [gold, teal, cream][j.rank - 1]
      this.rect(-190, -31, 380, 88, '#061623ef')
      this.rect(-190, -31, 4, 88, clr)
      this.text(rank, -171, -7, 36, clr, 'left', 900, true)
      this.text('/ 3', -112, -5, 20, grey)
      this.text(j.course.name.toUpperCase(), 15, -7, 24, cream, 'center', 900, true)
      this.text(j.remaining.toFixed(1) + 's', 172, -7, 23, j.remaining < 7 ? red : cream, 'right')
      this.rect(-173, 15, 346, 4, '#597085')
      this.rect(-173, 15, progress(m) + 173, 4, teal)
      j.rivals.forEach((r, i) => this.rect(progress(r.meters) - 3, i ? 15 : 11, 6, 8, i ? '#ff42ae' : gold))
      this.rect(progress(m) - 3, 10, 6, 14, cream)
      const distance = Math.ceil(j.target.d - m)
      const label =
        j.offroad > 0.13 ? 'RETURN TO ROAD' : j.next === j.gates.length ? 'FINISH' : m < 0 ? 'START' : 'GATE'
      this.text(
        label + (j.offroad > 0.13 ? '' : '   ' + distance + ' M'),
        -172,
        38,
        17,
        j.offroad > 0.13 ? red : teal,
      )
      this.text(
        j.passed + ' / ' + (j.required || j.gates.length) + (j.required ? ' REQUIRED' : ' GATES'),
        172,
        38,
        17,
        j.required && j.passed < j.required ? gold : grey,
        'right',
      )
      if (j.elapsed < 0.73) {
        const start = j.elapsed >= 0
        const cy = Math.max(127, (H * 0.36 - y) / (tight ? 0.84 : 1))
        this.text(
          start ? 'GO' : String(Math.ceil(-j.elapsed)),
          0,
          cy,
          96 + Math.pow(1 - ((j.elapsed + 3) % 1), 2) * 22,
          start ? teal : cream,
          'center',
          900,
          true,
        )
        if (!start) {
          for (let i = 0; i < 3; i++)
            this.rect(-51 + 36 * i, cy + 51, 30, 5, i < 3 + Math.ceil(j.elapsed) ? red : '#ffffff65')
          this.text(
            j.required
              ? 'CLEAR 4 GATES TO FINISH'
              : (pad ? 'RT' : touch ? 'STICK ↑' : 'W') +
                  '   ACCELERATE     ' +
                  (pad ? 'A' : touch ? '»' : 'SHIFT') +
                  '   BOOST',
            0,
            cy + 81,
            17,
            cream,
            'center',
          )
        }
      }
    } else if (j) {
      const hunt = j.kind === 'hunt'
      const action = hunt ? 'HORDE CONTROL' : 'EXPRESS DELIVERY'
      const d = dist(g.player, w.waypoint ?? g.player)
      const progress = hunt
        ? Math.min(10, g.kills - j.kills) + ' / 10 KILLS'
        : !g.vehicle
          ? 'GET IN A CAR'
          : d < 19
            ? 'STOP IN GOLD RING'
            : 'STOP AT ENTRANCE'
      const row = hunt ? 0 : 53
      this.rect(-145, row - 18, 290, 59, '#071825e8')
      this.rect(-145, row - 18, 4, 59, teal)
      this.text(action, -129, row + 1, 20, cream, 'left', 900, true)
      this.text(Math.ceil(j.remaining) + 's', 129, row + 1, 20, j.remaining < 10 ? red : teal, 'right')
      this.text(progress, -129, row + 24, 16, gold)
      this.text(hunt ? '+185 CR' : '+220 CR', 129, row + 24, 16, gold, 'right')
      this.rect(-145, row + 40, (290 * j.remaining) / j.initial, 3, teal)
    } else if (g.atGarage || (g.vehicle && inBay(g.player))) {
      this.rect(-168, -23, 336, 62, '#081822ee')
      this.rect(-168, -23, 4, 62, teal)
      this.text(
        g.atGarage ? icon + '    GARAGE & CAR SHOP' : 'SLOW DOWN TO PARK',
        0,
        -2,
        23,
        teal,
        'center',
        900,
        true,
      )
      this.text(
        g.vehicle
          ? (pad ? 'D-PAD →' : touch ? '»' : 'E') + '   PARK & EXIT'
          : 'UPGRADE   /   PAINT   /   DRIVE OUT',
        0,
        23,
        16,
        cream,
        'center',
      )
    } else if (w.drift.amount) {
      this.rect(-99, 14, 198, 38, '#081822ee')
      this.rect(-99, 51, (198 * w.drift.amount) / 60, 3, gold)
      this.text('DRIFT    +' + w.drift.amount + ' CR', 0, 33, 24, gold, 'center', 900, true)
    } else if (!touch && W > 920 && !g.atShop) {
      this.text(
        pad ? 'R3    GARAGE & JOBS' : 'G    GARAGE & SHOP     /     J    RACES & JOBS',
        0,
        31,
        16,
        cream,
        'center',
      )
    }
    c.restore()
  }
  draw(
    g: Game,
    cam: T.PerspectiveCamera,
    events: GameEvent[],
    dt: number,
    touch: boolean,
    drag: boolean,
    controller = false,
    motion = true,
    gore = true,
  ) {
    const w = innerWidth,
      h = innerHeight,
      c = this.ctx,
      scale = this.scale
    const W = w / scale,
      H = h / scale
    for (const e of events) {
      if (e.type === 'roadkill' && !e.bounce && !e.remote && gore)
        this.spray = { id: g.kills, time: g.time, side: e.side }
      if (e.type === 'hurt') this.warning.push({ life: 0.681, angle: e.dir })
      if (e.type === 'points')
        this.labels.push({ p: e.p, text: '+' + e.value, credits: e.credits, life: 0.83, crit: e.crit })
      if (e.type === 'notice') this.notice(e.message, e.color)
    }
    this.note.life -= dt
    c.clearRect(0, 0, w, h)
    c.save()
    if (g.strip) {
      if (g.strip.death) deathHud(c, g.strip, cam, w, h, touch, controller, g.cockpit && !g.rearView)
      else stripHud(c, g.strip, w, h, touch, controller, g.cockpit && !g.rearView)
      c.restore()
      return
    }
    this.crash(g, w, h)
    if (gore) this.windshield(g, w, h, motion)
    this.overlay(g, w, h, dt)
    if (motion && g.vehicle?.boosting && !g.rearView) {
      const power = clamp((g.vehicle.speed - 15) / 48, 0, 1)
      c.save()
      c.translate(w / 2, h * 0.38)
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 20; j++) {
          const phase = (g.time * (2.6 + (j % 4) * 0.36) + 0.618 * j + sign * 0.09 + 1) % 1
          const x = sign * w * (0.29 + phase * 0.23)
          const y = h * (0.19 + 0.46 * Math.sin(j * 9.3 + sign)) * (0.52 + 0.48 * phase)
          c.globalAlpha = power * phase * 0.48
          this.line(x, y, x * 1.13, y * 1.13, j % 3 ? '#bbfaff' : teal, scale * (1 + (j % 3)))
        }
      }
      c.restore()
    }
    c.shadowColor = 'rgba(0,6,11,.89)'
    c.shadowBlur = 6
    c.shadowOffsetY = 1
    if (g.race) {
      c.scale(scale, scale)
      this.overdrive(g, W, H, touch, controller)
      c.restore()
      return
    }
    this.reticle(g, w, h)
    for (const label of this.labels) {
      label.life -= dt
      const p = label.p,
        proj = this.pos.set(p.x, p.y + 0.22, p.z).project(cam)
      if (proj.z >= 1 || proj.z <= -1) continue
      c.globalAlpha = clamp(label.life * 3.3, 0, 1)
      const x = w * (proj.x * 0.5 + 0.5),
        y = h * (0.5 - proj.y * 0.5) - scale * (1 - label.life) * 46
      this.text(label.text, x, y, 25 * scale, label.crit ? gold : cream, 'center', 900, true)
      if (label.credits) this.text('+' + label.credits + ' CR', x, y + 20 * scale, 16 * scale, gold, 'center')
      if (label.crit)
        this.text(
          g.challenge?.id === 'arsenal' ? 'HEADSHOT   +2 SEC' : 'HEADSHOT',
          x,
          y - 19 * scale,
          14 * scale,
          gold,
          'center',
        )
      c.globalAlpha = 1
    }
    this.labels = this.labels.filter((l) => l.life > 0)
    const target = g.lastHit
    if (
      target &&
      target.hp > 0 &&
      target.hp < target.max &&
      g.enemies.includes(target) &&
      !isBoss(target.kind) &&
      g.arena.clear(g.player, target, 0, 1.65)
    ) {
      const at = head(target),
        proj = this.pos.set(at.x, at.y + 0.45 * target.size, at.z).project(cam)
      if (proj.z < 1 && proj.z > -1) {
        const x = w * (proj.x * 0.5 + 0.5),
          y = h * (0.5 - proj.y * 0.5)
        this.rect(x - 21 * scale, y, 42 * scale, 3 * scale, '#2c1317')
        this.rect(x - 21 * scale, y, (42 * scale * target.hp) / target.max, 3 * scale, red)
      }
    }
    c.scale(scale, scale)
    this.bars(g, W, H, touch, controller)
    if (H > 480) this.radar(g, W < 720 ? 63 : 89, H < 570 ? 143 : 170, touch ? 0.76 : 1)
    if (H > 480) {
      const x = W < 720 ? 63 : 89,
        y = (H < 570 ? 143 : 170) + (touch ? 57 : 71)
      const block = towerAt(g.arena.blocks, g.player)
      const deck = deckAt(g.arena.sky, g.player)
      const level = levelNames[Math.round(g.player.y / storey) + 1]
      const area = g.trip
        ? g.trip.action === 'jump'
          ? 'ROOF JUMP'
          : 'LADDER'
        : block
          ? block.name.toUpperCase() +
            '  /  ' +
            (Math.abs(g.player.y / storey - Math.round(g.player.y / storey)) < 0.001 ? level : 'STAIRS')
          : g.player.y < 0
            ? 'B1 TUNNEL'
            : deck
              ? deck.name.toUpperCase() + ' RF'
              : g.player.x < WEST.edge
                ? g.world
                  ? (g.world.here.plan.rooms.find((l) => within(l, g.player))?.room.name.toUpperCase() ??
                    g.world.closest(g.player)?.name.toUpperCase() ??
                    regions[
                      countySection(Math.floor(mileage(g.player.x) / 96), !!g.world.index).zone
                    ].name.toUpperCase())
                  : districtAt(g.player.x, !g.arena.multi)
                : g.player.x < WEST.lot
                  ? g.atGarage
                    ? 'MOTOR CLUB'
                    : 'SUNSET CIRCUIT'
                  : g.player.z > Z
                    ? (
                        insideBuilding(g.arena.buildings, g.player)?.name ?? streetName(!g.arena.multi)
                      ).toUpperCase()
                    : insideVenue(g.player)
                      ? venueName(!g.arena.multi).toUpperCase()
                      : g.player.x < WEST.entry
                        ? 'WEST LOT'
                        : g.arena.multi
                          ? motelArea(g.player)
                          : ''
      if (area) this.text(area, x, y, 16, teal, 'center')
      if (block) {
        const cue = ['POWER B1', 'SEND ON RF', 'ONLINE'][g.relays[block.i]]
        this.text(cue, x, y + 20, 14, g.relays[block.i] === 0 ? gold : mint, 'center')
      } else if (g.player.x < WEST.edge) {
        this.text(
          g.world
            ? (g.world.index ? 'DRIVE-IN' : 'MOTEL') + '  ' + (mileage(g.player.x) / 1000).toFixed(2) + ' KM'
            : (Math.sin(g.player.yaw) > 0 ? 'WEST' : 'EAST') + '  /  ROUTE 9',
          x,
          y + 19,
          14,
          gold,
          'center',
        )
      } else if (g.vaultActive && !g.vaultTime && (!touch || H > 650)) {
        const dy = y + (area ? 22 : 0)
        this.rect(x - 54, dy - 11, 108, 22, '#0b1925d9')
        this.text('◆  VAULT   ' + Math.ceil(dist(g.player, VAULT)) + ' M', x, dy, 15, mint, 'center')
      }
    }
    if (g.vaultActive && g.vaultTime > 0) {
      const x = W / 2,
        y = H / 2 + 92
      this.rect(x - 113, y - 17, 226, 38, '#091b24ed')
      this.text(
        'HOLD VAULT    ' + (VAULT.seconds - g.vaultTime).toFixed(1) + 's    /    +' + VAULT.credits + ' CR',
        x,
        y,
        18,
        mint,
        'center',
      )
      this.rect(x - 113, y + 17, (226 * g.vaultTime) / VAULT.seconds, 4, mint)
    }
    if (g.phase === 'cleared' || (g.waveTime < 2.35 && g.wave > 1 && !(touch && bossWave(g.wave)))) {
      const t = g.phase === 'cleared' ? g.clearTime : 2.35 - g.waveTime
      c.globalAlpha = clamp(t * 1.8, 0, 1)
      this.text(
        g.phase === 'cleared' ? 'WAVE CLEARED' : bossWave(g.wave) ? 'BOSS WAVE' : 'WAVE ' + pad(g.wave),
        W / 2,
        H * 0.236,
        53,
        cream,
        'center',
        900,
        true,
      )
      const alert = [
        '',
        '',
        'SKATERS & LEAPERS   /   DODGE THE MARKS',
        g.arena.multi ? 'GROUNDSKEEPER   /   ESCAPE THE ROOTS' : 'HEADLINER   /   DASH THROUGH THE WAVE',
        'BULWARKS   /   PLATED ABOVE HALF HEALTH',
        g.arena.multi ? 'WARDEN   /   TWO WAVES' : 'CONDUCTOR   /   CALLS FOR BACKUP',
      ][g.wave]
      if (alert && g.phase === 'fight') this.text(alert, W / 2, H * 0.236 + 41, 17, gold, 'center', 800)
      c.globalAlpha = 1
    }
    const p = g.player,
      dx = -p.x,
      dz = STORE.front + 1 - p.z
    const pin = g.world?.waypoint
    const meters = Math.ceil(Math.hypot(dx, dz, p.y))
    const bearing = g.cameraYaw + Math.atan2(dz, dx)
    const at = g.atShop
    const caption = at
      ? controller
        ? 'D-PAD ↑   OPEN SHOP'
        : touch
          ? 'AMMO ICON   •   SHOP'
          : '[ E ]    OPEN SHOP'
      : 'SHOP   ' + meters + ' M'
    const narrow = W < 750
    const y = at
      ? H * 0.5 + Math.max(85, H * 0.11)
      : touch
        ? Math.max(95, H * 0.16)
        : narrow
          ? 139
          : H < 500
            ? 107
            : 55
    const badgeWidth = at ? 184 : 128
    const world = g.world
    const hideRoute =
      (!!g.challenge && !at) ||
      (world &&
        (world.job?.kind === 'race' ||
          world.job?.kind === 'hunt' ||
          (!world.job && inBay(p)) ||
          (!!world.result && g.time - world.result.time < 4.7)))
    if (world && !hideRoute && !at && (g.vehicle || pin || mileage(p.x) > 0)) {
      const w = world,
        d = mileage(p.x)
      const outbound = Math.sin(g.cameraYaw) > 0
      const stop = w.closest(p)
      const dest = outbound ? w.there.layout.name : w.here.layout.name
      const toTown =
        (outbound ? 2 * halfRoute - d : d) + Math.max(0, p.x - WEST.edge) * (outbound ? 1 : -1) + 87
      const goal = pin ?? (stop && !w.looted.has(stop.id) ? { ...prize(stop), name: stop.name } : undefined)
      const label = goal
        ? goal.name + '  /  ' + Math.ceil(dist(p, goal)) + ' M'
        : dest + '  /  ' + (Math.max(0, toTown) / 1000).toFixed(2) + ' KM'
      const row = touch ? (W < 720 ? 176 : 109) : W < 780 ? 139 : H < 500 ? 74 : 54
      c.save()
      c.translate(W / 2, row)
      if (W < 720) c.scale(0.82, 0.82)
      this.rect(-144, -18, 288, 36, '#061925ed')
      this.rect(-144, -18, 4, 36, goal ? gold : teal)
      this.text(label.toUpperCase(), 10, 0, 19, goal ? gold : teal, 'center', 900, true)
      c.translate(-121, 0)
      c.rotate(goal ? g.cameraYaw + Math.atan2(goal.z - p.z, goal.x - p.x) : -Math.PI / 2)
      c.fillStyle = goal ? gold : teal
      c.beginPath()
      c.moveTo(10, 0)
      c.lineTo(-7, -7)
      c.lineTo(-3, 0)
      c.lineTo(-7, 7)
      c.fill()
      c.restore()
    }
    if (g.vehicle) {
      const completed = g.gates.size === gates.length
      const text = g.rearView
        ? 'REAR VIEW'
        : mileage(p.x) > 0
          ? 'ROUTE 9   /   ' + (mileage(p.x) / 1000).toFixed(2) + ' KM'
          : !g.gates.size && p.z > 4 && p.z < 16 && Math.sin(g.vehicle.yaw) > 0.86
            ? '↑   ROUTE 9    •    ' + Math.ceil(p.x - WEST.edge) + ' M'
            : completed
              ? 'CIRCUIT COMPLETE'
              : g.onBreak
                ? 'GATES OPEN NEXT WAVE'
                : 'SUNSET CIRCUIT    ' + g.gates.size + ' / 4    •    ' + gateReward + ' CR'
      const row = H < 500 ? 99 : touch ? 92 : 54
      if (!g.challenge && !g.world && !g.enemies.some((z) => isBoss(z.kind) && z.hp > 0)) {
        this.rect(W / 2 - 120, row - 17, 240, 34, '#071826df')
        this.rect(W / 2 - 120, row - 17, 4, 34, teal)
        this.text(text, W / 2, row, 19, teal, 'center', 900, true)
      }
      if (!touch) {
        const line =
          g.challenge?.id === 'rally'
            ? controller
              ? 'RT   GAS    L   STEER    A   BOOST    B   BRAKE    L3   SONIC    Y   CAM'
              : 'W   GAS    A / D   STEER    SHIFT   BOOST    SPACE   BRAKE    H   SONIC    V   CAM'
            : controller
              ? 'RT / LT   DRIVE      L   STEER      A   BOOST     B   BRAKE     X   REAR    Y   CAM    L3   SONIC    D-PAD →   EXIT'
              : W > 1080
                ? 'W / S   DRIVE      A / D   STEER      SHIFT   BOOST     SPACE   BRAKE     V   CAM     Z   REAR     H   SONIC      E   EXIT'
                : 'WASD   DRIVE     SHIFT   BOOST     SPACE   BRAKE     H   SONIC      E   EXIT'
        const turn =
          (g.world || g.challenge?.id === 'rally') && Math.abs(g.vehicle.speed) < 2
            ? (controller ? 'D-PAD ←' : 'R') + '   U-TURN     '
            : ''
        const hint =
          (g.world?.job?.kind === 'race' ? '' : turn) +
          (g.world && !controller && W > 800 ? line + '     TAB   MAP' : line)
        this.text(hint, W / 2, H - (g.onBreak ? 87 : 35), W < 780 ? 14 : 17, cream, 'center')
      }
    } else if (
      !hideRoute &&
      (at ||
        (!pin &&
          !(g.world && mileage(p.x)) &&
          (g.onBreak || !g.enemies.some((z) => isBoss(z.kind) && z.hp > 0))))
    ) {
      c.save()
      c.translate(W / 2, y)
      this.rect(-badgeWidth / 2, -17, badgeWidth, 34, '#0c1723d9')
      this.rect(-badgeWidth / 2, -17, 3, 34, gold)
      this.text(caption, at ? 0 : 13, 0, 19, gold, 'center', 800)
      if (!at) {
        c.translate(-40, 0)
        c.rotate(bearing)
        c.fillStyle = gold
        c.beginPath()
        c.moveTo(10, 0)
        c.lineTo(-7, -7)
        c.lineTo(-3, 0)
        c.lineTo(-7, 7)
        c.fill()
      }
      c.restore()
    }
    if (g.world) this.motorClub(g, W, H, touch, controller)
    if (g.challenge && !g.challenge.started) {
      const x = W / 2,
        y = Math.max(181, H * 0.312)
      const width = Math.min(550, W - 34)
      this.rect(x - width / 2, y - 54, width, 108, '#081625ea')
      this.rect(x - width / 2, y - 54, 5, 108, teal)
      this.text(
        (controller ? 'RT' : touch ? 'STICK ↑' : 'W') + '   ACCELERATE TO START',
        x,
        y - 22,
        29,
        cream,
        'center',
        900,
        true,
      )
      this.text(
        rallyGoal + ' KILLS    /    ' + gateGoal + ' GREEN GATES    /    2.16 KM',
        x,
        y + 8,
        18,
        mint,
        'center',
        800,
      )
      this.text(
        g.vehicle?.armed ? 'TURRET FIRES AHEAD WHILE MOVING' : 'GATES REPAIR THE CAR AND ADD 3 SEC',
        x,
        y + 31,
        16,
        gold,
        'center',
      )
    }
    const route = g.route
    const nearby = g.nearbyCase
    const targetPerson = g.extortionTarget()
    if (nearby) {
      const y = H * 0.5 + Math.max(82, H * 0.1),
        key = controller ? '[ A ]' : touch ? '»' : '[ E ]'
      this.rect(W / 2 - 103, y - 17, 206, 34, '#071a2aed')
      this.rect(W / 2 - 103, y - 17, 3, 34, '#8de4ff')
      const item = nearby.weapon && GUNS.find((gun) => gun.id === nearby.weapon)
      this.text(
        key + (item ? '   TAKE ' + item.name.toUpperCase() : '   SEARCH CASE'),
        W / 2,
        y,
        20,
        '#8de4ff',
        'center',
        800,
      )
    } else if (g.terminal) {
      const state = g.relays[g.terminal.i],
        onRoof = g.player.y === top
      const key = controller ? '[ A ]' : touch ? '»' : '[ E ]'
      const label =
        state === 2
          ? 'SIGNAL SENT'
          : onRoof
            ? state === 1
              ? key + '   SEND SIGNAL'
              : 'RESTORE B1 POWER'
            : state
              ? 'TRANSMIT ON ROOF'
              : key + '   RESTORE POWER'
      this.rect(W / 2 - 115, H * 0.63 - 17, 230, 34, '#081925ed')
      this.text(label, W / 2, H * 0.63, 19, onRoof ? teal : gold, 'center')
    } else if (route) {
      const jump = route.action === 'jump'
      const action = jump
        ? 'label' in route
          ? 'JUMP · ' + route.label.toUpperCase()
          : 'JUMP TO ' + (route.to.z < -16.5 ? 'NORTH' : 'EAST') + ' ROOF'
        : route.action === 'up'
          ? 'CLIMB TO ROOF'
          : 'CLIMB DOWN'
      const prompt = controller ? '[ A ]' : touch ? '»' : jump ? '[ SPACE ]' : '[ E ]'
      const y = H * 0.63
      const color = jump ? teal : gold
      this.rect(W / 2 - 150, y - 17, 300, 34, '#081925ed')
      this.rect(W / 2 - 150, y - 17, 3, 34, color)
      this.text(prompt + '    ' + action, W / 2, y, 19, color, 'center')
    } else if (!targetPerson && g.nearbyCar) {
      const car = g.nearbyCar
      const prompt = controller ? 'D-PAD →' : touch ? '»' : '[ E ]'
      const y = H * (g.thirdPerson ? 0.86 : 0.64)
      const action = car.driver ? 'HIJACK' : 'DRIVE'
      const color = car.driver ? gold : teal
      const width = Math.min(W - 20, 310)
      this.rect((W - width) / 2, y - 17, width, 35, '#071826e8')
      this.rect((W - width) / 2, y - 17, 3, 35, color)
      this.text(
        prompt + '    ' + action + ' ' + car.model.name.toUpperCase(),
        W / 2,
        y,
        19,
        color,
        'center',
        900,
      )
    } else if (g.world && !g.vehicle && !g.atShop) {
      const speech = targetPerson ? undefined : g.world.here.neighbours.speech
      const a = targetPerson ?? speech?.person ?? g.neighbour
      if (a) {
        const key = controller ? '[ A ]' : touch ? '»' : '[ E ]'
        const label = a.name.toUpperCase() + '   /   ' + a.job.toUpperCase()
        const action = targetPerson
          ? 'EXTORT'
          : a.weapon && !a.helped
            ? 'GET ' + GUNS.find((g) => g.id === a.weapon)!.name.toUpperCase()
            : 'TALK'
        const width = Math.min(W - 28, speech ? 534 : 396)
        const height = speech ? 67 : 39
        c.save()
        c.translate((W - width) / 2, H * (H < 500 ? 0.68 : 0.72) - height / 2)
        this.rect(0, 0, width, height, '#081925f2')
        this.rect(0, 0, 4, height, a.weapon ? gold : mint)
        const fit = (word: string, x: number, y: number, size: number, color: string, max: number) => {
          c.font = 'bold ' + size + 'px ' + condensed
          c.fillStyle = color
          c.textAlign = 'left'
          c.textBaseline = 'middle'
          c.fillText(word, x, y, max)
        }
        fit(label, 18, 19, 18, mint, width * 0.57)
        fit(
          speech ? speech.reward.toUpperCase() : key + '   ' + action,
          width * 0.65,
          19,
          18,
          gold,
          width * 0.32,
        )
        if (speech) fit(speech.line, 18, 44, 19, cream, width - 32)
        c.restore()
      }
    }
    if (g.onBreak && !touch && g.breakLeft) {
      const y = H - 38
      this.rect(W / 2 - 155, y - 19, 310, 38, '#0b1822ed')
      this.text(
        'WAVE ' +
          pad(g.wave + 1) +
          ' IN ' +
          Math.ceil(g.breakLeft) +
          's    /    [ ' +
          (controller ? 'R3' : 'N') +
          ' ]  PICK PERK',
        W / 2,
        y,
        17,
        g.breakLeft <= 5 ? gold : teal,
        'center',
        800,
      )
    }
    if (!g.vehicle && !touch && !g.onBreak && this.intro && g.time < 10 && W > 870) {
      c.globalAlpha = clamp(10 - g.time, 0, 1) * 0.96
      const words =
        g.world && !g.melee && !controller
          ? 'E  DRIVE / TALK    •    G  GARAGE    •    T  VIEW    •    U  FISTS    •    TAB  MAP & WEAPONS'
          : g.melee
            ? controller
              ? 'RT  SWING     •     LT  HEAVY     •     D-PAD ←  SWITCH'
              : 'CLICK  SWING     •     RIGHT CLICK  HEAVY     •     C  SWITCH'
            : controller
              ? 'LT  AIM     •     RT  FIRE     •     A  USE     •     D-PAD ←  MELEE'
              : drag
                ? 'DRAG TO LOOK     •     CLICK TO FIRE     •     C  MELEE     •     TAB  INVENTORY'
                : 'WASD  MOVE    •    SHIFT  SPRINT    •    T  VIEW    •    X  PUNCH    •    K  KICK    •    C  MELEE'
      this.text(words, W / 2, H - 36, 16, cream, 'center', 700)
    }
    c.restore()
  }
}
