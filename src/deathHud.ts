import * as T from 'three'
import { hasMount, mounts } from './collection'
import type { Strip } from './strip'
const projection = new T.Vector3()
const amber = '#ffbf58',
  red = '#ff5842',
  mint = '#60f6db',
  cream = '#fff2de',
  panel = '#071624ec'
const short = ['', 'ROCKET', 'FLAME', 'SHOTGUN']
export function deathHud(
  c: CanvasRenderingContext2D,
  run: Strip,
  cam: T.Camera,
  W: number,
  H: number,
  touch: boolean,
  pad: boolean,
  cabin: boolean,
) {
  const race = run.death!,
    v = run.car,
    me = race.player
  const scale = Math.min(1.35, W / 600, H / 515),
    half = W / scale / 2,
    h = H / scale
  c.translate(W / 2, 0)
  c.scale(scale, scale)
  const label = (
    s: string,
    x: number,
    y: number,
    n = 17,
    color = cream,
    align: CanvasTextAlign = 'center',
    mono = false,
  ) => {
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.font = mono
      ? 'bold ' + n + 'px "IBM Plex Mono",monospace'
      : 'italic 900 ' + n + 'px "Barlow Condensed",sans-serif'
    c.fillText(s, x, y)
  }
  const rect = (x: number, y: number, w: number, height: number, color = panel) => {
    c.fillStyle = color
    c.fillRect(x, y, w, height)
  }
  const bar = (x: number, y: number, w: number, f: number, color: string) => {
    rect(x, y, w, 6, '#263746')
    rect(x, y, w * f, 6, color)
  }
  const danger = me.impact > 0
  if (danger) {
    c.strokeStyle = 'rgba(255,49,24,' + me.impact * 2.8 + ')'
    c.lineWidth = 29
    c.strokeRect(-half, 0, 2 * half, h)
  }
  const go = touch ? 'STICK ↑' : pad ? 'RT' : 'W',
    shoot = touch ? 'FIRE' : pad ? 'RB' : 'F',
    cycle = touch ? 'SWAP' : pad ? 'LB' : 'Q'
  const retry = touch ? 'RESET' : pad ? 'D-PAD LEFT' : 'R',
    back = touch ? 'CAR ICON' : pad ? 'R3' : 'G'
  const multi = !!(v.tune.fitted & (v.tune.fitted - 1))
  const fireHint = touch ? 'HOLD FIRE' : shoot + '  FIRE'
  const swapHint = !multi ? '' : touch ? 'TAP SWAP' : cycle + '  SWAP'
  const foes = race.rivals.filter((r) => r.hp)
  const warning = race.flights.some((f) => f.target === me && f.weapon === 1 && !f.resolved)
  if (run.armed && !run.countdown && !run.finish) {
    const labels: { x: number; y: number }[] = []
    for (const r of foes) {
      const p = r.pos
      projection.set(p.x, p.y + 0.79, p.z).project(cam)
      if (projection.z >= 1 || projection.z < 0 || Math.abs(projection.x) > 0.94) continue
      const x = Math.max(-half + 49, Math.min(half - 49, half * projection.x))
      let y = (1 - projection.y) * h * 0.5 - 13
      while (labels.some((l) => Math.abs(l.x - x) < 97 && Math.abs(l.y - y) < 32)) y -= 33
      if (y < 108 || y > h * 0.8) continue
      labels.push({ x, y })
      const active = race.target === r
      const color = active ? amber : red
      rect(x - 47, y - 13, 94, 28)
      label((active ? '▸ ' : '') + r.name + '   ' + Math.ceil((r.hp / r.max) * 100) + '%', x, y - 2, 16, color)
      bar(x - 45, y + 9, 90, r.hp / r.max, color)
      if (active) {
        c.beginPath()
        c.moveTo(x - 6, y + 18)
        c.lineTo(x + 6, y + 18)
        c.lineTo(x, y + 26)
        c.fill()
      }
    }
  }
  // Pilots can read the race panel and rear-view mirror simultaneously.
  c.save()
  if (cabin && W / H > 1.49 && W >= 900) c.translate(-half * 0.36, 0)
  const width = touch && h < 700 ? 400 : 476
  rect(-width / 2, 16, width, 74)
  rect(-width / 2, 16, width, 4, red)
  label('DEATH RACE', -width / 2 + 14, 41, 26, cream, 'left')
  label('P' + race.rank + ' / ' + (1 + foes.length), -width / 2 + 152, 41, 21, amber, 'left')
  label(Math.min(3000, Math.floor(run.distance)) + ' / 3000 M', width / 2 - 14, 41, 15, cream, 'right', true)
  bar(-width / 2 + 14, 58, width - 28, Math.min(1, run.distance / 3000), red)
  label('KOs  ' + race.kills, -width / 2 + 14, 77, 14, amber, 'left', true)
  label(run.elapsed.toFixed(2) + ' S', 0, 77, 14, cream, 'center', true)
  label(
    race.repairs === 2 ? 'FINISH' : 'PIT  ' + (race.repairs + 1) + ' KM',
    width / 2 - 14,
    77,
    14,
    mint,
    'right',
    true,
  )
  c.restore()
  const note = warning
    ? 'MISSILE   /   CHANGE LANE'
    : race.messageUntil > race.time
      ? race.message
      : me.burn > 0
        ? 'ON FIRE'
        : ''
  if (!run.finish && note) {
    rect(-154, 97, 308, 29, warning ? '#bf2717' : panel)
    label(note, 0, 111, 18, warning ? cream : amber)
  }
  const y = h * 0.33
  if (!run.armed || run.countdown) {
    rect(-195, y - 44, 390, 91)
    label(
      !run.armed
        ? 'HOLD ' + go + ' TO START'
        : run.countdown > 0.65
          ? 'GET READY   ' + Math.ceil(run.countdown)
          : 'GO ON GREEN',
      0,
      y - 21,
      28,
      amber,
    )
    label('FINISH FIRST   /   ' + fireHint + (multi ? '   ·   ' + swapHint : ''), 0, y + 6, 16, cream)
    label(
      race.loan
        ? 'LOAN WEAPONS   /   3 FITTED'
        : 'YOUR CAR   /   ' + mounts[v.tune.mount - 1].name.toUpperCase(),
      0,
      y + 29,
      14,
      mint,
    )
  } else if (run.finish) {
    const center = h * 0.435
    rect(-207, center - 91, 414, 180)
    rect(-207, center - 91, 414, 5, run.won ? mint : red)
    label(
      run.won
        ? 'FIRST PLACE   +' + run.reward + ' CR'
        : race.result === 'wrecked'
          ? 'CAR DESTROYED'
          : 'RIVAL FINISHED FIRST',
      0,
      center - 49,
      34,
      run.won ? mint : red,
    )
    label(
      run.elapsed.toFixed(2) + ' S    /    ' + race.kills + ' KOs',
      0,
      center - 6,
      21,
      cream,
      'center',
      true,
    )
    label(
      run.record
        ? 'NEW PERSONAL BEST'
        : run.won
          ? 'FINISH SECURED'
          : multi
            ? 'SWAP WEAPONS WHILE THEY COOL'
            : 'CHANGE LANES TO DODGE ROCKETS',
      0,
      center + 27,
      17,
      amber,
    )
    label(retry + '   RETRY      ' + back + '   GARAGE', 0, center + 61, 17, mint)
  }
  const compact = touch || half < 395
  const left = compact ? (touch ? -132 : -147) : -half + 25,
    bottom = h - (touch ? 9 : 20)
  c.save()
  c.translate(left, bottom)
  if (touch) c.scale(0.9, 0.9)
  rect(0, -104, 294, 104)
  const health = me.hp / me.max
  const color = health > 0.55 ? mint : health > 0.25 ? amber : red
  label('HULL ' + Math.ceil(100 * health) + '%', 11, -84, 18, color, 'left')
  bar(94, -87, 187, health, color)
  for (let i = 1; i <= 3; i++) {
    const x = 10 + (i - 1) * 93,
      t = v.barrels[i],
      active = v.tune.mount === i
    if (!hasMount(v.tune, i)) {
      label('—', x + 42, -49, 17, '#617c90')
      continue
    }
    rect(x, -68, 87, 29, active ? amber : '#233448')
    label(i + '  ' + short[i], x + 43, -52, 16, active ? panel : cream)
    bar(x, -38, 87, 1 - t.heat, t.hot ? red : mint)
  }
  label(v.turret.hot ? 'COOLING' : fireHint, 11, -15, 15, v.turret.hot ? red : cream, 'left')
  label(swapHint, 280, -15, 15, cream, 'right')
  const target = race.target
  label(
    target ? (target.car.z > v.z ? 'REAR  ' : 'LOCK  ') + target.name : 'SEEKING',
    146,
    -15,
    15,
    target ? amber : mint,
  )
  c.restore()
  const bx = compact ? 0 : half - 135,
    by = compact ? bottom - (touch ? 123 : 138) : bottom - 43
  rect(bx - 100, by - 27, 200, 54)
  label(Math.round(v.speed * 3.6) + ' KM/H', bx, by - 6, 23)
  bar(bx - 87, by + 12, 174, v.boost, mint)
  if (!compact) label(retry + '  RETRY      ' + back + '  GARAGE', 0, h - 28, 15)
}
