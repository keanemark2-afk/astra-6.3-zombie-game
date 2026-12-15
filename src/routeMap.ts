import { X, Z } from './arena'
import { SOUTH, streetName } from './district'
import type { Game } from './game'
import { dist } from './math'
import { depth, lodges, storey, world } from './motel'
import { STORE } from './shop'
import { VAULT, WEST, venueName } from './west'

// A north-up floor plan in world units. The inventory pauses the game, so the
// snapshot of the horde and the player's heading stays valid until it closes.
export function routeMap(g: Game) {
  const p = g.player,
    motel = g.arena.multi
  const shop = { x: 0, z: STORE.front + 1 }
  const rect = (x: number, z: number, width: number, height: number, color: string) =>
    `<rect x="${x}" y="${z}" width="${width}" height="${height}" fill="${color}"/>`
  const dots = g.enemies
    .filter((z) => z.hp > 0)
    .map((z) => `<circle cx="${z.x}" cy="${z.z}" r=".76" fill="#ff5838" stroke="#291f24" stroke-width=".28"/>`)
    .join('')
  const terrain = g.arena.props
    .filter((b) => b.h < 12)
    .map((b) => rect(b.x1, b.z1, b.w, b.d, b.type === 'wall' ? '#85b7bc' : '#38535e'))
    .join('')
  const resort = motel
    ? lodges
        .map(({ w, blocks }) => {
          const top = world(w, w.start, w.east ? 0 : depth)
          const length = w.end - w.start
          const floor = rect(top.x, top.z, w.east ? depth : length, w.east ? length : depth, '#19333e')
          const rooms = blocks
            .filter((b) => !b.surface && !b.bottom && b.top > 2)
            .map((b) => {
              const pos = world(w, b.u, b.v)
              const width = Math.max(0.32, w.east ? b.length : b.width),
                height = Math.max(0.32, w.east ? b.width : b.length)
              return rect(pos.x - width / 2, pos.z - height / 2, width, height, '#6e939b')
            })
          return floor + rooms.join('')
        })
        .join('')
    : ''
  const view = motel
    ? `${WEST.edge - 2} -28 ${X + depth - WEST.edge + 4} ${SOUTH + 30}`
    : `${WEST.edge - 2} -21 ${X - WEST.edge + 4} ${SOUTH + 23}`
  const remaining = g.caches.filter((c) => c.openedAt === undefined)
  const towers = g.arena.blocks
    .map(
      (b, i) => `
    <rect x="${b.x - 6.5}" y="${b.z - 7}" width="13" height="14" fill="#172932" stroke="#7abcc4" stroke-width=".4"/>
    <text x="${b.x - 1.25}" y="${b.z - 0.3}" fill="#fff0cb" font-size="3.3" text-anchor="middle">${b.name.slice(0, 2).toUpperCase()}</text>
    ${rect(b.x - 2.6, b.z + 1.5, 2.6, 2.6, ['#ffac47', '#54f8ff', '#6eff96'][g.relays[i]])}`,
    )
    .join('')
  const jumps = g.arena.sky.pads
    .map(
      (a) =>
        `<line x1="${a.from.x}" y1="${a.from.z}" x2="${a.to.x}" y2="${a.to.z}" stroke="#4cf5ef" stroke-width=".53" stroke-dasharray="1 1"/>`,
    )
    .join('')
  const cases = remaining
    .map((c) => {
      // A pair of vertically aligned markers represents two floors of the same room.
      const offset = c.level !== undefined ? (1 - c.level) * 2.28 : c.guest ? (c.y > storey ? -1 : 1) : 0
      return `<rect x="${c.x - 1.14}" y="${c.z + offset - 0.87}" width="2.28" height="1.74" fill="#88deff" stroke="#072739" stroke-width=".27"><title>${c.label}</title></rect>`
    })
    .join('')
  const status =
    g.vaultTime >= VAULT.seconds
      ? 'Secured this wave'
      : g.vaultActive
        ? `Hold the ring for ${VAULT.seconds}s to earn ${VAULT.credits} CR.`
        : 'Reopens next wave'
  return `<figure class="route-map">
    <svg viewBox="${view}" role="img" aria-label="${g.arena.name} floor plan, north up">
      ${rect(WEST.edge, -Z, X - WEST.edge, SOUTH + Z, '#102b36')}
      ${rect(WEST.edge, Z, X - WEST.edge, SOUTH - Z, '#1b384a')}
      ${resort}${terrain}${towers}${jumps}${cases}
      ${rect(-1.78, shop.z - 1.78, 3.56, 3.56, '#ffc364')}
      <text x="0" y="${shop.z + 1.07}" fill="#11202a" font-weight="900" font-size="3.3" text-anchor="middle">$</text>
      <rect x="-1.42" y="-1.42" width="2.84" height="2.84" transform="translate(${VAULT.x} ${VAULT.z}) rotate(45)" fill="${g.vaultActive ? '#74ffb9' : '#55957c'}"/>
      ${dots}
      <g transform="translate(${p.x} ${p.z}) rotate(${(-p.yaw * 180) / Math.PI})">
        <circle r="2.8" fill="#fff3cf" opacity=".17"/>
        <path d="M0 -2.3L1.72 1.7L0 .93L-1.72 1.7Z" fill="#fff8df" stroke="#091523" stroke-width=".28"/>
      </g>
    </svg>
    <figcaption>
      <b>${g.arena.name}</b>
      <span>▲ &nbsp;You &nbsp; <em>●</em> &nbsp;Horde</span>
      <strong>$ &nbsp;Gun shop · ${Math.ceil(dist(p, shop))} m</strong>
      <strong>◆ &nbsp;Vault · ${Math.ceil(dist(p, VAULT))} m</strong>
      <span>${venueName(!motel)}<br>${status}</span>
      <strong class="cache-count">▣ &nbsp;Loot · ${remaining.length} / ${g.caches.length} left</strong>
      <span>${streetName(!motel)} · Wave ${3 * Math.ceil(g.wave / 3) + 1} refill</span>
      <span>B1 power → roof · ${g.relays.filter((s) => s === 2).length}/4</span>
    </figcaption>
  </figure>`
}
