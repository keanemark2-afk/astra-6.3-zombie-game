import { rng, TAU } from './math'

const letters: Record<string, [number, string]> = {
  D: [106, 'M0 0H72L106 26V125L76 152H0V0Z M42 28V123H56L64 115V37L55 28Z'],
  E: [89, 'M0 0H89V31H42V58H80V89H42V121H89V152H0Z'],
  A: [113, 'M0 152L21 0H94L114 152H70L68 123H44L42 152Z M46 94H66L57 28H54Z'],
  S: [
    96,
    'M0 19L21 0H76L96 18V49H56V30L51 26H44L40 30V49L96 85V132L75 152H20L0 134V102H40V123L45 127H52L56 123V101L0 66Z',
  ],
  H: [98, 'M0 0H40V58H57V0H98V152H57V89H40V152H0Z'],
  I: [43, 'M0 0H43V152H0Z'],
  F: [84, 'M0 0H84V31H41V62H79V93H41V152H0Z'],
  T: [91, 'M0 0H91V31H66V152H25V31H0Z'],
}
function speckle(c: CanvasRenderingContext2D, r: () => number, w: number, h: number, count: number) {
  c.save()
  c.globalCompositeOperation = 'destination-out'
  for (let j = 0; j < count; j++) {
    const x = r() * w,
      y = r() * h
    const k = r() ** 7
    c.globalAlpha = 0.16 + r() * 0.837
    c.fillRect(x, y, 0.12 + r() * 1.4 + k * 1.34, 0.16 + r() * 0.55 + k * 0.81)
    if (r() > 0.958) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + r() ** 4 * 36, y - r() * 1.4)
      c.lineTo(x + 1, y + 0.4 + r() * 0.6)
      c.fill()
    }
  }
  c.restore()
}
export function titleArt() {
  const canvas = document.createElement('canvas')
  canvas.width = 1650
  canvas.height = 1275
  const c = canvas.getContext('2d')!,
    r = rng(951)
  c.scale(3, 3)
  c.translate(71, 51)
  c.rotate(-0.068)
  c.transform(1, 0, -0.172, 1, 0, 0)
  function line(word: string, x: number, y: number, w: number, color: string) {
    c.save()
    c.translate(x, y)
    const span = Array.from(word).reduce((sum, k) => sum + letters[k][0] + 6, -6)
    c.scale(w / span, 1)
    const path = new Path2D()
    let at = 0
    for (const key of word) {
      const [width, d] = letters[key]
      path.addPath(new Path2D(d), new DOMMatrix().translate(at, 0))
      at += width + 6
    }
    c.fillStyle = '#06141a'
    c.lineWidth = 4
    c.strokeStyle = '#051319'
    c.save()
    c.translate(-1.5, 4)
    c.fill(path, 'evenodd')
    c.stroke(path)
    c.restore()
    c.fillStyle = color
    for (let i = 0; i < 430; i++) {
      const x = r() * (span + 48) - 24,
        y = r() * 186 - 18
      if ((x < 0 || x > span || y < 0 || y > 152) && r() > 0.36) continue
      c.beginPath()
      c.arc(x, y, r() ** 4 * 2.47 + 0.17, 0, TAU)
      c.fill()
      c.fillRect(x + r() * 4, y + r() * 6, 0.67, r() * 2.1)
    }
    c.fill(path, 'evenodd')
    c.save()
    c.clip(path, 'evenodd')
    for (let j = 0; j < 550; j++) {
      const a = r() * span,
        b = r() * 152
      c.fillStyle = r() > 0.5 ? '#ffffdc29' : '#07151c24'
      c.fillRect(a, b, r() * 13, r() * 0.81)
    }
    c.restore()
    c.save()
    c.globalCompositeOperation = 'destination-out'
    for (let j = 0; j < 12; j++) {
      const a = r() * span,
        b = r() * 152
      for (let i = 0; i < 16; i++) {
        c.beginPath()
        c.arc(a + r() * 18, b + r() * 17, r() ** 3 * 1.93 + 0.15, 0, TAU)
        c.fill()
      }
    }
    for (let j = 0; j < 70; j++) {
      const a = r() * span,
        b = r() > 0.5 ? 152 : 0
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(a + r() * 4, b === 0 ? r() * 7 : 152 - r() * 5)
      c.lineTo(a + r() * 6, b)
      c.fill()
    }
    c.restore()
    speckle(c, r, span, 152, 2600)
    c.restore()
  }
  line('DEAD', 0, 0, 448, '#fff1d2')
  line('SHIFT', -3, 158, 453, '#ff4221')
  c.fillStyle = '#ff4221'
  for (let i = 0; i < 56; i++) {
    const y = 320 + r() * 12
    c.beginPath()
    c.moveTo(-15 + r() * 50, y)
    c.lineTo(457 + r() * 32, 311 + r() * 5)
    c.lineTo(42 + r() * 86, y + r() * 5)
    c.fill()
  }
  return canvas.toDataURL()
}
export function swipe() {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 180
  const c = canvas.getContext('2d')!,
    r = rng(442)
  c.scale(2, 2)
  c.fillStyle = '#fff'
  c.beginPath()
  c.moveTo(17, 4)
  c.lineTo(489, 1)
  c.lineTo(473, 85)
  c.lineTo(3, 88)
  c.fill()
  for (let j = 0; j < 232; j++) {
    const x = r() * 43,
      y = r() * 84 + 3
    c.fillRect(x * 0.58 + 14 - y * 0.16, y, 430 + r() * 50 - x * 0.5, 1.5)
  }
  speckle(c, r, 500, 90, 659)
  return canvas.toDataURL()
}
export function icon(name: string) {
  const shapes: Record<string, string> = {
    car: '<path d="M3 11L5 5Q6 4 7 4H17Q18 4 19 5L21 11M3 11H21V18H3ZM5 18V20M19 18V20M6 14H8M16 14H18M2 9H4M20 9H22"/>',
    axe: '<path d="M3 20L16 3L19 5L6 22ZM13 8Q17 13 17 16Q21 13 22 9L17 5Z"/>',
    location:
      '<path d="M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10Z"/><circle cx="12" cy="10" r="2.5"/>',
    zoom: '<circle cx="10" cy="10" r="7"/><path d="M15 15L22 22M6 10H14M10 6V14"/>',
    play: '<path fill="currentColor" stroke="none" d="M4 2L22 12 4 22Z"/>',
    cross: '<path d="M5 5L19 19M19 5L5 19"/>',
    aim: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/><circle cx="12" cy="12" r="1"/>',
    arsenal:
      '<path d="M3 16V7L5 3L7 7V16ZM10 16V7L12 3L14 7V16ZM17 16V7L19 3L21 7V16ZM3 20H7M10 20H14M17 20H21"/>',
    keyboard:
      '<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.1M9.5 9h.1M14 9h.1M18.5 9h.1M5 12h.1M9.5 12h.1M14 12h.1M18.5 12h.1M8 15.5h8"/>',
    guide:
      '<path d="M7 5C4 5 3 8 2 13L1.5 17Q1 22 5 20L9 16H15L19 20Q23 22 22.5 17L22 13C21 8 20 5 17 5Z M7.5 8V13M5 10.5H10M17 9H17.1M19 12H19.1"/>',
    settings:
      '<path d="M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5Z"/><circle cx="12" cy="12" r="3.1"/>',
    trophy:
      '<path d="M6 3H18V10Q17.8 15 12 16Q6.2 15 6 10V3ZM12 16V21M7 21H17M6 5H2Q2 12 7 12M18 5H22Q22 12 17 12"/>',
    sound: '<path d="M2 9H6L12 4V20L6 15H2ZM16 8Q19 12 16 16M19 5Q25 12 19 19"/>',
    muted: '<path d="M2 9H6L12 4V20L6 15H2ZM16 9L22 15M22 9L16 15"/>',
    fullscreen: '<path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>',
    shrink: '<path d="M9 3V9H3M21 9H15V3M15 21V15H21M3 15H9V21"/>',
    back: '<path d="M10 4L2 12L10 20M3 12H22"/>',
    bolt: '<path d="M14 1L3 14H11L10 23L21 10H13Z" fill="currentColor"/>',
    fast: '<path d="M9 6H3M9 18H2M6 12H1M9 12L13 8V4L22 12L13 20V16Z"/>',
    plus: '<path d="M9 2H15V9H22V15H15V22H9V15H2V9H9Z" fill="currentColor"/>',
    reload: '<path d="M4 7A9 9 0 1 1 3 15M3 2V8H9"/>',
    heart: '<path d="M12 21L3 12C-3 4 7 0 12 6C17 0 27 4 21 12Z" fill="currentColor"/>',
    burst: '<path d="M4 21L13 3M10 21L19 3M16 21L23 7"/>',
    dash: '<path d="M2 4L10 12L2 20M12 4L20 12L12 20"/>',
    pulse: '<path d="M1 12H7L10 3L14 21L17 12H23"/>',
    home: '<path d="M2 11L12 2L22 11M5 10V21H19V10"/>',
    pause: '<path d="M8 4V20M16 4V20" stroke-width="5"/>',
    swap: '<path d="M3 7H21L16 2M21 17H3L8 22"/>',
    check: '<path d="M3 13L9 19L21 5"/>',
    left: '<path d="M16 4L8 12L16 20"/>',
    right: '<path d="M8 4L16 12L8 20"/>',
  }
  return (
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">' +
    (shapes[name] ?? shapes.aim) +
    '</svg>'
  )
}
