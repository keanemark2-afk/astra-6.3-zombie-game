import weaponArt from '../art/weapons.json'
import { neonScore } from './overdrive'
import { mileage } from './highway'
import { meleeWeapons } from './melee'
import { prices, resale, SUPPLIES, Shop, startingCredits } from './shop'
import { VAULT } from './west'
import { routeMap } from './routeMap'
import { ARENAS } from './arena'
import { GUNS, KEYS, STARTER, type GunID, DIFFICULTY, SHIFT_LENGTH, PERKS, type Options } from './content'
import { clock, pad } from './hud'
import type { Game } from './game'
import { icon, swipe, titleArt } from './identity'
import { TAU } from './math'
export type Mode =
  | 'play'
  | 'home'
  | 'pause'
  | 'arsenal'
  | 'garage'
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
        ['Dash / jump / climb / use', 'A'],
        ['Bat / axe / gun', 'D-pad ←'],
        ['Light / heavy swing', 'RT / LT'],
        ['Enter / exit car', 'D-pad →'],
        ['Gas / reverse / brake', 'RT / LT / B'],
        ['Look back', 'Hold X'],
        ['Boost / horn', 'A / L3'],
        ['Driver view', 'Y'],
        ['Garage / jobs', 'R3'],
        ['Parked U-turn in Open world', 'D-pad ←'],
        ['Reload', 'X'],
        ['Shop / inventory', 'D-pad ↑ / ↓'],
        ['Sell at shop', 'X'],
        ['Next wave', 'R3'],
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
          ['Bat / axe / gun', 'Axe icon'],
          ['Heavy swing', 'Heavy'],
          ['Enter / exit car', 'Chevrons'],
          ['Drive / brake', 'Stick / brake'],
          ['Look back', 'Hold Rear'],
          ['Boost / horn', 'Boost / horn'],
          ['Driver view', 'Cam'],
          ['Garage / jobs', 'Car icon'],
          ['Parked U-turn in Open world', 'U-turn'],
          ['Reload', 'Circular arrow'],
          ['Dash / jump / climb / use', 'Chevrons'],
          ['Next weapon', 'Swap arrows'],
          ['Shop / inventory', 'Ammo icon'],
          ['Next wave', 'Next wave button'],
        ]
      : [
          ['Move', 'W A S D'],
          ['Look', 'Mouse'],
          ['Fire', 'Left click'],
          ['Aim / zoom', 'Right click'],
          ['Sprint', 'Shift'],
          ['Dash / roof jump', 'Space'],
          ['Search / relay / climb', 'E'],
          ['Bat / axe / gun', 'C'],
          ['Light swing', 'Left click'],
          ['Heavy swing', 'Right click'],
          ['Enter / exit car', 'E'],
          ['Gas / brake & reverse', 'W / S'],
          ['Steer / handbrake', 'A D / Space'],
          ['Look back', 'Z'],
          ['Boost / horn', 'Shift / H'],
          ['Driver view', 'V'],
          ['Garage / races & jobs', 'G / J'],
          ['Parked U-turn in Open world', 'R'],
          ['Reload', 'R'],
          ['Inventory', 'Tab / B'],
          ['At the shop', 'E'],
          ['Sell at shop', 'X'],
          ['Next wave', 'N'],
          ['Select weapon', '1–9 0 − = V'],
          ['Cycle weapons', 'Wheel'],
          ['Last weapon', 'Q'],
          ['Pause', 'Esc / P'],
        ]
  return (
    shade +
    '<section class="panel narrow">' +
    header('How to play') +
    '<div class="panelscroll"><p class="intro"><em>Open world</em> connects both towns. Take your active car west through the garage and keep driving. Follow the road signs and search the six blue cases for weapons. Stop under the garage sign to keep a car or change vehicles. Open the car shop to buy and upgrade cars. Choose Races &amp; jobs for extra credits. Open World credits and garage cars save in this browser. Check your inventory for a map. <br><br>In <em>Survival</em>, clear six waves at either location. Defeat the final boss to end your shift or keep going in <em>endless mode</em>.</p>' +
    '<p class="intro">Honk to blast nearby zombies every nine seconds. Five kills charge a heavy melee hit. The bat chains lightning and the axe sets nearby enemies on fire.</p>' +
    `<p class="intro"><em>Overdrive</em> drives for you. Steer to change lanes. Collect gold bolts for boost, grab pink clocks for three extra seconds and ram zombies. Jump on cyan ramps or boost through red barriers. Build a 12-hit charge for five seconds of double points and free boost. Score ${neonScore} to unlock neon underglow on every car.</p>` +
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
    `<p class="helper">In Survival you start with Service and ${startingCredits} CR. Drive west through all four circuit gates for 50 CR per wave. Search each tower, power its B1 breaker and send a roof signal. Jump on cyan pads. The west vault pays ${VAULT.credits} CR for ${VAULT.seconds}s. After 15s the next wave starts with perk 1.</p>` +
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
const shelves: GunID[] = [
  'pump',
  'eagle',
  'magnum',
  'riot',
  'twin',
  'coyote',
  'breach',
  'volta',
  'whiteout',
  'drum',
  'ember',
  'storm',
  'flare',
  'rattler',
  'trident',
  'comet',
  'ace',
  'buzz',
  'leech',
  'echo',
  'rocket',
  'swarm',
  'nova',
  'needle',
  'gale',
  'arc',
  'frost',
  'razor',
  'void',
  'prism',
  'service',
]
const rack = shelves.map((id) => GUNS.findIndex((g) => g.id === id))
const weaponImage = (i: number) => weaponArt[i < 0 ? meleeWeapons[-i - 1].kind : GUNS[i].id]
function arsenal(shop: Shop, game: Game | undefined) {
  const store = game?.atShop
  // The catalog is a preview. During play, inventory is strictly what the player carries.
  const order = store
    ? [...SUPPLIES.map((_, i) => GUNS.length + i), ...rack]
    : [STARTER, ...GUNS.map((_, i) => i).filter((i) => i !== STARTER && (!game || shop.owns(i)))]
  if (game && !store) order.splice(1, 0, -1, -2)
  const cards = order
    .map((i) => {
      if (i < 0) {
        const weapon = meleeWeapons[-1 - i]
        return `<button class="weapon melee" data-action="gun" data-index="${i}" aria-label="${weapon.name}">
          ${rect('C')}<span class="badge owned">${game?.melee === weapon ? 'Equipped' : 'Owned'}</span>
          <img alt="" src="${weaponImage(i)}"><strong>${weapon.name}</strong><small>Melee · ${weapon.kind === 'bat' ? 'Sweep' : 'Cleave'}</small></button>`
      }
      const g = GUNS[i],
        item = SUPPLIES[i - GUNS.length]
      const name = g?.name ?? item.name
      const owned = shop.owns(i)
      const label = item
        ? game?.needsSupply(i - GUNS.length)
          ? item.price + ' CR'
          : 'Full'
        : !game?.melee && (game?.slot ?? STARTER) === i
          ? game
            ? 'Equipped'
            : 'Starter'
          : owned
            ? 'Owned'
            : prices[g.id] + ' CR'
      const artwork = item
        ? `<div class="supply" style="color:${item.color}">${icon(item.icon)}</div>`
        : `<img alt="" src="${weaponImage(i)}">`
      return `<button class="weapon" data-action="gun" data-index="${i}" aria-label="${name}" aria-description="${label}, ${g?.tags.join(', ') ?? 'Supply'}">
      ${KEYS[i] ? rect(KEYS[i]) : ''}<span class="badge ${owned ? 'owned' : ''}">${label}</span>
      ${artwork}<strong>${name}</strong><small>${g?.type ?? 'Supplies'}</small></button>`
    })
    .join('')
  const gallery = `<div class="gallery">${cards}</div>`
  const inventory = game && !store ? `<div class="carried">${gallery}${routeMap(game)}</div>` : gallery
  const help = store
    ? 'Guns last this shift. Sell them here for half price, rounded down.'
    : game
      ? game.world
        ? 'Stop at the garage to keep a car and repair it for free. Guns last for this run.'
        : 'Carried this shift. Visit the gold shop marker to buy or sell.'
      : `Each Survival run starts with the Service pistol and ${startingCredits} CR. Buy gear at the shop behind you.`
  return (
    shade +
    `<section class="panel"><header><h2>${store ? 'Gun shop' : game ? 'Inventory' : 'Catalog'}</h2>
    ${game?.breakLeft ? '<span class="wave-clock"></span>' : ''}<div class="wallet">${shop.credits} CR</div>${small('back', 'Back', 'cross', 'close')}</header>
    <div class="catalog panelscroll">${inventory}<aside id="detail"></aside></div>
    <footer>${close}<p class="caption">${help}</p></footer></section>`
  )
}
function detail(shop: Shop, i: number, game?: Game) {
  const disabled = (label: string) => `<button class="shortfall" data-action="equip" disabled>${label}</button>`
  function buy(price: number, label: string) {
    if (!game?.atShop) return disabled('Visit the gun shop')
    if (shop.credits < price) return disabled('Need ' + (price - shop.credits) + ' more CR')
    return key('equip', label + ' · ' + price + ' CR', 'check', 'primary buy')
  }
  if (i < 0 && game) {
    const weapon = meleeWeapons[-1 - i]
    const damage = weapon.damage * game.power
    const desc =
      weapon.kind === 'bat'
        ? 'Hit up to four. Five kills charge chain lightning.'
        : 'Cleave two. Five kills charge a fire blast.'
    return `<div class="preview"><img alt="" src="${weaponImage(i)}"></div><div class="eyebrow">Melee / Owned</div>
      <div><h3>${weapon.name}</h3><p>${desc} Hold aim for a slower, heavier swing.</p></div>
      <dl><div><dt>Damage</dt><dd>${Math.round(damage)}</dd></div><div><dt>Heavy</dt><dd>${Math.round(damage * 1.95)}</dd></div>
      <div><dt>Reach</dt><dd>${weapon.reach} m</dd></div><div><dt>Swing</dt><dd>${(weapon.interval / game.rate).toFixed(2)}s</dd></div></dl>
      ${key('equip', game.melee === weapon ? 'Return to game' : 'Equip weapon', 'check', 'primary')}`
  }
  const supply = i - GUNS.length,
    item = SUPPLIES[supply]
  if (item && game) {
    const p = game.player
    return `<div class="preview">${icon(item.icon)}</div><div class="eyebrow">Supplies / ${item.price} CR</div>
      <div><h3>${item.name}</h3><p>${item.description}</p></div>
      <dl><div><dt>Health</dt><dd>${p.hp} / ${p.max}</dd></div><div><dt>Armor</dt><dd>${p.armor} / 50</dd></div></dl>
      ${game.needsSupply(supply) ? buy(item.price, 'Buy & use') : disabled('Already full')}`
  }
  const g = GUNS[i],
    ammo = game?.weapons[i],
    rounds = ammo?.rounds ?? g.capacity
  const price = prices[g.id]
  const owned = shop.owns(i)
  const action = !game
    ? key('audition', 'Play sound', 'sound', 'primary')
    : owned
      ? key('equip', !game.melee && game.slot === i ? 'Return to game' : 'Equip weapon', 'check', 'primary')
      : buy(price, 'Buy & equip')
  const sell =
    owned && game?.atShop && i !== STARTER
      ? `<button class="sell" data-action="sell"><kbd>X</kbd>Sell · +${resale(g.id)} CR</button>`
      : ''
  return (
    '<div class="preview"><img alt="" src="' +
    weaponImage(i) +
    '"></div><div class="eyebrow">' +
    g.type +
    (owned ? (game ? ' / Owned' : ' / Starter') : ' / ' + price + ' CR') +
    '</div>' +
    '<div><h3>' +
    g.name +
    '</h3><p>' +
    g.description +
    '</p></div>' +
    '<dl><div><dt>Damage</dt><dd>' +
    (g.pellets ? g.pellets + '×' : g.id === 'swarm' ? '3×' : '') +
    Math.round(g.damage * (game?.power ?? 1)) +
    '</dd></div><div><dt>' +
    (game && owned ? 'Loaded' : 'Capacity') +
    '</dt><dd>' +
    rounds +
    '</dd></div><div><dt>Reserve</dt><dd>' +
    (g.stock === Infinity ? '∞' : (ammo?.stock ?? g.stock)) +
    (g.pump ? '</dd></div><div><dt>Per shell</dt><dd>' : '</dd></div><div><dt>Reload</dt><dd>') +
    (g.reload / (1 + (game?.count('reload') ?? 0) * 0.3)).toFixed(1) +
    's</dd></div></dl>' +
    action +
    sell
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
  if (g.race) {
    const r = g.race
    const unlocked = g.raceBest < neonScore && g.score >= neonScore && won
    return (
      side +
      `<section class="status race-results">
      <div class="eyebrow">Route 9 &nbsp; / &nbsp; Overdrive &nbsp; / &nbsp; ${g.arena.name}</div>
      <h1>${pause ? 'Paused' : 'Time<span class="hot">’s up</span>'}</h1>
      <div class="stats">
      ${stat('Score', pad(g.score, 6))}${stat(record ? 'New best' : 'Best', pad(won ? Math.max(g.score, g.raceBest) : g.raceBest, 6))}
      ${stat('Distance', Math.round(mileage(g.player.x) - 5) + ' m')}${stat('Top chain', r.bestChain)}
      ${stat('Roadkills', g.kills)}${stat('Jumps', r.jumps)}
      </div>
      <div class="eyebrow">${icon('trophy')} ${unlocked ? 'Unlocked · Neon underglow' : g.raceBest >= neonScore ? 'Neon underglow equipped' : 'Neon underglow at ' + neonScore + ' pts'}</div>
      <nav class="stack">${pause ? key('resume', 'Resume', 'play', 'primary') + key('help', 'How to play', 'guide') + key('settings', 'Settings', 'settings') : key('retry', 'Run again', 'reload', 'primary')}
      ${key('home', 'Main menu', 'home')}</nav></section>`
    )
  }
  if (mode === 'draft') {
    return (
      shade +
      '<section class="panel centred"><div class="eyebrow">Wave ' +
      pad(g.wave) +
      ' complete &nbsp; / &nbsp; <span class="wave-clock"></span></div><h2>Pick a perk</h2>' +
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
            (i === 0 && g.breakLeft ? ' · Auto' : '') +
            '</b><span>' +
            t.effect +
            '</span>' +
            rect('' + (i + 1)) +
            '</button>',
        )
        .join('') +
      '</div>' +
      loadout(g) +
      '<nav class="intermission"><p class="caption">+10 HP and ammo</p>' +
      key('break', 'Back to break', 'back') +
      '</nav></section>'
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
    (g.world
      ? ' &nbsp; / &nbsp; Open world'
      : ' &nbsp; / &nbsp; Wave ' + pad(g.wave) + (g.endless ? '' : ' of ' + pad(SHIFT_LENGTH))) +
    '</div>' +
    '<h1>' +
    line +
    '</h1><div class="stats">' +
    stat('Score', pad(g.score, 6)) +
    stat('Kills', g.kills) +
    stat('Headshots', g.headshots) +
    (g.world ? stat('Supply stops', g.world.looted.size + '/6') : stat('Top streak', g.bestChain)) +
    stat('Time', clock(g.time)) +
    stat('Earned', '+' + g.earned + ' CR') +
    '</div>' +
    (pause
      ? loadout(g)
      : record && g.score === best
        ? '<div class="eyebrow">' + icon('trophy') + ' New best score</div>'
        : '') +
    '<nav class="stack">' +
    (pause
      ? key('resume', 'Resume', 'play', 'primary') +
        key('arsenal', 'Inventory', 'arsenal') +
        (g.world ? key('club-open', 'Garage & jobs', 'car') : '') +
        key('help', 'How to play', 'guide') +
        key('settings', 'Settings', 'settings')
      : won
        ? key('endless', 'Go endless', 'play', 'primary') + key('retry', 'New shift', 'reload')
        : key('retry', 'Try again', 'reload', 'primary') + key('arsenal', 'Catalog', 'arsenal')) +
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
  private run?: Game
  choice = 0
  private starter = new Shop()
  setTouchActions(g: Game) {
    const action = g.race
      ? 'overdrive'
      : g.vehicle
        ? g.world
          ? 'touring'
          : 'driving'
        : g.melee
          ? 'melee'
          : 'firearm'
    this.pad.classList.toggle('roaming', !!g.world)
    this.pad.classList.toggle('sprint-race', g.world?.job?.kind === 'race')
    if (this.pad.dataset.actionSet === action) return
    this.pad.dataset.actionSet = action
    this.pad.classList.toggle('racing', !!g.race)
    this.pad.classList.toggle('driving', !!g.vehicle)
    find('#touch .reload').setAttribute('aria-label', action === 'touring' ? 'U-turn' : 'Reload')
    this.pad.classList.toggle('melee-active', !!g.melee && !g.vehicle)
    find('#touch .zoom').setAttribute('aria-label', g.vehicle ? 'Look back' : g.melee ? 'Heavy swing' : 'Aim')
    find('#touch .fire').setAttribute('aria-label', g.vehicle ? 'Handbrake' : g.melee ? 'Light swing' : 'Fire')
  }
  constructor() {
    document.documentElement.style.setProperty('--swipe', 'url(' + swipe() + ')')
    this.pad.innerHTML =
      '<div class="stick"><div class="track"><span></span></div></div>' +
      [
        ['club-open', 'Garage and races', 'car'],
        ['fire', 'Fire', 'aim'],
        ['melee', 'Bat, axe or gun', 'axe'],
        ['boost', 'Boost', 'dash'],
        ['horn', 'Horn', 'dash'],
        ['camera', 'Driver view', 'dash'],
        ['jump', 'Drive, exit, dash, jump, climb or search', 'dash'],
        ['zoom', 'Aim', 'zoom'],
        ['reload', 'Reload', 'reload'],
        ['switch', 'Next weapon', 'swap'],
        ['pause', 'Pause', 'pause'],
        ['arsenal', 'Shop or inventory', 'arsenal'],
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
    this.pad.insertAdjacentHTML(
      'beforeend',
      '<button hidden class="ready" data-input="ready">Next wave</button>',
    )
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
    const item = i < 0 ? meleeWeapons[-1 - i] : (GUNS[i] ?? SUPPLIES[i - GUNS.length])
    if (!item || !find('#detail')) return
    this.choice = i
    document.querySelectorAll<HTMLElement>('.weapon').forEach((btn) => {
      const active = Number(btn.dataset.index) === i
      btn.setAttribute('aria-pressed', String(active))
      if (active) btn.scrollIntoView({ block: 'nearest' })
    })
    const info = find('#detail')
    info.style.setProperty('--accent', item.color)
    info.innerHTML = detail(this.run?.shop ?? this.starter, i, this.run)
  }
  show(
    mode: Mode,
    prefs: Options,
    touch: boolean,
    best: number,
    record: boolean,
    game?: Game,
    controller = false,
  ) {
    document.body.dataset.mode = mode
    this.backdrop.hidden = !!game || mode === 'garage'
    this.particles.hidden = !!game || !prefs.motion || mode === 'garage'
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
        key('world', 'Open world', 'play', 'primary') +
        '<button data-action="map" class="map"></button>' +
        key('start', 'Survival', 'bolt') +
        key('overdrive', 'Overdrive <small>60 SEC</small>', 'dash', 'overdrive') +
        key('arsenal', 'Catalog', 'arsenal') +
        key('help', 'How to play', 'guide') +
        key('settings', 'Settings', 'settings') +
        '</nav></main><div class="club-shortcuts">' +
        key('jobs', 'Races & jobs', 'trophy', 'garage-link race-link') +
        key('dealer', 'Car shop', 'car', 'garage-link') +
        '</div>' +
        '<div class="record">' +
        icon('trophy') +
        ' Best score <b>' +
        pad(best, 6) +
        '</b><span class="cash">Start with ' +
        startingCredits +
        ' CR</span></div>'
    } else if (mode === 'arsenal') {
      html = arsenal(game?.shop ?? this.starter, game)
    } else if (mode === 'help') html = help(touch, controller)
    else if (mode === 'settings') html = settings(prefs, !!game)
    else if (mode === 'error')
      html =
        shade +
        '<section class="panel narrow"><h2>Graphics unavailable</h2><p class="intro">Dead Shift needs WebGL 2. Open this file in a browser with hardware acceleration enabled, such as Chrome, Safari or Firefox.</p>' +
        key('refresh', 'Try again', 'reload') +
        '</section>'
    else if (game && mode !== 'play' && mode !== 'garage') html = status(mode, game, best, record)
    if (['home', 'pause', 'lost', 'won'].includes(mode))
      html +=
        '<div class="pad-guide">' +
        (mode === 'home' ? '<kbd>← →</kbd> Map ' : '') +
        '<kbd>A</kbd> Select ' +
        (mode === 'home' ? '' : '<kbd>B</kbd> Back') +
        '</div>'
    this.root.innerHTML = html
    if (mode === 'arsenal')
      this.select(
        game?.atShop ? rack[0] : game?.melee ? -1 - meleeWeapons.indexOf(game.melee) : (game?.slot ?? STARTER),
      )
    if (mode === 'home') {
      this.tools(prefs)
      this.setArena(prefs)
    }
    if (mode === 'play' && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
}
