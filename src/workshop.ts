import { TrackRoute, placeOf, places, regions, type Region } from './routes'
import { deathCourse } from './deathRace'
import { courses } from './strip'
import { seconds } from './stripHud'
import { adjusters, mounts, hasMount, fittedSlots } from './collection'
import type { Career } from './career'
import { catalog, ratios, upgrades, type Part, type Make, type Tune } from './collection'
import { Car, drive } from './driving'
import { icon } from './identity'
import './workshop.css'

const symbols: Record<Part, string> = {
  engine: 'M5 9h3l3-3h6v3h2v10h-8l-3-3H5ZM2 8v9m0-5h3m14 2h3m0-4v8M9 3h8m-4 0v3',
  tires:
    'M4 4Q4 2 7 2h10q3 0 3 2v16q0 2-3 2H7q-3 0-3-2ZM8 2v20m8 0V2M8 7l4 3 4-3m-8 6 4 3 4-3M4 6h4m8 0h4M4 17h4m8 0h4',
  nitro: 'M10 6V3h4v3m-6-3h8M9 6h6l2 3v11l-1 2H8l-1-2V9ZM13 10l-3 4h4l-3 4',
  armor: 'M2 8h20v8H2Zm4 0V5h3v14H6v-3m12-8V5h-3v14h3v-3M9 12h6',
  gears: 'M4 5v14M12 5v14m8-14v7H4M2 4h4m4 0h4m4 0h4M2 20h4m4 0h4',
  turbo:
    'M12 22a10 10 0 1 1 0-20h10v5h-5a8 8 0 1 1-9 13M13 9a4 4 0 1 1-1 0Zm-1 4-4-3m4 3 3-4m-3 4 4 2m-4-2-3 3',
  flywheel:
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 2v7m0 6v7M3 7l6 4m6 2 6 4M3 17l6-4m6-2 6-4',
  brakes: 'M18 5a9 9 0 1 0 0 14M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 6h3v12h-3ZM12 6h.1M6 12h.1m6 6h.1',
  aero: 'M2 6h20l-4 4H5ZM9 10 7 18m10-8 2 8M3 18h18M2 13h3m-4 2h3',
}
const levelName = (level: number) => (level ? 'Lv ' + level : 'Stock')
const price = (value: number) => value.toLocaleString('en-US') + ' CR'
const symbol = (part: Part) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[part]}"/></svg>`

export function tuningButton() {
  return `<button class="work-open" data-action="club-workshop">${icon('settings')} Parts &amp; tuning <small>${upgrades.length} parts</small>${icon('right')}</button>`
}

