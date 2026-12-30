import { regions } from './routes'
import type { Strip } from './strip'
const mint = '#73ffe0',
  amber = '#ffc679',
  cream = '#fff2db'
export const seconds = (s: number) => (s ? s.toFixed(3) + ' s' : '—')
export function stripHud(
  c: CanvasRenderingContext2D,
  run: Strip,
  W: number,
  H: number,
  touch: boolean,
  pad: boolean,
  cockpit: boolean,
) {
  const drag = !!run.rival,
    v = run.car,
    compact = H < 570
  const size = Math.min(1.35, W / (touch ? 645 : 600), H / 525)
  c.translate(W / 2, 0)
  c.scale(size, size)
  const bottom = H / size,
    edge = W / (2 * size) - 24
  const text = (
    s: string,
    x: number,
    y: number,
    n = 20,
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
  const box = (x: number, y: number, w: number, h: number, a = '#061525e8') => {
    c.fillStyle = a
    c.fillRect(x, y, w, h)
  }
  const time = run.elapsed,
    peak = run.peak
  const action = touch ? 'STICK ↑' : pad ? 'RT' : 'W'
  const back = touch ? 'CAR  /  GARAGE' : pad ? 'R3  /  GARAGE' : 'G  /  GARAGE'
  const retry = touch ? 'RESET' : pad ? 'D-PAD LEFT' : 'R  /  RETRY'
  const hint = touch ? 'BOOST' : pad ? 'A  /  BOOST' : 'SHIFT  /  BOOST'
  const splits = [
    ['0–100', seconds(run.hundred)],
    ['0–200', seconds(run.twoHundred)],
    ['402 M', seconds(run.quarter)],
    ['PEAK', Math.round(peak) + ' KM/H'],
  ]
  const width = Math.min(535, edge * 1.53)
  c.save()
  if (cockpit && W / H >= 1.49 && W >= 900) {
    const fit = Math.min(1, (edge * 0.97) / width)
    c.translate(-edge + (width * fit) / 2 + (touch ? 96 : 0), 0)
    c.scale(fit, fit)
  }
  box(-width / 2, 15, width, 80)
  box(-width / 2, 15, width, 3, mint)
  const district = regions[run.route.at(Math.floor(run.distance / 100)).zone]
  const title = drag ? 'DRAG   /   ' + run.course.name : run.distance > 12 ? district.name : run.course.name
  text(title.toUpperCase(), -width / 2 + 13, 37, 21, mint, 'left')
  text(
    (run.distance / 1000).toFixed(3) + ' KM    ' + time.toFixed(3) + ' S',
    width / 2 - 13,
    37,
    14,
    cream,
    'right',
    true,
  )
  splits.forEach(([s, val], i) => {
    const x = width * ((i + 0.5) / 4 - 0.5)
    text(s, x, 60, 11, '#a2bacd', 'center', true)
    text(val, x, 79, 21, i === 3 ? amber : cream)
  })
  if (drag) {
    box(-width / 2, 95, width, 7, '#122438')
    box(-width / 2, 95, (width * run.distance) / run.course.distance, 4, mint)
    box(-width / 2, 99, width * Math.min(1, -run.rival!.z / run.course.distance), 3, '#ff623d')
  }
  c.restore()
  if (run.finish) {
    const y = bottom * 0.42
    box(-210, y - 80, 420, 178)
    box(-210, y - 80, 420, 4, run.won ? mint : amber)
    text(
      run.won ? 'FIRST PLACE    +' + run.reward + ' CR' : 'SECOND PLACE',
      0,
      y - 46,
      35,
      run.won ? mint : amber,
    )
    text(seconds(run.finish) + '    /    ' + Math.round(run.trap) + ' KM/H', 0, y - 8, 31)
    text(
      run.won
        ? 'LEAD   ' + Math.max(0, run.rival!.z + run.distance).toFixed(2) + ' m'
        : 'RIVAL   ' + seconds(run.rivalTime),
      0,
      y + 24,
      16,
      cream,
      'center',
      true,
    )
    text(
      (run.record ? 'NEW BEST' : 'BEST') + '   ' + seconds(run.career.personalBest(run.id, run.index)),
      0,
      y + 59,
      20,
      mint,
    )
  } else if (!run.armed || run.countdown || (drag && time < 0.69)) {
    const y = bottom * 0.28
    box(-166, y - 26, 332, 52)
    text(
      !run.armed
        ? 'HOLD ' + action + '  /  ' + (drag ? 'STAGE' : 'LAUNCH')
        : run.countdown
          ? 'HOLD   ' + Math.ceil(run.countdown)
          : 'GO!',
      0,
      y,
      31,
      run.countdown ? amber : mint,
    )
  } else if (drag) {
    const gap = run.distance + run.rival!.z
    text(
      (gap >= 0 ? 'LEAD  ' : 'BEHIND  ') + Math.abs(gap).toFixed(1) + ' M',
      0,
      125,
      19,
      gap >= 0 ? mint : amber,
    )
  }
  const y = bottom - 57
  c.save()
  if (cockpit && !touch && edge > 402) c.translate(edge - 131, -51)
  box(-129, y - 50, 258, 91)
  text('D' + v.gear, -102, y - 16, 23, mint)
  text(Math.round(run.finish ? run.trap : v.speed * 3.6).toString(), 4, y - 20, 50)
  text('KM/H', 98, y - 14, 15, cream)
  box(-116, y + 8, 232, 5, '#374452')
  box(-116, y + 8, 232 * v.boost, 5, mint)
  text(run.finish ? retry : hint, 0, y + 26, 14, cream, 'center', true)
  c.restore()
  if (!touch) {
    text(back, -edge, bottom - 35, 17, cream, 'left')
    text(run.finish ? hint : retry, edge, bottom - 35, 17, cream, 'right')
    if (!compact) text(pad ? 'Y  /  VIEW' : 'V  /  VIEW', -edge, bottom - 63, 16, mint, 'left')
  }
}
