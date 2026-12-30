import { bay } from './career'
import { GUNS } from './content'
import { bypass, crossStreets, halfRoute, skidPad } from './county'
import { countySection, regions } from './routes'
import { lane, mileage, districtAt } from './highway'
import { gates, isVehicle } from './driving'
import { X, Z } from './arena'
import { SOUTH, streetName } from './district'
import type { Game } from './game'
import { dist } from './math'
import { depth, lodges, storey, world } from './motel'
import { STORE } from './shop'
import { VAULT, WEST, venueName } from './west'

function atlas(g: Game) {
  const w = g.world!
  const highway = halfRoute * 2
  const nodes = w.destinations()
  const stops = nodes
    .map((s, i) => {
      const opened = w.looted.has(s.id)
      const gun = GUNS.find((t) => t.id === s.weapon)!
      return `<button class="map-stop" data-action="pin" data-index="${s.id}" aria-pressed="${w.pin === s.id}">
      <small>${opened ? '✓ LOOTED' : '0' + (i + 1) + ' · ' + gun.name}</small>${s.name}</button>`
    })
    .join('')
  return `<div class="atlas"><div><b>Sunset Motel</b><small>ROUTE 9 &nbsp; / &nbsp; SELECT A STOP</small><b>Midnight Drive-In</b></div>
  <svg viewBox="0 0 600 24" preserveAspectRatio="none" role="img" aria-label="Position along Route 9">
    <path d="M6 12H594" stroke="#457387" stroke-width="5"/>
    <path d="M6 12H594" stroke="#fff3ba" stroke-dasharray="6 6" />
    ${nodes.map((s) => `<circle cx="${6 + (588 * s.distance) / highway}" cy="12" r="5" fill="${w.looted.has(s.id) ? '#477180' : w.pin === s.id ? '#ffce71' : '#56ead6'}"/>`).join('')}
    <path d="M-8 1H8L0 17Z" transform="translate(${6 + (588 * w.distance(g.player)) / highway} 1)" fill="#fff0ca" stroke="#161c24" stroke-width="2"/>
  </svg><div class="pin-grid">${stops}</div></div>`
}