// A level, straight highway run, at the game's 90 Hz physics step. Include
// shifts, gearing and drag. No boost, damage, traffic or steering assistance.
function bench(id: Make, tune: Tune) {
  const car = Car.create(id, -300).tuneUp(tune)
  const dt = 1 / 90,
    hundred = 100 / 3.6
  let sprint = 0,
    elapsed = 0
  const clear = () => undefined
  while (car.z > -400 && elapsed < 60) {
    const v = car.speed
    drive(car, dt, 1, 0, false, clear)
    if (v < hundred && car.speed >= hundred) sprint = elapsed + (dt * (hundred - v)) / (car.speed - v)
    elapsed += dt
  }
  const trap = car.speed * 3.6
  car.speed = hundred
  car.z = 0
  // Use the service brake (S), leaving the handbrake disengaged.
  while (car.speed > 0) drive(car, dt, -1, 0, false, clear)
  return { ...car.spec, sprint, trap, stop: -car.z }
}
type Reading = ReturnType<typeof bench>
type Metric = [string, (r: Reading) => number, string, number, boolean?]
function metrics(part: Part): Metric[] {
  const detail: Partial<Record<Part, Metric>> = {
    brakes: ['100–0 km/h', (r) => r.stop, 'm', 1, true],
    tires: ['Road grip', (r) => r.grip, '×', 2],
    nitro: ['Boost time', (r) => r.duration / 0.275, 's', 1],
    armor: ['Impact', (r) => r.mass, '×', 2],
    flywheel: ['Shift time', (r) => 115 / r.shiftRate, 'ms', 1, true],
    gears: ['Shift time', (r) => 115 / r.shiftRate, 'ms', 1, true],
    aero: ['Road grip', (r) => r.grip, '×', 2],
  }
  return [
    ['Speed rating', (r) => r.speed * 6.84, 'km/h', 0],
    ['Launch', (r) => r.thrust * 1.14, 'm/s²', 1],
    ['0–100 km/h', (r) => r.sprint, 's', 2, true],
    detail[part] ?? ['At 400 m', (r) => r.trap, 'km/h', 0],
  ]
}
export class Workshop {
  tab = 0
  gun = 0
  course = 0
  choosing = false
  private start?: Region
  private seed = 0
  get route() {
    return new TrackRoute(this.course, this.start, this.seed)
  }
  private get current() {
    return this.route.at(0).zone
  }
  private thumbnail(zone: Region) {
    const i = placeOf(zone)
    return `<i class="scenery-shot" aria-hidden="true" style="background-position:${(i % 3) * 50}% ${(Math.floor(i / 3) * 100) / 3}%"></i>`
  }
  private gallery() {
    return `<div class="scenery-gallery">
    <div class="scenery-title"><b>Start area</b><button data-action="club-scenery-reset">Default</button><button data-action="club-scenery">Back</button></div>
    <div class="scenery-places">${places.map((zone, i) => `<button data-action="club-place" data-index="${i}" aria-pressed="${this.current === zone}">${this.thumbnail(zone)}<span>${regions[zone].name}</span></button>`).join('')}</div>
   </div>`
  }
  get tip() {
    if (this.choosing) return 'Choose where to start. The scenery changes as you drive.'
    if (this.tab === 1) return 'Live adjustments · Free · Saved per car'
    if (this.tab === 2) return 'Fit up to three · Q cycles · 1 / 2 / 3 selects'
    if (this.tab === 3 && this.course === deathCourse)
      return this.fitted.mount
        ? '3 armed rivals · Finish first · Repair at 1 km and 2 km'
        : '3 weapons on loan · Finish first · Repair at 1 km and 2 km'
    if (this.tab === 3)
      return this.course === 2
        ? '12 regions · No traffic or speed cap · Accelerate to start'
        : 'Hold throttle through the lights · Boost on green'
    return 'Fitted → preview. Speed can exceed the rating.'
  }
  part = 0
  level: number
  constructor(
    private career: Career,
    private id: Make,
  ) {
    this.level = this.owned + 1
    this.gun = Math.max(0, this.fitted.mount - 1)
  }
  get kit() {
    return upgrades[this.part]
  }
  get owned() {
    return this.career.level(this.id, this.kit.id)
  }
  get fitted() {
    return this.career.tune(this.id)!
  }
  get preview() {
    return { ...this.fitted, [this.kit.id]: this.level }
  }
  change(action: string, index: number) {
    const c = this.career
    if (action === 'club-scenery') {
      this.choosing = !this.choosing
      return ''
    }
    if (action === 'club-place' || action === 'club-scenery-reset' || action === 'club-mix') {
      this.choosing = false
      this.seed = 0
      if (action === 'club-mix') {
        const i = placeOf(this.current)
        this.start = places[(i + 1 + Math.floor(Math.random() * (places.length - 1))) % places.length]
        this.seed = 1 + Math.floor(Math.random() * 2147483646)
      } else this.start = action === 'club-place' ? places[index] : undefined
      return ''
    }
    this.choosing = false
    if (action === 'club-bench') {
      this.tab = index
      return ''
    }
    if (action === 'club-course') {
      this.course = index
      return ''
    }
    if (action === 'club-gun') {
      this.gun = index
      return ''
    }
    if (action === 'club-detach' && c.detach(this.id, this.gun + 1))
      return !this.fitted.mount && this.fitted.setup === 3
        ? 'Combat auto turret restored'
        : mounts[this.gun].name + ' removed · Refit free'
    if (action === 'club-mount' || action === 'club-power') {
      const w = mounts[this.gun]
      if (c.mount(this.id, this.gun + 1, action === 'club-power'))
        return w.name + ' · Lv ' + this.fitted[w.id] + ' installed'
    }
    if (action === 'club-adjust' || action === 'club-reset') {
      const reset = action === 'club-reset'
      if (c.adjust(this.id, reset ? -1 : Math.floor(index / 2), index % 2 ? 1 : -1))
        return reset ? 'Factory adjustments restored' : 'Live tune saved · Free'
    }
    if (action === 'club-part' && upgrades[index]) {
      this.part = index
      this.level = this.owned + 1
    } else if (action === 'club-step') {
      this.level = Math.max(0, Math.min(this.owned + 1, this.level + Math.sign(index)))
    } else if (action === 'club-stock') this.level = 0
    else if (action === 'club-latest') this.level = this.owned + 1
    else if (action === 'club-ratio' && c.setRatio(this.id, index)) return ratios[index].info + ' · Fitted free'
    else if (action === 'club-install') {
      const bought = this.level === this.owned + 1
      const cost = c.cost(this.id, this.part)
      if (this.level === this.fitted[this.kit.id]) return ''
      if (bought ? c.upgrade(this.id, this.part) : c.fit(this.id, this.part, this.level)) {
        const message =
          this.kit.name +
          ' · ' +
          levelName(this.level) +
          ' fitted' +
          (bought ? '   /   −' + price(cost) : ' for free')
        this.level = this.owned + 1
        return message
      }
    }
    return ''
  }
  private values(data: (string | number)[][]) {
    return (
      '<div class="work-stats">' +
      data
        .map(
          ([label, val, unit]) =>
            '<div><small>' + label + '</small><strong>' + val + '<em>' + unit + '</em></strong></div>',
        )
        .join('') +
      '</div>'
    )
  }
  private arsenal() {
    const t = this.fitted,
      w = mounts[this.gun],
      lv = t[w.id],
      cost = w.base * (lv + 1),
      active = t.mount === this.gun + 1,
      fitted = hasMount(t, this.gun + 1)
    return `<div class="bench-section"><small class="eyeline">${fittedSlots(t).length} / 3 fitted &nbsp; · &nbsp; Active &nbsp; / &nbsp; ${t.mount ? mounts[t.mount - 1].name : t.setup === 3 ? 'Combat auto turret' : 'Empty'}</small>
    ${mounts.map((m, i) => `<button class="bench-row" data-action="club-gun" data-index="${i}" aria-pressed="${this.gun === i}">${icon(['burst', 'bolt', 'aim'][i])}<span>${i + 1} &nbsp; ${m.name}<small>${m.info}</small></span><b>${t.mount === i + 1 ? 'Active · ' : hasMount(t, i + 1) ? 'Fitted · ' : ''}${t[m.id] ? levelName(t[m.id]) : price(m.base)}</b></button>`).join('')}
    <p>Cycle with Q, LB or Swap. Fire with F, RB or Fire. Each weapon cools separately.</p>
    <div class="bench-ops"><button data-action="club-detach" ${!fitted ? 'disabled' : ''}>Remove</button>${lv && !active ? '<button data-action="club-mount">' + (fitted ? 'Select' : 'Fit free') + '</button>' : ''}
    <button class="club-go" data-action="club-power" ${this.career.credits < cost ? 'disabled' : ''}>${lv ? 'Upgrade' : 'Buy &amp; fit'} / ${price(cost)}</button></div>
    <small class="work-hint">${cost > this.career.credits ? 'Need ' + price(cost - this.career.credits) + ' more' : 'Level ' + (lv + 1) + ' · More damage and less heat per shot'}</small></div>`
  }
  private tuning() {
    const t = this.fitted
    return `<div class="bench-section">${adjusters
      .map(({ id, name, left, right }, i) => {
        const val = t[id]
        return `<div class="dial-row"><div>${name}<small>${left} / ${right}</small></div>
      <button data-action="club-adjust" aria-label="Decrease ${name}" data-index="${2 * i}" ${val === 0 ? 'disabled' : ''}>−</button><span><b>${val > 10 ? '+' : ''}${val - 10}</b><i style="--pos:${val * 5}%"></i></span>
      <button data-action="club-adjust" aria-label="Increase ${name}" data-index="${2 * i + 1}" ${val === 20 ? 'disabled' : ''}>+</button></div>`
      })
      .join('')}
    <button data-action="club-reset" class="reset-dials">Reset five adjustments</button></div>`
  }
  private track() {
    if (this.choosing) return this.gallery()
    const combat = this.course === deathCourse
    const zone = this.current
    return `<div class="bench-section courses">${courses
      .map((m, i) => {
        const best = this.career.personalBest(this.id, i === deathCourse ? 5 : i)
        return `<button class="bench-row" data-action="club-course" data-index="${i}" aria-pressed="${this.course === i}">${icon(i === deathCourse ? 'burst' : i === 2 ? 'dash' : 'trophy')}<span>${m.name}<small>${m.distance ? m.label + ' · Win ' + price(m.reward) : 'Endless straight · No traffic'}</small></span><b>Best &nbsp; ${!best ? '—' : m.distance ? seconds(best) : Math.round(best) + ' km/h'}</b></button>`
      })
      .join('')}
    <div class="scenery-row"><button data-action="club-scenery">${this.thumbnail(zone)}<small>Start area</small><strong>${regions[zone].name}</strong>${icon('right')}</button>
    <button data-action="club-mix" aria-label="Shuffle route"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 5h3c6 0 7 14 12 14h3m-4-4 4 4-4 4M3 19h3c6 0 7-14 12-14h3M17 1l4 4-4 4"/></svg>Shuffle</button></div>
    <button class="club-go" data-action="club-run" data-index="${this.course}">${combat ? 'Start Death Race' : courses[this.course].distance ? 'Start drag race' : 'Drive highway'} ${icon('right')}</button></div>`
  }
  compare() {
    const t = this.fitted
    if (this.tab === 1) {
      const v = bench(this.id, t)
      return this.values([
        ['Speed rating', Math.round(v.speed * 6.84), 'km/h'],
        ['0–100', v.sprint.toFixed(2), 's'],
        ['100–0', v.stop.toFixed(1), 'm'],
        ['Boost', (v.duration / 0.275).toFixed(1), 's'],
      ])
    }
    if (this.tab === 2) {
      const w = mounts[this.gun],
        lv = t[w.id]
      return this.values([
        ['Damage · Lv ' + (lv + 1), Math.round(w.damage * (1 + 0.23 * lv)), 'HP'],
        ['Range', w.range, 'm'],
        ['Interval', w.delay.toFixed(2), 's'],
        ['Heat / shot', Math.round((100 * w.heat) / (1 + lv * 0.12)), '%'],
      ])
    }
    if (this.tab === 3) {
      const best = (i: number) => seconds(this.career.personalBest(this.id, i))
      return this.values([
        ['Best 0–100', best(3), ''],
        ['Best 0–200', best(4), ''],
        ['Best quarter', best(0), ''],
        ['Highway peak', Math.round(this.career.personalBest(this.id, 2)) || '—', 'km/h'],
      ])
    }
    const a = bench(this.id, this.fitted),
      b = bench(this.id, this.preview)
    return `<div class="work-stats" aria-label="Fitted and preview performance">${metrics(this.kit.id)
      .map(([label, fn, unit, digits, lower]) => {
        const from = fn(a).toFixed(digits),
          to = fn(b).toFixed(digits)
        return `<div><small>${label}</small><strong>${from} ${from === to ? '' : icon('right') + '<b class="' + (+to > +from !== !!lower ? 'better' : 'worse') + '">' + to + '</b>'}<em>${unit}</em></strong></div>`
      })
      .join('')}</div>`
  }
  panel() {
    return (
      `<div class="bench-header"><small class="eyeline">${catalog[this.id].name}</small><div>${['Parts', 'Fine tune', 'Weapons', 'Track'].map((name, i) => `<button data-action="club-bench" data-index="${i}" aria-pressed="${this.tab === i}">${name}</button>`).join('')}<button data-action="club-workshop">${icon('back')} Done</button></div></div>` +
      (this.tab === 1
        ? this.tuning()
        : this.tab === 2
          ? this.arsenal()
          : this.tab === 3
            ? this.track()
            : this.parts())
    )
  }
  private parts() {
    const cost = this.career.cost(this.id, this.part)
    const buying = this.level === this.owned + 1,
      same = this.fitted[this.kit.id] === this.level,
      missing = cost - this.career.credits
    const label = same
      ? 'Fitted'
      : buying
        ? 'Buy &amp; fit &nbsp; / &nbsp; ' + price(cost)
        : 'Fit ' + levelName(this.level) + ' &nbsp; / &nbsp; Free'
    const order: Part[] = ['engine', 'turbo', 'gears', 'flywheel', 'aero', 'nitro', 'tires', 'brakes', 'armor']
    return `
    <div class="work-grid">${order
      .map((key) => {
        const i = upgrades.findIndex((p) => p.id === key)
        return `<button data-action="club-part" data-index="${i}" aria-pressed="${this.part === i}">${symbol(key)}<span>${upgrades[i].name}<small>${levelName(this.fitted[key])}</small></span></button>`
      })
      .join('')}</div>
    <div class="work-ratio" role="group" aria-label="Final drive"><span>Final drive</span>${ratios.map((r, i) => `<button data-action="club-ratio" data-index="${i}" title="${r.info}" aria-pressed="${this.fitted.ratio === i}">${r.name}</button>`).join('')}</div>
    <div class="work-detail"><div><strong>${this.kit.name}</strong><small>Owned &nbsp; ${levelName(this.owned)}</small></div><p>${this.kit.info} per level</p></div>
    <div class="work-level">
      <button data-action="club-stock" ${!this.level ? 'disabled' : ''}>Stock</button>
      <button data-action="club-step" data-index="-1" aria-label="Lower level" ${!this.level ? 'disabled' : ''}>−</button>
      <output aria-live="polite">${levelName(this.level)}</output>
      <button data-action="club-step" data-index="1" aria-label="Higher level" ${buying ? 'disabled' : ''}>+</button>
      <button data-action="club-latest" ${buying ? 'disabled' : ''}>New</button>
    </div>
    <button class="club-go" data-action="club-install" ${same || (buying && missing > 0) ? 'disabled' : ''}>${label}</button>
    <small class="work-hint">${buying && missing > 0 ? 'Need ' + price(missing) + ' more' : buying ? 'Next level · No level limit' : same ? 'Currently installed' : 'Already owned · No charge'}</small>`
  }
}
