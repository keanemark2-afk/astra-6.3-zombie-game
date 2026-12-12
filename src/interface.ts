import { ARENAS } from './arena'
import { GUNS, KEYS, DIFFICULTY, SHIFT_LENGTH, PERKS, type Options } from './content'
import { clock, pad } from './hud'
import type { Game } from './game'
import { icon, swipe, titleArt } from './identity'
import { TAU } from './math'
export type Mode =
  | 'play'
  | 'home'
  | 'pause'
  | 'arsenal'
  | 'help'
  | 'settings'
  | 'won'
  | 'lost'
  | 'draft'
  | 'error'
export const find = <E extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<E>(selector)!
const rect = (text: string) => '<kbd>' + text + '</kbd>'
const key = (id: string, label: string, art: string, className = '') =>
  '<button type="button" data-action="' +
  id +
  '" class="' +
  className +
  '">' +
  icon(art) +
  '<span>' +
  label +
  '</span></button>'
const small = (id: string, label: string, art: string, className = '') =>
  '<button type="button" data-action="' +
  id +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '" class="' +
  className +
  '">' +
  icon(art) +
  '</button>'
const header = (text: string) =>
  '<header><h2>' + text + '</h2>' + small('back', 'Back', 'cross', 'close') + '</header>'
const shade = '<div class="shade"></div>'
const side = '<div class="shade side"></div>'

const stat = (label: string, n: string | number) => '<dl><dt>' + label + '</dt><dd>' + n + '</dd></dl>'
const close = key('back', 'Back', 'back')
function range(prefs: Options, id: keyof Options, name: string, lo: number, hi: number, step: number) {
  const val = Number(prefs[id])
  return (
    '<label class="setting"><span>' +
    name +
    '</span><span class="value"><input type="range" data-pref="' +
    id +
    '" aria-label="' +
    name +
    '" min="' +
    lo +
    '" max="' +
    hi +
    '" step="' +
    step +
    '" value="' +
    val +
    '"><output>' +
    formatPref(id, val) +
    '</output></span></label>'
  )
}
export const formatPref = (id: string, n: number) =>
  id === 'sensitivity' ? n.toFixed(2) + '×' : id === 'fov' ? n + '°' : Math.round(n * 100) + '%'
