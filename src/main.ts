import { courses } from './strip'
import { deathCourse } from './deathRace'
import { helicopter, missions, trialCar, type MissionId } from './challenges'
import { challengeMenu } from './challengeMenu'
import { makes, setups, newTune } from './collection'
import { Career } from './career'
import { GarageMenu } from './garage'
import { meleeWeapons } from './melee'
import { ARENAS } from './arena'
import './style.css'
import { lightModes, CODES, DEFAULTS, GUNS, STARTER, DIFFICULTY, type Options } from './content'
import { neonScore } from './overdrive'
import { Game, head, idle } from './game'
import { lane, slope } from './highway'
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
let raceBest = 0,
  best = 0,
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
  if (!lightModes[prefs.lights]) prefs.lights = 0
  prefs.volume = clamp(prefs.volume, 0, 1)
  prefs.music = clamp(prefs.music, 0, 1)
  prefs.footsteps = clamp(prefs.footsteps, 0, 1)
  prefs.sensitivity = clamp(prefs.sensitivity, 0.15, 3)
  prefs.fov = clamp(prefs.fov, 55, 96)
  if (Number.isSafeInteger(saved.best)) best = Math.max(0, saved.best)
  if (Number.isSafeInteger(saved.raceBest)) raceBest = Math.max(0, saved.raceBest)
  // Retire the legacy permanent inventory without discarding preferences or the record.
  if ('shop' in saved) save()
} catch {
  /* Private browsing can disable local storage. */
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ best, raceBest, options: prefs }))
  } catch {}
}

document.body.innerHTML =
  '<canvas id="world" aria-label="Dead Shift 3D game"></canvas><canvas id="hud"></canvas><div id="touch" hidden></div><div id="backdrop"></div><canvas id="sparks"></canvas><div id="screen"></div>'
let canvas = find<HTMLCanvasElement>('#world')
const graphicsNotice = document.createElement('div')
graphicsNotice.id = 'graphics-notice'
graphicsNotice.setAttribute('role', 'status')
document.body.append(graphicsNotice)
let restoring = false,
  noticeTimer = 0,
  leaving = false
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
const career = Career.load(),
  club = new GarageMenu(menu.root, career)
