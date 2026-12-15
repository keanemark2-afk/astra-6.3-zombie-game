import type { Options } from './content'
import type { Game, Input } from './game'
import type { Mode } from './interface'
import { clamp, mod } from './math'

// The browser's standard layout maps the same controls on Xbox and PlayStation pads.
const [A, B, X, Y, LB, RB, LT, RT, VIEW, START, L3, R3, UP, DOWN, LEFT, RIGHT] = Array.from(
  { length: 16 },
  (_, i) => i,
)
type Action = (name: string, index?: number) => void

function stick(x = 0, y = 0, curve = 1) {
  const d = Math.hypot(x, y)
  if (d <= 0.17) return [0, 0]
  const scale = Math.pow(Math.min(1, (d - 0.17) / 0.83), curve) / d
  return [x * scale, y * scale]
}
function adjust(field: HTMLInputElement | HTMLSelectElement, step: number) {
  if (field instanceof HTMLSelectElement) {
    field.selectedIndex = (field.selectedIndex + step + field.options.length) % field.options.length
  } else if (field.type === 'checkbox') {
    field.click()
    return
  } else {
    const amount = Number(field.step) * (field.step === '0.01' ? 5 : 1)
    field.value = String(clamp(Number(field.value) + step * amount, Number(field.min), Number(field.max)))
  }
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

export class Controller {
  active = false
  private enabled = !!navigator.getGamepads
  private held: boolean[] = []
  private repeatAt = 0
  private direction = 0
  private move = [0, 0]
  private look = [0, 0]
  private sprint = false
  private dash = false
  private reload = false
  private mode?: Mode
  constructor(
    private prefs: Options,
    private act: Action,
    private changed: () => void,
  ) {
    const release = () => this.activate(false)
    for (const name of ['keydown', 'pointerdown', 'wheel']) window.addEventListener(name, release, true)
    window.addEventListener('mousemove', (e) => {
      if (this.active && (e.movementX || e.movementY)) release()
    })
  }
  private activate(state: boolean) {
    if (this.active === state) return
    this.active = state
    this.reset()
    document.body.classList.toggle('using-pad', state)
    this.changed()
  }
  reset() {
    this.sprint = this.dash = this.reload = false
    this.mode = undefined
  }
  private focus(mode: Mode) {
    const selector =
      mode === 'settings'
        ? '.setting :enabled,footer button'
        : mode === 'help'
          ? 'footer button'
          : mode === 'error'
            ? 'button'
            : 'nav button,.weapon,.perks button'
    const items = Array.from(document.querySelectorAll<HTMLElement>('#screen ' + selector))
    if (!items.length) return
    const focused = items.findIndex((el) => el === document.activeElement)
    const selected = mode === 'arsenal' ? items.findIndex((el) => el.ariaPressed === 'true') : 0
    const index = focused >= 0 ? focused : Math.max(0, selected)
    items[index].focus()
    return { items, index, current: items[index] }
  }
  private menu(mode: Mode, dx: number, dy: number, ok: boolean, back: boolean) {
    if (back) {
      if (mode === 'draft') this.act('break')
      if (mode === 'pause') this.act('resume')
      if (mode === 'lost' || mode === 'won') this.act('home')
      if (mode === 'arsenal' || mode === 'settings' || mode === 'help') this.act('back')
      return
    }
    const nav = this.focus(mode)
    if (!nav) return
    const { current, items, index } = nav
    if (mode === 'help' && dy) {
      document.querySelector('.panelscroll')?.scrollBy(0, dy * 72)
      return
    }
    if (mode === 'home' && dx) {
      this.act('map')
      return
    }
    if ((dx || ok) && (current instanceof HTMLInputElement || current instanceof HTMLSelectElement)) {
      adjust(current, dx || 1)
      return
    }
    if (ok) {
      if (mode === 'arsenal') this.act('confirm')
      else current.click()
    } else if (dx || dy) {
      const stride = mode === 'arsenal' && items.length > 3 ? 3 : 1
      const next = mod(index + dx + dy * stride, items.length)
      items[next].focus()
      if (mode === 'arsenal') this.act('gun', Number(items[next].dataset.index))
    }
  }
  update(now: number, mode: Mode) {
    if (!this.enabled || document.hidden || !document.hasFocus()) return
    let pad: Gamepad | null | undefined
    try {
      pad = Array.from(navigator.getGamepads()).find((p) => p?.connected && p.mapping === 'standard')
    } catch {
      this.enabled = false
    }
    if (!pad) {
      if (this.active && mode === 'play') this.act('pause')
      this.activate(false)
      this.held = []
      return
    }
    const buttons = pad.buttons.map((b) => b.pressed || b.value > 0.25)
    const was = this.held
    this.held = buttons
    const press = (i: number) => buttons[i] && !was[i]
    this.move = stick(pad.axes[0], pad.axes[1])
    this.look = stick(pad.axes[2], pad.axes[3], 1.65)
    const [x, y] = this.move
    if (!this.active) {
      if (
        !buttons.some((_, i) => press(i)) &&
        Math.max(Math.abs(x), Math.abs(y), ...this.look.map(Math.abs)) < 0.32
      )
        return
      this.activate(true)
    }
    const transition = this.mode !== mode
    this.mode = mode
    if (mode === 'play') {
      if (press(START)) {
        this.act('pause')
        return
      }
      if (press(VIEW) || press(UP) || press(DOWN)) {
        this.act('arsenal')
        return
      }
      if (press(R3)) this.act('ready')
      if (press(Y)) this.act('previous')
      if (press(LB) || press(LEFT)) this.act('back')
      if (press(RB) || press(RIGHT)) this.act('next')
      if (press(L3)) this.sprint = !this.sprint
      if (!x && !y) this.sprint = false
      this.dash ||= press(A)
      this.reload ||= press(X)
      return
    }
    if (transition) this.focus(mode)
    if (mode === 'arsenal' && press(X) && document.querySelector('[data-action=sell]')) {
      this.act('sell')
      return
    }
    if (press(START) && (mode === 'pause' || mode === 'home')) {
      this.act(mode === 'home' ? 'start' : 'resume')
      return
    }
    let dx = Number(buttons[RIGHT] || x > 0.56) - Number(buttons[LEFT] || x < -0.56)
    let dy = Number(buttons[DOWN] || y > 0.56) - Number(buttons[UP] || y < -0.56)
    if (dx && dy) {
      if (Math.abs(x) > Math.abs(y)) dy = 0
      else dx = 0
    }
    const dir = dx + dy * 2
    const fresh = dir !== this.direction
    this.direction = dir
    // An Up press can open the arsenal. Do not also move its selection on entry.
    const repeat =
      dir && (fresh || now >= this.repeatAt) && (!transition || [UP, DOWN, LEFT, RIGHT].some(press))
    if (repeat || transition) this.repeatAt = now + (fresh || transition ? 340 : 135)
    if (press(A) || press(B) || repeat) this.menu(mode, repeat ? dx : 0, repeat ? dy : 0, press(A), press(B))
  }
  poll(g: Game, cmd: Input, dt: number) {
    if (!this.active) return
    cmd.strafe += this.move[0]
    cmd.forward -= this.move[1]
    const k = dt * this.prefs.sensitivity
    g.look(this.look[0] * k * 3.85, this.look[1] * k * (this.prefs.invert ? -2.69 : 2.69))
    cmd.sprint ||= this.sprint || this.held[B]
    cmd.fire ||= this.held[RT]
    cmd.aim ||= this.held[LT]
    cmd.reload ||= this.reload
    if (this.dash && g.canUse) cmd.interact = true
    else cmd.dash ||= this.dash
    this.dash = this.reload = false
  }
}
