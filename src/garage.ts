import {
  catalog,
  isExotic,
  premium,
  newTune,
  showroom,
  stats,
  upgrades,
  paintOptions,
  type Make,
  type Tune,
} from './collection'
import type { Career } from './career'
import type { Game } from './game'
import { jobs, races } from './jobs'
import { icon } from './identity'
import { Showroom } from './showroom'
import { mod } from './math'
import type { WebGLRenderer } from 'three'
import './garage.css'

export type ClubPage = 'garage' | 'dealer' | 'jobs'
const tabs: ClubPage[] = ['garage', 'dealer', 'jobs']
const labels = ['My garage', 'Car shop', 'Races & jobs']
const fmt = (n: number) => n.toLocaleString('en-US') + ' CR'
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
const flag = (test: boolean) => ' aria-pressed="' + test + '"'
const title = (id: Make) => catalog[id].name
const offer = (action: string, text: string, locked = false) =>
  '<button class="club-go" data-action="' +
  action +
  '" ' +
  (locked ? 'disabled' : '') +
  '>' +
  text +
  '</button>'
const titles = (name: string) => [name.split(' ')[0], name.slice(name.indexOf(' ') + 1)]
function graph(id: Make, t: Tune) {
  const s = stats(id, t)
  const bars: [string, string, number][] = [
    ['Top speed', Math.round(s.speed * 1.9 * 3.6) + ' km/h', s.speed / 53],
    ['Launch', s.thrust.toFixed(1), s.thrust / 32],
    ['Handling', s.turn.toFixed(2), s.turn / 3.55],
    ['Boost', (s.duration / 0.275).toFixed(1) + ' s', s.duration / 1.75],
    ['Impact', s.mass.toFixed(2) + '×', s.mass / 3.23],
  ]
  return (
    '<div class="specs">' +
    bars
      .map(
        ([name, value, ratio]) =>
          '<div><b>' +
          name +
          '</b><span>' +
          value +
          '</span><i><em style="width:' +
          Math.round(ratio * 100) +
          '%"></em></i></div>',
      )
      .join('') +
    '</div>'
  )
}
function raceInfo(i: number, career: Career) {
  const event = jobs[i]
  if (!('length' in event)) return '<p>' + event.info + '</p>'
  const best = career.record(i)
  return (
    '<div class="purse"><span>' +
    event.length +
    ' m</span><span>' +
    event.limit +
    ' sec</span><span>' +
    (best ? best.toFixed(2) + 's PB' : '3 cars') +
    '</span></div>' +
    '<p>Start on the Route 9 grid. Beat ' +
    event.cars.map((id) => title(id)).join(' and ') +
    '. Stay on the asphalt.</p>' +
    '<p class="race-rule">' +
    (i === 1 ? 'You need 4 of the 7 gates to finish. ' : '') +
    'Aqua gates refill boost and add 15 CR each at the finish. Second and third also pay.</p>'
  )
}
export class GarageMenu {
  page: ClubPage = 'garage'
  id: Make = 'car'
  job = 0
  message = ''
  private stage?: Showroom
  private game?: Game
  private dragging?: { x: number; y: number }
  private frame?: HTMLElement
  private lastPage?: ClubPage
  private swatch = 0
  constructor(
    private root: HTMLElement,
    private career: Career,
  ) {}
  open(page: ClubPage, g?: Game) {
    this.game = g
    const repair = g?.atGarage && g.inBayCar?.damage.wear
    if (g?.atGarage) g.checkIn()
    this.id = page === 'dealer' ? 'f40' : (g?.world?.order ?? this.career.active)
    const job = g?.world?.job
    this.job = job?.kind === 'race' ? job.index : job?.kind === 'delivery' ? 3 : job?.kind === 'hunt' ? 4 : 0
    this.page = page
    this.message = repair ? 'Repairs complete. Boost refilled. No charge.' : ''
    this.lastPage = undefined
    this.swatch = 0
    this.stage ??= new Showroom()
    this.render()
  }
  draw(renderer: WebGLRenderer, dt: number, motion: boolean, stick?: number[]) {
    if (!this.frame) return
    const text = this.root.querySelector('.club-orbit span')
    const hint = stick ? 'R   Rotate     LB / RB   Browse' : 'Drag to rotate'
    if (text && text.textContent !== hint) text.textContent = hint
    if (stick && (stick[0] || stick[1])) this.stage!.orbit(stick[0] * dt * 420, stick[1] * dt * 200)
    this.stage!.render(renderer, this.frame.getBoundingClientRect(), dt, motion && !this.dragging)
  }
  get list(): Make[] {
    return this.page === 'dealer' ? premium : this.career.owned
  }
  private get tune() {
    return this.career.tune(this.id) ?? { ...newTune(), paint: this.swatch }
  }
  change(action: string, index: number) {
    const c = this.career,
      g = this.game
    this.message = ''
    switch (action) {
      case 'club-tab':
        this.page = tabs[index]
        if (this.page === 'dealer' && !isExotic(this.id)) this.id = 'f40'
        if (this.page !== 'dealer' && !c.owns(this.id)) this.id = c.active
        this.swatch = 0
        break
      case 'club-prev':
      case 'club-next':
        index = mod(
          (this.page === 'jobs' ? this.job : this.list.indexOf(this.id)) + (action === 'club-prev' ? -1 : 1),
          this.page === 'jobs' ? jobs.length : this.list.length,
        )
        if (this.page === 'jobs') this.job = index
        else this.id = this.list[index]
        this.swatch = 0
        break
      case 'club-pick':
        if (this.page === 'jobs') this.job = index
        else this.id = this.list[index]
        this.swatch = 0
        break
      case 'club-paint':
        if (c.owns(this.id)) {
          c.respray(this.id, index)
          g?.updateTune(this.id)
        } else this.swatch = index
        break
      case 'club-buy':
        if (c.buy(this.id)) {
          c.respray(this.id, this.swatch)
          this.page = 'garage'
          this.message = title(this.id) + ' added to your garage'
        }
        break
      case 'club-kit': {
        const cost = c.cost(this.id, index)
        if (c.upgrade(this.id, index)) {
          g?.updateTune(this.id)
          this.message = upgrades[index].name + ' installed   /   −' + fmt(cost)
        }
        break
      }
      case 'club-cancel':
        g?.finishJob()
        this.message = 'Job cancelled'
        break
    }
    this.render()
  }
  private swatches() {
    const selected = this.tune.paint
    return (
      '<div class="spray"><span>Paint &nbsp; / &nbsp; ' +
      paintOptions[selected][0] +
      '</span><div>' +
      paintOptions
        .map(
          ([name, color], i) =>
            '<button data-action="club-paint" aria-label="' +
            name +
            '" title="' +
            name +
            '" data-index="' +
            i +
            '"' +
            flag(selected === i) +
            ' style="--paint:' +
            hex(color) +
            '"></button>',
        )
        .join('') +
      '</div></div>'
    )
  }
  private upgrades() {
    const id = this.id,
      c = this.career,
      t = this.tune
    return (
      '<div class="kits">' +
      upgrades
        .map(({ name, info, id: key }, i) => {
          const price = c.cost(id, i)
          return (
            '<button data-action="club-kit" data-index="' +
            i +
            '" ' +
            (!price || price > c.credits ? 'disabled' : '') +
            '><div><strong>' +
            name +
            '<i>' +
            [1, 2, 3].map((n) => '<b class="' + (t[key] >= n ? 'lit' : '') + '"></b>').join('') +
            '</i></strong><small>' +
            info +
            '</small></div><em>' +
            (price ? fmt(price) : 'Max') +
            '</em></button>'
          )
        })
        .join('') +
      '</div>'
    )
  }
  private details() {
    const id = this.id,
      c = this.career,
      g = this.game
    const [brand, name] = titles(title(id))
    const tune = this.tune
    const active = g?.world?.job
    if (this.page === 'jobs') {
      const j = jobs[this.job]
      const needCar = !!g && !g.vehicle && this.job <= races.length
      const occupied = !!active
      return (
        '<small class="eyeline">' +
        j.title +
        ' &nbsp; / &nbsp; ' +
        (occupied ? 'Job in progress' : 'Open world') +
        '</small>' +
        '<h2>' +
        j.name +
        '</h2><div class="payout">+' +
        fmt(j.prize) +
        '</div>' +
        raceInfo(this.job, c) +
        '<div class="club-cta">' +
        (occupied
          ? offer('club-return', 'Resume job') +
            '<button class="abandon" data-action="club-cancel">Abandon current job</button>'
          : offer(
              'club-start',
              !g
                ? this.job === 4
                  ? 'Start bounty'
                  : 'Drive & start'
                : needCar
                  ? 'Get in a car to start'
                  : this.job < 3
                    ? 'Go to start grid'
                    : 'Take job',
              needCar,
            )) +
        '</div>'
      )
    }
    const owned = c.owns(id),
      dealer = this.page === 'dealer',
      price = isExotic(id) ? showroom[id].price : 0
    const canDrive = !g || g.atGarage
    const tag = isExotic(id) ? showroom[id].note : id === 'car' ? 'Starter coupe' : 'Salvaged'
    const heading =
      '<small class="eyeline">' + brand + ' &nbsp; / &nbsp; ' + tag + '</small><h2>' + name + '</h2>'
    if (dealer)
      return (
        heading +
        graph(id, tune) +
        this.swatches() +
        '<div class="club-cta">' +
        (owned
          ? offer('club-tune', 'View in garage')
          : offer('club-buy', 'Buy &nbsp; / &nbsp; ' + fmt(price), c.credits < price) +
            (c.credits < price
              ? '<button data-action="club-tab" data-index="2" class="earn">Earn ' +
                fmt(price - c.credits) +
                ' more ' +
                icon('right') +
                '</button>'
              : '')) +
        '</div>'
      )
    const spec = stats(id, tune)
    return (
      heading +
      '<div class="purse"><span>' +
      Math.round(spec.speed * 6.84) +
      ' km/h</span><span>' +
      (spec.duration / 0.275).toFixed(1) +
      's boost</span><span>' +
      spec.mass.toFixed(2) +
      '× hit</span></div>' +
      this.upgrades() +
      this.swatches() +
      '<div class="club-cta">' +
      (canDrive
        ? offer('club-drive', g ? 'Drive out' : 'Drive in open world')
        : offer('club-route', active ? 'Finish job to collect' : 'Route to garage', !!active)) +
      (g?.canTow
        ? '<button data-action="club-tow" class="abandon">Tow & repair current car · Free</button>'
        : '') +
      (g?.atGarage && g.vehicle
        ? '<button data-action="club-park" class="abandon">Park & leave on foot</button>'
        : '') +
      '</div>'
    )
  }
  private cards() {
    const list = this.list,
      c = this.career,
      job = this.page === 'jobs'
    const items = job ? jobs : list
    return (
      '<div class="club-cards">' +
      items
        .map((_, i) => {
          const id = list[i],
            j = jobs[i]
          const name = job ? j.name : title(id)
          const note = job
            ? j.title
            : c.owns(id)
              ? c.active === id
                ? 'Active'
                : 'Owned'
              : isExotic(id)
                ? fmt(showroom[id].price)
                : ''
          return (
            '<button data-action="club-pick" data-index="' +
            i +
            '" aria-label="' +
            name +
            '"' +
            flag(job ? i === this.job : id === this.id) +
            '><small>' +
            String(i + 1).padStart(2, '0') +
            ' &nbsp; / &nbsp; ' +
            note +
            '</small><strong>' +
            name +
            '</strong></button>'
          )
        })
        .join('') +
      '</div>'
    )
  }
  render() {
    const c = this.career,
      g = this.game
    const old = this.root.querySelector<HTMLElement>('.club-cards')
    const scroll = old && this.lastPage === this.page ? old.scrollLeft : 0
    const focus = document.activeElement as HTMLElement
    const keep = focus?.dataset.action,
      idx = focus?.dataset.index
    const car = this.page === 'jobs' ? g?.vehicle : undefined
    const current =
      this.page === 'garage' && g?.vehicle?.kind === this.id && g.vehicle.personal ? g.vehicle : car
    const condition = current?.damage.wear ? '   /   Body ' + current.damage.condition + '%' : ''
    const info = !c.saved
      ? 'Browser storage unavailable. This collection lasts until reload.'
      : this.message ||
        (this.page === 'jobs'
          ? 'Zombies pay 13+ CR. Pass close for 12 CR or finish a drift for up to 60 CR.'
          : this.page === 'dealer'
            ? 'Purchases and upgrades stay in this browser.'
            : g?.world?.job
              ? 'Finish or abandon the active job to use the tow truck.'
              : g?.canTow && g.vehicle?.damage.wear
                ? 'Tow ' + g.vehicle.model.name + ' for a free repair or drive into the garage.'
                : g && !g.atGarage
                  ? 'Route to the garage for assisted braking. Stop for a free tow.'
                  : 'Bring street cars into either garage to keep them.')
    this.root.innerHTML =
      '<main class="club ' +
      this.page +
      '"><div class="club-top"><div class="club-title">' +
      icon('burst') +
      'Motor club</div>' +
      '<nav>' +
      labels
        .map(
          (label, i) =>
            '<button data-action="club-tab" data-index="' +
            i +
            '"' +
            flag(this.page === tabs[i]) +
            '>' +
            label +
            '</button>',
        )
        .join('') +
      '</nav><div class="club-money">' +
      fmt(c.credits) +
      '</div><button data-action="club-return" aria-label="Close garage">' +
      icon('cross') +
      '</button></div>' +
      '<div class="club-view" aria-label="Drag to rotate the vehicle"></div>' +
      '<div class="club-tag">' +
      (this.page === 'jobs'
        ? (g?.vehicle?.model.name ?? title(c.active))
        : this.page === 'garage'
          ? c.owned.length + ' / 17 collected'
          : 'Showroom   /   10 cars') +
      condition +
      '</div>' +
      '<div class="club-orbit">' +
      icon('swap') +
      ' <span>Drag to rotate</span></div>' +
      '<aside>' +
      this.details() +
      '</aside>' +
      '<div class="club-foot"><button data-action="club-prev" aria-label="Previous">' +
      icon('left') +
      '</button>' +
      this.cards() +
      '<button data-action="club-next" aria-label="Next">' +
      icon('right') +
      '</button></div>' +
      '<div class="club-tip" role="status">' +
      info +
      '</div></main>'
    const frame = (this.frame = this.root.querySelector<HTMLElement>('.club-view')!)
    this.dragging = undefined
    frame.onpointerdown = (e) => {
      frame.setPointerCapture(e.pointerId)
      this.dragging = { x: e.clientX, y: e.clientY }
    }
    frame.onpointermove = (e) => {
      const d = this.dragging
      if (!d) return
      this.stage!.orbit(e.clientX - d.x, e.clientY - d.y)
      d.x = e.clientX
      d.y = e.clientY
    }
    frame.onlostpointercapture = () => {
      this.dragging = undefined
    }
    const cards = this.root.querySelector<HTMLElement>('.club-cards')!
    cards.scrollLeft = scroll
    cards.onwheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        cards.scrollLeft += e.deltaY
        e.preventDefault()
      }
    }
    const selectedCard = cards.querySelector<HTMLElement>('[aria-pressed=true]')!
    selectedCard.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const ref = keep
      ? this.root.querySelector<HTMLButtonElement>(
          '[data-action="' + keep + '"]' + (idx ? '[data-index="' + idx + '"]' : ''),
        )
      : null
    if (keep?.startsWith('club-') && ref && !ref.disabled) ref.focus({ preventScroll: true })
    this.lastPage = this.page
    this.stage!.select(car?.kind ?? this.id, car?.tune ?? this.tune, current?.damage)
  }
}