let parked: Game | undefined
let clubReturn: Mode = 'home'
let ride = trialCar()
const controller = new Controller(prefs, act, () => {
  menu.pad.hidden = mode !== 'play' || !controls.touch || controller.active
  if (mode === 'help') show('help')
})
const controls = new Controls(
  () => canvas,
  prefs,
  () => (mode === 'play' ? game : undefined),
  act,
  controller,
)
function graphics() {
  try {
    if (restoring) {
      replaceGraphics()
      if (restoring) return
    }
    if (!view) view = new View(canvas, prefs)
    else view.resize()
    return view
  } catch (error) {
    console.error(error)
    show('error')
  }
}
function trackScore() {
  if (game?.strip) {
    game.strip.save()
    return
  }
  if (game?.challenge) {
    if (game.phase === 'won' && career.finishRun(game.challenge, game.score)) {
      record = true
      career.save()
    }
    return
  }
  if (game?.world) {
    career.save()
    return
  }
  if (game?.race) {
    if (game.phase === 'won' && game.score > raceBest) {
      raceBest = game.score
      record = true
      save()
    }
    return
  }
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
  if (next === 'home' || next === 'challenges') {
    game?.strip?.save()
    parked = undefined
    game = undefined
    view?.leave()
  }
  if (next === 'won' || next === 'lost' || next === 'pause' || next === 'draft') trackScore()
  const active = game && (mode !== 'arsenal' || previous !== 'lost') ? game : undefined
  menu.show(next, prefs, controls.touch && !controller.active, best, record, active, controller.active)
  if (next === 'challenges') menu.root.innerHTML = challengeMenu(career, prefs.location, ride)
  if (next === 'home') {
    const cash = menu.root.querySelector('.cash')
    if (cash) cash.textContent = 'Open world   ' + career.credits.toLocaleString('en-US') + ' CR'
  }
  if (next === 'play') {
    controls.capture()
    last = performance.now()
    accumulator = 0
  }
}
function start(race = false, world = false, mission?: MissionId) {
  if (!graphics()) return
  game = new Game(prefs.difficulty, STARTER, __TEST__ ? 312 : undefined, ARENAS[prefs.location])
  if (mission) {
    const installed = career.tune(ride.make)
    if (mission === 'rally' && installed) {
      const { paint, setup } = ride.tune
      ride.tune = { ...installed, paint, setup }
    }
    game.startChallenge(mission, ride)
    game.challenge!.best = career.bestRun(game.challenge!.key)
  }
  if (world) game.startWorld(career)
  if (race) game.startOverdrive(raceBest)
  if (raceBest >= neonScore) for (const car of game.cars) car.neonKit = true
  record = false
  view!.reset()
  view!.prepare(game.layout, game.world)
  hud.reset(!mission && !shownIntro)
  if (!race && !mission) shownIntro = true
  show('play')
  return game
}
function configure() {
  save()
  sound.settings()
  if (game && !restoring) view?.resize()
}
function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {})
}
function act(action: string, n = 0) {
  // The title, options and challenge lists work without a graphics device.
  // Hold gameplay input until the interrupted scene is ready to resume.
  if (
    restoring &&
    (game || mode === 'garage') &&
    !['mute', 'home', 'settings', 'defaults', 'help', 'screen', 'back', 'club-return'].includes(action)
  )
    return
  sound.start()
  if (game?.strip) {
    if (['club-open', 'jobs', 'ready', 'arsenal'].includes(action)) {
      game.strip.save()
      game = parked
      parked = undefined
      if (game) view?.prepare(game.layout, game.world)
      view?.reset()
      show('garage')
      club.render()
      return
    }
    if (action === 'melee' || action === 'retry') {
      game.strip.save()
      game.startStrip(career, game.strip.id, game.strip.index, game.strip.route)
      if (mode !== 'play') show('play')
      return
    }
  }
  if ((action === 'track' || action === 'death') && !game && mode === 'home' && graphics()) {
    clubReturn = 'home'
    show('garage')
    club.open('garage')
    club.change('club-track', 0)
    if (action === 'death') club.change('club-course', deathCourse)
    return
  }
  if (action === 'ride-shop' && (mode === 'lost' || mode === 'won')) show('challenges')
  if (
    action === 'dealer' ||
    action === 'ride-shop' ||
    action === 'jobs' ||
    action === 'club-open' ||
    (action === 'ready' && game?.world)
  ) {
    if ((game && !game.world) || !['play', 'home', 'pause', 'challenges'].includes(mode) || !graphics()) return
    clubReturn = mode
    show('garage')
    if (action === 'ride-shop') club.open('dealer', undefined, ride)
    else club.open(action === 'dealer' ? 'dealer' : action === 'jobs' ? 'jobs' : 'garage', game)
    career.save()
    return
  }
  if (mode === 'garage' && action.startsWith('club-')) {
    const leave = () => {
      career.save()
      show(clubReturn)
      if (game && clubReturn === 'pause') view?.draw(game, 0, [])
    }
    switch (action) {
      case 'club-run':
        if (club.workshop?.tab !== 3 || !career.owns(club.id) || n !== club.workshop.course || !graphics())
          return
        parked = game
        game = new Game(prefs.difficulty, STARTER, __TEST__ ? 312 : undefined, ARENAS[prefs.location])
        game.startStrip(career, club.id, n, club.workshop.route)
        view!.reset()
        hud.reset(false)
        show('play')
        return
      case 'club-choose':
        if (!game && clubReturn === 'challenges') {
          ride = { make: club.id, tune: { ...club.tune } }
          leave()
        }
        return
      case 'club-trial':
        if (!game) {
          ride = { make: club.id, tune: { ...club.tune } }
          start(false, false, 'rally')
        }
        return
      case 'club-return':
        if (club.workshop) {
          club.change(club.workshop.choosing ? 'club-scenery' : 'club-workshop', 0)
          return
        }
        leave()
        return
      case 'club-drive':
        if (!game) {
          career.select(club.id)
          career.save()
          start(false, true)?.tick(dt, { ...idle(), interact: true })
          return
        }
        if (game.driveFromGarage(club.id, raceBest >= neonScore)) {
          career.save()
          show('play')
          return
        }
        club.message = 'Clear the garage bay before collecting your car.'
        break
      case 'club-route':
        if (!game?.world || game.world.job) return
        game.world.pin = undefined
        game.world.garagePin = true
        game.world.result = undefined
        game.world.order = club.id
        show('play')
        return
      case 'club-tow':
        if (game?.tow()) {
          career.save()
          show('play')
          return
        }
        club.message = 'Garage blocked. Move the car in the bay first.'
        break
      case 'club-park':
        if (!game?.atGarage || !game.vehicle) return
        game.tick(dt, { ...idle(), interact: true })
        career.save()
        show('play')
        return
      case 'club-start': {
        if (!game) {
          const g = start(false, true)
          if (!g) return
          if (club.job <= 3) g.tick(dt, { ...idle(), interact: true })
          g.startJob(club.job)
          return
        }
        if (game.startJob(club.job)) {
          show('play')
          return
        }
        club.message = game.world?.police.active
          ? 'Lose the police before starting a job.'
          : 'Move the parked vehicle away from the start grid.'
        break
      }
      case 'club-tune':
        club.change('club-tab', 0)
        return
      default:
        club.change(action, n)
        career.save()
        sound.play(
          action === 'club-buy' || action === 'club-kit' || action === 'club-install' ? 'pickup' : 'select',
          0.75,
        )
        return
    }
    club.render()
    return
  }
  if ((game?.race || game?.challenge?.locked) && action === 'arsenal') return
  if (mode === 'challenges' && action === 'back') action = 'home'
  if (action === 'confirm' && mode === 'arsenal') action = game && previous !== 'lost' ? 'equip' : 'audition'
  if (action === 'audition') {
    if (mode === 'arsenal' && GUNS[menu.choice]) sound.fire(GUNS[menu.choice])
    return
  }
  if (!['back', 'next', 'previous', 'mute', 'screen', 'pause'].includes(action)) sound.play('select', 0.61)
  switch (action) {
    case 'challenges':
      show('challenges')
      break
    case 'mission':
      if (mode === 'challenges' && missions[n]) start(false, false, missions[n].id)
      break
    case 'ride-prev':
    case 'ride-next':
    case 'ride-tune':
    case 'event-map': {
      if (mode !== 'challenges') break
      const active = menu.root.contains(document.activeElement)
        ? (document.activeElement as HTMLButtonElement)
        : undefined
      if (action === 'event-map') {
        prefs.location = mod(prefs.location + 1, ARENAS.length)
        save()
      } else if (action === 'ride-tune') {
        ride.tune.setup = mod(ride.tune.setup + 1, setups.length)
      } else {
        const make = makes[mod(makes.indexOf(ride.make) + (action === 'ride-prev' ? -1 : 1), makes.length)]
        ride = { make, tune: { ...(career.tune(make) ?? newTune()), setup: ride.tune.setup } }
      }
      show('challenges')
      if (active?.dataset.action) {
        const index = active.dataset.index
        const selector =
          '[data-action="' +
          active.dataset.action +
          '"]' +
          (index !== undefined ? '[data-index="' + index + '"]' : '')
        menu.root.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true })
      }
      break
    }
    case 'world':
    case 'start':
    case 'overdrive':
    case 'retry':
      start(
        action === 'overdrive' || (action === 'retry' && !!game?.race),
        action === 'world' || (action === 'retry' && !!game?.world),
        action === 'retry' ? game?.challenge?.id : undefined,
      )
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
    case 'garage-pin':
      if (mode === 'arsenal' && game?.world && !game.world.job) {
        const w = game.world
        w.pin = undefined
        w.order = undefined
        w.result = undefined
        w.garagePin = !w.garagePin
        show('play')
      }
      break
    case 'pin':
      if (mode === 'arsenal' && game?.world) {
        game.world.garagePin = false
        game.world.order = undefined
        game.world.pin = game.world.pin === n ? undefined : n
        show('play')
      }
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
      if (i < 0) {
        if (action === 'equip') {
          game.equipMelee(meleeWeapons[-i - 1])
          show(previous)
        }
        break
      }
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
    case 'camera':
      game?.toggleView()
      break
    case 'fists':
      game?.toggleFists()
      break
    case 'melee':
      if ((game?.world || game?.challenge?.id === 'rally') && game.vehicle) game.uTurn()
      else game?.cycleMelee()
      break
    case 'previous':
      if (game?.vehicle) game.cockpit = !game.cockpit
      else if (game) game.equip(game.melee ? game.slot : game.previous)
      break
    case 'back':
      if (mode !== 'play') {
        show(previous)
        break
      }
      if (game?.vehicle?.tune.mount) game.switchMount()
      else if (game) game.cycle(-1)
      break
    case 'next':
      if (game && !game.vehicle?.tune.mount) game.cycle(1)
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
    case 'lights':
      prefs.lights = mod(prefs.lights + 1, lightModes.length)
      save()
      hud.notice(
        'Lights   /   ' +
          (prefs.lights === 1 ? (game?.vehicle ? 'High beams' : 'Flashlight on') : lightModes[prefs.lights]),
      )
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
  if (id === 'quality' && game && !restoring) view?.resize()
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
    if (mode === 'garage') {
      const place = (e.target as HTMLElement)?.dataset.action === 'club-place'
      if (club.workshop?.choosing && place && e.code.startsWith('Arrow')) {
        const buttons = Array.from(menu.root.querySelectorAll<HTMLButtonElement>('.scenery-places button'))
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const delta = e.code === 'ArrowUp' ? -3 : e.code === 'ArrowDown' ? 3 : e.code === 'ArrowLeft' ? -1 : 1
        buttons[mod(i + delta, buttons.length)]?.focus()
        e.preventDefault()
        return
      }
      if (['Escape', 'KeyG', 'KeyJ'].includes(e.code)) run('club-return')
      else if (e.code === 'KeyT' && club.page === 'garage') run('club-workshop')
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        if (club.workshop?.tab === 3)
          run('club-course', mod(club.workshop.course + (e.code === 'ArrowLeft' ? -1 : 1), courses.length))
        else if (club.workshop?.tab === 2)
          run('club-gun', mod(club.workshop.gun + (e.code === 'ArrowLeft' ? -1 : 1), 3))
        else if (club.workshop) run('club-step', e.code === 'ArrowLeft' ? -1 : 1)
        else run(e.code === 'ArrowLeft' ? 'club-prev' : 'club-next')
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        const buttons = Array.from(menu.root.querySelectorAll<HTMLButtonElement>('.club button:enabled'))
        const j = buttons.findIndex((b) => b === document.activeElement)
        buttons[mod(j + (e.code === 'ArrowUp' ? -1 : 1), buttons.length)]?.focus()
        e.preventDefault()
      }
      return
    }
    if (mode === 'challenges' && slot >= 0 && slot < missions.length) {
      run('mission', slot)
      return
    }
    if (mode === 'home' && e.code === 'KeyC') run('challenges')
    if (mode === 'home' && (e.code === 'KeyG' || e.code === 'KeyJ')) {
      run(e.code === 'KeyJ' ? 'jobs' : 'dealer')
      return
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
      else if (['help', 'settings', 'arsenal', 'challenges'].includes(mode)) run('back')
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
      else if (tag !== 'BUTTON' && mode === 'home') run('world')
      else if (tag !== 'BUTTON' && mode === 'pause') run('resume')
      else if (tag !== 'BUTTON' && (mode === 'lost' || (mode === 'won' && (game?.race || game?.challenge))))
        run('retry')
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && mode !== 'settings') {
      const buttons = Array.from(
        menu.root.querySelectorAll<HTMLButtonElement>(
          'nav button,.weapon,.map-stop,.garage-pin:enabled,.perks button,.garage-link',
        ),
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
      if (mode === 'arsenal' && buttons[j].matches('.weapon')) menu.select(Number(buttons[j].dataset.index))
    }
  },
  true,
)
function resize() {
  hud.resize()
  menu.resize()
  if (!game && mode !== 'garage') return
  view?.resize()
  if (game && mode !== 'play' && view?.env) view.draw(game, 0, [])
}
window.addEventListener('resize', resize)
window.addEventListener('pagehide', (event) => {
  trackScore()
  // A reload can have two copies of the county in memory briefly. Release
  // this one unless the browser intends to restore it with the Back button.
  if (!event.persisted && view && !view.renderer.getContext().isContextLost()) {
    leaving = true
    view.renderer.dispose()
    view.renderer.forceContextLoss()
  }
})
let lastReplacement = -Infinity
function graphicsReady() {
  if (leaving || !restoring || !view || view.renderer.getContext().isContextLost()) return
  clearTimeout(noticeTimer)
  resize()
  restoring = false
  graphicsNotice.textContent = 'Graphics restored · Performance mode'
  noticeTimer = window.setTimeout(() => (graphicsNotice.textContent = ''), 3500)
}
function offerGraphicsRetry() {
  const button = document.createElement('button')
  button.textContent = 'Retry graphics'
  button.onclick = replaceGraphics
  graphicsNotice.textContent = 'Graphics paused. '
  graphicsNotice.append(button)
}
function replaceGraphics() {
  if (!restoring || leaving || !view) return
  if (!view.renderer.getContext().isContextLost()) return graphicsReady()
  // If the browser cannot restore this surface, try a fresh, smaller one.
  // Hold the current game in memory. Don't keep allocating in a retry loop.
  const next = canvas.cloneNode(false) as HTMLCanvasElement
  next.width = next.height = 1
  lastReplacement = performance.now()
  try {
    view.reconnect(next)
  } catch {
    offerGraphicsRetry()
    return
  }
  canvas.replaceWith(next)
  canvas = next
  graphicsReady()
}
document.addEventListener(
  'webglcontextlost',
  (e) => {
    if (leaving || e.target !== canvas) return
    e.preventDefault()
    restoring = true
    clearTimeout(noticeTimer)
    graphicsNotice.textContent = 'Restoring graphics…'
    const automatic = performance.now() - lastReplacement > 30000
    noticeTimer = window.setTimeout(automatic ? replaceGraphics : offerGraphicsRetry, 3500)
    if (mode === 'play') show('pause')
    view?.recover()
  },
  true,
)
// Capture handles a replacement canvas too. Wait one frame for Three to
// rebuild its state before repainting the paused scene.
document.addEventListener(
  'webglcontextrestored',
  (e) => {
    if (e.target === canvas) requestAnimationFrame(graphicsReady)
  },
  true,
)
function render(elapsed: number) {
  if (!game || !view) return
  const g = game
  // Cap combat catch-up without making a slow GPU stretch a break.
  if (elapsed > 0.124 && g.onBreak) g.countDown(elapsed - 0.124)
  const hit = g.vehicle?.damage
  const shock =
    prefs.motion && hit && hit.shock > 0.6 && !g.race ? hit.shock * Math.max(0, 1 - hit.time / 0.179) : 0
  const delta = Math.min(0.124, elapsed) * (1 - 0.69 * shock)
  accumulator += delta
  while (accumulator >= dt) {
    g.tick(dt, controls.poll(g, dt))
    accumulator -= dt
  }
  if (g.world) career.save()
  menu.setTouchActions(g)
  ready.hidden = !g.onBreak
  if (g.onBreak) ready.textContent = 'Perk · ' + Math.ceil(g.breakLeft) + 's'
  const events = g.events.splice(0)
  for (const e of events) {
    sound.event(e, g)
    if (e.type === 'crash' && !e.hit.remote)
      controller.feedback(e.hit.scrape ? 0.18 : Math.min(1, e.hit.speed / 30), e.hit.scrape ? 55 : 208)
    if (e.type === 'roadkill' && !e.bounce && !e.remote) controller.feedback(0.42, 98)
  }
  view.draw(g, delta, events)
  hud.draw(
    g,
    view.cam,
    events,
    Math.min(elapsed, 0.13),
    controls.touch && !controller.active,
    controls.drag,
    controller.active,
    prefs.motion,
    prefs.gore,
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
  if (restoring) {
    sound.engine(undefined)
    sound.score(0)
    requestAnimationFrame(loop)
    return
  }
  if (mode === 'garage' && view)
    club.draw(view.renderer, Math.min(0.05, delta), prefs.motion, controller.previewStick)
  else if (mode === 'play') render(delta)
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
  sound.engine(mode === 'play' ? game?.vehicle : undefined, mode === 'play' ? game : undefined)
  sound.score(mode === 'play' ? game?.wave : 0)
  requestAnimationFrame(loop)
}
show('home')
requestAnimationFrame(loop)
void Promise.all([
  document.fonts.load('900 120px "Barlow Condensed"'),
  document.fonts.load('800 120px "Barlow Condensed"'),
  document.fonts.load('500 12px "IBM Plex Mono"'),
])
if (__TEST__)
  Object.assign(window, {
    inspectGame: () => ({ game, mode, prefs, best, view, controls, hud, sound, career, club }),
    previewTools: { start, head, lane, slope, ride, helicopter },
    frame: render,
  })