function toggle(prefs: Options, id: keyof Options, name: string) {
  return (
    '<label class="setting"><span>' +
    name +
    '</span><input aria-label="' +
    name +
    '" type="checkbox" data-pref="' +
    id +
    '" ' +
    (prefs[id] ? 'checked' : '') +
    '></label>'
  )
}
function options(prefs: Options, id: keyof Options, name: string, entries: string[], disabled = false) {
  return (
    '<label class="setting"><span>' +
    name +
    '</span><select data-pref="' +
    id +
    '" aria-label="' +
    name +
    '" ' +
    (disabled ? 'disabled' : '') +
    '>' +
    entries
      .map((e, i) => '<option value="' + i + '" ' + (prefs[id] === i ? 'selected' : '') + '>' + e + '</option>')
      .join('') +
    '</select></label>'
  )
}
function settings(p: Options, playing: boolean) {
  return (
    shade +
    '<section class="panel">' +
    header('Settings') +
    '<div class="preferences panelscroll">' +
    options(
      p,
      'difficulty',
      'Difficulty',
      DIFFICULTY.map((d) => d.name),
      playing,
    ) +
    options(p, 'quality', 'Graphics', ['Performance', 'Balanced', 'High']) +
    range(p, 'volume', 'Master volume', 0, 1, 0.01) +
    range(p, 'music', 'Music', 0, 1, 0.01) +
    range(p, 'sensitivity', 'Look sensitivity', 0.15, 3, 0.05) +
    range(p, 'fov', 'Field of view', 55, 96, 1) +
    toggle(p, 'invert', 'Invert vertical look') +
    toggle(p, 'motion', 'Camera motion') +
    toggle(p, 'gore', 'Blood effects') +
    toggle(p, 'assist', 'Touch / controller aim assist') +
    '</div><footer>' +
    close +
    '<p class="caption" id="diffnote">' +
    (playing ? 'Change difficulty from the main menu.' : DIFFICULTY[p.difficulty].note) +
    '</p>' +
    key('defaults', 'Defaults', 'reload') +
    '</footer></section>'
  )
}
function help(touch: boolean, controller: boolean) {
  const rows = controller
    ? [
        ['Move', 'Left stick'],
        ['Look', 'Right stick'],
        ['Fire', 'RT'],
        ['Aim / zoom', 'LT'],
        ['Sprint', 'Hold B / L3'],
        ['Dash & dodge', 'A'],
        ['Reload', 'X'],
        ['Arsenal', 'D-pad ↑ / ↓'],
        ['Cycle weapons', 'LB / RB'],
        ['Last weapon', 'Y'],
        ['Confirm / back', 'A / B'],
        ['Pause', 'Start'],
      ]
    : touch
      ? [
          ['Move & sprint', 'Left stick'],
          ['Look', 'Drag on right'],
          ['Fire', 'Hold crosshair'],
          ['Aim', 'Focus button'],
          ['Reload', 'Circular arrow'],
          ['Dash', 'Chevrons'],
          ['Next weapon', 'Swap arrows'],
          ['Arsenal', 'Ammo icon'],
        ]
      : [
          ['Move', 'W A S D'],
          ['Look', 'Mouse'],
          ['Fire', 'Left click'],
          ['Aim / zoom', 'Right click'],
          ['Sprint', 'Shift'],
          ['Dash & dodge', 'Space'],
          ['Reload', 'R'],
          ['Arsenal', 'Tab'],
          ['Select weapon', '1–9 0 − ='],
          ['Cycle weapons', 'Wheel'],
          ['Last weapon', 'Q'],
          ['Pause', 'Esc / P'],
        ]
  return (
    shade +
    '<section class="panel narrow">' +
    header('How to play') +
    '<div class="panelscroll"><p class="intro">Survive <em>six waves</em> at either location. Defeat the final boss to end your shift or keep going in <em>endless mode</em>.</p>' +
    '<div class="controls">' +
    rows
      .map(
        ([a, b]) =>
          '<div>' +
          a +
          '<span>' +
          (touch || controller
            ? '<b>' + b + '</b>'
            : (b.endsWith('click') ? [b] : b.split(' ')).map((s) => (s === '/' ? s : rect(s))).join('')) +
          '</span></div>',
      )
      .join('') +
    '</div></div>' +
    '<p class="helper">Aim for glowing eyes. Dash through a crowd to escape. Walk over green kits for health or gold crates for ammo. Pick a perk after each wave. High Ace always has spare ammo.</p>' +
    '<footer>' +
    close +
    '<p class="caption">' +
    (controller
      ? 'Use the D-pad to navigate. A selects and B goes back.'
      : touch
        ? 'Play in landscape for a wider view.'
        : 'Arrow keys turn. F fires. Z aims. M mutes audio.') +
    '</p></footer></section>'
  )
}
function arsenal(p: Options, game: Game | undefined, images: Map<number, string>) {
  return (
    shade +
    '<section class="panel">' +
    header('Arsenal') +
    '<div class="catalog panelscroll"><div class="gallery">' +
    GUNS.map((g, i) => {
      const chosen = (game ? game.slot : p.gun) === i
      return (
        '<button class="weapon" data-action="gun" data-index="' +
        i +
        '" aria-label="' +
        g.name +
        '" aria-description="' +
        g.tags.join(', ') +
        '">' +
        rect(KEYS[i]) +
        (chosen ? '<span class="owned">' + icon('check') + '</span>' : '') +
        '<img alt="" src="' +
        images.get(i) +
        '"><strong>' +
        g.name +
        '</strong><small>' +
        g.type +
        '</small></button>'
      )
    }).join('') +
    '</div><aside id="detail"></aside></div>' +
    '<footer>' +
    close +
    '<p class="caption">' +
    (game ? 'Your shift is paused.' : 'All 12 weapons are available in every run.') +
    '</p></footer></section>'
  )
}
function detail(i: number, images: Map<number, string>, game?: Game) {
  const g = GUNS[i],
    ammo = game?.weapons[i],
    rounds = ammo?.rounds ?? g.capacity
  return (
    '<div class="preview"><img alt="" src="' +
    images.get(i) +
    '"></div><div class="eyebrow">' +
    g.type +
    '</div>' +
    '<div><h3>' +
    g.name +
    '</h3><p>' +
    g.description +
    '</p></div>' +
    '<dl><div><dt>' +
    (game ? 'Loaded' : 'Capacity') +
    '</dt><dd>' +
    rounds +
    '</dd></div><div><dt>Reserve</dt><dd>' +
    (g.stock === Infinity ? '∞' : (ammo?.stock ?? g.stock)) +
    '</dd></div><div><dt>Reload</dt><dd>' +
    (g.reload / (1 + (game?.count('reload') ?? 0) * 0.3)).toFixed(1) +
    's</dd></div></dl>' +
    key('equip', game ? 'Equip weapon' : 'Set as starter', 'check', 'primary')
  )
}
function loadout(g: Game) {
  if (!g.perks.length) return ''
  const active = PERKS.filter((t) => g.count(t.id) > 0)
  return (
    '<ul class="loadout" aria-label="Active perks">' +
    active
      .map((t) => {
        const n = g.count(t.id)
        return '<li title="' + t.effect + '">' + icon(t.icon) + t.name + (n > 1 ? ' ×' + n : '') + '</li>'
      })
      .join('') +
    '</ul>'
  )
}
function status(mode: Mode, g: Game, best: number, record: boolean) {
  const won = mode === 'won',
    pause = mode === 'pause'
  if (mode === 'draft') {
    return (
      shade +
      '<section class="panel centred"><div class="eyebrow">Wave ' +
      pad(g.wave) +
      ' complete</div><h2>Pick a perk</h2>' +
      '<div class="perks">' +
      g.choices
        .map(
          (t, i) =>
            '<button data-action="perk" data-index="' +
            i +
            '">' +
            icon(t.icon) +
            '<b>' +
            t.name +
            '</b><span>' +
            t.effect +
            '</span>' +
            rect('' + (i + 1)) +
            '</button>',
        )
        .join('') +
      '</div>' +
      loadout(g) +
      '<p class="caption">You get 20 HP and fresh ammo. Your choice lasts for the rest of this run.</p></section>'
    )
  }
  const line = won
    ? 'Shift <span class="hot">complete</span>'
    : pause
      ? 'Paused'
      : 'You <span class="hot">died</span>'
  return (
    side +
    '<section class="status"><div class="eyebrow">' +
    g.arena.name +
    ' &nbsp; / &nbsp; ' +
    (g.endless ? 'ENDLESS' : g.difficulty.name) +
    ' &nbsp; / &nbsp; Wave ' +
    pad(g.wave) +
    (g.endless ? '' : ' of ' + pad(SHIFT_LENGTH)) +
    '</div>' +
    '<h1>' +
    line +
    '</h1><div class="stats">' +
    stat('Score', pad(g.score, 6)) +
    stat('Kills', g.kills) +
    stat('Headshots', g.headshots) +
    stat('Top streak', g.bestChain) +
    stat('Time', clock(g.time)) +
    '</div>' +
    (pause
      ? loadout(g)
      : record && g.score === best
        ? '<div class="eyebrow">' + icon('trophy') + ' New best score</div>'
        : '') +
    '<nav class="stack">' +
    (pause
      ? key('resume', 'Resume', 'play', 'primary') +
        key('arsenal', 'Arsenal', 'arsenal') +
        key('help', 'How to play', 'guide') +
        key('settings', 'Settings', 'settings')
      : won
        ? key('endless', 'Go endless', 'play', 'primary') + key('retry', 'New shift', 'reload')
        : key('retry', 'Try again', 'reload', 'primary') + key('arsenal', 'Arsenal', 'arsenal')) +
    key('home', 'Main menu', 'home') +
    '</nav></section>'
  )
}