// A north-up floor plan in world units. The inventory pauses the game, so the
// snapshot of the horde and the player's heading stays valid until it closes.
export function routeMap(g: Game) {
  const p = g.player,
    motel = g.arena.multi
  const shop = { x: 0, z: STORE.front + 1 }
  const rect = (x: number, z: number, width: number, height: number, color: string) =>
    `<rect x="${x}" y="${z}" width="${width}" height="${height}" fill="${color}"/>`
  const dots =
    g.enemies
      .filter((z) => z.hp > 0)
      .map(
        (z) => `<circle cx="${z.x}" cy="${z.z}" r=".76" fill="#ff5838" stroke="#291f24" stroke-width=".28"/>`,
      )
      .join('') +
    (g.world?.here.neighbours.people
      .filter((a) => Math.abs(a.x - p.x) < 110 && Math.abs(a.z - p.z) < 90)
      .map((a) => {
        const scout = a.weapon && !a.helped
        return `<circle cx="${a.x}" cy="${a.z}" r="${scout ? 1.55 : 0.69}" fill="${scout ? '#ffcf53' : '#87ffbd'}" stroke="#101e2a" stroke-width=".24"><title>${a.name} · ${a.job}</title></circle>`
      })
      .join('') ?? '')
  const terrain = g.arena.props
    .filter((b) => b.type !== 'booth' && b.h < 12 && !isVehicle(b))
    .map((b) => rect(b.x1, b.z1, b.w, b.d, b.type === 'wall' ? '#85b7bc' : '#38535e'))
    .join('')
  const road = mileage(p.x) > 0
  const countyCars = g.world?.colliders ?? g.cars
  const cars = countyCars
    .filter((car) => (!road ? car.x >= WEST.edge : Math.abs(car.x - p.x) < 95))
    .map(
      (car) => `<g transform="translate(${car.x} ${car.z}) rotate(${(-car.yaw * 180) / Math.PI})">
    ${rect(-car.w, -car.l, car.w * 2, car.l * 2, car.occupied ? '#fff4d4' : car.driver ? '#55f4db' : '#c5bee6')}
    ${rect(-0.91, -1.24, 1.82, 0.77, '#182634')}<title>${car.model.name}</title></g>`,
    )
    .join('')
  const garage = g.world
    ? `<g transform="translate(${bay.x} ${bay.z})">
    ${rect(-7, -3, 14, 6, '#ffc364')}
    <text y="1.28" fill="#102331" font-weight="900" font-size="4.2" text-anchor="middle">G</text>
    <title>Garage and car shop</title>
    </g>`
    : ''
  const job = g.world?.job
  let target = ''
  if (job?.kind === 'delivery' && g.world!.index === job.region) {
    target = `<circle cx="${job.target.x}" cy="${job.target.z}" r="6" fill="#ffb31a55" stroke="#ffc364" stroke-width="1.3"/>`
  } else if (job?.kind === 'race') {
    const next = job.position(g.world!.index, job.target.offset, job.target.d)
    target = `<rect x="-3" y="-.62" width="6" height="1.24" transform="translate(${next.x} ${next.z}) rotate(${(-next.yaw * 180) / Math.PI})" fill="#ffc364"/>`
  }
  const circuit =
    `<rect x="-83" y="-11" width="34" height="76" rx="12" fill="none" stroke="#345365" stroke-width="10.5"/>
    <rect x="-83" y="-11" width="34" height="76" rx="12" fill="none" stroke="#e1b578" stroke-width=".39" stroke-dasharray="1.6 2"/>` +
    gates
      .map(
        ({ x, z, across }, i) =>
          `<path d="M${x} ${z} m${across ? '0 -6.5 v13' : '-6.5 0 h13'}" stroke="${g.gates.has(i) ? '#41766a' : '#52ffe8'}" stroke-width="1.5"/>`,
      )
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
  const startX = Math.min(WEST.edge - 18, p.x - 90)
  const stripe = Array.from({ length: 100 }, (_, i) => startX + i * 2)
    .filter((x) => x <= WEST.edge)
    .map((x) => x + ',' + lane(x))
    .join(' ')
  const view = road
    ? `${p.x - 90} ${p.z - 52} 180 104`
    : motel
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
      ? g.world
        ? 'Secured'
        : 'Secured this wave'
      : g.vaultActive
        ? `Hold the ring for ${VAULT.seconds}s to earn ${VAULT.credits} CR.`
        : g.world
          ? 'Vault offline'
          : 'Reopens next wave'
  const signal = g.challenge?.signal
  const markers = signal
    ? g
        .challenge!.stops.map((site, i) => {
          const active = site === signal
          return `<g transform="translate(${site.x} ${site.z})"><circle r="3.12" fill="${active ? '#68ffe6' : '#174559'}" stroke="${active ? '#e6fff6' : '#75c4d5'}" stroke-width=".54"/><text fill="${active ? '#092232' : '#fff5d9'}" y="1.38" font-size="4.18" font-weight="bold" text-anchor="middle">${i === 3 ? 'H' : i + 1}</text></g>`
        })
        .join('')
    : ''
  const county = g.world?.here.plan
  const roads =
    county && road
      ? crossStreets.map((d) => rect(WEST.edge - d - 6, -77, 12, 174, '#2c4856')).join('') +
        [-1, 1].map((k) => rect(WEST.edge - 1440, 10 + k * bypass - 6, 1344, 12, '#2c4856')).join('') +
        rect(skidPad.x - skidPad.w / 2, skidPad.z - skidPad.d / 2, skidPad.w, skidPad.d, '#39596a') +
        `<text x="${skidPad.x}" y="${skidPad.z + 1}" fill="#ffd787" font-size="4.4" text-anchor="middle">DRIFT LOT</text>` +
        county.boxes
          .filter((b) => Math.abs(p.x - b.x) < 94 + b.w / 2 && Math.abs(p.z - b.z) < 54 + b.d / 2)
          .map((b) =>
            b.residence
              ? '<g><title>' +
                b.residence.room.name +
                '</title>' +
                rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, '#29475b') +
                b.residence.room.pieces
                  .filter((p) => p.bottom === 0)
                  .map((p) =>
                    rect(
                      b.x + p.x * b.residence!.side - p.w / 2,
                      b.z + p.z * b.residence!.side - p.d / 2,
                      p.w,
                      p.d,
                      p.kind === 'wall' ? '#cddfc4' : '#a56852',
                    ),
                  )
                  .join('') +
                '</g>'
              : b.plant
                ? `<circle cx="${b.x}" cy="${b.z}" r="1.5" fill="#337967" stroke="#6ec5a2" stroke-width=".27"/>`
                : rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, b.style === 'landscape' ? '#65879a' : '#94bbbd'),
          )
          .join('') +
        county.sites
          .map(
            (b) =>
              `<text x="${b.x}" y="${b.z - 10}" font-size="4.5" fill="#fff2ce" text-anchor="middle">${b.name}</text>`,
          )
          .join('')
      : ''
  return (
    (g.world ? atlas(g) : '') +
    `<figure class="route-map">
    <svg viewBox="${view}" role="img" aria-label="${g.arena.name} floor plan, north up">
      ${rect(WEST.edge, -Z, X - WEST.edge, SOUTH + Z, '#102b36')}
      ${rect(WEST.edge, Z, X - WEST.edge, SOUTH - Z, '#1b384a')}
      ${roads}
      <polyline points="${stripe}" stroke="#345365" fill="none" stroke-width="18"/>
      <polyline points="${stripe}" stroke="#ffc364" fill="none" stroke-width=".7" stroke-dasharray="3 1"/>
      ${circuit}${resort}${terrain}${garage}${target}${cars}${towers}${jumps}${cases}
      ${rect(-1.78, shop.z - 1.78, 3.56, 3.56, '#ffc364')}
      <text x="0" y="${shop.z + 1.07}" fill="#11202a" font-weight="900" font-size="3.3" text-anchor="middle">$</text>
      <rect opacity="${g.challenge ? 0 : 1}" x="-1.42" y="-1.42" width="2.84" height="2.84" transform="translate(${VAULT.x} ${VAULT.z}) rotate(45)" fill="${g.vaultActive ? '#74ffb9' : '#55957c'}"/>
      ${dots}${markers}
      <g transform="translate(${p.x} ${p.z}) rotate(${(-(g.vehicle?.yaw ?? p.yaw) * 180) / Math.PI})">
        <circle r="2.8" fill="#fff3cf" opacity=".17"/>
        <path d="M0 -2.3L1.72 1.7L0 .93L-1.72 1.7Z" fill="#fff8df" stroke="#091523" stroke-width=".28"/>
      </g>
    </svg>
    <figcaption>
      <b>${road ? (g.world?.closest(p)?.name ?? (g.world ? regions[countySection(Math.floor(mileage(p.x) / 96), !!g.world.index).zone].name : districtAt(p.x, !g.arena.multi))) : g.arena.name}</b>
      ${g.world ? `<span>${g.world.looted.size}/6 supply stops looted</span><strong>${g.world.waypoint ? '◆ ' + g.world.waypoint.name : '◆ Select a stop to navigate'}</strong>` : ''}
      <span style="color:#6affed">${g.world ? '← ' + g.world.there.layout.name + ' · ' + ((halfRoute * 2 - mileage(p.x)) / 1000).toFixed(2) + ' km' : road ? 'Route 9 · ' + (mileage(p.x) / 1000).toFixed(2) + ' km to town →' : '← Route 9 · West exit'}</span>
      ${g.world && road ? '<span style="color:#ffc364">' + g.world.here.layout.name + ' · ' + (mileage(p.x) / 1000).toFixed(2) + ' km →</span>' : ''}
      <span>▲ &nbsp;You &nbsp; <em>●</em> &nbsp;Horde</span>
      ${g.world ? '<span style="color:#87ffbd">● Locals &nbsp; <b style="color:#ffcf53">● Scouts</b></span>' : ''}
      <span style="color:#c5bee6">▮ Cars · Circuit gates ${g.gates.size}/4</span>
      ${g.world ? `<button class="garage-pin" data-action="garage-pin" aria-pressed="${g.world.garagePin}" ${job ? 'disabled' : ''}>G &nbsp; ${g.world.garagePin ? 'Clear garage route' : 'Garage'} · ${Math.ceil(dist(p, bay))} m</button>` : ''}
      <strong>$ &nbsp;Gun shop · ${Math.ceil(dist(p, shop))} m</strong>
      ${
        signal
          ? `<strong>◆ &nbsp;${signal.name} · ${Math.ceil(dist(p, signal))} m</strong><span>Hold the ring on foot for ${signal.hold} seconds.</span>`
          : g.challenge
            ? ''
            : `<strong>◆ &nbsp;Vault · ${Math.ceil(dist(p, VAULT))} m</strong>
      <span>${venueName(!motel)}<br>${status}</span>`
      }
      <strong class="cache-count">▣ &nbsp;Loot · ${remaining.length} / ${g.caches.length} left</strong>
      ${g.world || g.challenge ? '' : '<span>' + streetName(!motel) + ' · Wave ' + (3 * Math.ceil(g.wave / 3) + 1) + ' refill</span>'}
      <span>B1 power → roof · ${g.relays.filter((s) => s === 2).length}/4</span>
    </figcaption>
  </figure>`
  )
}
