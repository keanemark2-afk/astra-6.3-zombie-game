import { ARENAS } from './arena'
import './style.css'
import { CODES, DEFAULTS, GUNS, STARTER, DIFFICULTY, type Options } from './content'
import { Game } from './game'
import { Menu, find, formatPref, type Mode } from './interface'
import { Hud } from './hud'
import { Controls } from './input'
import { Controller } from './controller'
import { Sound } from './audio'
import { View } from './view'
import { clamp, mod } from './math'

declare const __TEST__: boolean
const key = 'deadShift.1'
const defaults = { ...DEFAULTS, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches }
const prefs: Options = { ...defaults }
let best = 0,
  record = false
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}')
  for (const k of Object.keys(prefs) as (keyof Options)[]) {
    const v = saved.options?.[k]
    if (typeof v === typeof prefs[k] && (typeof v === 'boolean' || Number.isFinite(v)))
      Object.assign(prefs, { [k]: v })
  }
  if (!ARENAS[prefs.location]) prefs.location = 0
  if (!DIFFICULTY[prefs.difficulty]) prefs.difficulty = 1
  if (![0, 1, 2].includes(prefs.quality)) prefs.quality = 1
  prefs.volume = clamp(prefs.volume, 0, 1)
  prefs.music = clamp(prefs.music, 0, 1)
  prefs.sensitivity = clamp(prefs.sensitivity, 0.15, 3)
  prefs.fov = clamp(prefs.fov, 55, 96)
  if (Number.isSafeInteger(saved.best)) best = Math.max(0, saved.best)
  // Retire the legacy permanent inventory without discarding preferences or the record.
  if ('shop' in saved) save()
} catch {
  /* Private browsing can disable local storage. */
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ best, options: prefs }))
  } catch {}
}

document.body.innerHTML =
  '<canvas id="world" aria-label="Dead Shift 3D game"></canvas><canvas id="hud"></canvas><div id="touch" hidden></div><div id="backdrop"></div><canvas id="sparks"></canvas><div id="screen"></div>'
const canvas = find<HTMLCanvasElement>('#world')
const menu = new Menu(),
  ready = find<HTMLButtonElement>('#touch .ready'),
  sound = new Sound(prefs),
  hud = new Hud(find('#hud'))
let game: Game | undefined,
  view: View | undefined,
  mode: Mode = 'home',
  previous: Mode = 'home'
let last = 0,
  accumulator = 0,
  shownIntro = false