export class Menu {
  private logo = titleArt()
  private sparks = Array.from({ length: 74 }, () => {
    const r = Math.random
    return { x: r(), y: r(), size: r() * 0.93 + 0.31, rate: r() * 0.052 + 0.016, phase: r() * TAU }
  })
  root = find('#screen')
  backdrop = find('#backdrop')
  particles = find<HTMLCanvasElement>('#sparks')
  pad = find('#touch')
  hud = find('#hud')
  private images = new Map<number, string>()
  private run?: Game
  choice = 0
  constructor() {
    document.documentElement.style.setProperty('--swipe', 'url(' + swipe() + ')')
    this.pad.innerHTML =
      '<div class="stick"><div class="track"><span></span></div></div>' +
      [
        ['fire', 'Fire', 'aim'],
        ['jump', 'Dash', 'dash'],
        ['zoom', 'Aim', 'zoom'],
        ['reload', 'Reload', 'reload'],
        ['switch', 'Next weapon', 'swap'],
        ['pause', 'Pause', 'pause'],
        ['arsenal', 'Arsenal', 'arsenal'],
      ]
        .map(
          ([id, label, art]) =>
            '<button class="' +
            id +
            '" data-input="' +
            id +
            '" aria-label="' +
            label +
            '">' +
            icon(art) +
            '</button>',
        )
        .join('')
    this.resize()
  }
  resize() {
    this.particles.width = innerWidth
    this.particles.height = innerHeight
  }
  setArena(prefs: Options) {
    const area = ARENAS[prefs.location]
    this.backdrop.classList.toggle('drive-in', area.theme === 'cinema')
    const btn = find<HTMLButtonElement>('[data-action="map"]')
    if (btn) {
      btn.innerHTML = icon('location') + '<span>' + area.name + '</span>' + icon('swap')
      btn.title = 'Switch to ' + ARENAS[(prefs.location + 1) % ARENAS.length].name
      btn.setAttribute('aria-label', 'Map: ' + area.name + '. ' + btn.title)
    }
  }
  animate(time: number) {
    const w = innerWidth,
      h = innerHeight,
      c = this.particles.getContext('2d')!
    c.clearRect(0, 0, w, h)
    c.globalCompositeOperation = 'lighter'
    for (const pt of this.sparks) {
      const x = pt.x * w + 12 * Math.cos(time + pt.phase),
        y = h * (1 - ((pt.y + time * pt.rate) % 1))
      c.globalAlpha = (1 - (y / h) * 0.067) * (0.33 + 0.28 * Math.sin(time * 2 + pt.phase))
      c.fillStyle = '#ff6222'
      c.beginPath()
      c.ellipse(x, y, pt.size * 0.68, pt.size * 1.4, 0.62, 0, TAU)
      c.fill()
    }
  }
  tools(p: Options) {
    const tools = find('.tools')
    if (tools)
      tools.innerHTML =
        small('mute', p.muted ? 'Unmute audio' : 'Mute audio', p.muted ? 'muted' : 'sound') +
        (document.fullscreenEnabled
          ? small(
              'screen',
              document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
              document.fullscreenElement ? 'shrink' : 'fullscreen',
            )
          : '')
  }
  select(i: number) {
    if (!GUNS[i] || !find('#detail')) return
    this.choice = i
    document.querySelectorAll('.weapon').forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)))
    const info = find('#detail')
    info.style.setProperty('--accent', GUNS[i].color)
    info.innerHTML = detail(i, this.images, this.run)
  }
  show(
    mode: Mode,
    prefs: Options,
    touch: boolean,
    best: number,
    record: boolean,
    game?: Game,
    icons?: Map<number, string>,
    controller = false,
  ) {
    document.body.dataset.mode = mode
    this.backdrop.hidden = !!game
    this.particles.hidden = !!game || !prefs.motion
    this.hud.hidden = mode !== 'play'
    this.pad.hidden = mode !== 'play' || !touch
    this.root.hidden = mode === 'play'
    this.run = game
    let html = ''
    if (mode === 'home') {
      html =
        '<div class="tools"></div><main class="menu"><img class="logo" alt="Dead Shift" draggable="false" src="' +
        this.logo +
        '">' +
        '<nav>' +
        key('start', 'Start game', 'play', 'primary') +
        '<button data-action="map" class="map"></button>' +
        key('arsenal', 'Arsenal', 'arsenal') +
        key('help', 'How to play', 'guide') +
        key('settings', 'Settings', 'settings') +
        '</nav></main>' +
        '<div class="record">' +
        icon('trophy') +
        ' Best score <b>' +
        pad(best, 6) +
        '</b></div>'
    } else if (mode === 'arsenal' && icons) {
      this.images = icons
      html = arsenal(prefs, game, icons)
    } else if (mode === 'help') html = help(touch, controller)
    else if (mode === 'settings') html = settings(prefs, !!game)
    else if (mode === 'error')
      html =
        shade +
        '<section class="panel narrow"><h2>Graphics unavailable</h2><p class="intro">Dead Shift needs WebGL 2. Open this file in a browser with hardware acceleration enabled, such as Chrome, Safari or Firefox.</p>' +
        key('refresh', 'Try again', 'reload') +
        '</section>'
    else if (game && mode !== 'play') html = status(mode, game, best, record)
    if (['home', 'pause', 'lost', 'won'].includes(mode))
      html +=
        '<div class="pad-guide">' +
        (mode === 'home' ? '<kbd>← →</kbd> Map ' : '') +
        '<kbd>A</kbd> Select ' +
        (mode === 'home' ? '' : '<kbd>B</kbd> Back') +
        '</div>'
    this.root.innerHTML = html
    if (mode === 'arsenal') this.select(game?.slot ?? prefs.gun)
    if (mode === 'home') {
      this.tools(prefs)
      this.setArena(prefs)
    }
    if (mode === 'play' && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
}
