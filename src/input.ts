import { CODES, type Options } from './content'
import { type Game, head, idle } from './game'
import { clamp, dist, mod } from './math'
import { find } from './interface'
import type { Controller } from './controller'

type TickAction =
  | 'club-open'
  | 'jobs'
  | 'ready'
  | 'pause'
  | 'arsenal'
  | 'previous'
  | 'next'
  | 'back'
  | 'lights'
  | 'mute'
  | 'screen'
export class Controls {
  touch = navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches
  drag = false
  private aiming = false
  private zoomed = false
  private tappedAim = false
  private shooting = false
  private tapped = false
  private pendingDash = false
  private punch = false
  private kick = false
  private horn = false
  private boost = false
  private pendingInteract = false
  private pendingReload = false
  private keys = new Set<string>()
  private stick = { x: 0, y: 0 }
  private fingers = new Map<number, { action: string; x: number; y: number }>()
  private stickZone = find('.stick')
  private stickBase = find('.track')
  private knob = find('.track span')
  private locked = false
  private lastWheel = -1000
  constructor(
    private canvas: () => HTMLCanvasElement,
    private prefs: Options,
    private current: () => Game | undefined,
    private onAction: (s: TickAction) => void,
    private controller: Controller,
  ) {
    const game = this.current
    document.addEventListener('pointerlockchange', () => {
      const had = this.locked
      this.locked = document.pointerLockElement === this.canvas()
      if (this.locked) {
        this.drag = false
        if (!game()) document.exitPointerLock()
      } else if (had && game() && !this.touch) this.onAction('pause')
    })
    document.addEventListener('pointerlockerror', () => {
      this.drag = true
    })
    window.addEventListener('contextmenu', (e) => {
      if (game()) e.preventDefault()
    })
    document.addEventListener('mousedown', (e) => {
      if (!game() || this.touch) return
      if (e.button === 0) this.shooting = this.tapped = true
      if (e.button === 2) this.aiming = this.tappedAim = true
      if (e.button === 1) this.onAction('previous')
      if (!this.locked) this.capture()
    })
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.shooting = false
      if (e.button === 2) this.aiming = false
    })
    document.addEventListener('mousemove', (e) => {
      const g = game()
      if (!g || this.touch || (!this.locked && !e.buttons)) return
      if (Math.abs(e.movementX) > 650 || Math.abs(e.movementY) > 650) return
      this.look(g, e.movementX, e.movementY, 0.00225)
    })
    window.addEventListener(
      'wheel',
      (e) => {
        if (!game()) return
        e.preventDefault()
        if (performance.now() - this.lastWheel > 144 && Math.abs(e.deltaY) > 1.1) {
          this.lastWheel = performance.now()
          const g = game()
          if (g?.vehicle?.tune.mount) g.switchMount(e.deltaY > 0 ? 0 : -1)
          else this.onAction(e.deltaY > 0 ? 'next' : 'back')
        }
      },
      { passive: false },
    )
    window.addEventListener('keydown', (e) => {
      const g = game()
      if (!g || e.ctrlKey || e.metaKey || e.altKey) return
      if (
        ['Tab', 'Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(
          e.code,
        )
      )
        e.preventDefault()
      this.keys.add(e.code)
      if (e.repeat) return
      if (e.code === 'KeyT' && !g.vehicle) g.toggleView()
      if (e.code === 'KeyU') g.toggleFists()
      if (e.code === 'KeyX') this.punch = true
      if (e.code === 'KeyK') this.kick = true
      if (e.code === 'KeyV' && g.vehicle) {
        g.cockpit = !g.cockpit
        return
      }
      const slot = CODES.indexOf(e.code)
      if (g.vehicle?.tune.mount && (e.code === 'KeyQ' || (slot >= 0 && slot < 3))) {
        g.switchMount(e.code === 'KeyQ' ? 0 : slot + 1)
        return
      }
      if (slot >= 0) g.equip(slot)
      if (e.code === 'KeyC') g.cycleMelee()
      if (e.code === 'KeyQ') this.onAction('previous')
      if ((g.world || g.strip) && (e.code === 'KeyG' || e.code === 'KeyJ')) {
        this.onAction(e.code === 'KeyG' ? 'club-open' : 'jobs')
        return
      }
      if (e.code === 'KeyR') this.pendingReload = true
      if (e.code === 'KeyF') this.tapped = true
      if (e.code === 'KeyH') this.horn = true
      if (e.code === 'KeyL') this.onAction('lights')
      if (e.code === 'Space') this.pendingDash = true
      if (e.code === 'KeyE' && !g.atShop) this.pendingInteract = true
      if (e.code === 'KeyP' || e.code === 'Escape') this.onAction('pause')
      if (e.code === 'KeyN' || e.code === 'Enter') this.onAction('ready')
      if (e.code === 'Tab' || e.code === 'KeyB' || (e.code === 'KeyE' && g.atShop)) this.onAction('arsenal')
      if (e.code === 'KeyM') this.onAction('mute')
      if (e.code === 'F11') {
        e.preventDefault()
        this.onAction('screen')
      }
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (game()) this.onAction('pause')
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game()) this.onAction('pause')
    })
    window.addEventListener(
      'pointerdown',
      (e) => {
        // Hybrid browsers may report a fine primary pointer while launching
        // with a finger. Choose controls on the menu tap, before the first frame.
        if (!game()) {
          if (e.pointerType === 'touch' || e.pointerType === 'mouse') this.touch = e.pointerType === 'touch'
          return
        }
        if (e.pointerType === 'mouse' && this.touch) {
          this.release()
          this.touch = false
          find('#touch').hidden = true
        }
        if (e.pointerType !== 'touch') return
        if (!this.touch) {
          this.touch = true
          find('#touch').hidden = false
        }
        e.preventDefault()
        const target = e.target as HTMLElement,
          btn = target.closest<HTMLElement>('button')
        const action = btn?.dataset.input ?? (this.stickZone.contains(target) ? 'move' : 'look')
        if (action === 'club-open' || action === 'arsenal' || action === 'pause' || action === 'ready') {
          this.onAction(action)
          return
        }
        this.fingers.set(e.pointerId, { action, x: e.clientX, y: e.clientY })
        if (action === 'jump') {
          if (game()?.canUse) this.pendingInteract = true
          else this.pendingDash = true
        }
        if (action === 'fists') game()?.toggleFists()
        if (action === 'melee') game()?.cycleMelee()
        if (action === 'boost') this.boost = true
        if (action === 'horn') this.horn = true
        if (action === 'camera') {
          const g = game()
          g?.toggleView()
        }
        if (action === 'reload') this.pendingReload = true
        if (action === 'fire') this.shooting = this.tapped = true
        if (action === 'switch') {
          if (game()?.vehicle?.tune.mount) game()?.switchMount()
          else this.onAction('next')
        }
        if (action === 'zoom') {
          if (game()?.vehicle || game()?.melee || game()?.unarmed) this.aiming = this.tappedAim = true
          else {
            this.zoomed = !this.zoomed
            btn?.classList.toggle('on', this.zoomed)
          }
        }
        if (action === 'move') {
          const b = this.stickZone.getBoundingClientRect()
          this.stickBase.style.left = e.clientX - b.left - this.stickBase.offsetWidth / 2 + 'px'
          this.stickBase.style.bottom = b.bottom - e.clientY - this.stickBase.offsetWidth / 2 + 'px'
        }
      },
      { passive: false },
    )
    window.addEventListener(
      'pointermove',
      (e) => {
        const g = game()
        const pt = this.fingers.get(e.pointerId)
        if (!g || !pt) return
        e.preventDefault()
        const x = e.clientX - pt.x,
          y = e.clientY - pt.y
        if (pt.action === 'move') {
          const k = Math.max(this.stickBase.offsetWidth * 0.44, Math.hypot(x, y))
          this.stick.x = x / k
          this.stick.y = y / k
          this.knob.style.transform = 'translate(' + (100 * x) / k + '%,' + (100 * y) / k + '%)'
        }
        if (pt.action === 'look' || pt.action === 'fire') {
          this.look(g, x, y, 3.75 / Math.max(innerWidth, innerHeight))
          pt.x = e.clientX
          pt.y = e.clientY
        }
      },
      { passive: false },
    )
    const up = (e: PointerEvent) => {
      const pt = this.fingers.get(e.pointerId)
      if (pt?.action === 'fire') this.shooting = false
      if (pt?.action === 'boost') this.boost = false
      if (pt?.action === 'zoom') this.aiming = false
      if (pt?.action === 'move') this.centerStick()
      this.fingers.delete(e.pointerId)
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  private centerStick() {
    this.stick.x = this.stick.y = 0
    this.knob.style.transform = ''
    this.stickBase.style.left = ''
    this.stickBase.style.bottom = ''
  }
  private look(g: Game, dx: number, dy: number, k: number) {
    const speed = k * this.prefs.sensitivity
    g.look(speed * dx, (this.prefs.invert ? -1 : 1) * speed * dy)
  }
  capture() {
    if (this.touch || this.locked || this.controller.active) return
    const canvas = this.canvas()
    if (!canvas.requestPointerLock) {
      this.drag = true
      return
    }
    try {
      const promise = canvas.requestPointerLock()
      promise?.catch(() => {
        this.drag = true
      })
    } catch {
      this.drag = true
    }
  }
  release() {
    this.punch = this.kick = false
    this.controller.reset()
    this.keys.clear()
    this.fingers.clear()
    this.centerStick()
    this.pendingDash =
      this.boost =
      this.horn =
      this.pendingInteract =
      this.pendingReload =
      this.aiming =
      this.zoomed =
      this.tappedAim =
      this.shooting =
      this.tapped =
        false
    find('.zoom')?.classList.remove('on')
    if (document.pointerLockElement === this.canvas()) document.exitPointerLock()
    this.locked = false
  }
  private assist(g: Game, dt: number) {
    const o = g.eye,
      p = g.player
    let dx = 0,
      dy = 0,
      best = 0.207
    for (const z of g.enemies) {
      if (z.hp <= 0) continue
      const h = head(z),
        d = dist(o, h),
        x = mod(Math.atan2(o.x - h.x, o.z - h.z) - p.yaw + Math.PI, Math.PI * 2) - Math.PI
      const y = Math.atan2(h.y - 0.205 - o.y, d) - p.pitch
      const angle = Math.hypot(x, y)
      if (angle < best && g.arena.visible(o, h)) {
        best = angle
        dx = x
        dy = y
      }
    }
    p.yaw += dx * dt * 5.35
    p.pitch = clamp(p.pitch + dy * dt * 6, -1.4, 1.4)
  }
  poll(g: Game, dt: number) {
    const down = (s: string) => Number(this.keys.has(s))
    const cmd = idle()
    if (this.keys.size) {
      cmd.forward = down('KeyW') - down('KeyS')
      cmd.strafe = down('KeyD') - down('KeyA')
      const delta = dt * 1.97
      g.look(
        (down('ArrowRight') - down('ArrowLeft')) * delta,
        (down('ArrowDown') - down('ArrowUp')) * delta * 0.68,
      )
    }
    if (g.race && !cmd.strafe) cmd.strafe = down('ArrowRight') - down('ArrowLeft')
    cmd.forward -= this.stick.y
    cmd.strafe += this.stick.x
    cmd.sprint =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.91
    cmd.dash = this.pendingDash
    cmd.interact = this.pendingInteract
    cmd.reload = this.pendingReload
    cmd.fire = this.shooting || this.tapped || this.keys.has('KeyF')
    cmd.punch = this.punch || this.keys.has('KeyX')
    cmd.kick = this.kick || this.keys.has('KeyK')
    this.punch = this.kick = false
    cmd.brake =
      this.keys.has('Space') ||
      (this.touch && !!g.vehicle && (!g.vehicle.tune.mount || (!!g.strip && !g.strip.death)) && cmd.fire) ||
      (this.touch && [...this.fingers.values()].some((f) => f.action === 'handbrake'))
    cmd.boost = this.boost || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    cmd.horn = this.horn
    this.horn = false
    if (this.zoomed && (g.vehicle || g.melee || g.unarmed)) {
      this.zoomed = false
      find('.zoom')?.classList.remove('on')
    }
    cmd.aim = this.aiming || this.tappedAim || this.zoomed || this.keys.has('KeyZ')
    this.tapped = this.tappedAim = this.pendingDash = this.pendingInteract = this.pendingReload = false
    this.controller.poll(g, cmd, dt)
    if (
      !g.vehicle &&
      !g.melee &&
      !g.fighting &&
      (this.touch || this.controller.active) &&
      this.prefs.assist &&
      cmd.fire
    )
      this.assist(g, dt)
    return cmd
  }
}
