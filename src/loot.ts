import type { GunID } from './content'
import { levelNames, type Tower } from './heights'
import type { Building } from './district'
import { lodges, storey, world } from './motel'
import { WEST, venueName } from './west'
import type { Vec } from './math'

export type CaseSite = Vec & { yaw: number; label: string; guest: boolean; level?: number }
export const westTable = { x: WEST.x - 3, z: 7.24, y: 0.76, w: 0.8, d: 1.16 }
export type Cache = CaseSite & {
  weapon?: GunID
  stop?: number
  openedAt?: number
  contents: 'credits' | 'ammo' | 'armor' | 'med'
  credits: number
}
export function caseSites(buildings: Building[], cinema: boolean, blocks: Tower[]) {
  const sites: CaseSite[] = buildings.flatMap((b) =>
    b.counters.map((c) => ({ x: c.x, z: c.z, y: c.h, yaw: c.yaw, label: b.name, guest: false })),
  )
  const { x, y, z } = westTable
  sites.push({ x, y, z, yaw: Math.PI / 2, label: venueName(cinema), guest: false })
  if (!cinema)
    for (const { w, rooms } of lodges)
      for (const room of rooms) {
        if (room.number % 3 !== 0) continue
        for (const level of [0, 1])
          sites.push({
            ...world(w, room.x + 1.25, 5.15),
            y: level * storey + 0.73,
            yaw: w.east ? -Math.PI / 2 : 0,
            label: 'Room ' + (100 * (level + 1) + room.number),
            guest: true,
          })
      }
  for (const b of blocks)
    for (let level = -1; level <= 3; level++)
      sites.push({
        x: b.x + 4.76,
        z: b.z - 1.88,
        y: level * storey + 0.79,
        yaw: 0,
        guest: false,
        level,
        label: b.name + ' ' + levelNames[level + 1],
      })
  return sites
}

// Guarantee ammunition in each shop, with a second randomized find. No empty cases.
export function stockCases(sites: CaseSite[], rand: () => number): Cache[] {
  const goods: Cache['contents'][] = ['med', 'armor', 'credits', 'credits']
  for (let i = goods.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[goods[i], goods[j]] = [goods[j], goods[i]]
  }
  let front = false
  return sites.map((site, i) => {
    if (i % 2 === 0) front = rand() < 0.5
    const contents =
      i < goods.length * 2
        ? front === (i % 2 === 0)
          ? 'ammo'
          : goods[Math.floor(i / 2)]
        : (['ammo', 'credits', 'med', 'armor'] as const)[Math.floor(rand() * 4)]
    const base = contents === 'credits' ? 8 + Math.floor(rand() * 9) : 2 + Math.floor(rand() * 4)
    return { ...site, contents, credits: site.guest ? Math.ceil(base * 0.5) : base }
  })
}
