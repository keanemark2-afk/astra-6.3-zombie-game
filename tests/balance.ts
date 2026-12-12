import { Game, head, idle, type Zombie } from '../src/game'
import { ARENAS, type Layout } from '../src/arena'
import { clamp, dist, mod, rng, TAU } from '../src/math'

const styles = [
  { name: 'Explorer', reaction: 0.63, range: 0.42, miss: 0.038, rate: 3.55, precision: 0.15 },
  { name: 'Regular', reaction: 0.37, range: 0.29, miss: 0.021, rate: 5.4, precision: 0.34 },
  { name: 'Expert', reaction: 0.17, range: 0.16, miss: 0.009, rate: 7.3, precision: 0.83 },
]
function run(arena: Layout, difficulty: number, setting: (typeof styles)[number], seed: number) {
  const r = rng(seed * 6973),
    g = new Game(difficulty, 0, seed, arena),
    p = g.player
  const dt = 1 / 60
  let focused: Zombie | undefined,
    next = 0,
    angleOffset = 0,
    yOffset = 0,
    headshot = false,
    damage = 0,
    shots = 0
  let sidestep = 1,
    turn = 0
  for (let i = 0; i < dt ** -1 * 350 && g.phase !== 'won' && g.phase !== 'lost'; i++) {
    if (g.phase === 'draft') {
      let idx = g.choices.findIndex((c) => ['heart', 'vitality', 'power', 'haste'].includes(c.id))
      g.choose(Math.max(idx, 0))
    }
    const cmd = idle()
    const alive = g.enemies.filter((z) => z.hp > 0)
    const target = alive.filter((z) => arena.clear(p, z, 0, 1.35)).sort((a, b) => dist(p, a) - dist(p, b))[0]
    if (
      !focused ||
      focused.hp <= 0 ||
      !arena.clear(p, focused, 0, 1.35) ||
      (target && dist(p, target) < dist(p, focused) * 0.46)
    ) {
      if (target) {
        focused = target
        next = g.time + setting.reaction
        headshot = r() < setting.precision
      } else focused = undefined
    }
    if (focused) {
      const h = head(focused),
        d = dist(h, p)
      const x = Math.atan2(p.x - h.x, p.z - h.z)
      const y = Math.atan2(h.y - (headshot ? 0 : 0.378) - g.eye.y, d)
      if (i % 9 === 0) {
        angleOffset = (r() + r() - 1) * (setting.miss * 1.5 + setting.range / d)
        yOffset = (r() + r() - 1) * (setting.miss * 1.8 + setting.range / d)
      }
      const dx = mod(p.yaw - x + Math.PI, TAU) - Math.PI + angleOffset,
        dy = p.pitch - y + yOffset
      const limit = setting.rate * dt
      g.look(clamp(dx, -limit, limit), clamp(dy, -limit * 0.72, limit * 0.72))
      cmd.aim = d > 12 && Math.abs(dx) < 0.18
      cmd.fire = next < g.time && Math.abs(dx) < 0.104
      if (d < 6) cmd.forward = -1
      if (d < 3.2 && g.player.dashCD <= 0) cmd.dash = true
      if (d < 8) {
        if (turn < g.time) {
          turn = g.time + 1.49
          sidestep = r() < 0.5 ? -1 : 1
        }
        cmd.strafe = sidestep
      }
    } else {
      cmd.forward = 0.93
      cmd.strafe = 0.55
      g.look(dt * 0.81, 0)
    }
    if (!g.ammo.rounds && g.slot !== 0 && g.slot !== 1 && g.weapons[0].rounds > 0) g.equip(0)
    if (!g.ammo.rounds && g.slot === 0 && g.weapons[6].rounds > 0) g.equip(6)
    if (!g.ammo.stock && !g.ammo.rounds) g.equip(1)
    cmd.reload = !focused && g.ammo.rounds < g.gun.capacity * 0.5
    const hp = p.hp
    g.tick(dt, cmd)
    shots += g.events.filter((e) => e.type === 'shot').length
    g.events = []
    damage += Math.max(0, hp - p.hp)
  }
  return [g.wave, g.kills, damage, g.time, shots, g.phase === 'won' ? 1 : 0]
}
const sims = Number(process.argv[2] || 4)
for (const arena of ARENAS) {
  for (const style of styles)
    for (const d of [0, 1, 2]) {
      const metrics = Array.from({ length: sims }, (_, i) => run(arena, d, style, 113 + i * 23))
      const [wave, kills, damage, time, shots] = metrics[0].map((_, i) =>
        Math.round(metrics.reduce((n, s) => n + s[i], 0) / sims),
      )
      const wins = metrics.filter((m) => m[5]).length
      console.log(arena.name, style.name, d, { wave, kills, damage, time, shots, wins })
    }
}