const dt = 1 / 90
const controller = new Controller(prefs, act, () => {
  menu.pad.hidden = mode !== 'play' || !controls.touch || controller.active
  if (mode === 'help') show('help')
})
const controls = new Controls(canvas, prefs, () => (mode === 'play' ? game : undefined), act, controller)
function graphics() {
  try {
    if (!view) view = new View(canvas, prefs)
    return view
  } catch (error) {
    console.error(error)
    show('error')
  }
}
function trackScore() {
  if (game && game.score > best) {
    best = game.score
    record = true
    save()
  }
}
function show(next: Mode) {
  const before = mode
  if (next === 'arsenal' || next === 'settings' || next === 'help') {
    if (before !== next) previous = before
  }
  if (next !== 'play') controls.release()
  mode = next
  if (next === 'home') {
    game = undefined
    view?.reset()
  }
  if (next === 'won' || next === 'lost' || next === 'pause' || next === 'draft') trackScore()
  const active = game && (mode !== 'arsenal' || previous !== 'lost') ? game : undefined
  const icons = next === 'arsenal' ? graphics()?.arms.icons(view!.renderer) : undefined
  if (next === 'arsenal' && !icons) return
  menu.show(next, prefs, controls.touch && !controller.active, best, record, active, icons, controller.active)
  if (next === 'play') {
    controls.capture()
    last = performance.now()
    accumulator = 0
  }
}
function start() {
  if (!graphics()) return
  game = new Game(prefs.difficulty, STARTER, __TEST__ ? 312 : undefined, ARENAS[prefs.location])
  record = false
  view!.reset()
  view!.prepare()
  hud.reset(!shownIntro)
  shownIntro = true
  show('play')
}
function configure() {
  save()
  sound.settings()
  view?.resize()
}
function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {})
}
function act(action: string, n = 0) {
  sound.start()
  if (action === 'confirm' && mode === 'arsenal') action = game && previous !== 'lost' ? 'equip' : 'audition'
  if (action === 'audition') {
    if (mode === 'arsenal' && GUNS[menu.choice]) sound.fire(GUNS[menu.choice])
    return
  }
  if (!['back', 'next', 'previous', 'mute', 'screen', 'pause'].includes(action)) sound.play('select', 0.61)
  switch (action) {
    case 'start':
    case 'retry':
      start()
      break
    case 'home':
      show('home')
      break
    case 'map':
      prefs.location = mod(prefs.location + 1, ARENAS.length)
      save()
      menu.setArena(prefs)
      break
    case 'resume':
      if (game) show('play')
      break
    case 'arsenal':
    case 'help':
    case 'settings':
    case 'pause':
      show(action)
      break
    case 'gun':
      menu.select(n)
      break
    case 'break':
      if (mode === 'draft' && game) {
        game.returnToBreak()
        show('play')
      }
      break
    case 'ready':
      if (mode === 'play' && game?.onBreak) {
        game.finishBreak()
        show('draft')
      }
      break
    case 'sell':
    case 'equip': {
      if (mode !== 'arsenal' || !game || previous === 'lost') break
      const i = menu.choice
      const selling = action === 'sell'
      if (selling || !game.shop.owns(i)) {
        if (!(selling ? game.sell(i) : game.purchase(i))) {
          sound.play('empty')
          break
        }
        sound.play('pickup')
        if (!selling && i < GUNS.length) game.equip(i)
        const scroll = find('.gallery').scrollTop
        show('arsenal')
        find('.gallery').scrollTop = scroll
        menu.select(i)
        find<HTMLButtonElement>('.weapon[aria-pressed="true"]').focus({ preventScroll: true })
        break
      }
      game.equip(i)
      show(previous)
      break
    }
    case 'previous':
      if (game) game.equip(game.previous)
      break
    case 'back':
      if (mode !== 'play') {
        show(previous)
        break
      }
      if (game) game.cycle(-1)
      break
    case 'next':
      if (game) game.cycle(1)
      break
    case 'perk':
      if (game?.phase === 'draft' && game.choices[n]) {
        game.choose(n)
        show('play')
      }
      break
    case 'endless':
      if (game?.phase === 'won') {
        game.continueRun()
        show('draft')
      }
      break
    case 'mute':
      prefs.muted = !prefs.muted
      save()
      sound.settings()
      menu.tools(prefs)
      if (mode === 'play') hud.notice(prefs.muted ? 'Audio off' : 'Audio on')
      break
    case 'screen':
      fullscreen()
      break
    case 'defaults':
      Object.assign(prefs, defaults, {
        location: prefs.location,
        difficulty: game ? prefs.difficulty : defaults.difficulty,
      })
      configure()
      show('settings')
      break
    case 'refresh':
      location.reload()
      break
  }
}
menu.root.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')
  if (b) act(b.dataset.action!, Number(b.dataset.index ?? 0))
})
menu.root.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  const id = el.dataset.pref as keyof Options
  if (!id) return
  sound.start()
  const val = el.type === 'checkbox' ? el.checked : Number(el.value)
  Object.assign(prefs, { [id]: val })
  if (el.type === 'range') el.nextElementSibling!.textContent = formatPref(id, +val)
  if (id === 'volume') prefs.muted = false
  if (id === 'difficulty') find('#diffnote').textContent = DIFFICULTY[prefs.difficulty].note
  if (id === 'motion') menu.particles.hidden = !!game || !prefs.motion
  save()
  sound.settings()
  if (id === 'quality') view?.resize()
})
menu.root.addEventListener('change', (e) => {
  const id = (e.target as HTMLInputElement).dataset.pref
  if (id === 'volume' || id === 'music') sound.play('select')
})
document.addEventListener('fullscreenchange', () => menu.tools(prefs))
// Capture the current menu before gameplay key handlers can switch screens.
window.addEventListener(
  'keydown',
  (e) => {
    if (mode === 'play' || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    const tag = (e.target as HTMLElement)?.tagName
    const inField = tag === 'INPUT' || tag === 'SELECT'
    const slot = CODES.indexOf(e.code)
    const run = (action: string, i?: number) => {
      e.stopImmediatePropagation()
      e.preventDefault()
      act(action, i)
    }
    if (e.code === 'KeyM' && !inField) {
      run('mute')
      return
    }
    if (
      e.code === 'Escape' ||
      (mode === 'arsenal' &&
        (e.code === 'Tab' || e.code === 'KeyB' || e.code === 'KeyE') &&
        (previous === 'play' || previous === 'draft'))
    ) {
      if (mode === 'draft') run('break')
      else if (mode === 'pause') run('resume')
      else if (['help', 'settings', 'arsenal'].includes(mode)) run('back')
      else if (['won', 'lost'].includes(mode)) run('home')
      return
    }
    if (inField) return
    if (mode === 'arsenal' && slot >= 0) {
      const card = find<HTMLButtonElement>(`.weapon[data-index="${slot}"]`)
      if (card) {
        run('gun', slot)
        card.focus()
      }
      return
    }
    if (mode === 'arsenal' && e.code === 'KeyX' && find('[data-action=sell]')) run('sell')
    if (mode === 'draft' && (e.code === 'KeyB' || e.code === 'Tab')) run('arsenal')
    if (mode === 'draft' && slot >= 0 && slot < 3) run('perk', slot)
    if (mode === 'pause' && e.code === 'KeyP') run('resume')
    if (e.code === 'Enter') {
      if (mode === 'arsenal' && tag === 'BUTTON' && (e.target as HTMLElement).matches('.weapon')) {
        menu.select(Number((e.target as HTMLElement).dataset.index))
        run('confirm')
      } else if (mode === 'arsenal' && tag !== 'BUTTON') run('confirm')
      else if (tag !== 'BUTTON' && mode === 'home') run('start')
      else if (tag !== 'BUTTON' && mode === 'pause') run('resume')
      else if (tag !== 'BUTTON' && mode === 'lost') run('retry')
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && mode !== 'settings') {
      const buttons = Array.from(
        menu.root.querySelectorAll<HTMLButtonElement>('nav button,.weapon,.perks button'),
      )
      if (!buttons.length) return
      const i = buttons.findIndex((b) => b === document.activeElement)
      const delta =
        (e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1) *
        (mode === 'arsenal' && buttons.length > 3 && ['ArrowDown', 'ArrowUp'].includes(e.code) ? 3 : 1)
      e.preventDefault()
      const j =
        mode === 'arsenal' && i < 0
          ? mod(buttons.findIndex((b) => b.ariaPressed === 'true') + delta, buttons.length)
          : i < 0
            ? 0
            : mod(i + delta, buttons.length)
      buttons[j].focus()
      if (mode === 'arsenal') menu.select(Number(buttons[j].dataset.index))
    }
  },
  true,
)
function resize() {
  hud.resize()
  menu.resize()
  view?.resize()
  if (game && mode !== 'play' && view?.env) view.draw(game, 0, [])
}
window.addEventListener('resize', resize)
window.addEventListener('pagehide', trackScore)
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (mode === 'play') show('pause')
})
// Let Three restore the render targets and state before repainting a paused scene.
canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(resize))
function render(elapsed: number) {
  if (!game || !view) return
  const g = game
  // Cap combat catch-up without making a slow GPU stretch a break.
  if (elapsed > 0.124 && g.onBreak) g.countDown(elapsed - 0.124)
  accumulator += Math.min(0.124, elapsed)
  while (accumulator >= dt) {
    g.tick(dt, controls.poll(g, dt))
    accumulator -= dt
  }
  ready.hidden = !g.onBreak
  if (g.onBreak) ready.textContent = 'Perk · ' + Math.ceil(g.breakLeft) + 's'
  const events = g.events.splice(0)
  for (const e of events) sound.event(e, g)
  view.draw(g, Math.min(elapsed, 0.13), events)
  hud.draw(
    g,
    view.cam,
    events,
    Math.min(elapsed, 0.13),
    controls.touch && !controller.active,
    controls.drag,
    controller.active,
  )
  if (g.phase === 'lost' || g.phase === 'won' || g.phase === 'draft') show(g.phase)
}
document.addEventListener('visibilitychange', () => {
  last = performance.now()
})
let lastMenu = 0
function loop(now: number) {
  controller.update(now, mode)
  const delta = Math.max(0, (now - last) * 0.001)
  last = now
  // The countdown continues through perk selection and trading. Pause and
  // hidden tabs freeze the clock. No other part of combat runs behind a menu.
  if (mode === 'play') render(delta)
  else if (
    game?.breakLeft &&
    (mode === 'draft' || (mode === 'arsenal' && (previous === 'play' || previous === 'draft')))
  ) {
    if (!document.hidden && game.countDown(delta)) show('play')
    else {
      const clock = menu.root.querySelector('.wave-clock')
      if (clock) clock.textContent = 'Next wave · ' + Math.ceil(game.breakLeft) + 's'
    }
  } else if (!game && prefs.motion && now - lastMenu > 32) {
    menu.animate(now * 0.001)
    lastMenu = now
  }
  sound.score(mode === 'play' ? game?.wave : 0)
  requestAnimationFrame(loop)
}
show('home')
requestAnimationFrame(loop)
void Promise.all([
  document.fonts.load('900 120px "Barlow Condensed"'),
  document.fonts.load('800 120px "Barlow Condensed"'),
  document.fonts.load('500 12px "IBM Plex Mono"'),
]).then(() => {
  if ('requestIdleCallback' in window)
    requestIdleCallback(
      () => {
        if (!view && mode === 'home') graphics()?.prepare()
      },
      { timeout: 1400 },
    )
})
if (__TEST__)
  Object.assign(window, {
    inspectGame: () => ({ game, mode, prefs, best, view, controls, hud, sound }),
    frame: render,
  })
