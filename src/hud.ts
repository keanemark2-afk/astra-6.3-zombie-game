import { STORE } from './shop'
import { insideBuilding, streetName } from './district'
import { Z } from './arena'
import { deckAt, towerAt, levelNames, top } from './heights'
import { motelArea, storey } from './motel'
import { insideVenue, venueName, VAULT, WEST } from './west'
import * as T from 'three'
import { bossWave, isBoss, INFECTION, SHIFT_LENGTH } from './content'
import { Game, type GameEvent, head } from './game'
import { clamp, dist, TAU, type Vec } from './math'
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
      c.rotate(warn.angle + p.yaw)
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
    if (!g.reloadLeft && !(g.gun.id === 'needle' && p.aim > 0.82)) {
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI * 0.5)
        this.line(space - 1, 0, space + 8, 0, 'rgba(4,12,15,.75)', 3.66)
        this.line(space, 0, space + 7, 0, cream, 1.98)
      }
    }
    c.beginPath()
    c.arc(0, 0, 2.1, 0, TAU)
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
    } else if (!g.ammo.rounds && !g.ammo.stock)
      this.text('EMPTY   /   SWITCH WEAPON', 0, 45, 18, gold, 'center')
    else if (g.ammo.rounds <= g.gun.capacity * 0.2 && g.ammo.stock)
      this.text('LOW AMMO', 0, 45, 16, gold, 'center')
    if (this.note.life > 0) {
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
    c.fillStyle = cream
    c.beginPath()
    c.moveTo(0, -6)
    c.lineTo(-4, 5)
    c.lineTo(0, 3)
    c.lineTo(4, 5)
    c.fill()
    c.rotate(p.yaw)
    for (const box of g.caches) {
      if (box.openedAt !== undefined || Math.abs(box.y - p.y) > 1.5 || dist(box, p) > 19.5) continue
      c.save()
      c.translate((box.x - p.x) * 2.52, (box.z - p.z) * 2.52)
      c.rotate(-p.yaw)
      this.rect(-4, -3, 8, 6, '#0a253b')
      this.rect(-3, -2, 6, 4, '#84deff')
      c.restore()
    }
    if (g.vaultActive && !g.vaultTime) {
      const scale = Math.min(2.52, 48 / dist(VAULT, p))
      c.save()
      c.translate((VAULT.x - p.x) * scale, (VAULT.z - p.z) * scale)
      c.rotate(Math.PI / 4 - p.yaw)
      this.rect(-6, -6, 12, 12, '#09232c')
      this.rect(-5, -5, 10, 10, mint)
      this.rect(-2.5, -2.5, 5, 5, '#09232c')
      c.restore()
    }
    const dx = -p.x,
      dz = STORE.front + 1 - p.z
    if (!g.atShop) {
      const scale = Math.min(2.52, 48 / Math.hypot(dx, dz))
      c.save()
      c.translate(dx * scale, dz * scale)
      c.rotate(-p.yaw)
      this.rect(-6, -6, 12, 12, gold)
      this.text('$', 0, 0, 13, '#132028', 'center', 900)
      c.restore()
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
        c.rotate(-p.yaw)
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
    c.restore()
  }
  private bars(g: Game, wx: number, hy: number, touch: boolean) {
    const p = g.player,
      c = this.ctx
    const padX = wx < 720 ? 16 : 34,
      padY = hy < 570 ? 18 : 30
    c.save()
    c.translate(padX, padY)
    c.transform(1, 0, -0.21, 1, 0, 0)
    for (let j = 0; j < 3; j++) this.rect(8 + j * 9, 1, 6, 31, red)
    this.text('WAVE ' + pad(g.wave), 43, 15, 35, cream, 'left', 900)
    if (!g.endless) this.text('/ ' + pad(SHIFT_LENGTH), 165, 18, 22, grey, 'left', 700)
    c.restore()
    c.save()
    c.translate(padX, padY + 44)
    c.fillStyle = cream
    c.fill(skull, 'evenodd')
    this.text(g.left + ' LEFT', 29, 10, 18, cream, 'left', 800)
    c.restore()
    c.save()
    c.translate(wx - padX, padY)
    this.text(pad(g.score, 6), 0, 16, 39, cream, 'right', 900, true)
    this.text('S C O R E', 0, 53, 15, grey, 'right', 800)
    this.text(g.shop.credits + ' CR', 0, 82, 21, gold, 'right', 900)
    if (g.chain >= 2) {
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
    const dc = p.dashCD > 0 ? '#8da5ae' : teal
    c.fillStyle = dc
    c.fill(dash)
    if (wx >= 780) this.text(p.dashCD > 0 ? p.dashCD.toFixed(1) + 's' : 'DASH', 30, 10, 16, dc)
    this.rect(0, 25, (wx < 780 ? 27 : 71) * (1 - p.dashCD / g.dashTime), 2, teal)
    c.restore()
    c.restore()
    c.save()
    c.translate(wx - padX, bottom)
    if (touch) c.scale(0.78, 0.78)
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
  draw(
    g: Game,
    cam: T.PerspectiveCamera,
    events: GameEvent[],
    dt: number,
    touch: boolean,
    drag: boolean,
    controller = false,
  ) {
    const w = innerWidth,
      h = innerHeight,
      c = this.ctx,
      scale = this.scale
    const W = w / scale,
      H = h / scale
    for (const e of events) {
      if (e.type === 'hurt') this.warning.push({ life: 0.681, angle: e.dir })
      if (e.type === 'points')
        this.labels.push({ p: e.p, text: '+' + e.value, credits: e.credits, life: 0.83, crit: e.crit })
      if (e.type === 'notice') this.notice(e.message, e.color)
    }
    this.note.life -= dt
    c.clearRect(0, 0, w, h)
    c.save()
    this.overlay(g, w, h, dt)
    c.shadowColor = 'rgba(0,6,11,.89)'
    c.shadowBlur = 6
    c.shadowOffsetY = 1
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
      this.text('+' + label.credits + ' CR', x, y + 20 * scale, 16 * scale, gold, 'center')
      if (label.crit) this.text('HEADSHOT', x, y - 19 * scale, 14 * scale, gold, 'center')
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
    this.bars(g, W, H, touch)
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
    const meters = Math.ceil(Math.hypot(dx, dz, p.y))
    const bearing = p.yaw + Math.atan2(dz, dx)
    const at = g.atShop
    const caption = at
      ? controller
        ? 'D-PAD ↑   OPEN SHOP'
        : touch
          ? 'AMMO ICON   •   SHOP'
          : '[ E ]    OPEN SHOP'
      : 'SHOP   ' + meters + ' M'
    const narrow = W < 750
    const y = at ? H * 0.5 + Math.max(85, H * 0.11) : narrow ? H * 0.35 : H < 500 ? 107 : 55
    const badgeWidth = at ? 184 : 128
    if (at || g.onBreak || !g.enemies.some((z) => isBoss(z.kind) && z.hp > 0)) {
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
    const route = g.route
    if (g.nearbyCase) {
      const y = H * 0.5 + Math.max(82, H * 0.1),
        key = controller ? '[ A ]' : touch ? '»' : '[ E ]'
      this.rect(W / 2 - 103, y - 17, 206, 34, '#071a2aed')
      this.rect(W / 2 - 103, y - 17, 3, 34, '#8de4ff')
      this.text(key + '   SEARCH CASE', W / 2, y, 20, '#8de4ff', 'center', 800)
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
    if (!touch && !g.onBreak && this.intro && g.time < 10 && W > 870) {
      c.globalAlpha = clamp(10 - g.time, 0, 1) * 0.96
      const words = controller
        ? 'LT  AIM     •     RT  FIRE     •     A  DASH     •     D-PAD ↑  INVENTORY'
        : drag
          ? 'DRAG TO LOOK     •     CLICK TO FIRE     •     TAB  INVENTORY'
          : 'WASD  MOVE     •     SHIFT  SPRINT     •     SPACE  DASH     •     TAB  INVENTORY'
      this.text(words, W / 2, H - 36, 16, cream, 'center', 700)
    }
    c.restore()
  }
}
